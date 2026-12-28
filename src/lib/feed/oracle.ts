// Oracle Recruiting Cloud (Oracle HCM) career sites for matches on upload. Many hospital
// systems run their careers site on it (CentraCare, HealthPartners/Regions/Park Nicollet). The
// site's own page reads a public JSON list, no key and no login:
//   {host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?finder=findReqs;siteNumber=..,limit=200,offset=..
// Pulled daily with the other boards as title + place only: the list's short text holds
// recruiter names and emails, so it is never stored. The full text is read at match time by
// the resolver, which already opens these career-site job links (job-resolve/ats.ts, 'oracle').
// Not a documented Oracle API (the site's own calls), so keep it small: a few employers, one
// board at a time, a pause between calls, and the jobs stay in-app (SEARCH_ONLY_SOURCES).
// Checked live Dec 28 2026 from a residential IP. NOT yet checked from Vercel's IPs: a refusal
// shows up as a `feed_board_fail` and the board is skipped after a week (board-health.ts).
import type { PrismaClient } from '@prisma/client'
import { syncBoard, toJobRow, type SyncResult } from './sync'
import type { FeedJob } from './boards'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = Pick<PrismaClient, 'job'>

export interface OracleBoard {
  /** Short stable name: the board is `oracle:{id}`. */
  id: string
  /** The pod host in the career site address. */
  host: string
  /** The site in .../CandidateExperience/en/sites/{site}/jobs (its code or its name). */
  site: string
  company: string
}

// Dec 28 2026 (checked live): Minnesota health systems. CentraCare 322 jobs (St. Cloud,
// Willmar); HealthPartners 884 (Regions, Methodist, Park Nicollet, Lakeview).
export const ORACLE_BOARDS: OracleBoard[] = [
  { id: 'centracare', host: 'elyb.fa.us2.oraclecloud.com', site: 'CX_1001', company: 'CentraCare' },
  { id: 'healthpartners', host: 'fa-etnv-saasfaprod1.fa.ocs.oraclecloud.com', site: 'healthpartners', company: 'HealthPartners' },
]

const PAGE = 200
const MAX_PAGES = 10
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

export const oracleBoardId = (b: OracleBoard) => `oracle:${b.id}`

export function oracleListUrl(b: OracleBoard, offset: number): string {
  return `https://${b.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${encodeURIComponent(b.site)},limit=${PAGE},offset=${offset},sortBy=POSTING_DATES_DESC`
}

/** The public job page: the resolver's Oracle matcher turns this into the detail call. */
export const oracleJobUrl = (b: OracleBoard, id: string) => `https://${b.host}/hcmUI/CandidateExperience/en/sites/${encodeURIComponent(b.site)}/job/${encodeURIComponent(id)}`

/** One page of the list answer as feed jobs (no text yet). */
export function parseOracle(b: OracleBoard, data: Json): { jobs: (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[]; total: number } {
  const item = Array.isArray(data?.items) ? data.items[0] : null
  const out: (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[] = []
  for (const j of Array.isArray(item?.requisitionList) ? item.requisitionList : []) {
    const id = str(j?.Id)
    const title = str(j?.Title)
    if (!/^\d+$/.test(id) || !title) continue
    const place = str(j?.PrimaryLocation)
    const remote = /remote/i.test(str(j?.WorkplaceType)) || str(j?.WorkplaceTypeCode) === 'ORA_REMOTE'
    const posted = str(j?.PostedDate)
    out.push({
      key: `oracle:${b.id}:${id}`,
      board: oracleBoardId(b),
      source: 'oracle',
      title: title.slice(0, 300),
      company: b.company,
      location: remote && !/remote/i.test(place) ? (place ? `${place}, Remote` : 'Remote') : place,
      description: '',
      url: oracleJobUrl(b, id),
      postedAt: /^\d{4}-\d{2}-\d{2}/.test(posted) && !Number.isNaN(new Date(posted).getTime()) ? new Date(posted) : null,
    })
  }
  return { jobs: out, total: Number(item?.TotalJobsCount) || 0 }
}

export async function pullOracle(db: Db, b: OracleBoard, { fetchFn = fetch, now = new Date(), gapMs = 500 }: { fetchFn?: typeof fetch; now?: Date; gapMs?: number } = {}): Promise<SyncResult> {
  const jobs = new Map<string, ReturnType<typeof toJobRow>>()
  let total = 0
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchFn(oracleListUrl(b, page * PAGE), { headers: { accept: 'application/json', 'user-agent': 'ReWork job feed' }, signal: AbortSignal.timeout(25_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const parsed = parseOracle(b, await res.json())
    total = parsed.total
    for (const j of parsed.jobs) jobs.set(j.key, toJobRow(j, now))
    if (parsed.jobs.length < PAGE || jobs.size >= total) break
    if (gapMs) await new Promise((r) => setTimeout(r, gapMs))
  }
  // Closing what is missing needs the whole board: only when we read about all that it says it has.
  return syncBoard(db, oracleBoardId(b), [...jobs.values()], { complete: jobs.size > 0 && jobs.size >= total * 0.95, now })
}

/** Every Oracle board, one at a time, a second apart. Failures are listed, never thrown. */
export async function pullAllOracle(db: Db, opts: { fetchFn?: typeof fetch; now?: Date; boards?: OracleBoard[]; gapMs?: number } = {}) {
  const sum = { ok: 0, failed: [] as string[], listed: 0, added: 0, closed: 0 }
  const gap = opts.gapMs ?? 1000
  for (const b of opts.boards ?? ORACLE_BOARDS) {
    try {
      const r = await pullOracle(db, b, { ...opts, gapMs: gap })
      sum.ok++
      sum.listed += r.listed
      sum.added += r.added
      sum.closed += r.closed
    } catch (e) {
      sum.failed.push(`${oracleBoardId(b)}: ${String((e as Error)?.message ?? e).slice(0, 120)}`)
    }
    if (gap) await new Promise((r) => setTimeout(r, gap))
  }
  return sum
}
