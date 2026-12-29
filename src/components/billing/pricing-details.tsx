// The part of /pricing below the plan cards: what each plan includes side by side, what every
// plan has in common, and the questions people ask before paying. Every number comes from
// src/lib/plans.ts so a limit change moves it here too. Server-safe (no hooks).
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import {
  CONTACT_EMAIL,
  DAILY_CEILINGS,
  FREE_ANSWERS_PER_MONTH,
  FREE_COVER_LETTERS_PER_MONTH,
  FREE_FEED_MATCHES,
  FREE_INTERVIEW_PREPS_PER_MONTH,
  FREE_MAX_MASTER_RESUMES,
  FREE_TAILORS_PER_MONTH,
  FREE_TRACKER_APPLICATIONS,
  PASS_DAYS,
  PRICING,
  PRO_FEED_MATCHES,
  SPRINT_DAYS,
} from "@/lib/plans"

const label = "font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted"

type Cell = string | boolean
const ROWS: { group: string; rows: { name: string; free: Cell; pro: Cell }[] }[] = [
  {
    group: "Find",
    rows: [
      { name: "Job matches, ranked by your real fit", free: `Top ${FREE_FEED_MATCHES}`, pro: `Up to ${PRO_FEED_MATCHES} per resume` },
      { name: "Free fit check and job check (no sign-up)", free: true, pro: true },
      { name: "Master resumes you can keep", free: `${FREE_MAX_MASTER_RESUMES}`, pro: "As many as you need" },
    ],
  },
  {
    group: "Tailor",
    rows: [
      { name: "Tailored resumes", free: `${FREE_TAILORS_PER_MONTH} a month`, pro: "Fair use" },
      { name: "Fact check on every rewrite", free: true, pro: true },
      { name: "Per-bullet accept or revert, with the reason", free: true, pro: true },
      { name: "Evidence interview: stronger bullets from your real numbers", free: false, pro: true },
    ],
  },
  {
    group: "Apply",
    rows: [
      { name: "Cover letters, fact-checked", free: `${FREE_COVER_LETTERS_PER_MONTH} a month`, pro: "Fair use" },
      { name: "Application answers", free: `${FREE_ANSWERS_PER_MONTH} a month`, pro: "Fair use" },
      { name: "Interview prep", free: `${FREE_INTERVIEW_PREPS_PER_MONTH} a month`, pro: "Fair use" },
      { name: "Application tracker", free: `Up to ${FREE_TRACKER_APPLICATIONS} jobs`, pro: "Every application" },
      { name: "PDF download", free: "With a small ReWork line", pro: "No ReWork line" },
      { name: "Word download, for application portals", free: false, pro: true },
    ],
  },
]

const FAQ = [
  {
    q: `Why a ${PRICING.pass.name} instead of only a subscription?`,
    a: `A job search has an end. The pass is ${PASS_DAYS} days of Pro for ${PRICING.pass.amount}, paid once, and it never renews, so there is nothing to cancel and nothing to forget. If your search runs longer, buy another (they stack) or switch to ${PRICING.monthly.name}.`,
  },
  {
    q: "What happens when my Pro time ends?",
    a: "Your resumes, results and tracker stay. You go back to the Free limits: downloads, the tracker and editing still work, and new AI work follows the Free allowance until you add more time.",
  },
  {
    q: "What does fair use mean?",
    a: `Pro is built for an active job search, so a normal one never hits a wall. To keep it fair there are daily limits (for example ${DAILY_CEILINGS.tailor} tailored resumes and ${DAILY_CEILINGS.coverLetter} cover letters a day) that reset at midnight UTC. We never call it unlimited.`,
  },
  {
    q: `Is there something shorter than ${PASS_DAYS} days?`,
    a: `Yes, the ${PRICING.sprint.name}: ${PRICING.sprint.amount} for ${SPRINT_DAYS} days of Pro, never renews. Good for a few applications this week or next.`,
  },
  {
    q: "Do I need a card to start?",
    a: "No. Free needs no card, and the fit check and job check need no account at all.",
  },
  {
    q: "What if I want my money back?",
    a: `Ask within 7 days of any payment and we'll refund it, except a pass you've already used. ${PRICING.monthly.name} cancels in one click from the billing portal and you keep Pro until the end of the month you paid for. Email ${CONTACT_EMAIL}.`,
  },
]

function Mark({ value }: { value: Cell }) {
  if (value === true) return (
    <>
      <Check className="mx-auto h-4 w-4 text-success" aria-hidden />
      <span className="sr-only">Included</span>
    </>
  )
  if (value === false) return (
    <>
      <Minus className="mx-auto h-4 w-4 text-text-muted" aria-hidden />
      <span className="sr-only">Not included</span>
    </>
  )
  return <span>{value}</span>
}

const perDay = (usd: number, days: number) => `${Math.round((usd / days) * 100)}\u00a2 a day`

export function PricingDetails() {
  return (
    <>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Before you pay">
        {["No card to start", "7-day refund on request", "Passes never renew", "Cancel Pro Monthly in one click"].map((t) => (
          <li key={t} className="flex items-center gap-2 rounded-card border border-dashed border-text/20 bg-surface px-4 py-3 text-sm text-text">
            <Check className="h-4 w-4 shrink-0 text-success" aria-hidden />
            {t}
          </li>
        ))}
      </ul>

      <section className="mt-16" aria-labelledby="compare-plans">
        <p className={label}>Side by side</p>
        <h2 id="compare-plans" className="mt-2 font-serif text-3xl font-medium tracking-tight text-text">What each plan includes</h2>
        <div className="mt-6 relative overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-4 font-normal text-text-muted"><span className="sr-only">Feature</span></th>
                <th scope="col" className="w-44 p-4 text-center font-semibold text-text">Free<span className="block text-xs font-normal text-text-muted">$0</span></th>
                <th scope="col" className="w-52 p-4 text-center font-semibold text-text">
                  Pro
                  <span className="block text-xs font-normal text-text-muted">
                    {PRICING.pass.amount} for {PASS_DAYS} days, or {PRICING.monthly.display}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th colSpan={3} scope="colgroup" className={`bg-surface-raised px-4 py-2 ${label}`}>Price</th>
              </tr>
              <tr className="border-t border-border">
                <th scope="row" className="p-4 font-normal text-text">What it costs</th>
                <td className="p-4 text-center text-text-secondary">$0, no card</td>
                <td className="p-4 text-center font-medium text-text">
                  {PRICING.pass.amount} for {PASS_DAYS} days <span className="block text-xs font-normal text-text-muted">{perDay(PRICING.pass.priceUsd, PASS_DAYS)}, paid once</span>
                  <span className="mt-1.5 block">{PRICING.monthly.display}</span>
                  <span className="block text-xs font-normal text-text-muted">{perDay(PRICING.monthly.priceUsd, 30)}, renews</span>
                </td>
              </tr>
            </tbody>
            {ROWS.map((g) => (
              <tbody key={g.group}>
                <tr>
                  <th colSpan={3} scope="colgroup" className={`bg-surface-raised px-4 py-2 ${label}`}>{g.group}</th>
                </tr>
                {g.rows.map((r) => (
                  <tr key={r.name} className="border-t border-border">
                    <th scope="row" className="p-4 font-normal text-text">{r.name}</th>
                    <td className="p-4 text-center text-text-secondary"><Mark value={r.free} /></td>
                    <td className="p-4 text-center font-medium text-text"><Mark value={r.pro} /></td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section className="mt-16" aria-labelledby="every-plan">
        <p className={label}>On every plan</p>
        <h2 id="every-plan" className="mt-2 font-serif text-3xl font-medium tracking-tight text-text">The honest part is never a paid feature</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["Nothing made up", "Every rewrite is checked against your real resume in code. Anything it can't back up is cut and listed."],
            ["You press submit", "ReWork never applies for you. Your resume, letter and answers are ready to copy into the form."],
            ["No dark patterns", `Passes never renew. ${PRICING.monthly.name} cancels in one click. Your data downloads or deletes from Settings.`],
          ].map(([t, b]) => (
            <li key={t} className="rounded-card border border-dashed border-text/20 bg-surface p-5">
              <h3 className="font-bold text-text">{t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{b}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="pricing-faq">
        <h2 id="pricing-faq" className="font-serif text-3xl font-medium tracking-tight text-text">Pricing questions</h2>
        <div className="mt-6 divide-y divide-border rounded-card bg-surface">
          {FAQ.map((item) => (
            <details key={item.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-text [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="text-xl leading-none text-text-muted transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary">{item.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-start gap-4 rounded-panel border-2 border-dashed border-text/20 bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-2xl font-medium text-text">Take your measurements first</p>
            <p className="mt-1 text-sm text-text-secondary">The fit check is free, needs no account, and saves nothing.</p>
          </div>
          <Link href="/fit" className="inline-flex h-11 shrink-0 items-center rounded-full bg-accent px-6 text-sm font-semibold text-accent-fg hover:bg-accent-hover">
            Check my fit
          </Link>
        </div>
        <p className="mt-6 text-sm text-text-muted">
          More in the <Link href="/terms" className="underline underline-offset-4 hover:text-text">terms</Link>, or email {CONTACT_EMAIL}.
        </p>
      </section>
    </>
  )
}
