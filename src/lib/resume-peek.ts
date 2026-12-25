// A first look at a resume from its plain text. No model, no storage: counts only. Shown on
// /start before the visitor signs in, so there is something real to see before the sign-in ask.

export interface ResumePeek {
  words: number
  /** Lines that read as bullets (start with a bullet mark, or are sentence-length lines under a role). */
  bullets: number
  /** Bullets that contain a number, %, or $ amount. */
  bulletsWithNumbers: number
  sections: string[]
  hasEmail: boolean
  hasPhone: boolean
  hasLink: boolean
}

const SECTION_WORDS: Array<[string, RegExp]> = [
  ['Summary', /^(professional\s+)?(summary|profile|objective|about)\b/i],
  ['Experience', /^(work\s+|professional\s+|relevant\s+)?(experience|employment|work history)\b/i],
  ['Education', /^education\b/i],
  ['Skills', /^(technical\s+|core\s+|key\s+)?(skills|competencies)\b/i],
  ['Projects', /^projects?\b/i],
  ['Certifications', /^(certifications?|licenses?)\b/i],
]

const BULLET_MARK = /^\s*[•\u2022\u25CF\u25AA\u2023\u25E6\-–*·▪►➤]\s+\S/
const HAS_NUMBER = /\d|%|\$/

export function peekResume(text: string): ResumePeek {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const sections: string[] = []
  let bullets = 0
  let bulletsWithNumbers = 0
  for (const line of lines) {
    if (line.length <= 40) {
      const bare = line.replace(/[:\s]+$/, '')
      const hit = SECTION_WORDS.find(([, re]) => re.test(bare))
      if (hit && !sections.includes(hit[0])) sections.push(hit[0])
    }
    if (BULLET_MARK.test(line)) {
      bullets++
      if (HAS_NUMBER.test(line)) bulletsWithNumbers++
    }
  }
  return {
    words: text.split(/\s+/).filter(Boolean).length,
    bullets,
    bulletsWithNumbers,
    sections,
    hasEmail: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(text),
    hasPhone: /(\+?\d[\d\s().-]{8,}\d)/.test(text),
    hasLink: /(linkedin\.com|github\.com|https?:\/\/|www\.)/i.test(text),
  }
}

/** Plain-words observations for the card. Only things the counts actually support. */
export function peekNotes(p: ResumePeek): string[] {
  const notes: string[] = []
  if (p.bullets >= 4) {
    const pct = Math.round((p.bulletsWithNumbers / p.bullets) * 100)
    notes.push(
      p.bulletsWithNumbers === 0
        ? `None of your ${p.bullets} bullets has a number in it. Real numbers (team size, volume, %) are what we keep when we tailor.`
        : `${p.bulletsWithNumbers} of your ${p.bullets} bullets have a number (${pct}%). Those are the strongest lines to keep.`
    )
  }
  if (p.words < 250) notes.push(`About ${p.words} words: short. More real detail gives us more to match jobs on.`)
  else if (p.words > 1100) notes.push(`About ${p.words} words: long. Most hiring pages read one to two pages.`)
  else notes.push(`About ${p.words} words: a good length to work from.`)
  const missing = ['Experience', 'Education', 'Skills'].filter((s) => !p.sections.includes(s))
  if (missing.length) notes.push(`We didn't spot a heading for: ${missing.join(', ')}. Not a problem, we read the whole thing.`)
  if (!p.hasEmail) notes.push('No email address found at the top. Employers need one.')
  return notes
}
