// Alterations-shop illustrations for the public tool pages (/fit, /check). Server components,
// no client JS. Same language as Home and the landing page: dress form, tape, manila tags,
// mono stamped labels. The numbers are an example, labelled as one.
import { DressForm } from "@/components/flow/shop-floor"

const label = "font-mono text-[11px] font-semibold uppercase tracking-[0.16em]"
const tag = "bg-[#f3ead0] text-[#1d1b16] border border-[#2b2a25]/25"

/** /fit: a customer card beside the dress form, measurements written in. */
export function FitScene({ className = "" }: { className?: string }) {
  const rows: [string, string][] = [
    ["Fits already", "12 of 20"],
    ["In other words", "3"],
    ["Needs alterations", "5"],
  ]
  return (
    <figure className={`relative rounded-panel border-2 border-dashed border-text/20 bg-surface p-5 pt-7 ${className}`}>
      <div className={`absolute -top-3.5 left-5 rounded-md px-3 py-1 ${label} ${tag} shadow-sm`}>Customer card</div>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <DressForm className="h-36 w-28 text-text-secondary" />
          <span aria-hidden className="absolute inset-x-0 bottom-9 h-px border-t-2 border-dashed border-accent" />
        </div>
        <dl className="min-w-0 flex-1 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-text/15 py-1.5">
              <dt className="text-text-muted">{k}</dt>
              <dd className="font-mono font-semibold text-text">{v}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 pt-2">
            <dt className={`${label} text-text-muted`}>Fit</dt>
            <dd className="font-serif text-3xl font-medium text-text">76%</dd>
          </div>
        </dl>
      </div>
      <div aria-hidden className="mt-4 h-3.5 border border-text/40 bg-[repeating-linear-gradient(90deg,transparent_0_9px,rgb(var(--text)/0.4)_9px_10px)]">
        <i className="block h-full w-[76%] border-r-2 border-accent bg-accent/20" />
      </div>
      <figcaption className={`mt-3 ${label} text-text-muted`}>Example</figcaption>
    </figure>
  )
}

/** /check: an inspection tag with a few checked seams and a stamp. */
export function CheckScene({ className = "" }: { className?: string }) {
  const rows: [string, boolean][] = [
    ["Still on the employer's own board", true],
    ["Pay listed", true],
    ["Posted in the last 30 days", true],
    ["Doesn't ask for money or a chat app", true],
  ]
  return (
    <figure className={`relative mx-auto w-full max-w-[19rem] rounded-b-lg pb-5 pt-12 shadow-lg ${tag} [clip-path:polygon(14%_0,86%_0,100%_4%,100%_100%,0_100%,0_4%)] ${className}`}>
      <span aria-hidden className="absolute left-1/2 top-3.5 h-6 w-6 -translate-x-1/2 rounded-full border-[6px] border-[#6b3b1f] bg-bg" />
      <div className="px-5">
        <p className={`${label} text-[#1d1b16]/70`}>
          Inspection tag <span className="text-[#b3341f]">No. 0000</span>
        </p>
        <ul className="mt-3 text-sm">
          {rows.map(([k, ok]) => (
            <li key={k} className="flex items-start gap-2.5 border-b border-[#2b2a25]/40 py-1.5">
              <span aria-hidden className="mt-0.5 font-mono font-bold">{ok ? "✓" : "✗"}</span>
              <span>
                {k}
                <span className="sr-only">{ok ? ": yes" : ": not found"}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-end justify-between">
          <span className={`${label} text-[#1d1b16]/70`}>Example</span>
          <span aria-hidden className={`-rotate-6 rounded border-2 border-[#b3341f] px-2.5 py-0.5 ${label} text-[#b3341f]`}>Checked</span>
        </div>
      </div>
    </figure>
  )
}
