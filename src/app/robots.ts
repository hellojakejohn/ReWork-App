import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    // /api/og/ stays crawlable so X, LinkedIn etc. can fetch link preview images.
    rules: {
      userAgent: '*',
      allow: ['/', '/api/og/'],
      disallow: ['/api/', '/dashboard', '/admin', '/auth/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
