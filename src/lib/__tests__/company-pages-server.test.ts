import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
const db = vi.hoisted(() => ({ $queryRaw: vi.fn(), job: { findMany: vi.fn() } }))
vi.mock('@/lib/prisma', () => ({ prisma: db }))
import { getCompanyIndex, getCompanyPage } from '@/lib/company-pages-server'

const INDEX = [{ board: 'greenhouse:airbnb', company: 'Airbnb', open: 198, openUs: 150 }]
const TOTALS = { open: 198, openUs: 150, remote: 40, withPay: 120, postedLast30: 86, openOver90: 34, medianAge: 37.4, closedLast30: 17, trackedSince: new Date('2026-11-14') }

beforeEach(() => {
  db.$queryRaw.mockReset()
  db.job.findMany.mockReset().mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('company page reads', () => {
  it('opens a page by its plain slug', async () => {
    db.$queryRaw.mockResolvedValueOnce(INDEX).mockResolvedValueOnce([TOTALS]).mockResolvedValueOnce([{ title: 'Software Engineer', n: 4 }]).mockResolvedValueOnce([])
    const page = await getCompanyPage('airbnb')
    expect(page).toMatchObject({ company: 'Airbnb', open: 198, medianAge: 37, roles: [{ slug: 'software-engineer', count: 4 }] })
  })
  it('an unknown company is missing, a failed read is an error', async () => {
    db.$queryRaw.mockResolvedValueOnce(INDEX)
    expect(await getCompanyPage('nope')).toBeNull()
    db.$queryRaw.mockRejectedValueOnce(new Error('timeout'))
    await expect(getCompanyPage('airbnb')).rejects.toThrow('timeout')
  })
  it('the index is empty, not broken, when its read fails', async () => {
    db.$queryRaw.mockRejectedValueOnce(new Error('timeout'))
    expect(await getCompanyIndex()).toEqual([])
  })
})
