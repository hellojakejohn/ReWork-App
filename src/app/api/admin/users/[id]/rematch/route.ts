// Admins only. POST -> runs matches again for each of this user's active resumes that has
// feed answers (their saved target titles and workplace), then returns what the run did and
// the new top 10. For checking a matching change on a real person's list. Uses the normal
// run, so the daily run limit and the feed's keyword ceiling apply.
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { isAdminEmail } from '@/lib/admin'
import { isWorkplace } from '@/lib/feed/match'
import { listMatches, matchForResume } from '@/lib/feed/feed-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isAdminEmail(session.user?.email)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const prefs = await prisma.feedPrefs.findMany({ where: { userId: id, resume: { isActive: true } }, include: { resume: true } })
  if (!prefs.length) return NextResponse.json({ error: 'No resume with matches for this user' }, { status: 404 })

  const resumes = []
  for (const p of prefs) {
    const outcome = await matchForResume(id, p.resume, { targetTitles: p.targetTitles, workplace: isWorkplace(p.workplace) ? p.workplace : 'both' })
    const { matches, total } = await listMatches(prisma, id, p.resumeId, 10)
    resumes.push({
      resumeId: p.resumeId,
      outcome,
      total,
      top: matches.map((m) => ({ score: m.score, reach: m.reach, title: m.job.title, company: m.job.company, location: m.job.location })),
    })
  }
  console.log(`[admin] ${session.user?.email} re-ran matches for user ${id}`)
  return NextResponse.json({ resumes })
}
