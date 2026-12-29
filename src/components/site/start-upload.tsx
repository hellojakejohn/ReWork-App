"use client"

// /start: drop your resume first, sign in after. The resume stays in this tab (sessionStorage,
// same handoff as /fit) until sign-in; the server only counts words. The dashboard reads it
// once after sign-in. No model runs here.
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, FileText, Upload, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FREE_FEED_MATCHES } from "@/lib/plans"
import { capture } from "@/lib/client-track"
import { FIT_HANDOFF_MAX_FILE_BYTES, fileToBase64, stashFitHandoff, sweepFitHandoff } from "@/lib/fit-handoff"
import type { ResumePeek } from "@/lib/resume-peek"

interface Peeked {
  peek: ResumePeek
  notes: string[]
}

export function StartUpload() {
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState<Peeked | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => sweepFitHandoff(), [])
  // Which page sent them here (?from=role|for|ticker|header|hero...). One event per visit, no personal data.
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from")?.slice(0, 20)
    capture("start_viewed", { from: from && /^[a-z-]+$/.test(from) ? from : "direct" })
  }, [])
  const ready = !!file || text.trim().length >= 200

  const pick = (f: File | null) => {
    setFile(f)
    if (f) capture("start_upload_started", { kind: "file" })
  }

  const look = async () => {
    setBusy(true)
    setError("")
    const body = new FormData()
    if (file) body.set("file", file)
    else body.set("resumeText", text)
    try {
      const res = await fetch("/api/resume-peek", { method: "POST", body })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.success) {
        setError(data?.error ?? "Something went wrong. Please try again.")
        capture("start_upload_failed", { status: res.status })
        return
      }
      // Kept in this tab only; the file is left out when it is too big for storage (they upload it again after sign-in).
      if (file && file.size <= FIT_HANDOFF_MAX_FILE_BYTES) {
        try {
          stashFitHandoff({ job: "", file: { name: file.name, type: file.type, b64: await fileToBase64(file) } }, Date.now(), { crossTab: true })
        } catch {
          // dashboard starts empty, as before
        }
      } else if (!file) stashFitHandoff({ job: "", resumeText: text }, Date.now(), { crossTab: true })
      setDone({ peek: data.peek, notes: data.notes })
      capture("start_upload_done", { words: data.peek.words, file: !!file })
    } catch {
      setError("Couldn't reach ReWork. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const { peek, notes } = done
    return (
      <section aria-labelledby="start-read" className="rounded-panel bg-surface p-6 shadow-float sm:p-8">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">Measurements taken</p>
        <h2 id="start-read" className="mt-1 font-serif text-3xl font-semibold text-text">
          Here&apos;s what we see
        </h2>
        <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
          {[
            [peek.words, "words"],
            [peek.bullets, "bullets"],
            [peek.bulletsWithNumbers, "with numbers"],
          ].map(([n, label]) => (
            <div key={label} className="rounded-card bg-bg px-2 py-3">
              <dd className="font-serif text-3xl font-medium tabular-nums text-text">{n}</dd>
              <dt className="text-xs text-text-muted">{label}</dt>
            </div>
          ))}
        </dl>
        {peek.sections.length > 0 && <p className="mt-4 text-sm text-text-secondary">Sections found: {peek.sections.join(", ")}.</p>}
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-text-secondary">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <div className="mt-6 rounded-card bg-inverse p-6 text-inverse-fg">
          <p className="font-serif text-2xl font-semibold">Now find jobs that fit it.</p>
          <p className="mt-1 text-sm opacity-80">
            Sign in and we&apos;ll pick up this resume, then show your top {FREE_FEED_MATCHES} matches from thousands of open jobs. Free, no card.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-4 h-auto w-full whitespace-normal py-3 sm:w-auto">
            <Link href="/auth/signin?callbackUrl=%2Fdashboard" onClick={() => capture("start_signin_clicked")}>
              Sign in to see my matches <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
        <p className="mt-4 text-xs text-text-muted">Your resume stays in this browser (for up to an hour) until you sign in, then it&apos;s removed. Nothing is saved on our servers before that.</p>
      </section>
    )
  }

  return (
    <section aria-labelledby="start-resume" className="rounded-panel border border-dashed border-border bg-surface p-5 sm:p-6">
      <h2 id="start-resume" className="font-serif text-2xl font-semibold text-text">
        Your resume
      </h2>
      <p className="mt-1 text-sm text-text-muted">A PDF or Word file, or paste the text.</p>
      <input
        ref={input}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        aria-label="Upload resume file"
        onChange={(e) => pick(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <div className="mt-4 flex items-center gap-3 rounded-input border border-border bg-bg px-4 py-3">
          <FileText className="h-5 w-5 text-text-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm text-text">{file.name}</span>
          <button type="button" onClick={() => setFile(null)} className="rounded-full p-1 text-text-muted hover:bg-surface-raised hover:text-text" aria-label="Remove file">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-input border border-border bg-bg px-4 py-3 text-sm font-semibold text-text hover:border-text-muted"
          >
            <Upload className="h-4 w-4" aria-hidden /> Upload PDF or Word
          </button>
          <p className="my-2 text-center text-xs text-text-muted">or</p>
          <Textarea
            value={text}
            onChange={(e) => {
              if (!text && e.target.value) capture("start_upload_started", { kind: "text" })
              setText(e.target.value)
            }}
            placeholder="Paste your resume text..."
            className="min-h-[140px] bg-bg"
            aria-label="Resume text"
          />
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-card bg-removed px-4 py-3 text-sm text-text">
          {error}
        </p>
      )}
      <Button size="lg" className="mt-4 w-full sm:w-auto" disabled={!ready || busy} onClick={look}>
        {busy ? "Reading..." : "Take my measurements"}
      </Button>
      {!ready && !file && text.length > 0 && <p className="mt-2 text-xs text-text-muted">Paste the whole resume (a few more lines).</p>}
    </section>
  )
}
