"use client"

// The landing page's moving jobs rack: a dry cleaner's conveyor. Garments hang on a rail, each
// with a tag printed with a real open job, and the line moves along continuously. At each end
// the garments turn away around the loop (rotate, shrink, pull back, fade) so it reads as a
// motorised rail and not a clipped strip. Positions are computed in one requestAnimationFrame
// loop that only runs while the rack is on screen. Reduced motion gets a still, scrollable row.
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import type { TickerJob } from "@/lib/feed/public-stats"
import { GarmentArt, garmentFor } from "@/components/site/garments"

const ITEM_W = 156
const GAP = 22
const PITCH = ITEM_W + GAP
const SPEED = 26 // px per second
const EDGE_START = 0.6 // where the curl begins, as a share of half the width

function Piece({ job, i }: { job: TickerJob; i: number }) {
  return <GarmentArt kind={garmentFor(job.title, i)} className="mx-auto h-[150px] w-[120px] text-text-secondary" />
}

function Hang({ job, i, n, dupe }: { job: TickerJob; i: number; n: number; dupe?: boolean }) {
  const inner = (
    <>
      <Piece job={job} i={i} />
      <Tag job={job} n={n} />
    </>
  )
  if (!job.id) return inner
  return (
    <Link href={`/fit?job=${encodeURIComponent(job.id)}`} draggable={false} tabIndex={dupe ? -1 : undefined} className="block h-full rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-strong" aria-label={`${job.title} at ${job.company}: see your fit`}>
      {inner}
    </Link>
  )
}

function Tag({ job, n }: { job: TickerJob; n: number }) {
  return (
    <div className="absolute left-1/2 top-[110px] w-[118px] -translate-x-1/2 rounded-[5px] border border-[#2b2a25]/30 bg-[#f3ead0] px-2 pb-1.5 pt-2 text-center text-[#1d1b16] shadow-md">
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
  const boost = useRef<(on: boolean) => void>(() => {})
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
    let hover = false
    let held = false
    let dragging = false
    let moved = 0
    let vel = SPEED // px per second, eases toward the target
    let lastX = 0
    let lastT = 0
    let dragVel = 0
    let startX = 0
    boost.current = (on: boolean) => {
      held = on
    }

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
      const dt = Math.min(0.05, (now - (last || now)) / 1000)
      last = now
      if (!visible) return
      if (!dragging) {
        const target = held ? SPEED * 9 : hover ? 0 : SPEED
        vel += (target - vel) * Math.min(1, dt * (held ? 3 : 2.2))
        offset = (((offset + vel * dt) % loop) + loop) % loop
      }
      draw()
    }
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = true
    }
    const leave = () => (hover = false)
    const down = (e: PointerEvent) => {
      dragging = true
      moved = 0
      startX = lastX = e.clientX
      lastT = performance.now()
      dragVel = 0
    }
    const move = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - lastX
      moved = Math.max(moved, Math.abs(e.clientX - startX))
      if (moved > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId)
      const t = performance.now()
      if (t > lastT) dragVel = (-dx / (t - lastT)) * 1000
      lastX = e.clientX
      lastT = t
      offset = (((offset - dx) % loop) + loop) % loop
    }
    const up = (e: PointerEvent) => {
      if (!dragging) return
      dragging = false
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
      vel = Math.max(-1800, Math.min(1800, dragVel))
    }
    const click = (e: MouseEvent) => {
      if (moved > 6) {
        e.preventDefault()
        e.stopPropagation()
        moved = 0
      }
    }
    const wheel = (e: WheelEvent) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0
      if (!d) return
      e.preventDefault()
      vel = Math.max(-1800, Math.min(1800, vel + d * 6))
    }
    el.addEventListener("pointerenter", enter)
    el.addEventListener("pointerleave", leave)
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    el.addEventListener("click", click, true)
    el.addEventListener("wheel", wheel, { passive: false })
    draw()
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      el.removeEventListener("pointerenter", enter)
      el.removeEventListener("pointerleave", leave)
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      el.removeEventListener("click", click, true)
      el.removeEventListener("wheel", wheel)
    }
  }, [loop])

  if (still) {
    return (
      <div className="relative pb-2 pt-3">
        <ul className="flex gap-[22px] overflow-x-auto px-4 pb-3 pt-1" aria-label="Open jobs right now">
          {jobs.map((job, i) => (
            <li key={i} className="relative h-[194px] shrink-0" style={{ width: ITEM_W }}>
              <Hang job={job} i={i} n={i + 1} />
            </li>
          ))}
        </ul>
        <Rail />
      </div>
    )
  }

  return (
    <div>
    <div ref={root} className="relative h-[206px] cursor-grab touch-pan-y select-none overflow-hidden [perspective:900px] [transform-style:preserve-3d] active:cursor-grabbing" aria-label="Open jobs right now" role="group">
      <Rail />
      <ul className="absolute inset-x-0 top-[12px] h-[194px]" style={{ transformStyle: "preserve-3d" }}>
        {items.map((job, i) => {
          const dupe = i >= jobs.length
          return (
            <li
              key={i}
              ref={(n) => {
                nodes.current[i] = n
              }}
              aria-hidden={dupe || undefined}
              className="absolute left-0 top-0 h-[194px] will-change-transform"
              style={{ width: ITEM_W, transform: `translate3d(${i * PITCH}px,0,0)`, ...(i * PITCH > 1600 ? { visibility: "hidden" } : null) }}
            >
              <Hang job={job} i={i % jobs.length} n={(i % jobs.length) + 1} dupe={dupe} />
            </li>
          )
        })}
      </ul>
    </div>
    <Pedal onHold={(on) => boost.current(on)} />
    </div>
  )
}

/** The foot pedal: hold it and the line runs faster. */
function Pedal({ onHold }: { onHold: (on: boolean) => void }) {
  const [on, setOn] = useState(false)
  const set = (v: boolean) => {
    setOn(v)
    onHold(v)
  }
  return (
    <div className="flex items-center justify-center gap-3 pb-1 pt-2">
      <button
        type="button"
        aria-pressed={on}
        onPointerDown={() => set(true)}
        onPointerUp={() => set(false)}
        onPointerLeave={() => on && set(false)}
        onPointerCancel={() => set(false)}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && set(true)}
        onKeyUp={(e) => (e.key === " " || e.key === "Enter") && set(false)}
        onBlur={() => on && set(false)}
        onContextMenu={(e) => e.preventDefault()}
        className={`select-none rounded-md border-2 border-dashed border-text/30 px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-strong ${on ? "translate-y-0.5 bg-sage" : "bg-surface"}`}
      >
        {on ? "Running" : "Hold to run the rack"}
      </button>
      <span className="hidden font-mono text-[11px] uppercase tracking-[0.16em] text-text-muted sm:inline">or drag it</span>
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
