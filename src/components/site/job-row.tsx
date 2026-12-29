// One job row on the public job pages. Server component.
import Link from "next/link"
import { ExternalLink, Ruler } from "lucide-react"
import type { RoleJob } from "@/lib/role-pages"

const asDate = (d: Date | string | null) => (d ? new Date(d) : null)

function ago(d: Date | null): string {
  if (!d) return ""
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000))
  if (days === 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 60) return `${days} days ago`
  return `about ${Math.round(days / 30)} months ago`
}

export function JobRow({ j }: { j: RoleJob }) {
  return (
    <li className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-text">{j.title}</p>
        <p className="text-sm text-text-muted">
          {[j.company, j.remote && !/remote/i.test(j.location) ? `${j.location}, Remote` : j.location, j.payLabel].filter(Boolean).join(" · ")}
        </p>
        <p className="text-xs text-text-faint">Posted {ago(asDate(j.postedAt) ?? asDate(j.firstSeenAt))}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1">
        <Link href={`/fit?job=${encodeURIComponent(j.id)}`} rel="nofollow" className="inline-flex items-center gap-1.5 rounded-full bg-inverse px-3.5 py-1.5 text-sm font-semibold text-inverse-fg hover:opacity-90">
          <Ruler className="h-3.5 w-3.5" /> Check my fit
        </Link>
        <a href={j.url} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 text-sm font-medium text-accent-strong hover:underline">
          View on their site <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </li>
  )
}
