// /proof: approved, anonymized before/afters (src/lib/share-example.ts). Renders nothing
// until at least one is approved.
import { getApprovedShares } from "@/lib/share-example-server"
import { ExampleView } from "./example-view"

export async function ShareExamples({ className = "" }: { className?: string }) {
  const items = await getApprovedShares()
  if (items.length === 0) return null
  return (
    <section className={className} aria-label="Real before and after examples">
      <h2 className="font-serif text-2xl font-medium text-text">Before and after, from real users</h2>
      <p className="mt-1 text-sm">Shared by the people who ran them, with names, contact details and employers removed. Struck-through is the original line.</p>
      <div className="mt-4 grid gap-4">
        {items.slice(0, 4).map((x) => (
          <div key={x.id} className="rounded-card bg-surface p-5 sm:p-6">
            <ExampleView example={x} public />
          </div>
        ))}
      </div>
    </section>
  )
}
