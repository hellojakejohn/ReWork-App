"use client"

// Result card -> "Your receipt" and one card per left-out claim. Every count comes from
// buildReceipt (src/lib/receipt.ts), which reads the saved tailor report. "Add it" sends
// the user's real number through the evidence interview's rewrite for that bullet (Pro),
// then Accept writes it to the master, exactly like the interview does.
import { useEffect, useMemo, useState } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { buildReceipt, type LeftOutClaim, type Receipt } from "@/lib/receipt"
import type { EvidenceAnswer, EvidenceItem, EvidenceRewrite } from "@/lib/evidence-shared"
import { applyEvidence, submitEvidence, type ApplicationDetailDTO, type MasterResumeDTO } from "./api"
import { ErrorNote, inputClass } from "./ui"

export const ADD_IT_UPSELL =
  "Adding the real number uses the evidence interview, a Pro feature: it rewrites the bullet from your answer only, and checks it the same way."

export function useReceipt(application: ApplicationDetailDTO): Receipt {
  return useMemo(() => buildReceipt(application), [application])
}

/** A stable 4-digit ticket number from the application id. */
function tagNumber(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 10000
  return String(h).padStart(4, "0")
}

/**
 * The receipt as a paper alteration tag. Above the dashed tear line is the part that gets
 * shared; the claim-check stub below holds the actions (children), so Download and Apply
 * stay part of the same object.
 */
export function ReceiptCard({
  receipt,
  applicationId,
  ticket,
  garment,
  company,
  createdAt,
  shareExtras,
  children,
}: {
  receipt: Receipt
  applicationId: string
  /** The running ticket digits Home shows for this resume (src/lib/shop-floor.ts); falls back to a stable hash. */
  ticket?: string
  garment: string
  company?: string | null
  /** When this ticket was written (the application's createdAt); the tag shows this date, not today. */
  createdAt?: string
  /** More ways to share, kept inside the tag's share area. */
  shareExtras?: React.ReactNode
  children?: React.ReactNode
}) {
  const row = "flex items-baseline justify-between gap-3 border-b border-[#2b2a25]/70 py-1 text-[13px]"
  const written = createdAt ? new Date(createdAt) : null
  const date = (written && !Number.isNaN(written.getTime()) ? written : new Date()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  const m = receipt.fit
  return (
    <section aria-labelledby="receipt-title" className="alt-tag relative mx-auto w-full max-w-[22rem] pt-14 shadow-lg">
      <span aria-hidden className="alt-tag-hole" />
      <div className="px-5">
        <p className="font-serif text-[15px] font-bold">
          No. <span className="alt-tag-no text-xl tracking-wider">{ticket ?? tagNumber(applicationId)}</span>
        </p>
        <div className="mt-1 flex items-center gap-2">
          {/* The tag is paper in both themes, so it always takes the dark-on-light logo. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand file */}
          <img src="/brand/rework-logo.webp" alt="ReWork" width={70} height={25} className="h-[25px] w-[70px]" />
          <h3 id="receipt-title" className="text-xl font-extrabold tracking-wide">
            ALTERATION
          </h3>
        </div>
        <dl className="mt-3">
          <div className={row}>
            <dt className="opacity-70">Garment</dt>
            <dd className="text-right font-semibold">{garment}</dd>
          </div>
          {company && (
            <div className={row}>
              <dt className="opacity-70">Tailored for</dt>
              <dd className="text-right font-semibold">{company}</dd>
            </div>
          )}
          <div className={row}>
            <dt className="opacity-70">Date</dt>
            <dd className="font-semibold">{date}</dd>
          </div>
        </dl>
        {m && (
          <div className="mt-3">
            <p className="flex items-baseline gap-2 tabular-nums">
              <span className="font-serif text-6xl font-medium leading-none">{m.after}</span>
              <span className="font-serif text-2xl">%</span>
              <span className="ml-1 text-xs opacity-70">{m.after > m.before ? `fit, was ${m.before}%` : "fit"}</span>
            </p>
            <div className="alt-tag-tape mt-2" role="img" aria-label={`Job match ${m.after} percent, was ${m.before}`}>
              <i style={{ width: `${Math.max(0, Math.min(100, m.after))}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] opacity-70">
              {m.after > m.before
                ? "Title, level and the words from the job your resume uses, top skills counting most. Only what you really have counts."
                : "Your resume already says what it honestly can for this job. Tailoring only rewords what you have, so the fit moves when you add real skills."}
            </p>
          </div>
        )}
        <dl className="alt-tag-grid mt-3 text-[13px]">
          <dt>Improvements kept</dt>
          <dd>{receipt.kept}</dd>
          {receipt.keywordsAdded !== null && (
            <>
              <dt title={receipt.keywordsAddedList.join(", ") || undefined}>Job keywords added</dt>
              <dd>{receipt.keywordsAdded}</dd>
            </>
          )}
          <dt>Left out</dt>
          <dd>{receipt.leftOut.length}</dd>
          {receipt.restored > 0 && (
            <>
              <dt>Entries put back</dt>
              <dd>{receipt.restored}</dd>
            </>
          )}
          <dt className="font-bold">Invented</dt>
          <dd className="font-bold">{receipt.invented}</dd>
        </dl>
        <p className="mt-2 text-[11px] font-semibold" data-testid="fact-check-line">
          {receipt.leftOut.length > 0
            ? `Fact check: ${receipt.leftOut.length} ${receipt.leftOut.length === 1 ? "claim" : "claims"} left out because your resume doesn't back ${receipt.leftOut.length === 1 ? "it" : "them"} up.`
            : "Fact check: every claim traced back to your resume."}
        </p>
        <div className="pb-4 pt-3">{shareExtras}</div>
      </div>
      <div className="alt-tag-stub px-5 pb-5 pt-3">
        <p className="mb-2 text-center text-xs font-extrabold tracking-widest">CUSTOMER&apos;S CLAIM CHECK</p>
        <div className="space-y-2">{children}</div>
      </div>
    </section>
  )
}

// The share of the job's keywords your resume shows is now on the tag (see ReceiptCard).

type CardState = { phase: "idle" } | { phase: "working" } | { phase: "review"; rewrite: EvidenceRewrite } | { phase: "saving"; rewrite: EvidenceRewrite } | { phase: "done"; message: string }

const storageKey = (applicationId: string) => `rework.leftout.${applicationId}`

function readHandled(applicationId: string): Record<string, "dismissed" | "added"> {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(applicationId)) || "{}")
  } catch {
    return {}
  }
}

/** The left-out claims still waiting on the user ("Leave it out" and "Add it" are remembered per result). */
export function LeftOutList({
  application,
  receipt,
  isPro,
  onUpgrade,
  onMasterSaved,
}: {
  application: ApplicationDetailDTO
  receipt: Receipt
  isPro: boolean
  onUpgrade: (reason: string) => void
  onMasterSaved?: (master: MasterResumeDTO) => void
}) {
  const [handled, setHandled] = useState<Record<string, "dismissed" | "added">>({})
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage, only after mount (SSR has none)
  useEffect(() => setHandled(readHandled(application.id)), [application.id])

  const mark = (key: string, value: "dismissed" | "added") => {
    const next = { ...handled, [key]: value }
    setHandled(next)
    try {
      window.localStorage.setItem(storageKey(application.id), JSON.stringify(next))
    } catch {
      // private mode: remembered for this page view only
    }
  }

  const open = receipt.leftOut.filter((c) => handled[c.key] !== "dismissed")
  if (open.length === 0) return null
  const count = receipt.leftOut.length
  return (
    <section aria-label="Left out" className="space-y-3">
      {open.map((claim, i) => (
        <LeftOutCard
          key={claim.key}
          title={i === 0 && count > 1 ? `${count} lines cut` : undefined}
          claim={claim}
          application={application}
          isPro={isPro}
          added={handled[claim.key] === "added"}
          onUpgrade={onUpgrade}
          onDismiss={() => mark(claim.key, "dismissed")}
          onAdded={(master) => {
            mark(claim.key, "added")
            onMasterSaved?.(master)
          }}
        />
      ))}
    </section>
  )
}

function LeftOutCard({
  title,
  claim,
  application,
  isPro,
  added,
  onUpgrade,
  onDismiss,
  onAdded,
}: {
  title?: string
  claim: LeftOutClaim
  application: ApplicationDetailDTO
  isPro: boolean
  added: boolean
  onUpgrade: (reason: string) => void
  onDismiss: () => void
  onAdded: (master: MasterResumeDTO) => void
}) {
  const [value, setValue] = useState("")
  const [state, setState] = useState<CardState>(added ? { phase: "done", message: ADDED } : { phase: "idle" })
  const [error, setError] = useState("")
  const inputId = `real-number-${claim.key}`

  const add = async () => {
    if (!claim.evidence) return
    if (!isPro) {
      onUpgrade(ADD_IT_UPSELL)
      return
    }
    if (!value.trim()) {
      setError("Type the real number first, or leave it out.")
      return
    }
    setError("")
    setState({ phase: "working" })
    const { section, entryId, bullet } = claim.evidence
    // The question saved with the answer names the claim, so later tailors know what the number is about.
    const question = `The rewrite said "${claim.claim}", which isn't in your resume. What's the real number?`
    const item: EvidenceItem = {
      id: `leftout:${claim.key}`,
      section,
      entryId,
      entryLabel: "",
      index: -1,
      bullet,
      weakness: "Left out",
      questions: [{ id: "real-number", text: question }],
    }
    const answer: EvidenceAnswer = {
      itemId: item.id,
      entryLabel: "",
      bullet,
      questionId: "real-number",
      question,
      answer: value.trim(),
      answeredAt: new Date().toISOString(),
    }
    const result = await submitEvidence(application.resumeId, [item], [answer])
    if (!result.ok) {
      if (result.upgradeRequired) onUpgrade(result.error)
      setError(result.error)
      setState({ phase: "idle" })
      return
    }
    const rewrite = result.rewrites[0]
    if (!rewrite) {
      setState({ phase: "done", message: "That bullet has changed in your resume since this tailor, so there's nothing to add it to. Your answer is saved for next time." })
      return
    }
    setState({ phase: "review", rewrite })
  }

  const accept = async (rewrite: EvidenceRewrite) => {
    setError("")
    setState({ phase: "saving", rewrite })
    const result = await applyEvidence(application.resumeId, [rewrite])
    if (!result.ok) {
      setError(result.error)
      setState({ phase: "review", rewrite })
      return
    }
    setState({ phase: "done", message: ADDED })
    onAdded(result.master)
  }

  return (
    <article className="rounded-card border border-border bg-surface p-5 text-sm">
      {title && <h3 className="mb-2 font-bold text-text">{title}</h3>}
      <p className="text-text-muted">
        <s>{claim.claim}</s>
        <span className="sr-only"> (left out)</span>
      </p>
      <p className="mt-2 leading-relaxed text-text-secondary">{claim.question}</p>

      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {state.phase === "done" ? (
        <p className="mt-3 flex items-start gap-2 text-text">
          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-hidden />
          {state.message}
        </p>
      ) : state.phase === "review" || state.phase === "saving" ? (
        <div className="mt-3 space-y-3">
          {state.rewrite.warning ? (
            <p className="rounded-input bg-warn-tint px-3 py-2 text-text">{state.rewrite.warning}</p>
          ) : (
            <div className="rounded-input bg-success-tint px-3 py-2">
              <p className="text-xs font-semibold text-text-muted">With your number</p>
              <p className="mt-0.5 text-text">{state.rewrite.after}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {!state.rewrite.warning && state.rewrite.after !== state.rewrite.before && (
              <Button loading={state.phase === "saving"} onClick={() => void accept(state.rewrite)}>
                Use it
              </Button>
            )}
            <Button variant="text" disabled={state.phase === "saving"} onClick={onDismiss}>
              Leave it out
            </Button>
          </div>
        </div>
      ) : claim.evidence ? (
        <div className="mt-3 space-y-3">
          {isPro ? (
            <div>
              <label htmlFor={inputId} className="mb-1.5 block text-xs font-bold text-text">
                The real number
              </label>
              <input
                id={inputId}
                className={cn(inputClass, "py-2.5")}
                placeholder="e.g. 12% in Q3"
                value={value}
                maxLength={300}
                disabled={state.phase === "working"}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void add()
                }}
              />
            </div>
          ) : (
            <p className="text-xs text-text-muted">Adding the real number is part of Pro.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button loading={state.phase === "working"} onClick={() => void add()}>
              Add it
            </Button>
            <Button variant="text" disabled={state.phase === "working"} onClick={onDismiss}>
              Leave it out
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <Button variant="text" size="sm" className="-ml-3" onClick={onDismiss}>
            Got it
          </Button>
        </div>
      )}
    </article>
  )
}

const ADDED = "Added to your resume. Tailor this job again to use it here."
