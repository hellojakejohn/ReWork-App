// School grade bands in job titles. A high school math teacher's license and experience do not
// cover "Elementary School Math Teacher", though all three say "Math Teacher". Data only: edit the
// patterns. A title that names no band, or K-12, fits every band.
export type Band = 'elementary' | 'middle' | 'high'

const BANDS: Array<{ band: Band; re: RegExp }> = [
  { band: 'elementary', re: /\b(elementary|primary school|kindergarten|pre-?k|preschool|early childhood|grades? (?:k|1|2|3|4|5)\b|k-?[2-6]\b)/i },
  { band: 'middle', re: /\b(middle school|junior high|grades? (?:6|7|8)\b|6th|7th|8th|6-8)\b/i },
  { band: 'high', re: /\b(high school|senior high|grades? (?:9|10|11|12)\b|9-12|9th|10th|11th|12th)\b/i },
]
const SECONDARY = /\bsecondary\b/i
const ALL = /\bk-?12\b/i

/** The bands a title names. Empty: names none, or all of them (K-12). */
export function bandsOf(title: string): Set<Band> {
  const out = new Set<Band>()
  if (ALL.test(title)) return out
  for (const { band, re } of BANDS) if (re.test(title)) out.add(band)
  if (SECONDARY.test(title)) {
    out.add('middle')
    out.add('high')
  }
  return out
}

/**
 * The job names a band and every wanted title that names one names a different band
 * ("Elementary School Math Teacher" for someone searching "High School Math Teacher").
 */
export function bandMismatch(jobTitle: string, wanted: string[]): boolean {
  const job = bandsOf(jobTitle)
  if (!job.size) return false
  const want = new Set<Band>()
  for (const t of wanted) for (const b of bandsOf(t)) want.add(b)
  if (!want.size) return false
  return ![...job].some((b) => want.has(b))
}
