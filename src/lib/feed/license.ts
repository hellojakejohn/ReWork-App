// Nurse license check for remote jobs. A remote RN job usually asks for an active license in
// named states, or a multistate (Nurse Licensure Compact, NLC) license. Someone licensed in
// Minnesota (not a compact state) can't take "TX or compact" the way someone in Texas can.
//  - What the job needs comes from the ad text (licenseNeed), only for nursing titles and only
//    for remote jobs: an on-site job is in the person's own state anyway.
//  - What the person holds comes from their resume (personLicense): license states named in
//    certifications, headline or summary. Not named: we use their home state as a guess.
//  - licenseCheck says 'ok', 'note' (show it with a plain line about the license) or 'out'.
//    'out' (HIDE_UNCOVERED, off for now) would be only a license we READ on the resume, against a
//    job that names states and offers no compact or "any state" way in. Otherwise a note.
// No model, no network. The compact list changes a few times a year: re-check nursecompact.com.
import { familiesInGroup } from './title-families'
import { US_STATE_CODES, usState } from './prefilter'
import type { ParsedResume } from '@/types/parsed-resume'

/**
 * Fully implemented Nurse Licensure Compact states (Dec 28 2026, nurseslabs.com updated Nov 24
 * 2026: 40 states; CT since Oct 2025). Enacted but not yet issuing: MA, GU, VI. Pending: MI, DC.
 * Not members: CA, NY, IL, OR, NV, MN, AK, HI.
 */
export const NLC_STATES: ReadonlySet<string> = new Set([
  'AL', 'AZ', 'AR', 'CO', 'CT', 'DE', 'FL', 'GA', 'ID', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MS', 'MO', 'MT', 'NE',
  'NH', 'NJ', 'NM', 'NC', 'ND', 'OH', 'OK', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
])

const NURSING = new Set(['nursing-rn', 'nursing-lpn', 'nursing-np', 'nursing-advanced'])
const CODES = new Set(Object.values(US_STATE_CODES))
// Longest names first so "west virginia" is read before "virginia".
const NAMES = Object.entries(US_STATE_CODES).sort((a, b) => b[0].length - a[0].length)

export interface LicenseNeed {
  /** States whose license the ad names. */
  states: string[]
  /** The ad takes a multistate (compact) license. */
  compact: boolean
  /** The ad takes a license from any state or "your state of residence". */
  anyState: boolean
}

export interface PersonLicense {
  /** License states read from the resume (certifications, headline, summary). */
  states: string[]
  compact: boolean
  /** Home state, a guess at the license state. */
  home: string | null
}

/**
 * Hiding a job rests on the compact list, and the official page (nursecompact.com) only gives
 * the count (43 jurisdictions), not the states: the list here matches NCSBN-sourced pages
 * (compactstates.com reviewed Jun 17 2026, vivian.com Dec 4 2026, nurseslabs.com Nov 24 2026)
 * but not the official map PDF. Until someone checks it there, a license that can't cover a
 * job only adds a note. Flip to true to hide named-state jobs again.
 */
export const HIDE_UNCOVERED = false

export type LicenseResult = { status: 'ok' } | { status: 'note'; note: string } | { status: 'out' }

function statesNamed(text: string): string[] {
  const found = new Set<string>()
  let rest = text.toLowerCase()
  for (const [name, code] of NAMES) {
    const re = new RegExp(`\\b${name}\\b`, 'g')
    if (re.test(rest)) {
      found.add(code)
      rest = rest.replace(re, ' ')
    }
  }
  return [...found]
}

// "license in TX, FL or OH", "licensed in CA/NV": a short list of two-letter codes after in/for.
const CODE_LIST = /\blicen[sc]\w*[^.]{0,30}?\b(?:in|for|from)\s+((?:[A-Z]{2})(?:\s*(?:,|\/|and|or|&)\s*[A-Z]{2})*)\b/g
const CODE_LICENSE = /\b([A-Z]{2})\s+(?:RN|LPN|LVN|nursing|nurse|state)\s+licen[sc]/g
const COMPACT = /\b(?:nlc|enlc|(?:nurse )?licensure compact|compact (?:state )?licen[sc]\w*|compact states?|multi-?state)\b/i
const ANY_STATE =
  /\b(?:any|all)\s+(?:u\.?s\.?\s+)?states?\b|state of (?:residen\w+|your residen\w+)|your (?:home |resident |primary )?state|state (?:where|in which) you (?:reside|live)|primary state of residen\w+|state you (?:live|reside) in/i

function codesIn(text: string): string[] {
  const out = new Set<string>()
  for (const m of text.matchAll(CODE_LIST)) for (const c of m[1].split(/[^A-Z]+/)) if (CODES.has(c)) out.add(c)
  for (const m of text.matchAll(CODE_LICENSE)) if (CODES.has(m[1])) out.add(m[1])
  return [...out]
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

const LICENSE_TALK = /\b(active|current|valid|unrestricted|unencumbered|hold|holds|required|require|requires|must|licensed|good standing|eligib\w+)\b/i

/**
 * What licence a remote nursing job asks for, or null when it isn't a remote nursing job or the
 * ad says nothing specific ("valid RN license" alone needs no note: everyone has one).
 */
export function licenseNeed(job: { title: string; description: string; remote: boolean }): LicenseNeed | null {
  if (!job.remote) return null
  if (!familiesInGroup(job.title, 'health').some((f) => NURSING.has(f))) return null
  // License sentences, plus a bare "NLC accepted" (no word "license" in it).
  const talk = sentences(job.description).filter((s) => (/licen[sc]/i.test(s) && LICENSE_TALK.test(s)) || /\b(?:nlc|enlc|licensure compact|compact (?:state )?licen[sc]\w*)\b/i.test(s))
  if (!talk.length) return null
  const text = talk.join(' ')
  const states = [...new Set([...statesNamed(text), ...codesIn(text)])]
  const compact = COMPACT.test(text)
  const anyState = ANY_STATE.test(text)
  if (!states.length && !compact) return null
  return { states, compact, anyState }
}

const LICENSE_CERT = /licen[sc]|\b(?:RN|LPN|LVN|NP|APRN|CNP|CRNA|FNP)\b|nurs|board of/i

/** The license states and compact status a resume shows, plus the home-state guess. */
export function personLicense(resume: Pick<ParsedResume, 'contact' | 'certifications' | 'summary'>): PersonLicense {
  const parts = [
    ...(resume.certifications ?? []).map((c) => `${c.name} ${c.issuer}`),
    resume.contact?.headline ?? '',
    ...sentences(resume.summary ?? '').filter((s) => /licen[sc]/i.test(s)),
  ].filter((t) => LICENSE_CERT.test(t))
  const states = new Set<string>()
  let compact = false
  for (const t of parts) {
    for (const c of statesNamed(t)) states.add(c)
    for (const m of t.matchAll(/\b(?:RN|LPN|LVN|NP|APRN)\s*[-(,:]?\s*\(?([A-Z]{2})\)?\b/g)) if (CODES.has(m[1])) states.add(m[1])
    for (const m of t.matchAll(/\b([A-Z]{2})\s*(?:RN|LPN|LVN|NP|APRN|license|licensed)\b/g)) if (CODES.has(m[1])) states.add(m[1])
    if (COMPACT.test(t)) compact = true
  }
  return { states: [...states], compact, home: usState(resume.contact?.location ?? '') }
}

const list = (states: string[]) => (states.length <= 2 ? states.join(' or ') : `${states.slice(0, -1).join(', ')} or ${states[states.length - 1]}`)

function noteFor(need: LicenseNeed): string {
  if (need.states.length && need.compact) return `Needs an active license in ${list(need.states)} or a multistate (compact) license`
  if (need.states.length) return `Needs an active license in ${list(need.states)}`
  return 'Needs a multistate (compact) nurse license'
}

/** Can someone licensed in these states work this job? (Compact: a license in a compact state covers the others.) */
function eligible(need: LicenseNeed, states: string[]): boolean {
  if (need.anyState) return true
  if (states.some((s) => need.states.includes(s))) return true
  const compactHolder = states.some((s) => NLC_STATES.has(s))
  if (!compactHolder) return false
  return need.compact || need.states.some((s) => NLC_STATES.has(s))
}

export function licenseCheck(need: LicenseNeed | null, person: PersonLicense | null): LicenseResult {
  if (!need) return { status: 'ok' }
  const note = noteFor(need)
  // We read their license on the resume: they either can take it or can't.
  if (person?.states.length) {
    if (eligible(need, person.states)) return { status: 'ok' }
    // Out only when the ad names states and has no compact or any-state way in. Otherwise the
    // compact road may still exist (a MN nurse can get a TX license), so show it with the note.
    return HIDE_UNCOVERED && need.states.length && !need.compact && !need.anyState ? { status: 'out' } : { status: 'note', note }
  }
  // Only a guess (home state) or nothing: never hide, say what it needs.
  if (person?.home && eligible(need, [person.home])) return { status: 'ok' }
  return { status: 'note', note }
}
