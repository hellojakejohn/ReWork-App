import { describe, expect, it } from 'vitest'
import { buildPickPrompt, cleanPicked } from '@/lib/feed/pick-titles'
import type { ParsedResume } from '@/types/parsed-resume'

describe('cleanPicked', () => {
  it('keeps one-role titles, drops joined, long, repeated and chosen ones', () => {
    expect(cleanPicked(['Operations Manager', 'Research & Operations Lead', ' operations manager ', 'Program Manager', 'Registered Nurse', 5, 'A very long title that goes on and on for far too long'], ['Program Manager'])).toEqual(['Operations Manager', 'Registered Nurse'])
    expect(cleanPicked(null)).toEqual([])
  })
  it('caps at four', () => {
    expect(cleanPicked(['A One', 'B Two', 'C Three', 'D Four', 'E Five'])).toHaveLength(4)
  })
})

describe('buildPickPrompt', () => {
  it('carries the resume, location and the titles they already chose', () => {
    const resume = { contact: { fullName: 'X', headline: '', email: '', phone: '', location: 'Lahore, Pakistan', links: [] }, summary: 'Research director', skills: [{ group: '', items: ['Policy research'] }], experience: [{ id: 'e', title: 'Consultant / Director - Research, Operations & Web Delivery', company: 'Firm', location: '', startDate: '', endDate: '', current: true, bullets: ['Led a research team'] }], projects: [], education: [], certifications: [], extraSections: [] } as ParsedResume
    const p = buildPickPrompt({ resume, own: ['Operations Manager'], workplace: 'remote' })
    expect(p).toContain('Lahore, Pakistan')
    expect(p).toContain('Operations Manager')
    expect(p).toContain('Policy research')
    expect(p).toContain('(they said nothing)')
  })
  it('puts their own words in, ahead of the resume', () => {
    const resume = { contact: { fullName: 'X', headline: '', email: '', phone: '', location: '', links: [] }, summary: '', skills: [], experience: [], projects: [], education: [], certifications: [], extraSections: [] } as ParsedResume
    const p = buildPickPrompt({ resume, own: [], want: 'remote ops job, open to research' })
    expect(p).toContain('"remote ops job, open to research"')
    expect(p).toContain('outrank the resume')
  })
})

import { carryTitles } from '@/lib/feed/match'
describe('carryTitles', () => {
  const mk = (title: string) => ({ contact: { fullName: 'X', headline: '', email: '', phone: '', location: 'Minneapolis, MN', links: [] }, summary: '', skills: [], experience: [{ id: 'e', title, company: 'Co', location: '', startDate: '', endDate: '', current: true, bullets: [] }], projects: [], education: [], certifications: [], extraSections: [] }) as ParsedResume
  it('drops titles from another field, keeps ones that fit the new resume', () => {
    const nurse = mk('Registered Nurse, Telemetry')
    expect(carryTitles(['Software Engineer', 'Junior Developer', 'Telemetry Registered Nurse', 'Charge Nurse'], nurse)).toEqual(['Telemetry Registered Nurse', 'Charge Nurse'])
    const dev = mk('Senior Software Engineer')
    expect(carryTitles(['Software Engineer', 'Junior Developer', 'Registered Nurse'], dev)).toEqual(['Software Engineer'])
  })
})

import { allowedLeadWords } from '@/lib/feed/pick-titles'
describe('no step up in level', () => {
  const mk = (...titles: string[]) => ({ contact: { fullName: 'X', headline: '', email: '', phone: '', location: '', links: [] }, summary: '', skills: [], experience: titles.map((title, i) => ({ id: `e${i}`, title, company: 'Co', location: '', startDate: '', endDate: '', current: i === 0, bullets: [] })), projects: [], education: [], certifications: [], extraSections: [] }) as ParsedResume
  it('drops leadership words their titles, words or picked levels do not back', () => {
    const picks = ['Imaging Manager', 'Lead CT Technologist', 'CT Technologist', 'Radiologic Technologist', 'Head of Sales']
    expect(cleanPicked(picks, [], allowedLeadWords({ resume: mk('Radiologic Technologist'), own: [] }))).toEqual(['CT Technologist', 'Radiologic Technologist'])
    expect(cleanPicked(['Nurse Manager', 'Clinical Nurse Supervisor', 'Charge Nurse', 'ICU Registered Nurse'], [], allowedLeadWords({ resume: mk('ICU Nurse'), own: [] }))).toEqual(['Charge Nurse', 'ICU Registered Nurse'])
  })
  it('allows them when their resume, words or level say so', () => {
    expect(cleanPicked(['Operations Manager'], [], allowedLeadWords({ resume: mk('Operations Manager'), own: [] }))).toEqual(['Operations Manager'])
    expect(cleanPicked(['Electrical Foreman'], [], allowedLeadWords({ resume: mk('Electrician'), own: [], levels: ['manager'] }))).toEqual(['Electrical Foreman'])
    expect(cleanPicked(['Head of Sales'], [], allowedLeadWords({ resume: mk('Sales Rep'), own: [], want: 'a head of sales job' }))).toEqual(['Head of Sales'])
  })
})

import { allowedEntryWords } from '@/lib/feed/pick-titles'
describe('no step down for experienced people', () => {
  const rep = (years: number, title = 'Sales Team Lead') => ({ contact: { fullName: 'X', headline: '', email: '', phone: '', location: '', links: [] }, summary: '', skills: [], experience: [{ id: 'e', title, company: 'Co', location: '', startDate: `${2026 - years}-01`, endDate: 'present', current: true, bullets: [] }], projects: [], education: [], certifications: [], extraSections: [] }) as ParsedResume
  it('drops entry-level picks at 3+ years, keeps them for a newcomer', () => {
    const picks = ['Sales Development Representative', 'Account Executive', 'Sales Associate', 'Sales Assistant']
    expect(cleanPicked(picks, [], new Set(['*']), allowedEntryWords({ resume: rep(6), own: [] }))).toEqual(['Account Executive'])
    expect(cleanPicked(picks, [], new Set(['*']), allowedEntryWords({ resume: rep(1, 'Sales Representative'), own: [] }))).toHaveLength(4)
    // A lead-level title restricts even with under 3 years.
    expect(cleanPicked(picks, [], new Set(['*']), allowedEntryWords({ resume: rep(1), own: [] }))).toEqual(['Account Executive'])
    expect(cleanPicked(picks, [], new Set(['*']), allowedEntryWords({ resume: rep(6), own: [], want: 'a sales development representative role' }))).toEqual(['Sales Development Representative', 'Account Executive'])
  })
})
