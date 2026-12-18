"use client"

// Browser-side PostHog capture. A no-op until PostHog is initialised (no key, or /admin).
import posthog from "posthog-js"

export function capture(name: string, props?: Record<string, string | number | boolean | undefined>): void {
  try {
    if (posthog.__loaded) posthog.capture(name, props)
  } catch {
    // analytics never breaks the app
  }
}
