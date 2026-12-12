// Weekly board discovery: the board list grows on its own. Companies we already see through
// search and remote sources (Jobicy, Himalayas, Adzuna, Workday) often run a public Greenhouse,
// Lever or Ashby board too. Their names become slug guesses ("Acme Health, Inc." -> acmehealth,
// acme-health), each is tried once against the three public list APIs, and any board with a few
// open jobs is saved as a `board_discovered` event, which the daily pull then reads
// (discoveredBoards). Guesses tried are saved too, so nothing is retried for 90 days.
// Free: the same public APIs the daily pull uses, no keys, no model calls.
import type { PrismaClient } from '@prisma/client'
import { boardId, type BoardAts } from './boards'
import { BOARD_FOUND_EVENT, discoveredBoards } from './board-health'
import { LIST_BOARDS } from './board-list'

type Db = Pick<PrismaClient, 'event' | 'job'>

export const BOARD_PROBED_EVENT = 'board_probed'
/** Fewer open jobs than this: not worth a daily read. */
export const MIN_JOBS = 3
const SOURCES = ['jobicy', 'himalayas', 'adzuna', 'workday']
const RETRY_DAYS = 90

const SUFFIX = /\b(inc|llc|ltd|limited|gmbh|ag|sa|sas|bv|plc|corp|corporation|co|company|group|holdings|technologies|technology|labs|hq|io|ai)\b\.?/g

/** Slug guesses for a company name, most likely first. */
export function slugGuesses(name: string): string[] {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
  const words = base.replace(SUFFIX, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  const all = base.replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  const out = [words.join(''), words.join('-'), all.join('')].filter((s) => s.length >= 3 && s.length <= 40)
  return [...new Set(out)]
}

/** The lightest list call per ATS (Greenhouse without the job text). */
export function probeUrl(ats: BoardAts, slug: string): string {
  const s = encodeURIComponent(slug)
  if (ats === 'greenhouse') return `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`
  if (ats === 'lever') return `https://api.lever.co/v0/postings/${s}?mode=json`
  return `https://api.ashbyhq.com/posting-api/job-board/${s}`
}

/** How many listed jobs a board's list answer holds. */
export function countJobs(ats: BoardAts, data: unknown): number {
  const d = data as { jobs?: { isListed?: boolean }[] } | unknown[]
  if (ats === 'lever') return Array.isArray(d) ? d.length : 0
  const jobs = (d as { jobs?: { isListed?: boolean }[] })?.jobs
  if (!Array.isArray(jobs)) return 0
  return ats === 'ashby' ? jobs.filter((j) => j?.isListed !== false).length : jobs.length
}

export interface DiscoverSummary {
  names: number
  probed: number
  found: { board: string; jobs: number }[]
  ms: number
}

/**
 * One discovery run: up to `maxNames` company names not tried in 90 days, most open jobs first.
 * Each guess is tried on Greenhouse, Lever and Ashby, a few at a time, stopping before the deadline.
 */
export async function discoverBoards(
  db: Db,
  { fetchFn = fetch, now = new Date(), maxNames = 120, deadlineMs = 240_000, concurrency = 6 }: { fetchFn?: typeof fetch; now?: Date; maxNames?: number; deadlineMs?: number; concurrency?: number } = {}
): Promise<DiscoverSummary> {
  const started = Date.now()
  const since = new Date(now.getTime() - RETRY_DAYS * 86_400_000)
  const probed = await db.event.findMany({ where: { name: BOARD_PROBED_EVENT, createdAt: { gte: since } }, select: { props: true } })
  const tried = new Set(probed.map((p) => (p.props as { slug?: string } | null)?.slug).filter(Boolean) as string[])
  const known = new Set([...LIST_BOARDS, ...(await discoveredBoards(db, LIST_BOARDS))].map((b) => b.slug))

  const companies = await db.job.groupBy({
    by: ['company'],
    where: { source: { in: SOURCES }, closedAt: null },
    _count: { _all: true },
    orderBy: { _count: { company: 'desc' } },
    take: 2000,
  })
  const queue: string[] = []
  for (const c of companies) {
    if (queue.length >= maxNames) break
    if (!c.company || /not listed/i.test(c.company)) continue
    const guess = slugGuesses(c.company).find((s) => !tried.has(s) && !known.has(s))
    if (guess) {
      queue.push(guess)
      tried.add(guess)
    }
  }

  const sum: DiscoverSummary = { names: queue.length, probed: 0, found: [], ms: 0 }
  const done: string[] = []
  const worker = async () => {
    for (let slug = queue.shift(); slug; slug = queue.shift()) {
      if (Date.now() - started > deadlineMs) return
      for (const ats of ['greenhouse', 'lever', 'ashby'] as BoardAts[]) {
        const board = { ats, slug }
        try {
          const res = await fetchFn(probeUrl(ats, slug), { headers: { accept: 'application/json', 'user-agent': 'ReWork job feed' }, signal: AbortSignal.timeout(15_000) })
          if (!res.ok) continue
          const jobs = countJobs(ats, await res.json())
          if (jobs >= MIN_JOBS) {
            sum.found.push({ board: boardId(board), jobs })
            await db.event.create({ data: { name: BOARD_FOUND_EVENT, props: { ats, slug, jobs }, createdAt: now } })
            break
          }
        } catch {
          // A slow or broken answer is just "not found" this time.
        }
      }
      done.push(slug)
      sum.probed++
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
  if (done.length) await db.event.createMany({ data: done.map((slug) => ({ name: BOARD_PROBED_EVENT, props: { slug }, createdAt: now })) })
  sum.ms = Date.now() - started
  return sum
}
