// "Is <company> really hiring?" pages (/hiring): plain facts from the employer's own job board, counted by
// ReWork. Pure helpers here; the one DB read is in hiring-server.ts. Nothing here calls a post fake or a
// company dishonest. We state what is on the board and what the numbers cannot show.
import { companyName, companySlug } from '@/lib/company-pages'

/**
 * Employers that get a page: well known, a full board that we read every morning, every post dated by
 * the employer, and enough open jobs that the counts mean something. A board that looks thin or wrong
 * is left out, not patched. Add one only after checking its numbers.
 */
export const HIRING_BOARDS = [
  'ashby:openai',
  'greenhouse:anthropic',
  'greenhouse:stripe',
  'greenhouse:databricks',
  'greenhouse:cloudflare',
  'greenhouse:mongodb',
  'ashby:snowflake',
  'greenhouse:doordashusa',
  'greenhouse:datadog',
  'greenhouse:okta',
  'greenhouse:coinbase',
  'greenhouse:airbnb',
] as const

/** Fewest open jobs before a company gets a page. */
export const MIN_HIRING_OPEN = 100

export interface HiringRow {
  board: string
  /** The board's own name for the company. */
  listed: string
  open: number
  /** Open posts the employer dated in the last 30 days. */
  posted30: number
  /** Posts that came off the board in the days we still hold them (about a week), see closedDays. */
  closed30: number
  /** Half the open posts are older than this many days. Null when none is dated. */
  medianAge: number | null
  over90: number
  /** First day ReWork saw this board. */
  trackedSince: string
  /** Oldest taken-down post we still hold. ReWork keeps those for about a week, so earlier ones are unknown, not zero. */
  closuresSince: string
  /** Last time a pull saw the board. */
  checkedAt: string
}

export interface HiringCompany extends HiringRow {
  slug: string
  company: string
  /** Days the closure count covers, 30 at most. */
  closedDays: number
}

const DAY = 86_400_000

export function buildHiring(rows: HiringRow[], now: Date): HiringCompany[] {
  const out: HiringCompany[] = []
  for (const r of rows) {
    if (r.open < MIN_HIRING_OPEN || r.medianAge === null) continue
    const company = companyName(r.board, r.listed)
    const since = Math.max(new Date(r.trackedSince).getTime(), new Date(r.closuresSince).getTime())
    const closedDays = Math.max(1, Math.min(30, Math.ceil((now.getTime() - since) / DAY)))
    out.push({ ...r, company, slug: companySlug(company), closedDays })
  }
  return out.sort((a, b) => b.open - a.open || a.company.localeCompare(b.company))
}

export const num = (n: number) => n.toLocaleString('en-US')
export const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`
export const jobsWord = (n: number) => `${num(n)} open ${n === 1 ? 'job' : 'jobs'}`
export const dayWord = (n: number) => `${num(n)} ${n === 1 ? 'day' : 'days'}`
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' })

/** The first sentence of a company page: answers the question, with the date, so it can be quoted. */
export function answerLine(c: HiringCompany): string {
  return `As of ${longDate(c.checkedAt)}, ${c.company} has ${jobsWord(c.open)} on its own job board, and ${num(c.posted30)} of them were posted in the last 30 days.`
}

/** What the counts show about posts coming down, worded as counts and never as a judgement. */
export function turnoverLine(c: HiringCompany): string {
  return `${num(c.closed30)} ${c.closed30 === 1 ? 'post' : 'posts'} came off the board in the last ${dayWord(c.closedDays)}, against ${num(c.open)} still up. ReWork holds on to taken-down posts for about a week, so this count does not reach further back.`
}

export function faqFor(c: HiringCompany): { q: string; a: string }[] {
  return [
    { q: `Is ${c.company} hiring right now?`, a: answerLine(c) },
    {
      q: `How long do ${c.company}'s job posts stay up?`,
      a: `Half of the open posts have been up for more than ${dayWord(c.medianAge ?? 0)}, and ${num(c.over90)} (${pct(c.over90, c.open)}) for more than 90 days, counted from the dates ${c.company} gives each post. Some roles hire all year from one post, so age alone does not say a role is closed.`,
    },
    { q: `Does ${c.company} close and replace posts?`, a: `${turnoverLine(c)} The count cannot say why a post came down: a role may be filled, paused or reposted.` },
    { q: 'What can this not show?', a: `It cannot show whether a person is being interviewed for a post, whether a role is filled by someone inside the company, or what ${c.company} plans to do. It shows only what is on its job board and when ReWork last saw it.` },
  ]
}
