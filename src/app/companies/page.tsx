// Hub for the company pages: every employer whose board we read, with its open job count.
import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { getCompanyIndex } from "@/lib/company-pages-server"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const TITLE = "Companies hiring right now"
const DESCRIPTION = "Which companies are hiring today, counted from their own job boards every morning. Open jobs, how new the posts are, and how many are remote."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/companies" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/companies" },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION },
}

const letterOf = (name: string) => {
  const c = name.normalize("NFD").charAt(0).toUpperCase()
  return /[A-Z]/.test(c) ? c : "0-9"
}

export default async function CompaniesPage() {
  const companies = [...(await getCompanyIndex())].sort((a, b) => a.company.localeCompare(b.company, "en", { sensitivity: "base" }))
  const letters = [...new Set(companies.map((c) => letterOf(c.company)))].sort()
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/jobs" className="hover:text-text hover:underline">Browse jobs</Link> / Companies
        </nav>
        <h1 className="mt-4 font-serif text-4xl font-medium tracking-tight text-text sm:text-5xl">{TITLE}</h1>
        {companies.length === 0 ? (
          <p className="mt-10 text-text-muted">The company list is refreshing. Check back in a few minutes.</p>
        ) : (
          <>
            <p className="mt-4 text-lg text-text-secondary">
              {companies.length} companies with open jobs, counted from their own job boards every morning. Pick one to see what&apos;s new and how long its posts stay open.
            </p>
            <p className="mt-2 text-text-secondary">
              Need a visa? See the ones <Link href="/h1b-sponsors-hiring" className="font-medium text-text underline underline-offset-2">hiring now with an H-1B record</Link>.
            </p>
            <nav aria-label="Letters" className="mt-6 flex flex-wrap gap-2">
              {letters.map((l) => (
                <a key={l} href={`#c-${l}`} className="rounded-card border border-border bg-surface px-3 py-1.5 text-sm text-text hover:border-text">{l}</a>
              ))}
            </nav>
            {letters.map((l) => (
              <section key={l} id={`c-${l}`} className="mt-10 scroll-mt-24">
                <h2 className="font-serif text-2xl font-semibold text-text">{l}</h2>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {companies.filter((c) => letterOf(c.company) === l).map((c) => (
                    <li key={c.slug}>
                      <Link href={`/companies/${c.slug}`} prefetch={false} className="flex justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm hover:border-text">
                        <span className="truncate text-text">{c.company}</span>
                        <span className="text-text-muted">{c.open.toLocaleString("en-US")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
