"use client"

// Result card -> Cover letter tab. Write one per job, pick a tone, edit inline (autosaves
// to the JobApplication), copy, or download as PDF/Word.
import { monthlyResetNote } from "@/lib/quota-reset"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { useEffect, useRef, useState } from "react"
import { AlertTriangle, Check, ChevronDown, Copy, Loader2, PenLine, ShieldCheck, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { COVER_LETTER_TONES, type CoverLetterTone } from "@/lib/cover-letter-shared"
import { FREE_COVER_LETTERS_PER_MONTH } from "@/lib/plans"
import { saveCoverLetter, writeCoverLetter, type ApplicationDetailDTO, type Quota } from "./api"
import { ErrorNote, inputClass } from "./ui"
import { toast } from "sonner"
import { createDraftStash } from "@/lib/unsaved-drafts"

const AUTOSAVE_MS = 800
// Edits whose save failed, so switching tabs doesn't throw them away (restored and retried on return).
const unsavedLetters = createDraftStash<CoverLetterTone>()

export function CoverLetterPanel({
  application,
  quota,
  onChange,
  onQuota,
  onUpgrade,
}: {
  application: ApplicationDetailDTO
  quota: Quota | null
  onChange: (application: ApplicationDetailDTO) => void
  onQuota: (quota: Quota) => void
  onUpgrade: (reason?: string) => void
}) {
  const letter = application.coverLetter
  const [tone, setTone] = useState<CoverLetterTone>(letter?.tone ?? "professional")
  const [text, setText] = useState(unsavedLetters.get(application.id)?.text ?? letter?.text ?? "")
  const [writing, setWriting] = useState(false)
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">(() => (unsavedLetters.get(application.id) ? "saving" : "idle"))
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)
  const [showWarnings, setShowWarnings] = useState(false)

  // Latest values for the debounced save and the unmount flush.
  const pending = useRef<{ id: string; text: string; tone: CoverLetterTone } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const appRef = useRef(application)
  useEffect(() => {
    appRef.current = application
  })

  // A different application (or a fresh letter) resets the editor.
  const letterKey = `${application.id}|${application.coverLetter?.generatedAt ?? ""}`
  const [syncedLetter, setSyncedLetter] = useState(letterKey)
  if (letterKey !== syncedLetter) {
    setSyncedLetter(letterKey)
    const kept = unsavedLetters.get(application.id)
    setText(kept?.text ?? application.coverLetter?.text ?? "")
    setTone(kept?.extra ?? application.coverLetter?.tone ?? "professional")
    setSave("idle")
    setError("")
  }

  const flush = async () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const job = pending.current
    if (!job) return
    pending.current = null
    setSave("saving")
    const result = await saveCoverLetter(job.id, job.text, job.tone)
    if (!result.ok) {
      unsavedLetters.keep(job.id, job.text, job.tone)
      setSave("error")
      setError(result.error)
      // The editor may be unmounting (tab switch), where the inline error is never seen.
      toast.error("Couldn't save your cover letter edits. We kept them: reopen the Cover letter tab to retry.")
      return
    }
    unsavedLetters.clear(job.id)
    setSave("saved")
    if (appRef.current.id === job.id) {
      onChange({ ...appRef.current, coverLetter: result.coverLetter, coverLetterUpdatedAt: result.coverLetterUpdatedAt })
    }
  }

  // Back on this tab with edits that failed to save: put them back in the queue and retry.
  useEffect(() => {
    const kept = unsavedLetters.get(application.id)
    if (!kept) return
    pending.current = { id: application.id, text: kept.text, tone: kept.extra }
    timer.current = setTimeout(() => void flush(), AUTOSAVE_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      void flush()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const edit = (value: string) => {
    setText(value)
    pending.current = { id: application.id, text: value, tone }
    setSave("saving")
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), AUTOSAVE_MS)
  }

  const outOfLetters = !!quota && quota.limit !== null && quota.remaining === 0

  const write = async () => {
    if (outOfLetters) {
      onUpgrade(`You've used your ${FREE_COVER_LETTERS_PER_MONTH} free cover letter this month. Pro writes one for every job. ${monthlyResetNote()}`)
      return
    }
    if (letter?.edited && !confirm("Rewrite the letter? Your edits will be replaced.")) return
    await flush()
    setError("")
    setWriting(true)
    const result = await writeCoverLetter(application.id, tone)
    setWriting(false)
    if (!result.ok) {
      if (result.status === 402 || result.upgradeRequired) onUpgrade(result.error)
      setError(result.error)
      return
    }
    unsavedLetters.clear(application.id) // a fresh letter replaces any unsaved edits
    onQuota(result.coverLetterQuota)
    onChange(result.application)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError("Couldn't copy. Select the text and copy it instead.")
    }
  }

  const words = text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length
  const quotaLine = !quota
    ? ""
    : quota.limit === null
      ? "Pro: a letter for every job"
      : `${quota.remaining} of ${quota.limit} free cover letter${quota.limit === 1 ? "" : "s"} left this month`

  const tones = (
    <Segmented label="Tone" value={tone} onChange={setTone} disabled={writing} options={COVER_LETTER_TONES.map((t) => ({ id: t.id, label: t.label }))} />
  )

  if (!letter || writing) {
    return (
      <div className="space-y-4 text-sm">
        <p className="text-text-secondary">
          A short letter for {application.company}: why this role, your two or three strongest proof points, and a close. Built from your resume only, and fact-checked like it.
        </p>
        {tones}
        {error && <ErrorNote>{error}</ErrorNote>}
        {writing ? (
          <p className="flex items-center gap-2 text-text-secondary">
            <Loader2 className="h-4 w-4 animate-spin text-text" /> Writing and fact-checking your letter…
          </p>
        ) : outOfLetters ? (
          <div className="space-y-3 rounded-card bg-surface-raised p-4">
            <p className="text-text">You&apos;ve used your free cover letter this month. Pro writes one for every job. {monthlyResetNote()}</p>
            <Button onClick={() => onUpgrade()}>
              <Sparkles className="h-4 w-4" /> Get a letter for every job
            </Button>
          </div>
        ) : (
          <Button onClick={() => void write()}>
            <PenLine className="h-4 w-4" /> Write cover letter
          </Button>
        )}
        {quotaLine && <p className="text-xs text-text-muted">{quotaLine}</p>}
      </div>
    )
  }

  const warnings = letter.warnings
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[14rem] flex-1">{tones}</div>
        <Button variant="secondary" size="sm" onClick={() => void write()} disabled={writing}>
          <Sparkles className="h-3.5 w-3.5" /> Rewrite
        </Button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}

      {warnings.length === 0 ? (
        <p className="flex items-center gap-2 text-xs text-text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-success" /> Fact-checked: everything in it is from your resume.
        </p>
      ) : (
        <div className="rounded-input border border-warn/30 bg-warn-tint px-3 py-2">
          <button type="button" aria-expanded={showWarnings} onClick={() => setShowWarnings((v) => !v)} className="flex w-full items-center gap-1.5 text-left text-xs font-semibold text-warn">
            <AlertTriangle className="h-3.5 w-3.5" /> {warnings.length} {warnings.length === 1 ? "fix" : "fixes"} from our fact check
            <ChevronDown className={cn("ml-auto h-3.5 w-3.5 transition-transform", showWarnings && "rotate-180")} />
          </button>
          {showWarnings && (
            <ul className="mt-2 space-y-1.5 text-xs text-text-secondary">
              {warnings.map((w, i) => (
                <li key={i}>{w.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <textarea
        aria-label="Cover letter"
        className={cn(inputClass, "min-h-[340px] font-serif text-sm leading-relaxed")}
        value={text}
        onChange={(e) => edit(e.target.value)}
        onBlur={() => void flush()}
      />
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <span>{words} words</span>
        <span aria-live="polite">
          {save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "error" ? "Not saved" : letter.edited ? "Edited" : ""}
        </span>
        <Button variant="secondary" size="sm" className="ml-auto" onClick={() => void copy()}>
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      {quotaLine && <p className="text-xs text-text-muted">{quotaLine}</p>}
    </div>
  )
}
