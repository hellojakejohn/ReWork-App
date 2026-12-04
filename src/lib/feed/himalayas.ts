// Himalayas (remote jobs, ~100k open, most fields: marketing, ops, support, sales, design,
// engineering) for matches on upload. Searched at match time with the person's target title
// and their country, so every job that comes back is open to where they live. Free, no key
// needed (an optional free key raises the rate limit: HIMALAYAS_API_KEY).
// https://github.com/Himalayas-App/remote-jobs-api
//
// Their terms (https://himalayas.app/terms#api): every Apply goes through `applicationLink`
// (their page), each job credits Himalayas visibly, and the jobs are shown only in our own
// app: never on public pages, feeds or JobPosting data. So like Adzuna, they stay out of
// /jobs, /fit and the job drop (see SEARCH_ONLY_SOURCES).
import type { PrismaClient } from '@prisma/client'
import { syncBoard, toJobRow } from './sync'
import type { FeedJob } from './boards'
import { countryName, regionsOf, regionWord } from './region'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = Pick<PrismaClient, 'job'>

export const HIMALAYAS_BOARD = 'himalayas:search'
export const HIMALAYAS_SOURCE = 'himalayas'
const API = 'https://himalayas.app/jobs/api/search'
/** Pages of 20 per search. */
export const HIMALAYAS_PAGES = 2

/** One search per title and page, in their country (ISO code, "US" when we can't tell). */
export function himalayasQueries(titles: string[], country: string | null): string[] {
  const out: string[] = []
  for (const q of titles)
    for (let page = 1; page <= HIMALAYAS_PAGES; page++) {
      const params = new URLSearchParams({ q, country: (country ?? 'us').toUpperCase(), sort: 'relevant', ai_training: 'hide' })
      if (page > 1) params.set('page', String(page))
      out.push(`${API}?${params}`)
    }
  return out
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

/** HTML description as plain text, paragraphs and list items kept as lines. */
export function htmlText(html: string): string {
  return html
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div|\/ul|\/ol)\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&rsquo;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()
}

/**
 * "Remote - Italy, Spain" from the countries they hire in; none = worldwide. A long list keeps
 * the searched country first and says which regions it covers, so the region check still
 * knows: "Remote - Italy, Albania, ... +80 more (Europe, EMEA, APAC)".
 */
export function himalayasLocation(restrictions: unknown, first?: string): string {
  let list = Array.isArray(restrictions) ? restrictions.map(str).filter(Boolean) : []
  if (!list.length) return 'Remote, Worldwide'
  if (first) {
    const hit = list.find((c) => c.toLowerCase() === first.toLowerCase())
    if (hit) list = [hit, ...list.filter((c) => c !== hit)]
  }
  if (list.length <= 6) return `Remote - ${list.join(', ')}`
  const regions = regionsOf(list).map(regionWord)
  return `Remote - ${list.slice(0, 5).join(', ')} +${list.length - 5} more${regions.length ? ` (${regions.join(', ')})` : ''}`
}

const PERIOD: Record<string, string> = { hourly: 'an hour', weekly: 'a week', fortnightly: 'every two weeks', monthly: 'a month', annual: 'a year' }

/** "Pay: $90,000 to $120,000 a year" (USD only: other currencies say their code). */
function payLine(j: Json): string {
  const min = Number(j?.minSalary)
  const max = Number(j?.maxSalary)
  if (!(min > 0)) return ''
  const cur = str(j?.currency).toUpperCase() || 'USD'
  const fmt = (n: number) => (cur === 'USD' ? `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : `${n.toLocaleString('en-US', { maximumFractionDigits: 0 })} ${cur}`)
  const range = max > min ? `${fmt(min)} to ${fmt(max)}` : fmt(min)
  return `Pay: ${range} ${PERIOD[str(j?.salaryPeriod)] ?? 'a year'}`
}

/** The search answer as feed jobs. Apply links stay Himalayas' own (their terms). */
export function parseHimalayas(data: Json, now = new Date(), country?: string): (Omit<FeedJob, 'facts'> & { postedAt: Date | null; facts: FeedJob['facts'] })[] {
  const jobs: Json[] = Array.isArray(data?.jobs) ? data.jobs : []
  const out: (Omit<FeedJob, 'facts'> & { postedAt: Date | null; facts: FeedJob['facts'] })[] = []
  for (const j of jobs) {
    const guid = str(j?.guid)
    const title = htmlText(str(j?.title))
    const url = str(j?.applicationLink)
    if (!guid || !title || !/^https:\/\/(www\.)?himalayas\.app\//.test(url)) continue
    const expires = Number(j?.expiryDate)
    if (expires > 0 && expires * 1000 < now.getTime()) continue
    const pubDate = Number(j?.pubDate)
    const postedAt = pubDate > 0 ? new Date(pubDate * 1000) : null
    const pay = payLine(j)
    const level = Array.isArray(j?.seniority) ? j.seniority.map(str).filter(Boolean).join(', ') : ''
    const type = str(j?.employmentType)
    const head = [pay, [type, level && `Level: ${level}`].filter(Boolean).join('. ')].filter(Boolean).join('\n')
    out.push({
      key: `himalayas:${guid.replace(/^https:\/\/(www\.)?himalayas\.app\//, '').slice(0, 180)}`,
      board: HIMALAYAS_BOARD,
      source: HIMALAYAS_SOURCE,
      title: title.slice(0, 300),
      company: htmlText(str(j?.companyName)) || 'Company not listed',
      location: himalayasLocation(j?.locationRestrictions, country ? countryName(country) : undefined),
      description: [head, htmlText(str(j?.description)) || htmlText(str(j?.excerpt))].filter(Boolean).join('\n\n'),
      url,
      postedAt,
      facts: { posted: postedAt ? postedAt.toISOString().slice(0, 10) : undefined, pay: !!pay },
    })
  }
  return out
}

export function himalayasKey(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.HIMALAYAS_API_KEY?.trim() || null
}

/** Run the searches and keep what comes back. Returns how many different jobs. Never throws. */
export async function searchHimalayas(
  db: Db,
  urls: string[],
  { fetchFn = fetch, now = new Date(), key = himalayasKey() }: { fetchFn?: typeof fetch; now?: Date; key?: string | null } = {}
): Promise<number> {
  if (!urls.length) return 0
  const rows = new Map<string, ReturnType<typeof toJobRow>>()
  await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetchFn(url, { headers: { accept: 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, signal: AbortSignal.timeout(12_000) })
        if (!res.ok) return
        const cc = new URL(url).searchParams.get('country')?.toLowerCase()
        for (const j of parseHimalayas(await res.json(), now, cc && cc !== 'us' ? cc : undefined)) rows.set(j.key, toJobRow(j, now))
      } catch {
        // Himalayas being slow or rate limited never stops the rest of the match.
      }
    })
  )
  if (rows.size) await syncBoard(db as never, HIMALAYAS_BOARD, [...rows.values()], { complete: false, now, refreshPlace: true })
  return rows.size
}
