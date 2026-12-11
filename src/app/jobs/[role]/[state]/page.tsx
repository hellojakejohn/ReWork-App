// Public role x state page: one kind of job in one state, from employers' own boards.
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { RoleJobsView } from "@/components/site/role-jobs-view"
import { getRoleStatePage } from "@/lib/role-pages-server"
import { INDEX_MIN_JOBS, roleBySlug, stateBySlug } from "@/lib/role-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ role: string; state: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { role: roleSlug, state: stateSlugParam } = await params
  const role = roleBySlug(roleSlug)
  const state = stateBySlug(stateSlugParam)
  if (!role || !state) return {}
  const data = await getRoleStatePage(role.slug, stateSlugParam)
  if (!data) return { robots: { index: false } }
  const n = data.summary.count.toLocaleString("en-US")
  const path = `/jobs/${role.slug}/${stateSlugParam}`
  const title = `${role.title} jobs in ${state.name}: ${n} open now`
  const description = `${n} open ${role.title} jobs in ${state.name} from employers' own job boards, updated every morning. Typical pay, who's hiring, and a free check of how your resume fits.`
  const image = { url: `/api/og/role/${role.slug}?state=${stateSlugParam}`, width: 1200, height: 630, alt: title }
  return {
    title,
    description,
    // Thin pages stay up for visitors but out of search results.
    ...(((data.summary.count) ?? 0) < INDEX_MIN_JOBS ? { robots: { index: false, follow: true } } : {}),
    alternates: { canonical: path },
    openGraph: { ...OG_DEFAULTS, images: [image], title, description, url: path },
    twitter: { ...TWITTER_DEFAULTS, images: [image.url], title, description },
  }
}

export default async function RoleStatePage({ params }: Params) {
  const { role, state } = await params
  const data = await getRoleStatePage(role, state)
  if (!data) notFound()
  return <RoleJobsView data={data} />
}
