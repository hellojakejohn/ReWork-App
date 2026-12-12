import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { prisma } from '@/lib/prisma'
import { discoverBoards } from '@/lib/feed/discover'
import { track } from '@/lib/track'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Weekly Vercel cron: find new company boards from companies we already see (src/lib/feed/discover.ts).
export async function GET(req: Request) {
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  try {
    const summary = await discoverBoards(prisma)
    await track('board_discovery', { names: summary.names, probed: summary.probed, found: summary.found.length, boards: summary.found.map((f) => f.board).join(' ').slice(0, 500), ms: summary.ms })
    return NextResponse.json({ ok: true, summary })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
