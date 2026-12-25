"use client"

// The invite link, where free people actually are: the out-of-tailors wall and the Result
// card. It was only in the account menu, and nobody has used it. When a friend finishes their
// first tailor, both get REFERRAL_DAYS of Pro (src/lib/referrals.ts).
import { useEffect, useState } from "react"
import { Copy, Gift } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ReferralInfo {
  available: boolean
  link?: string
  days?: number
}

export function InviteOffer({ lead, className, compact }: { lead?: string; className?: string; compact?: boolean }) {
  const [info, setInfo] = useState<ReferralInfo | null>(null)
  useEffect(() => {
    let live = true
    fetch("/api/referrals")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ReferralInfo | null) => live && setInfo(data))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  if (!info?.available || !info.link) return null
  const link = info.link
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copied. Send it to someone who's job hunting.")
    } catch {
      toast.error(`Couldn't copy. Your link: ${link}`)
    }
  }
  if (compact)
    return (
      <button type="button" onClick={() => void copy()} className={cn("flex w-full items-center justify-center gap-1.5 text-xs underline-offset-2 hover:underline", className)}>
        <Gift className="h-3.5 w-3.5" /> Copy invite link: you both get {info.days ?? 7} days of Pro
      </button>
    )
  return (
    <div className={cn("flex flex-wrap items-center gap-2 text-xs text-text-muted", className)}>
      <Gift className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-[12rem] flex-1">
        {lead ? `${lead} ` : ""}Know someone job hunting? When they tailor their first resume, you both get {info.days ?? 7} days of Pro.
      </span>
      <Button variant="secondary" size="sm" onClick={() => void copy()}>
        <Copy className="h-3.5 w-3.5" /> Copy invite link
      </Button>
    </div>
  )
}
