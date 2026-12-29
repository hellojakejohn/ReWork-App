"use client"

// Mobile-only bar that follows the visitor down the long landing page (about ten screens on a
// phone) so the sign-up button is never a long scroll away. Shown once the hero buttons have
// scrolled out of view, hidden again when the closing button is on screen.
import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { SIGNUP_HREF } from "@/lib/upload-first"

export function StickyCta({ heroId, endId }: { heroId: string; endId: string }) {
  const [pastHero, setPastHero] = useState(false)
  const [atEnd, setAtEnd] = useState(false)

  useEffect(() => {
    const hero = document.getElementById(heroId)
    const end = document.getElementById(endId)
    if (!hero || !end) return
    const heroObs = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0))
    const endObs = new IntersectionObserver(([e]) => setAtEnd(e.isIntersecting))
    heroObs.observe(hero)
    endObs.observe(end)
    return () => {
      heroObs.disconnect()
      endObs.disconnect()
    }
  }, [heroId, endId])

  const show = pastHero && !atEnd
  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-200 sm:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <Button asChild size="lg" className="w-full">
        <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=sticky" : ""}`} tabIndex={show ? 0 : -1}>
          Find jobs that fit, free
        </Link>
      </Button>
    </div>
  )
}
