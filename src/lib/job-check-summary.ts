// The headline on a /check result. Pasted text with no link can't be tied to the employer's
// own listing, so a clean text-only result says what we actually checked (the text) and
// carries an "unverified" flag instead of calling it a real opening.
export interface CheckSummaryInput {
  scam: unknown[]
  ghost: unknown[]
  board: { open: boolean } | null
  fromLink: boolean
}

export interface CheckSummary {
  title: string
  tone: 'bad' | 'warn' | 'good'
  /** Shown beside the headline when we never saw the employer's listing. */
  flag: string | null
}

export const UNVERIFIED_FLAG = 'Employer listing unverified'

export function checkSummary(r: CheckSummaryInput): CheckSummary {
  const flag = r.fromLink ? null : UNVERIFIED_FLAG
  if (r.scam.length > 0) return { title: `${r.scam.length} scam sign${r.scam.length === 1 ? '' : 's'}. Be careful with this one.`, tone: 'bad', flag }
  if (r.board && !r.board.open) return { title: "This job is off the employer's own board.", tone: 'warn', flag }
  if (r.ghost.length >= 2) return { title: `${r.ghost.length} ghost-job signs. Worth a closer look before you apply.`, tone: 'warn', flag }
  if (r.ghost.length === 1) return { title: 'One thing to know before you apply.', tone: 'warn', flag }
  if (!r.fromLink) return { title: 'No red flags in the text.', tone: 'good', flag }
  return { title: 'Nothing stood out. Looks like a real opening.', tone: 'good', flag }
}
