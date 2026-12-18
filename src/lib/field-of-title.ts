// Which field a target job title is in, for the /admin "by field" table. Coarse on purpose:
// the question is "do non-tech users activate as well as tech users", not a taxonomy.
export const FIELDS = ['Tech', 'Healthcare', 'Sales and marketing', 'Finance and admin', 'Retail, food and trades', 'Other'] as const
export type Field = (typeof FIELDS)[number]

const RULES: [Field, RegExp][] = [
  ['Healthcare', /\b(nurse|nursing|rn|lpn|lvn|cna|physician|medical|clinical|therapist|patient|pharmac\w*|dental|hygienist|caregiver|health ?care)\b/i],
  ['Tech', /\b(engineer|developer|software|data|devops|sre|machine learning|ml|ai|security|qa|programmer|architect|product (manager|designer)|ux|ui|it support|sysadmin)\b/i],
  ['Sales and marketing', /\b(sales|account (executive|manager)|sdr|bdr|business development|marketing|seo|content|brand|growth|customer success|social media|copywriter)\b/i],
  ['Finance and admin', /\b(account(ant|ing)|bookkeep\w*|financ\w*|analyst|payroll|auditor|hr|human resources|recruit\w*|talent|administrative|assistant|coordinator|office|operations|project manager|paralegal|legal)\b/i],
  ['Retail, food and trades', /\b(retail|store|cashier|barista|server|cook|chef|restaurant|hospitality|warehouse|driver|delivery|mechanic|technician|electrician|plumber|hvac|maintenance|cleaner|janitor|security guard|teacher|tutor)\b/i],
]

/** The field for a title, or "Other". The first rule that matches wins (healthcare before tech: "clinical data analyst"). */
export function fieldOfTitle(title: string | null | undefined): Field {
  const t = (title ?? '').trim()
  if (!t) return 'Other'
  for (const [field, re] of RULES) if (re.test(t)) return field
  return 'Other'
}
