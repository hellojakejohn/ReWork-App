import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getOwnTestimonial, saveTestimonial } from '@/lib/testimonials-server'
import { firstNameOf, parseTestimonial, safeAvatarUrl } from '@/lib/testimonials'

// GET -> the signed-in user's own testimonial (to prefill the form); POST -> save it as pending.
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ testimonial: await getOwnTestimonial(session.user.id), firstName: firstNameOf(session.user.name) })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  const parsed = parseTestimonial(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { before, text, result, role, useAvatar } = parsed.value
  try {
    await saveTestimonial(session.user.id, {
      before,
      text,
      result,
      role,
      firstName: firstNameOf(session.user.name),
      avatarUrl: useAvatar ? safeAvatarUrl(session.user.image) : null,
    })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[testimonial] save failed:', (error as Error)?.message)
    return NextResponse.json({ error: 'Could not save that. Try again in a minute.' }, { status: 500 })
  }
}
