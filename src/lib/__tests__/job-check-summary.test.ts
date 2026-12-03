import { describe, expect, it } from 'vitest'
import { checkSummary, UNVERIFIED_FLAG } from '@/lib/job-check-summary'

const clean = { scam: [], ghost: [], board: null }

describe('checkSummary', () => {
  it('a clean link keeps the real-opening headline and no flag', () => {
    expect(checkSummary({ ...clean, fromLink: true })).toEqual({ title: 'Nothing stood out. Looks like a real opening.', tone: 'good', flag: null })
  })

  it('clean pasted text says no red flags in the text and flags the listing as unverified', () => {
    expect(checkSummary({ ...clean, fromLink: false })).toEqual({ title: 'No red flags in the text.', tone: 'good', flag: UNVERIFIED_FLAG })
  })

  it('pasted text with scam signs keeps the scam headline and still flags it unverified', () => {
    const s = checkSummary({ ...clean, scam: [{}], fromLink: false })
    expect(s.tone).toBe('bad')
    expect(s.title).toMatch(/scam sign/)
    expect(s.flag).toBe(UNVERIFIED_FLAG)
  })

  it('a link with ghost signs has no flag', () => {
    expect(checkSummary({ ...clean, ghost: [{}], fromLink: true }).flag).toBeNull()
  })
})
