import { describe, expect, it } from 'vitest'
import { isTestAccountEmail } from '@/lib/test-account'

describe('isTestAccountEmail', () => {
  it('matches only the loop test address on our domain', () => {
    expect(isTestAccountEmail('loop-test+20261225@rework.careers')).toBe(true)
    expect(isTestAccountEmail('loop-test+20261228eu_nurse@rework.careers')).toBe(true)
    expect(isTestAccountEmail(' Loop-Test+20261225@Rework.Careers ')).toBe(true)
  })
  it('does not match real people or lookalikes', () => {
    expect(isTestAccountEmail('loop-test+1@gmail.com')).toBe(false)
    expect(isTestAccountEmail('loop-test@rework.careers')).toBe(false)
    expect(isTestAccountEmail('x+loop-test+1@rework.careers')).toBe(false)
    expect(isTestAccountEmail('loop-test+1@rework.careers.evil.com')).toBe(false)
    expect(isTestAccountEmail(null)).toBe(false)
  })
})

import { purgeTestAccounts } from '@/lib/test-account'

// A db that returns whatever it is told, even rows the filter should never have matched,
// so the test proves the JS re-check is what protects real users.
function fakePurgeDb(rows: { id: string; email: string }[]) {
  const deleted = { users: [] as string[], events: [] as string[] }
  const db = {
    user: {
      findMany: async () => rows,
      deleteMany: async ({ where }: { where: { id: { in: string[] } } }) => {
        deleted.users.push(...where.id.in)
        return { count: where.id.in.length }
      },
    },
    event: {
      deleteMany: async ({ where }: { where: { userId: { in: string[] } } }) => {
        deleted.events.push(...where.userId.in)
        return { count: where.userId.in.length }
      },
    },
  }
  return { db, deleted }
}

describe('purgeTestAccounts', () => {
  it('deletes the test user and its events, nothing else', async () => {
    const { db, deleted } = fakePurgeDb([{ id: 't1', email: 'loop-test+20261225@rework.careers' }])
    expect(await purgeTestAccounts(db)).toEqual({ users: 1, events: 1 })
    expect(deleted).toEqual({ users: ['t1'], events: ['t1'] })
  })

  it('never deletes a real user, even if the database hands one back', async () => {
    const real = [
      { id: 'r1', email: 'hellojakejohn@gmail.com' },
      { id: 'r2', email: 'loop-test+1@gmail.com' },
      { id: 'r3', email: 'loop-test@rework.careers' },
      { id: 'r4', email: 'loop-test+1@rework.careers.evil.com' },
      { id: 'r5', email: 'jake@rework.careers' },
      { id: 'r6', email: 'x+loop-test+1@rework.careers' },
      { id: 'r7', email: 'loop-test+a b@rework.careers' },
      { id: 'r8', email: '' },
    ]
    const { db, deleted } = fakePurgeDb([...real, { id: 't1', email: 'loop-test+9@rework.careers' }])
    await purgeTestAccounts(db)
    expect(deleted.users).toEqual(['t1'])
    expect(deleted.events).toEqual(['t1'])
  })

  it('does nothing when no test user exists', async () => {
    const { db, deleted } = fakePurgeDb([])
    expect(await purgeTestAccounts(db)).toEqual({ users: 0, events: 0 })
    expect(deleted).toEqual({ users: [], events: [] })
  })

  it('asks the database only for old test users, so a running check is left alone', async () => {
    let where: Record<string, unknown> | undefined
    const db = { user: { findMany: async (a: { where: Record<string, unknown> }) => ((where = a.where), []), deleteMany: async () => ({ count: 0 }) }, event: { deleteMany: async () => ({ count: 0 }) } }
    const now = new Date('2026-12-26T00:00:00Z')
    await purgeTestAccounts(db, { now })
    expect(where).toMatchObject({ email: { startsWith: 'loop-test+', endsWith: '@rework.careers' } })
    expect((where as { createdAt: { lt: Date } }).createdAt.lt.toISOString()).toBe('2026-12-25T22:00:00.000Z')
  })
})
