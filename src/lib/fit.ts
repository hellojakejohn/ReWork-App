// The fit % for a tailored job, from the same pieces the match cards use (match-reasons.ts):
// base (title + level, what a tailor can't change) plus the keyword match. One function, so
// the card's forecast, the Tailor step, the Result tag and the emails always agree.
import type { ParsedResume } from '@/types/parsed-resume'
import { fitBase, fitFrom, matchWhy } from '@/lib/feed/match-reasons'
import { searchTitles } from '@/lib/feed/match'
import { yearsOf } from '@/lib/feed/prefilter'
import { masterToParsed } from '@/lib/master-resume'
import type { Level } from '@/lib/feed/fitting-shared'

/** Title + level points for this job and this resume (target titles, else the latest title). */
export function fitBaseFor(jobTitle: string, resume: ParsedResume, targetTitles: string[] = [], levels: Level[] = []): number {
  const wanted = searchTitles(resume, { targetTitles, workplace: 'both' })
  const why = matchWhy(jobTitle, { present: [], related: [], missing: [] }, wanted, yearsOf(resume), levels)
  return fitBase(why)
}

/** Identifies the inputs of a stored fit base, so it is recomputed when titles or levels change. */
export function fitKeyOf(targetTitles: string[], levels: Level[]): string {
  return `${[...levels].sort().join(',')}|${targetTitles.map((t) => t.trim().toLowerCase()).join(',')}`
}

/** The same, from a stored master snapshot (older applications that never saved the base). */
export function fitBaseFromMaster(jobTitle: string, master: unknown, targetTitles: string[] = [], levels: Level[] = []): number | null {
  if (!master || typeof master !== 'object') return null
  try {
    return fitBaseFor(jobTitle, masterToParsed(master as Parameters<typeof masterToParsed>[0]), targetTitles, levels)
  } catch {
    return null
  }
}

export { fitFrom }
