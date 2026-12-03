import { describe, expect, it } from 'vitest'
import { upgradeViewProps } from '@/lib/upgrade-view'

describe('upgradeViewProps', () => {
  it('defaults to the Upgrade button', () => {
    expect(upgradeViewProps({})).toEqual({ reason: 'button', limit: false })
    expect(upgradeViewProps(null)).toEqual({ reason: 'button', limit: false })
    expect(upgradeViewProps({ reason: 42 })).toEqual({ reason: 'button', limit: false })
  })

  it('clips long reasons and flags limit hits', () => {
    const p = upgradeViewProps({ reason: `You've used all 3 free tailors this month. ${'x'.repeat(500)}` })
    expect(p.reason.length).toBe(120)
    expect(p.limit).toBe(true)
  })
})
