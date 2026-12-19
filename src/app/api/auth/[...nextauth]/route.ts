import NextAuth from "next-auth"
import { NextRequest, NextResponse } from "next/server"
import { authOptions } from "@/lib/auth"
import { checkRateLimit } from "@/lib/rate-limit"

const handler = NextAuth(authOptions)

// Sending a sign-in link mails an arbitrary address, so cap requests per visitor on top of
// the per-address cap in src/lib/email/sign-in.ts (otherwise one client can mail-bomb many
// inboxes and burn the sender's reputation). Speed bump only: see src/lib/rate-limit.ts.
async function post(request: NextRequest, ctx: { params: Promise<{ nextauth: string[] }> }) {
  if (request.nextUrl.pathname.endsWith('/signin/email')) {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
    if (!checkRateLimit(`signin:${ip}`).allowed) {
      return NextResponse.json({ error: 'Too many sign-in attempts. Try again in a few minutes.' }, { status: 429 })
    }
  }
  return handler(request, ctx)
}

export { handler as GET, post as POST }
