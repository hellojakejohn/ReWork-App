import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'
import { AUDIENCES } from '@/lib/audiences'
import { GUIDES } from '@/lib/guides'
import { getRoleCountryIndex, getRoleIndex, getRoleStateIndex } from '@/lib/role-pages-server'
import { getCompanyIndex } from '@/lib/company-pages-server'
import { getHiring } from '@/lib/hiring-server'

// Role x state pages come from the live job list, so build this per request (cached 6h).
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const roles = await getRoleIndex().catch(() => [])
  const roleStates = await getRoleStateIndex().catch(() => [])
  const roleCountries = await getRoleCountryIndex().catch(() => [])
  const companies = await getCompanyIndex()
  const hiring = await getHiring()
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/fit`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/check`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/jobs`, changeFrequency: 'daily', priority: 0.8 },
    ...roles.map((r) => ({ url: `${SITE_URL}/jobs/${r.slug}`, changeFrequency: 'daily' as const, priority: 0.7 })),
    ...roleStates.map((rs) => ({ url: `${SITE_URL}/jobs/${rs.role}/${rs.state}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...roleCountries.map((rc) => ({ url: `${SITE_URL}/jobs/${rc.role}/${rc.country}`, changeFrequency: 'daily' as const, priority: 0.6 })),
    { url: `${SITE_URL}/companies`, changeFrequency: 'daily', priority: 0.7 },
    ...companies.map((c) => ({ url: `${SITE_URL}/companies/${c.slug}`, changeFrequency: 'weekly' as const, priority: 0.5 })),
    { url: `${SITE_URL}/hiring`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${SITE_URL}/hiring/how-we-count`, changeFrequency: 'monthly', priority: 0.5 },
    ...hiring.map((c) => ({ url: `${SITE_URL}/hiring/${c.slug}`, changeFrequency: 'daily' as const, priority: 0.6 })),
    ...AUDIENCES.map((a) => ({ url: `${SITE_URL}/for/${a.slug}`, changeFrequency: 'monthly' as const, priority: 0.7 })),
    { url: `${SITE_URL}/for/career-centers`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    ...GUIDES.map((g) => ({ url: `${SITE_URL}/guides/${g.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    { url: `${SITE_URL}/visa-sponsorship-jobs`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/ghost-jobs`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/pay-transparency-by-state`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/h1b-sponsors-hiring`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE_URL}/opt-unemployment-days`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/pricing`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/compare`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/proof`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${SITE_URL}/save`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  ]
}
