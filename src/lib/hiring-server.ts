// The one DB read for /hiring. Counting happens in SQL over a short list of boards, so the result is a
// dozen rows however many jobs they have. Same caching rules as company-pages-server.ts: dayCache, no
// cached read inside another, and a failed read throws instead of returning [].
import { dayCache } from '@/lib/day-cache'
import { prisma } from '@/lib/prisma'
import { buildHiring, HIRING_BOARDS, type HiringCompany } from '@/lib/hiring-pages'

interface Raw {
  board: string
  listed: string
  open: number
  posted30: number
  closed30: number
  medianAge: number | null
  over90: number
  trackedSince: Date
  checkedAt: Date
}

async function loadHiring(): Promise<HiringCompany[]> {
  const rows = await prisma.$queryRaw<Raw[]>`
    SELECT board, mode() WITHIN GROUP (ORDER BY company) AS listed,
      count(*) FILTER (WHERE "closedAt" IS NULL)::int AS open,
      count(*) FILTER (WHERE "closedAt" IS NULL AND "postedAt" >= now() - interval '30 days')::int AS posted30,
      count(*) FILTER (WHERE "closedAt" >= now() - interval '30 days')::int AS closed30,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM now() - "postedAt") / 86400) FILTER (WHERE "closedAt" IS NULL AND "postedAt" IS NOT NULL))::float8 AS "medianAge",
      count(*) FILTER (WHERE "closedAt" IS NULL AND "postedAt" < now() - interval '90 days')::int AS over90,
      min("firstSeenAt") AS "trackedSince",
      max("lastSeenAt") AS "checkedAt"
    FROM "jobs" WHERE board = ANY(${[...HIRING_BOARDS]}) GROUP BY board`
  // The day ReWork first saw any post come down, across all boards. Closures before it are unknown.
  const [first] = await prisma.$queryRaw<{ at: Date | null }[]>`SELECT min("closedAt") AS at FROM "jobs" WHERE board = ANY(${[...HIRING_BOARDS]})`
  const closuresSince = (first?.at ?? new Date()).toISOString()
  const now = new Date()
  return buildHiring(
    rows.map((r) => ({ ...r, medianAge: r.medianAge === null ? null : Math.round(r.medianAge), trackedSince: r.trackedSince.toISOString(), checkedAt: r.checkedAt.toISOString(), closuresSince })),
    now,
  )
}

const cached = dayCache('hiring-v1', loadHiring, { afterPull: true })

export async function getHiring(): Promise<HiringCompany[]> {
  try {
    return await cached()
  } catch (error) {
    console.error('[hiring] read failed:', (error as Error)?.message)
    return []
  }
}
