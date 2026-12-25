import { describe, expect, it } from 'vitest'
import { companyIndex, companyName, companySlug, rolesFromTitles } from '@/lib/company-pages'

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
    expect(companyIndex([{ board: 'greenhouse:airbnb', company: 'Airbnb', open: 198 }])).toEqual([
      { slug: 'airbnb', board: 'greenhouse:airbnb', company: 'Airbnb', open: 198 },
    ])
  })
  it('skips thin boards and the many-employer search feeds', () => {
    expect(companyIndex([
      { board: 'greenhouse:small', company: 'Small', open: 4 },
      { board: 'usajobs:search', company: 'Veterans Health Administration', open: 12765 },
      { board: 'jobicy:all', company: 'Zuora', open: 900 },
    ])).toEqual([])
  })
  it('gives a shared name to the bigger board', () => {
    const index = companyIndex([
      { board: 'greenhouse:motive', company: 'Motive', open: 5 },
      { board: 'greenhouse:gomotive', company: 'Motive', open: 187 },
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
