'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AdminTestimonial } from '@/lib/testimonials-server'

// Approve or hide testimonials. Approved ones show on the landing page within ~10 minutes.
export function TestimonialsPanel() {
  const [items, setItems] = useState<AdminTestimonial[] | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/testimonials')
    const body = await res.json().catch(() => ({}))
    setItems(res.ok ? body.testimonials : [])
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API once on mount
    void load()
  }, [load])

  const set = async (id: string, approved: boolean) => {
    const res = await fetch('/api/admin/testimonials', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, approved }) })
    if (res.ok) {
      toast.success(approved ? 'Approved. Live within about 10 minutes.' : 'Hidden.')
      await load()
    } else toast.error('Could not update.')
  }

  return (
    <section className="mb-8 rounded-card border border-border bg-surface p-4">
      <h2 className="font-serif text-2xl font-semibold text-text">Testimonials</h2>
      <p className="mt-1 text-sm text-text-muted">Users send these from /testimonial. Nothing shows on the site until you approve it.</p>
      {items === null ? (
        <p className="mt-3 text-sm text-text-muted">Loading...</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-text-muted">None yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((t) => (
            <li key={t.id} className="rounded-card bg-surface-raised p-3">
              {t.before && <p className="text-xs text-text-muted">Before: {t.before}</p>}
              <p className="text-sm text-text">&ldquo;{t.text}&rdquo;</p>
              {t.result && <p className="text-xs text-text-muted">Result: {t.result}</p>}
              <p className="mt-1 text-xs text-text-muted">
                {t.firstName || 'No name'}
                {t.role ? `, ${t.role}` : ''} · {t.avatarUrl ? 'photo' : 'no photo'} · {t.approved ? 'LIVE' : 'pending'}
              </p>
              <div className="mt-2 flex gap-2">
                {t.approved ? (
                  <Button size="sm" variant="secondary" onClick={() => void set(t.id, false)}>Hide</Button>
                ) : (
                  <Button size="sm" onClick={() => void set(t.id, true)}>Approve</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
