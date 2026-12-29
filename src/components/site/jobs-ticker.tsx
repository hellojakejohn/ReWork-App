// Landing page band: the live open-jobs count and the moving dry-cleaner rack of real, newest jobs
// from the feed (src/lib/feed/public-stats.ts, drawn by jobs-rack.tsx). Server component.
import { SIGNUP_HREF } from "@/lib/upload-first"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { JobsRack } from "@/components/site/jobs-rack"
import type { JobsTicker as Ticker } from "@/lib/feed/public-stats"

const nf = new Intl.NumberFormat("en-US")

export function JobsTicker({ ticker }: { ticker: Ticker }) {
  const items = ticker.recent
  return (
    <section aria-label="Open jobs right now" className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
      <div className="flex flex-col gap-1 px-5 pb-1 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2.5 text-sm text-text-secondary">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">On the rack</span>
          <span>
            <strong className="font-semibold tabular-nums text-text">{nf.format(ticker.openJobs)}</strong> open jobs at{" "}
            <strong className="font-semibold tabular-nums text-text">{nf.format(ticker.employers)}</strong> employers, checked daily
          </span>
        </p>
        <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=ticker" : ""}`} className="inline-flex items-center gap-1 text-sm font-semibold text-accent-strong hover:underline">
          See which fit you <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {items.length > 0 && <JobsRack jobs={items} />}
      </div>
    </section>
  )
}
