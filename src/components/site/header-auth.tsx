"use client"

// The signed-in / signed-out end of the public header. The pages stay static (no server
// session read), so this asks NextAuth's session endpoint after load. Signed out is what
// renders first and what crawlers see; a signed-in visitor gets Dashboard + an account menu.
import { SIGNUP_HREF } from "@/lib/upload-first"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

interface Who {
  name: string
  email: string
}

function useWho(): Who | null {
  const [who, setWho] = useState<Who | null>(null)
  useEffect(() => {
    let live = true
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (live && s?.user) setWho({ name: s.user.name ?? "", email: s.user.email ?? "" })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return who
}

const initials = (who: Who) =>
  (who.name || who.email || "?")
    .split(/[\s@.]+/)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")

/** Desktop: "Sign in" + "Get started", or "Dashboard" + the account menu. */
export function HeaderAuthLinks() {
  const who = useWho()
  if (!who) {
    return (
      <>
        <Link href="/auth/signin" className="hidden rounded-full px-3 py-2 text-text-secondary hover:text-text sm:inline">Sign in</Link>
        <Button asChild variant="inverse" size="md" className="ml-1">
          <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=header" : ""}`}>Get started</Link>
        </Button>
      </>
    )
  }
  return (
    <>
      <Button asChild variant="inverse" size="md" className="ml-1">
        <Link href="/dashboard">Dashboard</Link>
      </Button>
      <details className="group relative">
        <summary aria-label="Account menu" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full bg-inverse text-sm font-semibold text-inverse-fg [&::-webkit-details-marker]:hidden">
          {initials(who)}
        </summary>
        <div className="absolute right-0 top-11 z-50 w-60 rounded-card border border-border bg-surface p-2 shadow-float">
          <div className="px-3 py-2">
            {who.name && <p className="truncate text-sm font-semibold text-text">{who.name}</p>}
            <p className="truncate text-xs text-text-muted">{who.email}</p>
          </div>
          <Link href="/dashboard" className="block rounded-input px-3 py-2.5 text-sm text-text hover:bg-surface-raised">Dashboard</Link>
          <Link href="/dashboard/tracker" className="block rounded-input px-3 py-2.5 text-sm text-text hover:bg-surface-raised">Tracker</Link>
          <Link href="/pricing" className="block rounded-input px-3 py-2.5 text-sm text-text hover:bg-surface-raised">Plan and billing</Link>
          <Link href="/api/auth/signout" className="block rounded-input px-3 py-2.5 text-sm text-text hover:bg-surface-raised">Sign out</Link>
        </div>
      </details>
    </>
  )
}

/** The phone menu's last row. */
export function MenuAuthLink() {
  const who = useWho()
  return (
    <Link href={who ? "/dashboard" : "/auth/signin"} className="block rounded-input px-3 py-2.5 text-text hover:bg-surface-raised">
      {who ? "Dashboard" : "Sign in / open app"}
    </Link>
  )
}
