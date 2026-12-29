// The daily job pull, in two halves so each fits well inside Vercel's 300 s (one run took 156 s
// on Dec 12 2026 and the board list keeps growing):
//   a: first half of the company boards + SmartRecruiters
//   b: second half of the company boards + USAJOBS, Jobicy, Workable, then stale-close and purge
// Boards found by discovery join the list; boards dead for a week are skipped (board-health.ts).
import type { PrismaClient } from '@prisma/client'
import { LIST_BOARDS } from './board-list'
import { closeStaleSearched, pullListBoards, purgeClosedJobs, setIntakeOpen } from './sync'
import { checkJobRoom } from './db-room'
import { pullAllSmartRecruiters } from './smartrecruiters'
import { pullUsajobs } from './usajobs'
import { pullJobicy } from './jobicy'
import { pullAllWorkable } from './workable'
import { boardId, type Board } from './boards'
import { deadBoards, discoveredBoards, recordBoardFailures } from './board-health'

export type PullPart = 'a' | 'b'
const none = { ok: 0, failed: [] as string[], listed: 0, added: 0, closed: 0 }

/** Which half of the board list a part reads. Stable: a board stays in its half as the list grows at the end. */
export function boardsFor(part: PullPart, boards: Board[]): Board[] {
  const mid = Math.ceil(boards.length / 2)
  return part === 'a' ? boards.slice(0, mid) : boards.slice(mid)
}

export async function runPull(db: PrismaClient, part: PullPart, now = new Date()) {
  // Near Supabase's 500 MB limit, stop adding new jobs and email the admins (db-room.ts).
  const room = await checkJobRoom(db, { now })
  setIntakeOpen(room.addNew)
  const all = [...LIST_BOARDS, ...(await discoveredBoards(db, LIST_BOARDS))]
  const dead = await deadBoards(db, now)
  const mine = boardsFor(part, all)
  const boards = mine.filter((b) => !dead.has(boardId(b)))

  const jobicy =
    part === 'b'
      ? pullJobicy(db, { now }).then(
          (r) => ({ ...r, failed: '' }),
          (e) => ({ listed: 0, added: 0, closed: 0, failed: String((e as Error)?.message ?? e).slice(0, 120) })
        )
      : Promise.resolve({ listed: 0, added: 0, closed: 0, failed: '' })
  const [pulled, smartRecruiters, usajobs, remote, workable] = await Promise.all([
    pullListBoards(db, boards, { now }),
    part === 'a' ? pullAllSmartRecruiters(db, { now }) : Promise.resolve(none),
    part === 'b' ? pullUsajobs(db) : Promise.resolve({ listed: 0, added: 0, failed: '' }),
    jobicy,
    part === 'b' ? pullAllWorkable(db, { now }) : Promise.resolve(none),
  ])
  const failed = [...pulled.failed, ...smartRecruiters.failed, ...workable.failed, ...(usajobs.failed ? [`usajobs: ${usajobs.failed}`] : []), ...(remote.failed ? [`jobicy: ${remote.failed}`] : [])]
  // Board failures are remembered per board, so a week of them takes a board out (board-health.ts).
  await recordBoardFailures(db, [...pulled.failed, ...smartRecruiters.failed, ...workable.failed], now)
  return {
    ...pulled,
    part,
    deadSkipped: mine.length - boards.length,
    discovered: all.length - LIST_BOARDS.length,
    failed,
    listed: pulled.listed + smartRecruiters.listed + usajobs.listed + remote.listed + workable.listed,
    added: pulled.added + smartRecruiters.added + usajobs.added + remote.added + workable.added,
    usajobs: usajobs.listed,
    jobicy: remote.listed,
    closed: pulled.closed + smartRecruiters.closed + remote.closed + workable.closed,
    dbMb: room.mb == null ? null : Math.round(room.mb),
    intakePaused: !room.addNew,
    staleClosed: part === 'b' ? await closeStaleSearched(db, now) : 0,
    purged: part === 'b' ? await purgeClosedJobs(db, now) : 0,
  }
}
