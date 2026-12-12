import { describe, expect, it } from 'vitest'
import { deadBoards, discoveredBoards, recordBoardFailures } from '@/lib/feed/board-health'
import { countJobs, discoverBoards, slugGuesses } from '@/lib/feed/discover'
import { boardsFor } from '@/lib/feed/pull'

/* eslint-disable @typescript-eslint/no-explicit-any */
const day = (d: string) => new Date(`2026-12-${d}T12:30:00Z`)

describe('board health', () => {
  it('records one failure per board with its reason', async () => {
    const rows: any[] = []
    await recordBoardFailures({ event: { createMany: async ({ data }: any) => rows.push(...data) } } as any, ['greenhouse:udemy: HTTP 404', 'ashby:x: timeout'])
    expect(rows.map((r) => r.props)).toEqual([{ board: 'greenhouse:udemy', why: 'HTTP 404' }, { board: 'ashby:x', why: 'timeout' }])
  })

  it('skips a board that failed on 7 different days, except on Sundays', async () => {
    const fails = ['04', '05', '06', '07', '08', '09', '10'].map((d) => ({ props: { board: 'greenhouse:dead' }, createdAt: day(d) }))
    fails.push({ props: { board: 'greenhouse:flaky' }, createdAt: day('10') })
    const db: any = { event: { findMany: async () => fails } }
    expect([...(await deadBoards(db, day('11')))]).toEqual(['greenhouse:dead'])
    expect((await deadBoards(db, day('13'))).size).toBe(0) // Dec 13 2026 is a Sunday
  })

  it('reads discovered boards once each, minus known ones and bad rows', async () => {
    const db: any = { event: { findMany: async () => [{ props: { ats: 'ashby', slug: 'new' } }, { props: { ats: 'ashby', slug: 'new' } }, { props: { ats: 'greenhouse', slug: 'stripe' } }, { props: { ats: 'workday', slug: 'x' } }] } }
    expect(await discoveredBoards(db, [{ ats: 'greenhouse', slug: 'stripe' }])).toEqual([{ ats: 'ashby', slug: 'new' }])
  })

  it('splits the board list into two stable halves', () => {
    const b = Array.from({ length: 5 }, (_, i) => ({ ats: 'lever' as const, slug: `s${i}` }))
    expect(boardsFor('a', b).map((x) => x.slug)).toEqual(['s0', 's1', 's2'])
    expect(boardsFor('b', b).map((x) => x.slug)).toEqual(['s3', 's4'])
  })
})

describe('board discovery', () => {
  it('guesses slugs from company names', () => {
    expect(slugGuesses('Acme Health, Inc.')).toEqual(['acmehealth', 'acme-health', 'acmehealthinc'])
    expect(slugGuesses('Zoë & Co')).toEqual(['zoe', 'zoeco'])
    expect(slugGuesses('X')).toEqual([])
  })

  it('counts listed jobs per ATS', () => {
    expect(countJobs('greenhouse', { jobs: [{}, {}] })).toBe(2)
    expect(countJobs('lever', [{}, {}, {}])).toBe(3)
    expect(countJobs('ashby', { jobs: [{}, { isListed: false }] })).toBe(1)
    expect(countJobs('lever', { jobs: [] })).toBe(0)
  })

  it('tries new names on each ATS, saves finds and guesses tried', async () => {
    const events: any[] = []
    const db: any = {
      event: {
        findMany: async ({ where }: any) => (where.name === 'board_probed' ? [{ props: { slug: 'oldtry' } }] : []),
        create: async ({ data }: any) => events.push(data),
        createMany: async ({ data }: any) => events.push(...data),
      },
      job: { groupBy: async () => [{ company: 'Oldtry', _count: { _all: 9 } }, { company: 'Stripe', _count: { _all: 5 } }, { company: 'Brand New Co', _count: { _all: 3 } }, { company: 'Company not listed', _count: { _all: 2 } }] },
    }
    const urls: string[] = []
    const fetchFn = (async (u: string) => {
      urls.push(u)
      if (u.includes('api.lever.co') && u.includes('brandnew')) return new Response(JSON.stringify([{}, {}, {}, {}]))
      return new Response('no', { status: 404 })
    }) as never
    const sum = await discoverBoards(db, { fetchFn, concurrency: 1 })
    expect(sum).toMatchObject({ names: 1, probed: 1, found: [{ board: 'lever:brandnew', jobs: 4 }] })
    expect(urls).toHaveLength(2) // greenhouse missed, lever hit, ashby never asked
    expect(events.find((e) => e.name === 'board_discovered')?.props).toMatchObject({ ats: 'lever', slug: 'brandnew' })
    expect(events.find((e) => e.name === 'board_probed')?.props).toEqual({ slug: 'brandnew' })
  })
})
