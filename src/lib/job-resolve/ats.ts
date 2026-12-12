// Known applicant-tracking systems with public JSON APIs. Pure: URL matching and response
// parsing only; fetching happens in ./index.ts.
import { cleanLines, decodeEntities, htmlToText } from './html-text'
import { compactFacts, isoDate, type JobFacts } from '@/lib/job-checks'
import type { JobSource, ResolvedJob } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any

export interface AtsMatch {
  ats: Exclude<JobSource, 'json-ld' | 'page' | 'usajobs' | 'adzuna' | 'himalayas' | 'jobicy'>
  apiUrl: string
  company: string // slug-derived fallback when the API doesn't name the company
  jobId: string
}

export function companyFromSlug(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

const seg = (url: URL) => url.pathname.split('/').filter(Boolean)

export function matchAtsUrl(input: string | URL): AtsMatch | null {
  let url: URL
  try {
    url = new URL(input)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  const parts = seg(url)

  // Greenhouse: boards.greenhouse.io/{board}/jobs/{id}, job-boards(.eu).greenhouse.io/...,
  // boards.greenhouse.io/embed/job_app?for={board}&token={id}
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    let board = ''
    let id = ''
    if (parts[0] === 'embed') {
      board = url.searchParams.get('for') || ''
      id = url.searchParams.get('token') || ''
    } else if (parts[1] === 'jobs' && /^\d+$/.test(parts[2] || '')) {
      board = parts[0]
      id = parts[2]
    }
    if (board && /^\d+$/.test(id)) {
      return {
        ats: 'greenhouse',
        apiUrl: `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${id}?pay_transparency=true`,
        company: companyFromSlug(board),
        jobId: id,
      }
    }
    return null
  }

  // Lever: jobs.lever.co/{company}/{uuid}[/apply], jobs.eu.lever.co/...
  if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') {
    const [company, id] = parts
    if (company && /^[0-9a-f-]{36}$/i.test(id || '')) {
      const api = host === 'jobs.eu.lever.co' ? 'api.eu.lever.co' : 'api.lever.co'
      return { ats: 'lever', apiUrl: `https://${api}/v0/postings/${encodeURIComponent(company)}/${id}`, company: companyFromSlug(company), jobId: id }
    }
    return null
  }

  // Ashby: jobs.ashbyhq.com/{org}/{uuid}[/application]
  if (host === 'jobs.ashbyhq.com') {
    const [org, id] = parts
    if (org && /^[0-9a-f-]{36}$/i.test(id || '')) {
      return {
        ats: 'ashby',
        apiUrl: `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(org)}?includeCompensation=true`,
        company: companyFromSlug(org),
        jobId: id,
      }
    }
    return null
  }

  // Workday: {tenant}.wd{N}.myworkdayjobs.com/[{locale}/]{site}/job/{...} (or /details/{...})
  const workday = host.match(/^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/)
  if (workday) {
    const tenant = workday[1]
    const rest = /^[a-z]{2}-[A-Z]{2}$/.test(parts[0] || '') ? parts.slice(1) : parts
    const [site, marker, ...jobPath] = rest
    if (site && (marker === 'job' || marker === 'details') && jobPath.length > 0) {
      const last = jobPath[jobPath.length - 1]
      return {
        ats: 'workday',
        apiUrl: `https://${host}/wday/cxs/${tenant}/${site}/job/${jobPath.join('/')}`,
        company: companyFromSlug(tenant),
        jobId: last.split('_').pop() || last,
      }
    }
    return null
  }

  // SmartRecruiters: jobs.smartrecruiters.com/{company}/{id}[-slug]
  if (host === 'jobs.smartrecruiters.com' || host === 'careers.smartrecruiters.com') {
    const [company, posting] = parts
    const id = (posting || '').match(/^(\d{6,})/)?.[1]
    if (company && id) {
      return {
        ats: 'smartrecruiters',
        apiUrl: `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company)}/postings/${id}`,
        company: companyFromSlug(company),
        jobId: id,
      }
    }
    return null
  }

  // Workable: apply.workable.com/{account}/j/{shortcode}, {account}.workable.com/j/{shortcode}
  if (host === 'apply.workable.com' || /^[a-z0-9-]+\.workable\.com$/.test(host)) {
    const account = host === 'apply.workable.com' ? parts[0] : host.split('.')[0]
    const rest = host === 'apply.workable.com' ? parts.slice(1) : parts
    if (account && account !== 'www' && rest[0] === 'j' && /^[A-Z0-9]{6,}$/i.test(rest[1] || '')) {
      return {
        ats: 'workable',
        apiUrl: `https://apply.workable.com/api/v2/accounts/${encodeURIComponent(account)}/jobs/${rest[1]}`,
        company: companyFromSlug(account),
        jobId: rest[1],
      }
    }
    return null
  }

  // Oracle Recruiting Cloud: {pod}.fa[.{region}].oraclecloud.com/hcmUI/CandidateExperience/{locale}/sites/{site}/job/{id}
  // (also .../requisitions/preview/{id}). The page is a JavaScript app; its own REST API has the job.
  if (/^[a-z0-9-]+\.fa(\.[a-z0-9-]+)*\.oraclecloud\.com$/.test(host)) {
    const i = parts.indexOf('sites')
    const site = i >= 0 ? parts[i + 1] : ''
    const id = parts.slice(i + 2).find((p) => /^\d+$/.test(p))
    if (site && id && parts.includes('CandidateExperience')) {
      return {
        ats: 'oracle',
        apiUrl: `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${id}%22,siteNumber=${encodeURIComponent(site)}`,
        company: companyFromSlug(host.split('.')[0]),
        jobId: id,
      }
    }
    return null
  }

  // BambooHR: {company}.bamboohr.com/careers/{id} (a JavaScript page; /detail is its JSON)
  const bamboo = host.match(/^([a-z0-9-]+)\.bamboohr\.com$/)
  if (bamboo && bamboo[1] !== 'www') {
    const id = parts[0] === 'careers' && /^\d+$/.test(parts[1] || '') ? parts[1] : parts[0] === 'jobs' ? url.searchParams.get('id') || '' : ''
    if (/^\d+$/.test(id)) {
      return { ats: 'bamboohr', apiUrl: `https://${host}/careers/${id}/detail`, company: companyFromSlug(bamboo[1]), jobId: id }
    }
    return null
  }

  return null
}

const s = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
/** Ashby keeps the salary in its own field: put it on top of the text so pay reads from it. */
function withPayLine(description: string, salary: string): string {
  if (!salary || description.includes(salary)) return description
  return `Salary: ${salary}\n\n${description}`
}

const joinLoc = (...parts: unknown[]) => [...new Set(parts.map(s).filter(Boolean))].join(', ')

function section(title: string, html: string): string {
  const body = htmlToText(html, { strip: false })
  return body ? (title ? `${title}\n${body}` : body) : ''
}

/** Parse an ATS API response into a job. Returns null when the payload isn't usable. */
export function parseAtsResponse(match: AtsMatch, data: Json, pageUrl: string): ResolvedJob | null {
  const job = ({ facts, ...partial }: Omit<ResolvedJob, 'url' | 'source' | 'facts'> & { facts?: JobFacts }): ResolvedJob | null => {
    if (!partial.title || partial.description.length <= 50) return null
    const found = facts && compactFacts(facts)
    return { ...partial, description: cleanLines(partial.description), url: pageUrl, source: match.ats, ...(found ? { facts: found } : {}) }
  }

  switch (match.ats) {
    case 'greenhouse':
      return job({
        title: s(data?.title),
        company: s(data?.company_name) || match.company,
        location: s(data?.location?.name),
        description: htmlToText(decodeEntities(s(data?.content)), { strip: false }),
        facts: {
          posted: isoDate(data?.first_published),
          closes: isoDate(data?.application_deadline),
          pay: Array.isArray(data?.pay_input_ranges) && data.pay_input_ranges.length > 0,
        },
      })

    case 'lever': {
      const lists = Array.isArray(data?.lists) ? data.lists : []
      const html = [s(data?.description), ...lists.map((l: Json) => `<h3>${s(l?.text)}</h3><ul>${s(l?.content)}</ul>`), s(data?.additional)].join('\n')
      const workplace = s(data?.workplaceType)
      const location = s(data?.categories?.location)
      return job({
        title: s(data?.text),
        company: match.company,
        location: workplace === 'remote' && !/remote/i.test(location) ? joinLoc(location, 'Remote') : location,
        description: htmlToText(html, { strip: false }) || s(data?.descriptionPlain),
        facts: { posted: isoDate(data?.createdAt), pay: !!data?.salaryRange },
      })
    }

    case 'ashby': {
      const posting = (Array.isArray(data?.jobs) ? data.jobs : []).find((j: Json) => s(j?.id).toLowerCase() === match.jobId.toLowerCase())
      if (!posting) return null
      return job({
        title: s(posting.title),
        company: s(data?.organizationName) || match.company,
        location: posting.isRemote && !/remote/i.test(s(posting.location)) ? joinLoc(posting.location, 'Remote') : s(posting.location),
        description: withPayLine(
          posting.descriptionHtml ? htmlToText(s(posting.descriptionHtml), { strip: false }) : s(posting.descriptionPlain),
          s(posting.compensation?.scrapeableCompensationSalarySummary)
        ),
        facts: { posted: isoDate(posting.publishedAt), pay: !!s(posting.compensation?.compensationTierSummary) },
      })
    }

    case 'workday': {
      const info = data?.jobPostingInfo
      return job({
        title: s(info?.title),
        company: s(data?.hiringOrganization?.name) || match.company,
        location: s(info?.location),
        description: htmlToText(s(info?.jobDescription), { strip: false }),
        // startDate is the posting date; postedOn is Workday's own words ("Posted 30+ Days Ago").
        facts: { posted: isoDate(info?.startDate) || s(info?.postedOn) || undefined, closes: isoDate(info?.endDate) },
      })
    }

    case 'smartrecruiters': {
      const sections = data?.jobAd?.sections ?? {}
      const description = ['jobDescription', 'qualifications', 'additionalInformation']
        .map((key) => section(s(sections[key]?.title), s(sections[key]?.text)))
        .filter(Boolean)
        .join('\n\n')
      const loc = data?.location ?? {}
      return job({
        title: s(data?.name),
        company: s(data?.company?.name) || match.company,
        location: s(loc.fullLocation) || joinLoc(loc.city, loc.region, loc.country, loc.remote ? 'Remote' : ''),
        description,
        facts: { posted: isoDate(data?.releasedDate) },
      })
    }

    case 'workable': {
      const description = [
        section('', s(data?.description ?? data?.descriptionHtml)),
        section('Requirements', s(data?.requirements ?? data?.requirementsHtml)),
        section('Benefits', s(data?.benefits ?? data?.benefitsHtml)),
      ]
        .filter(Boolean)
        .join('\n\n')
      const loc = data?.location ?? {}
      return job({
        title: s(data?.title),
        company: match.company,
        location: joinLoc(loc.city, loc.region, loc.country, data?.remote ? 'Remote' : ''),
        description,
        facts: { posted: isoDate(data?.published) },
      })
    }

    case 'oracle': {
      const item = Array.isArray(data?.items) ? data.items[0] : null
      if (!item) return null
      const description = [
        section('', s(item.ExternalDescriptionStr)),
        section('Responsibilities', s(item.ExternalResponsibilitiesStr)),
        section('Qualifications', s(item.ExternalQualificationsStr)),
      ]
        .filter(Boolean)
        .join('\n\n')
      const remote = /remote/i.test(s(item.WorkplaceType))
      return job({
        title: s(item.Title),
        company: s(item.LegalEmployer) || match.company,
        location: remote && !/remote/i.test(s(item.PrimaryLocation)) ? joinLoc(item.PrimaryLocation, 'Remote') : s(item.PrimaryLocation),
        description,
        facts: { posted: isoDate(item.ExternalPostedStartDate), closes: isoDate(item.ExternalPostedEndDate) },
      })
    }

    case 'bamboohr': {
      const opening = data?.result?.jobOpening
      if (!opening) return null
      const loc = opening.location ?? {}
      // locationType: 0 on site, 1 remote, 2 hybrid
      const where = s(opening.locationType) === '1' ? 'Remote' : s(opening.locationType) === '2' ? 'Hybrid' : ''
      return job({
        title: s(opening.jobOpeningName),
        company: match.company,
        location: joinLoc(loc.city, loc.state, where),
        description: htmlToText(s(opening.description), { strip: false }),
        facts: { posted: isoDate(opening.datePosted), pay: !!s(opening.compensation) },
      })
    }
  }
}
