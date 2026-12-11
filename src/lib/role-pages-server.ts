// DB reads for the public role pages, cached for 6 hours (the pull runs once a day).
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { MIN_ROLE_JOBS, stateQualifies, ROLES, roleBySlug, stateBySlug, statesForRole, summarizeRole, titleInRole, type RoleDef, type RoleJob, type RoleState, type RoleSummary } from '@/lib/role-pages'
import { publicSource } from '@/lib/feed/sources'

const SIX_HOURS = 6 * 3600

/**
 * A rough pre-filter for the DB; titleInRole decides. Short terms ("rn", "sdr") only where a
 * word starts, or they'd pull in every "Western" and "Learning" and crowd out the real ones.
 */
function dbTerms(role: RoleDef): string[] {
  return role.any.flatMap((a) => {
    const t = a.trim()
    return t.length <= 3 ? [` ${t}`, `(${t}`, `${t} `, `${t},`] : [t]
  })
}

async function jobsFor(role: RoleDef, usState?: string): Promise<RoleJob[]> {
  const rows = await prisma.job.findMany({
    // Adzuna ads stay out of public pages (their terms are for showing ads in matches).
    where: { closedAt: null, country: { not: 'other' }, ...publicSource, ...(usState ? { usState } : {}), OR: dbTerms(role).map((t) => ({ title: { contains: t, mode: 'insensitive' as const } })) },
    select: { id: true, keywords: true, title: true, company: true, location: true, remote: true, usState: true, payLabel: true, postedAt: true, firstSeenAt: true, url: true },
    orderBy: { firstSeenAt: 'desc' },
    take: 3000,
  })
  return rows.filter((r) => titleInRole(r.title, role))
}

export interface RolePageData {
  role: RoleDef
  summary: RoleSummary
  updatedAt: string
  /** States with their own page for this role (role page only). */
  states?: RoleState[]
  /** Set on a role x state page. */
  state?: { code: string; slug: string; name: string }
}

async function loadRole(slug: string): Promise<RolePageData | null> {
  const role = roleBySlug(slug)
  if (!role) return null
  try {
    const jobs = await jobsFor(role)
    if (jobs.length < MIN_ROLE_JOBS) return null
    // Dates survive the cache as strings; summarize before caching.
    return { role, summary: summarizeRole(jobs), updatedAt: new Date().toISOString(), states: statesForRole(jobs) }
  } catch (error) {
    console.error('[role-pages] load failed:', (error as Error)?.message)
    // Rethrow: unstable_cache keeps a returned null for 6 hours (a cached 404), a throw it doesn't.
    throw error
  }
}

export const getRolePage = unstable_cache(loadRole, ['role-page-v8'], { revalidate: SIX_HOURS })

async function loadRoleState(slug: string, stateSlugParam: string): Promise<RolePageData | null> {
  const role = roleBySlug(slug)
  const state = stateBySlug(stateSlugParam)
  if (!role || !state) return null
  try {
    const jobs = await jobsFor(role, state.code)
    if (!stateQualifies(jobs.map((j) => j.company))) return null
    return { role, summary: summarizeRole(jobs), updatedAt: new Date().toISOString(), state: { ...state, slug: stateSlugParam } }
  } catch (error) {
    console.error('[role-pages] state load failed:', (error as Error)?.message)
    // Rethrow: unstable_cache keeps a returned null for 6 hours (a cached 404), a throw it doesn't.
    throw error
  }
}

export const getRoleStatePage = unstable_cache(loadRoleState, ['role-state-page-v3'], { revalidate: SIX_HOURS })

/** Every role x state page that qualifies, for the sitemap. One read of every open job. */
async function loadStateIndex(): Promise<{ role: string; state: string; count: number }[]> {
  let jobs: { title: string; usState: string | null; company: string }[]
  try {
    jobs = await prisma.job.findMany({ where: { closedAt: null, country: { not: 'other' }, ...publicSource, usState: { not: null } }, select: { title: true, usState: true, company: true } })
  } catch (error) {
    // Rethrow so an empty list is never cached for 6 hours; callers fall back.
    throw error
  }
  return ROLES.flatMap((role) => statesForRole(jobs.filter((j) => titleInRole(j.title, role))).map((st) => ({ role: role.slug, state: st.slug, count: st.count })))
}

export const getRoleStateIndex = unstable_cache(loadStateIndex, ['role-state-index-v4'], { revalidate: SIX_HOURS })

async function loadIndex(): Promise<{ slug: string; title: string; count: number }[]> {
  // One read of every open title, then each role counted in memory.
  let titles: string[]
  try {
    titles = (await prisma.job.findMany({ where: { closedAt: null, country: { not: 'other' }, ...publicSource }, select: { title: true } })).map((j) => j.title)
  } catch (error) {
    // Rethrow so an empty list is never cached for 6 hours; callers fall back.
    throw error
  }
  return ROLES.map((role) => ({ slug: role.slug, title: role.title, count: titles.filter((t) => titleInRole(t, role)).length }))
    .filter((r) => r.count >= MIN_ROLE_JOBS)
    .sort((a, b) => b.count - a.count)
}

export const getRoleIndex = unstable_cache(loadIndex, ['role-index-v4'], { revalidate: SIX_HOURS })
