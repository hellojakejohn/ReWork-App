// DB side of testimonials (src/lib/testimonials.ts): own row, approved list, admin list.
import { unstable_cache } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { safeAvatarUrl, type PublicTestimonial } from '@/lib/testimonials'

const NAME = 'testimonial'

interface Props {
  before?: string
  result?: string
  text?: string
  role?: string
  firstName?: string
  avatarUrl?: string | null
  approved?: boolean
}

const asProps = (p: unknown): Props => (p && typeof p === 'object' ? (p as Props) : {})

export async function getOwnTestimonial(userId: string) {
  const row = await prisma.event.findFirst({ where: { name: NAME, userId }, orderBy: { createdAt: 'desc' } })
  if (!row) return null
  const p = asProps(row.props)
  return { before: p.before ?? '', text: p.text ?? '', result: p.result ?? '', role: p.role ?? '', useAvatar: !!p.avatarUrl, approved: p.approved === true }
}

/** One testimonial per user: a new submission replaces the old one and goes back to pending. */
export async function saveTestimonial(userId: string, data: { before: string; text: string; result: string; role: string; firstName: string; avatarUrl: string | null }) {
  await prisma.event.deleteMany({ where: { name: NAME, userId } })
  await prisma.event.create({
    data: { name: NAME, userId, props: { ...data, approved: false } as Prisma.InputJsonObject },
  })
}

async function loadApproved(): Promise<PublicTestimonial[]> {
  try {
    const rows = await prisma.event.findMany({
      where: { name: NAME, props: { path: ['approved'], equals: true } },
      orderBy: { createdAt: 'desc' },
      take: 6,
    })
    return rows.map((r) => {
      const p = asProps(r.props)
      return { id: r.id, before: p.before ?? '', text: p.text ?? '', result: p.result ?? '', firstName: p.firstName ?? '', role: p.role ?? '', avatarUrl: safeAvatarUrl(p.avatarUrl) }
    }).filter((t) => t.text)
  } catch (error) {
    console.error('[testimonials] load failed:', (error as Error)?.message)
    return []
  }
}

export const getApprovedTestimonials = unstable_cache(loadApproved, ['testimonials-approved-v1'], { revalidate: 600 })

export interface AdminTestimonial extends PublicTestimonial {
  userId: string | null
  approved: boolean
  createdAt: string
}

export async function listTestimonialsForAdmin(): Promise<AdminTestimonial[]> {
  const rows = await prisma.event.findMany({ where: { name: NAME }, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.map((r) => {
    const p = asProps(r.props)
    return {
      id: r.id,
      userId: r.userId,
      before: p.before ?? '',
      text: p.text ?? '',
      result: p.result ?? '',
      firstName: p.firstName ?? '',
      role: p.role ?? '',
      avatarUrl: safeAvatarUrl(p.avatarUrl),
      approved: p.approved === true,
      createdAt: r.createdAt.toISOString(),
    }
  })
}

export async function setTestimonialApproved(id: string, approved: boolean): Promise<boolean> {
  const row = await prisma.event.findFirst({ where: { id, name: NAME } })
  if (!row) return false
  await prisma.event.update({ where: { id }, data: { props: { ...asProps(row.props), approved } as Prisma.InputJsonObject } })
  return true
}

/** Remove one entry for good (a reject or a clear). The person can send a new one. */
export async function dismissTestimonials(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  return (await prisma.event.deleteMany({ where: { id: { in: ids }, name: NAME } })).count
}

/** Every entry that isn't live. */
export async function pendingTestimonialIds(): Promise<string[]> {
  const rows = await prisma.event.findMany({ where: { name: NAME }, select: { id: true, props: true } })
  return rows.filter((r) => asProps(r.props).approved !== true).map((r) => r.id)
}
