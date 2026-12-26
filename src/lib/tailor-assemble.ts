// The part of a tailor that happens after the model answers: fact guard, keyword coverage,
// the tailored resume, the change list and the saved report. Shared by the tailor route and
// the one-time auto tailor (src/lib/auto-tailor.ts) so both save the same shape.
import type { Prisma } from '@prisma/client'
import { applyTailorOutput, type buildTailorInput, type MasterResume } from '@/lib/tailor'

type TailorInput = ReturnType<typeof buildTailorInput>
import { factGuard } from '@/lib/fact-guard'
import { coverageReport } from '@/lib/keyword-coverage'
import { buildChanges } from '@/lib/tailor-changes'
import { startingPoint } from '@/lib/receipt'
import { fitBaseFor, fitKeyOf } from '@/lib/fit'
import type { Level } from '@/lib/feed/fitting-shared'
import { masterToParsed } from '@/lib/master-resume'
import type { TailorCategoryScores, TailorOutput, TailorReport } from '@/types/tailor'

export function assembleTailor(opts: {
  master: MasterResume
  input: TailorInput
  output: TailorOutput
  model: string
  jobDescription: string
  location: string
  targetKeywords?: string[]
  /** The job's title and the titles they search for: the fit % needs them (src/lib/fit.ts). */
  jobTitle: string
  targetTitles?: string[]
  levels?: Level[]
  /** The skill check's "where this job started" from the Tailor card; absent for an auto tailor. */
  start?: unknown
}) {
  const { master, input, output, targetKeywords } = opts
  const { cleaned, warnings } = factGuard(input, targetKeywords ? { ...output, targetKeywords } : output)
  const coverage = coverageReport(input, cleaned)
  const fitStart = targetKeywords ? startingPoint(opts.start, coverage.master, cleaned.targetKeywords) : null
  const tailoredResume = applyTailorOutput(master, input, cleaned)
  const changes = buildChanges(input, cleaned)

  const categoryScores: TailorCategoryScores = {
    keywordCoverageMaster: coverage.master.score,
    keywordCoverageTailored: coverage.tailored.score,
    ...(fitStart ? { keywordCoverageStart: fitStart.score } : {}),
    fitBase: fitBaseFor(opts.jobTitle, masterToParsed(master), opts.targetTitles ?? [], opts.levels ?? []),
    fitKey: fitKeyOf(opts.targetTitles ?? [], opts.levels ?? []),
  }
  const report: TailorReport = {
    version: 'tailor-v3',
    model: opts.model,
    warnings,
    missingKeywords: coverage.tailored.missing,
    bulletReasons: Object.fromEntries([
      ...cleaned.roles.map((r) => [r.id, r.bullets] as const),
      ...cleaned.projects.map((p) => [p.id, p.bullets] as const),
    ]),
    changes,
    targetKeywords: cleaned.targetKeywords,
    presentBefore: coverage.master.present,
    ...(fitStart ? { presentStart: fitStart.present } : {}),
    presentAfter: coverage.tailored.present,
    relatedAfter: coverage.tailored.related,
    jobLocation: opts.location,
  }
  const applicationData = {
    jobDescription: opts.jobDescription,
    originalContent: master as Prisma.InputJsonValue, // master snapshot at tailor time
    optimizedContent: cleaned as unknown as Prisma.InputJsonValue,
    optimizedStructured: tailoredResume as unknown as Prisma.InputJsonValue,
    matchScore: coverage.tailored.score,
    categoryScores: categoryScores as unknown as Prisma.InputJsonValue,
    keywords: cleaned.targetKeywords,
    suggestions: report as unknown as Prisma.InputJsonValue,
    analysisVersion: 'tailor-v3',
    lastAnalyzed: new Date(),
  }
  return { cleaned, warnings, coverage, fitStart, applicationData }
}

// Things the user made on top of a tailor (application answers, interview prep) live in the
// same `suggestions` JSON as the tailor report. A re-tailor writes a fresh report, so carry
// them over or "Update this resume" silently deletes work (and free quota spent on it).
const USER_EXTRAS = ['answers', 'interviewPrep'] as const

export function keepUserExtras(previous: unknown, next: Prisma.InputJsonValue): Prisma.InputJsonValue {
  if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return next
  if (!next || typeof next !== 'object' || Array.isArray(next)) return next
  const prev = previous as Record<string, unknown>
  const kept: Record<string, unknown> = {}
  for (const key of USER_EXTRAS) if (prev[key] !== undefined && prev[key] !== null) kept[key] = prev[key]
  return Object.keys(kept).length ? ({ ...(next as Record<string, unknown>), ...kept } as Prisma.InputJsonValue) : next
}
