import { describe, expect, it } from 'vitest'
import { checkoutFrom, nudgeProps } from '@/lib/upgrade-nudge'

describe('nudgeProps', () => {
  it('accepts known places and actions', () => {
    expect(nudgeProps({ where: 'result_strong_match', action: 'click' })).toEqual({ where: 'result_strong_match', action: 'click' })
  })
  it('rejects anything else', () => {
    expect(nudgeProps({ where: 'x', action: 'click' })).toBeNull()
    expect(nudgeProps({ where: 'limit_sheet', action: 'hover' })).toBeNull()
    expect(nudgeProps(null)).toBeNull()
  })
})

describe('checkoutFrom', () => {
  it('keeps short snake_case tags and clips the rest to other', () => {
    expect(checkoutFrom('sheet_limit')).toBe('sheet_limit')
    expect(checkoutFrom('Bad Tag!')).toBe('other')
    expect(checkoutFrom(undefined)).toBe('other')
  })
})
