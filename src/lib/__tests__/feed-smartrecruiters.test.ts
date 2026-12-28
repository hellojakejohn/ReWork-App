import { describe, expect, it } from 'vitest'
import { parseSmartRecruitersList, pullSmartRecruiters } from '@/lib/feed/smartrecruiters'
import { matchAtsUrl } from '@/lib/job-resolve/ats'

/* eslint-disable @typescript-eslint/no-explicit-any */
const b = { id: 'Equinox', company: 'Equinox' }
const post = (id: string, over: any = {}) => ({ id, name: 'Front Desk Associate', company: { name: 'Equinox' }, releasedDate: '2026-11-10T00:00:00Z', location: { city: 'Woodbury', region: 'MN', country: 'us', remote: false }, ...over })

describe('SmartRecruiters', () => {
  it('reads title, place and a link the resolver can open', () => {
    const [j] = parseSmartRecruitersList(b, { content: [post('744000161589749')] })
    expect(j).toMatchObject({ key: 'smartrecruiters:Equinox:744000161589749', board: 'smartrecruiters:Equinox', source: 'smartrecruiters', title: 'Front Desk Associate', location: 'Woodbury, MN', description: '' })
    expect(matchAtsUrl(j.url)?.ats).toBe('smartrecruiters')
    const [r] = parseSmartRecruitersList(b, { content: [post('745', { location: { remote: true } })] })
    expect(r.location).toBe('Remote')
  })

  it('adds the country outside the US so the region check can place it', () => {
    const [de] = parseSmartRecruitersList(b, { content: [post('1', { location: { city: 'Stuttgart', region: 'BW', country: 'de' } })] })
    expect(de.location).toBe('Stuttgart, BW, Germany')
    const [ng] = parseSmartRecruitersList(b, { content: [post('2', { location: { city: 'Lagos', region: 'Lagos', country: 'ng' } })] })
    expect(ng.location).toBe('Lagos, Lagos, Nigeria')
    const [it2] = parseSmartRecruitersList(b, { content: [post('3', { location: { city: 'Milan', region: 'Italy', country: 'it' } })] })
    expect(it2.location).toBe('Milan, Italy')
  })

  it('asks for US postings only where the board says so', async () => {
    const urls: string[] = []
    const fetchFn = (async (u: string) => (urls.push(u), new Response(JSON.stringify({ totalFound: 1, content: [post('x')] })))) as never
    const db: any = { job: { findMany: async () => [], createMany: async ({ data }: any) => ({ count: data.length }), updateMany: async () => ({ count: 0 }) } }
    await pullSmartRecruiters(db, b, { fetchFn })
    await pullSmartRecruiters(db, { ...b, usOnly: true }, { fetchFn })
    expect(urls[0]).not.toContain('country=us')
    expect(urls[1]).toContain('country=us')
  })

  it('reads every page and closes gone jobs only after a full read', async () => {
    const pages = [{ totalFound: 150, content: Array.from({ length: 100 }, (_, i) => post(`a${i}`)) }, { totalFound: 150, content: Array.from({ length: 50 }, (_, i) => post(`b${i}`)) }]
    let call = 0
    const fetchFn = (async () => new Response(JSON.stringify(pages[call++]))) as never
    const rows: any[] = []
    const db: any = { job: { findMany: async () => [{ id: 'smartrecruiters:Equinox:old', closedAt: null }], createMany: async ({ data }: any) => { rows.push(...data); return { count: data.length } }, updateMany: async ({ data }: any) => ({ count: data.closedAt ? 1 : 0 }) } }
    const r = await pullSmartRecruiters(db, b, { fetchFn })
    expect(call).toBe(2)
    expect(r).toMatchObject({ listed: 150, added: 150, closed: 1 })
    expect(rows[0]).toMatchObject({ usState: 'MN', description: '' })
  })

  it("doesn't close anything when only the newest 6,000 of a bigger list were read", async () => {
    const fetchFn = (async () => new Response(JSON.stringify({ totalFound: 25000, content: Array.from({ length: 100 }, (_, i) => post(`p${Math.random()}${i}`)) }))) as never
    const db: any = { job: { findMany: async () => [], createMany: async ({ data }: any) => ({ count: data.length }), updateMany: async ({ data }: any) => ({ count: data.closedAt ? 99 : 0 }) } }
    const r = await pullSmartRecruiters(db, b, { fetchFn })
    expect(r).toMatchObject({ listed: 6000, closed: 0 })
  })

  it('keeps a small varied sample of a huge board and closes the rest', async () => {
    const content = [...Array.from({ length: 30 }, (_, i) => post(`d${i}`, { name: 'Delivery Driver' })), ...Array.from({ length: 3 }, (_, i) => post(`m${i}`, { name: 'Store Manager' }))]
    const urls: string[] = []
    const fetchFn = (async (u: string) => (urls.length === 0 ? (urls.push(u), new Response(JSON.stringify({ totalFound: 25000, content }))) : (urls.push(u), new Response(JSON.stringify({ totalFound: 25000, content: [post('x9', { name: 'Store Manager' })] }))))) as never
    const created: any[] = []
    const closedIds: string[] = []
    const db: any = {
      job: {
        findMany: async () => [{ id: 'smartrecruiters:Dominos:old', closedAt: null }],
        createMany: async ({ data }: any) => (created.push(...data), { count: data.length }),
        updateMany: async ({ where, data }: any) => (data.closedAt && closedIds.push(...(where.id?.in ?? [])), { count: 1 }),
      },
    }
    await pullSmartRecruiters(db, { id: 'Dominos', company: "Domino's", usOnly: true, sample: { pages: 2, perRole: 5 } }, { fetchFn })
    expect(urls).toHaveLength(2)
    expect(created).toHaveLength(9)
    expect(closedIds).toContain('smartrecruiters:Dominos:old')
  })
})
