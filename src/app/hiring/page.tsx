// Hub: employers whose open jobs, post ages and turnover ReWork counts from their own job boards.
import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { getHiring } from "@/lib/hiring-server"
import { dayWord, longDate, num, pct } from "@/lib/hiring-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

const TITLE = "Who's really hiring right now?"
const DESCRIPTION = "Open jobs, how new the posts are and how many came down, counted from each employer's own job board every morning. Facts and dates, no guesses."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/hiring" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/hiring" },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION },
}

export default async function HiringHub() {
  const all = await getHiring()
  const day = all[0] ? longDate(all[0].checkedAt) : null
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <h1 className="mt-4 font-serif text-4xl font-medium tracking-tight text-text sm:text-5xl">{TITLE}</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">
          {all.length > 0
            ? `As of ${day}, these ${all.length} employers have ${num(all.reduce((s, c) => s + c.open, 0))} open jobs between them on their own job boards. Pick one to see how many are new, how long posts stay up and how many came down.`
            : "The numbers are refreshing. Check back in a few minutes."}
        </p>
        {all.length > 0 && (
          <div className="mt-8 overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="text-text">
                <tr className="border-b border-border">
                  <th scope="col" className="p-3 font-semibold">Employer</th>
                  <th scope="col" className="p-3 text-right font-semibold">Open</th>
                  <th scope="col" className="p-3 text-right font-semibold">Posted, 30 days</th>
                  <th scope="col" className="p-3 text-right font-semibold">Median age</th>
                  <th scope="col" className="p-3 text-right font-semibold">Over 90 days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {all.map((c) => (
                  <tr key={c.slug}>
                    <td className="p-3"><Link href={`/hiring/${c.slug}`} className="font-medium text-text hover:underline">{c.company}</Link></td>
                    <td className="p-3 text-right tabular-nums">{num(c.open)}</td>
                    <td className="p-3 text-right tabular-nums">{num(c.posted30)}</td>
                    <td className="p-3 text-right tabular-nums">{dayWord(c.medianAge ?? 0)}</td>
                    <td className="p-3 text-right tabular-nums">{pct(c.over90, c.open)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-6 text-text-secondary">
          Every number comes from the employer&apos;s own public job board. We never say a post is fake: an old post can still be a real role, and a new one can come down fast. <Link href="/hiring/how-we-count" className="font-semibold underline underline-offset-2">How we count, and what the numbers can&apos;t show</Link>.
        </p>
        <p className="mt-3 text-text-secondary">
          Looking at one post? <Link href="/check" className="font-semibold underline underline-offset-2">Run the free job check</Link>. Want to see which open jobs fit your resume? <Link href="/fit" className="font-semibold underline underline-offset-2">Check your fit, free</Link>. More on post age: <Link href="/ghost-jobs" className="font-semibold underline underline-offset-2">how old are live job posts</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
