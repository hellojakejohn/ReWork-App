// One shared before/after (src/lib/share-example.ts). Presentational only, so the
// modal preview, the admin panel and the public page all show exactly the same thing.
import type { ShareExample } from "@/lib/share-example"

export function ExampleView({ example, picked, onToggle, public: isPublic = false }: { example: ShareExample; picked?: Set<string>; onToggle?: (id: string) => void; public?: boolean }) {
  const { coverageBefore: from, coverageAfter: to } = example
  if (isPublic) {
    // The /proof layout: labeled Before and After side by side, the match as a pill.
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-serif text-xl font-medium text-text">{example.jobTitle}</p>
          {from != null && to != null && (
            <p className="rounded-full bg-sage px-3 py-1 text-sm font-semibold text-text">
              Job match {from}% <span aria-hidden>→</span> <span className="sr-only">to</span> {to}%
            </p>
          )}
        </div>
        <ul className="space-y-3">
          {example.changes.map((c) => (
            <li key={c.id} className="grid gap-3 rounded-card border border-border bg-bg p-4 text-sm leading-relaxed sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Before</p>
                <p className="mt-1 text-text-muted">{c.before}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-success">After</p>
                <p className="mt-1 text-text">{c.after}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-text">{example.jobTitle}</p>
        {from != null && to != null && (
          <p className="text-sm text-text-secondary">
            Keyword match {from}% → <span className="font-bold text-success">{to}%</span>
          </p>
        )}
      </div>
      <ul className="space-y-2">
        {example.changes.map((c) => (
          <li key={c.id} className="rounded-card border border-border bg-surface p-3 text-sm">
            <label className={onToggle ? "flex cursor-pointer items-start gap-2" : "block"}>
              {onToggle && <input type="checkbox" className="mt-1" checked={picked?.has(c.id) ?? true} onChange={() => onToggle(c.id)} />}
              <span className="block min-w-0 flex-1">
                <span className="block text-text-muted line-through decoration-text-faint">{c.before}</span>
                <span className="mt-1 block text-text">{c.after}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
