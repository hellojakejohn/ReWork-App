import { describe, expect, it } from 'vitest'
import { companyH1b, companyIndex, companyName, companySlug, rolesFromTitles, spellYears, sponsorsCsv, sponsorsHiring } from '@/lib/company-pages'

describe('company names and slugs', () => {
  it('drops the words a job board adds', () => {
    expect(companyName('greenhouse:rubrik', 'Rubrik Job Board')).toBe('Rubrik')
    expect(companyName('greenhouse:tide', 'Careers at Tide')).toBe('Tide')
    expect(companyName('greenhouse:chime', 'Chime Financial, Inc')).toBe('Chime Financial')
    expect(companyName('greenhouse:gusto', 'Gusto, Inc.')).toBe('Gusto')
    expect(companyName('workable:skroutz', 'Skroutz S.A')).toBe('Skroutz')
    expect(companyName('greenhouse:x', 'Acme (Teaching)')).toBe('Acme')
    expect(companyName('ashby:openai', 'Openai')).toBe('OpenAI')
    expect(companyName('greenhouse:stripe', 'Stripe')).toBe('Stripe')
  })
  it('makes plain slugs', () => {
    expect(companySlug("Raising Cane's")).toBe('raising-canes')
    expect(companySlug('Weee!')).toBe('weee')
    expect(companySlug('Blockchain.com')).toBe('blockchain-com')
    expect(companySlug('Ōura Health')).toBe('oura-health')
  })
})

describe('companyIndex', () => {
  it('keeps real board ids, which all have a colon in them', () => {
    expect(companyIndex([{ board: 'greenhouse:airbnb', company: 'Airbnb', open: 198, openUs: 1 }])).toEqual([
      { slug: 'airbnb', board: 'greenhouse:airbnb', company: 'Airbnb', open: 198, openUs: 1 },
    ])
  })
  it('skips thin boards and the many-employer search feeds', () => {
    expect(companyIndex([
      { board: 'greenhouse:small', company: 'Small', open: 4, openUs: 1 },
      { board: 'usajobs:search', company: 'Veterans Health Administration', open: 12765, openUs: 1 },
      { board: 'jobicy:all', company: 'Zuora', open: 900, openUs: 1 },
    ])).toEqual([])
  })
  it('gives a shared name to the bigger board', () => {
    const index = companyIndex([
      { board: 'greenhouse:motive', company: 'Motive', open: 5, openUs: 1 },
      { board: 'greenhouse:gomotive', company: 'Motive', open: 187, openUs: 1 },
    ])
    expect(index.map((c) => c.board)).toEqual(['greenhouse:gomotive'])
  })
})

describe('rolesFromTitles', () => {
  it('counts jobs, not titles, biggest first', () => {
    const roles = rolesFromTitles([
      { title: 'Senior Software Engineer', n: 3 },
      { title: 'Account Executive', n: 9 },
      { title: 'Backend Engineer', n: 1 },
      { title: 'Chief of Staff', n: 2 },
    ])
    expect(roles).toEqual([
      { slug: 'account-executive', title: 'Account Executive', count: 9 },
      { slug: 'software-engineer', title: 'Software Engineer', count: 4 },
    ])
  })
})

describe('H-1B record on company pages', () => {
  const c = (company: string, openUs = 5) => ({ slug: companySlug(company), board: `greenhouse:${company}`, company, open: 10, openUs })
  it('reads a clear name, and the legal name a company files under', () => {
    expect(companyH1b(c('Stripe'))!.approvals).toBeGreaterThan(100)
    expect(companyH1b(c('Robinhood'))!.approvals).toBeGreaterThan(100)
    expect(companyH1b(c('OpenAI'))!.approvals).toBeGreaterThan(100)
    // Not the unrelated "Axon US Corp".
    expect(companyH1b(c('Axon'))!.approvals).toBeGreaterThan(100)
  })
  it('says nothing for a name other employers share', () => {
    expect(companyH1b(c('Mercury'))).toBeNull()
  })
  it('lists only companies with US openings and a real record', () => {
    const list = sponsorsHiring([c('Airbnb'), c('Stripe'), c('Salesforce', 0), c('Mercury'), c('Domino\'s')])
    expect(list.map((x) => x.company)).toEqual(['Stripe', 'Airbnb'])
  })
  it('spells out the years', () => {
    expect(spellYears('FY2021-FY2023')).toBe('fiscal years 2021 to 2023')
  })
})

describe('sponsorsCsv', () => {
  it('quotes commas and defuses names a spreadsheet would run', () => {
    const row = { board: 'greenhouse:x', open: 9, openUs: 5, approvals: 12 }
    const csv = sponsorsCsv([{ ...row, slug: 'a-b', company: 'A, "B"' }, { ...row, slug: 'sum', company: '=SUM(A1)' }], 'https://x.test')
    expect(csv).toBe('company,open_us_jobs,h1b_approvals,jobs_url\n"A, ""B""",5,12,https://x.test/companies/a-b\n\'=SUM(A1),5,12,https://x.test/companies/sum\n')
  })
})

describe('boards read in part', () => {
  it('get no page, since we cannot count their open jobs', () => {
    const row = { open: 500, openUs: 400 }
    const list = companyIndex([
      { ...row, board: 'workday:nvidia', company: 'NVIDIA' },
      { ...row, board: 'smartrecruiters:Dominos', company: "Domino's" },
      { ...row, board: 'smartrecruiters:LinkedIn3', company: 'LinkedIn' },
    ])
    expect(list.map((c) => c.company)).toEqual(['LinkedIn'])
  })
})
