// GET /api/og/ghost-jobs -> the 1200x630 social card for /ghost-jobs, with today's numbers.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { getPostAge, percent } from '@/lib/post-age'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PAPER = '#FBFAF7'
const FOREST = '#17301F'
const SECONDARY = '#3D5444'
const ACCENT = '#C23D22'

const font = (file: string) => readFile(join(process.cwd(), 'src/lib/fonts', file))

export async function GET() {
  const [d, tinos, arimo, arimoBold] = await Promise.all([getPostAge(), font('Tinos_700Bold.ttf'), font('Arimo_400Regular.ttf'), font('Arimo_700Bold.ttf')])
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', width: 1200, height: 630, background: PAPER, padding: '60px 72px', fontFamily: 'Arimo' }}>
        <div style={{ display: 'flex', fontSize: 32, color: SECONDARY }}>How old are the jobs you&apos;re applying to?</div>
        <div style={{ display: 'flex', marginTop: 18, fontFamily: 'Tinos', fontSize: d ? 210 : 96, fontWeight: 700, color: ACCENT, lineHeight: 1 }}>{d ? percent(d.over90) : 'Ghost job statistics'}</div>
        <div style={{ display: 'flex', marginTop: 18, fontFamily: 'Tinos', fontSize: 56, fontWeight: 700, color: FOREST, lineHeight: 1.1 }}>
          {d ? 'of live job posts have been up for more than 90 days' : "Counted from employers' own job boards, every day"}
        </div>
        {d && (
          <div style={{ display: 'flex', marginTop: 22, fontSize: 30, color: SECONDARY }}>
            {`${d.posts.toLocaleString('en-US')} posts on ${d.companies} companies' own job boards. ${percent(d.over365)} are over a year old.`}
          </div>
        )}
        <div style={{ display: 'flex', marginTop: 'auto', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', fontSize: 30, fontWeight: 700, color: FOREST }}>rework.careers/ghost-jobs</div>
          <div style={{ display: 'flex', fontFamily: 'Tinos', fontSize: 40, fontWeight: 700, color: FOREST }}>
            <span style={{ color: '#8FA295' }}>re</span>work
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Tinos', data: tinos, weight: 700, style: 'normal' },
        { name: 'Arimo', data: arimo, weight: 400, style: 'normal' },
        { name: 'Arimo', data: arimoBold, weight: 700, style: 'normal' },
      ],
      // A card without numbers must not stick around for a day.
      headers: { 'cache-control': d ? 'public, max-age=3600, s-maxage=86400' : 'no-store' },
    },
  )
}
