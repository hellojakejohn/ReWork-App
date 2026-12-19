import { describe, expect, it } from 'vitest'
import { agoShort, sortRacks, ticketNumbers, wornLog } from '../shop-floor'

const base = { company: 'Acme', jobTitle: 'Dev', appliedAt: null, fitAfter: 80, statusUpdatedAt: '2026-12-10T00:00:00Z' }
const app = (id: string, createdAt: string, status: 'DRAFT' | 'OPTIMIZED' | 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'REJECTED', tailored = status !== 'DRAFT', statusUpdatedAt = base.statusUpdatedAt) =>
  ({ ...base, id, createdAt, status, tailored, statusUpdatedAt }) as Parameters<typeof sortRacks>[0][number]

describe('shop floor', () => {
  it('numbers tickets oldest first', () => {
    const m = ticketNumbers([{ id: 'b', createdAt: '2026-12-02T00:00:00Z' }, { id: 'a', createdAt: '2026-12-01T00:00:00Z' }])
    expect(m.get('a')).toBe('No. 0001')
    expect(m.get('b')).toBe('No. 0002')
  })
  it('sorts racks: drafts work, finished pickup, sent worn, rejected dropped', () => {
    const r = sortRacks([app('d', '2026-12-01T00:00:00Z', 'DRAFT'), app('o', '2026-12-02T00:00:00Z', 'OPTIMIZED'), app('p', '2026-12-03T00:00:00Z', 'APPLIED'), app('r', '2026-12-04T00:00:00Z', 'REJECTED')])
    expect(r.work.map((a) => a.id)).toEqual(['d'])
    expect(r.pickup.map((a) => a.id)).toEqual(['o'])
    expect(r.worn.map((a) => a.id)).toEqual(['p'])
  })
  it('logs the newest moves first and skips saved', () => {
    const rows = wornLog([app('s', '2026-12-01T00:00:00Z', 'OPTIMIZED'), app('a', '2026-12-01T00:00:00Z', 'APPLIED', true, '2026-12-05T00:00:00Z'), app('i', '2026-12-01T00:00:00Z', 'INTERVIEW', true, '2026-12-08T00:00:00Z')])
    expect(rows.map((r) => r.id)).toEqual(['i', 'a'])
    expect(rows[0].label).toBe('Interview')
  })
  it('says how long ago', () => {
    const now = new Date('2026-12-19T12:00:00Z')
    expect(agoShort('2026-12-19T01:00:00Z', now)).toBe('today')
    expect(agoShort('2026-12-18T01:00:00Z', now)).toBe('yesterday')
    expect(agoShort('2026-12-14T01:00:00Z', now)).toBe('5 days ago')
    expect(agoShort('2026-11-19T01:00:00Z', now)).toBe('4 weeks ago')
  })
})

describe('pickupNote', () => {
  it('pins win, then downloaded, then ready', async () => {
    const { pickupNote } = await import('@/lib/shop-floor')
    expect(pickupNote({ fitAfter: 82, toReview: 3 })).toBe('3 changes to review')
    expect(pickupNote({ fitAfter: 82, toReview: 1 })).toBe('1 change to review')
    expect(pickupNote({ fitAfter: 82, downloaded: true })).toBe('82% fit \u00b7 downloaded')
    expect(pickupNote({ fitAfter: 82 })).toBe('82% fit \u00b7 ready')
    expect(pickupNote({ fitAfter: null })).toBe('ready')
  })
})
