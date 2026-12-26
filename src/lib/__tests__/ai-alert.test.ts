// The AI provider alarm: which failures alert, dedupe, recovery.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  db: { event: { findFirst: vi.fn() }, $queryRaw: vi.fn() },
  track: vi.fn(async () => {}),
}))
vi.mock('@/lib/prisma', () => ({ prisma: h.db }))
vi.mock('@/lib/track', () => ({ track: h.track }))
vi.mock('@/lib/ai/health', () => ({ checkProviders: vi.fn() }))

import { alertEmail, persistentProblems, problemKey, runAIAlert } from '@/lib/ai-alert'
import type { ProviderCheck } from '@/lib/ai/health'
import type { OutgoingEmail } from '@/lib/email/send'

const NOW = new Date('2026-12-03T00:10:00Z')
const AUTH: ProviderCheck = {
  configured: true,
  used: true,
  ok: false,
  model: 'claude-opus-5-5',
  kind: 'auth',
  detail: 'auth (authentication_error): 401 invalid x-api-key',
}
const OK: ProviderCheck = { configured: true, used: true, ok: true, model: 'claude-opus-5-5' }
const checks = (c: Record<string, ProviderCheck>) => vi.fn(async () => c) as never
const send = () => vi.fn(async (mail: OutgoingEmail) => ({ ok: true as const, id: `r-${mail.to}` }))

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.EMAIL_AI_ALERT
  process.env.ADMIN_EMAILS = 'a@x.com'
  h.db.event.findFirst.mockResolvedValue(null)
})

describe('persistentProblems', () => {
  it('flags auth, quota and missing keys on a routed provider', () => {
    expect(persistentProblems({ anthropic: AUTH }).map((p) => p.kind)).toEqual(['auth'])
    expect(persistentProblems({ anthropic: { ...AUTH, kind: 'quota' } })).toHaveLength(1)
    expect(persistentProblems({ anthropic: { ...AUTH, kind: 'not_configured' } })).toHaveLength(1)
  })
  it('ignores transient failures, healthy providers and unrouted ones', () => {
    expect(persistentProblems({ anthropic: { ...AUTH, kind: 'rate_limit' } })).toEqual([])
    expect(persistentProblems({ anthropic: { ...AUTH, kind: 'overloaded' } })).toEqual([])
    expect(persistentProblems({ anthropic: OK })).toEqual([])
    expect(persistentProblems({ openai: { ...AUTH, used: false } })).toEqual([])
  })
  it('catches a failing secondary model when the main ping passed', () => {
    const c: ProviderCheck = { ...OK, ok: false, others: { 'claude-sonnet-5-5': { ok: false, ms: 1, detail: 'quota (billing_error): out of credit' } } }
    expect(persistentProblems({ anthropic: c })).toEqual([{ provider: 'anthropic', kind: 'quota', model: 'claude-opus-5-5', detail: 'quota (billing_error): out of credit' }])
  })
})

describe('alertEmail', () => {
  it('names the provider and the fix, with no em-dashes', () => {
    const mail = alertEmail(persistentProblems({ anthropic: AUTH }))
    expect(mail.subject).toBe('ReWork AI is down: anthropic auth')
    expect(mail.text).toContain('Create a new key with no expiry')
    expect(mail.text + mail.html).not.toContain(String.fromCharCode(0x2014))
  })
})

describe('runAIAlert', () => {
  it('does nothing when off', async () => {
    process.env.EMAIL_AI_ALERT = 'off'
    const s = send()
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: AUTH }), send: s })).toEqual({ status: 'off' })
    expect(s).not.toHaveBeenCalled()
  })

  it('emails the admins when a key is rejected', async () => {
    const s = send()
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: AUTH }), send: s })).toEqual({ status: 'sent', key: 'anthropic:auth' })
    expect(s).toHaveBeenCalledTimes(1)
    expect(s.mock.calls[0][0]).toMatchObject({ to: 'a@x.com', tag: 'ai_alert' })
    expect(h.track).toHaveBeenCalledWith('ai_alert', expect.objectContaining({ status: 'sent', key: 'anthropic:auth' }))
  })

  it('does not repeat the same outage within 20 hours, but does after', async () => {
    const s = send()
    h.db.event.findFirst.mockResolvedValue({ props: { status: 'sent', key: 'anthropic:auth' }, createdAt: new Date(NOW.getTime() - 6 * 3_600_000) })
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: AUTH }), send: s })).toEqual({ status: 'already_alerted', key: 'anthropic:auth' })
    h.db.event.findFirst.mockResolvedValue({ props: { status: 'sent', key: 'anthropic:auth' }, createdAt: new Date(NOW.getTime() - 21 * 3_600_000) })
    expect((await runAIAlert({ now: NOW, check: checks({ anthropic: AUTH }), send: s })).status).toBe('sent')
    expect(s).toHaveBeenCalledTimes(1)
  })

  it('alerts again right away when the problem changes', async () => {
    h.db.event.findFirst.mockResolvedValue({ props: { status: 'sent', key: 'anthropic:auth' }, createdAt: new Date(NOW.getTime() - 3_600_000) })
    expect((await runAIAlert({ now: NOW, check: checks({ anthropic: { ...AUTH, kind: 'quota' } }), send: send() })).status).toBe('sent')
  })

  it('sends one recovery email after an outage, and stays quiet when healthy', async () => {
    const s = send()
    h.db.event.findFirst.mockResolvedValue({ props: { status: 'sent', key: 'anthropic:auth' }, createdAt: NOW })
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: OK }), send: s })).toEqual({ status: 'ok', recovered: true })
    expect(s.mock.calls[0]?.[0].subject).toBe('ReWork AI is back up')
    expect(h.track).toHaveBeenCalledWith('ai_alert', { status: 'recovered' })

    h.db.event.findFirst.mockResolvedValue({ props: { status: 'recovered' }, createdAt: NOW })
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: OK }), send: s })).toEqual({ status: 'ok', recovered: false })
    expect(s).toHaveBeenCalledTimes(1)
  })

  it('reports failed when Resend refuses every admin', async () => {
    const s = vi.fn(async () => ({ ok: false as const, error: 'RESEND_API_KEY is not set' }))
    expect(await runAIAlert({ now: NOW, check: checks({ anthropic: AUTH }), send: s })).toEqual({ status: 'failed', key: 'anthropic:auth', error: 'RESEND_API_KEY is not set' })
  })
})

it('problemKey is order independent', () => {
  expect(problemKey([{ provider: 'b', kind: 'auth', detail: '' }, { provider: 'a', kind: 'quota', detail: '' }])).toBe('a:quota,b:auth')
})
