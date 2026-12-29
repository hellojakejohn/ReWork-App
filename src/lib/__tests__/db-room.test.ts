import { afterEach, describe, expect, it, vi } from 'vitest'
import { FREEZE_MB, WARN_MB, checkJobRoom, roomFor } from '@/lib/feed/db-room'
import { DESCRIPTION_CAP, clipDescription, setIntakeOpen, syncBoard, toJobRow, type JobRow } from '@/lib/feed/sync'

vi.mock('@/lib/track', () => ({ track: vi.fn(async () => undefined) }))

const fakeDb = (mb: number | null, last: { createdAt: Date; props: object } | null = null) =>
  ({
    $queryRaw: vi.fn(async () => {
      if (mb == null) throw new Error('down')
      return [{ mb }]
    }),
    event: { findFirst: vi.fn(async () => last) },
  }) as never

describe('database room', () => {
  it('bands by size', () => {
    expect(roomFor(WARN_MB - 1)).toBe('ok')
    expect(roomFor(WARN_MB)).toBe('warn')
    expect(roomFor(FREEZE_MB)).toBe('full')
  })

  it('stays open and silent under the warn line', async () => {
    const send = vi.fn(async () => ({ ok: true as const, id: 'x' }))
    const r = await checkJobRoom(fakeDb(442), { send })
    expect(r).toMatchObject({ addNew: true, room: 'ok' })
    expect(send).not.toHaveBeenCalled()
  })

  it('warns (still adding) between the lines, and freezes at the freeze line, emailing the admins', async () => {
    const send = vi.fn(async () => ({ ok: true as const, id: 'x' }))
    expect(await checkJobRoom(fakeDb(470), { send })).toMatchObject({ addNew: true, room: 'warn' })
    expect(send).toHaveBeenCalled()
    send.mockClear()
    expect(await checkJobRoom(fakeDb(485), { send })).toMatchObject({ addNew: false, room: 'full' })
    expect(send).toHaveBeenCalled()
  })

  it('does not repeat the email inside 20 hours, except warn -> full', async () => {
    const send = vi.fn(async () => ({ ok: true as const, id: 'x' }))
    const now = new Date('2026-12-30T12:00:00Z')
    const recent = { createdAt: new Date('2026-12-30T05:00:00Z'), props: { room: 'warn' } }
    await checkJobRoom(fakeDb(470, recent), { send, now })
    expect(send).not.toHaveBeenCalled()
    await checkJobRoom(fakeDb(485, recent), { send, now })
    expect(send).toHaveBeenCalled()
  })

  it('never freezes when the size cannot be read', async () => {
    expect(await checkJobRoom(fakeDb(null))).toMatchObject({ addNew: true, mb: null })
  })
})

describe('intake pause and description cap', () => {
  afterEach(() => setIntakeOpen(true))

  const mem = () => {
    const rows = new Map<string, { closedAt: Date | null }>()
    return {
      rows,
      job: {
        findMany: vi.fn(async () => [...rows].map(([id, v]) => ({ id, ...v }))),
        createMany: vi.fn(async ({ data }: { data: JobRow[] }) => {
          for (const d of data) rows.set(d.id, { closedAt: null })
          return { count: data.length }
        }),
        updateMany: vi.fn(async () => ({ count: 0 })),
      },
    } as never
  }
  const row = (id: string) => ({ id } as JobRow)

  it('adds new jobs while open and none while paused, but still handles seen ones', async () => {
    const db = mem()
    expect((await syncBoard(db, 'b', [row('a')], { complete: true })).added).toBe(1)
    setIntakeOpen(false)
    const r = await syncBoard(db, 'b', [row('a'), row('z')], { complete: true })
    expect(r.added).toBe(0)
    expect(r.listed).toBe(2)
  })

  it('clips long ads at a paragraph, leaves normal ones alone', () => {
    const short = 'Requirements: React.\n'.repeat(50)
    expect(clipDescription(short)).toBe(short)
    const long = ('Line of the ad about the work and the team.\n').repeat(400)
    const out = clipDescription(long)
    expect(out.length).toBeLessThanOrEqual(DESCRIPTION_CAP)
    expect(out.length).toBeGreaterThan(DESCRIPTION_CAP * 0.8)
    expect(out.endsWith('team.')).toBe(true)
    expect(toJobRow({ key: 'k', board: 'b', source: 's', title: 't', company: 'c', location: 'l', description: long, url: 'u' } as never).description?.length ?? 0).toBeLessThanOrEqual(DESCRIPTION_CAP)
  })
})
