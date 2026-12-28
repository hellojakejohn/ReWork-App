// The model picks the job titles we search for. The splitter in match.ts (expandTitles) only
// cuts the resume's own title apart, which turned "Consultant / Director - Research, Operations
// & Web Delivery" into delivery-driver searches. The model reads the whole resume plus what the
// person said they want and names real job titles for any field. One small call per match run
// (a few thousand tokens in, ~100 out); any failure returns [] and the splitter stands.
import { callOverrides, generateStructured, type AICallOptions } from '@/lib/ai'
import { LEVEL_LABEL, type Level } from './fitting-shared'
import { yearsOf } from './prefilter'
import { levelOfTitle } from './fitting-shared'
import type { ParsedResume } from '@/types/parsed-resume'

export const MAX_PICKED = 4

const SCHEMA = {
  type: 'object',
  properties: { titles: { type: 'array', items: { type: 'string' } } },
  required: ['titles'],
  additionalProperties: false,
} as const

export interface PickInput {
  resume: ParsedResume
  /** Titles the person chose themselves. Kept by the caller; passed so the model adds, not repeats. */
  own: string[]
  levels?: Level[]
  workplace?: string
  /** Their own words about the job they want. Outranks everything on the resume. */
  want?: string
}

export function buildPickPrompt({ resume, own, levels, workplace, want }: PickInput): string {
  const jobs = resume.experience.slice(0, 4).map((e) => `- ${e.title} at ${e.company}${e.current ? ' (current)' : ''}: ${(e.bullets ?? []).slice(0, 2).join('; ').slice(0, 220)}`)
  const skills = resume.skills.flatMap((g) => g.items).slice(0, 25).join(', ')
  const edu = (resume.education ?? []).slice(0, 2).map((e) => [e.credential, e.field].filter(Boolean).join(' ')).filter(Boolean).join('; ')
  const certs = (resume.certifications ?? []).slice(0, 5).map((c) => c.name).filter(Boolean).join(', ')
  return `Pick the job titles to search job boards for this person. Use real, common job titles that employers post, in any field (nursing, trades, finance, tech, operations, teaching...).

Rules:
- ${MAX_PICKED} titles at most, best fit first. Different jobs they could win, not the same job reworded.
- A title must name ONE role, plain words ("Operations Manager", "Registered Nurse", "Research Consultant"). Never join roles with / & or "and", and never glue a field word onto a role word that makes a different job ("Operations Delivery").
- Seniority: use the level word of their latest title (none = none). Never add Senior, Lead, Principal, Head or Director unless their own titles say so or they have 7+ years. A mid-level "Software Engineer" gets "Software Engineer", not "Senior Software Engineer".
- Match the level they want (${levels?.length ? levels.map((l) => LEVEL_LABEL[l] ?? l).join(', ') : 'judge from their years and last title'}). Never pick a level above their experience.
- Do not repeat the titles they already chose: ${own.length ? own.join('; ') : '(none)'}.
- THEIR OWN WORDS below say what job they want. They outrank the resume's titles: the first titles you pick follow what they said (field, remote, level, country), as real job titles. Use the resume to judge level and which fields they can credibly do. If their words name a field the resume doesn't support at all, still follow their words, one step down in level.
- Without their own words, only roles their resume supports. Do not invent a career change.

THEIR OWN WORDS: ${want ? `"${want}"` : '(they said nothing)'}
HEADLINE: ${resume.contact.headline || '(none)'}
LOCATION: ${resume.contact.location || '(none)'}   WORKPLACE WANTED: ${workplace ?? 'any'}
SUMMARY: ${(resume.summary ?? '').slice(0, 400)}
EXPERIENCE:
${jobs.join('\n') || '(none)'}
SKILLS: ${skills || '(none)'}
EDUCATION: ${edu || '(none)'}
CERTIFICATIONS/LICENSES: ${certs || '(none)'}`
}

const LEAD_WORD = /\b(manager|supervisor|foreman|forewoman|chief|head|director|lead|principal|vp|vice president|senior|sr|founding)\b/gi
/** A level the person picked allows these words ("manager" lets Supervisor and Foreman through). */
const LEVEL_WORDS: Record<Level, string[]> = {
  junior: [],
  mid: [],
  senior: ['senior', 'sr', 'lead'],
  manager: ['manager', 'supervisor', 'foreman', 'forewoman', 'lead'],
  staff: ['principal', 'lead'],
  director: ['director', 'head', 'chief', 'vp', 'vice president'],
  founding: ['founding'],
}

const ENTRY_WORD = /\b(intern|internship|trainee|apprentice|junior|jr|entry[- ]level|assistant|associate|sales development representative|business development representative|sdr|bdr)\b/gi
const entryWords = (text: string): string[] => [...text.matchAll(ENTRY_WORD)].map((m) => m[1].toLowerCase())

/** Entry-level words a person with 3+ years should not be searched under, unless they use them themselves. */
export function allowedEntryWords({ resume, own, want }: Pick<PickInput, 'resume' | 'own' | 'want'>): Set<string> {
  const latest = levelOfTitle(resume.experience[0]?.title ?? '')
  if (yearsOf(resume) < 3 && (!latest || latest === 'junior' || latest === 'mid')) return new Set(['*'])
  return new Set(entryWords([...resume.experience.map((e) => e.title), ...own, want ?? ''].join(' | ')))
}

const leadWords = (text: string): string[] => [...text.matchAll(LEAD_WORD)].map((m) => m[1].toLowerCase())

/**
 * Leadership words the person has earned or asked for: in a title on their resume, a title they
 * chose, their own words, or a level they picked. A pick with any other leadership word (Manager,
 * Supervisor, Foreman, Head, Senior...) is a step up the model had no basis for, and is dropped.
 */
export function allowedLeadWords({ resume, own, levels, want }: Pick<PickInput, 'resume' | 'own' | 'levels' | 'want'>): Set<string> {
  const text = [...resume.experience.map((e) => e.title), ...own, want ?? ''].join(' | ')
  return new Set([...leadWords(text), ...(levels ?? []).flatMap((l) => LEVEL_WORDS[l] ?? [])])
}

/** Model output to clean titles: trimmed, one role each, short, no duplicates, no step up in level. */
export function cleanPicked(raw: unknown, exclude: string[] = [], allowed: Set<string> = new Set(['*']), entry: Set<string> = new Set(['*'])): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set(exclude.map((t) => t.trim().toLowerCase()))
  const out: string[] = []
  for (const t of raw) {
    if (typeof t !== 'string') continue
    const title = t.replace(/\s+/g, ' ').replace(/^[-*\d.)\s]+/, '').trim()
    if (!title || title.length > 50 || title.split(' ').length > 6) continue
    if (/[/&,;|]|\band\b/i.test(title)) continue
    if (!allowed.has('*') && leadWords(title).some((w) => !allowed.has(w))) continue
    if (!entry.has('*') && entryWords(title).some((w) => !entry.has(w))) continue
    const key = title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(title)
    if (out.length >= MAX_PICKED) break
  }
  return out
}

/** The model's titles for this person, [] on any failure (the caller falls back to the splitter). */
export async function pickSearchTitles(input: PickInput, options: AICallOptions = {}): Promise<string[]> {
  if (!input.resume.experience.length && !input.resume.contact.headline && !input.resume.education?.length) return []
  try {
    const result = await generateStructured<{ titles: string[] }>({
      task: 'jobExtract',
      system: 'You are a recruiter who knows how employers title jobs in every field.',
      messages: [{ role: 'user', content: buildPickPrompt(input) }],
      schema: SCHEMA as unknown as Record<string, unknown>,
      schemaName: 'search_titles',
      maxTokens: 400,
      temperature: 0.2,
      effort: 'low',
      ...callOverrides('jobExtract', options),
    })
    return cleanPicked(result.data.titles, input.own, allowedLeadWords(input), allowedEntryWords(input))
  } catch {
    return []
  }
}
