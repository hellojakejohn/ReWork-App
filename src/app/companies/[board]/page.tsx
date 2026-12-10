// Public "Is <company> hiring?" page: live facts from the employer's own job board.
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, ExternalLink } from "lucide-react"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { Button } from "@/components/ui/button"
import { getCompanyPage } from "@/lib/company-pages-server"
import { FREE_TAILORS_PER_MONTH } from "@/lib/plans"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ board: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { board } = await params
  const data = await getCompanyPage(board)
  if (!data) return { robots: { index: false } }
  const title = `Is ${data.company} hiring? ${data.open.toLocaleString("en-US")} open jobs right now`
  const description = `${data.company} has ${data.open.toLocaleString("en-US")} open jobs on its own job board today, ${data.closedLast30.toLocaleString("en-US")} closed in the last 30 days. Updated every morning. Free fit check for any of them.`
  return {
    title,
    description,
    alternates: { canonical: `/companies/${board}` },
    openGraph: { ...OG_DEFAULTS, title, description, url: `/companies/${board}` },
    twitter: { ...TWITTER_DEFAULTS, title, description },
  }
}

function ago(iso: string | null): string {
  if (!iso) return ""
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))
  if (days === 0) return "today"
  if (days === 1) return "yesterday"
  if (days < 60) return `${days} days ago`
  return `about ${Math.round(days / 30)} months ago`
}

export default async function CompanyPage({ params }: Params) {
  const { board } = await params
  const d = await getCompanyPage(board)
  if (!d) notFound()
  const remotePct = Math.round((d.remote / d.open) * 100)
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `Is ${d.company} hiring?`,
        acceptedAnswer: { "@type": "Answer", text: `Yes. ${d.company} has ${d.open} open jobs on its own job board right now, and ${d.closedLast30} closed in the last 30 days.` },
      },
    ],
  }
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/jobs" className="hover:text-text hover:underline">Jobs</Link> / {d.company}
        </nav>
        <h1 className="mt-4 font-serif text-4xl font-medium leading-tight tracking-tight text-text sm:text-5xl">Is {d.company} hiring?</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">
          Yes: {d.open.toLocaleString("en-US")} open jobs on {d.company}&apos;s own job board today, checked every morning. We have tracked this board since{" "}
          {new Date(d.firstSeenAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}.
        </p>
        <dl className="mt-8 grid grid-cols-3 gap-3">
          <div className="rounded-card bg-surface p-4">
            <dt className="text-xs text-text-muted">Open jobs</dt>
            <dd className="mt-1 font-serif text-3xl text-text">{d.open.toLocaleString("en-US")}</dd>
          </div>
          <div className="rounded-card bg-surface p-4">
            <dt className="text-xs text-text-muted">Remote</dt>
            <dd className="mt-1 font-serif text-3xl text-text">{remotePct}%</dd>
          </div>
          <div className="rounded-card bg-surface p-4">
            <dt className="text-xs text-text-muted">Closed, last 30 days</dt>
            <dd className="mt-1 font-serif text-3xl text-text">{d.closedLast30.toLocaleString("en-US")}</dd>
          </div>
        </dl>

        <h2 className="mt-12 font-serif text-2xl font-semibold text-text">Newest openings</h2>
        <ul className="mt-4 divide-y divide-border rounded-card bg-surface">
          {d.jobs.map((j) => (
            <li key={j.url} className="flex items-start justify-between gap-4 p-4">
              <div>
                <p className="font-semibold text-text">{j.title}</p>
                <p className="mt-0.5 text-sm text-text-muted">
                  {j.remote ? "Remote" : j.location || "Location not listed"}
                  {j.payLabel ? ` · ${j.payLabel}` : ""} · first seen {ago(j.firstSeenAt)}
                </p>
              </div>
              <a href={j.url} target="_blank" rel="noopener noreferrer nofollow" className="flex shrink-0 items-center gap-1 text-sm font-semibold text-text underline underline-offset-2">
                Employer page <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col gap-4 rounded-card bg-inverse p-6 text-inverse-fg sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-2xl font-semibold">See which {d.company} jobs fit you.</p>
            <p className="mt-1 text-sm opacity-80">Upload your resume, get matches ranked by real fit, then a tailored resume for each. {FREE_TAILORS_PER_MONTH} free a month, no card.</p>
          </div>
          <Button asChild size="lg" variant="secondary" className="shrink-0">
            <Link href={`/auth/signin?callbackUrl=%2Fdashboard&ref=company`}>
              See my matches <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <p className="mt-4 text-sm text-text-secondary">
          Not sure a posting is real? <Link href="/check" className="font-semibold underline underline-offset-2">Run the free ghost job and scam check</Link>.
        </p>
        <p className="mt-6 text-xs text-text-muted">Counts come from the employer&apos;s own job board and update every morning. Not affiliated with {d.company}.</p>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      </main>
      <SiteFooter />
    </div>
  )
}
