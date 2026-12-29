// POST multipart { job, resumeText? , file?, useSaved? } -> how well the resume fits the job:
// { score, verdict, present, related, missing }. Public: no account, nothing stored.
// The resume is read with plain text extraction (no model); the job's keyword list is one
// free-tier model call (src/lib/public-fit.ts has the cost and abuse guards).
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { extractJobKeywords, extractJobKeywordTerms, SkillCheckError } from '@/lib/skill-check'
import { collectUsage, usageProps } from '@/lib/ai-usage'
import { getPublicAIScope } from '@/lib/ai-cap'
import { track } from '@/lib/track'
import { checkRateLimit } from '@/lib/rate-limit'
import { visitorId, visitorOverLimit } from '@/lib/visitor'
import { INPUT_LIMITS, INPUT_LIMIT_MESSAGES } from '@/lib/plans'
import { detectResumeKind } from '@/lib/upload-kind'
import { extractDocxText, extractPdfText, UnreadableFileError } from '@/lib/resume-source-text'
import {
  MIN_JOB_CHARS,
  MIN_RESUME_CHARS,
  PUBLIC_FIT_LIMIT_MESSAGE,
  PUBLIC_FIT_VISITOR_HOURLY,
  PUBLIC_FIT_VISITOR_MESSAGE,
  RELATED_CREDIT,
  cachedAlternates,
  cachedKeywords,
  rememberAlternates,
  jobKey,
  publicFit,
  publicFitOpen,
  savedResumeText,
  rememberKeywords,
} from '@/lib/public-fit'

export const runtime = 'nodejs'
export const maxDuration = 60

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

function visitorKey(request: NextRequest): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  return `fit:${ip}`
}

export async function POST(request: NextRequest) {
  const limit = checkRateLimit(visitorKey(request))
  if (!limit.allowed) return fail('Easy there. Try again in a few minutes, or sign up free to keep going.', 429)

  const form = await request.formData().catch(() => null)
  if (!form) return fail('Something went wrong sending that. Please try again.')

  const job = String(form.get('job') ?? '').slice(0, INPUT_LIMITS.jobDescriptionChars)
  if (job.trim().length < MIN_JOB_CHARS) return fail('Paste the whole job post: the duties and requirements, not just the title.')

  let resumeText = String(form.get('resumeText') ?? '').slice(0, INPUT_LIMITS.resumeTextChars)
  const file = form.get('file')
  if (file instanceof File && file.size > 0) {
    if (file.size > INPUT_LIMITS.resumeFileBytes) return fail(INPUT_LIMIT_MESSAGES.resumeFile, 413)
    const buffer = Buffer.from(await file.arrayBuffer())
    const kind = detectResumeKind(buffer)
    if (!kind) return fail('That file isn’t a PDF or Word document. Upload one of those, or paste your resume text.')
    try {
      resumeText = (kind === 'pdf' ? await extractPdfText(buffer) : await extractDocxText(buffer)).slice(0, INPUT_LIMITS.resumeTextChars)
    } catch (error) {
      if (error instanceof UnreadableFileError) return fail(error.userMessage ?? error.message)
      console.error('[fit] could not read file:', (error as Error)?.message)
      return fail("We couldn't read that file. Paste your resume text instead.")
    }
  }
  if (form.get('useSaved') === '1' && !resumeText.trim()) {
    // Signed in: score the resume we already hold, no upload and no parse.
    const session = await getServerSession(authOptions)
    if (session?.user?.id) {
      const saved = await prisma.resume.findFirst({
        where: { userId: session.user.id, isActive: true, hiddenAt: null },
        orderBy: { updatedAt: 'desc' },
        select: { originalContent: true },
      })
      resumeText = savedResumeText(saved?.originalContent).slice(0, INPUT_LIMITS.resumeTextChars)
    }
  }
  if (resumeText.trim().length < MIN_RESUME_CHARS) {
    // A file went in but no text came out: a scan or an image-only PDF. Say so, not "add your resume".
    if (file instanceof File && file.size > 0) return fail("We couldn't find text in that file. It may be a scan or an image. Paste your resume text instead, or upload a PDF you can select text in.")
    return fail('Add your resume: upload a PDF or Word file, or paste the text.')
  }

  // Alternates mode (the job post's model call also returns honest alternates, matched locally): on when the form asks or FIT_ALTERNATES=1.
  const alts = form.get('alts') === '1' || process.env.FIT_ALTERNATES === '1'
  const key = alts ? `${jobKey(job)}:alt` : jobKey(job)
  let keywords = cachedKeywords(key)
  let alternates = alts ? cachedAlternates(key) ?? {} : undefined
  let usageExtra = {}
  if (!keywords) {
    if (!(await publicFitOpen())) return fail(PUBLIC_FIT_LIMIT_MESSAGE, 503)
    // Durable per-visitor limit (the in-memory one above resets per server instance).
    const visitor = visitorId(request)
    if (await visitorOverLimit('fit_attempt', visitor, PUBLIC_FIT_VISITOR_HOURLY, true)) return fail(PUBLIC_FIT_VISITOR_MESSAGE, 429)
    const ai = await getPublicAIScope()
    if (!ai) return fail(PUBLIC_FIT_LIMIT_MESSAGE, 503)
    // Written before the call so failures and parallel requests count toward the daily cap too.
    await track('fit_attempt', { v: visitor })
    const jobInput = { title: '', company: '', description: job }
    const { run, usage } = collectUsage(async () => {
      if (!alts) return { keywords: await extractJobKeywords(jobInput), alternates: undefined }
      return extractJobKeywordTerms(jobInput)
    }, ai.scope)
    try {
      const out = await run
      keywords = out.keywords
      alternates = out.alternates
      usageExtra = usageProps(usage())
    } catch (error) {
      await track('ai_error', { feature: 'fit_public', kind: error instanceof SkillCheckError ? error.kind : 'unexpected', ...usageProps(usage()) })
      return fail(error instanceof SkillCheckError ? error.userMessage.replace(/skill check/gi, 'fit check') : 'Something went wrong reading that job. Please try again.', 502)
    } finally {
      await ai.settle()
    }
    if (keywords.length === 0) return fail("We couldn't find any skills in that post. Paste the full job description.")
    rememberKeywords(key, keywords)
    if (alts) rememberAlternates(key, alternates ?? {})
  }

  const fit = publicFit(keywords, resumeText, alts ? { alternates, relatedCredit: RELATED_CREDIT } : {})
  await track('fit_check_public', { score: fit.score, keywords: keywords.length, alts, file: file instanceof File && file.size > 0, cached: !Object.keys(usageExtra).length, ...usageExtra })
  return NextResponse.json({ success: true, ...fit, ...(alts ? { alternates } : {}) })
}
