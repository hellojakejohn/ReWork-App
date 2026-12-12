import Link from "next/link"
import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { Menu } from "lucide-react"

// Every public link, in one place: desktop shows the first few inline, phones get all of
// them in the menu (a <details>, so no client JS).
const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/fit", label: "Fit check" },
  { href: "/check", label: "Job check" },
  { href: "/jobs", label: "Jobs by role" },
  { href: "/proof", label: "Proof" },
  { href: "/pricing", label: "Pricing" },
]

// Header for the public pages (landing, pricing, sign-in, legal). Server component, no client JS.
export function SiteHeader({ links = true }: { links?: boolean }) {
  return (
    <header className="bg-bg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
        <Link href="/" aria-label="ReWork home" className="-ml-1 rounded-input">
          <Logo height={56} priority className="sm:hidden" />
          <Logo height={104} priority className="hidden sm:inline-flex" />
        </Link>
        {links && (
          <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-2">
            <Link href="/#how-it-works" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text lg:inline">How it works</Link>
            <Link href="/fit" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text md:inline">Fit check</Link>
            <Link href="/check" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text md:inline">Job check</Link>
            <Link href="/jobs" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text lg:inline">Jobs</Link>
            <Link href="/proof" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text lg:inline">Proof</Link>
            <Link href="/pricing" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text sm:inline">Pricing</Link>
            <Link href="/auth/signin" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text sm:inline">Sign in</Link>
            <Button asChild variant="inverse" size="md" className="ml-1">
              <Link href="/auth/signin">Get started</Link>
            </Button>
            <details className="group relative sm:hidden">
              <summary aria-label="Menu" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full text-text-secondary hover:text-text [&::-webkit-details-marker]:hidden">
                <Menu className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 top-11 z-50 w-56 rounded-card border border-border bg-surface p-2 shadow-float">
                {NAV.map((n) => (
                  <Link key={n.href} href={n.href} className="block rounded-input px-3 py-2.5 text-text hover:bg-surface-raised">{n.label}</Link>
                ))}
                <Link href="/auth/signin" className="block rounded-input px-3 py-2.5 text-text hover:bg-surface-raised">Sign in / open app</Link>
              </div>
            </details>
          </nav>
        )}
      </div>
    </header>
  )
}
