// Jobicy (remote jobs, about 1,500 open, most fields: sales, support, marketing, HR, finance,
// engineering) for matches on upload. Unlike Himalayas it's small enough to pull whole: one
// pass a day with the other boards, about 16 pages of 100. Free, no key.
// https://github.com/Jobicy/remote-jobs-api
//
// Their fair-use terms: use the jobs in our own product, keep Jobicy as the source with the
// canonical Jobicy job URL, never present them as our own, poll at most once an hour. So each
// job links to its Jobicy page, says "via Jobicy", and stays in the app only (SEARCH_ONLY_SOURCES):
// never on public pages, feeds or JobPosting data.
import type { PrismaClient } from '@prisma/client'
import { syncBoard, toJobRow, type SyncResult } from './sync'
import type { FeedJob } from './boards'
import { htmlText } from './himalayas'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = Pick<PrismaClient, 'job'>

export const JOBICY_BOARD = 'jobicy:all'
export const JOBICY_SOURCE = 'jobicy'
const API = 'https://jobicy.com/api/v2/remote-jobs?count=100'
/** Safety stop: the whole list was 16 pages on Dec 12 2026. */
const MAX_PAGES = 40

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const plain = (v: unknown) => htmlText(str(v)).replace(/&hellip;/g, '...')

/** "Remote - Germany, Poland" from their geo list ("Germany,  Poland"); none or Anywhere = worldwide. */
export function jobicyPlace(geo: string): string {
  const places = geo
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (!places.length || places.some((p) => /^anywhere$/i.test(p))) return 'Remote - Worldwide'
  return `Remote - ${places.join(', ')}`
}

/** One page of the list as feed jobs. */
export function parseJobicy(data: Json): (Omit<FeedJob, 'facts'> & { postedAt: Date | null; facts: FeedJob['facts'] })[] {
  const out: (Omit<FeedJob, 'facts'> & { postedAt: Date | null; facts: FeedJob['facts'] })[] = []
  for (const j of Array.isArray(data?.jobs) ? data.jobs : []) {
    const id = str(j?.id)
    const title = plain(j?.jobTitle)
    const url = str(j?.url)
    if (!id || !title || !/^https:\/\/jobicy\.com\//.test(url)) continue
    const pub = str(j?.pubDate)
    const postedAt = pub && !Number.isNaN(new Date(pub).getTime()) ? new Date(pub) : null
    out.push({
      key: `jobicy:${id}`,
      board: JOBICY_BOARD,
      source: JOBICY_SOURCE,
      title: title.slice(0, 300),
      company: plain(j?.companyName) || 'Company not listed',
      location: jobicyPlace(str(j?.jobGeo)),
      description: plain(j?.jobDescription) || plain(j?.jobExcerpt),
      url,
      postedAt,
      facts: { posted: postedAt ? postedAt.toISOString().slice(0, 10) : undefined },
    })
  }
  return out
}

/** Read the whole list, following their cursor, and sync it. Closes what's gone only after a full read. */
export async function pullJobicy(db: Db, { fetchFn = fetch, now = new Date() }: { fetchFn?: typeof fetch; now?: Date } = {}): Promise<SyncResult> {
  const jobs: ReturnType<typeof parseJobicy> = []
  let cursor: string | null = null
  let complete = false
  for (let page = 0; page < MAX_PAGES; page++) {
    const url: string = cursor ? `${API}&cursor=${encodeURIComponent(cursor)}` : API
    const res = await fetchFn(url, { headers: { accept: 'application/json', 'user-agent': 'ReWork job feed' }, signal: AbortSignal.timeout(20_000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    jobs.push(...parseJobicy(data))
    cursor = data?.hasMore && str(data?.nextCursor) ? str(data.nextCursor) : null
    if (!cursor) {
      complete = true
      break
    }
  }
  return syncBoard(
    db,
    JOBICY_BOARD,
    jobs.map((j) => toJobRow(j, now)),
    { complete: complete && jobs.length > 0, now }
  )
}
