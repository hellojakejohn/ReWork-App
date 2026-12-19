import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { expireEntitlements } from '@/lib/entitlements'
import { purgeExpiredAuthRows } from '@/lib/housekeeping'

export const dynamic = 'force-dynamic'

// Daily Vercel cron: marks entitlements whose endsAt passed as EXPIRED and refreshes User.plan.
// getAccess() already ignores expired rows, so this is bookkeeping, not enforcement.
export async function GET(req: Request) {
  // Fail closed: without CRON_SECRET nobody can call this.
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  try {
    const result = await expireEntitlements()
    // Bookkeeping that must not fail the entitlement run.
    const purged = await purgeExpiredAuthRows().catch((e) => ({ error: String(e) }))
    return NextResponse.json({ ok: true, ...result, purged, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
