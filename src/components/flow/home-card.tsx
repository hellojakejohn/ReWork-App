"use client"

// Home: where returning users land and where "Done" on the Result card goes. One look at
// the resume on the dress form, matches as occasions, tailored resumes on racks, and a
// "Worn to" log of where they went (src/components/flow/shop-floor.tsx, src/lib/shop-floor.ts).
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { ArrowRight, Check, KanbanSquare, Mail, Pencil, Plus, Ruler } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { trackerStats } from "@/lib/tracker"
import { summarizeResume } from "@/lib/master-resume"
import { dueLine, followUpDue } from "@/lib/follow-up"
import { FollowUpDialog } from "@/components/tracker/follow-up-dialog"
import { loadFeed, loadTracker, renameMaster, updateTracked, type FeedDTO, type ApplicationSummaryDTO, type JobDraft, type MasterResumeDTO, type Quota, type TrackerCardDTO } from "./api"
import { LEVEL_LABEL, isLevel } from "@/lib/feed/fitting-shared"
import { pickupNote, sortRacks, ticketNumbers, wornLog } from "@/lib/shop-floor"
import { Card } from "./ui"
import { MatchesPanel } from "./matches-panel"
import { DressForm, Hung, Rail, ShopLabel, WornLog, manila, pegboard } from "./shop-floor"

const RECENT = 5

export function HomeCard({
  active,
  applications,
  quota,
  isActiveStep,
  onNewJob,
  onOpenResume,
  onAddResume,
  onRenamed,
  masters,
  onOpenApplication,
  onOpenRecent,
  onPickMatch,
  onUpgrade,
}: {
  active: MasterResumeDTO | null
  masters: MasterResumeDTO[]
  applications: ApplicationSummaryDTO[]
  quota: Quota | null
  isActiveStep: boolean
  onNewJob: () => void
  onOpenResume: (id: string) => void
  onAddResume: () => void
  onRenamed: (master: MasterResumeDTO) => void
  onOpenApplication: (id: string) => void
  onOpenRecent: () => void
  onPickMatch: (job: JobDraft) => void
  onUpgrade: (reason?: string) => void
}) {
  const { data: session } = useSession()
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] ?? ""
  const [tracked, setTracked] = useState<TrackerCardDTO[] | null>(null)
  const [marking, setMarking] = useState<string | null>(null)
  const [feed, setFeed] = useState<FeedDTO | null>(null)

  // Fresh tracker numbers every time Home is shown (a tailor or a tracker move may have happened).
  useEffect(() => {
    if (!isActiveStep) return
    let live = true
    void loadTracker().then((r) => {
      if (live && r.ok) setTracked(r.applications)
    })
    return () => {
      live = false
    }
  }, [isActiveStep])

  // The measurements card on the dress form: the answers from the fitting step.
  useEffect(() => {
    if (!active || !isActiveStep) return
    let live = true
    void loadFeed(active.id).then((r) => {
      if (live) setFeed(r.ok ? r : null)
    })
    return () => {
      live = false
    }
  }, [active, isActiveStep])

  const stats = useMemo(() => (tracked ? trackerStats(tracked) : null), [tracked])
  // Jobs due a check-in email, longest-waiting first.
  const followUps = useMemo(
    () =>
      (tracked ?? [])
        .map((app) => ({ app, due: followUpDue(app) }))
        .filter((f): f is { app: TrackerCardDTO; due: NonNullable<ReturnType<typeof followUpDue>> } => !!f.due)
        .sort((a, b) => b.due.days - a.due.days),
    [tracked]
  )
  const racks = useMemo(() => sortRacks(tracked ?? []), [tracked])
  // Ticket numbers belong to tailored resumes; a saved job has none until it is fitted.
  const tickets = useMemo(() => ticketNumbers((tracked ?? applications).filter((a) => !("tailored" in a) || a.tailored)), [tracked, applications])
  const worn = useMemo(() => wornLog(tracked ?? []), [tracked])
  // Nothing tailored, saved or worn yet: skip the all-zero stats and say hello, not "welcome back".
  const brandNew = applications.length === 0 && tracked !== null && tracked.length === 0
  const [writing, setWriting] = useState<TrackerCardDTO | null>(null)
  const summary = active ? summarizeResume(active.resume) : { name: "", headline: "" }
  const shown = masters.filter((m) => !m.hidden || m.id === active?.id)

  const snooze = async (id: string, followUpAt: string) => {
    const r = await updateTracked(id, { followUpAt })
    if (!r.ok) {
      toast.error(r.error)
      return false
    }
    setTracked((list) => (list ? list.map((t) => (t.id === id ? r.application : t)) : list))
    return true
  }

  const markApplied = async (id: string) => {
    setMarking(id)
    const r = await updateTracked(id, { column: "applied" })
    setMarking(null)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    setTracked((list) => (list ? list.map((t) => (t.id === id ? r.application : t)) : list))
    toast.success("Marked as applied")
  }

  const tailorsLeft = quota && quota.limit !== null ? `${quota.remaining} of ${quota.limit} free tailors left this month` : null

  const meas = feed?.prefs
    ? {
        role: feed.prefs.targetTitles.slice(0, 2).join(", ") || summary.headline || "-",
        level: (feed.fitting?.levels ?? []).filter(isLevel).map((l) => LEVEL_LABEL[l]).join(", ") || "-",
        where: feed.prefs.workplace === "remote" ? "Remote" : feed.prefs.workplace === "near" ? "Near home" : "Remote + near home",
        skip: feed.filters?.exclude.slice(0, 3).join(", ") || "-",
      }
    : null
  const openTicket = (id: string) => void onOpenApplication(id)
  const hangable = (a: TrackerCardDTO, note: string, bagged: boolean) => (
    <Hung key={a.id} ticket={tickets.get(a.id) ?? "SAVED"} company={a.company} note={note} bagged={bagged} pins={Math.min(a.toReview ?? 0, 3)} onClick={() => openTicket(a.id)} />
  )
  // A saved job has no resume yet: opening it starts the tailor (the same link the tracker uses).
  const fitSaved = (a: TrackerCardDTO) => {
    window.location.assign(`/dashboard?tailor=${encodeURIComponent(a.id)}`)
  }

  return (
    <Card wide>
      <div className="min-h-0 flex-1 space-y-8 overflow-y-auto p-5 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">The shop floor</p>
            <h2 className="font-serif text-3xl font-medium leading-tight tracking-tight text-text sm:text-4xl">
              {brandNew ? "Welcome" : "Welcome back"}{firstName ? `, ${firstName}` : ""}.
            </h2>
            <p className="max-w-xl text-sm text-text-muted">
              Pick a job that fits you, or paste one you found, and get a tailored resume in about a minute.{tailorsLeft ? ` ${tailorsLeft}.` : ""}
            </p>
          </div>
          <Button className="h-12 text-base" onClick={onNewJob}>
            Find a job to tailor for <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        <section className="space-y-3">
          <ShopLabel>Your fit &amp; what&apos;s coming up</ShopLabel>
          <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
            <div className="rounded-card border border-border bg-surface-raised p-4 text-center">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted">On the form</p>
              <p className="mt-1 truncate font-serif text-lg font-medium text-text">{summary.name || "Your resume"}{summary.headline ? ` \u00b7 ${summary.headline}` : ""}</p>
              <DressForm className="mx-auto mt-2 h-44 w-36 text-text-secondary" />
              <div className={cn("mt-3 space-y-1 rounded-md p-3 text-left text-xs", manila)}>
                <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-text-secondary">MEASUREMENTS</p>
                <dl className="space-y-1">
                {[
                  ["Role", meas?.role],
                  ["Level", meas?.level],
                  ["Where", meas?.where],
                  ["Skip", meas?.skip],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-dotted border-text/20 py-0.5 last:border-0">
                    <dt className="text-text-muted">{k}</dt>
                    <dd className="truncate text-right font-medium text-text">{v ?? "..."}</dd>
                  </div>
                ))}
                </dl>
                <button onClick={onNewJob} className="mt-1 flex items-center gap-1 text-xs font-semibold text-text underline-offset-2 hover:underline">
                  <Ruler className="h-3 w-3" aria-hidden /> Re-measure
                </button>
              </div>
              <button onClick={() => onOpenResume(active?.id ?? "")} disabled={!active} className="mt-3 text-xs font-semibold text-text-secondary underline-offset-2 hover:underline">
                Open this resume
              </button>
            </div>
            <div className={cn(pegboard, "p-4 sm:p-5")}>
              {active && isActiveStep ? (
                <MatchesPanel compact resumeId={active.id} home={active.resume.contact.location} onPick={onPickMatch} onUpgrade={onUpgrade} onSeeAll={onNewJob} />
              ) : null}
            </div>
          </div>
        </section>

        {followUps.length > 0 && (
          <section className="space-y-3">
            <ShopLabel right={<span className="rounded-full bg-warn-tint px-2 text-xs font-semibold text-text">{followUps.length}</span>}>Pinned notes</ShopLabel>
            <ul className={cn(pegboard, "grid gap-4 p-4 sm:grid-cols-3")}>
              {followUps.slice(0, 3).map(({ app, due }, i) => (
                <li
                  key={app.id}
                  className={cn("relative rounded-sm bg-warn-tint px-3 pb-3 pt-4 text-sm text-text shadow-[0_5px_8px_-4px_rgb(var(--shadow)/0.3)] motion-safe:rotate-[var(--tilt)]")}
                  style={{ ["--tilt" as string]: `${[-1, 1.2, -0.6][i % 3]}deg` }}
                >
                  <span className={cn("absolute -top-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full shadow", due.days >= 5 ? "bg-accent" : "bg-warn")} aria-hidden />
                  <p className="truncate font-semibold">{app.company}</p>
                  <p className="truncate text-xs text-text-secondary">{app.jobTitle}</p>
                  <p className="mt-1 text-xs text-text-muted">{dueLine(due)}</p>
                  <Button size="sm" className="mt-2" onClick={() => setWriting(app)}>
                    <Mail className="h-3 w-3" /> Write it
                  </Button>
                </li>
              ))}
            </ul>
            {followUps.length > 3 && (
              <Link href="/dashboard/tracker" className="text-xs font-semibold text-text-muted hover:text-text">
                {followUps.length - 3} more on your tracker
              </Link>
            )}
            {writing && <FollowUpDialog app={writing} open onClose={() => setWriting(null)} onSnooze={(date) => snooze(writing.id, date)} />}
          </section>
        )}

        <section className="space-y-3">
          <ShopLabel right={<span className="font-mono text-[11px] text-text-muted">{applications.length} TAILORED</span>}>The racks</ShopLabel>
          {applications.length === 0 ? (
            <p className="rounded-card border border-dashed border-border p-4 text-sm text-text-muted">Your first tailored resume hangs here with its own ticket number, No. 0001. Pick a match above to start. Once you apply, this is where you will see where each one got worn.</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-card border border-border p-4">
                <p className="font-serif text-lg font-medium text-text">Work rack <span className="ml-1 text-sm text-text-muted">saved, not fitted yet &middot; {racks.work.length}</span></p>
                <Rail empty="Save a job and it hangs here until you fit a resume to it.">
                  {racks.work.slice(0, 3).map((a) => (
                    <Hung key={a.id} ticket="SAVED" company={a.company} note="Tap to fit it" onClick={() => fitSaved(a)} />
                  ))}
                </Rail>
              </div>
              <div className="rounded-card border border-border p-4">
                <p className="font-serif text-lg font-medium text-text">Pickup rack <span className="ml-1 text-sm text-text-muted">pressed &amp; ready &middot; {racks.pickup.length}</span></p>
                <Rail empty="Tailor one and it hangs here, ready to download.">
                  {racks.pickup.slice(0, 3).map((a) => hangable(a, pickupNote(a), true))}
                </Rail>
              </div>
            </div>
          )}
          {(racks.work.length > 3 || racks.pickup.length > 3 || applications.length > RECENT) && (
            <Button variant="text" size="sm" onClick={onOpenRecent}>
              See all {applications.length}
            </Button>
          )}
        </section>

        {!brandNew && (
        <section className="space-y-3">
          <ShopLabel
            right={
              <Link href="/dashboard/tracker" className="flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-text">
                <KanbanSquare className="h-3.5 w-3.5" /> Open tracker
              </Link>
            }
          >
            Worn to&hellip;
          </ShopLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Stat label="Tailored" value={applications.length} />
            <Stat label="Applied this week" value={stats?.appliedThisWeek} />
            <Stat label="Interviews" value={stats?.interviews} />
            <Stat label="Ready to send" value={tracked ? racks.pickup.length : undefined} />
          </div>
          <WornLog rows={worn} tickets={tickets} onOpen={openTicket} />
          {racks.pickup.length > 0 && (
            <ul className="divide-y divide-border rounded-card border border-border">
              {racks.pickup.slice(0, 3).map((a) => (
                <li key={a.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate text-text">
                    <b className="font-semibold">{a.company}</b> <span className="text-text-muted">{a.jobTitle}</span>
                  </span>
                  <Button variant="secondary" size="sm" loading={marking === a.id} onClick={() => void markApplied(a.id)} title="Move to Applied in your tracker">
                    {marking !== a.id && <Check className="h-3 w-3" />} I applied
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        <section className="space-y-3">
          <ShopLabel>{shown.length > 1 ? "Your resumes" : "Your resume"}</ShopLabel>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            {shown.map((m) => (
              <ResumeTile key={m.id} master={m} active={m.id === active?.id} onOpen={() => onOpenResume(m.id)} onRenamed={onRenamed} />
            ))}
            <button
              onClick={onAddResume}
              className="flex min-h-[8.5rem] flex-col items-center justify-center gap-1.5 rounded-card border border-dashed border-border p-4 text-sm text-text-muted hover:bg-surface-raised hover:text-text"
            >
              <Plus className="h-5 w-5" />
              Add a resume
              <span className="text-xs">e.g. one per kind of job</span>
            </button>
          </div>
        </section>
      </div>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-card bg-surface-raised p-3 sm:p-4">
      <p className="font-serif text-2xl text-text sm:text-3xl">{value ?? "-"}</p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}

/** One resume as a square-ish card: its label (renamable), headline, top skills. */
function ResumeTile({
  master,
  active,
  onOpen,
  onRenamed,
}: {
  master: MasterResumeDTO
  active: boolean
  onOpen: () => void
  onRenamed: (master: MasterResumeDTO) => void
}) {
  const s = summarizeResume(master.resume)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(master.title)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const title = name.trim()
    if (!title || title === master.title) {
      setName(master.title)
      setEditing(false)
      return
    }
    setSaving(true)
    const r = await renameMaster(master.id, title)
    setSaving(false)
    if (!r.ok) {
      toast.error(r.error)
      return
    }
    onRenamed(r.master)
    setEditing(false)
  }

  return (
    <div className={cn("relative flex min-h-[8.5rem] flex-col rounded-card border p-4", active ? "border-accent" : "border-border")}>
      <div className="relative z-10 flex items-start gap-1">
        {editing ? (
          <input
            autoFocus
            value={name}
            maxLength={60}
            disabled={saving}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => void save()}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save()
              if (e.key === "Escape") {
                e.preventDefault()
                setName(master.title)
                setEditing(false)
              }
            }}
            aria-label="Resume name"
            className="w-full min-w-0 rounded-input border border-input bg-surface px-2 py-0.5 text-sm font-semibold text-text"
          />
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate rounded-full bg-surface-raised px-2.5 py-0.5 text-xs font-semibold text-text" title={master.title}>
              {master.title}
            </span>
            <button
              onClick={() => setEditing(true)}
              className="shrink-0 rounded-full p-1 text-text-muted hover:bg-surface-raised hover:text-text"
              aria-label={`Rename ${master.title}`}
              title="Rename"
            >
              <Pencil className="h-3 w-3" />
            </button>
          </>
        )}
      </div>
      <button onClick={onOpen} className="mt-3 flex flex-1 flex-col items-start text-left after:absolute after:inset-0 after:rounded-card after:content-['']">
        <span className="line-clamp-2 text-sm font-medium text-text">{s.headline || s.name || "Resume"}</span>
        {s.topSkills.length > 0 && <span className="mt-1 line-clamp-2 text-xs text-text-muted">{s.topSkills.slice(0, 3).join(" · ")}</span>}
        <span className="mt-auto pt-2 text-xs text-text-muted">{active ? "In use · tap to open" : `Tap to use · updated ${new Date(master.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}</span>
      </button>
    </div>
  )
}
