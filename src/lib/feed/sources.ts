// Job sources whose terms allow showing their jobs only inside the app (matches and the
// weekly email): never on public pages, feeds or JobPosting data (/jobs, /fit, the job drop).
export const SEARCH_ONLY_SOURCES = ['adzuna', 'himalayas']
/** Prisma filter: jobs we may show in public. */
export const publicSource = { source: { notIn: SEARCH_ONLY_SOURCES } }

/** The credit a source's terms ask for on each job ("Adzuna", "Himalayas"), else null. */
export function viaOf(source: string): 'Adzuna' | 'Himalayas' | null {
  return source === 'adzuna' ? 'Adzuna' : source === 'himalayas' ? 'Himalayas' : null
}
