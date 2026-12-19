// GET: the tracker's cards. FREE sees its FREE_TRACKER_APPLICATIONS newest, Pro all.
// POST { title, company, url?, description?, location?, resumeId? }: track a job without
//   tailoring it (the tracker's "Add a job"). FREE can't add past the limit.
import { withFitBase } from '@/lib/fit-server'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { cleanJobUrl } from '@/lib/job-url'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getAccess } from '@/lib/entitlements'
import { FREE_TRACKER_APPLICATIONS, INPUT_LIMITS, GO_PRO_OFFERS, trackerLimitFor } from '@/lib/plans'
import { track } from '@/lib/track'
import { toTrackerCard } from '@/lib/application-dto'
import { clip, httpUrlOrNull } from '@/lib/input'


/** Applications whose resume the person downloaded, from the download events (no new column). Fails soft. */
async function downloadedApplicationIds(userId: string): Promise<Set<string>> {
  try {
    const events = await prisma.event.findMany({
      where: { userId, name: 'download' },
      select: { props: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    const ids = new Set<string>()
    for (const e of events) {
      const id = (e.props as { applicationId?: unknown } | null)?.applicationId
      if (typeof id === 'string') ids.add(id)
    }
    return ids
  } catch {
    return new Set()
  }
}

/** Tailored resumes with edited bullets nobody has opened yet: id -> count. Fails soft (no pins). */
async function unreviewedChanges(userId: string): Promise<Map<string, number>> {
  try {
    const rows = await prisma.$queryRaw<{ id: string; n: number }[]>`
      SELECT "id", jsonb_array_length("suggestions"->'changes')::int AS n
      FROM "job_applications"
      WHERE "userId" = ${userId}
        AND "optimizedStructured" IS NOT NULL
        AND jsonb_typeof("suggestions"->'changes') = 'array'
        AND "suggestions"->>'reviewedAt' IS NULL`
    return new Map(rows.filter((r) => r.n > 0).map((r) => [r.id, r.n]))
  } catch (error) {
    console.error('[tracker] unreviewed changes failed:', (error as Error)?.message)
    return new Map()
  }
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id
  // Plan, count and cards in one round of queries (the page waits on all three).
  const [access, total, allRows] = await Promise.all([
    getAccess(userId),
    prisma.jobApplication.count({ where: { userId } }),
    prisma.jobApplication.findMany({
      where: { userId },
      select: {
        id: true,
        resumeId: true,
        jobTitle: true,
        company: true,
        jobUrl: true,
        jobDescription: true,
        createdAt: true,
        updatedAt: true,
        matchScore: true,
        categoryScores: true,
        status: true,
        statusUpdatedAt: true,
        appliedAt: true,
        notes: true,
        followUpAt: true,
        optimizedStructured: true,
        coverLetter: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
  ])
  const [downloaded, toReview] = await Promise.all([downloadedApplicationIds(userId), unreviewedChanges(userId)])
  const limit = trackerLimitFor(access.isPro)
  const rows = Number.isFinite(limit) ? allRows.slice(0, limit) : allRows

  return NextResponse.json({
    success: true,
    isPro: access.isPro,
    total,
    limit: Number.isFinite(limit) ? limit : null,
    applications: (await withFitBase(rows, userId)).map((r) => ({ ...toTrackerCard(r), downloaded: downloaded.has(r.id), toReview: toReview.get(r.id) ?? 0 })),
  })
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id
  const body = await request.json().catch(() => null)
  const title = clip(body?.title, 200)
  const company = clip(body?.company, 200)
  if (!title || !company) {
    return NextResponse.json({ error: 'A job title and company are required.' }, { status: 400 })
  }

  const access = await getAccess(userId)
  const limit = trackerLimitFor(access.isPro)
  if (Number.isFinite(limit) && (await prisma.jobApplication.count({ where: { userId } })) >= limit) {
    await track('limit_hit', { kind: 'tracker' }, userId)
    return NextResponse.json(
      {
        error: `Free accounts can track up to ${FREE_TRACKER_APPLICATIONS} applications. Go Pro to track every job: ${GO_PRO_OFFERS}.`,
        upgradeRequired: true,
      },
      { status: 402 }
    )
  }

  // Every application hangs off a master resume. Use the one asked for if it's theirs,
  // else their newest active one.
  const resume =
    (typeof body?.resumeId === 'string' && (await prisma.resume.findFirst({ where: { id: body.resumeId, userId, isActive: true }, select: { id: true } }))) ||
    (await prisma.resume.findFirst({ where: { userId, isActive: true }, orderBy: [{ hiddenAt: { sort: 'asc', nulls: 'first' } }, { updatedAt: 'desc' }], select: { id: true } }))
  if (!resume) {
    return NextResponse.json({ error: 'Upload your resume first, then you can track jobs here.' }, { status: 400 })
  }

  const now = new Date()
  const row = await prisma.jobApplication.create({
    data: {
      userId,
      resumeId: resume.id,
      jobTitle: title,
      company,
      jobDescription: clip(body?.description, INPUT_LIMITS.jobDescriptionChars),
      jobUrl: httpUrlOrNull(typeof body?.url === 'string' ? cleanJobUrl(body.url) : body?.url),
      keywords: [],
      status: 'DRAFT',
      statusUpdatedAt: now,
      suggestions: { jobLocation: clip(body?.location, 200) },
    },
  })
  return NextResponse.json({ success: true, application: toTrackerCard(row) })
}
