// Keyword coverage: how a resume's text covers the JD's target keywords. Plain string
// matching, no AI. Each keyword is one of:
// - present: the job's own words, as an ATS would search for them. A plural counts
//   ("knowledge bases"), "ERC-20/721/1155" counts as each standard, and "Postman / curl"
//   counts if either is there. The score is the weighted share of these: keywords come
//   most important first, the first counts 1 and the last 0.5 (keywordWeight).
// - related: shown in other words. Word forms ("Front-End" = "front end" = "frontends",
//   "Unit Testing" = "unit tests", "web and mobile applications" for "Web Applications"),
//   the same words in another order or form within one line ("processed vendor invoices"
//   for "Invoice Processing"), the thing right after a verb of running it ("ran weekly
//   inventory" for "Inventory Management") and a short list of honest implications
//   (PostgreSQL shows SQL). True, so the tailor may use the job's wording for them, which
//   moves them to present.
// - missing: not shown at all. Only the user's own answers can add these.
import type { KeywordCoverage, TailorInput, TailorOutput } from '@/types/tailor'
import { containsTerm, tailorInputText, tailorOutputText } from '@/lib/resume-text'

/** "ERC-20/721/1155" -> "ERC-20/721/1155 ERC-20 ERC-721 ERC-1155". */
function expandFamilies(text: string): string {
  return text.replace(/\b([A-Za-z]+-)(\d+)((?:\/\d+)+)/g, (all, prefix: string, first: string, rest: string) =>
    [all, ...[first, ...rest.split('/').filter(Boolean)].map((n) => prefix + n)].join(' ')
  )
}

function variants(term: string): string[] {
  const t = term.trim()
  if (t.length <= 3 || /[^A-Za-z]$/.test(t)) return [t]
  return /s$/i.test(t) ? [t, t.slice(0, -1)] : [t, `${t}s`]
}

/** Drops simple endings so tests, testing and tested all read "test". Short words stay. */
// Fields whose name only looks like a verb + "ing": "account" or "go-to-market" doesn't show
// Accounting or Marketing.
const WHOLE = new Set(['accounting', 'marketing', 'banking', 'advertising', 'publishing', 'housing'])

export function stem(word: string): string {
  let w = word.toLowerCase()
  if (WHOLE.has(w)) return w
  if (w.length < 4) return w
  // NestJS, NodeJS, NextJS: the "s" belongs to "js", not a plural ("Nest JS" must read "NestJS").
  if (/js$/.test(w)) return w
  if (/ies$/.test(w)) return `${w.slice(0, -3)}y`
  if (/(?:ss|sh|ch|x)es$/.test(w)) return w.slice(0, -2)
  if (/[^s]s$/.test(w)) return w.slice(0, -1)
  const cut = w.match(/^(.{3,}?)(?:ing|ed)$/)
  if (cut) {
    w = cut[1]
    // running -> run, debugged -> debug
    if (/([b-df-hj-np-tv-z])\1$/.test(w) && !/(?:ll|ss|ff|zz)$/.test(w)) w = w.slice(0, -1)
  }
  return w
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9+#]+/).filter(Boolean)
}

/** Words glued and stemmed: "Front-End" and "frontends" both read "frontend". */
function squash(words: string[]): string {
  return words.map(stem).join('')
}

const CONNECTORS = new Set(['and', 'or'])

/** Word-form match: joined/split compounds, word endings, "X and Y Zs" for "X Zs". */
function formMatch(textWords: string[], keyword: string): boolean {
  const kw = wordsOf(keyword)
  if (kw.length === 0) return false
  const target = squash(kw)
  if (target.length < 3) return false
  const maxSpan = kw.length + 1
  for (let i = 0; i < textWords.length; i++) {
    let joined = ''
    for (let n = 1; n <= maxSpan && i + n <= textWords.length; n++) {
      joined += stem(textWords[i + n - 1])
      if (joined === target) return true
      if (joined.length >= target.length) break
    }
  }
  if (kw.length < 2) return false
  // "web and mobile applications" for "Web Applications": the keyword's first part, a gap
  // of up to 3 words with an "and"/"or", then the rest.
  for (let split = 1; split < kw.length; split++) {
    const head = squash(kw.slice(0, split))
    const tail = kw.slice(split)
    for (let i = 0; i + split <= textWords.length; i++) {
      if (squash(textWords.slice(i, i + split)) !== head) continue
      for (let gap = 2; gap <= 3; gap++) {
        const between = textWords.slice(i + split, i + split + gap)
        if (between.length < gap || !between.some((w) => CONNECTORS.has(w))) continue
        const rest = textWords.slice(i + split + gap, i + split + gap + tail.length)
        if (rest.length === tail.length && squash(rest) === squash(tail)) return true
      }
    }
  }
  return false
}

// Small words, and the generic ones job posts tack on ("administrative experience",
// "Excel skills"): the rest of the keyword is what has to show.
const FILLER = new Set(['and', 'or', 'of', 'the', 'a', 'an', 'to', 'for', 'in', 'on', 'with', 'at', 'by', 'experience', 'skills', 'skill', 'knowledge', 'proficiency', 'background'])

// Irregular past forms resumes use, read as the plain verb ("Wrote the guide" shows Writing).
const IRREGULAR: Record<string, string> = {
  wrote: 'write', written: 'write', taught: 'teach', built: 'build', led: 'lead', ran: 'run', drove: 'drive',
  sold: 'sell', bought: 'buy', spoke: 'speak', made: 'make', grew: 'grow', gave: 'give', kept: 'keep',
  met: 'meet', sent: 'send', spent: 'spend', began: 'begin', chose: 'choose', won: 'win', oversaw: 'oversee',
}

/**
 * Looser than stem(), only for "in other words": processing/processed, management/managed,
 * coordination/coordinated, documentation/documented all share a root. Short results fall
 * back to stem() so "nation" never reads as "n".
 */
// The person who does the work reads as the work: a Restaurant General Manager shows
// "Restaurant Management", a Logistics Coordinator "Logistics Coordination". Only these.
const AGENT: Record<string, string> = {
  manager: 'manage', coordinator: 'coordinate', supervisor: 'supervise', administrator: 'administrate',
  developer: 'develop', trainer: 'train', scheduler: 'schedule', dispatcher: 'dispatch', recruiter: 'recruit', planner: 'plan',
}

export function root(word: string): string {
  const plain = stem(IRREGULAR[word.toLowerCase()] ?? word)
  const s = AGENT[plain] ? stem(AGENT[plain]) : plain
  if (s.length < 5) return s
  let r = s.replace(/(?:ations?|ions?)$/, '')
  // management -> manage, but document stays document
  if (r === s && /ments?$/.test(s) && s.replace(/ments?$/, '').length >= 5) r = s.replace(/ments?$/, '')
  if (r.length > 4) r = r.replace(/e$/, '')
  if (r.length > 5) r = r.replace(/at$/, '')
  return r.length >= 4 ? r : s
}

const DATE_LINE = /^(?:present|current|now|today|ongoing|\d{1,2}[/-]\d{4}|\d{4}(?:[/-]\d{1,2})?|[a-z]{3,9}\.? \d{4})$/i

/** A resume's lines (bullets, sentences) as root lists: words only count together inside one. */
function rootLines(text: string): string[][] {
  return text
    .split(/\n|[.;!?](?:\s|$)/)
    // An end date ("Present", "2021-06") is not a skill: "present" must never show "Presentations".
    .filter((line) => !DATE_LINE.test(line.trim()))
    .map((line) => wordsOf(line).map(root))
    .filter((line) => line.length > 0)
}

function contentRoots(keyword: string): string[] {
  return wordsOf(keyword).filter((w) => !FILLER.has(w)).map(root)
}

/** Every root in `want` inside one window of `size` words of `line`. */
function inWindow(line: string[], want: string[], size: number): boolean {
  for (let i = 0; i < line.length; i++) {
    const win = line.slice(i, i + size)
    if (want.every((r) => win.includes(r))) return true
  }
  return false
}

/**
 * The keyword's words in another order or form, in one line: "processed vendor invoices" for
 * "Invoice Processing", "scheduled staff" for "Staff Scheduling". At most 3 words between.
 */
function reorderedMatch(lines: string[][], keyword: string): boolean {
  const want = contentRoots(keyword)
  if (want.length === 0 || want.length > 4 || want.some((r) => r.length < 4)) return false
  return lines.some((line) => inWindow(line, want, want.length + 3))
}

// "Ran weekly inventory" shows "Inventory Management": the thing, right after a verb of
// running it. Only these endings, and only these verbs.
const MANAGING_NOUNS = new Set(['manag', 'administr', 'coordin', 'oversight'])
const MANAGING_VERBS = new Set(
  ['ran', 'run', 'running', 'managed', 'managing', 'led', 'leading', 'oversaw', 'overseeing', 'owned', 'handled', 'handling', 'coordinated', 'coordinating', 'directed', 'supervised', 'administered', 'organized', 'maintained'].map(root)
)

function managedMatch(lines: string[][], keyword: string): boolean {
  const want = contentRoots(keyword)
  if (want.length < 2 || !MANAGING_NOUNS.has(want[want.length - 1])) return false
  const thing = want.slice(0, -1)
  if (thing.some((r) => r.length < 4)) return false
  return lines.some((line) => line.some((w, i) => MANAGING_VERBS.has(w) && inWindow(line.slice(i + 1, i + 5), thing, 4)))
}

const SQL_DATABASES = ['PostgreSQL', 'Postgres', 'MySQL', 'SQLite', 'SQL Server', 'T-SQL', 'MSSQL', 'MariaDB', 'PL/SQL', 'Supabase']
const NOSQL_DATABASES = ['MongoDB', 'DynamoDB', 'Firestore', 'Cassandra', 'Redis', 'Couchbase']
const MS_OFFICE = ['Microsoft Office', 'MS Office', 'Microsoft 365', 'Office 365', 'M365']
// Handling guests' and customers' problems is customer service, in any industry.
const CUSTOMER_SERVICE = ['guest complaints', 'guest service', 'guest services', 'guest experience', 'guest relations', 'customer complaints', 'customer issues', 'customer support', 'client service', 'client services']
const CLOUDS = ['AWS', 'Amazon Web Services', 'GCP', 'Google Cloud', 'Azure']
const FRONTEND_FRAMEWORKS = ['React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'NextJS', 'Remix', 'Nuxt', 'SolidJS']
const BACKEND_FRAMEWORKS = ['Django', 'Flask', 'FastAPI', 'Express', 'NestJS', 'Spring Boot', 'Ruby on Rails', 'Laravel', 'ASP.NET']
const SCHEDULING_SOFTWARE = ['7shifts', 'When I Work', 'Homebase', 'HotSchedules', 'Deputy', 'Kronos', 'UKG']

/**
 * Keywords a resume shows through a more specific name. Only true implications: anyone
 * who lists PostgreSQL has used SQL and a relational database. Keys are squash() forms.
 */
const IMPLIED: Record<string, string[]> = {
  sql: SQL_DATABASES,
  relationaldatabase: SQL_DATABASES.filter((d) => d !== 'PL/SQL'),
  database: [...SQL_DATABASES, ...NOSQL_DATABASES],
  nosql: NOSQL_DATABASES,
  // Naming a framework shows the kind of framework the job asks about.
  frontendframework: FRONTEND_FRAMEWORKS,
  frontendlibrary: FRONTEND_FRAMEWORKS,
  backendframework: BACKEND_FRAMEWORKS,
  webframework: [...FRONTEND_FRAMEWORKS, ...BACKEND_FRAMEWORKS],
  javascript: ['TypeScript', 'Node.js'],
  cloud: CLOUDS,
  cloudinfrastructure: CLOUDS,
  cloudplatform: CLOUDS,
  cloudservice: CLOUDS,
  cloudcomputing: CLOUDS,
  cicd: ['GitHub Actions', 'GitLab CI', 'CircleCI', 'Jenkins'],
  restful: ['REST', 'REST API', 'REST APIs'],
  restfulapi: ['REST API', 'REST APIs'],
  restapi: ['RESTful API', 'RESTful APIs'],
  // Microsoft Office is these programs, so listing it shows each one.
  word: MS_OFFICE,
  microsoftword: MS_OFFICE,
  excel: MS_OFFICE,
  microsoftexcel: MS_OFFICE,
  powerpoint: MS_OFFICE,
  microsoftpowerpoint: MS_OFFICE,
  outlook: MS_OFFICE,
  microsoftoutlook: MS_OFFICE,
  // ServSafe and food handler cards are food safety certifications.
  foodsafety: ['ServSafe', 'food handler'],
  // CRM, accounting and HR systems are named by their products.
  crm: ['Salesforce', 'HubSpot', 'Pipedrive', 'Zoho CRM', 'Dynamics 365'],
  accountingsoftware: ['QuickBooks', 'NetSuite', 'Xero', 'Sage Intacct', 'FreshBooks'],
  hris: ['BambooHR', 'ADP Workforce', 'Paycor', 'Gusto'],
  ehr: ['Cerner', 'Meditech', 'Epic Systems', 'athenahealth'],
  customerservice: CUSTOMER_SERVICE,
  // These are scheduling apps, so listing one shows scheduling software.
  schedulsoftware: SCHEDULING_SOFTWARE, // squash('scheduling software')
  schedultool: SCHEDULING_SOFTWARE,
}

/** The more specific names in `text` that show `keyword` ("PostgreSQL" for "SQL"). */
export function impliedBy(text: string, keyword: string): string[] {
  return (IMPLIED[squash(wordsOf(keyword))] ?? []).filter((term) => containsTerm(text, term))
}

/**
 * Names for the same thing. A keyword matches when the text has any other name in its group
 * ("tool calling" shows "tool use"). Only true equivalences, and only names that can't mean
 * something else on a resume (so "agents" alone is not here: real estate has agents too).
 */
const SYNONYM_GROUPS: string[][] = [
  ['tool use', 'tool calling', 'tool calls', 'function calling', 'function calls'],
  ['agentic workflows', 'agent workflows', 'agentic systems', 'agentic ai', 'ai agents', 'llm agents', 'autonomous agents', 'multi-agent systems', 'agent orchestration'],
  ['evals', 'eval frameworks', 'evaluation frameworks', 'eval harness', 'llm evaluation', 'llm evals', 'model evaluation', 'model evals', 'evaluation harness'],
  ['llm', 'llms', 'large language models', 'large language model'],
  ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'],
  ['prompt engineering', 'prompt design'],
  ['machine learning', 'ml'],
  ['natural language processing', 'nlp'],
  ['artificial intelligence', 'ai'],
  ['generative ai', 'genai', 'gen ai'],
  ['javascript', 'js', 'ecmascript'],
  ['node.js', 'nodejs', 'node js'],
  ['react', 'react.js', 'reactjs'],
  ['vue', 'vue.js', 'vuejs'],
  ['next.js', 'nextjs', 'next js'],
  ['postgres', 'postgresql'],
  ['kubernetes', 'k8s'],
  ['golang', 'go lang'],
  ['aws', 'amazon web services'],
  ['gcp', 'google cloud platform', 'google cloud'],
  ['ci/cd', 'cicd', 'ci cd'],
  ['tdd', 'test driven development', 'test-driven development'],
  ['oop', 'object oriented programming', 'object-oriented programming', 'object oriented design'],
  ['rest api', 'restful api', 'rest apis', 'restful apis'],
  ['saas', 'software as a service'],
  ['seo', 'search engine optimization'],
  ['a/b testing', 'ab testing', 'split testing', 'a/b tests'],
  ['kpis', 'key performance indicators'],
  ['p&l', 'profit and loss', 'profit & loss'],
  ['qa', 'quality assurance'],
  ['hr', 'human resources'],
  ['ux', 'user experience'],
  ['ui', 'user interface'],
  ['crm', 'customer relationship management'],
  ['ehr', 'electronic health records', 'electronic health record', 'emr', 'electronic medical records'],
  ['registered nurse', 'rn'],
  ['cpr', 'cardiopulmonary resuscitation'],
  // Healthcare
  ['bls', 'basic life support'],
  ['acls', 'advanced cardiac life support', 'advanced cardiovascular life support'],
  ['pals', 'pediatric advanced life support'],
  ['lpn', 'lvn', 'licensed practical nurse', 'licensed vocational nurse'],
  ['cna', 'certified nursing assistant', 'certified nurse assistant'],
  ['np', 'aprn', 'nurse practitioner'],
  ['patient care', 'direct patient care', 'bedside care'],
  ['hipaa', 'hipaa compliance'],
  // Sales and customer success
  ['b2b', 'business to business', 'business-to-business'],
  ['b2c', 'business to consumer', 'business-to-consumer'],
  ['sdr', 'sales development representative', 'sales development rep'],
  ['bdr', 'business development representative', 'business development rep'],
  ['ae', 'account executive'],
  ['csm', 'customer success manager'],
  ['business development', 'biz dev', 'bizdev'],
  ['upsell', 'upselling', 'upsold', 'upsells'],
  ['cross-sell', 'cross sell', 'cross-selling', 'cross selling', 'cross-sold', 'cross sold'],
  ['medication management', 'medication administration'],
  ['cold calling', 'cold calls', 'outbound calling'],
  ['quota attainment', 'quota achievement', 'quota carrying'],
  // Finance and accounting
  ['gaap', 'generally accepted accounting principles', 'us gaap'],
  ['ap', 'accounts payable'],
  ['ar', 'accounts receivable'],
  ['fp&a', 'fpa', 'financial planning and analysis', 'financial planning & analysis'],
  ['gl', 'general ledger'],
  ['month-end close', 'month end close', 'monthly close', 'month-end closing', 'month end closing'],
  ['reconciliation', 'reconciliations', 'account reconciliation', 'bank reconciliation'],
  // Marketing and HR
  ['ppc', 'pay per click', 'pay-per-click'],
  ['cro', 'conversion rate optimization', 'conversion optimization'],
  ['ga4', 'google analytics 4'],
  ['ats', 'applicant tracking system', 'applicant tracking systems'],
  ['hris', 'human resources information system'],
  ['talent acquisition', 'recruiting', 'recruitment'],
  // Ops, project and trades
  ['pmp', 'project management professional'],
  ['loss prevention', 'shrink control'],
  ['lesson planning', 'lesson plans'],
  ['agile', 'agile methodology', 'agile methodologies'],
  // Building both sides of an app is full stack, and "full-cycle development" is the
  // software development life cycle.
  ['full stack', 'frontend and backend', 'front-end and back-end', 'front end and back end', 'backend and frontend', 'back-end and front-end', 'back end and front end'],
  ['sdlc', 'software development life cycle', 'software development lifecycle', 'full-cycle development', 'full cycle development', 'end-to-end software development'],
  ['inventory control', 'inventory management', 'stock control'],
  ['iep', 'individualized education program'],
]
const SYNONYM_INDEX = new Map<string, string[]>()
for (const group of SYNONYM_GROUPS) {
  for (const name of group) {
    const key = squash(wordsOf(name))
    SYNONYM_INDEX.set(key, [...new Set([...(SYNONYM_INDEX.get(key) ?? []), ...group])])
  }
}

/**
 * Short synonyms (hr, ml, qa, rn) double as units and shorthand: "$20/hr", "12-hr shift",
 * "500 ml". They only count as the abbreviation when written in capitals ("HR", "RN") and not
 * stuck to a slash, digit or hyphen.
 */
function standaloneAbbrev(text: string, abbrev: string): boolean {
  const pattern = new RegExp(`(?<![A-Za-z0-9/\\-])${abbrev.toUpperCase()}(?![A-Za-z0-9/\\-])`)
  return pattern.test(text.replace(/\s+/g, ' '))
}

const isShortAbbrev = (name: string) => /^[a-z]{1,3}$/i.test(name.trim())

/** The other names for `keyword` that `text` has. */
export function synonymsIn(text: string, keyword: string): string[] {
  const names = SYNONYM_INDEX.get(squash(wordsOf(keyword))) ?? []
  const own = squash(wordsOf(keyword))
  return names.filter((n) => {
    if (squash(wordsOf(n)) === own) return false
    if (isShortAbbrev(n)) return standaloneAbbrev(text, n)
    return variants(n).some((v) => containsTerm(text, v))
  })
}

// "AI tools" and "AI-assisted tools" are one ask. Only these joining words are ignored.
const JOINERS = new Set(['assisted', 'based', 'driven', 'powered', 'enabled'])

/** Same keyword in other spelling ("Front-End"/"frontend", "AI tools"/"AI-assisted tools"). */
export function keywordKey(keyword: string): string {
  return squash(wordsOf(keyword).filter((w) => !JOINERS.has(w)))
}

/** Drops later keywords that repeat an earlier one (the earlier is the more important). */
export function dedupeKeywords(keywords: string[]): string[] {
  const seen = new Set<string>()
  return keywords.filter((k) => {
    const key = keywordKey(k)
    if (!key || seen.has(key)) return !key
    seen.add(key)
    return true
  })
}

const options = (keyword: string) => keyword.split(/\s+\/\s+/).filter(Boolean)

/** The job's own words (or a plural, family member or either-or option) are in `text`. */
export function hasExactKeyword(text: string, keyword: string): boolean {
  const expanded = expandFamilies(text)
  return options(keyword).some((option) => variants(option).some((v) => containsTerm(expanded, v)))
}

/** `text` shows `keyword`, in the job's words or in other words. */
export function hasKeyword(text: string, keyword: string): boolean {
  if (hasExactKeyword(text, keyword)) return true
  const words = wordsOf(text)
  if (options(keyword).some((option) => formMatch(words, option) || impliedBy(text, option).length > 0 || synonymsIn(text, option).length > 0)) return true
  const lines = rootLines(text)
  return options(keyword).some((option) => reorderedMatch(lines, option) || managedMatch(lines, option))
}

/** Weight of the keyword at `index` of `count`: 1 for the first, down to 0.5 for the last. */
export function keywordWeight(index: number, count: number): number {
  return count <= 1 ? 1 : 1 - (0.5 * index) / (count - 1)
}

/** Weighted share (0-100) of `keywords` that are in `hits`. */
export function weightedScore(keywords: string[], hits: string[]): number {
  if (keywords.length === 0) return 0
  let total = 0
  let got = 0
  keywords.forEach((k, i) => {
    const w = keywordWeight(i, keywords.length)
    total += w
    if (hits.includes(k)) got += w
  })
  return Math.round((got / total) * 100)
}

export function keywordCoverage(keywords: string[], text: string): KeywordCoverage {
  const present: string[] = []
  const related: string[] = []
  const missing: string[] = []
  for (const keyword of keywords) {
    if (hasExactKeyword(text, keyword)) present.push(keyword)
    else if (hasKeyword(text, keyword)) related.push(keyword)
    else missing.push(keyword)
  }
  return { score: weightedScore(keywords, present), present, related, missing }
}

/** The master as printed: what the fit check scores, without evidence notes (never printed). */
export function masterKeywordText(master: TailorInput): string {
  return tailorInputText({ ...master, evidence: undefined })
}

export function coverageReport(master: TailorInput, tailored: TailorOutput) {
  const keywords = tailored.targetKeywords
  return {
    master: keywordCoverage(keywords, masterKeywordText(master)),
    tailored: keywordCoverage(keywords, tailorOutputText(tailored, master)),
  }
}
