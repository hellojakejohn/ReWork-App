import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { JobsBrowser } from "@/components/site/jobs-browser"
import { getRoleCountryIndex, getRoleIndex } from "@/lib/role-pages-server"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const DESCRIPTION = "Open jobs by role, straight from employers' own job boards and updated every morning: how many, typical pay, remote share and who's hiring."

export const metadata: Metadata = {
  title: "Browse jobs",
  description: DESCRIPTION,
  alternates: { canonical: "/jobs" },
  openGraph: { ...OG_DEFAULTS, title: "Browse jobs | ReWork", description: DESCRIPTION, url: "/jobs" },
  twitter: { ...TWITTER_DEFAULTS, title: "Browse jobs | ReWork", description: DESCRIPTION },
}

export default async function JobsIndex({ searchParams }: { searchParams?: Promise<{ q?: string }> | { q?: string } }) {
  const q = ((await searchParams)?.q ?? "").slice(0, 60)
  const roles = await getRoleIndex()
  const byCountry = await getRoleCountryIndex().catch(() => [])
  const countries = [...new Set(byCountry.map((x) => x.country))]
    .map((slug) => ({ slug, name: byCountry.find((x) => x.country === slug)!.name, entries: byCountry.filter((x) => x.country === slug).sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.entries.reduce((n, e) => n + e.count, 0) - a.entries.reduce((n, e) => n + e.count, 0))
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-text sm:text-5xl">Browse jobs</h1>
        <p className="mt-4 text-lg text-text-secondary">{DESCRIPTION}</p>
        <p className="mt-2 text-text-secondary">
          Have a company in mind? <Link href="/companies" className="font-medium text-text underline underline-offset-2">See which companies are hiring</Link>.
        </p>
        {roles.length === 0 ? (
          <p className="mt-10 text-text-muted">The job list is refreshing. Check back in a few minutes.</p>
        ) : (
          <div className="mt-8">
            <JobsBrowser
              roles={roles}
              countries={countries.map((c) => ({ slug: c.slug, name: c.name, entries: c.entries.map((e) => ({ role: e.role, roleTitle: e.roleTitle, count: e.count })) }))}
              initialQuery={q}
            />
          </div>
        )}
        {countries.length > 0 && (
          <details className="group mt-10 rounded-card border border-border bg-surface p-4 sm:p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-serif text-xl font-semibold text-text [&::-webkit-details-marker]:hidden">
              <span>
                Jobs open to people outside the US
                <span className="ml-2 font-sans text-sm font-normal text-text-muted">{countries.length} countries</span>
              </span>
              <span aria-hidden className="text-text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-text-secondary">Roles from the same employer boards that name your country, plus remote ones open to your region or the whole world.</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {countries.map((c) => (
                <div key={c.slug}>
                  <h3 className="font-semibold text-text">{c.name}</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {c.entries.slice(0, 5).map((e) => (
                      <li key={e.role}>
                        <Link href={`/jobs/${e.role}/${c.slug}`} className="flex justify-between gap-4 text-text-secondary hover:text-text hover:underline">
                          <span>{e.roleTitle}</span>
                          <span className="text-text-muted">{e.count}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
