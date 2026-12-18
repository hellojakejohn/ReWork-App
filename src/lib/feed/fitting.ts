// Database side of the fitting (see fitting-shared.ts). Server only.
import { prisma } from '@/lib/prisma'
import { cleanLevels, type Fitting } from './fitting-shared'

export async function loadFitting(userId: string): Promise<Fitting> {
  try {
    const row = await prisma.event.findFirst({ where: { userId, name: 'feed_fitting' }, orderBy: { createdAt: 'desc' }, select: { props: true } })
    const p = (row?.props ?? {}) as { levels?: unknown; status?: unknown }
    return { levels: cleanLevels(p.levels), status: p.status === 'done' || p.status === 'skipped' ? p.status : null }
  } catch {
    return { levels: [], status: null }
  }
}

export async function saveFitting(userId: string, fitting: Fitting): Promise<void> {
  await prisma.event.deleteMany({ where: { userId, name: 'feed_fitting' } })
  await prisma.event.create({ data: { userId, name: 'feed_fitting', props: { levels: fitting.levels, status: fitting.status } } })
}
