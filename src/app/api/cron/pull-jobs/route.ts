import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { prisma } from '@/lib/prisma'
import { LIST_BOARDS } from '@/lib/feed/board-list'
import { closeStaleSearched, pullListBoards, purgeClosedJobs } from '@/lib/feed/sync'
import { pullAllSmartRecruiters } from '@/lib/feed/smartrecruiters'
import { pullUsajobs } from '@/lib/feed/usajobs'
import { pullJobicy } from '@/lib/feed/jobicy'
import { pullAllWorkable } from '@/lib/feed/workable'
import { track } from '@/lib/track'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Daily Vercel cron: refresh the shared jobs table from the full-list company boards
// (docs/job-feed-plan.md, chunk 2). Free: public board APIs, no model calls.
export async function GET(req: Request) {
  // Fail closed: without CRON_SECRET nobody can call this.
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  try {
    // Jobicy is one small list; a failure is logged, never fatal.
    const jobicy = pullJobicy(prisma).then(
      (r) => ({ ...r, failed: '' }),
      (e) => ({ listed: 0, added: 0, closed: 0, failed: String((e as Error)?.message ?? e).slice(0, 120) })
    )
    const [pulled, smartRecruiters, usajobs, remote, workable] = await Promise.all([pullListBoards(prisma, LIST_BOARDS), pullAllSmartRecruiters(prisma), pullUsajobs(prisma), jobicy, pullAllWorkable(prisma)])
    const summary = {
      ...pulled,
      failed: [...pulled.failed, ...smartRecruiters.failed, ...workable.failed, ...(usajobs.failed ? [`usajobs: ${usajobs.failed}`] : []), ...(remote.failed ? [`jobicy: ${remote.failed}`] : [])],
      listed: pulled.listed + smartRecruiters.listed + usajobs.listed + remote.listed + workable.listed,
      added: pulled.added + smartRecruiters.added + usajobs.added + remote.added + workable.added,
      usajobs: usajobs.listed,
      jobicy: remote.listed,
      closed: pulled.closed + smartRecruiters.closed + remote.closed + workable.closed,
      staleClosed: await closeStaleSearched(prisma),
      purged: await purgeClosedJobs(prisma),
    }
    // The first few failures by name, so /admin can say which board and why.
    await track('feed_pull', { ...summary, failed: summary.failed.length, failedBoards: summary.failed.slice(0, 5).join(' | ').slice(0, 500) })
    return NextResponse.json({ ok: true, summary, at: new Date().toISOString() })
  } catch (e) {
    // Before the jobs table exists (chunk 1 SQL not pasted) every board fails the same way.
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
