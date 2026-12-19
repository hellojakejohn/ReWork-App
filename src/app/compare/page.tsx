import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { PRICING } from "@/lib/plans"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

// /compare: ReWork next to the three kinds of tool people use today. Categories, not named
// competitors, so nothing here goes stale when someone changes a price.
const TITLE = "ReWork vs resume builders, ATS scanners and job trackers"
const DESCRIPTION =
  "Resume builders, ATS scanners and job trackers each started with one job, and some now bundle more. Here is what ReWork does differently: every claim fact-checked against your real resume, one fit % you can trust, and passes that never renew."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/compare" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/compare" },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION },
}

const ROWS: { what: string; builder: string; scanner: string; tracker: string; rework: string }[] = [
  { what: "Finds jobs that fit your resume", builder: "Some now do", scanner: "Rarely", tracker: "Sometimes a saved list", rework: "Yes, ranked by one fit %" },
  { what: "Tailors to each job", builder: "Mostly generic bullets", scanner: "Tells you what is missing", tracker: "Sometimes", rework: "Yes, in the job's words, never past your real experience" },
  { what: "Checks every claim against your real resume", builder: "Rarely, and it rarely says so", scanner: "No", tracker: "No", rework: "Yes, and shows what it left out" },
  { what: "Fit score you can trust", builder: "Often a keyword count", scanner: "Keyword match", tracker: "Varies", rework: "One % for title, level and skills" },
  { what: "Tracks applications", builder: "Some now do", scanner: "No", tracker: "Yes", rework: "Yes, built in" },
  { what: "Fits non-tech jobs and non-US places", builder: "Varies", scanner: "Tech-heavy", tracker: "Varies", rework: "Yes, tested per field and country" },
  { what: "Billing", builder: "Usually auto-renews", scanner: "Usually auto-renews", tracker: "Usually auto-renews", rework: `Passes never renew (${PRICING.sprint.amount} for 2 weeks, ${PRICING.pass.amount} for 3 months)` },
]

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <h1 className="max-w-3xl font-serif text-4xl font-medium leading-tight tracking-tight sm:text-5xl">{TITLE}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-text-secondary">{DESCRIPTION}</p>
        <div className="mt-10 overflow-x-auto rounded-card bg-surface">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th className="p-4 font-semibold">&nbsp;</th>
                <th className="p-4 font-semibold">Resume builders</th>
                <th className="p-4 font-semibold">ATS scanners</th>
                <th className="p-4 font-semibold">Job trackers</th>
                <th className="p-4 font-semibold text-text">ReWork</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.what} className="border-b border-border last:border-0 align-top">
                  <th scope="row" className="p-4 font-semibold text-text">{r.what}</th>
                  <td className="p-4 text-text-secondary">{r.builder}</td>
                  <td className="p-4 text-text-secondary">{r.scanner}</td>
                  <td className="p-4 text-text-secondary">{r.tracker}</td>
                  <td className="p-4 font-semibold text-text">{r.rework}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-text-muted">General patterns across tools in each category, not claims about any one product.</p>
        <section className="mt-12 max-w-3xl space-y-4">
          <h2 className="font-serif text-2xl font-semibold">What about ATS?</h2>
          <p className="leading-relaxed text-text-secondary">
            ReWork exports single-column PDF and Word files with real, selectable text and no tables, text boxes or images, which is what application systems read best. We don&apos;t show an &quot;ATS score&quot;, because nobody outside an employer&apos;s own system can promise one. You get a fit % against the actual job instead.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/fit" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg">Check my fit, free</Link>
            <Link href="/proof" className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold text-text">See the proof</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
