// Matches on upload, chunk 3: score the shared jobs against one resume and save the best.
//   1. Search the Workday employers for the person's target title (adds jobs to the pool).
//   2. Free passes: title against every open job in their area, then title + skills on the
//      best few hundred.
//   3. For the top jobs: fetch the full text when we only have a title (Workday), and the
//      Job match keywords when the job has none yet (one model call per job, ever, shared).
//   4. The real Job match (src/lib/keyword-coverage.ts) decides the score, never the prefilter.
import { h1bRecord, type H1bRecord } from '@/lib/visa/h1b'
import { postSponsorship, type PostSponsorship } from '@/lib/visa/post-sponsorship'
import type { PrismaClient } from '@prisma/client'
import { matchAtsUrl, parseAtsResponse } from '@/lib/job-resolve/ats'
import { extractJobKeywords, fitCoverage } from '@/lib/skill-check'
import { weightedScore } from '@/lib/keyword-coverage'
import type { ParsedResume } from '@/types/parsed-resume'
import { parseWorkdaySearch, roleKey, workdaySearchRequest, type WorkdayBoard } from './boards'
import { WORKDAY_BOARDS } from './board-list'
import { blendedFit, capThin, fitLabel, isThinAd, matchWhy, type FitLabel, type MatchWhy } from './match-reasons'
import { fallbackTitles, levelAdjust, prescore, resumeProfile, stateName, titleFit, titleRelevant, usState, wantsEntry } from './prefilter'
import { abroadFit, personCountry } from './region'
import { titleHasWord } from './filters'
import { viaOf } from './sources'
import { levelRankAdjust, type Level } from './fitting-shared'
import { himalayasQueries, searchHimalayas } from './himalayas'
import { syncBoard, toJobRow } from './sync'
import { payFromText } from '@/lib/pay'
import { ghostSignals, scamSignals, staleYearTitle, stripReqNumber } from '@/lib/job-checks'
import { searchUsajobs, usajobsConfigured, usajobsQueries } from './usajobs'
import { pickSearchTitles, type PickInput } from './pick-titles'
import { licenseCheck, licenseNeed, personLicense, type PersonLicense } from './license'
import { adzunaConfigured, adzunaCountry, adzunaErrorLabel, adzunaQueries, searchAdzuna, type AdzunaAuth } from './adzuna'

export type Workplace = 'remote' | 'near' | 'both'
export const WORKPLACES: Workplace[] = ['remote', 'near', 'both']
export const isWorkplace = (v: unknown): v is Workplace => v === 'remote' || v === 'near' || v === 'both'

export interface MatchPrefs {
  targetTitles: string[]
  workplace: Workplace
  /** The levels they picked in the fitting (src/lib/feed/fitting.ts). Empty/absent: judge by the resume's years. */
  levels?: Level[]
  /** What they said they're after, in their own words. The title picker puts it ahead of the resume. */
  want?: string
}

/** How many jobs get the real Job match per run (each may need one model call the first time). */
export const MATCH_TOP = 25
/** Jobs that get the free title + skills pass. */
const TITLE_POOL = 200
/** Below this the prefilter says "not your kind of job": not worth a model call. */
export const MIN_PRESCORE = 30
/** A run that scored at least this many jobs replaces older matches. */
export const PRUNE_MIN = 10

type Db = Pick<PrismaClient, 'job' | 'jobMatch' | 'feedPrefs'>

export interface MatchDeps {
  db: Db
  fetchFn?: typeof fetch
  /** Job match keywords for one job (a model call). */
  extract?: (job: { title: string; company: string; description: string }) => Promise<string[]>
  /** Asked before each model call: false once a spend ceiling is reached or AI is paused. */
  canSpend?: () => Promise<boolean> | boolean
  workdayBoards?: WorkdayBoard[]
  /** How many jobs to score this run (Pro sees up to 50). Default MATCH_TOP. */
  top?: number
  /** USAJOBS key and email; null turns it off (tests). Default: from the env. */
  usajobs?: { key: string; email: string } | null
  /** Adzuna keys; null turns it off (tests). Default: from the env. */
  adzuna?: AdzunaAuth | null
  /** false turns Himalayas off (tests). Default on. */
  himalayas?: boolean
  /** The model's search titles for this person (src/lib/feed/pick-titles.ts); null turns it off (tests). */
  pickTitles?: ((input: PickInput) => Promise<string[]>) | null
  now?: Date
}

export interface MatchRun {
  searched: string[]
  workdayJobs: number
  /** Why Workday calls failed this run, e.g. "403x40 timeoutx8" (empty when none did). */
  workdayErrors?: string
  /** Why Adzuna searches failed ("nokeys", "401x2"), when any did. */
  adzunaErrors?: string
  usajobsJobs: number
  adzunaJobs: number
  himalayasJobs: number
  /** Where the person lives when it isn't the US ("it"): their list is remote jobs open to them. */
  abroad?: string
  pool: number
  scored: number
  extracted: number
  fetched: number
  skippedNoBudget: number
  ms: number
}

/**
 * Workday search ignores where you live, and one page per employer is mostly other places.
 * So we also ask for "{title} {state}" and "{title} Remote", per where they want to work.
 */
export function workdayQueries(titles: string[], workplace: Workplace, homeState: string | null): string[] {
  const state = homeState ? stateName(homeState) : null
  return titles.flatMap((t) => [t, ...(workplace !== 'remote' && state ? [`${t} ${state}`] : []), ...(workplace !== 'near' || !state ? [`${t} Remote`] : [])])
}

/**
 * The list order: what the resume can honestly reach for this job (its words plus what it
 * shows in other words, which a tailor puts in the job's words), plus half the title fit. A
 * career changer who asks for "Operations Coordinator" sees Operations Coordinator jobs first
 * even when few of their exact words show yet, ahead of a Data Analyst job that happens to
 * share two of them.
 */
export function matchRank(reach: number, titleFit: number): number {
  return reach + Math.round(titleFit / 2)
}

/**
 * One title that names several roles, split into each: "Marketing, Website & CRM Operations"
 * -> Marketing Operations, Website Operations, CRM Operations. The last part's last word is
 * the shared role. Plain titles stay as they are. Also fixes a glued "&or" ("&orCRM").
 */
export function expandTitles(titles: string[]): string[] {
  const out: string[] = []
  for (const raw of titles) {
    const t = raw.replace(/&\s*or(?=[A-Z\s])/g, '&').replace(/\s+/g, ' ').trim()
    // "Consultant / Director – Research, Operations & Web Delivery": roles before the dash, the
    // fields after it. Each field gets each role ("Research Consultant", "Operations Director"),
    // not the last word glued onto every part ("Consultant Delivery", which matched Amazon
    // delivery drivers and gave a research director a list of delivery jobs).
    const dash = t.match(/^([^,]+?)\s+[\u2013\u2014-]\s+(.+)$/)
    if (dash) {
      const roles = dash[1].split(/\s*(?:\/|&|\band\b|\bor\b)\s*/i).map((p) => p.trim()).filter(Boolean)
      const fields = dash[2].split(/\s*(?:,|&|\/|\band\b|\bor\b)\s*/i).map((p) => p.trim()).filter(Boolean)
      if (roles.length && roles.every((r) => r.split(' ').length <= 2) && fields.length >= 2) {
        for (const f of fields.slice(0, 3)) for (const r of roles) out.push(`${f} ${r}`)
        continue
      }
    }
    const parts = t.split(/\s*(?:,|&|\/|\band\b|\bor\b)\s*/i).map((p) => p.trim()).filter(Boolean)
    // Only a comma or slash says "several roles": "Health & Safety Manager" is one.
    if (parts.length < 2 || !/[,/]/.test(t)) {
      if (t) out.push(t)
      continue
    }
    const last = parts[parts.length - 1]
    const role = last.split(' ').length > 1 ? last.split(' ').slice(-1)[0] : ''
    for (const p of parts) out.push(role && !p.toLowerCase().endsWith(role.toLowerCase()) ? `${p} ${role}` : p)
  }
  return [...new Set(out)]
}

/**
 * Target titles to carry to a replacement resume: only those that fit the NEW resume's field
 * (the same role in other words counts), whether they typed them or the model picked them. A
 * nurse who replaces a developer's resume must not keep "Software Engineer"; a developer who
 * replaces it with a newer developer resume keeps theirs. Nothing fits (or no titles on the new
 * resume): [], and the next run picks fresh ones.
 */
export function carryTitles(titles: string[], resume: ParsedResume): string[] {
  const profile = resumeProfile(resume, {})
  const mine = new Set((profile.raw ?? []).map((t) => t.trim().toLowerCase()))
  return titles.filter((t) => {
    const title = t.trim()
    if (!title) return false
    return mine.has(title.toLowerCase()) || [title, ...expandTitles([title])].some((x) => titleRelevant(x, profile))
  })
}

/** What we search for: their target titles, else their latest job title. */
/** Titles a run searches the boards for (2 when only the person's own, up to this with the model's). */
export const MAX_SEARCH = 4
/** Titles kept on a resume's saved prefs and counted as "the job they want" when listing. */
export const MAX_SAVED_TITLES = 6

export function searchTitles(resume: ParsedResume, prefs: MatchPrefs, max = MAX_SAVED_TITLES): string[] {
  const own = prefs.targetTitles.map((t) => t.trim()).filter(Boolean)
  const titles = own.length ? own : resume.experience.slice(0, 1).map((e) => e.title.trim()).filter(Boolean)
  if (!titles.length) return fallbackTitles(resume)
  return [...new Set(titles)].slice(0, max)
}

async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await fn(item)
  }))
}

// Some employers (Allina, Nordstrom) answer 500 without a language.
const WORKDAY_HEADERS = { 'content-type': 'application/json', accept: 'application/json', 'accept-language': 'en-US' }

/** How long the whole Workday step may take: slow or down employers are skipped, not waited on. */
export const WORKDAY_BUDGET_MS = 20_000

/** Refusals (429/403) with no success yet before the rest of the Workday calls are skipped. */
export const WORKDAY_BLOCKED_STOP = 30

/**
 * Step 1: ask every Workday employer for these searches, and keep what comes back. Returns how
 * many different jobs. One write for all of them at the end (each write is a round trip on a
 * one-connection pool), and nothing past the time budget.
 */
/** Counts failed Workday calls by reason ("403", "timeout", "error", "budget"). */
export type WorkdayFailures = Record<string, number>

/** "403x40 timeoutx8", biggest first; "" when nothing failed. */
export function workdayFailureLabel(f: WorkdayFailures): string {
  return Object.entries(f)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([k, n]) => `${k}x${n}`)
    .join(' ')
}

export async function searchWorkday(db: Db, queries: string[], { fetchFn = fetch, boards = WORKDAY_BOARDS, now = new Date(), budgetMs = WORKDAY_BUDGET_MS, failures = {} as WorkdayFailures } = {}): Promise<number> {
  const fail = (why: string) => {
    failures[why] = (failures[why] ?? 0) + 1
  }
  const rows = new Map<string, ReturnType<typeof toJobRow>>()
  const tasks = boards.flatMap((b) => queries.map((t) => ({ b, t })))
  const stop = AbortSignal.timeout(budgetMs)
  // Workday sits behind one Cloudflare front door: when the first answers are all 429/403, the
  // rest will be too, and hundreds more calls only lengthen the user's wait and the block.
  let ok = 0
  let blocked = 0
  await pool(tasks, 24, async ({ b, t }) => {
    if (stop.aborted) return fail('budget')
    if (!ok && blocked >= WORKDAY_BLOCKED_STOP) return fail('skipped')
    try {
      const req = workdaySearchRequest(b, t)
      const res = await fetchFn(req.url, { method: 'POST', body: req.body, headers: WORKDAY_HEADERS, signal: AbortSignal.any([AbortSignal.timeout(10_000), stop]) })
      if (res.status === 429 || res.status === 403) blocked++
      if (!res.ok) return fail(String(res.status))
      ok++
      for (const j of parseWorkdaySearch(b, await res.json(), now)) rows.set(j.key, toJobRow(j, now))
    } catch (e) {
      // One employer timing out never stops the rest.
      fail((e as Error)?.name === 'TimeoutError' || (e as Error)?.name === 'AbortError' ? 'timeout' : 'error')
    }
  })
  if (rows.size) await syncBoard(db as never, 'workday:search', [...rows.values()], { complete: false, now })
  return rows.size
}

/** Rank points off per ghost-job sign; jobs with scam signs or a passed closing date are dropped. */
export const GHOST_POINTS: Record<string, number> = { old: -10, reposted: -10, pipeline: -20, agency: -8 }

/**
 * Rank points for how live a job looks: 0 for a fresh, plain ad, less for each ghost-job sign
 * (old, reposted, "future openings", an agency), and null for scam signs or a closed ad.
 */
export function freshness(description: string, postedAt: Date | null, now = new Date()): number | null {
  if (scamSignals(description).length) return null
  const signs = ghostSignals(description, { posted: postedAt?.toISOString().slice(0, 10) }, now)
  if (signs.some((s) => s.id === 'closed')) return null
  return signs.reduce((n, s) => n + (GHOST_POINTS[s.id] ?? 0), 0)
}

/** Rank points off a remote job that doesn't say who it's open to (often US-only). */
export const MAYBE_PLACE = -25

/**
 * Someone outside the US: everything that isn't in the US, remote or on-site. abroadFit then
 * keeps the remote jobs open to them and the on-site ones in their country.
 */
export function abroadFilter(workplace: Workplace) {
  const base = { closedAt: null }
  if (workplace === 'remote') return { ...base, remote: true, country: { not: 'us' } }
  if (workplace === 'near') return { ...base, country: 'other' }
  return { ...base, OR: [{ remote: true, country: { not: 'us' } }, { country: 'other' }] }
}

/** The open-job filter for where they want to work. Null home state: remote only for "near". */
export function placeFilter(workplace: Workplace, homeState: string | null) {
  const base = { closedAt: null, country: { not: 'other' } }
  if (workplace === 'remote' || !homeState) return { ...base, remote: true }
  if (workplace === 'near') return { ...base, usState: homeState }
  return { ...base, OR: [{ remote: true }, { usState: homeState }] }
}

/** Full text for a job we only know by title (Workday), through the resolver's own parser. */
export async function fetchDescription(job: { url: string }, fetchFn: typeof fetch): Promise<{ description: string; payLabel: string | null } | null> {
  const ats = matchAtsUrl(job.url)
  if (!ats) return null
  try {
    const res = await fetchFn(ats.apiUrl, { headers: { accept: 'application/json', 'accept-language': 'en-US' }, signal: AbortSignal.timeout(15_000) })
    if (!res.ok) return null
    const parsed = parseAtsResponse(ats, await res.json(), job.url)
    return parsed ? { description: parsed.description.slice(0, 50_000), payLabel: payFromText(parsed.description)?.label ?? null } : null
  } catch {
    return null
  }
}

export async function runMatch(deps: MatchDeps, input: { userId: string; resumeId: string; resume: ParsedResume; prefs: MatchPrefs }): Promise<MatchRun> {
  const started = Date.now()
  const { db, fetchFn = fetch, extract = (j) => extractJobKeywords(j), canSpend = () => true, now = new Date() } = deps
  const { userId, resumeId, resume } = input
  // Titles they picked stay first; the model adds real titles for their field. If the call fails
  // or spending is paused, the splitter's titles (searchTitles) stand alone.
  const own = input.prefs.targetTitles.map((t) => t.trim()).filter(Boolean)
  const pick = deps.pickTitles === undefined ? pickSearchTitles : deps.pickTitles
  const picked = pick && (await canSpend()) ? await pick({ resume, own, levels: input.prefs.levels, workplace: input.prefs.workplace, want: input.prefs.want }).catch(() => []) : []
  // Saved with their prefs so the list (which reads them back) counts the model's titles as close too.
  // When they said what they want, the model's new titles go first so a full list of older ones can't push them out.
  const savedTitles = picked.length ? [...new Set(input.prefs.want ? [...picked, ...own] : [...own, ...picked])].slice(0, MAX_SAVED_TITLES) : input.prefs.targetTitles
  const prefs: MatchPrefs = { ...input.prefs, targetTitles: savedTitles }
  // What the boards are asked for: the model's titles first (a combined resume title like "Consultant / Director
  // - Research, Operations & Web Delivery" is a poor query), then their own split into single roles.
  const searched = picked.length ? [...new Set([...picked.slice(0, 3), ...expandTitles(own), ...picked.slice(3)])].slice(0, MAX_SEARCH) : searchTitles(resume, prefs).slice(0, 2)
  const run: MatchRun = { searched, workdayJobs: 0, usajobsJobs: 0, adzunaJobs: 0, himalayasJobs: 0, pool: 0, scored: 0, extracted: 0, fetched: 0, skippedNoBudget: 0, ms: 0 }

  const country = personCountry(resume.contact.location)
  const abroad = country && country !== 'us' ? country : null
  const homeState = abroad ? null : usState(resume.contact.location)
  if (abroad) run.abroad = abroad
  // Workday employers, USAJOBS and Adzuna (each when its key is set) at the same time. Workday
  // search and USAJOBS are US jobs (USAJOBS needs citizenship): skipped for someone abroad.
  // Adzuna searches their own country when it covers it.
  const workdayFailures: WorkdayFailures = {}
  const adzunaFailures: Record<string, number> = {}
  const adzunaCc = abroad ? adzunaCountry(abroad) : 'us'
  // Search engines get one title per role ("Marketing, Website & CRM Operations" is three).
  const queries = (picked.length ? run.searched : expandTitles(run.searched)).slice(0, picked.length ? MAX_SEARCH : 3)
  const [workday, federal, adzuna, remoteBoard] = await Promise.all([
    abroad ? 0 : searchWorkday(db, workdayQueries(run.searched.slice(0, 3), prefs.workplace, homeState), { fetchFn, boards: deps.workdayBoards ?? WORKDAY_BOARDS, now, failures: workdayFailures }),
    abroad ? 0 : searchUsajobs(db, usajobsQueries(run.searched, prefs.workplace, homeState), { fetchFn, now, auth: deps.usajobs === undefined ? usajobsConfigured() : deps.usajobs }),
    adzunaCc ? searchAdzuna(db, adzunaQueries(queries, prefs.workplace, homeState, adzunaCc), { fetchFn, now, auth: deps.adzuna === undefined ? adzunaConfigured() : deps.adzuna, errors: adzunaFailures }) : 0,
    // Remote jobs open to their country (theirs or the US). Not for near-only.
    deps.himalayas === false || prefs.workplace === 'near' ? 0 : searchHimalayas(db, himalayasQueries(queries, country ?? 'us'), { fetchFn, now }),
  ])
  run.workdayJobs = workday
  run.workdayErrors = workdayFailureLabel(workdayFailures)
  run.usajobsJobs = federal
  run.adzunaJobs = adzuna
  run.adzunaErrors = adzunaErrorLabel(adzunaFailures)
  run.himalayasJobs = remoteBoard

  // Step 2a: titles only, everything open in their area.
  const profilePrefs = { targetTitles: picked.length ? [...expandTitles(own), ...picked].slice(0, MAX_SAVED_TITLES) : expandTitles(prefs.targetTitles.filter((t) => t.trim())) }
  const profile = resumeProfile(resume, profilePrefs)
  const entry = wantsEntry(profilePrefs.targetTitles, profile.years)
  // Rank points for where the job is: 0, or MAYBE_PLACE for a bare "Remote" shown to someone abroad.
  const placeAdj = new Map<string, number>()
  const found = await db.job.findMany({
    where: abroad ? abroadFilter(prefs.workplace) : placeFilter(prefs.workplace, homeState),
    select: { id: true, title: true, company: true, location: true, remote: true },
  })
  const open = abroad
    ? found.filter((j) => {
        const fit = abroadFit(j, abroad, prefs.workplace)
        if (fit === 'maybe') placeAdj.set(j.id, MAYBE_PLACE)
        return !!fit
      })
    : found
  run.pool = open.length
  const seenRole = new Set<string>()
  const byTitle = open
    .map((j) => ({ j, s: prescore({ title: j.title, location: j.location, description: '' }, profile, { abroad: !!abroad }) }))
    .filter((x) => x.s.title > 0 && titleRelevant(x.j.title, profile))
    .sort((a, b) => b.s.score - a.s.score)
    .filter((x) => !seenRole.has(roleKey(x.j)) && !!seenRole.add(roleKey(x.j)))
    .slice(0, TITLE_POOL)

  // Step 2b: title + skills, with the text. Workday jobs have no text yet: they ride on title.
  const full = await db.job.findMany({
    where: { id: { in: byTitle.map((x) => x.j.id) } },
    select: { id: true, title: true, company: true, location: true, remote: true, description: true, keywords: true, url: true, source: true, postedAt: true },
  })
  const license = personLicense(resume)
  const top = full
    .map((j) => {
      const s = prescore({ title: j.title, location: j.location, description: j.description }, profile, { abroad: !!abroad })
      // A missing text can't show skills: give it the title-only score, which already is.
      const levelPts = prefs.levels?.length ? levelRankAdjust(j.title, prefs.levels) : levelAdjust(j.title, profile.years, entry)
      const adj = levelPts + (placeAdj.get(j.id) ?? 0)
      return { j, score: j.description ? s.score : Math.round(s.title * 0.6), titleFit: titleFit(j.title, profile), adj }
    })
    .filter((x) => x.score >= MIN_PRESCORE)
    .sort((a, b) => b.score + b.adj - (a.score + a.adj))
    .slice(0, deps.top ?? MATCH_TOP)

  // Step 3: text and keywords where missing. A few at a time; each job is done once, ever.
  const ready: { id: string; prescore: number; titleFit: number; adj: number; keywords: string[] }[] = []
  await pool(top, 4, async ({ j, score, titleFit, adj }) => {
    let description = j.description
    if (!description) {
      const got = await fetchDescription(j, fetchFn)
      if (!got) return
      description = got.description
      run.fetched++
      await db.job.update({ where: { id: j.id }, data: { description, payLabel: got.payLabel } })
    }
    let keywords = j.keywords
    if (keywords.length < 5) {
      if (!(await canSpend())) {
        run.skippedNoBudget++
        return
      }
      try {
        keywords = await extract({ title: j.title, company: j.company, description })
      } catch {
        return
      }
      run.extracted++
      await db.job.update({ where: { id: j.id }, data: { keywords, keywordsAt: now } })
      if (keywords.length < 5) return
    }
    // Scams never make the list; old, "talent pool" and agency ads sink (same checks as /check).
    const fresh = freshness(description, j.postedAt, now)
    if (fresh === null) return
    // A remote nursing job that names states and offers no compact way in, for a license we read
    // on their resume that can't cover it. Unknown or guessed licenses never hide a job.
    if (licenseCheck(licenseNeed({ title: j.title, description, remote: j.remote }), license).status === 'out') return
    ready.push({ id: j.id, prescore: score, titleFit, adj: adj + fresh, keywords })
  })

  // Step 4: the real Job match, saved. Saved / dismissed / tailored marks stay as they are.
  for (const r of ready) {
    const cov = fitCoverage(r.keywords, resume)
    const reach = weightedScore(r.keywords, [...cov.present, ...cov.related])
    const data = { score: cov.score, rank: matchRank(reach, r.titleFit) + r.adj, prescore: r.prescore, present: cov.present, related: cov.related, missing: cov.missing }
    await db.jobMatch.upsert({ where: { resumeId_jobId: { resumeId, jobId: r.id } }, create: { userId, resumeId, jobId: r.id, ...data }, update: data })
  }
  run.scored = ready.length
  // A full run replaces the list: matches from older runs that didn't make it this time go,
  // unless the person saved, dismissed or tailored them. A thin run (budget, outage) keeps them.
  if (ready.length >= PRUNE_MIN) {
    await db.jobMatch.deleteMany({ where: { resumeId, jobId: { notIn: ready.map((r) => r.id) }, savedAt: null, dismissedAt: null, applicationId: null } })
  }
  await db.feedPrefs.upsert({
    where: { resumeId },
    create: { resumeId, userId, targetTitles: savedTitles, workplace: prefs.workplace, matchedAt: now },
    update: { matchedAt: now, ...(picked.length ? { targetTitles: savedTitles } : {}) },
  })
  run.ms = Date.now() - started
  return run
}

export interface MatchDTO {
  id: string
  jobId: string
  score: number
  present: string[]
  related: string[]
  missing: string[]
  /** What a tailor can honestly reach: its words plus what it shows in other words. */
  reach: number
  savedAt: string | null
  applicationId: string | null
  isNew: boolean
  /** Visa sponsorship signals: what the post says, and the employer's H-1B record. */
  visa: { post: PostSponsorship; h1b: H1bRecord | null }
  /** Title, skills and level, in short (when the list knows the resume). */
  why?: MatchWhy
  /** A remote nursing job's license ask, when the resume can't settle it ("Needs an active license in TX or a multistate license"). */
  license?: string
  /** Strong / Good / Stretch, from reach and why. */
  fit: FitLabel
  job: { title: string; company: string; location: string; remote: boolean; payLabel: string | null; postedAt: string | null; url: string; via: string | null }
}

/** Below this reach (its words plus other words, 0-100) a job shares too little with the resume to list. */
export const MIN_LIST_REACH = 8
/** A partly matching title ("Client Operations Manager" for "Operations Director") lists from here. */
export const MIN_PARTIAL_REACH = 6

/**
 * Is a saved match worth showing? Saved or tailored ones always stay. Otherwise the resume must
 * reach a real share of the job's key skills; a close title (the same job in other words) may
 * list with a little less, but never with nothing. One stray related word is not a match: it
 * showed a 0% "Offshore Delivery Manager" to a research director, and they spent a tailor on it.
 */
export function worthListing(m: { reach: number; saved: boolean; titleClose: boolean; titlePartial?: boolean }): boolean {
  if (m.saved) return true
  if (m.reach >= MIN_LIST_REACH) return true
  if (m.titleClose && m.reach > 0) return true
  return !!m.titlePartial && m.reach >= MIN_PARTIAL_REACH
}

/**
 * This resume's matches, best first (matchRank): open jobs only, dismissed ones hidden, and
 * none that share (almost) nothing with the resume (worthListing), unless saved.
 */
export async function listMatches(
  db: Pick<PrismaClient, 'jobMatch'>,
  userId: string,
  resumeId: string,
  take: number,
  who?: { wanted: string[]; years: number; levels?: Level[]; license?: PersonLicense },
  /** Jobs whose title has any of these words are left out (the person's own filter). */
  excludeWords: string[] = []
): Promise<{ matches: MatchDTO[]; total: number; locked: { title: string; company: string }[] }> {
  // The person's skip words are whole words: the DB narrows to titles containing the text, then
  // titleHasWord keeps only real word hits ("intern" must not hide "Internal Auditor").
  let skipIds: string[] = []
  if (excludeWords.length) {
    const near = await db.jobMatch.findMany({
      where: { userId, resumeId, OR: excludeWords.map((w) => ({ job: { title: { contains: w, mode: 'insensitive' as const } } })) },
      select: { id: true, job: { select: { title: true } } },
    })
    skipIds = near.filter((m) => excludeWords.some((w) => titleHasWord(m.job.title, w))).map((m) => m.id)
  }
  const where = {
    userId,
    resumeId,
    dismissedAt: null,
    job: { closedAt: null },
    ...(skipIds.length ? { id: { notIn: skipIds } } : {}),
    OR: [{ score: { gt: 0 } }, { related: { isEmpty: false } }, { savedAt: { not: null } }, { applicationId: { not: null } }],
  }
  // One resume holds at most a run or two of matches (25-50 each). A light read of all of them
  // (no job text: egress) decides which are worth showing (worthListing); only the ones shown
  // are read in full. The total counts what is worth showing.
  const light = await db.jobMatch.findMany({
    where,
    orderBy: [{ rank: 'desc' }, { score: 'desc' }, { prescore: 'desc' }],
    take: 200,
    select: { id: true, score: true, present: true, related: true, missing: true, savedAt: true, applicationId: true, job: { select: { title: true, company: true, keywords: true } } },
  })
  const worthyIds = light
    .filter((m) => {
      const reach = Math.max(m.score, weightedScore(m.job.keywords, [...m.present, ...m.related]))
      const fit = who ? matchWhy(m.job.title, m, who.wanted, who.years, who.levels).title.fit : null
      if (staleYearTitle(m.job.title) && !m.savedAt && !m.applicationId) return false
      return worthListing({ reach, saved: !!m.savedAt || !!m.applicationId, titleClose: fit === 'close', titlePartial: fit === 'partly' })
    })
    .map((m) => m.id)
  const total = worthyIds.length
  // What the plan limit hides: the next few title + employer pairs (no fit claim, the full ad is not read).
  const byId = new Map(light.map((m) => [m.id, m]))
  const locked = worthyIds
    .slice(take, take + 3)
    .map((id) => byId.get(id))
    .filter((m): m is NonNullable<typeof m> => !!m)
    .map((m) => ({ title: stripReqNumber(m.job.title), company: m.job.company }))
  const order = new Map(worthyIds.slice(0, take).map((id, i) => [id, i]))
  const rows = (
    await db.jobMatch.findMany({
      where: { id: { in: [...order.keys()] } },
      include: { job: { select: { title: true, company: true, location: true, remote: true, payLabel: true, postedAt: true, url: true, keywords: true, source: true, description: true } } },
    })
  ).sort((x, y) => (order.get(x.id) ?? 0) - (order.get(y.id) ?? 0))
  return {
    total,
    locked,
    matches: rows.map(({ job: { keywords, source, description, ...job }, ...m }) => {
      const reach = Math.max(m.score, weightedScore(keywords, [...m.present, ...m.related]))
      const why = who ? matchWhy(job.title, m, who.wanted, who.years, who.levels) : undefined
      const thin = isThinAd(description, source)
      const lic = who ? licenseCheck(licenseNeed({ title: job.title, description: description ?? '', remote: job.remote }), who.license ?? null) : null
      return {
      id: m.id,
      jobId: m.jobId,
      // Both on the blended fit scale (blendedFit); the raw skill share stays in the DB.
      score: capThin(blendedFit(m.score, why), thin),
      present: m.present,
      related: m.related,
      missing: m.missing,
      reach: capThin(Math.max(blendedFit(m.score, why), blendedFit(reach, why)), thin),
      fit: fitLabel(capThin(blendedFit(m.score, why), thin)),
      savedAt: m.savedAt?.toISOString() ?? null,
      applicationId: m.applicationId,
      isNew: !m.seenAt,
      visa: { post: postSponsorship(description ?? ''), h1b: h1bRecord(job.company) },
      ...(why ? { why } : {}),
      ...(lic?.status === 'note' ? { license: lic.note } : {}),
      // Ads found through a job search engine say where they came from (Adzuna's terms).
      job: { ...job, title: stripReqNumber(job.title), postedAt: job.postedAt?.toISOString() ?? null, via: viaOf(source) },
      }
    }),
  }
}
