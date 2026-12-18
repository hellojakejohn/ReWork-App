// The /admin approval queue: testimonials and shared before/afters, grouped by person.
// Pure grouping here (client-safe); the person lookup is in admin-queue-server.ts.

export interface QueuePerson {
  label: string
  /** One of the admin accounts: their own test data. Never approvable, only dismissable. */
  isAdmin: boolean
}

export interface QueueItem {
  id: string
  userId: string | null
  approved: boolean
  createdAt: string
}

export interface PersonGroup<T extends QueueItem, U extends QueueItem> {
  key: string
  person: QueuePerson
  testimonials: T[]
  shares: U[]
}

const UNKNOWN: QueuePerson = { label: 'Unknown person', isAdmin: false }

/** Pending items only, one group per person, newest activity first. */
export function groupQueue<T extends QueueItem, U extends QueueItem>(
  testimonials: T[],
  shares: U[],
  people: Record<string, QueuePerson>
): PersonGroup<T, U>[] {
  const groups = new Map<string, PersonGroup<T, U>>()
  const group = (userId: string | null) => {
    const key = userId ?? 'unknown'
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { key, person: (userId && people[userId]) || UNKNOWN, testimonials: [], shares: [] }))
    return g
  }
  for (const t of testimonials) if (!t.approved) group(t.userId).testimonials.push(t)
  for (const s of shares) if (!s.approved) group(s.userId).shares.push(s)
  const newest = (g: PersonGroup<T, U>) => Math.max(...[...g.testimonials, ...g.shares].map((i) => Date.parse(i.createdAt)))
  return [...groups.values()].sort((a, b) => newest(b) - newest(a))
}
