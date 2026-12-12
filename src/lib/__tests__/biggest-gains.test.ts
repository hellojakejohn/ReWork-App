import { describe, expect, it } from 'vitest'
import { biggestGains } from '@/lib/receipt'

describe('biggestGains', () => {
  const target = ['react', 'typescript', 'terraform', 'kubernetes', 'sql']
  it('ranks missing keywords by points added, biggest first', () => {
    const g = biggestGains(target, ['react', 'typescript'], ['terraform', 'kubernetes', 'sql'])
    expect(g.length).toBe(3)
    expect(g[0].gain).toBeGreaterThanOrEqual(g[1].gain)
    expect(g.every((x) => x.gain > 0)).toBe(true)
  })
  it('is empty when nothing is missing', () => {
    expect(biggestGains(target, target, [])).toEqual([])
  })
})
