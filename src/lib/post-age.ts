// How old live job posts are, counted from the boards we read. Only sources that publish the date a
// post first went up (Greenhouse first_published, Ashby publishedAt), so the ages are real. A long-open
// post is not proof of a ghost job, and nothing here says it is. Same caching rules as role-pages-server.ts.
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { companyName, companySlug } from '@/lib/company-pages'

/** Fewest posts before a company is named in a ranking. */
export const MIN_RANKED_POSTS = 50

export interface AgeRow {
  /** Null on the row for every board together. */
  board: string | null
  company: string
  n: number
  median: number
  d7: number
  d30: number
  d60: number
  d90: number
  d180: number
  d365: number
}

export interface PostAge {
  posts: number
  companies: number
  median: number
  /** Shares of all posts, 0 to 1. */
  over30: number
  over90: number
  over180: number
  over365: number
  buckets: { label: string; share: number }[]
  newest: RankedCompany[]
  oldest: RankedCompany[]
  updatedAt: string
}

export interface RankedCompany {
  slug: string
  company: string
  posts: number
  median: number
  over90: number
}

/** The dN counts are posts older than N days, so each bucket is the gap between two of them. */
export function summarizePostAge(rows: AgeRow[], now: Date, top = 10): PostAge | null {
  const all = rows.find((r) => r.board === null)
  if (!all || all.n === 0) return null
  const share = (x: number) => x / all.n
  const ranked = rows
    .filter((r): r is AgeRow & { board: string } => r.board !== null && r.n >= MIN_RANKED_POSTS)
    .map((r) => {
      const company = companyName(r.board, r.company)
      return { slug: companySlug(company), company, posts: r.n, median: Math.round(r.median), over90: r.d90 / r.n }
    })
    .sort((a, b) => a.median - b.median || a.company.localeCompare(b.company))
  return {
    posts: all.n,
    companies: rows.filter((r) => r.board !== null).length,
    median: Math.round(all.median),
    over30: share(all.d30),
    over90: share(all.d90),
    over180: share(all.d180),
    over365: share(all.d365),
    buckets: [
      { label: 'A week or less', share: share(all.n - all.d7) },
      { label: '8 to 30 days', share: share(all.d7 - all.d30) },
      { label: '31 to 60 days', share: share(all.d30 - all.d60) },
      { label: '61 to 90 days', share: share(all.d60 - all.d90) },
      { label: '3 to 6 months', share: share(all.d90 - all.d180) },
      { label: '6 to 12 months', share: share(all.d180 - all.d365) },
      { label: 'Over a year', share: share(all.d365) },
    ],
    newest: ranked.slice(0, top),
    oldest: ranked.slice(-top).reverse(),
    updatedAt: now.toISOString(),
  }
}

async function loadPostAge(): Promise<PostAge | null> {
  const rows = await prisma.$queryRaw<AgeRow[]>`
    SELECT board, mode() WITHIN GROUP (ORDER BY company) AS company, count(*)::int AS n,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY age))::float8 AS median,
      count(*) FILTER (WHERE age > 7)::int AS d7,
      count(*) FILTER (WHERE age > 30)::int AS d30,
      count(*) FILTER (WHERE age > 60)::int AS d60,
      count(*) FILTER (WHERE age > 90)::int AS d90,
      count(*) FILTER (WHERE age > 180)::int AS d180,
      count(*) FILTER (WHERE age > 365)::int AS d365
    FROM (
      SELECT board, company, extract(epoch FROM now() - "postedAt") / 86400 AS age
      FROM "jobs"
      WHERE "closedAt" IS NULL AND "postedAt" IS NOT NULL AND source IN ('greenhouse', 'ashby')
    ) open_posts
    GROUP BY GROUPING SETS ((), (board))`
  return summarizePostAge(rows, new Date())
}

const cachedPostAge = unstable_cache(loadPostAge, ['post-age-v1'], { revalidate: 24 * 3600 })

export async function getPostAge(): Promise<PostAge | null> {
  try {
    return await cachedPostAge()
  } catch (error) {
    console.error('[post-age] read failed:', (error as Error)?.message)
    return null
  }
}

export const percent = (x: number) => `${Math.round(x * 100)}%`
