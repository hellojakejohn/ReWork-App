// "Is <company> really hiring right now?" from ReWork's own job table. Facts and dates only.
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { AlertCard } from "@/components/site/alert-card"
import { Button } from "@/components/ui/button"
import { ROLES } from "@/lib/role-pages"
import { getHiring } from "@/lib/hiring-server"
import { answerLine, dayWord, faqFor, jobsWord, longDate, num, pct, turnoverLine } from "@/lib/hiring-pages"
import { OG_DEFAULTS, SITE_URL, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const c = (await getHiring()).find((x) => x.slug === slug)
  if (!c) return { robots: { index: false } }
  // Different angle from /companies/[slug] ("Is X hiring?") so the two pages do not compete for one query.
  const title = `${c.company} job post age: how long ${num(c.over90)} of ${num(c.open)} open posts have been up`
  const description = answerLine(c)
  return {
    title,
    description,
    alternates: { canonical: `/hiring/${c.slug}` },
    openGraph: { ...OG_DEFAULTS, title, description, url: `/hiring/${c.slug}` },
    twitter: { ...TWITTER_DEFAULTS, title, description },
  }
}

export default async function HiringCompany({ params }: Params) {
  const { slug } = await params
  const all = await getHiring()
  const c = all.find((x) => x.slug === slug)
  if (!c) notFound()
  const faq = faqFor(c)
  const others = all.filter((x) => x.slug !== slug)
  const stats = [
    { label: "Open jobs", value: num(c.open) },
    { label: "Posted in last 30 days", value: num(c.posted30) },
    { label: "Median post age", value: dayWord(c.medianAge ?? 0) },
    { label: "Up over 90 days", value: pct(c.over90, c.open) },
  ]
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Who's really hiring", item: `${SITE_URL}/hiring` },
        { "@type": "ListItem", position: 2, name: c.company, item: `${SITE_URL}/hiring/${c.slug}` },
      ],
    },
  ]
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/hiring" className="hover:text-text hover:underline">Who&apos;s really hiring</Link> / {c.company}
        </nav>
        <h1 className="mt-4 font-serif text-4xl font-medium leading-tight tracking-tight text-text sm:text-5xl">Is {c.company} really hiring?</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">{answerLine(c)}</p>
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-card bg-surface p-4">
              <dt className="text-xs text-text-muted">{s.label}</dt>
              <dd className="mt-1 font-serif text-2xl text-text">{s.value}</dd>
            </div>
          ))}
        </dl>
        <section className="mt-8 space-y-2 text-text-secondary">
          <h2 className="font-serif text-2xl font-medium text-text">Posts coming down</h2>
          <p>{turnoverLine(c)}</p>
          <p className="text-sm text-text-muted">
            ReWork has read this board since {longDate(c.trackedSince)}.{" "}
            <Link href="/hiring/how-we-count" className="underline underline-offset-2">How we count</Link>
          </p>
        </section>
        <div className="mt-8 flex flex-wrap gap-2">
          <Button asChild><Link href={`/companies/${c.slug}`}>See the open {c.company} jobs</Link></Button>
          <Button asChild variant="secondary"><Link href="/fit">Check your fit, free</Link></Button>
          <Button asChild variant="secondary"><Link href="/check">Check one job post</Link></Button>
        </div>
        <section className="mt-10 space-y-6">
          {faq.map((f) => (
            <div key={f.q}>
              <h2 className="font-serif text-xl font-semibold text-text">{f.q}</h2>
              <p className="mt-1 text-text-secondary">{f.a}</p>
            </div>
          ))}
        </section>
        <AlertCard heading={`Email me new jobs like the ones at ${c.company}`} roles={ROLES.map((r) => ({ slug: r.slug, title: r.title }))} className="mt-10" />
        {others.length > 0 && (
          <section className="mt-10">
            <h2 className="font-serif text-2xl font-medium text-text">Other employers</h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/hiring/${o.slug}`} className="flex justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm hover:border-text">
                    <span className="truncate text-text">{o.company}</span>
                    <span className="text-text-muted">{num(o.open)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="mt-8 text-xs text-text-muted">
          Counted from {c.company}&apos;s own public job board, last read {longDate(c.checkedAt)}. It may not list every opening. ReWork is not affiliated with {c.company}.
        </p>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      </main>
      <SiteFooter />
    </div>
  )
}
