// Applications store their fit base (title + level points) in categoryScores (JSON, no
// migration) together with a key of the inputs it was worked out with (target titles + the
// levels picked in the fitting). Lists compare that key to the current inputs and recompute
// from the master snapshot when it differs, so changing titles or levels never leaves stale %.
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { fitBaseFromMaster, fitKeyOf } from '@/lib/fit'
import { loadFitting } from '@/lib/feed/fitting'
import { loadPrefs } from '@/lib/feed/feed-server'

type Row = { id: string; resumeId?: string | null; jobTitle: string; categoryScores?: unknown }

export async function withFitBase<T extends Row>(rows: T[], userId: string): Promise<T[]> {
  const scoresOf = (r: T) => ((r.categoryScores ?? null) as Record<string, unknown> | null)
  const candidates = rows.filter((r) => scoresOf(r) !== null)
  if (candidates.length === 0) return rows
  try {
    const fitting = await loadFitting(userId)
    const resumeIds = [...new Set(candidates.map((r) => r.resumeId).filter((x): x is string => !!x))]
    const titlesByResume = new Map<string, string[]>()
    await Promise.all(resumeIds.map(async (id) => titlesByResume.set(id, (await loadPrefs(id).catch(() => null))?.targetTitles ?? [])))
    const keyOf = (r: T) => fitKeyOf(r.resumeId ? titlesByResume.get(r.resumeId) ?? [] : [], fitting.levels)

    const stale = candidates.filter((r) => typeof scoresOf(r)?.fitBase !== 'number' || scoresOf(r)?.fitKey !== keyOf(r))
    if (stale.length === 0) return rows
    const masters = await prisma.jobApplication.findMany({ where: { id: { in: stale.map((r) => r.id) } }, select: { id: true, originalContent: true } })
    const byId = new Map(masters.map((m) => [m.id, m.originalContent]))
    const out = new Map<string, { fitBase: number; fitKey: string }>()
    for (const r of stale) {
      const titles = r.resumeId ? titlesByResume.get(r.resumeId) ?? [] : []
      const base = fitBaseFromMaster(r.jobTitle, byId.get(r.id), titles, fitting.levels)
      if (base !== null) out.set(r.id, { fitBase: base, fitKey: keyOf(r) })
    }
    await Promise.allSettled(
      stale
        .filter((r) => out.has(r.id))
        .map((r) => prisma.jobApplication.update({ where: { id: r.id }, data: { categoryScores: { ...scoresOf(r), ...out.get(r.id)! } as Prisma.InputJsonValue } }))
    )
    return rows.map((r) => (out.has(r.id) ? { ...r, categoryScores: { ...scoresOf(r), ...out.get(r.id)! } } : r))
  } catch {
    return rows
  }
}
