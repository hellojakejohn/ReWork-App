// "Share my before/after": an opt-in, anonymized public example of one tailor.
// Only a whitelist leaves the building: job title, keyword coverage numbers and the bullets
// the user ticked (before and after). Scrubbing is deterministic (known fields + patterns),
// never model-based, and fails closed: a bullet that still looks like it holds PII is dropped.
// Pure and client-safe. Storage lives in share-example-server.ts.
import type { ParsedResume } from '@/types/parsed-resume'

export const MAX_EXTRAS = 10
export const MAX_SHARED_CHANGES = 6

export interface SharedChange {
  id: string
  before: string
  after: string
}

export interface ShareExample {
  jobTitle: string
  coverageBefore: number | null
  coverageAfter: number | null
  hideOrgs: boolean
  changes: SharedChange[]
}

export interface ShareSource {
  jobTitle: string
  company: string
  coverageBefore: number | null
  coverageAfter: number | null
  /** Resumes to read personal details from (the tailored one and the master). */
  resumes: ParsedResume[]
  changes: { id: string; before: string; after: string; status: string }[]
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const URL_LIKE = /\b(?:https?:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|dev|ai|app|me|us|edu|gov|info|xyz|careers)\b(?:\/\S*)?/gi
const HANDLE = /(?<![\w.])@[a-z0-9_]{2,}/gi
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g
const STREET = /\b\d{1,6}\s+(?:[A-Za-z0-9.'-]+\s+){0,4}(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|way|pl|place|pkwy|parkway)\b\.?/gi
const STATE_ZIP = /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/g
const ORG_SUFFIX = /[,.]?\s+(?:inc|llc|ltd|corp|corporation|co|company|gmbh|plc|llp|lp)\.?$/i

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const clean = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '')

export interface PiiLiteral {
  text: string
  as: string
}

/** Everything we know that must not appear: the person, their employers and schools, and what they typed. */
export function collectLiterals(source: Pick<ShareSource, 'company' | 'resumes'>, hideOrgs: boolean, extras: string[]): PiiLiteral[] {
  const out: PiiLiteral[] = []
  const add = (text: string, as: string, min = 2) => {
    const t = clean(text)
    if (t.length >= min) out.push({ text: t, as })
  }
  for (const r of source.resumes) {
    const c = r.contact
    add(c.fullName, '[Name]')
    for (const part of clean(c.fullName).split(' ')) add(part.replace(/[^\p{L}\p{N}'-]/gu, ''), '[Name]')
    add(c.email, '[email]')
    add(c.phone, '[phone]')
    for (const part of clean(c.location).split(',')) add(part, '[City]', 3)
    for (const l of c.links) {
      add(l.url, '[link]')
      add(l.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), '[link]')
    }
    if (hideOrgs) {
      for (const e of r.experience) {
        add(e.company, '[Company]', 2)
        add(e.company.replace(ORG_SUFFIX, ''), '[Company]', 2)
        add(e.location, '[City]', 3)
      }
      for (const e of r.education) add(e.school, '[School]', 3)
      for (const p of r.projects) add(p.name, '[Project]', 3)
      for (const cert of r.certifications) add(cert.issuer, '[Org]', 3)
    }
  }
  if (hideOrgs) {
    add(source.company, '[Company]', 2)
    add(source.company.replace(ORG_SUFFIX, ''), '[Company]', 2)
  }
  for (const x of extras) add(x, '[hidden]', 2)
  // Longest first so "Acme Robotics" is replaced before "Acme".
  return out.sort((a, b) => b.text.length - a.text.length)
}

const literalRe = (text: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(text)}(?![\\p{L}\\p{N}])`, 'giu')

export function scrubText(input: string, literals: PiiLiteral[]): string {
  let t = clean(input)
  for (const l of literals) t = t.replace(literalRe(l.text), l.as)
  t = t.replace(EMAIL, '[email]').replace(URL_LIKE, '[link]').replace(HANDLE, '[handle]')
  t = t.replace(STREET, '[address]').replace(STATE_ZIP, '[city]').replace(PHONE, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone]' : m))
  return t
}

/** True when text still holds something the scrubber should have removed. Used as a last gate. */
export function leaks(text: string, literals: PiiLiteral[]): boolean {
  const patterns = [EMAIL, URL_LIKE, HANDLE, STREET]
  if (patterns.some((p) => new RegExp(p.source, p.flags.replace('g', '')).test(text))) return true
  if ([...text.matchAll(PHONE)].some((m) => m[0].replace(/\D/g, '').length >= 9)) return true
  return literals.some((l) => new RegExp(literalRe(l.text).source, 'iu').test(text))
}

/** Parse the extra words a user wants hidden: comma or line separated, capped. */
export function parseExtras(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\n,]/) : []
  return list.map((x) => clean(x).slice(0, 80)).filter((x) => x.length >= 2).slice(0, MAX_EXTRAS)
}

/** Build the public example. `selectedIds` null = all kept bullets (the first preview). */
export function buildShareExample(source: ShareSource, opts: { hideOrgs: boolean; extras: string[]; selectedIds: string[] | null }): ShareExample {
  const literals = collectLiterals(source, opts.hideOrgs, opts.extras)
  const picked = source.changes
    .filter((c) => c.status !== 'reverted' && clean(c.before) && clean(c.after))
    .filter((c) => !opts.selectedIds || opts.selectedIds.includes(c.id))
  const changes: SharedChange[] = []
  for (const c of picked) {
    const before = scrubText(c.before, literals)
    const after = scrubText(c.after, literals)
    // Fail closed: if anything still matches, the bullet stays private.
    if (leaks(before, literals) || leaks(after, literals)) continue
    changes.push({ id: c.id, before, after })
    if (changes.length >= MAX_SHARED_CHANGES) break
  }
  const jobTitle = scrubText(source.jobTitle, literals)
  return {
    jobTitle: leaks(jobTitle, literals) ? 'A role' : jobTitle.slice(0, 120),
    coverageBefore: source.coverageBefore,
    coverageAfter: source.coverageAfter,
    hideOrgs: opts.hideOrgs,
    changes,
  }
}
