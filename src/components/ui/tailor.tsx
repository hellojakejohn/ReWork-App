"use client"

// The tailor-shop pieces used across ReWork: a cloth tape measure for any match score, a
// running stitch while something works, and the stitched (dashed) edge for "pattern piece"
// panels. Colors come from the brand tokens (--tape in globals.css); motion respects
// reduced motion (the global rule in globals.css stops it).
import { useEffect, useId, useState } from "react"
import { cn } from "@/lib/utils"

/** A dashed, sewn-looking edge for panels people fill in. */
export const stitchedEdge = "border-2 border-dashed border-text/20"

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/**
 * A cloth tape measure from 0 to 100. The fill and needle slide from 0 to `value` on mount.
 * `from` shows an earlier score underneath (before and after a tailor). `reach` shows where
 * a tailor could take it, as a basting stitch past the fill. `size="sm"` drops the numbers.
 */
export function TapeMeasure({
  value,
  from,
  reach,
  size = "md",
  className,
}: {
  value: number
  from?: number
  reach?: number
  size?: "sm" | "md"
  className?: string
}) {
  const [at, setAt] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setAt(clamp(value)))
    return () => cancelAnimationFrame(id)
  }, [value])
  const md = size === "md"
  const slide = "motion-safe:duration-1000 motion-safe:ease-out"
  return (
    <div className={className} aria-hidden>
      <div className={cn("relative overflow-hidden border border-text/15 bg-[rgb(var(--tape))]", md ? "h-12 rounded-md" : "h-3 rounded-sm")}>
        <div className={cn("absolute inset-0", md ? "fit-tape-ticks" : "fit-tape-ticks-sm")} />
        {md &&
          [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((n) => (
            <span key={n} className="absolute bottom-1 text-[10px] font-semibold tabular-nums text-text/70" style={{ left: `calc(${n}% + 3px)` }}>
              {n}
            </span>
          ))}
        {reach !== undefined && reach > value && (
          <div
            className="absolute inset-y-0 border-r-2 border-dashed border-success/70 bg-success/10"
            style={{ left: `${clamp(value)}%`, width: `${clamp(reach) - clamp(value)}%` }}
          />
        )}
        <div className={cn("absolute inset-y-0 left-0 bg-success/30 motion-safe:transition-[width]", slide)} style={{ width: `${at}%` }} />
        {from !== undefined && <div className="absolute inset-y-0 left-0 bg-text/10" style={{ width: `${clamp(Math.min(from, value))}%` }} />}
      </div>
      <div className={cn("relative", md ? "h-3" : "h-2")}>
        <div
          className={cn(
            "absolute -top-1 h-0 w-0 -translate-x-1/2 border-x-transparent border-b-accent motion-safe:transition-[left]",
            md ? "border-x-[7px] border-b-[9px]" : "border-x-[5px] border-b-[6px]",
            slide
          )}
          style={{ left: `${at}%` }}
        />
      </div>
    </div>
  )
}

// The seam the needle sews: it dips in and out of the cloth every 24px, so the thread it
// leaves is the same zigzag, drawn as a running stitch (dashes) and revealed in step with it.
const SEAM = "M8.7 14 L32.7 11 L56.7 17 L80.7 11 L104.7 17 L128.7 11 L152.7 17 L176.7 11 L200.7 14"

/** A needle sewing a seam, for "working on it": the thread follows the needle's dips as a running stitch, then repeats. */
export function Stitching({ label, className }: { label: string; className?: string }) {
  const mask = useId()
  return (
    <div className={cn("flex items-center gap-3 text-sm text-text-muted", className)} role="status">
      <svg viewBox="0 0 240 28" className="h-7 w-40 shrink-0 sm:w-60" aria-hidden>
        <line x1="0" y1="14" x2="240" y2="14" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" strokeDasharray="3 5" />
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="28">
            <path d={SEAM} pathLength={8} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="fit-sew-reveal" />
          </mask>
        </defs>
        <path d={SEAM} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 3.5" mask={`url(#${mask})`} />
        <g className="fit-needle">
          <line x1="2" y1="4" x2="14" y2="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="3.5" cy="6.5" rx="1" ry="2" transform="rotate(-30 3.5 6.5)" fill="none" stroke="currentColor" strokeWidth="1" />
        </g>
      </svg>
      <span>{label}</span>
    </div>
  )
}

/** A hang tag, like the ones on altered garments: who the resume was altered for, and the fit. */
export function HangTag({ company, score, className }: { company: string; score: number | null; className?: string }) {
  return (
    <div className={cn("fit-tag inline-flex items-center gap-3 rounded-md border border-dashed border-text/30 bg-surface-raised py-1.5 pl-2 pr-3", className)}>
      <span className="h-3 w-3 shrink-0 rounded-full border-2 border-text/40 bg-bg" aria-hidden />
      <span className="text-xs">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-text-muted">Altered for</span>
        <span className="font-semibold text-text">{company || "this job"}</span>
        {score !== null && <span className="text-text-muted"> · {score}% fit</span>}
      </span>
    </div>
  )
}
