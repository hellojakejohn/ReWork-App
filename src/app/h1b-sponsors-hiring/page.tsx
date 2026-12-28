// Companies with open US jobs today and approved H-1B petitions on record: our live job boards
// joined to USCIS's H-1B Employer Data Hub (src/lib/visa/h1b.ts).
import type { Metadata } from "next"
import Link from "next/link"
import { InfoPage, Section, Src, VisaCta, type Faq } from "@/components/site/info-page"
import { MIN_SPONSOR_APPROVALS, sponsorsHiring, spellYears } from "@/lib/company-pages"
import { getCompanyIndex } from "@/lib/company-pages-server"
import { h1bRecord } from "@/lib/visa/h1b"
import { AlertCard } from "@/components/site/alert-card"
import { ROLES } from "@/lib/role-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const HUB = "https://www.uscis.gov/tools/reports-and-studies/h-1b-employer-data-hub"
const TITLE = "Companies hiring now that have sponsored H-1B visas"
const DESCRIPTION = "Employers with open US jobs today and approved H-1B petitions on record with USCIS. Open jobs are counted from each company's own job board every morning. Free, no sign-up."
const YEARS = spellYears(h1bRecord("any")?.years ?? "")

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/h1b-sponsors-hiring" },
  openGraph: { ...OG_DEFAULTS, title: `${TITLE} | ReWork`, description: DESCRIPTION, url: "/h1b-sponsors-hiring" },
  twitter: { ...TWITTER_DEFAULTS, title: `${TITLE} | ReWork`, description: DESCRIPTION },
}

const FAQS: Faq[] = [
  { q: "Will these companies sponsor me?", a: "Not for every job. The list shows where H-1B petitions have been approved before and jobs are open now. Sponsorship is decided role by role, so read the post and ask the recruiter early." },
  { q: "What does the H-1B number mean?", a: `Workers with an approved H-1B petition filed by that employer in ${YEARS}, new and continuing, from USCIS's H-1B Employer Data Hub. Someone approved twice, say for a transfer and then an extension, counts twice.` },
  { q: "Why is a company I know missing?", a: "Three common reasons: we don't read its job board yet, it files under a legal name we haven't matched, or its name is shared with other employers and we can't tell the filings apart. Missing here doesn't mean it won't sponsor." },
  { q: "How often is this updated?", a: "Open job counts update every morning. USCIS publishes the H-1B counts by fiscal year, so those change rarely." },
]

export default async function H1bSponsorsHiring() {
  const list = sponsorsHiring(await getCompanyIndex())
  const jobs = list.reduce((n, c) => n + c.openUs, 0)
  return (
    <InfoPage
      eyebrow="For job seekers who will need a visa"
      title={TITLE}
      intro={
        list.length > 0
          ? `${list.length} companies have ${jobs.toLocaleString("en-US")} open US jobs today and at least ${MIN_SPONSOR_APPROVALS} approved H-1B workers on record. Most lists of sponsors never check who is hiring. This one does, every morning.`
          : DESCRIPTION
      }
      faqs={FAQS}
      note="H-1B counts come from the USCIS H-1B Employer Data Hub and are matched to job boards by company name, so a count can be low when a company files under several names. Past approvals don't guarantee sponsorship. This is not immigration advice."
    >
      <Section title="The list">
        {list.length === 0 ? (
          <p>The list is refreshing. Check back in a few minutes.</p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="text-text">
                <tr className="border-b border-border">
                  <th scope="col" className="p-3 font-semibold">Company</th>
                  <th scope="col" className="p-3 text-right font-semibold">Open US jobs</th>
                  <th scope="col" className="p-3 text-right font-semibold">H-1B approvals</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((c) => (
                  <tr key={c.slug}>
                    <td className="p-3">
                      <Link href={`/companies/${c.slug}`} prefetch={false} className="font-medium text-text hover:underline">{c.company}</Link>
                    </td>
                    <td className="p-3 text-right tabular-nums">{c.openUs.toLocaleString("en-US")}</td>
                    <td className="p-3 text-right tabular-nums">{c.approvals.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-sm">
          Approvals are for {YEARS}, from the <Src href={HUB}>USCIS H-1B Employer Data Hub</Src>. Want it as a spreadsheet? <a href="/h1b-sponsors-hiring/list.csv" className="text-text underline underline-offset-4">Get the CSV</a>. Free to share with a link back.
        </p>
      </Section>
      <Section title="How to use it">
        <ul className="list-disc space-y-2 pl-5">
          <li>Open a company, find a role that fits, and read the end of the post. &ldquo;Unable to sponsor&rdquo; there outweighs any record.</li>
          <li>Ask about sponsorship in the first recruiter call. It is a normal question and saves both sides weeks.</li>
          <li>On OPT? Check <Link href="/opt-unemployment-days" className="text-text underline underline-offset-4">how your unemployment days are counted</Link> before you plan the search.</li>
        </ul>
      </Section>
      <AlertCard heading="Get new jobs from employers like these by email" roles={ROLES.map((r) => ({ slug: r.slug, title: r.title }))} className="mb-4" />
      <VisaCta />
    </InfoPage>
  )
}
