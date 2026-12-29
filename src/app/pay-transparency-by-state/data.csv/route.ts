// The pay-by-state table as a spreadsheet, free to reuse with a link.
import { getPayByState, payCsv } from '@/lib/pay-by-state'
import { SITE_URL } from '@/lib/site'

export const dynamic = 'force-dynamic'

export async function GET() {
  const d = await getPayByState()
  // A failed read must not hand out an empty file that gets saved over a good one.
  if (!d) return new Response('The numbers are refreshing. Try again in a few minutes.\n', { status: 503, headers: { 'retry-after': '300' } })
  return new Response(payCsv(d, SITE_URL), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'inline; filename="job-ads-pay-by-state.csv"',
      'cache-control': 'public, s-maxage=3600',
      'x-robots-tag': 'noindex',
    },
  })
}
