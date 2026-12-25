import { describe, expect, it } from 'vitest'
import { peekNotes, peekResume } from '../resume-peek'

const RESUME = `Jane Doe
jane@example.com | (612) 555-0142 | linkedin.com/in/jane
SUMMARY
Operations lead.
EXPERIENCE
Acme Corp, Operations Manager
• Managed a team of 12 across two shifts
• Cut waste by 18% in one year
• Ran weekly vendor calls
EDUCATION
BS, Business
SKILLS
Excel, scheduling`

describe('peekResume', () => {
  it('counts bullets, numbers and sections from plain text', () => {
    const p = peekResume(RESUME)
    expect(p.bullets).toBe(3)
    expect(p.bulletsWithNumbers).toBe(2)
    expect(p.sections).toEqual(['Summary', 'Experience', 'Education', 'Skills'])
    expect(p.hasEmail && p.hasPhone && p.hasLink).toBe(true)
  })
  it('says nothing about bullets when there are too few to judge', () => {
    const notes = peekNotes(peekResume(RESUME))
    expect(notes.some((n) => n.includes('bullets'))).toBe(false)
  })
  it('flags a resume with no numbers and no email', () => {
    const text = ['Experience', ...Array.from({ length: 5 }, (_, i) => `• Did task number-free thing ${'x'.repeat(i)}`)].join('\n').replace(/\d/g, '')
    const notes = peekNotes(peekResume(text))
    expect(notes.join(' ')).toMatch(/None of your 5 bullets/)
    expect(notes.join(' ')).toMatch(/No email/)
  })
})
