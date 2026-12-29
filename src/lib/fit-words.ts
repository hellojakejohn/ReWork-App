// Tailor words for a fit score, shared by the public fit check (/fit), the Tailor card's fit
// check and share cards. Client-safe, no imports.

export type FitVerdict = 'tailored' | 'close' | 'alterations' | 'rework'

export function verdictFor(score: number): FitVerdict {
  if (score >= 70) return 'tailored'
  if (score >= 50) return 'close'
  if (score >= 30) return 'alterations'
  return 'rework'
}

export const VERDICT_WORDS: Record<FitVerdict, { title: string; body: string }> = {
  tailored: { title: 'Fits like it was made for you.', body: "Your resume already speaks this job's language. A tailor sharpens it." },
  close: { title: "Close. A few tucks and it's ready.", body: 'Most of what they want is there. Tailoring puts it in their words.' },
  alterations: { title: 'Needs alterations.', body: 'You have more than this shows. Tailoring leads with what matches.' },
  rework: { title: 'This one needs a real rework.', body: "Check the list below: if you have these skills, your resume isn't saying so yet." },
}

/** The three piles, named the same everywhere. */
export const PILES = {
  present: { title: 'Fits', hint: 'In your resume, in their words.' },
  related: { title: 'Fits, in other words', hint: 'You have it, said differently. A tailor uses their words.' },
  missing: { title: 'Needs alterations', hint: "Not in your resume. We never add these for you, but if you have them, tell us." },
} as const

/** How many of the job's keywords the resume shows, in the job's words or in other words. */
export interface FitSummary {
  shown: number
  total: number
  /** Of the first TOP_N keywords (the list is ordered with what the post stresses first). */
  topShown: number
  topTotal: number
}

export const TOP_N = 8

export function fitSummary(r: { keywords?: string[]; present: string[]; related: string[]; missing: string[] }): FitSummary {
  const shownSet = new Set([...r.present, ...r.related])
  const keywords = r.keywords?.length ? r.keywords : [...r.present, ...r.related, ...r.missing]
  const top = keywords.slice(0, TOP_N)
  return { shown: shownSet.size, total: keywords.length, topShown: top.filter((k) => shownSet.has(k)).length, topTotal: top.length }
}

/**
 * What the /fit page says about the number. It names what is measured (the job's keywords on
 * the resume), never says "rework" or "bad fit", and leaves the percent the tailor uses alone.
 */
export const FIT_PAGE_WORDS: Record<FitVerdict, { title: string; body: string }> = {
  tailored: { title: "Your resume speaks this job's language.", body: 'Most of the skills it asks for are on your resume in its words.' },
  close: { title: 'Most of what they ask for is there.', body: 'A few of their words are missing or said differently. Tailoring puts them in.' },
  alterations: { title: 'Some of what they ask for is there.', body: 'Check the gaps below. If you have a skill, say it in the job\'s words.' },
  rework: { title: "Few of this job's keywords are on your resume yet.", body: "That says what your resume shows, not whether you're qualified. If you have the skills below, say so in the job's words." },
}
