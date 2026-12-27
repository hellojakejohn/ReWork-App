import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { refreshAfterPull } from '@/lib/day-cache'
import { prisma } from '@/lib/prisma'
import { runPull, type PullPart } from '@/lib/feed/pull'
import { track } from '@/lib/track'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const PART: PullPart = 'b'

// Daily Vercel cron, second half (runs 15 minutes after the first) of the job pull (src/lib/feed/pull.ts). Free: public board APIs, no model calls.
export async function GET(req: Request) {
  // Fail closed: without CRON_SECRET nobody can call this.
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  try {
    const summary = await runPull(prisma, PART)
    refreshAfterPull()
    // The first few failures by name, so /admin can say which board and why.
    await track('feed_pull', { ...summary, failed: summary.failed.length, failedBoards: summary.failed.slice(0, 5).join(' | ').slice(0, 500) })
    return NextResponse.json({ ok: true, summary, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
