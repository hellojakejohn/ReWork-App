import { describe, expect, it } from 'vitest'
import { nudgeStage } from '@/lib/email/nudge'
import { nudgeEmail } from '@/lib/email/templates'

const now = new Date('2026-12-09T13:00:00Z')
const h = (n: number) => new Date(now.getTime() - n * 3_600_000)
const base = { hasResume: false, tailors: 0, nudged: false, lastActiveAt: null as Date | null, createdAt: h(30) }
const footer = { siteUrl: 'https://rework.careers', unsubscribeUrl: 'https://rework.careers/u', settingsUrl: '', mailingAddress: 'x', why: 'why' }

describe('nudgeStage', () => {
  it('no resume after a day -> upload', () => expect(nudgeStage(base, now)).toBe('upload'))
  it('resume, no tailor -> tailor', () => expect(nudgeStage({ ...base, hasResume: true }, now)).toBe('tailor'))
  it('never after a tailor', () => expect(nudgeStage({ ...base, hasResume: true, tailors: 1 }, now)).toBeNull())
  it('only once', () => expect(nudgeStage({ ...base, nudged: true }, now)).toBeNull())
  it('not in the first 20 hours or after 7 days', () => {
    expect(nudgeStage({ ...base, createdAt: h(10) }, now)).toBeNull()
    expect(nudgeStage({ ...base, createdAt: h(24 * 8) }, now)).toBeNull()
  })
  it('resume, no own tailor, free auto-tailored resume done -> ready', () => {
    expect(nudgeStage({ ...base, hasResume: true, giftReady: true }, now)).toBe('ready')
    expect(nudgeStage({ ...base, hasResume: true, giftReady: false }, now)).toBe('tailor')
  })
  it('a gift without a resume row still asks for the resume; their own tailor ends it', () => {
    expect(nudgeStage({ ...base, giftReady: true }, now)).toBe('upload')
    expect(nudgeStage({ ...base, hasResume: true, tailors: 1, giftReady: true }, now)).toBeNull()
  })
  it('not while they are active', () => expect(nudgeStage({ ...base, lastActiveAt: h(2) }, now)).toBeNull())
})

describe('nudgeEmail', () => {
  it('names the top match and links to it, no em-dashes', () => {
    const e = nudgeEmail({ firstName: 'Ana', stage: 'tailor', ctaUrl: 'https://rework.careers/dashboard?match=m1', freeTailors: 3, top: { title: 'Data Analyst', company: 'Acme', score: 62 } }, footer)
    expect(e.subject).toBe('Your best match: Data Analyst at Acme')
    expect(e.html).toContain('match=m1')
    expect(e.text).toContain('62%')
    expect(e.html + e.text).not.toMatch(/\u2014/)
  })
  it('ready copy links to their tailored resume and does not ask them to tailor', () => {
    const url = 'https://rework.careers/dashboard?application=a1&utm_source=email&utm_medium=nudge'
    const e = nudgeEmail({ firstName: 'Ana', stage: 'ready', ctaUrl: url, freeTailors: 3, top: { title: 'Data Analyst', company: 'Acme', score: 0 } }, footer)
    expect(e.subject).toBe('Your tailored resume for Data Analyst at Acme is ready')
    expect(e.html).toContain('application=a1')
    expect(e.text).toContain('See my tailored resume')
    expect(e.text).toContain('did not use one of your free tailors')
    expect(e.text).not.toContain('Tailor for this job')
    expect(e.html + e.text).not.toMatch(/\u2014/)
  })
  it('upload copy asks for the resume', () => {
    const e = nudgeEmail({ firstName: null, stage: 'upload', ctaUrl: 'https://rework.careers/dashboard', freeTailors: 3 }, footer)
    expect(e.html).toContain('Add my resume')
    expect(e.text).toContain('Unsubscribe')
  })
})
