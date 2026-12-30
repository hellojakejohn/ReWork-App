import { expect, it, vi } from 'vitest'
import { sampleJobs } from '../../../scripts/feed-sample'

const job = {
  id: 1, title: 'Cook', organization: 'Example', description_text: 'Prep work',
  country: 'US', locations: [{ label: 'Saint Paul, MN' }],
}
const page = (jobs: unknown[], cursor: string | null) =>
  Response.json({ sample: { size: 7 }, jobs, next_cursor: cursor })

it('follows a cursor after an empty page and deduplicates the anonymous US sample', async () => {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(page([], 'a+b'))
    .mockResolvedValueOnce(page([null, { ...job, country: 'CA' }, job, { ...job, id: 2 }], null))
  const result = await sampleJobs(request)
  expect(result.size).toBe(7)
  expect(result.jobs).toEqual([{
    key: 'thejobsapi:sample:1', title: 'Cook', company: 'Example', location: 'Saint Paul, MN', description: 'Prep work',
  }])
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    'https://api.thejobsapi.com/v1/demo/jobs?limit=100',
    'https://api.thejobsapi.com/v1/demo/jobs?limit=100&cursor=a%2Bb',
  ])
  for (const [, options] of request.mock.calls) {
    expect(options?.headers).toBeUndefined()
    expect(options?.redirect).toBe('error')
  }
})

it.each([429, 503])('stops on HTTP %i without retrying or ranking partial results', async (status) => {
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(page([job], 'next')).mockResolvedValueOnce(new Response(null, { status }))
  await expect(sampleJobs(request)).rejects.toThrow(`HTTP ${status}`)
  expect(request).toHaveBeenCalledTimes(2)
})

it('stops when the same cursor comes back', async () => {
  const request = vi.fn<typeof fetch>().mockImplementation(async () => page([job], 'same'))
  await expect(sampleJobs(request)).rejects.toThrow('Incomplete sample')
  expect(request).toHaveBeenCalledTimes(2)
})
