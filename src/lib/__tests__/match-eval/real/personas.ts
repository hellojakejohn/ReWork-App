// Personas for the real-posting samples (sample-*.txt: random job posts from the jobs table,
// title | location | R if remote). `yes` = the sample row numbers a careful recruiter would show
// this person; every other row is a "no". Labelled BEFORE the matcher was run on the sample.
import type { Persona } from '../cases'

export interface RealPersona extends Omit<Persona, 'jobs'> {
  yes: number[]
}

export const REAL_A: RealPersona[] = [
  { id: 'knoxville-driver', home: 'Knoxville, TN', years: 2, latestTitle: 'Delivery Driver', targets: ['Delivery Driver', 'Pizza Delivery Driver'], workplace: 'near', yes: [38, 181] },
  { id: 'raleigh-cs', home: 'Raleigh, NC', years: 3, latestTitle: 'Customer Service Representative', targets: ['Customer Service Representative'], workplace: 'both', yes: [173] },
  { id: 'sf-swe', home: 'San Francisco, CA', years: 4, latestTitle: 'Software Engineer', targets: ['Software Engineer'], workplace: 'both', levels: ['mid', 'senior'], yes: [97, 138, 139, 122, 9] },
  { id: 'atlanta-rn', home: 'Atlanta, GA', years: 5, latestTitle: 'Registered Nurse', targets: ['Registered Nurse'], workplace: 'near', yes: [57] },
  { id: 'mn-therapist', home: 'Saint Paul, MN', years: 6, latestTitle: 'Mental Health Therapist', targets: ['Mental Health Therapist', 'Licensed Therapist'], workplace: 'both', yes: [61] },
  { id: 'india-hr', home: 'Pune, India', years: 4, latestTitle: 'HR Executive', targets: ['HR Generalist', 'HR Business Partner'], workplace: 'remote', yes: [27] },
  { id: 'poland-controls', home: 'Warsaw, Poland', years: 5, latestTitle: 'Internal Auditor', targets: ['Internal Controls Specialist', 'Auditor'], workplace: 'remote', yes: [17] },
  { id: 'ph-analyst', home: 'Muntinlupa, Philippines', years: 4, latestTitle: 'Data Analyst', targets: ['Data Analyst', 'Software Developer'], workplace: 'both', levels: ['mid', 'senior'], yes: [21, 24] },
  { id: 'chicago-ae', home: 'Chicago, IL', years: 3, latestTitle: 'Account Executive', targets: ['Account Executive'], workplace: 'both', levels: ['mid', 'senior'], yes: [71, 159, 160] },
  { id: 'vegas-assistant-manager', home: 'Las Vegas, NV', years: 3, latestTitle: 'Assistant Manager', targets: ['Assistant Manager', 'Shift Leader'], workplace: 'near', yes: [68] },
  { id: 'toronto-curriculum', home: 'Toronto, Canada', years: 5, latestTitle: 'Teacher', targets: ['Curriculum Developer', 'Instructional Designer'], workplace: 'remote', yes: [51] },
  { id: 'chicago-scientist', home: 'Waukegan, IL', years: 3, latestTitle: 'Research Associate', targets: ['Associate Scientist', 'Research Scientist'], workplace: 'near', yes: [106] },
  { id: 'london-sales', home: 'London, UK', years: 4, latestTitle: 'Sales Executive', targets: ['Sales Executive', 'Account Executive'], workplace: 'both', yes: [137] },
  { id: 'des-moines-security', home: 'Des Moines, IA', years: 2, latestTitle: 'Security Guard', targets: ['Transportation Security Officer', 'Security Officer'], workplace: 'near', yes: [34] },
  { id: 'denver-marketing', home: 'Denver, CO', years: 8, latestTitle: 'Marketing Manager', targets: ['Marketing Manager', 'Content Marketing Manager'], workplace: 'remote', levels: ['manager', 'senior'], yes: [166] },
  { id: 'nyc-designer', home: 'New York, NY', years: 7, latestTitle: 'Product Designer', targets: ['Product Designer'], workplace: 'both', levels: ['mid', 'senior', 'staff'], yes: [133, 164] },
  { id: 'fargo-cook', home: 'Fargo, ND', years: 3, latestTitle: 'Line Cook', targets: ['Cook', 'Line Cook'], workplace: 'near', yes: [30] },
  { id: 'mexico-pm', home: 'Mexico City, Mexico', years: 3, latestTitle: 'Project Coordinator', targets: ['Project Manager', 'Associate Project Manager'], workplace: 'remote', yes: [224] },
]
