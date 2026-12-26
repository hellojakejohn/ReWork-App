// When the monthly free counters (tailors, cover letters, answers, interview prep) reset: 00:00 UTC
// on the 1st (6 PM Central the evening before, in winter). Pure, so cards and routes share one line.

/** The first moment of the next UTC month. */
export function nextMonthlyReset(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
}

/** "Resets Jan 1." for a limit wall. */
export function monthlyResetNote(now = new Date()): string {
  const d = nextMonthlyReset(now)
  return `Resets ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}.`
}
