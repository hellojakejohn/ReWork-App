// Job titles that name the same work in different words ("Curriculum Developer" and
// "Instructional Designer", "Dispatcher" and "Logistics Coordinator"). The title gate in
// prefilter.ts matches on shared words, which misses these and is blind to who is who. A
// family is a list of title phrases; two titles are the same kind of job when each contains a
// phrase from one family. `not` words veto a title ("Legal Case Manager" is not a care job).
// Data only: add a family or a phrase, never a one-off exception. Families stay narrow on
// purpose: a wrong merge puts bad jobs in front of people, a missed one only hides a few.

export interface TitleFamily {
  id: string
  /** Lowercase phrases, matched on word boundaries inside the title. */
  terms: string[]
  /** If the title has any of these words it is not in the family. */
  not?: string[]
  /** Families in one group are different jobs from each other ("software" vs "mechanical" engineering). */
  group?: string
}

export const TITLE_FAMILIES: TitleFamily[] = [
  { id: 'instructional-design', terms: ['instructional designer', 'instructional design', 'learning experience designer', 'learning designer', 'curriculum developer', 'curriculum designer', 'e-learning developer', 'elearning developer', 'learning and development specialist', 'learning & development specialist', 'l&d specialist', 'training developer', 'training designer'] },
  { id: 'training-delivery', terms: ['corporate trainer', 'training specialist', 'training coordinator', 'learning and development coordinator', 'l&d coordinator', 'facilitator'] },
  { id: 'logistics', terms: ['logistics coordinator', 'logistics specialist', 'logistics analyst', 'transportation coordinator', 'transportation planner', 'freight coordinator', 'shipping coordinator', 'dispatcher', 'dispatch coordinator', 'supply chain coordinator', 'supply chain analyst', 'supply chain specialist', 'inventory control', 'inventory analyst', 'inventory coordinator', 'materials planner', 'demand planner'], not: ['recruiter', 'recruiting'] },
  { id: 'accounting', terms: ['accountant', 'accounting associate', 'accounting clerk', 'accounts payable', 'accounts receivable', 'ap specialist', 'ar specialist', 'bookkeeper', 'accounting specialist', 'accounting analyst', 'accounting executive', 'finance assistant', 'finance clerk', 'accounts assistant'], not: ['account executive', 'account manager'] },
  { id: 'hr-generalist', terms: ['hr generalist', 'hr business partner', 'hr advisor', 'hr adviser', 'hr partner', 'hr specialist', 'hr coordinator', 'hr manager', 'hr administrator', 'human resources generalist', 'human resources specialist', 'human resources coordinator', 'human resources manager', 'human resources business partner', 'people partner', 'people operations', 'people and culture', 'employee relations'], not: ['recruiter', 'recruiting', 'talent acquisition'] },
  { id: 'recruiting', terms: ['recruiter', 'recruiting coordinator', 'talent acquisition', 'sourcer', 'talent partner', 'recruitment consultant'] },
  { id: 'customer-support', terms: ['customer support', 'customer service', 'customer care', 'call center agent', 'call centre agent', 'contact center agent', 'contact centre agent', 'support agent', 'support representative', 'service representative', 'client support', 'client service associate', 'member services', 'member service'], not: ['success', 'engineer', 'recruiter', 'sales'] },
  { id: 'sales-development', terms: ['sales development', 'business development representative', 'business development rep', 'lead generation specialist', 'outbound sales', 'inside sales representative', 'inside sales rep'] },
  { id: 'admin-assistant', terms: ['executive assistant', 'administrative assistant', 'administrative coordinator', 'office manager', 'office administrator', 'personal assistant', 'executive administrator', 'administrative professional'], not: ['medical', 'teaching', 'teacher', 'legal'] },
  { id: 'legal-support', terms: ['paralegal', 'legal assistant', 'legal secretary', 'legal coordinator', 'law clerk', 'legal administrative assistant'] },
  { id: 'graphic-design', terms: ['graphic designer', 'visual designer', 'brand designer', 'marketing designer', 'creative designer', 'communication designer', 'presentation designer'] },
  { id: 'social-community', terms: ['social media manager', 'social media specialist', 'social media coordinator', 'social media associate', 'community manager', 'community specialist', 'content creator', 'social media strategist'] },
  { id: 'content-writing', terms: ['copywriter', 'content writer', 'content strategist', 'content specialist', 'content marketing', 'editor', 'staff writer'], not: ['technical', 'video', 'managing'] },
  { id: 'data-analysis', terms: ['data analyst', 'business analyst', 'business intelligence analyst', 'bi analyst', 'reporting analyst', 'insights analyst', 'analytics analyst', 'bi developer'], not: ['financial', 'finance', 'credit', 'risk', 'security', 'systems analyst', 'cyber', 'entry'] },
  { id: 'project-coordination', terms: ['project coordinator', 'project manager', 'project specialist', 'project administrator', 'project analyst', 'program coordinator', 'delivery coordinator'], not: ['construction'] },
  { id: 'procurement', terms: ['procurement', 'purchasing', 'buyer', 'sourcing specialist', 'sourcing analyst', 'sourcing manager', 'category specialist', 'vendor manager'], not: ['media buyer', 'recruiter'] },
  { id: 'transaction-coordination', terms: ['transaction coordinator', 'closing coordinator', 'real estate coordinator', 'real estate assistant', 'real estate operations', 'listing coordinator', 'listing assistant', 'escrow assistant', 'title coordinator', 'leasing coordinator', 'leasing assistant', 'property coordinator', 'property operations coordinator', 'property administrator'] },
  { id: 'nursing-rn', terms: ['registered nurse', 'staff nurse', 'charge nurse', 'clinical nurse', 'rn'], not: ['assistant', 'aide', 'practical', 'tech', 'technician', 'student', 'enrolled', 'practitioner', 'vocational', 'licensed', 'lpn', 'lvn'] },
  { id: 'nursing-assistant', terms: ['certified nursing assistant', 'nursing assistant', 'nurse aide', 'nurse assistant', 'cna', 'patient care technician', 'patient care tech', 'patient care assistant', 'home health aide', 'personal care aide', 'caregiver', 'personal care assistant'] },
  { id: 'care-coordination', terms: ['case manager', 'care coordinator', 'care manager', 'patient navigator', 'care navigator', 'patient care coordinator', 'utilization review'], not: ['legal', 'law', 'attorney', 'litigation', 'immigration', 'claims', 'insurance', 'loan', 'mortgage', 'probation', 'court'] },
  { id: 'pharmacy-tech', terms: ['pharmacy technician', 'pharmacy tech', 'pharmacy assistant', 'pharmacy clerk', 'pharmacy aide'] },
  { id: 'teaching', terms: ['teacher', 'educator', 'tutor', 'lecturer'], not: ['assistant', 'teaching assistant', 'aide', 'principal', 'head', 'director', 'substitute'] },
  { id: 'warehouse', terms: ['warehouse associate', 'warehouse worker', 'material handler', 'materials handler', 'order picker', 'picker packer', 'fulfillment associate', 'stock associate', 'forklift operator', 'warehouse operator', 'shipping and receiving', 'shipper receiver'] },
  { id: 'driving', terms: ['truck driver', 'delivery driver', 'cdl driver', 'class a driver', 'class b driver', 'courier', 'route driver', 'local driver', 'driver'], not: ['recruiter', 'recruiting', 'dispatcher', 'safety', 'trainer'] },
  { id: 'food-beverage', terms: ['barista', 'shift supervisor', 'shift lead', 'shift leader', 'cafe', 'coffee'], not: ['warehouse', 'manager', 'production', 'security'] },
  { id: 'electrical-trade', terms: ['electrician', 'electrical apprentice', 'electrical technician', 'electrical helper', 'electrical installer', 'wireman', 'lineman'], not: ['engineer', 'engineering', 'designer', 'estimator'] },
  { id: 'retail-sales-floor', terms: ['sales associate', 'retail associate', 'store associate', 'cashier', 'retail sales', 'sales floor', 'customer service associate'] },
  { id: 'financial-analysis', terms: ['financial analyst', 'finance analyst', 'fp&a analyst', 'finance associate', 'finance specialist', 'budget analyst'] },
  { id: 'hospitality-front-desk', terms: ['front desk', 'front office', 'receptionist', 'guest services', 'guest service', 'concierge', 'night auditor', 'reservations agent'], not: ['developer', 'engineer', 'end', 'desk side', 'medical', 'dental', 'law', 'legal'] },
  { id: 'auto-technician', terms: ['automotive technician', 'auto technician', 'auto mechanic', 'automotive mechanic', 'diesel mechanic', 'diesel technician', 'lube technician', 'tire technician', 'service technician automotive', 'mechanic'], not: ['engineer', 'engineering', 'it', 'sales', 'parts', 'advisor', 'aircraft', 'helicopter'] },
  { id: 'fitness', terms: ['fitness instructor', 'group fitness', 'personal trainer', 'yoga teacher', 'yoga instructor', 'pilates instructor', 'wellness coach', 'fitness coach', 'health coach', 'strength coach'], not: ['physical therapist', 'therapist', 'front desk', 'desk'] },
  { id: 'social-services', terms: ['social worker', 'caseworker', 'case worker', 'case manager', 'community health worker', 'child welfare', 'family support worker', 'behavioral health'], not: ['legal', 'law', 'attorney', 'litigation', 'immigration', 'claims', 'insurance', 'loan', 'mortgage', 'probation', 'court', 'media'] },
  { id: 'eng-software', group: 'engineering', terms: ['software engineer', 'software developer', 'backend developer', 'backend engineer', 'back end developer', 'frontend developer', 'frontend engineer', 'front end developer', 'full stack developer', 'full stack engineer', 'web developer', 'application developer', 'mobile developer', 'devops engineer', 'platform engineer', 'swe', 'site reliability engineer', 'sre', 'infrastructure engineer', 'cloud engineer', 'qa engineer', 'test engineer', 'security engineer', 'systems software engineer', 'technical staff', 'full stack', 'fullstack', 'backend', 'back end', 'frontend', 'front end', 'net developer', 'java developer', 'python developer', 'react developer', 'node developer', 'ios developer', 'android developer', 'php developer', 'golang developer', 'flutter developer', 'flutter engineer', 'mobile engineer', 'mobile application developer'], not: ['sales', 'recruiter', 'technician', 'representative', 'marketing', 'manager', 'director', 'head', 'vp'] },
  { id: 'eng-quality', group: 'engineering', terms: ['quality engineer', 'quality assurance engineer', 'quality control engineer', 'supplier quality engineer'] },
  { id: 'eng-mechanical', group: 'engineering', terms: ['mechanical engineer', 'mechanical design engineer', 'design engineer', 'product design engineer', 'manufacturing engineer', 'maschinenbauingenieur', 'r&d engineer', 'product development engineer'] },
  { id: 'eng-electrical', group: 'engineering', terms: ['electrical engineer', 'electronics engineer', 'hardware engineer', 'firmware engineer', 'embedded engineer', 'power engineer'] },
  { id: 'eng-civil', group: 'engineering', terms: ['civil engineer', 'structural engineer', 'geotechnical engineer', 'site engineer'] },
  { id: 'eng-sales', group: 'engineering', terms: ['sales engineer', 'solutions engineer', 'pre sales engineer', 'presales engineer', 'field applications engineer'] },
  { id: 'dental', terms: ['dental hygienist', 'dental hygiene', 'dental assistant', 'registered dental hygienist'], not: ['receptionist', 'sales', 'representative', 'front', 'office', 'manager', 'billing', 'insurance', 'lab technician'] },
  { id: 'cooking', terms: ['line cook', 'prep cook', 'grill cook', 'fry cook', 'short order cook', 'sous chef', 'chef de partie', 'commis chef', 'kitchen assistant', 'cook'], not: ['county', 'auditor', 'executive', 'head', 'dishwasher', 'server', 'sales'] },
  { id: 'marketing-specialist', terms: ['marketing specialist', 'marketing coordinator', 'marketing associate', 'marketing analyst', 'marketing executive', 'digital marketing', 'growth marketing', 'seo specialist', 'sem specialist', 'email marketing', 'performance marketing', 'content marketing', 'marketing assistant'], not: ['director', 'vp', 'head', 'chief', 'sales', 'software'] },
  { id: 'construction-management', terms: ['construction project manager', 'construction manager', 'superintendent', 'assistant project manager construction', 'site manager', 'project engineer construction', 'construction project engineer', 'construction coordinator'], not: ['it', 'software', 'digital', 'technology', 'product', 'estimator', 'school', 'hotel'] },
  { id: 'operations-support', terms: ['operations coordinator', 'operations associate', 'operations specialist', 'operations analyst', 'business operations', 'operations assistant'] },
]

/**
 * A posting title without the noise boards add: store numbers and street addresses
 * ("Delivery Driver(02116) - 301 Main St West"), "#491", and a place that reads like a word
 * ("Cook County Auditor" is not a cook job).
 */
export function cleanTitle(title: string): string {
  return title
    .replace(/\(\s*#?\d[^)]*\)/g, ' ')
    .replace(/\s[-\u2013\u2014]\s*#?\d.*$/, ' ')
    .replace(/#\s?\d+/g, ' ')
    .replace(/\b[A-Z][A-Za-z.]+(?:\s[A-Z][A-Za-z.]+)?\s(?:County|Parish|Borough)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const norm = (t: string) => ` ${cleanTitle(t).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9+#/ ]+/g, ' ').replace(/\s+/g, ' ').trim()} `
// "learning & development" is written both ways; normalise the terms the same way as titles.
const COMPILED = TITLE_FAMILIES.map((f) => ({ id: f.id, group: f.group, terms: f.terms.map(norm), not: new Set((f.not ?? []).map((w) => w.toLowerCase())) }))

/** The families a job title belongs to (usually none or one). */
export function familiesOf(title: string): Set<string> {
  const t = norm(title)
  const words = new Set(t.trim().split(' '))
  const out = new Set<string>()
  for (const f of COMPILED) {
    if ([...f.not].some((w) => (w.includes(' ') ? t.includes(` ${w} `) : words.has(w)))) continue
    if (f.terms.some((term) => t.includes(term))) out.add(f.id)
  }
  return out
}

/**
 * A title that has a veto word of a family the other title is in: "Driver Recruiter" for a
 * driver, "Electrical Engineer" for an electrician, "Legal Case Manager" for a nurse. It
 * shares words with the wanted title but is a different job.
 */
export function vetoedFor(jobTitle: string, wantedTitle: string): boolean {
  const want = familiesOf(wantedTitle)
  const hasVeto = (f: (typeof COMPILED)[number], t: string) => {
    const words = new Set(t.trim().split(' '))
    return [...f.not].some((w) => (w.includes(' ') ? t.includes(` ${w} `) : words.has(w)))
  }
  // "Data Analyst | Data Entry": each part of a multi-part title is judged on its own, and one
  // clean part is enough.
  const parts = cleanTitle(jobTitle).split(/\s*(?:[|;/]|\s[-\u2013\u2014]\s|:)\s*/).filter(Boolean).map(norm)
  return COMPILED.some((f) => {
    if (!want.has(f.id)) return false
    if (parts.some((t) => f.terms.some((term) => t.includes(term)) && !hasVeto(f, t))) return false
    return parts.some((t) => hasVeto(f, t))
  })
}

/** Do two titles name the same kind of job? */
export function sameFamily(a: string, b: string): boolean {
  const fa = familiesOf(a)
  if (!fa.size) return false
  for (const f of familiesOf(b)) if (fa.has(f)) return true
  return false
}

/**
 * Both titles are in families of one group, and not in a common one: "Software Engineer" for a
 * "Mechanical Engineer", "Sales Engineer" for an "Electrical Engineer".
 */
export function conflicts(jobTitle: string, wantedTitle: string): boolean {
  const job = familiesOf(jobTitle)
  const want = familiesOf(wantedTitle)
  if (!job.size || !want.size) return false
  const groupOf = new Map(COMPILED.map((f) => [f.id, f.group]))
  const wantGroups = new Set([...want].map((f) => groupOf.get(f)).filter(Boolean))
  const sameGroup = [...job].some((f) => groupOf.get(f) && wantGroups.has(groupOf.get(f)))
  return sameGroup && ![...job].some((f) => want.has(f))
}
