// Number styles outside the US must not trip the fact guard on a person's own numbers.
// Found by writing legit rewrites for non-US and non-tech resumes (match eval, Dec 25).
import { describe, expect, it } from 'vitest'
import { extractNumbers, extractNumberTokens } from '@/lib/resume-text'
import { factGuard } from '@/lib/fact-guard'
import type { TailorInput, TailorOutput } from '@/types/tailor'

function run(masterBullet: string, rewrite: string) {
  const master: TailorInput = {
    summary: '',
    roles: [{ id: 'r1', title: 'Operations Lead', company: 'Acme', startDate: '2020', endDate: '2023', location: '', bullets: [masterBullet] }],
    education: [],
    projects: [],
    skills: [],
    skillGroups: [],
    certifications: [],
  }
  const output: TailorOutput = { targetKeywords: [], summary: '', roles: [{ id: 'r1', title: 'Operations Lead', company: 'Acme', startDate: '2020', endDate: '2023', bullets: [{ text: rewrite, reason: '' }] }], education: [], projects: [], skills: [] }
  return factGuard(master, output)
}
const kept = (a: string, b: string) => {
  const r = run(a, b)
  expect(r.warnings.filter((w) => w.type === 'new_number')).toEqual([])
  expect(r.cleaned.roles[0].bullets[0].text).toBe(b)
}
const reverted = (a: string, b: string) => {
  const r = run(a, b)
  expect(r.warnings.some((w) => w.type === 'new_number')).toBe(true)
  expect(r.cleaned.roles[0].bullets[0].text).toBe(a)
}

describe('number styles', () => {
  it('percent word is the percent sign', () => {
    kept('Raised retention 40 percent', 'Raised customer retention by 40%')
    kept('Raised retention by 40%', 'Raised retention 40 percent')
  })
  it('decimal comma', () => {
    expect(extractNumbers('Cut waste 12,5%')[0].token).toBe('12.5%')
    kept('Ridotto gli sprechi del 12,5%', 'Cut waste by 12.5%')
  })
  it('dot thousands', () => {
    expect(extractNumbers('1.200.000 EUR')[0].token).toBe('1200000')
    expect(extractNumberTokens('Served 1.200 clients')).toContain('1200')
    kept('Served 1.200 clients a year', 'Served 1,200 clients a year')
  })
  it('number words', () => {
    kept('Led a ten-person team', 'Led a 10-person team')
    kept('Led a 10-person team', 'Led a ten-person team')
    kept('Worked 12-hour shifts', 'Worked twelve-hour shifts')
  })
  it('still catches invented numbers', () => {
    reverted('Raised retention 40 percent', 'Raised retention by 45%')
    reverted('Led a ten-person team', 'Led a 12-person team')
    reverted('Served 1.200 clients a year', 'Served 12,000 clients a year')
    reverted('Led a team', 'Led a team of twelve')
  })
})

describe('plain calendar words are not new claims', () => {
  it('months and weekdays', async () => {
    const { newNames } = await import('@/lib/fact-guard')
    expect(newNames('Trained new hires every Monday in December', 'Trained new hires')).toEqual([])
    expect(newNames('Held a Salesforce rollout', 'Trained new hires')).toEqual(['Salesforce'])
  })
})
