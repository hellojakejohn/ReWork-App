import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ findFirst: vi.fn(), track: vi.fn(), admins: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: { event: { findFirst: h.findFirst } } }))
vi.mock('@/lib/track', () => ({ track: h.track }))
vi.mock('@/lib/admin', () => ({ getAdminEmails: h.admins }))

import { passAlertEmail, reportPassNotGranted } from '@/lib/pass-alert'

describe('reportPassNotGranted', () => {
  const send = vi.fn(async (_mail: { to: string }) => ({ ok: true as const, id: 'r1' }))
  beforeEach(() => {
    send.mockClear()
    h.findFirst.mockReset().mockResolvedValue(null)
    h.track.mockReset()
    h.admins.mockReset().mockReturnValue(['a@x.co', 'b@x.co'])
  })

  it('logs a server_error and emails every admin', async () => {
    await reportPassNotGranted('unknown_price', { sessionId: 'cs_1', userId: 'u1', priceId: 'price_x' }, send as never)
    expect(h.track).toHaveBeenCalledWith('server_error', expect.objectContaining({ feature: 'pass_grant', kind: 'unknown_price', sessionId: 'cs_1' }), 'u1')
    expect(send).toHaveBeenCalledTimes(2)
    expect(send.mock.calls[0][0]).toMatchObject({ to: 'a@x.co', tag: 'pass_alert' })
  })

  it('a replayed checkout does not alert twice', async () => {
    h.findFirst.mockResolvedValue({ id: 'e1' })
    await reportPassNotGranted('no_user', { sessionId: 'cs_1' }, send as never)
    expect(h.track).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it('never throws, even if the database or mail fails', async () => {
    h.findFirst.mockRejectedValue(new Error('db down'))
    await expect(reportPassNotGranted('no_user', { sessionId: 'cs_2' }, send as never)).resolves.toBeUndefined()
    h.findFirst.mockResolvedValue(null)
    send.mockRejectedValueOnce(new Error('resend down'))
    await expect(reportPassNotGranted('no_user', { sessionId: 'cs_3' }, send as never)).resolves.toBeUndefined()
  })
})

describe('passAlertEmail', () => {
  it('names the session and has no em-dashes', () => {
    const m = passAlertEmail('no_user', { sessionId: 'cs_9' })
    expect(m.text).toContain('cs_9')
    expect(m.subject + m.text + m.html).not.toMatch(/\u2014/)
  })
})
