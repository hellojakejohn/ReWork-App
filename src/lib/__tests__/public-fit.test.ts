import { describe, expect, it } from 'vitest'
import { cachedKeywords, jobKey, publicFit, rememberKeywords, verdictFor } from '@/lib/public-fit'

describe('public fit', () => {
  it('scores a resume against the job keywords and names a verdict', () => {
    const fit = publicFit(['vendor management', 'scheduling', 'Excel', 'work order systems'], 'Managed scheduling for 28 staff. Weekly reports in Excel. Vendor management for 5 suppliers.')
    expect(fit.present).toEqual(expect.arrayContaining(['scheduling', 'Excel', 'vendor management']))
    expect(fit.missing).toEqual(['work order systems'])
    expect(fit.score).toBeGreaterThan(50)
    expect(fit.verdict).toBe(verdictFor(fit.score))
  })

  it('maps scores to tailor verdicts', () => {
    expect(verdictFor(85)).toBe('tailored')
    expect(verdictFor(55)).toBe('close')
    expect(verdictFor(35)).toBe('alterations')
    expect(verdictFor(10)).toBe('rework')
  })

  it('caches keywords by the job text, ignoring spacing and case', () => {
    const a = jobKey('Operations Coordinator\n\nWe need   scheduling.')
    const b = jobKey('operations coordinator we need scheduling.')
    expect(a).toBe(b)
    expect(cachedKeywords(a)).toBeNull()
    rememberKeywords(a, ['scheduling'])
    expect(cachedKeywords(b)).toEqual(['scheduling'])
  })
})

describe('public fit launch guards', () => {
  it('reads the daily cap from the environment, falling back to the default', async () => {
    const { publicFitDailyMax, PUBLIC_FIT_DAILY_DEFAULT } = await import('@/lib/public-fit')
    const before = process.env.PUBLIC_FIT_DAILY_MAX
    try {
      delete process.env.PUBLIC_FIT_DAILY_MAX
      expect(publicFitDailyMax()).toBe(PUBLIC_FIT_DAILY_DEFAULT)
      process.env.PUBLIC_FIT_DAILY_MAX = '50'
      expect(publicFitDailyMax()).toBe(50)
      process.env.PUBLIC_FIT_DAILY_MAX = '0'
      expect(publicFitDailyMax()).toBe(0)
      process.env.PUBLIC_FIT_DAILY_MAX = 'lots'
      expect(publicFitDailyMax()).toBe(PUBLIC_FIT_DAILY_DEFAULT)
    } finally {
      if (before === undefined) delete process.env.PUBLIC_FIT_DAILY_MAX
      else process.env.PUBLIC_FIT_DAILY_MAX = before
    }
  })

  it('hashes the visitor per day and never keeps the IP', async () => {
    const { visitorId } = await import('@/lib/visitor')
    const req = (ip: string) => ({ headers: new Headers({ 'x-forwarded-for': `${ip}, 10.0.0.1` }) })
    const day1 = new Date('2026-12-29T10:00:00Z')
    const day2 = new Date('2026-12-30T10:00:00Z')
    expect(visitorId(req('1.2.3.4'), day1)).toBe(visitorId(req('1.2.3.4'), day1))
    expect(visitorId(req('1.2.3.4'), day1)).not.toBe(visitorId(req('1.2.3.5'), day1))
    expect(visitorId(req('1.2.3.4'), day1)).not.toBe(visitorId(req('1.2.3.4'), day2))
    expect(visitorId(req('1.2.3.4'), day1)).not.toContain('1.2.3.4')
  })

  it('drops keywords that look like markup or links', async () => {
    const { cleanKeywords } = await import('@/lib/skill-check')
    expect(cleanKeywords(['React', '<img src=x onerror=1>', 'https://evil.example', 'www.evil.example', '{{x}}', 'Node.js'])).toEqual(['React', 'Node.js'])
  })
})

describe('public fit: misses found in the Dec 29 launch run', () => {
  it('sees AWS as cloud infrastructure, upsold as upsell, administration as medication management', () => {
    const fit = publicFit(
      ['cloud infrastructure', 'upsell', 'cross-sell', 'medication management'],
      'Deployed on AWS (ECS, RDS). Renewed 94% and upsold 31% of accounts, cross-sold add-ons. Medication administration on a 28-bed unit.'
    )
    expect(fit.missing).toEqual([])
  })
})

describe('fit page summary', () => {
  it('counts keywords shown in the job\'s words or other words, and the top of the list', async () => {
    const { fitSummary, FIT_PAGE_WORDS } = await import('@/lib/fit-words')
    const keywords = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
    const s = fitSummary({ keywords, present: ['a', 'c', 'j'], related: ['b'], missing: ['d', 'e', 'f', 'g', 'h', 'i'] })
    expect(s).toEqual({ shown: 4, total: 10, topShown: 3, topTotal: 8 })
    expect(fitSummary({ present: ['x'], related: [], missing: ['y', 'z'] })).toMatchObject({ shown: 1, total: 3 })
    for (const v of Object.values(FIT_PAGE_WORDS)) expect(v.title + v.body).not.toMatch(/rework|bad fit|—/i)
  })
})

describe('kept keyword lists', () => {
  it('reads back only a clean, bounded list', async () => {
    const { cleanStoredKeywords } = await import('@/lib/public-fit')
    expect(cleanStoredKeywords(['React', 3, '', 'x'.repeat(80), 'SQL'])).toEqual(['React', 'SQL'])
    expect(cleanStoredKeywords('React')).toBeNull()
    expect(cleanStoredKeywords([])).toBeNull()
    expect(cleanStoredKeywords(Array.from({ length: 40 }, (_, i) => `k${i}`))).toHaveLength(25)
  })
})
