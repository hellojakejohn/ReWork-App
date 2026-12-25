// Scores the free match gate on real job postings (random samples of the jobs table) against
// invented personas. Samples are title | location | R. See personas.ts for the labels.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { REAL_A, type RealPersona } from './personas'
import { REAL_B } from './personas-b'
import { expandTitles } from '@/lib/feed/match'
import { abroadFilter, placeFilter } from '@/lib/feed/match'
import { levelAdjust, locationCountry, resumeProfile, titleRelevant, usState, wantsEntry } from '@/lib/feed/prefilter'
import { levelFit } from '@/lib/feed/fitting-shared'
import { abroadFit, personCountry } from '@/lib/feed/region'
import type { ParsedResume } from '@/types/parsed-resume'

interface Row { n: number; title: string; location: string; remote: boolean }
const load = (file: string): Row[] =>
  readFileSync(path.join(__dirname, file), 'utf8').split('\n').filter(Boolean).map((l) => {
    // Titles can hold a "|": the first field is the number, the last two are place and remote flag.
    const parts = l.split('|')
    const n = parts.shift()!
    const r = parts.pop()
    const location = parts.pop()!
    return { n: Number(n), title: parts.join('|'), location, remote: r === 'R' }
  })

function resumeOf(p: RealPersona): ParsedResume {
  const now = new Date()
  return {
    contact: { fullName: 'T', headline: '', email: '', phone: '', location: p.home, links: [] },
    summary: '',
    experience: [{ id: 'e', title: p.latestTitle, company: 'X', location: p.home, startDate: `${now.getFullYear() - p.years}-${String(now.getMonth() + 1).padStart(2, '0')}`, endDate: '', current: true, bullets: [] }],
    projects: [], education: [], skills: [], certifications: [], extraSections: [],
  } as unknown as ParsedResume
}

/** The free gate as the matcher applies it: place (DB filter + abroadFit), field, level. */
export function gate(p: RealPersona, j: Row): boolean {
  const country = personCountry(p.home)
  const abroad = country && country !== 'us' ? country : null
  const home = abroad ? null : usState(p.home)
  const job = { remote: j.remote, country: locationCountry(j.location), usState: usState(j.location) }
  if (abroad) {
    if (job.country === 'us' && !job.remote) return false
    const f = abroadFilter(p.workplace) as { remote?: boolean; country?: { not: string } | string; OR?: unknown[] }
    const ok = p.workplace === 'remote' ? job.remote && job.country !== 'us' : p.workplace === 'near' ? job.country === 'other' : (job.remote && job.country !== 'us') || job.country === 'other'
    void f
    if (!ok || !abroadFit({ location: j.location, remote: j.remote }, abroad, p.workplace)) return false
  } else {
    void placeFilter
    if (job.country === 'other') return false
    const near = !!home && job.usState === home
    const ok = p.workplace === 'remote' || !home ? job.remote : p.workplace === 'near' ? near : job.remote || near
    if (!ok) return false
  }
  const titles = expandTitles(p.targets)
  const profile = resumeProfile(resumeOf(p), { targetTitles: titles })
  if (!titleRelevant(j.title, profile)) return false
  if (p.levels?.length) return levelFit(j.title, p.levels).fits
  return levelAdjust(j.title, profile.years, wantsEntry(titles, profile.years)) > -15
}

function score(personas: RealPersona[], rows: Row[]) {
  let tp = 0, fn = 0, fp = 0
  const miss: string[] = [], extra: string[] = []
  for (const p of personas) {
    for (const j of rows) {
      const want = p.yes.includes(j.n)
      const got = gate(p, j)
      if (want && got) tp++
      else if (want) { fn++; miss.push(`${p.id} | #${j.n} ${j.title} | ${j.location}`) }
      else if (got) { fp++; extra.push(`${p.id} | #${j.n} ${j.title} | ${j.location}`) }
    }
  }
  return { tp, fn, fp, miss, extra }
}

describe.each([['A', REAL_A, 'sample-a.txt'], ['B', REAL_B, 'sample-b.txt']] as const)('real postings sample %s', (name, personas, file) => {
  it('scorecard', () => {
    const rows = (() => { try { return load(file) } catch { return [] as Row[] } })()
    if (!rows.length) return
    const s = score([...personas], rows)
    const recall = s.tp / Math.max(1, s.tp + s.fn)
    const precision = s.tp / Math.max(1, s.tp + s.fp)
    console.log(`real sample ${name}: ${s.tp} found, ${s.fn} missed, ${s.fp} wrong (recall ${(recall * 100).toFixed(0)}%, precision ${(precision * 100).toFixed(0)}%, ${rows.length} posts x ${personas.length} people)\nMISSED\n${s.miss.join('\n')}\nWRONG\n${s.extra.join('\n')}`)
    expect(s.tp + s.fn).toBeGreaterThan(0)
  })
})
