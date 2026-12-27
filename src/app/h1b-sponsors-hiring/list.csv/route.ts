// The H-1B hiring list as a spreadsheet, for career centers and anyone who wants to build on it.
import { sponsorsCsv, sponsorsHiring } from '@/lib/company-pages'
import { getCompanyIndex } from '@/lib/company-pages-server'
import { SITE_URL } from '@/lib/site'

export const dynamic = 'force-dynamic'

export async function GET() {
  const list = sponsorsHiring(await getCompanyIndex())
  // An empty list means the read failed. Say so, so nobody saves an empty file over a good one.
  if (list.length === 0) return new Response('The list is refreshing. Try again in a few minutes.\n', { status: 503, headers: { 'retry-after': '300' } })
  return new Response(sponsorsCsv(list, SITE_URL), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'inline; filename="h1b-sponsors-hiring.csv"',
      // No stale-while-revalidate: the GitHub copy reads this once a day and would always get yesterday's.
      'cache-control': 'public, s-maxage=3600',
      // The page is the one that should rank, not the file.
      'x-robots-tag': 'noindex',
    },
  })
}
