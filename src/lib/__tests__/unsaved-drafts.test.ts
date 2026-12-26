import { describe, expect, it } from 'vitest'
import { createDraftStash } from '@/lib/unsaved-drafts'

describe('draft stash', () => {
  it('keeps a failed edit per id until it is cleared', () => {
    const s = createDraftStash<string>()
    expect(s.get('a')).toBeNull()
    s.keep('a', 'hello', 'warm')
    s.keep('a', 'hello again', 'warm')
    expect(s.get('a')).toEqual({ text: 'hello again', extra: 'warm' })
    expect(s.get('b')).toBeNull()
    s.clear('a')
    expect(s.get('a')).toBeNull()
    expect(s.size()).toBe(0)
  })
})
