import type { Metadata } from "next"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { UnsubscribeButton } from "../unsubscribe-button"

export const metadata: Metadata = { title: "Unsubscribe | ReWork", robots: { index: false, follow: false } }

// For job alert emails (src/lib/alerts.ts). A button, not an unsubscribe on GET: mail scanners open every link.
export default async function AlertUnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  return (
    <div className="min-h-screen bg-bg text-text-secondary">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-text">Job alerts</h1>
        <p className="mt-4 leading-relaxed">Stop this job alert. One tap, and we won&apos;t write again.</p>
        <div className="mt-8">
          {t ? (
            <UnsubscribeButton token={t} endpoint="/api/alerts/unsubscribe" label="Unsubscribe" done="Done. You won't get this alert anymore." />
          ) : (
            <p className="text-text">This link is missing its code. Open the link from the email again.</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
