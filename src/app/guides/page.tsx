import type { Metadata } from "next"
import Link from "next/link"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { GUIDES } from "@/lib/guides"

export const metadata: Metadata = {
  title: "Resume guides",
  description: "Plain guides to tailoring a resume to a job description, matching keywords honestly, and checking whether a job is a fit.",
  alternates: { canonical: "/guides" },
}

export default function GuidesIndex() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-text sm:text-5xl">Resume guides</h1>
        <ul className="mt-8 space-y-3">
          {GUIDES.map((g, i) => (
            <li key={g.slug}>
              <Link href={`/guides/${g.slug}`} className="block rounded-card border border-dashed border-text/20 bg-surface p-5 hover:bg-surface-raised">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">Guide {String(i + 1).padStart(2, "0")}</span>
                <span className="mt-1 block font-semibold text-text">{g.title}</span>
                <span className="mt-1 block text-sm text-text-secondary">{g.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  )
}
