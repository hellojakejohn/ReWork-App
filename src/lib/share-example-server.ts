// DB side of shared examples (src/lib/share-example.ts). Stored as `resume_share` rows in
// `events` (no migration), anonymous: no name, email or user text beyond the scrubbed bullets.
// Public only after an admin approves (same model as testimonials).
import { unstable_cache } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { masterToParsed } from '@/lib/master-resume'
import { toApplicationDetail } from '@/lib/application-dto'
import { buildShareExample, type ShareExample, type ShareSource } from '@/lib/share-example'

const NAME = 'resume_share'

interface Props {
  applicationId?: string
  example?: ShareExample
  approved?: boolean
}
const asProps = (p: unknown): Props => (p && typeof p === 'object' ? (p as Props) : {})

/** Load the user's own application and build the example from it. Null when it isn't theirs. */
export async function exampleFor(userId: string, applicationId: string, opts: { hideOrgs: boolean; extras: string[]; selectedIds: string[] | null }) {
  const row = await prisma.jobApplication.findFirst({ where: { id: applicationId, userId } })
  if (!row) return null
  const master = await prisma.resume.findFirst({ where: { id: row.resumeId, userId } })
  const detail = toApplicationDetail(row)
  const resumes = [detail.tailored]
  if (master) resumes.push(masterToParsed(master))
  const source: ShareSource = {
    jobTitle: detail.jobTitle,
    company: detail.company,
    coverageBefore: detail.fitAfter !== null ? (detail.fitStart ?? detail.fitBefore) : (detail.coverageStart ?? detail.coverageBefore),
    coverageAfter: detail.fitAfter ?? detail.coverageAfter,
    resumes,
    changes: detail.changes.map((c) => ({ id: c.id, before: c.before, after: c.after, status: c.status })),
  }
  const candidates = source.changes.filter((c) => c.status !== 'reverted' && c.before && c.after).map((c) => ({ id: c.id, before: c.before, after: c.after }))
  return { example: buildShareExample(source, opts), candidates }
}

export async function getOwnShare(userId: string, applicationId: string) {
  const row = await prisma.event.findFirst({ where: { name: NAME, userId, props: { path: ['applicationId'], equals: applicationId } }, orderBy: { createdAt: 'desc' } })
  if (!row) return null
  return { approved: asProps(row.props).approved === true }
}

/** One per application: a new submission replaces the old one and goes back to pending. */
export async function saveShare(userId: string, applicationId: string, example: ShareExample) {
  await prisma.event.deleteMany({ where: { name: NAME, userId, props: { path: ['applicationId'], equals: applicationId } } })
  await prisma.event.create({ data: { name: NAME, userId, props: { applicationId, example, approved: false } as unknown as Prisma.InputJsonObject } })
}

export async function withdrawShare(userId: string, applicationId: string) {
  await prisma.event.deleteMany({ where: { name: NAME, userId, props: { path: ['applicationId'], equals: applicationId } } })
}

export interface PublicShare extends ShareExample {
  id: string
}

async function loadApproved(): Promise<PublicShare[]> {
  try {
    const rows = await prisma.event.findMany({ where: { name: NAME, props: { path: ['approved'], equals: true } }, orderBy: { createdAt: 'desc' }, take: 6 })
    return rows.flatMap((r) => {
      const ex = asProps(r.props).example
      return ex && ex.changes?.length ? [{ ...ex, id: r.id }] : []
    })
  } catch (error) {
    console.error('[share-example] load failed:', (error as Error)?.message)
    return []
  }
}

export const getApprovedShares = unstable_cache(loadApproved, ['share-examples-approved-v1'], { revalidate: 600 })

export interface AdminShare extends PublicShare {
  userId: string | null
  approved: boolean
  createdAt: string
}

export async function listSharesForAdmin(): Promise<AdminShare[]> {
  const rows = await prisma.event.findMany({ where: { name: NAME }, orderBy: { createdAt: 'desc' }, take: 100 })
  return rows.flatMap((r) => {
    const p = asProps(r.props)
    return p.example ? [{ ...p.example, id: r.id, userId: r.userId, approved: p.approved === true, createdAt: r.createdAt.toISOString() }] : []
  })
}

export async function setShareApproved(id: string, approved: boolean): Promise<boolean> {
  const row = await prisma.event.findFirst({ where: { id, name: NAME } })
  if (!row) return false
  await prisma.event.update({ where: { id }, data: { props: { ...asProps(row.props), approved } as unknown as Prisma.InputJsonObject } })
  return true
}

/** Remove entries for good (a reject or a clear). */
export async function dismissShares(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  return (await prisma.event.deleteMany({ where: { id: { in: ids }, name: NAME } })).count
}

/** Every entry that isn't live. */
export async function pendingShareIds(): Promise<string[]> {
  const rows = await prisma.event.findMany({ where: { name: NAME }, select: { id: true, props: true } })
  return rows.filter((r) => asProps(r.props).approved !== true).map((r) => r.id)
}
