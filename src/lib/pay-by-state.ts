// How often on-site job posts show a pay range, by state. Counted from the Greenhouse, Ashby and Lever
// boards ReWork reads. Remote posts are left out (a remote post has no one state), SmartRecruiters and
// Workday are left out (they rarely carry pay in the list we read), and a post is counted once per
// company + title + location. A state is only ranked when no single employer dominates it.
// Same caching rules as post-age.ts: dayCache, one small grouped read, refreshed after the daily pull.
import { dayCache } from '@/lib/day-cache'
import { prisma } from '@/lib/prisma'
import { csvField } from '@/lib/csv'

export const MIN_POSTS = 100
export const MIN_EMPLOYERS = 10
/** The biggest employer in a ranked state may be at most this share of its posts. */
export const MAX_TOP_SHARE = 0.5

/** One state and one employer, after duplicates are dropped. */
export interface StateEmployerRow {
  state: string
  company: string
  posts: number
  withPay: number
}

export interface StatePay {
  state: string
  name: string
  posts: number
  withPay: number
  /** Share of posts with a pay range, 0 to 1. */
  share: number
  employers: number
  /** Average of each employer's own share: one big employer can't carry it. */
  employerAvg: number
  topShare: number
  law: StateLaw | null
}

export interface PayByState {
  ranked: StatePay[]
  /** States with some posts but too few, or too lopsided, to rank. */
  thin: { state: string; name: string; posts: number; employers: number; reason: string }[]
  posts: number
  withPay: number
  employers: number
  updatedAt: string
}

export interface StateLaw {
  /** What the official page says, short. */
  rule: string
  url: string
}

/** Only states whose official page was read. A state missing here may still have a law. */
export const STATE_LAWS: Record<string, StateLaw> = {
  CA: { rule: 'Employers with 15 or more employees (Labor Code 432.3)', url: 'https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=LAB&sectionNum=432.3' },
  CO: { rule: 'Equal Pay for Equal Work Act and its pay transparency rules', url: 'https://cdle.colorado.gov/sites/cdle/files/Adopted%20Equal%20Pay%20Transparency%20Rules%207%20CCR%201103-13%2011.9.23%20[accessible].pdf' },
  DC: { rule: 'All employers with District employees', url: 'https://oag.dc.gov/release/attorney-general-schwalb-issues-business-advisory' },
  IL: { rule: 'Employers with 15 or more employees, since Jan 1, 2025', url: 'https://labor.illinois.gov/laws-rules/conmed/equal-pay-act-salary-transparency.html' },
  MA: { rule: 'Employers with 25 or more employees, since Oct 29, 2025', url: 'https://www.mass.gov/info-details/pay-transparency-in-massachusetts' },
  MD: { rule: 'Postings made on or after Oct 1, 2024', url: 'https://labor.maryland.gov/labor/wages/esswagerangefaq.shtml' },
  MN: { rule: 'Employers with 30 or more employees in Minnesota', url: 'https://www.revisor.mn.gov/statutes/cite/181.173' },
  NJ: { rule: 'Employers with 10 or more employees, since Jun 1, 2025', url: 'https://www.nj.gov/labor/myworkrights/wages/pay-transparency/' },
  NY: { rule: 'Employers with 4 or more employees (Labor Law 194-b)', url: 'https://dol.ny.gov/pay-transparency' },
  WA: { rule: 'Employers with 15 or more employees', url: 'https://www.lni.wa.gov/workers-rights/wages/equal-pay-opportunities-act/' },
}

export const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico',
  NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
}

export function summarizePay(rows: StateEmployerRow[], now: Date): PayByState | null {
  const by = new Map<string, StateEmployerRow[]>()
  for (const r of rows) {
    if (!STATE_NAMES[r.state]) continue
    by.set(r.state, [...(by.get(r.state) ?? []), r])
  }
  const ranked: StatePay[] = []
  const thin: PayByState['thin'] = []
  for (const [state, list] of by) {
    const posts = list.reduce((s, r) => s + r.posts, 0)
    const withPay = list.reduce((s, r) => s + r.withPay, 0)
    const top = Math.max(...list.map((r) => r.posts))
    const name = STATE_NAMES[state]
    const base = { state, name, posts, employers: list.length }
    if (posts < MIN_POSTS) {
      thin.push({ ...base, reason: `fewer than ${MIN_POSTS} posts` })
    } else if (list.length < MIN_EMPLOYERS) {
      thin.push({ ...base, reason: `fewer than ${MIN_EMPLOYERS} employers` })
    } else if (top / posts > MAX_TOP_SHARE) {
      thin.push({ ...base, reason: 'one employer is over half the posts' })
    } else {
      ranked.push({
        ...base,
        withPay,
        share: withPay / posts,
        employerAvg: list.reduce((s, r) => s + r.withPay / r.posts, 0) / list.length,
        topShare: top / posts,
        law: STATE_LAWS[state] ?? null,
      })
    }
  }
  if (ranked.length === 0) return null
  ranked.sort((a, b) => b.share - a.share || a.name.localeCompare(b.name))
  thin.sort((a, b) => b.posts - a.posts)
  const all = rows.filter((r) => STATE_NAMES[r.state])
  return {
    ranked,
    thin,
    posts: all.reduce((s, r) => s + r.posts, 0),
    withPay: all.reduce((s, r) => s + r.withPay, 0),
    employers: new Set(all.map((r) => r.company)).size,
    updatedAt: now.toISOString(),
  }
}

async function loadPayByState(): Promise<PayByState | null> {
  const rows = await prisma.$queryRaw<StateEmployerRow[]>`
    SELECT st AS state, company, count(*)::int AS posts, count(*) FILTER (WHERE has_pay)::int AS "withPay"
    FROM (
      SELECT DISTINCT ON (company, title, location) "usState" AS st, company, ("payLabel" IS NOT NULL) AS has_pay
      FROM "jobs"
      WHERE "closedAt" IS NULL AND country = 'us' AND NOT remote AND "usState" IS NOT NULL
        AND source IN ('greenhouse', 'ashby', 'lever')
      ORDER BY company, title, location
    ) open_posts
    GROUP BY st, company`
  return summarizePay(rows, new Date())
}

const cachedPayByState = dayCache('pay-by-state-v1', loadPayByState, { afterPull: true })

export async function getPayByState(): Promise<PayByState | null> {
  try {
    return await cachedPayByState()
  } catch (error) {
    console.error('[pay-by-state] read failed:', (error as Error)?.message)
    return null
  }
}

export const pct = (x: number) => `${Math.round(x * 100)}%`

export function payCsv(d: PayByState, siteUrl: string): string {
  const head = ['state', 'state_code', 'on_site_posts', 'posts_with_pay_range', 'share_with_pay', 'employers', 'avg_employer_share', 'biggest_employer_share', 'pay_in_ads_law', 'law_source']
  const lines = d.ranked.map((s) =>
    [s.name, s.state, s.posts, s.withPay, s.share.toFixed(3), s.employers, s.employerAvg.toFixed(3), s.topShare.toFixed(3), s.law ? 'yes' : 'not checked', s.law?.url ?? ''].map(csvField).join(','),
  )
  const note = csvField(`ReWork ${siteUrl}/pay-transparency-by-state, counted ${d.updatedAt.slice(0, 10)}. Covers the jobs ReWork tracks, not all US jobs.`)
  return [head.join(','), ...lines, note].join('\r\n') + '\r\n'
}
