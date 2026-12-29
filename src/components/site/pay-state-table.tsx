"use client"
// Sortable table plus bars for the pay-by-state page. Rows come from the server already ranked.
import { useMemo, useState } from "react"

export interface PayRow {
  state: string
  name: string
  posts: number
  employers: number
  share: number
  employerAvg: number
  lawUrl: string | null
  lawRule: string | null
}

type Key = "name" | "share" | "posts" | "employers"

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PayStateTable({ rows }: { rows: PayRow[] }) {
  const [key, setKey] = useState<Key>("share")
  const [dir, setDir] = useState<1 | -1>(-1)
  const sorted = useMemo(
    () => [...rows].sort((a, b) => (key === "name" ? a.name.localeCompare(b.name) * dir : ((a[key] as number) - (b[key] as number)) * dir || a.name.localeCompare(b.name))),
    [rows, key, dir],
  )
  const head = (k: Key, label: string, right = true) => (
    <th scope="col" aria-sort={key === k ? (dir === 1 ? "ascending" : "descending") : "none"} className={`p-3 font-semibold ${right ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={() => {
          if (key === k) setDir((d) => (d === 1 ? -1 : 1))
          else {
            setKey(k)
            setDir(k === "name" ? 1 : -1)
          }
        }}
        className="font-semibold underline-offset-4 hover:underline"
      >
        {label}
        {key === k ? (dir === 1 ? " ↑" : " ↓") : ""}
      </button>
    </th>
  )
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="text-text">
          <tr className="border-b border-border">
            {head("name", "State", false)}
            {head("share", "Show pay")}
            <th scope="col" className="hidden w-1/4 p-3 sm:table-cell"><span className="sr-only">Chart</span></th>
            {head("posts", "Posts")}
            {head("employers", "Employers")}
            <th scope="col" className="p-3 font-semibold">Law</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {sorted.map((r) => (
            <tr key={r.state}>
              <th scope="row" className="p-3 font-medium text-text">{r.name}</th>
              <td className="p-3 text-right font-semibold tabular-nums text-text">{pct(r.share)}</td>
              <td className="hidden p-3 sm:table-cell">
                <span aria-hidden className="block h-3 rounded-full bg-inverse" style={{ width: `${r.share * 100}%` }} />
              </td>
              <td className="p-3 text-right tabular-nums">{r.posts.toLocaleString("en-US")}</td>
              <td className="p-3 text-right tabular-nums">{r.employers}</td>
              <td className="p-3">
                {r.lawUrl ? (
                  <a href={r.lawUrl} target="_blank" rel="noopener noreferrer" title={r.lawRule ?? undefined} className="text-text underline underline-offset-4 hover:text-accent-strong">Yes</a>
                ) : (
                  <span className="text-text-muted" title="No official page checked for this state">Not checked</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
