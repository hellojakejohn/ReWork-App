import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// Link preview bots (X, LinkedIn, Facebook) get their own group with no /api/ rule,
// so they can always fetch og:image from /api/og/. Some of them don't apply the
// Allow-beats-Disallow precedence reliably.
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
        disallow: ['/api/', '/dashboard', '/admin', '/auth/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
