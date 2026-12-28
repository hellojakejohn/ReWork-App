import { describe, expect, it } from 'vitest'
import { certifiedMismatch, specialtiesOf, specialtyMismatch } from '@/lib/feed/specialties'
import { conflicts, inHealth, sameFamily } from '@/lib/feed/title-families'

describe('specialties', () => {
  it('reads units out of titles', () => {
    expect([...specialtiesOf('Registered Nurse - Labor & Delivery')]).toContain('womens')
    expect([...specialtiesOf('Staff Nurse - Intensive Care Unit')]).toContain('icu')
    expect([...specialtiesOf('Registered Nurse - Outpatient Clinic')]).toContain('ambulatory')
    // "clinical" is not "clinic"; "Edward" is not ED
    expect(specialtiesOf('Clinical Nurse').size).toBe(0)
    expect(specialtiesOf('Registered Nurse Edward Jones').size).toBe(0)
  })
  it('only separates different units, and only for health care titles', () => {
    expect(specialtyMismatch('Registered Nurse - Labor and Delivery', 'ICU Registered Nurse')).toBe(true)
    expect(specialtyMismatch('RN, Critical Care', 'ICU Registered Nurse')).toBe(false)
    expect(specialtyMismatch('Registered Nurse', 'ICU Registered Nurse')).toBe(false)
    expect(specialtyMismatch('Registered Nurse - ICU', 'Registered Nurse')).toBe(false)
    expect(specialtyMismatch('Event Coordinator ED', 'ICU Registered Nurse')).toBe(false)
  })
  it('keeps an NP out of another certification unless they asked for it', () => {
    expect(certifiedMismatch('Psychiatric Mental Health Nurse Practitioner', ['Family Nurse Practitioner'])).toBe(true)
    expect(certifiedMismatch('Psychiatric Nurse Practitioner', ['Nurse Practitioner', 'PMHNP'])).toBe(false)
    expect(certifiedMismatch('Nurse Practitioner - Urgent Care', ['Family Nurse Practitioner'])).toBe(false)
    expect(certifiedMismatch('Registered Nurse - Psychiatric', ['Family Nurse Practitioner'])).toBe(false)
  })
})

describe('health care title families', () => {
  it('keeps licenses apart', () => {
    expect(conflicts('Licensed Practical Nurse', 'Registered Nurse')).toBe(true)
    expect(conflicts('Registered Nurse', 'Licensed Vocational Nurse')).toBe(true)
    expect(conflicts('Nurse Practitioner', 'Registered Nurse')).toBe(true)
    expect(conflicts('Physician Assistant', 'Nurse Practitioner')).toBe(true)
    expect(conflicts('Dental Assistant', 'Dental Hygienist')).toBe(true)
    expect(conflicts('Medical Biller', 'Medical Coder')).toBe(true)
    expect(conflicts('Nurse Manager', 'Staff Nurse')).toBe(true)
    expect(conflicts('Physical Therapist Assistant', 'Physical Therapist')).toBe(true)
  })
  it('joins the same job in other words', () => {
    expect(sameFamily('LPN/LVN Home Health', 'Licensed Practical Nurse')).toBe(true)
    expect(sameFamily('Firefighter/Paramedic', 'EMT')).toBe(true)
    expect(sameFamily('APRN - Family Medicine', 'Family Nurse Practitioner')).toBe(true)
    expect(sameFamily('Critical Care Nurse', 'Registered Nurse')).toBe(true)
    expect(sameFamily('Medical Coding Specialist', 'Certified Professional Coder')).toBe(true)
  })
  it('does not turn other fields into health care', () => {
    expect(inHealth('Customer Care Assistant')).toBe(false)
    expect(inHealth('Nurse Recruiter')).toBe(false)
    expect(inHealth('Software Engineer, Healthcare Platform')).toBe(false)
    expect(inHealth('Physician Recruiter')).toBe(false)
  })
})
