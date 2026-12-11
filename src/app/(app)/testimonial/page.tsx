"use client"

// "What did ReWork do for you?" One short answer, saved as pending until Jake approves it.
import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { BEFORE_QUESTION, MAX_ROLE_CHARS, MAX_SIDE_CHARS, MAX_TESTIMONIAL_CHARS, RESULT_QUESTION, TESTIMONIAL_QUESTION } from "@/lib/testimonials"

export default function TestimonialPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [before, setBefore] = useState("")
  const [text, setText] = useState("")
  const [result, setResult] = useState("")
  const [role, setRole] = useState("")
  const [useAvatar, setUseAvatar] = useState(false)
  const [consent, setConsent] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    document.title = "Your words · ReWork"
    if (status === "unauthenticated") router.push("/auth/signin?callbackUrl=%2Ftestimonial")
  }, [status, router])

  useEffect(() => {
    if (status !== "authenticated") return
    void fetch("/api/testimonial")
      .then((r) => r.json())
      .then((d) => {
        if (d?.testimonial) {
          setBefore(d.testimonial.before)
          setText(d.testimonial.text)
          setResult(d.testimonial.result)
          setRole(d.testimonial.role)
          setUseAvatar(d.testimonial.useAvatar)
        }
      })
      .catch(() => undefined)
  }, [status])

  const first = (session?.user?.name ?? "").trim().split(/\s+/)[0]

  const submit = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/testimonial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ before, text, result, role, useAvatar, consent }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || "Could not save that.")
        return
      }
      setDone(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg text-text">
    <SiteHeader />
    <main className="mx-auto max-w-xl px-4 pb-16 pt-6 sm:pt-10">
      {done ? (
        <div className="mt-10">
          <h1 className="font-serif text-4xl font-medium text-text">Thank you{first ? `, ${first}` : ""}.</h1>
          <p className="mt-3 text-lg text-text-secondary">I read every one. If it goes on the site, you&apos;ll see it on the homepage within a few minutes of me approving it.</p>
          <Button className="mt-6" onClick={() => router.push("/dashboard")}>Back to ReWork</Button>
        </div>
      ) : (
        <>
          <h1 className="mt-10 font-serif text-4xl font-medium leading-tight text-text">Three quick questions</h1>
          <p className="mt-3 text-text-secondary">One or two sentences each, in your own words. Only the middle one is required. The honest version, good or bad, is the most useful.</p>
          <div className="mt-6 space-y-5">
            <div>
              <Label htmlFor="t-before">{BEFORE_QUESTION}</Label>
              <Textarea id="t-before" value={before} onChange={(e) => setBefore(e.target.value)} maxLength={MAX_SIDE_CHARS} rows={2} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="t-text">{TESTIMONIAL_QUESTION}</Label>
              <Textarea id="t-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TESTIMONIAL_CHARS} rows={4} className="mt-1" />
              <p className="mt-1 text-xs text-text-muted">{text.length} / {MAX_TESTIMONIAL_CHARS}</p>
            </div>
            <div>
              <Label htmlFor="t-result">{RESULT_QUESTION}</Label>
              <Textarea id="t-result" value={result} onChange={(e) => setResult(e.target.value)} maxLength={MAX_SIDE_CHARS} rows={2} className="mt-1" />
            </div>
            <div>
              <Label htmlFor="t-role">What you do (optional)</Label>
              <Input id="t-role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={MAX_ROLE_CHARS} placeholder="Marketing operations, job hunting" className="mt-1" />
            </div>
            <label className="flex items-start gap-2 text-sm text-text-secondary">
              <input type="checkbox" checked={useAvatar} onChange={(e) => setUseAvatar(e.target.checked)} className="mt-1" />
              <span>Show my Google profile photo next to it</span>
            </label>
            <label className="flex items-start gap-2 text-sm text-text-secondary">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
              <span>You can show this on rework.careers with my first name{first ? ` (${first})` : ""}. I can ask you to take it down any time.</span>
            </label>
            <Button onClick={() => void submit()} disabled={saving || !consent || text.trim().length < 10} loading={saving}>Send</Button>
          </div>
        </>
      )}
    </main>
    <SiteFooter />
    </div>
  )
}
