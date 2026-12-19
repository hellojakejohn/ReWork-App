"use client"

// PostHog funnels + session replay, off unless NEXT_PUBLIC_POSTHOG_KEY is set. Built to hold
// no personal data: every text and input is masked in recordings (resumes are on screen),
// no cookies or localStorage (memory persistence), people are identified by internal id only,
// and /admin is never recorded. Free tier: 1M events and 5,000 recordings a month.
import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import posthog from "posthog-js"

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"

let started = false

export function PostHogInit() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const userId = session?.user?.id
  const skip = !KEY || pathname?.startsWith("/admin")

  useEffect(() => {
    if (skip || started) return
    started = true
    posthog.init(KEY!, {
      api_host: HOST,
      persistence: "memory",
      person_profiles: "identified_only",
      capture_pageview: "history_change",
      autocapture: true,
      // Click events would otherwise carry the clicked element's text, and bullets and summaries on
      // screen are resume text. Funnels keep the click, the element type and the page.
      mask_all_text: true,
      disable_session_recording: false,
      session_recording: { maskAllInputs: true, maskTextSelector: "*" },
    })
  }, [skip])

  useEffect(() => {
    if (skip || !started || !userId) return
    posthog.identify(userId)
  }, [skip, userId])

  return null
}
