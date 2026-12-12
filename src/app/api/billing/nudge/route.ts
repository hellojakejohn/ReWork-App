import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { track } from '@/lib/track'
import { nudgeProps } from '@/lib/upgrade-nudge'

export const dynamic = 'force-dynamic'

// POST { where, action } -> one `upgrade_nudge` event when a signed-in user sees or clicks
// a Sprint pass nudge, so /admin and the Monday run can compare places.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ ok: false }, { status: 401 })
  const props = nudgeProps(await req.json().catch(() => null))
  if (!props) return NextResponse.json({ ok: false }, { status: 400 })
  await track('upgrade_nudge', props, session.user.id)
  return NextResponse.json({ ok: true })
}
