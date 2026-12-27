// Regressions found by the match eval (cases.ts). One line per bug.
import { describe, expect, it } from 'vitest'
import { levelAdjust, resumeProfile, titleRelevant, titleWords } from '@/lib/feed/prefilter'
import { levelFit, levelOfTitle } from '@/lib/feed/fitting-shared'
import type { ParsedResume } from '@/types/parsed-resume'

const profileFor = (...titles: string[]) => resumeProfile({ experience: [], skills: [], projects: [], contact: { location: '' } } as unknown as ParsedResume, { targetTitles: titles })

describe('staff is a level only where it means one', () => {
  it('Staff Accountant / Staff Nurse are not senior roles', () => {
    expect(levelOfTitle('Staff Accountant')).toBeNull()
    expect(levelOfTitle('Staff Nurse, ICU')).toBeNull()
    expect(levelAdjust('Staff Accountant', 3, false)).toBe(0)
    expect(levelAdjust('Staff RN', 2, false)).toBe(0)
  })
  it('Staff Engineer still is', () => {
    expect(levelOfTitle('Staff Software Engineer')).toBe('staff')
    expect(levelAdjust('Staff Software Engineer', 3, false)).toBe(-30)
  })
})

describe('level words around manager', () => {
  it('Junior X Manager is junior', () => expect(levelOfTitle('Junior Social Media Manager')).toBe('junior'))
  it('Senior Engineering Manager fits a manager pick', () => {
    expect(levelOfTitle('Senior Engineering Manager')).toBe('manager')
    expect(levelFit('Senior Engineering Manager', ['manager', 'director']).fits).toBe(true)
  })
  it('Senior Engineer is still senior', () => expect(levelOfTitle('Senior Engineer')).toBe('senior'))
})

describe('same job, different words', () => {
  it('SDR is the spelled-out title', () => {
    expect(titleRelevant('SDR', profileFor('Sales Development Representative'))).toBe(true)
    expect(titleWords('BDR')).toEqual(titleWords('Business Development Representative'))
  })
  it('Visual Designer for Graphic Designer, People Partner for HR Partner, Administrative for Executive Assistant', () => {
    expect(titleRelevant('Visual Designer', profileFor('Graphic Designer'))).toBe(true)
    expect(titleRelevant('People Partner', profileFor('HR Business Partner'))).toBe(true)
    expect(titleRelevant('Administrative Assistant', profileFor('Executive Assistant'))).toBe(true)
  })
  it('Operations Specialist for Operations Coordinator, but not Recruiting Coordinator', () => {
    expect(titleRelevant('Operations Specialist', profileFor('Operations Coordinator'))).toBe(true)
    expect(titleRelevant('Recruiting Coordinator', profileFor('Operations Coordinator'))).toBe(false)
  })
  it('Product Designer is still not Graphic Designer', () => expect(titleRelevant('Product Designer', profileFor('Graphic Designer'))).toBe(false))
})

describe('title families', () => {
  it('same work in other words', () => {
    expect(titleRelevant('Curriculum Developer', profileFor('Instructional Designer'))).toBe(true)
    expect(titleRelevant('Dispatcher', profileFor('Logistics Coordinator'))).toBe(true)
    expect(titleRelevant('Accounts Payable Specialist', profileFor('Accountant'))).toBe(true)
    expect(titleRelevant('CNA', profileFor('Certified Nursing Assistant'))).toBe(true)
  })
  it('families do not merge neighbours', () => {
    expect(titleRelevant('Legal Case Manager', profileFor('Case Manager'))).toBe(false)
    expect(titleRelevant('Account Executive', profileFor('Accountant'))).toBe(false)
    expect(titleRelevant('Recruiting Coordinator', profileFor('Logistics Coordinator'))).toBe(false)
    expect(titleRelevant('Customer Success Manager', profileFor('Customer Service Representative'))).toBe(false)
    expect(titleRelevant('Driver Recruiter', profileFor('Delivery Driver'))).toBe(false)
    expect(titleRelevant('Front End Developer', profileFor('Front Desk Agent'))).toBe(false)
  })
  it('engineering disciplines are different jobs', () => {
    expect(titleRelevant('Software Engineer', profileFor('Mechanical Engineer'))).toBe(false)
    expect(titleRelevant('Sales Engineer', profileFor('Electrical Engineer'))).toBe(false)
    expect(titleRelevant('Backend Developer', profileFor('Software Engineer'))).toBe(true)
  })
  it('a title that ends in its own noun needs that noun', () => {
    expect(titleRelevant('Dental Receptionist', profileFor('Dental Hygienist'))).toBe(false)
    expect(titleRelevant('Registered Dental Hygienist', profileFor('Dental Hygienist'))).toBe(true)
  })
})

describe('first supervisory rungs are not senior', () => {
  it('Shift Lead and Lead Barista', () => {
    expect(levelAdjust('Shift Lead', 3, false)).toBe(0)
    expect(levelAdjust('Lead Barista', 3, false)).toBe(0)
    expect(levelAdjust('Executive Chef', 4, false)).toBe(-30)
    expect(levelAdjust('Lead Software Engineer', 3, false)).toBe(-15)
  })
})

import { fallbackTitles } from '@/lib/feed/prefilter'
import { matchWhy } from '@/lib/feed/match-reasons'
import { searchTitles } from '@/lib/feed/match'

describe('thin resumes still get a search', () => {
  const thin = (headline: string, field = '') =>
    ({ contact: { headline, location: '' }, education: [{ field }], experience: [], skills: [], projects: [] }) as unknown as ParsedResume
  it('headline, else a degree that points at a job, else nothing', () => {
    expect(fallbackTitles(thin('Aspiring Marketing Coordinator'))).toEqual(['Aspiring Marketing Coordinator'])
    expect(fallbackTitles(thin('', 'Computer Science'))).toEqual(['Software Engineer'])
    expect(fallbackTitles(thin('Passionate, driven | Open to work', 'Business'))).toEqual([])
    expect(searchTitles(thin('', 'Nursing'), { targetTitles: [], workplace: 'both' })).toEqual(['Registered Nurse'])
  })
  it('their own targets and experience still win', () => {
    expect(searchTitles(thin('Student', 'Nursing'), { targetTitles: ['Barista'], workplace: 'both' })).toEqual(['Barista'])
  })
})

describe('match explanation uses the families', () => {
  it('a same-job title reads as close, not different', () => {
    const m = { present: [], related: [], missing: [] }
    expect(matchWhy('Curriculum Developer', m, ['Instructional Designer'], 5).title.fit).toBe('close')
    expect(matchWhy('Legal Case Manager', m, ['Case Manager'], 5).title.fit).toBe('close') // words; the gate vetoes it earlier
    expect(matchWhy('Pastry Chef', m, ['Instructional Designer'], 5).title.fit).toBe('different')
  })
})

describe('real-posting fixes (round 3)', () => {
  it('Member of Technical Staff is not staff level', () => expect(levelOfTitle('Member of Technical Staff')).toBeNull())
  it('segmented title keeps the part that matches', () => {
    expect(titleRelevant('Data Analyst | Data Entry Specialist', profileFor('Data Analyst'))).toBe(true)
  })
  it('engineer alone does not make two engineering jobs the same', () => {
    expect(titleRelevant('Systems Engineer', profileFor('Software Engineer'))).toBe(false)
    expect(titleRelevant('Software Engineer', profileFor('Curriculum Developer'))).toBe(false)
  })
  it('first-word-only overlap is not a match', () => {
    expect(titleRelevant('Customer Growth Account Executive', profileFor('Customer Service Representative'))).toBe(false)
  })
  it('store numbers, addresses and counties are cleaned from titles', () => {
    expect(titleWords('Customer Service Rep(08839) - 903 S Beckford Dr.')).not.toContain('beckford')
    expect(titleRelevant('Auditor, Cook County', profileFor('Auditor'))).toBe(true)
    expect(titleRelevant('Cook County Auditor', profileFor('County Sheriff'))).toBe(false)
  })
  it('quality and flutter titles join their families', () => {
    expect(titleRelevant('Quality Engineer', profileFor('Quality Engineer'))).toBe(true)
    expect(titleRelevant('Flutter Developer', profileFor('Software Engineer'))).toBe(true)
  })
})

describe('executive is a role word, engineer and developer are another job (eval set 4)', () => {
  const acct = profileFor('Accounting Executive')
  it('Account Executive and Executive Assistant are no Accounting Executive', () => {
    expect(titleRelevant('Account Executive, SaaS', acct)).toBe(false)
    expect(titleRelevant('Executive Assistant', acct)).toBe(false)
    expect(titleRelevant('Staff Accountant', acct)).toBe(true)
  })
  it('Executive Assistant still matches Executive Assistant', () => expect(titleRelevant('Executive Assistant to the CEO', profileFor('Executive Assistant'))).toBe(true))
  it('Customer Success Engineer is no Customer Success Manager, Data Engineer no Data Analyst', () => {
    expect(titleRelevant('Customer Success Engineer', profileFor('Customer Success Manager'))).toBe(false)
    expect(titleRelevant('Customer Success Associate', profileFor('Customer Success Manager'))).toBe(true)
    expect(titleRelevant('Data Engineer', profileFor('Data Analyst'))).toBe(false)
    expect(titleRelevant('Software Developer', profileFor('Software Engineer'))).toBe(true)
  })
  it('real estate operations targets reach transaction and leasing coordinators', () => {
    const re = profileFor('Real Estate Operations Coordinator')
    expect(titleRelevant('Transaction Coordinator', re)).toBe(true)
    expect(titleRelevant('Leasing Coordinator', re)).toBe(true)
    expect(titleRelevant('Operations Manager, Fulfillment', re)).toBe(false)
  })
})
