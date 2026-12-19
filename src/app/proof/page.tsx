import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { Testimonials } from "@/components/site/testimonials"
import { DressForm } from "@/components/flow/shop-floor"
import { ShareExamples } from "@/components/site/share-examples"
import { getProofStats, type ProofStats } from "@/lib/proof-stats"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

// /proof: running totals of every tailor's receipt (docs/token-plan.md idea 2). Counts only:
// no user numbers, no revenue. Stats are recounted at most hourly (src/lib/proof-stats.ts).
export const dynamic = "force-dynamic"

const PROOF_DESC = "Every resume ReWork has tailored, counted: what it kept, what it added, what it left out, and what it invented (nothing)."

export const metadata: Metadata = {
  title: "Proof",
  description: PROOF_DESC,
  alternates: { canonical: "/proof" },
  openGraph: { ...OG_DEFAULTS, title: "Proof | ReWork", description: PROOF_DESC, url: "/proof" },
  twitter: { ...TWITTER_DEFAULTS, title: "Proof | ReWork", description: PROOF_DESC },
}

const fmt = (n: number) => n.toLocaleString("en-US")

async function loadStats(): Promise<ProofStats | null> {
  try {
    return await getProofStats()
  } catch (error) {
    console.error("[proof] stats failed:", error)
    return null
  }
}

function Stat({ label, value, note, tone = "text" }: { label: string; value: string; note: string; tone?: "text" | "success" | "accent" }) {
  const color = tone === "success" ? "text-success" : tone === "accent" ? "text-accent-strong" : "text-text"
  return (
    <div className="rounded-card border border-dashed border-text/20 bg-surface p-6">
      <dt className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">{label}</dt>
      <dd className={`mt-1 font-serif text-4xl font-semibold tabular-nums ${color}`}>{value}</dd>
      <p className="mt-2 text-sm leading-relaxed">{note}</p>
    </div>
  )
}

export default async function ProofPage() {
  const stats = await loadStats()

  return (
    <div className="min-h-screen bg-bg text-text-secondary">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="inline-flex items-center gap-2 rounded-md border border-[#2b2a25]/25 bg-[#f3ead0] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1d1b16]">
              <span aria-hidden className="h-2 w-2 rounded-full border border-[#6b3b1f] bg-bg" />
              The receipts, added up
            </p>
            <h1 className="mt-4 font-serif text-4xl font-medium tracking-tight text-text sm:text-5xl">Invented: 0</h1>
          </div>
          <DressForm className="hidden h-28 w-20 shrink-0 text-text-secondary sm:block" />
        </div>
        <p className="mt-4 max-w-2xl leading-relaxed">
          Every resume ReWork tailors comes with a receipt: what it kept, what it added, and what it left out because your resume
          doesn&apos;t back it up. These are the receipts added together.
        </p>

        {stats ? (
          <>
            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              <Stat label="Resumes tailored" value={fmt(stats.tailors)} note="Every tailor run, re-tailors included." />
              <Stat
                label="Invented"
                value="0"
                tone="success"
                note="Always zero. Anything your resume doesn't support is taken out before you see the result."
              />
              <Stat label="Improvements kept" value={fmt(stats.kept)} note="Rewritten bullets people kept in their tailored resume." />
              <Stat label="Job keywords added" value={fmt(stats.keywordsAdded)} note="Words from the job post that the resume now covers, from experience it already had." />
              <Stat
                label="Claims left out"
                value={fmt(stats.leftOut)}
                tone="accent"
                note="Numbers and claims the AI tried to add that weren't in the resume. We asked the person instead."
              />
              {stats.match && (
                <Stat
                  label="Average job match"
                  value={`${stats.match.before}% → ${stats.match.after}%`}
                  note="Share of the job's keywords the resume covers, before and after tailoring."
                />
              )}
            </dl>
            <p className="mt-6 text-sm">Updated hourly. Counts come from saved results; a deleted account&apos;s results stop counting, except in the tailor total.</p>
          </>
        ) : (
          <p className="mt-8 rounded-card bg-surface p-6">The numbers didn&apos;t load just now. Try again in a minute.</p>
        )}

        <Testimonials className="mt-12" heading="In their words" />

        <ShareExamples className="mt-12" />

        <Link
          href="/dashboard"
          className="mt-10 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
        >
          Tailor my resume, free
        </Link>
        <p className="mt-3 text-sm">
          Want to see yours first?{" "}
          <Link href="/fit" className="font-semibold text-accent-strong underline underline-offset-4 hover:text-text">
            Take a free fit check, no sign-up
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
