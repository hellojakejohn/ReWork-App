// Why a job is a match, in three short parts: title, skills, level. Worked out when the list
// loads (no model, nothing stored), from the same rules the matcher ranks with.
import { JUNIOR_RE, SENIOR_RE, titleWords } from './prefilter'
import { sameFamily } from './title-families'
import { bandMismatch, subjectMismatch } from './grade-bands'
import { LEVEL_LABEL, isNearLevel, levelFit, type Level } from './fitting-shared'

export interface MatchWhy {
  title: { fit: 'close' | 'partly' | 'different'; wanted: string | null }
  /** Key skills of the job: shown in its words, shown in other words, out of all. */
  skills: { have: number; other: number; of: number }
  level: { fits: boolean; note: string; /** Not a picked level but one step from it: shown plainly, scored a little lower. */ near?: boolean }
}

/** wanted: the titles they search for (target titles, else latest title). years: from the resume. */
export function matchWhy(
  jobTitle: string,
  m: { present: string[]; related: string[]; missing: string[] },
  wanted: string[],
  years: number,
  /** What they picked in the fitting. When set it decides the level line, not the resume's years. */
  levels: Level[] = []
): MatchWhy {
  const job = new Set(titleWords(jobTitle))
  let best = 0
  let bestTitle: string | null = wanted[0] ?? null
  for (const t of wanted) {
    const words = [...new Set(titleWords(t))]
    // The same job in other words ("Curriculum Developer" for "Instructional Designer") is a close title.
    const fit = sameFamily(jobTitle, t) ? 1 : words.length ? words.filter((w) => job.has(w)).length / words.length : 0
    if (fit > best) [best, bestTitle] = [fit, t]
  }
  const fit = bandMismatch(jobTitle, wanted) || subjectMismatch(jobTitle, wanted) ? 'different' : best >= 0.99 ? 'close' : best > 0 ? 'partly' : 'different'

  const of = m.present.length + m.related.length + m.missing.length
  const skills = { have: m.present.length, other: m.related.length, of }

  const yrs = `${years} year${years === 1 ? '' : 's'}`
  let level: MatchWhy['level']
  const picked = levels.length ? levelFit(jobTitle, levels) : null
  if (picked?.level) {
    const name = LEVEL_LABEL[picked.level]
    // Manager jobs rank with senior picks (levelFit) but are a step up: a person who picked only
    // Senior is not at Manager yet, so the fit shows it ("Senior Manager, Technical Accounting").
    const stepUp = picked.fits && picked.level === 'manager' && !levels.some((l) => l === 'manager' || l === 'staff' || l === 'director')
    level = stepUp
      ? { fits: false, note: `${name} role, a step up from the level you picked` }
      : picked.fits ? { fits: true, note: `${name} role, a level you picked` }
      : isNearLevel(jobTitle, levels) ? { fits: false, near: true, note: `${name} role, one step from the level you picked` }
      : { fits: false, note: `${name} role, not a level you picked` }
  } else if (picked) level = { fits: true, note: 'No level in the title' }
  else if (SENIOR_RE.test(jobTitle)) level = years >= 5 ? { fits: true, note: `Senior role, fits your ${yrs}` } : { fits: false, note: `Senior role, your resume shows ${yrs}` }
  else if (JUNIOR_RE.test(jobTitle)) level = years >= 3 ? { fits: false, note: `Entry level, below your ${yrs}` } : { fits: true, note: 'Entry level, fits where you are' }
  else level = { fits: true, note: 'No level in the title' }

  return { title: { fit, wanted: bestTitle }, skills, level }
}

const TITLE_FIT_TEXT = { close: 'Title matches', partly: 'Title partly matches', different: 'Different title' } as const

/** The same reasons as one plain line, for email: "Title matches your Operations Coordinator search · 6 of 9 key skills, 2 more in other words · Senior role, fits your 6 years". */
export function matchWhyText(w: MatchWhy): string {
  const title = w.title.wanted && w.title.fit !== 'different' ? `${TITLE_FIT_TEXT[w.title.fit]} your ${w.title.wanted} search` : TITLE_FIT_TEXT[w.title.fit]
  const skills = w.skills.of > 0 ? `${w.skills.have} of ${w.skills.of} key skills${w.skills.other > 0 ? `, ${w.skills.other} more in other words` : ''}` : ''
  // "No level in the title" says nothing useful in an email.
  const level = w.level.note === 'No level in the title' ? '' : w.level.note
  return [title, skills, level].filter(Boolean).join(' \u00b7 ')
}

export type FitLabel = 'Strong' | 'Good' | 'Stretch'

/**
 * The fit % people see: a blend, not just the skill words. The raw skill share counts a job's
 * 10-20 key skills, many of them the company's own tools, so even a strong candidate rarely
 * passes 50 and a same-field remote job read as 20%. Now: title family 35, level 15, skills 50
 * (skills saturate at a 55% share, which is already a very strong overlap). A same-field job
 * you are eligible for lands about 55-70 and a strong overlap 80-90. Region eligibility is
 * decided earlier: jobs you can't take are never listed. Rank order is unchanged (matchRank).
 * Without the reasons (no resume context) it falls back to the raw skill share.
 */
export function blendedFit(keywordShare: number, why?: MatchWhy): number {
  if (!why) return keywordShare
  return fitFrom(fitBase(why), keywordShare)
}

/** The title + level part of the fit (0-50): what a tailor can't change. */
export function fitBase(why: MatchWhy): number {
  const title = why.title.fit === 'close' ? 1 : why.title.fit === 'partly' ? 0.6 : 0.2
  const level = why.level.fits ? 1 : why.level.near ? 0.8 : 0.5
  return 35 * title + 15 * level
}

/** The fit % from that base and the keyword match (0-100): the one function every screen uses. */
export function fitFrom(base: number, keywordShare: number): number {
  return Math.min(97, Math.round(base + 50 * Math.min(1, keywordShare / 55)))
}

/** A plain word next to the %, from the blended fit: 80+ Strong, 60+ Good, else Stretch. */
export function fitLabel(blended: number): FitLabel {
  return blended >= 80 ? 'Strong' : blended >= 60 ? 'Good' : 'Stretch'
}

/** An ad shorter than this (or a search engine's preview) is a stub: a handful of words, not the job. */
export const THIN_AD_CHARS = 700
/** The most a stub can score. Strong (80+) takes the whole ad: a few matching words in a 500 character preview is not earned. */
export const THIN_AD_CAP = 79

export function isThinAd(description: string | null | undefined, source?: string | null): boolean {
  return source === 'adzuna' || (description ?? '').length < THIN_AD_CHARS
}

/** The fit % of a job whose full ad we have not read: never past THIN_AD_CAP. */
export function capThin(fit: number, thin: boolean): number {
  return thin ? Math.min(fit, THIN_AD_CAP) : fit
}
