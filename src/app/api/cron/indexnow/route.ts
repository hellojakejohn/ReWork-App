import { NextResponse } from 'next/server'
import { cronAuthorized } from '@/lib/cron-auth'
import sitemap from '@/app/sitemap'
import { buildIndexNowPayload, indexNowEnabled, submitIndexNow, urlsForToday } from '@/lib/indexnow'
import { track } from '@/lib/track'

export const dynamic = 'force-dynamic'

// Daily Vercel cron: ping IndexNow with the sitemap pages that changed (src/lib/indexnow.ts).
export async function GET(req: Request) {
  if (!cronAuthorized(req)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  if (!indexNowEnabled()) {
    return NextResponse.json({ ok: true, skipped: 'not production or INDEXNOW=off' })
  }
  const payload = buildIndexNowPayload(urlsForToday(await sitemap()))
  try {
    const { status } = await submitIndexNow(payload)
    // 200 and 202 are both success (202 = key not verified yet, it will be).
    const ok = status === 200 || status === 202 || status === 0
    await track('indexnow', { ok, status, urls: payload.urlList.length })
    return NextResponse.json({ ok, status, urls: payload.urlList.length })
  } catch (e) {
    await track('indexnow', { ok: false, status: null, urls: payload.urlList.length, error: String(e).slice(0, 200) })
    return NextResponse.json({ ok: false, error: String(e).slice(0, 200) }, { status: 502 })
  }
}
