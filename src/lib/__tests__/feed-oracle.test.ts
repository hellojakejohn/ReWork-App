import { describe, expect, it } from 'vitest'
import { ORACLE_BOARDS, oracleListUrl, parseOracle, pullAllOracle, pullOracle } from '@/lib/feed/oracle'
import { matchAtsUrl } from '@/lib/job-resolve/ats'
import { SEARCH_ONLY_SOURCES } from '@/lib/feed/sources'
import { locationCountry, usState } from '@/lib/feed/prefilter'

/* eslint-disable @typescript-eslint/no-explicit-any */
const b = ORACLE_BOARDS[0]
const req = (id: number, over: any = {}) => ({
  Id: String(id),
  Title: 'Registered Nurse | Emergency Department',
  PostedDate: '2026-12-24',
  PrimaryLocation: 'Monticello, MN, United States',
  WorkplaceType: 'On-site',
  WorkplaceTypeCode: 'ORA_ON_SITE',
  ShortDescriptionStr: 'Recruiters: Pam and Tiffany \nsharedrecruiting@centracare.com\n',
  ...over,
})
const page = (reqs: any[], total = reqs.length) => ({ items: [{ TotalJobsCount: total, requisitionList: reqs }] })
const db = (): any => ({ job: { findMany: async () => [], createMany: async ({ data }: any) => ({ count: data.length }), updateMany: async () => ({ count: 0 }) } })

describe('Oracle Recruiting Cloud boards', () => {
  it('reads title and place, never the recruiter text, and links a page the resolver opens', () => {
    const { jobs, total } = parseOracle(b, page([req(232863)], 322))
    expect(total).toBe(322)
    expect(jobs[0]).toMatchObject({ key: 'oracle:centracare:232863', board: 'oracle:centracare', source: 'oracle', company: 'CentraCare', location: 'Monticello, MN, United States', description: '' })
    expect(JSON.stringify(jobs)).not.toContain('centracare.com')
    expect(jobs[0].postedAt?.toISOString().slice(0, 10)).toBe('2026-12-24')
    const m = matchAtsUrl(jobs[0].url)
    expect(m?.ats).toBe('oracle')
    expect(m?.apiUrl).toContain('/recruitingCEJobRequisitionDetails')
    expect(m?.apiUrl).toContain('siteNumber=CX_1001')
    expect(usState(jobs[0].location)).toBe('MN')
    expect(locationCountry(jobs[0].location)).toBe('us')
  })

  it('opens the HealthPartners pod host and marks remote work', () => {
    const hp = ORACLE_BOARDS[1]
    const { jobs } = parseOracle(hp, page([req(1, { PrimaryLocation: 'Bloomington, MN, United States', WorkplaceTypeCode: 'ORA_REMOTE', WorkplaceType: 'Remote' }), { Title: 'No id' }, req(2, { Title: '' })]))
    expect(jobs).toHaveLength(1)
    expect(jobs[0].location).toBe('Bloomington, MN, United States, Remote')
    expect(matchAtsUrl(jobs[0].url)?.apiUrl).toContain('fa-etnv-saasfaprod1.fa.ocs.oraclecloud.com')
  })

  it('pages through a board that is bigger than one page', async () => {
    const urls: string[] = []
    const fetchFn = (async (u: string) => {
      urls.push(u)
      const offset = Number(u.match(/offset=(\d+)/)![1])
      const n = offset === 0 ? 200 : 50
      return new Response(JSON.stringify(page(Array.from({ length: n }, (_, i) => req(offset + i + 1)), 250)))
    }) as never
    const r = await pullOracle(db(), b, { fetchFn, gapMs: 0 })
    expect(r.listed).toBe(250)
    expect(urls).toHaveLength(2)
    expect(urls[1]).toContain('offset=200')
    expect(oracleListUrl(b, 0)).toContain('siteNumber=CX_1001,limit=200')
  })

  it('logs a refused board and keeps going', async () => {
    let call = 0
    const fetchFn = (async () => (call++ === 0 ? new Response('no', { status: 403 }) : new Response(JSON.stringify(page([req(1)]))))) as never
    const sum = await pullAllOracle(db(), { fetchFn, gapMs: 0 })
    expect(sum).toMatchObject({ ok: 1, listed: 1, failed: ['oracle:centracare: HTTP 403'] })
  })

  it('stays in the app only', () => {
    expect(SEARCH_ONLY_SOURCES).toContain('oracle')
  })
})
