// Job alerts with no account (client-safe): copy, input rules, criteria labels. Server side: src/lib/alerts.ts.
import { z } from 'zod'
import { countryBySlug, roleBySlug, stateBySlug } from '@/lib/role-pages'

/** Bump when the card's promise changes; each alert keeps the version it agreed to. */
export const ALERT_CONSENT_VERSION = 'alert-2026-12-28'
export const MAX_ALERTS_PER_EMAIL = 5
export const MAX_JOBS_PER_ALERT_EMAIL = 8

export const ALERT_FINE_PRINT = 'We email you once to confirm. Then only when there are new ones. One-tap unsubscribe.'
export const ALERT_DONE = 'Check your inbox and tap the link to turn it on.'
export const ALERT_SAVED_NOT_SENT = "Got it. We couldn't send the confirmation just now, so it may take a bit to reach you."

export const alertInput = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  role: z.string().trim().max(80),
  /** A state or country slug, or empty for anywhere. */
  place: z.string().trim().max(80).optional().default(''),
  from: z.enum(['page', 'fit']).optional().default('page'),
  /** Honeypot: hidden from people, bots fill it. */
  website: z.string().max(200).optional(),
})
export type AlertInput = z.infer<typeof alertInput>

/** The role and place if both are real pages, else null. */
export function alertCriteria(role: string, place: string): { roleTitle: string; placeName: string | null } | null {
  const r = roleBySlug(role)
  if (!r) return null
  if (!place) return { roleTitle: r.title, placeName: null }
  const p = stateBySlug(place) ?? countryBySlug(place)
  return p ? { roleTitle: r.title, placeName: p.name } : null
}

/** "Registered Nurse jobs in Minnesota". */
export function alertLabel(roleTitle: string, placeName: string | null): string {
  return placeName ? `${roleTitle} jobs in ${placeName}` : `${roleTitle} jobs`
}
