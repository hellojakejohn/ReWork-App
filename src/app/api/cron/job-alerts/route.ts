import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { runAlerts } from '@/lib/alerts'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// The job alert emails: once a day after the morning pulls (vercel.json). Only people who
// confirmed; nothing is sent for an alert with no new jobs. Switch: EMAIL_ALERTS.
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    const summary = await runAlerts({ deadline: Date.now() + 240_000 })
    return NextResponse.json({ ok: true, summary, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
