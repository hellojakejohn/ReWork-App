// Matches on upload (docs/job-feed-plan.md).
// GET  ?resumeId=           -> { prefs, matches, total, limit, isPro, matchedAt }
// POST { resumeId, targetTitles?, workplace? } -> saves the answer, finds matches, same body
//   (a new user's first run may also start the one-time auto tailor in the background: src/lib/auto-tailor.ts)
import { after, NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, rateLimitResponseBody } from '@/lib/rate-limit'
import { personLicense } from '@/lib/feed/license'
import { listMatches, loadPrefs, matchForResume, matchLimit, readPrefs, savePrefs } from '@/lib/feed/feed-server'
import { searchTitles } from '@/lib/feed/match'
import { yearsOf } from '@/lib/feed/prefilter'
import { masterToParsed } from '@/lib/master-resume'
import { cleanExclude, loadExclude, saveExclude } from '@/lib/feed/filters'
import { loadFitting, saveFitting } from '@/lib/feed/fitting'
import { cleanLevels, cleanWant, suggestLevels } from '@/lib/feed/fitting-shared'
import { track } from '@/lib/track'
import { autoTailorState, claimAutoTailor, finishAutoTailor } from '@/lib/auto-tailor'

export const runtime = 'nodejs'
export const maxDuration = 300

async function context(resumeId: unknown) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) } as const
  if (typeof resumeId !== 'string' || !resumeId) return { error: NextResponse.json({ error: 'resumeId is required' }, { status: 400 }) } as const
  const userId = session.user.id
  const resume = await prisma.resume.findFirst({ where: { id: resumeId, userId, isActive: true } })
  if (!resume) return { error: NextResponse.json({ error: 'Resume not found' }, { status: 404 }) } as const
  return { userId, resume } as const
}

async function body(userId: string, resume: Awaited<ReturnType<typeof prisma.resume.findFirst>> & object) {
  const [saved, { isPro, limit }] = await Promise.all([loadPrefs(resume.id), matchLimit(userId)])
  const [exclude, fitting] = await Promise.all([loadExclude(userId), loadFitting(userId)])
  const parsed = masterToParsed(resume)
  const wanted = searchTitles(parsed, { targetTitles: saved?.targetTitles ?? [], workplace: 'both' })
  const { matches, total, locked } = await listMatches(prisma, userId, resume.id, limit, { wanted, years: yearsOf(parsed), levels: fitting.levels, license: personLicense(parsed) }, exclude)
  // Never asked yet: suggest their latest title, so one tap confirms it.
  const own = [...new Set(parsed.experience.slice(0, 3).map((e) => e.title.replace(/\s+/g, ' ').trim().slice(0, 80)).filter(Boolean))]
  const suggested = own.length ? own : searchTitles(parsed, { targetTitles: [], workplace: 'both' })
  return {
    success: true,
    prefs: saved ? { targetTitles: saved.targetTitles, workplace: saved.workplace } : null,
    suggestedTitles: suggested,
    matchedAt: saved?.matchedAt?.toISOString() ?? null,
    matches,
    total,
    // Only free accounts get a peek at what Pro adds.
    locked: isPro ? [] : locked,
    limit,
    isPro,
    filters: { exclude },
    fitting: { levels: fitting.levels, status: fitting.status, suggestedLevels: suggestLevels(yearsOf(parsed), parsed.experience[0]?.title ?? ''), want: fitting.want },
    autoTailor: await autoTailorState(userId, resume.id).catch(() => null),
  }
}

// Before the feed tables exist (SQL not pasted yet) the feed is just empty.
const missingTable = (e: unknown) => /does not exist|P2021|P2022/i.test(String((e as { code?: string })?.code ?? '') + String((e as Error)?.message ?? ''))

export async function GET(request: NextRequest) {
  const ctx = await context(request.nextUrl.searchParams.get('resumeId'))
  if ('error' in ctx) return ctx.error
  try {
    return NextResponse.json(await body(ctx.userId, ctx.resume))
  } catch (e) {
    if (missingTable(e)) return NextResponse.json({ success: true, prefs: null, suggestedTitles: [], matchedAt: null, matches: [], total: 0, limit: 0, isPro: false, unavailable: true })
    throw e
  }
}

export async function POST(request: NextRequest) {
  const input = await request.json().catch(() => null)
  const ctx = await context(input?.resumeId)
  if ('error' in ctx) return ctx.error
  const rate = checkRateLimit(`feed:${ctx.userId}`)
  if (!rate.allowed) return NextResponse.json(rateLimitResponseBody(rate.retryAfterSeconds), { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } })

  try {
    const saved = await loadPrefs(ctx.resume.id)
    const prefs = readPrefs(input, saved ?? { targetTitles: [], workplace: 'both' })
    await savePrefs(ctx.userId, ctx.resume.id, prefs)
    // The fitting's other answers ride along: levels, words to skip, and how it ended.
    const before = await loadFitting(ctx.userId)
    const sent = input as { levels?: unknown; exclude?: unknown; fitting?: unknown; want?: unknown }
    const levels = Array.isArray(sent.levels) ? cleanLevels(sent.levels) : before.levels
    const status = sent.fitting === 'done' || sent.fitting === 'skipped' ? sent.fitting : before.status
    const want = typeof sent.want === 'string' ? cleanWant(sent.want) : before.want
    if (Array.isArray(sent.levels) || status !== before.status || want !== before.want) await saveFitting(ctx.userId, { levels, status, want })
    if (Array.isArray(sent.exclude)) await saveExclude(ctx.userId, cleanExclude(sent.exclude))
    prefs.levels = levels
    prefs.want = want
    if (status && status !== before.status) await track(status === 'done' ? 'onboarding_completed' : 'onboarding_skipped', { levels: levels.length, hasWant: !!want, titles: prefs.targetTitles.length, workplace: prefs.workplace, skip: Array.isArray(sent.exclude) ? sent.exclude.length : undefined }, ctx.userId)
    const outcome = await matchForResume(ctx.userId, ctx.resume, prefs)
    // A new user's first matches: maybe tailor the top Strong one as a gift, after the response.
    // The claim is taken now so the response already says "tailoring"; the model call runs after it.
    // The titles the model picked during the run are saved, not in `prefs`: judge the gift the way
    // the list is judged (body() reads the saved titles), or a person who typed none never gets one.
    const savedAfter = outcome.ok ? await loadPrefs(ctx.resume.id) : null
    const gift = outcome.ok ? await claimAutoTailor(ctx.userId, ctx.resume, savedAfter ? { ...prefs, targetTitles: savedAfter.targetTitles } : prefs) : null
    if (gift) after(() => finishAutoTailor(gift))
    const out = await body(ctx.userId, ctx.resume)
    if (!outcome.ok) return NextResponse.json({ ...out, success: false, error: outcome.error }, { status: outcome.status })
    return NextResponse.json({ ...out, run: { scored: outcome.run.scored, skippedNoBudget: outcome.run.skippedNoBudget } })
  } catch (e) {
    if (missingTable(e)) return NextResponse.json({ success: false, error: 'Job matches are almost ready. Check back soon.' }, { status: 503 })
    throw e
  }
}
