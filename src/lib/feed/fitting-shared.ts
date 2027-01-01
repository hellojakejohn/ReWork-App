// Pure side (safe in the browser) of the fitting; the database side is fitting.ts.
// The "fitting": the person's answers to the measurements step after the resume upload
// (target roles, level, where, words to skip). Roles and place live in FeedPrefs, the skip
// words in feed_filters (src/lib/feed/filters.ts); levels and the fitting's own status are one
// `feed_fitting` event row per user (no migration; the latest save wins). Server + pure helpers.
import { JUNIOR_RE, LEAD, PLAIN_STAFF } from './prefilter'

export const LEVELS = ['junior', 'mid', 'senior', 'manager', 'staff', 'director', 'founding'] as const
export type Level = (typeof LEVELS)[number]
export const isLevel = (v: unknown): v is Level => typeof v === 'string' && (LEVELS as readonly string[]).includes(v)

export const LEVEL_LABEL: Record<Level, string> = { junior: 'Junior', mid: 'Mid', senior: 'Senior', manager: 'Manager', staff: 'Staff / Principal', director: 'Director+', founding: 'Founding' }

export type FittingStatus = 'done' | 'skipped'
export interface Fitting {
  levels: Level[]
  status: FittingStatus | null
  /** The job they're after, in their own words ("remote ops job, open to research"). Outranks the resume's titles. */
  want: string
}

export const MAX_WANT = 300

/** Their own words, trimmed to one tidy line of at most MAX_WANT characters. */
export function cleanWant(input: unknown): string {
  return typeof input === 'string' ? input.replace(/\s+/g, ' ').trim().slice(0, MAX_WANT) : ''
}

export function cleanLevels(input: unknown): Level[] {
  if (!Array.isArray(input)) return []
  return LEVELS.filter((l) => input.includes(l))
}

/** The level a job title says, or null when it doesn't say one ("Software Engineer"). */
export function levelOfTitle(title: string): Level | null {
  if (/\b(founding|founder|co-?founder)\b/i.test(title)) return 'founding'
  if (/\b(director|head of|vp|vice president|chief)\b/i.test(title)) return 'director'
  // A school principal is not a principal engineer.
  const schoolPrincipal = /\b(school|academy|elementary|middle|high|k-?12|charter)\b/i.test(title)
  if (new RegExp(String.raw`\b(${PLAIN_STAFF}|distinguished|architect)\b`, 'i').test(title) || (!schoolPrincipal && /\bprincipal\b/i.test(title))) return 'staff'
  // A sales/retail/service associate is an entry-level job; "Associate Attorney" is not.
  if (/\b(sales|retail|store|customer (?:service|care)|guest service|stock|warehouse|floor|team) associate\b/i.test(title)) return 'junior'
  const managerial = /\b(manager|supervisor)\b/i.test(title) && !/\b(assistant|associate)\s+(\w+\s+)?manager\b/i.test(title)
  // "Junior Social Media Manager" is a junior job; "Senior Engineering Manager" is a manager one.
  if (JUNIOR_RE.test(title)) return 'junior'
  if (managerial && /\b(senior|sr\.?)\b/i.test(title)) return 'manager'
  if (new RegExp(String.raw`\b(senior|sr\.?|${LEAD}|master (?:electrician|plumber|carpenter|mechanic|technician|barber)|iii|level 3|l3)\b`, 'i').test(title)) return 'senior'
  if (managerial) return 'manager'
  if (/\b(mid|mid-level|intermediate|ii|level 2|l2)\b/i.test(title)) return 'mid'
  return null
}

/**
 * "Accounting Executive", "Marketing Executive": in India, the UK and much of Asia-Pacific that is
 * an entry or mid-level job title, not a senior one. Only a plain "<field> Executive" counts (a
 * "Senior"/"Chief"/"Executive Director" title already reads as its own level above).
 */
function isPlainExecutiveTitle(title: string): boolean {
  const t = title.trim()
  if (!/\bexecutive\s*$/i.test(t)) return false
  return !/\b(senior|sr\.?|chief|head|director|vice president|vp|lead|principal|staff|executive vice)\b/i.test(t)
}

/** Pre-fill for the level step: from the years on the resume and the latest title. */
export function suggestLevels(years: number, latestTitle = ''): Level[] {
  const own = levelOfTitle(latestTitle)
  if (own === 'junior') return ['junior']
  if (own === 'senior') return ['senior']
  if (own === 'staff') return ['staff']
  if (own === 'manager') return ['manager']
  if (own === 'director') return ['director']
  // A plain "<field> Executive" title never pre-fills Senior/Staff, however many years are on the resume.
  if (isPlainExecutiveTitle(latestTitle)) return years < 3 ? ['junior', 'mid'] : ['mid', 'senior']
  if (years < 2) return ['junior']
  if (years < 5) return ['mid']
  if (years < 9) return ['senior']
  return ['senior', 'staff']
}

/** Does a job at this title fit the levels they picked? A title with no level always does. */
export function levelFit(title: string, levels: Level[]): { fits: boolean; level: Level | null } {
  const level = levelOfTitle(title)
  if (!levels.length || !level) return { fits: true, level }
  return { fits: LEVEL_FITS[level].some((l) => levels.includes(l)), level }
}

/**
 * The picked levels a job at each level fits. A manager job is senior-track, so it also fits
 * Senior/Staff/Director picks (only Junior/Mid-only picks rule it out); a director job also fits
 * a Staff pick, which is what "Staff / Lead" covered before Director+ existed.
 */
const LEVEL_FITS: Record<Level, Level[]> = {
  junior: ['junior'],
  mid: ['mid'],
  senior: ['senior'],
  manager: ['manager', 'senior', 'staff', 'director'],
  staff: ['staff'],
  director: ['director', 'staff'],
  founding: ['founding'],
}

/** Where each level sits on one ladder. A manager job sits between Senior and Staff; founding roles near Staff. */
const LADDER: Record<Level, number> = { junior: 0, mid: 1, senior: 2, manager: 2.5, staff: 3, founding: 3, director: 4 }

/**
 * How many steps a job's level is from the nearest level they picked (0 = it fits). "Senior" and
 * a Mid job is 1 step; Senior and a Junior job is 2. Null when the title names no level.
 */
export function levelDistance(title: string, levels: Level[]): number | null {
  const level = levelOfTitle(title)
  if (!levels.length || !level) return null
  if (LEVEL_FITS[level].some((l) => levels.includes(l))) return 0
  return Math.min(...levels.map((l) => Math.abs(LADDER[level] - LADDER[l])))
}

/** One step off what they picked (a Mid job for a Senior pick): worth seeing, not worth burying. */
export const isNearLevel = (title: string, levels: Level[]): boolean => {
  const d = levelDistance(title, levels)
  return d !== null && d > 0 && d <= 1
}

/**
 * Rank points for the matcher's ordering, from the picked levels (order only, never the shown %).
 * A level they picked gets +10; one step away only -4 (people apply a level up or down all the
 * time, and a higher-paying neighbour is often the better job); two steps -14; further -20.
 */
export function levelRankAdjust(title: string, levels: Level[]): number {
  const d = levelDistance(title, levels)
  if (d === null) return 0
  if (d === 0) return 10
  return d <= 1 ? -4 : d <= 2 ? -14 : -20
}

const FOUNDING_FIELDS = /engineer|developer|software|product|design|data|\bai\b|\bml\b|devops|sre|architect|founding|startup|growth|gtm/i

/** Level chips to offer: "Founding" only for startup-type roles (or when it's already picked). */
export function levelChoices(titles: string[], picked: Level[]): Level[] {
  const showFounding = picked.includes('founding') || !titles.length || titles.some((t) => FOUNDING_FIELDS.test(t))
  return LEVELS.filter((l) => l !== 'founding' || showFounding)
}
