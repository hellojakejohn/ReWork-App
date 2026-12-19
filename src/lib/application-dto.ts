// What the client gets for a tailored resume (a JobApplication row).
import { masterToParsed } from '@/lib/master-resume'
import type { ApplicationStatus } from '@prisma/client'
import type { ParsedResume } from '@/types/parsed-resume'
import { readStoredCoverLetter, type StoredCoverLetter } from '@/lib/cover-letter-shared'
import { readStoredAnswers, type StoredAnswer } from '@/lib/app-answers-shared'
import { readStoredInterviewPrep, type StoredInterviewPrep } from '@/lib/interview-prep-shared'
import type { BulletChange, FactGuardWarning, KeywordCoverage, TailorCategoryScores, TailorOutput, TailorReport } from '@/types/tailor'
import { buildTailorInput, type MasterResume } from '@/lib/tailor'
import { coverageReport } from '@/lib/keyword-coverage'
import { outputWithDecisions } from '@/lib/tailor-changes'
import { payFromText } from '@/lib/pay'
import { fitBaseFromMaster, fitFrom } from '@/lib/fit'

export interface ApplicationSummaryDTO {
  id: string
  resumeId: string
  jobTitle: string
  company: string
  jobUrl: string | null
  createdAt: string
  coverageBefore: number | null
  coverageAfter: number | null
  /** Before the skill check added the user's answers; null when it added none or wasn't recorded. */
  coverageStart: number | null
  /** The fit % (title + level + keywords, src/lib/fit.ts): the one number shown. Null when unknown. */
  fitBefore: number | null
  fitAfter: number | null
  fitStart: number | null
}

/** One card on the tracker. */
export interface TrackerCardDTO extends ApplicationSummaryDTO {
  status: ApplicationStatus
  statusUpdatedAt: string
  appliedAt: string | null
  notes: string
  followUpAt: string | null // YYYY-MM-DD
  tailored: boolean
  /** A tailored resume the person has downloaded (Pickup rack tag). Known only for downloads since Dec 19: older events carry no application id. */
  downloaded?: boolean
  /** Edited bullets the person hasn't looked at yet (0 once they open the result). */
  toReview?: number
  hasCoverLetter: boolean
  /** Pay the job post names ("$120k to $150k a year"), null when it names none. */
  pay: string | null
}

export interface ApplicationDetailDTO extends ApplicationSummaryDTO {
  jobDescription: string
  jobLocation: string
  tailored: ParsedResume
  changes: BulletChange[]
  keywords: { target: string[]; presentBefore: string[]; presentStart: string[] | null; presentAfter: string[]; related: string[]; missing: string[] }
  warnings: FactGuardWarning[]
  coverLetter: StoredCoverLetter | null
  coverLetterUpdatedAt: string | null
  /** Application answers, newest first (kept in suggestions.answers). */
  answers: StoredAnswer[]
  /** Likely interview questions (kept in suggestions.interviewPrep). */
  interviewPrep: StoredInterviewPrep | null
}

interface ApplicationRowLike {
  id: string
  resumeId: string
  jobTitle: string
  company: string
  jobUrl: string | null
  jobDescription?: string
  createdAt: Date
  matchScore: number | null
  categoryScores?: unknown
  keywords?: string[]
  suggestions?: unknown
  optimizedStructured?: unknown
  originalContent?: unknown
  optimizedContent?: unknown
  coverLetter?: unknown
  coverLetterUpdatedAt?: Date | null
}

/** Title + level points: stored at tailor time, else worked out from the master snapshot. */
function baseOf(row: ApplicationRowLike, scores: Partial<TailorCategoryScores> | null): number | null {
  if (typeof scores?.fitBase === 'number') return scores.fitBase
  return fitBaseFromMaster(row.jobTitle, row.originalContent)
}

const fitOrNull = (base: number | null, keywords: number | null) => (base === null || keywords === null ? null : fitFrom(base, keywords))

export function toApplicationSummary(row: ApplicationRowLike): ApplicationSummaryDTO {
  const scores = (row.categoryScores ?? null) as Partial<TailorCategoryScores> | null
  const base = baseOf(row, scores)
  const before = typeof scores?.keywordCoverageMaster === 'number' ? scores.keywordCoverageMaster : null
  const after = typeof scores?.keywordCoverageTailored === 'number' ? scores.keywordCoverageTailored : row.matchScore
  const start = typeof scores?.keywordCoverageStart === 'number' ? scores.keywordCoverageStart : null
  return {
    fitBefore: fitOrNull(base, before),
    fitAfter: fitOrNull(base, after),
    fitStart: fitOrNull(base, start),
    id: row.id,
    resumeId: row.resumeId,
    jobTitle: row.jobTitle,
    company: row.company,
    jobUrl: row.jobUrl,
    createdAt: row.createdAt.toISOString(),
    coverageBefore: typeof scores?.keywordCoverageMaster === 'number' ? scores.keywordCoverageMaster : null,
    coverageAfter: typeof scores?.keywordCoverageTailored === 'number' ? scores.keywordCoverageTailored : row.matchScore,
    coverageStart: typeof scores?.keywordCoverageStart === 'number' ? scores.keywordCoverageStart : null,
  }
}

/**
 * Coverage re-scored with today's matcher from what the row stores (the master snapshot and
 * the tailored output with the user's Accept/Revert choices), so results saved before a
 * matcher change don't show stale lists ("Front-End missing" for "frontends"). Null when
 * the row doesn't carry its contents.
 */
function freshCoverage(row: ApplicationRowLike, report: Partial<TailorReport>, target: string[]): { master: KeywordCoverage; tailored: KeywordCoverage } | null {
  const cleaned = row.optimizedContent as TailorOutput | null | undefined
  if (!target.length || !row.originalContent || !cleaned?.roles) return null
  try {
    const output = outputWithDecisions({ ...cleaned, targetKeywords: target }, report.changes ?? [])
    return coverageReport(buildTailorInput(row.originalContent as MasterResume), output)
  } catch {
    return null
  }
}

export function toApplicationDetail(row: ApplicationRowLike): ApplicationDetailDTO {
  const report = (row.suggestions ?? {}) as Partial<TailorReport>
  const target = report.targetKeywords ?? row.keywords ?? []
  const fresh = freshCoverage(row, report, target)
  if (fresh) {
    return withKeywords(row, report, target, {
      coverageBefore: fresh.master.score,
      coverageAfter: fresh.tailored.score,
      presentBefore: fresh.master.present,
      presentAfter: fresh.tailored.present,
      related: fresh.tailored.related,
      missing: fresh.tailored.missing,
    })
  }
  const missing = report.missingKeywords ?? []
  const summary = toApplicationSummary(row)
  return withKeywords(row, report, target, {
    coverageBefore: summary.coverageBefore,
    coverageAfter: summary.coverageAfter,
    presentBefore: report.presentBefore ?? [],
    presentAfter: report.presentAfter ?? target.filter((k) => !missing.includes(k)),
    related: report.relatedAfter ?? [],
    missing,
  })
}

function withKeywords(
  row: ApplicationRowLike,
  report: Partial<TailorReport>,
  target: string[],
  k: { coverageBefore: number | null; coverageAfter: number | null; presentBefore: string[]; presentAfter: string[]; related: string[]; missing: string[] }
): ApplicationDetailDTO {
  const summary = toApplicationSummary(row)
  // The skill check's starting point counts only while it is still below the master's.
  const hasStart =
    summary.coverageStart !== null && k.coverageBefore !== null && summary.coverageStart < k.coverageBefore && Array.isArray(report.presentStart)
  const base = baseOf(row, (row.categoryScores ?? null) as Partial<TailorCategoryScores> | null)
  return {
    ...summary,
    coverageBefore: k.coverageBefore,
    coverageAfter: k.coverageAfter,
    coverageStart: hasStart ? summary.coverageStart : null,
    fitBefore: fitOrNull(base, k.coverageBefore),
    fitAfter: fitOrNull(base, k.coverageAfter),
    fitStart: hasStart ? fitOrNull(base, summary.coverageStart) : null,
    jobDescription: row.jobDescription ?? '',
    jobLocation: report.jobLocation ?? '',
    tailored: masterToParsed((row.optimizedStructured ?? {}) as Record<string, unknown>),
    changes: report.changes ?? [],
    keywords: { target, presentBefore: k.presentBefore, presentStart: hasStart ? report.presentStart! : null, presentAfter: k.presentAfter, related: k.related, missing: k.missing },
    warnings: Array.isArray(report.warnings) ? report.warnings : [],
    coverLetter: readStoredCoverLetter(row.coverLetter),
    coverLetterUpdatedAt: row.coverLetterUpdatedAt ? row.coverLetterUpdatedAt.toISOString() : null,
    answers: readStoredAnswers((report as Record<string, unknown>).answers),
    interviewPrep: readStoredInterviewPrep((report as Record<string, unknown>).interviewPrep),
  }
}

interface TrackerRowLike extends ApplicationRowLike {
  status: ApplicationStatus
  statusUpdatedAt: Date | null
  updatedAt: Date
  appliedAt: Date | null
  notes: string | null
  followUpAt: Date | null
}

export function toTrackerCard(row: TrackerRowLike): TrackerCardDTO {
  return {
    ...toApplicationSummary(row),
    status: row.status,
    statusUpdatedAt: (row.statusUpdatedAt ?? row.createdAt).toISOString(),
    appliedAt: row.appliedAt ? row.appliedAt.toISOString() : null,
    notes: row.notes ?? '',
    followUpAt: row.followUpAt ? row.followUpAt.toISOString().slice(0, 10) : null,
    tailored: !!row.optimizedStructured,
    hasCoverLetter: !!row.coverLetter,
    pay: payFromText(row.jobDescription)?.label ?? null,
  }
}
