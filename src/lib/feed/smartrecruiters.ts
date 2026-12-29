// SmartRecruiters company job lists (public, no key) for matches on upload. Pulled daily with
// the other boards: every posting of each company worldwide (US only where `usOnly`), as
// title + place only, so a row costs a few hundred bytes. The full text is
// fetched at match time like Workday's (the resolver reads jobs.smartrecruiters.com links).
// https://developers.smartrecruiters.com/docs/posting-api
import type { PrismaClient } from '@prisma/client'
import { syncBoard, toJobRow, type SyncResult } from './sync'
import { roleKey, type FeedJob } from './boards'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = Pick<PrismaClient, 'job'>

export interface SmartRecruitersBoard {
  /** The company id in jobs.smartrecruiters.com/{id}/... */
  id: string
  company: string
  /** Read US postings only. */
  usOnly?: boolean
  /**
   * A company with far more postings than the pool should hold: read only the newest
   * `pages` pages and keep at most `perRole` of each role. The sample is the whole board
   * as far as we care, so everything outside it closes (saved/applied jobs are kept).
   */
  sample?: { pages: number; perRole: number }
}

// Checked live Nov 14 (US postings): fitness clubs, car rental, manufacturing, media, credit, tech.
export const SMARTRECRUITERS_BOARDS: SmartRecruitersBoard[] = [
  { id: 'Equinox', company: 'Equinox' },
  { id: 'BoschGroup', company: 'Bosch' },
  { id: 'WesternDigital', company: 'Western Digital' },
  { id: 'Experian', company: 'Experian' },
  { id: 'Sixt', company: 'Sixt' },
  { id: 'ServiceNow', company: 'ServiceNow' },
  { id: 'NBCUniversal3', company: 'NBCUniversal' },
  { id: 'AveryDennison', company: 'Avery Dennison' },
  { id: 'Continental', company: 'Continental' },
  // Nov 19 (checked live): pizza delivery and stores (25k US postings; the newest pages are
  // pulled), restaurants, pharma.
  // Dec 28: 25k near-identical store postings were 36% of the pool. Keep a small varied sample.
  { id: 'Dominos', company: "Domino's", usOnly: true, sample: { pages: 5, perRole: 10 } },
  { id: 'RaisingCanes', company: "Raising Cane's" },
  // Nov 22 (checked live, 231 US postings): retail stores.
  { id: 'Primark', company: 'Primark' },
  { id: 'Abbvie', company: 'AbbVie' },
  // Dec 4 (checked live, US postings): self storage sites and offices, LinkedIn, support software.
  { id: 'PublicStorage', company: 'Public Storage' },
  { id: 'LinkedIn3', company: 'LinkedIn' },
  { id: 'Freshworks', company: 'Freshworks' },
  // Dec 12 (checked live, worldwide): testing and inspection in 100+ countries (Africa, India,
  // Europe), hotels, games studios.
  { id: 'SGS', company: 'SGS' },
  { id: 'Accor', company: 'Accor' },
  { id: 'Ubisoft2', company: 'Ubisoft' },
  // Dec 28 (Duet healthcare sheet): hospitals, home care, clinics. US postings only.
  { id: 'AkronChildrensHospital', company: 'Akron Children\'s Hospital', usOnly: true },
  { id: 'AllHandsHomeCare', company: 'All Hands Home Care', usOnly: true },
  { id: 'ArgusHomeHealthcare', company: 'Argus Home Healthcare', usOnly: true },
  { id: 'BostonMedicalCenter', company: 'Boston Medical Center', usOnly: true },
  { id: 'CareDimensionsformerlyHospiceOfTheNorthShoreGreaterBoston', company: 'Care Dimensions', usOnly: true },
  { id: 'CarilionClinic', company: 'Carilion Clinic', usOnly: true },
  { id: 'ConeHealth2', company: 'Cone Health', usOnly: true },
  { id: 'ConnectedHomeHealthHospice', company: 'Connected Home Health & Hospice', usOnly: true },
  { id: 'Delta-TGroup', company: 'Delta-T Group', usOnly: true },
  { id: 'FreedomAtHomeDialysis', company: 'Freedom at Home Dialysis', usOnly: true },
  { id: 'FroedtertHealth', company: 'Froedtert Health', usOnly: true },
  { id: 'Guidehealth', company: 'Guidehealth', usOnly: true },
  { id: 'HealthcareSupportStaffing1', company: 'Healthcare Support Staffing', usOnly: true },
  { id: 'HenryFordHealth1', company: 'Henry Ford Health', usOnly: true },
  { id: 'HolyCrossHospital', company: 'Holy Cross Hospital', usOnly: true },
  { id: 'InterimHealthcareOfSouthernIllinois', company: 'Interim Healthcare of Southern Illinois', usOnly: true },
  { id: 'KinderHeartsHomeHealth', company: 'Kinder Hearts Home Health', usOnly: true },
  { id: 'KittitasValleyHealthcare', company: 'Kittitas Valley Healthcare', usOnly: true },
  { id: 'LaRabidaChildrensHospital', company: 'La Rabida Children\'s Hospital', usOnly: true },
  { id: 'LifeCareMedicalCenter', company: 'LifeCare Medical Center (Roseau)', usOnly: true },
  { id: 'LowellCommunityHealthCenter', company: 'Lowell Community Health Center', usOnly: true },
  { id: 'MunsonHealthcare1', company: 'Munson Healthcare', usOnly: true },
  { id: 'NorthShoreHealth', company: 'North Shore Health', usOnly: true },
  { id: 'NorthwesternMedicine', company: 'Northwestern Medicine', usOnly: true },
  { id: 'TenderlyHospice', company: 'Tenderly Hospice', usOnly: true },
  { id: 'TexasHealthResources', company: 'Texas Health Resources', usOnly: true },
  { id: 'USPhysicalTherapy2', company: 'U.S. Physical Therapy (USPh)', usOnly: true },
  { id: 'UNM1', company: 'UNM Health (UNM Hospital)', usOnly: true },
  { id: 'WakeForestBaptistHealth', company: 'Wake Forest Baptist Health', usOnly: true },
  { id: 'CeraCare', company: 'Cera Care', usOnly: true },
  { id: 'HomeInsteadCare', company: 'Home Instead UK', usOnly: true },
  { id: 'PortmanDentex', company: 'Portman Dentex', usOnly: true },
  { id: 'SwissMedicalNetwork1', company: 'Swiss Medical Network', usOnly: true },
  // Dec 28 (Duet teacher + local jobs sheet): charter networks, schools, MN employers, accounting firms, local sales. US postings only.
  { id: 'KIPP', company: 'KIPP', usOnly: true, sample: { pages: 3, perRole: 25 } },
  { id: 'StillwaterAreaPublicSchools', company: 'Stillwater Area Public Schools', usOnly: true },
  { id: 'WingsCreditUnion', company: 'Wings Credit Union', usOnly: true },
  { id: 'HOMFurniture1', company: 'HOM Furniture', usOnly: true },
  { id: 'wgc', company: 'David Weekley Homes', usOnly: true },
  { id: 'UncommonSchools', company: 'Uncommon Schools', usOnly: true },
  { id: 'InnovaGirlsAcademyCharterSchool', company: 'Innova Girls Academy Charter School', usOnly: true },
  { id: 'AuroraCollegiateAcademy', company: 'Aurora Collegiate Academy', usOnly: true },
  { id: 'FoundationPreparatoryCharterSchool', company: 'Foundation Preparatory Charter School', usOnly: true },
  { id: 'JeffersonRISECharterSchool', company: 'Jefferson RISE Charter School', usOnly: true },
  { id: 'ElevateK-12', company: 'Elevate K-12', usOnly: true },
  { id: 'SaintLeoTheGreatSchool', company: 'Saint Leo the Great School', usOnly: true },
  { id: 'ForrestJohnson', company: 'Forrest Johnson', usOnly: true },
  { id: 'CompassCollegiateAcademy', company: 'Compass Collegiate Academy', usOnly: true },
  { id: 'GlenoaksSchools', company: 'Glenoaks Schools', usOnly: true },
  { id: 'WHIN1', company: 'WHIN Music Community Charter School', usOnly: true },
  { id: 'CASCADECHRISTIANSCHOOLS', company: 'Cascade Christian Schools', usOnly: true },
  { id: 'GranvilleTWoodsAcademyOfInnovationCharterSchool', company: 'Granville T. Woods Academy of Innovation Charter School', usOnly: true },
  { id: 'BellarmineCollegePreparatory', company: 'Bellarmine College Preparatory', usOnly: true },
  { id: 'VanHoutenAssociatesPC', company: 'Van Houten & Associates, PC', usOnly: true },
  { id: 'CapinCrouseLLP', company: 'CapinCrouse LLP', usOnly: true },
  { id: 'JonathanWhiteCPA', company: 'Jonathan White CPA', usOnly: true },
  { id: 'MoserCompany', company: 'Moser & Company', usOnly: true },
  { id: 'WagnerFerberFineAckermanPLLC', company: 'Wagner, Ferber, Fine & Ackerman PLLC', usOnly: true },
  { id: 'VuoriInc', company: 'Vuori', usOnly: true },
  { id: 'WashingtonNatlInsCo', company: 'Washington National Insurance', usOnly: true },
  { id: 'lakeshore', company: 'Lakeshore Learning Materials', usOnly: true },
  { id: 'HighStakesManagementInc', company: 'High Stakes Management Inc', usOnly: true },
  { id: 'PerformanceMerchantAlliance1', company: 'Performance Merchant Alliance', usOnly: true },
  { id: 'ADTSecurity1', company: 'ADT Security', usOnly: true },
  { id: 'HawkinsInc', company: 'Hawkins, Inc.', usOnly: true },
  { id: 'K2Recruites1', company: 'K2 Recruites', usOnly: true },
  { id: 'TerraboostMedia1', company: 'Terraboost Media', usOnly: true },
]

const PAGE = 100
// Bosch alone lists about 5,000 worldwide.
const MAX_PAGES = 60
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

export const srBoardId = (b: SmartRecruitersBoard) => `smartrecruiters:${b.id}`

/** SmartRecruiters' ISO country code as a name the region check knows ("de" -> "Germany"). */
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
function countryLabel(code: string): string {
  if (!/^[a-z]{2}$/i.test(code) || code.toLowerCase() === 'us') return ''
  try {
    return countryNames.of(code.toUpperCase()) ?? ''
  } catch {
    return ''
  }
}

/** One page of postings as feed jobs (no text yet). */
export function parseSmartRecruitersList(b: SmartRecruitersBoard, data: Json): (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[] {
  const out: (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[] = []
  for (const p of Array.isArray(data?.content) ? data.content : []) {
    const id = str(p?.id)
    const title = str(p?.name)
    if (!id || !title) continue
    const loc = p?.location ?? {}
    // Outside the US the region alone ("BW", "Lagos State") doesn't say the country: add it.
    const country = countryLabel(str(loc.country))
    const local = [str(loc.city), str(loc.region)].filter(Boolean).join(', ') || str(loc.fullLocation)
    const place = country && !local.toLowerCase().includes(country.toLowerCase()) ? [local, country].filter(Boolean).join(', ') : local
    const remote = loc.remote === true
    const posted = str(p?.releasedDate)
    out.push({
      key: `smartrecruiters:${b.id}:${id}`,
      board: srBoardId(b),
      source: 'smartrecruiters',
      title,
      company: str(p?.company?.name) || b.company,
      location: remote && !/remote/i.test(place) ? (place ? `${place}, Remote` : 'Remote') : place,
      description: '',
      url: `https://jobs.smartrecruiters.com/${encodeURIComponent(b.id)}/${id}`,
      postedAt: posted && !Number.isNaN(new Date(posted).getTime()) ? new Date(posted) : null,
    })
  }
  return out
}

/**
 * Every posting of one company (newest first, up to 6,000). Closes what's gone only when
 * every posting was read. A `sample` board (Domino's, 25k) is a deliberate small sample, so
 * it counts as fully read and whatever is outside the sample closes.
 */
export async function pullSmartRecruiters(db: Db, b: SmartRecruitersBoard, { fetchFn = fetch, now = new Date() }: { fetchFn?: typeof fetch; now?: Date } = {}): Promise<SyncResult> {
  const jobs: ReturnType<typeof parseSmartRecruitersList> = []
  let total = Infinity
  const maxPages = b.sample ? Math.min(b.sample.pages, MAX_PAGES) : MAX_PAGES
  for (let page = 0; page < maxPages && page * PAGE < total; page++) {
    const res = await fetchFn(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(b.id)}/postings?${b.usOnly ? 'country=us&' : ''}limit=${PAGE}&offset=${page * PAGE}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    total = Number(data?.totalFound) || 0
    jobs.push(...parseSmartRecruitersList(b, data))
  }
  let kept = jobs
  if (b.sample) {
    const perRole = new Map<string, number>()
    kept = jobs.filter((j) => {
      const k = roleKey(j)
      const n = perRole.get(k) ?? 0
      perRole.set(k, n + 1)
      return n < b.sample!.perRole
    })
  }
  const complete = jobs.length > 0 && (!!b.sample || jobs.length >= total)
  return syncBoard(
    db,
    srBoardId(b),
    kept.map((j) => toJobRow(j, now)),
    { complete, now }
  )
}

/** All SmartRecruiters companies, three at a time (a few pages each). Failures are listed, never thrown. */
export async function pullAllSmartRecruiters(
  db: Db,
  opts: {
    fetchFn?: typeof fetch
    now?: Date
    boards?: SmartRecruitersBoard[]
  } = {}
) {
  const sum = { ok: 0, failed: [] as string[], listed: 0, added: 0, closed: 0 }
  const queue = [...(opts.boards ?? SMARTRECRUITERS_BOARDS)]
  const worker = async () => {
    for (let b = queue.shift(); b; b = queue.shift()) {
      try {
        const r = await pullSmartRecruiters(db, b, opts)
        sum.ok++
        sum.listed += r.listed
        sum.added += r.added
        sum.closed += r.closed
      } catch (e) {
        sum.failed.push(`${srBoardId(b)}: ${String((e as Error)?.message ?? e).slice(0, 120)}`)
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return sum
}
