import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: { $queryRaw: vi.fn(async () => [{ '?column?': 1 }]), user: { findMany: vi.fn(async () => []), deleteMany: vi.fn(async () => ({ count: 0 })) }, event: { deleteMany: vi.fn(async () => ({ count: 0 })) } } }))
vi.mock('@/lib/entitlements', () => ({ expireEntitlements: vi.fn(async () => ({ expired: 0, users: 0 })) }))
vi.mock('@/lib/feed/pull', () => ({ runPull: vi.fn(async () => ({ failed: [] })) }))
vi.mock('@/lib/feed/discover', () => ({ discoverBoards: vi.fn(async () => ({ names: 0, probed: 0, found: [], ms: 0 })) }))
vi.mock('@/lib/track', () => ({ track: vi.fn(async () => {}) }))
vi.mock('next/cache', () => ({ revalidateTag: vi.fn(), unstable_cache: vi.fn() }))

import { GET as keepalive } from '@/app/api/keepalive/route'
import { GET as expire } from '@/app/api/cron/expire-entitlements/route'
import { GET as pullJobs } from '@/app/api/cron/pull-jobs/route'
import { GET as pullJobsB } from '@/app/api/cron/pull-jobs-b/route'
import { GET as discover } from '@/app/api/cron/discover-boards/route'
import { GET as indexNow } from '@/app/api/cron/indexnow/route'
import { GET as purgeTest } from '@/app/api/cron/purge-test-accounts/route'

const saved = process.env.CRON_SECRET
afterEach(() => {
  if (saved === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = saved
})

const call = (handler: (req: Request) => Promise<Response>, auth?: string) =>
  handler(new Request('https://rework.test/api/cron', { headers: auth ? { authorization: auth } : {} }))

describe.each([
  ['keepalive', keepalive],
  ['expire-entitlements', expire],
  ['pull-jobs', pullJobs],
  ['pull-jobs-b', pullJobsB],
  ['discover-boards', discover],
  ['indexnow', indexNow],
  ['purge-test-accounts', purgeTest],
])('%s cron auth', (_name, handler) => {
  it('refuses everyone when CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET
    expect((await call(handler)).status).toBe(401)
    expect((await call(handler, 'Bearer undefined')).status).toBe(401)
  })

  it('needs the exact bearer token when it is set', async () => {
    process.env.CRON_SECRET = 's3cret'
    expect((await call(handler, 'Bearer nope')).status).toBe(401)
    expect((await call(handler, 'Bearer s3cret')).status).toBe(200)
  })
})
