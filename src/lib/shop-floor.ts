// Pure helpers for the Home "shop floor": which tailored resumes hang on which rack, their
// running ticket numbers, and the "Worn to" log. No React, so it is unit-tested.
import { columnOf, type TrackerColumn } from '@/lib/tracker'
import type { TrackerCardDTO } from '@/lib/application-dto'

type Card = Pick<TrackerCardDTO, 'id' | 'createdAt' | 'status' | 'tailored' | 'company' | 'jobTitle' | 'statusUpdatedAt' | 'appliedAt' | 'fitAfter'>

/** Running ticket numbers, oldest first: the first resume you tailor is No. 0001. */
export function ticketNumbers(apps: Pick<Card, 'id' | 'createdAt'>[]): Map<string, string> {
  const sorted = [...apps].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  return new Map(sorted.map((a, i) => [a.id, `No. ${String(i + 1).padStart(4, '0')}`]))
}

export interface Racks<T extends Card = Card> {
  /** A job saved to the tracker (or from the matches) that has no tailored resume yet. */
  work: T[]
  /** Tailored and not yet sent: pressed, ready to download and wear. */
  pickup: T[]
  /** Applied, interviewing or offered. */
  worn: T[]
}

export function sortRacks<T extends Card>(apps: T[]): Racks<T> {
  const newest = (a: T, b: T) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  const out: Racks<T> = { work: [], pickup: [], worn: [] }
  for (const a of [...apps].sort(newest)) {
    const column = columnOf(a.status)
    if (column === 'saved') (a.tailored ? out.pickup : out.work).push(a)
    else if (column !== 'rejected') out.worn.push(a)
  }
  return out
}

export interface WornRow {
  id: string
  company: string
  jobTitle: string
  column: TrackerColumn
  label: string
  at: string
}

const WORN_LABEL: Partial<Record<TrackerColumn, string>> = { applied: 'Applied', interview: 'Interview', offer: 'Offer', rejected: 'Passed' }

/** The latest moves on the tracker, newest first (the "Worn to" log). */
export function wornLog(apps: Card[], limit = 6): WornRow[] {
  return apps
    .map((a) => ({ a, column: columnOf(a.status) }))
    .filter(({ column }) => column !== 'saved')
    .sort((x, y) => new Date(y.a.statusUpdatedAt).getTime() - new Date(x.a.statusUpdatedAt).getTime())
    .slice(0, limit)
    .map(({ a, column }) => ({ id: a.id, company: a.company, jobTitle: a.jobTitle, column, label: WORN_LABEL[column] ?? 'Saved', at: a.statusUpdatedAt }))
}

export function agoShort(iso: string, now = new Date()): string {
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const days = Math.floor((now.getTime() - t) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  return `${Math.floor(days / 7)} weeks ago`
}

/** The Pickup rack tag line. Pins (edited bullets not opened yet) win over fit %, then downloaded, then ready. */
export function pickupNote(a: { fitAfter: number | null; downloaded?: boolean; toReview?: number }): string {
  const state = a.toReview ? `${a.toReview} ${a.toReview === 1 ? 'change' : 'changes'} to review` : a.downloaded ? 'downloaded' : 'ready'
  return a.fitAfter !== null && !a.toReview ? `${a.fitAfter}% fit \u00b7 ${state}` : state
}
