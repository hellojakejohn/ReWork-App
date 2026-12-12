import { describe, expect, it } from 'vitest'
import { jobicyPlace, parseJobicy, pullJobicy } from '@/lib/feed/jobicy'
import { viaOf, SEARCH_ONLY_SOURCES } from '@/lib/feed/sources'
import { creditOf } from '@/lib/feed/himalayas-label'
import { abroadFit } from '@/lib/feed/region'
import { isRemote, locationCountry } from '@/lib/feed/prefilter'

/* eslint-disable @typescript-eslint/no-explicit-any */
const job = (id: number, over: any = {}) => ({
  id,
  url: `https://jobicy.com/jobs/${id}-customer-success-manager`,
  jobTitle: 'Customer Success Manager',
  companyName: 'Acme &amp; Co',
  jobGeo: 'Germany,  Poland',
  pubDate: '2026-12-10T08:00:00+00:00',
  jobExcerpt: 'Short&hellip;',
  jobDescription: '<p>Help customers.</p><ul><li>Renewals</li></ul>',
  ...over,
})

describe('Jobicy', () => {
  it('reads a job with its Jobicy link, place and text', () => {
    const [j] = parseJobicy({ jobs: [job(1)] })
    expect(j).toMatchObject({ key: 'jobicy:1', source: 'jobicy', board: 'jobicy:all', company: 'Acme & Co', location: 'Remote - Germany, Poland', url: 'https://jobicy.com/jobs/1-customer-success-manager' })
    expect(j.description).toContain('- Renewals')
    expect(parseJobicy({ jobs: [job(2, { url: 'https://evil.example/x' })] })).toHaveLength(0)
  })

  it('places jobs so people abroad see the ones open to them', () => {
    expect(jobicyPlace('Anywhere')).toBe('Remote - Worldwide')
    expect(jobicyPlace('')).toBe('Remote - Worldwide')
    const de = { location: jobicyPlace('Germany,  Poland'), remote: true }
    expect(isRemote(de.location, '')).toBe(true)
    expect(locationCountry(de.location)).toBe('other')
    expect(abroadFit(de, 'de', 'both')).toBe('sure')
    expect(abroadFit({ location: jobicyPlace('USA'), remote: true }, 'in', 'remote')).toBeNull()
    expect(abroadFit({ location: jobicyPlace('Anywhere'), remote: true }, 'ng', 'remote')).toBe('sure')
  })

  it('follows the cursor and closes gone jobs only after a full read', async () => {
    const pages = [
      { hasMore: true, nextCursor: 'abc', jobs: [job(1), job(2)] },
      { hasMore: false, nextCursor: null, jobs: [job(3)] },
    ]
    const urls: string[] = []
    const fetchFn = (async (u: string) => (urls.push(u), new Response(JSON.stringify(pages[urls.length - 1])))) as never
    const db: any = { job: { findMany: async () => [{ id: 'jobicy:old', closedAt: null }], createMany: async ({ data }: any) => ({ count: data.length }), updateMany: async ({ data }: any) => ({ count: data.closedAt ? 1 : 0 }) } }
    const r = await pullJobicy(db, { fetchFn })
    expect(urls[1]).toContain('cursor=abc')
    expect(r).toMatchObject({ listed: 3, added: 3, closed: 1 })
  })

  it('stays in the app and credits Jobicy', () => {
    expect(SEARCH_ONLY_SOURCES).toContain('jobicy')
    expect(viaOf('jobicy')).toBe('Jobicy')
    expect(creditOf('Jobicy')?.label).toBe('via Jobicy')
    expect(creditOf('Adzuna')).toBeNull()
  })
})
