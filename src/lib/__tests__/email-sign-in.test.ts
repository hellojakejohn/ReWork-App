/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, describe, expect, it, vi } from 'vitest'

const count = vi.hoisted(() => vi.fn())
vi.mock('@/lib/prisma', () => ({ prisma: { verificationToken: { count } } }))
vi.mock('@/lib/entitlements', () => ({ getAccess: vi.fn() }))
vi.mock('@/lib/track', () => ({ track: vi.fn() }))

import { signInEmail } from '@/lib/email/templates'
import { SIGN_IN_LINK_MAX_AGE, emailSignInOn, recentLinkCount, tooManyLinks } from '@/lib/email/sign-in'

afterEach(() => {
  vi.unstubAllEnvs()
  count.mockReset()
})

describe('email sign-in link', () => {
  const footer = { siteUrl: 'https://rework.careers', unsubscribeUrl: '', settingsUrl: '', mailingAddress: '1 Main St', why: 'Because you asked.', transactional: true }

  it('the email carries the link, the expiry and no unsubscribe or settings links', () => {
    const mail = signInEmail({ url: 'https://rework.careers/api/auth/callback/email?token=abc', minutes: 15 }, footer)
    expect(mail.html).toContain('https://rework.careers/api/auth/callback/email?token=abc')
    expect(mail.text).toContain('expires in 15 minutes')
    expect(mail.html).not.toMatch(/Unsubscribe|Email settings/)
    expect(mail.text).not.toMatch(/Unsubscribe|Email settings/)
    expect(mail.html + mail.text).not.toContain('\u2014')
  })

  it('is offered only when mail can be sent', () => {
    vi.stubEnv('RESEND_API_KEY', '')
    expect(emailSignInOn()).toBe(false)
    vi.stubEnv('RESEND_API_KEY', 're_x')
    vi.stubEnv('EMAIL_MAILING_ADDRESS', '1 Main St')
    expect(emailSignInOn()).toBe(true)
  })

  it('counts live tokens inside the 10 minute window and caps at 3 requests', async () => {
    count.mockResolvedValue(2)
    const now = 1_000_000_000_000
    expect(await recentLinkCount('a@b.co', now)).toBe(2)
    const where = count.mock.calls[0][0].where
    expect(where.identifier).toBe('a@b.co')
    expect(where.expires.gt.getTime()).toBe(now + (SIGN_IN_LINK_MAX_AGE - 600) * 1000)
    expect(tooManyLinks(3)).toBe(false)
    expect(tooManyLinks(4)).toBe(true)
  })

  it('auth options add the email provider only when mail works', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_x')
    vi.stubEnv('EMAIL_MAILING_ADDRESS', '1 Main St')
    vi.resetModules()
    const on = (await import('@/lib/auth')).authOptions
    expect(on.providers.map((p: any) => p.id)).toEqual(['google', 'email'])
    expect(await on.callbacks!.signIn!({ user: { id: 'u' } as any, account: { provider: 'email', type: 'email' } as any } as any)).toBe(true)
    vi.stubEnv('RESEND_API_KEY', '')
    vi.resetModules()
    const off = (await import('@/lib/auth')).authOptions
    expect(off.providers.map((p: any) => p.id)).toEqual(['google'])
  })
})
