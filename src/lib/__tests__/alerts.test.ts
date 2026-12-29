// Job alerts: sign-up, double opt-in, daily run, unsubscribe. No account, no real mail.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => {
  const s = { alerts: [] as any[], events: [] as { name: string; props: any }[], sent: [] as any[], fresh: [] as any[] }
  let n = 0
  const find = (where: any) => (where.id ? s.alerts.find((a) => a.id === where.id) : s.alerts.find((a) => a.email === where.email_role_place.email && a.role === where.email_role_place.role && a.place === where.email_role_place.place))
  const prisma: any = {
    jobAlert: {
      findUnique: vi.fn(async ({ where }: any) => find(where) ?? null),
      count: vi.fn(async ({ where }: any) => s.alerts.filter((a) => a.email === where.email && !a.unsubscribedAt).length),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `al${++n}`, confirmSentAt: null, confirmedAt: null, lastSentAt: null, unsubscribedAt: null, createdAt: new Date(), ...data }
        s.alerts.push(row)
        return row
      }),
      update: vi.fn(async ({ where, data }: any) => Object.assign(find(where), data)),
      findMany: vi.fn(async ({ where }: any) =>
        where.confirmSentAt === null ? s.alerts.filter((a) => !a.confirmedAt && !a.unsubscribedAt && !a.confirmSentAt) : s.alerts.filter((a) => a.confirmedAt && !a.unsubscribedAt)
      ),
    },
  }
  return { s, prisma }
})

vi.mock('@/lib/prisma', () => ({ prisma: h.prisma }))
vi.mock('@/lib/track', () => ({ track: vi.fn(async (name: string, props: any) => void h.s.events.push({ name, props })) }))
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async (m: any) => (h.s.sent.push(m), { ok: true, id: 'r1' })) }))
vi.mock('@/lib/role-pages-server', () => ({ freshRoleJobs: vi.fn(async () => h.s.fresh) }))

import { POST } from '@/app/api/alerts/route'
import { POST as CONFIRM } from '@/app/api/alerts/confirm/route'
import { POST as UNSUB } from '@/app/api/alerts/unsubscribe/route'
import { alertConfirmToken, alertUnsubscribeToken, leadUnsubscribeToken, readAlertConfirmToken, readAlertUnsubscribeToken } from '@/lib/email/unsubscribe'
import { retryConfirms, runAlerts } from '@/lib/alerts'
import { alertCriteria, alertLabel } from '@/lib/alerts-shared'

const post = (body: any, route = POST) =>
  route(new NextRequest('http://localhost/api/alerts', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `9.9.9.${Math.floor(Math.random() * 250)}` }, body: JSON.stringify(body) }))
const job = (id: string, at: Date) => ({ id, title: 'Registered Nurse', company: 'Acme', location: 'St. Paul, MN', payLabel: null, firstSeenAt: at })

beforeEach(() => {
  process.env.NEXTAUTH_SECRET = 'test-secret'
  process.env.RESEND_API_KEY = 'x'
  process.env.EMAIL_MAILING_ADDRESS = '1 Main St'
  process.env.EMAIL_ALERTS = 'on'
  h.s.alerts.length = 0
  h.s.events.length = 0
  h.s.sent.length = 0
  h.s.fresh = []
})
afterEach(() => {
  delete process.env.EMAIL_ALERTS
})

describe('criteria', () => {
  it('accepts real role + place and rejects made-up ones', () => {
    expect(alertCriteria('operations-manager', '')?.roleTitle).toBe('Operations Manager')
    expect(alertCriteria('operations-manager', 'minnesota')?.placeName).toBe('Minnesota')
    expect(alertCriteria('nope', '')).toBeNull()
    expect(alertCriteria('operations-manager', 'atlantis')).toBeNull()
    expect(alertLabel('Operations Manager', 'Minnesota')).toBe('Operations Manager jobs in Minnesota')
  })
  it('keeps token scopes apart', () => {
    const t = alertConfirmToken('abc')
    expect(readAlertConfirmToken(t)).toBe('abc')
    expect(readAlertUnsubscribeToken(t)).toBeNull()
    expect(readAlertUnsubscribeToken(leadUnsubscribeToken('abc'))).toBeNull()
    expect(readAlertUnsubscribeToken(alertUnsubscribeToken('abc'))).toBe('abc')
  })
})

describe('POST /api/alerts', () => {
  it('stores an unconfirmed alert and sends one confirm email', async () => {
    const res = await post({ email: 'A@x.com', role: 'operations-manager', place: 'minnesota' })
    expect(await res.json()).toEqual({ ok: true, emailed: true })
    expect(h.s.alerts[0]).toMatchObject({ email: 'a@x.com', confirmedAt: null })
    expect(h.s.sent).toHaveLength(1)
    expect(h.s.sent[0].text).toContain('/alerts/confirm?t=')
    // Same address again within a day: no second email.
    await post({ email: 'a@x.com', role: 'operations-manager', place: 'minnesota' })
    expect(h.s.sent).toHaveLength(1)
  })
  it('stores but sends nothing while EMAIL_ALERTS is off', async () => {
    delete process.env.EMAIL_ALERTS
    const res = await post({ email: 'a@x.com', role: 'operations-manager' })
    expect(await res.json()).toEqual({ ok: true, emailed: false })
    expect(h.s.alerts).toHaveLength(1)
    expect(h.s.sent).toHaveLength(0)
  })
  it('rejects a bad role, a bad email, and keeps a bot out', async () => {
    expect((await post({ email: 'a@x.com', role: 'nope' })).status).toBe(400)
    expect((await post({ email: 'nope', role: 'operations-manager' })).status).toBe(400)
    await post({ email: 'a@x.com', role: 'operations-manager', website: 'http://spam' })
    expect(h.s.alerts).toHaveLength(0)
  })
  it('caps alerts per email', async () => {
    for (const p of ['', 'minnesota', 'texas', 'ohio', 'iowa']) await post({ email: 'a@x.com', role: 'operations-manager', place: p })
    expect((await post({ email: 'a@x.com', role: 'store-manager' })).status).toBe(400)
  })
})

describe('confirm, run, unsubscribe', () => {
  it('only emails confirmed alerts, only when something is new, and starts the clock at confirm', async () => {
    await post({ email: 'a@x.com', role: 'operations-manager' })
    const id = h.s.alerts[0].id
    const now = new Date('2026-12-30T14:30:00Z')
    h.s.fresh = [job('j1', new Date('2026-12-30T10:00:00Z'))]
    h.s.sent.length = 0
    expect((await runAlerts({ now })).sent).toBe(0) // unconfirmed
    expect((await CONFIRM(new NextRequest(`http://localhost/api/alerts/confirm?t=${encodeURIComponent(alertConfirmToken(id))}`, { method: 'POST' }))).status).toBe(200)
    // Confirm set lastSentAt = now: the job seen before that is not "new".
    h.s.alerts[0].lastSentAt = new Date('2026-12-30T00:00:00Z')
    const later = new Date('2026-12-31T14:30:00Z')
    h.s.fresh = [job('j2', new Date('2026-12-31T09:00:00Z')), job('j3', new Date('2026-12-29T05:00:00Z'))]
    const r = await runAlerts({ now: later })
    expect(r.sent).toBe(1)
    expect(h.s.sent[0].subject).toBe('1 new Operations Manager jobs')
    expect(h.s.sent[0].unsubscribeUrl).toContain('/api/alerts/unsubscribe?t=')
    h.s.fresh = []
    expect((await runAlerts({ now: new Date('2027-01-02T14:30:00Z') })).skippedNoNew).toBe(1)
  })
  it('one tap unsubscribes and a forged token does not', async () => {
    await post({ email: 'a@x.com', role: 'operations-manager' })
    const id = h.s.alerts[0].id
    expect((await UNSUB(new NextRequest('http://localhost/api/alerts/unsubscribe?t=bad', { method: 'POST' }))).status).toBe(400)
    expect((await UNSUB(new NextRequest(`http://localhost/api/alerts/unsubscribe?t=${encodeURIComponent(alertUnsubscribeToken(id))}`, { method: 'POST' }))).status).toBe(200)
    expect(h.s.alerts[0].unsubscribedAt).toBeInstanceOf(Date)
  })
})

describe('confirmations that failed at sign-up', () => {
  it('go out on a later pass once sending works, once', async () => {
    delete process.env.EMAIL_ALERTS
    await post({ email: 'a@x.com', role: 'operations-manager' })
    expect(h.s.sent).toHaveLength(0)
    expect(await retryConfirms()).toBe(0) // still off
    process.env.EMAIL_ALERTS = 'on'
    expect(await retryConfirms()).toBe(1)
    expect(h.s.sent[0].text).toContain('/alerts/confirm?t=')
    expect(h.s.alerts[0].confirmSentAt).toBeInstanceOf(Date)
    expect(await retryConfirms()).toBe(0)
  })
})
