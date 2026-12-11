import { describe, expect, it } from 'vitest'
import { buildShareExample, leaks, collectLiterals, scrubText, type ShareSource } from '@/lib/share-example'
import type { ParsedResume } from '@/types/parsed-resume'

const resume = {
  contact: { fullName: 'Jennifer B. Irani', headline: '', email: 'jen.irani@gmail.com', phone: '(651) 555-0142', location: 'Saint Paul, MN', links: [{ label: 'LinkedIn', url: 'https://linkedin.com/in/jenirani' }] },
  summary: '',
  skills: [],
  experience: [{ id: 'a', title: 'Ops Manager', company: 'Acme Robotics, Inc.', location: 'Austin, TX', startDate: '', endDate: '', current: false, bullets: [] }],
  projects: [],
  education: [{ id: 'e', school: 'Hamline University', credential: '', field: '', startDate: '', endDate: '', details: [] }],
  certifications: [],
  extraSections: [],
} as ParsedResume

const source = (changes: ShareSource['changes']): ShareSource => ({ jobTitle: 'Marketing Ops at Globex', company: 'Globex', coverageBefore: 40, coverageAfter: 75, resumes: [resume], changes })

describe('share example scrubbing', () => {
  it('removes contact details, employers and schools from bullets', () => {
    const ex = buildShareExample(
      source([
        { id: '1', status: 'accepted', before: 'Ran ops at Acme Robotics for jen.irani@gmail.com, call 651-555-0142', after: 'Led Acme Robotics ops; Jennifer built a 30% faster flow, see linkedin.com/in/jenirani and Hamline University' },
      ]),
      { hideOrgs: true, extras: [], selectedIds: null }
    )
    const all = JSON.stringify(ex)
    for (const bad of ['Acme', 'Jennifer', 'Irani', 'gmail', '555', 'linkedin', 'Hamline', 'Globex']) expect(all).not.toContain(bad)
    expect(ex.changes[0].after).toContain('30% faster')
    expect(ex.jobTitle).toBe('Marketing Ops at [Company]')
  })
  it('keeps employers when hideOrgs is off but still hides the person', () => {
    const ex = buildShareExample(source([{ id: '1', status: 'accepted', before: 'Jennifer worked at Acme Robotics', after: 'x at Acme Robotics' }]), { hideOrgs: false, extras: [], selectedIds: null })
    expect(ex.changes[0].before).toBe('[Name] worked at Acme Robotics')
  })
  it('honors extras, selection and reverted bullets', () => {
    const ex = buildShareExample(
      source([
        { id: '1', status: 'accepted', before: 'Served Project Falcon clients', after: 'Delivered Project Falcon' },
        { id: '2', status: 'reverted', before: 'a b', after: 'c d' },
        { id: '3', status: 'accepted', before: 'e f', after: 'g h' },
      ]),
      { hideOrgs: true, extras: ['Project Falcon'], selectedIds: ['1', '2'] }
    )
    expect(ex.changes.map((c) => c.id)).toEqual(['1'])
    expect(ex.changes[0].after).toBe('Delivered [hidden]')
  })
  it('flags leaks and scrubs addresses and handles', () => {
    const lits = collectLiterals(source([]), true, [])
    expect(leaks('mail me at a@b.co', lits)).toBe(true)
    expect(leaks('grew revenue 40% in 2023', lits)).toBe(false)
    expect(scrubText('Lives at 1234 Grand Ave, ping @jenny_i', lits)).toBe('Lives at [address], ping [handle]')
  })
})
