// The public fit check ("Take your measurements", /fit): paste a job, add a resume, see how
// well it fits. No account, nothing saved. Server only.
//
// Cost and abuse: the resume is read with plain text extraction (no model). The only model
// call is the job's keyword list, on the free-tier model, logged as a free ai_call so the
// global free ceiling covers it. On top: a daily cap on public checks for everyone, a
// per-visitor speed bump (route), and a small in-memory cache so the same job post is
// only read once per server instance.
import { createHash } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { startOfUtcDay } from '@/lib/daily-ceiling'
import { hasExactKeyword, keywordCoverage, keywordWeight } from '@/lib/keyword-coverage'
import type { KeywordCoverage } from '@/types/tailor'
import { normalizeSpace } from '@/lib/resume-text'
import { verdictFor, type FitVerdict } from '@/lib/fit-words'

export { verdictFor }

/** Model calls the public fit check may make per UTC day, for everyone. PUBLIC_FIT_DAILY_MAX overrides it.
 *  A call is ~$0.003 to $0.011 (Sonnet 5.5, a 1k to 5k token job post), so 800 is at most ~$9 a day. */
export const PUBLIC_FIT_DAILY_DEFAULT = 800
export function publicFitDailyMax(): number {
  const n = Number(process.env.PUBLIC_FIT_DAILY_MAX?.trim())
  return Number.isFinite(n) && n >= 0 && process.env.PUBLIC_FIT_DAILY_MAX?.trim() ? Math.floor(n) : PUBLIC_FIT_DAILY_DEFAULT
}
/** Per visitor, per hour, on model calls (cached jobs are free and don't count). */
export const PUBLIC_FIT_VISITOR_HOURLY = 8
export const PUBLIC_FIT_VISITOR_MESSAGE = "You've run a lot of fit checks in the last hour. Try again later, or sign up free to keep going."
export const PUBLIC_FIT_LIMIT_MESSAGE = "The free fit check is busy today. Sign up free to check your fit on any job, or try again tomorrow."
export const MIN_JOB_CHARS = 200
export const MIN_RESUME_CHARS = 200

/** How many public fit model calls were started today (UTC), failures included. Null if unreadable (fail closed). */
export async function publicFitsToday(now = new Date()): Promise<number | null> {
  try {
    return await prisma.event.count({ where: { name: 'fit_attempt', createdAt: { gte: startOfUtcDay(now) } } })
  } catch {
    return null
  }
}

export async function publicFitOpen(now = new Date()): Promise<boolean> {
  const count = await publicFitsToday(now)
  return count !== null && count < publicFitDailyMax()
}

// ---------- job keyword cache (per server instance) ----------

const CACHE_MAX = 300
const cache = new Map<string, string[]>()

export function jobKey(description: string): string {
  return createHash('sha256').update(normalizeSpace(description).toLowerCase()).digest('hex')
}

export function cachedKeywords(key: string): string[] | null {
  const hit = cache.get(key)
  if (!hit) return null
  cache.delete(key)
  cache.set(key, hit)
  return hit
}

const altCache = new Map<string, Record<string, string[]>>()
export function cachedAlternates(key: string): Record<string, string[]> | null {
  return altCache.get(key) ?? null
}
export function rememberAlternates(key: string, alternates: Record<string, string[]>): void {
  altCache.set(key, alternates)
  while (altCache.size > CACHE_MAX) altCache.delete(altCache.keys().next().value as string)
}

export function rememberKeywords(key: string, keywords: string[]): void {
  cache.set(key, keywords)
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string)
}

// ---------- the result ----------

export interface PublicFit extends KeywordCoverage {
  keywords: string[]
  /** A word for the score, tailor style. */
  verdict: FitVerdict
  /** Keywords the resume shows through an alternate the job post's model gave: keyword -> the alternate found. */
  via?: Record<string, string>
}

/** What a keyword shown only in other words earns toward the score (the job's own words earn 1). */
export const RELATED_CREDIT = 0.5

/** Weighted share (0-100) with "in other words" keywords counted at `credit`. */
export function creditedScore(keywords: string[], present: string[], related: string[], credit: number): number {
  if (keywords.length === 0) return 0
  let total = 0
  let got = 0
  keywords.forEach((k, i) => {
    const w = keywordWeight(i, keywords.length)
    total += w
    if (present.includes(k)) got += w
    else if (related.includes(k)) got += w * credit
  })
  return Math.round((got / total) * 100)
}

export interface PublicFitOptions {
  /** keyword -> alternates from the job post's model call. Matched against the resume here, never sent anywhere. */
  alternates?: Record<string, string[]>
  /** Score "in other words" keywords too, at this credit (0-1). Left out: the score counts only the job's own words. */
  relatedCredit?: number
}

export function publicFit(keywords: string[], resumeText: string, options: PublicFitOptions = {}): PublicFit {
  const coverage = keywordCoverage(keywords, resumeText)
  let { present, related, missing } = coverage
  const via: Record<string, string> = {}
  if (options.alternates) {
    const stillMissing: string[] = []
    const added: string[] = []
    for (const k of missing) {
      // Exact match of the alternate only: the alternate is already a reword, so no second round of fuzzy matching.
      const hit = (options.alternates[k] ?? []).find((alt) => hasExactKeyword(resumeText, alt))
      if (hit) {
        via[k] = hit
        added.push(k)
      } else stillMissing.push(k)
    }
    // Keep the job's order in each pile.
    related = keywords.filter((k) => related.includes(k) || added.includes(k))
    missing = stillMissing
  }
  const score = options.relatedCredit === undefined ? coverage.score : creditedScore(keywords, present, related, options.relatedCredit)
  return { score, present, related, missing, keywords, verdict: verdictFor(score), ...(Object.keys(via).length ? { via } : {}) }
}

/** The text of the resume the person uploaded (kept as `rawText` on the row's originalContent), or ''. */
export function savedResumeText(originalContent: unknown): string {
  if (!originalContent || typeof originalContent !== 'object') return ''
  const raw = (originalContent as { rawText?: unknown }).rawText
  return typeof raw === 'string' ? raw : ''
}
