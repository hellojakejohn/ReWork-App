import { describe, expect, it, vi } from 'vitest'
import { MAYBE_PLACE, PRUNE_MIN, matchRank, placeFilter, runMatch, searchTitles, searchWorkday, workdayFailureLabel, workdayQueries } from '@/lib/feed/match'
import type { ParsedResume } from '@/types/parsed-resume'

import { fakeDb, type Row } from './fixtures/fake-feed-db'

const resume: ParsedResume = {
  contact: { fullName: 'Marcus Hill', headline: '', email: '', phone: '', location: 'Saint Paul, MN', links: [] },
  summary: 'Restaurant general manager',
  skills: [{ group: '', items: ['Excel', 'Scheduling', 'Vendor management', 'Inventory'] }],
  experience: [{ id: 'e1', title: 'General Manager', company: 'Riverside Grill', location: '', startDate: '2018-01', endDate: 'present', current: true, bullets: ['Ran weekly inventory and vendor ordering in Excel', 'Scheduled 28 staff'] }],
  projects: [],
  education: [],
  certifications: [],
  extraSections: [],
}
const prefs = { targetTitles: ['Operations Coordinator'], workplace: 'both' as const }
const text = 'Coordinate vendors, scheduling and inventory. Excel required. Track purchase orders and work orders. '.repeat(3)
const board = { company: 'Target', tenant: 'target', host: 'target.wd5.myworkdayjobs.com', site: 'careers' }

function fetchStub() {
  return vi.fn(async (url: string, init?: { method?: string }) => {
    if (init?.method === 'POST')
      return new Response(JSON.stringify({ jobPostings: [{ title: 'Operations Coordinator', externalPath: '/job/Minneapolis-MN/Operations-Coordinator_R1', locationsText: 'Minneapolis, MN', postedOn: 'Posted Today', bulletFields: ['R1'] }] }))
    if (url.includes('/wday/cxs/target/careers/job/')) return new Response(JSON.stringify({ jobPostingInfo: { title: 'Operations Coordinator', location: 'Minneapolis, MN', jobDescription: `<p>${text}</p>` } }))
    return new Response('{}', { status: 404 })
  }) as unknown as typeof fetch
}

describe('searchTitles and placeFilter', () => {
  it('searches their target, else their latest title', () => {
    expect(searchTitles(resume, prefs)).toEqual(['Operations Coordinator'])
    expect(searchTitles(resume, { targetTitles: [' '], workplace: 'both' })).toEqual(['General Manager'])
  })
  it('limits jobs to remote, near home, or both', () => {
    expect(placeFilter('remote', 'MN')).toMatchObject({ remote: true })
    expect(placeFilter('near', 'MN')).toMatchObject({ usState: 'MN' })
    expect(placeFilter('both', 'MN')).toMatchObject({ OR: [{ remote: true }, { usState: 'MN' }] })
    expect(placeFilter('both', null)).toMatchObject({ remote: true })
  })
})

describe('runMatch', () => {
  const base = [
    { id: 'gh:a:1', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Operations Coordinator', location: 'Remote - US', remote: true, description: text, url: 'u1' },
    { id: 'gh:a:2', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Senior Software Engineer', location: 'Remote - US', remote: true, description: 'Go and Kubernetes. '.repeat(10), url: 'u2' },
    { id: 'gh:a:3', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Operations Coordinator', location: 'Austin, TX', usState: 'TX', description: text, url: 'u3' },
    { id: 'gh:a:4', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Operations Associate', location: 'Berlin', country: 'other', description: text, url: 'u4' },
  ]
  const keywords = ['vendor management', 'scheduling', 'inventory', 'Excel', 'work orders', 'purchase orders']

  it('finds Workday jobs, fills their text, buys keywords once, and scores with the real match', async () => {
    const { db, job, matches, prefs: saved } = fakeDb(base)
    const extract = vi.fn(async () => keywords)
    const fetchFn = fetchStub()
    const run = await runMatch({ db, fetchFn, extract, workdayBoards: [board] }, { userId: 'u', resumeId: 'r', resume, prefs })

    expect(run.workdayJobs).toBe(1)
    expect(job.get('workday:target:R1')?.description).toContain('Coordinate vendors')
    expect(run).toMatchObject({ fetched: 1, extracted: 2, scored: 2 })
    // Only jobs in their area, with a related title: not the engineer, not Austin, not Berlin.
    expect([...matches.values()].map((m) => m.jobId).sort()).toEqual(['gh:a:1', 'workday:target:R1'])
    const m = matches.get('r|gh:a:1')!
    expect(m.score).toBeGreaterThan(40)
    expect(m.missing).toContain('work orders')
    expect(saved.get('r')?.matchedAt).toBeInstanceOf(Date)

    // Second run: keywords are on the jobs now, so no new model calls.
    const again = await runMatch({ db, fetchFn, extract, workdayBoards: [board] }, { userId: 'u', resumeId: 'r', resume, prefs })
    expect(again.extracted).toBe(0)
    expect(extract).toHaveBeenCalledTimes(2)
  })

  it('stops buying keywords when the budget says no, and keeps a dismissed match dismissed', async () => {
    const { db, matches } = fakeDb(base)
    const run = await runMatch({ db, fetchFn: fetchStub(), extract: vi.fn(async () => keywords), canSpend: () => false, workdayBoards: [board] }, { userId: 'u', resumeId: 'r', resume, prefs })
    expect(run).toMatchObject({ extracted: 0, scored: 0 })
    expect(run.skippedNoBudget).toBeGreaterThan(0)

    await runMatch({ db, fetchFn: fetchStub(), extract: vi.fn(async () => keywords), workdayBoards: [] }, { userId: 'u', resumeId: 'r', resume, prefs })
    matches.get('r|gh:a:1')!.dismissedAt = new Date()
    await runMatch({ db, fetchFn: fetchStub(), extract: vi.fn(async () => keywords), workdayBoards: [] }, { userId: 'u', resumeId: 'r', resume, prefs })
    expect(matches.get('r|gh:a:1')!.dismissedAt).toBeInstanceOf(Date)
  })

  it('survives employers that time out and a failed keyword call', async () => {
    const { db } = fakeDb(base)
    const fetchFn = vi.fn(async () => {
      throw new Error('timeout')
    }) as unknown as typeof fetch
    const extract = vi.fn(async () => {
      throw new Error('model down')
    })
    const run = await runMatch({ db, fetchFn, extract, workdayBoards: [board] }, { userId: 'u', resumeId: 'r', resume, prefs })
    expect(run).toMatchObject({ workdayJobs: 0, scored: 0 })
  })
})

describe('workdayQueries and matchRank', () => {
  it('adds the home state and Remote to the Workday search, per where they want to work', () => {
    expect(workdayQueries(['Operations Coordinator'], 'both', 'MN')).toEqual(['Operations Coordinator', 'Operations Coordinator Minnesota', 'Operations Coordinator Remote'])
    expect(workdayQueries(['Operations Coordinator'], 'near', 'MN')).toEqual(['Operations Coordinator', 'Operations Coordinator Minnesota'])
    expect(workdayQueries(['Operations Coordinator'], 'remote', 'MN')).toEqual(['Operations Coordinator', 'Operations Coordinator Remote'])
    expect(workdayQueries(['Nurse'], 'both', null)).toEqual(['Nurse', 'Nurse Remote'])
    expect(workdayQueries(['Nurse'], 'near', 'NY')).toEqual(['Nurse', 'Nurse New York'])
  })
  it('puts the job they asked for ahead of a loosely related one with a few more shared words', () => {
    // Real case (Nov 9 check): Operations Work Coordinator at 0% vs a Data Analyst job at 11%.
    expect(matchRank(0, 100)).toBeGreaterThan(matchRank(11, 50))
    // A much better skill match still wins.
    expect(matchRank(40, 50)).toBeGreaterThan(matchRank(5, 100))
  })
})

// The list reads twice: a light pass over all matches, then the full rows for the ids it keeps.
const fakeFind = (rows: Row[]) => async (args: Row) => (args.where?.id?.in ? rows.filter((r) => args.where.id.in.includes(r.id)) : rows)

describe('listMatches reach', () => {
  it('adds what tailoring can reach: its words plus other words, never below the score', async () => {
    const { listMatches } = await import('@/lib/feed/match')
    const row = (over: Row) => ({ id: 'm1', jobId: 'j1', score: 0, present: [], related: [], missing: [], savedAt: null, applicationId: null, seenAt: null, job: { title: 'Executive Assistant', company: 'Acme', location: 'Remote', remote: true, payLabel: null, postedAt: null, url: 'https://x', keywords: ['Excel', 'Word', 'Concur', 'travel'] }, ...over })
    const db = { jobMatch: { findMany: fakeFind([row({ related: ['Excel', 'Word'], missing: ['Concur', 'travel'] }), row({ id: 'm2', score: 40, present: ['Excel'] })]) } }
    const { matches } = await listMatches(db as never, 'u', 'r', 10)
    expect(matches.map((m) => m.reach)).toEqual([61, 40])
    expect('keywords' in matches[0].job).toBe(false)
  })

  it('names the next matches the limit hides (title and employer only)', async () => {
    const { listMatches } = await import('@/lib/feed/match')
    const row = (id: string, co: string) => ({ id, jobId: id, score: 50, present: ['Excel'], related: [], missing: [], savedAt: null, applicationId: null, seenAt: null, job: { title: 'Executive Assistant', company: co, location: 'Remote', remote: true, payLabel: null, postedAt: null, url: 'https://x', keywords: ['Excel'] } })
    const db = { jobMatch: { findMany: fakeFind([row('a', 'One'), row('b', 'Two'), row('c', 'Three')]) } }
    const out = await listMatches(db as never, 'u', 'r', 1)
    expect(out.matches).toHaveLength(1)
    expect(out.total).toBe(3)
    expect(out.locked).toEqual([{ title: 'Executive Assistant', company: 'Two' }, { title: 'Executive Assistant', company: 'Three' }])
  })

  it('adds why when it knows the resume', async () => {
    const { listMatches } = await import('@/lib/feed/match')
    const row = { id: 'm1', jobId: 'j1', score: 50, present: ['Excel'], related: [], missing: ['Concur'], savedAt: null, applicationId: null, seenAt: null, job: { title: 'Executive Assistant', company: 'Acme', location: 'Remote', remote: true, payLabel: null, postedAt: null, url: 'https://x', keywords: ['Excel', 'Concur'] } }
    const db = { jobMatch: { findMany: fakeFind([row]) } }
    const { matches } = await listMatches(db as never, 'u', 'r', 10, { wanted: ['Executive Assistant'], years: 4 })
    expect(matches[0].why).toEqual({ title: { fit: 'close', wanted: 'Executive Assistant' }, skills: { have: 1, other: 0, of: 2 }, level: { fits: true, note: 'No level in the title' } })
    expect((await listMatches(db as never, 'u', 'r', 10)).matches[0].why).toBeUndefined()
  })

  it('leaves out matches that share nothing with the resume, unless saved', async () => {
    const { listMatches } = await import('@/lib/feed/match')
    let seen: Row = {}
    const db = { jobMatch: { findMany: async ({ where }: Row) => (seen.OR ? [] : ((seen = where), [])) } }
    await listMatches(db as never, 'u', 'r', 10)
    expect(seen.OR).toEqual([{ score: { gt: 0 } }, { related: { isEmpty: false } }, { savedAt: { not: null } }, { applicationId: { not: null } }])
  })

  it('leaves out a job with one stray related word, but keeps it once tailored or saved', async () => {
    const { listMatches } = await import('@/lib/feed/match')
    const kw = ['Delivery', 'Agile', 'Scrum', 'Jira', 'Budgeting', 'Vendor', 'SLA', 'Hiring', 'Reporting', 'Python', 'SQL', 'Compliance management']
    const weak = { id: 'w1', jobId: 'j1', score: 0, present: [], related: ['Compliance management'], missing: kw.slice(0, -1), savedAt: null, applicationId: null, seenAt: null, job: { title: 'Offshore Delivery Manager', company: 'Acme', location: 'Remote', remote: true, payLabel: null, postedAt: null, url: 'https://x', keywords: kw, source: 'x', description: '' } }
    const who = { wanted: ['Research Director'], years: 10 }
    const none = await listMatches({ jobMatch: { findMany: fakeFind([weak]) } } as never, 'u', 'r', 10, who)
    expect(none).toEqual({ matches: [], total: 0, locked: [] })
    const kept = await listMatches({ jobMatch: { findMany: fakeFind([{ ...weak, applicationId: 'a1' }]) } } as never, 'u', 'r', 10, who)
    expect(kept.matches.map((m) => m.id)).toEqual(['w1'])
  })

  it('worthListing: reach 8+, or a close title with some reach, or saved', async () => {
    const { worthListing } = await import('@/lib/feed/match')
    expect(worthListing({ reach: 0, saved: false, titleClose: true })).toBe(false)
    expect(worthListing({ reach: 3, saved: false, titleClose: false })).toBe(false)
    expect(worthListing({ reach: 3, saved: false, titleClose: true })).toBe(true)
    expect(worthListing({ reach: 8, saved: false, titleClose: false })).toBe(true)
    expect(worthListing({ reach: 6, saved: false, titleClose: false, titlePartial: true })).toBe(true)
    expect(worthListing({ reach: 5, saved: false, titleClose: false, titlePartial: true })).toBe(false)
    expect(worthListing({ reach: 0, saved: true, titleClose: false })).toBe(true)
  })
})

describe('searchWorkday', () => {
  const board = { company: 'Acme', tenant: 'acme', host: 'acme.wd1.myworkdayjobs.com', site: 'Careers' }
  const page = (n: number) => ({ total: n, jobPostings: Array.from({ length: n }, (_, i) => ({ title: `Support Lead ${i}`, externalPath: `/job/Minneapolis/Support-Lead_R${1000 + i}`, locationsText: 'Minneapolis, MN', postedOn: 'Posted Today' })) })

  it('writes every job found in one batch, across employers', async () => {
    const { db, job } = fakeDb()
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(page(3)))) as unknown as typeof fetch
    const n = await searchWorkday(db as never, ['support lead'], { fetchFn, boards: [board, { ...board, company: 'Beta', tenant: 'beta', host: 'beta.wd1.myworkdayjobs.com' }] })
    expect(n).toBe(6)
    expect(job.size).toBe(6)
  })

  it('stops waiting on slow employers after the time budget', async () => {
    const { db } = fakeDb()
    const fetchFn = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))) as unknown as typeof fetch
    const started = Date.now()
    const n = await searchWorkday(db as never, ['support lead'], { fetchFn, boards: [board], budgetMs: 50 })
    expect(n).toBe(0)
    expect(Date.now() - started).toBeLessThan(2000)
  })

  it('counts failures by reason so a blocked run shows why', async () => {
    const { db } = fakeDb()
    let call = 0
    const fetchFn = vi.fn(async () => {
      call++
      if (call === 1) throw new Error('socket hang up')
      return new Response('blocked', { status: call === 2 ? 429 : 403 })
    }) as unknown as typeof fetch
    const failures = {}
    const boards = ['a', 'b', 'c', 'd'].map((t) => ({ ...board, tenant: t, host: `${t}.wd1.myworkdayjobs.com` }))
    const n = await searchWorkday(db as never, ['support lead'], { fetchFn, boards, failures })
    expect(n).toBe(0)
    expect(failures).toEqual({ error: 1, '429': 1, '403': 2 })
    expect(workdayFailureLabel(failures)).toBe('403x2 429x1 errorx1')
    expect(workdayFailureLabel({})).toBe('')
  })

  it('stops asking once Workday refuses everything, instead of waiting out hundreds of calls', async () => {
    const { db } = fakeDb()
    const fetchFn = vi.fn(async () => new Response('blocked', { status: 429 })) as unknown as typeof fetch
    const failures: Record<string, number> = {}
    const boards = Array.from({ length: 50 }, (_, i) => ({ ...board, tenant: `t${i}`, host: `t${i}.wd1.myworkdayjobs.com` }))
    const n = await searchWorkday(db as never, ['a', 'b', 'c'], { fetchFn, boards, failures })
    expect(n).toBe(0)
    expect((fetchFn as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBeLessThan(60)
    expect(failures.skipped).toBeGreaterThan(90)
  })

  it('keeps going when some employers answer', async () => {
    const { db } = fakeDb()
    let call = 0
    const fetchFn = vi.fn(async () => (++call % 2 ? new Response(JSON.stringify(page(1))) : new Response('no', { status: 429 }))) as unknown as typeof fetch
    const boards = Array.from({ length: 50 }, (_, i) => ({ ...board, tenant: `t${i}`, host: `t${i}.wd1.myworkdayjobs.com` }))
    await searchWorkday(db as never, ['a', 'b', 'c'], { fetchFn, boards })
    expect(call).toBe(150)
  })
})

describe('runMatch: who the list is for', () => {
  const keywords = ['vendor management', 'scheduling', 'inventory', 'Excel', 'work orders', 'purchase orders']
  const job = (id: string, title: string, location: string, extra: Row = {}) => ({
    id, source: 'greenhouse', board: 'greenhouse:a', company: `Co ${id}`, title, location, remote: /remote/i.test(location), description: text, url: id, keywords, ...extra,
  })
  const quiet = { fetchFn: (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch, extract: vi.fn(async () => keywords), workdayBoards: [], usajobs: null, adzuna: null, himalayas: false }

  it('shows someone in Italy remote jobs open to Europe, not US-only ones, and a bare Remote lower', async () => {
    const { db, matches } = fakeDb([
      job('eu', 'Operations Coordinator', 'Remote - European Union', { country: 'other' }),
      job('it', 'Operations Coordinator', 'Milan, Italy', { country: 'other' }),
      job('bare', 'Operations Coordinator', 'Remote', { country: 'unknown' }),
      job('us', 'Operations Coordinator', 'Remote - US', { usState: null }),
      job('in', 'Operations Coordinator', 'Remote - India', { country: 'other' }),
    ])
    const italy = { ...resume, contact: { ...resume.contact, location: 'Mestre (VE), Italia' } }
    const run = await runMatch({ db, ...quiet }, { userId: 'u', resumeId: 'r', resume: italy, prefs })
    expect(run.abroad).toBe('it')
    expect(run.workdayJobs).toBe(0)
    expect([...matches.values()].map((m) => m.jobId).sort()).toEqual(['bare', 'eu', 'it'])
    expect(matches.get('r|bare')!.rank).toBe(matches.get('r|eu')!.rank + MAYBE_PLACE)
    // Same job, same resume: where it is moves the order, never the Job match %.
    expect(matches.get('r|bare')!.score).toBe(matches.get('r|eu')!.score)
  })

  it('remote-only abroad leaves out jobs in their own city that are on-site', async () => {
    const { db, matches } = fakeDb([job('it', 'Operations Coordinator', 'Milan, Italy', { country: 'other' }), job('eu', 'Operations Coordinator', 'Remote, Europe', { country: 'other' })])
    const italy = { ...resume, contact: { ...resume.contact, location: 'Milano, Italy' } }
    await runMatch({ db, ...quiet }, { userId: 'u', resumeId: 'r', resume: italy, prefs: { ...prefs, workplace: 'remote' } })
    expect([...matches.keys()]).toEqual(['r|eu'])
  })

  it('puts internships first for a student and Staff roles last', async () => {
    const { db, matches } = fakeDb([job('staff', 'Staff Operations Coordinator', 'Remote - US'), job('intern', 'Operations Coordinator Intern', 'Remote - US'), job('plain', 'Operations Coordinator', 'Remote - US')])
    const student = { ...resume, experience: [{ ...resume.experience[0], startDate: '2026-06', endDate: 'present', current: true }] }
    await runMatch({ db, ...quiet }, { userId: 'u', resumeId: 'r', resume: student, prefs: { targetTitles: ['Operations Coordinator Intern'], workplace: 'both' } })
    const rank = (id: string) => matches.get(`r|${id}`)!.rank
    expect(rank('intern')).toBeGreaterThan(rank('plain'))
    expect(rank('plain')).toBeGreaterThan(rank('staff'))
  })

  it('a full run drops older matches that fell off, but keeps saved, dismissed and tailored ones', async () => {
    const fresh = Array.from({ length: PRUNE_MIN }, (_, i) => job(`j${i}`, 'Operations Coordinator', 'Remote - US'))
    const { db, matches } = fakeDb(fresh)
    const old = (id: string, extra: Row = {}) => matches.set(`r|${id}`, { userId: 'u', resumeId: 'r', jobId: id, score: 5, rank: 1, savedAt: null, dismissedAt: null, applicationId: null, ...extra })
    old('stale')
    old('saved', { savedAt: new Date() })
    old('gone', { dismissedAt: new Date() })
    old('applied', { applicationId: 'a1' })
    await runMatch({ db, ...quiet }, { userId: 'u', resumeId: 'r', resume, prefs })
    expect(matches.has('r|stale')).toBe(false)
    expect(['saved', 'gone', 'applied'].every((id) => matches.has(`r|${id}`))).toBe(true)
    expect(matches.size).toBe(PRUNE_MIN + 3)
  })
})

describe('freshness', () => {
  it('drops scams and sinks old or talent-pool ads', async () => {
    const { freshness } = await import('@/lib/feed/match')
    const now = new Date('2026-12-04')
    expect(freshness('Coordinate vendors and inventory.', new Date('2026-12-01'), now)).toBe(0)
    expect(freshness('Coordinate vendors and inventory.', new Date('2026-09-01'), now)).toBeLessThan(0)
    expect(freshness('Join our talent pool for future openings. Coordinate vendors.', new Date('2026-12-01'), now)).toBeLessThan(0)
    expect(freshness('Pay a $50 training fee to start. Send your bank details via Telegram.', new Date('2026-12-01'), now)).toBeNull()
  })
})

describe('expandTitles', () => {
  it('splits a title that names several roles', async () => {
    const { expandTitles } = await import('@/lib/feed/match')
    expect(expandTitles(['Marketing, Website &orCRM Operations'])).toEqual(['Marketing Operations', 'Website Operations', 'CRM Operations'])
    expect(expandTitles(['Sales / Account Manager'])).toEqual(['Sales Manager', 'Account Manager'])
    expect(expandTitles(['Consultant / Director – Research, Operations & Web Delivery'])).toEqual(['Research Consultant', 'Research Director', 'Operations Consultant', 'Operations Director', 'Web Delivery Consultant', 'Web Delivery Director'])
    expect(expandTitles(['Software Engineer - Backend'])).toEqual(['Software Engineer - Backend'])
    expect(expandTitles(['Software developer'])).toEqual(['Software developer'])
    expect(expandTitles(['Health & Safety Manager'])).toEqual(['Health & Safety Manager'])
  })
})

describe('model-picked search titles', () => {
  const rows = [
    { id: 'gh:a:1', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Operations Manager', location: 'Remote - US', remote: true, description: text, url: 'u1' },
  ]
  const keywords = ['vendor management', 'scheduling', 'inventory', 'Excel']

  it('adds the model titles after the ones the person chose, and saves them', async () => {
    const { db, prefs: saved } = fakeDb(rows)
    const pickTitles = vi.fn(async () => ['Operations Manager', 'Research Consultant'])
    const run = await runMatch({ db, extract: async () => keywords, pickTitles, workdayBoards: [], usajobs: null, adzuna: null, himalayas: false }, { userId: 'u', resumeId: 'r', resume, prefs: { ...prefs, want: 'remote ops' } })
    expect(pickTitles).toHaveBeenCalledWith(expect.objectContaining({ own: ['Operations Coordinator'], want: 'remote ops' }))
    expect(run.searched).toEqual(['Operations Manager', 'Research Consultant', 'Operations Coordinator'])
    expect(saved.get('r')?.targetTitles).toEqual(['Operations Manager', 'Research Consultant', 'Operations Coordinator'])
  })

  it('puts the model titles first when they said what they want, so a full saved list cannot crowd them out', async () => {
    const { db, prefs: saved } = fakeDb(rows)
    const full = ['A One', 'B Two', 'C Three', 'D Four', 'E Five', 'F Six']
    await runMatch({ db, extract: async () => keywords, pickTitles: async () => ['Operations Manager'], workdayBoards: [], usajobs: null, adzuna: null, himalayas: false }, { userId: 'u', resumeId: 'r', resume, prefs: { targetTitles: full, workplace: 'both', want: 'ops' } })
    expect(saved.get('r')?.targetTitles).toEqual(['Operations Manager', ...full.slice(0, 5)])
  })

  it('falls back to the splitter when the model call fails or spending is paused', async () => {
    const off = { extract: async () => keywords, workdayBoards: [], usajobs: null, adzuna: null, himalayas: false }
    for (const deps of [{ pickTitles: async () => { throw new Error('down') } }, { pickTitles: async () => ['X Y'], canSpend: () => false }, { pickTitles: null }]) {
      const { db } = fakeDb(rows)
      const run = await runMatch({ db, ...off, ...deps }, { userId: 'u', resumeId: 'r', resume, prefs })
      expect(run.searched).toEqual(['Operations Coordinator'])
    }
  })
})
