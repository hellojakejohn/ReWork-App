import { describe, expect, it } from 'vitest'
import { cleanExclude, titleHasWord } from '@/lib/feed/filters'
import { searchMatches } from '@/components/flow/matches-panel'

describe('cleanExclude', () => {
  it('lowercases, trims, drops repeats and junk', () => {
    expect(cleanExclude([' Founder ', 'founding', 'FOUNDER', 'x', 4, ''])).toEqual(['founder', 'founding'])
    expect(cleanExclude('nope')).toEqual([])
  })
})

describe('searchMatches', () => {
  const list = [
    { job: { title: 'Staff Engineer', company: 'Stripe', location: 'Remote' } },
    { job: { title: 'Data Analyst', company: 'Acme', location: 'Saint Paul, MN' } },
  ]
  it('needs every word in the title, company or place', () => {
    expect(searchMatches(list, 'analyst paul')).toHaveLength(1)
    expect(searchMatches(list, 'stripe remote')).toHaveLength(1)
    expect(searchMatches(list, 'stripe analyst')).toHaveLength(0)
    expect(searchMatches(list, '  ')).toHaveLength(2)
  })
})

describe('titleHasWord', () => {
  it('matches whole words and plurals only', () => {
    expect(titleHasWord('Software Engineer Intern', 'intern')).toBe(true)
    expect(titleHasWord('Summer Interns', 'intern')).toBe(true)
    expect(titleHasWord('Internal Auditor', 'intern')).toBe(false)
    expect(titleHasWord('International Sales Rep', 'intern')).toBe(false)
    expect(titleHasWord('Internet Marketing Manager', 'intern')).toBe(false)
    expect(titleHasWord('Staffing Coordinator', 'staff')).toBe(false)
    expect(titleHasWord('Staff Engineer', 'staff')).toBe(true)
    expect(titleHasWord('Founding Engineer', 'founding')).toBe(true)
    expect(titleHasWord('Head of Sales', 'head of')).toBe(true)
  })
})
