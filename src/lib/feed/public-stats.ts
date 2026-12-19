// Public numbers for the landing page's live jobs ticker: how many jobs are open right now,
// from how many employers, and a handful of the newest ones. Server only. Never throws:
// the landing renders without the ticker if the database can't be read (or at build time
// without one).
import { prisma } from '@/lib/prisma'

export interface TickerJob {
  id?: string
  title: string
  company: string
}

export interface JobsTicker {
  openJobs: number
  employers: number
  recent: TickerJob[]
}

const MAX_TITLE = 48
// Postings that aren't one real job: talent pools, internal-only, "general application".
const PLACEHOLDER = /^(internal|general|open|talent|future|interest|join|submit|apply)\b|talent (pool|community|network)|general application|open application|expression of interest/i

// Public-sector employers (federal agencies, courts, military commands). The ticker is the
// first thing a visitor reads, and a run of these made the site look like a government board.
const PUBLIC_SECTOR =
  /\b(u\.?s\.? |united states|department of|bureau of|federal|air force|navy|naval|army|marine corps|coast guard|national guard|command|district (of columbia )?court|courts?\b|county of|city of|state of|administration|agency|veterans|homeland|defense|intelligence|headquarters services|wildlife|prisons?|research service|forest service|park service|patent and trademark|office of |smithsonian|library of congress|postal|social security|internal revenue|geological survey|weather service|census|national (institutes|laboratory|science foundation|oceanic|archives)|\bnasa\b|\bfda\b|\bepa\b|\bdoj\b|\bdod\b|\bvha\b)/i

const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with'])

/** ALL CAPS postings become Title Case; anything already mixed case is left alone. */
export function tickerCase(text: string): string {
  if (!/[A-Z]/.test(text) || /[a-z]/.test(text)) return text
  return text
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

/** Short, single-line titles: drops req numbers and trailing location bits. */
export function tickerTitle(title: string): string | null {
  const clean = title
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s[-–|]\s.*$/, '')
    .replace(/#\s*\d+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean || clean.length > MAX_TITLE || PLACEHOLDER.test(clean)) return null
  return clean
}

/** One job per employer, newest first, titles that fit on one line. */
export function pickTicker(rows: { id?: string; title: string; company: string }[], limit: number): TickerJob[] {
  const seen = new Set<string>()
  const out: TickerJob[] = []
  for (const row of rows) {
    const company = tickerCase(row.company.trim())
    if (PUBLIC_SECTOR.test(company)) continue
    const key = company.toLowerCase()
    if (!company || seen.has(key)) continue
    const raw = tickerTitle(row.title)
    if (!raw) continue
    const title = tickerCase(raw)
    seen.add(key)
    out.push({ ...(row.id ? { id: row.id } : null), title, company })
    if (out.length >= limit) break
  }
  return out
}

export async function jobsTicker(limit = 24): Promise<JobsTicker | null> {
  try {
    const [counts, rows] = await Promise.all([
      prisma.$queryRaw<{ jobs: number; employers: number }[]>`
        SELECT COUNT(*)::int AS jobs, COUNT(DISTINCT lower(company))::int AS employers
        FROM "jobs" WHERE "closedAt" IS NULL`,
      // The newest job at each employer, so one big board can't fill the ticker.
      prisma.$queryRaw<{ id: string; title: string; company: string }[]>`
        SELECT id, title, company FROM (
          SELECT DISTINCT ON (lower(company)) id, title, company, "firstSeenAt"
          FROM "jobs" WHERE "closedAt" IS NULL AND country = 'us' AND length(title) <= 80
            AND source NOT IN ('usajobs', 'adzuna', 'himalayas', 'jobicy')
          ORDER BY lower(company), "firstSeenAt" DESC
        ) newest
        ORDER BY "firstSeenAt" DESC
        LIMIT 200`,
    ])
    const openJobs = counts[0]?.jobs ?? 0
    if (openJobs < 100) return null
    return { openJobs, employers: counts[0]?.employers ?? 0, recent: pickTicker(rows, limit) }
  } catch (error) {
    console.error('[jobs-ticker] skipped:', (error as Error)?.message)
    return null
  }
}
