import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import type { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { masterToParsed, parsedToMaster } from '@/lib/master-resume'
import { toMasterDTO } from '@/lib/master-dto'
import { recruiterText } from '@/lib/recruiter-text'
import { INPUT_LIMITS } from '@/lib/plans'
import { scrubDeletedResume } from '@/lib/resume-scrub'

async function findOwned(resumeId: string, userId: string) {
  return prisma.resume.findFirst({ where: { id: resumeId, userId, isActive: true } })
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const resume = await findOwned(id, session.user.id)
  if (!resume) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 })
  }
  return NextResponse.json({ success: true, master: toMasterDTO(resume) })
}

// PATCH { resume: ParsedResume, title? } from the inline "Fix something" editor, { title } to rename,
// { hidden } to hide.
// Saving counts as the user having reviewed the parse, so needsReview is cleared.
// PATCH { hidden: boolean } alone shows/hides a master (Manage resumes -> Set active).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params

  let body: { resume?: unknown; title?: unknown; hidden?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  if (body.resume === undefined && typeof body.hidden === 'boolean') {
    const owned = await findOwned(id, session.user.id)
    if (!owned) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 })
    }
    const updated = await prisma.resume.update({
      where: { id: owned.id },
      data: { hiddenAt: body.hidden ? owned.hiddenAt ?? new Date() : null },
    })
    return NextResponse.json({ success: true, master: toMasterDTO(updated) })
  }
  // Rename only (the label on Home, e.g. "SWE" or "Blockchain").
  if (body.resume === undefined && typeof body.title === 'string') {
    const title = body.title.trim().slice(0, 60)
    if (!title) return NextResponse.json({ error: 'Give it a name' }, { status: 400 })
    const owned = await findOwned(id, session.user.id)
    if (!owned) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 })
    }
    const updated = await prisma.resume.update({ where: { id: owned.id }, data: { title } })
    return NextResponse.json({ success: true, master: toMasterDTO(updated) })
  }
  if (!body.resume || typeof body.resume !== 'object' || !('contact' in body.resume)) {
    return NextResponse.json({ error: 'resume is required' }, { status: 400 })
  }

  const existing = await findOwned(id, session.user.id)
  if (!existing) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 })
  }

  // Round-trip through the stored shape so whatever the client sent is normalized.
  const resume = masterToParsed(parsedToMaster(body.resume as never))
  const master = parsedToMaster(resume)
  // The master goes into every tailor, letter and interview prompt: same cap as a pasted resume.
  if (recruiterText(master).length > INPUT_LIMITS.resumeTextChars) {
    return NextResponse.json(
      { error: `Your resume is over ${INPUT_LIMITS.resumeTextChars.toLocaleString('en-US')} characters, longer than we can tailor. Shorten it and save again.` },
      { status: 413 }
    )
  }
  const original = (existing.originalContent ?? {}) as Record<string, unknown>
  const parse = (original.parse ?? {}) as Record<string, unknown>

  const updated = await prisma.resume.update({
    where: { id: existing.id },
    data: {
      ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim().slice(0, 120) } : {}),
      ...(master as unknown as Record<string, Prisma.InputJsonValue>),
      currentContent: resume as unknown as Prisma.InputJsonValue,
      originalContent: { ...original, parse: { ...parse, needsReview: [], reviewedAt: new Date().toISOString() } } as Prisma.InputJsonValue,
      lastStructuredUpdate: new Date(),
    },
  })
  return NextResponse.json({ success: true, master: toMasterDTO(updated) })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const existing = await findOwned(id, session.user.id)
  if (!existing) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 })
  }
  // Soft delete: tailored resumes made from it stay readable. The uploaded file and raw
  // extracted text are removed now (src/lib/resume-scrub.ts).
  await prisma.resume.update({ where: { id: existing.id }, data: { isActive: false } })
  await scrubDeletedResume(existing).catch((e) => console.error('[resume-scrub] failed:', (e as Error)?.message))
  return NextResponse.json({ success: true })
}
