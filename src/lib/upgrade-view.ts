// Props for the `upgrade_viewed` event. The reason is our own copy, clipped so a client
// can't stuff the events table.
export function upgradeViewProps(body: unknown): { reason: string; limit: boolean } {
  const raw = body && typeof body === 'object' && 'reason' in body ? (body as { reason: unknown }).reason : ''
  const reason = typeof raw === 'string' ? raw.trim().slice(0, 120) : ''
  return { reason: reason || 'button', limit: /used all|limit|reached/i.test(reason) }
}

/** Fire-and-forget from the browser. Never throws. */
export function reportUpgradeView(reason?: string): void {
  try {
    void fetch('/api/billing/viewed', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: reason ?? '' }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // analytics never blocks the UI
  }
}
