"use client"

// One Share button on the tag opens this: the card as it will look when posted, the post
// buttons, then the quieter extras (share the before/after as an example, the invite link).
import { useState } from "react"
import { Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ShareButtons } from "@/components/ui/share-button"
import { shareImagePath, type ShareCard } from "@/lib/share"
import { ShareExampleButton } from "./share-example-modal"
import { InviteOffer } from "./invite-offer"

export function ShareSheet({ card, applicationId, isPro }: { card: ShareCard; applicationId: string; isPro: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="inverse" size="sm" className="w-full" onClick={() => setOpen(true)}>
        <Share2 className="h-4 w-4" /> Share
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Share preview</DialogTitle>
            <DialogDescription>This is the card people see. Only the numbers go on it: no name, job or resume.</DialogDescription>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element -- generated card image */}
          <img src={shareImagePath(card)} alt="Your alteration tag, as it will look when shared" width={1200} height={630} className="w-full rounded-card border border-border" />
          <ShareButtons card={card} />
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Or</p>
            <ShareExampleButton applicationId={applicationId} className="w-full" />
            {!isPro && <InviteOffer compact />}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
