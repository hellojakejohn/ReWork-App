import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { runAIAlert, runCreditWatch } from '@/lib/ai-alert'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Every 6 hours (vercel.json): ping the AI providers, email the admins if a key or credit
// problem has every AI call failing (src/lib/ai-alert.ts).
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    const result = await runAIAlert()
    const credit = await runCreditWatch().catch((e) => ({ status: 'error', error: String(e).slice(0, 200) }))
    return NextResponse.json({ ok: result.status !== 'failed', result, credit, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
