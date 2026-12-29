// Which states' job ads show the pay, counted from live posts on employers' own job boards.
import type { Metadata } from "next"
import Link from "next/link"
import { InfoPage, Section, Src, type Faq } from "@/components/site/info-page"
import { PayStateTable, type PayRow } from "@/components/site/pay-state-table"
import { Button } from "@/components/ui/button"
import { getPayByState, pct, MIN_EMPLOYERS, MIN_POSTS, STATE_LAWS, type PayByState } from "@/lib/pay-by-state"
import { OG_DEFAULTS, SITE_URL, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const PATH = "/pay-transparency-by-state"
const TITLE = "Which states' job ads show the pay?"

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" })

function split(d: PayByState) {
  const law = d.ranked.filter((s) => s.law)
  const rest = d.ranked.filter((s) => !s.law)
  const share = (l: typeof law) => l.reduce((s, r) => s + r.withPay, 0) / Math.max(1, l.reduce((s, r) => s + r.posts, 0))
  return { law, rest, lawShare: share(law), restShare: share(rest) }
}

export async function generateMetadata(): Promise<Metadata> {
  const d = await getPayByState()
  const description = d
    ? `${pct(d.ranked[0].share)} of on-site job ads in ${d.ranked[0].name} show a pay range, against ${pct(d.ranked[d.ranked.length - 1].share)} in ${d.ranked[d.ranked.length - 1].name}. Counted from ${d.posts.toLocaleString("en-US")} live posts on employers' own job boards, updated daily.`
    : "How often on-site job ads show a pay range, state by state, counted from employers' own job boards and updated daily."
  return {
    title: TITLE,
    description,
    alternates: { canonical: PATH },
    openGraph: { ...OG_DEFAULTS, title: `${TITLE} | ReWork`, description, url: PATH },
    twitter: { ...TWITTER_DEFAULTS, title: `${TITLE} | ReWork`, description },
  }
}

function faqs(d: PayByState | null): Faq[] {
  return [
    ...(d
      ? [{ q: "Which state shows pay in the most job ads?", a: `${d.ranked[0].name}: ${pct(d.ranked[0].share)} of the ${d.ranked[0].posts.toLocaleString("en-US")} on-site posts we counted there show a pay range. ${d.ranked[d.ranked.length - 1].name} is lowest of the states we could rank, at ${pct(d.ranked[d.ranked.length - 1].share)}.` }]
      : []),
    { q: "Does a state law mean every ad shows pay?", a: "No. Some states with a law still have a quarter or more of their ads with no range, and the law only covers employers above a size, so check the rule linked for your state. A missing range is a reason to ask the recruiter, not proof of a violation." },
    { q: "What if the ad has no pay?", a: "Ask the recruiter for the range before you spend an evening on the application. It's a fair question and you'll know fast if the job is worth it." },
    { q: "Is this every job in the US?", a: "No. It covers the on-site jobs ReWork tracks on company job boards, which lean toward tech, health care and services. It is not a count of all US jobs or of all employers." },
  ]
}

export default async function PayByStatePage() {
  const d = await getPayByState()
  const rows: PayRow[] = d ? d.ranked.map((s) => ({ state: s.state, name: s.name, posts: s.posts, employers: s.employers, share: s.share, employerAvg: s.employerAvg, lawUrl: s.law?.url ?? null, lawRule: s.law?.rule ?? null })) : []
  const g = d ? split(d) : null
  return (
    <InfoPage
      eyebrow="Live data, updated daily"
      title={TITLE}
      intro={
        d
          ? `We read ${d.employers.toLocaleString("en-US")} employers' own job boards every morning. Of ${d.posts.toLocaleString("en-US")} live on-site posts in the US, ${pct(d.withPay / d.posts)} show a pay range, and it ranges from ${pct(d.ranked[d.ranked.length - 1].share)} in ${d.ranked[d.ranked.length - 1].name} to ${pct(d.ranked[0].share)} in ${d.ranked[0].name}.`
          : "We read hundreds of employers' own job boards every morning and count how many on-site posts show a pay range, by state. The numbers are refreshing. Check back in a few minutes."
      }
      faqs={faqs(d)}
      note="This covers the on-site US jobs ReWork tracks on Greenhouse, Ashby and Lever company boards, not all US jobs and not all employers. Remote posts, job-feed previews and boards that rarely carry pay are left out. A post counts as showing pay when its listing gives a pay range or rate we could read; a range only written into the description text may be missed. Posts that repeat the same company, title and location are counted once. 'Law' links the official page we read; a state marked Not checked may still have a rule we did not verify."
    >
      {d && g && (
        <>
          <Section title="State by state">
            <p>Sort any column. Tap a state&apos;s &ldquo;Yes&rdquo; to read the law.</p>
            <PayStateTable rows={rows} />
            {d.thin.length > 0 && (
              <p className="text-sm">
                Not ranked, because there are too few posts or one employer is most of them: {d.thin.map((t) => `${t.name} (${t.posts} posts, ${t.employers} ${t.employers === 1 ? "employer" : "employers"})`).join(", ")}.
              </p>
            )}
          </Section>
          {g.law.length > 0 && g.rest.length > 0 && (
            <Section title="Does a law make a difference?">
              <p>
                In the {g.law.length} ranked states where we checked an official pay-in-ads rule, {pct(g.lawShare)} of on-site posts show a range. In the {g.rest.length} ranked states where we didn&apos;t check one, it&apos;s {pct(g.restShare)}. Some states in that second group may have rules we haven&apos;t verified, and some employers post pay everywhere, so treat the gap as a guide, not a ruling.
              </p>
            </Section>
          )}
        </>
      )}
      <Section title="What to do with this">
        <ul className="list-disc space-y-2 pl-5">
          <li><span className="font-semibold text-text">No range in the ad? Ask.</span> Request it from the recruiter before you apply.</li>
          <li><span className="font-semibold text-text">Search by role.</span> Pay shows on the job card when the employer lists it.</li>
          <li><span className="font-semibold text-text">Know your state&apos;s rule.</span> Where the law applies, a missing range is worth asking about.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild><Link href="/fit?ref=pay-by-state">Free fit check</Link></Button>
          <Button asChild variant="secondary"><Link href="/alerts?ref=pay-by-state">Get job alerts</Link></Button>
          <Button asChild variant="secondary"><a href={`${PATH}/data.csv`} download>Download the CSV</a></Button>
        </div>
      </Section>
      <Section title="How we counted">
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>Every open post on the Greenhouse, Ashby and Lever boards we read, taken each morning. Only posts in a US state, marked on-site.</li>
          <li>A state is ranked with at least {MIN_POSTS} posts from at least {MIN_EMPLOYERS} employers, and no employer over half of them. The table shows the employer count so you can judge.</li>
          <li>The CSV also gives each state&apos;s average employer share, which gives every employer one vote instead of one per post.</li>
          <li>The same company, title and location is counted once.</li>
        </ul>
        {d && <p className="text-sm">Last counted {day(d.updatedAt)}. Laws we linked: {Object.keys(STATE_LAWS).join(", ")}.</p>}
      </Section>
      {d && (
        <Section title="Use these numbers">
          <p>You&apos;re welcome to quote them with a link. Suggested credit:</p>
          <p className="rounded-card bg-surface p-4 text-sm text-text">
            {pct(d.ranked[0].share)} of on-site job ads in {d.ranked[0].name} show a pay range, against {pct(d.ranked[d.ranked.length - 1].share)} in {d.ranked[d.ranked.length - 1].name}, as of {day(d.updatedAt)}. Source: ReWork, {SITE_URL.replace(/^https?:\/\//, "")}{PATH} (jobs ReWork tracks, not all US jobs). Data: <Src href={`${PATH}/data.csv`}>CSV</Src>
          </p>
        </Section>
      )}
    </InfoPage>
  )
}
