import { describe, expect, it } from 'vitest'
import {
  applySkillAdditions,
  cleanAnswers,
  cleanKeywords,
  fallbackAdditions,
  fitCoverage,
  guardAddition,
  isThinBullet,
  type SkillAnswer,
} from '@/lib/skill-check'
import type { ParsedResume } from '@/types/parsed-resume'

const resume: ParsedResume = {
  contact: { fullName: 'Jakob Johnson', headline: 'Software Engineer', email: '', phone: '', location: '', links: [] },
  summary: 'Full-stack engineer who designs and ships web products.',
  skills: [
    { group: 'Frontend', items: ['React', 'TypeScript'] },
    { group: 'Design', items: ['UX flows'] },
  ],
  experience: [
    { id: 'role-1', title: 'Founding Engineer', company: 'TripQuest Inc.', location: '', startDate: '2026-03', endDate: '', current: true, bullets: ['Designing and shipping an iOS app in React Native.'] },
  ],
  projects: [{ id: 'proj-1', name: 'ReWork', url: '', dates: '2024', bullets: ['Designed the full product from concept.'], tech: [] }],
  education: [],
  certifications: [],
  extraSections: [],
}

const figma: SkillAnswer = { keyword: 'Figma', level: 'some', note: 'took a 3-hour figma class at school' }

describe('keywords and fit', () => {
  it('cleans the model list', () => {
    expect(cleanKeywords(['Figma', 'figma', '- Sketch.', '', 'a very long phrase that is not a keyword at all'])).toEqual(['Figma', 'Sketch'])
    expect(cleanKeywords(["Bachelor's degree", 'Degree', '5+ years', '3 years of experience', 'High school diploma', 'SaaS experience', 'Excel skills', 'CPA', 'RN license', 'MBA'])).toEqual(['SaaS', 'Excel', 'CPA', 'RN license'])
  })
  it('scores the resume like the tailor does', () => {
    const fit = fitCoverage(['React', 'Figma', 'TypeScript', 'user research'], resume)
    expect(fit.present).toEqual(['React', 'TypeScript'])
    expect(fit.missing).toEqual(['Figma', 'user research'])
    // Weighted by order: React 1 + TypeScript 0.67 of 3.
    expect(fit.score).toBe(56)
  })
})

describe('cleanAnswers', () => {
  it('keeps yes and a little for known keywords only', () => {
    const out = cleanAnswers(
      [figma, { keyword: 'Sketch', level: 'no', note: '' }, { keyword: 'Kubernetes', level: 'yes', note: '' }, { keyword: 'figma', level: 'yes', note: 'dup' }],
      ['Figma', 'Sketch']
    )
    expect(out).toEqual([figma])
  })
})

describe('guardAddition', () => {
  it('keeps a training line built from the note', () => {
    const a = guardAddition(resume, figma, { kind: 'training', target: '', text: 'Figma fundamentals (3-hour class at school)' })
    expect(a).toMatchObject({ kind: 'training', targetLabel: 'Training', text: 'Figma fundamentals (3-hour class at school)' })
  })
  it('turns invented facts into a plain skill', () => {
    expect(guardAddition(resume, figma, { kind: 'training', target: '', text: 'Figma certification from Stanford, 40 hours' })).toMatchObject({ kind: 'skill', text: 'Figma' })
  })
  it('never lets "a little" read as expert', () => {
    expect(guardAddition(resume, figma, { kind: 'training', target: '', text: 'Advanced Figma class at school' })).toMatchObject({ kind: 'skill' })
  })
  it('needs a real entry and the keyword for a bullet', () => {
    const yes: SkillAnswer = { keyword: 'prototyping', level: 'yes', note: 'did prototyping on ReWork, clickable prototypes before coding it' }
    expect(guardAddition(resume, yes, { kind: 'bullet', target: 'proj-1', text: 'Used prototyping on ReWork: built clickable prototypes before coding it' })).toMatchObject({ kind: 'bullet', target: 'proj-1', targetLabel: 'ReWork' })
    expect(guardAddition(resume, yes, { kind: 'bullet', target: 'nope', text: 'Built clickable prototypes' })).toMatchObject({ kind: 'skill' })
    expect(guardAddition(resume, yes, { kind: 'bullet', target: 'proj-1', text: 'Built mockups for ReWork' })).toMatchObject({ kind: 'skill' })
  })
  it('a bare yes is a skill in the named group', () => {
    expect(guardAddition(resume, { keyword: 'Sketch', level: 'yes', note: '' }, { kind: 'skill', target: 'design', text: 'Sketch' })).toMatchObject({ kind: 'skill', target: 'Design' })
  })
})

describe('skill groups', () => {
  it('a keyword can start a new group when none fits', () => {
    const a = guardAddition(resume, { keyword: 'data visualization', level: 'some', note: '' }, { kind: 'skill', target: '', group: 'Data', text: 'data visualization' })
    expect(a).toMatchObject({ kind: 'skill', target: 'Data', targetLabel: 'Skills: Data' })
    const { resume: next } = applySkillAdditions(resume, [a])
    expect(next.skills.at(-1)).toEqual({ group: 'Data', items: ['data visualization'] })
  })
  it('a rejected bullet keeps the group the model picked', () => {
    const a = guardAddition(resume, { keyword: 'prototyping', level: 'yes', note: 'made prototypes' }, { kind: 'bullet', target: 'proj-1', group: 'Design', text: 'Drew mockups' })
    expect(a).toMatchObject({ kind: 'skill', target: 'Design' })
  })
})

describe('applySkillAdditions', () => {
  it('adds skills, bullets and a Training section once each', () => {
    const additions = [
      { keyword: 'Sketch', kind: 'skill' as const, target: 'Design', targetLabel: 'Skills: Design', text: 'Sketch' },
      { keyword: 'React', kind: 'skill' as const, target: 'Design', targetLabel: '', text: 'react' },
      { keyword: 'prototyping', kind: 'bullet' as const, target: 'proj-1', targetLabel: 'ReWork', text: 'Used prototyping on ReWork before coding it' },
      { keyword: 'Figma', kind: 'training' as const, target: '', targetLabel: 'Training', text: 'Figma fundamentals (3-hour class)' },
    ]
    const { resume: next, applied } = applySkillAdditions(resume, [...additions, additions[3]])
    expect(applied).toBe(3)
    expect(next.skills[1].items).toEqual(['UX flows', 'Sketch'])
    expect(next.projects[0].bullets).toHaveLength(2)
    expect(next.extraSections).toEqual([{ heading: 'Training', items: ['Figma fundamentals (3-hour class)'] }])
    expect(resume.extraSections).toEqual([]) // the input is untouched
    expect(fitCoverage(['Figma', 'Sketch', 'prototyping'], next).score).toBe(100)
  })
})

describe('no keyword stuffing', () => {
  // A real user's skill check, Nov 26: one thin bullet per near-synonym keyword.
  const tools: SkillAnswer = { keyword: 'AI tools', level: 'yes', note: 'used them while building ReWork' }
  const assisted: SkillAnswer = { keyword: 'AI-assisted tools', level: 'yes', note: 'used them while building ReWork' }

  it('spots a bullet with nothing done in it', () => {
    expect(isThinBullet('Used AI tools while building the ReWork web app', ['AI tools'], 'ReWork')).toBe(true)
    expect(isThinBullet('Worked with AI-assisted tools on the ReWork project', ['AI-assisted tools'], 'ReWork')).toBe(true)
    expect(isThinBullet('Used prototyping on ReWork: built clickable prototypes before coding it', ['prototyping'], 'ReWork')).toBe(false)
  })

  it('turns a thin bullet into a skill', () => {
    expect(guardAddition(resume, tools, { kind: 'bullet', target: 'proj-1', text: 'Used AI tools while building the ReWork web app' })).toMatchObject({ kind: 'skill', text: 'AI tools' })
  })

  it('keeps one merged bullet that uses both answers', () => {
    const note = 'used AI-assisted tools to draft and test the resume parser for ReWork'
    const a = { ...tools, note }
    const b = { ...assisted, note }
    const text = 'Drafted and tested the ReWork resume parser with AI tools, including AI-assisted tools for test cases'
    const first = guardAddition(resume, a, { kind: 'bullet', target: 'proj-1', text }, [b])
    const second = guardAddition(resume, b, { kind: 'bullet', target: 'proj-1', text }, [a])
    expect(first).toMatchObject({ kind: 'bullet', text })
    expect(second).toMatchObject({ kind: 'bullet', text })
    const { resume: next, applied } = applySkillAdditions(resume, [first, second])
    expect(applied).toBe(1)
    expect(next.projects[0].bullets.filter((x) => x === text)).toHaveLength(1)
  })
})
