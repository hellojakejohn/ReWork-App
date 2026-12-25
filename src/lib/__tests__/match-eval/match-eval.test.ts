// Runs the free match gate over the synthetic personas in cases.ts and prints a scorecard.
// A job "makes the list" when it is open to the person's place, in the field of a title they
// asked for, and at a level that fits. The test fails on any miss not listed in KNOWN.
import { describe, expect, it } from 'vitest'
import { PERSONAS, type EvalJob, type Persona } from './cases'
import { expandTitles } from '@/lib/feed/match'
import { resumeProfile, titleRelevant, usState, locationCountry, isRemote, wantsEntry, levelAdjust } from '@/lib/feed/prefilter'
import { levelFit } from '@/lib/feed/fitting-shared'
import { abroadFit, personCountry } from '@/lib/feed/region'
import type { ParsedResume } from '@/types/parsed-resume'

function resumeOf(p: Persona): ParsedResume {
  return {
    contact: { fullName: 'Test Person', headline: '', email: '', phone: '', location: p.home, links: [] },
    summary: '',
    experience: [{ id: 'e1', title: p.latestTitle, company: 'Acme', location: p.home, startDate: `${new Date().getFullYear() - p.years}-${String(new Date().getMonth() + 1).padStart(2, '0')}`, endDate: '', current: true, bullets: [] }],
    projects: [],
    education: [],
    skills: [],
    certifications: [],
    extraSections: [],
  } as unknown as ParsedResume
}

export function makesList(p: Persona, j: EvalJob): boolean {
  const resume = resumeOf(p)
  const profile = resumeProfile(resume, { targetTitles: expandTitles(p.targets) })
  const country = personCountry(p.home)
  const abroad = country && country !== 'us' ? country : null
  const remote = j.remote ?? isRemote(j.location)
  // Place
  if (abroad) {
    if (!abroadFit({ location: j.location, remote }, abroad, p.workplace)) return false
  } else {
    if (locationCountry(j.location) === 'other') return false
    const home = usState(p.home)
    const onsiteOk = p.workplace !== 'remote' && !!home && usState(j.location) === home
    if (!remote && !onsiteOk) return false
    if (remote && p.workplace === 'near' && usState(j.location) !== home) return false
  }
  // Field
  if (!titleRelevant(j.title, profile)) return false
  // Level: picked levels when there are some, else by years
  if (p.levels?.length) return levelFit(j.title, p.levels).fits
  return levelAdjust(j.title, profile.years, wantsEntry(expandTitles(p.targets), profile.years)) > -15
}

// Known misses we have not fixed yet: "personaId|job title|location".
// Each is a real gap of the free title gate (it matches on shared words, not meaning). The paid
// Job match still scores the jobs that get through; these never reach it. Remove a line when fixed.
const KNOWN = new Set<string>([
  'rn-to-case-manager|Legal Case Manager|Saint Paul, MN', // "case manager" words shared, field differs
  'new-grad-marketing|Junior Social Media Manager|Remote', // wants Specialist, job says Manager
  'teacher-to-instructional-designer|Learning Experience Designer|Remote',
  'teacher-to-instructional-designer|Curriculum Developer|Remote',
  'teacher-to-instructional-designer|Learning and Development Specialist|Remote',
  'accountant|Accounts Payable Specialist|Chicago, IL',
  'warehouse-to-logistics|Transportation Coordinator|Memphis, TN',
  'warehouse-to-logistics|Inventory Control Analyst|Memphis, TN',
  'warehouse-to-logistics|Dispatcher|Memphis, TN',
  'uk-hr|HR Advisor|Manchester, UK',
  'designer|Marketing Designer|Remote',
])

describe('match eval (free gate)', () => {
  const rows: string[] = []
  let ok = 0
  let total = 0
  for (const p of PERSONAS) {
    for (const j of p.jobs) {
      const got = makesList(p, j)
      const pass = got === (j.want === 'yes')
      total++
      if (pass) ok++
      else rows.push(`${p.id} | ${j.title} | ${j.location} | wanted ${j.want}, got ${got ? 'yes' : 'no'}`)
    }
  }
  it('scorecard', () => {
    console.log(`match-eval: ${ok}/${total} pass\n` + rows.join('\n'))
    const unexpected = rows.filter((r) => !KNOWN.has(r.split(' | ').slice(0, 3).join('|')))
    expect(unexpected).toEqual([])
  })
})
