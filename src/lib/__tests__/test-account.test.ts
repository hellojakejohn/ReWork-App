import { describe, expect, it } from 'vitest'
import { isTestAccountEmail } from '@/lib/test-account'

describe('isTestAccountEmail', () => {
  it('matches only the loop test address on our domain', () => {
    expect(isTestAccountEmail('loop-test+20261225@rework.careers')).toBe(true)
    expect(isTestAccountEmail(' Loop-Test+20261225@Rework.Careers ')).toBe(true)
  })
  it('does not match real people or lookalikes', () => {
    expect(isTestAccountEmail('loop-test+1@gmail.com')).toBe(false)
    expect(isTestAccountEmail('loop-test@rework.careers')).toBe(false)
    expect(isTestAccountEmail('x+loop-test+1@rework.careers')).toBe(false)
    expect(isTestAccountEmail('loop-test+1@rework.careers.evil.com')).toBe(false)
    expect(isTestAccountEmail(null)).toBe(false)
  })
})
