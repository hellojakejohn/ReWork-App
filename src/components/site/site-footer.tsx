import Link from "next/link"
import { CONTACT_EMAIL } from "@/lib/plans"

// Footer for the public pages (landing, pricing, sign-in, terms, privacy). Server component.
export function SiteFooter() {
  return (
    <footer className="bg-bg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 border-t border-border py-8 text-sm text-text-muted xl:flex-row xl:items-center">
          <p className="whitespace-nowrap">© {new Date().getFullYear()} ReWork. Made in Saint Paul, MN.</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 xl:justify-end xl:gap-x-4">
            <Link href="/pricing" className="underline-offset-4 hover:text-text hover:underline">Pricing</Link>
            <Link href="/fit" className="underline-offset-4 hover:text-text hover:underline">Fit check</Link>
            <Link href="/check" className="underline-offset-4 hover:text-text hover:underline">Job check</Link>
            <Link href="/jobs" className="underline-offset-4 hover:text-text hover:underline">Browse jobs</Link>
            <Link href="/companies" className="underline-offset-4 hover:text-text hover:underline">Companies</Link>
            <Link href="/hiring" className="underline-offset-4 hover:text-text hover:underline">Who&apos;s hiring</Link>
            <Link href="/pay-transparency-by-state" className="underline-offset-4 hover:text-text hover:underline">Pay by state</Link>
            <Link href="/h1b-sponsors-hiring" className="underline-offset-4 hover:text-text hover:underline">H-1B sponsors</Link>
            <Link href="/visa-sponsorship-jobs" className="underline-offset-4 hover:text-text hover:underline">Visa jobs</Link>
            <Link href="/ghost-jobs" className="underline-offset-4 hover:text-text hover:underline">Ghost jobs</Link>
            <Link href="/#who" className="underline-offset-4 hover:text-text hover:underline">Who it&apos;s for</Link>
            <Link href="/guides" className="underline-offset-4 hover:text-text hover:underline">Guides</Link>
            <Link href="/proof" className="underline-offset-4 hover:text-text hover:underline">Proof</Link>
            <Link href="/compare" className="underline-offset-4 hover:text-text hover:underline">Compare</Link>
            <Link href="/featured" className="underline-offset-4 hover:text-text hover:underline">As seen on</Link>
            <Link href="/privacy" className="underline-offset-4 hover:text-text hover:underline">Privacy</Link>
            <Link href="/terms" className="underline-offset-4 hover:text-text hover:underline">Terms</Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline-offset-4 hover:text-text hover:underline">Contact</a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
