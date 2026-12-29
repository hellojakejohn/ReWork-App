import { describe, expect, it } from 'vitest'
import { cleanAlternates, extractJobKeywordTerms, keywordTermsFromOutput } from '@/lib/skill-check'
import { creditedScore, publicFit } from '@/lib/public-fit'

// A recorded-shape model answer for a nurse manager post.
const RECORDED = {
  keywords: [
    { term: 'people management', alternates: ['supervised staff', 'management', 'led a team of RNs', '<b>x</b>'] },
    { term: 'medication management', alternates: ['medication administration', 'med pass'] },
    { term: 'care plans', alternates: ['plan of care', 'care planning'] },
    { term: 'RN license', alternates: ['registered nurse license', 'RN'] },
    { term: 'telehealth', alternates: ['care plans', 'telemedicine', 'video visits'] },
  ],
}

function fakeClient(payload: unknown) {
  return {
    beta: {
      messages: {
        create: async () => ({
          model: 'claude-sonnet-5-5',
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: JSON.stringify(payload) }],
          usage: { input_tokens: 900, output_tokens: 220 },
        }),
      },
    },
  }
}

describe('alternates from the job post call', () => {
  it('parses the recorded answer and keeps only honest alternates', async () => {
    const out = await extractJobKeywordTerms({ title: '', company: '', description: 'x' }, { client: fakeClient(RECORDED) as never })
    expect(out.keywords).toEqual(['people management', 'medication management', 'care plans', 'RN license', 'telehealth'])
    // "management" is broader (a word of the keyword); markup is dropped; the long phrase is over three words.
    expect(out.alternates['people management']).toEqual(['supervised staff'])
    expect(out.alternates['medication management']).toEqual(['medication administration', 'med pass'])
    // "RN" alone is a word of the keyword (broader), so it goes; "care plans" belongs to another keyword so telehealth can't borrow it.
    expect(out.alternates['RN license']).toEqual(['registered nurse license'])
    expect(out.alternates.telehealth).toEqual(['telemedicine', 'video visits'])
  })

  it('drops broad, generic, same-as-keyword and non-array alternates', () => {
    expect(cleanAlternates('SQL', ['sql', 'SQL ', 'data', 'database'])).toEqual(['database'])
    expect(cleanAlternates('project management', ['management', 'project', 'program delivery'])).toEqual(['program delivery'])
    expect(cleanAlternates('SQL', 'PostgreSQL')).toEqual([])
    expect(cleanAlternates('SEO', ['ab', 'Search optimization', 'sem'])).toEqual(['Search optimization'])
    expect(cleanAlternates('x', ['a', 'b', 'c', 'd', 'e', 'f'].map((l) => `${l}${l}${l}tool`)).length).toBe(4)
  })

  it('survives a malformed answer', () => {
    expect(keywordTermsFromOutput({ keywords: [{ term: 'React' }, {}, { term: 'Node.js', alternates: 7 as never }] })).toEqual({ keywords: ['React', 'Node.js'], alternates: {} })
    expect(keywordTermsFromOutput({} as never)).toEqual({ keywords: [], alternates: {} })
  })
})

describe('scoring with alternates', () => {
  const resume = 'Charge Nurse, 28-bed unit. Supervised staff of 14 RNs and CNAs. Medication administration, wound care, patient education. Active RN license.'
  const kws = ['people management', 'medication management', 'care plans', 'RN license', 'telehealth']
  const alts = { 'people management': ['supervised staff'], 'medication management': ['medication administration'], telehealth: ['telemedicine'] }

  it('moves an alternate hit to "in other words" and never to the job\'s own words', () => {
    const base = publicFit(kws, resume)
    const withAlts = publicFit(kws, resume, { alternates: alts, relatedCredit: 0.5 })
    expect(withAlts.present).toEqual(base.present)
    expect(withAlts.related).toEqual(expect.arrayContaining(['people management', 'medication management']))
    // Medication administration is already caught by the local synonym table, so only the new hit is credited to an alternate.
    expect(withAlts.via).toEqual({ 'people management': 'supervised staff' })
    expect(withAlts.missing).toEqual(expect.arrayContaining(['care plans', 'telehealth']))
    expect(withAlts.score).toBeGreaterThan(base.score)
    expect(withAlts.score).toBeLessThan(80)
  })

  it('does not credit an alternate the resume lacks, or a bare word inside another word', () => {
    const fit = publicFit(['telehealth', 'SQL'], 'Ran telephone triage. Used a database daily.', { alternates: { telehealth: ['telemedicine'], SQL: ['data'] }, relatedCredit: 1 })
    expect(fit.related).toEqual([])
    expect(fit.score).toBe(0)
  })

  it('scores credit as a share of the same weights', () => {
    expect(creditedScore(['a', 'b'], ['a'], ['b'], 0.5)).toBe(Math.round(((1 + 0.5 * 0.5) / 1.5) * 100))
    expect(creditedScore(['a', 'b'], ['a'], ['b'], 0)).toBe(publicFit(['a', 'b'], 'a').score)
    expect(creditedScore([], [], [], 0.5)).toBe(0)
  })
})
