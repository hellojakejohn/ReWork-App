// POST { event: 'started' | 'step', step?, n?, existing?, resumeId? } -> logs a fitting event (no PII).
// POST { dismiss: true } -> an existing user closes "Update your fitting": status skipped, levels kept.
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { loadFitting, saveFitting } from '@/lib/feed/fitting'
import { track } from '@/lib/track'

export const runtime = 'nodejs'

const STEPS = ['titles', 'level', 'place', 'skip']

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  const userId = session?.user?.id
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { event?: unknown; step?: unknown; n?: unknown; existing?: unknown; dismiss?: unknown } | null

  if (body?.dismiss === true) {
    const f = await loadFitting(userId)
    if (!f.status) {
      await saveFitting(userId, { levels: f.levels, status: 'skipped', want: f.want })
      await track('onboarding_skipped', { existing: true, levels: f.levels.length }, userId)
    }
    return NextResponse.json({ success: true })
  }
  if (body?.event === 'started') await track('onboarding_started', { existing: body.existing === true }, userId)
  else if (body?.event === 'step' && typeof body.step === 'string' && STEPS.includes(body.step)) await track('onboarding_step', { step: body.step, n: Number(body.n) || undefined }, userId)
  else return NextResponse.json({ error: 'Unknown event' }, { status: 400 })
  return NextResponse.json({ success: true })
}
