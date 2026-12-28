// POST /api/resumes/parse
//   multipart/form-data { file }   (PDF or DOCX, max 4 MB, see INPUT_LIMITS)
//   application/json { text }      (pasted resume)
// Either may carry `replaces: <resumeId>`: the new master becomes the active one and the
// old one is hidden (kept, listed in Manage resumes, deletable).
// Parses, validates, and saves a new master resume. Responds with an NDJSON stream of
// real stages (see src/lib/ndjson.ts) ending in { type: 'done', result: MasterResumeDTO }
// or { type: 'error' }. Nothing is saved if parsing fails.
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import type { Prisma } from '@prisma/client'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getAccess } from '@/lib/entitlements'
import { FREE_MAX_MASTER_RESUMES, INPUT_LIMITS, INPUT_LIMIT_MESSAGES, masterResumeLimitFor } from '@/lib/plans'
import { checkDailyCeiling } from '@/lib/daily-ceiling'
import { collectUsage, usageProps } from '@/lib/ai-usage'
import { aiPausedCheck, getAIBudget } from '@/lib/ai-cap'
import { msSince, track } from '@/lib/track'
import { checkRateLimit, rateLimitResponseBody } from '@/lib/rate-limit'
import { incrementResumeCount } from '@/lib/resume-count'
import { generateStorageKey, uploadToStorage } from '@/lib/storage'
import { detectResumeKind } from '@/lib/upload-kind'
import { parseResume, ResumeParseError, type ParseInput } from '@/lib/parse-resume'
import { carryTitles } from '@/lib/feed/match'
import { parsedToMaster } from '@/lib/master-resume'
import { CURRENT_PARSER_VERSION, toMasterDTO } from '@/lib/master-dto'
import { ndjsonResponse } from '@/lib/ndjson'

export const runtime = 'nodejs'
export const maxDuration = 300 // Vercel Pro; Opus 5.5 thinks on every call

const PDF = 'application/pdf'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const NOT_A_RESUME_FILE = 'Upload a PDF or DOCX (older .doc files: save as PDF first), or paste your resume text.'

const titleFrom = (name: string) => name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Resume'

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const rate = checkRateLimit(`parse:${userId}`)
  if (!rate.allowed) {
    return NextResponse.json(rateLimitResponseBody(rate.retryAfterSeconds), {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSeconds) },
    })
  }

  const ceiling = await checkDailyCeiling(userId, 'parse')
  if (!ceiling.allowed) {
    await track('limit_hit', { kind: 'daily_parse' }, userId)
    return NextResponse.json({ error: ceiling.message }, { status: 429 })
  }

  const ai = await getAIBudget(userId)
  const paused = await aiPausedCheck(ai, userId, 'parse')
  if (paused) return NextResponse.json({ error: paused.error, aiPaused: true, resetAt: paused.resetAt }, { status: 429 })

  const masterLimit = masterResumeLimitFor((await getAccess(userId)).isPro)
  if (masterLimit !== Infinity) {
    const active = await prisma.resume.count({ where: { userId, isActive: true } })
    if (active >= masterLimit) {
      await track('limit_hit', { kind: 'master_resumes' }, userId)
      return NextResponse.json(
        {
          error: `Free accounts can keep up to ${FREE_MAX_MASTER_RESUMES} resumes. Delete one in Manage resumes (account menu) to add another, or go Pro to keep more.`,
          upgradeRequired: true,
        },
        { status: 403 }
      )
    }
  }

  // ----- read input -----
  let input: ParseInput
  let file: File | null = null
  let replaces: string | null = null
  const contentType = request.headers.get('content-type') || ''
  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData()
      const value = form.get('file')
      const replacesValue = form.get('replaces')
      if (typeof replacesValue === 'string' && replacesValue) replaces = replacesValue
      if (!(value instanceof File)) return NextResponse.json({ error: 'No file provided' }, { status: 400 })
      file = value
      if (file.size > INPUT_LIMITS.resumeFileBytes) return NextResponse.json({ error: INPUT_LIMIT_MESSAGES.resumeFile }, { status: 413 })
      if (file.size === 0) {
        return NextResponse.json({ error: 'That file is empty. Export it again, or paste your resume text instead.' }, { status: 400 })
      }
      // Trust the bytes, not the file name or MIME type.
      const buffer = Buffer.from(await file.arrayBuffer())
      const kind = detectResumeKind(buffer)
      if (!kind) return NextResponse.json({ error: NOT_A_RESUME_FILE }, { status: 400 })
      input = { kind, buffer, filename: file.name }
    } else {
      const body = await request.json()
      const text = typeof body?.text === 'string' ? body.text : ''
      if (typeof body?.replaces === 'string' && body.replaces) replaces = body.replaces
      if (text.length > INPUT_LIMITS.resumeTextChars) return NextResponse.json({ error: INPUT_LIMIT_MESSAGES.resumeText }, { status: 413 })
      input = { kind: 'text', text }
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  return ndjsonResponse(async (send) => {
    const start = Date.now()
    const { run, usage } = collectUsage(() => parseResume(input, { onStage: (stage) => send({ type: 'stage', stage }) }), ai.scope)
    let result
    try {
      result = await run
    } catch (error) {
      await ai.settle(usage().costUsd)
      const kind = error instanceof ResumeParseError ? error.kind : 'unexpected'
      await track('resume_parsed', { ok: false, ms: msSince(start), source: input.kind, kind, ...usageProps(usage()) }, userId)
      if (error instanceof ResumeParseError) {
        console.error('[parse] failed:', error.message)
        send({ type: 'error', status: error.status, error: error.userMessage })
        return
      }
      throw error
    }
    await ai.settle(usage().costUsd)
    await track('resume_parsed', { ok: true, ms: msSince(start), source: input.kind, needsReview: result.needsReview.length, ...usageProps(usage()) }, userId)

    send({ type: 'stage', stage: 'saving' })

    // Keep the original file for the user's records. A storage hiccup shouldn't throw
    // away a good parse, so it's logged and skipped.
    let storageKey: string | null = null
    if (file && input.kind !== 'text') {
      const key = generateStorageKey(userId, input.kind)
      const upload = await uploadToStorage(input.buffer, key, input.kind === 'pdf' ? PDF : DOCX).catch((error) => ({ success: false, error: String(error) }))
      if (upload.success) storageKey = key
      else console.error('[parse] storage upload failed, saving without file:', upload.error)
    }

    const master = parsedToMaster(result.resume)
    const now = new Date()
    const title = file ? titleFrom(file.name) : result.resume.contact.fullName ? `${result.resume.contact.fullName} (pasted)` : 'Pasted resume'
    // A re-upload replaces the master but not what the user told us: evidence answers are
    // keyed by bullet text, so they carry over as they are and later tailors keep using them.
    // Same for the template, the match preferences (target titles, workplace) and the matches
    // themselves (saved, dismissed, seen, "Tailored" links), moved below in one transaction.
    const carried = replaces ? await prisma.resume.findFirst({ where: { id: replaces, userId }, select: { evidence: true, templateId: true } }) : null
    const row = await prisma.$transaction(async (tx) => {
    const row = await tx.resume.create({
      data: {
        userId,
        title,
        ...(carried?.evidence ? { evidence: carried.evidence as Prisma.InputJsonValue } : {}),
        ...(carried?.templateId ? { templateId: carried.templateId } : {}),
        ...(master as unknown as Record<string, Prisma.InputJsonValue>),
        currentContent: result.resume as unknown as Prisma.InputJsonValue,
        originalContent: {
          rawText: result.sourceText,
          parse: {
            version: 'parse-v1',
            model: result.model,
            needsReview: result.needsReview,
            parsedAt: now.toISOString(),
          },
          metadata: {
            source: input.kind,
            originalFileName: file?.name ?? null,
            fileSize: file?.size ?? null,
            uploadedAt: now.toISOString(),
          },
        } as unknown as Prisma.InputJsonValue,
        structuredDataVersion: 'parse-v1',
        parserVersion: CURRENT_PARSER_VERSION,
        lastStructuredUpdate: now,
        wordCount: result.sourceText.split(/\s+/).filter(Boolean).length,
        s3Key: storageKey,
        s3Bucket: storageKey ? 'resumes' : null,
        originalFileName: file?.name ?? null,
        fileSize: file?.size ?? null,
        contentType: file ? (input.kind === 'pdf' ? PDF : DOCX) : 'text/plain',
      },
    })
    if (carried && replaces && replaces !== row.id) {
      const prefs = await tx.feedPrefs.findUnique({ where: { resumeId: replaces } })
      if (prefs) {
        await tx.feedPrefs.create({ data: { resumeId: row.id, userId, targetTitles: carryTitles(prefs.targetTitles, result.resume), workplace: prefs.workplace, matchedAt: prefs.matchedAt } })
      }
      // The new row has no matches yet, so moving them can't hit the [resumeId, jobId] unique.
      await tx.jobMatch.updateMany({ where: { userId, resumeId: replaces }, data: { resumeId: row.id } })
      // updateMany scopes it to this user's own resume; a foreign id is a no-op.
      await tx.resume.updateMany({ where: { id: replaces, userId, isActive: true }, data: { hiddenAt: now } })
    }
    return row
    })
    await incrementResumeCount(userId)

    send({ type: 'done', result: toMasterDTO(row) })
  })
}
