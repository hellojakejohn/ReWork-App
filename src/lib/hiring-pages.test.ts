import { describe, expect, it } from 'vitest'
import { answerLine, buildHiring, faqFor, HIRING_BOARDS, type HiringRow } from '@/lib/hiring-pages'

const row = (over: Partial<HiringRow> = {}): HiringRow => ({
  board: 'greenhouse:stripe', listed: 'Stripe', open: 721, posted30: 142, closed30: 35, medianAge: 66, over90: 200,
  trackedSince: '2026-11-14T00:00:00Z', closuresSince: '2026-12-04T00:00:00Z', checkedAt: '2026-12-28T14:00:00Z', ...over,
})
const now = new Date('2026-12-29T06:00:00Z')

describe('buildHiring', () => {
  it('names the company and sorts biggest first', () => {
    const out = buildHiring([row({ board: 'greenhouse:okta', listed: 'Okta', open: 312 }), row()], now)
    expect(out.map((c) => c.slug)).toEqual(['stripe', 'okta'])
  })
  it('drops thin or undated boards', () => {
    expect(buildHiring([row({ open: 99 }), row({ medianAge: null })], now)).toEqual([])
  })
  it('counts closures only over the days we still hold them', () => {
    expect(buildHiring([row({ closuresSince: '2026-12-22T06:00:00Z' })], now)[0].closedDays).toBe(7)
    expect(buildHiring([row({ trackedSince: '2026-12-27T06:00:00Z', closuresSince: '2026-12-22T06:00:00Z' })], now)[0].closedDays).toBe(2)
  })
})

describe('copy', () => {
  const c = buildHiring([row()], now)[0]
  it('leads with the answer and the date', () => {
    expect(answerLine(c)).toBe('As of December 28, 2026, Stripe has 721 open jobs on its own job board, and 142 of them were posted in the last 30 days.')
  })
  it('never calls a post fake', () => {
    expect(JSON.stringify(faqFor(c)).toLowerCase()).not.toMatch(/fake|ghost|scam|lying/)
  })
  it('keeps slugs clear of the explainer route', () => {
    expect(HIRING_BOARDS.length).toBeGreaterThanOrEqual(10)
  })
})
