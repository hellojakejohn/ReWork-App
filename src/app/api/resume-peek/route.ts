// POST multipart { file? | resumeText? } -> counts from the resume's plain text (src/lib/resume-peek.ts).
// Public, no model, nothing stored: the /start page's free first look before sign-in.
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { visitorId, visitorOverLimit } from '@/lib/visitor'
import { track } from '@/lib/track'
import { INPUT_LIMITS, INPUT_LIMIT_MESSAGES } from '@/lib/plans'
import { detectResumeKind } from '@/lib/upload-kind'
import { extractDocxText, extractPdfText, UnreadableFileError } from '@/lib/resume-source-text'
import { peekNotes, peekResume } from '@/lib/resume-peek'

export const runtime = 'nodejs'
export const maxDuration = 30

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  if (!checkRateLimit(`peek:${ip}`).allowed) return fail('Easy there. Try again in a few minutes, or sign in to keep going.', 429)
  const visitor = visitorId(request)
  if (await visitorOverLimit('start_peek', visitor, 40, false)) return fail('Easy there. Try again in a little while, or sign in to keep going.', 429)
  const form = await request.formData().catch(() => null)
  if (!form) return fail('Something went wrong sending that. Please try again.')

  let text = String(form.get('resumeText') ?? '').slice(0, INPUT_LIMITS.resumeTextChars)
  const file = form.get('file')
  const hadFile = file instanceof File && file.size > 0
  if (hadFile) {
    if (file.size > INPUT_LIMITS.resumeFileBytes) return fail(INPUT_LIMIT_MESSAGES.resumeFile, 413)
    const buffer = Buffer.from(await file.arrayBuffer())
    const kind = detectResumeKind(buffer)
    if (!kind) return fail('That file isn’t a PDF or Word document. Upload one of those, or paste your resume text.')
    try {
      text = (kind === 'pdf' ? await extractPdfText(buffer) : await extractDocxText(buffer)).slice(0, INPUT_LIMITS.resumeTextChars)
    } catch (error) {
      if (error instanceof UnreadableFileError) return fail(error.userMessage ?? error.message)
      console.error('[resume-peek] could not read file:', (error as Error)?.message)
      return fail("We couldn't read that file. Paste your resume text instead.")
    }
  }
  if (hadFile && text.trim().length < 200) return fail("We couldn't find text in that file. It may be a scan or an image. Paste your resume text instead, or upload a PDF you can select text in.")
  if (text.trim().length < 200) return fail('That looks too short to be a resume. Upload a PDF or Word file, or paste the whole text.')

  const peek = peekResume(text)
  await track('start_peek', { v: visitor, file: hadFile, words: peek.words, bullets: peek.bullets })
  return NextResponse.json({ success: true, peek, notes: peekNotes(peek) })
}
