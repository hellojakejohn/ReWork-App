// IndexNow (indexnow.org): tells Bing, Yandex, Naver and Seznam which pages changed so
// they crawl them now instead of whenever. Bing's index also feeds ChatGPT search,
// Copilot, DuckDuckGo and Yahoo. Free, no account: the key below is public by design
// and is proved by the file public/<key>.txt.
import { SITE_URL } from '@/lib/site'

export const INDEXNOW_KEY = 'e0b9ddc3fe9ee66985468682891f13a2'
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'

export interface IndexNowPayload {
  host: string
  key: string
  keyLocation: string
  urlList: string[]
}

/** Only URLs on our own host, deduped, at most 10,000 (the protocol limit). */
export function buildIndexNowPayload(urls: string[], siteUrl: string = SITE_URL): IndexNowPayload {
  const origin = new URL(siteUrl)
  const own = urls.filter((u) => {
    try {
      return new URL(u).host === origin.host
    } catch {
      return false
    }
  })
  return {
    host: origin.host,
    key: INDEXNOW_KEY,
    keyLocation: `${origin.origin}/${INDEXNOW_KEY}.txt`,
    urlList: [...new Set(own)].slice(0, 10_000),
  }
}

/**
 * Which sitemap URLs to send today. Pages that change daily go every day; the rest go
 * once a week (Mondays, UTC), so we don't ping unchanged pages daily.
 */
export function urlsForToday(entries: { url: string; changeFrequency?: string }[], now: Date = new Date()): string[] {
  const weekly = now.getUTCDay() === 1
  return entries.filter((e) => weekly || e.changeFrequency === 'daily').map((e) => e.url)
}

/** On in Vercel production unless INDEXNOW=off. Previews and local never ping. */
export function indexNowEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === 'production' && env.INDEXNOW !== 'off'
}

export async function submitIndexNow(payload: IndexNowPayload): Promise<{ status: number }> {
  if (payload.urlList.length === 0) return { status: 0 }
  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  })
  return { status: res.status }
}
