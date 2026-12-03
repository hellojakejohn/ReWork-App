import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { INDEXNOW_KEY, buildIndexNowPayload, indexNowEnabled, urlsForToday } from '@/lib/indexnow'

describe('indexnow', () => {
  it('serves the key file at the site root', () => {
    expect(readFileSync(join(process.cwd(), 'public', `${INDEXNOW_KEY}.txt`), 'utf8').trim()).toBe(INDEXNOW_KEY)
  })

  it('keeps only our own host, deduped', () => {
    const p = buildIndexNowPayload(
      ['https://rework.careers/', 'https://rework.careers/', 'https://evil.example/x', 'not a url', 'https://rework.careers/jobs'],
      'https://rework.careers',
    )
    expect(p.host).toBe('rework.careers')
    expect(p.keyLocation).toBe(`https://rework.careers/${INDEXNOW_KEY}.txt`)
    expect(p.urlList).toEqual(['https://rework.careers/', 'https://rework.careers/jobs'])
  })

  it('sends daily pages every day and everything on Mondays', () => {
    const entries = [
      { url: 'a', changeFrequency: 'daily' },
      { url: 'b', changeFrequency: 'weekly' },
      { url: 'c', changeFrequency: 'yearly' },
    ]
    expect(urlsForToday(entries, new Date('2026-12-03T12:00:00Z'))).toEqual(['a']) // Thursday
    expect(urlsForToday(entries, new Date('2026-12-07T12:00:00Z'))).toEqual(['a', 'b', 'c']) // Monday
  })

  it('only pings from production, with an off switch', () => {
    expect(indexNowEnabled({ VERCEL_ENV: 'production' })).toBe(true)
    expect(indexNowEnabled({ VERCEL_ENV: 'production', INDEXNOW: 'off' })).toBe(false)
    expect(indexNowEnabled({ VERCEL_ENV: 'preview' })).toBe(false)
    expect(indexNowEnabled({})).toBe(false)
  })
})
