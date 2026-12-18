import { describe, expect, it } from 'vitest'
import { groupQueue } from '@/lib/admin-queue'

const item = (id: string, userId: string | null, createdAt: string, approved = false) => ({ id, userId, approved, createdAt })
const people = { a: { label: 'Ann', isAdmin: false }, j: { label: 'Jake', isAdmin: true } }

describe('groupQueue', () => {
  it('groups pending items by person, splitting testimonials from before/afters', () => {
    const g = groupQueue([item('t1', 'a', '2026-12-01'), item('t2', 'j', '2026-12-05')], [item('s1', 'a', '2026-12-02'), item('s2', 'a', '2026-12-03')], people)
    expect(g.map((x) => x.person.label)).toEqual(['Jake', 'Ann']) // newest activity first
    const ann = g.find((x) => x.key === 'a')!
    expect(ann.testimonials.map((i) => i.id)).toEqual(['t1'])
    expect(ann.shares.map((i) => i.id)).toEqual(['s1', 's2'])
    expect(g[0].person.isAdmin).toBe(true)
  })
  it('leaves live items out and handles people it cannot find', () => {
    const g = groupQueue([item('t1', 'a', '2026-12-01', true)], [item('s1', null, '2026-12-02')], people)
    expect(g).toHaveLength(1)
    expect(g[0].person.label).toBe('Unknown person')
  })
})
