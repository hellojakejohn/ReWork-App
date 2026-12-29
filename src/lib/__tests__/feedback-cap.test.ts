import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const db = vi.hoisted(() => ({ count: 0, created: 0 }))
vi.mock('next-auth/next', () => ({ getServerSession: vi.fn(async () => ({ user: { id: 'u1', email: 'a@x.test' } })) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => ({ id: 'u1' })) },
    feedback: {
      count: vi.fn(async () => db.count),
      create: vi.fn(async () => ({ id: `f${++db.created}` })),
    },
  },
}))

import { POST } from '@/app/api/feedback/route'

const send = () =>
  POST(new NextRequest('http://x.test/api/feedback', { method: 'POST', body: JSON.stringify({ type: 'BUG_REPORT', message: 'something is broken here', pageUrl: 'https://x.test/' }) }))

describe('feedback cap', () => {
  beforeEach(() => { db.count = 0; db.created = 0 })
  it('accepts feedback under the cap', async () => {
    expect((await send()).status).toBe(201)
    expect(db.created).toBe(1)
  })
  it('refuses once the account has sent 5 in the hour or 20 in the day, without writing', async () => {
    db.count = 5
    expect((await send()).status).toBe(429)
    expect(db.created).toBe(0)
  })
})
