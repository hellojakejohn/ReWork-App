import { describe, expect, it, vi } from 'vitest'

const del = vi.hoisted(() => ({ token: vi.fn(async () => ({ count: 2 })), session: vi.fn(async () => ({ count: 3 })) }))
vi.mock('@/lib/prisma', () => ({ prisma: { verificationToken: { deleteMany: del.token }, session: { deleteMany: del.session } } }))

import { purgeExpiredAuthRows } from '../housekeeping'

describe('purgeExpiredAuthRows', () => {
  it('deletes only rows that expired before now', async () => {
    const now = new Date('2026-12-19T00:00:00Z')
    expect(await purgeExpiredAuthRows(now)).toEqual({ tokens: 2, sessions: 3 })
    expect(del.token).toHaveBeenCalledWith({ where: { expires: { lt: now } } })
    expect(del.session).toHaveBeenCalledWith({ where: { expires: { lt: now } } })
  })
})
