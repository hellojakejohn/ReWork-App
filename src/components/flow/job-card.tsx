"use client"

import { Button } from "@/components/ui/button"
import { useEffect, useMemo, useRef, useState } from "react"
import { Banknote, ChevronDown, Info, Link2, Loader2, MapPin, Pencil, ShieldAlert } from "lucide-react"
import { fetchJobFromUrl, type JobDraft } from "./api"
import { Card, CardBody, CardFooter, CardHeader, ErrorNote, inputClass } from "./ui"
import { useAdvance } from "./use-advance"
import { MatchesPanel } from "./matches-panel"
import { INPUT_LIMITS, INPUT_LIMIT_MESSAGES } from "@/lib/plans"
import { payFromText } from "@/lib/pay"
import { ghostSignals, otherCompanyNamed, readPastedJob, scamSignals, SCAM_SAFETY_TIP, type PastedJob } from "@/lib/job-checks"

type Mode = "url" | "fetching" | "fetched" | "paste"

const EMPTY: JobDraft = { url: "", title: "", company: "", location: "", description: "" }
const MIN_DESCRIPTION = 50

export function jobIsValid(job: JobDraft): boolean {
  return (
    !!job.title.trim() &&
    !!job.company.trim() &&
    job.description.trim().length >= MIN_DESCRIPTION &&
    job.description.length <= INPUT_LIMITS.jobDescriptionChars
  )
}

/** Shown when a match only has a short preview of the ad. */
const PREVIEW_NOTE = "We only have a short preview of this job. Open the job post, copy the whole thing and paste it over the preview, so your resume is tailored to all of it."

export function JobCard({
  job,
  isActiveStep,
  onBack,
  onConfirm,
  resumeId,
  home = "",
  onUpgrade,
}: {
  job: JobDraft | null
  isActiveStep: boolean
  onBack: () => void
  onConfirm: (job: JobDraft) => void
  /** The confirmed resume: its Top matches show above the link box. */
  resumeId?: string | null
  home?: string
  onUpgrade?: (reason?: string) => void
}) {
  const [draft, setDraft] = useState<JobDraft>(job ?? EMPTY)
  const [mode, setMode] = useState<Mode>(job ? "fetched" : "url")
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const [pasteNote, setPasteNote] = useState("")
  // LinkedIn and Indeed can't be read by link: point at Save to ReWork next to the paste box.
  const [offerSaveButton, setOfferSaveButton] = useState(false)
  const [expanded, setExpanded] = useState(false)
  // Only offer "Show the full description" when the collapsed box actually cuts it off.
  const [overflows, setOverflows] = useState(false)
  const descriptionBox = useRef<HTMLDivElement>(null)
  const request = useRef(0)
  // Matches load (and refresh) once this step has been opened, not while it sits off-screen.
  const [opened, setOpened] = useState(isActiveStep)
  if (isActiveStep && !opened) setOpened(true)

  // Follow the parent: "Tailor for another job" clears the job (start over at the URL
  // box); reopening a tailored resume from Recent sets it. Starts unset so the first render
  // applies it too (a preview job opens in paste mode).
  const [syncedJob, setSyncedJob] = useState<JobDraft | null | undefined>(undefined)
  if (job !== syncedJob) {
    setSyncedJob(job)
    setEditing(false)
    setError("")
    setPasteNote("")
    setOfferSaveButton(false)
    setExpanded(false)
    if (job === null) {
      setDraft(EMPTY)
      setMode("url")
    } else if (job.pasted) {
      setDraft({ ...job, pasted: false })
      setPasteNote(job.title && job.company ? "" : "Got the post from your fit check. Add the job title and company if they're missing.")
      setMode("paste")
    } else if (job.preview) {
      setDraft({ ...job, preview: false })
      setPasteNote(PREVIEW_NOTE)
      setMode("paste")
    } else {
      setDraft(job)
      setMode("fetched")
    }
  }

  const fetchUrl = async (raw: string) => {
    const url = raw.trim()
    if (!url) return
    if (!/^https?:\/\//i.test(url) && !/^[\w-]+(\.[\w-]+)+\//.test(url)) {
      setError("That doesn't look like a link. Paste the job posting's URL.")
      return
    }
    const full = /^https?:\/\//i.test(url) ? url : `https://${url}`
    const id = ++request.current
    setError("")
    setPasteNote("")
    setOfferSaveButton(false)
    setMode("fetching")
    const result = await fetchJobFromUrl(full)
    if (id !== request.current) return
    if (result.ok) {
      setDraft(result.job)
      setEditing(!result.job.title || !result.job.company)
      setMode("fetched")
    } else if ("needsPaste" in result) {
      setDraft({ ...EMPTY, url: full })
      setPasteNote(result.message)
      setOfferSaveButton(result.reason === "linkedin" || result.reason === "blocked_site")
      setMode("paste")
    } else if (result.status === 429) {
      setError(result.error)
      setMode("url")
    } else {
      // Never a dead end: whatever went wrong with the link, the paste box still works.
      setDraft({ ...EMPTY, url: full })
      setPasteNote("We couldn't read that link. Copy the job post from the page and paste it below.")
      setMode("paste")
    }
  }

  const takePost = (post: Extract<PastedJob, { kind: "post" }>, url = "") => {
    request.current++
    setError("")
    setOfferSaveButton(false)
    setDraft({ ...EMPTY, url, title: post.title, company: post.company, location: post.location ?? "", description: post.description, facts: post.facts })
    setPasteNote(post.title && post.company ? "" : "Got the post. Add the job title and company if they're missing.")
    setMode("paste")
  }

  // The box takes a link or the whole post, typed or pasted.
  const takeInput = (raw: string) => {
    const read = readPastedJob(raw)
    if (read.kind === "link") {
      set({ url: read.url })
      void fetchUrl(read.url)
    } else if (read.kind === "post") {
      takePost(read)
    } else if (raw.trim()) {
      set({ url: raw.trim() })
      setError("Paste the job's link (it starts with https://) or the whole job post.")
    }
  }

  const valid = jobIsValid(draft)
  useAdvance(isActiveStep && (mode === "fetched" || mode === "paste") && valid, () => onConfirm(draft))

  useEffect(() => {
    const box = descriptionBox.current
    if (!box || expanded) return
    const measure = () => setOverflows(box.scrollHeight > box.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [draft.description, mode, editing, expanded])

  const set = (patch: Partial<JobDraft>) => setDraft((d) => ({ ...d, ...patch }))
  // A match with only a short preview of the ad: ask for the full post here first.
  const pickMatch = (picked: JobDraft) => {
    if (!picked.preview) return onConfirm(picked)
    request.current++
    setError("")
    setOfferSaveButton(false)
    setDraft({ ...picked, preview: false })
    setPasteNote(PREVIEW_NOTE)
    setMode("paste")
  }
  // A job board reposting another company's ad: the cover letter would greet the wrong one.
  const otherCompany = otherCompanyNamed(draft.description, draft.company)
  const companyNote = otherCompany && (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-input border border-border bg-surface-raised px-3 py-2 text-sm text-text-secondary" role="status">
      <span className="flex-1">
        This description is about <strong className="text-text">{otherCompany}</strong>, but the company says {draft.company}. Your cover letter is addressed to the company.
      </span>
      <Button variant="text" className="-mx-2" onClick={() => set({ company: otherCompany })}>
        Use {otherCompany}
      </Button>
    </div>
  )
  // Job-scam tells in the ad itself. A warning with what we saw, never a verdict, and it doesn't block tailoring.
  const scams = useMemo(() => scamSignals(draft.description), [draft.description])
  const pay = useMemo(() => payFromText(draft.description), [draft.description])
  const scamNote = scams.length > 0 && (
    <div role="alert" className="rounded-input border border-accent-strong/40 bg-removed px-3 py-3 text-sm text-text">
      <p className="flex items-center gap-2 font-bold">
        <ShieldAlert className="h-4 w-4 flex-shrink-0 text-accent-strong" aria-hidden />
        {scams.length === 1 ? "This ad has a sign of a job scam" : `This ad has ${scams.length} signs of a job scam`}
      </p>
      <ul className="mt-2 space-y-2">
        {scams.map((s) => (
          <li key={s.id}>
            <p>{s.label}</p>
            <p className="mt-0.5 text-xs text-text-muted">&ldquo;{s.quote}&rdquo;</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-dashed border-input pt-2 font-semibold">{SCAM_SAFETY_TIP}</p>
    </div>
  )
  // Ghost-job signs: facts about the posting itself (age, reposts, no pay...). Quieter than the scam alert.
  const ghosts = useMemo(() => ghostSignals(draft.description, draft.facts), [draft.description, draft.facts])
  const ghostNote = ghosts.length > 0 && (
    <div role="status" className="rounded-input border border-border bg-surface-raised px-3 py-3 text-sm text-text-secondary">
      <p className="flex items-center gap-2 font-semibold text-text">
        <Info className="h-4 w-4 flex-shrink-0 text-text-muted" aria-hidden />
        About this posting
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {ghosts.map((g) => (
          <li key={g.id}>{g.label}</li>
        ))}
      </ul>
    </div>
  )
  const fields = (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-text-muted">Job title</span>
          <input className={inputClass} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-text-muted">Company</span>
          <input className={inputClass} value={draft.company} onChange={(e) => set({ company: e.target.value })} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-text-muted">Location (optional)</span>
        <input className={inputClass} value={draft.location} onChange={(e) => set({ location: e.target.value })} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-text-muted">Job description</span>
        <textarea
          className={`${inputClass} min-h-[180px]`}
          value={draft.description}
          autoFocus={mode === "paste" && !draft.description}
          placeholder="Paste the full posting: responsibilities, requirements, nice-to-haves."
          onChange={(e) => set({ description: e.target.value })}
          onPaste={(e) => {
            // A whole post pasted into an empty box: fill in a missing title and company too.
            if (draft.description.trim()) return
            const read = readPastedJob(e.clipboardData.getData("text"))
            if (read.kind !== "post") return
            setDraft((d) => ({ ...d, title: d.title || read.title, company: d.company || read.company, location: d.location || read.location || "", facts: d.facts ?? read.facts }))
          }}
        />
      </label>
      {draft.description.length > INPUT_LIMITS.jobDescriptionChars && <ErrorNote>{INPUT_LIMIT_MESSAGES.jobDescription}</ErrorNote>}
    </div>
  )

  return (
    <Card>
      <CardHeader title="The job" subtitle={resumeId ? "Paste a job you want, or pick one of your matches." : "Paste the job's link, or the whole post."} onBack={onBack} />
      <CardBody className="space-y-4">
        {(mode === "url" || mode === "fetching") && (
          <>
            {resumeId && opened && (
              <>
                <MatchesPanel resumeId={resumeId} home={home} onPick={pickMatch} onUpgrade={(r) => onUpgrade?.(r)} />
                <p className="flex items-center gap-3 pt-1 text-xs font-medium text-text-muted">
                  <span className="h-px flex-1 bg-border" aria-hidden /> Or paste a job you want <span className="h-px flex-1 bg-border" aria-hidden />
                </p>
              </>
            )}
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                inputMode="url"
                autoFocus={isActiveStep && !resumeId}
                id="job-input"
                aria-label="Job link or job post"
                placeholder="Paste a job link, or the whole job post"
                className={`${inputClass} py-3 pl-9 text-base`}
                value={draft.url}
                disabled={mode === "fetching"}
                onChange={(e) => set({ url: e.target.value })}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData("text")
                  if (pasted) {
                    e.preventDefault()
                    takeInput(pasted)
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    takeInput(draft.url)
                  }
                }}
              />
            </div>
            {mode === "fetching" && (
              <p className="flex items-center gap-2 text-sm text-text-muted" aria-live="polite">
                <Loader2 className="h-4 w-4 animate-spin" /> Reading the posting...
              </p>
            )}
            {error && <ErrorNote>{error}</ErrorNote>}
            <p className="text-xs text-text-muted">
              Works best with Greenhouse, Lever, Ashby, Workday, Oracle, BambooHR, SmartRecruiters, Workable and most company career pages. On LinkedIn or Indeed?{" "}
              <a href="/save" target="_blank" rel="noopener" className="font-medium text-text-secondary underline underline-offset-2 hover:text-text">
                Get the Save to ReWork button
              </a>
              .
            </p>
          </>
        )}

        {mode === "paste" && (
          <>
            {(pasteNote || offerSaveButton) && (
              <div className="rounded-input border border-border bg-surface-raised px-3 py-2 text-sm text-text-secondary">
                {pasteNote && <p>{pasteNote}</p>}
                {pasteNote === PREVIEW_NOTE && draft.url && (
                  <p className="mt-1">
                    <a href={draft.url} target="_blank" rel="noopener" className="font-medium text-text underline underline-offset-2">
                      Open the job post
                    </a>
                  </p>
                )}
                {offerSaveButton && (
                  <p className="mt-1">
                    Faster next time:{" "}
                    <a href="/save" target="_blank" rel="noopener" className="font-medium text-text underline underline-offset-2">
                      get the Save to ReWork button
                    </a>{" "}
                    and bring LinkedIn and Indeed jobs over in one click.
                  </p>
                )}
              </div>
            )}
            {fields}
            {companyNote}
            {scamNote}
            {ghostNote}
          </>
        )}

        {mode === "fetched" &&
          (editing ? (
            <>
              {fields}
              {companyNote}
              {scamNote}
              {ghostNote}
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-lg font-semibold text-text">{draft.title}</p>
                <p className="text-sm text-text-secondary">{draft.company}</p>
                {(draft.location || pay) && (
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted">
                    {draft.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {draft.location}
                      </span>
                    )}
                    {pay && (
                      <span className="flex items-center gap-1 font-semibold text-text-secondary" title="Pay from the job post">
                        <Banknote className="h-3 w-3" /> {pay.label}
                      </span>
                    )}
                  </p>
                )}
              </div>
              {companyNote}
              {scamNote}
              {ghostNote}
              <div className="rounded-input border border-border bg-surface-raised">
                <div
                  ref={descriptionBox}
                  className={`relative p-3 ${expanded ? "max-h-[60vh] overflow-y-auto" : "max-h-56 overflow-hidden"}`}
                  tabIndex={expanded ? 0 : undefined}
                  aria-label="Job description"
                >
                  <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">{draft.description}</p>
                  {!expanded && overflows && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-surface-raised to-transparent" />}
                </div>
                {(overflows || expanded) && <button
                  type="button"
                  className="flex w-full items-center justify-center gap-1 border-t border-border px-3 py-2 text-xs font-medium text-text-secondary hover:text-text"
                  aria-expanded={expanded}
                  onClick={() => setExpanded((v) => !v)}
                >
                  {expanded ? "Show less" : "Show the full description"}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>}
              </div>
              {!valid && (
                <ErrorNote>
                  {draft.description.length > INPUT_LIMITS.jobDescriptionChars
                    ? INPUT_LIMIT_MESSAGES.jobDescription
                    : !draft.title.trim() || !draft.company.trim()
                      ? "Add the job title and company: tap Edit."
                      : "The description looks too short. Edit it to paste the full posting."}
                </ErrorNote>
              )}
            </div>
          ))}
      </CardBody>
      <CardFooter>
        {mode === "fetched" && (
          <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
            <Pencil className="h-3.5 w-3.5" /> {editing ? "Done editing" : "Edit"}
          </Button>
        )}
        {(mode === "url" || mode === "fetching") && (
          <Button
            variant="text"
            className="-ml-3 mr-auto"
            onClick={() => {
              setPasteNote("")
              setMode("paste")
            }}
          >
            Paste the description instead
          </Button>
        )}
        {mode === "paste" && (
          <Button variant="text" className="-ml-3 mr-auto" onClick={() => setMode("url")}>
            Use a link instead
          </Button>
        )}
        {mode === "url" || mode === "fetching" ? (
          // No greyed-out Fetch while the box is empty: on a phone it competes with the measurements card above.
          (draft.url.trim() || mode === "fetching") && (
            <Button loading={mode === "fetching"} onClick={() => takeInput(draft.url)}>
              Fetch
            </Button>
          )
        ) : (
          <Button disabled={!valid} onClick={() => onConfirm(draft)}>
            Looks good
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
