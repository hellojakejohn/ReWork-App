"use client"

// "Share my before/after": opt-in, anonymized, previewed by the user, shown publicly only
// after Jake approves it. The server rebuilds and scrubs everything; this only picks options.
import { useCallback, useEffect, useState } from "react"
import { Share2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ExampleView } from "@/components/site/example-view"
import type { ShareExample } from "@/lib/share-example"

async function call(body: Record<string, unknown>, method: "POST" | "DELETE" = "POST") {
  try {
    const res = await fetch("/api/share/example", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    return { ok: res.ok, data: await res.json().catch(() => ({})) }
  } catch {
    // Offline or the request never landed: report it so spinners stop and nothing claims success.
    return { ok: false, data: { error: "Couldn't reach ReWork. Check your connection and try again." } }
  }
}

export function ShareExampleButton({ applicationId, className }: { applicationId: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<{ approved: boolean } | null>(null)
  const [hideOrgs, setHideOrgs] = useState(true)
  const [extras, setExtras] = useState("")
  const [example, setExample] = useState<ShareExample | null>(null)
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resets and checks the saved state when a different result opens
    setState(null)
    setDone(false)
    setExample(null)
    setPicked(null)
    setConsent(false)
    void fetch(`/api/share/example?applicationId=${encodeURIComponent(applicationId)}`)
      .then((r) => r.json())
      .then((d) => setState(d.share ?? null))
      .catch(() => undefined)
  }, [applicationId])

  const preview = useCallback(
    async (nextPicked: Set<string> | null) => {
      setBusy(true)
      const { ok, data } = await call({ applicationId, hideOrgs, extras, selectedIds: nextPicked ? [...nextPicked] : null })
      setBusy(false)
      if (!ok) return toast.error(data.error || "Could not build the preview.")
      setExample(data.example)
      if (!nextPicked) setPicked(new Set((data.example as ShareExample).changes.map((c) => c.id)))
    },
    [applicationId, hideOrgs, extras]
  )

  const toggle = (id: string) => {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  const submit = async () => {
    setBusy(true)
    const { ok, data } = await call({ applicationId, hideOrgs, extras, selectedIds: picked ? [...picked] : null, submit: true, consent })
    setBusy(false)
    if (!ok) return toast.error(data.error || "Could not save that.")
    setDone(true)
    setState({ approved: false })
  }

  const withdraw = async () => {
    setBusy(true)
    const { ok, data } = await call({ applicationId }, "DELETE")
    setBusy(false)
    // Only say it's gone when the server says so: this is a public page with their resume on it.
    if (!ok) return toast.error(data.error || "Couldn't take it down. Please try again.")
    setState(null)
    setOpen(false)
    toast.success("Taken down.")
  }

  return (
    <>
      <Button variant="secondary" size="sm" className={className} onClick={() => setOpen(true)}>
        <Share2 className="h-4 w-4" /> {state ? (state.approved ? "Shared publicly" : "Share pending review") : "Share my before/after"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Share my before/after</DialogTitle>
            <DialogDescription>
              Show how ReWork changed your bullets, anonymously. Your name, email, phone, address and links are always removed. Nothing goes public until you submit it and ReWork approves it.
            </DialogDescription>
          </DialogHeader>
          {done ? (
            <div className="space-y-3 text-sm text-text-secondary">
              <p className="text-text">Thanks. It&apos;s waiting for review and goes live on the Proof page once approved.</p>
              <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>Close</Button>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="flex items-start gap-2 text-sm text-text-secondary">
                <input type="checkbox" className="mt-1" checked={hideOrgs} onChange={(e) => { setHideOrgs(e.target.checked); setExample(null) }} />
                <span>Also hide employer, school, project and city names</span>
              </label>
              <div>
                <label htmlFor="share-extras" className="text-sm font-semibold text-text">Anything else to hide? (optional)</label>
                <Textarea id="share-extras" rows={2} value={extras} onChange={(e) => { setExtras(e.target.value); setExample(null) }} placeholder="A client or product name, one per line" className="mt-1" />
              </div>
              <Button size="sm" variant={example ? "secondary" : "inverse"} loading={busy && !example} onClick={() => void preview(null)}>
                {example ? "Refresh preview" : "Preview what would be public"}
              </Button>
              {example && picked && (
                <div className="space-y-3">
                  <p className="text-xs text-text-muted">This is exactly what people would see. Untick any bullet you want to keep private. Check it over: if anything still identifies you, untick it or add it above.</p>
                  <ExampleView example={{ ...example, changes: example.changes }} picked={picked} onToggle={toggle} />
                  <label className="flex items-start gap-2 text-sm text-text-secondary">
                    <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>I&apos;ve checked this preview and ReWork can show it publicly. I can take it down any time.</span>
                  </label>
                  <Button disabled={!consent || picked.size === 0} loading={busy} onClick={() => void submit()}>Submit for review</Button>
                </div>
              )}
              {state && (
                <p className="text-xs text-text-muted">
                  You already shared this one ({state.approved ? "live" : "pending review"}).{" "}
                  <button type="button" className="underline hover:text-text" onClick={() => void withdraw()}>Take it down</button>
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
