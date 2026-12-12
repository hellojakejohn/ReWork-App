import { describe, expect, it } from 'vitest'
import { catalogLinks } from '@/lib/gap-catalog'

describe('catalogLinks', () => {
  it('matches skills by words and labels freeCodeCamp certificates', () => {
    const links = catalogLinks('SQL')
    expect(links[0].href).toContain('freecodecamp.org')
    expect(links[0].note).toMatch(/certificate/)
  })
  it('does not match short words inside other words', () => {
    expect(catalogLinks('Digital marketing')).toEqual([])
    expect(catalogLinks('Git')).toHaveLength(1)
  })
  it('returns nothing for unknown skills and at most 3 links', () => {
    expect(catalogLinks('Underwater welding')).toEqual([])
    expect(catalogLinks('react node javascript typescript').length).toBeLessThanOrEqual(3)
  })
  it('only uses https links', () => {
    for (const l of catalogLinks('react node python sql docker aws')) expect(l.href.startsWith('https://')).toBe(true)
  })
})
