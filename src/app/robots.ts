import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// Link preview bots (X, LinkedIn, Facebook) get their own group with no /api/ rule,
// so they can always fetch og:image from /api/og/. Some of them don't apply the
// Allow-beats-Disallow precedence reliably.
//
// LISTS: the full lists behind "See all" (?all=1, ?employer=) and the /jobs search are noindex.
// Each one is a big database read, and there are thousands, so crawlers skip them and spend
// their visits on the pages we want found.
const LISTS = ['/*?all=', '/*?employer=', '/jobs?q=']
const PREVIEW_BOTS = ['Twitterbot', 'LinkedInBot', 'facebookexternalhit']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: PREVIEW_BOTS,
        allow: '/',
        disallow: ['/dashboard', '/admin', '/auth/'],
      },
      {
        userAgent: '*',
        allow: ['/', '/api/og/'],
        disallow: ['/api/', '/dashboard', '/admin', '/auth/', ...LISTS],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
