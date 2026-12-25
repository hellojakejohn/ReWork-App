// Ghost job statistics from live data: how long the job posts that are up right now have been up.
import type { Metadata } from "next"
import Link from "next/link"
import { InfoPage, Section, type Faq } from "@/components/site/info-page"
import { Button } from "@/components/ui/button"
import { getPostAge, MIN_RANKED_POSTS, percent, type PostAge, type RankedCompany } from "@/lib/post-age"
import { OG_DEFAULTS, SITE_URL, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const PATH = "/ghost-jobs"
const CARD = { url: "/api/og/ghost-jobs", width: 1200, height: 630, alt: "How old are live job posts? Data from employers' own job boards" }
const TITLE = "Ghost job statistics: how old are live job posts?"

export async function generateMetadata(): Promise<Metadata> {
  const d = await getPostAge()
  const description = d
    ? `${percent(d.over90)} of ${d.posts.toLocaleString("en-US")} live job posts have been up for more than 90 days, and ${percent(d.over365)} for more than a year. Counted from employers' own job boards, updated daily.`
    : "How long live job posts have been up, counted from employers' own job boards and updated daily."
  return {
    title: TITLE,
    description,
    alternates: { canonical: PATH },
    openGraph: { ...OG_DEFAULTS, title: `${TITLE} | ReWork`, description, url: PATH, images: [CARD] },
    twitter: { ...TWITTER_DEFAULTS, title: `${TITLE} | ReWork`, description, images: [CARD.url] },
  }
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" })

function faqs(d: PostAge | null): Faq[] {
  return [
    ...(d
      ? [
          { q: "How long do job postings stay up?", a: `Of the posts live right now, half have been up for more than ${d.median} days. ${percent(d.over30)} are older than 30 days.` },
          { q: "What percent of job posts are ghost jobs?", a: `Nobody can count that from the outside, because only the employer knows if it means to hire. What can be counted is age: ${percent(d.over90)} of live posts have been up for more than 90 days.` },
        ]
      : []),
    { q: "Is an old job post always a ghost job?", a: "No. Some companies keep one post open and hire from it all year, especially for sales, support, nursing and driving. Age is a reason to check, not a verdict." },
    { q: "How can I check one job?", a: "Look for it on the company's own careers page first. If it's gone there, skip it. ReWork's free job check does that for you and also looks for scam wording." },
  ]
}

function Ranking({ rows }: { rows: RankedCompany[] }) {
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="text-text">
          <tr className="border-b border-border">
            <th scope="col" className="p-3 font-semibold">Company</th>
            <th scope="col" className="p-3 text-right font-semibold">Live posts</th>
            <th scope="col" className="p-3 text-right font-semibold">Median age</th>
            <th scope="col" className="p-3 text-right font-semibold">Over 90 days</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((c) => (
            <tr key={c.slug}>
              <td className="p-3"><Link href={`/companies/${c.slug}`} prefetch={false} className="font-medium text-text hover:underline">{c.company}</Link></td>
              <td className="p-3 text-right tabular-nums">{c.posts.toLocaleString("en-US")}</td>
              <td className="p-3 text-right tabular-nums">{c.median.toLocaleString("en-US")} {c.median === 1 ? "day" : "days"}</td>
              <td className="p-3 text-right tabular-nums">{percent(c.over90)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function GhostJobs() {
  const d = await getPostAge()
  const widest = d ? Math.max(...d.buckets.map((b) => b.share)) : 1
  return (
    <InfoPage
      eyebrow="Live data, updated daily"
      title="How old are the jobs you're applying to?"
      intro={
        d
          ? `We read ${d.companies} companies' own job boards every morning. Right now they have ${d.posts.toLocaleString("en-US")} live posts, and ${percent(d.over90)} of them have been up for more than 90 days.`
          : "We read hundreds of companies' own job boards every morning and count how long each post has been up. The numbers are refreshing. Check back in a few minutes."
      }
      faqs={faqs(d)}
      note="Counts cover posts live today on the Greenhouse and Ashby job boards ReWork reads, which lean toward tech, health care and services. Those two systems publish the date a post first went up; others don't, so they are left out. Long-open posts are more likely to be live on any given day, so this describes what you see when you search, not how long a typical job takes to fill."
    >
      {d && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Median age", value: `${d.median} days` },
              { label: "Over 90 days", value: percent(d.over90) },
              { label: "Over 6 months", value: percent(d.over180) },
              { label: "Over a year", value: percent(d.over365) },
            ].map((s) => (
              <div key={s.label} className="rounded-card bg-surface p-4">
                <dt className="text-xs text-text-muted">{s.label}</dt>
                <dd className="mt-1 font-serif text-3xl text-text">{s.value}</dd>
              </div>
            ))}
          </dl>
          <Section title="How long live posts have been up">
            <ul className="space-y-3 rounded-card border border-border bg-surface p-4 text-sm">
              {d.buckets.map((b) => (
                <li key={b.label} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3">
                  <span className="text-text">{b.label}</span>
                  <span aria-hidden className="h-3 rounded-full bg-inverse" style={{ width: `${(b.share / widest) * 100}%` }} />
                  <span className="text-right tabular-nums text-text">{percent(b.share)}</span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
      <div className="rounded-card border border-border bg-surface p-5">
        <p className="font-semibold text-text">Looking at a post right now?</p>
        <p className="mt-1 text-sm text-text-secondary">Paste the link. We check whether it&apos;s still on the employer&apos;s own board and look for ghost job and scam signs. Free, no sign-up.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild><Link href="/check">Check a job</Link></Button>
          <Button asChild variant="secondary"><Link href="/jobs">Browse newest jobs</Link></Button>
        </div>
      </div>
      {d && d.newest.length > 0 && (
        <>
          <Section title="Companies with the newest posts">
            <p>Among companies with {MIN_RANKED_POSTS} or more live posts. A low median age means most of the board went up recently.</p>
            <Ranking rows={d.newest} />
          </Section>
          <Section title="Companies whose posts have been up longest">
            <p>This is not a list of ghost jobs. Some of these companies hire from the same post all year. It does tell you to ask, &ldquo;Is this role open right now?&rdquo; before you spend an evening on the application.</p>
            <Ranking rows={d.oldest} />
          </Section>
        </>
      )}
      <Section title="What to do with this">
        <ul className="list-disc space-y-2 pl-5">
          <li><span className="font-semibold text-text">Sort by date.</span> Put your best effort into posts from the last two weeks.</li>
          <li><span className="font-semibold text-text">Go to the source.</span> If a job is on an aggregator but not on the company&apos;s own site, treat it as closed.</li>
          <li><span className="font-semibold text-text">For an older post, ask first.</span> A two-line message to the recruiter costs less than a tailored application.</li>
        </ul>
      </Section>
      {d && (
        <Section title="Use these numbers">
          <p>You&apos;re welcome to quote them with a link. Suggested credit:</p>
          <p className="rounded-card bg-surface p-4 text-sm text-text">
            {percent(d.over90)} of {d.posts.toLocaleString("en-US")} live job posts had been up for more than 90 days as of {day(d.updatedAt)}. Source: ReWork, {SITE_URL.replace(/^https?:\/\//, "")}{PATH}
          </p>
        </Section>
      )}
    </InfoPage>
  )
}
