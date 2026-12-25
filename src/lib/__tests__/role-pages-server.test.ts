import { beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in for Next's cache that keeps the two behaviours that bit us: a nested call skips the
// cache, and a value (even an empty one) is kept while a throw is not.
const depth = vi.hoisted(() => ({ n: 0 }))
vi.mock('next/cache', () => ({
  unstable_cache: (fn: (...a: unknown[]) => Promise<unknown>) => {
    const store = new Map<string, unknown>()
    return async (...args: unknown[]) => {
      const key = JSON.stringify(args)
      if (depth.n === 0 && store.has(key)) return store.get(key)
      depth.n++
      try {
        const v = await fn(...args)
        if (depth.n === 1) store.set(key, v)
        return v
      } finally {
        depth.n--
      }
    }
  },
}))
const findMany = vi.hoisted(() => vi.fn())
vi.mock('@/lib/prisma', () => ({ prisma: { job: { findMany } } }))

const job = (i: number, location: string, country = 'other') => ({
  id: `j${i}`, title: 'Software Engineer', company: `Co ${i % 4}`, location, country, remote: false, usState: null,
  payLabel: null, postedAt: null, firstSeenAt: new Date(2026, 11, 1), url: `https://x.test/${i}`, keywords: [],
})
const INDIA = Array.from({ length: 8 }, (_, i) => job(i, 'Pune, India'))
/** The country index is the only read with a list of countries. */
const isCountryIndex = (q: { where: { country?: { in?: string[] } } }) => !!q.where.country?.in

beforeEach(() => {
  vi.resetModules()
  findMany.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('role page reads', () => {
  it('reads the country index once, however many pages need it', async () => {
    findMany.mockResolvedValue(INDIA)
    const m = await import('@/lib/role-pages-server')
    const page = await m.getRoleCountryPage('software-engineer', 'india')
    expect(page?.country?.named).toBe(8)
    await m.getRolePage('software-engineer')
    await m.getRolePage('data-analyst')
    await m.getRoleCountryIndex()
    expect(findMany.mock.calls.filter(([q]) => isCountryIndex(q))).toHaveLength(1)
  })

  it('does not cache a failed index read', async () => {
    findMany.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(INDIA)
    const m = await import('@/lib/role-pages-server')
    expect(await m.getRoleCountryIndex()).toEqual([])
    expect((await m.getRoleCountryIndex()).some((x) => x.role === 'software-engineer' && x.country === 'india')).toBe(true)
  })

  it('a failed page read throws instead of looking like a missing page', async () => {
    findMany.mockRejectedValue(new Error('timeout'))
    const m = await import('@/lib/role-pages-server')
    await expect(m.getRolePage('software-engineer')).rejects.toThrow('timeout')
    await expect(m.getRoleStatePage('software-engineer', 'texas')).rejects.toThrow('timeout')
  })
})

describe('the US index', () => {
  it('lists roles and states from one read', async () => {
    findMany.mockResolvedValue(Array.from({ length: 40 }, (_, i) => ({ ...job(i, 'Austin, TX', 'us'), company: `Co ${i}`, usState: 'TX' })))
    const m = await import('@/lib/role-pages-server')
    expect((await m.getRoleIndex()).find((r) => r.slug === 'software-engineer')?.count).toBe(40)
    expect(await m.getRoleStateIndex()).toContainEqual({ role: 'software-engineer', state: 'texas' })
    expect(findMany).toHaveBeenCalledTimes(1)
  })
})
