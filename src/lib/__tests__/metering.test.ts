// Monthly limits: tailors (FREE 3), cover letters (FREE 1), tracker (FREE 10).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  user: { monthlyTailors: 0, tailorsResetAt: new Date(), monthlyCoverLetters: 0, coverLettersResetAt: new Date() } as Record<string, unknown>,
  isPro: false,
}))

// Evaluates the where clauses reserveMonthly uses (equals, lt, gte, gt) against db.user,
// one row, like Postgres would for a single conditional UPDATE.
type Cond = { lt?: number | Date; gte?: number | Date; gt?: number | Date }
const matches = (where: Record<string, unknown>) =>
  Object.entries(where).every(([key, cond]) => {
    if (key === 'id') return true
    const v = db.user[key] as number | Date
    const c = cond as Cond
    if (c.lt !== undefined && !(v < c.lt)) return false
    if (c.gte !== undefined && !(v >= c.gte)) return false
    if (c.gt !== undefined && !(v > c.gt)) return false
    return true
  })

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      updateMany: vi.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        if (!matches(where)) return { count: 0 }
        for (const [key, value] of Object.entries(data)) {
          const v = value as { increment?: number; decrement?: number }
          db.user[key] =
            v && typeof v === 'object' && 'increment' in v ? (db.user[key] as number) + v.increment!
            : v && typeof v === 'object' && 'decrement' in v ? (db.user[key] as number) - v.decrement!
            : value
        }
        return { count: 1 }
      }),
      findUnique: vi.fn(async () => ({ ...db.user })),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        for (const [key, value] of Object.entries(data)) {
          db.user[key] = value && typeof value === 'object' && 'increment' in value ? (db.user[key] as number) + (value as { increment: number }).increment : value
        }
        return db.user
      }),
    },
  },
}))
vi.mock('@/lib/entitlements', () => ({ getAccess: vi.fn(async () => ({ isPro: db.isPro })) }))

import {
  FREE_COVER_LETTERS_PER_MONTH,
  FREE_TAILORS_PER_MONTH,
  FREE_TRACKER_APPLICATIONS,
  canExportWord,
  canUseEvidenceInterview,
  FREE_FEATURES,
  PRO_FEATURES,
  PRO_PLAN_SUMMARY,
  FREE_PLAN_SUMMARY,
  GO_PRO_OFFERS,
  PRICING,
  PASS_DAYS,
  OFFER_IDS,
  coverLetterLimitFor,
  trackerLimitFor,
  BILLING_PROMISE,
} from '@/lib/plans'
import { getCoverLetterQuota, getTailorQuota, isNewMonth, quotaDTO, quotaFrom, reserveMonthly } from '@/lib/tailor-quota'

describe('plan limits', () => {
  it('has the advertised FREE limits and no monthly cap on Pro', () => {
    expect(FREE_TAILORS_PER_MONTH).toBe(3)
    expect(FREE_COVER_LETTERS_PER_MONTH).toBe(1)
    expect(FREE_TRACKER_APPLICATIONS).toBe(100)
    expect(coverLetterLimitFor(false)).toBe(1)
    expect(coverLetterLimitFor(true)).toBe(Infinity)
    expect(trackerLimitFor(false)).toBe(100)
    expect(trackerLimitFor(true)).toBe(Infinity)
    expect(canUseEvidenceInterview(false)).toBe(false)
    expect(canUseEvidenceInterview(true)).toBe(true)
    expect(canExportWord(false)).toBe(false)
    expect(canExportWord(true)).toBe(true)
  })

  it('pricing copy states the same limits', () => {
    expect(FREE_FEATURES).toEqual(['Your top 5 job matches', '3 tailored resumes per month', '1 cover letter per month', '3 application answers and 1 interview prep per month', 'Application tracker for up to 100 jobs', 'PDF downloads'])
    expect(PRO_FEATURES.join(' ')).toMatch(/Up to 50 job matches per resume.*every job you apply to.*Cover letters.*Evidence interview.*Track every application.*PDF \+ Word.*Fair use: plenty for an active job search/)
  })

  it('billing promise matches how the offers are billed', () => {
    expect(PRICING.pass.mode).toBe('payment')
    expect(PRICING.sprint.mode).toBe('payment')
    expect(PRICING.monthly.mode).toBe('subscription')
    expect(BILLING_PROMISE).toMatch(/no auto-renew/)
    expect(BILLING_PROMISE).toMatch(/Pro Monthly renews every month/)
    expect(BILLING_PROMISE).not.toMatch(/unlimited|—/i)
  })

  it('never says "unlimited" in pricing copy', () => {
    const copy = [...PRO_FEATURES, ...FREE_FEATURES, PRO_PLAN_SUMMARY, FREE_PLAN_SUMMARY, GO_PRO_OFFERS, ...Object.values(PRICING).flatMap((o) => [o.blurb, o.cadence, o.display, o.headline ?? ''])]
    expect(copy.join(' ')).not.toMatch(/unlimited/i)
  })

  it('has the new prices: Pro $15/month, Job Hunt Pass $29 for 90 days, pass first', () => {
    expect(PRICING.monthly).toMatchObject({ priceUsd: 15, amount: '$15', display: '$15/month', priceEnv: 'STRIPE_PRICE_PRO_MONTHLY' })
    expect(PRICING.pass).toMatchObject({ priceUsd: 29, amount: '$29', priceEnv: 'STRIPE_PRICE_PASS' })
    expect(PRICING.pass).not.toHaveProperty('fallbackEnv')
    expect(PRICING.pass.headline).toBe('3 months of Pro. Pay once. Never renews.')
    expect(PASS_DAYS).toBe(90)
    expect(OFFER_IDS[0]).toBe('pass')
    // The pass's reason to exist: cheaper than two months of Pro.
    expect(PRICING.pass.priceUsd).toBeLessThan(PRICING.monthly.priceUsd * 2)
  })
})

describe('quotaFrom', () => {
  const now = new Date('2026-09-25T12:00:00Z')
  it('blocks the second FREE cover letter in the same month', () => {
    expect(quotaFrom(0, new Date('2026-09-01T00:00:00Z'), false, 'coverLetter', now)).toMatchObject({ used: 0, remaining: 1, allowed: true })
    expect(quotaFrom(1, new Date('2026-09-01T00:00:00Z'), false, 'coverLetter', now)).toMatchObject({ used: 1, remaining: 0, allowed: false })
  })
  it('resets on a new UTC month', () => {
    expect(isNewMonth(new Date('2026-08-31T23:59:00Z'), now)).toBe(true)
    expect(quotaFrom(1, new Date('2026-08-31T23:59:00Z'), false, 'coverLetter', now)).toMatchObject({ used: 0, allowed: true })
  })
  it('never blocks Pro and serializes unlimited as null', () => {
    const q = quotaFrom(500, now, true, 'coverLetter', now)
    expect(q.allowed).toBe(true)
    expect(quotaDTO(q)).toEqual({ isPro: true, used: 500, limit: null, remaining: null })
  })
  it('keeps tailor and cover letter limits separate', () => {
    expect(quotaFrom(1, now, false, 'tailor', now).allowed).toBe(true)
    expect(quotaFrom(1, now, false, 'coverLetter', now).allowed).toBe(false)
  })
})

describe('getCoverLetterQuota / reserveMonthly', () => {
  beforeEach(() => {
    db.isPro = false
    db.user = { monthlyTailors: 0, tailorsResetAt: new Date(), monthlyCoverLetters: 0, coverLettersResetAt: new Date() }
  })

  it('uses its own counter, not the tailor one', async () => {
    expect((await getCoverLetterQuota('u1')).allowed).toBe(true)
    expect(await reserveMonthly('u1', 'coverLetter', false)).not.toBeNull()
    expect(db.user.monthlyCoverLetters).toBe(1)
    expect(db.user.monthlyTailors).toBe(0)
    expect((await getCoverLetterQuota('u1')).allowed).toBe(false)
    expect((await getTailorQuota('u1')).allowed).toBe(true)
  })

  it('starts a fresh month at 1 when the reset date is last month', async () => {
    db.user.monthlyCoverLetters = 7
    db.user.coverLettersResetAt = new Date(Date.UTC(2000, 0, 1))
    expect(await reserveMonthly('u1', 'coverLetter', false)).not.toBeNull()
    expect(db.user.monthlyCoverLetters).toBe(1)
  })

  it('lets Pro write as many as they want (still counted)', async () => {
    db.isPro = true
    db.user.monthlyCoverLetters = 40
    expect((await getCoverLetterQuota('u1')).allowed).toBe(true)
    expect(await reserveMonthly('u1', 'coverLetter', true)).not.toBeNull()
    expect(db.user.monthlyCoverLetters).toBe(41)
  })

  it('lets only the free allowance through when requests race', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => reserveMonthly('u1', 'tailor', false)))
    expect(results.filter(Boolean)).toHaveLength(FREE_TAILORS_PER_MONTH)
    expect(db.user.monthlyTailors).toBe(FREE_TAILORS_PER_MONTH)
  })

  it('gives the use back when nothing was saved, once', async () => {
    const r = await reserveMonthly('u1', 'tailor', false)
    expect(db.user.monthlyTailors).toBe(1)
    await r!.release()
    await r!.release()
    expect(db.user.monthlyTailors).toBe(0)
  })
})
