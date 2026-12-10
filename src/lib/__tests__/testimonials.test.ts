import { describe, expect, it } from 'vitest'
import { firstNameOf, parseTestimonial, safeAvatarUrl } from '@/lib/testimonials'

describe('testimonials', () => {
  it('needs consent and a real sentence', () => {
    expect(parseTestimonial({ text: 'It found jobs that fit me.', consent: false }).ok).toBe(false)
    expect(parseTestimonial({ text: 'short', consent: true }).ok).toBe(false)
    expect(parseTestimonial({ text: 'x'.repeat(401), consent: true }).ok).toBe(false)
    const ok = parseTestimonial({ text: '  It found   jobs that fit me. ', role: ' Marketing ops ', consent: true, useAvatar: true })
    expect(ok).toEqual({ ok: true, value: { text: 'It found jobs that fit me.', role: 'Marketing ops', useAvatar: true } })
  })

  it('first name only', () => {
    expect(firstNameOf('Jennifer Irani')).toBe('Jennifer')
    expect(firstNameOf(null)).toBe('')
  })

  it('only shows Google profile photos over https', () => {
    expect(safeAvatarUrl('https://lh3.googleusercontent.com/a/abc=s96-c')).toContain('googleusercontent.com')
    expect(safeAvatarUrl('https://evil.example.com/a.png')).toBeNull()
    expect(safeAvatarUrl('http://lh3.googleusercontent.com/a')).toBeNull()
    expect(safeAvatarUrl('javascript:alert(1)')).toBeNull()
  })
})
