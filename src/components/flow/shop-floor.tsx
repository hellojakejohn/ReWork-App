"use client"

// The Home "shop floor": the pieces of the alterations-shop dashboard (mockup v2). The
// resume is the garment: it sits on a dress form with a measurements card, tailored resumes
// hang on racks with ticket tags, and the tracker reads as a "Worn to" log. Everything here
// is display only; the data and actions come from HomeCard. Colors are brand tokens
// (globals.css), so dark mode works. Small mono caps are the shop's stamped labels.
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { TrackerColumn } from "@/lib/tracker"
import type { WornRow } from "@/lib/shop-floor"
import { agoShort } from "@/lib/shop-floor"

/** A stamped micro-label: mono caps with a dashed rule, the way a claim ticket reads. */
export function ShopLabel({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted">{children}</h3>
      <span className="h-0 flex-1 border-t-2 border-dashed border-border" aria-hidden />
      {right}
    </div>
  )
}

export const manila = "bg-[rgb(var(--tape))] border border-text/15"
export const pegboard =
  "rounded-card border border-border bg-[rgb(var(--peg))] [background-image:radial-gradient(rgb(var(--text)/0.16)_1.3px,transparent_1.4px)] [background-size:18px_18px]"

/** The dress form, drawn once. The resume's own measurements hang on a card beside it. */
export function DressForm({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 150 200" fill="none" stroke="currentColor" strokeWidth={1.8} className={className} aria-hidden>
      <path d="M75 8v22M62 30h26" />
      <path d="M45 52l17-22h26l17 22 8 26-10 6-6-14v36l4 70H44l4-70V70l-6 14-10-6z" fill="rgb(var(--sage))" />
      <path d="M75 52v110M60 52l15 22 15-22" strokeWidth={1.4} />
      <path d="M75 162v32M55 194h40" />
      <circle cx="75" cy="92" r="1.8" fill="currentColor" />
      <circle cx="75" cy="112" r="1.8" fill="currentColor" />
      <path d="M40 120h70" stroke="rgb(var(--accent))" strokeDasharray="4 3" />
    </svg>
  )
}

/** A jacket on a hanger. `bagged` dashes the outline: pressed and ready to pick up. */
export function Garment({ bagged = false, className }: { bagged?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 84 104" fill="none" stroke="currentColor" strokeWidth={1.6} className={className} aria-hidden>
      <path d="M42 4a4 4 0 1 1 4 4v4l30 14H8l30-14" strokeLinejoin="round" />
      <g strokeDasharray={bagged ? "3 3" : undefined}>
        <path d="M20 30l-12 10 6 52h56l6-52-12-10-10 8h-24z" fill="rgb(var(--sage))" />
      </g>
      <path d="M42 38v54M34 38l8 14 8-14" />
      <circle cx="42" cy="62" r="1.5" fill="currentColor" />
      <circle cx="42" cy="76" r="1.5" fill="currentColor" />
    </svg>
  )
}

/** A garment rail: wooden bar under a row of hanging things. */
export function Rail({ children, empty }: { children?: ReactNode; empty: string }) {
  const has = !!children && (!Array.isArray(children) || children.length > 0)
  return (
    <div>
      {has ? <div className="flex items-start justify-around gap-2 px-1 pb-2">{children}</div> : <p className="px-2 pb-3 pt-4 text-center text-sm text-text-muted">{empty}</p>}
      <div className="h-2.5 rounded-full shadow-[0_2px_3px_rgb(var(--shadow)/0.25)]" style={{ background: "linear-gradient(rgb(var(--wood)), rgb(var(--wood-deep)))" }} aria-hidden />
    </div>
  )
}

export function Hung({
  ticket,
  company,
  note,
  bagged,
  pins = 0,
  onClick,
}: {
  ticket: string
  company: string
  note: string
  bagged?: boolean
  pins?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex w-24 shrink-0 flex-col items-center text-center text-text-secondary transition-transform motion-safe:origin-top motion-safe:hover:-rotate-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text/40 rounded-card"
      title={`${company}: ${note}`}
    >
      {Array.from({ length: pins }).map((_, i) => (
        <span key={i} className="absolute top-9 h-2.5 w-2.5 rounded-full bg-accent shadow" style={{ right: 6 + i * 8, top: 36 + i * 12 }} aria-hidden />
      ))}
      <Garment bagged={bagged} className="h-[104px] w-[84px]" />
      <span className={cn("-mt-1.5 rounded-b-md px-2 font-mono text-[10px] font-semibold tracking-wider text-text", manila)}>{ticket}</span>
      <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-tight text-text">{company}</span>
      <span className="line-clamp-2 text-[11px] leading-tight text-text-muted">{note}</span>
    </button>
  )
}

const DOT: Record<TrackerColumn, string> = {
  saved: "bg-text-faint",
  applied: "bg-accent",
  interview: "bg-success",
  offer: "bg-success",
  rejected: "bg-text-faint",
}

/** "Worn to...": the tracker as a log, each row a tag pinned to the garment it went out in. */
export function WornLog({ rows, tickets, onOpen }: { rows: WornRow[]; tickets: Map<string, string>; onOpen: (id: string) => void }) {
  if (rows.length === 0) {
    return <p className="rounded-card border border-dashed border-border p-4 text-sm text-text-muted">Where you&apos;ve worn your resumes will show up here: applied, interviews, offers.</p>
  }
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2">
      {rows.map((r) => (
        <li key={r.id} className="border-b border-dotted border-border">
          <button type="button" onClick={() => onOpen(r.id)} className="flex w-full items-center gap-2.5 py-2 text-left text-sm hover:text-text">
            <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", DOT[r.column])} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-text">
              <span className="text-text-muted">{r.label}: </span>
              <b className="font-semibold">{r.company}</b>
              <span className="ml-1.5 font-mono text-[10px] text-text-muted">{tickets.get(r.id)}</span>
            </span>
            <span className="shrink-0 text-xs text-text-muted">{agoShort(r.at)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/**
 * The first-search wait: the dress form is measured while the boards are searched. Chips
 * appear as the search moves through its stages, so the minute shows real progress, not a
 * spinner. `facts` are what we are measuring (role, level, place); `stage` is the search stage id.
 */
export function MeasuringMoment({ facts, stages, stage }: { facts: { label: string; value: string }[]; stages: { id: string; label: string }[]; stage: string | null }) {
  const at = Math.max(0, stages.findIndex((s) => s.id === stage))
  const shown = facts.filter((f) => f.value).slice(0, Math.min(facts.length, at + 2))
  return (
    <div className="flex items-center gap-5 rounded-card border border-border bg-surface-raised p-4" role="status" aria-live="polite">
      <div className="relative shrink-0 overflow-hidden">
        <DressForm className="h-40 w-32 text-text-secondary" />
        <span className="shop-scan pointer-events-none absolute left-2 right-2 top-8 h-2.5 rounded-sm border border-text/20 bg-[rgb(var(--tape))]" aria-hidden />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted">Taking your measurements</p>
        <ul className="space-y-1.5">
          {shown.map((f) => (
            <li key={f.label} className="shop-chip flex items-baseline gap-2 text-sm">
              <span className="w-12 shrink-0 text-xs text-text-muted">{f.label}</span>
              <span className="truncate font-medium text-text">{f.value}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-secondary">{stages[at]?.label ?? "Looking for jobs that fit"}</p>
      </div>
    </div>
  )
}

/** The customer card the fitting writes on, one measurement per step, the current one "being written". */
export function CustomerCard({ rows }: { rows: { label: string; value: string; active: boolean }[] }) {
  return (
    <div className={cn("rounded-md px-3.5 py-3 text-sm", manila)} role="group" aria-label="Your measurements so far">
      <p className="mb-1 font-mono text-[10px] font-semibold tracking-[0.16em] text-text-secondary">CUSTOMER CARD</p>
      <dl>
        {rows.map((r) => (
          <div key={r.label} className={cn("flex items-baseline justify-between gap-4 border-b border-dotted border-text/20 py-1 last:border-0", r.active && "font-semibold")}>
            <dt className="shrink-0 text-xs text-text-muted">{r.label}</dt>
            <dd className={cn("min-w-0 truncate text-right text-text", !r.value && "text-text-muted")}>
              {r.value || (r.active ? "writing..." : "...")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
