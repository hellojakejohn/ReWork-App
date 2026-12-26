import { describe, expect, it } from 'vitest'
import { monthlyResetNote, nextMonthlyReset } from '@/lib/quota-reset'

describe('monthly reset note', () => {
  it('points at the 1st of the next UTC month', () => {
    expect(nextMonthlyReset(new Date('2026-12-26T17:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(monthlyResetNote(new Date('2026-12-26T17:00:00Z'))).toBe('Resets Jan 1.')
    expect(monthlyResetNote(new Date('2027-02-10T05:00:00Z'))).toBe('Resets Mar 1.')
  })
  it('does not slip a day in a US timezone (UTC formatting)', () => {
    expect(monthlyResetNote(new Date('2026-12-31T23:59:00Z'))).toBe('Resets Jan 1.')
  })
})
