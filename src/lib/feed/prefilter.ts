// Job feed spike: the free first pass (no model). Scores a job against one resume by title,
// skills found in the post, seniority and location, so only the likely jobs get the paid
// keyword extraction. Deliberately loose: it ranks, the Job match decides.
import { hasKeyword } from '@/lib/keyword-coverage'
import { cleanTitle, conflicts, familiesOf, sameFamily, vetoedFor } from './title-families'
import { certifiedMismatch, specialtyMismatch } from './specialties'
import type { ParsedResume } from '@/types/parsed-resume'

export interface FeedPrefs {
  /** Titles the person wants next ("Operations Coordinator"). Career changers need this. */
  targetTitles?: string[]
  /** Accept on-site jobs only near home (same US state). Remote is always fine. */
  onsiteNearHomeOnly?: boolean
  /** They live outside the US: jobs elsewhere are theirs (region.ts decides which). */
  abroad?: boolean
}

export interface ResumeProfile {
  titleWords: Set<string>
  /** Each title they want (or held), as its own words: for titleFit. */
  titles?: string[][]
  /** Each wanted title's role words ("manager", "coordinator"), parallel to titles: for titleRelevant. */
  roles?: string[][]
  /** The titles as written, parallel to titles: for the title families. */
  raw?: string[]
  skills: string[]
  years: number
  homeState: string | null
}

export interface Prescore {
  score: number
  title: number
  skills: number
  skillHits: string[]
  remote: boolean
  dropped: string | null
}

const STOP = new Set(['and', 'of', 'the', 'for', 'to', 'in', 'a', 'an', 'with', 'i', 'ii', 'iii', 'iv', 'remote', 'us', 'usa', 'new', 'grad'])
const LEVEL = new Set(['senior', 'sr', 'staff', 'principal', 'lead', 'head', 'director', 'vp', 'chief', 'manager', 'junior', 'jr', 'associate', 'intern', 'mid', 'level'])
// Same job, different word. Kept tiny on purpose; the Job match does the real work.
const SAME: Record<string, string> = {
  developer: 'engineer',
  dev: 'engineer',
  swe: 'engineer',
  programmer: 'engineer',
  ops: 'operations',
  operational: 'operations',
  frontend: 'front',
  'front-end': 'front',
  backend: 'back',
  'back-end': 'back',
  fullstack: 'full',
  'full-stack': 'full',
  visual: 'graphic',
  administrative: 'executive',
  people: 'hr',
  rn: 'nurse',
  rns: 'nurse',
  nurses: 'nurse',
}

// The role word of a title ("Coordinator", "Assistant"). Sharing only this says nothing
// about the field: a Recruiting Coordinator job is no match for "Logistics Coordinator".
const ROLE_WORDS = new Set([
  'coordinator', 'assistant', 'specialist', 'analyst', 'representative', 'rep', 'administrator', 'officer', 'consultant',
  'advisor', 'agent', 'technician', 'clerk', 'partner', 'generalist', 'supervisor', 'owner', 'strategist', 'planner',
  'producer', 'operator', 'worker', 'professional', 'designer', 'instructor', 'trainer', 'coach', 'executive',
])
// Not role words on purpose: engineer, scientist, support. "Backend Engineer" is in the field
// of "Software Engineer", which shares only "engineer" with it. Designer is: a Product
// Designer job is no match for "Instructional Designer".
// Senior titles a person with fewer years is unlikely to land (they still see them lower).
// "Staff" is a level for engineers and designers ("Staff Engineer"), but "Staff Accountant" or
// "Staff Nurse" is an ordinary job: the word names the employee, not a rung above senior.
// "Shift Lead" and "Lead Barista" are first supervisory rungs, not a senior rung; "Master Electrician" is.
export const LEAD = String.raw`(?<!shift\s|crew\s|line\s|floor\s)lead(?!\s+(?:barista|cashier|server|cook|driver|associate|stocker|teller|bartender))`
export const PLAIN_STAFF = String.raw`(?<!technical\s)staff(?!\s+(?:accountant|nurse|rn|pharmacist|auditor|attorney|counsel|physician|therapist|assistant|writer|reporter|psychologist|social worker|dentist|veterinarian|associate|member|officer|sergeant|augmentation)\b)`
export const SENIOR_RE = new RegExp(String.raw`\b(senior|sr\.?|${PLAIN_STAFF}|principal|${LEAD}|master (?:electrician|plumber|carpenter|mechanic|technician|barber)|head of|director|vp|vice president|chief)\b`, 'i')
export const JUNIOR_RE = /\b(intern|internship|new grad|junior|jr\.?|entry[- ]level|apprentice)\b/i
const VERY_SENIOR_RE = new RegExp(String.raw`\b(${PLAIN_STAFF}|principal|distinguished|director|head of|executive (?:chef|producer|editor)|head chef|vp|vice president|chief)\b`, 'i')

/** Someone looking for a first job: under 2 years, or a target title that says intern or junior. */
export function wantsEntry(targetTitles: string[], years: number): boolean {
  return years < 2 || targetTitles.some((t) => JUNIOR_RE.test(t))
}

/**
 * Rank points for how well a job's level fits the person. A student sees internships first and
 * Staff roles last; someone with 8 years doesn't see internships first. Order only: the Job
 * match % never changes.
 */
export function levelAdjust(jobTitle: string, years: number, entry: boolean): number {
  if (VERY_SENIOR_RE.test(jobTitle)) return years >= 8 ? 0 : years >= 5 ? -10 : -30
  if (SENIOR_RE.test(jobTitle)) return years >= 5 ? 0 : entry ? -30 : -15
  if (JUNIOR_RE.test(jobTitle)) return entry ? 10 : years >= 3 ? -15 : 0
  return 0
}

export function titleWords(title: string): string[] {
  return cleanTitle(title)
    .toLowerCase()
    // "General Manager" and "Assistant Manager" are one title, not "general" + a level.
    .replace(/\b(general|assistant|deputy) manager\b/g, 'gm')
    // A bare engineer title with a founder or seniority word is a software engineer role
    // ("Founding Engineer", "Staff Engineer", "Principal Developer", "Member of Technical Staff").
    // Specialists stay apart on purpose: "Staff Security Engineer" has a word between.
    .replace(/\b(?:(?:founding|staff|principal|distinguished|senior|sr\.?|lead)\s+)+(?:engineer|developer|swe|programmer)\b/g, 'software engineer')
    .replace(/\bmember of (?:the )?technical staff\b/g, 'software engineer')
    // Acronyms: "SDR" is the whole title, and it is the same job as the spelled-out one.
    .replace(/\bsdr\b/g, 'sales development representative')
    .replace(/\bbdr\b/g, 'business development representative')
    // One field, three names.
    .replace(/\b(?:product|ui\/ux|ux\/ui|ux|ui) designer\b/g, 'ux designer')
    .replace(/[()[\],/|:&+]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[-.]+|[-.]+$/g, ''))
    .map((w) => SAME[w] ?? w)
    .filter((w) => w.length > 1 && !STOP.has(w) && !LEVEL.has(w) && !/^\d+$/.test(w))
}

const US_STATES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA',
  hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH',
  'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR',
  pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT',
  virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
}
const CODES = new Set(Object.values(US_STATES))
/** "minnesota" -> "MN" (lowercase names). */
export const US_STATE_CODES: Readonly<Record<string, string>> = US_STATES

/** "MN" -> "Minnesota" (for search text). */
export function stateName(code: string): string | null {
  if (code === 'DC') return 'Washington DC'
  const name = Object.entries(US_STATES).find(([, c]) => c === code)?.[0]
  return name ? name.replace(/\b[a-z]/g, (ch) => ch.toUpperCase()) : null
}

// Places abroad whose region code is also a US state code: Noord-Holland (NH), Western
// Australia (WA), Tamil Nadu (TN). Only these exact pairs: Amsterdam, NY and Paris, TX are real.
const ABROAD_PAIRS: Record<string, string[]> = {
  NH: ['amsterdam', 'haarlem', 'hoofddorp', 'schiphol'],
  WA: ['perth', 'fremantle'],
  TN: ['chennai', 'coimbatore', 'madurai'],
  // ISO country suffixes that equal a US state code ("Munich, DE", "Toronto, CA"), seen on live boards.
  DE: ['munich', 'berlin', 'hamburg', 'frankfurt', 'cologne', 'stuttgart', 'dusseldorf', 'düsseldorf'],
  IN: ['delhi', 'new delhi', 'bengaluru', 'bangalore', 'mumbai', 'hyderabad', 'pune', 'chennai', 'gurgaon', 'gurugram', 'noida', 'kolkata', 'ahmedabad'],
  IL: ['tel aviv', 'jerusalem', 'haifa', 'herzliya'],
  CA: ['toronto', 'vancouver', 'montreal', 'ottawa', 'calgary', 'mississauga', 'edmonton', 'waterloo'],
  CO: ['bogota', 'bogotá', 'medellin', 'medellín'],
  AR: ['buenos aires', 'cordoba'],
  MA: ['casablanca', 'rabat'],
  ID: ['jakarta'],
}
// A country named outright wins over a two-letter code that looks like a state.
const ABROAD_COUNTRY = /\b(netherlands|australia|india|canada|united kingdom|(?<!new )england|ireland|germany|france|spain|portugal|poland|italy|israel|singapore|japan|brazil|(?<!new )mexico|philippines|tbilisi|batumi|kutaisi)\b/i

export function usState(location: string): string | null {
  if (ABROAD_COUNTRY.test(location) && !/\b(united states|usa)\b/i.test(location)) return null
  const pair = location.match(/([A-Za-z .'-]+),\s*([A-Z]{2})\b/)
  if (pair && ABROAD_PAIRS[pair[2]]?.includes(pair[1].trim().toLowerCase())) return null
  if (/\b(d\.c\.?|dc|district of columbia)(?![a-z])/i.test(location)) return 'DC'
  const code = location.match(/,\s*([A-Z]{2})\b/)?.[1]
  if (code && CODES.has(code)) return code
  // Workday styles: "MN - St. Paul", "MO-ST. LOUIS, 100 S 4TH ST", "SD, Sioux Falls",
  // "USA - Hutchinson KS 67501".
  const lead = location.match(/^\s*([A-Z]{2})\s*[-,]\s*[A-Za-z]/)?.[1] ?? location.match(/\b([A-Z]{2})\s+(?:\d{5}|USA?)\b/)?.[1]
  if (lead && CODES.has(lead)) return lead
  const lower = location.toLowerCase()
  for (const [name, c] of Object.entries(US_STATES)) if (new RegExp(`\\b${name}\\b`).test(lower)) return c
  const city = Object.entries(US_CITIES).find(([name]) => lower.includes(name))
  return city ? city[1] : null
}

// Big US job cities that boards often list without a state.
const US_CITIES: Record<string, string> = {
  'san francisco': 'CA', 'bay area': 'CA', 'silicon valley': 'CA', 'los angeles': 'CA', 'palo alto': 'CA', 'mountain view': 'CA', 'menlo park': 'CA', 'san jose': 'CA', 'san diego': 'CA', 'costa mesa': 'CA',
  'new york': 'NY', nyc: 'NY', seattle: 'WA', bellevue: 'WA', boston: 'MA', chicago: 'IL', austin: 'TX', dallas: 'TX', houston: 'TX', denver: 'CO',
  atlanta: 'GA', miami: 'FL', phoenix: 'AZ', portland: 'OR', minneapolis: 'MN', 'saint paul': 'MN', 'st. paul': 'MN', philadelphia: 'PA', pittsburgh: 'PA',
  nashville: 'TN', 'salt lake': 'UT', detroit: 'MI', reston: 'VA', arlington: 'VA',
}

export function isRemote(location: string, description = ''): boolean {
  return /\bremote\b|\banywhere\b|distributed/i.test(location) || /^\s*remote\b/i.test(description.slice(0, 200))
}

/**
 * US, somewhere else, or can't tell. The boards are global and our users are US first, so a
 * named place has to be recognisably American; "Remote", "Hybrid" or blank stay as unknown.
 */
export function locationCountry(location: string): 'us' | 'other' | 'unknown' {
  if (usState(location) || /\b(united states|usa|u\.s\.?|us|americas|north america|nationwide)\b/i.test(location)) return 'us'
  const rest = location.replace(/\b(remote|hybrid|in[- ]office|on[- ]site|onsite|anywhere|flexible|n\/a|multiple locations?|\d+ locations|various|worldwide|global|anywhere|international|distributed|home[- ]based|work from home|virtual|nationwide|field based|location negotiable[a-z ]*)\b/gi, '').replace(/[\s,;:()/|•-]+/g, '')
  return rest ? 'other' : 'unknown'
}

export function yearsOf(resume: ParsedResume, now = new Date()): number {
  // Month-less dates ("2019 - 2022") count from mid-year to mid-year, not January to December:
  // adjacent roles would each gain most of a year. Overlapping roles count once.
  const spans: Array<[number, number]> = []
  for (const e of resume.experience) {
    const start = e.startDate.match(/(\d{4})(?:-(\d{2}))?/)
    if (!start) continue
    const end = e.current || /present/i.test(e.endDate) ? null : e.endDate.match(/(\d{4})(?:-(\d{2}))?/)
    const s = Number(start[1]) * 12 + Number(start[2] ?? 6)
    const f = end ? Number(end[1]) * 12 + Number(end[2] ?? 6) : now.getFullYear() * 12 + now.getMonth() + 1
    if (f > s) spans.push([s, f])
  }
  spans.sort((a, b) => a[0] - b[0])
  let months = 0
  let [curS, curF] = spans[0] ?? [0, 0]
  for (const [s, f] of spans.slice(1)) {
    if (s <= curF) curF = Math.max(curF, f)
    else {
      months += curF - curS
      ;[curS, curF] = [s, f]
    }
  }
  months += curF - curS
  return Math.round(months / 12)
}

/**
 * The skills in one skills line. Most are one term ("Python"), but some resumes write
 * sentences: "Backend Development: Expertise in NestJS, Node.js, TypeScript" or "Excellent
 * knowledge of PHP". A sentence never shows up in a job post, so split it into its terms.
 */
export function skillTerms(item: string): string[] {
  const t = item.trim()
  if (t.split(/\s+/).length <= 4 && !/[:,;]/.test(t)) return [t]
  return t
    .replace(/^[^:]{1,40}:\s*/, '')
    .split(/[,;()]|\band\b|\bor\b|\bwith\b|\bincluding\b|\busing\b|\blike\b/i)
    .map((p) =>
      p
        .replace(/^\s*(?:(?:excellent|good|strong|solid|basic|deep|working)\s+)?(?:knowledge|understanding|experience|expertise|proficien(?:t|cy)|skilled|experienced|familiar(?:ity)?)\s+(?:of|in|with)\s+/i, '')
        .replace(/^\s*(?:proficient|experienced|skilled)\s+in\s+/i, '')
        .replace(/[.\s]+$/, '')
        // "React Native apps" -> "React Native".
        .replace(/\s+(?:apps?|applications?|websites?)$/i, '')
        .trim()
    )
    .filter((p) => p.length > 1 && p.split(/\s+/).length <= 3)
}

// A degree that points at one kind of job. Only the ones that do: "Business" or "Arts" do not.
const FIELD_TITLES: [RegExp, string][] = [
  [/computer science|software|informatics|information technology/i, 'Software Engineer'],
  [/^marketing$|^communications?$/i, 'Marketing Coordinator'],
  [/^accounting$|^finance$/i, 'Accountant'],
  [/^(?:nursing|registered nursing|nursing science)$/i, 'Registered Nurse'],
  [/^(?:practical|vocational) nursing$/i, 'Licensed Practical Nurse'],
  [/^medical assist(?:ing|ant)$/i, 'Medical Assistant'],
  [/^physical therapy$/i, 'Physical Therapist'],
  [/^(?:radiologic technology|radiography|radiology)$/i, 'Radiologic Technologist'],
  [/^respiratory (?:care|therapy)$/i, 'Respiratory Therapist'],
  [/^pharmacy technology$/i, 'Pharmacy Technician'],
  [/^(?:medical coding|health information (?:management|technology))$/i, 'Medical Coder'],
  [/^(?:human resources|hr)$/i, 'HR Coordinator'],
  [/data science|statistics|analytics/i, 'Data Analyst'],
  [/graphic design|visual (?:arts|communication)/i, 'Graphic Designer'],
]

/**
 * What to search for when the resume has no job titles (a student, a first resume) and the
 * person gave none: their headline when it reads as a title, else what their degree points at.
 * Better than an empty list, and the fitting still lets them correct it.
 */
export function fallbackTitles(resume: Pick<ParsedResume, 'contact' | 'education'>): string[] {
  const headline = (resume.contact?.headline ?? '').replace(/\s+/g, ' ').trim()
  if (headline && headline.length <= 60 && /[a-z]/i.test(headline) && !/[|@,.]/.test(headline) && headline.split(' ').length <= 6) return [headline]
  for (const e of resume.education ?? []) {
    const field = (e.field ?? '').replace(/\s+/g, ' ').trim()
    const hit = FIELD_TITLES.find(([re]) => re.test(field))
    if (hit) return [hit[1]]
  }
  return []
}

export function resumeProfile(resume: ParsedResume, prefs: FeedPrefs = {}): ResumeProfile {
  const own = resume.experience.slice(0, 2).map((e) => e.title).filter((t) => t?.trim())
  const titles = prefs.targetTitles?.length ? prefs.targetTitles : own.length ? own : fallbackTitles(resume)
  const skills = [...new Set([...resume.skills.flatMap((g) => g.items.flatMap(skillTerms)), ...resume.projects.flatMap((p) => p.tech)].map((s) => s.trim()).filter(Boolean))]
  const kept = titles.filter((t) => titleWords(t).length)
  return {
    titleWords: new Set(titles.flatMap(titleWords)),
    titles: kept.map((t) => [...new Set(titleWords(t))]),
    roles: kept.map(roleWords),
    raw: kept,
    skills,
    years: yearsOf(resume),
    homeState: usState(resume.contact.location),
  }
}

/**
 * How much of a title they asked for this job's title covers, 0 to 100 (best of their titles).
 * "Operations Work Coordinator" covers all of "Operations Coordinator"; "Cyber Operations
 * Lead" covers half. Used for the list order (matchRank), not the prefilter gate.
 */
export function titleFit(jobTitle: string, profile: ResumeProfile): number {
  const job = new Set(titleWords(jobTitle))
  const best = Math.max(0, ...(profile.titles ?? [[...profile.titleWords]]).map((t) => (t.length ? t.filter((w) => job.has(w)).length / t.length : 0)))
  return Math.round(best * 100)
}

/**
 * Is this job title in the field of a title they want? It must share a field word when their
 * title has one ("logistics" of "Logistics Coordinator", "care" or "nurse" of "RN Care
 * Coordinator"), else the role word ("Accountant"). The gate for which jobs can be a match.
 */
export function titleRelevant(jobTitle: string, profile: ResumeProfile): boolean {
  const job = new Set(titleWords(jobTitle))
  const jobRoles = roleWords(jobTitle)
  // A psychiatric or neonatal NP job needs its own certification: out unless a wanted title names it.
  if (profile.raw?.length && certifiedMismatch(jobTitle, profile.raw)) return false
  return (profile.titles ?? [[...profile.titleWords]]).some((t, i) => {
    // "Executive" is the role of "Accounting Executive" (so "Executive Assistant" shares no field
    // with it), but the whole field of "Executive Assistant".
    const withExec = t.filter((w) => !ROLE_WORDS.has(w) || w === 'executive')
    const field = withExec.length > 1 ? withExec.filter((w) => w !== 'executive') : withExec
    // Same work in other words ("Curriculum Developer" for "Instructional Designer").
    const raw = profile.raw?.[i]
    if (raw && (vetoedFor(jobTitle, raw) || conflicts(jobTitle, raw))) return false
    // They asked for ICU nursing: Labor and Delivery or a dermatology clinic is another unit.
    if (raw && specialtyMismatch(jobTitle, raw)) return false
    const family = !!raw && sameFamily(jobTitle, raw)
    if (family) return true
    // An engineering title is only that kind of engineering ("Systems Engineer" is no "Software
    // Engineer"); and "engineer" alone says nothing about a target like "Curriculum Developer".
    if (raw && [...familiesOf(raw)].some((f) => f.startsWith('eng-'))) return false
    // The same field word with an engineer or developer attached is another job: "Customer Success
    // Engineer" is no "Customer Success Manager", "Data Engineer" no "Data Analyst".
    if (raw && BUILDER_RE.test(jobTitle) && !BUILDER_RE.test(raw)) return false
    const shared = (field.length ? field : t).filter((w) => job.has(w) && w !== 'engineer')
    if (!shared.length) return false
    // Two or more field words: sharing only the first ("Customer Growth Account Executive" for
    // "Customer Service Representative") is not enough; the last one or two shared is.
    const own = field.length ? field : t
    if (own.length >= 2 && shared.length < 2 && !shared.includes(own[own.length - 1])) return false
    // A title that ends in its own noun ("Dental Hygienist", "Line Cook") has no role word to
    // tell jobs apart, so sharing only the field word ("Dental Receptionist") is not enough.
    if (t.length >= 2 && !(profile.roles?.[i] ?? []).length && !job.has(t[t.length - 1]) && !ROLE_WORDS.has(t[t.length - 1])) return false
    // Both name a role and they differ: "Product Designer" is not in the field of "Product Manager".
    const want = profile.roles?.[i] ?? []
    return !want.length || !jobRoles.length || want.some((r) => jobRoles.includes(r) || (r === 'coordinator' && jobRoles.includes('specialist')) || (r === 'specialist' && jobRoles.includes('coordinator')))
  })
}

const BUILDER_RE = /\b(?:engineer|developer)s?\b/i

/** A title's role words, including the "manager" that titleWords() drops as a level. */
function roleWords(title: string): string[] {
  return title
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => ROLE_WORDS.has(w) || w === 'manager')
}

export function prescore(job: { title: string; location: string; description: string }, profile: ResumeProfile, prefs: FeedPrefs = {}): Prescore {
  const remote = isRemote(job.location, job.description)
  const base = { title: 0, skills: 0, skillHits: [] as string[], remote, score: 0 }
  if (!prefs.abroad && locationCountry(job.location) === 'other') return { ...base, dropped: 'outside the US' }
  if (prefs.onsiteNearHomeOnly && !remote && profile.homeState && usState(job.location) !== profile.homeState) return { ...base, dropped: 'on-site, not near home' }

  const words = titleWords(job.title)
  const shared = words.filter((w) => profile.titleWords.has(w))
  const title = words.length ? shared.length / Math.min(words.length, Math.max(profile.titleWords.size, 1)) : 0

  const text = `${job.title}\n${job.description}`
  const skillHits = profile.skills.filter((s) => hasKeyword(text, s))
  const skills = profile.skills.length ? Math.min(1, skillHits.length / Math.min(8, profile.skills.length)) : 0

  let score = 0.6 * Math.min(1, title) + 0.4 * skills
  if (SENIOR_RE.test(job.title) && profile.years < 5) score *= 0.6
  if (JUNIOR_RE.test(job.title) && profile.years >= 3) score *= 0.7
  return { title: Math.round(Math.min(1, title) * 100), skills: Math.round(skills * 100), skillHits, remote, score: Math.round(score * 100), dropped: null }
}
