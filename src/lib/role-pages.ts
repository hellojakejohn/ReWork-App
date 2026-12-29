// Public job pages per role (/jobs/[role]): live numbers from the jobs we pull every
// morning from employers' own boards. Real data or nothing: a role with too few open jobs
// isn't shown. Pure helpers here; the DB read lives in role-pages-server.ts.
import { payFromText } from '@/lib/pay'
import { stateName, US_STATE_CODES } from '@/lib/feed/prefilter'
import { COUNTRY_CODES, countryName } from '@/lib/feed/region'

export interface RoleDef {
  slug: string
  title: string
  /** Case-insensitive substrings a job title must contain (any). */
  any: string[]
  /** Titles that contain one of `any` but are a different job. */
  not?: RegExp
  /** One honest line about the role for the page intro. */
  intro: string
}

// Picked from the most common titles in the feed (Nov 2026), weighted to our users:
// non-tech and career changers first, then the big tech roles.
export const ROLES: RoleDef[] = [
  { slug: 'customer-service-representative', title: 'Customer Service Representative', any: ['customer service rep', 'customer service representative', 'customer service associate', 'customer support representative', 'customer support specialist', 'customer support associate', 'customer service specialist'], intro: 'Front-line roles helping customers by phone, chat or in person.' },
  { slug: 'operations-coordinator', title: 'Operations Coordinator', any: ['operations coordinator', 'ops coordinator', 'logistics coordinator', 'operations assistant', 'dispatch coordinator', 'fulfillment coordinator'], not: /\b(people|hr|talent|legal|securities|investment|revenue|sales|marketing|clinical|director|manager)\b/i, intro: 'Keeping schedules, vendors, inventory and teams running. A common next step for restaurant and retail managers.' },
  { slug: 'operations-manager', title: 'Operations Manager', any: ['operations manager'], not: /\b(director|vp|vice president|people|hr|revenue|sales|marketing|legal)\b/i, intro: 'Running the day-to-day of a site, team or process.' },
  { slug: 'restaurant-manager', title: 'Restaurant Manager', any: ['restaurant manager', 'restaurant leader', 'restaurant general manager', 'kitchen manager'], intro: 'Leading a restaurant shift, kitchen or whole location.' },
  { slug: 'assistant-manager', title: 'Assistant Manager', any: ['assistant manager', 'assistant store manager', 'assistant restaurant manager'], intro: 'Second-in-command roles in stores, restaurants and branches.' },
  { slug: 'store-manager', title: 'Store Manager', any: ['store manager', 'store leader'], not: /\bassistant\b/i, intro: 'Running a retail store: people, sales, inventory.' },
  { slug: 'retail-sales-associate', title: 'Retail Sales Associate', any: ['retail sales associate', 'sales associate', 'retail associate', 'key holder', 'keyholder', 'style advisor', 'retail stylist'], not: /\b(manager|director|hair|salon|barber|cosmetolog\w*|nail)\b/i, intro: 'Helping customers on the floor, at the register and with stock.' },
  { slug: 'delivery-driver', title: 'Delivery Driver', any: ['delivery driver', 'delivery associate', 'courier', 'delivery expert'], intro: 'Local delivery routes, from parcels to groceries.' },
  { slug: 'truck-driver', title: 'Truck Driver (CDL)', any: ['truck driver', 'cdl driver', 'cdl a', 'cdl b', 'class a cdl', 'class b cdl'], intro: 'CDL driving jobs, local and over the road.' },
  { slug: 'warehouse-associate', title: 'Warehouse Associate', any: ['warehouse associate', 'warehouse worker', 'logistics associate', 'material handler', 'fulfillment associate'], intro: 'Picking, packing, receiving and shipping.' },
  { slug: 'automotive-technician', title: 'Automotive Technician', any: ['automotive technician', 'auto technician', 'automotive service technician', 'brake and tire', 'lube technician', 'mechanic'], not: /\b(manager|director)\b/i, intro: 'Diagnosing and fixing vehicles, from entry level to master tech.' },
  { slug: 'maintenance-technician', title: 'Maintenance Technician', any: ['maintenance technician', 'maintenance tech', 'facilities technician'], intro: 'Keeping buildings, equipment and production lines working.' },
  { slug: 'executive-assistant', title: 'Executive Assistant', any: ['executive assistant', 'administrative assistant', 'office manager'], intro: 'Calendars, travel, communication and keeping a team organized.' },
  { slug: 'recruiter', title: 'Recruiter', any: ['recruiter', 'talent acquisition', 'sourcer'], not: /\b(director|vp|head of)\b/i, intro: 'Finding and hiring people, for tech and every other field.' },
  { slug: 'project-manager', title: 'Project Manager', any: ['project manager', 'project coordinator'], not: /\b(director|vp)\b/i, intro: 'Plans, timelines, budgets and getting things finished.' },
  { slug: 'program-manager', title: 'Program Manager', any: ['program manager'], not: /\b(director|vp)\b/i, intro: 'Coordinating many projects toward one goal.' },
  { slug: 'customer-success-manager', title: 'Customer Success Manager', any: ['customer success', 'client success', 'account manager'], not: /\b(director|vp|head of)\b/i, intro: 'Keeping customers happy after the sale. A common move from retail and hospitality.' },
  { slug: 'account-executive', title: 'Account Executive', any: ['account executive', 'sales executive'], not: /\b(director|vp)\b/i, intro: 'Closing sales, from small business to enterprise.' },
  { slug: 'sales-development-representative', title: 'Sales Development Representative', any: ['sales development rep', 'business development rep', 'sdr', 'bdr'], intro: 'The usual first job in tech sales: finding and booking new customers.' },
  { slug: 'marketing-manager', title: 'Marketing Manager', any: ['marketing manager', 'marketing specialist', 'marketing coordinator'], not: /\b(director|vp)\b/i, intro: 'Campaigns, content, product marketing and growth.' },
  { slug: 'financial-analyst', title: 'Financial Analyst', any: ['financial analyst', 'finance analyst', 'fp&a'], intro: 'Budgets, forecasts and reports.' },
  { slug: 'accountant', title: 'Accountant', any: ['accountant', 'accounting specialist', 'bookkeeper', 'accounts payable', 'accounts receivable'], not: /\b(director|vp)\b/i, intro: 'Books, payables, receivables and close.' },
  { slug: 'data-analyst', title: 'Data Analyst', any: ['data analyst', 'analytics analyst', 'business intelligence'], intro: 'SQL, dashboards and answering questions with data.' },
  { slug: 'data-scientist', title: 'Data Scientist', any: ['data scientist'], intro: 'Models, experiments and statistics.' },
  { slug: 'data-engineer', title: 'Data Engineer', any: ['data engineer', 'analytics engineer'], intro: 'Pipelines and warehouses that the analysts rely on.' },
  { slug: 'software-engineer', title: 'Software Engineer', any: ['software engineer', 'software developer', 'full stack', 'backend engineer', 'frontend engineer', 'front end engineer', 'back end engineer', 'backend developer', 'frontend developer', 'back end developer', 'front end developer', 'software development engineer', 'founding engineer', 'member of technical staff'], not: /\b(manager|director|vp)\b/i, intro: 'Building software, from new grad to staff.' },
  { slug: 'machine-learning-engineer', title: 'Machine Learning Engineer', any: ['machine learning engineer', 'ml engineer', 'ai engineer'], not: /\b(manager|director)\b/i, intro: 'Training, shipping and running ML and AI systems.' },
  { slug: 'product-manager', title: 'Product Manager', any: ['product manager'], not: /\b(director|vp|marketing)\b/i, intro: 'Deciding what gets built and why.' },
  { slug: 'product-designer', title: 'Product Designer', any: ['product designer', 'ux designer', 'ui designer', 'ux researcher'], intro: 'Designing how products look and work.' },
  { slug: 'mechanical-engineer', title: 'Mechanical Engineer', any: ['mechanical engineer', 'manufacturing engineer'], intro: 'Designing and building physical products and lines.' },
  { slug: 'electrical-engineer', title: 'Electrical Engineer', any: ['electrical engineer', 'hardware engineer'], intro: 'Circuits, power and hardware.' },
  { slug: 'nurse-practitioner', title: 'Nurse Practitioner', any: ['nurse practitioner'], intro: 'Advanced practice roles, many remote or telehealth.' },
  { slug: 'registered-nurse', title: 'Registered Nurse', any: ['registered nurse', 'rn', 'nurse case manager', 'clinical nurse'], not: /\bpractitioner\b/i, intro: 'Clinical and care-management nursing roles.' },
  { slug: 'teacher', title: 'Teacher', any: ['teacher'], not: /\b(assistant teacher|teacher aide|teacher assistant|business operations?|management trainee|recruiter|recruiting)\b/i, intro: 'Classroom roles from school networks and districts that post openings on their own boards, including special education and substitute jobs.' },
  { slug: 'licensed-practical-nurse', title: 'Licensed Practical Nurse (LPN/LVN)', any: ['lpn', 'lvn', 'licensed practical nurse', 'licensed vocational nurse', 'practical nurse'], not: /\b(registered nurse|rn)\b/i, intro: 'LPN and LVN roles in clinics, long-term care and urgent care. Many are federal posts that name the state or facility.' },
  { slug: 'nursing-assistant', title: 'Nursing Assistant (CNA)', any: ['nursing assistant', 'cna', 'nurse aide', 'nurses aide'], not: /\b(director|manager|supervisor|instructor)\b/i, intro: 'Bedside care roles on hospital units and in long-term care. Most openings here come from VA facilities and a few care providers.' },
  { slug: 'medical-assistant', title: 'Medical Assistant', any: ['medical assistant'], not: /\b(director|manager|supervisor|instructor|administrative)\b/i, intro: 'Clinic roles taking vitals, preparing patients and supporting providers.' },
  { slug: 'physical-therapist', title: 'Physical Therapist', any: ['physical therapist'], not: /\b(assistant|aide|director|manager)\b/i, intro: 'Licensed PT roles in clinics, hospitals and home care. A state license is required.' },
  { slug: 'pharmacy-technician', title: 'Pharmacy Technician', any: ['pharmacy technician', 'pharmacy tech'], not: /\b(director|manager|supervisor|instructor)\b/i, intro: 'Filling and checking prescriptions under a pharmacist, in hospital, retail and mail-order pharmacies.' },
  { slug: 'radiologic-technologist', title: 'Radiology Technologist', any: ['radiologic technologist', 'radiology technologist', 'radiologic technician', 'radiology technician', 'x-ray technician', 'x-ray technologist', 'mri technologist', 'ct technologist', 'diagnostic radiologic'], not: /\b(director|manager|supervisor|instructor|assistant)\b/i, intro: 'Imaging roles running X-ray, CT and MRI scanners. Certification and a license are usually required.' },
  { slug: 'therapist', title: 'Therapist', any: ['therapist', 'counselor', 'psychologist', 'social worker'], not: /\b(massage|physical|occupational|respiratory|speech|sleep|radiation|camp|admissions?|loan|financial|mortgage|sales|beauty|pest)\b/i, intro: 'Mental health roles, many with telehealth options.' },
  { slug: 'personal-trainer', title: 'Personal Trainer', any: ['personal trainer', 'fitness instructor', 'pilates instructor', 'yoga instructor', 'fitness coach'], not: /\b(manager|director|sales|career|executive)\b/i, intro: 'Training clients one on one and in classes.' },
]

export const MIN_ROLE_JOBS = 8
export const MIN_ROLE_EMPLOYERS = 3
/** A nationwide role page where one employer holds more than this share is really that employer's page (Domino's is 99% of "Delivery Driver"). */
export const MAX_ROLE_TOP_SHARE = 0.9

/** Enough jobs, enough employers, and no one employer over MAX_ROLE_TOP_SHARE. The hub and the page both use this, so their counts agree. */
export function roleQualifies(companies: string[]): boolean {
  if (companies.length < MIN_ROLE_JOBS) return false
  const per = new Map<string, number>()
  for (const c of companies) {
    const k = c.trim().toLowerCase()
    per.set(k, (per.get(k) ?? 0) + 1)
  }
  if (per.size < MIN_ROLE_EMPLOYERS) return false
  return Math.max(...per.values()) / companies.length <= MAX_ROLE_TOP_SHARE
}

export function roleBySlug(slug: string): RoleDef | null {
  return ROLES.find((r) => r.slug === slug) ?? null
}

/** Does this job title belong to the role? */
const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const termRes = new Map<string, RegExp>()
/** Whole words only: "mechanic" is not "Mechanical Engineer", "rn" is not "Western". */
function termRe(term: string): RegExp {
  let re = termRes.get(term)
  if (!re) {
    re = new RegExp(`(?<![a-z0-9])${escape(term.trim().toLowerCase())}(?![a-z0-9])`, 'i')
    termRes.set(term, re)
  }
  return re
}

/** "Full-Stack Engineer" and "Front-End Engineer" read like "full stack" and "front end": hyphens and slashes are spaces. */
const spaced = (s: string) => s.replace(/[-\u2010-\u2015/]+/g, ' ').replace(/\s+/g, ' ').trim()

export function titleInRole(title: string, role: RoleDef): boolean {
  const t = spaced(title)
  return role.any.some((a) => termRe(a).test(t)) && !(role.not && role.not.test(t))
}

export interface RoleJob {
  id: string
  title: string
  company: string
  location: string
  remote: boolean
  usState: string | null
  /** The job's stored country bucket ('us' | 'other' | 'unknown'). */
  country?: string
  payLabel: string | null
  postedAt: Date | null
  firstSeenAt: Date
  url: string
  /** The Job match keywords, once extracted (empty until a match run reads the job). */
  keywords?: string[]
}

export interface RoleSummary {
  count: number
  remoteShare: number
  payShare: number
  /** Typical yearly pay where listed: medians of the lows and highs. */
  yearly: { low: number; high: number; n: number } | null
  hourly: { low: number; high: number; n: number } | null
  topStates: { state: string; n: number }[]
  topCompanies: { company: string; n: number }[]
  /** How many different employers. */
  employers: number
  /** Newest first, at most 3 per employer so one big hirer can't fill the list. */
  newest: RoleJob[]
  /** Employers with more jobs than `newest` shows: how many more, and the next few, so the page can expand them inline. */
  more: { company: string; extra: number; jobs: RoleJob[] }[]
  /** Skills these posts ask for most, from jobs with keywords. Empty until enough have them. */
  topSkills: { skill: string; share: number }[]
  /** How many jobs the skills were counted from. */
  skillJobs: number
}

/** Fewest jobs with keywords before a role page lists common skills. */
export const MIN_SKILL_JOBS = 10

/** The skills most posts ask for, by share of jobs (case-insensitive, first spelling kept). */
export function topSkills(jobs: { keywords?: string[] }[], n = 12): { skills: { skill: string; share: number }[]; jobs: number } {
  const withKw = jobs.filter((j) => j.keywords && j.keywords.length > 0)
  if (withKw.length < MIN_SKILL_JOBS) return { skills: [], jobs: withKw.length }
  const counts = new Map<string, { skill: string; n: number }>()
  for (const j of withKw) {
    const seen = new Set<string>()
    for (const k of j.keywords!) {
      const key = k.trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      const c = counts.get(key) ?? { skill: k.trim(), n: 0 }
      c.n++
      counts.set(key, c)
    }
  }
  const skills = [...counts.values()]
    .filter((c) => c.n >= 2)
    .sort((a, b) => b.n - a.n || a.skill.localeCompare(b.skill))
    .slice(0, n)
    .map((c) => ({ skill: c.skill, share: c.n / withKw.length }))
  return { skills, jobs: withKw.length }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function topN<T extends string>(xs: T[], n: number): { key: T; n: number }[] {
  const m = new Map<T, number>()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([key, n]) => ({ key, n }))
}

function capPerCompany(jobs: RoleJob[], cap: number): RoleJob[] {
  const seen = new Map<string, number>()
  return jobs.filter((j) => {
    const k = j.company.trim().toLowerCase()
    const n = (seen.get(k) ?? 0) + 1
    seen.set(k, n)
    return n <= cap
  })
}

const strip = ({ keywords: _k, ...j }: RoleJob): RoleJob => j // eslint-disable-line @typescript-eslint/no-unused-vars

/** The varied list (max `cap` per employer, `limit` rows) plus, per employer with leftovers, the count and the next few jobs. `sorted` is already in display order. */
export function listWithMore(sorted: RoleJob[], limit = 20, cap = 3, inline = 8): { newest: RoleJob[]; more: RoleSummary['more'] } {
  const newest = capPerCompany(sorted, cap).slice(0, limit)
  const shown = new Set(newest.map((j) => j.id))
  const byCompany = new Map<string, { company: string; rest: RoleJob[] }>()
  const showing = new Set(newest.map((j) => j.company.trim().toLowerCase()))
  for (const j of sorted) {
    const k = j.company.trim().toLowerCase()
    if (!showing.has(k) || shown.has(j.id)) continue
    const e = byCompany.get(k) ?? { company: j.company.trim(), rest: [] }
    e.rest.push(j)
    byCompany.set(k, e)
  }
  const more = [...byCompany.values()].map((e) => ({ company: e.company, extra: e.rest.length, jobs: e.rest.slice(0, inline).map(strip) }))
  return { newest: newest.map(strip), more }
}

export function summarizeRole(jobs: RoleJob[], newest = 20): RoleSummary {
  const yearlyLows: number[] = []
  const yearlyHighs: number[] = []
  const hourlyLows: number[] = []
  const hourlyHighs: number[] = []
  for (const j of jobs) {
    const p = j.payLabel ? payFromText(j.payLabel) : null
    if (!p || p.min == null) continue
    const max = p.max ?? p.min
    if (p.period === 'year' && p.min >= 15_000 && max <= 1_500_000) {
      yearlyLows.push(p.min)
      yearlyHighs.push(max)
    } else if (p.period === 'hour' && p.min >= 7 && max <= 150) {
      hourlyLows.push(p.min)
      hourlyHighs.push(max)
    }
  }
  const range = (lo: number[], hi: number[]) => (lo.length >= 3 ? { low: median(lo), high: median(hi), n: lo.length } : null)
  return {
    count: jobs.length,
    remoteShare: jobs.length ? jobs.filter((j) => j.remote).length / jobs.length : 0,
    payShare: jobs.length ? jobs.filter((j) => j.payLabel).length / jobs.length : 0,
    yearly: range(yearlyLows, yearlyHighs),
    hourly: range(hourlyLows, hourlyHighs),
    topStates: topN(jobs.map((j) => j.usState).filter((s): s is string => !!s), 5).map(({ key, n }) => ({ state: stateName(key) ?? key, n })),
    topCompanies: topN(jobs.map((j) => j.company.trim()).filter(Boolean), 8).map(({ key, n }) => ({ company: key, n })),
    employers: new Set(jobs.map((j) => j.company.trim().toLowerCase())).size,
    ...listWithMore([...jobs].sort((a, b) => (b.postedAt ?? b.firstSeenAt).getTime() - (a.postedAt ?? a.firstSeenAt).getTime()), newest),
    ...(({ skills, jobs: skillJobs }) => ({ topSkills: skills, skillJobs }))(topSkills(jobs)),
  }
}

export function money(n: number, period: 'year' | 'hour'): string {
  return period === 'hour' ? `$${n % 1 ? n.toFixed(2) : n}` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`
}

// Role x state pages (/jobs/[role]/[state]). Only where there's real volume from several
// employers, so no thin or one-company pages.
export const MIN_STATE_JOBS = 10
export const MIN_STATE_EMPLOYERS = 3
/** One employer can't be most of a state page, or it's a single company's store list, not a market. */
export const MAX_TOP_EMPLOYER_SHARE = 0.75

/** Enough jobs, enough employers, and no one employer over MAX_TOP_EMPLOYER_SHARE of them. */
export function stateQualifies(companies: string[]): boolean {
  if (companies.length < MIN_STATE_JOBS) return false
  const per = new Map<string, number>()
  for (const c of companies) {
    const k = c.trim().toLowerCase()
    per.set(k, (per.get(k) ?? 0) + 1)
  }
  if (per.size < MIN_STATE_EMPLOYERS) return false
  return Math.max(...per.values()) / companies.length <= MAX_TOP_EMPLOYER_SHARE
}

const STATE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATE_CODES).map(([name, code]) => [code, name.replace(/\b[a-z]/g, (ch) => ch.toUpperCase())]),
)
STATE_NAMES.DC = 'Washington DC'

/** "MN" -> "minnesota", "DC" -> "washington-dc". */
export function stateSlug(code: string): string | null {
  const name = STATE_NAMES[code]
  return name ? name.toLowerCase().replace(/\s+/g, '-') : null
}

/** "minnesota" -> { code: "MN", name: "Minnesota" }. */
export function stateBySlug(slug: string): { code: string; name: string } | null {
  const hit = Object.entries(STATE_NAMES).find(([code]) => stateSlug(code) === slug)
  return hit ? { code: hit[0], name: hit[1] } : null
}

export interface RoleState {
  code: string
  slug: string
  name: string
  count: number
}

/** States with enough open jobs from enough employers for their own page, biggest first. */
export function statesForRole(jobs: { usState: string | null; company: string }[]): RoleState[] {
  const by = new Map<string, string[]>()
  for (const j of jobs) {
    if (!j.usState || !STATE_NAMES[j.usState]) continue
    const list = by.get(j.usState) ?? []
    list.push(j.company)
    by.set(j.usState, list)
  }
  return [...by.entries()]
    .filter(([, companies]) => stateQualifies(companies))
    .map(([code, companies]) => ({ code, slug: stateSlug(code)!, name: STATE_NAMES[code], count: companies.length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

// Role x country pages (/jobs/[role]/[country]), for jobs outside the US. A page exists only
// when at least MIN_COUNTRY_JOBS open jobs name that country themselves (so it's never a copy
// of the "open worldwide" list every country shares), from at least 2 employers, with no one
// employer over MAX_COUNTRY_TOP_SHARE. Jobs open to the whole world or the country's region
// ("Remote, EMEA") are added to the list and the count, after the ones in the country.
export const MIN_COUNTRY_JOBS = 5
export const MIN_COUNTRY_EMPLOYERS = 2
export const MAX_COUNTRY_TOP_SHARE = 0.8

const COUNTRY_LABEL: Record<string, string> = { cz: 'Czechia', gb: 'the United Kingdom', ae: 'the UAE', kr: 'South Korea' }
const COUNTRY_PLAIN: Record<string, string> = { cz: 'Czechia', gb: 'United Kingdom', ae: 'UAE', kr: 'South Korea', tr: 'Turkey' }

/** "ng" -> "Nigeria", "gb" -> "United Kingdom". */
export function countryTitle(code: string): string {
  return COUNTRY_PLAIN[code] ?? countryName(code)
}

/** "ng" -> "nigeria", "gb" -> "united-kingdom". */
export function countrySlug(code: string): string | null {
  if (!COUNTRY_CODES.includes(code)) return null
  return countryTitle(code).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
}

/** "nigeria" -> { code: "ng", name: "Nigeria" }. */
export function countryBySlug(slug: string): { code: string; name: string } | null {
  const code = COUNTRY_CODES.find((c) => countrySlug(c) === slug)
  return code ? { code, name: countryTitle(code) } : null
}

/** Phrase for text like "jobs open to ..." ("the UAE", "Nigeria"). */
export function countryPhrase(code: string): string {
  return COUNTRY_LABEL[code] ?? countryTitle(code)
}

/** Enough jobs in the country itself, from enough employers, none dominant. */
export function countryQualifies(companies: string[]): boolean {
  if (companies.length < MIN_COUNTRY_JOBS) return false
  const per = new Map<string, number>()
  for (const c of companies) {
    const k = c.trim().toLowerCase()
    per.set(k, (per.get(k) ?? 0) + 1)
  }
  if (per.size < MIN_COUNTRY_EMPLOYERS) return false
  return Math.max(...per.values()) / companies.length <= MAX_COUNTRY_TOP_SHARE
}

export interface RoleCountry {
  code: string
  slug: string
  name: string
  count: number
}

/** schema.org BreadcrumbList for a role page, role x state page or role x country page. Pure, so it is tested. */
export function breadcrumbLd(siteUrl: string, role: { title: string; slug: string }, place?: { name: string; slug: string }) {
  const items = [
    { name: 'Jobs', url: `${siteUrl}/jobs` },
    { name: role.title, url: `${siteUrl}/jobs/${role.slug}` },
    ...(place ? [{ name: place.name, url: `${siteUrl}/jobs/${role.slug}/${place.slug}` }] : []),
  ]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
  }
}
