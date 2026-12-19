// A before and after shown as an alteration ticket: the line as it came in, the line as it
// goes out, and the reason. Used by the audience pages and guides. Server component.
import { Garment } from "@/components/flow/shop-floor"

const mono = "font-mono text-[11px] font-semibold uppercase tracking-[0.16em]"

export function AlterationExample({ job, before, after, why, n = 1 }: { job: string; before: string; after: string; why: string; n?: number }) {
  return (
    <figure className="overflow-hidden rounded-card border-2 border-dashed border-text/20 bg-surface text-sm">
      <div className="flex items-center justify-between gap-3 border-b border-dashed border-text/20 bg-[#f3ead0] px-4 py-2 text-[#1d1b16]">
        <span className={mono}>
          Alteration ticket <span className="text-[#b3341f]">No. {String(n).padStart(4, "0")}</span>
        </span>
        <span className="truncate text-xs font-semibold">For: {job}</span>
      </div>
      <div className="grid gap-0 sm:grid-cols-[1fr_auto_1fr]">
        <div className="p-4">
          <p className={`${mono} text-text-muted`}>As it came in</p>
          <p className="mt-2 leading-relaxed text-text-muted">{before}</p>
        </div>
        <div aria-hidden className="hidden items-center border-x border-dashed border-text/20 px-3 sm:flex">
          <Garment className="h-16 w-12 text-text-secondary" />
        </div>
        <div className="border-t border-dashed border-text/20 p-4 sm:border-t-0">
          <p className={`${mono} text-success`}>Tailored</p>
          <p className="mt-2 leading-relaxed text-text">{after}</p>
        </div>
      </div>
      <figcaption className="border-t border-dashed border-text/20 px-4 py-3 text-xs leading-relaxed text-text-secondary">
        <span className={`${mono} mr-2 text-text-muted`}>Why</span>
        {why}
      </figcaption>
    </figure>
  )
}
