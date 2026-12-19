// The admin page's numbers (server only), all from the events and entitlements tables.
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { PRICING } from '@/lib/plans'
import type { EventName } from '@/lib/track'
import { fieldOfTitle } from '@/lib/field-of-title'

export type WindowDays = 7 | 30
export const isWindowDays = (v: number): v is WindowDays => v === 7 || v === 30

export interface FunnelStep {
  label: string
  users: number
  pctOfStart: number | null // null when the cohort is empty
  pctOfPrevious: number | null
}

export interface AnalyticsReport {
  days: WindowDays
  since: string
  counts: Record<string, number>
  funnel: FunnelStep[]
  /** Signups in the window by where they came from (src/lib/signup-source.ts), and how far each got. */
  signupsBySource: SourceRow[]
  /** The same cohort grouped by the field of the first target title (src/lib/field-of-title.ts); "source" holds the field name. */
  signupsByField: SourceRow[]
  /** Signups by the first page they landed on (home, /jobs pages by kind, guides, fit/check). */
  signupsByLanding: SourceRow[]
  recentErrors: { at: string; name: string; feature: string; kind: string; ms: number | null }[]
  errorsByKind: { feature: string; kind: string; count: number }[]
  spendByDay: { day: string; calls: number; tokensIn: number; tokensOut: number; costUsd: number }[]
  spendTotalUsd: number
  spendByModel: { provider: string; model: string; calls: number; tokensIn: number; tokensOut: number; cachedIn: number; costUsd: number }[]
  pro: { activeUsers: number; subscriptions: number; passes: number; comps: number; mrrUsd: number; passRevenue30dUsd: number }
  /** Matches on upload. Null until the feed tables exist. */
  feed: FeedStats | null
  /** Completed /check, /fit and tailors, last 7 days and all time (the first-100 count). */
  completions: CompletionStats
  /** Emails from the card under /check and /fit results. Null until the leads table exists. */
  leads: LeadStats | null
}

export interface CompletionStats {
  checks: { d7: number; all: number }
  fits: { d7: number; all: number }
  tailors: { d7: number; all: number }
}

/** A finished result, not a page load: /check counts ok:true only; /fit and tailors only fire on a result. */
export async function completionStats(now = new Date()): Promise<CompletionStats> {
  const d7 = { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }
  const okCheck = { name: 'job_check_public', props: { path: ['ok'], equals: true } } satisfies Prisma.EventWhereInput
  const [c7, cAll, f7, fAll, t7, tAll] = await Promise.all([
    prisma.event.count({ where: { ...okCheck, createdAt: d7 } }),
    prisma.event.count({ where: okCheck }),
    prisma.event.count({ where: { name: 'fit_check_public', createdAt: d7 } }),
    prisma.event.count({ where: { name: 'fit_check_public' } }),
    prisma.event.count({ where: { name: 'tailored', createdAt: d7 } }),
    prisma.event.count({ where: { name: 'tailored' } }),
  ])
  return { checks: { d7: c7, all: cAll }, fits: { d7: f7, all: fAll }, tailors: { d7: t7, all: tAll } }
}

export interface LeadRow {
  source: string
  ref: string
  leads: number
  inWindow: number
  unsubscribed: number
}

export interface LeadStats {
  total: number
  inWindow: number
  unsubscribed: number
  rows: LeadRow[]
}

/** Pure: lead counts by tool and ?ref= tag, biggest first. */
export function leadRows(all: { source: string; ref: string; n: number; unsub: number }[], recent: { source: string; ref: string; n: number }[]): LeadRow[] {
  const rows = new Map<string, LeadRow>()
  const key = (r: { source: string; ref: string }) => `${r.source}\u0000${r.ref}`
  for (const r of all) rows.set(key(r), { source: r.source, ref: r.ref, leads: r.n, inWindow: 0, unsubscribed: r.unsub })
  for (const r of recent) {
    const row = rows.get(key(r))
    if (row) row.inWindow = r.n
  }
  return [...rows.values()].sort((a, b) => b.leads - a.leads || a.source.localeCompare(b.source) || a.ref.localeCompare(b.ref))
}

export async function leadStats(since: Date): Promise<LeadStats | null> {
  try {
    const [all, unsub, recent] = await Promise.all([
      prisma.lead.groupBy({ by: ['source', 'ref'], _count: { _all: true } }),
      prisma.lead.groupBy({ by: ['source', 'ref'], where: { unsubscribedAt: { not: null } }, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ['source', 'ref'], where: { createdAt: { gte: since } }, _count: { _all: true } }),
    ])
    const unsubBy = new Map(unsub.map((u) => [`${u.source}\u0000${u.ref}`, u._count._all]))
    const rows = leadRows(
      all.map((g) => ({ source: g.source, ref: g.ref, n: g._count._all, unsub: unsubBy.get(`${g.source}\u0000${g.ref}`) ?? 0 })),
      recent.map((g) => ({ source: g.source, ref: g.ref, n: g._count._all }))
    )
    return {
      total: rows.reduce((n, r) => n + r.leads, 0),
      inWindow: rows.reduce((n, r) => n + r.inWindow, 0),
      unsubscribed: rows.reduce((n, r) => n + r.unsubscribed, 0),
      rows,
    }
  } catch {
    return null
  }
}

export interface SourceRow {
  source: string
  signups: number
  tailored: number
  paid: number
}

/** Group signups by source; "unknown" covers signups from before source tracking. */
export function signupSourceRows(signups: { userId: string; props: unknown }[], tailored: Set<string>, paid: Set<string>): SourceRow[] {
  const rows = new Map<string, SourceRow>()
  const seen = new Set<string>()
  for (const { userId, props } of signups) {
    if (seen.has(userId)) continue
    seen.add(userId)
    const raw = (props as Record<string, unknown> | null)?.source
    const source = typeof raw === 'string' && raw ? raw : 'unknown'
    const row = rows.get(source) ?? { source, signups: 0, tailored: 0, paid: 0 }
    row.signups++
    if (tailored.has(userId)) row.tailored++
    if (paid.has(userId)) row.paid++
    rows.set(source, row)
  }
  return [...rows.values()].sort((a, b) => b.paid - a.paid || b.signups - a.signups || a.source.localeCompare(b.source))
}

/** A landing path as a group: role pages, role x place pages and the hub are told apart so SEO pages can be judged. */
export function landingGroup(path: unknown): string {
  if (typeof path !== 'string' || !path) return 'unknown'
  const p = path.split('?')[0].replace(/\/+$/, '') || '/'
  if (p === '/') return 'home'
  const parts = p.split('/').filter(Boolean)
  if (parts[0] === 'jobs') return parts.length === 1 ? '/jobs hub' : parts.length === 2 ? '/jobs/[role]' : '/jobs/[role]/[place]'
  if (parts[0] === 'companies') return '/companies'
  if (parts[0] === 'guides') return '/guides'
  if (['fit', 'check', 'pricing', 'proof', 'featured'].includes(parts[0])) return `/${parts[0]}`
  return 'other'
}

export interface FeedStats {
  openJobs: number
  openBySource: { source: string; jobs: number }[]
  withKeywords: number
  lastPull: { at: string; ok: number; boards: number; failed: number; added: number; closed: number; ms: number; usajobs: number | null; failedBoards: string | null } | null
  runs: number
  runUsers: number
  spendUsd: number
  tailoredFromMatch: number
  saved: number
  dismissed: number
}

/** The feed's numbers for /admin. Null when its tables aren't there yet. */
export async function feedStats(since: Date): Promise<FeedStats | null> {
  try {
    const [bySource, withKeywords, lastPull, runs, runUsers, spend, tailored, saved, dismissed] = await Promise.all([
      prisma.job.groupBy({ by: ['source'], where: { closedAt: null }, _count: { _all: true } }),
      prisma.job.count({ where: { closedAt: null, keywordsAt: { not: null } } }),
      prisma.event.findFirst({ where: { name: 'feed_pull' }, orderBy: { createdAt: 'desc' }, select: { props: true, createdAt: true } }),
      prisma.event.count({ where: { name: 'feed_match', createdAt: { gte: since } } }),
      prisma.event.findMany({ where: { name: 'feed_match', createdAt: { gte: since } }, distinct: ['userId'], select: { userId: true } }),
      prisma.$queryRaw<{ spent: number }[]>`SELECT COALESCE(SUM((props->>'feedUsd')::numeric), 0)::float8 AS spent FROM "events" WHERE name = 'feed_match' AND "createdAt" >= ${since}`,
      prisma.jobMatch.count({ where: { applicationId: { not: null }, updatedAt: { gte: since } } }),
      prisma.jobMatch.count({ where: { savedAt: { gte: since } } }),
      prisma.jobMatch.count({ where: { dismissedAt: { gte: since } } }),
    ])
    const p = (lastPull?.props ?? {}) as Record<string, number>
    const failedBoards = (lastPull?.props as Record<string, unknown> | null)?.failedBoards
    const openBySource = bySource.map((g) => ({ source: g.source, jobs: g._count._all })).sort((a, b) => b.jobs - a.jobs)
    return {
      openJobs: openBySource.reduce((n, s) => n + s.jobs, 0),
      openBySource,
      withKeywords,
      lastPull: lastPull ? { at: lastPull.createdAt.toISOString(), ok: p.ok ?? 0, boards: p.boards ?? 0, failed: p.failed ?? 0, added: p.added ?? 0, closed: p.closed ?? 0, ms: p.ms ?? 0, usajobs: typeof p.usajobs === 'number' ? p.usajobs : null, failedBoards: typeof failedBoards === 'string' && failedBoards ? failedBoards : null } : null,
      runs,
      runUsers: runUsers.length,
      spendUsd: Math.round(Number(spend[0]?.spent ?? 0) * 100) / 100,
      tailoredFromMatch: tailored,
      saved,
      dismissed,
    }
  } catch {
    return null
  }
}

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null)

/** Pure: turn per-step user counts into a funnel with conversion percentages. */
export function buildFunnel(steps: { label: string; users: number }[]): FunnelStep[] {
  const start = steps[0]?.users ?? 0
  return steps.map((step, i) => ({
    ...step,
    pctOfStart: pct(step.users, start),
    pctOfPrevious: i === 0 ? pct(step.users, start) : pct(step.users, steps[i - 1].users),
  }))
}

type Props = Record<string, unknown> | null

// Funnel steps after sign-up. Cohort funnel: of the users who signed up in the window,
// how many ever did each step (a step can happen after the window ends).
const FUNNEL_STEPS: { label: string; name: EventName; where?: Prisma.JsonFilter<'Event'> }[] = [
  { label: 'Parsed a resume', name: 'resume_parsed', where: { path: ['ok'], equals: true } },
  { label: 'Tailored', name: 'tailored' },
  { label: 'Hit a limit', name: 'limit_hit' },
  { label: 'Started checkout', name: 'checkout_started' },
  { label: 'Paid', name: 'checkout_completed' },
]

export async function analyticsReport(days: WindowDays, now = new Date()): Promise<AnalyticsReport> {
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  const inWindow = { createdAt: { gte: since } }

  const [grouped, signups] = await Promise.all([
    prisma.event.groupBy({ by: ['name'], where: inWindow, _count: { _all: true } }),
    prisma.event.findMany({ where: { name: 'signed_up', userId: { not: null }, ...inWindow }, select: { userId: true, props: true } }),
  ])
  const counts = Object.fromEntries(grouped.map((g) => [g.name, g._count._all]))
  const cohort = [...new Set(signups.map((s) => s.userId as string))]

  const stepUsers = await Promise.all(
    FUNNEL_STEPS.map(async (step) =>
      cohort.length === 0
        ? 0
        : (
            await prisma.event.findMany({
              where: { name: step.name, userId: { in: cohort }, ...(step.where ? { props: step.where } : {}) },
              distinct: ['userId'],
              select: { userId: true },
            })
          ).length
    )
  )
  const usersWith = async (name: EventName) =>
    cohort.length === 0
      ? new Set<string>()
      : new Set((await prisma.event.findMany({ where: { name, userId: { in: cohort } }, distinct: ['userId'], select: { userId: true } })).map((e) => e.userId as string))
  const [tailoredUsers, paidUsers] = await Promise.all([usersWith('tailored'), usersWith('checkout_completed')])
  const signupsBySource = signupSourceRows(
    signups.map((s) => ({ userId: s.userId as string, props: s.props })),
    tailoredUsers,
    paidUsers
  )
  // Field = the field of each user's first target title (FeedPrefs, newest resume first).
  const prefs = cohort.length
    ? await prisma.feedPrefs.findMany({ where: { userId: { in: cohort } }, orderBy: { updatedAt: 'desc' }, select: { userId: true, targetTitles: true } })
    : []
  const fieldOf = new Map<string, string>()
  for (const p of prefs) if (!fieldOf.has(p.userId) && p.targetTitles[0]) fieldOf.set(p.userId, fieldOfTitle(p.targetTitles[0]))
  const signupsByField = signupSourceRows(
    signups.map((s) => ({ userId: s.userId as string, props: { source: fieldOf.get(s.userId as string) ?? 'No target title yet' } })),
    tailoredUsers,
    paidUsers
  )
  const signupsByLanding = signupSourceRows(
    signups.map((s) => ({ userId: s.userId as string, props: { source: landingGroup((s.props as Record<string, unknown> | null)?.landing) } })),
    tailoredUsers,
    paidUsers
  )
  // "2nd tailor": cohort users with 2+ tailored events (the repeat-use signal).
  const secondTailorUsers =
    cohort.length === 0
      ? 0
      : (await prisma.event.groupBy({ by: ['userId'], where: { name: 'tailored', userId: { in: cohort } }, _count: { _all: true } })).filter((g) => g._count._all >= 2).length
  const funnelSteps = FUNNEL_STEPS.map((s, i) => ({ label: s.label, users: stepUsers[i] }))
  const tailoredAt = funnelSteps.findIndex((s) => s.label === 'Tailored')
  funnelSteps.splice(tailoredAt + 1, 0, { label: 'Tailored 2+ jobs', users: secondTailorUsers })
  const funnel = buildFunnel([{ label: 'Signed up', users: cohort.length }, ...funnelSteps])

  // Errors: failed parses, AI errors and server errors (src/instrumentation.ts, webhook).
  const errorWhere: Prisma.EventWhereInput = {
    ...inWindow,
    OR: [{ name: 'ai_error' }, { name: 'server_error' }, { name: 'resume_parsed', props: { path: ['ok'], equals: false } }],
  }
  const errors = await prisma.event.findMany({ where: errorWhere, orderBy: { createdAt: 'desc' }, take: 2000, select: { name: true, props: true, createdAt: true } })
  const describe = (e: { name: string; props: unknown }) => {
    const p = (e.props ?? {}) as Props & Record<string, unknown>
    return { feature: e.name === 'resume_parsed' ? 'parse' : String(p.feature ?? 'unknown'), kind: String(p.kind ?? 'unknown'), ms: typeof p.ms === 'number' ? p.ms : null }
  }
  const byKind = new Map<string, { feature: string; kind: string; count: number }>()
  for (const e of errors) {
    const d = describe(e)
    const key = `${d.feature}:${d.kind}`
    byKind.set(key, { feature: d.feature, kind: d.kind, count: (byKind.get(key)?.count ?? 0) + 1 })
  }

  // Cost lives on ai_call events (one per provider call). Request events from before the
  // provider layer carried their own costUsd; they're still counted, never both for one call.
  const spendRows = await prisma.$queryRaw<{ day: string; calls: number; tokensIn: number; tokensOut: number; costUsd: number }[]>`
    SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
           COALESCE(SUM(COALESCE((props->>'aiCalls')::numeric, CASE WHEN name = 'ai_call' THEN 1 ELSE 0 END)), 0)::float8 AS "calls",
           COALESCE(SUM((props->>'tokensIn')::numeric), 0)::float8 AS "tokensIn",
           COALESCE(SUM((props->>'tokensOut')::numeric), 0)::float8 AS "tokensOut",
           COALESCE(SUM((props->>'costUsd')::numeric), 0)::float8 AS "costUsd"
    FROM "events"
    WHERE "createdAt" >= ${since} AND props->>'costUsd' IS NOT NULL
    GROUP BY 1
    ORDER BY 1 DESC`
  const spendByDay = spendRows.map((r) => ({ ...r, costUsd: Math.round(r.costUsd * 100) / 100 }))

  // Real spend by model: one ai_call event per provider call, priced from src/lib/ai/models.ts.
  const modelRows = await prisma.$queryRaw<{ provider: string; model: string; calls: number; tokensIn: number; tokensOut: number; cachedIn: number; costUsd: number }[]>`
    SELECT COALESCE(props->>'provider', 'unknown') AS provider,
           COALESCE(props->>'model', 'unknown') AS model,
           COUNT(*)::float8 AS calls,
           COALESCE(SUM((props->>'tokensIn')::numeric), 0)::float8 AS "tokensIn",
           COALESCE(SUM((props->>'tokensOut')::numeric), 0)::float8 AS "tokensOut",
           COALESCE(SUM((props->>'cachedIn')::numeric), 0)::float8 AS "cachedIn",
           COALESCE(SUM((props->>'costUsd')::numeric), 0)::float8 AS "costUsd"
    FROM "events"
    WHERE name = 'ai_call' AND "createdAt" >= ${since}
    GROUP BY 1, 2
    ORDER BY "costUsd" DESC`
  const spendByModel = modelRows.map((r) => ({ ...r, costUsd: Math.round(r.costUsd * 100) / 100 }))

  // Pro right now, from entitlements (the source of truth; User.plan is only a mirror).
  const active = await prisma.entitlement.findMany({
    where: { status: { in: ['ACTIVE', 'PAST_DUE'] }, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    select: { userId: true, source: true },
  })
  const passesSold30d = await prisma.entitlement.count({
    where: { source: 'STRIPE_PASS', createdAt: { gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) }, status: { not: 'REFUNDED' } },
  })
  const subscriptions = active.filter((e) => e.source === 'STRIPE_SUBSCRIPTION').length

  return {
    days,
    since: since.toISOString(),
    counts,
    funnel,
    signupsBySource,
    signupsByField,
    signupsByLanding,
    recentErrors: errors.slice(0, 25).map((e) => ({ at: e.createdAt.toISOString(), name: e.name, ...describe(e) })),
    errorsByKind: [...byKind.values()].sort((a, b) => b.count - a.count),
    spendByDay,
    spendTotalUsd: Math.round(spendByDay.reduce((s, r) => s + r.costUsd, 0) * 100) / 100,
    spendByModel,
    pro: {
      activeUsers: new Set(active.map((e) => e.userId)).size,
      subscriptions,
      passes: active.filter((e) => e.source === 'STRIPE_PASS').length,
      comps: active.filter((e) => e.source === 'COMP').length,
      mrrUsd: subscriptions * PRICING.monthly.priceUsd,
      passRevenue30dUsd: passesSold30d * PRICING.pass.priceUsd,
    },
    feed: await feedStats(since),
    completions: await completionStats(now),
    leads: await leadStats(since),
  }
}
