// DB reads for the public company pages: one page per job board with enough open jobs. Facts only
// (counts, ages, newest openings), cached for a day like the role pages. The counting happens in
// SQL, so a page costs a few KB however many jobs the company has. The two caching rules in
// role-pages-server.ts apply here: no cached read inside another, and a failed read throws.
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { companyIndex, rolesFromTitles, type CompanyEntry } from '@/lib/company-pages'
import { SEARCH_ONLY_SOURCES } from '@/lib/feed/sources'
import type { RoleJob } from '@/lib/role-pages'

const ONE_DAY = 24 * 3600
const NEWEST = 25

export interface CompanyPageData {
  slug: string
  company: string
  open: number
  openUs: number
  remote: number
  withPay: number
  postedLast30: number
  openOver90: number
  /** Half the open posts are older than this many days. Null when no post has a date. */
  medianAge: number | null
  closedLast30: number
  trackedSince: string
  updatedAt: string
  roles: { slug: string; title: string; count: number }[]
  locations: { location: string; count: number }[]
  jobs: RoleJob[]
}

/** Every company page, biggest first, for the hub, the sitemap and links from role pages. */
async function loadIndex(): Promise<CompanyEntry[]> {
  const rows = await prisma.$queryRaw<{ board: string; company: string; open: number; openUs: number }[]>`
    SELECT board, mode() WITHIN GROUP (ORDER BY company) AS company, count(*)::int AS open,
      count(*) FILTER (WHERE country = 'us')::int AS "openUs"
    FROM "jobs"
    WHERE "closedAt" IS NULL AND NOT (source = ANY(${SEARCH_ONLY_SOURCES}))
    GROUP BY board`
  return companyIndex(rows)
}

const cachedIndex = unstable_cache(loadIndex, ['company-index-v3'], { revalidate: ONE_DAY })

export async function getCompanyIndex(): Promise<CompanyEntry[]> {
  try {
    return await cachedIndex()
  } catch (error) {
    console.error('[company-pages] index failed:', (error as Error)?.message)
    return []
  }
}

interface Totals {
  open: number
  openUs: number
  remote: number
  withPay: number
  postedLast30: number
  openOver90: number
  medianAge: number | null
  closedLast30: number
  trackedSince: Date
}

async function loadCompany(slug: string, board: string, company: string): Promise<CompanyPageData> {
  const [totals] = await prisma.$queryRaw<Totals[]>`
    SELECT
      count(*) FILTER (WHERE "closedAt" IS NULL)::int AS open,
      count(*) FILTER (WHERE "closedAt" IS NULL AND country = 'us')::int AS "openUs",
      count(*) FILTER (WHERE "closedAt" IS NULL AND remote)::int AS remote,
      count(*) FILTER (WHERE "closedAt" IS NULL AND "payLabel" IS NOT NULL)::int AS "withPay",
      count(*) FILTER (WHERE "closedAt" IS NULL AND "postedAt" >= now() - interval '30 days')::int AS "postedLast30",
      count(*) FILTER (WHERE "closedAt" IS NULL AND "postedAt" < now() - interval '90 days')::int AS "openOver90",
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM now() - "postedAt") / 86400) FILTER (WHERE "closedAt" IS NULL))::float8 AS "medianAge",
      count(*) FILTER (WHERE "closedAt" >= now() - interval '30 days')::int AS "closedLast30",
      min("firstSeenAt") AS "trackedSince"
    FROM "jobs" WHERE board = ${board}`
  const titles = await prisma.$queryRaw<{ title: string; n: number }[]>`
    SELECT title, count(*)::int AS n FROM "jobs"
    WHERE board = ${board} AND "closedAt" IS NULL
    GROUP BY title ORDER BY n DESC LIMIT 300`
  const locations = await prisma.$queryRaw<{ location: string; count: number }[]>`
    SELECT location, count(*)::int AS count FROM "jobs"
    WHERE board = ${board} AND "closedAt" IS NULL AND location <> ''
    GROUP BY location ORDER BY count DESC, location LIMIT 8`
  const jobs = await prisma.job.findMany({
    where: { board, closedAt: null },
    select: { id: true, title: true, location: true, remote: true, usState: true, payLabel: true, postedAt: true, firstSeenAt: true, url: true },
    orderBy: [{ postedAt: { sort: 'desc', nulls: 'last' } }, { firstSeenAt: 'desc' }],
    take: NEWEST,
  })
  return {
    ...totals,
    medianAge: totals.medianAge === null ? null : Math.round(totals.medianAge),
    slug,
    company,
    trackedSince: totals.trackedSince.toISOString(),
    updatedAt: new Date().toISOString(),
    roles: rolesFromTitles(titles),
    locations,
    jobs: jobs.map((j) => ({ ...j, company })),
  }
}

const cachedCompany = unstable_cache(loadCompany, ['company-page-v3'], { revalidate: ONE_DAY })

export async function getCompanyPage(slug: string): Promise<CompanyPageData | null> {
  // Not getCompanyIndex: a failed index read must not turn a real page into a 404.
  const entry = (await cachedIndex()).find((c) => c.slug === slug)
  return entry ? cachedCompany(entry.slug, entry.board, entry.company) : null
}
