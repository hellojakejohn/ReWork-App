import { describe, expect, it } from 'vitest'
import { pickNextMatch } from '@/components/flow/next-match'
import type { FeedMatchDTO } from '@/components/flow/api'

const m = (id: string, title: string, company: string, applicationId: string | null = null) =>
  ({ id, jobId: id, score: 50, present: [], related: [], missing: [], reach: 50, keywordScore: 20, keywordReach: 25, savedAt: null, applicationId, isNew: false, job: { title, company, location: '', remote: true, payLabel: null, postedAt: null, url: 'u', via: null } }) as FeedMatchDTO

describe('pickNextMatch', () => {
  it('skips the job just tailored and ones already tailored', () => {
    const list = [m('a', 'Data Analyst', 'Acme'), m('b', 'BI Analyst', 'Beta', 'app1'), m('c', 'Ops Analyst', 'Gamma')]
    expect(pickNextMatch(list, { title: ' data analyst', company: 'ACME' })?.id).toBe('c')
  })
  it('null when nothing is left', () => {
    expect(pickNextMatch([m('a', 'X', 'Y', 'app')], { title: 'Z', company: 'Q' })).toBeNull()
  })
})
