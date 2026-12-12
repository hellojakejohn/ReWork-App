import { describe, expect, it } from 'vitest'
import { parseWorkable, pullAllWorkable } from '@/lib/feed/workable'
import { matchAtsUrl } from '@/lib/job-resolve/ats'
import { locationCountry } from '@/lib/feed/prefilter'
import { abroadFit } from '@/lib/feed/region'

/* eslint-disable @typescript-eslint/no-explicit-any */
const b = { account: 'renmoney', company: 'Renmoney' }
const job = (code: string, over: any = {}) => ({ title: 'Relationship Officer', shortcode: code, city: 'Lagos', state: 'Lagos', country: 'Nigeria', telecommuting: false, published_on: '2026-12-08', ...over })

describe('Workable', () => {
  it('reads title, place and a job link the resolver can open', () => {
    const [j] = parseWorkable(b, { name: 'Renmoney MFB', jobs: [job('ABC123')] })
    expect(j).toMatchObject({ key: 'workable:renmoney:ABC123', board: 'workable:renmoney', source: 'workable', company: 'Renmoney MFB', location: 'Lagos, Nigeria', description: '' })
    expect(matchAtsUrl(j.url)?.ats).toBe('workable')
    expect(locationCountry(j.location)).toBe('other')
    expect(abroadFit({ location: j.location, remote: false }, 'ng', 'both')).toBe('sure')
  })

  it('reads remote jobs and the locations list', () => {
    const [r] = parseWorkable(b, { jobs: [job('R1', { city: '', state: '', country: '', telecommuting: true })] })
    expect(r.location).toBe('Remote')
    const [l] = parseWorkable(b, { jobs: [job('L1', { city: '', state: '', country: '', locations: [{ city: 'Riyadh', region: 'Riyadh Province', country: 'SA', country_name: 'Saudi Arabia' }] })] })
    expect(l.location).toBe('Riyadh, Riyadh Province, Saudi Arabia')
    expect(parseWorkable(b, { jobs: [{ title: 'No code' }] })).toHaveLength(0)
  })

  it('logs a failing account and keeps going', async () => {
    let call = 0
    const fetchFn = (async () => (call++ === 0 ? new Response('no', { status: 429 }) : new Response(JSON.stringify({ jobs: [job('A')] })))) as never
    const db: any = { job: { findMany: async () => [], createMany: async ({ data }: any) => ({ count: data.length }), updateMany: async () => ({ count: 0 }) } }
    const sum = await pullAllWorkable(db, { fetchFn, boards: [b, { account: 'fairmoney', company: 'FairMoney' }], gapMs: 0 })
    expect(sum).toMatchObject({ ok: 1, listed: 1, failed: ['workable:renmoney: HTTP 429'] })
  })
})
