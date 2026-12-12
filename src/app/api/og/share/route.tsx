// GET /api/og/share?k=fit&s=40&f=5&o=1&m=8 (or k=tailor&b=40&a=63&n=9) -> a 1200x630 PNG
// share card: the score on a cloth tape measure, in the brand colors and type. Public,
// numbers only (src/lib/share.ts), cached for a day.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { parseShare, shareDetail, shareHeadline, type ShareCard } from '@/lib/share'

export const runtime = 'nodejs'

const PAPER = '#FBFAF7'
const FOREST = '#17301F'
const SECONDARY = '#3D5444'
const ACCENT = '#C23D22'
const SUCCESS = '#2E7D4F'
const SAGE = '#DCE8DE'
const TAPE = '#F7ECC4'

const font = (file: string) => readFile(join(process.cwd(), 'src/lib/fonts', file))

function Tape({ value, from, width = 1072 }: { value: number; from?: number; width?: number }) {
  const at = (n: number) => Math.round((Math.max(0, Math.min(100, n)) / 100) * width)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width }}>
      <div style={{ display: 'flex', position: 'relative', width, height: 78, background: TAPE, border: `2px solid rgba(23,48,31,0.18)`, borderRadius: 10, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: at(value), background: 'rgba(46,125,79,0.28)' }} />
        {from !== undefined && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: at(Math.min(from, value)), background: 'rgba(23,48,31,0.12)' }} />}
        {Array.from({ length: 101 }, (_, i) => (
          <div
            key={i}
            style={{ position: 'absolute', left: at(i), top: 0, width: 2, height: i % 10 === 0 ? 40 : i % 5 === 0 ? 28 : 18, background: 'rgba(23,48,31,0.4)' }}
          />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <div key={`n${i}`} style={{ position: 'absolute', left: at(i * 10) + 6, bottom: 6, fontSize: 18, color: 'rgba(23,48,31,0.7)', fontFamily: 'Arimo' }}>
            {String(i * 10)}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', position: 'relative', height: 26 }}>
        <svg width="30" height="22" viewBox="0 0 30 22" style={{ position: 'absolute', left: at(value) - 15, top: 0 }}>
          <polygon points="15,0 30,22 0,22" fill={ACCENT} />
        </svg>
      </div>
    </div>
  )
}

function Stat({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: 330, padding: '22px 28px', border: '3px dashed rgba(23,48,31,0.25)', borderRadius: 18, background: strong ? 'rgba(46,125,79,0.14)' : '#FFFFFF' }}>
      <div style={{ fontSize: 24, color: SECONDARY }}>{label}</div>
      <div style={{ fontFamily: 'Tinos', fontSize: 72, fontWeight: 700, color: strong ? SUCCESS : FOREST }}>{String(value)}</div>
    </div>
  )
}

function Card({ card }: { card: ShareCard }) {
  if (card.kind === 'milestone') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPER, padding: '56px 64px', fontFamily: 'Arimo', color: FOREST }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Tinos', fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>ReWork</div>
          <div style={{ display: 'flex', background: 'rgba(194,61,34,0.12)', color: ACCENT, padding: '10px 22px', borderRadius: 999, fontSize: 24, fontWeight: 700 }}>Milestone</div>
        </div>
        <div style={{ display: 'flex', marginTop: 46, fontFamily: 'Tinos', fontSize: 96, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>{shareHeadline(card)}</div>
        <div style={{ display: 'flex', marginTop: 18, fontSize: 30, lineHeight: 1.3, color: SECONDARY, maxWidth: 1072 }}>{shareDetail(card)}</div>
        <div style={{ display: 'flex', marginTop: 40, gap: 41 }}>
          <Stat label="Applied" value={card.applied} />
          <Stat label="Interviews" value={card.interviews} strong={card.stage === 'interview'} />
          <Stat label="Offers" value={card.offers} strong={card.stage === 'offer'} />
        </div>
        <div style={{ display: 'flex', marginTop: 'auto', fontSize: 28, fontWeight: 700, color: ACCENT }}>Same you. Better fit. rework.careers</div>
      </div>
    )
  }
  if (card.kind === 'check') {
    const bad = card.scam > 0
    const warn = bad || card.ghost > 0 || card.board === 2
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPER, padding: '56px 64px', fontFamily: 'Arimo', color: FOREST }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Tinos', fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>ReWork</div>
          <div style={{ display: 'flex', background: warn ? 'rgba(194,61,34,0.12)' : 'rgba(46,125,79,0.14)', color: warn ? ACCENT : SUCCESS, padding: '10px 22px', borderRadius: 999, fontSize: 24, fontWeight: 700 }}>Free job check</div>
        </div>
        <div style={{ display: 'flex', marginTop: 46, fontFamily: 'Tinos', fontSize: 96, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>{shareHeadline(card)}</div>
        <div style={{ display: 'flex', marginTop: 18, fontSize: 30, lineHeight: 1.3, color: SECONDARY, maxWidth: 1072 }}>{shareDetail(card)}</div>
        <div style={{ display: 'flex', marginTop: 40, gap: 41 }}>
          <Stat label="Scam signs" value={card.scam} strong={false} />
          <Stat label="Ghost-job signs" value={card.ghost} strong={false} />
          <Stat label="Looked fine" value={card.fine} strong={!warn} />
        </div>
        <div style={{ display: 'flex', marginTop: 'auto', fontSize: 28, fontWeight: 700, color: ACCENT }}>Check a job free at rework.careers/check</div>
      </div>
    )
  }
  if (card.kind === 'tailor') {
    const INK = '#1d1b16'
    const RED = '#b3341f'
    const gained = card.after > card.before
    return (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: PAPER, padding: 36, fontFamily: 'Arimo', color: INK }}>
        <div style={{ display: 'flex', flex: 1, position: 'relative', background: '#f3ead0', borderRadius: 28, border: '3px solid rgba(43,42,37,0.35)', padding: '40px 56px 36px 120px', flexDirection: 'column' }}>
          <div style={{ display: 'flex', position: 'absolute', left: 38, top: 255, width: 44, height: 44, borderRadius: 22, background: '#ffffff', border: '10px solid #6b3b1f' }} />
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
              <div style={{ fontFamily: 'Tinos', fontSize: 52, fontWeight: 700, letterSpacing: -1 }}>ReWork</div>
              <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: 3 }}>ALTERATION</div>
            </div>
            <div style={{ display: 'flex', fontFamily: 'Tinos', fontSize: 34, fontWeight: 700, color: RED }}>Invented: 0</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 34, gap: 20 }}>
            <div style={{ fontFamily: 'Tinos', fontSize: 170, fontWeight: 700, lineHeight: 1, letterSpacing: -4 }}>{`${card.after}%`}</div>
            <div style={{ fontSize: 34, color: SECONDARY }}>{gained ? `fit, was ${card.before}%` : 'fit'}</div>
          </div>
          <div style={{ display: 'flex', marginTop: 28 }}>
            <Tape value={card.after} from={gained ? card.before : undefined} width={930} />
          </div>
          <div style={{ display: 'flex', marginTop: 'auto', justifyContent: 'space-between', fontSize: 28, fontWeight: 700 }}>
            <div style={{ display: 'flex', color: RED }}>Same you. Better fit. rework.careers</div>
            <div style={{ display: 'flex', color: SECONDARY }}>{`${card.kept} improvements kept`}</div>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: PAPER, padding: '56px 64px', fontFamily: 'Arimo', color: FOREST }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: 'Tinos', fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>ReWork</div>
        <div style={{ display: 'flex', background: SAGE, color: FOREST, padding: '10px 22px', borderRadius: 999, fontSize: 24, fontWeight: 700 }}>
          Free fit check
        </div>
      </div>
      <div style={{ display: 'flex', marginTop: 46, fontFamily: 'Tinos', fontSize: 86, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>{shareHeadline(card)}</div>
      <div style={{ display: 'flex', marginTop: 18, fontSize: 30, lineHeight: 1.3, color: SECONDARY, maxWidth: 1072 }}>{shareDetail(card)}</div>
      <div style={{ display: 'flex', marginTop: 44 }}>
        <Tape value={card.score} />
      </div>
      <div style={{ display: 'flex', marginTop: 'auto', fontSize: 28, fontWeight: 700, color: ACCENT }}>
        Take your measurements at rework.careers/fit
      </div>
    </div>
  )
}

export async function GET(request: Request) {
  const card = parseShare(new URL(request.url).searchParams)
  if (!card) return new Response('Bad card', { status: 400 })
  const [tinos, arimo, arimoBold] = await Promise.all([font('Tinos_700Bold.ttf'), font('Arimo_400Regular.ttf'), font('Arimo_700Bold.ttf')])
  return new ImageResponse(<Card card={card} />, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Tinos', data: tinos, weight: 700, style: 'normal' },
      { name: 'Arimo', data: arimo, weight: 400, style: 'normal' },
      { name: 'Arimo', data: arimoBold, weight: 700, style: 'normal' },
    ],
    headers: { 'cache-control': 'public, max-age=86400, s-maxage=86400, immutable' },
  })
}
