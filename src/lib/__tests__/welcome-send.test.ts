import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ send: vi.fn(), track: vi.fn() }))
vi.mock('@/lib/email/send', () => ({ sendEmail: h.send }))
vi.mock('@/lib/track', () => ({ track: h.track }))
vi.mock('@/lib/email/config', async (orig) => ({ ...(await orig<typeof import('@/lib/email/config')>()), welcomeOn: () => true, sendBlocker: () => null }))

import { sendWelcome } from '@/lib/email/welcome'
import { oneClickUnsubscribeUrl } from '@/lib/email/weekly'

describe('sendWelcome', () => {
  beforeEach(() => {
    h.send.mockReset().mockResolvedValue({ ok: true, id: 'r1' })
    h.track.mockReset()
    process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret'
  })

  it('points the one-click header at the API route that acts on a POST', async () => {
    await sendWelcome({ id: 'u1', email: 'a@example.com', name: 'Ann' })
    const mail = h.send.mock.calls[0][0] as { unsubscribeUrl: string; html: string }
    expect(mail.unsubscribeUrl).toMatch(/\/api\/email\/unsubscribe\?t=/)
    expect(mail.unsubscribeUrl).toBe(oneClickUnsubscribeUrl('u1'))
    // the link people click in the email body stays the confirm page
    expect(mail.html).toMatch(/\/unsubscribe\?t=/)
  })

  it('never mails the nightly test account', async () => {
    await sendWelcome({ id: 'u2', email: 'loop-test+2026-12-26@rework.careers', name: null })
    expect(h.send).not.toHaveBeenCalled()
  })
})
