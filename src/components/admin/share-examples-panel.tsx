'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ExampleView } from '@/components/site/example-view'
import type { AdminShare } from '@/lib/share-example-server'

// Approve or hide shared before/afters. Approved ones show on /proof within ~10 minutes.
// Read each one before approving: the scrubber is deterministic but you are the last gate.
export function ShareExamplesPanel() {
  const [items, setItems] = useState<AdminShare[] | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/share-examples')
    const body = await res.json().catch(() => ({}))
    setItems(res.ok ? body.examples : [])
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API once on mount
    void load()
  }, [load])

  const set = async (id: string, approved: boolean) => {
    const res = await fetch('/api/admin/share-examples', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, approved }) })
    if (res.ok) {
      toast.success(approved ? 'Approved. Live within about 10 minutes.' : 'Hidden.')
      await load()
    } else toast.error('Could not update.')
  }

  return (
    <section className="mb-8 rounded-card border border-border bg-surface p-4">
      <h2 className="font-serif text-2xl font-semibold text-text">Shared before/afters</h2>
      <p className="mt-1 text-sm text-text-muted">Users opt in from the Result card and preview the redacted version. Nothing shows on /proof until you approve it. Read for anything that still identifies them.</p>
      {items === null ? (
        <p className="mt-3 text-sm text-text-muted">Loading...</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-text-muted">None yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((x) => (
            <li key={x.id} className="rounded-card bg-surface-raised p-3">
              <ExampleView example={x} />
              <p className="mt-2 text-xs text-text-muted">{x.hideOrgs ? 'orgs hidden' : 'orgs shown'} · {x.approved ? 'LIVE' : 'pending'}</p>
              <div className="mt-2 flex gap-2">
                {x.approved ? <Button size="sm" variant="secondary" onClick={() => void set(x.id, false)}>Hide</Button> : <Button size="sm" onClick={() => void set(x.id, true)}>Approve</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
