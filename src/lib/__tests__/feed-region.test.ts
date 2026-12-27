import { describe, expect, it } from 'vitest'
import { abroadFit, COUNTRY_CODES, countryName, locationTerms, openTo, openToPerson, personCountry } from '@/lib/feed/region'
import { levelAdjust, skillTerms, usState, wantsEntry } from '@/lib/feed/prefilter'

describe('personCountry', () => {
  it('reads where real resumes say they are', () => {
    expect(personCountry('VIA GARIGLIANO 28, 30173, MESTRE (VE), ITALIA')).toBe('it')
    expect(personCountry('Mumbai, Maharashtra')).toBe('in')
    expect(personCountry('Nigeria')).toBe('ng')
    expect(personCountry('London')).toBe('gb')
  })
  it('knows places that used to read as unknown (and so got US jobs)', () => {
    expect(personCountry('Dhaka, Bangladesh')).toBe('bd')
    expect(personCountry('Kathmandu')).toBe('np')
    expect(personCountry('Kampala, Uganda')).toBe('ug')
    expect(personCountry('Lima, Peru')).toBe('pe')
    expect(personCountry('San Jose, Costa Rica')).toBe('cr')
    expect(personCountry('Jordan, MN')).toBe('us')
  })
  it('reads regional remote wording', () => {
    expect(openTo('Remote - Africa').regions).toContain('emea')
    expect(openTo('Remote - Middle East').regions).toContain('emea')
    expect(openTo('Remote - Nordics').regions).toContain('europe')
    expect(openTo('Remote - ANZ').regions).toContain('apac')
  })
  it('keeps US places in the US', () => {
    expect(personCountry('Saint Paul, MN')).toBe('us')
    expect(personCountry('Paris, TX')).toBe('us')
    expect(personCountry('Albuquerque, New Mexico')).toBe('us')
    expect(personCountry('Austin, Texas')).toBe('us')
    expect(personCountry('')).toBeNull()
  })
  it('names countries for messages', () => {
    expect(countryName('it')).toBe('Italy')
    expect(countryName('gb')).toBe('United Kingdom')
  })
})

describe('abroadFit', () => {
  const remote = (location: string, c: string) => abroadFit({ location, remote: true }, c, 'both')
  it('is sure when the job names their country, region or the world', () => {
    expect(remote('Remote - European Union', 'it')).toBe('sure')
    expect(remote('Remote - EMEA', 'ng')).toBe('sure')
    expect(remote('Remote - India', 'in')).toBe('sure')
    expect(remote('Remote, Global', 'in')).toBe('sure')
  })
  it('leaves out jobs only open to somewhere else', () => {
    expect(remote('Remote - US', 'it')).toBeNull()
    expect(remote('San Francisco, Remote', 'in')).toBeNull()
    expect(remote('Remote in US, Remote in Canada', 'it')).toBeNull()
    expect(remote('Remote - European Union', 'in')).toBeNull()
    expect(remote('Spain - Barcelona, Remote', 'it')).toBeNull()
  })
  it('keeps a bare Remote as a maybe', () => {
    expect(remote('Remote', 'it')).toBe('maybe')
    expect(openTo('Distributed').countries).toEqual([])
  })
  it('counts on-site jobs only in their own country, and not for remote-only', () => {
    expect(abroadFit({ location: 'Milan, Italy', remote: false }, 'it', 'both')).toBe('sure')
    expect(abroadFit({ location: 'Milan, Italy', remote: false }, 'it', 'remote')).toBeNull()
    expect(abroadFit({ location: 'Berlin, Germany', remote: false }, 'it', 'near')).toBeNull()
  })
})

describe('Anywhere in <country>', () => {
  it('means that country, not the world', () => {
    expect(abroadFit({ location: 'Anywhere in Belgium, Remote', remote: true }, 'pk', 'both')).toBeNull()
    expect(abroadFit({ location: 'Anywhere in Belgium, Remote', remote: true }, 'be', 'both')).toBe('sure')
    expect(openTo('Anywhere in the world').global).toBe(true)
    expect(openTo('Remote, Anywhere').global).toBe(true)
  })
})

describe('skillTerms', () => {
  it('keeps plain skills as they are', () => {
    expect(skillTerms('Python')).toEqual(['Python'])
    expect(skillTerms('HTML/CSS')).toEqual(['HTML/CSS'])
    expect(skillTerms('Large Language Models (LLMs)')).toEqual(['Large Language Models (LLMs)'])
  })
  it('splits skill sentences into terms a job post can contain', () => {
    expect(skillTerms('Backend Development: Expertise in NestJS, Node.js, TypeScript, and scalable microservice architectures.')).toEqual(['NestJS', 'Node.js', 'TypeScript', 'scalable microservice architectures'])
    expect(skillTerms('Database: MySQL, InterBase, Firebird, PostgreSQL, Oracle.')).toEqual(['MySQL', 'InterBase', 'Firebird', 'PostgreSQL', 'Oracle'])
    expect(skillTerms('Mobile Development: React Native apps with seamless functionality across platforms.')).toEqual(['React Native'])
    expect(skillTerms('Excellent knowledge of PHP, MySQL')).toEqual(['PHP', 'MySQL'])
  })
})

describe('levelAdjust', () => {
  it('lifts internships for students and sinks senior roles for early careers', () => {
    expect(wantsEntry(['Python Developer Intern'], 4)).toBe(true)
    expect(wantsEntry(['Software Developer'], 1)).toBe(true)
    expect(levelAdjust('Software Engineer Intern 2027', 0, true)).toBeGreaterThan(0)
    expect(levelAdjust('Senior Software Engineer', 0, true)).toBeLessThan(levelAdjust('Senior Software Engineer', 3, false))
    expect(levelAdjust('Staff Software Engineer', 2, false)).toBeLessThan(0)
    expect(levelAdjust('Staff Software Engineer', 10, false)).toBe(0)
    expect(levelAdjust('Junior Developer', 6, false)).toBeLessThan(0)
    expect(levelAdjust('Software Engineer', 2, false)).toBe(0)
  })
})

describe('US places that share a name with foreign cities', () => {
  it('are not tagged as the foreign country', () => {
    for (const loc of ['Vienna, VA', 'Naples, FL', 'Dublin, OH', 'Athens, GA', 'Paris, TX', 'Dublin, CA 94568', 'Naples, FL, USA']) {
      expect(openTo(loc).countries, loc).toEqual([])
      expect(openTo(loc).us, loc).toBe(true)
    }
  })
  it('still names the real ones, per place', () => {
    expect(openTo('Dublin, Ireland').countries).toEqual(['ie'])
    expect(openTo('Vienna, Austria').countries).toEqual(['at'])
    expect(openTo('Toronto, ON; Austin, TX').countries).toEqual(['ca'])
  })
  it('does not read Tbilisi, Georgia as the US state', () => {
    expect(usState('Tbilisi, Georgia')).toBeNull()
    expect(usState('Atlanta, Georgia')).toBe('GA')
  })
  it('an Italian job is not sure for a US on-site Naples job', () => {
    expect(abroadFit({ location: 'Naples, FL', remote: false }, 'it', 'both')).toBeNull()
  })
})

describe('ISO country suffixes that look like US states', () => {
  it('reads Munich, DE and Toronto, CA as abroad', () => {
    for (const loc of ['Munich, DE', 'Delhi, IN', 'Bengaluru, IN', 'Tel Aviv, IL', 'Toronto, CA']) expect(usState(loc), loc).toBeNull()
  })
  it('keeps the real US ones', () => {
    for (const [loc, st] of [['Warsaw, IN', 'IN'], ['Paris, IL', 'IL'], ['Bear, DE', 'DE'], ['Albany, CA', 'CA']]) expect(usState(loc), loc).toBe(st)
  })
})

describe('locationTerms', () => {
  it('covers every location openToPerson says yes to', () => {
    const places = [
      'Remote - Worldwide', 'Anywhere', 'Global', 'International', 'Any location', 'EMEA', 'Africa', 'Middle East', 'MENA', 'GCC',
      'Europe', 'Remote, EU', 'European Union', 'CET', 'Nordics', 'Nordic', 'DACH', 'APAC', 'APJ', 'Asia-Pacific', 'Asia Pacific', 'Asia', 'ANZ',
      'ASEAN', 'Southeast Asia', 'LATAM', 'Latin America', 'South America', 'AMER', 'Americas', 'North America',
      'Lagos, Nigeria', 'München', 'São Paulo', 'Bengaluru, Karnataka', 'London, UK', 'Toronto, ON',
    ]
    for (const code of COUNTRY_CODES) {
      const terms = locationTerms(code)
      for (const place of places) {
        if (openToPerson(openTo(place), code)) expect(terms.some((t) => place.toLowerCase().includes(t)), `${code}: ${place}`).toBe(true)
      }
    }
  })
})
