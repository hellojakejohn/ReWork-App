// Public company pages (/companies/[slug]): names, slugs and the page's numbers. Pure helpers;
// the DB reads live in company-pages-server.ts.
import { ROLES, titleInRole } from '@/lib/role-pages'

/** A page needs this many open jobs, or it is too thin to be useful. */
export const MIN_COMPANY_JOBS = 5

/** Search feeds mix hundreds of employers under one board id, so they aren't a company. */
const NOT_A_COMPANY = /:(search|all)$/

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
}

/** Boards that get a page, biggest first. When two boards share a name the bigger one keeps it. */
export function companyIndex(rows: { board: string; company: string; open: number }[]): CompanyEntry[] {
  const taken = new Set<string>()
  const out: CompanyEntry[] = []
  for (const r of [...rows].sort((a, b) => b.open - a.open || a.board.localeCompare(b.board))) {
    if (r.open < MIN_COMPANY_JOBS || NOT_A_COMPANY.test(r.board)) continue
    const company = companyName(r.board, r.company)
    const slug = companySlug(company)
    if (!slug || taken.has(slug)) continue
    taken.add(slug)
    out.push({ slug, board: r.board, company, open: r.open })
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
