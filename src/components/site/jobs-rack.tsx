"use client"

// The landing page's moving jobs rack: a dry cleaner's conveyor. Garments hang on a rail, each
// with a tag printed with a real open job, and the line moves along continuously. At each end
// the garments turn away around the loop (rotate, shrink, pull back, fade) so it reads as a
// motorised rail and not a clipped strip. Positions are computed in one requestAnimationFrame
// loop that only runs while the rack is on screen. Reduced motion gets a still, scrollable row.
import { useEffect, useRef, useState } from "react"
import type { TickerJob } from "@/lib/feed/public-stats"

const ITEM_W = 156
const GAP = 22
const PITCH = ITEM_W + GAP
const SPEED = 26 // px per second
const EDGE_START = 0.6 // where the curl begins, as a share of half the width

type Kind = "shirt" | "jacket" | "bagged" | "dress"
const KINDS: Kind[] = ["jacket", "shirt", "bagged", "dress", "shirt", "bagged", "jacket", "dress"]

function Garment({ kind }: { kind: Kind }) {
  const body = (
    <>
      {kind === "shirt" && <path d="M36 40L24 52 14 80l14 6 6-14v56h52V72l6 14 14-6-10-28-12-12-14 6c-6 8-14 8-20 0z" fill="rgb(var(--sage))" />}
      {kind === "jacket" && (
        <>
          <path d="M34 40L22 56l-4 62h30l12 10 12-10h30l-4-62-12-16-14 6-12 26-12-26z" fill="rgb(var(--sage))" />
          <path d="M60 72v46" />
          <circle cx="60" cy="86" r="1.6" fill="currentColor" />
          <circle cx="60" cy="102" r="1.6" fill="currentColor" />
        </>
      )}
      {kind === "dress" && <path d="M46 40l-8 14 4 12-12 66h60l-12-66 4-12-8-14c-6 10-22 10-28 0z" fill="rgb(var(--sage))" />}
      {kind === "bagged" && (
        <>
          <path d="M36 42L24 56l-4 60h26l14 8 14-8h26l-4-60-12-14-12 6-12 24-12-24z" fill="rgb(var(--sage))" />
          <path d="M26 36h68v108H26z" strokeDasharray="4 3" fill="rgb(var(--text)/0.07)" />
        </>
      )}
    </>
  )
  return (
    <svg viewBox="0 0 120 150" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" className="mx-auto h-[150px] w-[120px] text-text-secondary" aria-hidden>
      <path d="M60 20v-6a5 5 0 1 0-5-5" />
      <path d="M60 20L20 40h80z" />
      {body}
    </svg>
  )
}

function Tag({ job, n }: { job: TickerJob; n: number }) {
  return (
    <div className="absolute left-1/2 top-[96px] w-[118px] -translate-x-1/2 rounded-[5px] border border-[#2b2a25]/30 bg-[#f3ead0] px-2 pb-1.5 pt-2 text-center text-[#1d1b16] shadow-md">
      <span aria-hidden className="absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full border border-[#6b3b1f] bg-bg" />
      <p className="font-mono text-[9px] font-semibold tracking-wider text-[#b3341f]">No. {String(n).padStart(4, "0")}</p>
      <p className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-tight">{job.title}</p>
      <p className="mt-0.5 truncate text-[10px] text-[#1d1b16]/70">{job.company}</p>
    </div>
  )
}

/** Where an item sits and how far it has curled around the loop, for its centre at `cx` in a rack `width` wide. */
export function curl(cx: number, width: number) {
  const half = width / 2
  const u = Math.max(-1.4, Math.min(1.4, (cx - half) / half))
  const a = Math.abs(u)
  const t = Math.max(0, Math.min(1, (a - EDGE_START) / (1 - EDGE_START)))
  const e = t * t * (3 - 2 * t)
  const sign = u < 0 ? -1 : 1
  return {
    hidden: a > 1.08,
    transform: `translate3d(${-sign * e * 34}px, ${e * 8}px, ${-e * 140}px) rotateY(${sign * e * 78}deg) scale(${1 - e * 0.22})`,
    opacity: Math.max(0, 1 - e * 0.95),
  }
}

export function JobsRack({ jobs }: { jobs: TickerJob[] }) {
  const root = useRef<HTMLDivElement>(null)
  const nodes = useRef<(HTMLLIElement | null)[]>([])
  const [still, setStill] = useState(false)

  // Enough garments to fill a wide screen twice over, so the loop never shows a gap.
  const repeats = Math.max(1, Math.ceil(2600 / (jobs.length * PITCH)))
  const items = Array.from({ length: repeats }, () => jobs).flat()
  const loop = items.length * PITCH

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    if (reduce.matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a media query only exists in the browser
      setStill(true)
      return
    }
    const el = root.current
    if (!el) return
    let raf = 0
    let last = 0
    let offset = 0
    let visible = true
    let paused = false

    const draw = () => {
      const width = el.clientWidth
      nodes.current.forEach((node, i) => {
        if (!node) return
        let x = i * PITCH - offset
        x = ((x % loop) + loop) % loop
        if (x > loop - PITCH * 2) x -= loop // let the tail wrap in from the left
        const c = curl(x + ITEM_W / 2, width)
        node.style.visibility = c.hidden ? "hidden" : "visible"
        node.style.transform = `translate3d(${x}px,0,0) ${c.transform}`
        node.style.opacity = String(c.opacity)
      })
    }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!visible || paused) {
        last = now
        return
      }
      offset = (offset + ((now - (last || now)) / 1000) * SPEED) % loop
      last = now
      draw()
    }
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)
    const stop = () => (paused = true)
    const go = () => (paused = false)
    el.addEventListener("pointerenter", stop)
    el.addEventListener("pointerleave", go)
    el.addEventListener("focusin", stop)
    el.addEventListener("focusout", go)
    draw()
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      el.removeEventListener("pointerenter", stop)
      el.removeEventListener("pointerleave", go)
      el.removeEventListener("focusin", stop)
      el.removeEventListener("focusout", go)
    }
  }, [loop])

  if (still) {
    return (
      <div className="relative pb-2 pt-3">
        <ul className="flex gap-[22px] overflow-x-auto px-4 pb-3 pt-1" aria-label="Open jobs right now">
          {jobs.map((job, i) => (
            <li key={i} className="relative h-[184px] shrink-0" style={{ width: ITEM_W }}>
              <Garment kind={KINDS[i % KINDS.length]} />
              <Tag job={job} n={i + 1} />
            </li>
          ))}
        </ul>
        <Rail />
      </div>
    )
  }

  return (
    <div ref={root} className="relative h-[196px] overflow-hidden [perspective:900px] [transform-style:preserve-3d]" aria-label="Open jobs right now" role="group">
      <Rail />
      <ul className="absolute inset-x-0 top-[12px] h-[184px]" style={{ transformStyle: "preserve-3d" }}>
        {items.map((job, i) => {
          const dupe = i >= jobs.length
          return (
            <li
              key={i}
              ref={(n) => {
                nodes.current[i] = n
              }}
              aria-hidden={dupe || undefined}
              className="absolute left-0 top-0 h-[184px] will-change-transform"
              style={{ width: ITEM_W, transform: `translate3d(${i * PITCH}px,0,0)`, ...(i * PITCH > 1600 ? { visibility: "hidden" } : null) }}
            >
              <Garment kind={KINDS[(i % jobs.length) % KINDS.length]} />
              <Tag job={job} n={(i % jobs.length) + 1} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The rail the garments hang from: a bar with a drive wheel at each end where the line turns. */
function Rail() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-3 top-0 z-10 h-[14px]">
      <div className="absolute inset-x-3 top-[3px] h-[6px] rounded-full shadow-[0_2px_3px_rgb(var(--shadow)/0.35)]" style={{ background: "linear-gradient(rgb(var(--wood)), rgb(var(--wood-deep)))" }} />
      <span className="absolute left-0 top-0 h-[14px] w-[14px] rounded-full border-2 border-text/40 bg-bg" />
      <span className="absolute right-0 top-0 h-[14px] w-[14px] rounded-full border-2 border-text/40 bg-bg" />
    </div>
  )
}
