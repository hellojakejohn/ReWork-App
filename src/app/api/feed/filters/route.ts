// PUT { exclude: string[] } -> saves the person's "leave out jobs with these words in the title".
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { cleanExclude, saveExclude } from '@/lib/feed/filters'

export const runtime = 'nodejs'

export async function PUT(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  const exclude = cleanExclude(body?.exclude)
  await saveExclude(session.user.id, exclude)
  return NextResponse.json({ success: true, exclude })
}
