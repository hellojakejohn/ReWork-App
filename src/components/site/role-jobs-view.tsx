// The body of a public job page: one role, nationwide or in one state.
import { SIGNUP_HREF } from "@/lib/upload-first"
import { Fragment } from "react"
import Link from "next/link"
import { JobRow } from "@/components/site/job-row"
import { ArrowRight, Search } from "lucide-react"
import { SiteHeader } from "@/components/site/site-header"
import { SiteFooter } from "@/components/site/site-footer"
import { Button } from "@/components/ui/button"
import { breadcrumbLd, money } from "@/lib/role-pages"
import { SITE_URL } from "@/lib/site"
import { companySlug } from "@/lib/company-pages"
import { getCompanyIndex } from "@/lib/company-pages-server"
import type { RolePageData } from "@/lib/role-pages-server"
import { FREE_TAILORS_PER_MONTH } from "@/lib/plans"
import { AlertCard } from "@/components/site/alert-card"
import { alertLabel } from "@/lib/alerts-shared"

const pct = (x: number) => `${Math.round(x * 100)}%`
export async function RoleJobsView({ data }: { data: RolePageData }) {
  const companyPages = new Set((await getCompanyIndex()).map((c) => c.slug))
  const { role, summary: s, state, states, countries, country, related } = data
  const basePath = state ? `/jobs/${role.slug}/${state.slug}` : country ? `/jobs/${role.slug}/${country.slug}` : `/jobs/${role.slug}`
  const where = state ? ` in ${state.name}` : country ? ` open to ${country.phrase}` : ""
  const pay = s.yearly ? `${money(s.yearly.low, "year")} to ${money(s.yearly.high, "year")} a year` : s.hourly ? `${money(s.hourly.low, "hour")} to ${money(s.hourly.high, "hour")} an hour` : null
  const payNote = s.yearly ? `median of ${s.yearly.n} posts that list pay` : s.hourly ? `median of ${s.hourly.n} posts that list pay` : ""

  return (
    <div className="min-h-screen bg-bg text-text">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6 sm:pt-14">
        <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
          <Link href="/jobs" className="hover:text-text hover:underline">Jobs</Link> /{" "}
          {state || country ? (
            <>
              <Link href={`/jobs/${role.slug}`} className="hover:text-text hover:underline">{role.title}</Link> / {state?.name ?? country?.name}
            </>
          ) : (
            role.title
          )}
        </nav>
        <h1 className="mt-4 font-serif text-4xl font-medium leading-tight tracking-tight text-text sm:text-5xl">{role.title} jobs{where}</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-secondary">
          {country
            ? `${s.count.toLocaleString("en-US")} ${role.title} jobs${where} now, ${country.named.toLocaleString("en-US")} of them based in ${country.name}, straight from employers' own job boards and checked every morning.`
            : `${s.count.toLocaleString("en-US")} open${where} now, straight from employers' own job boards and checked every morning.`}{" "}
          {role.intro}
        </p>
        {country && <p className="mt-2 text-sm text-text-muted">Updated {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Jobs in {country.name} come first, then ones open to the region or the whole world.</p>}

        <form action="/jobs" method="get" role="search" className="mt-6 flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search other roles</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input type="search" name="q" aria-label="Search other roles" placeholder="Search other roles" className="w-full rounded-card border border-border bg-surface py-2.5 pl-9 pr-3 text-sm text-text placeholder:text-text-faint focus:border-text focus:outline-none" />
          </label>
          <button type="submit" className="rounded-card border border-border bg-surface px-4 text-sm font-medium text-text hover:border-text">Search</button>
        </form>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-card bg-surface p-4">
              <dt className="text-xs text-text-muted">Open jobs</dt>
              <dd className="mt-1 font-serif text-3xl text-text">{s.count.toLocaleString("en-US")}</dd>
            </div>
            <div className="rounded-card bg-surface p-4">
              <dt className="text-xs text-text-muted">Employers</dt>
              <dd className="mt-1 font-serif text-3xl text-text">{s.employers.toLocaleString("en-US")}</dd>
              <dd className="mt-1 text-xs text-text-muted">{pct(s.remoteShare)} remote</dd>
            </div>
            <div className="col-span-2 rounded-card bg-surface p-4">
              <dt className="text-xs text-text-muted">Typical pay{payNote ? ` (${payNote})` : ""}</dt>
              <dd className="mt-1 font-serif text-2xl text-text">{pay ?? "Not enough posts list pay"}</dd>
              <dd className="mt-1 text-xs text-text-muted">{pct(s.payShare)} of these posts list pay.</dd>
            </div>
          </dl>
          {s.topCompanies.length > 0 && (
            <section className="rounded-card bg-surface p-4">
              <h2 className="font-serif text-xl font-semibold text-text">Who&apos;s hiring</h2>
              <ul className="mt-2 space-y-1 text-sm text-text-secondary">
                {s.topCompanies.slice(0, 6).map((c) => (
                  <li key={c.company} className="flex justify-between gap-4">
                    {companyPages.has(companySlug(c.company)) ? (
                      <Link href={`/companies/${companySlug(c.company)}`} prefetch={false} className="truncate underline-offset-2 hover:text-text hover:underline">{c.company}</Link>
                    ) : (
                      <span className="truncate">{c.company}</span>
                    )}
                    <span className="text-text-muted">{c.n}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-card bg-inverse p-5 text-inverse-fg sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-xl font-semibold">Which of these fit you?</p>
            <p className="mt-1 text-sm opacity-80">Upload your resume once and ReWork ranks every open job by how well you match. {FREE_TAILORS_PER_MONTH} free tailored resumes a month, no card.</p>
          </div>
          <Button asChild size="lg" variant="secondary" className="shrink-0">
            <Link href={`${SIGNUP_HREF}${SIGNUP_HREF === "/start" ? "?from=role" : ""}`}>
              See my matches <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <AlertCard role={role.slug} place={state?.slug ?? country?.slug ?? ""} label={alertLabel(role.title, state?.name ?? country?.name ?? null)} className="mt-6" />

        <section className="mt-8">
          <h2 className="font-serif text-2xl font-semibold text-text">Newest {role.title} jobs{where}</h2>
          <p className="mt-1 text-sm text-text-muted">Up to 3 per employer, so you see who else is hiring.</p>
          <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
            {s.newest.map((j, i) => {
              const key = j.company.trim().toLowerCase()
              const isLastOfCompany = !s.newest.slice(i + 1).some((x) => x.company.trim().toLowerCase() === key)
              const more = isLastOfCompany ? s.more?.find((m) => m.company.trim().toLowerCase() === key) : undefined
              return (
                <Fragment key={j.url}>
                  <JobRow j={j} />
                  {more && (
                    <li className="px-4 py-2 text-sm">
                      <details>
                        <summary className="cursor-pointer font-medium text-text hover:underline">+{more.extra.toLocaleString("en-US")} more at {more.company}</summary>
                        <ul className="mt-2 divide-y divide-border rounded-card border border-border bg-bg">
                          {more.jobs.map((m) => <JobRow key={m.url} j={m} />)}
                        </ul>
                        {more.extra > more.jobs.length && (
                          <p className="mt-2">
                            <Link href={`${basePath}?employer=${encodeURIComponent(more.company)}`} className="underline">See all {(more.extra + s.newest.filter((x) => x.company.trim().toLowerCase() === key).length).toLocaleString("en-US")} at {more.company}</Link>
                          </p>
                        )}
                      </details>
                    </li>
                  )}
                </Fragment>
              )
            })}
          </ul>
          <p className="mt-3 text-sm">
            <Link href={`${basePath}?all=1`} className="font-medium text-text underline">See all {s.count.toLocaleString("en-US")} jobs</Link>
          </p>
          <p className="mt-3 text-sm text-text-muted">
            Found one? <Link href="/check" className="underline">Check it&apos;s still real</Link> and <Link href="/fit" className="underline">see how your resume fits</Link>, both free.
          </p>
        </section>
        {s.topSkills.length > 0 && (
          <section className="mt-10">
            <h2 className="font-serif text-2xl font-semibold text-text">Skills these posts ask for</h2>
            <p className="mt-1 text-sm text-text-muted">
              Based on the {s.skillJobs.toLocaleString("en-US")} {s.skillJobs < s.count ? `of ${s.count.toLocaleString("en-US")} ` : ""}{role.title} posts{where} we have read in full. Share of those that ask for each one.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {s.topSkills.map((k) => (
                <li key={k.skill} className="rounded-full bg-surface px-3 py-1.5 text-sm text-text">
                  {k.skill} <span className="text-text-muted">{pct(k.share)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!state && !country && s.topStates.length > 0 && (
          <details className="mt-10 rounded-card border border-border bg-surface p-4">
            <summary className="cursor-pointer font-serif text-xl font-semibold text-text">Where these jobs are</summary>
            <ul className="mt-3 grid gap-x-8 gap-y-1 text-sm text-text-secondary sm:grid-cols-2">
              {s.topStates.map((st) => (
                <li key={st.state} className="flex justify-between gap-4">
                  <span>{st.state}</span>
                  <span className="text-text-muted">{st.n}</span>
                </li>
              ))}
              {s.remoteShare > 0 && (
                <li className="flex justify-between gap-4">
                  <span>Remote</span>
                  <span className="text-text-muted">{Math.round(s.remoteShare * s.count)}</span>
                </li>
              )}
            </ul>
          </details>
        )}
        {!state && states && states.length > 0 && (
          <details className="mt-10 rounded-card border border-border bg-surface p-4">
            <summary className="cursor-pointer font-serif text-xl font-semibold text-text">{role.title} jobs by state ({states.length})</summary>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {states.map((st) => (
                <li key={st.code}>
                  <Link href={`/jobs/${role.slug}/${st.slug}`} className="flex justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm hover:border-text">
                    <span className="text-text">{st.name}</span>
                    <span className="text-text-muted">{st.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {country && related && (related.countries.length > 0 || related.roles.length > 0) && (
          <section className="mt-10 grid gap-6 sm:grid-cols-2">
            {related.countries.length > 0 && (
              <div>
                <h2 className="font-serif text-2xl font-semibold text-text">{role.title} jobs in other countries</h2>
                <ul className="mt-3 space-y-1">
                  {related.countries.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/jobs/${role.slug}/${c.slug}`} className="flex justify-between gap-4 text-text-secondary hover:text-text hover:underline">
                        <span>{c.name}</span>
                        <span className="text-text-muted">{c.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {related.roles.length > 0 && (
              <div>
                <h2 className="font-serif text-2xl font-semibold text-text">More jobs open to {country.phrase}</h2>
                <ul className="mt-3 space-y-1">
                  {related.roles.map((r) => (
                    <li key={r.slug}>
                      <Link href={`/jobs/${r.slug}/${country.slug}`} className="flex justify-between gap-4 text-text-secondary hover:text-text hover:underline">
                        <span>{r.title}</span>
                        <span className="text-text-muted">{r.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
        {!state && !country && countries && countries.length > 0 && (
          <details className="mt-4 rounded-card border border-border bg-surface p-4">
            <summary className="cursor-pointer font-serif text-xl font-semibold text-text">{role.title} jobs open to people outside the US ({countries.length})</summary>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {countries.map((c) => (
                <li key={c.slug}>
                  <Link href={`/jobs/${role.slug}/${c.slug}`} className="flex justify-between gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm hover:border-text">
                    <span className="text-text">{c.name}</span>
                    <span className="text-text-muted">{c.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="mt-10 text-sm text-text-muted">
          Also: <Link href="/pay-transparency-by-state" className="underline">which states&apos; job ads show pay</Link> and <Link href="/hiring" className="underline">who&apos;s really hiring right now</Link>.
        </p>
        {(state || country) && (
          <p className="mt-4 text-sm text-text-muted">
            <Link href={`/jobs/${role.slug}`} className="underline">All {role.title} jobs</Link>, including remote ones.
          </p>
        )}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd(SITE_URL, role, state ?? country ?? undefined)) }} />
      </main>
      <SiteFooter />
    </div>
  )
}
