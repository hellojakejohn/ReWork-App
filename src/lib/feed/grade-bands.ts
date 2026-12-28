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

// School subjects in teaching titles: an English teacher job is no match for a math teacher.
const SUBJECTS: Array<{ id: string; re: RegExp }> = [
  { id: 'math', re: /\b(math|maths|mathematics|algebra|geometry|calculus|statistics)\b/i },
  { id: 'english', re: /\b(english|ela|language arts|literacy|reading|writing)\b/i },
  { id: 'science', re: /\b(science|biology|chemistry|physics|earth science|anatomy)\b/i },
  { id: 'history', re: /\b(history|social studies|geography|civics|government|economics)\b/i },
  { id: 'arts', re: /\b(art|music|band|choir|orchestra|drama|theat(?:er|re)|dance)\b/i },
  { id: 'pe', re: /\b(physical education|pe|health education|p\.e\.)\b/i },
  { id: 'language', re: /\b(spanish|french|german|chinese|latin|world language|foreign language|esl|ell)\b/i },
  { id: 'sped', re: /\b(special education|sped|special ed|resource teacher|intervention(?:ist)?)\b/i },
  { id: 'cs', re: /\b(computer science|coding|programming|technology education)\b/i },
]

export function subjectsOf(title: string): Set<string> {
  return new Set(SUBJECTS.filter((s) => s.re.test(title)).map((s) => s.id))
}

/** Both name a school subject and no wanted title shares the job's ("English Teacher" for "Math Teacher"). Teaching titles only. */
export function subjectMismatch(jobTitle: string, wanted: string[]): boolean {
  const teaching = /\b(teacher|instructor|educator|tutor|faculty)\b/i
  if (!teaching.test(jobTitle)) return false
  const job = subjectsOf(jobTitle)
  if (!job.size) return false
  const want = new Set<string>()
  for (const t of wanted) if (teaching.test(t)) for (const s of subjectsOf(t)) want.add(s)
  if (!want.size) return false
  return ![...job].some((s) => want.has(s))
}
