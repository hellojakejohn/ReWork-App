// A sample resume and job post for the free /fit check, for visitors with nothing to paste
// (on a phone, at a desk without their file). Same story as the landing page's example
// (src/components/site/landing-example.ts): a restaurant general manager looking at an
// operations coordinator job. Every fact is made up on purpose; nothing here is a real person.
export const FIT_SAMPLE_RESUME = `Marcus Webb
General Manager, Harbor Street Grill
Saint Paul, MN

Summary
Restaurant GM, 6 years running a busy dining room. Good with people, fast on my feet, keep costs down.

Experience
General Manager, Harbor Street Grill (2020 to present)
- Ran BOH ordering with our 5 food and bev vendors. Never 86'd anything on a Friday night.
- Did the schedule for all 28 FOH and BOH staff and covered call-outs.
- Dealt with angry guests and comps, kept our Google rating at 4.6.
- Counted inventory weekly and kept food cost under budget.

Assistant Manager, Lakeside Tavern (2018 to 2020)
- Opened and closed the restaurant, balanced the till and wrote the daily report.
- Trained new hires on the floor and the POS.

Skills
Scheduling, ordering, inventory, cost control, staff training, guest relations, POS
`

export const FIT_SAMPLE_JOB = `Operations Coordinator, Cedar Row Property Management

We manage apartment communities across the Twin Cities and are hiring an Operations Coordinator to keep our day-to-day running smoothly.

What you will do
- Coordinate vendors and schedule maintenance and repair visits
- Track supplies and inventory for our properties
- Manage schedules and coordinate coverage for the on-site team
- Handle resident escalations calmly and follow them through
- Enter and close out work orders in our property management software
- Prepare simple weekly reports for the regional manager

What we are looking for
- 2+ years in operations, hospitality, or property management
- Strong vendor coordination and scheduling skills
- Comfortable with cost control and basic budgeting
- Experience with work order systems or property management software is a plus
- Clear, friendly communication
`

const same = (a: string, b: string) => a.trim() === b.trim()

/**
 * What of a /fit check may follow the visitor into their new account. "Try a sample" fills a
 * made-up resume (Marcus Webb) and job; carrying those through sign-in parsed Marcus into the
 * new user's account as their resume. The sample pieces stay behind; real ones still go.
 */
export function realFitInput(job: string, resumeText: string): { job: string; resumeText: string } {
  return { job: same(job, FIT_SAMPLE_JOB) ? '' : job, resumeText: same(resumeText, FIT_SAMPLE_RESUME) ? '' : resumeText }
}
