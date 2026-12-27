import { describe, expect, it, vi } from 'vitest'

const seen = vi.hoisted(() => [] as { source: string; key: string[] }[])
const tags = vi.hoisted(() => [] as string[][])
const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', () => ({
  revalidateTag,
  unstable_cache: (fn: (...a: unknown[]) => Promise<unknown>, key: string[], options: { tags: string[] }) => {
    seen.push({ source: fn.toString(), key })
    tags.push(options.tags)
    return fn
  },
}))

import { dayCache, refreshAfterPull } from '@/lib/day-cache'

describe('dayCache', () => {
  it('gives Next the same key whatever the build did to the function', async () => {
    const one = dayCache('list-v1', async (n: number) => n + 1)
    dayCache('list-v1', async (renamed: number) => renamed + 1)
    expect(seen[0]).toEqual({ source: 'list-v1', key: ['list-v1'] })
    expect(seen[1]).toEqual(seen[0])
    expect(await one(2)).toBe(3)
  })

  it('lets the job pull expire only the lists that asked for it', () => {
    tags.length = 0
    dayCache('daily-v1', async () => 1, { afterPull: true })
    dayCache('other-v1', async () => 1)
    refreshAfterPull()
    expect(revalidateTag).toHaveBeenCalledWith(tags[0][0], { expire: 0 })
    expect(tags[1]).toEqual([])
  })
})
