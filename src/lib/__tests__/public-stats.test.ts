import { describe, expect, it } from 'vitest'
import { pickTicker, tickerCase, tickerTitle } from '@/lib/feed/public-stats'

describe('tickerTitle', () => {
  it('trims locations, parentheses and req numbers', () => {
    expect(tickerTitle('Delivery Driver (Part Time) - Store #4521, Austin TX')).toBe('Delivery Driver')
    expect(tickerTitle('Line Cook | Downtown')).toBe('Line Cook')
  })
  it('drops placeholders and long titles', () => {
    expect(tickerTitle('Internal')).toBeNull()
    expect(tickerTitle('General Application')).toBeNull()
    expect(tickerTitle('Join our Talent Community')).toBeNull()
    expect(tickerTitle('x'.repeat(60))).toBeNull()
    expect(tickerTitle('Bartender')).toBe('Bartender')
  })
})

describe('pickTicker', () => {
  it('keeps one job per employer and stops at the limit', () => {
    const rows = [
      { title: 'Cashier', company: 'Target' },
      { title: 'Stocker', company: 'target' },
      { title: 'Internal', company: 'Acme' },
      { title: 'Nurse', company: 'Mayo' },
      { title: 'Driver', company: "Domino's" },
    ]
    expect(pickTicker(rows, 2)).toEqual([
      { title: 'Cashier', company: 'Target' },
      { title: 'Nurse', company: 'Mayo' },
    ])
  })
})

describe('ticker curation', () => {
  it('title-cases ALL CAPS and leaves mixed case alone', () => {
    expect(tickerCase('DIRECTOR OF COLLECTIONS')).toBe('Director of Collections')
    expect(tickerCase('Line Cook')).toBe('Line Cook')
    expect(tickerCase('QA Engineer')).toBe('QA Engineer')
  })
  it('skips public-sector employers', () => {
    const rows = [
      { title: 'Firefighter', company: 'Washington Headquarters Services' },
      { title: 'Magistrate Judge', company: 'District of Columbia Courts' },
      { title: 'Materials Handler', company: 'Bureau of Prisons/Federal Prison System' },
      { title: 'Biologist', company: 'U.S. Fish and Wildlife Service' },
      { title: 'Line Cook', company: 'Sweetgreen' },
      { title: 'Scientist', company: 'Agricultural Research Service' },
      { title: 'Examiner', company: 'Patent and Trademark Office' },
      { title: 'Analyst', company: 'NASA' },
    ]
    expect(pickTicker(rows, 5).map((j) => j.company)).toContain('Sweetgreen')
    expect(pickTicker(rows, 5).map((j) => j.company)).not.toContain('District of Columbia Courts')
    expect(pickTicker(rows, 5).map((j) => j.company)).not.toContain('U.S. Fish and Wildlife Service')
    expect(pickTicker(rows, 5).map((j) => j.company)).toEqual(['Sweetgreen'])
  })
})
