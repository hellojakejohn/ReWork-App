import { describe, expect, it } from 'vitest'
import { levelDistance, cleanWant, MAX_WANT, cleanLevels, levelChoices, levelFit, levelOfTitle, levelRankAdjust, suggestLevels } from '@/lib/feed/fitting-shared'
import { blendedFit, matchWhy } from '@/lib/feed/match-reasons'

const m = { present: ['react', 'node'], related: [], missing: [] }

describe('fitting levels', () => {
  it('reads the level a title says', () => {
    expect(levelOfTitle('Founding Software Engineer')).toBe('founding')
    expect(levelOfTitle('Staff Software Engineer')).toBe('staff')
    expect(levelOfTitle('Senior Software Engineer')).toBe('senior')
    expect(levelOfTitle('Junior SWE')).toBe('junior')
    expect(levelOfTitle('Software Engineer')).toBeNull()
  })
  it('cleans and orders picked levels', () => {
    expect(cleanLevels(['senior', 'bogus', 'junior', 3])).toEqual(['junior', 'senior'])
    expect(cleanLevels('x')).toEqual([])
  })
  it('pre-fills from years and the latest title', () => {
    expect(suggestLevels(1)).toEqual(['junior'])
    expect(suggestLevels(3)).toEqual(['mid'])
    expect(suggestLevels(6)).toEqual(['senior'])
    expect(suggestLevels(3, 'Senior Engineer')).toEqual(['senior'])
  })
  it('a plain "<field> Executive" title is not pre-filled as Senior/Staff', () => {
    expect(suggestLevels(10, 'Accounting Executive')).toEqual(['mid', 'senior'])
    expect(suggestLevels(2, 'Accounting Executive')).toEqual(['junior', 'mid'])
    expect(suggestLevels(12, 'Marketing Executive')).not.toContain('staff')
    expect(suggestLevels(12, 'Senior Executive')).toEqual(['senior'])
    expect(suggestLevels(12, 'Executive Director')).toEqual(['director'])
    expect(suggestLevels(12, 'Software Engineer')).toEqual(['senior', 'staff'])
  })
  it('a title with no level is never held against you', () => {
    expect(levelFit('Software Engineer', ['senior']).fits).toBe(true)
    expect(levelFit('Staff Engineer', ['senior']).fits).toBe(false)
    expect(levelFit('Founding Engineer', ['senior', 'founding']).fits).toBe(true)
  })
  it('ranks picked levels up and others down, none when nothing picked', () => {
    expect(levelRankAdjust('Senior Engineer', ['senior'])).toBeGreaterThan(0)
    expect(levelRankAdjust('Junior Engineer', ['senior'])).toBeLessThan(0)
    expect(levelRankAdjust('Junior Engineer', [])).toBe(0)
    expect(levelRankAdjust('Engineer', ['senior'])).toBe(0)
  })
})

describe('adjacent levels are not buried', () => {
  it('one step off a pick costs little, two steps more, far most', () => {
    expect(levelDistance('Mid Engineer', ['senior'])).toBe(1)
    expect(levelDistance('Staff Engineer', ['senior'])).toBe(1)
    expect(levelDistance('Junior Engineer', ['senior'])).toBe(2)
    expect(levelDistance('Director of Engineering', ['junior'])).toBe(4)
    expect(levelRankAdjust('Engineer II', ['senior'])).toBe(-4)
    expect(levelRankAdjust('Junior Engineer', ['senior'])).toBe(-14)
    expect(levelRankAdjust('Director of Engineering', ['junior'])).toBe(-20)
    expect(levelRankAdjust('Senior Engineer', ['senior'])).toBe(10)
  })
  it('a neighbouring level keeps most of its fit and reads plainly', () => {
    const near = matchWhy('Mid-Level Software Engineer', m, ['Software Engineer'], 8, ['senior'])
    const far = matchWhy('Junior Software Engineer', m, ['Software Engineer'], 8, ['senior'])
    expect(near.level).toMatchObject({ fits: false, near: true })
    expect(far.level.near).toBeUndefined()
    expect(blendedFit(30, near)).toBeGreaterThan(blendedFit(30, far))
    expect(blendedFit(30, near)).toBeLessThan(blendedFit(30, matchWhy('Senior Software Engineer', m, ['Software Engineer'], 8, ['senior'])))
  })
})

describe('matchWhy with picked levels', () => {
  it('picked level fits regardless of years', () => {
    const w = matchWhy('Staff Software Engineer', m, ['Software Engineer'], 2, ['staff'])
    expect(w.level.fits).toBe(true)
  })
  it('an unpicked level is a weaker fit', () => {
    const w = matchWhy('Junior Software Engineer', m, ['Software Engineer'], 8, ['senior'])
    expect(w.level.fits).toBe(false)
    expect(blendedFit(60, w)).toBeLessThan(blendedFit(60, matchWhy('Junior Software Engineer', m, ['Software Engineer'], 8, ['junior'])))
  })
  it('without picked levels it still judges by years', () => {
    expect(matchWhy('Senior Engineer', m, ['Engineer'], 2).level.fits).toBe(false)
    expect(matchWhy('Senior Engineer', m, ['Engineer'], 7).level.fits).toBe(true)
  })
})

describe('levels outside software', () => {
  it('has rungs for managers and directors', () => {
    expect(levelOfTitle('Restaurant General Manager')).toBe('manager')
    expect(levelOfTitle('Director of Operations')).toBe('director')
    expect(levelOfTitle('VP, Sales')).toBe('director')
    expect(levelOfTitle('Assistant Store Manager')).toBeNull()
  })
  it('Lead is senior, and Staff / Principal no longer claims it', () => {
    expect(levelOfTitle('Team Lead')).toBe('senior')
    expect(levelFit('Team Lead', ['staff']).fits).toBe(false)
  })
  it('reads III and Level 2/3', () => {
    expect(levelOfTitle('Engineer III')).toBe('senior')
    expect(levelOfTitle('Analyst, Level 3')).toBe('senior')
    expect(levelOfTitle('Analyst, Level 2')).toBe('mid')
  })
  it('a school principal is not a principal engineer', () => {
    expect(levelOfTitle('Elementary School Principal')).toBeNull()
    expect(levelOfTitle('Principal Engineer')).toBe('staff')
  })
  it('manager and director jobs still fit the senior-track picks people already made', () => {
    expect(levelFit('Operations Manager', ['senior']).fits).toBe(true)
    expect(levelFit('Operations Manager', ['mid']).fits).toBe(false)
    expect(levelFit('Director of Operations', ['staff']).fits).toBe(true)
    expect(levelFit('Director of Operations', ['senior']).fits).toBe(false)
  })
  it('offers Founding only for startup-type roles', () => {
    expect(levelChoices(['Registered Nurse'], [])).not.toContain('founding')
    expect(levelChoices(['Software Engineer'], [])).toContain('founding')
    expect(levelChoices(['Registered Nurse'], ['founding'])).toContain('founding')
  })
})

describe('cleanWant', () => {
  it('keeps one tidy line of their words, capped', () => {
    expect(cleanWant('  remote   ops\n job ')).toBe('remote ops job')
    expect(cleanWant(5)).toBe('')
    expect(cleanWant('x'.repeat(MAX_WANT + 50))).toHaveLength(MAX_WANT)
  })
})
