// Clinical specialties in job titles. A nurse who asks for ICU work does not want Labor and
// Delivery or an outpatient dermatology clinic just because all three say "Registered Nurse".
// Data only: add a specialty or a phrase. Two rules, both about titles:
//  - soft: the wanted title names a specialty and the job names a different one (and none of the
//    wanted one). A job that names no specialty ("Registered Nurse") stays.
//  - certified: a nurse practitioner job in a specialty that has its own certification (psychiatric,
//    neonatal, women's health, acute care) is out unless some wanted title names that specialty.
// Phrases match on word boundaries in the lowercase title.
import { familiesInGroup, inHealth } from './title-families'

interface Specialty {
  id: string
  terms: string[]
  /** Separate board certification for nurse practitioners. */
  certified?: boolean
}

const SPECIALTIES: Specialty[] = [
  { id: 'icu', terms: ['icu', 'intensive care', 'critical care', 'ccu', 'micu', 'sicu', 'cvicu', 'cardiac intensive'] },
  { id: 'emergency', terms: ['emergency department', 'emergency room', 'emergency', 'trauma', 'er', 'ed'] },
  { id: 'womens', terms: ['labor and delivery', 'labor delivery', 'l and d', 'mother baby', 'postpartum', 'antepartum', 'obstetric', 'obstetrics', 'ob gyn', 'obgyn', 'maternity', 'lactation', "women's health", 'womens health', 'whnp'], certified: true },
  { id: 'neonatal', terms: ['nicu', 'neonatal', 'newborn nursery', 'nnp'], certified: true },
  { id: 'pediatrics', terms: ['pediatric', 'pediatrics', 'peds', 'picu', 'pnp'] },
  { id: 'psych', terms: ['psychiatric', 'psych', 'behavioral health', 'mental health', 'substance use', 'addiction', 'pmhnp'], certified: true },
  { id: 'oncology', terms: ['oncology', 'cancer', 'infusion', 'hematology', 'chemotherapy', 'radiation oncology'] },
  { id: 'periop', terms: ['operating room', 'perioperative', 'periop', 'pacu', 'pre op', 'post anesthesia', 'surgical services', 'endoscopy', 'same day surgery'] },
  { id: 'dialysis', terms: ['dialysis', 'renal', 'nephrology'] },
  { id: 'home', terms: ['home health', 'home care', 'visiting nurse'] },
  { id: 'hospice', terms: ['hospice', 'palliative'] },
  { id: 'medsurg', terms: ['med surg', 'medical surgical', 'telemetry', 'step down', 'stepdown', 'progressive care', 'tele'] },
  { id: 'cardiology', terms: ['cardiology', 'cardiac cath', 'cath lab', 'cardiovascular', 'heart failure'] },
  { id: 'ambulatory', terms: ['outpatient', 'ambulatory', 'clinic', 'dermatology', 'ophthalmology', 'ent', 'urology', 'orthopedic', 'orthopedics', 'pain management'] },
  { id: 'family', terms: ['family', 'primary care', 'urgent care', 'family medicine', 'internal medicine', 'walk in'] },
  { id: 'ltc', terms: ['long term care', 'ltc', 'skilled nursing', 'snf', 'nursing home', 'assisted living', 'memory care'] },
]

const norm = (t: string) => ` ${t.toLowerCase().replace(/&/g, ' and ').replace(/\//g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `
const COMPILED = SPECIALTIES.map((s) => ({ ...s, terms: s.terms.map((t) => ` ${t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `) }))

/** The specialties a title names (usually none or one). */
export function specialtiesOf(title: string): Set<string> {
  const t = norm(title)
  const out = new Set<string>()
  for (const s of COMPILED) if (s.terms.some((term) => t.includes(term))) out.add(s.id)
  return out
}

// Clinical roles whose wanted title can fix a specialty: nurses, NPs, techs, therapists.
const isClinical = (title: string) => inHealth(title)

/**
 * The wanted title names a specialty and the job names another one: "Registered Nurse - Labor
 * and Delivery" for an ICU nurse. Both must be health care titles.
 */
export function specialtyMismatch(jobTitle: string, wantedTitle: string): boolean {
  if (!isClinical(wantedTitle) || !isClinical(jobTitle)) return false
  const want = specialtiesOf(wantedTitle)
  const job = specialtiesOf(jobTitle)
  if (!want.size || !job.size) return false
  return ![...job].some((s) => want.has(s))
}

/**
 * A nurse practitioner job in a specialty with its own certification that none of the wanted
 * titles name: a family NP is not a psychiatric or neonatal NP.
 */
export function certifiedMismatch(jobTitle: string, wantedTitles: string[]): boolean {
  if (!familiesInGroup(jobTitle, 'health').includes('nursing-np')) return false
  const job = specialtiesOf(jobTitle)
  const certified = COMPILED.filter((s) => s.certified && job.has(s.id)).map((s) => s.id)
  if (!certified.length) return false
  const wanted = new Set(wantedTitles.flatMap((w) => [...specialtiesOf(w)]))
  return certified.some((id) => !wanted.has(id))
}
