// Public fit check: "Take your measurements". No account, nothing saved.
// The form and result are a client component (src/components/site/fit-check.tsx).
import type { Metadata } from "next"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { FitCheck, type StartingJob } from "@/components/site/fit-check"
import { prisma } from "@/lib/prisma"
import { publicSource } from "@/lib/feed/sources"
import { fetchDescription } from "@/lib/feed/match"
import { savedResumeText } from "@/lib/public-fit"
import { FitScene } from "@/components/site/shop-art"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

const TITLE = "Take your measurements: how well does your resume fit this job?"
const CARD = { url: "/api/og/fit", width: 1200, height: 630, alt: "Free resume fit check: see how your resume matches a job" }
const DESCRIPTION =
  "Paste a job post, add your resume, and see your fit in seconds: the skills you match, the ones you have in other words, and what's missing. Free, no sign-up, your resume is never saved."

export const metadata: Metadata = {
  title: "Free resume vs job description match checker",
  description: DESCRIPTION,
  alternates: { canonical: "/fit" },
  openGraph: { ...OG_DEFAULTS, title: TITLE, description: DESCRIPTION, url: "/fit", images: [CARD] },
  twitter: { ...TWITTER_DEFAULTS, title: TITLE, description: DESCRIPTION, images: [CARD.url] },
}

const FAQ = [
  {
    q: "How does the fit check work?",
    a: "ReWork reads the job post and picks the 10 to 20 skills and keywords it cares about, most important first. Then it looks for each one in your resume: the exact words, the same skill said in other words, and what is missing.",
  },
  {
    q: "Do you save my resume or the job?",
    a: "No. Your resume is read on our server to look for the skills and is never saved and never sent to an AI. The job post is sent to Anthropic's Claude API to list its skills (Anthropic doesn't train on API data) and is not saved either, but the list of skills it returns is kept for 30 days under a one-way hash of the post, so the same post always scores the same. We count that a check ran, plus a one-way hash of your IP address and the date to stop abuse. It can't be turned back into your IP. Details are on the privacy page.",
  },
  {
    q: "Is it an ATS score?",
    a: "No. Nobody outside an employer's own system can honestly promise an ATS score. This shows how your resume lines up with what the job asks for, in plain words, so you can see what to fix.",
  },
  {
    q: "What do I do about the missing skills?",
    a: "If you really have a skill, say it in the job's words. If you don't, leave it out: adding things you never did costs you in the interview. ReWork's tailor only uses your real experience and asks you for anything it can't confirm.",
  },
]

const MAX_JOB_CHARS = 12_000

/** An open job from our feed, for "Check my fit" on the role pages. Adzuna ads stay off public pages. */
async function startingJob(id: string | undefined): Promise<StartingJob | null> {
  if (!id || id.length > 200) return null
  try {
    const j = await prisma.job.findFirst({
      where: { id, closedAt: null, ...publicSource },
      select: { id: true, title: true, company: true, description: true, url: true },
    })
    if (!j) return null
    const label = `${j.title} at ${j.company}`
    let description = j.description
    // Workday and SmartRecruiters jobs get their text on first use; fetch and keep it, once.
    if (!description) {
      const got = await fetchDescription(j, fetch)
      if (!got) return { label, text: "" }
      description = got.description
      await prisma.job.update({ where: { id: j.id }, data: { description, payLabel: got.payLabel } })
    }
    if (description.trim().length < 200) return { label, text: "" }
    return { label, text: `${j.title}\n${j.company}\n\n${description}`.slice(0, MAX_JOB_CHARS) }
  } catch {
    return null
  }
}

/** The signed-in person's saved resume name, so the check can skip the upload. */
async function savedResumeName(): Promise<string | null> {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return null
    const r = await prisma.resume.findFirst({
      where: { userId: session.user.id, isActive: true, hiddenAt: null },
      orderBy: { updatedAt: "desc" },
      select: { title: true, originalFileName: true, originalContent: true },
    })
    if (!r || savedResumeText(r.originalContent).trim().length < 200) return null
    return r.title || r.originalFileName || "your resume"
  } catch {
    return null
  }
}

export default async function FitPage({ searchParams }: { searchParams: Promise<{ job?: string | string[] }> }) {
  const raw = (await searchParams).job
  const [start, saved] = await Promise.all([startingJob(typeof raw === "string" ? raw : undefined), savedResumeName()])
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="max-w-2xl">
          <span className="rounded-full bg-sage px-3.5 py-2 text-sm font-semibold text-text">{saved ? "Free. Uses your saved resume. Nothing new is stored." : "Free. No sign-up. Your resume is never saved."}</span>
          <h1 className="mt-6 font-serif text-5xl font-medium leading-[1.05] tracking-tight text-text sm:text-6xl">Take your measurements</h1>
          <p className="mt-5 text-lg leading-relaxed text-text-secondary">
            Before you apply, see how well your resume fits the job: what fits already, what you have in other words, and what needs
            alterations.
          </p>
        </div>
        <FitScene className="hidden lg:block" />
        </div>
        <FitCheck startingJob={start} savedResume={saved} />
        <section className="mt-16 max-w-3xl space-y-6" aria-label="Questions">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h2 className="font-serif text-2xl font-semibold text-text">{f.q}</h2>
              <p className="mt-2 leading-relaxed text-text-secondary">{f.a}</p>
            </div>
          ))}
        </section>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      </main>
      <SiteFooter />
    </div>
  )
}
