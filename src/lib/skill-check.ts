// Skill check: the honest way to raise keyword coverage. Before tailoring, list the job's
// keywords the resume doesn't show and ask the user about each (No / A little / Yes, plus
// where or how). Their answers, never the model's guesses, become resume text.
//
// 1. extractJobKeywords: the model lists the job's 10-20 target keywords (same rule as the
//    tailor's targetKeywords). fitCoverage scores the master against them. Pure after that.
// 2. placeSkills: the model decides where each answer belongs (skills, a bullet on a role
//    or project, or Training) and words it from the user's note only. guardAddition
//    re-checks every addition: the keyword must be in it, every fact must come from the
//    user's note, and "A little" can't turn into "expert". Anything that fails becomes a
//    plain skill (the user did say yes) or is dropped.
// 3. applySkillAdditions: writes accepted additions into the MASTER after an explicit Add.
import { AIOutputError, classifyAIError } from '@/lib/ai-errors'
import { callOverrides, generateStructured, type AICallOptions } from '@/lib/ai'
import { dedupeKeywords, keywordCoverage, hasKeyword, keywordKey } from '@/lib/keyword-coverage'
import { parsedToMaster } from '@/lib/master-resume'
import { buildTailorInput } from '@/lib/tailor'
import { normalizeSpace, tailorInputText } from '@/lib/resume-text'
import { hasUnsupported, unsupportedFacts } from '@/lib/text-facts'
import {
  MAX_SKILL_NOTE,
  MAX_SKILL_QUESTIONS,
  TRAINING_HEADING,
  type FitCoverage,
  type SkillAddition,
  type SkillAnswer,
} from '@/lib/skill-check-shared'
import type { ParsedResume } from '@/types/parsed-resume'

export * from '@/lib/skill-check-shared'

export class SkillCheckError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly userMessage: string,
    public readonly kind: string = 'invalid_output'
  ) {
    super(message)
    this.name = 'SkillCheckError'
  }
}

async function structured<T>(options: AICallOptions, name: string, schema: object, system: string, prompt: string): Promise<T> {
  try {
    const result = await generateStructured<T>({
      task: 'evidence',
      system,
      messages: [{ role: 'user', content: prompt }],
      schema: schema as Record<string, unknown>,
      schemaName: name,
      maxTokens: 2000,
      temperature: 0.2,
      effort: 'low',
      ...callOverrides('evidence', options),
    })
    return result.data
  } catch (error) {
    if (error instanceof AIOutputError) {
      throw new SkillCheckError(error.message, 502, 'Something went wrong. Please try again.')
    }
    const classified = classifyAIError(error, 'The skill check')
    throw new SkillCheckError(String((error as Error)?.message || 'Unknown AI error'), classified.status, classified.userMessage, classified.kind)
  }
}

// ---------- 1. keywords and fit ----------

const KEYWORDS_SCHEMA = {
  type: 'object',
  properties: { keywords: { type: 'array', items: { type: 'string' } } },
  required: ['keywords'],
  additionalProperties: false,
} as const

export function buildKeywordsPrompt(job: { title: string; company: string; description: string }): string {
  return `List the 10-20 concrete skills and terms this job asks for (tools, technologies, domains, methods), most important first: required before nice-to-have, and what the posting stresses most (title, repeated, listed first) before the rest. One term each, 1-3 words, spelled as the job description spells it ("ERC-721", "user research"), never a phrase joining two ("gas and nonces", "Figma / Sketch"). No soft skills ("communication", "team player"), no job titles, no degrees or years of experience ("Bachelor's degree", "5+ years"), and no generic words any job has ("reporting", "deadlines", "fast-paced", "time zones"). Licenses and certifications the job requires do count ("RN license", "CPA").

JOB: ${job.title} at ${job.company}
${job.description}`
}

// Requirements that aren't skills: degrees and years. A resume can't "show" these in words.
const NOT_A_SKILL = /^(?:(?:a |an )?(?:bachelor'?s?|master'?s?|associate'?s?|doctoral|phd|ba|bs|ma|ms|mba)(?: degree)?|(?:college |university )?degree|\d+\+? years?(?: of)?(?: \w+)?|high school diploma|ged)$/i

export function cleanKeywords(raw: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const k of raw) {
    const raw = normalizeSpace(String(k))
    if (NOT_A_SKILL.test(raw.replace(/\s+(?:experience|skills?)$/i, ''))) continue
    const keyword = raw
      .replace(/^[-*\d.)\s]+/, '')
      .replace(/[.,;:]+$/, '')
      // "SaaS experience", "Excel skills": the thing itself is the keyword.
      .replace(/\s+(?:experience|skills?|knowledge|proficiency)$/i, '')
    // Keywords are shown to people: nothing that looks like markup, a link or code (a job post can try to steer the model).
    if (/[<>{}`]|:\/\/|www\./i.test(keyword)) continue
    if (!keyword || keyword.length > 40 || keyword.split(' ').length > 4 || NOT_A_SKILL.test(keyword)) continue
    const key = keyword.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(keyword)
  }
  return dedupeKeywords(out).slice(0, 20)
}

export async function extractJobKeywords(job: { title: string; company: string; description: string }, options: AICallOptions = {}): Promise<string[]> {
  const output = await structured<{ keywords: string[] }>(
    options,
    'job_keywords',
    KEYWORDS_SCHEMA,
    'You read job postings and list the skills they ask for, exactly as written.',
    buildKeywordsPrompt(job)
  )
  return cleanKeywords(output.keywords ?? [])
}

// ---------- 1b. the same list, with honest alternates (public fit check) ----------
//
// The job post's model call can also say how a resume would honestly word the same skill
// ("medication management" -> "medication administration", "cloud infrastructure" -> "AWS").
// The resume never goes to an AI: the alternates are matched against it locally, and a
// match only ever counts as "in other words", never as the job's own wording.

const ALT_KEYWORDS_SCHEMA = {
  type: 'object',
  properties: {
    keywords: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          alternates: { type: 'array', items: { type: 'string' } },
        },
        required: ['term', 'alternates'],
        additionalProperties: false,
      },
    },
  },
  required: ['keywords'],
  additionalProperties: false,
} as const

export const MAX_ALTERNATES = 4

export function buildAlternatesPrompt(job: { title: string; company: string; description: string }): string {
  return `${buildKeywordsPrompt(job)}

For each term, also give up to ${MAX_ALTERNATES} "alternates": other words a real resume would use for the SAME skill, duty or credential. An alternate must mean the same thing to a hiring manager: a synonym, an abbreviation or its long form, or the common name of the same tool or duty ("medication management" -> "medication administration"; "cloud infrastructure" -> "AWS"; "upsell" -> "upsold"). Never a broader skill ("management" for "people management"), a neighbouring skill, a tool that merely sits beside it, the same words reordered, or a job title. 1-3 words each. If there is no true alternate, return an empty list. Most terms have none or one.`
}

const GENERIC_ALTERNATES = new Set(
  ['management', 'manager', 'support', 'sales', 'data', 'team', 'teams', 'work', 'working', 'experience', 'skills', 'skill', 'leadership', 'communication', 'planning', 'analysis', 'systems', 'software', 'tools', 'service', 'services', 'operations', 'development', 'design', 'training', 'process', 'processes', 'reporting', 'customer', 'customers', 'client', 'clients', 'business', 'technical', 'technology', 'projects', 'project', 'care', 'health', 'finance', 'marketing', 'product', 'engineering', 'research', 'quality', 'strategy', 'growth', 'accounts', 'account', 'cloud', 'digital', 'online', 'general', 'general knowledge'].map((w) => w.toLowerCase())
)

/** The model's alternates for one keyword, kept only when they could honestly show it. */
export function cleanAlternates(keyword: string, raw: unknown, allKeywords: string[] = []): string[] {
  if (!Array.isArray(raw)) return []
  const kwKey = keywordKey(keyword)
  const others = new Set(allKeywords.filter((k) => k !== keyword).map(keywordKey))
  const kwWords = new Set(normalizeSpace(keyword).toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean))
  const out: string[] = []
  const seen = new Set<string>()
  for (const r of raw) {
    const alt = normalizeSpace(String(r ?? '')).replace(/^[-*\d.)\s]+/, '').replace(/[.,;:]+$/, '')
    if (!alt || alt.length > 40 || alt.length < 2 || alt.split(' ').length > 3) continue
    if (/[<>{}`]|:\/\/|www\./i.test(alt)) continue
    if (NOT_A_SKILL.test(alt)) continue
    const key = keywordKey(alt)
    if (!key || key === kwKey || seen.has(key)) continue
    // Another keyword in the list has its own slot: a resume that has only that one shouldn't pay for this one too.
    if (others.has(key)) continue
    const words = alt.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean)
    // Broader, not the same: "management" for "people management", one word of the keyword.
    if (words.length > 0 && words.every((w) => kwWords.has(w))) continue
    if (words.length === 1 && GENERIC_ALTERNATES.has(words[0])) continue
    // A lone short word is only safe as an acronym ("RN", "AWS", "SQL").
    if (words.length === 1 && alt.length <= 3 && alt !== alt.toUpperCase()) continue
    seen.add(key)
    out.push(alt)
    if (out.length >= MAX_ALTERNATES) break
  }
  return out
}

export interface JobKeywordTerms {
  keywords: string[]
  /** keyword -> honest alternates, only for keywords that have some. */
  alternates: Record<string, string[]>
}

export async function extractJobKeywordTerms(job: { title: string; company: string; description: string }, options: AICallOptions = {}): Promise<JobKeywordTerms> {
  const output = await structured<{ keywords: { term?: string; alternates?: string[] }[] }>(
    options,
    'job_keywords_alt',
    ALT_KEYWORDS_SCHEMA,
    'You read job postings and list the skills they ask for, exactly as written, with honest alternates.',
    buildAlternatesPrompt(job)
  )
  return keywordTermsFromOutput(output)
}

export function keywordTermsFromOutput(output: { keywords?: { term?: string; alternates?: unknown }[] }): JobKeywordTerms {
  const rows = Array.isArray(output?.keywords) ? output.keywords : []
  const keywords = cleanKeywords(rows.map((r) => String(r?.term ?? '')))
  const byKey = new Map<string, unknown>()
  for (const r of rows) {
    const key = keywordKey(cleanKeywords([String(r?.term ?? '')])[0] ?? '')
    if (key && !byKey.has(key)) byKey.set(key, r.alternates)
  }
  const alternates: Record<string, string[]> = {}
  for (const k of keywords) {
    const alts = cleanAlternates(k, byKey.get(keywordKey(k)), keywords)
    if (alts.length) alternates[k] = alts
  }
  return { keywords, alternates }
}

/** The same text the tailor scores "before" against, so the two numbers agree. */
export function resumeKeywordText(resume: ParsedResume): string {
  return tailorInputText(buildTailorInput(parsedToMaster(resume) as never))
}

export function fitCoverage(keywords: string[], resume: ParsedResume): FitCoverage {
  return keywordCoverage(keywords, resumeKeywordText(resume))
}

// ---------- 2. placing answers ----------

/** Answers worth placing: a known missing keyword, Yes or A little, note trimmed and capped. */
export function cleanAnswers(raw: unknown, allowedKeywords: string[]): SkillAnswer[] {
  if (!Array.isArray(raw)) return []
  const allowed = new Map(allowedKeywords.map((k) => [k.toLowerCase(), k]))
  const seen = new Set<string>()
  const out: SkillAnswer[] = []
  for (const a of raw as SkillAnswer[]) {
    if (!a || typeof a.keyword !== 'string') continue
    const keyword = allowed.get(normalizeSpace(a.keyword).toLowerCase())
    if (!keyword || seen.has(keyword) || (a.level !== 'yes' && a.level !== 'some')) continue
    seen.add(keyword)
    out.push({ keyword, level: a.level, note: normalizeSpace(typeof a.note === 'string' ? a.note : '').slice(0, MAX_SKILL_NOTE) })
    if (out.length >= MAX_SKILL_QUESTIONS) break
  }
  return out
}

const PLACE_SCHEMA = {
  type: 'object',
  properties: {
    additions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          keyword: { type: 'string', description: 'The keyword, copied exactly.' },
          kind: { type: 'string', enum: ['skill', 'bullet', 'training'] },
          target: { type: 'string', description: 'bullet: the role or project id. Otherwise "".' },
          group: { type: 'string', description: 'The skills group this keyword belongs in: an existing group name, or a new 1-2 word one ("Design").' },
          text: { type: 'string', description: 'skill: the keyword. bullet or training: one line.' },
        },
        required: ['keyword', 'kind', 'target', 'group', 'text'],
        additionalProperties: false,
      },
    },
  },
  required: ['additions'],
  additionalProperties: false,
} as const

const PLACE_SYSTEM = `You add a job seeker's own answers to their resume. You use only what they told you. You never add a fact, number, tool, employer, duration or level of skill they didn't state.`

function entryList(resume: ParsedResume): { id: string; label: string; kind: 'role' | 'project'; bullets: string[] }[] {
  return [
    ...resume.experience.map((e) => ({ id: e.id, label: [e.title, e.company].filter(Boolean).join(' at '), kind: 'role' as const, bullets: e.bullets })),
    ...resume.projects.map((p) => ({ id: p.id, label: p.name, kind: 'project' as const, bullets: p.bullets })),
  ]
}

export function buildPlacePrompt(resume: ParsedResume, answers: SkillAnswer[]): string {
  const groups = resume.skills.map((g) => g.group).filter(Boolean)
  return `Place each answer on the resume.

RESUME ENTRIES:
${entryList(resume)
  .map((e) => `- id: ${e.id} (${e.kind}) ${e.label}`)
  .join('\n') || '(none)'}
SKILLS GROUPS: ${groups.length ? groups.join(' | ') : '(one ungrouped list)'}

ANSWERS:
${answers.map((a) => `- keyword: ${a.keyword}\n  level: ${a.level === 'yes' ? 'yes' : 'a little'}\n  note: ${a.note || '(none)'}`).join('\n')}

RULES:
1. One addition per answer. Copy the keyword exactly.
2. kind "bullet" only when the note describes work on one of the entries above (target is its id). Start with an action verb, past tense, one line.
3. kind "training" when the note describes a class, course, bootcamp, certification or self-study, written like a course line: "Figma fundamentals, 3-hour class at school".
4. Otherwise kind "skill": text is the keyword.
5. The keyword must appear (singular or plural is fine: "design system" for "design systems"), worked in naturally as the thing done: "Ran user research with job seekers on their resume pain points while designing ReWork", "Built ReWork's design system: visual system and component library". Never tack it on ("as design systems work") and never change its form ("prototypes" for "prototyping").
6. Use only facts from the note. Never add numbers, durations, tools, places or outcomes the note doesn't state. A "a little" answer never says expert, advanced, extensive or proficient.
7. group: where the keyword belongs in the skills list. Use an existing group only if it truly fits; otherwise name a new one ("Design", "Research").
8. No em-dashes.
9. A bullet says what was done. If the note only says the keyword was used on an entry, with nothing about what was done ("used it on my project"), don't write "Used X on Y": use kind "skill".
10. When two or more answers describe the same work on the same entry, write ONE bullet that works in all of their keywords naturally, and give each of those additions that exact same text and target. Never write two bullets that say the same thing in different words, and never stack variants of one term ("AI tools and AI-assisted tools").`
}

// Words that say nothing about the work itself: "Used X while building the Y app".
const FILLER = new Set(
  'a an the and or of on in at to for with while during as by from it its this that my our used use using worked work working applied apply leveraged utilized building built project projects app apps application web site tool tools'.split(' ')
)

/** True when a bullet is the keyword and the entry's name plus filler, with nothing done in it. */
export function isThinBullet(text: string, keywords: string[], entryLabel: string): boolean {
  const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const known = new Set([...keywords.flatMap(words), ...words(entryLabel)])
  return words(text).filter((w) => !known.has(w) && !FILLER.has(w)).length < 2
}

const OVERSTATED = /\b(expert|expertise|advanced|extensive|extensively|deep|mastery|master|proficient|proficiency|senior|seasoned|strong)\b/i

/**
 * `shared`: other answers the model folded into this same bullet (rule 10). Their notes and
 * keywords are the user's own words too, so the merged bullet may use them.
 */
export function guardAddition(
  resume: ParsedResume,
  answer: SkillAnswer,
  raw: { kind: string; target: string; text: string; group?: string },
  shared: SkillAnswer[] = []
): SkillAddition {
  const asSkill = skillAddition(resume, answer.keyword, raw.group ?? (raw.kind === 'skill' ? raw.target : ''))
  if (raw.kind !== 'bullet' && raw.kind !== 'training') return asSkill
  // A bullet or a Training line needs the user's own words to come from.
  if (!answer.note) return asSkill
  const text = normalizeSpace(raw.text).replace(/^[-•*]\s*/, '').replace(/\s*[–—]\s*/g, ', ')
  if (!text || text.length > 220 || !hasKeyword(text, answer.keyword)) return asSkill
  if (OVERSTATED.test(text) && !OVERSTATED.test(answer.note)) return asSkill
  const entry = raw.kind === 'bullet' ? entryList(resume).find((e) => e.id === raw.target) : null
  if (raw.kind === 'bullet' && !entry) return asSkill
  const keywords = [answer.keyword, ...shared.map((s) => s.keyword)]
  if (entry && isThinBullet(text, keywords, entry.label)) return asSkill
  // Allowed: the user's notes and keywords. The entry's own name may be repeated.
  const allowed = [answer.note, ...shared.map((s) => s.note), ...keywords, entry?.label ?? ''].join('\n')
  if (hasUnsupported(unsupportedFacts(text, allowed))) return asSkill
  return entry
    ? { keyword: answer.keyword, kind: 'bullet', target: entry.id, targetLabel: entry.label, text }
    : { keyword: answer.keyword, kind: 'training', target: '', targetLabel: TRAINING_HEADING, text }
}

function skillAddition(resume: ParsedResume, keyword: string, group: string): SkillAddition {
  const wanted = normalizeSpace(group).replace(/[^\p{L}\p{N} &/+-]/gu, '').slice(0, 30)
  const existing = resume.skills.find((g) => g.group && g.group.toLowerCase() === wanted.toLowerCase())?.group
  // A new group name is a heading, not a claim; with no name at all, the first group.
  const target = existing ?? (wanted && resume.skills.some((g) => g.group) ? wanted : resume.skills[0]?.group ?? '')
  return { keyword, kind: 'skill', target, targetLabel: target ? `Skills: ${target}` : 'Skills', text: keyword }
}

/** Without the model (it failed, or AI is paused): every answer becomes a plain skill. */
export function fallbackAdditions(resume: ParsedResume, answers: SkillAnswer[]): SkillAddition[] {
  return answers.map((a) => skillAddition(resume, a.keyword, ''))
}

export async function placeSkills(resume: ParsedResume, answers: SkillAnswer[], options: AICallOptions = {}): Promise<SkillAddition[]> {
  if (answers.length === 0) return []
  // Bare answers (no note) can only become skills, but the model still picks their group.
  const output = await structured<{ additions: { keyword: string; kind: string; target: string; group?: string; text: string }[] }>(
    options,
    'skill_additions',
    PLACE_SCHEMA,
    PLACE_SYSTEM,
    buildPlacePrompt(resume, answers)
  )
  const placed = output.additions ?? []
  const byKeyword = new Map(placed.map((p) => [normalizeSpace(p.keyword).toLowerCase(), p]))
  // Answers the model folded into one bullet share its text and target (rule 10).
  const bulletKey = (r: { kind: string; target: string; text: string }) => (r.kind === 'bullet' ? `${r.target}\n${normalizeSpace(r.text).toLowerCase()}` : '')
  const rawFor = (a: SkillAnswer) => byKeyword.get(a.keyword.toLowerCase())
  return answers.map((a) => {
    const raw = rawFor(a)
    if (!raw) return skillAddition(resume, a.keyword, '')
    const key = bulletKey(raw)
    const shared = key ? answers.filter((o) => o !== a && o.note && rawFor(o) && bulletKey(rawFor(o)!) === key) : []
    return guardAddition(resume, a, raw, shared)
  })
}

// ---------- 3. apply to the master (pure) ----------

export function applySkillAdditions(resume: ParsedResume, additions: SkillAddition[]): { resume: ParsedResume; applied: number } {
  const next: ParsedResume = JSON.parse(JSON.stringify(resume))
  let applied = 0
  for (const a of additions) {
    if (a.kind === 'skill') {
      if (next.skills.some((g) => g.items.some((i) => i.toLowerCase() === a.text.toLowerCase()))) continue
      const group = next.skills.find((g) => g.group === a.target) ?? (a.target ? null : next.skills[0])
      if (group) group.items.push(a.text)
      else next.skills.push({ group: a.target, items: [a.text] })
      applied++
    } else if (a.kind === 'bullet') {
      const entry = next.experience.find((e) => e.id === a.target) ?? next.projects.find((p) => p.id === a.target)
      if (!entry || entry.bullets.some((b) => normalizeSpace(b).toLowerCase() === a.text.toLowerCase())) continue
      entry.bullets.push(a.text)
      applied++
    } else {
      let section = next.extraSections.find((s) => /^(training|courses|coursework|professional development)$/i.test(s.heading.trim()))
      if (!section) {
        section = { heading: TRAINING_HEADING, items: [] }
        next.extraSections.push(section)
      }
      if (section.items.some((i) => normalizeSpace(i).toLowerCase() === a.text.toLowerCase())) continue
      section.items.push(a.text)
      applied++
    }
  }
  return { resume: next, applied }
}
