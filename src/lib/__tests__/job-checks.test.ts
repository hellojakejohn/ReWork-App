import { describe, expect, it } from 'vitest'
import { cleanJobTitle, ghostSignals, mentionsPay, otherCompanyNamed, postedDaysAgo, readPastedJob, sameCompany, scamSignals, matchAgeNote, stripReqNumber } from '@/lib/job-checks'

describe('cleanJobTitle', () => {
  it('drops a trailing company name', () => {
    expect(cleanJobTitle('Senior Product Designer - CoinMarketCap', 'CoinMarketCap')).toBe('Senior Product Designer')
    expect(cleanJobTitle('Backend Engineer | Acme, Inc.', 'Acme')).toBe('Backend Engineer')
    expect(cleanJobTitle('Designer at Acme', 'Acme')).toBe('Designer')
  })
  it('keeps titles that only look like it', () => {
    expect(cleanJobTitle('Engineer - Payments', 'Acme')).toBe('Engineer - Payments')
    expect(cleanJobTitle('Front-End Engineer', 'End')).toBe('Front-End Engineer')
    expect(cleanJobTitle('Designer - Acme', '')).toBe('Designer - Acme')
  })
})

describe('sameCompany', () => {
  it('ignores case and suffixes', () => {
    expect(sameCompany('TripQuest Inc.', 'tripquest')).toBe(true)
    expect(sameCompany('Coinglass', 'CoinMarketCap')).toBe(false)
  })
})

describe('otherCompanyNamed', () => {
  const ad = `About the Role
As a Senior Product Designer at Coinglass, you will own the end-to-end product experience for core Coinglass products.
Key Responsibilities
Lead end-to-end product design for Coinglass core products. Join Coinglass and shape how traders see the market.`

  it('finds the company a reposted ad names', () => {
    expect(otherCompanyNamed(ad, 'CoinMarketCap')).toBe('Coinglass')
  })
  it('stays quiet when the ad names the same company', () => {
    expect(otherCompanyNamed(ad, 'Coinglass')).toBeNull()
    expect(otherCompanyNamed(ad.replace(/Coinglass/g, 'CoinMarketCap'), 'CoinMarketCap')).toBeNull()
  })
  it('stays quiet on one passing mention or no company', () => {
    expect(otherCompanyNamed('You will partner with teams at Google on integrations. Responsibilities follow.', 'Acme')).toBeNull()
    expect(otherCompanyNamed(ad, '')).toBeNull()
  })
})

describe('scamSignals', () => {
  const ids = (text: string) => scamSignals(text).map((s) => s.id)

  it('flags the fake take-home test', () => {
    expect(ids('For the technical assessment, clone our repo from github.com/acme-labs/trade-bot and run npm install before the call.')).toEqual(['run_code'])
    expect(ids('Download the project files (.zip) and run it locally as your test task.')).toContain('run_code')
  })
  it('flags chat-app contact', () => {
    expect(ids('Interested? Contact our HR manager on Telegram @hr_jobs_desk to schedule your interview.')).toContain('chat_app')
    expect(ids('Apply here: https://t.me/acmehiring')).toContain('chat_app')
    expect(ids('WhatsApp +1 (555) 201-3344 for details.')).toContain('chat_app')
  })
  it('flags paying to start and check scams', () => {
    expect(ids('There is a refundable training fee of $49.')).toContain('pay_to_start')
    expect(ids('You will purchase your equipment from our approved vendor.')).toContain('pay_to_start')
    expect(ids('We will send you a check to buy supplies. Deposit the check and wire the rest.')).toContain('pay_to_start')
  })
  it('flags wallet and key requests', () => {
    expect(ids('To verify your identity, connect your wallet on our portal.')).toContain('wallet')
    expect(ids('Send 50 USDT to activate your account.')).toContain('wallet')
    expect(ids('Never share anything except your seed phrase with our support team.')).toContain('wallet')
  })
  it('flags asking for ID and bank details up front', () => {
    expect(ids('Please send a copy of your ID and your bank account details to get started.')).toContain('personal_info')
    expect(ids('Email your resume and SSN to apply.')).toContain('personal_info')
  })
  it('flags a personal email contact', () => {
    expect(ids('Send your resume to acme.careers2026@gmail.com.')).toEqual(['personal_email'])
  })

  it('leaves normal ads alone', () => {
    const swe = `We're hiring a Senior Backend Engineer.
- 5+ years with Go, Postgres and GitHub Actions
- You will own and run our deploy pipeline and maintain several repositories
- Interview process: recruiter call, a 60 minute live coding interview, then a team chat
We pay for training and conferences. There are no fees to apply.
Apply at careers.acme.com.`
    expect(ids(swe)).toEqual([])
    const crypto = `Join our wallet team as a Security Engineer. You'll design how users manage private keys and recovery phrases safely.
Experience with Ethereum and Solidity required. We build Telegram mini apps for 10M users.`
    expect(ids(crypto)).toEqual([])
    const ops = 'Coordinate vendor schedules, track invoices and support budget tracking. Excel or Google Sheets required.'
    expect(ids(ops)).toEqual([])
  })

  // Real sentences from Stripe, Reddit, Affirm, Flexport, Airbnb and Coinbase boards (feed spike, Nov 8).
  it('leaves real company job posts alone', () => {
    for (const line of [
      "You'll join the Product Accounting team to support payment processing cost accounting.",
      'Collaborate with ML engineers on performance tuning, including improving model training time, efficiency, and GPU training costs.',
      'Drive success metrics by running experiments that improve payment success and processing cost.',
      'Own solution design from pre-sale through onboarding, including time studies, equipment cost scoping, and total cost-to-serve estimates.',
      'Diagnose what is genuinely driving performance gaps, market, language, tier, partner, agent tenure, contact driver, policy or product and separate signal from noise.',
      'This team owns the infrastructure, experiences, and controls that power how millions of users send, receive, and move crypto on Coinbase.',
      'Peloton does NOT charge any application, processing, or training fee at any stage of the recruitment or hiring process.',
    ])
      expect(ids(line)).toEqual([])
  })
  it('still flags a priced fee and a send-to-unlock', () => {
    expect(ids('The training cost is $199, refunded after your first month.')).toContain('pay_to_start')
    expect(ids('Send USDT to activate your work account.')).toContain('wallet')
    expect(ids('Message our recruiter via WhatsApp to continue.')).toContain('chat_app')
  })

  it('quotes the sentence that matched, trimmed', () => {
    const [s] = scamSignals(`Great pay. ${'Very '.repeat(40)}long: send 10 USDT to start.`)
    expect(s.id).toBe('wallet')
    expect(s.quote.length).toBeLessThanOrEqual(160)
  })
})

describe('ghostSignals', () => {
  const now = new Date('2026-10-29T12:00:00Z')
  const plain = 'Build payment flows for merchants. You will own the checkout API and work with design. '.repeat(4)
  const paid = `${plain}\nThe base salary range is $140,000 - $170,000 per year.`
  const ids = (description: string, facts = {}) => ghostSignals(description, facts, now).map((s) => s.id)

  it('is quiet for a fresh ad with pay', () => {
    expect(ids(paid, { posted: '2026-10-20' })).toEqual([])
    expect(ids(paid, { posted: '3 days ago', applicants: '42 applicants' })).toEqual([])
  })
  it('flags an old or reposted ad', () => {
    expect(ids(paid, { posted: '2026-08-01' })).toEqual(['old'])
    expect(ghostSignals(paid, { posted: '2026-08-01' }, now)[0].label).toMatch(/^Posted about 3 months ago/)
    expect(ids(paid, { posted: 'Reposted 2 weeks ago' })).toEqual(['reposted'])
    expect(ids(paid, { posted: 'Reposted 1 month ago' })).toEqual(['old', 'reposted'])
    expect(ghostSignals(paid, { posted: 'Reposted 1 month ago' }, now)[0].label).toMatch(/^Posted 1 month ago\./)
    expect(ghostSignals(paid, { posted: '2026-09-20' }, now)[0].label).toMatch(/^Posted 39 days ago\./)
    expect(ghostSignals(paid, { posted: '30+ days ago' }, now)[0].label).toMatch(/^Posted 30\+ days ago/)
  })
  it('flags a closed posting', () => {
    expect(ids(paid, { closes: '2026-10-01' })).toEqual(['closed'])
    expect(ids(paid, { closes: '2026-12-01' })).toEqual([])
  })
  it('flags no pay, but not when a structured field has it or the text is short', () => {
    expect(ids(plain)).toEqual(['no_pay'])
    expect(ids(plain, { pay: true })).toEqual([])
    expect(ids('Barista wanted, mornings, downtown. Apply in person.')).toEqual([])
  })
  it('reads pay written many ways', () => {
    for (const pay of ['$22/hr', 'USD 90,000', '120k - 150k', '25.50 per hour', 'Salary: 65,000 a year', '£45,000', '90,000 EUR']) {
      expect(mentionsPay(`${plain} ${pay}`), pay).toBe(true)
    }
    expect(mentionsPay(`${plain} We offer a 401(k) match and 20 days off.`)).toBe(false)
  })
  it('flags agency and future-openings ads with what matched', () => {
    const agency = ghostSignals(`Our client, a fast-growing fintech, is hiring. ${paid}`, {}, now)
    expect(agency.map((s) => s.id)).toEqual(['agency'])
    expect(agency[0].label).toContain('"our client"')
    expect(ids(`We are hiring for our client in Denver. ${paid}`)).toEqual(['agency'])
    expect(ids(`Acme Staffing is recruiting on behalf of a client. ${paid}`)).toEqual(['agency'])
    expect(ids(`Join our talent community and be considered for future openings. ${paid}`)).toEqual(['pipeline'])
    expect(ids(`This role may not be immediately available; we are building our pipeline of exceptional talent. ${paid}`)).toEqual(['pipeline'])
  })
  it('ignores the same words in normal ads', () => {
    expect(ids(`Join our Client Platform team. We serve our clients well. ${paid}`)).toEqual([])
    expect(ids(`We work with the broadest talent pool possible. Build a pipeline of enterprise accounts. Own evergreen campaigns. ${paid}`)).toEqual([])
  })
  it('flags a big applicant pile', () => {
    expect(ids(paid, { applicants: 'Over 100 applicants' })).toEqual(['applicants'])
    expect(ids(paid, { applicants: '1,204 people clicked apply' })).toEqual(['applicants'])
  })
})

describe('postedDaysAgo', () => {
  const now = new Date('2026-10-29T12:00:00Z')
  it('reads dates and board phrases', () => {
    expect(postedDaysAgo('2026-10-19T08:00:00Z', now)).toEqual({ days: 10, plus: false })
    expect(postedDaysAgo('Posted 3 weeks ago', now)).toEqual({ days: 21, plus: false })
    expect(postedDaysAgo('an hour ago', now)).toEqual({ days: 0, plus: false })
    expect(postedDaysAgo('Just posted', now)).toEqual({ days: 0, plus: false })
    expect(postedDaysAgo('30+ days ago', now)).toEqual({ days: 30, plus: true })
    expect(postedDaysAgo('Saint Paul, MN', now)).toBeNull()
    expect(postedDaysAgo(undefined, now)).toBeNull()
  })
})

describe('readPastedJob: title / company / location top card', () => {
  const body = "We are hiring a coordinator to keep the team running smoothly. You will coordinate vendor schedules, manage work orders, track budgets and improve internal processes for our residents every day."
  it('takes the company from the line under the title', () => {
    const r = readPastedJob(`Operations Coordinator\nCedar & Pine Property Management\nSaint Paul, MN\n\n${body}`)
    expect(r).toMatchObject({ kind: 'post', title: 'Operations Coordinator', company: 'Cedar & Pine Property Management' })
  })
  it('does not call a place, an employment type, pay or a sentence a company', () => {
    for (const second of ['Saint Paul, MN', 'Remote', 'Full-time', '$22 per hour', 'We are looking for a coordinator.', 'Posted 3 days ago', 'about the role']) {
      const r = readPastedJob(`Operations Coordinator\n${second}\n\n${body}`)
      expect(r).toMatchObject({ kind: 'post', company: '' })
    }
  })
  it('reads the place line under the company', () => {
    const body2 = body
    expect(readPastedJob(`Operations Coordinator\nCedar & Pine Property Management\nSaint Paul, MN\n\n${body2}`)).toMatchObject({ location: 'Saint Paul, MN' })
    expect(readPastedJob(`Operations Coordinator\nCedar & Pine Property Management\nRemote\n\n${body2}`)).toMatchObject({ location: 'Remote' })
    expect(readPastedJob(`Operations Coordinator\nCedar & Pine Property Management\nFull-time\n\n${body2}`).kind === 'post' && (readPastedJob(`Operations Coordinator\nCedar & Pine Property Management\nFull-time\n\n${body2}`) as { location?: string }).location).toBeFalsy()
  })
  it('a labeled company still wins', () => {
    expect(readPastedJob(`Operations Coordinator\nSome Other Line\nCompany: Acme Corp\n\n${body}`)).toMatchObject({ company: 'Acme Corp' })
  })
})

describe('readPastedJob', () => {
  const body = 'You will schedule carriers, track shipments and keep customers updated every day. '.repeat(3)
  it('finds a lone link, or the one link in a short message', () => {
    expect(readPastedJob('  https://boards.greenhouse.io/acme/jobs/123  ')).toEqual({ kind: 'link', url: 'https://boards.greenhouse.io/acme/jobs/123' })
    expect(readPastedJob('check this one out https://jobs.lever.co/acme/abc.')).toEqual({ kind: 'link', url: 'https://jobs.lever.co/acme/abc' })
    expect(readPastedJob('boards.greenhouse.io/acme/jobs/123')).toEqual({ kind: 'link', url: 'boards.greenhouse.io/acme/jobs/123' })
    expect(readPastedJob('ops coordinator')).toEqual({ kind: 'unclear' })
  })
  it('treats a long paste as the post and guesses title and company', () => {
    expect(readPastedJob(`Operations Coordinator\nAbout Northwind\nNorthwind moves freight across the Midwest.\n${body}`)).toMatchObject({
      kind: 'post',
      title: 'Operations Coordinator',
      company: 'Northwind',
    })
    expect(readPastedJob(`Job Title: Data Analyst\nCompany: Acme Health\n${body}`)).toMatchObject({ title: 'Data Analyst', company: 'Acme Health' })
  })
  it('skips headings and leaves blanks rather than guessing wrong', () => {
    const post = readPastedJob(`About the job\nWe are hiring.\n${body}`)
    expect(post).toMatchObject({ kind: 'post', title: '', company: '' })
  })
  it('keeps a long post with a link in it as the post', () => {
    expect(readPastedJob(`Product Designer\n${body}\nApply at https://acme.com/jobs/1`).kind).toBe('post')
  })
  it('reads LinkedIn top-card facts when they were copied too', () => {
    const post = readPastedJob(`Product Designer\nAcme\nSaint Paul, MN · Reposted 2 weeks ago · Over 100 applicants\n${body}`)
    expect(post).toMatchObject({ kind: 'post', facts: { posted: 'Reposted 2 weeks ago', applicants: 'Over 100 applicants' } })
  })
})

describe('matchAgeNote', () => {
  const now = new Date('2026-11-17T12:00:00Z')
  it('says nothing for a fresh posting or no date', () => {
    expect(matchAgeNote('2026-11-01T00:00:00Z', now)).toBeNull()
    expect(matchAgeNote('2026-10-10T00:00:00Z', now)).toBeNull()
    expect(matchAgeNote(null, now)).toBeNull()
    expect(matchAgeNote('not a date', now)).toBeNull()
  })
  it('names the age of an old posting', () => {
    expect(matchAgeNote('2026-08-01T00:00:00Z', now)).toBe('Posted about 4 months ago')
  })
})

describe('scamSignals: health care', () => {
  it('flags a nurse ad that charges for licensing, credentialing or scrubs', () => {
    expect(scamSignals('Remote RN positions. You will pay a one-time credentialing fee of $149 before your first shift.').map((s) => s.id)).toContain('pay_to_start')
    expect(scamSignals('Applicants cover a $99 background check fee up front.').map((s) => s.id)).toContain('pay_to_start')
  })
  it('leaves ads where the employer pays alone', () => {
    expect(scamSignals('We reimburse your licensing fee and cover credentialing costs. Uniform provided.')).toEqual([])
    expect(scamSignals('The facility pays the background check fee. BLS and ACLS required.')).toEqual([])
    expect(scamSignals('No licensing fee. Active RN license in good standing required.')).toEqual([])
  })
})

describe('stripReqNumber is not a ReDoS', () => {
  it('returns quickly on long runs of spaces', () => {
    const t = performance.now()
    stripReqNumber(' '.repeat(100_000))
    stripReqNumber('Nurse' + ' '.repeat(3000) + '-')
    stripReqNumber('Nurse' + ' - '.repeat(2000) + '(')
    expect(performance.now() - t).toBeLessThan(1000)
  })
  it('still strips req numbers', () => {
    expect(stripReqNumber('Registered Nurse (75633)')).toBe('Registered Nurse')
    expect(stripReqNumber('Nurse - #12345')).toBe('Nurse')
    expect(stripReqNumber('Intern 2027')).toBe('Intern 2027')
  })
})
