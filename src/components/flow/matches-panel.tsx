"use client"

// Matches on upload: "What job do you want next?" once, then the open jobs that fit this
// resume, best real match first. Tailor fills the Job card with the full post: no link to
// paste. Shown on the Job card (the step right after the upload) and, shorter, on Home.
import { ADZUNA_HOME, ADZUNA_LABEL, ADZUNA_LABEL_MIN } from '@/lib/feed/adzuna-label'
import { creditOf } from '@/lib/feed/himalayas-label'
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { Banknote, Bookmark, BookmarkCheck, Clock, Loader2, MapPin, RefreshCw, Ruler, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn, skillLabel } from "@/lib/utils"
import { usState } from "@/lib/feed/prefilter"
import { matchAgeNote } from "@/lib/job-checks"
import { findMatches, loadFeed, logFitting, markMatch, openMatch, saveExcludeWords, type FeedDTO, type FeedMatchDTO, type FittingAnswers, type JobDraft, type Workplace } from "./api"
import { Fitting, type FittingValues } from "./fitting"
import { capture } from "@/lib/client-track"
import { LEVEL_LABEL, type Level } from "@/lib/feed/fitting-shared"
import { ErrorNote, inputClass } from "./ui"
import { MeasuringMoment } from "./shop-floor"
import { Stitching, TapeMeasure } from "@/components/ui/tailor"
import { SkillDemandCard } from "./gap-plans"
import { VISA_EVENT, VISA_KEY, VISA_ONLY_KEY, readFlag, writeFlag } from "@/lib/visa/visa-pref"

/** Show the tailor forecast when it adds at least this many points (below that it's noise). */
const FIT_LIFT_MIN = 3

/** "3 hours ago", "2 days ago": when the list was last built. */
function ago(iso: string | null): string {
  if (!iso) return ""
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000))
  if (mins < 2) return "just now"
  if (mins < 60) return `${mins} minutes ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 36) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`
  return `${Math.round(hrs / 24)} days ago`
}

/** Matches for a search box: every word must appear in the title, company or place. */
export function searchMatches<T extends { job: { title: string; company: string; location: string } }>(list: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter((m) => {
    const hay = `${m.job.title} ${m.job.company} ${m.job.location}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
  } catch {
    return true
  }
}

/** The score counts up the first time a card shows (skipped for reduced motion). */
function CountUp({ to, ms = 600 }: { to: number; ms?: number }) {
  const [n, setN] = useState(to)
  useEffect(() => {
    if (prefersReducedMotion() || to <= 0) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restarts the requestAnimationFrame count-up
    setN(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{n}</>
}

/** Where the match is now and where tailoring can take it. */
/** A short tape measure: the solid fill is the match now, the basting stitch is where a tailor takes it. */
function ReachBar({ score, reach }: { score: number; reach: number }) {
  return <TapeMeasure value={score} reach={reach} size="sm" className="w-24 pt-1" />
}

// The search is one request, so the steps follow the clock (about where the server is), and
// the last one stays open until the results land.
const SEARCH_STAGES = [
  { id: "boards", label: "Searching job boards at companies like Target, 3M and Stripe", at: 0 },
  { id: "titles", label: "Picking the jobs that fit what you want next", at: 8_000 },
  { id: "reading", label: "Reading the top jobs and checking your real match", at: 12_000 },
  { id: "ranking", label: "Ranking them, best match first", at: 30_000 },
]

function useSearchStage(running: boolean): string | null {
  const [stage, setStage] = useState<string | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stage follows a timer while the search runs
    if (!running) return setStage(null)
    const started = Date.now()
    const tick = () => {
      const t = Date.now() - started
      setStage([...SEARCH_STAGES].reverse().find((s) => t >= s.at)!.id)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [running])
  return stage
}

function placeLabel(workplace: Workplace, home: string): string {
  // No US state on the resume: the search can only show remote jobs, so say that.
  if (!usState(home)) return "Remote"
  const near = `near ${home}`
  return workplace === "remote" ? "Remote" : workplace === "near" ? near : `Remote or ${near}`
}


/** Hidden by "possible sponsors only": the post rules it out, or the employer has no H-1B record. */
export function rulesOutSponsor(m: Pick<FeedMatchDTO, "visa">): boolean {
  if (!m.visa) return false
  if (m.visa.post === "no") return true
  if (m.visa.post === "yes") return false
  return m.visa.h1b?.approvals === 0
}

/** "FY2021-FY2023" -> "FY21-23". */
const shortYears = (y: string) => y.replace(/FY20(\d\d)-FY20(\d\d)/, "FY$1-$2").replace(/^FY20(\d\d)$/, "FY$1")

function VisaLine({ visa }: { visa: NonNullable<FeedMatchDTO["visa"]> }) {
  const parts: ReactNode[] = []
  if (visa.post === "no") parts.push(<span key="p" className="font-medium text-warn">The post says no visa sponsorship</span>)
  if (visa.post === "yes") parts.push(<span key="p" className="font-medium text-success">The post offers visa sponsorship</span>)
  if (visa.h1b && visa.h1b.approvals > 0)
    parts.push(
      <span key="h" title={`From USCIS's public H-1B data: workers this employer got approved, ${visa.h1b.years}. Past filings, not a promise that this job sponsors.`}>
        H-1B: {visa.h1b.approvals.toLocaleString("en-US")} approved ({shortYears(visa.h1b.years)})
      </span>
    )
  else if (visa.h1b && visa.post !== "yes")
    parts.push(
      <span key="h" title="None in USCIS's H-1B data under this name. Some companies file under a different legal name, so check before you rule it out.">
        No H-1B record found
      </span>
    )
  if (!parts.length) return null
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
      {parts.flatMap((p, i) => (i ? [<span key={`d${i}`} aria-hidden>·</span>, p] : [p]))}
    </p>
  )
}

const TITLE_FIT = { close: "Title matches", partly: "Title partly matches", different: "Different title" } as const

/** Why it's a match, in one line: title, skills, level. */
function MatchWhyLine({ why }: { why: NonNullable<FeedMatchDTO["why"]> }) {
  const { title, skills, level } = why
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-text-muted">
      <span title={title.wanted ? `Compared with ${title.wanted}` : undefined}>{TITLE_FIT[title.fit]}</span>
      {skills.of > 0 && (
        <>
          <span aria-hidden>·</span>
          <span title="The job's key skills your resume shows in its words, and in other words">
            {skills.have} of {skills.of} key skills{skills.other > 0 ? `, ${skills.other} more in other words` : ""}
          </span>
        </>
      )}
      <span aria-hidden>·</span>
      <span className={level.fits || level.near ? undefined : "font-medium text-warn"}>{level.note}</span>
    </p>
  )
}

function scoreTone(score: number, fit?: FeedMatchDTO["fit"]): string {
  if (fit ? fit === "Strong" : score >= 80) return "bg-success-tint text-text"
  if (fit ? fit === "Good" : score >= 60) return "bg-surface-raised text-text"
  return "bg-surface-raised text-text-muted"
}

const FIT_TITLE = {
  Strong: "Strong fit: right role, right level, and most of the key skills are already on your resume",
  Good: "Good fit: the right kind of role for you; tailoring can close the remaining skill gap",
  Stretch: "Stretch: a different role or level, or a lot of skills your resume doesn't show yet",
} as const

/** One match as a pinned "occasion" on the Home board: the job, a tape for the fit, one button. */
function OccasionCard({ m, i, opening, gift, giftPending, onTailor }: { m: FeedMatchDTO; i: number; opening: string | null; gift: boolean; giftPending: boolean; onTailor: () => void }) {
  const strong = m.fit ? m.fit === "Strong" : m.score >= 80
  const posted = matchAgeNote(m.job.postedAt)
  return (
    <li
      className="relative flex flex-col rounded-sm border border-border bg-surface px-3.5 pb-3 pt-5 shadow-[0_6px_10px_-6px_rgb(var(--shadow)/0.3)] motion-safe:animate-rise-in"
      style={{ animationDelay: `${Math.min(i, 10) * 70}ms`, transform: `rotate(${[-0.7, 0.6, -0.3][i % 3]}deg)` }}
    >
      <span className={cn("absolute -top-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full shadow", strong ? "bg-accent" : "bg-warn")} aria-hidden />
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted">
        {m.isNew ? "New today" : posted ? posted : "Open now"}
      </p>
      <p className="mt-1 line-clamp-2 font-semibold leading-snug text-text">
        {/^https:\/\//.test(m.job.url) ? (
          <a href={m.job.url} target="_blank" rel="noopener noreferrer" title="Open the original posting" className="underline-offset-2 hover:underline">
            {m.job.title}
          </a>
        ) : (
          m.job.title
        )}
      </p>
      <p className="mt-0.5 truncate text-xs text-text-muted">
        <span className="font-medium text-text-secondary">{m.job.company}</span>
        {m.job.location ? ` \u00b7 ${m.job.location.length > 28 ? `${m.job.location.slice(0, 25)}...` : m.job.location}` : ""}
      </p>
      {m.job.payLabel && <p className="mt-0.5 truncate text-xs text-text-muted">{m.job.payLabel}</p>}
      <TapeMeasure value={m.score} reach={m.reach >= m.score + FIT_LIFT_MIN ? m.reach : undefined} size="sm" className="mt-3" />
      <p className="mt-1 text-[11px] text-text-muted">
        {m.reach >= m.score + FIT_LIFT_MIN ? `Fits now. Tailored takes it to ${m.reach}%.` : "How it fits now."}
      </p>
      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
        <span title={m.fit ? FIT_TITLE[m.fit] : undefined}>
          <span className={cn("font-serif text-3xl font-semibold tabular-nums leading-none", strong ? "text-success" : "text-text")}>
            <CountUp to={m.score} />
            <span className="text-base">%</span>
          </span>
          {m.fit && <span className="ml-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-text-muted">{m.fit}</span>}
        </span>
        <Button size="sm" variant="inverse" onClick={onTailor} loading={opening === m.id} disabled={!!opening}>
          {m.applicationId ? "Fit again" : "Fit it"}
        </Button>
      </div>
      {gift && m.applicationId && (
        <a
          href={`/dashboard?application=${encodeURIComponent(m.applicationId)}`}
          onClick={() => void fetch(`/api/feed/matches/${m.id}`, { method: "PATCH", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "auto_tailor_opened" }) })}
          className="mt-3 flex items-center gap-2 rounded-card bg-success-tint px-2.5 py-2 text-xs font-medium text-text hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden /> We tailored your resume for this one, see it
        </a>
      )}
      {giftPending && (
        <p className="mt-3 flex items-center gap-2 text-xs text-text-muted" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Tailoring your resume for this one...
        </p>
      )}
    </li>
  )
}

export function MatchesPanel({
  resumeId,
  home,
  compact = false,
  onPick,
  onUpgrade,
  onSeeAll,
}: {
  resumeId: string
  /** The resume's own location ("Saint Paul, MN"), for "near me". */
  home: string
  /** Home: the top 3, no question form (it links to the Job card instead). */
  compact?: boolean
  onPick: (job: JobDraft) => void
  onUpgrade: (reason?: string) => void
  onSeeAll?: () => void
}) {
  const [feed, setFeed] = useState<FeedDTO | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [asking, setAsking] = useState(false)
  const [titles, setTitles] = useState<string[]>([])
  const [workplace, setWorkplace] = useState<Workplace>("both")
  const [running, setRunning] = useState(false)
  // Just searched: the best match drops onto the board like a tag (the same fit-tag motion as the receipt).
  const [fresh, setFresh] = useState(false)
  const searchStage = useSearchStage(running)
  const [error, setError] = useState("")
  const [opening, setOpening] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [excludeInput, setExcludeInput] = useState("")
  const [needsVisa, setNeedsVisa] = useState(false)
  const [sponsorOnly, setSponsorOnly] = useState(false)
  useEffect(() => {
    const sync = () => {
      setNeedsVisa(readFlag(VISA_KEY))
      setSponsorOnly(readFlag(VISA_ONLY_KEY))
    }
    sync()
    window.addEventListener(VISA_EVENT, sync)
    return () => window.removeEventListener(VISA_EVENT, sync)
  }, [])
  const changeSponsorOnly = (on: boolean) => {
    setSponsorOnly(on)
    writeFlag(VISA_ONLY_KEY, on)
  }

  const run = useCallback(
    async (titles: string[], place: Workplace, answers: FittingAnswers = {}) => {
      setRunning(true)
      setError("")
      const r = await findMatches(resumeId, { targetTitles: titles, workplace: place }, answers)
      setRunning(false)
      if (r.ok) {
        setFeed(r)
        setFresh(true)
        setAsking(false)
      } else {
        if (r.matches) setFeed((f) => ({ ...(f as FeedDTO), ...(r as Partial<FeedDTO>) }) as FeedDTO)
        setError(r.error)
      }
    },
    [resumeId]
  )

  // A different resume (or layout) starts from an empty feed while it loads.
  const feedKey = `${resumeId}|${compact}`
  const [syncedFeedKey, setSyncedFeedKey] = useState(feedKey)
  if (feedKey !== syncedFeedKey) {
    setSyncedFeedKey(feedKey)
    setFeed(null)
    setLoadFailed(false)
  }

  useEffect(() => {
    let live = true
    void loadFeed(resumeId).then((r) => {
      if (!live) return
      if (!r.ok) {
        capture("matches_load_failed", { compact })
        return setLoadFailed(true)
      }
      setFeed(r)
      setTitles(r.prefs?.targetTitles ?? r.suggestedTitles)
      setWorkplace(r.prefs?.workplace ?? "both")
      setAsking(!r.prefs)
    })
    return () => {
      live = false
    }
  }, [resumeId, compact, reloadKey])

  // The gift tailor runs after the matches land (up to a minute or two): look again until it's done.
  const giftPending = feed?.autoTailor?.state === "pending"
  useEffect(() => {
    if (!giftPending) return
    const started = Date.now()
    const id = setInterval(() => {
      if (Date.now() - started > 3 * 60 * 1000) return clearInterval(id)
      void loadFeed(resumeId).then((r) => {
        if (r.ok && r.autoTailor?.state !== "pending") setFeed((f) => (f ? { ...f, matches: r.matches, autoTailor: r.autoTailor } : r))
      })
    }, 6000)
    return () => clearInterval(id)
  }, [giftPending, resumeId])
  // Once per person: the server only logs the first "shown".
  const giftMatchId = feed?.autoTailor?.state === "done" ? feed.autoTailor.matchId : null
  const giftShown = useRef<string | null>(null)
  useEffect(() => {
    if (!giftMatchId || giftShown.current === giftMatchId || !feed?.matches.some((m) => m.id === giftMatchId && m.applicationId)) return
    giftShown.current = giftMatchId
    void markMatch(giftMatchId, "auto_tailor_shown")
  }, [giftMatchId, feed?.matches])

  // Home (compact): never a blank spot. A failed load says so and offers a retry.
  if (loadFailed && compact) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted" role="status">
        Couldn&apos;t load your matches.
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setLoadFailed(false)
            setReloadKey((k) => k + 1)
          }}
        >
          Try again
        </Button>
      </p>
    )
  }
  if (loadFailed || feed?.unavailable) return null
  if (!feed) {
    return compact ? null : (
      <p className="flex items-center gap-2 text-sm text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Looking for your matches...
      </p>
    )
  }

  const pick = async (m: FeedMatchDTO) => {
    setOpening(m.id)
    const r = await openMatch(m.id)
    setOpening(null)
    if (!r.ok) return toast.error(r.error)
    if (r.job.closed) toast.message("Heads up: this job just closed on the company's site.")
    onPick(r.job)
  }

  const toggleSave = async (m: FeedMatchDTO) => {
    const saved = !m.savedAt
    setFeed((f) => f && { ...f, matches: f.matches.map((x) => (x.id === m.id ? { ...x, savedAt: saved ? new Date().toISOString() : null } : x)) })
    const r = await markMatch(m.id, saved ? "save" : "unsave")
    if (!r.ok) toast.error(r.error)
    else if (saved) toast.success(r.tracked === false ? "Saved here. Your tracker is full, so it isn't there." : "Saved to your tracker.")
  }

  const exclude = feed.filters?.exclude ?? []
  const changeExclude = async (next: string[]) => {
    const r = await saveExcludeWords(next)
    if (!r.ok) return toast.error(r.error)
    const fresh = await loadFeed(resumeId)
    if (fresh.ok) setFeed(fresh)
  }
  const addExclude = () => {
    const words = excludeInput.split(",").map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2)
    setExcludeInput("")
    const next = [...new Set([...exclude, ...words])]
    if (words.length && next.length !== exclude.length) void changeExclude(next)
  }

  const dismissFitting = () => {
    setFeed((f) => (f?.fitting ? { ...f, fitting: { ...f.fitting, status: "skipped" } } : f))
    capture("onboarding_skipped", { existing: true, banner: true })
    logFitting({ dismiss: true })
  }

  const dismiss = async (m: FeedMatchDTO) => {
    setFeed((f) => f && { ...f, matches: f.matches.filter((x) => x.id !== m.id), total: Math.max(0, f.total - 1) })
    const r = await markMatch(m.id, "dismiss")
    if (!r.ok) toast.error(r.error)
  }

  // ---------- the fitting ----------
  if (asking && !compact) {
    const finish = (v: FittingValues, how: "done" | "skipped") => {
      setTitles(v.titles)
      setWorkplace(v.workplace)
      void run(v.titles, v.workplace, { levels: v.levels, exclude: v.exclude, fitting: how, want: v.want })
    }
    return (
      <Fitting
        initial={{ want: feed.fitting?.want ?? "", titles, levels: (feed.fitting?.levels ?? []) as Level[], workplace, exclude }}
        suggestedLevels={(feed.fitting?.suggestedLevels ?? []) as Level[]}
        home={home}
        existing={!!feed.prefs}
        initialWant={feed.fitting?.want ?? ""}
        running={running}
        stages={SEARCH_STAGES}
        stage={searchStage}
        error={error}
        onFinish={finish}
        onCancel={feed.prefs ? () => setAsking(false) : undefined}
      />
    )
  }
  // Home with no search yet (the question form lives on the Job card): point there instead of nothing.
  if (compact && !feed.prefs) {
    return onSeeAll ? (
      <section className="space-y-2" aria-label="Find your matches">
        <p className="text-sm text-text-muted">Tell us the kind of job you want and we&apos;ll line up the best ones for your resume.</p>
        <Button size="sm" onClick={() => onSeeAll()}>
          Find your matches
        </Button>
      </section>
    ) : null
  }

  // ---------- the list ----------
  const bySponsor = needsVisa && sponsorOnly ? feed.matches.filter((m) => !rulesOutSponsor(m)) : feed.matches
  const visible = compact ? bySponsor : searchMatches(bySponsor, query)
  const shown = compact ? visible.slice(0, 3) : visible
  // Weak list: nothing reaches Good (60%+) or Strong (80%+) on the blended fit.
  const weak = shown.length > 0 && shown.every((m) => (m.fit ? m.fit === "Stretch" : m.score < 60))
  const visaHidden = feed.matches.length - bySponsor.length
  const hidden = feed.total - feed.matches.length
  const looking = feed.prefs ? `${feed.prefs.targetTitles.join(", ") || "Your kind of job"} · ${placeLabel(feed.prefs.workplace, home)}` : ""

  return (
    <section className="space-y-3" aria-label="Top matches for you">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h3 className={compact ? "font-serif text-xl font-medium text-text" : "font-semibold text-text"}>{compact ? "Occasions board" : "Top matches for you"}</h3>
          <p className="truncate text-xs text-text-muted">{looking}{!compact && feed.matchedAt ? ` · checked ${ago(feed.matchedAt)}` : ""}</p>
        </div>
        {!compact && (
          <span className="flex shrink-0 items-center gap-1">
            <Button variant="text" size="sm" onClick={() => setAsking(true)} disabled={running}>
              Change
            </Button>
            <Button variant="secondary" size="sm" onClick={() => feed.prefs && void run(feed.prefs.targetTitles, feed.prefs.workplace)} loading={running} aria-label="Refresh matches">
              {!running && <RefreshCw className="h-3.5 w-3.5" />} Refresh
            </Button>
          </span>
        )}
      </div>
      {feed.prefs && feed.fitting && !feed.fitting.status && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-dashed border-border bg-surface-raised p-3 text-sm" role="note">
          <Ruler className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
          <p className="min-w-0 flex-1 text-text-muted">
            <span className="font-medium text-text">Update your fitting.</span> Tell us your roles, level and what to skip, and we aim every match at that.
          </p>
          <span className="flex shrink-0 items-center gap-1">
            <Button size="sm" onClick={() => (compact ? onSeeAll?.() : setAsking(true))}>
              Update
            </Button>
            <Button variant="text" size="sm" onClick={dismissFitting}>
              Not now
            </Button>
          </span>
        </div>
      )}
      {!compact && needsVisa && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
          <label className="flex items-center gap-1.5" title="Hides jobs whose post rules sponsorship out, and employers with no H-1B approvals on record">
            <input type="checkbox" className="h-3.5 w-3.5 accent-[rgb(var(--text))]" checked={sponsorOnly} onChange={(e) => changeSponsorOnly(e.currentTarget.checked)} />
            Possible sponsors only{sponsorOnly && visaHidden > 0 ? ` (${visaHidden} hidden)` : ""}
          </label>
        </div>
      )}
      {running && !compact && (
        <div className="space-y-3" aria-live="polite">
          <MeasuringMoment
            facts={[
              { label: "Role", value: (feed.prefs?.targetTitles ?? titles).slice(0, 2).join(", ") },
              { label: "Level", value: (feed.fitting?.levels ?? []).map((l) => LEVEL_LABEL[l as Level] ?? l).join(", ") },
              { label: "Where", value: placeLabel(feed.prefs?.workplace ?? workplace, home) },
            ]}
            stages={SEARCH_STAGES}
            stage={searchStage}
          />
          <Stitching label="Checking jobs against your resume..." />
          <p className="text-xs text-text-muted">Checking for new jobs. Usually under a minute, and your current matches stay usable below.</p>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {!compact && (feed.matches.length > 0 || exclude.length > 0) && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <input
              className={cn(inputClass, "min-w-0 flex-1 sm:max-w-xs")}
              value={query}
              maxLength={60}
              placeholder="Search these matches"
              aria-label="Search matches"
              onChange={(e) => setQuery(e.target.value)}
            />
            <input
              className={cn(inputClass, "min-w-0 flex-1 sm:max-w-xs")}
              value={excludeInput}
              maxLength={60}
              placeholder="Hide titles with... (founder, intern)"
              aria-label="Hide jobs with these words in the title"
              onChange={(e) => setExcludeInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addExclude()}
              onBlur={addExclude}
            />
          </div>
          {exclude.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
              Hiding:
              {exclude.map((w) => (
                <button key={w} type="button" onClick={() => void changeExclude(exclude.filter((x) => x !== w))} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-text-secondary hover:text-text" title="Show these again">
                  {w} <X className="h-3 w-3" aria-hidden />
                </button>
              ))}
            </p>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        !running && visaHidden > 0 ? (
          <div className="rounded-card border border-dashed border-border p-4 text-sm text-text-muted">
            <p className="font-medium text-text">All {visaHidden} matches are hidden by &ldquo;Possible sponsors only&rdquo;.</p>
            <p className="mt-1">Their posts rule sponsorship out, or their employers have no H-1B approvals on record. Try a broader title, or turn the filter off to see them.</p>
          </div>
        ) : !running && query.trim() ? (
          <div className="rounded-card border border-dashed border-border p-4 text-sm text-text-muted">
            <p className="font-medium text-text">No matches for &ldquo;{query.trim()}&rdquo;.</p>
            <p className="mt-1">Search only looks at the matches above. Clear the box to see them all.</p>
          </div>
        ) : !running && (
          <div className="rounded-card border border-dashed border-border p-4 text-sm text-text-muted">
            <p className="font-medium text-text">Nothing good yet.</p>
            <p className="mt-1">
              {feed.prefs?.workplace === "near" ? "Try including remote jobs, or a" : "Try a"} broader, more common title (&ldquo;Operations Coordinator&rdquo; rather than a team name), or paste a job you found below. New jobs come in every morning.
            </p>
            <p className="mt-2">
              Where the jobs come from: we read company career boards and a few job APIs. Retail, hospitality, trades and healthcare roles are thinner there than tech, and some countries have fewer listings. If that is your field, remote and nearby-title searches work best, and pasting a posting you found always works.
            </p>
          </div>
        )
      ) : (
        <>
          {weak && !running && (
            <div className="rounded-card border border-border bg-surface-raised p-4 text-sm" role="status">
              <p className="font-semibold text-text">Nothing here is a strong fit yet.</p>
              <p className="mt-1 text-text-muted">
                The % blends how close the job title is, the level, and how many of its key skills your resume already shows, so 60% is a good fit and 80% is strong. Tell us the job you&apos;re actually after and we&apos;ll search for that, or paste one you want and we&apos;ll tailor for that one.
              </p>
              {!compact && (
                <Button size="sm" className="mt-3 mr-2" onClick={() => setAsking(true)}>
                  Say what job you want
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  if (compact) return onSeeAll?.()
                  const el = document.getElementById("job-input")
                  el?.scrollIntoView({ behavior: "smooth", block: "center" })
                  el?.focus()
                }}
              >
                Paste a job I want
              </Button>
            </div>
          )}
        {compact ? (
          <ul className="grid gap-4 sm:grid-cols-3">
            {shown.map((m, i) => (
              <OccasionCard
                key={m.id}
                m={m}
                i={i}
                opening={opening}
                gift={giftMatchId === m.id && !!m.applicationId}
                giftPending={giftPending && feed.autoTailor?.matchId === m.id}
                onTailor={() => void pick(m)}
              />
            ))}
          </ul>
        ) : (
        <ul className="space-y-2">
          {shown.map((m, i) => (
            <li
              key={m.id}
              className={cn("rounded-card border border-border p-3 transition-colors hover:border-text/25", fresh && i === 0 ? "fit-tag border-accent/50" : "motion-safe:animate-rise-in")}
              style={fresh && i === 0 ? undefined : { animationDelay: `${Math.min(i, 10) * 45}ms` }}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex shrink-0 flex-col items-center gap-0.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", scoreTone(m.score, m.fit))} title="Your fit: how close the title and level are, plus how much of this job's key skills your resume already shows">
                    <CountUp to={m.score} />%
                  </span>
                  {m.fit && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted" title={FIT_TITLE[m.fit]}>
                      {m.fit}
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug text-text">
                    {/^https:\/\//.test(m.job.url) ? (
                      <a href={m.job.url} target="_blank" rel="noopener noreferrer" title="Open the original posting" className="underline-offset-2 hover:underline">
                        {m.job.title}
                      </a>
                    ) : (
                      m.job.title
                    )}
                    {m.isNew && <span className="ml-2 align-middle text-[10px] font-semibold uppercase tracking-wide text-accent-strong">New</span>}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
                    <span className="font-medium text-text-secondary">{m.job.company}</span>
                    {m.job.via === 'Adzuna' && (
                      <a
                        href={ADZUNA_HOME}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center rounded border border-border px-1.5 font-medium text-text-secondary underline-offset-2 hover:underline"
                        style={{ minWidth: ADZUNA_LABEL_MIN.width, minHeight: ADZUNA_LABEL_MIN.height }}
                      >
                        {ADZUNA_LABEL}
                      </a>
                    )}
                    {creditOf(m.job.via) && (
                      <a href={creditOf(m.job.via)!.home} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="underline-offset-2 hover:underline">
                        {creditOf(m.job.via)!.label}
                      </a>
                    )}
                    {m.job.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" aria-hidden /> {m.job.location.length > 60 ? `${m.job.location.slice(0, 57)}...` : m.job.location}
                      </span>
                    )}
                    {m.job.payLabel && (
                      <span className="flex items-center gap-1">
                        <Banknote className="h-3 w-3" aria-hidden /> {m.job.payLabel}
                      </span>
                    )}
                    {matchAgeNote(m.job.postedAt) && (
                      <span className="flex items-center gap-1" title="Older ads are more often filled, paused or left up by mistake. Worth applying soon or checking it's still open.">
                        <Clock className="h-3 w-3" aria-hidden /> {matchAgeNote(m.job.postedAt)}
                      </span>
                    )}
                  </p>
                  {!compact && needsVisa && m.visa && <VisaLine visa={m.visa} />}
                  {!compact && m.why && <MatchWhyLine why={m.why} />}
                  {!compact && m.license && <p className="mt-1 text-xs font-medium text-warn">{m.license}. Check yours covers it before you apply.</p>}
                  {m.reach >= m.score + FIT_LIFT_MIN && (
                    <p className="mt-1 flex items-center gap-2 text-xs font-medium text-success" title="The same fit the Tailor card and your result show. Your resume already has more of this job's skills in other words; tailoring puts them in the job's words.">
                      <ReachBar score={m.score} reach={m.reach} />
                      Fit {m.score}% now, a tailor takes it to {m.reach}%
                    </p>
                  )}
                  {!compact && m.missing.length > 0 && <p className="mt-1 text-xs text-text-muted">Missing: {m.missing.slice(0, 4).map(skillLabel).join(", ")}</p>}
                </div>
              </div>
              {giftMatchId === m.id && m.applicationId && (
                // A plain link: a full load, because the flow reads ?application= once on mount.
                <a
                  href={`/dashboard?application=${encodeURIComponent(m.applicationId)}`}
                  onClick={() => void fetch(`/api/feed/matches/${m.id}`, { method: "PATCH", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "auto_tailor_opened" }) })}
                  className="mt-2 flex w-full items-center gap-2 rounded-card bg-success-tint px-3 py-2 text-left text-sm font-medium text-text hover:underline"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden /> We tailored your resume for this one, see it
                </a>
              )}
              {giftPending && feed.autoTailor?.matchId === m.id && (
                <p className="mt-2 flex items-center gap-2 text-xs text-text-muted" role="status">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Tailoring your resume for this one. It will show up here.
                </p>
              )}
              <div className="mt-2 flex items-center gap-1">
                <Button size="sm" onClick={() => void pick(m)} loading={opening === m.id} disabled={!!opening}>
                  {m.applicationId ? "Tailor again" : "Tailor"}
                </Button>
                {!compact && (
                  <>
                    <Button size="sm" variant="text" onClick={() => void toggleSave(m)} aria-label={m.savedAt ? "Unsave" : "Save"} title={m.savedAt ? "Saved" : "Save for later"}>
                      {m.savedAt ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                    </Button>
                    <Button size="sm" variant="text" className="ml-auto" onClick={() => void dismiss(m)} title="Not for me: hide it">
                      <X className="h-3.5 w-3.5" /> Not for me
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        )}
        </>
      )}

      {compact && feed.total > shown.length && onSeeAll && (
        <Button variant="text" size="sm" onClick={onSeeAll}>
          See all {feed.isPro ? feed.total : Math.min(feed.total, feed.limit)} matches
        </Button>
      )}
      {!compact && !feed.isPro && hidden > 0 && (
        <button
          type="button"
          onClick={() => onUpgrade(`Free accounts see their top ${feed.limit} matches. Pro shows every job that fits, ranked by your real match.`)}
          className="w-full rounded-card border border-dashed border-border p-3 text-left text-sm text-text-secondary hover:text-text"
        >
          <span className="block font-medium text-text">
            {hidden} more {hidden === 1 ? "match" : "matches"} with Pro
          </span>
          {feed.locked && feed.locked.length > 0 && (
            <span className="mt-1 block text-xs text-text-muted">
              Next in line: {feed.locked.map((l) => `${l.title.length > 50 ? `${l.title.slice(0, 47)}...` : l.title} at ${l.company}`).join(" · ")}
            </span>
          )}
        </button>
      )}
      {!compact && <SkillDemandCard resumeId={resumeId} matches={visible} />}
    </section>
  )
}
