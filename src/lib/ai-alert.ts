// The AI provider alarm: every 6 hours a cron pings each routed provider (the same real
// call /api/health makes) and emails the admins when one is down for a reason that won't
// fix itself: a rejected or expired key, an account out of credit, or a missing key.
// Rate limits and overloads are transient and never alert.
//
// Why: Dec 2 2026 the Anthropic key expired (30-day console expiry) and every AI call
// failed for 5 days before a user hit it. This makes that a same-day email.
//
// EMAIL_AI_ALERT: on (default) | off. Sends through Resend like every other email
// (needs RESEND_API_KEY and EMAIL_MAILING_ADDRESS). One email per broken state per 20 hours,
// and one "back up" email when it recovers. Server only.
import { prisma } from '@/lib/prisma'
import { getAdminEmails } from '@/lib/admin'
import { SITE_URL } from '@/lib/site'
import { track } from '@/lib/track'
import { checkProviders, type ProviderCheck } from '@/lib/ai/health'
import type { AIErrorKind } from '@/lib/ai-errors'
import { esc } from '@/lib/email/templates'
import { sendEmail } from '@/lib/email/send'

const PERSISTENT: AIErrorKind[] = ['auth', 'quota', 'not_configured']
const REPEAT_MS = 20 * 3_600_000

export const aiAlertOn = () => (process.env.EMAIL_AI_ALERT?.trim().toLowerCase() || 'on') !== 'off'

export interface ProviderProblem {
  provider: string
  kind: AIErrorKind
  model?: string
  detail: string
}

const FIX: Partial<Record<AIErrorKind, string>> = {
  auth: 'The API key was rejected (expired, revoked or wrong). Create a new key with no expiry, replace it in Vercel env (Production + Preview), and redeploy.',
  quota: 'The account is out of credit. Top up billing (and turn on auto-reload).',
  not_configured: 'The API key env var is not set in Vercel. Add it and redeploy.',
}

/** Providers that some task routes to and that are down for a persistent reason. Pure. */
export function persistentProblems(checks: Record<string, ProviderCheck>): ProviderProblem[] {
  const out: ProviderProblem[] = []
  for (const [provider, c] of Object.entries(checks)) {
    if (!c.used || c.ok) continue
    // The main ping can pass while another routed model fails; those carry only a detail.
    const kind = c.kind ?? (Object.values(c.others ?? {}).map((o) => o.detail?.split(/[ :(]/)[0]).find((k) => PERSISTENT.includes(k as AIErrorKind)) as AIErrorKind | undefined)
    if (!kind || !PERSISTENT.includes(kind)) continue
    out.push({ provider, kind, model: c.model, detail: c.detail ?? Object.values(c.others ?? {}).find((o) => !o.ok)?.detail ?? '' })
  }
  return out
}

/** A stable key for "this broken state", so the same outage emails once per 20 hours. Pure. */
export const problemKey = (p: ProviderProblem[]) =>
  p
    .map((x) => `${x.provider}:${x.kind}`)
    .sort()
    .join(',')

export function alertEmail(problems: ProviderProblem[]): { subject: string; text: string; html: string } {
  const subject = `ReWork AI is down: ${problems.map((p) => `${p.provider} ${p.kind}`).join(', ')}`
  const lines = problems.map((p) => `${p.provider} (${p.model ?? 'model'}): ${FIX[p.kind] ?? p.kind}\n  ${p.detail.slice(0, 300)}`)
  const text = `Every AI feature on ReWork (resume parsing, tailoring, cover letters) is failing for users right now.\n\n${lines.join('\n\n')}\n\nCheck: ${SITE_URL}/api/health (signed in as admin)`
  const html = `<p>Every AI feature on ReWork (resume parsing, tailoring, cover letters) is failing for users right now.</p>${problems
    .map((p) => `<p><b>${esc(p.provider)}</b> (${esc(p.model ?? 'model')}): ${esc(FIX[p.kind] ?? p.kind)}<br><code>${esc(p.detail.slice(0, 300))}</code></p>`)
    .join('')}<p>Check: <a href="${SITE_URL}/api/health">${SITE_URL}/api/health</a> (signed in as admin)</p>`
  return { subject, text, html }
}

export type AIAlertResult =
  | { status: 'off' }
  | { status: 'ok'; recovered: boolean }
  | { status: 'already_alerted'; key: string }
  | { status: 'sent' | 'failed'; key: string; error?: string }

export async function runAIAlert({
  now = new Date(),
  check = checkProviders,
  send = sendEmail,
}: { now?: Date; check?: typeof checkProviders; send?: typeof sendEmail } = {}): Promise<AIAlertResult> {
  if (!aiAlertOn()) return { status: 'off' }
  const problems = persistentProblems((await check()) as Record<string, ProviderCheck>)
  const last = await prisma.event.findFirst({ where: { name: 'ai_alert' }, orderBy: { createdAt: 'desc' }, select: { props: true, createdAt: true } })
  const lastProps = (last?.props ?? {}) as { status?: string; key?: string }
  const lastWasDown = !!last && lastProps.status !== 'recovered'
  const to = getAdminEmails()

  if (problems.length === 0) {
    if (!lastWasDown) return { status: 'ok', recovered: false }
    for (const addr of to) {
      await send({ to: addr, subject: 'ReWork AI is back up', text: `The AI providers pass the health check again.\n\n${SITE_URL}/api/health`, html: `<p>The AI providers pass the health check again.</p>`, tag: 'ai_alert' })
    }
    await track('ai_alert', { status: 'recovered' })
    return { status: 'ok', recovered: true }
  }

  const key = problemKey(problems)
  if (lastWasDown && lastProps.key === key && now.getTime() - last!.createdAt.getTime() < REPEAT_MS) {
    return { status: 'already_alerted', key }
  }
  const mail = alertEmail(problems)
  const errors: string[] = []
  for (const addr of to) {
    const res = await send({ to: addr, subject: mail.subject, html: mail.html, text: mail.text, tag: 'ai_alert' })
    if (!res.ok) errors.push(res.error)
  }
  const ok = errors.length < to.length
  await track('ai_alert', { status: ok ? 'sent' : 'failed', key, error: errors[0]?.slice(0, 200) })
  return ok ? { status: 'sent', key } : { status: 'failed', key, error: errors[0] }
}

// Low-credit warning. Anthropic has no balance API, so this estimates it: the credit you
// loaded (AI_CREDIT_USD) minus our own ai_call spend since AI_CREDIT_SINCE (ISO date of the
// top-up). Off until both are set. Warns once per 3 days when the estimate drops under
// AI_CREDIT_WARN_USD (default 5). The estimate can drift from the console, so it is a
// heads-up; the hard-failure alert above is still the backstop. AI_AUTO_RELOAD=true turns
// this estimate off (Console auto-reload keeps the balance topped up).
const CREDIT_REPEAT_MS = 72 * 3_600_000

export interface CreditConfig {
  creditUsd: number
  since: Date
  warnUsd: number
}

/** Reads the env vars, or null when the watch is off or misconfigured. Pure. */
export function creditConfig(env: Record<string, string | undefined> = process.env): CreditConfig | null {
  // Auto-reload on in the Anthropic Console: the balance refills itself, so our estimate only
  // false-alarms. The hard-failure alert (runAIAlert) still catches a real auth/quota outage.
  if (/^(1|true|yes|on)$/i.test(env.AI_AUTO_RELOAD?.trim() ?? '')) return null
  const creditUsd = Number(env.AI_CREDIT_USD)
  const since = new Date(env.AI_CREDIT_SINCE ?? '')
  const warn = Number(env.AI_CREDIT_WARN_USD)
  if (!(creditUsd > 0) || Number.isNaN(since.getTime())) return null
  return { creditUsd, since, warnUsd: warn > 0 ? warn : 5 }
}

export function creditEmail(remaining: number, cfg: CreditConfig) {
  const r = Math.max(0, remaining).toFixed(2)
  const day = cfg.since.toISOString().slice(0, 10)
  const subject = `ReWork Anthropic credit is low: about $${r} left`
  const text = `By our own spend log, about $${r} of the $${cfg.creditUsd} loaded since ${day} is left. At $0 every AI feature stops.\n\nTop up at platform.claude.com (Billing) and turn on auto-reload, then update AI_CREDIT_USD and AI_CREDIT_SINCE in Vercel so this estimate resets.`
  const html = `<p>By our own spend log, about <b>$${esc(r)}</b> of the $${cfg.creditUsd} loaded since ${esc(day)} is left. At $0 every AI feature stops.</p><p>Top up at platform.claude.com (Billing) and turn on auto-reload, then update <code>AI_CREDIT_USD</code> and <code>AI_CREDIT_SINCE</code> in Vercel so this estimate resets.</p>`
  return { subject, text, html }
}

export type CreditWatchResult = { status: 'off' } | { status: 'ok' | 'already_alerted' | 'sent'; remainingUsd: number }

export async function runCreditWatch({
  now = new Date(),
  send = sendEmail,
  env = process.env,
}: { now?: Date; send?: typeof sendEmail; env?: Record<string, string | undefined> } = {}): Promise<CreditWatchResult> {
  const cfg = creditConfig(env)
  if (!cfg || !aiAlertOn()) return { status: 'off' }
  const rows = await prisma.$queryRaw<{ spent: number }[]>`
    SELECT COALESCE(SUM((props->>'costUsd')::numeric), 0)::float8 AS spent
    FROM "events" WHERE name = 'ai_call' AND "createdAt" >= ${cfg.since}`
  const spent = Number(rows[0]?.spent ?? 0)
  const remainingUsd = Math.round((cfg.creditUsd - spent) * 100) / 100
  const low = remainingUsd < cfg.warnUsd
  let status: 'ok' | 'already_alerted' | 'sent' = 'ok'
  if (low) {
    const last = await prisma.event.findFirst({
      where: { name: 'ai_check', props: { path: ['status'], equals: 'low_credit' } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    })
    if (last && now.getTime() - last.createdAt.getTime() < CREDIT_REPEAT_MS) {
      status = 'already_alerted'
    } else {
      const mail = creditEmail(remainingUsd, cfg)
      for (const addr of getAdminEmails()) await send({ to: addr, subject: mail.subject, html: mail.html, text: mail.text, tag: 'ai_alert' })
      status = 'sent'
    }
  }
  await track('ai_check', { status: status === 'sent' ? 'low_credit' : low ? 'low_credit_quiet' : 'ok', remainingUsd, spentUsd: Math.round(spent * 100) / 100 })
  return { status, remainingUsd }
}
