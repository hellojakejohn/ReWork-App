"use client"

// The whole app on one screen: Resume -> Job -> Tailor -> Result, one card at a time,
// sliding horizontally. Returning users land on Home (step -1), and "Done" goes back there. Everything fits the viewport; long content scrolls inside its card.
//
// The cover letter and Word export live inside the Result card, the evidence interview
// inside the Resume card; the tracker is its own view at /dashboard/tracker.
import { Button } from "@/components/ui/button"
import { useCallback, useEffect, useRef, useState } from "react"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { UpgradeSheet } from "@/components/billing/upgrade-sheet"
import { CheckoutSuccess } from "@/components/billing/checkout-success"
import { hasContent } from "@/lib/master-dto"
import { takeSavedJob } from "@/lib/saved-job"
import { isTemplateId, type TemplateId } from "@/lib/resume-templates"
import {
  loadApplication,
  markReviewed,
  openMatch,
  loadDashboard,
  markMatch,
  type ApplicationDetailDTO,
  type ApplicationSummaryDTO,
  type JobDraft,
  type MasterResumeDTO,
  type Quota,
} from "./api"
import { AppHeader } from "./app-header"
import { StepRail } from "./step-rail"
import { ResumeCard, type ResumeCardRequest } from "./resume-card"
import { ManageResumesDialog } from "./manage-resumes"
import { JobCard, jobIsValid } from "./job-card"
import { TailorCard } from "./tailor-card"
import { takeFitHandoff, base64ToFile } from "@/lib/fit-handoff"
import { capture } from "@/lib/client-track"
import { readPastedJob } from "@/lib/job-checks"
import { previousTailor } from "@/lib/previous-tailor"
import { ticketNumbers } from "@/lib/shop-floor"
import { FREE_FEED_MATCHES } from "@/lib/plans"
import { ResultCard, type ResultTab } from "./result-card"
import { HomeCard } from "./home-card"
import { RecentDrawer } from "./recent-drawer"
import { ErrorNote } from "./ui"

const TEMPLATE_KEY = "rework.template"
const ACTIVE_MASTER_KEY = "rework.activeMaster"

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}
function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // private mode etc.
  }
}

/** The remembered master, else the newest one that hasn't been replaced. */
function pickInitial(masters: MasterResumeDTO[]): MasterResumeDTO | null {
  const remembered = readStored(ACTIVE_MASTER_KEY)
  return masters.find((m) => m.id === remembered) ?? masters.find((m) => !m.hidden) ?? masters[0] ?? null
}

export function OneFlow() {
  const { update: refreshSession } = useSession()
  const [loadError, setLoadError] = useState("")
  const [loaded, setLoaded] = useState(false)
  const [masters, setMasters] = useState<MasterResumeDTO[]>([])
  const [applications, setApplications] = useState<ApplicationSummaryDTO[]>([])
  const [quota, setQuota] = useState<Quota | null>(null)
  const [coverLetterQuota, setCoverLetterQuota] = useState<Quota | null>(null)

  const [step, setStep] = useState(0)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [resumeConfirmed, setResumeConfirmed] = useState(false)
  const [job, setJob] = useState<JobDraft | null>(null)
  const [application, setApplication] = useState<ApplicationDetailDTO | null>(null)
  const [resultTab, setResultTab] = useState<{ tab: ResultTab; nonce: number } | null>(null)
  const [template, setTemplate] = useState<TemplateId>("classic")

  const [recentOpen, setRecentOpen] = useState(false)
  const [upgrade, setUpgrade] = useState<{ open: boolean; reason?: string }>({ open: false })
  const [manageOpen, setManageOpen] = useState(false)
  const [resumeRequest, setResumeRequest] = useState<ResumeCardRequest | null>(null)
  // From the /fit check: the resume they already gave us, parsed as soon as they land.
  const [autoParse, setAutoParse] = useState<{ input: File | string; nonce: number } | null>(null)

  const active = masters.find((m) => m.id === activeId) ?? null

  const load = useCallback(async () => {
    setLoadError("")
    const result = await loadDashboard()
    if (!result.ok) {
      setLoadError(result.error)
      return
    }
    setMasters(result.masters)
    setApplications(result.applications)
    setQuota(result.quota)
    setCoverLetterQuota(result.coverLetterQuota)
    const initial = pickInitial(result.masters)
    setActiveId(initial?.id ?? null)
    // Returning users with a usable master start on Home.
    if (initial && hasContent(initial.resume)) {
      setResumeConfirmed(true)
      setStep(-1)
    }
    const stored = readStored(TEMPLATE_KEY)
    if (isTemplateId(stored)) setTemplate(stored)
    setLoaded(true)

    // Links from the tracker: ?open=manage | start, ?application=<id> (open its result),
    // ?tailor=<id> (tailor a job that was only tracked). From the weekly email: ?match=<id>
    // (that matched job on the Job card, ready to tailor).
    const params = new URLSearchParams(window.location.search)
    const open = params.get("open")
    const applicationParam = params.get("application")
    const tailorParam = params.get("tailor")
    const tabParam = params.get("tab")
    const matchParam = params.get("match")
    // From the weekly email's Pro line: ?upgrade=1 opens the upgrade sheet (FREE only).
    const upgradeParam = params.get("upgrade")
    if (open || applicationParam || tailorParam || tabParam || matchParam || upgradeParam) {
      for (const key of ["open", "application", "tailor", "tab", "match", "upgrade", "utm_source", "utm_medium"]) params.delete(key)
      const query = params.toString()
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`)
    }
    // A job brought in by the Save to ReWork button (/save): show it on the Job card to check.
    const saved = takeSavedJob()
    if (saved && !applicationParam && !tailorParam && open !== "start") {
      setJob(saved)
      if (initial && hasContent(initial.resume)) setStep(1)
      toast.success(saved.title ? `Saved: ${saved.title}` : "Job saved")
    }
    // From the free /fit check (kept in this tab only): the job it measured, and the resume if
    // they have none yet, so "Tailor my resume" doesn't mean pasting everything again.
    const handoff = takeFitHandoff()
    if (handoff && !saved && !applicationParam && !tailorParam && !matchParam && open !== "start") {
      const read = handoff.job ? readPastedJob(handoff.job) : null
      if (read && read.kind === "post") setJob({ url: "", title: read.title, company: read.company, location: read.location ?? "", description: read.description, facts: read.facts, pasted: true })
      const usable = !!initial && hasContent(initial.resume)
      if (usable) {
        if (read && read.kind === "post") setStep(1)
      } else if (handoff.file || handoff.resumeText) {
        setAutoParse({ input: handoff.file ? base64ToFile(handoff.file) : handoff.resumeText!, nonce: Date.now() })
      }
      // A big file (over the handoff cap) arrives without its resume: say so instead of promising a read.
      const reading = !usable && !!(handoff.file || handoff.resumeText)
      capture("start_handoff_used", { fromStart: !handoff.job, usable, hasResume: !!(handoff.file || handoff.resumeText) })
      if (!handoff.job) {
        if (!usable && reading) toast.success("Picked up your resume: reading it now.")
      } else
      toast.success(
        usable ? "Your job from the fit check is ready to tailor for." : reading ? "Picked up your fit check: reading your resume now." : "Your job from the fit check is saved. Upload your resume once and we'll tailor it for that job."
      )
    }
    if (matchParam && !applicationParam && !tailorParam) {
      const opened = await openMatch(matchParam)
      if (!opened.ok) toast.error(opened.status === 404 ? "That job isn't in your matches anymore." : opened.error)
      else {
        const { closed, ...draft } = opened.job
        setJob(draft)
        if (initial && hasContent(initial.resume)) setStep(1)
        if (closed) toast.message("Heads up: this job just closed on the company's site.")
      }
    }
    if (upgradeParam && !result.quota?.isPro) setUpgrade({ open: true, reason: `Pro shows every match, not just your top ${FREE_FEED_MATCHES}, and tailors every job you apply to.` })
    if (open === "manage") setManageOpen(true)
    if (open === "start") {
      setResumeConfirmed(false)
      setStep(0)
      setResumeRequest({ mode: "new", nonce: Date.now() })
    }
    if (applicationParam || tailorParam) {
      const opened = await loadApplication((applicationParam || tailorParam)!)
      if (!opened.ok) {
        toast.error(opened.error)
        return
      }
      const app = opened.application
      if (result.masters.some((m) => m.id === app.resumeId)) {
        setActiveId(app.resumeId)
        setResumeConfirmed(true)
      }
      const draft: JobDraft = { url: app.jobUrl ?? "", title: app.jobTitle, company: app.company, location: app.jobLocation, description: app.jobDescription }
      if (applicationParam) {
        if (tabParam === "interview" || tabParam === "answers" || tabParam === "letter") setResultTab({ tab: tabParam, nonce: Date.now() })
        setApplication(app)
        setJob(draft)
        setStep(3)
      } else {
        setJob({ ...draft, applicationId: app.id })
        setStep(jobIsValid(draft) ? 2 : 1)
      }
    }
  }, [])

  useEffect(() => {
    document.title = "ReWork"
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load reads the URL, localStorage and the API after mount
    void load()
  }, [load])

  const completed = [resumeConfirmed && !!active, !!job, !!application, !!application]
  const go = useCallback((target: number) => setStep(Math.max(0, Math.min(3, target))), [])
  const goHome = useCallback(() => setStep(-1), [])
  const isHome = step === -1

  // Each card is a browser history entry, so Back (or a phone's back swipe) goes back a
  // card instead of leaving the app (after sign-in that replayed Google's callback).
  // Next's own history state is kept; only reworkStep is added.
  const fromHistory = useRef(false)
  useEffect(() => {
    if (!loaded) return
    const state = window.history.state ?? {}
    if (fromHistory.current) {
      fromHistory.current = false
      return
    }
    if (typeof state.reworkStep !== "number") window.history.replaceState({ ...state, reworkStep: step }, "")
    else if (state.reworkStep !== step) window.history.pushState({ ...state, reworkStep: step }, "")
  }, [step, loaded])
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const target = e.state?.reworkStep
      if (typeof target !== "number") return
      fromHistory.current = true
      setStep(target)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  // Esc goes back a card (unless a dialog/drawer handles it first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (document.querySelector('[role="dialog"]')) return
      setStep((s) => (s < 0 ? s : Math.max(0, s - 1)))
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const selectMaster = (id: string) => {
    setActiveId(id)
    writeStored(ACTIVE_MASTER_KEY, id)
    setResumeConfirmed(false)
    setApplication(null)
  }

  /** Resume card, in the given mode. The rail and "Replace resume" links land here. */
  const openResume = (mode: ResumeCardRequest["mode"]) => {
    setResumeRequest({ mode, nonce: Date.now() })
    go(0)
  }

  // Account menu -> Start over: empty dropzone, nothing deleted.
  const startOver = () => {
    setJob(null)
    setApplication(null)
    setResumeConfirmed(false)
    openResume("new")
  }

  // Header logo and "Done": back to what a fresh load would open (Home for returning users).
  const resetFlow = () => {
    setJob(null)
    setApplication(null)
    setRecentOpen(false)
    if (active && hasContent(active.resume)) {
      setResumeConfirmed(true)
      setResumeRequest({ mode: "summary", nonce: Date.now() })
      goHome()
    } else {
      setResumeConfirmed(false)
      openResume(active ? "summary" : "new")
    }
  }

  // Changes tab -> "Make it stronger": the interview for that bullet's master, in the Resume card.
  const strengthen = (entryId: string, bullet: string) => {
    if (!quota?.isPro) {
      setUpgrade({ open: true, reason: "The evidence interview is a Pro feature: it asks for your real numbers and rewrites your weakest bullets with them." })
      return
    }
    if (application && masters.some((m) => m.id === application.resumeId) && application.resumeId !== activeId) {
      setActiveId(application.resumeId)
      writeStored(ACTIVE_MASTER_KEY, application.resumeId)
    }
    // Event handler (the Changes tab button), not render; the rule reads it as render because
    // it is called from inside renderChangeExtra.
    // eslint-disable-next-line react-hooks/purity
    setResumeRequest({ mode: "evidence", focus: { entryId, bullet }, nonce: Date.now() })
    go(0)
  }

  const upsertMaster = (master: MasterResumeDTO) => {
    setMasters((list) => [master, ...list.filter((m) => m.id !== master.id)])
    setActiveId(master.id)
    writeStored(ACTIVE_MASTER_KEY, master.id)
  }

  const removeMaster = (id: string) => {
    const rest = masters.filter((m) => m.id !== id)
    setMasters(rest)
    if (activeId === id) {
      const next = pickInitial(rest)
      setActiveId(next?.id ?? null)
      if (next) writeStored(ACTIVE_MASTER_KEY, next.id)
      setResumeConfirmed(false)
      setApplication(null)
    }
  }

  const openApplication = async (id: string) => {
    setRecentOpen(false)
    const result = await loadApplication(id)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    const app = result.application
    setApplication(app)
    if (masters.some((m) => m.id === app.resumeId)) {
      setActiveId(app.resumeId)
      setResumeConfirmed(true)
    }
    setJob({ url: app.jobUrl ?? "", title: app.jobTitle, company: app.company, location: app.jobLocation, description: app.jobDescription })
    go(3)
  }

  const onTailored = (app: ApplicationDetailDTO, remaining: number | null) => {
    setApplication(app)
    if (job?.matchId) void markMatch(job.matchId, "tailored", app.id)
    void markReviewed(app.id) // they are looking at it right now
    setApplications((list) => [
      {
        id: app.id,
        resumeId: app.resumeId,
        jobTitle: app.jobTitle,
        company: app.company,
        jobUrl: app.jobUrl,
        createdAt: app.createdAt,
        coverageBefore: app.coverageBefore,
        coverageAfter: app.coverageAfter,
        coverageStart: app.coverageStart,
        fitBefore: app.fitBefore,
        fitAfter: app.fitAfter,
        fitStart: app.fitStart,
      },
      ...list.filter((a) => a.id !== app.id),
    ])
    setQuota((q) => (q ? { ...q, used: q.used + 1, remaining: remaining ?? q.remaining } : q))
    void refreshSession()
    go(3)
  }

  const chooseTemplate = (id: TemplateId) => {
    setTemplate(id)
    writeStored(TEMPLATE_KEY, id)
  }

  if (!loaded) {
    return (
      <div className="flex h-[100dvh] flex-col bg-bg">
        <AppHeader quota={null} recentCount={0} onOpenRecent={() => {}} onUpgrade={() => {}} flow={null} />
        <div className="flex flex-1 items-center justify-center p-4">
          {loadError ? (
            <div className="w-full max-w-sm space-y-3 text-center">
              <ErrorNote>{loadError}</ErrorNote>
              <Button variant="secondary" onClick={() => void load()}>Try again</Button>
            </div>
          ) : (
            <div className="h-64 w-full max-w-2xl lg:max-w-4xl animate-pulse rounded-panel border border-border bg-surface-raised" />
          )}
        </div>
      </div>
    )
  }

  const cards = [
    <ResumeCard
      key="resume"
      active={active}
      masters={masters}
      isActiveStep={step === 0}
      onParsed={(m, replacedId) => {
        upsertMaster(m)
        if (replacedId) setMasters((list) => list.map((x) => (x.id === replacedId ? { ...x, hidden: true } : x)))
        setResumeConfirmed(false)
        setApplication(null) // the old result belongs to a different resume
      }}
      onSaved={upsertMaster}
      onSelect={selectMaster}
      onDeleted={removeMaster}
      onConfirm={() => {
        setResumeConfirmed(true)
        go(1)
      }}
      onLimit={(reason) => setUpgrade({ open: true, reason })}
      request={resumeRequest}
      autoParse={autoParse}
      isPro={!!quota?.isPro}
    />,
    <JobCard
      key="job"
      job={job}
      isActiveStep={step === 1}
      resumeId={resumeConfirmed && active ? active.id : null}
      home={active?.resume.contact.location ?? ""}
      onUpgrade={(reason) => setUpgrade({ open: true, reason })}
      onBack={() => go(0)}
      onConfirm={(j) => {
        setJob(j)
        go(2)
      }}
    />,
    <TailorCard
      key="tailor"
      master={resumeConfirmed ? active : null}
      job={job}
      quota={quota}
      isActiveStep={step === 2}
      onBack={() => go(1)}
      onDone={onTailored}
      onUpgrade={(reason) => setUpgrade({ open: true, reason })}
      onReplaceResume={() => openResume("replace")}
      onMasterSaved={(m) => setMasters((list) => list.map((x) => (x.id === m.id ? m : x)))}
      previous={active && job ? previousTailor(applications, active.id, job) : null}
      onOpenPrevious={(id) => void openApplication(id)}
    />,
    <ResultCard
      key="result"
      requestedTab={resultTab}
      application={application}
      ticket={application ? ticketNumbers(applications).get(application.id)?.replace(/^No\. /, "") : undefined}
      template={template}
      onTemplate={chooseTemplate}
      onChange={setApplication}
      onRetailored={onTailored}
      onBack={() => go(2)}
      onAnotherJob={() => {
        setJob(null)
        setApplication(null)
        go(1)
      }}
      onOpenMatch={(id) => {
        void openMatch(id).then((opened) => {
          if (!opened.ok) {
            toast.error(opened.status === 404 ? "That job isn't in your matches anymore." : opened.error)
            return
          }
          const { closed, ...draft } = opened.job
          setApplication(null)
          setJob(draft)
          go(jobIsValid(draft) ? 2 : 1)
          if (closed) toast.message("Heads up: this job just closed on the company's site.")
        })
      }}
      onDone={() => {
        resetFlow()
        toast.success("Saved. It's in Recent and your tracker.")
      }}
      isPro={!!quota?.isPro}
      coverLetterQuota={coverLetterQuota}
      onCoverLetterQuota={setCoverLetterQuota}
      onUpgrade={(reason) => setUpgrade({ open: true, reason })}
      onMasterSaved={(m) => setMasters((list) => list.map((x) => (x.id === m.id ? m : x)))}
      renderChangeExtra={(c) =>
        c.section !== "summary" && c.before ? (
          <Button
            variant="text"
            size="sm"
            className="ml-auto"
            onClick={() => strengthen(c.entryId, c.before)}
            title="Answer a few questions to add real numbers to this bullet"
          >
            <Sparkles className="h-3 w-3" /> Make it stronger
          </Button>
        ) : null
      }
    />,
  ]

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-bg">
      <CheckoutSuccess
        onSeeMatches={() => {
          setJob(null)
          setApplication(null)
          go(1)
        }}
      />
      <AppHeader
        quota={quota}
        recentCount={applications.length}
        onOpenRecent={() => setRecentOpen(true)}
        onUpgrade={() => setUpgrade({ open: true })}
        flow={{ onLogo: resetFlow, onManageResumes: () => setManageOpen(true), onStartOver: startOver }}
      />
      {!isHome && <StepRail current={step} completed={completed} onSelect={(i) => (i === 0 ? openResume("summary") : go(i))} />}
      <main className="relative min-h-0 flex-1 overflow-clip">
        {isHome && (
          <section className="absolute inset-0 flex justify-center px-3 py-3 sm:px-6 sm:pb-6 sm:pt-6">
            <HomeCard
              active={active}
              masters={masters}
              applications={applications}
              quota={quota}
              isActiveStep={isHome}
              onNewJob={() => {
                setJob(null)
                setApplication(null)
                go(1)
              }}
              onOpenResume={(id) => {
                // Another resume just becomes the active one; the active one opens its summary.
                if (id !== activeId) selectMaster(id)
                else openResume("summary")
              }}
              onAddResume={() => openResume("new")}
              onRenamed={(m) => setMasters((list) => list.map((x) => (x.id === m.id ? m : x)))}
              onOpenApplication={(id) => void openApplication(id)}
              onOpenRecent={() => setRecentOpen(true)}
              onPickMatch={(j) => {
                setApplication(null)
                setJob(j)
                // A short preview goes to the Job card first, for the full post.
                go(j.preview ? 1 : 2)
              }}
              onUpgrade={(reason) => setUpgrade({ open: true, reason })}
            />
          </section>
        )}
        <div
          className={cn("flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none", isHome && "invisible")}
          style={{ transform: `translateX(-${Math.max(0, step) * 100}%)` }}
        >
          {cards.map((card, i) => (
            <section
              key={i}
              aria-hidden={i !== step}
              inert={i !== step}
              className="flex h-full w-full shrink-0 justify-center overflow-clip px-3 pb-3 sm:px-6 sm:pb-6"
            >
              {card}
            </section>
          ))}
        </div>
      </main>
      <RecentDrawer
        open={recentOpen}
        applications={applications}
        activeId={application?.id ?? null}
        onClose={() => setRecentOpen(false)}
        onOpen={(id) => void openApplication(id)}
      />
      <ManageResumesDialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        masters={masters}
        activeId={activeId}
        onActivate={(m) => {
          setMasters((list) => [m, ...list.filter((x) => x.id !== m.id)])
          selectMaster(m.id)
          setManageOpen(false)
          openResume("summary")
        }}
        onDeleted={removeMaster}
      />
      <UpgradeSheet open={upgrade.open} onOpenChange={(open) => setUpgrade((u) => ({ ...u, open }))} reason={upgrade.reason} />
    </div>
  )
}
