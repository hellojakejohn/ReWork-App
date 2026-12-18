import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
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

export default async function JobsIndex() {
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
        {roles.length === 0 ? (
          <p className="mt-10 text-text-muted">The job list is refreshing. Check back in a few minutes.</p>
        ) : (
          <ul className="mt-10 grid gap-3 sm:grid-cols-2">
            {roles.map((r) => (
              <li key={r.slug}>
                <Link href={`/jobs/${r.slug}`} className="flex items-center justify-between rounded-card border border-border bg-surface p-4 hover:border-text">
                  <span className="font-semibold text-text">{r.title}</span>
                  <span className="text-sm text-text-muted">{r.count.toLocaleString("en-US")} open</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {countries.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-3xl font-medium tracking-tight text-text">Jobs open to people outside the US</h2>
            <p className="mt-2 text-text-secondary">Roles from the same employer boards that name your country, plus remote ones open to your region or the whole world.</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {countries.map((c) => (
                <div key={c.slug}>
                  <h3 className="font-semibold text-text">{c.name}</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {c.entries.slice(0, 8).map((e) => (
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
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
