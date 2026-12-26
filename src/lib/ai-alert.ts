// The AI provider alarm: every 6 hours a cron pings each routed provider (the same real
// call /api/health makes) and emails the admins when one is down for a reason that won't
// fix itself: a rejected or expired key, an account out of credit, or a missing key.
// Rate limits and overloads are transient and never alert. There is deliberately no
// estimated low-credit email: Anthropic has no balance API, the estimate false-alarmed
// (the console is on auto-reload), and a failed reload surfaces here as a quota error.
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
