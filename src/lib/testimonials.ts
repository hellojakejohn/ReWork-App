// Testimonials: a user's one-line answer, shown on the landing page only after an admin
// approves it. Stored as `testimonial` rows in `events` (no migration): the person wrote the
// text for display and ticked the consent box, so this is the one event that carries a name.
// Pure helpers here; DB reads live in testimonials-server.ts.

export const TESTIMONIAL_QUESTION = 'What did ReWork do for you?'
/** Before / after / result: only the middle one is required. */
export const BEFORE_QUESTION = 'What was frustrating about your job search before ReWork?'
export const RESULT_QUESTION = 'Any result so far? (interviews, callbacks, time saved)'
export const MAX_SIDE_CHARS = 300
export const MAX_TESTIMONIAL_CHARS = 400
export const MAX_ROLE_CHARS = 60

export interface TestimonialInput {
  before: string
  text: string
  result: string
  role: string
  useAvatar: boolean
}

export type TestimonialParse = { ok: true; value: TestimonialInput } | { ok: false; error: string }

export function parseTestimonial(body: unknown): TestimonialParse {
  const b = (body ?? {}) as Record<string, unknown>
  const text = typeof b.text === 'string' ? b.text.replace(/\s+/g, ' ').trim() : ''
  const role = typeof b.role === 'string' ? b.role.replace(/\s+/g, ' ').trim() : ''
  const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
  const before = clean(b.before)
  const result = clean(b.result)
  if (b.consent !== true) return { ok: false, error: 'Tick the box to say we can show this on the site.' }
  if (text.length < 10) return { ok: false, error: 'A sentence or two, please (at least 10 characters).' }
  if (text.length > MAX_TESTIMONIAL_CHARS) return { ok: false, error: `Keep it under ${MAX_TESTIMONIAL_CHARS} characters.` }
  if (before.length > MAX_SIDE_CHARS || result.length > MAX_SIDE_CHARS) return { ok: false, error: `Keep those two under ${MAX_SIDE_CHARS} characters each.` }
  if (role.length > MAX_ROLE_CHARS) return { ok: false, error: `Keep the role under ${MAX_ROLE_CHARS} characters.` }
  return { ok: true, value: { before, text, result, role, useAvatar: b.useAvatar === true } }
}

/** "Jennifer Irani" -> "Jennifer". Empty when there is no usable name. */
export function firstNameOf(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? ''
  return first.slice(0, 40)
}

/** Only Google profile photos are shown, so a stored URL can never point somewhere else. */
export function safeAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname.endsWith('.googleusercontent.com') ? u.toString() : null
  } catch {
    return null
  }
}

export interface PublicTestimonial {
  id: string
  before: string
  text: string
  result: string
  firstName: string
  role: string
  avatarUrl: string | null
}
