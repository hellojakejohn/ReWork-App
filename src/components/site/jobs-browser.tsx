"use client"
// Search + country filter for the /jobs hub. All data comes from the server page; filtering is in the browser.
import Link from "next/link"
import { useMemo, useState } from "react"
import { Search } from "lucide-react"

export interface BrowserRole { slug: string; title: string; count: number }
export interface BrowserCountry { slug: string; name: string; entries: { role: string; roleTitle: string; count: number }[] }

export function JobsBrowser({ roles, countries, initialQuery = "" }: { roles: BrowserRole[]; countries: BrowserCountry[]; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery)
  const [country, setCountry] = useState("")
  const [showAll, setShowAll] = useState(false)
  const query = q.trim().toLowerCase()
  const picked = countries.find((c) => c.slug === country)

  const matches = useMemo(() => {
    if (picked) {
      return picked.entries
        .filter((e) => !query || e.roleTitle.toLowerCase().includes(query))
        .map((e) => ({ key: e.role, title: e.roleTitle, count: e.count, href: `/jobs/${e.role}/${picked.slug}` }))
    }
    return roles.filter((r) => !query || r.title.toLowerCase().includes(query)).map((r) => ({ key: r.slug, title: r.title, count: r.count, href: `/jobs/${r.slug}` }))
  }, [roles, picked, query])

  const visible = showAll || query || picked ? matches : matches.slice(0, 12)

  return (
    <div>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search roles</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search roles, like nurse or product manager"
            className="w-full rounded-card border border-border bg-surface py-3 pl-10 pr-3 text-text placeholder:text-text-faint focus:border-text focus:outline-none"
          />
        </label>
        <label className="sm:w-56">
          <span className="sr-only">Country</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className="w-full rounded-card border border-border bg-surface px-3 py-3 text-text focus:border-text focus:outline-none">
            <option value="">United States + remote</option>
            {countries.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
      </form>

      {matches.length === 0 ? (
        <p className="mt-6 text-text-muted">No roles match that yet. Try a shorter word{picked ? ` or another country` : ""}.</p>
      ) : (
        <>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {visible.map((r) => (
              <li key={r.key}>
                <Link href={r.href} className="flex items-center justify-between rounded-card border border-border bg-surface p-4 hover:border-text">
                  <span className="font-semibold text-text">{r.title}</span>
                  <span className="text-sm text-text-muted">{r.count.toLocaleString("en-US")} open</span>
                </Link>
              </li>
            ))}
          </ul>
          {!showAll && !query && !picked && matches.length > visible.length && (
            <button type="button" onClick={() => setShowAll(true)} className="mt-4 text-sm font-medium text-text underline underline-offset-4">
              Show all {matches.length} roles
            </button>
          )}
        </>
      )}
    </div>
  )
}
