// Auto tailor: a gift for a new user. After their FIRST set of matches, if the top match is
// Strong (80+ on the blended fit), tailor their resume for that one job in the background.
//
// Rules (Jake, Dec 17 2026):
//  - never touches the free monthly tailor (no reserveMonthly) and logs `auto_tailored`, not
//    `tailored`, so daily ceilings and the funnel keep meaning "the user tailored";
//  - runs under the user's AI cap (aiPausedCheck, cost settled onto the cap) and the global AI
//    pause, and skips a downgraded (75%+) budget;
//  - once per user, ever: an `auto_tailor_started` event is the claim, written BEFORE the model
//    call, and a failure never clears it. No retries;
//  - best match = Strong, else a Good one with a close title and a level that fits (Dec 28);
//    only an ad we hold in full counts (not an Adzuna preview or a stub); none, no work: nothing is logged.
// Server only. claimAutoTailor runs before the POST /api/feed response, finishAutoTailor inside after().
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getAIBudget, aiPausedCheck } from '@/lib/ai-cap'
import { collectUsage, usageProps } from '@/lib/ai-usage'
import { checkDailyCeiling } from '@/lib/daily-ceiling'
import { buildTailorInput, callTailorModel, TailorError, type MasterResume } from '@/lib/tailor'
import { assembleTailor } from '@/lib/tailor-assemble'
import { evidenceFacts } from '@/lib/evidence-shared'
import { savedJobKeywords } from '@/lib/job-keywords'
import { clip, httpUrlOrNull } from '@/lib/input'
import { INPUT_LIMITS, TAILOR_FIELD_LIMITS as L } from '@/lib/plans'
import { msSince, track } from '@/lib/track'
import { listMatches } from '@/lib/feed/match'
import { isThinAd } from '@/lib/feed/match-reasons'
import { searchTitles, type MatchPrefs } from '@/lib/feed/match'
import { yearsOf } from '@/lib/feed/prefilter'
import { masterToParsed } from '@/lib/master-resume'
import { loadPrefs } from '@/lib/feed/feed-server'
import { loadFitting } from '@/lib/feed/fitting'

/** A job post shorter than this is a search-engine preview, not enough to tailor against. */
export const MIN_DESCRIPTION_CHARS = 400
/** A started claim with no outcome after this long counts as dead (the function timed out). */
export const PENDING_MS = 6 * 60 * 1000

type Candidate = { fit?: string; score: number; applicationId: string | null; why?: { title: { fit: string }; level: { fits: boolean } } }

/**
 * Pure: the matches worth a free tailor, best first. Strong ones (80+), then Good ones (60+)
 * whose title is a close match and whose level fits. Never one already tailored. Order within
 * each tier is the list's own.
 */
export function autoTailorCandidates<T extends Candidate>(matches: T[]): T[] {
  const open = matches.filter((m) => !m.applicationId)
  const strong = open.filter((m) => m.fit === 'Strong' && m.score >= 80)
  const good = open.filter((m) => m.fit === 'Good' && m.score >= 60 && m.why?.title.fit === 'close' && m.why.level.fits)
  return [...strong, ...good]
}

/** Pure: the first match worth a free tailor, or null. */
export function pickAutoTailorMatch<T extends Candidate>(matches: T[]): T | null {
  return autoTailorCandidates(matches)[0] ?? null
}

/** Pure: has this user run out of "new user" status? */
// No match-run gate: the claim is already once-ever, and fitting + Refresh make a second run normal.
export function isNewUser(counts: { tailored: number; autoStarted: number }): boolean {
  return counts.tailored === 0 && counts.autoStarted === 0
}

type ResumeRow = NonNullable<Awaited<ReturnType<typeof prisma.resume.findFirst>>>

/** What the claim step hands to the background step. */
export interface AutoTailorJob {
  userId: string
  resumeId: string
  matchId: string
  ai: Awaited<ReturnType<typeof getAIBudget>>
  master: MasterResume
  input: ReturnType<typeof buildTailorInput>
  job: { title: string; company: string; location: string; description: string; url: string | null }
}

/**
 * Step 1, before the matches response goes out: is this a new user with a Strong top match
 * and room in the budget? If so, take the once-ever claim (so the list can show "tailoring..."
 * at once) and return the work. Null = do nothing. Never throws.
 */
export async function claimAutoTailor(userId: string, resume: ResumeRow, prefs: MatchPrefs): Promise<AutoTailorJob | null> {
  try {
    return await claim(userId, resume, prefs)
  } catch (error) {
    console.error('[auto-tailor] claim failed:', (error as Error)?.message)
    return null
  }
}

/** Step 2, in the background after the response. One try: a failure is logged, never retried. */
export async function finishAutoTailor(work: AutoTailorJob): Promise<void> {
  try {
    await tailorGift(work)
  } catch (error) {
    console.error('[auto-tailor] failed:', (error as Error)?.message)
    await track('auto_tailor_failed', { resumeId: work.resumeId, matchId: work.matchId, kind: 'unexpected' }, work.userId)
  }
}

async function claim(userId: string, resume: ResumeRow, prefs: MatchPrefs): Promise<AutoTailorJob | null> {
  const [tailored, autoStarted] = await Promise.all([
    prisma.event.count({ where: { userId, name: 'tailored' } }),
    prisma.event.count({ where: { userId, name: 'auto_tailor_started' } }),
  ])
  if (!isNewUser({ tailored, autoStarted })) return null

  const parsed = masterToParsed(resume)
  const wanted = searchTitles(parsed, prefs)
  const { matches } = await listMatches(prisma, userId, resume.id, 10, { wanted, years: yearsOf(parsed), levels: prefs.levels })
  // The best candidate we hold a whole ad for: a search engine's preview or a stub is not enough
  // to tailor honestly, so those are skipped and the next one is tried.
  let match: { id: string; job: { title: string; company: string; location: string; description: string | null; url: string | null } } | null = null
  for (const c of autoTailorCandidates(matches)) {
    const row = await prisma.jobMatch.findFirst({ where: { id: c.id, userId }, select: { id: true, applicationId: true, job: { select: { title: true, company: true, location: true, description: true, url: true, source: true, closedAt: true } } } })
    const j = row?.job
    if (!row || row.applicationId || !j || j.closedAt || isThinAd(j.description, j.source)) continue
    match = { id: row.id, job: j }
    break
  }
  if (!match) return null
  const job = match.job
  const description = (job.description ?? '').slice(0, INPUT_LIMITS.jobDescriptionChars)
  if (description.length < MIN_DESCRIPTION_CHARS) return null

  const master: MasterResume = {
    contactInfo: resume.contactInfo,
    professionalSummary: resume.professionalSummary,
    workExperience: resume.workExperience,
    education: resume.education,
    skills: resume.skills,
    projects: resume.projects,
    additionalSections: resume.additionalSections,
  }
  const input = buildTailorInput(master)
  const evidence = evidenceFacts(resume.evidence)
  if (evidence.length > 0) input.evidence = evidence
  if (input.roles.length === 0 && input.education.length === 0 && input.projects.length === 0) return null

  // Budget gates (before the claim: a paused cap today doesn't burn the gift).
  const ai = await getAIBudget(userId)
  if (await aiPausedCheck(ai, userId, 'auto_tailor')) return null
  if (ai.state.downgraded) return null
  if (!(await checkDailyCeiling(userId, 'tailor')).allowed) return null

  // The claim. Written before the model call; whoever's claim is oldest wins a race.
  const claimed = await prisma.event.create({ data: { name: 'auto_tailor_started', userId, props: { resumeId: resume.id, matchId: match.id } as Prisma.InputJsonObject } })
  const first = await prisma.event.findFirst({ where: { userId, name: 'auto_tailor_started' }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true } })
  if (first?.id !== claimed.id) return null

  return {
    userId,
    resumeId: resume.id,
    matchId: match.id,
    ai,
    master,
    input,
    job: { title: clip(job.title, L.jobTitle), company: clip(job.company, L.company), location: clip(job.location, L.location), description, url: job.url },
  }
}

async function tailorGift(work: AutoTailorJob): Promise<void> {
  const { userId, resumeId, matchId, ai, master, input, job } = work
  const targetKeywords = (await savedJobKeywords(userId, job.description, matchId).catch(() => null)) ?? undefined

  const start = Date.now()
  const { run: modelRun, usage } = collectUsage(
    () => callTailorModel(input, { title: job.title, company: job.company, description: job.description, location: job.location }, { targetKeywords }),
    ai.scope
  )
  let modelResult
  try {
    modelResult = await modelRun
  } catch (error) {
    await ai.settle(usage().costUsd)
    const kind = error instanceof TailorError ? error.kind : 'unexpected'
    await track('auto_tailor_failed', { resumeId, matchId, kind, ...usageProps(usage()) }, userId)
    return
  }
  await ai.settle(usage().costUsd)

  const { coverage, applicationData } = assembleTailor({ master, input, output: modelResult.output, model: modelResult.model, jobDescription: job.description, location: job.location, targetKeywords, jobTitle: job.title, targetTitles: (await loadPrefs(resumeId).catch(() => null))?.targetTitles ?? [], levels: (await loadFitting(userId)).levels })
  const application = await prisma.jobApplication.create({
    data: { ...applicationData, status: 'OPTIMIZED' as const, statusUpdatedAt: new Date(), userId, resumeId, jobTitle: job.title, company: job.company, jobUrl: httpUrlOrNull(job.url, L.jobUrl) },
    select: { id: true },
  })
  await prisma.jobMatch.update({ where: { id: matchId }, data: { applicationId: application.id } })
  await track('auto_tailored', {
    resumeId,
    matchId,
    applicationId: application.id,
    ms: msSince(start),
    coverageBefore: coverage.master.score,
    coverageAfter: coverage.tailored.score,
    ...usageProps(usage()),
  }, userId)
}

export type AutoTailorState = { state: 'pending' | 'done'; matchId: string; applicationId: string | null } | null

/** What the matches list shows for this resume: the finished gift, or one still cooking. */
export async function autoTailorState(userId: string, resumeId: string, now = new Date()): Promise<AutoTailorState> {
  // Once-ever per user, so it follows them across a re-upload; resumeId is only for the signature.
  void resumeId
  const done = await prisma.event.findFirst({ where: { userId, name: 'auto_tailored' }, orderBy: { createdAt: 'desc' } })
  if (done) {
    const p = done.props as { matchId?: string; applicationId?: string }
    if (p.matchId && p.applicationId) return { state: 'done', matchId: p.matchId, applicationId: p.applicationId }
  }
  const started = await prisma.event.findFirst({ where: { userId, name: 'auto_tailor_started' }, orderBy: { createdAt: 'desc' } })
  if (!started || now.getTime() - started.createdAt.getTime() > PENDING_MS) return null
  const failed = await prisma.event.count({ where: { userId, name: 'auto_tailor_failed', createdAt: { gte: started.createdAt } } })
  if (failed > 0) return null
  return { state: 'pending', matchId: String((started.props as { matchId?: string }).matchId ?? ''), applicationId: null }
}
