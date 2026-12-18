// Older applications never saved their fit base (title + level points). Lists work it out
// once from the master snapshot and save it in categoryScores (JSON, no migration), so the
// heavy snapshot is only read the first time.
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { fitBaseFromMaster } from '@/lib/fit'

type Row = { id: string; jobTitle: string; categoryScores?: unknown }

export async function withFitBase<T extends Row>(rows: T[]): Promise<T[]> {
  const scoresOf = (r: T) => ((r.categoryScores ?? null) as Record<string, unknown> | null)
  const missing = rows.filter((r) => typeof scoresOf(r)?.fitBase !== 'number' && scoresOf(r) !== null)
  if (missing.length === 0) return rows
  try {
    const masters = await prisma.jobApplication.findMany({ where: { id: { in: missing.map((r) => r.id) } }, select: { id: true, originalContent: true } })
    const byId = new Map(masters.map((m) => [m.id, m.originalContent]))
    const out = new Map<string, number>()
    for (const r of missing) {
      const base = fitBaseFromMaster(r.jobTitle, byId.get(r.id))
      if (base !== null) out.set(r.id, base)
    }
    await Promise.allSettled(
      missing
        .filter((r) => out.has(r.id))
        .map((r) =>
          prisma.jobApplication.update({ where: { id: r.id }, data: { categoryScores: { ...scoresOf(r), fitBase: out.get(r.id)! } as Prisma.InputJsonValue } })
        )
    )
    return rows.map((r) => (out.has(r.id) ? { ...r, categoryScores: { ...scoresOf(r), fitBase: out.get(r.id)! } } : r))
  } catch {
    return rows
  }
}
