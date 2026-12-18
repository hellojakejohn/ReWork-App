// Who is behind each queue item (admin only). Server only.
import { prisma } from '@/lib/prisma'
import { isAdminEmail } from '@/lib/admin'
import type { QueuePerson } from '@/lib/admin-queue'

export async function queuePeople(userIds: (string | null)[]): Promise<Record<string, QueuePerson>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))]
  if (ids.length === 0) return {}
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } })
  return Object.fromEntries(
    users.map((u) => [u.id, { label: [u.name, u.email].filter(Boolean).join(' · ') || 'No name', isAdmin: !!u.email && isAdminEmail(u.email) }])
  )
}
