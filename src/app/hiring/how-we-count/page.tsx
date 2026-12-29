// How the /hiring numbers are counted and what they can't show.
import type { Metadata } from "next"
import Link from "next/link"
import { InfoPage, Section, type Faq } from "@/components/site/info-page"
import { getHiring } from "@/lib/hiring-server"
import { longDate } from "@/lib/hiring-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const TITLE = "How ReWork counts who's hiring"
const DESCRIPTION = "Open jobs, post age and posts coming down are counted every morning from each employer's own job board. What each number means, and what none of them can show."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/hiring/how-we-count" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/hiring/how-we-count" },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION },
}

const FAQS: Faq[] = [
  { q: "How does ReWork know if a company is hiring?", a: "Every morning it reads the employer's own public job board and counts the posts on it. A company is hiring if it has open posts there. That is all the count says." },
  { q: "Does ReWork say some jobs are fake?", a: "No. A post can stay up for months because a company hires from it all year, and a post can come down in days because it was filled or paused. The numbers show what is on the board and when, not why." },
  { q: "How far back does the data go?", a: "ReWork began reading these boards on November 14, 2026. It keeps posts that came down for about a week, so the count of posts coming down covers only the last week or so, and each page says how many days. Post age and the 30-day posted count come from the dates the employer gives each post, so they do not depend on when ReWork started." },
]

export default async function HowWeCount() {
  const all = await getHiring()
  return (
    <InfoPage
      eyebrow="Method"
      title="How we count who's hiring"
      intro={`ReWork reads each employer's own public job board every morning and counts what is on it. ${all[0] ? `The last read for these pages was ${longDate(all[0].checkedAt)}.` : ""}`}
      faqs={FAQS}
      note="ReWork is not affiliated with any employer named on these pages. Counts cover the public job board ReWork reads for each employer, which may not list every opening."
    >
      <Section title="What each number is">
        <ul className="list-disc space-y-2 pl-5">
          <li><span className="font-semibold text-text">Open jobs:</span> posts on the employer&apos;s board at the last morning read.</li>
          <li><span className="font-semibold text-text">Posted in the last 30 days:</span> open posts whose date, as the employer gives it, falls in the last 30 days.</li>
          <li><span className="font-semibold text-text">Median age:</span> half of the open posts have been up longer than this, by the employer&apos;s date.</li>
          <li><span className="font-semibold text-text">Came down:</span> posts that were on the board and are gone at a later read, counted over the last week or so, the time ReWork keeps taken-down posts.</li>
        </ul>
      </Section>
      <Section title="What the numbers can't show">
        <ul className="list-disc space-y-2 pl-5">
          <li>Why a post came down. It may be filled, paused, merged into another post or reposted.</li>
          <li>Whether a role is open to outside applicants or already has an inside candidate.</li>
          <li>Openings the employer does not put on its public board.</li>
          <li>How many people are hired from one post. Some posts cover many hires.</li>
        </ul>
      </Section>
      <Section title="Where to go next">
        <p>
          <Link href="/hiring" className="font-semibold underline underline-offset-2">See the employers we count</Link>, <Link href="/check" className="font-semibold underline underline-offset-2">check one job post</Link>, or <Link href="/fit" className="font-semibold underline underline-offset-2">see which open jobs fit your resume</Link>.
        </p>
      </Section>
    </InfoPage>
  )
}
