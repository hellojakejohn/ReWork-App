// DB reads for the public "Is <company> hiring?" pages: one page per job board with enough open
// jobs. Facts only (counts, newest openings, closed in the last 30 days), cached for 6 hours.
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { publicSource } from '@/lib/feed/sources'

const SIX_HOURS = 6 * 3600
/** A page needs this many open jobs, or it is too thin to be useful. */
export const MIN_COMPANY_JOBS = 5
const BOARD_RE = /^[a-z0-9][a-z0-9._-]{0,60}$/i

export interface CompanyJob {
  title: string
  location: string
  remote: boolean
  payLabel: string | null
  postedAt: string | null
  firstSeenAt: string
  url: string
}

export interface CompanyPageData {
  board: string
  company: string
  open: number
  remote: number
  closedLast30: number
  firstSeenAt: string
  updatedAt: string
  jobs: CompanyJob[]
}

async function loadCompany(board: string): Promise<CompanyPageData | null> {
  if (!BOARD_RE.test(board)) return null
  try {
    const open = await prisma.job.findMany({
      where: { board, closedAt: null, country: { not: 'other' }, ...publicSource },
      select: { company: true, title: true, location: true, remote: true, payLabel: true, postedAt: true, firstSeenAt: true, url: true },
      orderBy: { firstSeenAt: 'desc' },
      take: 2000,
    })
    if (open.length < MIN_COMPANY_JOBS) return null
    const since = new Date(Date.now() - 30 * 86_400_000)
    const [closedLast30, first] = await Promise.all([
      prisma.job.count({ where: { board, ...publicSource, closedAt: { gte: since } } }),
      prisma.job.findFirst({ where: { board, ...publicSource }, orderBy: { firstSeenAt: 'asc' }, select: { firstSeenAt: true } }),
    ])
    // The company name as most of its posts spell it.
    const names = new Map<string, number>()
    for (const j of open) names.set(j.company, (names.get(j.company) ?? 0) + 1)
    const company = [...names.entries()].sort((a, b) => b[1] - a[1])[0][0]
    return {
      board,
      company,
      open: open.length,
      remote: open.filter((j) => j.remote).length,
      closedLast30,
      firstSeenAt: (first?.firstSeenAt ?? open[open.length - 1].firstSeenAt).toISOString(),
      updatedAt: new Date().toISOString(),
      jobs: open.slice(0, 25).map((j) => ({
        title: j.title,
        location: j.location,
        remote: j.remote,
        payLabel: j.payLabel,
        postedAt: j.postedAt ? j.postedAt.toISOString() : null,
        firstSeenAt: j.firstSeenAt.toISOString(),
        url: j.url,
      })),
    }
  } catch (error) {
    console.error('[company-pages] load failed:', (error as Error)?.message)
    // Rethrow: unstable_cache keeps a returned null for 6 hours (a cached 404), a throw it doesn't.
    throw error
  }
}

export const getCompanyPage = unstable_cache(loadCompany, ['company-page-v2'], { revalidate: SIX_HOURS })

/** Boards that qualify, biggest first, for the sitemap (capped so it stays a useful list). */
async function loadCompanyIndex(): Promise<string[]> {
  try {
    const rows = await prisma.job.groupBy({
      by: ['board'],
      where: { closedAt: null, country: { not: 'other' }, ...publicSource },
      _count: { _all: true },
      orderBy: { _count: { board: 'desc' } },
      take: 500,
    })
    return rows.filter((r) => r._count._all >= MIN_COMPANY_JOBS && BOARD_RE.test(r.board)).map((r) => r.board)
  } catch (error) {
    // Rethrow so an empty list is never cached for 6 hours; callers fall back.
    throw error
  }
}

export const getCompanyIndex = unstable_cache(loadCompanyIndex, ['company-index-v2'], { revalidate: SIX_HOURS })
