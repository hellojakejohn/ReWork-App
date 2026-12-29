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
import { keywordCoverage } from '@/lib/keyword-coverage'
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

export function rememberKeywords(key: string, keywords: string[]): void {
  cache.set(key, keywords)
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string)
}

// ---------- the result ----------

export interface PublicFit extends KeywordCoverage {
  keywords: string[]
  /** A word for the score, tailor style. */
  verdict: FitVerdict
}

export function publicFit(keywords: string[], resumeText: string): PublicFit {
  const coverage = keywordCoverage(keywords, resumeText)
  return { ...coverage, keywords, verdict: verdictFor(coverage.score) }
}


/** The text of the resume the person uploaded (kept as `rawText` on the row's originalContent), or ''. */
export function savedResumeText(originalContent: unknown): string {
  if (!originalContent || typeof originalContent !== 'object') return ''
  const raw = (originalContent as { rawText?: unknown }).rawText
  return typeof raw === 'string' ? raw : ''
}
