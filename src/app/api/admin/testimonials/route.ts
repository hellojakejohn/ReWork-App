import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdminEmail } from '@/lib/admin'
import { queuePeople } from '@/lib/admin-queue-server'
import { dismissTestimonials, listTestimonialsForAdmin, pendingTestimonialIds, setTestimonialApproved } from '@/lib/testimonials-server'

async function requireAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isAdminEmail(session.user.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  const testimonials = await listTestimonialsForAdmin()
  return NextResponse.json({ testimonials, people: await queuePeople(testimonials.map((t) => t.userId)) })
}

// POST { id, approved } -> show or hide one on the landing page (live within ~10 minutes).
export async function POST(request: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = (await request.json().catch(() => ({}))) as { id?: unknown; approved?: unknown }
  if (typeof body.id !== 'string' || typeof body.approved !== 'boolean') return NextResponse.json({ error: 'id and approved are required' }, { status: 400 })
  const ok = await setTestimonialApproved(body.id, body.approved)
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 })
}

// DELETE { id } or { ids } -> reject: remove for good. DELETE { pending: true } -> clear everything not live.
export async function DELETE(request: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = (await request.json().catch(() => ({}))) as { id?: unknown; ids?: unknown; pending?: unknown }
  const ids = body.pending === true ? await pendingTestimonialIds() : Array.isArray(body.ids) ? body.ids : typeof body.id === 'string' ? [body.id] : null
  if (!ids || !ids.every((i): i is string => typeof i === 'string')) return NextResponse.json({ error: 'id, ids or pending is required' }, { status: 400 })
  return NextResponse.json({ ok: true, removed: await dismissTestimonials(ids) })
}
