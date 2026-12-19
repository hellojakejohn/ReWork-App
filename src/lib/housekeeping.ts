// Daily clean-up of rows that are dead but still hold an email address or a session id:
// expired sign-in link tokens and expired sessions (NextAuth never deletes them).
import { prisma } from '@/lib/prisma'

export async function purgeExpiredAuthRows(now = new Date()) {
  const [tokens, sessions] = await Promise.all([
    prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } }),
    prisma.session.deleteMany({ where: { expires: { lt: now } } }),
  ])
  return { tokens: tokens.count, sessions: sessions.count }
}
