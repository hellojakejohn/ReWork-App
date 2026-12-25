import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { prisma } from '@/lib/prisma'
import { purgeTestAccounts } from '@/lib/test-account'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// Daily (vercel.json): delete the weekly live check's throwaway users (loop-test+...@rework.careers)
// older than 2 hours, with their events. Exact-pattern match only, see src/lib/test-account.ts.
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  try {
    const result = await purgeTestAccounts(prisma)
    return NextResponse.json({ ok: true, ...result, at: new Date().toISOString() })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 300) }, { status: 500 })
  }
}
