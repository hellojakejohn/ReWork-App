import { describe, expect, it } from 'vitest'
import { garmentFor, RACK_KINDS } from '@/components/site/garments'

describe('garmentFor', () => {
  it('maps work to what it wears', () => {
    expect(garmentFor('Registered Nurse')).toBe('scrubs')
    expect(garmentFor('Line Cook')).toBe('chef')
    expect(garmentFor('Software Engineer')).toBe('hoodie')
    expect(garmentFor('Barista')).toBe('apron')
    expect(garmentFor('Warehouse Associate')).toBe('overalls')
    expect(garmentFor('Customer Success Manager')).toBe('polo')
    expect(garmentFor('Operations Manager')).toBe('jacket')
  })
  it('falls back to alternating shirt and bagged suit', () => {
    expect(garmentFor('Zookeeper', 0)).toBe('shirt')
    expect(garmentFor('Zookeeper', 1)).toBe('bagged')
  })
  it('has at least ten distinct rack garments', () => {
    expect(new Set(RACK_KINDS).size).toBeGreaterThanOrEqual(10)
  })
})
