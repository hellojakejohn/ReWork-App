import { describe, expect, it } from 'vitest'
import { isNewUser, pickAutoTailorMatch } from '@/lib/auto-tailor'

const m = (fit: string, score: number, applicationId: string | null = null) => ({ fit, score, applicationId })

describe('pickAutoTailorMatch', () => {
  it('takes the top match only when it is Strong', () => {
    expect(pickAutoTailorMatch([m('Strong', 84), m('Strong', 81)])).toEqual(m('Strong', 84))
    expect(pickAutoTailorMatch([m('Good', 72), m('Strong', 90)])).toBeNull()
    expect(pickAutoTailorMatch([m('Strong', 79)])).toBeNull()
  })
  it('does nothing for an empty list or an already tailored match', () => {
    expect(pickAutoTailorMatch([])).toBeNull()
    expect(pickAutoTailorMatch([m('Strong', 88, 'app1')])).toBeNull()
  })
})

describe('isNewUser', () => {
  it('is true on a first match run with nothing tailored', () => {
    expect(isNewUser({ tailored: 0, autoStarted: 0, matchRuns: 1 })).toBe(true)
  })
  it('is false once they tailored, were gifted before, or ran matches earlier', () => {
    expect(isNewUser({ tailored: 1, autoStarted: 0, matchRuns: 1 })).toBe(false)
    expect(isNewUser({ tailored: 0, autoStarted: 1, matchRuns: 1 })).toBe(false)
    expect(isNewUser({ tailored: 0, autoStarted: 0, matchRuns: 2 })).toBe(false)
  })
})
