// Product analytics (server only). One row per event in the `events` table; the admin
// page reads them. track() never throws and never blocks a user action on analytics:
// a failed insert is logged and dropped.
//
// Keep props to timings, counts, outcomes and token usage. No resume text, job text,
// names or emails.
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

export type EventName =
  | 'signed_up' // { provider, source, medium?, campaign?, landing? } source from src/lib/signup-source.ts
  | 'resume_parsed' // { ok, ms, source, kind? } + usage
  | 'job_fetched' // { ok, resolver | reason } + usage when the model read the page
  | 'tailored' // { ms, coverageBefore, coverageAfter, warnings } + usage
  | 'cover_letter_generated' // { ms, tone } + usage
  | 'evidence_started' // { ok } one evidence interview run (questions generated); the daily ceiling counts these
  | 'evidence_completed' // { applied }
  | 'skill_check' // { step: keywords | place | gap, ok } one model call; the daily ceiling counts these
  | 'skill_check_applied' // { applied, kinds }
  | 'application_answer' // { ms, length, needsYou } + usage; the daily ceiling and FREE's monthly count read these
  | 'interview_prep' // { ms, questions } + usage; same
  | 'ai_usage' // model calls with no event of their own (evidence questions/rewrites)
  | 'ai_call' // { tier, provider, model, task, tokensIn, tokensOut, cachedIn, costUsd, ms, ok } one per provider call; spend source of truth
  | 'ai_inflight' // a model call running now (src/lib/ai-inflight.ts); deleted when it ends
  | 'ai_cap_band' // { band: downgrade | paused, period, percent } a user crossed 75% or 100% of their AI cap
  | 'ai_error' // { feature, kind, status }
  | 'server_error' // { feature: route or job, kind, method?, message, digest? } src/instrumentation.ts and webhook failures
  | 'upgrade_viewed' // { reason, limit } the upgrade sheet opened for a signed-in user (src/app/api/billing/viewed)
  | 'upgrade_nudge' // { where, action: shown | click } a Sprint pass nudge (src/lib/upgrade-nudge.ts)
  | 'checkout_started' // { offer, from } from = the surface the buyer clicked (src/lib/upgrade-nudge.ts checkoutFrom)
  | 'checkout_completed' // { offer }
  | 'limit_hit' // { kind }
  | 'download' // { format, doc }
  | 'apply_resume_attached' // { format, doc } the extension fetched the tailored PDF to attach to a form
  | 'account_deleted'
  | 'token_burn_quote' // { nonce, amountRaw, decimals, priceUsd, expiresAt } deleted when claimed (src/lib/token-burn.ts)
  | 'token_burn' // { usd, days, priceUsd } a burn granted Pro
  | 'apply_started' // { applicationId } Apply pressed on the Result card; the extension fills that job's form (src/lib/apply-packet.ts)
  | 'match_opened' // { first, score } a signed-in user opened a job match to tailor it (src/app/api/feed/matches/[id]); the step between feed_match and tailored
  | 'feed_match' // { resumeId, ok, searched, workdayJobs, workdayErrors?, pool, scored, extracted, fetched, skippedNoBudget, ms, feedUsd } one match run (src/lib/feed/feed-server.ts)
  | 'auto_tailor_started' // { resumeId, matchId } the once-ever claim for a new user's gift tailor (src/lib/auto-tailor.ts); never cleared, never retried
  | 'auto_tailored' // { resumeId, matchId, applicationId, ms, coverageBefore, coverageAfter } + usage; the gift finished (not a `tailored`: no free use spent)
  | 'auto_tailor_failed' // { resumeId, matchId, kind } + usage; the gift's model call failed
  | 'auto_tailor_shown' // { applicationId } the matches card showed "We tailored your resume for this one" (first time only)
  | 'auto_tailor_opened' // { applicationId } they clicked through to the before/after result
  | 'feed_filters' // { exclude: string[] } the person's saved "leave out jobs with these words in the title" (one row per user; src/lib/feed/filters.ts)
  | 'onboarding_started' // { resumeId, existing } the fitting opened (a new user's first time, or an existing user's "Update your fitting")
  | 'onboarding_step' // { step: titles | level | place | skip, n } one fitting step confirmed
  | 'onboarding_completed' // { levels, titles, workplace, skip } the fitting finished (saved from the last step)
  | 'onboarding_skipped' // { levels, titles, workplace } the fitting was skipped; defaults were used
  | 'feed_fitting' // { levels: Level[], status: done | skipped } the person's saved fitting levels and how it ended (one row per user; src/lib/feed/fitting.ts)
  | 'changes_saved_to_master' // { applicationId, applied } kept bullet changes written into the master from the Result card (src/app/api/resumes/applications/[id]/to-master)
  | 'start_peek' // { file, words, bullets } one free no-AI first look at /start before sign-in (src/app/api/resume-peek)
  | 'fit_attempt' // { v } one public fit check that needs the model (cache miss), written before the call; v = daily one-way visitor hash (src/lib/visitor.ts). Counts failures too, so the daily cap and the per-visitor limit see every paid call
  | 'fit_keywords' // { k, kw } the keyword list extracted for one public-fit job post, under a one-way hash k of the post (never the post or a resume), kept 30 days so the same post always scores the same (src/lib/public-fit.ts)
  | 'fit_check_public' // { src, score, keywords, file, cached } one public fit check (src = the rw_src source tag, so checks can be counted by channel) at /fit (no user; src/lib/public-fit.ts)
  | 'referral_joined' // {} a new user signed up through a friend's invite link (src/lib/referrals.ts)
  | 'partner_joined' // { code, days, blocked?: cap | ended } signed up through a partner's ?ref= link (src/lib/partners.ts)
  | 'referral_rewarded' // { days, referrerRewarded } their first tailor gave both Pro days
  | 'job_check_public' // { ok, link?, scam, ghost, onBoard, needsPaste? } one free job check at /check (no user, no AI)
  | 'weekly_email' // { status: sent | dry | skipped | failed, mode, reason?, jobs?, resendId?, error? } src/lib/email/weekly.ts
  | 'welcome_email' // { status: sent | failed, resendId?, error? }
  | 'nudge_email' // { status: sent | dry | failed, stage: upload | tailor, mode, resendId?, error? } one-time finish-setup email (src/lib/email/nudge.ts)
  | 'email_prefs' // { weekly, via: settings | unsubscribe }
  | 'admin_digest' // { status: sent | dry | failed, alerts, to?, error? } the daily admin email (src/lib/email/admin-digest.ts)
  | 'ai_alert' // { status: sent | failed | recovered, key?, error? } AI provider down email (src/lib/ai-alert.ts)
  | 'db_size_alert' // { mb, room: warn | full, sent } database near Supabase's 500 MB limit email (src/lib/feed/db-room.ts)
  | 'lead_captured' // { source: check | fit, ref } a new email from the card under a free-tool result (src/lib/leads.ts)
  | 'lead_email' // { source, status: sent | dry | off | failed, resendId?, error? } the one email that lead asked for
  | 'lead_unsubscribed' // { source }
  | 'alert_requested' // { role, place, ref, from: page | fit } a job alert sign-up (unconfirmed)
  | 'alert_confirmed' // { role, place }
  | 'alert_sent' // { status: sent | dry | failed, n } one alert email (n = jobs in it)
  | 'alert_unsubscribed' // { role }
  | 'indexnow' // { ok, status, urls, error? } the daily IndexNow ping (src/app/api/cron/indexnow)
  | 'testimonial' // { text, role, firstName, avatarUrl, approved } a user-written line for the landing page; the one event with a name, shown only after an admin approves it (src/lib/testimonials.ts)
  | 'resume_share' // { applicationId, example, approved } an opt-in anonymized before/after, public on /proof only after an admin approves (src/lib/share-example.ts); no name or contact info
  | 'feed_board_fail' // { board, why } one board that failed in a pull; 7 days of these skip it (src/lib/feed/board-health.ts)
  | 'board_discovered' // { ats, slug, jobs } a company board the weekly discovery found; the daily pull reads it (src/lib/feed/discover.ts)
  | 'board_probed' // { slug } a board guess discovery tried (not retried for 90 days)
  | 'board_discovery' // { names, probed, found, boards, ms } one weekly discovery run
  | 'feed_pull' // { boards, ok, failed, failedBoards, skipped, listed, added, usajobs, closed, staleClosed, purged, ms } the daily job pull (src/lib/feed/sync.ts)

export type EventProps = Record<string, string | number | boolean | null | undefined>

export async function track(name: EventName, props: EventProps = {}, userId?: string | null): Promise<void> {
  const clean: Record<string, string | number | boolean | null> = {}
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue
    clean[key] = typeof value === 'number' && !Number.isFinite(value) ? null : value
  }
  try {
    await prisma.event.create({
      data: { name, userId: userId ?? null, props: clean as Prisma.InputJsonObject },
    })
  } catch (error) {
    console.error(`[track] dropped ${name}:`, (error as Error)?.message)
  }
}

/** Milliseconds since `start`, rounded. */
export const msSince = (start: number) => Math.round(Date.now() - start)
