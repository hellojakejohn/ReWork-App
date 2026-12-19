// The email sign-in link (NextAuth email provider, no passwords). Throws on failure so
// NextAuth shows the sign-in error instead of "check your inbox" for a mail that never left.
import { SITE_URL } from '@/lib/site'
import { prisma } from '@/lib/prisma'
import { mailingAddress, sendBlocker } from './config'
import { sendEmail } from './send'
import { signInEmail } from './templates'

export const SIGN_IN_LINK_MAX_AGE = 15 * 60 // seconds
const MAX_PER_WINDOW = 3
const WINDOW_SECONDS = 10 * 60

/** Email sign-in is offered only when mail can actually be sent. */
export const emailSignInOn = () => sendBlocker() === null

export const SIGN_IN_WHY = 'You got this because someone asked to sign in to ReWork with this email.'

/**
 * Link requests per address in the last window, counted from live tokens (each lives
 * SIGN_IN_LINK_MAX_AGE, so a token's age is derivable from its expiry). Includes the one
 * NextAuth just stored for this request.
 */
export async function recentLinkCount(identifier: string, now = Date.now()): Promise<number> {
  const since = new Date(now + (SIGN_IN_LINK_MAX_AGE - WINDOW_SECONDS) * 1000)
  return prisma.verificationToken.count({ where: { identifier, expires: { gt: since } } })
}

export const tooManyLinks = (count: number) => count > MAX_PER_WINDOW

export async function sendSignInLink({ identifier, url }: { identifier: string; url: string }): Promise<void> {
  if (tooManyLinks(await recentLinkCount(identifier))) throw new Error('Too many sign-in links requested')
  const content = signInEmail(
    { url, minutes: SIGN_IN_LINK_MAX_AGE / 60 },
    { siteUrl: SITE_URL, unsubscribeUrl: '', settingsUrl: '', mailingAddress: mailingAddress(), why: SIGN_IN_WHY, transactional: true }
  )
  const res = await sendEmail({ to: identifier, subject: content.subject, html: content.html, text: content.text, tag: 'signin' })
  if (!res.ok) throw new Error(`Sign-in email failed: ${res.error}`)
}
