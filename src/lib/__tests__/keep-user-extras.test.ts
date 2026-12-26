import { describe, expect, it } from 'vitest'
import { keepUserExtras } from '@/lib/tailor-assemble'

describe('keepUserExtras (re-tailor keeps what the user made)', () => {
  const fresh = { changes: [], presentAfter: ['sql'], jobLocation: 'Remote' }

  it('carries answers and interview prep into the new report', () => {
    const prev = { changes: [{ id: 'old' }], answers: [{ q: 'Why us?', a: 'Because' }], interviewPrep: { questions: [] }, reviewedAt: '2026-12-01' }
    expect(keepUserExtras(prev, fresh)).toEqual({ ...fresh, answers: prev.answers, interviewPrep: prev.interviewPrep })
  })

  it('drops the old tailor fields (changes, reviewedAt) so the new tailor is reviewed fresh', () => {
    const out = keepUserExtras({ changes: [{ id: 'old' }], reviewedAt: 'x' }, fresh) as Record<string, unknown>
    expect(out.changes).toEqual([])
    expect(out.reviewedAt).toBeUndefined()
  })

  it('returns the new report unchanged when there was nothing to keep', () => {
    expect(keepUserExtras(null, fresh)).toBe(fresh)
    expect(keepUserExtras({ jobLocation: 'NY' }, fresh)).toBe(fresh)
    expect(keepUserExtras('junk', fresh)).toBe(fresh)
  })
})
