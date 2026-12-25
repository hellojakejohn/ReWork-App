// Signup-to-tailor journey, offline: the Anthropic call is faked, the job table is in memory,
// and nothing touches the network, a session or production data. It is the loop's smoke check:
// if a change breaks the path a new user walks (read resume -> matches -> tailor -> changes),
// this fails before they do.
import { describe, expect, it, vi } from 'vitest'
import { anthropicJson, fakeAnthropic } from './fixtures/fake-anthropic'
import { fakeDb } from './fixtures/fake-feed-db'
import { parseResume } from '@/lib/parse-resume'
import { masterToParsed, parsedToMaster } from '@/lib/master-resume'
import { runMatch } from '@/lib/feed/match'
import { pickAutoTailorMatch } from '@/lib/auto-tailor'
import { applyTailorOutput, buildTailorInput } from '@/lib/tailor'
import { factGuard } from '@/lib/fact-guard'
import { coverageReport } from '@/lib/keyword-coverage'
import { applyChangeDecision, buildChanges } from '@/lib/tailor-changes'
import type { ParsedResume } from '@/types/parsed-resume'
import type { TailorOutput } from '@/types/tailor'

const SOURCE = `Marcus Hill
Restaurant General Manager
Saint Paul, MN | marcus.hill@example.com | (651) 555-0100

SUMMARY
Restaurant general manager who runs scheduling, inventory and vendor ordering.

SKILLS
Excel, Scheduling, Vendor management, Inventory

EXPERIENCE
General Manager, Riverside Grill, Saint Paul, MN
2018 - Present
- Ran weekly inventory and vendor ordering in Excel
- Scheduled 28 staff across two shifts

EDUCATION
St. Paul College, Associate degree in Hospitality, 2017
`

const parsedByModel: ParsedResume = {
  contact: { fullName: 'Marcus Hill', headline: 'Restaurant General Manager', email: 'marcus.hill@example.com', phone: '(651) 555-0100', location: 'Saint Paul, MN', links: [] },
  summary: 'Restaurant general manager who runs scheduling, inventory and vendor ordering.',
  skills: [{ group: '', items: ['Excel', 'Scheduling', 'Vendor management', 'Inventory'] }],
  experience: [
    {
      id: 'exp_1', title: 'General Manager', company: 'Riverside Grill', location: 'Saint Paul, MN', startDate: '2018', endDate: '', current: true,
      bullets: ['Ran weekly inventory and vendor ordering in Excel', 'Scheduled 28 staff across two shifts'],
    },
  ],
  projects: [],
  education: [{ id: 'edu_1', school: 'St. Paul College', credential: 'Associate degree', field: 'Hospitality', startDate: '', endDate: '2017', details: [] }],
  certifications: [],
  extraSections: [],
}

const jobText = 'Coordinate vendors, scheduling and inventory. Excel required. Track purchase orders and work orders. '.repeat(3)
const jobs = [
  { id: 'gh:a:1', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Operations Coordinator', location: 'Remote - US', remote: true, description: jobText, url: 'u1' },
  { id: 'gh:a:2', source: 'greenhouse', board: 'greenhouse:a', company: 'Acme', title: 'Senior Software Engineer', location: 'Remote - US', remote: true, description: 'Go and Kubernetes. '.repeat(10), url: 'u2' },
]
const jobKeywords = ['vendor management', 'scheduling', 'inventory', 'Excel', 'work orders', 'purchase orders']

describe('new user journey (offline)', () => {
  it('reads a resume, matches jobs, tailors without inventing, and lists accept/revert changes', async () => {
    // 1. Upload: the model reads it, the validator checks every value is in the file.
    const { client } = fakeAnthropic(() => anthropicJson(parsedByModel))
    const { resume, needsReview } = await parseResume({ kind: 'text', text: SOURCE }, { client })
    expect(needsReview).toEqual([])
    expect(resume.contact.fullName).toBe('Marcus Hill')

    // 2. Matches: the right job surfaces, the engineer job does not.
    const { db, matches } = fakeDb(jobs)
    const extract = vi.fn(async () => jobKeywords)
    const run = await runMatch(
      { db, extract, workdayBoards: [], usajobs: null, adzuna: null, himalayas: false, fetchFn: vi.fn(async () => new Response('{}', { status: 404 })) as unknown as typeof fetch },
      { userId: 'u', resumeId: 'r', resume, prefs: { targetTitles: ['Operations Coordinator'], workplace: 'both' } }
    )
    expect(run.scored).toBe(1)
    expect([...matches.values()].map((m) => m.jobId)).toEqual(['gh:a:1'])
    const top = matches.get('r|gh:a:1')!
    expect(top.score).toBeGreaterThan(40)
    expect(top.missing).toContain('work orders')
    // A weak first match is never auto-tailored.
    expect(pickAutoTailorMatch([{ fit: 'Good', score: top.score, applicationId: null }])).toBeNull()

    // 3. Tailor: the model (faked) tries to add a skill the resume never had.
    const master = parsedToMaster(resume)
    const input = buildTailorInput(master)
    const out: TailorOutput = {
      targetKeywords: jobKeywords,
      summary: 'Operations-minded manager who runs scheduling, inventory and vendor management.',
      roles: [
        {
          ...input.roles[0],
          bullets: [
            { text: 'Ran weekly inventory and vendor management in Excel', reason: 'Matches the job' },
            { text: 'Scheduled 28 staff across two shifts', reason: 'Kept' },
          ],
        },
      ],
      education: input.education.map((e) => ({ id: e.id, degree: e.degree, institution: e.institution, graduationYear: e.graduationYear })),
      projects: [],
      skills: ['Excel', 'Inventory', 'Scheduling', 'Vendor management', 'Kubernetes'],
    }
    const { cleaned, warnings } = factGuard(input, out)
    expect(cleaned.skills).not.toContain('Kubernetes')
    expect(warnings.some((w) => w.type === 'skill_dropped')).toBe(true)

    // Coverage never gets worse than the master resume.
    const cov = coverageReport(input, cleaned)
    expect(cov.tailored.present.length).toBeGreaterThanOrEqual(cov.master.present.length)

    // 4. Result: the tailored resume keeps the person's facts, and each change can be reverted.
    const tailored = masterToParsed(applyTailorOutput(master, input, cleaned))
    expect(tailored.contact).toEqual(resume.contact)
    expect(tailored.experience[0].company).toBe('Riverside Grill')
    const changes = buildChanges(input, cleaned)
    expect(changes.length).toBeGreaterThan(0)
    const reverted = applyChangeDecision(JSON.parse(JSON.stringify(applyTailorOutput(master, input, cleaned))), changes[0], 'reverted')
    expect(reverted).toBeTruthy()
  })
})
