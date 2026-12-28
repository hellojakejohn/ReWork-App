import { describe, expect, it } from 'vitest'
import { staleYearTitle, stripReqNumber } from '@/lib/job-checks'
import { yearsOf } from '@/lib/feed/prefilter'
import type { ParsedResume } from '@/types/parsed-resume'

const role = (startDate: string, endDate: string, current = false) => ({ title: 'x', company: 'y', startDate, endDate, current, bullets: [] })
const resume = (experience: ReturnType<typeof role>[]) => ({ experience }) as unknown as ParsedResume
const NOW = new Date('2026-12-28T12:00:00Z')

describe('stripReqNumber', () => {
  it('drops requisition numbers from the end of a title', () => {
    expect(stripReqNumber('RN - 19808988')).toBe('RN')
    expect(stripReqNumber('LVN Charge Nurse (75633)')).toBe('LVN Charge Nurse')
    expect(stripReqNumber('LVN Charge Nurse - (25732)')).toBe('LVN Charge Nurse')
    expect(stripReqNumber('Registered Nurse #4412')).toBe('Registered Nurse')
  })
  it('keeps years and ordinary titles', () => {
    expect(stripReqNumber('Summer Intern 2027')).toBe('Summer Intern 2027')
    expect(stripReqNumber('Instructional Coach - 2027/2028')).toBe('Instructional Coach - 2027/2028')
    expect(stripReqNumber('Level 3 Technician')).toBe('Level 3 Technician')
  })
})

describe('staleYearTitle', () => {
  it('flags a title that names only past years', () => {
    expect(staleYearTitle('Virtual Math Teacher- High School- Fall 2021', NOW)).toBe(true)
  })
  it('keeps this year, next year and year ranges that reach forward', () => {
    expect(staleYearTitle('Teacher - Fall 2026', NOW)).toBe(false)
    expect(staleYearTitle('Instructional Coach - 2027/2028', NOW)).toBe(false)
    expect(staleYearTitle('Registered Nurse', NOW)).toBe(false)
  })
})

describe('yearsOf', () => {
  it('does not add most of a year for each month-less handoff', () => {
    // Real span 2019 to now is 7.5 years; January-to-December counting gave 9.
    expect(yearsOf(resume([role('2022', 'Present', true), role('2019', '2022')]), NOW)).toBe(8)
  })
  it('counts overlapping roles once', () => {
    expect(yearsOf(resume([role('2020-01', '2024-01'), role('2021-01', '2023-01')]), NOW)).toBe(4)
  })
  it('sums gaps separately', () => {
    expect(yearsOf(resume([role('2010-01', '2012-01'), role('2020-01', '2022-01')]), NOW)).toBe(4)
  })
  it('is 0 with no dated roles', () => {
    expect(yearsOf(resume([]), NOW)).toBe(0)
  })
})

import { unsupportedFacts, looksGerman } from '@/lib/text-facts'

describe('German text in the fact guard', () => {
  const master = 'Gesundheits- und Krankenpflegerin, 6 Jahre Berufserfahrung auf Intensiv- und Intermediate-Care-Stationen. Pflege beatmeter Patienten, Anleitung von Auszubildenden.'
  const rewrite = 'Gesundheits- und Krankenpflegerin mit 6 Jahren Erfahrung auf Intensivstationen. Pflege und Beatmung von Patienten, Anleitung von Auszubildenden.'
  it('detects German', () => {
    expect(looksGerman(rewrite + ' Sie arbeitet mit dem Team und der Leitung.')).toBe(true)
    expect(looksGerman('Registered nurse with seven years in critical care, charge nurse on nights.')).toBe(false)
  })
  it('does not read German nouns as names', () => {
    expect(unsupportedFacts(rewrite + ' Sie arbeitet mit dem Team und der Leitung zusammen.', master).terms).not.toContain('Erfahrung')
  })
  it('still flags a real new name in German text', () => {
    expect(unsupportedFacts('Sie arbeitet mit dem Team und der Leitung auf der Intensivstation im Klinikum Mayo.', master).terms).toContain('Mayo')
  })
  it('English names are untouched', () => {
    expect(unsupportedFacts('Led migration to Kubernetes for the platform team.', 'Led migration for the platform team.').terms).toContain('Kubernetes')
  })
})

import { saysRemote } from '@/lib/feed/adzuna'

describe('saysRemote', () => {
  it('reads a Workday form field "Remote Type On-site" as not remote', () => {
    expect(saysRemote('CT Technologist Work Location 2000 Ogden Ave Aurora, IL Standard Remote Type On-site Work Shift Evening')).toBe(false)
    expect(saysRemote('Remote: No. Bedside role.')).toBe(false)
  })
  it('still sees real remote jobs', () => {
    expect(saysRemote('Customer Success Manager (Remote)')).toBe(true)
    expect(saysRemote('This is a fully remote position. Remote Type Remote')).toBe(true)
  })
})

import { newNames } from '@/lib/fact-guard'
import { germanPhraseSupported } from '@/lib/text-facts'

describe('German in the tailor fact guard', () => {
  const master = 'Gesundheits- und Krankenpflegerin (staatlich examiniert), 6 Jahre Berufserfahrung auf Intensiv- und Intermediate-Care-Stationen. Pflege beatmeter Patienten, Anleitung von Auszubildenden.'
  const summary = 'Staatlich examinierte Gesundheits- und Krankenpflegerin mit 6 Jahren Berufserfahrung auf Intensivstationen. Erfahrung in Beatmung und Anleitung von Auszubildenden und Pflege.'
  it('does not flag German nouns whose stem is in the resume', () => {
    expect(newNames(summary, master)).toEqual([])
  })
  it('still flags a new proper name', () => {
    expect(newNames(summary + ' Zuletzt am Klinikum Mayo tätig.', master)).toContain('Mayo')
  })
  it('keeps a German skill the resume supports', () => {
    expect(germanPhraseSupported('Anleitung von Auszubildenden', master)).toBe(true)
    expect(germanPhraseSupported('Notaufnahme', master)).toBe(false)
  })
  it('English is unchanged', () => {
    expect(newNames('Led the migration to Kubernetes for the team.', 'Led the migration for the team.')).toContain('Kubernetes')
  })
})

import { capThin, isThinAd, THIN_AD_CAP } from '@/lib/feed/match-reasons'

describe('thin ads', () => {
  it('treats search-engine previews and stubs as thin', () => {
    expect(isThinAd('x'.repeat(2000), 'adzuna')).toBe(true)
    expect(isThinAd('x'.repeat(500), 'greenhouse')).toBe(true)
    expect(isThinAd('x'.repeat(1500), 'greenhouse')).toBe(false)
    expect(isThinAd(null, null)).toBe(true)
  })
  it('never lets a stub reach Strong', () => {
    expect(capThin(97, true)).toBe(THIN_AD_CAP)
    expect(THIN_AD_CAP).toBeLessThan(80)
    expect(capThin(60, true)).toBe(60)
    expect(capThin(97, false)).toBe(97)
  })
})

import { bandMismatch, bandsOf } from '@/lib/feed/grade-bands'
import { levelOfTitle } from '@/lib/feed/fitting-shared'
import { matchWhy } from '@/lib/feed/match-reasons'

describe('grade bands', () => {
  it('reads bands from titles', () => {
    expect([...bandsOf('High School Math Teacher')]).toEqual(['high'])
    expect([...bandsOf('Middle School - Instructional Coach')]).toEqual(['middle'])
    expect([...bandsOf('Secondary Math Teacher')].sort()).toEqual(['high', 'middle'])
    expect(bandsOf('K-12 Math Teacher').size).toBe(0)
    expect(bandsOf('Math Teacher').size).toBe(0)
  })
  it('flags another band only when both name one', () => {
    expect(bandMismatch('Elementary School Math Teacher (Remote)', ['High School Math Teacher', 'Math Teacher'])).toBe(true)
    expect(bandMismatch('Middle School Math Teacher', ['High School Math Teacher'])).toBe(true)
    expect(bandMismatch('High School Math Teacher with ESL Endorsement', ['High School Math Teacher'])).toBe(false)
    expect(bandMismatch('Math Teacher', ['High School Math Teacher'])).toBe(false)
    expect(bandMismatch('Elementary Teacher', ['Math Teacher'])).toBe(false)
  })
  it('shows as a different title in the match reasons', () => {
    const m = { present: [], related: [], missing: [] }
    expect(matchWhy('Elementary School Math Teacher', m, ['High School Math Teacher'], 8).title.fit).toBe('different')
    expect(matchWhy('High School Math Teacher', m, ['High School Math Teacher'], 8).title.fit).toBe('close')
  })
})

describe('levels: associates and manager step-ups', () => {
  it('a sales associate is entry level, an associate attorney is not', () => {
    expect(levelOfTitle('Sales Associate')).toBe('junior')
    expect(levelOfTitle('Customer Service Associate')).toBe('junior')
    expect(levelOfTitle('Associate Attorney')).toBeNull()
  })
  it('a Senior-only pick sees a manager job as a step up, a Manager or Staff pick does not', () => {
    const m = { present: [], related: [], missing: [] }
    expect(matchWhy('Senior Manager, Technical Accounting', m, ['Senior Accountant'], 8, ['senior']).level.fits).toBe(false)
    expect(matchWhy('Senior Manager, Technical Accounting', m, ['Senior Accountant'], 8, ['senior', 'staff']).level.fits).toBe(true)
    expect(matchWhy('Accounting Manager', m, ['Accounting Manager'], 8, ['manager']).level.fits).toBe(true)
  })
})

import { subjectMismatch } from '@/lib/feed/grade-bands'

describe('teaching subjects', () => {
  it('flags another subject, keeps same or unnamed', () => {
    expect(subjectMismatch('English Teacher', ['High School Math Teacher', 'AP Statistics Teacher'])).toBe(true)
    expect(subjectMismatch('Algebra Teacher', ['High School Math Teacher'])).toBe(false)
    expect(subjectMismatch('Teacher', ['Math Teacher'])).toBe(false)
    expect(subjectMismatch('Math Teacher', ['Teacher'])).toBe(false)
    expect(subjectMismatch('Art Director', ['Math Teacher'])).toBe(false)
    expect(subjectMismatch('Spanish Teacher', ['Math Teacher', 'Spanish Teacher'])).toBe(false)
  })
})
