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
