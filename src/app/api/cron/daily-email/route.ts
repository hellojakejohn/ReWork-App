import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { runWeekly } from '@/lib/email/weekly'
import { runNudges } from '@/lib/email/nudge'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// The daily brief: every morning from 13:00 UTC (after the 12:30 job pull), three passes
// 20 minutes apart (vercel.json). Only people who chose daily; same EMAIL_WEEKLY switch.
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    const summary = await runWeekly({ deadline: Date.now() + 240_000, cadence: 'daily' })
    // The one-time finish-setup email (src/lib/email/nudge.ts). Its own failure never fails the brief.
    const nudges = await runNudges().catch((e) => ({ error: String(e).slice(0, 200) }))
    return NextResponse.json({ ok: true, summary, nudges, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
