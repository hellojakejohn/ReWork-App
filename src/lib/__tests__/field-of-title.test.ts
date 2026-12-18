import { describe, expect, it } from 'vitest'
import { fieldOfTitle } from '@/lib/field-of-title'

describe('fieldOfTitle', () => {
  it('sorts common titles', () => {
    expect(fieldOfTitle('Registered Nurse')).toBe('Healthcare')
    expect(fieldOfTitle('Software Engineer')).toBe('Tech')
    expect(fieldOfTitle('Account Executive')).toBe('Sales and marketing')
    expect(fieldOfTitle('Staff Accountant')).toBe('Finance and admin')
    expect(fieldOfTitle('Store Manager')).toBe('Retail, food and trades')
    expect(fieldOfTitle('Sommelier')).toBe('Other')
    expect(fieldOfTitle('')).toBe('Other')
    expect(fieldOfTitle(null)).toBe('Other')
  })
  it('puts clinical data roles in healthcare', () => {
    expect(fieldOfTitle('Clinical Data Analyst')).toBe('Healthcare')
  })
})
