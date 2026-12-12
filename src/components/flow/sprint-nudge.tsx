"use client"

// A quiet nudge on the Result card for free users after a strong match: the $9 Sprint pass
// is the cheap way to apply to a batch of jobs. Shown once per result, tracked as
// `upgrade_nudge` (shown, click) so we can see whether this moment converts.
import { useEffect } from "react"
import { Zap } from "lucide-react"
import { PRICING } from "@/lib/plans"
import { reportNudge } from "@/lib/upgrade-nudge"

export const STRONG_MATCH = 70

export function SprintNudge({ applicationId, score, onUpgrade }: { applicationId: string; score: number; onUpgrade: (reason?: string) => void }) {
  useEffect(() => {
    const key = `rw_nudge_${applicationId}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, "1")
    } catch {
      // private mode: show it, count it
    }
    reportNudge("result_strong_match", "shown")
  }, [applicationId])
  return (
    <div className="flex items-start gap-3 rounded-card border border-border bg-surface p-3 text-sm">
      <Zap className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent-strong" aria-hidden />
      <p className="text-text-secondary">
        <span className="font-semibold text-text">{score}% match. Worth applying to more like it.</span> 2 weeks of Pro is {PRICING.sprint.amount}, once, nothing to cancel.{" "}
        <button
          type="button"
          className="font-semibold text-text underline underline-offset-2"
          onClick={() => {
            reportNudge("result_strong_match", "click")
            onUpgrade("Two weeks of Pro for a batch of applications. Pay once, it never renews.")
          }}
        >
          See the Sprint
        </button>
      </p>
    </div>
  )
}
