// Public company pages (/companies/[slug]): names, slugs and the page's numbers. Pure helpers;
// the DB reads live in company-pages-server.ts.
import { ROLES, titleInRole } from '@/lib/role-pages'
import { h1bRecord } from '@/lib/visa/h1b'

/** A page needs this many open jobs, or it is too thin to be useful. */
export const MIN_COMPANY_JOBS = 5

/** Search feeds mix hundreds of employers under one board id, so they aren't a company. */
const NOT_A_COMPANY = /:(search|all)$/

/**
 * Boards we don't read in full each morning, so we can't honestly say how many jobs they have open:
 * Workday jobs turn up only when a match search finds them, and Domino's is read 2,000 at a time.
 */
const READ_IN_PART = /^(workday:|smartrecruiters:Dominos$)/

// Boards whose own name for the company is wrong, glued together or a department.
const NAMES: Record<string, string> = {
  'ashby:openai': 'OpenAI',
  'ashby:langchain': 'LangChain',
  'ashby:elevenlabs': 'ElevenLabs',
  'ashby:maintainx': 'MaintainX',
  'ashby:sondermind': 'SonderMind',
  'ashby:junipersquare': 'Juniper Square',
  'ashby:trading212': 'Trading 212',
  'ashby:clickup': 'ClickUp',
  'ashby:primeintellect': 'Prime Intellect',
  'ashby:posthog': 'PostHog',
  'ashby:nerdwallet': 'NerdWallet',
  'ashby:classdojo': 'ClassDojo',
  'ashby:coursecareers': 'CourseCareers',
  'ashby:1password': '1Password',
  'ashby:n8n': 'n8n',
  'ashby:upguard': 'UpGuard',
  'ashby:lemfi': 'LemFi',
  'ashby:incident': 'incident.io',
  'ashby:clipboard': 'Clipboard Health',
  'greenhouse:aloyoga': 'Alo Yoga',
  'greenhouse:doordashusa': 'DoorDash',
  'greenhouse:intercom': 'Intercom',
  'greenhouse:oura': 'Oura',
  'greenhouse:achievementfirst': 'Achievement First',
  'greenhouse:wolt': 'Wolt',
  'lever:lyrahealth': 'Lyra Health',
  'lever:weloglobal': 'Welo Global',
  'lever:pointclickcare': 'PointClickCare',
  'lever:arrivelogistics': 'Arrive Logistics',
  'lever:includedhealth': 'Included Health',
  'lever:jumpcloud': 'JumpCloud',
  'lever:certik': 'CertiK',
  'lever:workwave': 'WorkWave',
  'lever:quantummetric': 'Quantum Metric',
  'lever:blablacar': 'BlaBlaCar',
  'lever:policyme': 'PolicyMe',
  'lever:grailbio': 'GRAIL',
}

/** The name a person would search for: "Rubrik Job Board" -> "Rubrik", "Gusto, Inc." -> "Gusto". */
export function companyName(board: string, listed: string): string {
  const fixed = NAMES[board]
  if (fixed) return fixed
  const name = listed
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/^careers at\s+/i, '')
    .replace(/\s+(job board|careers|jobs)$/i, '')
    .replace(/,?\s+(inc|llc|ltd|s\.a)\.?$/i, '')
    .trim()
  return name || listed
}

/** "Raising Cane's" -> "raising-canes", "Weee!" -> "weee". */
export function companySlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export interface CompanyEntry {
  slug: string
  board: string
  company: string
  open: number
  /** Open jobs in the US. */
  openUs: number
}

/** Boards that get a page, biggest first. When two boards share a name the bigger one keeps it. */
export function companyIndex(rows: { board: string; company: string; open: number; openUs: number }[]): CompanyEntry[] {
  const taken = new Set<string>()
  const out: CompanyEntry[] = []
  for (const r of [...rows].sort((a, b) => b.open - a.open || a.board.localeCompare(b.board))) {
    if (r.open < MIN_COMPANY_JOBS || NOT_A_COMPANY.test(r.board) || READ_IN_PART.test(r.board)) continue
    const company = companyName(r.board, r.company)
    const slug = companySlug(company)
    if (!slug || taken.has(slug)) continue
    taken.add(slug)
    out.push({ slug, board: r.board, company, open: r.open, openUs: r.openUs })
  }
  return out
}

/** The company's jobs by kind of role, biggest first, counted from its titles. */
export function rolesFromTitles(titles: { title: string; n: number }[], limit = 8): { slug: string; title: string; count: number }[] {
  return ROLES.map((role) => ({
    slug: role.slug,
    title: role.title,
    count: titles.reduce((sum, t) => sum + (titleInRole(t.title, role) ? t.n : 0), 0),
  }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, limit)
}

// Names that are everyday words or shared with other employers. USCIS lists employers by name only,
// so its count for "Mercury" or "Stellar" may be somebody else's. We say nothing rather than guess.
const SHARED_NAMES = new Set([
  'alchemy', 'anchorage', 'axiom', 'branch', 'cantina', 'coalition', 'cohere', 'cred', 'cursor', 'dandy', 'distro', 'domino', 'equip', 'fetch', 'flex', 'galileo',
  'gemini', 'harvey', 'headway', 'hex', 'honor', 'later', 'lattice', 'ledger', 'linear', 'lucid-motors', 'mercury', 'modal', 'motive', 'multiverse',
  'nash', 'orchard', 'oyster', 'paddle', 'phantom', 'pika', 'precision-medicine', 'primer', 'proper', 'relativity-space', 'ro', 'rover', 'safe',
  'sesame', 'socket', 'stellar', 'temporal', 'tia', 'tide', 'turing', 'watershed', 'zeta', 'zip',
])

/** USCIS's count of approved H-1B workers under this company's name, or null when we can't tell. */
export function companyH1b(c: { slug: string; company: string }): { approvals: number; years: string } | null {
  return SHARED_NAMES.has(c.slug) ? null : h1bRecord(c.company)
}

/** "FY2021-FY2023" -> "fiscal years 2021 to 2023". */
export function spellYears(years: string): string {
  return `fiscal years ${years.replace(/FY/g, '').replace('-', ' to ')}`
}

/** Below this, a count is one or two people and says little about a company's habits. */
export const MIN_SPONSOR_APPROVALS = 10

export interface SponsorEntry extends CompanyEntry {
  approvals: number
}

/** Companies with open US jobs and a real H-1B record, most approvals first. */
export function sponsorsHiring(index: CompanyEntry[]): SponsorEntry[] {
  return index
    .filter((c) => c.openUs > 0)
    .map((c) => ({ ...c, approvals: companyH1b(c)?.approvals ?? 0 }))
    .filter((c) => c.approvals >= MIN_SPONSOR_APPROVALS)
    .sort((a, b) => b.approvals - a.approvals || a.company.localeCompare(b.company))
}

/** Quotes a value when it needs it, and stops a spreadsheet from running a name as a formula. */
function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function sponsorsCsv(list: SponsorEntry[], siteUrl: string): string {
  const rows = list.map((c) => [c.company, c.openUs, c.approvals, `${siteUrl}/companies/${c.slug}`])
  return [['company', 'open_us_jobs', 'h1b_approvals', 'jobs_url'], ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n'
}
