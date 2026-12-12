// Job sources whose terms allow showing their jobs only inside the app (matches and the
// weekly email): never on public pages, feeds or JobPosting data (/jobs, /fit, the job drop).
export const SEARCH_ONLY_SOURCES = ['adzuna', 'himalayas', 'jobicy']
/** Prisma filter: jobs we may show in public. */
export const publicSource = { source: { notIn: SEARCH_ONLY_SOURCES } }

export type Via = 'Adzuna' | 'Himalayas' | 'Jobicy'
const VIA: Record<string, Via> = { adzuna: 'Adzuna', himalayas: 'Himalayas', jobicy: 'Jobicy' }

/** The credit a source's terms ask for on each job ("Adzuna", "Himalayas", "Jobicy"), else null. */
export function viaOf(source: string): Via | null {
  return VIA[source] ?? null
}
