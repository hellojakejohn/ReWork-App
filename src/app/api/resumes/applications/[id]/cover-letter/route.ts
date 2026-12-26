// POST { tone }  -> write (or rewrite) the cover letter for this tailored resume. Metered:
//                   FREE gets FREE_COVER_LETTERS_PER_MONTH, Pro fair use.
// PATCH { text, tone? } -> autosave the user's edits. Not metered.
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import type { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { buildTailorInput, type MasterResume } from '@/lib/tailor'
import { masterToParsed } from '@/lib/master-resume'
import { recruiterText } from '@/lib/recruiter-text'
import { CoverLetterError, generateCoverLetter, isCoverLetterTone, readStoredCoverLetter, type StoredCoverLetter } from '@/lib/cover-letter'
import { evidenceFacts } from '@/lib/evidence-shared'
import { getCoverLetterQuota, quotaDTO, reserveMonthly } from '@/lib/tailor-quota'
import { checkRateLimit, rateLimitResponseBody } from '@/lib/rate-limit'
import { FREE_COVER_LETTERS_PER_MONTH, GO_PRO_OFFERS } from '@/lib/plans'
import { toApplicationDetail } from '@/lib/application-dto'
import { checkDailyCeiling } from '@/lib/daily-ceiling'
import { collectUsage, usageProps } from '@/lib/ai-usage'
import { aiPausedCheck, getAIBudget } from '@/lib/ai-cap'
import { msSince, track } from '@/lib/track'
import { monthlyResetNote } from '@/lib/quota-reset'

export const runtime = 'nodejs'
export const maxDuration = 300 // Vercel Pro; Opus 5.5 thinks on every call

const MAX_TEXT = 6000

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const tone = isCoverLetterTone(body?.tone) ? body.tone : 'professional'

  const application = await prisma.jobApplication.findFirst({
    where: { id, userId },
    include: { resume: { select: { evidence: true } } },
  })
  if (!application) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  }
  if (!application.optimizedStructured) {
    return NextResponse.json({ error: 'Tailor your resume for this job first.' }, { status: 400 })
  }

  const rate = checkRateLimit(`cover:${userId}`)
  if (!rate.allowed) {
    return NextResponse.json(rateLimitResponseBody(rate.retryAfterSeconds), {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSeconds) },
    })
  }

  const ceiling = await checkDailyCeiling(userId, 'coverLetter')
  if (!ceiling.allowed) {
    await track('limit_hit', { kind: 'daily_cover_letter' }, userId)
    return NextResponse.json({ success: false, error: ceiling.message }, { status: 429 })
  }

  const ai = await getAIBudget(userId)
  const paused = await aiPausedCheck(ai, userId, 'cover_letter')
  if (paused) return NextResponse.json(paused, { status: 429 })

  // Reserve one use atomically before the model call; given back if nothing is saved.
  const quota = await getCoverLetterQuota(userId)
  const reservation = quota.allowed ? await reserveMonthly(userId, 'coverLetter', quota.isPro) : null
  if (!reservation) {
    await track('limit_hit', { kind: 'cover_letter' }, userId)
    return NextResponse.json(
      {
        success: false,
        error: `Free accounts get ${FREE_COVER_LETTERS_PER_MONTH} cover letter a month. Go Pro for a letter with every application: ${GO_PRO_OFFERS}. ${monthlyResetNote()}`,
        upgradeRequired: true,
      },
      { status: 402 }
    )
  }

  // The master as it was when this version was tailored, so the letter and the resume agree.
  const master = (application.originalContent ?? {}) as MasterResume
  const tailored = masterToParsed(application.optimizedStructured as Record<string, unknown>)

  const start = Date.now()
  const { run, usage } = collectUsage(() =>
    generateCoverLetter({
      master: buildTailorInput(master),
      tailoredText: recruiterText(application.optimizedStructured),
      candidateName: tailored.contact.fullName,
      job: { title: application.jobTitle, company: application.company, description: application.jobDescription },
      tone,
      extraFacts: evidenceFacts(application.resume.evidence),
    }),
    ai.scope
  )
  let letter: StoredCoverLetter
  try {
    letter = await run
  } catch (error) {
    await reservation.release()
    await ai.settle(usage().costUsd)
    await track(
      'ai_error',
      {
        feature: 'cover_letter',
        kind: error instanceof CoverLetterError ? error.kind : 'unexpected',
        status: error instanceof CoverLetterError ? error.status : 500,
        ...usageProps(usage()),
      },
      userId
    )
    if (error instanceof CoverLetterError) {
      console.error('❌ Cover letter error:', error.message)
      return NextResponse.json({ success: false, error: error.userMessage }, { status: error.status })
    }
    console.error('❌ Cover letter error:', error)
    return NextResponse.json({ success: false, error: "We couldn't write the letter. Please try again." }, { status: 500 })
  }

  await ai.settle(usage().costUsd)
  const updated = await prisma.jobApplication
    .update({
      where: { id: application.id },
      data: { coverLetter: letter as unknown as Prisma.InputJsonValue, coverLetterUpdatedAt: new Date() },
    })
    .catch(async (error) => {
      console.error('❌ Cover letter save failed:', error)
      await reservation.release()
      return null
    })
  if (!updated) {
    return NextResponse.json({ success: false, error: "We wrote the letter but couldn't save it. Please try again. This one didn't count." }, { status: 500 })
  }
  await track('cover_letter_generated', { ms: msSince(start), tone, ...usageProps(usage()) }, userId)

  return NextResponse.json({
    success: true,
    application: toApplicationDetail(updated),
    coverLetterQuota: quotaDTO({ ...quota, used: quota.used + 1, remaining: Math.max(0, quota.remaining - 1), allowed: quota.used + 1 < quota.limit }),
  })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => null)
  if (!body || typeof body.text !== 'string') {
    return NextResponse.json({ error: 'text is required' }, { status: 400 })
  }
  if (body.text.length > MAX_TEXT) {
    return NextResponse.json({ error: 'That letter is too long.' }, { status: 400 })
  }

  const application = await prisma.jobApplication.findFirst({ where: { id, userId: session.user.id } })
  if (!application) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 })
  }
  const existing = readStoredCoverLetter(application.coverLetter)
  if (!existing) {
    return NextResponse.json({ error: 'Write the letter first.' }, { status: 400 })
  }

  const next: StoredCoverLetter = {
    ...existing,
    text: body.text,
    tone: isCoverLetterTone(body.tone) ? body.tone : existing.tone,
    edited: true,
  }
  const now = new Date()
  await prisma.jobApplication.update({
    where: { id: application.id },
    data: { coverLetter: next as unknown as Prisma.InputJsonValue, coverLetterUpdatedAt: now },
  })
  return NextResponse.json({ success: true, coverLetter: next, coverLetterUpdatedAt: now.toISOString() })
}
