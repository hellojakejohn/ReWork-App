// One resume + one job's keyword list per field. These exist because the matcher was built
// and tested on software resumes; each case checks what a person in another field expects.
import { describe, expect, it } from 'vitest'
import { keywordCoverage } from '@/lib/keyword-coverage'

type Case = { field: string; resume: string; keywords: string[]; present?: string[]; related?: string[]; missing?: string[] }

const CASES: Case[] = [
  {
    field: 'nursing',
    resume: 'RN, med-surg floor. Current BLS and ACLS. Direct patient care for 6 patients per shift, charting in Epic Systems. HIPAA trained. Worked 12-hr shifts.',
    keywords: ['Registered Nurse', 'Basic Life Support', 'Advanced Cardiac Life Support', 'Patient care', 'EHR', 'Human Resources', 'PALS'],
    related: ['Registered Nurse', 'Basic Life Support', 'Advanced Cardiac Life Support', 'EHR'],
    present: ['Patient care'],
    missing: ['Human Resources', 'PALS'],
  },
  {
    field: 'sales',
    resume: 'Account Executive, B2B SaaS. 112% quota attainment. Ran cold calls and outbound sequences in Salesforce. Promoted from SDR in 2024.',
    keywords: ['Account Executive', 'Business to business', 'Sales Development Representative', 'CRM', 'Quota attainment'],
    related: ['Account Executive', 'Business to business', 'Sales Development Representative', 'CRM'],
    present: ['Quota attainment'],
  },
  {
    field: 'finance',
    resume: 'Staff accountant. Month end close, bank reconciliations, AP and AR, GAAP reporting in QuickBooks and NetSuite.',
    keywords: ['Accounts Payable', 'Accounts Receivable', 'Generally Accepted Accounting Principles', 'Month-end close', 'Accounting software'],
    related: ['Accounts Payable', 'Accounts Receivable', 'Generally Accepted Accounting Principles', 'Month-end close', 'Accounting software'],
  },
  {
    field: 'retail and trades units are not skills',
    resume: 'Barista. Paid $20/hr, 12-hr shifts, poured 500 ml cups. Managed cash and inventory.',
    keywords: ['Human Resources', 'Machine Learning', 'Quality Assurance'],
    missing: ['Human Resources', 'Machine Learning', 'Quality Assurance'],
  },
  {
    field: 'non-US spelling',
    resume: 'Programme coordinator. Organised volunteer labour, analysed licence data, managed the community centre.',
    keywords: ['Program coordination', 'Organized', 'Labor', 'Analyzed', 'License', 'Community center'],
    missing: ['Program coordination'],
    present: ['Organized', 'Labor', 'Analyzed', 'License', 'Community center'],
  },
]

describe.each(CASES)('field fixture: $field', (c) => {
  const cov = keywordCoverage(c.keywords, c.resume)
  it('keeps what is exact as present', () => {
    for (const k of c.present ?? []) expect(cov.present, k).toContain(k)
  })
  it('counts other names as related', () => {
    for (const k of c.related ?? []) expect([...cov.present, ...cov.related], k).toContain(k)
  })
  it('does not invent skills', () => {
    for (const k of c.missing ?? []) expect(cov.missing, k).toContain(k)
  })
})

import { savedResumeText } from '@/lib/public-fit'
describe('savedResumeText', () => {
  it('reads the uploaded text kept on the resume row', () => {
    expect(savedResumeText({ rawText: 'Jane Doe\nRN', parse: {}, metadata: {} })).toBe('Jane Doe\nRN')
    expect(savedResumeText(null)).toBe('')
    expect(savedResumeText({ parse: {} })).toBe('')
  })
})
