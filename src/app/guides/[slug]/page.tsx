import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { InfoPage, Section } from "@/components/site/info-page"
import { Button } from "@/components/ui/button"
import { GUIDES, guideBySlug } from "@/lib/guides"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamicParams = false
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }))

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guideBySlug((await params).slug)
  if (!g) return {}
  const url = `/guides/${g.slug}`
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: url },
    openGraph: { ...OG_DEFAULTS, title: `${g.title} | ReWork`, description: g.description, url },
    twitter: { ...TWITTER_DEFAULTS, title: `${g.title} | ReWork`, description: g.description },
  }
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideBySlug((await params).slug)
  if (!g) notFound()
  const others = GUIDES.filter((o) => o.slug !== g.slug)
  return (
    <InfoPage eyebrow="Guide" title={g.h1} intro={g.intro} faqs={g.faqs} note="Examples are illustrations. Every number in a tailored line is already in the original.">
      <Section title="Step by step">
        <ol className="space-y-3">
          {g.steps.map((s, i) => (
            <li key={s.title} className="rounded-card bg-surface p-4">
              <p className="font-semibold text-text">
                {i + 1}. {s.title}
              </p>
              <p className="mt-1 text-sm">{s.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={`Example: ${g.example.job}`}>
        <div className="overflow-hidden rounded-card bg-surface text-sm">
          <div className="border-b border-border p-4">
            <p className="text-xs font-semibold text-text-muted">Before</p>
            <p className="mt-1">{g.example.before}</p>
          </div>
          <div className="p-4">
            <p className="text-xs font-semibold text-success">After</p>
            <p className="mt-1 text-text">{g.example.after}</p>
            <p className="mt-3 text-xs text-text-muted">{g.example.why}</p>
          </div>
        </div>
      </Section>

      <div className="rounded-card border border-border bg-surface p-5">
        <p className="font-semibold text-text">Do it on your own resume</p>
        <p className="mt-1 text-sm text-text-secondary">Free to start. Every change is checked against your original, and you accept or revert each one.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={g.cta.href}>{g.cta.label}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={g.cta.secondaryHref}>{g.cta.secondaryLabel}</Link>
          </Button>
        </div>
      </div>

      <Section title="More guides">
        <ul className="space-y-1">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/guides/${o.slug}`} className="text-text underline underline-offset-4 hover:text-accent-strong">
                {o.title}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </InfoPage>
  )
}
