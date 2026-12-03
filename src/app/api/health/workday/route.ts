import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { track } from '@/lib/track'
import { WORKDAY_BOARDS } from '@/lib/feed/board-list'
import { workdaySearchRequest } from '@/lib/feed/boards'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Temporary: why Workday searches return nothing from Vercel. Four employers, one search each,
// three ways of asking. At most 3 runs per 10 minutes. Remove once the match search is fixed.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

async function ask(url: string, init: RequestInit) {
  const t = Date.now()
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })
    const text = await res.text()
    let n: number | null = null
    try {
      n = Array.isArray(JSON.parse(text)?.jobPostings) ? JSON.parse(text).jobPostings.length : null
    } catch {}
    return { status: res.status, ms: Date.now() - t, n, server: res.headers.get('server'), snippet: n === null ? text.slice(0, 120) : undefined }
  } catch (e) {
    return { status: 0, ms: Date.now() - t, error: `${(e as Error)?.name}: ${String((e as Error)?.message).slice(0, 120)}` }
  }
}

export async function GET() {
  const recent = await prisma.event.count({ where: { name: 'workday_probe', createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } })
  if (recent >= 3) return NextResponse.json({ ok: false, reason: 'rate limited' }, { status: 429 })
  const boards = ['target', '3m', 'nvidia', 'medtronic'].map((t) => WORKDAY_BOARDS.find((b) => b.tenant === t)!).filter(Boolean)
  const out = await Promise.all(
    boards.map(async (b) => {
      const req = workdaySearchRequest(b, 'Software Engineer')
      const site = `https://${b.host}/${b.site}`
      const plain = await ask(req.url, { method: 'POST', body: req.body, headers: { 'content-type': 'application/json', accept: 'application/json', 'accept-language': 'en-US' } })
      const browser = await ask(req.url, { method: 'POST', body: req.body, headers: { 'content-type': 'application/json', accept: 'application/json', 'accept-language': 'en-US', 'user-agent': UA, origin: `https://${b.host}`, referer: site } })
      const page = await ask(site, { headers: { 'user-agent': UA, accept: 'text/html' } })
      return { tenant: b.tenant, plain, browser, page }
    }),
  )
  await track('workday_probe', { result: JSON.stringify(out).slice(0, 4000) })
  return NextResponse.json({ ok: true, out })
}
