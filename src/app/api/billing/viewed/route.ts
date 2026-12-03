import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { track } from '@/lib/track'
import { upgradeViewProps } from '@/lib/upgrade-view'

export const dynamic = 'force-dynamic'

// POST { reason? } -> one `upgrade_viewed` event when a signed-in user sees the upgrade
// sheet, so /admin can count paywall views next to checkout_started.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const body = await req.json().catch(() => ({}))
  await track('upgrade_viewed', upgradeViewProps(body), session.user.id)
  return NextResponse.json({ ok: true })
}
