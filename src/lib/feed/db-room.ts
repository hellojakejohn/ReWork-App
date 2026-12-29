// Room left in the database for new jobs. Supabase's free plan is 500 MB and the jobs table is
// nearly all of it (442 MB on Dec 29 2026, after new boards loaded). Past the limit the project
// can go read-only, which would take the whole site down, so the daily pull stops adding NEW
// jobs near the limit (it still marks seen jobs and closes gone ones, which frees space as the
// 7-day purge runs) and emails the admins. Server only.
import type { PrismaClient } from '@prisma/client'
import { getAdminEmails } from '@/lib/admin'
import { sendEmail } from '@/lib/email/send'
import { SITE_URL } from '@/lib/site'
import { track } from '@/lib/track'

export const WARN_MB = 465
export const FREEZE_MB = 480
export const LIMIT_MB = 500
const REPEAT_MS = 20 * 3_600_000

export type Room = 'ok' | 'warn' | 'full'

export const roomFor = (mb: number): Room => (mb >= FREEZE_MB ? 'full' : mb >= WARN_MB ? 'warn' : 'ok')

/** The whole database in MB, or null when it can't be read (then nothing is frozen). */
export async function dbSizeMb(db: Pick<PrismaClient, '$queryRaw'>): Promise<number | null> {
  try {
    const rows = await db.$queryRaw<{ mb: number }[]>`SELECT (pg_database_size(current_database()) / 1048576.0)::float8 AS mb`
    const mb = Number(rows[0]?.mb)
    return Number.isFinite(mb) ? mb : null
  } catch {
    return null
  }
}

export function roomEmail(mb: number, room: Room): { subject: string; text: string; html: string } {
  const size = Math.round(mb)
  const subject = room === 'full' ? `ReWork database is ${size} MB: new jobs paused` : `ReWork database is ${size} MB of 500`
  const what =
    room === 'full'
      ? `The daily job pull has stopped adding NEW jobs (freeze at ${FREEZE_MB} MB). Seen jobs are still refreshed and gone ones closed, and closed jobs are purged after 7 days, so the size should drop back on its own.`
      : `Over ${WARN_MB} MB. New jobs pause at ${FREEZE_MB} MB.`
  const text = `${what}\n\nSupabase free plan limit: ${LIMIT_MB} MB. Past it the project can go read-only and the site stops working.\nBiggest lever: fewer or smaller job boards, or Supabase Pro. Check: ${SITE_URL}/admin`
  const html = `<p>${what}</p><p>Supabase free plan limit: ${LIMIT_MB} MB. Past it the project can go read-only and the site stops working.</p><p>Biggest lever: fewer or smaller job boards, or Supabase Pro.</p>`
  return { subject, text, html }
}

/**
 * Read the size, and when it is near the limit email the admins (once per 20 hours, tracked in
 * events). Returns whether new jobs should be added.
 */
export async function checkJobRoom(
  db: PrismaClient,
  { now = new Date(), send = sendEmail }: { now?: Date; send?: typeof sendEmail } = {}
): Promise<{ addNew: boolean; mb: number | null; room: Room }> {
  const mb = await dbSizeMb(db)
  if (mb == null) return { addNew: true, mb, room: 'ok' }
  const room = roomFor(mb)
  if (room !== 'ok') {
    try {
      const last = await db.event.findFirst({ where: { name: 'db_size_alert' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true, props: true } })
      const lastRoom = (last?.props as { room?: string } | null)?.room
      const recent = !!last && now.getTime() - last.createdAt.getTime() < REPEAT_MS
      if (!recent || (room === 'full' && lastRoom !== 'full')) {
        const mail = roomEmail(mb, room)
        let sent = 0
        for (const to of getAdminEmails()) if ((await send({ to, subject: mail.subject, html: mail.html, text: mail.text, tag: 'db_size_alert' })).ok) sent++
        await track('db_size_alert', { mb: Math.round(mb), room, sent })
      }
    } catch (e) {
      console.error('[db-room] alert failed:', (e as Error)?.message)
    }
  }
  return { addNew: room !== 'full', mb, room }
}
