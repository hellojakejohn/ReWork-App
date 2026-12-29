import { SITE_URL } from '@/lib/site'

// llms.txt: a plain-text map of the public pages for AI answer engines.
export const dynamic = 'force-static'

const BODY = `# ReWork

> ReWork shows open jobs that fit your resume, then tailors the resume to each one without making anything up. Job counts come from employers' own job boards and are refreshed every morning.

## Free tools
- [Fit check](${SITE_URL}/fit): paste a job post and a resume, see the match and what is missing
- [Job check](${SITE_URL}/check): scam and ghost-job signs for one job post

## Data pages (counted from employers' own boards, with dates)
- [Who's really hiring](${SITE_URL}/hiring): open jobs, post age and taken-down posts for large employers
- [How we count](${SITE_URL}/hiring/how-we-count): the counting rules
- [Pay transparency by state](${SITE_URL}/pay-transparency-by-state): share of job ads that show pay, by state ([CSV](${SITE_URL}/pay-transparency-by-state/data.csv))
- [Companies hiring that sponsor H-1B visas](${SITE_URL}/h1b-sponsors-hiring)
- [Ghost jobs](${SITE_URL}/ghost-jobs)

## Browse
- [Jobs by role](${SITE_URL}/jobs)
- [Companies](${SITE_URL}/companies)
- [Guides](${SITE_URL}/guides)
- [Pricing](${SITE_URL}/pricing)
`

export function GET() {
  return new Response(BODY, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } })
}
