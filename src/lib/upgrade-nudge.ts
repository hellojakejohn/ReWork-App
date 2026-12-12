// Upgrade nudges for the $9 Sprint pass: where one was shown and clicked, so the Monday
// growth run can see which moments convert. `where` is our own small set, never free text.
export const NUDGE_PLACES = ['result_strong_match', 'limit_sheet'] as const
export type NudgePlace = (typeof NUDGE_PLACES)[number]
export type NudgeAction = 'shown' | 'click'

/** Props for the `upgrade_nudge` event, or null for a body we don't recognise. */
export function nudgeProps(body: unknown): { where: NudgePlace; action: NudgeAction } | null {
  if (!body || typeof body !== 'object') return null
  const { where, action } = body as { where?: unknown; action?: unknown }
  if (!NUDGE_PLACES.includes(where as NudgePlace)) return null
  if (action !== 'shown' && action !== 'click') return null
  return { where: where as NudgePlace, action }
}

/** The `from` tag on checkout_started: which surface the buyer came from. Unknown becomes 'other'. */
export function checkoutFrom(raw: unknown): string {
  return typeof raw === 'string' && /^[a-z_]{1,32}$/.test(raw) ? raw : 'other'
}

/** Fire-and-forget from the browser. Never throws. */
export function reportNudge(where: NudgePlace, action: NudgeAction): void {
  try {
    void fetch('/api/billing/nudge', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ where, action }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // analytics never blocks the UI
  }
}
