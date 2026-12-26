// Keyword coverage matching: plurals, slash families and either-or terms count.
import { describe, expect, it } from 'vitest'
import { dedupeKeywords, keywordCoverage, keywordWeight, root, stem } from '@/lib/keyword-coverage'

describe('keywordCoverage', () => {
  const text = 'Skills: ERC-20/721/1155, Permit2. Wrote knowledge bases and reproducible bug reports. Used curl daily.'

  it('counts plurals, slash families and either-or terms', () => {
    const c = keywordCoverage(['Knowledge base', 'ERC-721', 'ERC-1155', 'Bug report', 'Postman / curl'], text)
    expect(c.missing).toEqual([])
    expect(c.score).toBe(100)
  })

  it('still misses what is not there, and keeps whole-term matching', () => {
    const c = keywordCoverage(['ERC-4626', 'Python', 'Perm', 'Java'], `${text} JavaScript`)
    expect(c.present).toEqual([])
    expect(c.score).toBe(0)
  })
})

// The Trane run (Nov 1): these were all shown as "not in your resume".
describe('keywordCoverage word forms and implications', () => {
  const resume = `Full-stack engineer who designs and ships production web and mobile applications end to end in
TypeScript: React and Next.js frontends, React Native mobile, Node.js and PostgreSQL backends, and AI pipelines.
Verifies work through tests, deployments, and monitoring. Owns the code-review layer. Shipped with GitHub Actions on AWS.`

  it('reads hyphenated, joined and split compounds the same', () => {
    const c = keywordCoverage(['Front-End', 'Back-End', 'Frontend', 'front end', 'Full Stack', 'Code Review'], resume)
    expect(c.missing).toEqual([])
  })

  it('reads word endings: tests shows Testing and Unit Testing only when "unit" is there', () => {
    expect(keywordCoverage(['Testing'], resume).missing).toEqual([])
    expect(keywordCoverage(['Unit Testing'], resume).missing).toEqual(['Unit Testing'])
    expect(keywordCoverage(['Unit Testing'], 'Wrote unit tests for every route.').missing).toEqual([])
    expect(keywordCoverage(['Debugging'], 'Debugged flaky payments.').missing).toEqual([])
  })

  it('reads "web and mobile applications" as Web Applications and Mobile Applications', () => {
    expect(keywordCoverage(['Web Applications', 'Mobile Applications'], resume).missing).toEqual([])
    expect(keywordCoverage(['Web Applications'], 'web servers and mobile games').missing).toEqual(['Web Applications'])
  })

  it('counts honest implications only', () => {
    const c = keywordCoverage(['SQL', 'Relational Databases', 'Databases', 'JavaScript', 'Cloud', 'CI/CD'], resume)
    expect(c.missing).toEqual([])
    const none = keywordCoverage(['SQL', 'NoSQL', 'JavaScript', 'Cloud', 'CI/CD'], 'Python and Excel on a laptop.')
    expect(none.present).toEqual([])
  })

  it('keeps whole-word matching for short and unrelated terms', () => {
    const c = keywordCoverage(['React', 'Java', 'REST APIs', 'Software Architecture', 'Agile'], 'Reactive JavaScript work on architecture.')
    expect(c.present).toEqual([])
  })
})

describe('stem', () => {
  it('normalizes common endings and leaves short words', () => {
    expect(['test', 'tests', 'testing', 'tested'].map(stem)).toEqual(['test', 'test', 'test', 'test'])
    expect(['databases', 'technologies', 'processes', 'apis', 'api', 'go'].map(stem)).toEqual(['database', 'technology', 'process', 'api', 'api', 'go'])
    expect(stem('running')).toBe('run')
  })
})

describe('REST naming', () => {
  it('reads RESTful and REST APIs as the same skill', () => {
    expect(keywordCoverage(['RESTful', 'RESTful APIs'], 'Built REST APIs for partners.').missing).toEqual([])
    expect(keywordCoverage(['REST APIs'], 'Designed RESTful APIs.').missing).toEqual([])
    expect(keywordCoverage(['RESTful'], 'Rested on weekends.').missing).toEqual(['RESTful'])
  })
})

describe('weighted score', () => {
  it('counts the first keyword double the last', () => {
    expect([0, 1, 2].map((i) => keywordWeight(i, 3))).toEqual([1, 0.75, 0.5])
    expect(keywordCoverage(['TypeScript', 'Kubernetes'], 'TypeScript').score).toBe(67)
    expect(keywordCoverage(['Kubernetes', 'TypeScript'], 'TypeScript').score).toBe(33)
    expect(keywordCoverage(['TypeScript'], 'TypeScript').score).toBe(100)
  })
})

describe('other words for career changers', () => {
  const restaurant = [
    'Ran weekly inventory and ordering with 5 food and beverage vendors',
    'Reconciled nightly cash and processed vendor invoices',
    'Scheduled shifts for 15 staff using 7shifts',
    'Wrote the training manual used to onboard new servers and hosts',
    'Managed a staff of 28 across front and back of house',
  ].join('\n')

  it('shares a root across word forms', () => {
    expect(root('management')).toBe(root('managed'))
    expect(root('processing')).toBe(root('processed'))
    expect(root('coordination')).toBe(root('coordinated'))
    expect(root('documentation')).toBe(root('documented'))
    expect(root('scheduling')).toBe(root('schedules'))
    expect(root('communication')).not.toBe(root('community'))
    expect(root('nation').length).toBeGreaterThanOrEqual(4)
  })

  it('finds the same words in another order or form, in one line', () => {
    const c = keywordCoverage(['Invoice Processing', 'Staff Scheduling', 'Staff Management'], restaurant)
    expect(c.related).toEqual(['Invoice Processing', 'Staff Scheduling', 'Staff Management'])
  })

  it('reads "ran X" as X management', () => {
    expect(keywordCoverage(['Inventory Management'], restaurant).related).toEqual(['Inventory Management'])
    expect(keywordCoverage(['Vendor Coordination'], 'Coordinated repairs with HVAC vendors').related).toEqual(['Vendor Coordination'])
  })

  it('does not join words from different lines or far apart', () => {
    expect(keywordCoverage(['Budget Management'], 'Managed a staff of 28\nTracked the budget').missing).toEqual(['Budget Management'])
    expect(keywordCoverage(['Data Processing'], 'Processed vendor invoices every week for the owners and wrote data reports').missing).toEqual(['Data Processing'])
    expect(keywordCoverage(['Project Management'], 'Managed a staff of 28. Shipped a project').missing).toEqual(['Project Management'])
  })

  it('keeps meaning-only matches missing: those need the person to say so', () => {
    const c = keywordCoverage(['Customer Service', 'Property Management', 'Work Orders'], restaurant)
    expect(c.missing).toEqual(['Customer Service', 'Property Management', 'Work Orders'])
  })

  it('leaves exact words as present', () => {
    expect(keywordCoverage(['vendors'], restaurant).present).toEqual(['vendors'])
  })

  it('reads generic job-post words as filler, irregular verbs, and Microsoft Office as its programs', () => {
    const admin = 'Administrative Assistant\nWrote the new-hire guide for the front desk\nMicrosoft Office, Dentrix'
    const c = keywordCoverage(['administrative experience', 'writing', 'Word', 'Excel', 'PowerPoint', 'Concur', 'experience'], admin)
    expect(c.related).toEqual(['administrative experience', 'writing', 'Word', 'Excel', 'PowerPoint'])
    expect(c.missing).toEqual(['Concur', 'experience'])
    expect(root('taught')).toBe(root('teaching'))
  })

  it('never reads an end date as a skill', () => {
    expect(keywordCoverage(['presentations'], 'Administrative Assistant\nMidway Family Dental\n2017-02\npresent').missing).toEqual(['presentations'])
    expect(keywordCoverage(['presentations'], 'Gave monthly presentations to the board').present).toEqual(['presentations'])
  })

  it('reads the person as the work: a manager shows management, a coordinator coordination', () => {
    expect(root('manager')).toBe(root('management'))
    expect(root('coordinators')).toBe(root('coordination'))
    expect(root('supervisor')).toBe(root('supervision'))
    expect(root('administrator')).toBe(root('administration'))
    expect(root('developer')).toBe(root('development'))
    expect(root('trainer')).toBe(root('training'))
    const gm = 'Restaurant general manager with 6 years of experience running high-volume dining rooms'
    expect(keywordCoverage(['restaurant management', 'retail management'], gm)).toMatchObject({ related: ['restaurant management'], missing: ['retail management'] })
    expect(keywordCoverage(['Logistics Coordination'], 'Logistics Coordinator, Ryder').related).toEqual(['Logistics Coordination'])
  })

  it('counts honest non-tech implications: ServSafe, guest complaints, scheduling apps', () => {
    const c = keywordCoverage(['food safety', 'customer service', 'scheduling software', 'property management'], `${restaurant}
Resolved guest complaints and escalations
ServSafe Manager`)
    expect(c.related).toEqual(['food safety', 'customer service', 'scheduling software'])
    expect(c.missing).toEqual(['property management'])
    // Not from look-alikes: "guest" alone, or a customer list, isn't customer service.
    expect(keywordCoverage(['customer service'], 'Hosted guest speakers\nBuilt a customer list in Excel').missing).toEqual(['customer service'])
  })

  it('does not read a field from a look-alike word', () => {
    expect(keywordCoverage(['Accounting', 'Marketing'], 'Grew key account revenue 20%\nLed the go-to-market plan').missing).toEqual(['Accounting', 'Marketing'])
    expect(keywordCoverage(['Accounting'], 'Accounting Clerk').present).toEqual(['Accounting'])
  })
})

// Dec 18 dogfood run: a free fit check found 0 "in other words" fits for these.
describe('keywordCoverage named synonyms', () => {
  const resume = 'Built agent workflows with tool use and a suite of evals for an LLM app. Retrieval-augmented generation over Postgres, shipped on Amazon Web Services.'
  it('reads the same thing under another name', () => {
    const c = keywordCoverage(['tool calling', 'agentic workflows', 'eval frameworks', 'large language models', 'RAG', 'PostgreSQL', 'AWS'], resume)
    expect(c.missing).toEqual([])
    expect(c.related).toEqual(expect.arrayContaining(['tool calling', 'agentic workflows', 'eval frameworks']))
  })
  it('works the other way round and stays honest', () => {
    const c = keywordCoverage(['tool use', 'evaluation frameworks', 'Kubernetes', 'agents'], 'Wrote tool calling code and evals. Real estate listings asked for it.')
    expect(c.related).toEqual(expect.arrayContaining(['tool use', 'evaluation frameworks']))
    expect(c.missing).toEqual(expect.arrayContaining(['Kubernetes', 'agents']))
  })
})

// Audit Dec 18: short synonyms matched unit text, so "$20/hr" showed Human Resources.
describe('short synonyms need the standalone capitals', () => {
  const related = (resume: string, kw: string) => keywordCoverage([kw], resume)

  it('does not read hourly rates, shifts or volumes as HR, ML', () => {
    expect(related('Barista earning $20/hr, 12-hr shifts, poured 500 ml cups', 'Human Resources').present).toEqual([])
    expect(related('Barista earning $20/hr, 12-hr shifts, poured 500 ml cups', 'Human Resources').related).toEqual([])
    expect(related('Lab tech, measured 500ml and 500 ml samples', 'Machine Learning').related).toEqual([])
    expect(related('Worked 8 hr days', 'Human Resources').related).toEqual([])
  })

  it('still counts the abbreviation written as itself', () => {
    expect(related('Led HR onboarding for new hires', 'Human Resources').related).toEqual(['Human Resources'])
    expect(related('Registered nurse (RN) on a med-surg floor', 'RN').related.length + related('Registered nurse (RN) on a med-surg floor', 'RN').present.length).toBe(1)
    expect(related('Built ML models for ranking', 'Machine Learning').related).toEqual(['Machine Learning'])
  })
})

// Dec 26 review of real tailor runs: real resumes were scored missing for these.
describe('job-post spellings of tools and plain-words equivalents', () => {
  const read = (resume: string, kw: string) => keywordCoverage([kw], resume)

  it('reads Nest JS as NestJS and does not break plurals', () => {
    expect(read('Built a NestJS backend', 'Nest JS').related).toEqual(['Nest JS'])
    expect(read('Built a Nest.js backend', 'NestJS').present.length + read('Built a Nest.js backend', 'NestJS').related.length).toBe(1)
    expect(read('Wrote unit tests', 'unit testing').related).toEqual(['unit testing'])
  })

  it('reads named frameworks as the kind of framework', () => {
    expect(read('Frontend work in React and Vue', 'frontend frameworks').related).toEqual(['frontend frameworks'])
    expect(read('Built APIs with Django', 'backend frameworks').related).toEqual(['backend frameworks'])
    expect(read('Wrote SQL reports', 'frontend frameworks').missing).toEqual(['frontend frameworks'])
  })

  it('reads backend and frontend work as full stack, and full-cycle as SDLC', () => {
    expect(read('Developed client applications across backend and frontend', 'full stack').related).toEqual(['full stack'])
    expect(read('Conducted full-cycle development including debugging and testing', 'software development life cycle').related).toEqual(['software development life cycle'])
    expect(read('Wrote backend services only', 'full stack').missing).toEqual(['full stack'])
  })
})

describe('dedupeKeywords', () => {
  it('keeps the first of near-identical keywords only', () => {
    expect(dedupeKeywords(['AI tools', 'React', 'AI-assisted tools', 'Front-End', 'frontend'])).toEqual(['AI tools', 'React', 'Front-End'])
  })
  it('keeps different things apart', () => {
    expect(dedupeKeywords(['SQL', 'NoSQL', 'Java', 'JavaScript'])).toEqual(['SQL', 'NoSQL', 'Java', 'JavaScript'])
  })
})
