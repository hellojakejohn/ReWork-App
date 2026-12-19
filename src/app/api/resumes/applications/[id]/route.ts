import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import type { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { toApplicationDetail } from '@/lib/application-dto'
import { applyChangeDecision, outputWithDecisions } from '@/lib/tailor-changes'
import { coverageReport } from '@/lib/keyword-coverage'
import { buildTailorInput, type MasterResume } from '@/lib/tailor'
import type { BulletChange, TailorCategoryScores, TailorOutput, TailorReport } from '@/types/tailor'

// GET: one tailored resume for the Result card.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const application = await prisma.jobApplication.findFirst({ where: { id, userId: session.user.id } })
  if (!application) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  }
  return NextResponse.json({ success: true, application: toApplicationDetail(application) })
}

// POST { reviewed: true }: the person has seen this result (stamps TailorReport.reviewedAt once;
// the Home racks stop pinning its changes). Lives in the suggestions JSON, so no migration.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => null)
  if (body?.reviewed !== true) return NextResponse.json({ error: 'reviewed: true is required' }, { status: 400 })
  const application = await prisma.jobApplication.findFirst({ where: { id, userId: session.user.id }, select: { id: true, suggestions: true } })
  if (!application) return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  const report = (application.suggestions ?? {}) as unknown as TailorReport
  if (!report.reviewedAt) {
    await prisma.jobApplication.update({
      where: { id: application.id },
      data: { suggestions: { ...report, reviewedAt: new Date().toISOString() } as unknown as Prisma.InputJsonValue },
    })
  }
  return NextResponse.json({ success: true })
}

// PATCH { changeId, status: 'accepted' | 'reverted' }: Accept/Revert one bullet change.
// Updates the saved tailored resume so the PDF download matches what the user chose, and
// re-scores keyword coverage for it.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params

  let body: { changeId?: unknown; status?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  if (typeof body.changeId !== 'string' || (body.status !== 'accepted' && body.status !== 'reverted')) {
    return NextResponse.json({ error: "changeId and status ('accepted' | 'reverted') are required" }, { status: 400 })
  }
  const status = body.status

  const application = await prisma.jobApplication.findFirst({ where: { id, userId: session.user.id } })
  if (!application) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  }
  const report = (application.suggestions ?? {}) as unknown as TailorReport
  const change = report.changes?.find((c) => c.id === body.changeId)
  if (!change) {
    return NextResponse.json({ error: 'Change not found' }, { status: 404 })
  }

  const structured = applyChangeDecision((application.optimizedStructured ?? {}) as Record<string, unknown>, change, status)
  const changes: BulletChange[] = report.changes!.map((c) => (c.id === change.id ? { ...c, status } : c))
  const nextReport: TailorReport = { ...report, changes }
  // Re-score what the user now has, so the match number follows Accept/Revert.
  const cleaned = application.optimizedContent as unknown as TailorOutput | null
  const original = application.originalContent as unknown as MasterResume | null
  let scores: { matchScore: number; categoryScores: Prisma.InputJsonValue } | null = null
  if (cleaned?.targetKeywords?.length && original) {
    const coverage = coverageReport(buildTailorInput(original), outputWithDecisions(cleaned, changes))
    nextReport.presentAfter = coverage.tailored.present
    nextReport.relatedAfter = coverage.tailored.related
    nextReport.missingKeywords = coverage.tailored.missing
    const categoryScores: TailorCategoryScores = {
      ...((application.categoryScores ?? {}) as unknown as TailorCategoryScores),
      keywordCoverageTailored: coverage.tailored.score,
    }
    scores = { matchScore: coverage.tailored.score, categoryScores: categoryScores as unknown as Prisma.InputJsonValue }
  }
  const updated = await prisma.jobApplication.update({
    where: { id: application.id },
    data: {
      optimizedStructured: structured as Prisma.InputJsonValue,
      suggestions: nextReport as unknown as Prisma.InputJsonValue,
      ...(scores ?? {}),
    },
  })
  return NextResponse.json({ success: true, application: toApplicationDetail(updated) })
}
