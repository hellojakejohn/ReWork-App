import { describe, expect, it } from 'vitest'
import { fitBaseFor, fitFrom, fitKeyOf } from '@/lib/fit'
import { blendedFit, fitBase, matchWhy } from '@/lib/feed/match-reasons'
import { buildReceipt } from '@/lib/receipt'
import type { ParsedResume } from '@/types/parsed-resume'

const resume = {
  experience: [{ title: 'Software Engineer', startDate: '2018-01', endDate: '', current: true }],
} as unknown as ParsedResume

describe('fit', () => {
  it('blendedFit is fitFrom(fitBase)', () => {
    const why = matchWhy('Staff Engineer', { present: ['a'], related: [], missing: ['b'] }, ['Software Engineer'], 8)
    for (const share of [0, 20, 40, 55, 90]) expect(blendedFit(share, why)).toBe(fitFrom(fitBase(why), share))
  })

  it('the base from a resume matches the card base for the same job', () => {
    const why = matchWhy('Founding Engineer', { present: [], related: [], missing: [] }, ['Software Engineer'], 8)
    expect(fitBaseFor('Founding Engineer', resume)).toBe(fitBase(why))
  })

  it('uses the levels picked in onboarding, same as the match card', () => {
    const years3 = { experience: [{ title: 'Software Engineer', startDate: '2023-01', endDate: '', current: true }] } as unknown as ParsedResume
    const why = matchWhy('Senior Software Engineer', { present: [], related: [], missing: [] }, ['Software Engineer'], 3, ['senior'])
    expect(fitBaseFor('Senior Software Engineer', years3, [], ['senior'])).toBe(fitBase(why))
    expect(fitBaseFor('Senior Software Engineer', years3, [], ['senior'])).toBeGreaterThan(fitBaseFor('Senior Software Engineer', years3))
  })

  it('the stored key changes with titles or levels', () => {
    expect(fitKeyOf(['A'], ['senior'])).not.toBe(fitKeyOf(['A'], []))
    expect(fitKeyOf(['A'], [])).not.toBe(fitKeyOf(['B'], []))
    expect(fitKeyOf([' A '], ['senior', 'mid'])).toBe(fitKeyOf(['a'], ['mid', 'senior']))
  })

  it('caps at 97 and saturates skills at a 55% share', () => {
    expect(fitFrom(50, 100)).toBe(97)
    expect(fitFrom(30, 55)).toBe(fitFrom(30, 80))
  })

  it('the receipt reports fit before and after, from the skill-check start when recorded', () => {
    const base = {
      changes: [],
      keywords: { presentBefore: ['a'], presentAfter: ['a', 'b'], presentStart: ['a'] },
      coverageBefore: 20,
      coverageAfter: 40,
      warnings: [],
    }
    const r = buildReceipt({ ...base, coverageStart: 10, fitStart: 55, fitBefore: 60, fitAfter: 75 })
    expect(r.fit).toEqual({ before: 55, after: 75 })
    expect(buildReceipt(base).fit).toBeNull()
  })
})
