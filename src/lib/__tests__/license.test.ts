import { describe, expect, it } from 'vitest'
import { HIDE_UNCOVERED, licenseCheck, licenseNeed, NLC_STATES, personLicense } from '@/lib/feed/license'
import type { ParsedResume } from '@/types/parsed-resume'

const rn = (description: string, remote = true, title = 'Registered Nurse - Remote Case Manager') => ({ title, description, remote })
const resume = (location: string, certs: [string, string][] = [], extra: Partial<ParsedResume> = {}) =>
  ({ contact: { location, headline: '' }, certifications: certs.map(([name, issuer]) => ({ name, issuer, date: '' })), summary: '', ...extra }) as ParsedResume

describe('licenseNeed', () => {
  it('reads named states and compact', () => {
    const need = licenseNeed(rn('Active, unrestricted RN license in Texas, Florida or Ohio required.'))
    expect(need?.states.sort()).toEqual(['FL', 'OH', 'TX'])
    expect(need).toMatchObject({ compact: false, anyState: false })
  })
  it('reads codes, compact and any-state wording', () => {
    expect(licenseNeed(rn('Must hold an active RN license in TX or FL.'))?.states.sort()).toEqual(['FL', 'TX'])
    expect(licenseNeed(rn('Requires an active compact license (NLC) in good standing.'))).toMatchObject({ compact: true, states: [] })
    expect(licenseNeed(rn('Active RN license in the state of Washington or a multistate license required.'))).toMatchObject({ states: ['WA'], compact: true })
    expect(licenseNeed(rn('An active RN license from any state is required.'))).toBeNull()
    expect(licenseNeed(rn('Valid RN license in your state of residence required. NLC accepted.'))).toMatchObject({ compact: true, anyState: true })
  })
  it('keeps West Virginia and Virginia apart', () => {
    expect(licenseNeed(rn('Must hold a current license in West Virginia.'))?.states).toEqual(['WV'])
  })
  it('only for remote nursing jobs, and only when the ad says something specific', () => {
    expect(licenseNeed(rn('Active RN license in Texas required.', false))).toBeNull()
    expect(licenseNeed(rn('Valid RN license required.'))).toBeNull()
    expect(licenseNeed(rn('We operate in Texas and Ohio. Active license required.'))).toBeNull()
    expect(licenseNeed({ title: 'Medical Coder', description: 'Active license in Texas.', remote: true })).toBeNull()
  })
})

describe('personLicense', () => {
  it('reads license states from certifications, and falls back to home', () => {
    expect(personLicense(resume('Saint Paul, MN', [['Registered Nurse License', 'Minnesota Board of Nursing']])).states).toEqual(['MN'])
    expect(personLicense(resume('Dallas, TX', [['RN - TX', ''], ['BLS', 'AHA']])).states).toEqual(['TX'])
    const none = personLicense(resume('Duluth, MN', [['BLS', 'American Heart Association']]))
    expect(none.states).toEqual([])
    expect(none.home).toBe('MN')
  })
})

describe('licenseCheck', () => {
  const tx = licenseNeed(rn('Active RN license in Texas required.'))
  const compact = licenseNeed(rn('Active compact (NLC) license required.'))
  const either = licenseNeed(rn('Active license in Texas or a multistate license.'))
  it('lets a compact-state nurse take compact and other compact states', () => {
    expect(licenseCheck(compact, { states: ['OH'], compact: true, home: 'OH' }).status).toBe('ok')
    expect(licenseCheck(tx, { states: ['OH'], compact: false, home: 'OH' }).status).toBe('ok')
    expect(licenseCheck(tx, { states: ['TX'], compact: false, home: 'TX' }).status).toBe('ok')
  })
  it('does not hide while the compact list is unverified against the official map (HIDE_UNCOVERED off)', () => {
    expect(HIDE_UNCOVERED).toBe(false)
    expect(licenseCheck(tx, { states: ['MN'], compact: false, home: 'MN' })).toEqual({ status: 'note', note: 'Needs an active license in TX' })
    expect(licenseCheck(tx, { states: ['CA'], compact: false, home: 'CA' }).status).toBe('note')
  })
  it('keeps the job with a note when the road in is open or we do not know', () => {
    expect(licenseCheck(compact, { states: ['MN'], compact: false, home: 'MN' }).status).toBe('note')
    expect(licenseCheck(either, { states: ['MN'], compact: false, home: 'MN' }).status).toBe('note')
    expect(licenseCheck(tx, { states: [], compact: false, home: 'MN' })).toEqual({ status: 'note', note: 'Needs an active license in TX' })
    expect(licenseCheck(compact, null)).toEqual({ status: 'note', note: 'Needs a multistate (compact) nurse license' })
    expect(licenseCheck(either, { states: [], compact: false, home: null })).toEqual({ status: 'note', note: 'Needs an active license in TX or a multistate (compact) license' })
  })
  it('assumes the home state when the resume names none, and stays quiet if that works', () => {
    expect(licenseCheck(compact, { states: [], compact: false, home: 'WI' }).status).toBe('ok')
  })
  it('knows the compact list', () => {
    expect(NLC_STATES.has('TX')).toBe(true)
    expect(NLC_STATES.has('MN')).toBe(false)
    expect(NLC_STATES.size).toBe(40)
  })
})
