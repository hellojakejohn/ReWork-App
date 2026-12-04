import { describe, expect, it, vi } from 'vitest'
import { HIMALAYAS_BOARD, himalayasLocation, himalayasQueries, htmlText, parseHimalayas, searchHimalayas } from '@/lib/feed/himalayas'
import { toJobRow } from '@/lib/feed/sync'
import { abroadFit } from '@/lib/feed/region'

const now = new Date('2026-12-04T12:00:00Z')
const job = (over: Record<string, unknown> = {}) => ({
  title: 'Marketing Operations Coordinator',
  excerpt: 'Run our CRM.',
  companyName: 'Example Realty',
  companySlug: 'example-realty',
  employmentType: 'Full Time',
  minSalary: 55000,
  maxSalary: 65000,
  salaryPeriod: 'annual',
  currency: 'USD',
  seniority: ['Mid-level'],
  locationRestrictions: ['United States'],
  description: '<p>Own our <strong>CRM</strong> &amp; website.</p><ul><li>HubSpot</li><li>Zapier</li></ul>',
  pubDate: 1764800000,
  expiryDate: 1799999999,
  applicationLink: 'https://himalayas.app/companies/example-realty/jobs/mops?utm_source=api',
  guid: 'https://himalayas.app/companies/example-realty/jobs/mops',
  ...over,
})

describe('himalayas', () => {
  it('asks for each title in their country, two pages', () => {
    const urls = himalayasQueries(['Marketing Operations'], 'it')
    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('country=IT')
    expect(urls[1]).toContain('page=2')
    expect(himalayasQueries(['x'], null)[0]).toContain('country=US')
  })

  it('reads a job with full text, pay, and their apply link', () => {
    const [j] = parseHimalayas({ jobs: [job()] }, now)
    expect(j).toMatchObject({ key: 'himalayas:companies/example-realty/jobs/mops', board: HIMALAYAS_BOARD, source: 'himalayas', company: 'Example Realty', location: 'Remote - United States' })
    expect(j.url).toBe('https://himalayas.app/companies/example-realty/jobs/mops?utm_source=api')
    expect(j.description).toContain('Pay: $55,000 to $65,000 a year')
    expect(j.description).toContain('Own our CRM & website.')
    expect(j.description).toContain('- HubSpot')
    const row = toJobRow(j, now)
    expect(row).toMatchObject({ remote: true, country: 'us' })
  })

  it('skips expired jobs and links that are not Himalayas', () => {
    expect(parseHimalayas({ jobs: [job({ expiryDate: 1700000000 }), job({ applicationLink: 'https://evil.example/x' })] }, now)).toEqual([])
  })

  it('says where a job is open, so the region check can use it', () => {
    expect(himalayasLocation([])).toBe('Remote, Worldwide')
    expect(himalayasLocation(['Italy', 'Spain'])).toBe('Remote - Italy, Spain')
    expect(abroadFit({ location: himalayasLocation(['Italy']), remote: true }, 'it', 'remote')).toBe('sure')
    expect(abroadFit({ location: himalayasLocation([]), remote: true }, 'in', 'remote')).toBe('sure')
    // Worldwide jobs are open to US people too: not "somewhere else".
    expect(toJobRow({ ...parseHimalayas({ jobs: [job({ locationRestrictions: [] })] }, now)[0] }, now).country).toBe('unknown')
  })

  it('cleans HTML', () => {
    expect(htmlText('<p>A&nbsp;&amp; B</p><p>C</p>')).toBe('A & B\nC')
  })

  it('keeps going when Himalayas fails', async () => {
    const db = { job: { findMany: vi.fn(async () => []), createMany: vi.fn(async () => ({ count: 0 })), updateMany: vi.fn(async () => ({ count: 0 })) } }
    const fetchFn = vi.fn(async () => {
      throw new Error('down')
    }) as unknown as typeof fetch
    expect(await searchHimalayas(db as never, himalayasQueries(['x'], 'us'), { fetchFn, now })).toBe(0)
  })
})

describe('himalayasLocation, long lists', () => {
  it('puts their country first and names the regions', () => {
    const many = ['Afghanistan', 'Albania', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'India', 'Italy']
    const loc = himalayasLocation(many, 'Italy')
    expect(loc.startsWith('Remote - Italy, Afghanistan')).toBe(true)
    expect(loc).toContain('+3 more')
    expect(abroadFit({ location: loc, remote: true }, 'it', 'remote')).toBe('sure')
    // India is past the cut, but APAC is named.
    expect(abroadFit({ location: loc, remote: true }, 'in', 'remote')).toBe('sure')
  })
})
