// The person's saved match filter: title words to leave out ("founder", "founding").
// One `feed_filters` event row per user (no migration); the latest save wins. Server only.
import { prisma } from '@/lib/prisma'

export const MAX_EXCLUDE = 12

/** Lowercased, trimmed, 2-30 chars, no repeats. Pure. */
export function cleanExclude(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const out: string[] = []
  for (const v of input) {
    if (typeof v !== 'string') continue
    const w = v.replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 30)
    if (w.length >= 2 && !out.includes(w)) out.push(w)
    if (out.length >= MAX_EXCLUDE) break
  }
  return out
}

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Does the title have this skip word as a whole word (or phrase)? "intern" hits "Software Intern"
 * and "Interns", not "Internal Auditor" or "International Sales"; "staff" hits "Staff Engineer",
 * not "Staffing Coordinator". A plural s is allowed. Pure.
 */
export function titleHasWord(title: string, word: string): boolean {
  const w = word.trim()
  if (!w) return false
  return new RegExp(`(?<![a-z0-9])${escapeRe(w)}s?(?![a-z0-9])`, 'i').test(title)
}

export async function loadExclude(userId: string): Promise<string[]> {
  try {
    const row = await prisma.event.findFirst({ where: { userId, name: 'feed_filters' }, orderBy: { createdAt: 'desc' }, select: { props: true } })
    return cleanExclude((row?.props as { exclude?: unknown } | null)?.exclude)
  } catch {
    return []
  }
}

export async function saveExclude(userId: string, exclude: string[]): Promise<void> {
  await prisma.event.deleteMany({ where: { userId, name: 'feed_filters' } })
  await prisma.event.create({ data: { userId, name: 'feed_filters', props: { exclude } } })
}
