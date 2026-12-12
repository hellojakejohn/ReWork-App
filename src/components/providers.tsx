"use client"

import { SessionProvider } from "next-auth/react"
import { FeedbackProvider } from "@/contexts/feedback-context"
import { PostHogInit } from "@/components/posthog-init"

interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider>
      <PostHogInit />
      <FeedbackProvider>
        {children}
      </FeedbackProvider>
    </SessionProvider>
  )
}