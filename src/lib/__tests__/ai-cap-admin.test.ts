import { describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ email: 'boss@example.com' as string | null }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    entitlement: { findMany: vi.fn(async () => []) },
    user: { findUnique: vi.fn(async () => ({ email: db.email })) },
  },
}))
vi.mock('@/lib/admin', () => ({ isAdminEmail: (e: string | null) => e === 'boss@example.com' }))

import { userCapPeriod } from '@/lib/ai-cap'

describe('userCapPeriod', () => {
  it('gives an admin (virtual Pro, no entitlement row) the comp cap, not the FREE allowance', async () => {
    db.email = 'boss@example.com'
    expect((await userCapPeriod('u1')).kind).toBe('comp')
  })
  it('leaves everyone else on FREE', async () => {
    db.email = 'someone@example.com'
    expect((await userCapPeriod('u2')).kind).toBe('free')
  })
})
