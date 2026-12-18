// Public role page: live numbers for one kind of job, from employers' own boards.
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { RoleJobsView } from "@/components/site/role-jobs-view"
import { RoleJobsList } from "@/components/site/role-jobs-list"
import { getRoleJobList, getRolePage } from "@/lib/role-pages-server"
import { roleBySlug } from "@/lib/role-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ role: string }>; searchParams?: Promise<{ all?: string; employer?: string; page?: string }> }

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const role = roleBySlug((await params).role)
  if (!role) return {}
  const sp = (await searchParams) ?? {}
  // The full lists are for browsing and crawling the jobs: followed, not indexed (canonical is the role page).
  if (sp.all || sp.employer) return { robots: { index: false, follow: true }, alternates: { canonical: `/jobs/${role.slug}` } }
  const data = await getRolePage(role.slug)
  const n = data?.summary.count
  const title = `${role.title} jobs${n ? `: ${n.toLocaleString("en-US")} open now` : ""}`
  const description = `${n ? `${n.toLocaleString("en-US")} open ${role.title} jobs` : `Open ${role.title} jobs`} from employers' own job boards, updated every morning. Typical pay, remote share, who's hiring, and a free check of how your resume fits.`
  return {
    title,
    description,
    alternates: { canonical: `/jobs/${role.slug}` },
    openGraph: { ...OG_DEFAULTS, title, description, url: `/jobs/${role.slug}` },
    twitter: { ...TWITTER_DEFAULTS, title, description },
  }
}

export default async function RolePage({ params, searchParams }: Params) {
  const { role: slug } = await params
  const sp = (await searchParams) ?? {}
  const data = await getRolePage(slug)
  if (!data) notFound()
  if (sp.all || sp.employer) {
    const list = await getRoleJobList(slug, "role", "", Number(sp.page) || 1, (sp.employer ?? "").slice(0, 120))
    if (list) return <RoleJobsList roleTitle={data.role.title} basePath={`/jobs/${slug}`} where="" list={list} />
  }
  return <RoleJobsView data={data} />
}
