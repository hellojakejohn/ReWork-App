import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import { getRoleIndex, getRolePage, getRoleStateIndex, getRoleStatePage } from '@/lib/role-pages-server'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Vercel cron, every 6 hours: load every public job page's numbers once, so the first
// visitor (or crawler) after a cache expiry doesn't wait 1 to 2 seconds for the DB.
// Reads only. Stops early rather than running past the time limit.
const BUDGET_MS = 240_000
const PARALLEL = 3

export async function GET(req: Request) {
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  const started = Date.now()
  const [roles, roleStates] = await Promise.all([getRoleIndex().catch(() => []), getRoleStateIndex().catch(() => [])])
  const tasks: (() => Promise<unknown>)[] = [
    ...roles.map((r) => () => getRolePage(r.slug)),
    ...roleStates.map((rs) => () => getRoleStatePage(rs.role, rs.state)),
  ]
  let warmed = 0
  let failed = 0
  let next = 0
  async function worker() {
    while (next < tasks.length && Date.now() - started < BUDGET_MS) {
      const task = tasks[next++]
      try {
        await task()
        warmed++
      } catch {
        failed++
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return NextResponse.json({ ok: failed === 0, pages: tasks.length, warmed, failed, ms: Date.now() - started })
}
