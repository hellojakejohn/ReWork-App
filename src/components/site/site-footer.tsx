import Link from "next/link"
import { CONTACT_EMAIL } from "@/lib/plans"

// Footer for the public pages (landing, pricing, sign-in, terms, privacy). Server component.
export function SiteFooter() {
  return (
    <footer className="bg-bg">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 border-t border-border py-8 text-sm text-text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} ReWork. Made in Saint Paul, MN.</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/pricing" className="underline-offset-4 hover:text-text hover:underline">Pricing</Link>
            <Link href="/fit" className="underline-offset-4 hover:text-text hover:underline">Fit check</Link>
            <Link href="/check" className="underline-offset-4 hover:text-text hover:underline">Job check</Link>
            <Link href="/jobs" className="underline-offset-4 hover:text-text hover:underline">Jobs by role</Link>
            <Link href="/#who" className="underline-offset-4 hover:text-text hover:underline">Who it&apos;s for</Link>
            <Link href="/guides" className="underline-offset-4 hover:text-text hover:underline">Guides</Link>
            <Link href="/proof" className="underline-offset-4 hover:text-text hover:underline">Proof</Link>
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
