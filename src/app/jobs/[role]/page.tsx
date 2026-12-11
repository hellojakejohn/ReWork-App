// Public role page: live numbers for one kind of job, from employers' own boards.
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { RoleJobsView } from "@/components/site/role-jobs-view"
import { getRolePage } from "@/lib/role-pages-server"
import { INDEX_MIN_JOBS, roleBySlug } from "@/lib/role-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ role: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const role = roleBySlug((await params).role)
  if (!role) return {}
  const data = await getRolePage(role.slug)
  const n = data?.summary.count
  const title = `${role.title} jobs${n ? `: ${n.toLocaleString("en-US")} open now` : ""}`
  const description = `${n ? `${n.toLocaleString("en-US")} open ${role.title} jobs` : `Open ${role.title} jobs`} from employers' own job boards, updated every morning. Typical pay, remote share, who's hiring, and a free check of how your resume fits.`
  const image = { url: `/api/og/role/${role.slug}`, width: 1200, height: 630, alt: title }
  return {
    title,
    description,
    // Thin pages stay up for visitors but out of search results.
    ...(((data?.summary.count) ?? 0) < INDEX_MIN_JOBS ? { robots: { index: false, follow: true } } : {}),
    alternates: { canonical: `/jobs/${role.slug}` },
    openGraph: { ...OG_DEFAULTS, images: [image], title, description, url: `/jobs/${role.slug}` },
    twitter: { ...TWITTER_DEFAULTS, images: [image.url], title, description },
  }
}

export default async function RolePage({ params }: Params) {
  const { role: slug } = await params
  const data = await getRolePage(slug)
  if (!data) notFound()
  return <RoleJobsView data={data} />
}
