"use client"

// The fitting: "Let's take your measurements". Four quick steps after the resume upload, all
// pre-filled from the parsed resume so most people just confirm: roles, level, where, and
// title words to skip. Skippable (defaults run the search). Used first-time (new user, no
// prefs yet) and again from "Change" / "Update your fitting".
import { useEffect, useRef, useState } from "react"
import { Ruler, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { cn } from "@/lib/utils"
import { usState } from "@/lib/feed/prefilter"
import { LEVELS, LEVEL_LABEL, MAX_WANT, levelChoices, type Level } from "@/lib/feed/fitting-shared"
import { capture } from "@/lib/client-track"
import { logFitting, type Workplace } from "./api"
import { ErrorNote, inputClass } from "./ui"
import { CustomerCard, MeasuringMoment } from "./shop-floor"

export const WORKPLACE_OPTIONS: { id: Workplace; label: string }[] = [
  { id: "both", label: "Remote or near me" },
  { id: "remote", label: "Remote" },
  { id: "near", label: "Near me" },
]

const STEPS = [
  { id: "titles", label: "Roles" },
  { id: "level", label: "Level" },
  { id: "place", label: "Where" },
  { id: "skip", label: "Skip" },
] as const

const LEVEL_HINT: Record<Level, string> = {
  junior: "Entry level, intern, new grad",
  mid: "A few years in, no title prefix",
  senior: "Senior, Sr., Lead, III",
  manager: "Manager, Supervisor, General Manager",
  staff: "Staff, Principal, Architect",
  director: "Director, Head of, VP, Chief",
  founding: "Founding engineer, early team",
}

export interface FittingValues {
  /** The job they're after in their own words ("" = didn't say). */
  want: string
  titles: string[]
  levels: Level[]
  workplace: Workplace
  exclude: string[]
}

/** Title words worth offering to skip, from the levels they did not pick. */
export function suggestSkips(levels: Level[]): string[] {
  const out: string[] = []
  if (!levels.includes("junior")) out.push("intern", "junior")
  if (!levels.includes("founding") && levelChoices([], levels).includes("founding")) out.push("founding")
  return out
}

function ChipInput({ values, onChange, max, placeholder, label }: { values: string[]; onChange: (v: string[]) => void; max: number; placeholder: string; label: string }) {
  const [text, setText] = useState("")
  const add = () => {
    const words = text.split(",").map((w) => w.replace(/\s+/g, " ").trim()).filter((w) => w.length >= 2)
    setText("")
    if (!words.length) return
    const next = [...values]
    for (const w of words) if (next.length < max && !next.some((x) => x.toLowerCase() === w.toLowerCase())) next.push(w)
    onChange(next)
  }
  return (
    <div className="space-y-2">
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <button key={v} type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-sm text-text hover:border-text/40" title="Remove">
              {v} <X className="h-3 w-3 text-text-muted" aria-hidden />
            </button>
          ))}
        </div>
      )}
      {values.length < max && (
        <input
          className={inputClass}
          value={text}
          maxLength={80}
          aria-label={label}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              add()
            }
          }}
          onBlur={add}
        />
      )}
    </div>
  )
}

export function Fitting({
  initial,
  suggestedLevels,
  home,
  existing,
  initialWant = "",
  running,
  stages,
  stage,
  error,
  onFinish,
  onCancel,
}: {
  initial: FittingValues
  suggestedLevels: Level[]
  home: string
  /** Opened again by someone who already has matches ("Change" / "Update your fitting"). */
  existing: boolean
  /** What they said last time, in their own words. */
  initialWant?: string
  running: boolean
  stages: { id: string; label: string }[]
  stage: string | null
  error: string
  onFinish: (values: FittingValues, how: "done" | "skipped") => void
  onCancel?: () => void
}) {
  const [step, setStep] = useState(0)
  const [want, setWant] = useState(initialWant)
  const [titles, setTitles] = useState(initial.titles)
  const [levels, setLevels] = useState<Level[]>(initial.levels.length ? initial.levels : suggestedLevels)
  const [workplace, setWorkplace] = useState<Workplace>(initial.workplace)
  const [exclude, setExclude] = useState(initial.exclude)
  const skipSeeded = useRef(initial.exclude.length > 0)

  useEffect(() => {
    capture("onboarding_started", { existing })
    logFitting({ event: "started", existing })
  }, [existing])

  const values = (): FittingValues => ({ want: want.trim(), titles, levels, workplace, exclude })
  const id = STEPS[step].id
  const canNext = id !== "titles" || titles.length > 0 || want.trim().length > 0
  const last = step === STEPS.length - 1

  const next = () => {
    capture("onboarding_step", { step: id, n: step + 1 })
    logFitting({ event: "step", step: id, n: step + 1 })
    if (last) return onFinish(values(), "done")
    const to = step + 1
    // First look at the skip step: offer the words that follow from the levels they picked.
    if (STEPS[to].id === "skip" && !skipSeeded.current) {
      skipSeeded.current = true
      setExclude(suggestSkips(levels))
    }
    setStep(to)
  }
  const skip = () => {
    capture("onboarding_skipped", { step: id, existing })
    // Defaults: what's pre-filled, with the suggested skip words only if they never saw that step.
    onFinish({ want: want.trim(), titles, levels, workplace, exclude: skipSeeded.current ? exclude : initial.exclude }, "skipped")
  }
  const toggleLevel = (l: Level) => setLevels((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : LEVELS.filter((x) => x === l || cur.includes(x))))

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface-raised p-4" aria-label="Your fitting">
      <div>
        <p className="flex items-center gap-2 font-semibold text-text">
          <Ruler className="h-4 w-4" aria-hidden /> {existing ? "Update your fitting" : "Let's take your measurements"}
        </p>
        <p className="mt-1 text-sm text-text-muted">
          {existing ? "Change what we measure your matches against. Takes a few seconds." : "Four quick questions so we cut the jobs to your size. We filled in what we could from your resume: confirm or change."}
        </p>
      </div>

      <ol className="flex gap-1.5" aria-label="Fitting steps">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex-1" aria-current={i === step ? "step" : undefined}>
            <div className={cn("h-0 border-t-2", i <= step ? "border-text" : "border-border", i < step ? "border-solid" : "border-dashed")} />
            <p className={cn("mt-1 text-[11px] font-semibold uppercase tracking-wide", i === step ? "text-text" : "text-text-muted")}>{s.label}</p>
          </li>
        ))}
      </ol>

      <CustomerCard
        rows={[
          { label: "Role", value: want.trim() ? want.trim().slice(0, 60) : titles.slice(0, 2).join(", "), active: id === "titles" },
          { label: "Level", value: step > 0 || existing ? levels.map((l) => LEVEL_LABEL[l]).join(", ") : "", active: id === "level" },
          { label: "Where", value: step > 1 || existing ? (workplace === "remote" || !home ? "Remote" : workplace === "near" ? `Near ${home}` : `Remote + near ${home}`) : "", active: id === "place" },
          { label: "Skip", value: step > 2 || existing ? exclude.slice(0, 3).join(", ") || "nothing" : "", active: id === "skip" },
        ]}
      />

      {id === "titles" && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-text">What job are you actually after?</p>
          <textarea
            className={cn(inputClass, "min-h-[4.5rem] resize-y")}
            value={want}
            maxLength={MAX_WANT}
            rows={2}
            aria-label="The job you want, in your own words"
            placeholder="In your own words, e.g. a remote operations job, open to research roles"
            onChange={(e) => setWant(e.target.value)}
          />
          <p className="text-xs text-text-muted">Plain words are fine: the kind of work, remote or not, a country. We turn it into the job titles we search for, ahead of your resume. Switching careers? Say the job you want, not the one you had.</p>
          <p className="pt-1 text-xs font-medium text-text-secondary">{want.trim() ? "Titles from your resume (remove any that aren't it)" : "Roles we'll search for"}</p>
          <ChipInput values={titles} onChange={setTitles} max={3} label="Roles you want" placeholder={titles.length ? "Add another (up to 3)" : "e.g. Operations Coordinator"} />
        </div>
      )}

      {id === "level" && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-text">What level are you looking at?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Levels">
            {levelChoices(titles, levels).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={levels.includes(l)}
                onClick={() => toggleLevel(l)}
                title={LEVEL_HINT[l]}
                className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", levels.includes(l) ? "border-text bg-text text-surface" : "border-border bg-surface text-text-secondary hover:border-text/40")}
              >
                {LEVEL_LABEL[l]}
              </button>
            ))}
          </div>
          <p className="text-xs text-text-muted">Pick more than one if you&apos;re between sizes. Jobs at a level you didn&apos;t pick rank lower and read as a weaker fit. A title with no level is never held against you.</p>
        </div>
      )}

      {id === "place" && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-text">Where do you want to work?</p>
          <Segmented label="Where" value={workplace} onChange={setWorkplace} options={WORKPLACE_OPTIONS} className="w-full sm:w-auto" />
          {workplace !== "remote" && !usState(home) && (
            <p className="text-xs text-text-muted">Your resume doesn&apos;t say which US city and state you&apos;re in, so we&apos;ll show remote jobs. Add your city and state on the Resume card to see jobs near you too.</p>
          )}
        </div>
      )}

      {id === "skip" && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-text">Any title words to skip?</p>
          <ChipInput values={exclude} onChange={setExclude} max={12} label="Title words to skip" placeholder="e.g. intern, founder" />
          {suggestSkips(levels).some((w) => !exclude.includes(w)) && (
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
              Add:
              {suggestSkips(levels)
                .filter((w) => !exclude.includes(w))
                .map((w) => (
                  <button key={w} type="button" onClick={() => setExclude((cur) => [...cur, w])} className="rounded-full border border-border px-2 py-0.5 text-text-secondary hover:text-text">
                    + {w}
                  </button>
                ))}
            </p>
          )}
          <p className="text-xs text-text-muted">Jobs with these words in the title are hidden. You can change this any time from the matches.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep(step - 1)} disabled={running}>
            Back
          </Button>
        )}
        <Button onClick={next} loading={running} disabled={!canNext}>
          {!running && last && <Sparkles className="h-4 w-4" />} {running ? "Searching" : last ? "Find my matches" : "Next"}
        </Button>
        {(titles.length > 0 || want.trim()) && !running && (
          <Button variant="text" onClick={skip} title="Use what we filled in">
            Skip, use these
          </Button>
        )}
        {existing && onCancel && (
          <Button variant="text" onClick={onCancel} disabled={running}>
            Cancel
          </Button>
        )}
      </div>
      {running && (
        <div className="space-y-2">
          <MeasuringMoment
            facts={[
              { label: "Role", value: want.trim() ? want.trim().slice(0, 60) : titles.slice(0, 2).join(", ") },
              { label: "Level", value: levels.map((l) => LEVEL_LABEL[l]).join(", ") },
              { label: "Where", value: workplace === "remote" || !home ? "Remote" : workplace === "near" ? `Near ${home}` : `Remote + near ${home}` },
            ]}
            stages={stages}
            stage={stage}
          />
          <p className="text-xs text-text-muted">Thousands of open jobs. This takes under a minute.</p>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  )
}
