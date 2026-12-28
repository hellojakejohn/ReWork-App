import type { Metadata } from "next"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { UnsubscribeButton } from "@/app/unsubscribe/unsubscribe-button"

export const metadata: Metadata = { title: "Confirm job alert | ReWork", robots: { index: false, follow: false } }

// The link in the confirmation email. A button, not a confirm on GET: mail scanners open every link.
export default async function AlertConfirmPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  return (
    <div className="min-h-screen bg-bg text-text-secondary">
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-text">Turn on your job alert</h1>
        <p className="mt-4 leading-relaxed">One tap and we&apos;ll email you when new jobs show up. Only when there&apos;s something new, and every email has a one-tap unsubscribe.</p>
        <div className="mt-8">
          {t ? (
            <UnsubscribeButton token={t} endpoint="/api/alerts/confirm" label="Yes, email me new jobs" done="You're on. We'll email you when new jobs show up." />
          ) : (
            <p className="text-text">This link is missing its code. Open the link from the email again.</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
