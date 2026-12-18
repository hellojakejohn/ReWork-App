// The full, paginated job list for a role (and optionally one employer). Plain links, so every page is crawlable.
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { JobRow } from "@/components/site/job-row"
import type { RoleJobList } from "@/lib/role-pages-server"

export function RoleJobsList({ roleTitle, basePath, where, list }: { roleTitle: string; basePath: string; where: string; list: RoleJobList }) {
  const q = (page: number) => {
    const p = new URLSearchParams()
    if (list.employer) p.set("employer", list.employer)
    else p.set("all", "1")
    if (page > 1) p.set("page", String(page))
    return `${basePath}?${p.toString()}`
  }
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/jobs" className="hover:text-text hover:underline">Jobs</Link> / <Link href={basePath} className="hover:text-text hover:underline">{roleTitle}{where}</Link> / All
        </nav>
        <h1 className="mt-4 font-serif text-3xl font-medium leading-tight tracking-tight text-text sm:text-4xl">
          {list.employer ? `${roleTitle} jobs at ${list.employer}` : `All ${roleTitle} jobs${where}`}
        </h1>
        <p className="mt-3 text-text-secondary">
          {list.total.toLocaleString("en-US")} open, newest first. Page {list.page} of {list.pages}.
        </p>
        <ul className="mt-6 divide-y divide-border rounded-card border border-border bg-surface">
          {list.jobs.map((j) => <JobRow key={j.url} j={j} />)}
        </ul>
        <nav className="mt-6 flex items-center justify-between text-sm font-medium" aria-label="Pages">
          {list.page > 1 ? <Link href={q(list.page - 1)} rel="prev" className="underline">Previous</Link> : <span />}
          {list.page < list.pages ? <Link href={q(list.page + 1)} rel="next" className="underline">Next</Link> : <span />}
        </nav>
        <p className="mt-8 text-sm text-text-muted">
          <Link href={basePath} className="underline">Back to {roleTitle}{where}</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
