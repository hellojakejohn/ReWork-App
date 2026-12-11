import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdminEmail } from '@/lib/admin'
import { listSharesForAdmin, setShareApproved } from '@/lib/share-example-server'

async function requireAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isAdminEmail(session.user.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  return NextResponse.json({ examples: await listSharesForAdmin() })
}

// POST { id, approved } -> show or hide one on /proof (live within ~10 minutes).
export async function POST(request: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = (await request.json().catch(() => ({}))) as { id?: unknown; approved?: unknown }
  if (typeof body.id !== 'string' || typeof body.approved !== 'boolean') return NextResponse.json({ error: 'id and approved are required' }, { status: 400 })
  const ok = await setShareApproved(body.id, body.approved)
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}
