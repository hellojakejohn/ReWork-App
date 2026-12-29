// A durable per-visitor limit for the public tools (no account). The in-memory speed bump in
// rate-limit.ts resets on every cold start and is per lambda, so it can't hold under a spike.
// This one counts events in the database instead. The visitor is a one-way hash of the IP and
// today's date (salted with the server secret), stored on the event: it can't be turned back
// into an IP and doesn't link one day to the next. The privacy page says so.
import { createHash } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import type { EventName } from '@/lib/track'

export function visitorId(request: Pick<NextRequest, 'headers'>, now = new Date()): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
  const day = now.toISOString().slice(0, 10)
  return createHash('sha256').update(`${process.env.NEXTAUTH_SECRET || 'rework'}|${day}|${ip}`).digest('hex').slice(0, 16)
}

/**
 * Has this visitor already logged `max` events named `name` in the last `windowMs`?
 * `failClosed`: what to answer when the database can't be read (true for anything that
 * costs money, false for free tools).
 */
export async function visitorOverLimit(name: EventName, visitor: string, max: number, failClosed: boolean, windowMs = 60 * 60 * 1000, now = new Date()): Promise<boolean> {
  try {
    const used = await prisma.event.count({
      where: { name, createdAt: { gte: new Date(now.getTime() - windowMs) }, props: { path: ['v'], equals: visitor } },
    })
    return used >= max
  } catch (error) {
    console.error(`[visitor] couldn't count ${name}:`, (error as Error)?.message)
    return failClosed
  }
}
