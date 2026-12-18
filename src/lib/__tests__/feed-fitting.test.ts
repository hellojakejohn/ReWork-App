import { describe, expect, it } from 'vitest'
import { cleanLevels, levelFit, levelOfTitle, levelRankAdjust, suggestLevels } from '@/lib/feed/fitting-shared'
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
