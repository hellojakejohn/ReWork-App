// Keeps the board list healthy on its own, with no table of its own (state lives in `events`):
// - a board that failed on 7 of the last 8 daily pulls is skipped, except on Sundays, when
//   every board gets one more try (one that came back starts working again by itself);
// - boards found by the weekly discovery run (src/lib/feed/discover.ts) join the daily pull.
import type { PrismaClient } from '@prisma/client'
import { boardId, type Board, type BoardAts } from './boards'

type Db = Pick<PrismaClient, 'event'>

export const BOARD_FAIL_EVENT = 'feed_board_fail'
export const BOARD_FOUND_EVENT = 'board_discovered'
/** Failed on this many different days in the window: skipped. */
export const DEAD_AFTER_DAYS = 7
const WINDOW_DAYS = 8

/** One event per failed board per pull. Capped so a total outage can't flood the table. */
export async function recordBoardFailures(db: Db, failed: string[], now = new Date()): Promise<void> {
  const rows = failed.slice(0, 150).map((f) => {
    const i = f.indexOf(': ')
    return { name: BOARD_FAIL_EVENT, props: { board: i > 0 ? f.slice(0, i) : f, why: (i > 0 ? f.slice(i + 2) : '').slice(0, 120) }, createdAt: now }
  })
  if (rows.length) await db.event.createMany({ data: rows })
}

/** Boards that failed on 7+ different days of the last 8. Sundays: none (weekly retry). */
export async function deadBoards(db: Db, now = new Date()): Promise<Set<string>> {
  if (now.getUTCDay() === 0) return new Set()
  const since = new Date(now.getTime() - WINDOW_DAYS * 86_400_000)
  const fails = await db.event.findMany({ where: { name: BOARD_FAIL_EVENT, createdAt: { gte: since } }, select: { props: true, createdAt: true } })
  const days = new Map<string, Set<string>>()
  for (const f of fails) {
    const board = (f.props as { board?: string } | null)?.board
    if (!board) continue
    if (!days.has(board)) days.set(board, new Set())
    days.get(board)!.add(f.createdAt.toISOString().slice(0, 10))
  }
  return new Set([...days].filter(([, d]) => d.size >= DEAD_AFTER_DAYS).map(([b]) => b))
}

const ATS = new Set<BoardAts>(['greenhouse', 'lever', 'ashby'])

/** Boards the discovery run found, oldest first, minus any already in `known`. */
export async function discoveredBoards(db: Db, known: Board[] = []): Promise<Board[]> {
  const rows = await db.event.findMany({ where: { name: BOARD_FOUND_EVENT }, select: { props: true }, orderBy: { createdAt: 'asc' } })
  const seen = new Set(known.map(boardId))
  const out: Board[] = []
  for (const r of rows) {
    const p = r.props as { ats?: string; slug?: string } | null
    if (!p?.slug || !ATS.has(p.ats as BoardAts)) continue
    const b = { ats: p.ats as BoardAts, slug: p.slug }
    if (seen.has(boardId(b))) continue
    seen.add(boardId(b))
    out.push(b)
  }
  return out
}
