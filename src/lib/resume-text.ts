// Plain-text helpers shared by fact-guard and keyword coverage. No AI, no I/O.
import type { TailorInput, TailorOutput } from '@/types/tailor'

export function normalizeSpace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// British and American spellings read the same ("organisation" shows "organization").
const SPELLING: [RegExp, string | ((m: string) => string)][] = [
  [/isation/g, 'ization'],
  [/\b(organis|optimis|prioritis|utilis|recognis|specialis|summaris|standardis|customis|personalis|synchronis|categoris|characteris)(e|es|ed|ing)\b/g, (m: string) => m.replace(/is(e|es|ed|ing)$/, 'iz$1')],
  [/programme/g, 'program'],
  [/licence/g, 'license'],
  [/labour/g, 'labor'],
  [/behaviour/g, 'behavior'],
  [/colour/g, 'color'],
  [/favour/g, 'favor'],
  [/catalogue/g, 'catalog'],
  [/\bcentre/g, 'center'],
  [/analys(e|ing|ed|es)\b/g, 'analyz$1'],
]

/** Lowercase, one space, and US spelling, so both sides of a match are written the same way. */
export function usSpelling(text: string): string {
  let out = text
  for (const [re, to] of SPELLING) out = out.replace(re, to as string)
  return out
}

/**
 * Case-insensitive "whole term" match. Boundaries are any non-alphanumeric char, so
 * "React" doesn't match "Reactive" but "Node.js", "C#" and "CI/CD" still work.
 */
export function containsTerm(haystack: string, term: string): boolean {
  const needle = usSpelling(normalizeSpace(term).toLowerCase())
  if (!needle) return false
  const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(needle)}(?![a-z0-9])`, 'i')
  return pattern.test(usSpelling(normalizeSpace(haystack).toLowerCase()))
}

const MULTIPLIERS: Record<string, number> = { k: 1e3, m: 1e6, mm: 1e6, b: 1e9, bn: 1e9, thousand: 1e3, million: 1e6, billion: 1e9 }

// $ is optional, digits may have thousands separators/decimals, then an optional
// %, magnitude (k/m/b, or the word) or "x" suffix. Digits glued to a preceding letter
// (EC2, S3, Web3, OAuth2) are product names, not metrics, so they're skipped.
const NUMBER_RE = /(?<![A-Za-z0-9.])(\$\s?)?(\d+(?:,\d{3})*(?:\.\d+)?)(\s?%|\s?(?:thousand|million|billion)(?![A-Za-z])|(?:k|mm|m|bn|b|x)(?![A-Za-z]))?/gi

/**
 * Pull numbers out of text. `token` is normalized so "$1.2M" and "$1,200,000" compare
 * equal; `raw` is what was written, for messages. Percent and multiplier ("3x") markers
 * are part of the token: "50%" is a different claim than "50 people". Dollar signs are
 * ignored.
 */
export function extractNumbers(text: string): { raw: string; token: string }[] {
  // Fullwidth digits and the times sign read as plain digits and "x" (６× is 6x).
  // Collapse dates to their year first, otherwise "2021-05" would whitelist "5".
  const withoutMonths = text
    .normalize('NFKC')
    // "40 percent" is "40%". "1.200.000,50" and "12,5%" are how much of Europe writes 1,200,000.50
    // and 12.5%: read them that way, or a Berlin or Milan resume fails the guard on its own numbers.
    .replace(/(\d)\s?(?:percent|per cent|pct)\b/gi, '$1%')
    .replace(/\b\d{1,3}(?:\.\d{3}){2,}(?!\d)/g, (m) => m.replace(/\./g, ''))
    .replace(/\b(\d+),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/\u00d7/g, 'x')
    .replace(/\b((?:19|20)\d{2})[-/.](?:0?[1-9]|1[0-2])\b/g, '$1')
    .replace(/\b(?:0?[1-9]|1[0-2])[-/]((?:19|20)\d{2})\b/g, '$1')
  const numbers: { raw: string; token: string }[] = []
  for (const match of withoutMonths.matchAll(NUMBER_RE)) {
    const digits = match[2].replace(/,/g, '')
    const suffix = (match[3] || '').trim().toLowerCase()
    let value = parseFloat(digits)
    if (Number.isNaN(value)) continue
    let marker = ''
    if (suffix === '%') marker = '%'
    else if (suffix === 'x') marker = 'x'
    else if (suffix in MULTIPLIERS) value = value * MULTIPLIERS[suffix]
    numbers.push({ raw: match[0].trim(), token: `${Number(value.toPrecision(12))}${marker}` })
  }
  return numbers
}

// Small numbers people write as words. "One" is left out: it's mostly not a metric.
const WORD_VALUES: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

/** The number a word like "twelve" stands for, as an extractNumbers token ("12"), else null. */
export function wordToken(word: string): string | null {
  const v = WORD_VALUES[word.toLowerCase()]
  return v === undefined ? null : String(v)
}

/**
 * Tokens of every number in `text`, for the allowed side of a check. Numbers written as words
 * count too ("ten-person team" allows "10-person"), and a lone "1.200" (thousands in much of
 * Europe) also allows 1200.
 */
export function extractNumberTokens(text: string): string[] {
  const tokens = extractNumbers(text).map((n) => n.token)
  for (const w of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    const t = wordToken(w)
    if (t) tokens.push(t)
  }
  for (const m of text.matchAll(/(?<![\d.,])(\d{1,3})\.(\d{3})(?![\d.,])/g)) tokens.push(`${Number(m[1] + m[2])}`)
  return tokens
}

function extraSectionText(input: TailorInput): string[] {
  return (input.extraSections ?? []).flatMap((s) => [s.group, ...s.items])
}

/** Every string in the master resume we send to the model, flattened. */
export function tailorInputText(input: TailorInput): string {
  const parts: string[] = [
    input.summary,
    ...input.skills,
    ...(input.skillGroups ?? []).flatMap((g) => [g.group, ...g.items]),
    ...(input.certifications ?? []),
    ...extraSectionText(input),
    ...(input.evidence ?? []),
  ]
  for (const role of input.roles) {
    parts.push(role.title, role.company, role.startDate, role.endDate, role.location, ...role.bullets)
  }
  for (const edu of input.education) {
    parts.push(edu.degree, edu.field, edu.institution, edu.graduationYear, ...edu.details)
  }
  for (const project of input.projects) {
    parts.push(project.name, project.description, ...project.technologies, ...project.bullets)
  }
  return parts.filter(Boolean).join('\n')
}

/** Resume text for a tailored version (what a recruiter/ATS would read). */
export function tailorOutputText(output: TailorOutput, master: TailorInput): string {
  // Certifications and extra sections are printed unchanged on the tailored resume.
  // A skills group's name prints when any of its skills is kept.
  const kept = new Set(output.skills.map((s) => s.toLowerCase()))
  const groups = (master.skillGroups ?? []).filter((g) => g.items.some((i) => kept.has(i.toLowerCase()))).map((g) => g.group)
  const parts: string[] = [output.summary, ...output.skills, ...groups, ...(master.certifications ?? []), ...extraSectionText(master)]
  for (const role of output.roles) {
    parts.push(role.title, role.company, ...role.bullets.map((b) => b.text))
  }
  for (const edu of master.education) {
    parts.push(edu.degree, edu.field, edu.institution, ...edu.details)
  }
  const masterProjects = new Map(master.projects.map((p) => [p.id, p]))
  for (const project of output.projects) {
    parts.push(project.name, project.description, ...project.bullets.map((b) => b.text))
    parts.push(...(masterProjects.get(project.id)?.technologies ?? []))
  }
  return parts.filter(Boolean).join('\n')
}
