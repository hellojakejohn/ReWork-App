import { describe, expect, it } from 'vitest'
import { MIN_STATE_JOBS, stateBySlug, stateQualifies, stateSlug, statesForRole } from '@/lib/role-pages'

const jobs = (state: string, n: number, employers: number) =>
  Array.from({ length: n }, (_, i) => ({ usState: state, company: `Co ${i % employers}` }))

describe('role x state pages', () => {
  it('round-trips state slugs, DC included', () => {
    expect(stateSlug('MN')).toBe('minnesota')
    expect(stateSlug('NY')).toBe('new-york')
    expect(stateSlug('DC')).toBe('washington-dc')
    expect(stateBySlug('new-york')).toEqual({ code: 'NY', name: 'New York' })
    expect(stateBySlug('washington-dc')).toEqual({ code: 'DC', name: 'Washington DC' })
    expect(stateBySlug('narnia')).toBeNull()
    expect(stateSlug('XX')).toBeNull()
  })

  it('needs enough jobs and enough employers', () => {
    const out = statesForRole([
      ...jobs('MN', MIN_STATE_JOBS, 3), // qualifies
      ...jobs('TX', 50, 1), // one employer: thin
      ...jobs('CA', MIN_STATE_JOBS - 1, 5), // too few
      ...jobs('NY', 30, 4),
      { usState: null, company: 'x' },
    ])
    expect(out.map((s) => s.code)).toEqual(['NY', 'MN'])
    expect(out[0]).toEqual({ code: 'NY', slug: 'new-york', name: 'New York', count: 30 })
  })
})

describe('stateQualifies', () => {
  it('turns down a state that is mostly one employer', () => {
    const one = [...Array(79).fill("Domino's"), 'Wells Fargo', 'Wells Fargo', 'U.S. Bank']
    expect(stateQualifies(one)).toBe(false)
  })
  it('takes a mixed market', () => {
    expect(stateQualifies([...Array(7).fill('A'), 'B', 'B', 'C', 'D'])).toBe(true)
  })
  it('counts names case and space blind', () => {
    expect(stateQualifies([...Array(10).fill('Acme'), ' acme ', 'ACME', 'B'])).toBe(false)
  })
})
