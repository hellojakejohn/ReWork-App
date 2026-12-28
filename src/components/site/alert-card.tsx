"use client"

// "Email me new jobs" on the public job pages and under a /fit result. No account: an email, then a
// confirm link. Role page: criteria are fixed (role + place). /fit: the person picks a role.
// Copy and rules: src/lib/alerts-shared.ts. Posts to /api/alerts.
import { useId, useState } from "react"
import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ALERT_DONE, ALERT_FINE_PRINT, ALERT_SAVED_NOT_SENT } from "@/lib/alerts-shared"

export function AlertCard({
  role,
  place = "",
  label,
  roles,
  from = "page",
  heading,
  className = "",
}: {
  /** Fixed role slug (job pages). Leave out with `roles` to let the person pick (/fit). */
  role?: string
  place?: string
  /** "Registered Nurse jobs in Minnesota" */
  label?: string
  roles?: { slug: string; title: string }[]
  from?: "page" | "fit"
  /** Replaces the default heading (picker mode on pages that are not about one role). */
  heading?: string
  className?: string
}) {
  const id = useId()
  const [pick, setPick] = useState(roles?.[0]?.slug ?? "")
  const [email, setEmail] = useState("")
  const [website, setWebsite] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState<null | "sent" | "notSent">(null)
  const slug = role ?? pick

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, role: slug, place, from, website }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "That didn't work. Please try again.")
        return
      }
      setDone(data.emailed === false ? "notSent" : "sent")
    } catch {
      setError("Couldn't reach ReWork. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className={`rounded-card border border-border bg-surface p-5 ${className}`} aria-label="Job alerts by email">
      {done ? (
        <p className="text-sm text-text" role="status">
          {done === "notSent" ? ALERT_SAVED_NOT_SENT : ALERT_DONE}
        </p>
      ) : (
        <form onSubmit={(e) => void send(e)} className="relative">
          <label htmlFor={`${id}-email`} className="flex items-start gap-2 font-serif text-lg font-semibold text-text">
            <Bell className="mt-1 h-4 w-4 shrink-0 text-text-muted" aria-hidden />
            {heading ?? (label ? `Email me new ${label}` : "Email me new jobs like this")}
          </label>
          {roles && (
            <select
              aria-label="Which kind of job"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="mt-3 w-full rounded-card border border-border bg-bg px-3 py-2.5 text-sm text-text sm:max-w-xs"
            >
              {roles.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.title}
                </option>
              ))}
            </select>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              id={`${id}-email`}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-bg sm:max-w-xs"
            />
            {/* Honeypot: off screen and out of the tab order. People never see it. */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" />
            <Button type="submit" variant="primary" disabled={busy || !email.trim() || !slug} loading={busy} className="shrink-0">
              Email me new jobs
            </Button>
          </div>
          <p className="mt-2 text-xs text-text-muted">{ALERT_FINE_PRINT}</p>
          {error && (
            <p className="mt-2 text-sm text-accent-strong" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </aside>
  )
}
