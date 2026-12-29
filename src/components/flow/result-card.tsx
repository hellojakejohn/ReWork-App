"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, ListChecks, RotateCcw } from "lucide-react"
import { cn, skillLabel } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { TEMPLATES, type TemplateId } from "@/lib/resume-templates"
import { toast } from "sonner"
import { decideChange, runTailor, saveChangesToMaster, type ApplicationDetailDTO, type MasterResumeDTO, type Quota } from "./api"
import { ResumeDocument } from "./resume-document"
import { CoverLetterPanel } from "./cover-letter-panel"
import { LinkedInPanel } from "./linkedin-panel"
import { AnswersPanel } from "./answers-panel"
import { InterviewPanel } from "./interview-panel"
import { DownloadMenu } from "./download-menu"
import { ApplyBox } from "./apply-box"
import { ShareSheet } from "./share-sheet"
import { SprintNudge, STRONG_MATCH } from "./sprint-nudge"
import { NextMatch } from "./next-match"
import { ReceiptCard, useReceipt } from "./receipt"
import { biggestGains, fitGains } from "@/lib/receipt"
import { GapPlans } from "./gap-plans"
import { payFromText } from "@/lib/pay"
import { Card, CardHeader, ErrorNote } from "./ui"
import { TapeMeasure } from "@/components/ui/tailor"
import { rememberCoverage, SkillCheck } from "./skill-check"

export type ResultTab = "preview" | "changes" | "keywords" | "letter" | "linkedin" | "answers" | "interview"
type Tab = ResultTab

export function ResultCard(props: {
  application: ApplicationDetailDTO | null
  template: TemplateId
  onTemplate: (id: TemplateId) => void
  onChange: (application: ApplicationDetailDTO) => void
  onBack: () => void
  onAnotherJob: () => void
  /** Opens a matched job, ready to tailor (the Next best match box). */
  onOpenMatch?: (matchId: string) => void
  /** Finished with this job: back to Home. */
  onDone: () => void
  coverLetterQuota: Quota | null
  onCoverLetterQuota: (quota: Quota) => void
  onUpgrade: (reason?: string) => void
  /** Extra action per bullet in the Changes tab (the evidence interview's "Make it stronger"). */
  renderChangeExtra?: (change: ApplicationDetailDTO["changes"][number]) => React.ReactNode
  /** A left-out claim's real number was written to the master. */
  onMasterSaved?: (master: MasterResumeDTO) => void
  isPro: boolean
  /** A tailor finished in place (the Result card's "update this resume"): same application, new result. */
  onRetailored?: (application: ApplicationDetailDTO, remaining: number | null) => void
  /** The resume's running ticket digits (same number Home shows). */
  ticket?: string
  /** Open on this tab (a link from the tracker); the nonce re-applies the same tab. */
  requestedTab?: { tab: ResultTab; nonce: number } | null
}) {
  if (!props.application) {
    return (
      <Card wide>
        <CardHeader title="Result" onBack={props.onBack} />
      </Card>
    )
  }
  return <Result {...props} application={props.application} />
}

function Result({
  application,
  template,
  onTemplate,
  onChange,
  onBack,
  onAnotherJob,
  onOpenMatch,
  onDone,
  coverLetterQuota,
  onCoverLetterQuota,
  onUpgrade,
  renderChangeExtra,
  onMasterSaved,
  onRetailored,
  isPro,
  requestedTab,
  ticket,
}: React.ComponentProps<typeof ResultCard> & { application: ApplicationDetailDTO }) {
  const [tab, setTab] = useState<Tab>(requestedTab?.tab ?? "preview")
  const [syncedTab, setSyncedTab] = useState(requestedTab)
  if (requestedTab !== syncedTab) {
    setSyncedTab(requestedTab)
    if (requestedTab) setTab(requestedTab.tab)
  }
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState("")
  // The finishing-touches questions are open by default while keywords are missing; "Not now" tucks them away.
  const [dismissed, setDismissed] = useState(false)
  const [added, setAdded] = useState(0)
  const [retailoring, setRetailoring] = useState(false)
  const [retailorError, setRetailorError] = useState("")
  const [syncedAppId, setSyncedAppId] = useState(application.id)
  if (application.id !== syncedAppId) {
    setSyncedAppId(application.id)
    // A different result opens on its resume, not on the tab the last one was left on.
    setTab(requestedTab?.tab ?? "preview")
    setDismissed(false)
    setAdded(0)
    setRetailorError("")
  }
  const receipt = useReceipt(application)
  const pay = useMemo(() => payFromText(application.jobDescription)?.label ?? null, [application.jobDescription])

  const highlight = useMemo(
    () => new Set(application.changes.filter((c) => c.status === "accepted").map((c) => c.after)),
    [application]
  )

  const decide = async (changeId: string, status: "accepted" | "reverted") => {
    setPending(changeId)
    setError("")
    const result = await decideChange(application.id, changeId, status)
    setPending(null)
    if (result.ok) onChange(result.application)
    else setError(result.error)
  }

  const saveToMaster = async (changeIds?: string[]) => {
    setPending(changeIds?.length === 1 ? `master:${changeIds[0]}` : "master:all")
    setError("")
    const result = await saveChangesToMaster(application.id, changeIds)
    setPending(null)
    if (!result.ok) return setError(result.error)
    onMasterSaved?.(result.master)
    const unmatched = result.skipped > 0 ? `${result.skipped} change${result.skipped === 1 ? "" : "s"} couldn't be matched to your current bullets.` : ""
    if (result.applied === 0) toast.error(unmatched || "Nothing to save: no kept changes.")
    else toast.success(`Saved ${result.applied} to your master resume. Future tailors start from it.${unmatched ? ` ${unmatched}` : ""}`)
  }

  const { keywords, changes } = application
  const newlyCovered = receipt.keywordsAddedList
  // One percentage: the fit. Results with no known job title/level fall back to the keyword share.
  const hasFit = application.fitAfter !== null
  const fitAfter = (hasFit ? application.fitAfter : application.coverageAfter) ?? 0
  const fitBefore0 = (hasFit ? (application.fitStart ?? application.fitBefore) : (application.coverageStart ?? application.coverageBefore)) ?? 0
  // One number: gains are in the same fit % as the tag. With no fit (no known job title), the keyword match is the number.
  const gains = hasFit
    ? fitGains(keywords.target, [...keywords.presentAfter, ...keywords.related], keywords.missing, fitAfter)
    : biggestGains(keywords.target, keywords.presentAfter, keywords.missing)
  const showCheck = !dismissed && keywords.missing.length > 0 && added === 0 && !retailoring
  // The fit tops out at 97 (and its keyword part fills at a 55% match), so more keywords can't move it.
  const atCeiling = fitAfter >= 97

  // Put the answers just added to the master into this same application: same ticket, same page.
  const retailor = async () => {
    setRetailoring(true)
    setRetailorError("")
    const result = await runTailor(
      application.resumeId,
      {
        url: application.jobUrl ?? "",
        title: application.jobTitle,
        company: application.company,
        location: application.jobLocation,
        description: application.jobDescription,
        applicationId: application.id,
      },
      () => {},
      keywords.target,
      { score: application.coverageStart ?? application.coverageBefore ?? 0, present: keywords.presentStart ?? keywords.presentBefore }
    )
    setRetailoring(false)
    if (!result.ok) {
      if (result.status === 402 || result.upgradeRequired) onUpgrade(result.error)
      setRetailorError(result.error)
      return
    }
    setAdded(0)
    onRetailored?.(result.result.application, result.result.tailorsRemaining)
    toast.success("Updated. Your resume now includes what you added.")
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "preview", label: "Resume" },
    { id: "changes", label: "Changes", count: changes.length },
    { id: "keywords", label: "Keywords" },
    { id: "letter", label: "Cover letter", count: application.coverLetter?.warnings.length || undefined },
    { id: "linkedin", label: "LinkedIn copy" },
    { id: "answers", label: "Questions", count: application.answers.length || undefined },
    { id: "interview", label: "Interview" },
  ]

  const panels: Record<Tab, React.ReactNode> = {
    preview: (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented label="Template" value={template} onChange={onTemplate} options={TEMPLATES.map((t) => ({ id: t.id, label: t.name }))} className="w-full sm:w-[26rem]" />
          <p className="hidden text-xs text-text-muted dark:block">The resume stays on paper in dark mode, so you see exactly what you&apos;ll send.</p>
        </div>
        <ResumeDocument resume={application.tailored} template={template} highlight={highlight} />
      </div>
    ),
    changes: (
      <div className="space-y-3">
        {error && <ErrorNote>{error}</ErrorNote>}
        {changes.length === 0 && <p className="text-sm text-text-muted">No bullet changes for this job.</p>}
        {changes.some((c) => c.status === "accepted") && (
          <div className="flex flex-wrap items-center gap-3 rounded-card bg-surface-raised p-3 text-sm">
            <p className="min-w-[14rem] flex-1 text-text-secondary">Changes you keep stay on this job only. Save the ones you like to your master resume to use that wording for every job.</p>
            <Button size="sm" variant="secondary" loading={pending === "master:all"} disabled={pending !== null} onClick={() => void saveToMaster()}>
              Save all kept to my resume
            </Button>
          </div>
        )}
        {changes.map((c) => {
          const reverted = c.status === "reverted"
          return (
            <div key={c.id} className="rounded-card border border-border p-4 text-sm">
              <p className="mb-1.5 text-xs font-semibold text-text-muted">{c.entryLabel}</p>
              {c.before && <p className={cn("text-text-muted", !reverted && "line-through decoration-text-faint")}>{c.before}</p>}
              <p className={cn("mt-1", reverted ? "text-text-muted line-through decoration-text-faint" : "text-text")}>{c.after}</p>
              {c.reason && <p className="mt-1.5 text-xs text-success">{c.reason}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={reverted ? "secondary" : "inverse"}
                  disabled={pending === c.id || !reverted}
                  onClick={() => void decide(c.id, "accepted")}
                  className="disabled:opacity-100"
                >
                  <Check className="h-3 w-3" /> {reverted ? "Keep" : "Kept"}
                </Button>
                <Button
                  size="sm"
                  variant={reverted ? "inverse" : "secondary"}
                  disabled={pending === c.id || reverted || !c.before}
                  onClick={() => void decide(c.id, "reverted")}
                  className={cn(reverted && "disabled:opacity-100")}
                >
                  <RotateCcw className="h-3 w-3" /> {reverted ? "Reverted" : "Revert"}
                </Button>
                {!reverted && c.before && (
                  <Button size="sm" variant="text" loading={pending === `master:${c.id}`} disabled={pending !== null} onClick={() => void saveToMaster([c.id])} title="Replace the original bullet in your master resume with this wording">
                    Save to my resume
                  </Button>
                )}
                {renderChangeExtra?.(c)}
              </div>
            </div>
          )
        })}
      </div>
    ),
    keywords: (
      <div className="space-y-5 text-sm">
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-text-muted">
            <span>{hasFit ? "Fit" : "Keyword match"}</span>
            <span>
              {fitBefore0}% → <span className="font-bold text-success">{fitAfter}%</span>
            </span>
          </div>
          <TapeMeasure value={fitAfter} from={fitBefore0} size="sm" />
          <p className="mt-2 text-xs text-text-muted">
            Covers {keywords.presentAfter.length + keywords.related.length} of {keywords.target.length} job keywords
            {newlyCovered.length > 0 ? `, ${newlyCovered.length} added by this tailor` : ""}.
          </p>
        </div>
        {keywords.presentAfter.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-text-muted">Covered</p>
            <div className="flex flex-wrap gap-1.5">
              {keywords.presentAfter.map((k) => (
                <span key={k} className={cn("rounded-full px-2.5 py-0.5 text-xs", newlyCovered.includes(k) ? "bg-success-tint font-semibold text-text" : "bg-surface-raised text-text-secondary")}>
                  {skillLabel(k)}
                  {newlyCovered.includes(k) && <span className="sr-only"> (added)</span>}
                  {newlyCovered.includes(k) && <span aria-hidden> ↑</span>}
                </span>
              ))}
            </div>
          </div>
        )}
        {keywords.related.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-text-muted">In other words</p>
            <div className="flex flex-wrap gap-1.5">
              {keywords.related.map((k) => (
                <span key={k} className="rounded-full bg-surface-raised px-2.5 py-0.5 text-xs text-text-secondary">
                  {skillLabel(k)}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-text-muted">Your resume shows these, worded differently. Some job sites only match the job&apos;s exact words.</p>
          </div>
        )}
        {keywords.missing.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-text-muted">Missing</p>
            <div className="flex flex-wrap gap-1.5">
              {keywords.missing.map((k) => (
                <span key={k} className="rounded-full bg-removed px-2.5 py-0.5 text-xs text-text">
                  {skillLabel(k)}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-text-muted">
              These aren&apos;t in your resume, so we didn&apos;t add them.
              {gains.length > 0 && (
                <>
                  {" "}
                  Biggest gains if true: {gains.map((g) => `${skillLabel(g.keyword)} +${g.gain}%${hasFit ? " fit" : ""}`).join(", ")}.
                </>
              )}
            </p>
            {atCeiling && (
              <p className="mt-1 text-xs text-text-muted">
                Your fit is at its top (97%). These won&apos;t move it, but job sites that match exact words may still look for them.
              </p>
            )}
            {!showCheck && added === 0 && !retailoring && <GapPlans resumeId={application.resumeId} skills={keywords.missing} className="mt-3" />}
          </div>
        )}
        {retailoring || added > 0 ? (
          <div className="flex flex-wrap items-center gap-3 rounded-card bg-success-tint p-3" role="status">
            <p className="flex-1 text-text">
              {retailoring
                ? "Updating this resume with what you added. Same ticket, same page."
                : `Added ${added} to your resume. Update this one to include ${added === 1 ? "it" : "them"} (uses 1 tailor).`}
            </p>
            {!retailoring && (
              <Button size="sm" onClick={() => void retailor()}>
                Update this resume
              </Button>
            )}
            {retailoring && <span className="text-xs text-text-muted" aria-hidden>Working...</span>}
          </div>
        ) : showCheck ? (
          <SkillCheck
            resumeId={application.resumeId}
            fit={{
              keywords: keywords.target,
              coverage: { score: application.coverageBefore ?? 0, present: keywords.presentBefore, related: keywords.related, missing: keywords.missing },
            }}
            saveLabel={(n) => `Add ${n} and update this resume${isPro ? "" : " (uses 1 tailor)"}`}
            onClose={() => setDismissed(true)}
            onSaved={(m, coverage, applied) => {
              onMasterSaved?.(m)
              rememberCoverage(application.resumeId, keywords.target, coverage)
              setAdded(applied)
              if (applied > 0) void retailor()
            }}
          />
        ) : (
          keywords.missing.length > 0 && (
            <Button variant="secondary" size="sm" onClick={() => setDismissed(false)}>
              <ListChecks className="h-4 w-4" /> Finishing touches
            </Button>
          )
        )}
        {retailorError && <ErrorNote>{retailorError}</ErrorNote>}
      </div>
    ),
    letter: (
      <CoverLetterPanel
        application={application}
        quota={coverLetterQuota}
        onChange={onChange}
        onQuota={onCoverLetterQuota}
        onUpgrade={onUpgrade}
      />
    ),
    linkedin: <LinkedInPanel resume={application.tailored} />,
    answers: <AnswersPanel application={application} onChange={onChange} onUpgrade={onUpgrade} />,
    interview: <InterviewPanel application={application} onChange={onChange} onUpgrade={onUpgrade} />,
  }

  return (
    <Card wide className="bg-bg">
      {/* One scroll on phones; each column scrolls on its own from lg up. */}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden">
        <div className="flex flex-col p-2 pt-0 sm:p-3 lg:min-h-0 lg:py-3 lg:pr-0">
          <div className="flex flex-col rounded-panel border border-border bg-surface lg:min-h-0 lg:flex-1">
            <div role="tablist" aria-label="Result" className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-border pl-2 pr-8 pt-2 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] sm:gap-1 sm:pl-3 sm:[mask-image:none]">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={(e) => {
                    setTab(t.id)
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })
                  }}
                  className={cn(
                    "-mb-px shrink-0 border-b-2 px-2.5 py-2.5 text-sm sm:px-3 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text/40",
                    tab === t.id ? "border-accent text-text" : "border-transparent text-text-muted hover:text-text"
                  )}
                >
                  {t.label}
                  {t.count ? <span className="ml-1.5 rounded-full bg-surface-raised px-1.5 text-xs">{t.count}</span> : null}
                </button>
              ))}
            </div>
            <div className="p-4 sm:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto" role="tabpanel">
              {panels[tab]}
            </div>
          </div>
        </div>

        <aside className="space-y-4 p-4 sm:p-5 lg:min-h-0 lg:overflow-y-auto">
          <div className="flex items-start gap-2">
            <Button variant="text" size="icon-sm" onClick={onBack} className="-ml-1.5 shrink-0" aria-label="Back" title="Back (Esc)">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <p className="pt-1 text-sm text-text-muted">
              {application.jobTitle}
              {application.company && ` · ${application.company}`}
              {pay && <span className="block text-xs font-semibold text-text-secondary">{pay}</span>}
            </p>
          </div>
          <ReceiptCard
            receipt={receipt}
            applicationId={application.id}
            ticket={ticket}
            garment={application.jobTitle}
            company={application.company}
            createdAt={application.createdAt}
            shareExtras={
              receipt.fit && receipt.fit.after > receipt.fit.before ? (
                <ShareSheet card={{ kind: "tailor", before: receipt.fit.before, after: receipt.fit.after, kept: receipt.kept }} applicationId={application.id} isPro={isPro} />
              ) : null
            }
          >
            <DownloadMenu application={application} template={template} isPro={isPro} onUpgrade={onUpgrade} className="h-11 w-full text-base" />
            <p className="text-center text-[11px] opacity-70" data-testid="ats-safe-note">
              ATS-safe file: one column, real text, no tables or images.
            </p>
            {!isPro && (
              <p className="text-center text-[11px] opacity-70">
                Free PDFs end with a small &ldquo;Tailored with ReWork&rdquo; line.{" "}
                <button type="button" className="underline" onClick={() => onUpgrade("Pro downloads have no ReWork line, and Word files for application portals.")}>
                  Pro removes it
                </button>
              </p>
            )}
          </ReceiptCard>
          <ApplyBox key={application.id} application={application} />
          <div className="space-y-2">
            {!isPro && (application.fitAfter ?? 0) >= STRONG_MATCH && (
              <SprintNudge applicationId={application.id} score={application.fitAfter ?? 0} onUpgrade={onUpgrade} />
            )}
            {onOpenMatch && (
              <NextMatch key={application.id} resumeId={application.resumeId} current={{ title: application.jobTitle, company: application.company }} onOpen={onOpenMatch} />
            )}
          </div>
        </aside>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border bg-surface px-4 py-3 sm:px-5">
        <Button variant="secondary" size="sm" onClick={onAnotherJob}>
          Another job <ArrowRight className="h-3.5 w-3.5" />
        </Button>
        <Button variant="inverse" onClick={onDone}>
          <Check className="h-3.5 w-3.5" /> Finish
        </Button>
      </div>
    </Card>
  )
}
