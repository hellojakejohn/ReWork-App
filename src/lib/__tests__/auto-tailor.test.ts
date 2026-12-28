import { describe, expect, it } from 'vitest'
import { autoTailorCandidates, isNewUser, pickAutoTailorMatch } from '@/lib/auto-tailor'

const m = (fit: string, score: number, applicationId: string | null = null, close?: boolean) => ({ fit, score, applicationId, ...(close === undefined ? {} : { why: { title: { fit: close ? 'close' : 'partly' }, level: { fits: true } } }) })

describe('pickAutoTailorMatch', () => {
  it('takes a Strong match first', () => {
    expect(pickAutoTailorMatch([m('Strong', 84), m('Strong', 81)])).toEqual(m('Strong', 84))
    expect(pickAutoTailorMatch([m('Good', 72, null, true), m('Strong', 90)])).toEqual(m('Strong', 90))
    expect(pickAutoTailorMatch([m('Strong', 79)])).toBeNull()
  })
  it('takes a Good match only with a close title and a level that fits', () => {
    expect(pickAutoTailorMatch([m('Good', 72, null, true)])).toEqual(m('Good', 72, null, true))
    expect(pickAutoTailorMatch([m('Good', 72)])).toBeNull()
    expect(pickAutoTailorMatch([{ ...m('Good', 72, null, true), why: { title: { fit: 'close' }, level: { fits: false } } }])).toBeNull()
    expect(pickAutoTailorMatch([m('Good', 55, null, true)])).toBeNull()
    expect(autoTailorCandidates([m('Good', 70, null, true), m('Strong', 85), m('Stretch', 50)]).map((x) => x.fit)).toEqual(['Strong', 'Good'])
  })
  it('does nothing for an empty list or an already tailored match', () => {
    expect(pickAutoTailorMatch([])).toBeNull()
    expect(pickAutoTailorMatch([m('Strong', 88, 'app1')])).toBeNull()
  })
})

describe('isNewUser', () => {
  it('is true with nothing tailored and no gift yet, however many match runs', () => {
    expect(isNewUser({ tailored: 0, autoStarted: 0 })).toBe(true)
  })
  it('is false once they tailored or were gifted before', () => {
    expect(isNewUser({ tailored: 1, autoStarted: 0 })).toBe(false)
    expect(isNewUser({ tailored: 0, autoStarted: 1 })).toBe(false)
  })
})
