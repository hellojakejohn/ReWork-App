// Workable company job lists for matches on upload, through the public jobs widget each
// company can turn on (https://help.workable.com/hc/en-us/articles/115012771647). Pulled
// daily with the other boards as title + place only; the full text is fetched at match time
// by the resolver, which already reads apply.workable.com job links.
//
// Workable throttles callers that hit missing accounts, so the list below is only accounts
// checked live, read one at a time.
import type { PrismaClient } from '@prisma/client'
import { syncBoard, toJobRow, type SyncResult } from './sync'
import type { FeedJob } from './boards'

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = Pick<PrismaClient, 'job'>

export interface WorkableBoard {
  /** The account in apply.workable.com/{account}/ */
  account: string
  company: string
}

// Dec 12 2026 (checked live): consumer lending in Nigeria (lots of sales, collections and
// branch roles), Gulf restaurant and shop software, Greek e-commerce and e-learning.
export const WORKABLE_BOARDS: WorkableBoard[] = [
  { account: 'renmoney', company: 'Renmoney' },
  { account: 'fairmoney', company: 'FairMoney' },
  { account: 'foodics', company: 'Foodics' },
  { account: 'salla', company: 'Salla' },
  { account: 'epignosis', company: 'Epignosis' },
  { account: 'skroutz', company: 'Skroutz' },
  { account: 'helium-health', company: 'Helium Health' },
  // Dec 28 (Duet healthcare sheet): home care, clinics, behavioral health.
  { account: 'advisacare-2', company: 'AdvisaCare' },
  { account: 'aurora-behavioral-charter-oak', company: 'Aurora Behavioral Charter Oak' },
  { account: 'behavioral-health-works', company: 'Behavioral Health Works' },
  { account: 'brightharbor', company: 'Bright Harbor Healthcare' },
  { account: 'circlelink-health', company: 'CircleLink Health' },
  { account: 'esperta-health', company: 'Esperta Health' },
  { account: 'huntsville-memorial-hospital', company: 'Huntsville Memorial Hospital' },
  { account: 'la-vita-bella-home-health-and-hospice', company: 'La Vita Bella Home Health and Hospice' },
  { account: 'madrona-hospice-care', company: 'Madrona Hospice Care' },
  { account: 'summit-home-healthand-hospice', company: 'Mi Familia & Summit Home Health and Hospice' },
  { account: 'pro-med-healthcare-services', company: 'Pro Med Healthcare Services' },
  { account: 'reno-behavioral-healthcare-hospital-1', company: 'Reno Behavioral Healthcare Hospital' },
  { account: 'riccobene-associates-family-dentistry', company: 'Riccobene Associates Family Dentistry' },
  { account: 'sanantoniobehavioral', company: 'San Antonio Behavioral Healthcare Hospital' },
  { account: 'usa-vein-clinics', company: 'USA Clinics Group' },
  { account: 'dr-julian-medical-group', company: 'Dr Julian Medical Group' },
  { account: 'ems-group', company: 'EMS Healthcare' },
  { account: 'nurses-uk-group', company: 'Nurses UK' },
  { account: 'unilabs', company: 'Unilabs' },
  // Dec 28 (Duet teacher + local jobs sheet): charter and private schools, MN employers, accounting firms, local sales.
  { account: 'boulay-group', company: 'Boulay' },
  { account: 'evolv-technology', company: 'Evolv Technology' },
  { account: 'sentec', company: 'Sentec' },
  { account: 'genz-ryan', company: 'Genz-Ryan' },
  { account: 'espresso-services-inc', company: 'Espresso Services Inc / Intermix Beverage' },
  { account: 'harlem-childrens-zone', company: 'Harlem Children\'s Zone' },
  { account: 'empowerment-academyand-beloved-community-charter-schools', company: 'BelovED Community & Empowerment Academy Charter Schools' },
  { account: 'north-slope-borough-school-district-1', company: 'North Slope Borough School District' },
  { account: 'fullmind', company: 'Fullmind' },
  { account: 'the-equity-project-tep-charter-school', company: 'The Equity Project' },
  { account: 'veritas-prep-ma', company: 'Veritas Preparatory Charter School' },
  { account: 'teacher-tutors', company: 'Teacher Tutors' },
  { account: 'tutoredbyteachers', company: 'Tutored by Teachers' },
  { account: 'indiancreekschool', company: 'Indian Creek School' },
  { account: 'explore-schools-1', company: 'Explore Schools' },
  { account: 'burkes', company: 'Burke\'s' },
  { account: 'st-catherines-school', company: 'St. Catherine\'s School' },
  { account: 'independence-preparatory-academy', company: 'Independence Preparatory Academy' },
  { account: 'dragonfly-cares', company: 'Dragonfly Cares' },
  { account: 'argosy-collegiate-charter-school', company: 'Argosy Collegiate Charter School' },
  { account: 'dekalb-brilliance-academy', company: 'DeKalb Brilliance Academy' },
  { account: 'west-oak-lane-charter-school', company: 'West Oak Lane Charter School' },
  { account: 'st-lukes-school', company: 'St. Luke\'s School' },
  { account: 'rcds', company: 'Rye Country Day School' },
  { account: 'lifecareers', company: 'Lauren\'s Institute for Education' },
  { account: 'oakwood-school', company: 'Oakwood School' },
  { account: 'reaadvisory', company: 'Rea & Associates' },
  { account: 'system-pavers', company: 'System Pavers' },
  { account: 'joyce-factory-direct-1', company: 'Joyce Windows, Sunrooms & Baths' },
  { account: 'esr-motor-systems', company: 'ESR Motor Systems' },
  { account: 'martin-automotive-group', company: 'Martin Automotive Group' },
  { account: 'floridawindowanddoor', company: 'Florida Window & Door' },
  { account: 'pj-fitz', company: 'Pj Fitzpatrick' },
  { account: 'legacy-food-group', company: 'Legacy Food Group' },
  { account: 'housepro', company: 'HousePro' },
  { account: 'diamond-communications-1', company: 'Diamond Communications' },
]

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')

export const workableBoardId = (b: WorkableBoard) => `workable:${b.account}`

/** "Lagos, Lagos, Nigeria" from the widget's city/state/country (or its first location). */
function place(j: Json): string {
  const loc = Array.isArray(j?.locations) && j.locations[0] ? j.locations[0] : j
  // The top level has city/state/country; `locations` entries use region and country_name.
  const parts = [str(loc?.city) || str(j?.city), str(loc?.region) || str(loc?.state) || str(j?.state), str(loc?.country_name) || str(loc?.country) || str(j?.country)].filter(Boolean)
  const seen = new Set<string>()
  const where = parts.filter((p) => !seen.has(p.toLowerCase()) && !!seen.add(p.toLowerCase())).join(', ')
  const remote = j?.telecommuting === true || loc?.telecommuting === true || j?.location?.telecommuting === true
  return remote ? (where ? `${where}, Remote` : 'Remote') : where
}

/** The widget answer as feed jobs (no text yet). */
export function parseWorkable(b: WorkableBoard, data: Json): (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[] {
  const out: (Omit<FeedJob, 'facts'> & { postedAt: Date | null })[] = []
  for (const j of Array.isArray(data?.jobs) ? data.jobs : []) {
    const code = str(j?.shortcode) || str(j?.code)
    const title = str(j?.title)
    if (!code || !title) continue
    const posted = str(j?.published_on) || str(j?.created_at)
    out.push({
      key: `workable:${b.account}:${code}`,
      board: workableBoardId(b),
      source: 'workable',
      title: title.slice(0, 300),
      company: str(data?.name) || b.company,
      location: place(j),
      description: '',
      // The resolver turns this into the job's API call when someone's match needs the text.
      url: `https://apply.workable.com/${encodeURIComponent(b.account)}/j/${encodeURIComponent(code)}/`,
      postedAt: posted && !Number.isNaN(new Date(posted).getTime()) ? new Date(posted) : null,
    })
  }
  return out
}

export async function pullWorkable(db: Db, b: WorkableBoard, { fetchFn = fetch, now = new Date() }: { fetchFn?: typeof fetch; now?: Date } = {}): Promise<SyncResult> {
  const res = await fetchFn(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(b.account)}`, {
    headers: { accept: 'application/json', 'user-agent': 'ReWork job feed' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const jobs = parseWorkable(b, await res.json())
  // The widget lists every open job at once, so a non-empty answer is the whole board.
  return syncBoard(
    db,
    workableBoardId(b),
    jobs.map((j) => toJobRow(j, now)),
    { complete: jobs.length > 0, now }
  )
}

/** Every Workable account, one at a time, a second apart. Failures are listed, never thrown. */
export async function pullAllWorkable(db: Db, opts: { fetchFn?: typeof fetch; now?: Date; boards?: WorkableBoard[]; gapMs?: number } = {}) {
  const sum = { ok: 0, failed: [] as string[], listed: 0, added: 0, closed: 0 }
  const gap = opts.gapMs ?? 1000
  for (const b of opts.boards ?? WORKABLE_BOARDS) {
    try {
      const r = await pullWorkable(db, b, opts)
      sum.ok++
      sum.listed += r.listed
      sum.added += r.added
      sum.closed += r.closed
    } catch (e) {
      sum.failed.push(`${workableBoardId(b)}: ${String((e as Error)?.message ?? e).slice(0, 120)}`)
    }
    if (gap) await new Promise((r) => setTimeout(r, gap))
  }
  return sum
}
