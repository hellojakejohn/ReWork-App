// POST { email, role, place?, from?, website? } -> { ok: true, emailed }. Job alerts with no account
// (src/lib/alerts.ts). The answer never says whether the email was already signed up.
// `emailed` is false only when a confirmation was due but could not go out. `website` is a honeypot.
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { track } from '@/lib/track'
import { SOURCE_COOKIE } from '@/lib/signup-source'
import { alertInput } from '@/lib/alerts-shared'
import { alertsCanSend, saveAlert, sendConfirmEmail } from '@/lib/alerts'
import { leadContext } from '@/lib/leads'

export const runtime = 'nodejs'
export const maxDuration = 30

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status })

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  if (!checkRateLimit(`alert:${ip}`).allowed) return fail('Easy there. Try again in a few minutes.', 429)
  const body = await request.json().catch(() => null)
  const parsed = alertInput.safeParse(body)
  if (!parsed.success) return fail('That email doesn’t look right. Check it and try again.')
  const { email, role, place, from, website } = parsed.data
  if (website && website.trim()) return NextResponse.json({ ok: true })

  const ctx = leadContext(request.cookies.get(SOURCE_COOKIE)?.value)
  let emailed = alertsCanSend()
  try {
    const saved = await saveAlert({ email, role, place }, ctx)
    if (!saved.ok) return fail(saved.reason === 'too-many' ? 'That email already has the most alerts we allow. Unsubscribe from one first.' : 'That job alert isn’t available.')
    if (saved.sendConfirm) {
      await track('alert_requested', { role, place, ref: ctx.ref, from })
      emailed = await sendConfirmEmail({ id: saved.id, email, role, place })
    }
  } catch (error) {
    console.error('[alerts] save failed:', (error as Error)?.message)
    return fail("We couldn't save that right now. Please try again later.", 503)
  }
  return NextResponse.json({ ok: true, emailed })
}
