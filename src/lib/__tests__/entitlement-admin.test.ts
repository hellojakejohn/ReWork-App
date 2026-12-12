import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    entitlement: { findMany: vi.fn(async () => []) },
    user: { findUnique: vi.fn(async ({ where }: any) => ({ email: where.id === 'admin' ? 'hellojakejohn@gmail.com' : 'someone@example.com' })) },
  },
}))

import { getAccess } from '@/lib/entitlements'

describe('getAccess for admins', () => {
  it('gives an admin Pro with no entitlement row', async () => {
    const a = await getAccess('admin')
    expect(a.isPro).toBe(true)
    expect(a.endsAt).toBeNull()
  })
  it('leaves everyone else free', async () => {
    expect((await getAccess('other')).isPro).toBe(false)
  })
})
