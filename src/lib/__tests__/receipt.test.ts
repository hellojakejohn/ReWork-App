import { describe, expect, it } from 'vitest'
import { buildReceipt, fitGains, missingNudge, REAL_NUMBER_QUESTION, startingPoint } from '@/lib/receipt'
import type { FactGuardWarning } from '@/types/tailor'

const base = {
  changes: [],
  keywords: { presentBefore: [], presentAfter: [] },
  coverageBefore: null,
  coverageAfter: null,
  warnings: [] as FactGuardWarning[],
}

describe('buildReceipt', () => {
  it('counts only accepted changes as kept', () => {
    const r = buildReceipt({ ...base, changes: [{ status: 'accepted' }, { status: 'reverted' }, { status: 'accepted' }] })
    expect(r.kept).toBe(2)
  })

  it('counts keywords the master did not cover', () => {
    const r = buildReceipt({
      ...base,
      keywords: { presentBefore: ['SQL'], presentAfter: ['SQL', 'Kubernetes', 'GitHub Actions'] },
      coverageBefore: 20,
    })
    expect(r.keywordsAdded).toBe(2)
    expect(r.keywordsAddedList).toEqual(['Kubernetes', 'GitHub Actions'])
  })

  it('reports the job match before and after', () => {
    const r = buildReceipt({ ...base, keywords: { presentBefore: ['SQL'], presentAfter: ['SQL', 'Go'] }, coverageBefore: 20, coverageAfter: 55 })
    expect(r.match).toEqual({ before: 20, after: 55 })
    expect(buildReceipt({ ...base, keywords: { presentBefore: [], presentAfter: ['SQL'] }, coverageBefore: 40, coverageAfter: 60 }).match).toBeNull()
    expect(buildReceipt({ ...base, keywords: { presentBefore: ['SQL'], presentAfter: ['SQL'] }, coverageBefore: 20, coverageAfter: null }).match).toBeNull()
  })

  it('reports keywords added as unknown for results saved before coverage was recorded', () => {
    const r = buildReceipt({ ...base, keywords: { presentBefore: [], presentAfter: ['SQL'] }, coverageBefore: 40 })
    expect(r.keywordsAdded).toBeNull()
  })

  it('a master that covered nothing makes every covered keyword new', () => {
    const r = buildReceipt({ ...base, keywords: { presentBefore: [], presentAfter: ['SQL', 'Go'] }, coverageBefore: 0 })
    expect(r.keywordsAdded).toBe(2)
  })

  it('lists one left-out claim per fact-guard removal, and none for restored entries', () => {
    const warnings: FactGuardWarning[] = [
      {
        type: 'new_number',
        section: 'roles',
        id: 'role-0',
        message: 'Bullet introduced numbers not in your resume (40%); reverted to your original bullet.',
        attempted: 'Increased revenue by 40%',
        restored: 'Increased revenue',
      },
      { type: 'skill_dropped', section: 'skills', message: 'Dropped', attempted: 'Rust, Go' },
      { type: 'entry_restored', section: 'roles', id: 'role-1', message: 'Restored', restored: 'Engineer at Acme' },
      { type: 'entry_discarded', section: 'roles', message: 'Discarded', attempted: 'CTO at Initech' },
    ]
    const r = buildReceipt({ ...base, warnings })
    expect(r.leftOut.map((c) => c.claim)).toEqual(['Increased revenue by 40%', 'Rust, Go', 'CTO at Initech'])
    expect(r.restored).toBe(1)
    expect(r.invented).toBe(0)
  })

  it('offers "Add it" only for a number taken out of a bullet the master still has', () => {
    const warnings: FactGuardWarning[] = [
      { type: 'new_number', section: 'roles', id: 'role-0', message: '', attempted: 'Cut costs 30%', restored: 'Cut costs' },
      { type: 'new_number', section: 'roles', id: 'role-0', message: '', attempted: 'Saved $2M' }, // removed, no original
      { type: 'new_number', section: 'summary', message: '', attempted: '10 years of Go', restored: 'Years of Go' },
    ]
    const [withOriginal, removed, summary] = buildReceipt({ ...base, warnings }).leftOut
    expect(withOriginal.evidence).toEqual({ section: 'roles', entryId: 'role-0', bullet: 'Cut costs' })
    expect(withOriginal.question).toBe(REAL_NUMBER_QUESTION)
    expect(removed.evidence).toBeNull()
    expect(summary.evidence).toBeNull()
  })

  it('ignores warnings with no attempted text', () => {
    const r = buildReceipt({ ...base, warnings: [{ type: 'new_number', section: 'roles', id: 'r', message: '' }] })
    expect(r.leftOut).toHaveLength(0)
  })
})

describe('missingNudge', () => {
  const target = ['Java', 'Spring Boot', 'Azure', 'React', 'TypeScript', 'Docker']
  it('names the top missing skills when much of the job is missing', () => {
    expect(missingNudge(target, ['Docker', 'Java', 'Azure', 'Spring Boot'])).toEqual(['Java', 'Spring Boot', 'Azure'])
  })
  it('stays quiet when little is missing or the gaps are minor', () => {
    expect(missingNudge(target, ['Java', 'Azure'])).toBeNull()
    expect(missingNudge([...target, 'a', 'b', 'c', 'd', 'e', 'f'], ['d', 'e', 'f'])).toBeNull()
  })
})

describe('skill check starting point', () => {
  // Manav, Nov 26: the skill check took him from 46 to 64, then the tailor measured 64 to 64.
  const target = ['Python', 'Java', 'AI tools', 'GitHub', 'Go']
  const master = { score: 64, present: ['Python', 'Java', 'AI tools', 'GitHub'] }

  it('measures from before the skill check', () => {
    const r = buildReceipt({
      ...base,
      keywords: { presentBefore: master.present, presentStart: ['Python', 'GitHub'], presentAfter: master.present },
      coverageBefore: 64,
      coverageStart: 46,
      coverageAfter: 64,
    })
    expect(r.match).toEqual({ before: 46, after: 64 })
    expect(r.keywordsAddedList).toEqual(['Java', 'AI tools'])
  })

  it('falls back to the master when no start was recorded', () => {
    const r = buildReceipt({ ...base, keywords: { presentBefore: ['SQL'], presentAfter: ['SQL'] }, coverageBefore: 64, coverageAfter: 64 })
    expect(r.match).toEqual({ before: 64, after: 64 })
  })

  it('keeps a believable start only', () => {
    expect(startingPoint({ score: 46, present: ['Python', 'GitHub', 'Rust'] }, master, target)).toEqual({ score: 46, present: ['Python', 'GitHub'] })
    expect(startingPoint({ score: 64, present: [] }, master, target)).toBeNull()
    expect(startingPoint({ score: 80, present: [] }, master, target)).toBeNull()
    expect(startingPoint({ score: 4.5, present: [] }, master, target)).toBeNull()
    expect(startingPoint({ score: -1, present: [] }, master, target)).toBeNull()
    expect(startingPoint({ score: 10, present: 'Python' }, master, target)).toBeNull()
    expect(startingPoint(undefined, master, target)).toBeNull()
  })
})

describe('fitGains', () => {
  it('shows nothing at the 97 top', () => {
    expect(fitGains(['aws', 'gcp'], [], ['aws', 'gcp'], 97)).toEqual([])
  })
  it('reads gains off the fit % and never reports a second scale', () => {
    const target = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
    const gains = fitGains(target, ['a', 'b', 'c'], ['d', 'e'], 60)
    expect(gains.length).toBeGreaterThan(0)
    for (const g of gains) expect(g.gain).toBeGreaterThan(0)
  })
})
