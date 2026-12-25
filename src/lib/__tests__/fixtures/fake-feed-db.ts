// In-memory prisma for the job matcher: only the queries runMatch makes.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>

export function fakeDb(jobs: Row[] = []) {
  const job = new Map<string, Row>(jobs.map((j) => [j.id, { closedAt: null, keywords: [], description: '', remote: false, usState: null, country: 'us', ...j }]))
  const matches = new Map<string, Row>()
  const prefs = new Map<string, Row>()
  const where = (r: Row, w: Row): boolean =>
    Object.entries(w).every(([k, v]) => {
      if (k === 'OR') return (v as Row[]).some((o) => where(r, o))
      if (v && typeof v === 'object' && 'in' in v) return (v.in as string[]).includes(r[k])
      if (v && typeof v === 'object' && 'notIn' in v) return !(v.notIn as string[]).includes(r[k])
      if (v && typeof v === 'object' && 'not' in v) return r[k] !== v.not
      return (r[k] ?? null) === v
    })
  const db = {
    job: {
      findMany: async ({ where: w }: Row) => [...job.values()].filter((r) => where(r, w)).map((r) => ({ ...r })),
      createMany: async ({ data }: Row) => {
        for (const d of data) if (!job.has(d.id)) job.set(d.id, { closedAt: null, ...d })
        return { count: data.length }
      },
      updateMany: async ({ where: w, data }: Row) => {
        const hit = [...job.values()].filter((r) => where(r, w))
        hit.forEach((r) => Object.assign(r, data))
        return { count: hit.length }
      },
      update: async ({ where: w, data }: Row) => Object.assign(job.get(w.id)!, data),
    },
    jobMatch: {
      upsert: async ({ where: w, create, update }: Row) => {
        const k = `${w.resumeId_jobId.resumeId}|${w.resumeId_jobId.jobId}`
        matches.set(k, matches.has(k) ? { ...matches.get(k), ...update } : { savedAt: null, dismissedAt: null, applicationId: null, ...create })
      },
      deleteMany: async ({ where: w }: Row) => {
        let count = 0
        for (const [k, m] of matches) {
          if (!where(m, w)) continue
          matches.delete(k)
          count++
        }
        return { count }
      },
    },
    feedPrefs: { upsert: async ({ where: w, create, update }: Row) => prefs.set(w.resumeId, { ...(prefs.get(w.resumeId) ?? create), ...update }) },
  }
  return { db: db as never, job, matches, prefs }
}

