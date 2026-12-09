"use client"

// On the Result card: the best match not tailored yet, one tap away. Most people stop after
// their first tailor, and Free's 3 tailors only show Pro's value once they get to a second.
import { useEffect, useState } from "react"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { loadFeed, type FeedMatchDTO } from "./api"

const norm = (s: string) => s.trim().toLowerCase()

/** The first match that isn't this job and hasn't been tailored. Pure, so it's tested. */
export function pickNextMatch(matches: FeedMatchDTO[], current: { title: string; company: string }): FeedMatchDTO | null {
  return (
    matches.find((m) => !m.applicationId && !(norm(m.job.title) === norm(current.title) && norm(m.job.company) === norm(current.company))) ?? null
  )
}

export function NextMatch({ resumeId, current, onOpen }: { resumeId: string; current: { title: string; company: string }; onOpen: (matchId: string) => void }) {
  const [next, setNext] = useState<FeedMatchDTO | null>(null)
  useEffect(() => {
    let live = true
    void loadFeed(resumeId).then((r) => {
      if (live && r.ok && !r.unavailable) setNext(pickNextMatch(r.matches, current))
    })
    return () => {
      live = false
    }
    // current is the same job for this card's life
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId])
  if (!next) return null
  return (
    <div className="rounded-card border border-border bg-surface-raised p-3 text-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Next best match</p>
      <p className="mt-1 font-semibold text-text">{next.job.title}</p>
      <p className="text-text-muted">
        {next.job.company}
        {next.fit ? ` · ${next.fit} fit` : ""} · {next.score}% match
      </p>
      <Button size="sm" className="mt-2 w-full" onClick={() => onOpen(next.id)}>
        Tailor this one <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}
