// Temporary: the same Workday probe from Vercel's us-east (iad1) instead of pdx1.
import { GET as probe } from '../workday/route'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
export const preferredRegion = 'iad1'

export async function GET() {
  return probe()
}
