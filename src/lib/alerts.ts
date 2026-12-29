// Job alerts with no account (server only). "Email me new nurse jobs in St. Paul" on the public
// job pages and after /fit. Flow: sign up (stored unconfirmed) -> confirm email -> tap the link
// (a button page, so mail scanners can't confirm for someone) -> at most one email a day, only
// when something new appeared. One-tap unsubscribe in every email. Switch: EMAIL_ALERTS
// (off | dry | on, src/lib/email/config.ts). Never merged with users.
import { prisma } from '@/lib/prisma'
import { SITE_URL } from '@/lib/site'
import { track } from '@/lib/track'
import { alertsMode, mailingAddress, sendBlocker } from '@/lib/email/config'
import { sendEmail } from '@/lib/email/send'
import { alertConfirmEmail, alertDigestEmail, type EmailContent, type Footer } from '@/lib/email/templates'
import { alertConfirmToken, alertUnsubscribeToken } from '@/lib/email/unsubscribe'
import { freshRoleJobs } from '@/lib/role-pages-server'
import { ALERT_CONSENT_VERSION, MAX_ALERTS_PER_EMAIL, MAX_JOBS_PER_ALERT_EMAIL, alertCriteria, alertLabel } from '@/lib/alerts-shared'

const DAY_MS = 86_400_000
const enc = encodeURIComponent

export const alertsCanSend = () => alertsMode() === 'on' && !sendBlocker()
const pagePath = (role: string, place: string) => `/jobs/${role}${place ? `/${place}` : ''}`

const unsubUrl = (id: string) => `${SITE_URL}/api/alerts/unsubscribe?t=${enc(alertUnsubscribeToken(id))}`
function footer(id: string, why: string): Footer {
  return { siteUrl: SITE_URL, unsubscribeUrl: `${SITE_URL}/unsubscribe/alert?t=${enc(alertUnsubscribeToken(id))}`, settingsUrl: '', mailingAddress: mailingAddress() || '(mailing address not set)', why }
}

export type SaveAlertResult = { ok: true; id: string; sendConfirm: boolean } | { ok: false; reason: 'bad-criteria' | 'too-many' }

/**
 * Store the request. A repeat is not an error. The confirm email goes out for a new, unconfirmed or
 * resubscribed alert, at most once a day per alert (someone typing another person's address
 * can't make us mail them over and over).
 */
export async function saveAlert(
  input: { email: string; role: string; place: string },
  ctx: { ref: string; landing: string | null },
  now = new Date()
): Promise<SaveAlertResult> {
  if (!alertCriteria(input.role, input.place)) return { ok: false, reason: 'bad-criteria' }
  const key = { email_role_place: { email: input.email, role: input.role, place: input.place } }
  const existing = await prisma.jobAlert.findUnique({ where: key })
  if (existing) {
    // Active already: nothing to do (the answer doesn't say so).
    if (existing.confirmedAt && !existing.unsubscribedAt) return { ok: true, id: existing.id, sendConfirm: false }
    const recent = existing.confirmSentAt && now.getTime() - existing.confirmSentAt.getTime() < DAY_MS
    if (existing.unsubscribedAt) await prisma.jobAlert.update({ where: { id: existing.id }, data: { unsubscribedAt: null, confirmedAt: null, consentVersion: ALERT_CONSENT_VERSION } })
    return { ok: true, id: existing.id, sendConfirm: !recent }
  }
  const mine = await prisma.jobAlert.count({ where: { email: input.email, unsubscribedAt: null } })
  if (mine >= MAX_ALERTS_PER_EMAIL) return { ok: false, reason: 'too-many' }
  try {
    const row = await prisma.jobAlert.create({
      data: { email: input.email, role: input.role, place: input.place, ref: ctx.ref, landing: ctx.landing, consentVersion: ALERT_CONSENT_VERSION },
      select: { id: true },
    })
    return { ok: true, id: row.id, sendConfirm: true }
  } catch (error) {
    // Two submits at once: the unique index caught the second one.
    if ((error as { code?: string })?.code === 'P2002') {
      const row = await prisma.jobAlert.findUnique({ where: key, select: { id: true } })
      if (row) return { ok: true, id: row.id, sendConfirm: false }
    }
    throw error
  }
}

export function buildConfirmEmail(alert: { id: string; role: string; place: string }): EmailContent | null {
  const c = alertCriteria(alert.role, alert.place)
  if (!c) return null
  return alertConfirmEmail(
    { label: alertLabel(c.roleTitle, c.placeName), confirmUrl: `${SITE_URL}/alerts/confirm?t=${enc(alertConfirmToken(alert.id))}` },
    footer(alert.id, 'You get this because someone entered this address for job alerts on ReWork.')
  )
}

/** Send (or dry-run) the confirmation. Never throws. True only when a message went out. */
export async function sendConfirmEmail(alert: { id: string; email: string; role: string; place: string }, now = new Date()): Promise<boolean> {
  try {
    const mode = alertsMode()
    if (mode === 'off') return false
    const content = buildConfirmEmail(alert)
    if (!content) return false
    const blocked = sendBlocker()
    if (mode === 'dry' || blocked) {
      console.log(`[alerts] ${blocked ? `not sent (${blocked})` : 'dry run'}: confirm "${content.subject}"`)
      return false
    }
    const res = await sendEmail({ to: alert.email, subject: content.subject, html: content.html, text: content.text, unsubscribeUrl: unsubUrl(alert.id), tag: 'alert_confirm' })
    if (res.ok) await prisma.jobAlert.update({ where: { id: alert.id }, data: { confirmSentAt: now } })
    else console.error('[alerts] confirm email not sent:', res.error)
    return res.ok
  } catch (error) {
    console.error('[alerts] confirm email failed:', (error as Error)?.message)
    return false
  }
}

/** Turn an alert on. Idempotent; false when there's no such alert. Starts the "new since" clock now. */
export async function confirmAlert(id: string, now = new Date()): Promise<{ ok: boolean; role?: string; place?: string }> {
  const a = await prisma.jobAlert.findUnique({ where: { id } })
  if (!a) return { ok: false }
  if (!a.confirmedAt || a.unsubscribedAt) {
    await prisma.jobAlert.update({ where: { id }, data: { confirmedAt: now, lastSentAt: now, unsubscribedAt: null } })
    await track('alert_confirmed', { role: a.role, place: a.place })
  }
  return { ok: true, role: a.role, place: a.place }
}

export async function unsubscribeAlert(id: string): Promise<{ ok: boolean; role?: string }> {
  const a = await prisma.jobAlert.findUnique({ where: { id }, select: { id: true, role: true, unsubscribedAt: true } })
  if (!a) return { ok: false }
  if (!a.unsubscribedAt) await prisma.jobAlert.update({ where: { id }, data: { unsubscribedAt: new Date() } })
  return { ok: true, role: a.role }
}

/**
 * Sign-ups whose confirmation never went out (sending was off or failed at the time): the card promised it
 * would arrive, so each daily pass sends it, for a week after sign-up. Returns how many went out.
 */
export async function retryConfirms(now = new Date(), deadline = Infinity): Promise<number> {
  if (!alertsCanSend()) return 0
  const waiting = await prisma.jobAlert.findMany({
    where: { confirmedAt: null, unsubscribedAt: null, confirmSentAt: null, createdAt: { gt: new Date(now.getTime() - 7 * DAY_MS) } },
    orderBy: { createdAt: 'asc' },
    take: 200,
  })
  let n = 0
  for (const a of waiting) {
    if (Date.now() > deadline) break
    if (await sendConfirmEmail(a, now)) n++
  }
  return n
}

export interface AlertRunSummary {
  mode: string
  alerts: number
  sent: number
  skippedNoNew: number
  failed: number
  /** Confirmation emails that failed at sign-up and went out on this pass. */
  confirmsRetried: number
}

/**
 * The daily pass (after the morning job pull): for each active alert, the jobs first seen since its
 * last email. No new jobs, no email. Jobs are read once per distinct role + place.
 */
export async function runAlerts({ now = new Date(), deadline = Infinity }: { now?: Date; deadline?: number } = {}): Promise<AlertRunSummary> {
  const mode = alertsMode()
  const out: AlertRunSummary = { mode, alerts: 0, sent: 0, skippedNoNew: 0, failed: 0, confirmsRetried: 0 }
  if (mode === 'off') return out
  const blocked = sendBlocker()
  out.confirmsRetried = await retryConfirms(now, deadline)
  const alerts = await prisma.jobAlert.findMany({
    where: { confirmedAt: { not: null }, unsubscribedAt: null, OR: [{ lastSentAt: null }, { lastSentAt: { lt: new Date(now.getTime() - 20 * 3_600_000) } }] },
    orderBy: { createdAt: 'asc' },
    take: 2000,
  })
  out.alerts = alerts.length
  const byCriteria = new Map<string, Awaited<ReturnType<typeof freshRoleJobs>>>()
  for (const a of alerts) {
    if (Date.now() > deadline) break
    const c = alertCriteria(a.role, a.place)
    if (!c) continue
    const since = a.lastSentAt ?? a.confirmedAt ?? a.createdAt
    // One read per role + place, from the oldest "since" of the group; filtered per alert below.
    const ck = `${a.role}|${a.place}`
    if (!byCriteria.has(ck)) byCriteria.set(ck, await freshRoleJobs(a.role, a.place, new Date(now.getTime() - 14 * DAY_MS)))
    const fresh = byCriteria.get(ck)!.filter((j) => j.firstSeenAt > since)
    if (fresh.length === 0) {
      out.skippedNoNew++
      continue
    }
    const label = alertLabel(c.roleTitle, c.placeName)
    const content = alertDigestEmail(
      {
        label,
        jobs: fresh.slice(0, MAX_JOBS_PER_ALERT_EMAIL).map((j) => ({ title: j.title, company: j.company, location: j.location, payLabel: j.payLabel, fitUrl: `${SITE_URL}/fit?job=${enc(j.id)}&utm_source=email&utm_medium=alert` })),
        more: Math.max(0, fresh.length - MAX_JOBS_PER_ALERT_EMAIL),
        pageUrl: `${SITE_URL}${pagePath(a.role, a.place)}?utm_source=email&utm_medium=alert`,
        signupUrl: `${SITE_URL}/auth/signin?callbackUrl=%2Fdashboard&utm_source=email&utm_medium=alert`,
      },
      footer(a.id, `You get this because you asked ReWork for new ${label}.`)
    )
    if (mode === 'dry' || blocked) {
      console.log(`[alerts] ${blocked ? `not sent (${blocked})` : 'dry run'}: "${content.subject}"`)
      await track('alert_sent', { status: 'dry', n: fresh.length })
      continue
    }
    const res = await sendEmail({ to: a.email, subject: content.subject, html: content.html, text: content.text, unsubscribeUrl: unsubUrl(a.id), tag: 'alert' })
    await track('alert_sent', { status: res.ok ? 'sent' : 'failed', n: fresh.length })
    if (res.ok) {
      out.sent++
      await prisma.jobAlert.update({ where: { id: a.id }, data: { lastSentAt: now } })
    } else out.failed++
  }
  return out
}
