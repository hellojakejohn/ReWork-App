// POST /api/alerts/confirm?t=<token>: the button on /alerts/confirm. Not a GET, so a mail scanner
// that opens the link can't turn an alert on for someone.
import { NextRequest, NextResponse } from 'next/server'
import { readAlertConfirmToken } from '@/lib/email/unsubscribe'
import { confirmAlert } from '@/lib/alerts'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const id = readAlertConfirmToken(request.nextUrl.searchParams.get('t'))
  if (!id) return NextResponse.json({ ok: false, error: 'That link is not valid.' }, { status: 400 })
  try {
    const res = await confirmAlert(id)
    return res.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: 'That alert no longer exists.' }, { status: 404 })
  } catch (error) {
    console.error('[alerts] confirm failed:', (error as Error)?.message)
    return NextResponse.json({ ok: false, error: "We couldn't save that. Please try again, or email support@rework.careers." }, { status: 503 })
  }
}
