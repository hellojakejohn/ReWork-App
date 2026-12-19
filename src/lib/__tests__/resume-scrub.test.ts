import { describe, expect, it } from 'vitest'
import { withoutRawText } from '../resume-scrub'

describe('withoutRawText', () => {
  it('drops rawText and keeps the rest', () => {
    expect(withoutRawText({ rawText: 'secret', parse: { needsReview: [] } })).toEqual({ parse: { needsReview: [] } })
  })
  it('leaves non-objects alone', () => {
    expect(withoutRawText(null)).toBeUndefined()
    expect(withoutRawText('x')).toBeUndefined()
    expect(withoutRawText([1])).toBeUndefined()
  })
})
