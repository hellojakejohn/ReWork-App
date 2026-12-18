'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ExampleView } from '@/components/site/example-view'
import { groupQueue, type QueuePerson } from '@/lib/admin-queue'
import type { AdminTestimonial } from '@/lib/testimonials-server'
import type { AdminShare } from '@/lib/share-example-server'

type Kind = 'testimonial' | 'share'
const API: Record<Kind, string> = { testimonial: '/api/admin/testimonials', share: '/api/admin/share-examples' }
const send = (kind: Kind, method: 'POST' | 'DELETE', body: object) =>
  fetch(API[kind], { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

// Everything waiting for a yes, grouped by person: what they wrote about ReWork, and their
// job-specific before/afters. Dismiss removes an item for good (they can send a new one);
// your own test items can only be dismissed, never approved. Live items are listed below.
export function ApprovalQueuePanel() {
  const [testimonials, setTestimonials] = useState<AdminTestimonial[] | null>(null)
  const [shares, setShares] = useState<AdminShare[] | null>(null)
  const [people, setPeople] = useState<Record<string, QueuePerson>>({})
  const [confirmClear, setConfirmClear] = useState(false)

  const load = useCallback(async () => {
    const [t, s] = await Promise.all([fetch(API.testimonial), fetch(API.share)])
    const tb = await t.json().catch(() => ({}))
    const sb = await s.json().catch(() => ({}))
    setTestimonials(t.ok ? tb.testimonials : [])
    setShares(s.ok ? sb.examples : [])
    setPeople({ ...(tb.people ?? {}), ...(sb.people ?? {}) })
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API once on mount
    void load()
  }, [load])

  const approve = async (kind: Kind, id: string, approved: boolean) => {
    const res = await send(kind, 'POST', { id, approved })
    if (res.ok) toast.success(approved ? 'Approved. Live within about 10 minutes.' : 'Hidden.')
    else toast.error('Could not update.')
    await load()
  }
  const dismiss = async (items: { kind: Kind; id: string }[]) => {
    const results = await Promise.all(
      (['testimonial', 'share'] as const).map((kind) => {
        const ids = items.filter((i) => i.kind === kind).map((i) => i.id)
        return ids.length ? send(kind, 'DELETE', { ids }) : Promise.resolve(null)
      })
    )
    if (results.some((r) => r && !r.ok)) toast.error('Could not dismiss everything.')
    else toast.success(items.length === 1 ? 'Dismissed.' : `Dismissed ${items.length}.`)
    await load()
  }
  const clearAll = async () => {
    if (!confirmClear) return setConfirmClear(true)
    setConfirmClear(false)
    const results = await Promise.all((['testimonial', 'share'] as const).map((kind) => send(kind, 'DELETE', { pending: true })))
    if (results.some((r) => !r.ok)) toast.error('Could not clear the queue.')
    else toast.success('Cleared everything waiting.')
    await load()
  }

  if (testimonials === null || shares === null) {
    return (
      <section className="mb-8 rounded-card border border-border bg-surface p-4">
        <h2 className="font-serif text-2xl font-semibold text-text">Waiting for approval</h2>
        <p className="mt-3 text-sm text-text-muted">Loading...</p>
      </section>
    )
  }

  const groups = groupQueue(testimonials, shares, people)
  const waiting = groups.reduce((n, g) => n + g.testimonials.length + g.shares.length, 0)
  const liveTestimonials = testimonials.filter((t) => t.approved)
  const liveShares = shares.filter((x) => x.approved)

  return (
    <section className="mb-8 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-serif text-2xl font-semibold text-text">Waiting for approval{waiting ? ` (${waiting})` : ''}</h2>
        {waiting > 0 && (
          <>
            <Button size="sm" variant={confirmClear ? 'primary' : 'secondary'} onClick={() => void clearAll()}>
              {confirmClear ? `Yes, dismiss all ${waiting}` : 'Clear all waiting'}
            </Button>
            {confirmClear && (
              <Button size="sm" variant="text" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
            )}
          </>
        )}
      </div>
      <p className="mt-1 text-sm text-text-muted">Testimonials come from /testimonial, before/afters from the Result card. Nothing is public until you approve it. Read each one for anything that still identifies the person.</p>

      {waiting === 0 ? (
        <p className="mt-3 text-sm text-text-muted">Nothing waiting.</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {groups.map((g) => (
            <li key={g.key} className="rounded-card border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto text-sm font-semibold text-text">
                  {g.person.label}
                  {g.person.isAdmin && <span className="ml-2 text-xs font-medium text-warn">your own test</span>}
                </p>
                <Button
                  size="sm"
                  variant="text"
                  onClick={() => void dismiss([...g.testimonials.map((t) => ({ kind: 'testimonial' as const, id: t.id })), ...g.shares.map((x) => ({ kind: 'share' as const, id: x.id }))])}
                >
                  Dismiss all from them
                </Button>
              </div>

              {g.testimonials.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">What they said</p>
                  <ul className="mt-1 space-y-2">
                    {g.testimonials.map((t) => (
                      <li key={t.id} className="rounded-card bg-surface-raised p-3">
                        {t.before && <p className="text-xs text-text-muted">Before: {t.before}</p>}
                        <p className="text-sm text-text">&ldquo;{t.text}&rdquo;</p>
                        {t.result && <p className="text-xs text-text-muted">Result: {t.result}</p>}
                        <p className="mt-1 text-xs text-text-muted">
                          {t.firstName || 'No name'}
                          {t.role ? `, ${t.role}` : ''} · {t.avatarUrl ? 'photo' : 'no photo'} · {new Date(t.createdAt).toLocaleDateString()}
                        </p>
                        <div className="mt-2 flex gap-2">
                          {!g.person.isAdmin && <Button size="sm" onClick={() => void approve('testimonial', t.id, true)}>Approve</Button>}
                          <Button size="sm" variant="secondary" onClick={() => void dismiss([{ kind: 'testimonial', id: t.id }])}>Dismiss</Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {g.shares.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Job before/afters</p>
                  <ul className="mt-1 space-y-2">
                    {g.shares.map((x) => (
                      <li key={x.id} className="rounded-card bg-surface-raised p-3">
                        <ExampleView example={x} />
                        <p className="mt-2 text-xs text-text-muted">{x.hideOrgs ? 'orgs hidden' : 'orgs shown'} · {new Date(x.createdAt).toLocaleDateString()}</p>
                        <div className="mt-2 flex gap-2">
                          {!g.person.isAdmin && <Button size="sm" onClick={() => void approve('share', x.id, true)}>Approve</Button>}
                          <Button size="sm" variant="secondary" onClick={() => void dismiss([{ kind: 'share', id: x.id }])}>Dismiss</Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {(liveTestimonials.length > 0 || liveShares.length > 0) && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-text">Live now</h3>
          <ul className="mt-2 space-y-2">
            {liveTestimonials.map((t) => (
              <li key={t.id} className="flex items-start gap-2 rounded-card bg-surface-raised p-3">
                <p className="mr-auto text-sm text-text">&ldquo;{t.text}&rdquo; <span className="text-xs text-text-muted">{t.firstName || 'No name'}</span></p>
                <Button size="sm" variant="secondary" onClick={() => void approve('testimonial', t.id, false)}>Hide</Button>
              </li>
            ))}
            {liveShares.map((x) => (
              <li key={x.id} className="flex items-start gap-2 rounded-card bg-surface-raised p-3">
                <p className="mr-auto text-sm text-text">Before/after: {x.jobTitle}</p>
                <Button size="sm" variant="secondary" onClick={() => void approve('share', x.id, false)}>Hide</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
