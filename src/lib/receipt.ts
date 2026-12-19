// "Your receipt" on the Result card: what the tailor kept, added and left out, counted
// from the saved tailor report (changes, keyword coverage, fact-guard warnings). Pure and
// client-safe. Nothing here is estimated: a count the report doesn't support is null.
import type { BulletChange, FactGuardWarning } from '@/types/tailor'
import { weightedScore } from '@/lib/keyword-coverage'
import { fitFrom } from '@/lib/feed/match-reasons'

export interface ReceiptInput {
  changes: Pick<BulletChange, 'status'>[]
  keywords: { presentBefore: string[]; presentAfter: string[]; presentStart?: string[] | null }
  coverageBefore: number | null
  coverageAfter: number | null
  /** Before the skill check added the user's answers to the master; null when none were. */
  coverageStart?: number | null
  /** The same three on the fit % scale (src/lib/fit.ts), when the base is known. */
  fitBefore?: number | null
  fitAfter?: number | null
  fitStart?: number | null
  warnings: FactGuardWarning[]
}

/**
 * The job's starting point from the fit check, kept only when it is believable: a whole
 * score under the master's (the skill check only adds) and keywords the master covers.
 * Null otherwise, so the master snapshot stays the "before".
 */
export function startingPoint(
  start: unknown,
  master: { score: number; present: string[] },
  target: string[]
): { score: number; present: string[] } | null {
  if (!start || typeof start !== 'object') return null
  const { score, present } = start as { score?: unknown; present?: unknown }
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score >= master.score) return null
  if (!Array.isArray(present) || !present.every((k) => typeof k === 'string')) return null
  const kept = (present as string[]).filter((k) => target.includes(k) && master.present.includes(k))
  return { score, present: [...new Set(kept)] }
}

/** The "before" the receipt measures from: the start when recorded, else the master snapshot. */
function before(input: ReceiptInput): Pick<ReceiptInput, 'keywords' | 'coverageBefore' | 'fitBefore'> {
  if (typeof input.coverageStart !== 'number' || !input.keywords.presentStart) return input
  return {
    coverageBefore: input.coverageStart,
    fitBefore: input.fitStart ?? input.fitBefore ?? null,
    keywords: { presentBefore: input.keywords.presentStart, presentAfter: input.keywords.presentAfter },
  }
}

/** One claim the fact guard took out. */
export interface LeftOutClaim {
  key: string
  kind: FactGuardWarning['type']
  /** What the rewrite tried to say. */
  claim: string
  /** The plain-language follow-up shown under the struck claim. */
  question: string
  /**
   * Set when the claim came from a role or project bullet the master still has: "Add it"
   * can send the user's real number through the evidence interview for that bullet.
   */
  evidence: { section: 'roles' | 'projects'; entryId: string; bullet: string } | null
}

export interface Receipt {
  /** Share of the job's keywords the master covered, then the tailored resume. Null for older results. */
  match: { before: number; after: number } | null
  /** The fit % the user sees (title + level + keywords), before and after. Null when the job's title/level base isn't known. */
  fit: { before: number; after: number } | null
  kept: number
  /** Job keywords the tailored resume covers that the master didn't. Null for results saved before coverage was recorded. */
  keywordsAdded: number | null
  keywordsAddedList: string[]
  leftOut: LeftOutClaim[]
  /** Entries the model dropped that the fact guard put back. */
  restored: number
  /**
   * Always 0, by design: anything not supported by the resume (or the user's own
   * evidence answers) is reverted or removed by the fact guard before a result is saved.
   */
  invented: 0
}

export const REAL_NUMBER_QUESTION = "It isn't in your resume. If it's true, what's the real number?"

function question(w: FactGuardWarning): string {
  switch (w.type) {
    case 'new_number':
      return REAL_NUMBER_QUESTION
    case 'new_claim':
      return "The rewrite added this, but it isn't in your resume, so we cut it. If it's true, add it to your resume and tailor again."
    case 'skill_dropped':
      return "These aren't in your resume. If you have them, add them to your resume and tailor again."
    case 'entry_discarded':
      return "This isn't in your resume, so we didn't add it."
    case 'fact_restored':
      return w.restored ? `Your resume says "${w.restored}", so we kept that.` : 'Your resume says otherwise, so we kept what it says.'
    default:
      return ''
  }
}

/** Fact-guard warnings that took a claim out (everything except putting a dropped entry back). */
export function isLeftOut(w: FactGuardWarning): boolean {
  return w.type !== 'entry_restored' && !!w.attempted?.trim()
}

/** Keywords the tailored resume covers that the master didn't; null when the master's coverage wasn't recorded. */
export function newlyCoveredKeywords(input: Pick<ReceiptInput, 'keywords' | 'coverageBefore'>): string[] | null {
  const { presentBefore, presentAfter } = input.keywords
  // Older results didn't store what the master covered; don't count everything as new.
  const knowsBefore = presentBefore.length > 0 || input.coverageBefore === 0
  if (!knowsBefore) return null
  return presentAfter.filter((k) => !presentBefore.includes(k))
}

export function buildReceipt(input: ReceiptInput): Receipt {
  const from = before(input)
  const added = newlyCoveredKeywords(from)
  const leftOut = input.warnings.filter(isLeftOut).map((w, i): LeftOutClaim => {
    const canAsk = w.type === 'new_number' && (w.section === 'roles' || w.section === 'projects') && !!w.id && !!w.restored?.trim()
    return {
      key: `${i}:${w.type}:${w.id ?? w.section}`,
      kind: w.type,
      claim: w.attempted!.trim(),
      question: question(w),
      evidence: canAsk ? { section: w.section as 'roles' | 'projects', entryId: w.id!, bullet: w.restored!.trim() } : null,
    }
  })
  const match =
    added !== null && from.coverageBefore !== null && input.coverageAfter !== null
      ? { before: from.coverageBefore, after: input.coverageAfter }
      : null
  const fit =
    added !== null && typeof from.fitBefore === 'number' && typeof input.fitAfter === 'number'
      ? { before: from.fitBefore, after: input.fitAfter }
      : null
  return {
    match,
    fit,
    kept: input.changes.filter((c) => c.status === 'accepted').length,
    keywordsAdded: added === null ? null : added.length,
    keywordsAddedList: added ?? [],
    leftOut,
    restored: input.warnings.filter((w) => w.type === 'entry_restored').length,
    invented: 0,
  }
}

/**
 * When much of the job (40%+ by weight, 3+ keywords) isn't in the resume, tailoring can't
 * close the gap: only the user's own answers can. Returns the top missing keywords to name
 * in that nudge, most important first, or null.
 */
export function missingNudge(target: string[], missing: string[]): string[] | null {
  if (missing.length < 3 || weightedScore(target, missing) < 40) return null
  return target.filter((k) => missing.includes(k)).slice(0, 3)
}

/**
 * The missing job keywords that would add the most to the match if the user really has
 * them, biggest first, with the points each adds (each on its own, from where the tailored
 * resume is now). Only ranks; adding one still goes through the skill check.
 */
export function biggestGains(target: string[], presentAfter: string[], missing: string[], limit = 3): { keyword: string; gain: number }[] {
  const base = weightedScore(target, presentAfter)
  return target
    .filter((k) => missing.includes(k))
    .map((keyword) => ({ keyword, gain: weightedScore(target, [...presentAfter, keyword]) - base }))
    .filter((g) => g.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, limit)
}

/**
 * The same ranking on the fit % scale, the one number the user sees: what each missing keyword
 * would add to the fit shown now (the title and level part is read back from it). Empty when the
 * fit is already at its 97 top, or when a keyword adds less than a whole point.
 */
export function fitGains(target: string[], covered: string[], missing: string[], fitNow: number, limit = 3): { keyword: string; gain: number }[] {
  if (fitNow >= 97) return []
  const share = weightedScore(target, covered)
  const base = fitNow - Math.round(50 * Math.min(1, share / 55))
  return target
    .filter((k) => missing.includes(k))
    .map((keyword) => ({ keyword, gain: fitFrom(base, weightedScore(target, [...covered, keyword])) - fitNow }))
    .filter((g) => g.gain > 0)
    .sort((a, b) => b.gain - a.gain)
    .slice(0, limit)
}
