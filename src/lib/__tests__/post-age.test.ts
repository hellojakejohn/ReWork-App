import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: {} }))
import { summarizePostAge, type AgeRow } from '@/lib/post-age'

const row = (board: string | null, company: string, n: number, median: number, d90: number): AgeRow => ({
  board, company, n, median, d7: Math.round(n * 0.9), d30: Math.round(n * 0.7), d60: Math.round(n * 0.5), d90, d180: Math.round(d90 / 2), d365: Math.round(d90 / 5),
})
const NOW = new Date('2026-12-25')

describe('summarizePostAge', () => {
  const s = summarizePostAge([
    row(null, 'Acme', 1000, 58.4, 330),
    row('greenhouse:rubrik', 'Rubrik Job Board', 200, 20, 10),
    row('ashby:slow', 'Slow Co', 100, 300, 80),
    row('ashby:tiny', 'Tiny', 49, 900, 49),
  ], NOW)!

  it('buckets cover every post once', () => {
    expect(s.buckets.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1)
    expect(s.buckets.every((b) => b.share >= 0)).toBe(true)
    expect(s.over90).toBeCloseTo(0.33)
    expect(s.companies).toBe(3)
  })
  it('ranks companies by median age and leaves small boards out', () => {
    expect(s.newest.map((c) => c.company)).toEqual(['Rubrik', 'Slow Co'])
    expect(s.oldest[0]).toMatchObject({ company: 'Slow Co', slug: 'slow-co', median: 300, over90: 0.8 })
  })
  it('has nothing to say without posts', () => {
    expect(summarizePostAge([], NOW)).toBeNull()
  })
})
