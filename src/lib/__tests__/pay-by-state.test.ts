import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: {} }))
import { payCsv, summarizePay, type StateEmployerRow } from '@/lib/pay-by-state'

const NOW = new Date('2026-12-29')
const many = (state: string, employers: number, posts: number, withPay: number): StateEmployerRow[] =>
  Array.from({ length: employers }, (_, i) => ({ state, company: `${state}-co-${i}`, posts, withPay }))

describe('summarizePay', () => {
  const rows = [
    ...many('WA', 12, 10, 9), // 120 posts, 90%
    ...many('TX', 12, 10, 5), // 120 posts, 50%
    ...many('ZZ', 12, 10, 5), // not a state
    ...many('ME', 5, 30, 1), // too few employers
    ...many('VT', 3, 10, 5), // too few posts
    ...many('CA', 10, 1, 1),
    { state: 'NH', company: 'Big', posts: 130, withPay: 5 },
    ...many('NH', 10, 4, 2), // one employer over half
  ]
  const d = summarizePay(rows, NOW)!
  it('ranks by share and links a law only where one was checked', () => {
    expect(d.ranked.map((s) => s.state)).toEqual(['WA', 'TX'])
    expect(d.ranked[0]).toMatchObject({ posts: 120, withPay: 108, employers: 12 })
    expect(d.ranked[0].share).toBeCloseTo(0.9)
    expect(d.ranked[0].law?.url).toMatch(/^https:\/\//)
    expect(d.ranked[1].law).toBeNull()
  })
  it('keeps thin and lopsided states out of the ranking and says why', () => {
    const why = Object.fromEntries(d.thin.map((t) => [t.state, t.reason]))
    expect(why.ME).toMatch(/employers/)
    expect(why.VT).toMatch(/posts/)
    expect(why.NH).toMatch(/over half/)
    expect(why.ZZ).toBeUndefined()
  })
  it('has nothing to say without a rankable state', () => {
    expect(summarizePay([], NOW)).toBeNull()
    expect(summarizePay(many('ME', 2, 5, 1), NOW)).toBeNull()
  })
  it('writes a CSV with one row per ranked state', () => {
    const lines = payCsv(d, 'https://rework.careers').trim().split('\r\n')
    expect(lines).toHaveLength(1 + 2 + 1)
    expect(lines[1]).toContain('"Washington","WA","120","108","0.900"')
  })
})
