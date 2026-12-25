import { describe, expect, it } from 'vitest'
import { matchWhy, matchWhyText } from '@/lib/feed/match-reasons'

const m = (present: string[], related: string[] = [], missing: string[] = []) => ({ present, related, missing })

describe('matchWhy', () => {
  it('names the title fit against the best wanted title', () => {
    expect(matchWhy('Operations Coordinator II', m([]), ['Office Manager', 'Operations Coordinator'], 4).title).toEqual({ fit: 'close', wanted: 'Operations Coordinator' })
    expect(matchWhy('Cyber Operations Lead', m([]), ['Operations Coordinator'], 4).title.fit).toBe('partly')
    expect(matchWhy('Registered Nurse', m([]), ['Operations Coordinator'], 4).title.fit).toBe('different')
  })

  it('counts key skills in its words, in other words, out of all', () => {
    expect(matchWhy('Analyst', m(['SQL', 'Excel'], ['Tableau'], ['Python', 'dbt']), ['Analyst'], 2).skills).toEqual({ have: 2, other: 1, of: 5 })
  })

  it('flags a senior title for fewer years and an entry title for more', () => {
    expect(matchWhy('Senior Engineer', m([]), ['Engineer'], 3).level).toEqual({ fits: false, note: 'Senior role, your resume shows 3 years' })
    expect(matchWhy('Senior Engineer', m([]), ['Engineer'], 7).level.fits).toBe(true)
    expect(matchWhy('Junior Engineer', m([]), ['Engineer'], 6).level).toEqual({ fits: false, note: 'Entry level, below your 6 years' })
    expect(matchWhy('Engineer', m([]), ['Engineer'], 1).level).toEqual({ fits: true, note: 'No level in the title' })
  })

  it('says "1 year", not "1 years"', () => {
    expect(matchWhy('Senior Barista', m([]), ['Barista'], 1).level.note).toBe('Senior role, your resume shows 1 year')
  })
})

describe('matchWhyText', () => {
  it('reads as one line for the email', () => {
    const w = matchWhy('Senior Operations Coordinator', m(['a', 'b', 'c'], ['d'], ['e']), ['Operations Coordinator'], 6)
    expect(matchWhyText(w)).toBe('Title matches your Operations Coordinator search \u00b7 3 of 5 key skills, 1 more in other words \u00b7 Senior role, fits your 6 years')
  })
  it('drops the empty level note and a different title has no search name', () => {
    const w = matchWhy('Registered Nurse', m(['a']), ['Operations Coordinator'], 4)
    expect(matchWhyText(w)).toBe('Different title \u00b7 1 of 1 key skills')
  })
})

describe('blendedFit and fitLabel', () => {
  const why = (over: Partial<import('@/lib/feed/match-reasons').MatchWhy> = {}) => ({ title: { fit: 'close' as const, wanted: 'x' }, skills: { have: 1, other: 0, of: 5 }, level: { fits: true, note: '' }, ...over })
  it('lands a same-field job you fit at 55-70 even with a thin skill share, and a strong overlap at 80-90', async () => {
    const { blendedFit } = await import('@/lib/feed/match-reasons')
    const thin = blendedFit(15, why())
    expect(thin).toBeGreaterThanOrEqual(55)
    expect(thin).toBeLessThanOrEqual(70)
    const strong = blendedFit(45, why())
    expect(strong).toBeGreaterThanOrEqual(80)
    expect(strong).toBeLessThanOrEqual(92)
  })
  it('keeps order honest: another field or the wrong level scores lower', async () => {
    const { blendedFit } = await import('@/lib/feed/match-reasons')
    const base = blendedFit(20, why())
    expect(blendedFit(20, why({ level: { fits: false, note: '' } }))).toBeLessThan(base)
    expect(blendedFit(20, why({ title: { fit: 'partly', wanted: 'x' } }))).toBeLessThan(base)
    expect(blendedFit(20, why({ title: { fit: 'different', wanted: null } }))).toBeLessThan(blendedFit(20, why({ title: { fit: 'partly', wanted: 'x' } })))
    expect(blendedFit(100, why())).toBeLessThanOrEqual(97)
  })
  it('falls back to the raw share with no reasons', async () => {
    const { blendedFit } = await import('@/lib/feed/match-reasons')
    expect(blendedFit(23)).toBe(23)
  })
  it('labels by the blended fit', async () => {
    const { fitLabel } = await import('@/lib/feed/match-reasons')
    expect(fitLabel(80)).toBe('Strong')
    expect(fitLabel(60)).toBe('Good')
    expect(fitLabel(40)).toBe('Stretch'); expect(fitLabel(59)).toBe('Stretch'); expect(fitLabel(79)).toBe('Good')
  })
})
