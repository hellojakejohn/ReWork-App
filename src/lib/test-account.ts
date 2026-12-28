// The nightly/weekly live check signs in as a throwaway user (loop-test+<date>@rework.careers) that
// is created and deleted by the run itself. It must never get mail or count as a real person.
// Real users cannot take this address: sign-in is Google or a link sent to the mailbox, and
// rework.careers mailboxes are ours.
const TEST_EMAIL = /^loop-test\+[a-z0-9_-]{1,40}@rework\.careers$/i

export function isTestAccountEmail(email: string | null | undefined): boolean {
  return !!email && TEST_EMAIL.test(email.trim())
}

export const TEST_ACCOUNT_MIN_AGE_MS = 2 * 60 * 60 * 1000

type PurgeDb = {
  user: {
    findMany: (args: { where: Record<string, unknown>; select: { id: true; email: true } }) => Promise<{ id: string; email: string }[]>
    deleteMany: (args: { where: { id: { in: string[] } } }) => Promise<{ count: number }>
  }
  event: { deleteMany: (args: { where: { userId: { in: string[] } } }) => Promise<{ count: number }> }
}

/**
 * Deletes the live check's throwaway users and everything they made, so the check never needs a
 * delete from outside. The database filter only narrows the search: every row is re-checked with
 * isTestAccountEmail before anything is deleted, so a real user can never match. Users younger than
 * minAgeMs are left alone (a check may be running). Events go first because their user link is
 * SET NULL, which would otherwise leave orphan rows in the funnel counts. Other tables cascade.
 */
export async function purgeTestAccounts(db: PurgeDb, { now = new Date(), minAgeMs = TEST_ACCOUNT_MIN_AGE_MS } = {}): Promise<{ users: number; events: number }> {
  const candidates = await db.user.findMany({
    where: { email: { startsWith: 'loop-test+', endsWith: '@rework.careers', mode: 'insensitive' }, createdAt: { lt: new Date(now.getTime() - minAgeMs) } },
    select: { id: true, email: true },
  })
  const ids = candidates.filter((u) => isTestAccountEmail(u.email)).map((u) => u.id)
  if (ids.length === 0) return { users: 0, events: 0 }
  const events = await db.event.deleteMany({ where: { userId: { in: ids } } })
  const users = await db.user.deleteMany({ where: { id: { in: ids } } })
  return { users: users.count, events: events.count }
}
