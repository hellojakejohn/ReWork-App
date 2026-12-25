import { describe, expect, it, vi } from 'vitest'

const seen = vi.hoisted(() => [] as { source: string; key: string[] }[])
vi.mock('next/cache', () => ({
  unstable_cache: (fn: (...a: unknown[]) => Promise<unknown>, key: string[]) => {
    seen.push({ source: fn.toString(), key })
    return fn
  },
}))

import { dayCache } from '@/lib/day-cache'

describe('dayCache', () => {
  it('gives Next the same key whatever the build did to the function', async () => {
    const one = dayCache('list-v1', async (n: number) => n + 1)
    dayCache('list-v1', async (renamed: number) => renamed + 1)
    expect(seen[0]).toEqual({ source: 'list-v1', key: ['list-v1'] })
    expect(seen[1]).toEqual(seen[0])
    expect(await one(2)).toBe(3)
  })
})
