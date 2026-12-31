// SEO guide pages at /guides/[slug]: each targets one real search ("tailor resume to job
// description free") and ends at the free fit check or the free tailor. Copy rules: plain
// advice, no invented stats, and product claims only what the app does (see STATE.md).
import { FREE_TAILORS_PER_MONTH } from '@/lib/plans'

export interface GuideStep {
  title: string
  body: string
}

export interface Guide {
  slug: string
  /** Page title and H1 source. */
  title: string
  h1: string
  description: string
  intro: string
  steps: GuideStep[]
  /** A short before/after, same facts in the job's words. Every number in `after` is in `before`. */
  example: { job: string; before: string; after: string; why: string }
  faqs: { q: string; a: string }[]
  cta: { label: string; href: string; secondaryLabel: string; secondaryHref: string }
}

const CTA = { label: 'Tailor my resume, free', href: '/dashboard', secondaryLabel: 'Take a free fit check', secondaryHref: '/fit' }

export const GUIDES: Guide[] = [
  {
    slug: 'tailor-resume-to-job-description',
    title: 'How to tailor your resume to a job description (free)',
    h1: 'Tailor your resume to a job description',
    description: `A five-step way to tailor a resume to any job description without making things up, and a free tool that does it for you: ${FREE_TAILORS_PER_MONTH} tailors a month, no card.`,
    intro:
      'Tailoring means saying what you already did in the words the posting uses. It does not mean adding skills you do not have. Here is the manual way, and where a tool can save you the hour.',
    steps: [
      { title: 'Pick the 10 to 15 words that matter', body: 'Read the posting and underline the skills, tools and duties it repeats. Words in the title and the first few bullets usually carry the most weight.' },
      { title: 'Match each to something you really did', body: 'For every underlined word, find the line in your resume that shows it. If you did the work but called it something else, that is a rewording job. If you did not do it, leave it out.' },
      { title: 'Reword, do not invent', body: 'Say "coordinated purchasing with 5 vendors" instead of "ran ordering" if the posting says coordinate. Keep every number, title and date exactly as it was.' },
      { title: 'Lead with the best match', body: 'Move the bullets that fit this job to the top of each role and trim the ones that do not.' },
      { title: 'Check it before you send', body: 'Read the tailored version against the original. Every claim should be something you could talk about in an interview.' },
    ],
    example: {
      job: 'Operations Coordinator',
      before: 'Did the schedule for 28 FOH and BOH staff and covered call-outs. Overtime went down 12% after I changed the shift patterns.',
      after: 'Coordinated weekly scheduling for 28 staff across front and back of house, covered same-day call-outs, and cut overtime 12% by redesigning shift patterns.',
      why: 'The posting says "coordinate schedules and manage coverage". The 12% was buried in the second sentence; now it closes the line.',
    },
    faqs: [
      { q: 'How long should tailoring take?', a: 'By hand, 20 to 40 minutes a job is normal. ReWork does the matching and rewording in about a minute and shows each change so you can accept or revert it.' },
      { q: 'Do I need a different resume for every job?', a: 'You need a different version of the same resume. Keep one master with everything true about you, then tailor a copy per posting.' },
      { q: 'Will it add skills I do not have?', a: 'No. ReWork checks every rewrite against your original resume and takes out anything it cannot support, then tells you what it left out.' },
      { q: 'Is it really free?', a: `Yes, ${FREE_TAILORS_PER_MONTH} tailored resumes a month with no card. A free fit check needs no account at all.` },
    ],
    cta: CTA,
  },
  {
    slug: 'resume-keywords-for-job-description',
    title: 'How to find the resume keywords in a job description',
    h1: 'Find the keywords a job description wants',
    description: 'How to pull the keywords out of a job description, check which ones your resume already covers, and fix the gaps honestly. Free keyword match, no sign-up.',
    intro:
      'Most applicant tracking systems and recruiters search for the posting\'s own words. If your resume says "client relations" and the job says "customer success", you can lose a match you deserve.',
    steps: [
      { title: 'Copy the job description into a note', body: 'Skip the company blurb. Keep the responsibilities and requirements.' },
      { title: 'Count what repeats', body: 'A skill named three times matters more than one named once. Tools and certifications are usually exact matches; duties are usually flexible.' },
      { title: 'Sort into have, have in other words, and missing', body: 'Have: your resume already uses that word. Other words: you did it but named it differently. Missing: you have not done it. Only the first two belong on your resume.' },
      { title: 'Fix the "other words" group first', body: 'This is the cheapest win. Rename what you did to the posting\'s term, keeping the facts the same.' },
      { title: 'Be straight about the missing ones', body: 'If you have the skill but it is not on your resume, add it with real evidence. If you do not, it is a gap to learn, not a word to paste in.' },
    ],
    example: {
      job: 'Customer Success Manager',
      before: 'Main contact for 40 accounts. Held a check-in call every quarter and 36 of them renewed.',
      after: 'Managed customer success for 40 accounts, ran quarterly business check-ins, and retained 36 at renewal.',
      why: '"Main contact" and "check-in call" become the posting\'s words: customer success, business check-ins, retention. 40 and 36 are the original numbers.',
    },
    faqs: [
      { q: 'How many keywords should a resume have?', a: 'There is no magic number. Cover the 10 to 15 most important words from the posting, each backed by a real line in your experience.' },
      { q: 'Is keyword stuffing a good idea?', a: 'No. Repeating words or hiding them in white text can get an application rejected, and a human still reads the resume after the filter.' },
      { q: 'Can I check my match without making an account?', a: 'Yes. The ReWork fit check lists the skills your resume shows, the ones you show in other words, and the ones that are missing. It is free and saves nothing.' },
    ],
    cta: { label: 'Check my resume against a job', href: '/fit', secondaryLabel: 'Tailor it, free', secondaryHref: '/dashboard' },
  },
  {
    slug: 'ai-resume-tailor-without-lies',
    title: 'AI resume tailoring that does not make things up',
    h1: 'AI resume tailoring that does not make things up',
    description: 'Why general AI chatbots invent resume bullets, what to check before you send an AI-written resume, and a tailor that fact-checks every line against your original.',
    intro:
      'Ask a general chatbot to tailor your resume and it will often add a metric, a tool or a title you never had. That is a problem the first time someone asks about it in an interview.',
    steps: [
      { title: 'Know the failure mode', body: 'Chatbots are built to be helpful, so they fill gaps. A job asks for SQL, your resume does not mention it, and a confident bullet appears.' },
      { title: 'Check every number', body: 'Each figure in the new version should appear in your original. If a percentage or dollar amount is new, it was invented.' },
      { title: 'Check every tool and title', body: 'Same rule: nothing new unless you can show where it came from.' },
      { title: 'Use a tool that does the check for you', body: 'ReWork compares each rewritten line to your original resume, takes out what it cannot support, and lists the claims it left out so you can add real evidence if you have it.' },
      { title: 'Keep the final say', body: 'Accept or revert any change line by line. The resume you send should read like you on a good day.' },
    ],
    example: {
      job: 'Junior Data Analyst',
      before: 'Treasurer of the business club, 60 members. Kept track of the budget in a spreadsheet, noticed we were overspending on events, made a chart for the board, and event costs dropped $1,200 a semester.',
      after: 'Analyzed the budget of a 60-member club in spreadsheets, charted event spending for the board, and flagged overspending that cut event costs $1,200 a semester.',
      why: 'Every number (60, $1,200) was already in the original. The posting also asks for SQL; the resume does not show it, so it was left out and listed instead.',
    },
    faqs: [
      { q: 'Is it safe to use AI on a resume?', a: 'It is safe if you verify the output. Unverified AI text is the risk, not AI itself.' },
      { q: 'How does ReWork stop invented claims?', a: 'Every rewrite is checked against your original resume. Numbers, titles, dates and employers must already be there, and anything unsupported is removed and reported.' },
      { q: 'What does it cost?', a: `${FREE_TAILORS_PER_MONTH} tailors a month are free. Paid plans exist for a longer search; see the pricing page.` },
    ],
    cta: CTA,
  },
  {
    slug: 'is-my-resume-a-good-fit-for-this-job',
    title: 'Is my resume a good fit for this job? Check it in 30 seconds',
    h1: 'Is your resume a good fit for this job?',
    description: 'A quick way to tell whether to apply: compare the job\'s required skills with what your resume actually shows. Free fit check, no sign-up, your resume is never saved.',
    intro:
      'Applying takes time you could spend on better matches. Before you spend it, compare the posting to your resume and decide with real numbers.',
    steps: [
      { title: 'List the must-haves', body: 'Requirements the posting calls required, plus the skills it repeats. Ignore the nice-to-haves for the first pass.' },
      { title: 'Score yourself on each', body: 'Shown clearly on your resume, shown in other words, or not shown. Be honest: the recruiter will be.' },
      { title: 'Look at the share you cover', body: 'Covering most of the must-haves with a few rewordable gaps is a good bet. Missing several core skills is a stretch role.' },
      { title: 'Check the posting itself', body: 'Is it still open on the employer\'s own board? Does it show scam or ghost-job signs? ReWork\'s job check does that in one paste.' },
      { title: 'Spend your effort where it pays', body: 'Tailor for the strong fits, send a lighter version to the stretches, skip the long shots.' },
    ],
    example: {
      job: 'Marketing Operations Associate',
      before: 'Skills shown: campaign reporting, HubSpot, email. Missing: Salesforce, SQL.',
      after: 'Covers 6 of 9 must-haves, 1 more in other words, 2 to learn.',
      why: 'That reads as a good fit. The missing two are worth naming honestly in a cover letter.',
    },
    faqs: [
      { q: 'Does the fit check store my resume?', a: 'No. It is free, needs no account, and saves nothing.' },
      { q: 'What is a good match score?', a: 'Treat it as a guide, not a verdict. Above two thirds of the must-haves covered is a strong application; below a third is a long shot.' },
      { q: 'Can it tell me if the job is fake?', a: 'The separate job check looks for scam signs, ghost-job signs and whether the role is still on the employer\'s board. Also free, no sign-up.' },
    ],
    cta: { label: 'Take my measurements', href: '/fit', secondaryLabel: 'Check if the job is real', secondaryHref: '/check' },
  },
]

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug)
