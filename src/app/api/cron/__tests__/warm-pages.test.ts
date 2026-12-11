import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rolePage = vi.fn(async (slug: string) => {
  if (slug === 'bad') throw new Error('db down')
  return { slug }
})
const statePage = vi.fn(async () => ({}))

vi.mock('@/lib/role-pages-server', () => ({
  getRoleIndex: async () => [{ slug: 'cook' }, { slug: 'bad' }],
  getRoleStateIndex: async () => [{ role: 'cook', state: 'texas', count: 30 }],
  getRolePage: (slug: string) => rolePage(slug),
  getRoleStatePage: () => statePage(),
}))

import { GET } from '@/app/api/cron/warm-pages/route'

describe('warm-pages cron', () => {
  beforeEach(() => vi.stubEnv('CRON_SECRET', 'test-secret'))
  afterEach(() => vi.unstubAllEnvs())

  it('refuses without the cron secret', async () => {
    const res = await GET(new Request('http://x/api/cron/warm-pages'))
    expect(res.status).toBe(401)
  })

  it('loads every role and state page and counts failures', async () => {
    const res = await GET(new Request('http://x/api/cron/warm-pages', { headers: { authorization: 'Bearer test-secret' } }))
    const body = await res.json()
    expect(body).toMatchObject({ ok: false, pages: 3, warmed: 2, failed: 1 })
    expect(rolePage).toHaveBeenCalledWith('cook')
    expect(statePage).toHaveBeenCalledTimes(1)
  })
})
