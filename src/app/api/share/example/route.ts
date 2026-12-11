import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { parseExtras } from '@/lib/share-example'
import { exampleFor, getOwnShare, saveShare, withdrawShare } from '@/lib/share-example-server'

async function userId() {
  return (await getServerSession(authOptions))?.user?.id ?? null
}

// GET ?applicationId= -> has this one been shared, and is it live.
export async function GET(request: NextRequest) {
  const uid = await userId()
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const applicationId = request.nextUrl.searchParams.get('applicationId') ?? ''
  return NextResponse.json({ share: applicationId ? await getOwnShare(uid, applicationId) : null })
}

// POST { applicationId, hideOrgs, extras, selectedIds, submit, consent }
// Without submit: returns the redacted preview. With submit + consent: saves it as pending.
// The server always rebuilds the example from the user's own data, so nothing the client
// sends is ever published as-is.
export async function POST(request: NextRequest) {
  const uid = await userId()
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b.applicationId !== 'string') return NextResponse.json({ error: 'applicationId is required' }, { status: 400 })
  const selectedIds = Array.isArray(b.selectedIds) ? b.selectedIds.filter((x): x is string => typeof x === 'string').slice(0, 50) : null
  const built = await exampleFor(uid, b.applicationId, { hideOrgs: b.hideOrgs !== false, extras: parseExtras(b.extras), selectedIds })
  if (!built) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (b.submit !== true) return NextResponse.json({ example: built.example, candidates: built.candidates.length })
  if (b.consent !== true) return NextResponse.json({ error: 'Tick the box to say we can show this publicly.' }, { status: 400 })
  if (built.example.changes.length === 0) return NextResponse.json({ error: 'Pick at least one bullet to share.' }, { status: 400 })
  try {
    await saveShare(uid, b.applicationId, built.example)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[share-example] save failed:', (error as Error)?.message)
    return NextResponse.json({ error: 'Could not save that. Try again in a minute.' }, { status: 500 })
  }
}

// DELETE { applicationId } -> take it down (the person can always withdraw).
export async function DELETE(request: NextRequest) {
  const uid = await userId()
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const b = (await request.json().catch(() => ({}))) as { applicationId?: unknown }
  if (typeof b.applicationId !== 'string') return NextResponse.json({ error: 'applicationId is required' }, { status: 400 })
  await withdrawShare(uid, b.applicationId)
  return NextResponse.json({ ok: true })
}
