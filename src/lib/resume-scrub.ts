// What a deleted resume keeps. Delete is soft (tailored resumes made from the master stay
// readable, and they carry their own snapshot), but the uploaded file and the raw extracted
// text have no reason to outlive the delete, so they go right away.
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { deleteFromStorage } from '@/lib/storage'

/** originalContent without the raw extracted text (the parser's own notes stay). Pure. */
export function withoutRawText(originalContent: unknown): Prisma.InputJsonValue | undefined {
  if (!originalContent || typeof originalContent !== 'object' || Array.isArray(originalContent)) return undefined
  const { rawText: _rawText, ...rest } = originalContent as Record<string, unknown>
  return rest as Prisma.InputJsonValue
}

export async function scrubDeletedResume(resume: { id: string; s3Key: string | null; originalContent: unknown }) {
  if (resume.s3Key) {
    const res = await deleteFromStorage(resume.s3Key)
    if (!res.success) console.error(`[resume-scrub] file delete failed for resume ${resume.id}`)
  }
  const content = withoutRawText(resume.originalContent)
  await prisma.resume.update({
    where: { id: resume.id },
    data: {
      s3Key: null,
      s3Bucket: null,
      originalFileUrl: null,
      thumbnailUrl: null,
      ...(content !== undefined ? { originalContent: content } : {}),
    },
  })
}
