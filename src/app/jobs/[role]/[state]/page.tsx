// Public role x place page: one kind of job in one US state, or open to people in one country
// (jobs outside the US), from employers' own boards.
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { RoleJobsView } from "@/components/site/role-jobs-view"
import { RoleJobsList } from "@/components/site/role-jobs-list"
import { getRoleCountryPage, getRoleJobList, getRoleStatePage } from "@/lib/role-pages-server"
import { countryBySlug, countryPhrase, roleBySlug, stateBySlug } from "@/lib/role-pages"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ role: string; state: string }>; searchParams?: Promise<{ all?: string; employer?: string; page?: string }> }

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { role: roleSlug, state: placeSlug } = await params
  const role = roleBySlug(roleSlug)
  if (!role) return {}
  const sp = (await searchParams) ?? {}
  if (sp.all || sp.employer) return { robots: { index: false, follow: true }, alternates: { canonical: `/jobs/${role.slug}/${placeSlug}` } }
  const state = stateBySlug(placeSlug)
  const country = state ? null : countryBySlug(placeSlug)
  if (!state && !country) return {}
  const data = state ? await getRoleStatePage(role.slug, placeSlug) : await getRoleCountryPage(role.slug, placeSlug)
  if (!data) return { robots: { index: false } }
  const n = data.summary.count.toLocaleString("en-US")
  const path = `/jobs/${role.slug}/${placeSlug}`
  const title = state ? `${role.title} jobs in ${state.name}: ${n} open now` : `${role.title} jobs open to ${countryPhrase(country!.code)}: ${n} open now`
  const description = state
    ? `${n} open ${role.title} jobs in ${state.name} from employers' own job boards, updated every morning. Typical pay, who's hiring, and a free check of how your resume fits.`
    : `${n} open ${role.title} jobs open to people in ${countryPhrase(country!.code)} from employers' own job boards, updated every morning. Who's hiring, the skills they ask for, and a free check of how your resume fits.`
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG_DEFAULTS, title, description, url: path },
    twitter: { ...TWITTER_DEFAULTS, title, description },
  }
}

export default async function RolePlacePage({ params, searchParams }: Params) {
  const { role, state: placeSlug } = await params
  const sp = (await searchParams) ?? {}
  const data = stateBySlug(placeSlug) ? await getRoleStatePage(role, placeSlug) : await getRoleCountryPage(role, placeSlug)
  if (!data) notFound()
  if (sp.all || sp.employer) {
    const kind = stateBySlug(placeSlug) ? "state" : "country"
    const list = await getRoleJobList(role, kind, placeSlug, Number(sp.page) || 1, (sp.employer ?? "").slice(0, 120))
    if (list) return <RoleJobsList roleTitle={data.role.title} basePath={`/jobs/${role}/${placeSlug}`} where={data.state ? ` in ${data.state.name}` : data.country ? ` open to ${data.country.phrase}` : ""} list={list} />
  }
  return <RoleJobsView data={data} />
}
