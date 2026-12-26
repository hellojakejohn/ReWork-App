// A paid pass (or Sprint) checkout that could not be turned into Pro days: the webhook has
// already answered Stripe "ok", so without this nobody would ever hear about it. Logs a
// `server_error` (shown in /admin) and emails the admins once per checkout session. It never
// throws and never changes how a pass is granted. Server only.
import { prisma } from '@/lib/prisma'
import { track } from '@/lib/track'
import { getAdminEmails } from '@/lib/admin'
import { SITE_URL } from '@/lib/site'
import { sendEmail } from '@/lib/email/send'

export type PassGrantProblem = 'no_user' | 'unknown_price'

const WHAT: Record<PassGrantProblem, string> = {
  no_user: 'no ReWork account matched this payment (no client reference, and no customer on file)',
  unknown_price: 'the price paid is neither STRIPE_PRICE_PASS nor STRIPE_PRICE_SPRINT, so no pass was granted',
}

export function passAlertEmail(problem: PassGrantProblem, d: { sessionId: string; userId?: string | null; priceId?: string | null }): { subject: string; text: string; html: string } {
  const lines = [
    `A paid checkout was not turned into Pro days: ${WHAT[problem]}.`,
    `Checkout session: ${d.sessionId}`,
    ...(d.userId ? [`User id: ${d.userId}`] : []),
    ...(d.priceId ? [`Price id: ${d.priceId}`] : []),
    'Check the payment in Stripe, then grant or refund by hand. Nothing was granted automatically.',
    `${SITE_URL}/admin`,
  ]
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return {
    subject: 'ReWork: a paid pass was not granted',
    text: lines.join('\n\n'),
    html: lines.map((l) => `<p>${esc(l)}</p>`).join(''),
  }
}

export async function reportPassNotGranted(
  problem: PassGrantProblem,
  d: { sessionId: string; userId?: string | null; priceId?: string | null },
  send: typeof sendEmail = sendEmail
): Promise<void> {
  try {
    // A replayed webhook should not mail the admins twice for the same checkout.
    const seen = await prisma.event.findFirst({
      where: { name: 'server_error', AND: [{ props: { path: ['feature'], equals: 'pass_grant' } }, { props: { path: ['sessionId'], equals: d.sessionId } }] },
      select: { id: true },
    })
    if (seen) return
    await track('server_error', { feature: 'pass_grant', kind: problem, sessionId: d.sessionId, message: WHAT[problem] }, d.userId ?? undefined)
    const mail = passAlertEmail(problem, d)
    for (const to of getAdminEmails()) await send({ to, subject: mail.subject, html: mail.html, text: mail.text, tag: 'pass_alert' })
  } catch (error) {
    console.error('[stripe] pass alert failed:', (error as Error)?.message)
  }
}
