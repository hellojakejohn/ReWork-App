// POST { changeIds?: string[] } -> writes this result's KEPT bullet changes into the MASTER
// resume (all kept ones when changeIds is left out). Tailoring never touches the master by
// itself: this is the explicit "keep this wording for every job" action. Each change replaces
// the master bullet it came from (matched by its `before` text), so nothing is added that the
// tailor didn't already pass through the fact guard. Summary changes replace the summary.
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import type { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { masterToParsed, parsedToMaster } from '@/lib/master-resume'
import { toMasterDTO } from '@/lib/master-dto'
import { applyRewrites } from '@/lib/evidence'
import { normalizeSpace } from '@/lib/resume-text'
import { track } from '@/lib/track'
import type { TailorReport } from '@/types/tailor'

export const runtime = 'nodejs'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id
  const { id } = await params

  const body = (await request.json().catch(() => ({}))) as { changeIds?: unknown }
  const wanted = Array.isArray(body.changeIds) ? new Set(body.changeIds.filter((c): c is string => typeof c === 'string')) : null

  const application = await prisma.jobApplication.findFirst({ where: { id, userId } })
  if (!application) return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  // After a re-upload the application still points at the hidden old master; save to the one the
  // person sees now (their active, visible master) instead of a copy they can't see.
  const own = await prisma.resume.findFirst({ where: { id: application.resumeId, userId } })
  const master =
    own && own.isActive && !own.hiddenAt
      ? own
      : (await prisma.resume.findFirst({ where: { userId, isActive: true, hiddenAt: null }, orderBy: { updatedAt: 'desc' } })) ?? own
  if (!master) return NextResponse.json({ error: 'Your master resume is gone. Upload it again first.' }, { status: 404 })

  const report = (application.suggestions ?? {}) as unknown as TailorReport
  const kept = (report.changes ?? []).filter((c) => c.status === 'accepted' && c.after && (!wanted || wanted.has(c.id)))

  const parsed = masterToParsed(master)
  const norm = (s: string) => normalizeSpace(s).toLowerCase()
  let next = parsed
  let applied = 0

  const summary = kept.find((c) => c.section === 'summary')
  if (summary && norm(parsed.summary) === norm(summary.before) && norm(summary.before) !== norm(summary.after)) {
    next = { ...next, summary: summary.after }
    applied++
  }
  const bullets = kept.filter((c) => c.section !== 'summary' && c.before)
  const result = applyRewrites(next, bullets.map((c) => ({ section: c.section as 'roles' | 'projects', entryId: c.entryId, index: c.index, before: c.before, after: c.after })))
  next = result.resume
  applied += result.applied

  // Changes whose `before` text no longer matches the master (it was edited or re-uploaded).
  const skipped = Math.max(0, kept.filter((c) => (c.section === 'summary' ? true : !!c.before)).length - applied)
  if (applied === 0) return NextResponse.json({ success: true, applied: 0, skipped, master: toMasterDTO(master) })

  const fields = parsedToMaster(next)
  const updated = await prisma.resume.update({
    where: { id: master.id },
    data: {
      ...(fields as unknown as Record<string, Prisma.InputJsonValue>),
      currentContent: next as unknown as Prisma.InputJsonValue,
      lastStructuredUpdate: new Date(),
    },
  })
  await track('changes_saved_to_master', { applicationId: id, applied }, userId)
  return NextResponse.json({ success: true, applied, skipped, master: toMasterDTO(updated) })
}
