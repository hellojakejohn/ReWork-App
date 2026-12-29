// Public "Is <company> hiring?" page: live facts from the employer's own job board.
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { JobRow } from "@/components/site/job-row"
import { SiteHeader } from "@/components/site/site-header"
import { AlertCard } from "@/components/site/alert-card"
import { ROLES } from "@/lib/role-pages"
import { SiteFooter } from "@/components/site/site-footer"
import { Button } from "@/components/ui/button"
import { getHiring } from "@/lib/hiring-server"
import { SIGNUP_HREF } from "@/lib/upload-first"
import { companyH1b, spellYears } from "@/lib/company-pages"
import { getCompanyIndex, getCompanyPage, type CompanyPageData } from "@/lib/company-pages-server"
import { FREE_TAILORS_PER_MONTH } from "@/lib/plans"
import { OG_DEFAULTS, SITE_URL, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ slug: string }> }

const num = (n: number) => n.toLocaleString("en-US")
const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`
const jobs = (n: number) => `${num(n)} open ${n === 1 ? "job" : "jobs"}`

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const d = await getCompanyPage(slug)
  if (!d) return { robots: { index: false } }
  const title = `Is ${d.company} hiring? ${jobs(d.open)} right now`
  const description = `${d.company} has ${jobs(d.open)} on its own job board, ${num(d.postedLast30)} posted in the last 30 days. See the newest, how long posts stay open, and check your fit free.`
  return {
    title,
    description,
    alternates: { canonical: `/companies/${d.slug}` },
    openGraph: { ...OG_DEFAULTS, title, description, url: `/companies/${d.slug}` },
    twitter: { ...TWITTER_DEFAULTS, title, description },
  }
}

/** The questions people search, answered from the numbers. Shown on the page and in the FAQ data. */
function answers(d: CompanyPageData): { q: string; a: string }[] {
  const out = [
    {
      q: `Is ${d.company} hiring right now?`,
      a: `Yes. ${d.company} has ${jobs(d.open)} on its own job board. ${num(d.postedLast30)} went up in the last 30 days, and ${num(d.closedLast30)} came down.`,
    },
    {
      q: `Does ${d.company} have remote jobs?`,
      a: d.remote > 0 ? `Yes, ${num(d.remote)} of the ${jobs(d.open)} (${pct(d.remote, d.open)}) are marked remote.` : `None of the ${jobs(d.open)} are marked remote right now.`,
    },
  ]
  if (d.medianAge !== null) {
    out.push({
      q: `How old are ${d.company}'s job posts?`,
      a: `Half have been up for more than ${num(d.medianAge)} ${d.medianAge === 1 ? "day" : "days"}. ${num(d.openOver90)} (${pct(d.openOver90, d.open)}) have been open longer than 90 days. An old post can still be real: some roles hire all year. The newest ones are the safer bet.`,
    })
  }
  const h1b = d.openUs > 0 ? companyH1b(d) : null
  if (h1b) {
    out.push({
      q: `Does ${d.company} sponsor H-1B visas?`,
      a:
        h1b.approvals > 0
          ? `It has before. USCIS approved H-1B petitions for ${num(h1b.approvals)} ${h1b.approvals === 1 ? "worker" : "workers"} under this name in ${spellYears(h1b.years)}. That is a record, not a promise: each post decides, so look for the sponsorship line near the bottom.`
          : `USCIS shows no approved H-1B petitions under this name in ${spellYears(h1b.years)}. Companies often file under a different legal name, so ask the recruiter before you rule it out.`,
    })
  }
  return out
}

export default async function CompanyPage({ params }: Params) {
  const { slug } = await params
  const d = await getCompanyPage(slug)
  if (!d) notFound()
  const index = await getCompanyIndex()
  // Only link /hiring/[slug] when that page exists (a short list of boards).
  const hasHiringPage = await getHiring().then((h) => h.some((c) => c.slug === d.slug)).catch(() => false)
  const at = index.findIndex((c) => c.slug === slug)
  // Neighbours by size, so every company page is linked from others.
  const others = index.slice(Math.max(0, at - 4), at + 5).filter((c) => c.slug !== slug)
  const faq = answers(d)
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Companies hiring", item: `${SITE_URL}/companies` },
        { "@type": "ListItem", position: 2, name: d.company, item: `${SITE_URL}/companies/${d.slug}` },
      ],
    },
  ]
  const stats = [
    { label: "Open jobs", value: num(d.open) },
    { label: "Posted, last 30 days", value: num(d.postedLast30) },
    { label: "Remote", value: pct(d.remote, d.open) },
    { label: "List pay", value: pct(d.withPay, d.open) },
  ]
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/companies" className="hover:text-text hover:underline">Companies hiring</Link> / {d.company}
        </nav>
        <h1 className="mt-4 font-serif text-4xl font-medium leading-tight tracking-tight text-text sm:text-5xl">Is {d.company} hiring?</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">
          Yes: {jobs(d.open)}, read from {d.company}&apos;s own job board and checked every morning.
        </p>
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-card bg-surface p-4">
              <dt className="text-xs text-text-muted">{s.label}</dt>
              <dd className="mt-1 font-serif text-3xl text-text">{s.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-col gap-4 rounded-card bg-inverse p-5 text-inverse-fg sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-xl font-semibold">Which {d.company} jobs fit you?</p>
            <p className="mt-1 text-sm opacity-80">Upload your resume once and ReWork ranks open jobs by how well you match. {FREE_TAILORS_PER_MONTH} free tailored resumes a month, no card.</p>
          </div>
          <Button asChild size="lg" variant="secondary" className="shrink-0">
            <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=company" : ""}`}>
              See my matches <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {(d.roles.length > 0 || d.locations.length > 1) && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {d.roles.length > 0 && (
              <section className="rounded-card bg-surface p-4">
                <h2 className="font-serif text-xl font-semibold text-text">What they&apos;re hiring for</h2>
                <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                  {d.roles.map((r) => (
                    <li key={r.slug} className="flex justify-between gap-4">
                      <Link href={`/jobs/${r.slug}`} className="truncate hover:text-text hover:underline">{r.title}</Link>
                      <span className="text-text-muted">{num(r.count)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {d.locations.length > 1 && (
              <section className="rounded-card bg-surface p-4">
                <h2 className="font-serif text-xl font-semibold text-text">Where</h2>
                <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                  {d.locations.map((l) => (
                    <li key={l.location} className="flex justify-between gap-4">
                      <span className="truncate">{l.location}</span>
                      <span className="text-text-muted">{num(l.count)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        <section className="mt-10">
          <h2 className="font-serif text-2xl font-semibold text-text">Newest {d.company} jobs</h2>
          <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
            {d.jobs.map((j) => <JobRow key={j.id} j={j} />)}
          </ul>
        </section>

        <section className="mt-10 space-y-6">
          {faq.map((f) => (
            <div key={f.q}>
              <h2 className="font-serif text-xl font-semibold text-text">{f.q}</h2>
              <p className="mt-1 text-text-secondary">{f.a}</p>
            </div>
          ))}
          <p className="text-text-secondary">
            Need a visa? <Link href="/h1b-sponsors-hiring" className="font-semibold underline underline-offset-2">See every company hiring now with an H-1B record</Link>.
          </p>
          {hasHiringPage && (
            <p className="text-text-secondary">
              Want the numbers behind it? <Link href={`/hiring/${d.slug}`} className="font-semibold underline underline-offset-2">See how new {d.company}&apos;s posts are and how many came down</Link>.
            </p>
          )}
          <p className="text-text-secondary">
            Curious which states&apos; job ads show pay? <Link href="/pay-transparency-by-state" className="font-semibold underline underline-offset-2">See pay by state</Link>.
          </p>
          <p className="text-text-secondary">
            Not sure a post is real? <Link href="/check" className="font-semibold underline underline-offset-2">Run the free ghost job and scam check</Link>.
          </p>
        </section>

        {others.length > 0 && (
          <section className="mt-10">
            <h2 className="font-serif text-2xl font-semibold text-text">Also hiring</h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {others.map((c) => (
                <li key={c.slug}>
                  <Link href={`/companies/${c.slug}`} className="flex justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm hover:border-text">
                    <span className="truncate text-text">{c.company}</span>
                    <span className="text-text-muted">{num(c.open)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <AlertCard heading={`Email me new jobs like the ones at ${d.company}`} roles={ROLES.map((r) => ({ slug: r.slug, title: r.title }))} className="mt-10" />
        <p className="mt-6 text-xs text-text-muted">
          Counted from the public job board we read for {d.company}, which may not list every opening. Tracked since{" "}
          {new Date(d.trackedSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })}, updated{" "}
          {new Date(d.updatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. ReWork is not affiliated with {d.company}.
        </p>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      </main>
      <SiteFooter />
    </div>
  )
}
