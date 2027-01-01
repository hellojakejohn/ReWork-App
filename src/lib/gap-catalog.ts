// Vetted places to close a skill gap, chosen by a person: each is a real course, official
// docs or a recognised certificate that someone can explain or show in an interview. Matching
// is by skill words. "related" means adjacent (any serverless course for Cloudflare Workers),
// shown labelled so nobody thinks it is the exact skill. Skills with no entry fall back to the
// model plan plus search links (src/lib/gap-plan.ts). Grows by hand from the skill_gaps table:
// add the most-asked skills here after checking the link and the credential are real.
// Claude Academy entries: course pages opened in a browser Jan 1 2027; each page says "Free course" with the hours and badge shown in the note (courses whose page did not say free were left out).
// All other links click-checked in a browser on Dec 12 2026; freeCodeCamp moved its main curriculum to -v9 slugs.
import type { GapLink } from '@/lib/gap-plan'

interface Entry {
  /** Lowercase words or phrases; any one inside the skill name matches. */
  match: string[]
  links: GapLink[]
}

const FCC = 'https://www.freecodecamp.org/learn/'
const link = (label: string, href: string, note: string, kind: 'exact' | 'related' = 'exact'): GapLink => ({ label, href, partner: false, note, kind })

const ACADEMY = 'https://academy.claude.com/courses/'

const CATALOG: Entry[] = [
  // Claude Academy (Anthropic). Specific skills first so a "Claude Code" gap lists Claude Code 101 before the general course.
  { match: ['claude code'], links: [link('Claude Academy: Claude Code 101', `${ACADEMY}claude-code-101`, 'Free, about 1.5 hr, completion badge'), link('Claude Academy: Claude Code in action', `${ACADEMY}claude-code-in-action`, 'Free, about 1 hr, completion badge')] },
  { match: ['mcp', 'model context protocol'], links: [link('Claude Academy: Build an MCP server', `${ACADEMY}build-an-mcp-server`, 'Free, about 2.5 hr, completion badge')] },
  { match: ['claude api', 'anthropic api', 'claude platform', 'anthropic sdk'], links: [link('Claude Academy: Claude Platform 101', `${ACADEMY}claude-platform-101`, 'Free, about 1.5 hr, completion badge'), link('Claude Academy: Tool use with the Messages API', `${ACADEMY}tool-use-with-the-messages-api`, 'Free, about 1.5 hr, completion badge')] },
  { match: ['tool use', 'function calling'], links: [link('Claude Academy: Tool use with the Messages API', `${ACADEMY}tool-use-with-the-messages-api`, 'Free, about 1.5 hr, completion badge', 'related')] },
  { match: ['context engineering', 'context window'], links: [link('Claude Academy: Give Claude the right context', `${ACADEMY}give-claude-the-right-context`, 'Free, about 2 hr, completion badge')] },
  { match: ['evals', 'llm evaluation', 'model evaluation'], links: [link('Claude Academy: Introduction to evals', `${ACADEMY}introduction-to-evals`, 'Free, about 1 hr, completion badge')] },
  { match: ['ai fluency', 'responsible ai', 'ai literacy', 'ai collaboration'], links: [link('Claude Academy: AI Fluency, framework and foundations', `${ACADEMY}ai-fluency-framework-foundations`, 'Free, about 4 hr, completion badge')] },
  { match: ['claude', 'anthropic', 'prompt engineering', 'prompting', 'generative ai', 'genai', 'llm', 'ai tools', 'ai assistant'], links: [link('Claude Academy: Claude 101', `${ACADEMY}claude-101`, 'Free, about 1.5 hr, completion badge', 'related')] },
  { match: ['ai agent', 'agentic', 'llm application', 'ai engineering'], links: [link('Claude Academy: Claude Platform 101', `${ACADEMY}claude-platform-101`, 'Free, about 1.5 hr, completion badge', 'related')] },
  { match: ['javascript'], links: [link('freeCodeCamp: JavaScript', `${FCC}javascript-v9/`, 'Free, certificate')] },
  { match: ['html', 'css', 'responsive'], links: [link('freeCodeCamp: Responsive Web Design', `${FCC}responsive-web-design-v9/`, 'Free, certificate')] },
  { match: ['react'], links: [link('React: Learn', 'https://react.dev/learn', 'Official docs'), link('freeCodeCamp: Front End Libraries', `${FCC}front-end-development-libraries-v9/`, 'Free, certificate')] },
  { match: ['typescript'], links: [link('TypeScript Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html', 'Official docs')] },
  { match: ['next.js', 'nextjs'], links: [link('Learn Next.js', 'https://nextjs.org/learn', 'Official course, free')] },
  { match: ['tailwind'], links: [link('Tailwind CSS docs', 'https://tailwindcss.com/docs', 'Official docs')] },
  { match: ['node'], links: [link('Node.js: Learn', 'https://nodejs.org/en/learn', 'Official docs'), link('freeCodeCamp: Back End and APIs', `${FCC}back-end-development-and-apis-v9/`, 'Free, certificate')] },
  { match: ['sql', 'postgres', 'relational database'], links: [link('freeCodeCamp: Relational Databases', `${FCC}relational-databases-v9/`, 'Free, certificate'), link('PostgreSQL tutorial', 'https://www.postgresql.org/docs/current/tutorial.html', 'Official docs')] },
  { match: ['python'], links: [link('freeCodeCamp: Python Certification', `${FCC}python-v9/`, 'Free, certificate'), link('Python tutorial', 'https://docs.python.org/3/tutorial/', 'Official docs')] },
  { match: ['data analysis', 'pandas', 'analytics'], links: [link('freeCodeCamp: Data Analysis with Python', `${FCC}data-analysis-with-python/`, 'Free, older curriculum')] },
  { match: ['machine learning'], links: [link('freeCodeCamp: Machine Learning with Python', `${FCC}machine-learning-with-python/`, 'Free, older curriculum')] },
  { match: ['git', 'github', 'version control'], links: [link('Pro Git book', 'https://git-scm.com/book/en/v2', 'Free book')] },
  { match: ['docker', 'container'], links: [link('Docker: Get started', 'https://docs.docker.com/get-started/', 'Official docs')] },
  { match: ['kubernetes'], links: [link('Kubernetes tutorials', 'https://kubernetes.io/docs/tutorials/', 'Official docs')] },
  { match: ['aws', 'amazon web services', 'cloud'], links: [link('AWS: Getting started', 'https://aws.amazon.com/getting-started/', 'Official tutorials, free tier', 'related')] },
  { match: ['cloudflare', 'workers', 'edge', 'serverless'], links: [link('Cloudflare Workers: Get started', 'https://developers.cloudflare.com/workers/get-started/guide/', 'Official docs')] },
  { match: ['scrum', 'agile'], links: [link('Scrum.org open assessments', 'https://www.scrum.org/open-assessments', 'Free practice, paid certificate', 'related')] },
  { match: ['project management'], links: [link('Google Project Management Certificate', 'https://grow.google/certificates/', 'Paid, recognised certificate')] },
  { match: ['salesforce', 'crm'], links: [link('Salesforce Trailhead', 'https://trailhead.salesforce.com/', 'Free, badges you can link')] },
  { match: ['hubspot', 'inbound', 'content marketing', 'email marketing'], links: [link('HubSpot Academy', 'https://academy.hubspot.com/', 'Free, certificates')] },
  { match: ['google analytics', 'ga4', 'seo'], links: [link('Google Skillshop', 'https://skillshop.withgoogle.com/', 'Free, certificates', 'related')] },
  { match: ['food safety', 'food handler', 'servsafe', 'haccp'], links: [link('ServSafe Food Handler', 'https://www.servsafe.com/ServSafe-Food-Handler', 'Paid, recognised certificate')] },
  { match: ['cpr', 'first aid', 'bls'], links: [link('American Heart Association: CPR', 'https://cpr.heart.org/', 'Paid, card you can show')] },
  { match: ['osha', 'workplace safety'], links: [link('OSHA Outreach Training', 'https://www.osha.gov/training/outreach', 'Paid, DOL card')] },
  { match: ['excel', 'spreadsheet'], links: [link('Microsoft Excel help and training', 'https://support.microsoft.com/en-us/excel', 'Official, free', 'related')] },
]

/** Hand-vetted links for a skill, or none. Never invents a URL. */
export function catalogLinks(skill: string): GapLink[] {
  const s = ` ${skill.toLowerCase()} `
  const out: GapLink[] = []
  const seen = new Set<string>()
  for (const e of CATALOG) {
    if (!e.match.some((m) => (m.length <= 3 ? new RegExp(`[^a-z0-9]${m.replace('.', '\\.')}[^a-z0-9]`).test(s) : s.includes(m)))) continue
    for (const l of e.links) if (!seen.has(l.href)) (seen.add(l.href), out.push(l))
  }
  return out.slice(0, 3)
}
