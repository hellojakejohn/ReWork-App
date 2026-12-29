// DB reads for the public role pages, cached for a day (the pull runs once a day).
import { dayCache } from '@/lib/day-cache'
import { prisma } from '@/lib/prisma'
import { listWithMore, roleQualifies, countryBySlug, countryPhrase, countryQualifies, countrySlug, stateQualifies, ROLES, roleBySlug, stateBySlug, statesForRole, summarizeRole, titleInRole, type RoleDef, type RoleJob, type RoleState, type RoleSummary } from '@/lib/role-pages'
import { publicSource } from '@/lib/feed/sources'
import { COUNTRY_CODES, locationTerms, openTo, openToPerson } from '@/lib/feed/region'

// The jobs only change once a day (the pull), so the page data holds for a day. The two
// whole-table indexes below are the expensive reads, and a miss on either ships tens of thousands of rows.

// Two rules for everything cached here:
// 1. A cached function never calls another cached function. Next skips the cache for a nested
//    unstable_cache, so the inner read runs in full on every outer miss (this ran the country
//    index about 250 times a day).
// 2. A failed read throws. Returning [] or null would cache the failure for a day: a sitemap with no
//    country pages, or a 404 on a page that exists. The exported wrappers decide what to show.

/**
 * A rough pre-filter for the DB; titleInRole decides. Short terms ("rn", "sdr") only where a
 * word starts, or they'd pull in every "Western" and "Learning" and crowd out the real ones.
 */
function dbTerms(role: RoleDef): string[] {
  return role.any.flatMap((a) => {
    const t = a.trim()
    if (t.length <= 3) return [` ${t}`, `(${t}`, `${t} `, `${t},`]
    // Titles write "Full-Stack" and "Front-End": search both spellings, titleInRole decides.
    return t.includes(' ') ? [t, t.replace(/ /g, '-')] : [t]
  })
}

/** Titles that could belong to any role page. The index reads below only need these rows, not every open job. */
const ANY_ROLE_TITLE = (() => {
  const seen = new Set<string>()
  for (const role of ROLES) for (const t of dbTerms(role)) seen.add(t)
  return { OR: [...seen].map((t) => ({ title: { contains: t, mode: 'insensitive' as const } })) }
})()

async function jobsFor(role: RoleDef, usState?: string): Promise<RoleJob[]> {
  const rows = await prisma.job.findMany({
    // Adzuna ads stay out of public pages (their terms are for showing ads in matches).
    where: { closedAt: null, country: { not: 'other' }, ...publicSource, ...(usState ? { usState } : {}), OR: dbTerms(role).map((t) => ({ title: { contains: t, mode: 'insensitive' as const } })) },
    select: { id: true, keywords: true, title: true, company: true, location: true, remote: true, usState: true, country: true, payLabel: true, postedAt: true, firstSeenAt: true, url: true },
    orderBy: { firstSeenAt: 'desc' },
    take: 10000,
  })
  return rows.filter((r) => titleInRole(r.title, role))
}

export interface RolePageData {
  role: RoleDef
  summary: RoleSummary
  updatedAt: string
  /** States with their own page for this role (role page only). */
  states?: RoleState[]
  /** Countries with their own page for this role (role page only). */
  countries?: { name: string; slug: string; count: number }[]
  /** Set on a role x state page. */
  state?: { code: string; slug: string; name: string }
  /** Set on a role x country page: `phrase` reads after "open to" ("the UAE"); `named` = jobs that name the country. */
  country?: { code: string; slug: string; name: string; phrase: string; named: number }
  /** Role x country pages only: other countries for this role, other roles in this country. */
  related?: { countries: { name: string; slug: string; count: number }[]; roles: { title: string; slug: string; count: number }[] }
}

async function loadRole(slug: string): Promise<RolePageData | null> {
  const role = roleBySlug(slug)
  if (!role) return null
  const jobs = await jobsFor(role)
  if (!roleQualifies(jobs.map((j) => j.company))) return null
  // Dates survive the cache as strings; summarize before caching.
  return { role, summary: summarizeRole(jobs), updatedAt: new Date().toISOString(), states: statesForRole(jobs) }
}

const cachedRole = dayCache('role-page-v12', loadRole)

export async function getRolePage(slug: string): Promise<RolePageData | null> {
  const data = await cachedRole(slug)
  if (!data) return null
  const index = await getRoleCountryIndex()
  return { ...data, countries: index.filter((x) => x.role === slug).sort((a, b) => b.count - a.count).map((x) => ({ name: x.name, slug: x.country, count: x.count })) }
}

async function loadRoleState(slug: string, stateSlugParam: string): Promise<RolePageData | null> {
  const role = roleBySlug(slug)
  const state = stateBySlug(stateSlugParam)
  if (!role || !state) return null
  const jobs = await jobsFor(role, state.code)
  if (!stateQualifies(jobs.map((j) => j.company))) return null
  return { role, summary: summarizeRole(jobs), updatedAt: new Date().toISOString(), state: { ...state, slug: stateSlugParam } }
}

export const getRoleStatePage = dayCache('role-state-page-v5', loadRoleState)

/** An index read that failed: an empty list for this request only, logged, never cached. */
async function orEmpty<T>(name: string, read: Promise<T[]>): Promise<T[]> {
  try {
    return await read
  } catch (error) {
    console.error(`[role-pages] ${name} failed:`, (error as Error)?.message)
    return []
  }
}

interface UsIndex {
  roles: { slug: string; title: string; count: number }[]
  states: { role: string; state: string }[]
}

/** Every role page and role x state page that qualifies, for the hub and the sitemap. One read of every open title. */
async function loadUsIndex(): Promise<UsIndex> {
  const rows = await prisma.job.findMany({ where: { closedAt: null, country: { not: 'other' }, ...publicSource, ...ANY_ROLE_TITLE }, select: { title: true, company: true, usState: true } })
  const roles: UsIndex['roles'] = []
  const states: UsIndex['states'] = []
  for (const role of ROLES) {
    const jobs = rows.filter((r) => titleInRole(r.title, role))
    // Same filter and same qualify rule as the role page, so the hub count is the page count.
    if (roleQualifies(jobs.map((j) => j.company))) roles.push({ slug: role.slug, title: role.title, count: jobs.length })
    for (const st of statesForRole(jobs)) states.push({ role: role.slug, state: st.slug })
  }
  return { roles: roles.sort((x, y) => y.count - x.count), states }
}

const cachedUsIndex = dayCache('role-us-index-v2', loadUsIndex)
export const getRoleIndex = () => orEmpty('role index', cachedUsIndex().then((x) => x.roles))
export const getRoleStateIndex = () => orEmpty('state index', cachedUsIndex().then((x) => x.states))

// ---- Role x country pages (jobs outside the US) ----

/**
 * Open public jobs for a role whose location could be open to this country. The location terms are
 * a rough DB filter (openTo decides), so one country page doesn't read every job for the role.
 */
async function jobsForRoleAbroad(role: RoleDef, code: string): Promise<RoleJob[]> {
  const has = (field: 'title' | 'location') => (t: string) => ({ [field]: { contains: t, mode: 'insensitive' as const } })
  const rows = await prisma.job.findMany({
    where: { closedAt: null, ...publicSource, AND: [{ OR: dbTerms(role).map(has('title')) }, { OR: locationTerms(code).map(has('location')) }] },
    select: { id: true, keywords: true, title: true, company: true, location: true, remote: true, usState: true, country: true, payLabel: true, postedAt: true, firstSeenAt: true, url: true },
    orderBy: { firstSeenAt: 'desc' },
    take: 3000,
  })
  return rows.filter((r) => titleInRole(r.title, role))
}

const namesCountry = (location: string, code: string) => openTo(location).countries.includes(code)
/** A job the board put in the US (stored country) is never "in" a foreign country, whatever its city is called. */
const namesCountryJob = (j: RoleJob, code: string) => j.country !== 'us' && namesCountry(j.location, code)

const postedMs = (j: RoleJob) => (j.postedAt ?? j.firstSeenAt).getTime()
/** Jobs that name the country first, then the rest, each newest first. */
function countryOrder(open: RoleJob[], named: RoleJob[]): RoleJob[] {
  const inCountry = new Set(named.map((j) => j.id))
  const byDate = (a: RoleJob, b: RoleJob) => postedMs(b) - postedMs(a)
  return [...open.filter((j) => inCountry.has(j.id)).sort(byDate), ...open.filter((j) => !inCountry.has(j.id)).sort(byDate)]
}

async function loadRoleCountry(slug: string, countrySlugParam: string): Promise<RolePageData | null> {
  const role = roleBySlug(slug)
  const country = countryBySlug(countrySlugParam)
  if (!role || !country) return null
  const jobs = await jobsForRoleAbroad(role, country.code)
  const named = jobs.filter((j) => namesCountryJob(j, country.code))
  if (!countryQualifies(named.map((j) => j.company))) return null
  const open = jobs.filter((j) => openToPerson(openTo(j.location), country.code))
  const summary = summarizeRole(open)
  // The jobs in the country come first, then the ones open to its region or the world.
  Object.assign(summary, listWithMore(countryOrder(open, named)))
  return { role, summary, updatedAt: new Date().toISOString(), country: { ...country, slug: countrySlugParam, phrase: countryPhrase(country.code), named: named.length } }
}

const cachedRoleCountry = dayCache('role-country-page-v4', loadRoleCountry)

export async function getRoleCountryPage(slug: string, countrySlugParam: string): Promise<RolePageData | null> {
  const data = await cachedRoleCountry(slug, countrySlugParam)
  if (!data) return null
  const index = await getRoleCountryIndex()
  return {
    ...data,
    related: {
      countries: index.filter((x) => x.role === slug && x.country !== countrySlugParam).sort((a, b) => b.count - a.count).slice(0, 8).map((x) => ({ name: x.name, slug: x.country, count: x.count })),
      roles: index.filter((x) => x.country === countrySlugParam && x.role !== slug).sort((a, b) => b.count - a.count).slice(0, 8).map((x) => ({ title: x.roleTitle, slug: x.role, count: x.count })),
    },
  }
}

export interface RoleCountryEntry {
  role: string
  roleTitle: string
  country: string
  name: string
  count: number
}

/** Every role x country page that qualifies (jobs that name the country), for the sitemap, the hub and related links. */
async function loadCountryIndex(): Promise<RoleCountryEntry[]> {
  const rows = await prisma.job.findMany({ where: { closedAt: null, country: { in: ['other', 'unknown'] }, ...publicSource, ...ANY_ROLE_TITLE }, select: { title: true, location: true, company: true } })
  // Which country each job names, once.
  const withCountries = rows.map((r) => ({ title: r.title, company: r.company, codes: COUNTRY_CODES.filter((c) => namesCountry(r.location, c)) })).filter((r) => r.codes.length)
  const out: RoleCountryEntry[] = []
  for (const role of ROLES) {
    const inRole = withCountries.filter((r) => titleInRole(r.title, role))
    for (const code of COUNTRY_CODES) {
      const companies = inRole.filter((r) => r.codes.includes(code)).map((r) => r.company)
      const cSlug = countrySlug(code)
      if (cSlug && countryQualifies(companies)) out.push({ role: role.slug, roleTitle: role.title, country: cSlug, name: countryBySlug(cSlug)!.name, count: companies.length })
    }
  }
  return out
}

const cachedCountryIndex = dayCache('role-country-index-v4', loadCountryIndex)
export const getRoleCountryIndex = () => orEmpty('country index', cachedCountryIndex())

// ---- Full job list (paginated), for "See all" and "all jobs at one employer" ----

export const LIST_PAGE_SIZE = 50

export interface RoleJobList {
  jobs: RoleJob[]
  total: number
  page: number
  pages: number
  employer: string | null
}

/** Every open job for a role in its scope (nationwide, a state, or a country), newest first, one page at a time. */
async function loadJobList(slug: string, kind: string, place: string, page: number, employer: string): Promise<RoleJobList | null> {
  const role = roleBySlug(slug)
  if (!role) return null
  let jobs: RoleJob[]
  if (kind === 'state') {
    const st = stateBySlug(place)
    if (!st) return null
    jobs = (await jobsFor(role, st.code)).sort((a, b) => postedMs(b) - postedMs(a))
  } else if (kind === 'country') {
    const c = countryBySlug(place)
    if (!c) return null
    const all = await jobsForRoleAbroad(role, c.code)
    jobs = countryOrder(all.filter((j) => openToPerson(openTo(j.location), c.code)), all.filter((j) => namesCountryJob(j, c.code)))
  } else {
    jobs = (await jobsFor(role)).sort((a, b) => postedMs(b) - postedMs(a))
  }
  if (employer) jobs = jobs.filter((j) => j.company.trim().toLowerCase() === employer.toLowerCase())
  const pages = Math.max(1, Math.ceil(jobs.length / LIST_PAGE_SIZE))
  const p = Math.min(Math.max(1, page), pages)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return { jobs: jobs.slice((p - 1) * LIST_PAGE_SIZE, p * LIST_PAGE_SIZE).map(({ keywords: _k, ...j }) => j), total: jobs.length, page: p, pages, employer: employer || null }
}

export const getRoleJobList = dayCache('role-job-list-v3', loadJobList)

/**
 * Jobs for one role (and optionally one state or country) first seen after `since`, newest first.
 * For the job alert emails. Not cached: it runs once per distinct alert a day.
 */
export async function freshRoleJobs(roleSlug: string, place: string, since: Date): Promise<RoleJob[]> {
  const role = roleBySlug(roleSlug)
  if (!role) return []
  const state = place ? stateBySlug(place) : null
  const country = place && !state ? countryBySlug(place) : null
  if (place && !state && !country) return []
  let jobs: RoleJob[]
  if (country) jobs = (await jobsForRoleAbroad(role, country.code)).filter((j) => openToPerson(openTo(j.location), country.code))
  else jobs = await jobsFor(role, state?.code)
  return jobs.filter((j) => j.firstSeenAt > since).sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime())
}
