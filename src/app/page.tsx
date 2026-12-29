// Landing page. A server component on purpose: no animation libraries, no client JS of
// its own (except the one-line "account deleted" notice), so it paints fast on mobile. The jobs
// ticker is read from the database at most hourly (revalidate) and moves with CSS only.
// Every price and limit comes from src/lib/plans.ts.
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Check, ShieldCheck, X } from "lucide-react"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { Testimonials } from "@/components/site/testimonials"
import { DeletedNotice } from "@/components/site/deleted-notice"
import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { LANDING_EXAMPLE as EX, highlightParts } from "@/components/site/landing-example"
import { OG_DEFAULTS, SITE_URL, TWITTER_DEFAULTS } from "@/lib/site"
import { CONTACT_EMAIL, FAIR_USE, FREE_FEED_MATCHES, FREE_PLAN_SHORT, FREE_TAILORS_PER_MONTH, BILLING_PROMISE, PASS_DAYS, POWERED_BY, PRICING } from "@/lib/plans"
import { showPoweredBy } from "@/lib/ai/routing"
import { jobsTicker } from "@/lib/feed/public-stats"
import { JobsTicker } from "@/components/site/jobs-ticker"
import { SIGNUP_HREF } from "@/lib/upload-first"
import { StickyCta } from "@/components/site/sticky-cta"
import { TapeMeasure } from "@/components/ui/tailor"
import { AUDIENCES } from "@/lib/audiences"
import { DressForm, Garment } from "@/components/flow/shop-floor"
import { GarmentArt, type GarmentKind } from "@/components/site/garments"

// The jobs ticker reads the database; rebuild the page at most once an hour.
export const revalidate = 3600

const TITLE = "ReWork · Jobs that fit"
const DESCRIPTION = `Upload your resume and see open jobs that fit you, ranked by your real match. Then get a resume tailored to each one, plus a cover letter and answers, fact-checked against your real resume. Free to start, no card.`

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/" },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION },
}

const AUDIENCE_PIECE: Record<string, GarmentKind> = {
  "new-grads": "gown",
  "career-changers": "halfway",
  tech: "hoodie",
  "hourly-to-salaried": "apronshirt",
}

const STEPS = [
  {
    title: "Upload your resume",
    body: "PDF, Word, or pasted text. Think of it as your measurements: it's the only thing we work from.",
  },
  {
    title: "See jobs that fit",
    body: "Tell us the job you want next. We check thousands of open jobs and rank them by how well your resume really matches. Or paste any job link.",
  },
  {
    title: "Tailor it, honestly",
    body: "Your resume, taken in to fit the job. When a rewrite needs a number your resume doesn't have, we leave it out and ask you for the real one.",
  },
  {
    title: "Apply ready",
    body: "A cover letter, answers to the application questions, interview prep, and a tracker for every job. Everything's ready to copy into the form; you press submit.",
  },
]

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Can't I just use ChatGPT?",
    a: (
      <>
        You can, and it will often add a tool you never used or a number you never hit, and leave you to catch it. ReWork checks every rewrite
        against your real resume in code before you see it, shows your job match before and after, finds open jobs that fit, and keeps every
        application in one tracker.
      </>
    ),
  },
  {
    q: "Won't it make stuff up?",
    a: (
      <>
        No. After every rewrite a fact guard compares the result with your resume: numbers, employers, titles, dates, tools and credentials. Anything
        your resume doesn’t support is removed or flagged, and every changed bullet comes with the reason for the change so you can keep it or
        revert it. When a bullet needs a number, the evidence interview asks you for it instead of guessing.
      </>
    ),
  },
  {
    q: "Everyone stretches the truth to get an interview. Why shouldn't I?",
    a: (
      <>
        Because the interview is where it comes apart. A tool you can&apos;t talk about or a number you can&apos;t explain costs you the job, and
        background checks catch titles and dates. Most resumes undersell real work far more than they need to. ReWork makes the true version as
        strong as it gets, in the words each job uses.
      </>
    ),
  },
  {
    q: "Will it get past the robots (ATS)?",
    a: (
      <>
        The templates are single-column with standard section headings, and PDFs contain real, selectable text. Pro adds Word downloads built from
        plain paragraphs, with no tables or text boxes, which is what application portals parse most reliably. We don’t promise an &quot;ATS
        score&quot;; nobody honestly can.
      </>
    ),
  },
  {
    q: "What do you do with my resume?",
    a: (
      <>
        Your resumes and results are stored in our database so they&apos;re there when you come back. Resume and job text is sent to Anthropic&apos;s
        paid Claude API to do the rewriting, and Anthropic doesn&apos;t use it to train its models. We never sell it or share it with employers.
        You can download everything or delete your account any time from Settings. Details in the <Link href="/privacy">privacy policy</Link>.
      </>
    ),
  },
  {
    q: "I found the job on LinkedIn or Indeed. Does that work?",
    a: (
      <>
        Yes, with the Save to ReWork button or by pasting the description: we don&apos;t read LinkedIn pages, and Indeed, Glassdoor and ZipRecruiter
        block apps from reading theirs. Your matches come straight from employers&apos; own job boards (Greenhouse, Lever, Ashby, SmartRecruiters and
        Workday), checked daily so closed jobs drop off, and most other job links fill in automatically.
      </>
    ),
  },
  {
    q: "Will it apply for me?",
    a: (
      <>
        No, and that&apos;s on purpose. You apply on the employer&apos;s own site with your tailored resume, cover letter and answers ready
        to copy in. You read it over and press submit yourself.
      </>
    ),
  },
  {
    q: "What if I want my money back?",
    a: (
      <>
        Ask within 7 days of any payment and we&apos;ll refund it, except a {PRICING.pass.name} you&apos;ve already used. {PRICING.monthly.name} cancels
        in one click from the billing portal, and you keep Pro until the end of the month you paid for. The {PRICING.pass.name} never renews, so
        there&apos;s nothing to cancel. See the <Link href="/terms">terms</Link> or email {CONTACT_EMAIL}.
      </>
    ),
  },
]

const FREE_TOOLS = [
  {
    href: "/check",
    title: "Is this job real?",
    body: "Paste a job link. See scam signs, ghost-job signs, and whether it's still on the employer's own job board.",
    cta: "Check a job",
  },
  {
    href: "/fit",
    title: "How well do you fit?",
    body: "Paste a job and your resume. See the skills you match, the ones you show in other words, and what's missing.",
    cta: "Take your measurements",
  },
  {
    href: "/jobs",
    title: "Jobs by role",
    body: "Open jobs from employers' own boards, updated every morning: how many, typical pay, and who's hiring.",
    cta: "Browse roles",
  },
]

// Plain-text copy of the key FAQ answers for search engines (FAQPage JSON-LD below).
const FAQ_LD = [
  {
    q: "Won't it make stuff up?",
    a: "No. After every rewrite a fact guard compares the result with your resume: numbers, employers, titles, dates, tools and credentials. Anything your resume doesn't support is removed or flagged, and every changed bullet comes with the reason so you can keep or revert it.",
  },
  {
    q: "Can't I just use ChatGPT to tailor my resume?",
    a: "You can, but it will often add a tool you never used or a number you never hit. ReWork checks every rewrite against your real resume in code before you see it, shows your job match before and after, finds open jobs that fit, and keeps every application in one tracker.",
  },
  {
    q: "Will it apply for me?",
    a: "No, on purpose. You apply on the employer's own site with your tailored resume, cover letter and answers ready to copy in, and you press submit yourself.",
  },
  {
    q: "Is ReWork free?",
    a: `Yes to start: your top ${FREE_FEED_MATCHES} job matches and ${FREE_TAILORS_PER_MONTH} tailors a month are free, no card. The ${PRICING.pass.name} is ${PRICING.pass.amount} once for ${PASS_DAYS} days of Pro, and Pro is ${PRICING.monthly.amount} a month.`,
  },
]

const LANDING_LD = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ReWork",
    url: SITE_URL,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    description: DESCRIPTION,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_LD.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  },
]

const container = "mx-auto max-w-6xl px-4 sm:px-6"
const h2 = "font-serif text-3xl font-medium tracking-tight text-text sm:text-4xl"
const card = "rounded-card bg-surface p-6 sm:p-7"

export default async function HomePage() {
  const poweredBy = showPoweredBy()
  const ticker = await jobsTicker()
  return (
    <div className="min-h-screen bg-bg text-text">
      <DeletedNotice />
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className={`${container} grid items-center gap-12 pb-14 pt-8 sm:pb-20 sm:pt-14 lg:grid-cols-2 lg:gap-14`}>
          <div className="flex flex-col items-start gap-6">
            <span className="flex items-center gap-2.5 rounded-full bg-sage px-3.5 py-2 text-sm font-semibold text-text">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-secondary">Alterations</span>
              <span aria-hidden className="h-3 w-px bg-text/30" />
              Nothing made up. Ever.
            </span>
            <h1 className="font-serif text-5xl font-medium leading-[1.02] tracking-tight text-text sm:text-6xl lg:text-7xl">
              Same you. Better fit.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-text-secondary">
              We take your measurements, find the jobs that really fit, and tailor your resume for each one.
            </p>
            <div id="hero-cta" className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=hero" : ""}`}>Find jobs that fit, free</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/fit">Check your fit, no sign-up</Link>
              </Button>
            </div>
            <p className="text-sm text-text-muted">
              Your top {FREE_FEED_MATCHES} job matches and {FREE_TAILORS_PER_MONTH} tailors a month, free. No card needed.
            </p>
            <Link href="#example" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong hover:underline">
              Or see what a tailored resume looks like <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <HeroReceipt />
        </section>

        {ticker && <JobsTicker ticker={ticker} />}

        {/* How it works */}
        <section id="how-it-works" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <h2 className={h2}>Find the fit. Tailor the resume. Honest all the way.</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className={`${card} flex flex-col gap-2.5 border border-dashed border-text/20`}>
                <div className="flex items-start justify-between">
                  <span aria-hidden className="font-serif text-7xl font-medium leading-none tracking-tight text-accent-strong">{i + 1}</span>
                  <StepArt step={i} />
                </div>
                <h3 className="text-xl font-bold text-text">{step.title}</h3>
                <p className="leading-relaxed text-text-secondary">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Who's job hunting: one page per group */}
        <section id="who" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <h2 className={h2}>Who&apos;s job hunting?</h2>
          <p className="mt-3 max-w-2xl text-text-secondary">Pick the one that sounds like you. See what&apos;s hard about your search and how ReWork handles it.</p>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map((a) => (
              <li key={a.slug}>
                <Link href={`/for/${a.slug}`} className={`${card} group relative flex h-full flex-col gap-2 border border-transparent hover:border-border`}>
                  {AUDIENCE_PIECE[a.slug] && <GarmentArt kind={AUDIENCE_PIECE[a.slug]} hanger={false} className="pointer-events-none absolute right-3 top-3 h-[84px] w-[68px] text-text-muted/70" />}
                  <h3 className="pr-20 text-lg font-bold text-text">{a.label}</h3>
                  <p className="text-sm leading-relaxed text-text-secondary">{a.hook}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-accent-strong group-hover:underline">
                    See how <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Before / after */}
        <section id="example" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className={h2}>What a tailor looks like</h2>
            <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-text">Example</span>
          </div>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-secondary">
            {EX.person}, tailored for an {EX.job}. Same facts, said in the job&apos;s words (highlighted). Every number on the right is already in the original resume.
          </p>

          <div className="mt-10 overflow-hidden rounded-panel bg-surface">
            <div className="grid grid-cols-1 border-b border-border text-xs font-semibold text-text-muted md:grid-cols-2">
              <div className="px-6 py-3">Your resume</div>
              <div className="hidden px-6 py-3 md:block">Tailored</div>
            </div>
            {[EX.summary, ...EX.bullets].map((row) => (
              <div key={row.before} className="grid grid-cols-1 border-b border-border last:border-b-0 md:grid-cols-2">
                <p className="px-6 py-4 text-sm leading-relaxed text-text-muted">{row.before}</p>
                <div className="px-6 pb-4 md:py-4">
                  <p className="text-sm leading-relaxed text-text">
                    <JobWords text={row.after} words={row.jobWords} />
                  </p>
                  <p className="mt-1 text-xs text-success">Why: {row.why}</p>
                </div>
              </div>
            ))}
            <div className="grid gap-4 border-t border-border bg-surface-raised px-6 py-4 text-sm md:grid-cols-2">
              <p className="flex items-start gap-2 text-text">
                <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-hidden />
                <span>Fact check passed: {EX.factsKept.join(", ")} all come from the original.</span>
              </p>
              <p className="flex items-start gap-2 text-text-secondary">
                <X className="mt-0.5 h-4 w-4 flex-shrink-0 text-text-muted" aria-hidden />
                <span>In the posting but not in the resume, so not added: {EX.notAdded.join(", ")}.</span>
              </p>
            </div>
          </div>
        </section>

        {/* Why not ChatGPT */}
        <section id="why-not-chatgpt" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <h2 className={h2}>Why not just ChatGPT?</h2>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-secondary">
            A chatbot will reword your resume. It will not check the result against what you actually did, and it does not know which jobs are open. ReWork does both.
          </p>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            <li className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-xl font-bold text-text">It checks its own work</h3>
              <p className="leading-relaxed text-text-secondary">
                Every rewrite is compared with your real resume in code before you see it. Numbers, employers, titles and tools that your resume does not support are removed or flagged.
              </p>
            </li>
            <li className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-xl font-bold text-text">It starts from real jobs</h3>
              <p className="leading-relaxed text-text-secondary">
                Matches come from employers&apos; own job boards, checked daily, ranked by how well your resume fits, so you tailor for roles that are actually open.
              </p>
            </li>
            <li className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-xl font-bold text-text">It remembers your search</h3>
              <p className="leading-relaxed text-text-secondary">
                Each tailored resume, cover letter and application lives in one tracker, so you are not digging through old chats to find what you sent where.
              </p>
            </li>
          </ul>
          <p className="mt-8 max-w-3xl leading-relaxed text-text-secondary">
            Here is what that looks like on the sample above ({EX.person}). The posting asked for {EX.notAdded.join(", ")}. His resume has none of it, so ReWork left it out and said so, instead of writing it in. And every number it kept ({EX.factsKept.join(", ")}) was already on his resume.
          </p>
          <p className="mt-3 text-xs text-text-muted">A made-up sample person, not a customer.</p>
        </section>

        {/* Free tools: no account needed */}
        <section id="free-tools" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <h2 className={h2}>Free tools, no sign-up</h2>
          <p className="mt-3 max-w-2xl text-text-secondary">Try the honest parts first. Nothing is saved.</p>
          <ul className="mt-10 grid gap-5 md:grid-cols-3">
            {FREE_TOOLS.map((tool) => (
              <li key={tool.href}>
                <Link href={tool.href} className={`${card} group flex h-full flex-col gap-2.5 border border-transparent hover:border-border`}>
                  <h3 className="text-xl font-bold text-text">{tool.title}</h3>
                  <p className="leading-relaxed text-text-secondary">{tool.body}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-accent-strong group-hover:underline">
                    {tool.cta} <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Pricing */}
        <section id="pricing" className={`${container} scroll-mt-8 py-12 sm:py-14`}>
          <h2 className={h2}>Pricing that fits a job search</h2>
          {poweredBy && <p className="mt-3 text-sm text-text-muted">{POWERED_BY.copy}</p>}
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <div className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-sm font-semibold text-text-muted">Free</h3>
              <p className="font-serif text-4xl text-text">$0</p>
              <p className="text-sm leading-relaxed text-text-secondary">{FREE_PLAN_SHORT}</p>
            </div>
            <div className="flex flex-col gap-2.5 rounded-card bg-inverse p-6 text-inverse-fg sm:p-7">
              <h3 className="text-sm font-bold opacity-90">{PRICING.pass.name} · best value</h3>
              <p className="font-serif text-4xl">
                {PRICING.pass.amount} <span className="text-lg opacity-80">once</span>
              </p>
              <p className="text-sm leading-relaxed opacity-90">{PRICING.pass.headline}</p>
            </div>
            <div className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-sm font-semibold text-text-muted">{PRICING.sprint.name}</h3>
              <p className="font-serif text-4xl text-text">
                {PRICING.sprint.amount} <span className="text-lg text-text-muted">once</span>
              </p>
              <p className="text-sm leading-relaxed text-text-secondary">{PRICING.sprint.headline}</p>
            </div>
            <div className={`${card} flex flex-col gap-2.5`}>
              <h3 className="text-sm font-semibold text-text-muted">Pro</h3>
              <p className="font-serif text-4xl text-text">
                {PRICING.monthly.amount} <span className="text-lg text-text-muted">/ month</span>
              </p>
              <p className="text-sm leading-relaxed text-text-secondary">{FAIR_USE}</p>
            </div>
          </div>
          <p className="mt-6 text-sm text-text-secondary">{BILLING_PROMISE}</p>
          <p className="mt-3 text-sm text-text-muted">
            <Link href="/pricing" className="font-semibold text-accent-strong underline underline-offset-4 hover:text-text">
              See everything in each plan
            </Link>
          </p>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className={h2}>Questions</h2>
          <div className="mt-8 divide-y divide-border rounded-card bg-surface">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-6 py-5 [&_a]:text-accent-strong [&_a]:underline">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-text">
                  {item.q}
                  <span className="text-xl leading-none text-text-muted transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <Testimonials className={`${container} pb-6`} />
        <p className={`${container} pb-4 text-center text-sm text-text-muted`}>
          <Link href="/proof" className="font-semibold text-accent-strong underline underline-offset-4 hover:text-text">
            See the receipts: every resume tailored, counted
          </Link>
        </p>

        {/* Closing */}
        <section id="closing-cta" className={`${container} flex flex-col items-center gap-6 pb-16 pt-6 text-center`}>
          <Logo variant="hero" height={110} className="hidden sm:inline-flex" />
          <Logo variant="hero" height={80} className="sm:hidden" />
          <p className="max-w-md text-lg text-text-secondary">Tailored to the job. True to you.</p>
          <Button asChild size="lg">
            <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=closing" : ""}`}>
              Find jobs that fit you <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </section>
      </main>

      <SiteFooter />
      <StickyCta heroId="hero-cta" endId="closing-cta" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LANDING_LD) }} />
    </div>
  )
}

/** The hero's illustration of the receipt: one kept bullet, one left-out claim. */
// The posting's words inside a rewrite, highlighted so the change is visible at a glance.
function JobWords({ text, words }: { text: string; words: string[] }) {
  return (
    <>
      {highlightParts(text, words).map((part, i) =>
        part.hit ? (
          <mark key={i} className="rounded bg-sage px-0.5 text-text">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  )
}

// One bullet from the example below (src/components/site/landing-example.ts), shown the way
// a tailor reads: before, after, why, the facts it kept and the skill it refused to add.
function StepArt({ step }: { step: number }) {
  const cls = "h-20 w-16 text-text-secondary"
  if (step === 0) return <DressForm className={cls} />
  if (step === 1) return <MiniTape />
  if (step === 2) return <Garment className={cls} />
  // Apply ready: pressed and bagged, with the pickup ticket pinned on.
  return (
    <span className="relative inline-block">
      <GarmentArt kind="shirt" className="h-20 w-16 text-text-secondary" />
      <svg viewBox="0 0 64 80" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" className="pointer-events-none absolute inset-0 h-20 w-16 text-text-secondary" aria-hidden>
        <path d="M13 22h38l2 4v50H11V26z" fill="rgb(var(--text)/0.06)" strokeDasharray="3 2.5" />
      </svg>
      <span aria-hidden className="absolute -bottom-1 -right-2 rotate-6 rounded-[3px] border border-[#2b2a25]/30 bg-[#f3ead0] px-1 py-0.5 font-mono text-[8px] font-semibold text-[#b3341f] shadow-sm">
        No. 0142
      </span>
    </span>
  )
}

// A short tape measure with the match marker on it: "how well you fit".
function MiniTape() {
  return (
    <svg viewBox="0 0 84 104" fill="none" stroke="currentColor" strokeWidth={1.6} className="h-20 w-16 text-text-secondary" aria-hidden>
      <rect x="6" y="38" width="72" height="28" rx="3" fill="rgb(var(--sage))" />
      <path d="M14 38v10M22 38v6M30 38v10M38 38v6M46 38v10M54 38v6M62 38v10M70 38v6" />
      <path d="M52 30l4 8h-8z" fill="rgb(var(--accent))" stroke="rgb(var(--accent))" />
    </svg>
  )
}

function HeroReceipt() {
  const b = EX.bullets[0]
  return (
    // The border is `stitchedEdge` from ui/tailor, written out: that file is a client module,
    // so a server page can't read its constants.
    <div className="relative">
      <div className="absolute -top-3.5 left-6 z-10 flex items-center gap-2 rounded-md border border-[#2b2a25]/25 bg-[#f3ead0] px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#1d1b16] shadow-sm">
        <span aria-hidden className="h-2 w-2 rounded-full border border-[#6b3b1f] bg-bg" />
        TICKET <span className="text-[#b3341f]">No. 0142</span>
      </div>
    <figure className="flex flex-col gap-5 rounded-panel border-2 border-dashed border-text/20 bg-surface p-6 pt-8 shadow-float sm:p-8 sm:pt-10">
      <div className="flex items-start justify-between gap-3">
        <DressForm className="hidden h-16 w-12 shrink-0 text-text-secondary sm:block" />
        <div className="mr-auto">
          <p className="font-serif text-2xl font-semibold text-text">Operations Coordinator</p>
          <p className="mt-1 text-sm text-text-muted">Tailoring a restaurant manager&apos;s resume</p>
        </div>
        <span className="mt-1.5 shrink-0 rounded-full bg-success-tint px-2.5 py-1 text-xs font-bold text-success">Invented: 0</span>
      </div>

      <div>
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold text-text-muted">Job match</span>
          <span className="tabular-nums text-text-muted">
            {EX.match.before}% <ArrowRight className="inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
            <span className="sr-only"> to </span>{" "}
            <strong className="font-serif text-xl font-semibold text-text">{EX.match.after}%</strong>
          </span>
        </p>
        <TapeMeasure value={EX.match.after} from={EX.match.before} size="sm" className="mt-2" />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm leading-relaxed text-text-muted">
          <span className="mr-1.5 text-xs font-semibold uppercase tracking-wide">Before</span>
          {b.before}
        </p>
        <ArrowRight className="h-4 w-4 rotate-90 text-text-muted" aria-hidden />
        <p className="flex gap-3 text-base leading-relaxed text-text">
          <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-inverse text-inverse-fg">
            <Check className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span>
            <span className="sr-only">After: </span>
            <JobWords text={b.after} words={b.jobWords} />
          </span>
        </p>
        <p className="pl-9 text-sm text-text-secondary">{b.why}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold text-text-muted">Kept from the original</span>
        {EX.factsKept.map((fact) => (
          <span key={fact} className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-semibold text-text">
            {fact}
          </span>
        ))}
      </div>

      <p className="flex gap-3 rounded-2xl bg-removed px-4 py-3.5 text-sm leading-relaxed text-text">
        <X className="mt-0.5 h-4 w-4 flex-none text-accent-strong" aria-hidden />
        <span>
          The job wants <strong className="font-semibold">{EX.notAdded[0]}</strong>. It isn&apos;t in the resume, so we didn&apos;t add it.
        </span>
      </p>
      <figcaption className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">Example</figcaption>
    </figure>
    </div>
  )
}
