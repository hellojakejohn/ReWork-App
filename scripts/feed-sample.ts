// The local feed spike only needs what the prefilter and deduper read.
import { z } from 'zod'
import { dedupeJobs, type FeedJob } from '@/lib/feed/boards'

export type RankJob = Pick<FeedJob, 'key' | 'title' | 'company' | 'location' | 'description'>

const page = z.object({
  sample: z.object({ size: z.number().int().nonnegative() }),
  next_cursor: z.string().min(1).nullable(),
  jobs: z.array(z.unknown()),
})
const posting = z.object({
  id: z.number().int().positive(),
  country: z.literal('US'),
  title: z.string().trim().min(1),
  organization: z.string().trim().min(1),
  description_text: z.string().trim().min(1),
  remote: z.boolean().nullish(),
  locations: z.array(z.object({ label: z.string().nullish() })).nullish(),
})

/** One daily sample, at most five pages. Never fall back to the account API. */
export async function sampleJobs(request = fetch) {
  const url = new URL('https://api.thejobsapi.com/v1/demo/jobs?limit=100')
  const jobs = new Map<number, RankJob>()
  const seen = new Set<string>()
  for (let n = 0; n < 5; n++) {
    const res = await request(url.href, { redirect: 'error', signal: AbortSignal.timeout(15_000) })
    if (!res.ok) throw new Error(`Sample request failed (HTTP ${res.status})`)
    const data = page.parse(await res.json())
    for (const row of data.jobs) {
      const parsed = posting.safeParse(row)
      if (!parsed.success) continue
      const job = parsed.data
      const labels = job.locations?.map((l) => l.label).filter(Boolean).join('; ') || 'US'
      jobs.set(job.id, {
        key: `thejobsapi:sample:${job.id}`,
        title: job.title,
        company: job.organization,
        location: job.remote ? `Remote, ${labels}` : labels,
        description: job.description_text,
      })
    }
    const cursor = data.next_cursor
    if (!cursor) return { size: data.sample.size, jobs: dedupeJobs([...jobs.values()]) }
    if (seen.has(cursor)) break
    seen.add(cursor)
    url.searchParams.set('cursor', cursor)
  }
  throw new Error('Incomplete sample. Try again after the next refresh.')
}
