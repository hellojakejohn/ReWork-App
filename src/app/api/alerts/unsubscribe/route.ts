// POST /api/alerts/unsubscribe?t=<token>: one tap, no sign-in, for job alerts (src/lib/alerts.ts).
// Mail apps POST here from their own unsubscribe button (RFC 8058); /unsubscribe/alert posts here too.
import { NextRequest, NextResponse } from 'next/server'
import { readAlertUnsubscribeToken } from '@/lib/email/unsubscribe'
import { unsubscribeAlert } from '@/lib/alerts'
import { track } from '@/lib/track'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  let token = request.nextUrl.searchParams.get('t')
  if (!token) {
    const form = await request.formData().catch(() => null)
    const t = form?.get('t')
    token = typeof t === 'string' ? t : null
  }
  const id = readAlertUnsubscribeToken(token)
  if (!id) return NextResponse.json({ ok: false, error: 'That unsubscribe link is not valid.' }, { status: 400 })
  try {
    const res = await unsubscribeAlert(id)
    if (res.ok) await track('alert_unsubscribed', { role: res.role })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[alerts] unsubscribe failed:', (error as Error)?.message)
    return NextResponse.json({ ok: false, error: "We couldn't save that. Please try again, or email support@rework.careers." }, { status: 503 })
  }
}
