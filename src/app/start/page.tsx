// "Upload first, sign in after": the landing page's main button lands here. Drop a resume, get a
// free no-AI first look, then sign in to see matches. The form is a client component
// (src/components/site/start-upload.tsx); the resume stays in the visitor's tab until sign-in.
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { StartUpload } from "@/components/site/start-upload"
import { FREE_FEED_MATCHES, FREE_TAILORS_PER_MONTH } from "@/lib/plans"

export const metadata: Metadata = {
  title: "Start with your resume",
  description: "Drop your resume, see a first look right away, then sign in to find open jobs that fit it.",
  alternates: { canonical: "/start" },
  robots: { index: false },
}

export default async function StartPage() {
  const session = await getServerSession(authOptions).catch(() => null)
  if (session?.user?.id) redirect("/dashboard")
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <span className="rounded-full bg-sage px-3.5 py-2 text-sm font-semibold text-text">Step 1 of 2: your measurements</span>
        <h1 className="mt-6 font-serif text-4xl font-medium leading-[1.05] tracking-tight text-text sm:text-5xl">Start with your resume</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">
          Drop it here, see a first look right away, then sign in to get your top {FREE_FEED_MATCHES} job matches and {FREE_TAILORS_PER_MONTH} tailors a month.
        </p>
        <div className="mt-8">
          <StartUpload />
        </div>
        <p className="mt-6 text-sm text-text-muted">
          Just want to test a job first? <a href="/fit" className="font-semibold text-accent-strong underline underline-offset-4">Check your fit, no sign-up</a>.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
