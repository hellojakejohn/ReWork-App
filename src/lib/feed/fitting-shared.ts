// Pure side (safe in the browser) of the fitting; the database side is fitting.ts.
// The "fitting": the person's answers to the measurements step after the resume upload
// (target roles, level, where, words to skip). Roles and place live in FeedPrefs, the skip
// words in feed_filters (src/lib/feed/filters.ts); levels and the fitting's own status are one
// `feed_fitting` event row per user (no migration; the latest save wins). Server + pure helpers.
import { JUNIOR_RE } from './prefilter'

export const LEVELS = ['junior', 'mid', 'senior', 'staff', 'founding'] as const
export type Level = (typeof LEVELS)[number]
export const isLevel = (v: unknown): v is Level => typeof v === 'string' && (LEVELS as readonly string[]).includes(v)

export const LEVEL_LABEL: Record<Level, string> = { junior: 'Junior', mid: 'Mid', senior: 'Senior', staff: 'Staff / Lead', founding: 'Founding' }

export type FittingStatus = 'done' | 'skipped'
export interface Fitting {
  levels: Level[]
  status: FittingStatus | null
}

export function cleanLevels(input: unknown): Level[] {
  if (!Array.isArray(input)) return []
  return LEVELS.filter((l) => input.includes(l))
}

/** The level a job title says, or null when it doesn't say one ("Software Engineer"). */
export function levelOfTitle(title: string): Level | null {
  if (/\b(founding|founder|co-?founder)\b/i.test(title)) return 'founding'
  if (/\b(staff|principal|distinguished|architect|director|head of|vp|vice president|chief)\b/i.test(title)) return 'staff'
  if (/\b(senior|sr\.?|lead)\b/i.test(title)) return 'senior'
  if (JUNIOR_RE.test(title)) return 'junior'
  if (/\b(mid|mid-level|intermediate|ii)\b/i.test(title)) return 'mid'
  return null
}

/** Pre-fill for the level step: from the years on the resume and the latest title. */
export function suggestLevels(years: number, latestTitle = ''): Level[] {
  const own = levelOfTitle(latestTitle)
  if (own === 'junior') return ['junior']
  if (own === 'senior') return ['senior']
  if (own === 'staff') return ['staff']
  if (years < 2) return ['junior']
  if (years < 5) return ['mid']
  if (years < 9) return ['senior']
  return ['senior', 'staff']
}

/** Does a job at this title fit the levels they picked? A title with no level always does. */
export function levelFit(title: string, levels: Level[]): { fits: boolean; level: Level | null } {
  const level = levelOfTitle(title)
  if (!levels.length || !level) return { fits: true, level }
  return { fits: levels.includes(level), level }
}

/** Rank points for the matcher's ordering, from the picked levels (order only, never the shown %). */
export function levelRankAdjust(title: string, levels: Level[]): number {
  if (!levels.length) return 0
  const { fits, level } = levelFit(title, levels)
  if (!level) return 0
  return fits ? 10 : -20
}
