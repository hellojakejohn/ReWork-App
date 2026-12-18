# ReWork Project State

Current truth as of `main` on 2026-11-14 (PRs up to #47 merged; #48 is the launch docs). Launch handoff: `docs/handoff-2026-11-02.md`. History lives in git. Launch audit and go/no-go: `docs/launch-audit.md`; token plan: `docs/token-plan.md`.

## Product
ReWork (rework.careers): upload a resume once, paste a job link, get a tailored
resume and cover letter. Every rewrite is fact-checked against the original. Operated by
Jakob Johnson (individual, Saint Paul, MN). Contact support@rework.careers (ImprovMX forward to Jake's Gmail, set up Nov 19).

- Free: 3 tailors/month, 1 cover letter/month, tracker up to 10 jobs, PDF downloads, fit
  check + skill check (about $0.008 a call on Sonnet; counts toward the AI cap).
- Job Hunt Pass $29 one-time for 90 days of Pro, never renews, stacks (the headline offer:
  cheaper than 2 months of Pro). Pro Monthly $15/month.
- Pro: tailoring and cover letters for a whole search, evidence interview, tracker for every
  job, Word export. Never "unlimited": copy says "Fair use: plenty for an active job search".
- Daily ceilings for everyone, Pro included (abuse guard): 20 tailors, 20 cover letters,
  10 parses, 10 evidence interviews, 30 skill-check calls per UTC day.
- AI cap per user (the money guard): AI_CAP_RATIO (0.70) x net revenue for the period
  (Pro ~$9.99/month, pass ~$19.50 for its whole 90 days, FREE $0.50/month, revisit after the real eval). 75%: paid calls
  run on AI_FREE_TIER with a header banner. 100%: AI pauses until the reset date; downloads,
  tracker and editing keep working. Users see a percent, never dollars. Admin can override
  per user. `src/lib/ai-cap-rules.ts`. FREE fails closed if spend can't be read.
- Above every cap: `AI_DISABLED=1` pauses all AI (incident switch); `AI_FREE_DAILY_USD`
  (default 25, 0 = off) pauses FREE accounts once today's free-tier spend reaches it (paid
  users never: their cap keeps AI under what they paid). `ai_call` events carry `tier`. At most 2
  model calls per user in flight (`src/lib/ai-inflight.ts`, `ai_inflight` rows in events).
  Each provider call gets the time left before the route's 300s deadline as its timeout.
- Input caps: resume file 4 MB (Vercel rejects bodies over 4.5 MB), pasted resume 30k chars,
  job description 20k chars.
- All numbers live in `src/lib/plans.ts`.
- Job match (`src/lib/keyword-coverage.ts`, audit in `docs/match-audit-2026-11-01.md`): the
  job's 10-20 keywords, most important first, picked once per job post and reused
  (`src/lib/job-keywords.ts`). Score = the job's exact words, weighted 1 (first) to 0.5
  (last). "In other words" (frontends for Front-End, PostgreSQL for SQL) is its own group;
  the tailor rewords those into the job's words. Missing = only the skill check can add
  it. The fact guard puts back any keyword the rewrite lost, so the score never drops.
  Saved results are re-scored when opened; Accept/Revert re-scores.
- Tailor card: "You tailored this job on <date>. Open it" (`src/lib/previous-tailor.ts`);
  Enter won't re-tailor it. Result card nudges to the skill check when 40%+ of the job is
  missing. Job links lose their tracking params (`src/lib/job-url.ts`).
- Job-scam warnings on the Job card, free and with no AI call (`scamSignals` in
  `src/lib/job-checks.ts`): run-our-repo "tests", chat-app contact, pay-to-start or check
  deposits, wallet/seed phrase/sending crypto, SSN or bank details up front, personal email
  contact. Shows what matched, never blocks tailoring. 0 hits on 386 real Greenhouse ads
  (Coinbase, Gemini, Consensys, Discord, Stripe...) on 2026-10-29. /save has a "Stay safe" list.
- Ghost-job signs on the Job card ("About this posting", `ghostSignals` in
  `src/lib/job-checks.ts`, no AI): closed, posted 30+ days ago, reposted, "future openings"
  wording, recruiting agency, 100+ applicants, no pay listed. Facts with a short why, never
  a verdict. Dates and structured pay come from the ATS APIs (Greenhouse with
  `pay_transparency=true`, Lever, Ashby, Workday, SmartRecruiters, Workable) and JSON-LD;
  LinkedIn/Indeed age, reposts and applicant count from Save to ReWork in the browser. Not
  saved with the application. On 469 real Greenhouse ads: no_pay 35% (mostly non-US roles),
  one future-openings hit (a real GitLab pipeline ad), no agency hits.

- Auto tailor (Dec 17 2026, `src/lib/auto-tailor.ts`): a new user's FIRST match run, top match Strong (80+ blended), full post (not an Adzuna preview): one background tailor as a gift. Does not use the free monthly tailor; logs `auto_tailored` (not `tailored`); cost counts on the user's AI cap; skipped when the cap is paused/downgraded. Claim = `auto_tailor_started` event (once per user ever, never cleared, no retries). The matches card says "We tailored your resume for this one, see it" and opens `/dashboard?application=<id>`. Events: auto_tailor_started / auto_tailored / auto_tailor_failed / auto_tailor_shown / auto_tailor_opened. No migration.
- One percentage (Dec 18 2026): the fit % (title 35 + level 15 + skills 50, cap 97; `fitBase`/`fitFrom` in `src/lib/feed/match-reasons.ts`, `src/lib/fit.ts`) is the only number shown: match cards, forecast, Tailor step, Result tag, lists, weekly email. Tailors save `categoryScores.fitBase`; older rows get it filled on first list load (`src/lib/fit-server.ts`) or worked out from the master snapshot. Keyword detail is a plain line, not a second %. Exceptions: public /fit (no title or level, keyword share only) and /proof (average keyword match).

- Fitting (Dec 18 2026, `src/components/flow/fitting.tsx`, `src/lib/feed/fitting*.ts`): the "what job do you want next" form is now a 4-step fitting after upload (roles, level junior/mid/senior/staff/founding, where, title words to skip), pre-filled from the resume, skippable. Roles + place stay in FeedPrefs, skip words in `feed_filters`, levels + status in one `feed_fitting` event row (no migration). Picked levels drive the match level line/blended % (`matchWhy` 5th arg) and rank order; a title with no level is never penalised. Existing users get a one-time "Update your fitting" banner (status null); "Change" reopens it. Events: onboarding_started / onboarding_step / onboarding_completed / onboarding_skipped (server `events` + PostHog in the browser).

## Tech stack
Next.js 15.5 (App Router), TypeScript, Tailwind, Radix UI, Prisma 6.8.2 on Supabase Postgres
(us-west-2, project ref oxedndnmssyuffkfkcug), Supabase Storage, NextAuth v4 (Google,
database sessions), Stripe, @react-pdf/renderer, docx, Vercel (+ Analytics, Cron).
AI: one provider layer in `src/lib/ai/` (`generateStructured`). Production is Anthropic only:
claude-opus-5-5 for every task, claude-sonnet-5-5 for the free tier and the decline retry.
Prepaid credits ($20, auto-reload off) are the hard spend limit. Anthropic is the only
provider in code: the OpenAI and OpenRouter adapters and the `openai` package were removed
Nov 2026 (tests fake the AI with `src/lib/__tests__/fixtures/fake-anthropic.ts`).
Routing is per task by `AI_*` env (`provider:model`). Prices in `src/lib/ai/models.ts`.
`npm run eval:models` runs the real pipeline on the fixtures (see "Quality eval" below).

## Brand
Brand name is "ReWork" everywhere in text (Nov 19, Jake). The wordmark art stays lowercase.
Spec: brand-kit/BRAND.md (gitignored; shipped assets in `public/brand/`). PDF exports embed
Tinos/Arimo (`src/lib/fonts/`, OFL), metric twins of Times/Helvetica with Latin Extended. Light first, dark
follows the system with a Light/Dark/System toggle in the account menu. Headings Newsreader,
UI Plus Jakarta Sans; PDF/DOCX exports keep their ATS-neutral fonts. OG image:
`node scripts/generate-og-image.js`. Wordmark: `node scripts/brand/build-logo.mjs` (thread drawn
through every letter of `scripts/brand/rework-logo-source.webp`). App icon, favicon, manifest
and extension icons: `node scripts/brand/build-icon.mjs` (the wordmark's needle and loop).

## Pages
- `/` landing (server component), `/terms`, `/privacy`: public, no auth JS.
- `src/app/(app)/`: `/dashboard` (the one-page flow), `/dashboard/tracker`, `/pricing`,
  `/auth/signin`, `/admin`. The route group's layout holds the session/feedback providers
  and the toaster.
- `/proof` (public): "Invented: 0" plus totals of every tailor's receipt (`src/lib/proof-stats.ts`,
  recounted hourly; average job match only after 10 results). In the footer and sitemap.
- `/sitemap.xml`, `/robots.txt`, `public/og-image.png` (1200x630).
- `/token` (public) and `/dashboard/token` (burn $REWORK for 30 days of Pro): both 404
  until `REWORK_MINT` is set. Not in the sitemap or footer; linked from X only.

## Account
- First run: new users land on the Resume card with a one-line welcome.
- Settings: Account (name/email from Google, plan, avatar color), Plan & billing, Your data
  (Download my data = JSON export; Delete my account = cancel live Stripe subscriptions,
  delete Storage files, delete the user row, which cascades). Deletion stops before
  deleting anything if Stripe can't cancel.

## Analytics
- Vercel Analytics for page views (needs Web Analytics enabled in the Vercel project).
- `events` table + `track()` (`src/lib/track.ts`): signed_up, resume_parsed, job_fetched,
  tailored, cover_letter_generated, evidence_started, evidence_completed, skill_check,
  skill_check_applied, checkout_started,
  checkout_completed, limit_hit, download, ai_error, ai_usage, ai_call, ai_cap_band,
  account_deleted. Every provider call writes an `ai_call` event (provider, model, task,
  tokens, cached tokens, estimated cost): the source of truth for spend and the AI cap.
- `/admin` (account menu > Admin, for emails in `ADMIN_EMAILS`): 7/30-day event counts, signup cohort funnel with conversion, errors by kind,
  recent errors, AI spend by day and by model, active Pro, MRR and pass revenue estimates.
  Users table: month-to-date AI spend, period cap, a per-user cap override, and "Comp Pro
  for N days" (how Jake gives himself Pro to test).

## Migrations
Applied by hand in the Supabase SQL editor (never `prisma migrate deploy`: the folder is out
of sync with Prisma's history table). Checked 2026-10-23 on project oxedndnmssyuffkfkcug
("ReWork Solutions"): RLS is on for all 12 tables (no policies; Prisma bypasses RLS as the
table owner).
2026-10-24: `20261002000000_ai_cap_overrides` and `20261024000000_db_hardening` (FK indexes,
and no table grants for Supabase's anon/authenticated roles) applied. Everything in the
folder is now applied. New tables: enable RLS and repeat the REVOKE (Supabase grants those
roles on new tables by default).
2026-11-14: `20261109000000_job_feed` applied (jobs, job_matches, feed_prefs; RLS on, REVOKE
done). Everything in the folder is applied again.
Pending (Nov 22): `20261122000000_referrals` (referral_codes, referrals; RLS on, REVOKE in the
file). Until pasted, Settings > Invite friends says "almost ready" and nothing else changes.

Daily ceilings still fail open if `events` can't be read (DB blip); the AI cap fails closed for FREE.

## Environment
See README.md for the full table. Required in production: DATABASE_URL, NEXTAUTH_URL,
NEXTAUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ANTHROPIC_API_KEY, NEXT_PUBLIC_SUPABASE_URL,
SUPABASE_SERVICE_ROLE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
STRIPE_PRICE_PRO_MONTHLY ($15 price), STRIPE_PRICE_PASS ($29 price; no fallback name),
CRON_SECRET (crons refuse every request without it). ADMIN_EMAILS is optional: unset, both of Jake's emails are
admins (`src/lib/admin.ts`); setting it replaces that list.

Database URL: Vercel uses Supabase's **transaction pooler** (port 6543,
`?pgbouncer=true&connection_limit=1`, saved as Secret, all environments) since Nov 1. The
session pooler (5432) caps at 15 clients and ran out right after a deploy
(EMAXCONNSESSION, about 20 minutes of 503s). The local env file stays on the session pooler
for scripts. Preview deployments sit behind Vercel login (Deployment Protection is on). AI_FREE_TIER defaults to
anthropic:claude-sonnet-5-5 when ANTHROPIC_API_KEY is set. Token burn (optional, after
launch): REWORK_MINT, SOLANA_RPC_URL, AI_BURN_DAILY_USD (default 12).

## Billing guards
- The webhook grants a pass or a new subscription only for the configured price ids;
  subscriptions already tracked keep syncing after a price change (`src/lib/stripe-sync.ts`).
- `/api/health` (admins) fetches both Stripe prices and fails unless amount, currency and
  type match `plans.ts`. Check it after every price or env change.
- Monthly tailor/cover letter uses are reserved atomically before the model call and given
  back on failure (`reserveMonthly` in `src/lib/tailor-quota.ts`).

## Security
- Headers on every response (`next.config.ts`): frame-ancestors 'none' + X-Frame-Options,
  nosniff, strict-origin-when-cross-origin, and a full CSP in report-only. Watch the
  console for violations, then enforce it.
- Auth redirects are same-origin only and keep deep links (`src/lib/auth-redirect.ts`).
- Uploads are identified by magic bytes, not name/MIME (`src/lib/upload-kind.ts`).
- Middleware refuses cross-origin non-GET `/api/*` requests (webhook and crons exempt).
- CSP report-only reports to `/api/csp-report` (`[csp]` in runtime logs).
- Server errors (`src/instrumentation.ts`), webhook failures and orphaned files are
  `server_error` events, listed in `/admin`. `/api/health/live` is a public DB ping for uptime
  monitors; `/api/health` (admin) also checks the Stripe webhook endpoint, pings Opus with
  the production request shape, and reads a tiny PDF and DOCX with the real extractors
  (`checks.files`, `src/lib/health-files.ts`).

## Bundling (Vercel)
Libraries that load files at runtime by paths the bundler can't see must be listed in
`outputFileTracingIncludes` (`next.config.ts`). Today: pdfjs's worker and `@napi-rs/canvas`
(DOMMatrix polyfill) for `/api/resumes/parse` and `/api/health`; the PDF fonts for the
download routes. Missing ones pass every local test and fail only on Vercel (Oct 28: every PDF
upload failed). To check a route: `npm run build`, copy only the files in
`.next/server/app/<route>/route.js.nft.json` into an empty folder and run the library there.

## Checks
- `npx tsc --noEmit` clean, `npm test` (Vitest, offline), `npm run lint` (ESLint CLI since Next 16) 0 errors (lint now
  runs during `next build`), `npm run build` with no app env.
- Lighthouse mobile on `/` (local prod build): performance 99-100, accessibility 100,
  SEO 100, best practices 96 (only the local 404 of the Vercel Analytics script).
  Simulated LCP 1.8-2.1 s, observed about 0.2 s.

## Quality eval (2026-10-28)
`npm run -s eval:models -- --models anthropic:claude-opus-5-5,anthropic:claude-sonnet-5-5 --max-usd 3 --out eval-results/<name>`
runs parse -> tailor -> fact guard -> cover letter for real (billed, no DB). Needs
ANTHROPIC_API_KEY in the local env file. Private resumes go in `scripts/fixtures/private/`
(gitignored, run first, paired with the Greenhouse SWE and Web3 support jobs). Output in
`eval-results/` (gitignored): a report plus `cases/NN-*.json` with parsed, raw, cleaned,
coverage and the letter.

Upload round trip (`npx tsx --tsconfig tsconfig.json scripts/eval-parse-roundtrip.ts <case.json>`,
~$0.30): Classic PDF, Modern PDF, Word and pasted PDF text of the same resume all parse back
to the same shape (Oct 29, Jake's resume).

Last run (14 cases, after PR #13): no failures, no invented skills. Per full job (tailor +
letter) Opus ~$0.096 / 31s, Sonnet ~$0.034 / 14s. Letter rewrites 3 of 14 (all real
catches). Jake's resume vs the Web3 support job: 65% (Opus) / 75% (Sonnet) keyword coverage.

Nov 22 overnight run (`--keywords fit`, the production path: the fit check picks keywords,
the tailor gets the keyword brief): career-change cases went 40% -> 66% and 29% -> 58% on Opus
(+28 points), +12 on Sonnet, 0 fact-guard warnings, after the matcher learned job-title roots
(manager = management) and honest non-tech implications (ServSafe = food safety, guest
complaints = customer service, 7shifts = scheduling software). The old eval (`--keywords
model`) gave the tailor no brief, so it showed about +3 and undersold the product.

Tuning ideas not done yet:
- Tailoring itself adds only ~+3 coverage points (it never adds skills the resume lacks).
  Nov 1 (`docs/match-audit-2026-11-01.md`): the prompt now lists which job keywords the
  resume shows and asks for the job's wording; the matcher reads word forms and honest
  implications; the score can't drop; one keyword list per job post. Not yet re-run on the
  eval.
- Bullets can't draw on extra sections (the guard scopes each bullet to its own role).
- Parse kept "live on Robinhood Chain mainnet" as its own project bullet; a project
  tagline/status line could be merged into the first bullet.
- Run more private resumes (non-tech, senior, long multi-page) before launch.

## Known gaps / next
- Rate limiting is an in-memory speed bump per lambda; daily ceilings and the AI cap are the real caps.
- AI routes (parse, job URL, tailor, cover letter, evidence, skill check) run with maxDuration 300 (Vercel
  Pro), since Opus 5.5 thinks on every call.
- Declines: Anthropic accepts no server-side fallback for Opus 5.5 or Sonnet 5.5
  (`allowed_fallback_models` null, prod 2026-10-28), so an Opus decline is retried once by the
  app on Sonnet 5.5 (`refusalRetry`). A Sonnet decline isn't retried. Never OpenAI or OpenRouter.
- Anthropic is the only AI provider (code, routing and /privacy). Adding another one means
  a new adapter and a /privacy update first.
- Launch blocker: Stripe. Prod `STRIPE_SECRET_KEY` is an invalid `sk_test` key, so
  `/api/health` is `ok: false` on stripePrices and stripeWebhook (everything else passes).
  See "Next session" below.
- LinkedIn job URLs are never fetched (also not through redirects): straight to paste.
  "Save to ReWork" covers LinkedIn and Indeed client-side: `src/lib/save-job-script.ts` reads
  the open job page in the user's browser (site selectors, JSON-LD, page title, a
  description-ish block, an "About the job" heading, the user's selection) and opens
  `/save#job=<json>`; `/save` keeps it in localStorage (`src/lib/saved-job.ts`, survives
  sign-in, 1 hour) and the dashboard shows it on the Job card. Two wrappers: a bookmarklet on
  `/save` and a Chrome extension (`extension/`, built by `npx tsx scripts/build-extension.ts`
  into `extension-dist.zip`; activeTab + scripting only). Selectors are untested on live
  LinkedIn/Indeed; when they break, the fallbacks and "select the text, click again" hold.
- Landing example is hand-built from `scripts/fixtures/restaurant-manager-to-ops-coordinator.json`
  in the result's shape; swap in real `npm run eval:tailor` output when convenient.
- npm audit: 0 critical. Remaining moderate/high (postcss and sharp via next, zod via
  openai 4 is gone with the package) need majors (Next 16). Prisma 7 parked (needs explicit OK).
- Out of scope for launch: post-a-job, crypto payments.
- Not yet verified live: Save to ReWork on signed-in LinkedIn, the extension in real Chrome,
  Indeed's /viewjob page (bot check). `docs/test-run.md` covers them.
- The read-only Supabase connector in Claude sessions points at another project (TripQuest),
  so prod numbers come from `/admin`, not that connector.

## Emails (weekly "Your measurements" + welcome)
- `src/lib/email/`: templates (plain HTML tables + text), Resend over HTTP (no SDK), signed
  unsubscribe links, `email_prefs` per user (no row = weekly on).
- Cron `/api/cron/weekly-email` Mondays 13:00 to 16:40 UTC every 20 minutes; each pass sends to
  whoever is left (claimed by `lastWeeklyAt`, so passes never double-send). Refreshes each
  person's matches first (same run as the Job card), then up to 5 jobs first seen since their
  last email. Nothing new = no email. One `weekly_email` event per person.
- Who: has a resume with match settings, weekly on, not unsubscribed, active in 90 days.
- Switches: `EMAIL_WEEKLY` off (default) | dry | admins | live; `EMAIL_WELCOME=1`. Needs
  `RESEND_API_KEY` and `EMAIL_MAILING_ADDRESS` (CAN-SPAM) or nothing sends.
- Unsubscribe: `/unsubscribe?t=` (a page with one button, so link scanners can't unsubscribe
  people) and one-click POST `/api/email/unsubscribe` (List-Unsubscribe headers). Settings has
  an Email tab; `/dashboard?settings=email` opens it, `/dashboard?match=<id>` opens a match.
- `/admin` > Emails: preview both emails from your own account, send yourself a test.

## Free-tool leads (/check, /fit email card, Nov 25)
- Under a finished /check or /fit result (never before it, never a modal): one email field,
  "Send it", "No spam. One-click unsubscribe.", an x to dismiss. Dismissed or sent is
  remembered per browser (`rw_lead_check` / `rw_lead_fit` in localStorage). Ignoring it
  changes nothing. Copy and show/hide rules: `src/lib/leads-shared.ts`; card:
  `src/components/site/lead-card.tsx`.
- `POST /api/leads` (`src/lib/leads.ts`): zod, IP speed bump (10 per 10 min), honeypot
  `website`, always `{ ok: true }` for a valid email (never says if it was already there).
  `leads` table: email (lowercased), source check|fit, ref (the `rw_src` cookie's tag or
  "direct"), landing path, consentVersion, unsubscribedAt. Unique (email, source). Never the
  job, link or resume; /fit's missing keywords are used for the one email and not kept.
- Email: one per new lead (/check: ghost-job and scam checklist; /fit: missing keywords plus
  cached "close the gap" plans from `skill_gaps`, no model call). `EMAIL_LEADS` off
  (default, store only) | dry | on; also needs `RESEND_API_KEY` and `EMAIL_MAILING_ADDRESS`.
  Unsubscribe: `/unsubscribe/lead?t=` page and one-click POST `/api/leads/unsubscribe`
  (token scope `lead-unsub`, never valid for a user's weekly email).
- Events: `lead_captured` { source, ref }, `lead_email` { source, status }, `lead_unsubscribed`.
- `/admin` Analytics: "Completed: first 100" (ok /check results, /fit results, tailors; 7d
  and all time) and leads by tool and ref. Table SQL: `docs/sql/paste-2026-11-25-leads.sql`
  (until pasted, saving answers "couldn't save that" and /admin says the table is missing).

## Job feed (matches on upload, live Nov 14)
- Upload a resume, see the jobs that fit (`src/lib/feed/`, plan in `docs/job-feed-plan.md`).
- Daily pull at 6:30am CT (`/api/cron/pull-jobs`): Greenhouse, Lever, Ashby boards
  (`board-list.ts`) plus SmartRecruiters company lists. First run Nov 14: 23,880 open jobs from
  137 boards (Greenhouse 15,290, Ashby 3,123, Lever 3,031, SmartRecruiters 2,436); about 6,000
  remote, 15,000 with a US state.
- At match time: Workday search by title (not pulled), USAJOBS (off until
  `USAJOBS_API_KEY` and `USAJOBS_EMAIL` are set) and Adzuna (`src/lib/feed/adzuna.ts`, off
  until `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` are set; non-tech jobs near the person). Adzuna
  only sends a short preview, so its matches show "via Adzuna" and picking one opens the
  Job card's paste box with the preview and an "Open the job post" link. Searched jobs close
  after 30 days unseen (USAJOBS 14, Adzuna 21), unless saved or tailored.
- Rank = reach (exact + other words) plus half the title fit; the % shown is exact words.
  "Tailoring can lift this to N%" when reach is 5+ points higher.
- Audit and what's still open: `docs/audit-2026-11-14.md`.

## Next session (health check Nov 27): `docs/handoff-2026-11-27.md`; leads `docs/handoff-2026-11-25.md`; before that `docs/handoff-2026-11-23.md`
Live and launch-ready since Nov 19 ($29 test passed and refunded). PRs 54 to 124 merged.
Jake's hand steps: `docs/jake-todo.md` (Nov 27: no bank account in Stripe yet, so payouts wait
and the $1.02 refund-fee balance is settled when one is added; domain contact verified). SQL: every file in `docs/sql/` is pasted (11-23, 11-24, 11-24 skill gaps,
11-25 leads; checked Nov 27).
Stripe: Managed Payments on (merchant of record, 3.5%); products need tax code
txcd_10103000 or checkout 400s. Local shell defaults to Node 18; use Node 22 (`.nvmrc`).
