"use client"

// Result card -> Apply: open the real application (the person attaches the tailored resume and
// copies in the letter and answers; the extension that fills it comes after launch). The person
// submits it themselves; then one tap moves the job to Applied in the tracker.
import { useState } from "react"
import { toast } from "sonner"
import { Check, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { startApply, updateTracked, type ApplicationDetailDTO } from "./api"
import { TRACKER_COLUMNS, columnOf } from "@/lib/tracker"

export function ApplyBox({ application }: { application: ApplicationDetailDTO }) {
  const [started, setStarted] = useState(false)
  const [applied, setApplied] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)
  if (!application.jobUrl) return null

  const open = () => {
    // Open first, inside the click, so the browser doesn't block the new tab.
    window.open(application.jobUrl!, "_blank", "noopener")
    setStarted(true)
    void startApply(application.id).then((r) => !r.ok && toast.error(r.error))
  }

  const markApplied = async () => {
    setMarking(true)
    const r = await updateTracked(application.id, { column: "applied", forwardOnly: true })
    setMarking(false)
    if (!r.ok) return toast.error(r.error)
    const column = columnOf(r.application.status)
    setApplied(column === "applied" ? "Applied" : (TRACKER_COLUMNS.find((c) => c.id === column)?.label ?? "Applied"))
    toast.success(column === "applied" ? "Marked as applied. We'll remind you to follow up in a week." : "Already further along in your tracker, so we left it there.")
  }

  return (
    <div className="space-y-2 rounded-card border border-border p-3">
      <Button variant="inverse" className="w-full" onClick={open}>
        Apply at {application.company || "the company"} <ExternalLink className="h-3.5 w-3.5" />
      </Button>
      {started && (
        <div className="space-y-2 text-xs text-text-muted">
          <p>
            On the application form, attach this resume (Download above) and copy in your cover letter and answers from the tabs here.
            Check it, then submit it yourself.
          </p>
          {applied ? (
            <p className="flex items-center gap-1.5 font-semibold text-text">
              <Check className="h-3.5 w-3.5 text-success" /> In your tracker as {applied}
            </p>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => void markApplied()} loading={marking}>
              <Check className="h-3.5 w-3.5" /> I submitted it
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
