import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { applyTailorOutput, buildTailorInput, callTailorModel, TailorError } from '@/lib/tailor';
import { factGuard } from '@/lib/fact-guard';
import { coverageReport } from '@/lib/keyword-coverage';
import { buildChanges } from '@/lib/tailor-changes';
import { getTailorQuota, reserveMonthly } from '@/lib/tailor-quota';
import { checkRateLimit, rateLimitResponseBody } from '@/lib/rate-limit';
import { FREE_TAILORS_PER_MONTH, INPUT_LIMITS, INPUT_LIMIT_MESSAGES, GO_PRO_OFFERS, TAILOR_FIELD_LIMITS as L } from '@/lib/plans';
import { clip, clipList, httpUrlOrNull } from '@/lib/input';
import { checkDailyCeiling } from '@/lib/daily-ceiling';
import { collectUsage, usageProps } from '@/lib/ai-usage';
import { aiPausedCheck, getAIBudget } from '@/lib/ai-cap';
import { msSince, track } from '@/lib/track';
import { rewardReferral } from '@/lib/referrals';
import { ndjsonResponse, type StreamEvent } from '@/lib/ndjson';
import { toApplicationDetail } from '@/lib/application-dto';
import { evidenceFacts } from '@/lib/evidence-shared';
import { savedJobKeywords } from '@/lib/job-keywords';
import { cleanJobUrl } from '@/lib/job-url';
import { cleanKeywords } from '@/lib/skill-check';
import { startingPoint } from '@/lib/receipt';
import type { TailorCategoryScores, TailorReport } from '@/types/tailor';

export const runtime = 'nodejs';
export const maxDuration = 300; // Vercel Pro; Opus 5.5 thinks on every call

// The Resume row is the MASTER. Tailoring reads from it and writes the result to a
// JobApplication; it never writes the master's structured fields.
//
// Clients that send `Accept: application/x-ndjson` get a stream of real stages
// (reading -> rewriting -> checking -> saving) ending in { type: 'done' }; everyone
// else gets one JSON response. Auth, quota and validation errors are plain JSON either way.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: resumeId } = await params;

  let requestData;
  try {
    requestData = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request data', success: false }, { status: 400 });
  }

  const { description, jobDescription, applicationId: requestedApplicationId } = requestData;

  // Short fields go into the prompt and the DB: clip them. Accept both company and
  // companyName for backwards compatibility.
  const jobTitle = clip(requestData.jobTitle, L.jobTitle);
  const actualCompanyName = clip(requestData.company || requestData.companyName, L.company);
  const location = clip(requestData.location, L.location);
  const extraContext = clip(requestData.extraContext, L.extraContext) || undefined;
  const contextTags = clipList(requestData.contextTags, L.contextTags, L.contextTagChars);
  // The fit check's keywords, when the Tailor card ran one: the tailor aims at the same list
  // and scores against it, so the fit score and the Keywords tab agree.
  const fitKeywords = Array.isArray(requestData.targetKeywords)
    ? cleanKeywords((requestData.targetKeywords as unknown[]).filter((k): k is string => typeof k === 'string'))
    : [];
  let targetKeywords = fitKeywords.length >= 5 ? fitKeywords : undefined;
  const jobUrl = httpUrlOrNull(typeof requestData.jobUrl === 'string' ? cleanJobUrl(requestData.jobUrl) : requestData.jobUrl, L.jobUrl);
  const actualJobDescription = description || jobDescription;

  if (!jobTitle || !actualCompanyName || !actualJobDescription) {
    return NextResponse.json({ error: 'Add the job title, company and description first.' }, { status: 400 });
  }
  if (typeof actualJobDescription !== 'string' || actualJobDescription.length > INPUT_LIMITS.jobDescriptionChars) {
    return NextResponse.json({ error: INPUT_LIMIT_MESSAGES.jobDescription, success: false }, { status: 413 });
  }

  const resume = await prisma.resume.findUnique({
    where: { id: resumeId }
  });

  if (!resume || !resume.isActive) {
    return NextResponse.json({ error: "We couldn't find that resume. Reload the page and pick it again." }, { status: 404 });
  }
  if (resume.userId !== session.user.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = resume.userId;
  // No fit list (it hadn't finished, or failed): reuse this job's list from a past tailor.
  targetKeywords ??= (await savedJobKeywords(userId, actualJobDescription, typeof requestData.matchId === 'string' ? requestData.matchId : null)) ?? undefined;

  const rate = checkRateLimit(`tailor:${userId}`);
  if (!rate.allowed) {
    return NextResponse.json(rateLimitResponseBody(rate.retryAfterSeconds), {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSeconds) }
    });
  }

  const ceiling = await checkDailyCeiling(userId, 'tailor');
  if (!ceiling.allowed) {
    await track('limit_hit', { kind: 'daily_tailor' }, userId);
    return NextResponse.json({ success: false, error: ceiling.message }, { status: 429 });
  }

  // AI cap: past 100% of this period's allowance, AI pauses until the reset date.
  const ai = await getAIBudget(userId);
  const paused = await aiPausedCheck(ai, userId, 'tailor');
  if (paused) return NextResponse.json(paused, { status: 429 });

  // Enforce the monthly limit BEFORE spending a model call: reserve one use atomically
  // (parallel requests can't all pass), and give it back if nothing gets saved.
  const quota = await getTailorQuota(userId);
  const reservation = quota.allowed ? await reserveMonthly(userId, 'tailor', quota.isPro) : null;
  if (!reservation) {
    await track('limit_hit', { kind: 'tailor' }, userId);
    return NextResponse.json({
      success: false,
      error: `You've used all ${FREE_TAILORS_PER_MONTH} free tailored resumes this month. Go Pro to tailor for every job: ${GO_PRO_OFFERS}.`,
      upgradeRequired: true,
      used: quota.used,
      limit: quota.limit
    }, { status: 402 });
  }

  const master = {
    contactInfo: resume.contactInfo,
    professionalSummary: resume.professionalSummary,
    workExperience: resume.workExperience,
    education: resume.education,
    skills: resume.skills,
    projects: resume.projects,
    additionalSections: resume.additionalSections
  };

  const input = buildTailorInput(master);
  const evidence = evidenceFacts(resume.evidence);
  if (evidence.length > 0) input.evidence = evidence;
  if (input.roles.length === 0 && input.education.length === 0 && input.projects.length === 0) {
    await reservation.release();
    return NextResponse.json({
      error: 'Your resume has no roles, projects or education yet. Add them first.'
    }, { status: 400 });
  }

  let saved = false;
  const run = async (send: (event: StreamEvent) => void) => {
    try {
      await tailor(send);
    } finally {
      if (!saved) await reservation.release();
    }
  };

  const tailor = async (send: (event: StreamEvent) => void) => {
    send({ type: 'stage', stage: 'reading' });
    send({ type: 'stage', stage: 'rewriting' });

    const start = Date.now();
    const { run: modelRun, usage } = collectUsage(() =>
      callTailorModel(
        input,
        { title: jobTitle, company: actualCompanyName, description: actualJobDescription, location },
        { extraContext, contextTags: contextTags.length ? contextTags : undefined, targetKeywords }
      ),
      ai.scope
    );
    let modelResult;
    try {
      modelResult = await modelRun;
    } catch (error) {
      await ai.settle(usage().costUsd);
      await track('ai_error', {
        feature: 'tailor',
        kind: error instanceof TailorError ? error.kind : 'unexpected',
        status: error instanceof TailorError ? error.status : 500,
        ...usageProps(usage())
      }, userId);
      if (error instanceof TailorError) {
        console.error('❌ Tailor model error:', error.message);
        send({ type: 'error', status: error.status, error: error.userMessage });
        return;
      }
      throw error;
    }

    await ai.settle(usage().costUsd);
    send({ type: 'stage', stage: 'checking' });
    const { cleaned, warnings } = factGuard(input, targetKeywords ? { ...modelResult.output, targetKeywords } : modelResult.output);
    const coverage = coverageReport(input, cleaned);
    // Where this job started before the skill check added answers, when the card sent it.
    const fitStart = targetKeywords ? startingPoint(requestData.start, coverage.master, cleaned.targetKeywords) : null;
    const tailoredResume = applyTailorOutput(master, input, cleaned);
    const changes = buildChanges(input, cleaned);

    send({ type: 'stage', stage: 'saving' });
    const categoryScores: TailorCategoryScores = {
      keywordCoverageMaster: coverage.master.score,
      keywordCoverageTailored: coverage.tailored.score,
      ...(fitStart ? { keywordCoverageStart: fitStart.score } : {})
    };
    const report: TailorReport = {
      version: 'tailor-v3',
      model: modelResult.model,
      warnings,
      missingKeywords: coverage.tailored.missing,
      bulletReasons: Object.fromEntries([
        ...cleaned.roles.map((r) => [r.id, r.bullets] as const),
        ...cleaned.projects.map((p) => [p.id, p.bullets] as const)
      ]),
      changes,
      targetKeywords: cleaned.targetKeywords,
      presentBefore: coverage.master.present,
      ...(fitStart ? { presentStart: fitStart.present } : {}),
      presentAfter: coverage.tailored.present,
      relatedAfter: coverage.tailored.related,
      jobLocation: location
    };

    const applicationData = {
      jobDescription: actualJobDescription,
      originalContent: master as Prisma.InputJsonValue, // master snapshot at tailor time
      optimizedContent: cleaned as unknown as Prisma.InputJsonValue,
      optimizedStructured: tailoredResume as unknown as Prisma.InputJsonValue,
      matchScore: coverage.tailored.score,
      categoryScores: categoryScores as unknown as Prisma.InputJsonValue,
      keywords: cleaned.targetKeywords,
      suggestions: report as unknown as Prisma.InputJsonValue,
      analysisVersion: 'tailor-v3',
      lastAnalyzed: new Date()
    };

    // Re-tailor an explicit application (or tailor a job that was only on the tracker);
    // otherwise every tailor is its own application (the Recent drawer lists them all).
    // A match saved to the tracker (still untailored) becomes that card instead of a second one.
    const savedMatchAppId =
      !requestedApplicationId && typeof requestData.matchId === 'string'
        ? (await prisma.jobMatch.findFirst({ where: { id: requestData.matchId, userId }, select: { applicationId: true } }).catch(() => null))?.applicationId
        : null;
    const savedDraft = savedMatchAppId
      ? await prisma.jobApplication.findFirst({ where: { id: savedMatchAppId, userId, status: 'DRAFT' }, select: { id: true } })
      : null;
    const reuseId = requestedApplicationId ?? savedDraft?.id ?? null;
    const existingApplication = reuseId
      ? await prisma.jobApplication.findFirst({ where: { id: String(reuseId), userId } })
      : null;

    const application = existingApplication
      ? await prisma.jobApplication.update({
          where: { id: existingApplication.id },
          data: {
            ...applicationData,
            resumeId,
            // Don't pull a card back to Saved on the tracker because it was re-tailored.
            ...(existingApplication.status === 'DRAFT' ? { status: 'OPTIMIZED' as const, statusUpdatedAt: new Date() } : {})
          }
        })
      : await prisma.jobApplication.create({
          data: {
            ...applicationData,
            status: 'OPTIMIZED' as const,
            statusUpdatedAt: new Date(),
            userId,
            resumeId,
            jobTitle,
            company: actualCompanyName,
            jobUrl
          }
        });

    // Saved: keep the reserved use. Re-tailoring counts too.
    saved = true;
    await track('tailored', {
      ms: msSince(start),
      coverageBefore: coverage.master.score,
      ...(fitStart ? { coverageStart: fitStart.score } : {}),
      coverageAfter: coverage.tailored.score,
      warnings: warnings.length,
      retailor: !!existingApplication,
      ...usageProps(usage())
    }, userId);
    // Bookkeeping only: the application is saved and counted, so a failure here must not
    // turn a finished tailor into an error.
    await prisma.resume.update({
      where: { id: resumeId },
      data: { lastOptimized: new Date() }
    }).catch((error) => console.error('[tailor] lastOptimized update failed:', error));

    // A friend invited them: the first finished tailor gives both of them Pro days.
    const referralDays = await rewardReferral(userId);

    send({
      type: 'done',
      result: {
        application: toApplicationDetail(application),
        tailorsRemaining: quota.limit === Infinity ? null : Math.max(0, quota.remaining - 1),
        referralDays
      }
    });
  };

  if ((request.headers.get('accept') || '').includes('application/x-ndjson')) {
    return ndjsonResponse(run);
  }

  // Plain JSON: collect the stream's final event.
  let final: StreamEvent | null = null;
  try {
    await run((event) => {
      if (event.type !== 'stage') final = event;
    });
  } catch (error) {
    console.error('❌ Tailoring error:', error);
    return NextResponse.json({ error: "Tailoring failed. Please try again; this didn't count toward your limit.", success: false }, { status: 500 });
  }
  const result = final as StreamEvent | null;
  if (!result || result.type !== 'done') {
    return NextResponse.json(
      { error: result?.type === 'error' ? result.error : "Tailoring failed. Please try again; this didn't count toward your limit.", success: false },
      { status: result?.type === 'error' ? result.status : 500 }
    );
  }
  const done = result.result as { application: ReturnType<typeof toApplicationDetail>; tailorsRemaining: number | null };
  return NextResponse.json({
    success: true,
    applicationId: done.application.id,
    application: done.application,
    tailorsRemaining: done.tailorsRemaining
  });
}
