// GET /api/og/role/<role>[?state=<state-slug>] -> the 1200x630 social card for a job page:
// the role, how many are open, typical pay and the top employers, in the brand colors.
// Same look as /api/og/fit. Cached for 6 hours, like the page's numbers.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { getRolePage, getRoleStatePage } from '@/lib/role-pages-server'
import { typicalPay } from '@/lib/role-pages'

export const runtime = 'nodejs'

const PAPER = '#FBFAF7'
const FOREST = '#17301F'
const SECONDARY = '#3D5444'
const MUTED = '#8FA295'
const TAPE = '#F7ECC4'

const font = (file: string) => readFile(join(process.cwd(), 'src/lib/fonts', file))
const nf = new Intl.NumberFormat('en-US')

type Card = { title: string; count: number; pay: string | null; companies: string[]; path: string }

function CardView({ title, count, pay, companies, path }: Card) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: 1200, height: 630, background: PAPER, padding: '64px 72px', fontFamily: 'Arimo' }}>
      <div style={{ display: 'flex' }}>
        <div style={{ display: 'flex', background: TAPE, color: FOREST, fontSize: 24, fontWeight: 700, padding: '8px 18px', borderRadius: 999 }}>
          From employers&apos; own job boards, checked daily
        </div>
      </div>
      <div style={{ display: 'flex', marginTop: 28, fontFamily: 'Tinos', fontSize: title.length > 34 ? 64 : 80, fontWeight: 700, color: FOREST, lineHeight: 1.05 }}>{title}</div>
      <div style={{ display: 'flex', gap: 56, marginTop: 40 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontFamily: 'Tinos', fontSize: 72, fontWeight: 700, color: FOREST }}>{nf.format(count)}</div>
          <div style={{ display: 'flex', fontSize: 28, color: SECONDARY }}>open now</div>
        </div>
        {pay && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontFamily: 'Tinos', fontSize: 56, fontWeight: 700, color: FOREST, marginTop: 10 }}>{pay}</div>
            <div style={{ display: 'flex', fontSize: 28, color: SECONDARY, marginTop: 6 }}>typical pay listed</div>
          </div>
        )}
      </div>
      {companies.length > 0 && (
        <div style={{ display: 'flex', marginTop: 32, fontSize: 28, color: SECONDARY }}>Hiring: {companies.join(', ')}</div>
      )}
      <div style={{ display: 'flex', marginTop: 'auto', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', fontSize: 30, fontWeight: 700, color: FOREST }}>rework.careers{path}</div>
        <div style={{ display: 'flex', fontFamily: 'Tinos', fontSize: 40, fontWeight: 700, color: FOREST }}>
          <span style={{ color: MUTED }}>re</span>work
        </div>
      </div>
    </div>
  )
}

export async function GET(request: Request, { params }: { params: Promise<{ role: string }> }) {
  const { role } = await params
  const stateSlug = new URL(request.url).searchParams.get('state')
  const data = await (stateSlug ? getRoleStatePage(role, stateSlug) : getRolePage(role)).catch(() => null)
  if (!data) return new Response('Not found', { status: 404 })

  const card: Card = {
    title: `${data.role.title} jobs${data.state ? ` in ${data.state.name}` : ''}`,
    count: data.summary.count,
    pay: typicalPay(data.summary)?.text ?? null,
    // Whole names only: long agency names get skipped rather than cut mid-word.
    companies: data.summary.topCompanies.map((c) => c.company).filter((c) => c.length <= 30).slice(0, 3),
    path: `/jobs/${data.role.slug}${data.state ? `/${data.state.slug}` : ''}`,
  }
  const [tinos, arimo, arimoBold] = await Promise.all([font('Tinos_700Bold.ttf'), font('Arimo_400Regular.ttf'), font('Arimo_700Bold.ttf')])
  return new ImageResponse(<CardView {...card} />, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Tinos', data: tinos, weight: 700, style: 'normal' },
      { name: 'Arimo', data: arimo, weight: 400, style: 'normal' },
      { name: 'Arimo', data: arimoBold, weight: 700, style: 'normal' },
    ],
    headers: { 'cache-control': 'public, max-age=21600, s-maxage=21600' },
  })
}
