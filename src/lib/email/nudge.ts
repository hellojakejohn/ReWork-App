// The one-time "finish setting up" email (server only). Most sign-ups stall before their
// first tailor: some never upload, some see matches and leave. Once per person, 20 hours to
// 7 days after sign-up, and only while they're away:
//   no resume        -> "Add my resume"
//   resume, 0 tailors -> their top open match, "Tailor for this job"
// Rides the daily-email cron under the same EMAIL_WEEKLY switch (off | dry | admins | live)
// and the same opt-out (weekly off or unsubscribed = no nudge). One `nudge_email` event each.
import { prisma } from '@/lib/prisma'
import { isTestAccountEmail } from '@/lib/test-account'
import { isAdminEmail } from '@/lib/admin'
import { FREE_TAILORS_PER_MONTH } from '@/lib/plans'
import { SITE_URL } from '@/lib/site'
import { track } from '@/lib/track'
import { weeklyMode, type WeeklyMode } from './config'
import { getEmailPrefs } from './prefs'
import { sendEmail } from './send'
import { nudgeEmail, type EmailContent } from './templates'
import { footerFor, oneClickUnsubscribeUrl } from './weekly'
import { firstName } from './weekly-rules'

const HOUR = 3_600_000
export const NUDGE_MIN_AGE_H = 20
export const NUDGE_MAX_AGE_H = 7 * 24
export const NUDGE_QUIET_H = 20
export const NUDGE_WHY = 'You get this because you made a ReWork account. We send it once.'

export type NudgeStage = 'upload' | 'tailor'

/** Which nudge fits, or null for none. Pure, so it's unit tested. */
export function nudgeStage(p: { hasResume: boolean; tailors: number; nudged: boolean; lastActiveAt: Date | null; createdAt: Date }, now: Date): NudgeStage | null {
  if (p.nudged || p.tailors > 0) return null
  const age = now.getTime() - p.createdAt.getTime()
  if (age < NUDGE_MIN_AGE_H * HOUR || age > NUDGE_MAX_AGE_H * HOUR) return null
  if (p.lastActiveAt && now.getTime() - p.lastActiveAt.getTime() < NUDGE_QUIET_H * HOUR) return null
  return p.hasResume ? 'tailor' : 'upload'
}

export async function buildNudge(userId: string, name: string | null, stage: NudgeStage): Promise<EmailContent> {
  const utm = 'utm_source=email&utm_medium=nudge'
  let ctaUrl = `${SITE_URL}/dashboard?${utm}`
  let top: { title: string; company: string; score: number } | null = null
  if (stage === 'tailor') {
    const m = await prisma.jobMatch
      .findFirst({
        where: { userId, dismissedAt: null, applicationId: null, job: { closedAt: null } },
        orderBy: [{ rank: 'desc' }, { score: 'desc' }],
        include: { job: { select: { title: true, company: true } } },
      })
      .catch(() => null)
    if (m) {
      top = { title: m.job.title, company: m.job.company, score: m.score }
      ctaUrl = `${SITE_URL}/dashboard?match=${encodeURIComponent(m.id)}&${utm}`
    }
  }
  return nudgeEmail({ firstName: firstName(name), stage, ctaUrl, freeTailors: FREE_TAILORS_PER_MONTH, top }, footerFor(userId, NUDGE_WHY))
}

export interface NudgeSummary {
  mode: WeeklyMode
  considered: number
  sent: number
  dry: number
  failed: number
}

export async function runNudges({ now = new Date(), mode = weeklyMode() }: { now?: Date; mode?: WeeklyMode } = {}): Promise<NudgeSummary> {
  const summary: NudgeSummary = { mode, considered: 0, sent: 0, dry: 0, failed: 0 }
  if (mode === 'off') return summary
  const users = await prisma.user.findMany({
    where: { createdAt: { gte: new Date(now.getTime() - NUDGE_MAX_AGE_H * HOUR), lte: new Date(now.getTime() - NUDGE_MIN_AGE_H * HOUR) } },
    select: { id: true, email: true, name: true, createdAt: true },
    take: 200,
  })
  if (users.length === 0) return summary
  const ids = users.map((u) => u.id)
  const [resumes, tailored, nudges, active] = await Promise.all([
    prisma.resume.groupBy({ by: ['userId'], where: { userId: { in: ids }, isActive: true }, _count: { _all: true } }),
    prisma.event.groupBy({ by: ['userId'], where: { userId: { in: ids }, name: 'tailored' }, _count: { _all: true } }),
    // Only a sent nudge counts: a dry run or a failed send tries again the next day.
    prisma.event.findMany({ where: { userId: { in: ids }, name: 'nudge_email' }, select: { userId: true, props: true } }),
    prisma.event.groupBy({
      by: ['userId'],
      where: { userId: { in: ids }, name: { notIn: ['ai_call', 'ai_inflight', 'weekly_email', 'feed_match', 'nudge_email', 'welcome_email', 'ai_cap_band'] } },
      _max: { createdAt: true },
    }),
  ])
  const hasResume = new Set(resumes.map((r) => r.userId))
  const tailors = new Map(tailored.map((t) => [t.userId, t._count._all]))
  const nudged = new Set(nudges.filter((n) => (n.props as { status?: string } | null)?.status === 'sent').map((n) => n.userId))
  const lastActive = new Map(active.filter((a) => a.userId).map((a) => [a.userId!, a._max.createdAt]))

  for (const u of users) {
    const stage = nudgeStage({ hasResume: hasResume.has(u.id), tailors: tailors.get(u.id) ?? 0, nudged: nudged.has(u.id), lastActiveAt: lastActive.get(u.id) ?? null, createdAt: u.createdAt }, now)
    if (!stage || !u.email || isTestAccountEmail(u.email)) continue
    if (mode === 'admins' && !isAdminEmail(u.email)) continue
    const prefs = await getEmailPrefs(u.id)
    if (!prefs || !prefs.weekly || prefs.unsubscribedAt) continue
    summary.considered++
    try {
      const content = await buildNudge(u.id, u.name, stage)
      if (mode === 'dry') {
        summary.dry++
        await track('nudge_email', { status: 'dry', stage, mode }, u.id)
        continue
      }
      const res = await sendEmail({ to: u.email, subject: content.subject, html: content.html, text: content.text, unsubscribeUrl: oneClickUnsubscribeUrl(u.id), tag: 'nudge' })
      if (res.ok) summary.sent++
      else summary.failed++
      await track('nudge_email', res.ok ? { status: 'sent', stage, mode, resendId: res.id } : { status: 'failed', stage, mode, error: res.error }, u.id)
    } catch (error) {
      summary.failed++
      await track('nudge_email', { status: 'failed', stage, mode, error: String((error as Error)?.message).slice(0, 200) }, u.id)
    }
  }
  return summary
}
