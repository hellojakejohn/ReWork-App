import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'
import { INDEX_MIN_JOBS, ROLES } from '@/lib/role-pages'
import { AUDIENCES } from '@/lib/audiences'
import { getRoleIndex, getRoleStateIndex } from '@/lib/role-pages-server'
import { getCompanyIndex } from '@/lib/company-pages-server'

// Role x state pages come from the live job list, so build this per request (cached 6h).
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only pages search engines may index (INDEX_MIN_JOBS). If the counts can't load, list every role.
  const roles = await getRoleIndex()
    .then((list) => list.filter((r) => r.count >= INDEX_MIN_JOBS).map((r) => r.slug))
    .catch(() => ROLES.map((r) => r.slug))
  const roleStates = (await getRoleStateIndex().catch(() => [])).filter((rs) => rs.count >= INDEX_MIN_JOBS)
  const companies = await getCompanyIndex().catch(() => [] as string[])
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/fit`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/check`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/jobs`, changeFrequency: 'daily', priority: 0.8 },
    ...roles.map((slug) => ({ url: `${SITE_URL}/jobs/${slug}`, changeFrequency: 'daily' as const, priority: 0.7 })),
    ...roleStates.map((rs) => ({ url: `${SITE_URL}/jobs/${rs.role}/${rs.state}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...companies.map((board) => ({ url: `${SITE_URL}/companies/${board}`, changeFrequency: 'weekly' as const, priority: 0.5 })),
    ...AUDIENCES.map((a) => ({ url: `${SITE_URL}/for/${a.slug}`, changeFrequency: 'monthly' as const, priority: 0.7 })),
    { url: `${SITE_URL}/visa-sponsorship-jobs`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/opt-unemployment-days`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/proof`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${SITE_URL}/save`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  ]
}
