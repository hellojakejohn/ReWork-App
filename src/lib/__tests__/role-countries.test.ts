import { describe, expect, it } from 'vitest'
import { countryBySlug, countryPhrase, countryQualifies, countrySlug, countryTitle, MIN_COUNTRY_JOBS } from '@/lib/role-pages'
import { openTo, openToPerson } from '@/lib/feed/region'

describe('role x country pages', () => {
  it('round-trips country slugs', () => {
    expect(countrySlug('ng')).toBe('nigeria')
    expect(countrySlug('gb')).toBe('united-kingdom')
    expect(countrySlug('tr')).toBe('turkey')
    expect(countrySlug('cz')).toBe('czechia')
    expect(countrySlug('us')).toBeNull()
    expect(countryBySlug('nigeria')).toEqual({ code: 'ng', name: 'Nigeria' })
    expect(countryBySlug('united-kingdom')).toEqual({ code: 'gb', name: 'United Kingdom' })
    expect(countryBySlug('minnesota')).toBeNull()
    expect(countryTitle('ae')).toBe('UAE')
    expect(countryPhrase('gb')).toBe('the United Kingdom')
    expect(countryPhrase('ng')).toBe('Nigeria')
  })

  it('every slug is unique', () => {
    const slugs = ['ng', 'in', 'it', 'gb', 'de', 'ae', 'cz', 'tr', 'kr', 'za'].map((c) => countrySlug(c))
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('needs enough jobs, two employers and no dominant one', () => {
    const co = (n: number, employers: number) => Array.from({ length: n }, (_, i) => `Co ${i % employers}`)
    expect(countryQualifies(co(MIN_COUNTRY_JOBS - 1, 4))).toBe(false)
    expect(countryQualifies(co(MIN_COUNTRY_JOBS, 1))).toBe(false)
    expect(countryQualifies(co(MIN_COUNTRY_JOBS, 2))).toBe(true)
    expect(countryQualifies([...Array(9).fill('Acme'), 'B'])).toBe(false)
    expect(countryQualifies([...Array(8).fill('Acme'), 'B', 'C'])).toBe(true)
  })

  it('tells jobs in the country from ones open to the world', () => {
    const lagos = openTo('Lagos, Nigeria')
    expect(lagos.countries).toContain('ng')
    const world = openTo('Remote - Worldwide')
    expect(world.countries).not.toContain('ng')
    expect(openToPerson(world, 'ng')).toBe(true)
    expect(openToPerson(openTo('Remote - EMEA'), 'ng')).toBe(true)
    expect(openToPerson(openTo('Remote - US'), 'ng')).toBe(false)
    expect(openToPerson(openTo('Berlin, Germany'), 'ng')).toBe(false)
    expect(openTo('Puerto Montt, Los Lagos, Chile').countries).toEqual(['cl'])
  })
})

import { roleQualifies } from "@/lib/role-pages"

describe("roleQualifies", () => {
  const rep = (c: string, n: number) => Array.from({ length: n }, () => c)
  it("rejects a role that is one employer (Domino's delivery drivers)", () => {
    expect(roleQualifies([...rep("Domino's", 2969), ...rep("Carvana", 19), ...rep("Acme", 2)])).toBe(false)
  })
  it("rejects too few jobs or employers", () => {
    expect(roleQualifies(rep("A", 5))).toBe(false)
    expect(roleQualifies([...rep("A", 6), ...rep("B", 6)])).toBe(false)
  })
  it("accepts a spread of employers", () => {
    expect(roleQualifies([...rep("A", 6), ...rep("B", 5), ...rep("C", 4)])).toBe(true)
  })
})

import { listWithMore } from "@/lib/role-pages"

describe("listWithMore", () => {
  const job = (id: string, company: string, day: number) => ({ id, title: "SWE", company, location: "x", remote: false, usState: null, payLabel: null, postedAt: new Date(2026, 11, 30 - day), firstSeenAt: new Date(2026, 11, 1), url: `u${id}` })
  it("caps at 3 per employer and reports the rest", () => {
    const jobs = [...Array.from({ length: 6 }, (_, i) => job(`a${i}`, "Canonical", i)), job("b0", "Acme", 7)]
    const { newest, more } = listWithMore(jobs)
    expect(newest.filter((j) => j.company === "Canonical")).toHaveLength(3)
    expect(more).toEqual([expect.objectContaining({ company: "Canonical", extra: 3 })])
    expect(more[0].jobs).toHaveLength(3)
  })
})

import { landingGroup } from "@/lib/admin-analytics"

describe("landingGroup", () => {
  it("tells the SEO page kinds apart", () => {
    expect(landingGroup("/")).toBe("home")
    expect(landingGroup("/jobs")).toBe("/jobs hub")
    expect(landingGroup("/jobs/nurse")).toBe("/jobs/[role]")
    expect(landingGroup("/jobs/nurse/canada")).toBe("/jobs/[role]/[place]")
    expect(landingGroup("/fit")).toBe("/fit")
    expect(landingGroup(undefined)).toBe("unknown")
  })
})

import { breadcrumbLd } from "@/lib/role-pages"

describe("breadcrumbLd", () => {
  it("lists hub, role and place in order", () => {
    const ld = breadcrumbLd("https://x.test", { title: "Nurse", slug: "nurse" }, { name: "Canada", slug: "canada" })
    expect(ld.itemListElement.map((i) => i.item)).toEqual(["https://x.test/jobs", "https://x.test/jobs/nurse", "https://x.test/jobs/nurse/canada"])
    expect(breadcrumbLd("https://x.test", { title: "Nurse", slug: "nurse" }).itemListElement).toHaveLength(2)
  })
})
