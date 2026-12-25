// Synthetic match-eval set (no real users). Each persona names the titles they search for and a
// list of job posts (title + place) with the verdict a careful recruiter would give:
//   'yes'  = belongs on their list   'no' = must not make the list
// The runner (match-eval.test.ts) applies the free gate from src/lib/feed (title field, level,
// place). The paid Job match (keywords) is not exercised here. Add personas, don't edit verdicts
// to make a failure pass.
export type Verdict = 'yes' | 'no'
export interface EvalJob {
  title: string
  location: string
  remote?: boolean
  want: Verdict
  note?: string
}
export interface Persona {
  id: string
  /** Where they live (resume contact.location). */
  home: string
  years: number
  latestTitle: string
  /** What they typed in the fitting. */
  targets: string[]
  workplace: 'remote' | 'near' | 'both'
  levels?: ('junior' | 'mid' | 'senior' | 'manager' | 'staff' | 'director' | 'founding')[]
  jobs: EvalJob[]
}

export const PERSONAS: Persona[] = [
  {
    id: 'rn-to-case-manager',
    home: 'Saint Paul, MN',
    years: 6,
    latestTitle: 'Registered Nurse',
    targets: ['Case Manager', 'Care Coordinator'],
    workplace: 'near',
    jobs: [
      { title: 'RN Case Manager', location: 'Minneapolis, MN', want: 'yes' },
      { title: 'Care Coordinator, Primary Care', location: 'Saint Paul, MN', want: 'yes' },
      { title: 'Utilization Review Nurse Case Manager', location: 'Bloomington, MN', want: 'yes' },
      { title: 'Social Services Case Manager', location: 'Saint Paul, MN', want: 'yes', note: 'same role word, plausible' },
      { title: 'Legal Case Manager', location: 'Saint Paul, MN', want: 'no' },
      { title: 'Customer Success Manager', location: 'Minneapolis, MN', want: 'no' },
      { title: 'Software Engineer', location: 'Minneapolis, MN', want: 'no' },
      { title: 'Registered Nurse, Med Surg', location: 'Saint Paul, MN', want: 'no', note: 'not what they asked for' },
    ],
  },
  {
    id: 'retail-to-ops-coordinator',
    home: 'Columbus, OH',
    years: 4,
    latestTitle: 'Store Manager',
    targets: ['Operations Coordinator'],
    workplace: 'both',
    jobs: [
      { title: 'Operations Coordinator', location: 'Columbus, OH', want: 'yes' },
      { title: 'Operations Associate', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Business Operations Coordinator', location: 'Remote - US', remote: true, want: 'yes' },
      { title: 'Operations Specialist', location: 'Columbus, OH', want: 'yes' },
      { title: 'Recruiting Coordinator', location: 'Columbus, OH', want: 'no' },
      { title: 'Marketing Coordinator', location: 'Remote', remote: true, want: 'no' },
      { title: 'Director of Operations', location: 'Columbus, OH', want: 'no', note: 'level far above' },
      { title: 'Machine Learning Engineer', location: 'Remote', remote: true, want: 'no' },
    ],
  },
  {
    id: 'new-grad-marketing',
    home: 'Austin, TX',
    years: 0,
    latestTitle: 'Marketing Intern',
    targets: ['Marketing Coordinator', 'Social Media Specialist'],
    workplace: 'both',
    levels: ['junior'],
    jobs: [
      { title: 'Marketing Coordinator', location: 'Austin, TX', want: 'yes' },
      { title: 'Junior Social Media Manager', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Social Media Specialist', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Marketing Associate', location: 'Austin, TX', want: 'yes' },
      { title: 'Content Marketing Intern', location: 'Austin, TX', want: 'yes' },
      { title: 'Senior Marketing Manager', location: 'Austin, TX', want: 'no' },
      { title: 'VP of Marketing', location: 'Remote', remote: true, want: 'no' },
      { title: 'Staff Accountant', location: 'Austin, TX', want: 'no' },
    ],
  },
  {
    id: 'teacher-to-instructional-designer',
    home: 'Denver, CO',
    years: 8,
    latestTitle: 'High School Teacher',
    targets: ['Instructional Designer'],
    workplace: 'remote',
    jobs: [
      { title: 'Instructional Designer', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Learning Experience Designer', location: 'Remote', remote: true, want: 'yes', note: 'same job, different words' },
      { title: 'Curriculum Developer', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Learning and Development Specialist', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Product Designer', location: 'Remote', remote: true, want: 'no' },
      { title: 'Graphic Designer', location: 'Remote', remote: true, want: 'no' },
      { title: 'High School Math Teacher', location: 'Denver, CO', want: 'no' },
    ],
  },
  {
    id: 'accountant',
    home: 'Chicago, IL',
    years: 3,
    latestTitle: 'Staff Accountant',
    targets: ['Accountant', 'Senior Accountant'],
    workplace: 'both',
    levels: ['mid', 'senior'],
    jobs: [
      { title: 'Staff Accountant', location: 'Chicago, IL', want: 'yes' },
      { title: 'Senior Accountant', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Accounts Payable Specialist', location: 'Chicago, IL', want: 'yes', note: 'adjacent finance role' },
      { title: 'Accounting Manager', location: 'Chicago, IL', want: 'no', note: 'a step above' },
      { title: 'Controller', location: 'Chicago, IL', want: 'no' },
      { title: 'Account Executive', location: 'Chicago, IL', want: 'no', note: 'sales, shares "account"' },
      { title: 'Account Manager', location: 'Remote', remote: true, want: 'no' },
    ],
  },
  {
    id: 'warehouse-to-logistics',
    home: 'Memphis, TN',
    years: 5,
    latestTitle: 'Warehouse Lead',
    targets: ['Logistics Coordinator', 'Supply Chain Analyst'],
    workplace: 'near',
    jobs: [
      { title: 'Logistics Coordinator', location: 'Memphis, TN', want: 'yes' },
      { title: 'Supply Chain Analyst', location: 'Memphis, TN', want: 'yes' },
      { title: 'Transportation Coordinator', location: 'Memphis, TN', want: 'yes' },
      { title: 'Inventory Control Analyst', location: 'Memphis, TN', want: 'yes' },
      { title: 'Dispatcher', location: 'Memphis, TN', want: 'yes', note: 'logistics adjacent' },
      { title: 'Data Analyst', location: 'Memphis, TN', want: 'no' },
      { title: 'Recruiting Coordinator', location: 'Memphis, TN', want: 'no' },
      { title: 'Logistics Coordinator', location: 'Dallas, TX', want: 'no', note: 'on-site far from home' },
    ],
  },
  {
    id: 'nigeria-support',
    home: 'Lagos, Nigeria',
    years: 2,
    latestTitle: 'Customer Support Agent',
    targets: ['Customer Success Associate', 'Customer Support Specialist'],
    workplace: 'remote',
    jobs: [
      { title: 'Customer Support Specialist', location: 'Remote - Africa', remote: true, want: 'yes' },
      { title: 'Customer Success Associate', location: 'Remote - EMEA', remote: true, want: 'yes' },
      { title: 'Customer Support Agent', location: 'Lagos, Nigeria', remote: true, want: 'yes' },
      { title: 'Customer Support Specialist', location: 'Worldwide', remote: true, want: 'yes' },
      { title: 'Customer Support Specialist', location: 'Remote (US only)', remote: true, want: 'no' },
      { title: 'Customer Support Specialist', location: 'Austin, TX', remote: true, want: 'no', note: 'remote flag but a US city' },
      { title: 'Backend Engineer', location: 'Remote - Africa', remote: true, want: 'no' },
    ],
  },
  {
    id: 'india-developer',
    home: 'Bengaluru, India',
    years: 1,
    latestTitle: 'Software Engineer Intern',
    targets: ['Software Engineer', 'Frontend Developer'],
    workplace: 'both',
    levels: ['junior'],
    jobs: [
      { title: 'Software Engineer', location: 'Bengaluru, India', want: 'yes' },
      { title: 'Frontend Developer', location: 'Remote - India', remote: true, want: 'yes' },
      { title: 'Software Engineer I', location: 'Hyderabad, India', want: 'yes' },
      { title: 'Software Engineer', location: 'Remote - APAC', remote: true, want: 'yes' },
      { title: 'Senior Software Engineer', location: 'Bengaluru, India', want: 'no' },
      { title: 'Software Engineer', location: 'San Francisco, CA', want: 'no' },
      { title: 'Software Engineer', location: 'Remote - Europe', remote: true, want: 'no' },
      { title: 'Staff Software Engineer', location: 'Remote - India', remote: true, want: 'no' },
    ],
  },
  {
    id: 'uk-hr',
    home: 'Manchester, UK',
    years: 6,
    latestTitle: 'HR Advisor',
    targets: ['HR Business Partner', 'People Operations Manager'],
    workplace: 'both',
    jobs: [
      { title: 'HR Business Partner', location: 'London, UK', want: 'yes', note: 'other city, same country, both workplace' },
      { title: 'People Operations Manager', location: 'Remote - EMEA', remote: true, want: 'yes' },
      { title: 'HR Advisor', location: 'Manchester, UK', want: 'yes' },
      { title: 'People Partner', location: 'Remote - Europe', remote: true, want: 'yes', note: 'same job, different words' },
      { title: 'HR Business Partner', location: 'Chicago, IL', want: 'no' },
      { title: 'Technical Recruiter', location: 'Remote - UK', remote: true, want: 'no' },
    ],
  },
  {
    id: 'career-changer-restaurant-to-tech-sales',
    home: 'Portland, OR',
    years: 9,
    latestTitle: 'Executive Chef',
    targets: ['Sales Development Representative', 'Account Executive'],
    workplace: 'remote',
    levels: ['junior', 'mid'],
    jobs: [
      { title: 'Sales Development Representative', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Business Development Representative', location: 'Remote', remote: true, want: 'yes', note: 'same job, different words' },
      { title: 'SDR', location: 'Remote - US', remote: true, want: 'yes' },
      { title: 'Account Executive, SMB', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Account Executive', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Senior Account Executive', location: 'Remote', remote: true, want: 'no' },
      { title: 'Account Manager', location: 'Remote', remote: true, want: 'no', note: 'post-sale, different job' },
      { title: 'Staff Accountant', location: 'Remote', remote: true, want: 'no' },
      { title: 'Executive Chef', location: 'Portland, OR', want: 'no' },
    ],
  },
  {
    id: 'senior-eng-manager',
    home: 'Seattle, WA',
    years: 14,
    latestTitle: 'Engineering Manager',
    targets: ['Engineering Manager', 'Director of Engineering'],
    workplace: 'both',
    levels: ['manager', 'director'],
    jobs: [
      { title: 'Engineering Manager', location: 'Seattle, WA', want: 'yes' },
      { title: 'Senior Engineering Manager', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Director of Engineering', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Head of Engineering', location: 'Seattle, WA', want: 'yes' },
      { title: 'Software Engineer', location: 'Seattle, WA', want: 'no' },
      { title: 'Engineering Intern', location: 'Seattle, WA', want: 'no' },
      { title: 'Product Manager', location: 'Seattle, WA', want: 'no' },
      { title: 'Construction Manager', location: 'Seattle, WA', want: 'no' },
    ],
  },
  {
    id: 'admin-assistant',
    home: 'Phoenix, AZ',
    years: 7,
    latestTitle: 'Executive Assistant',
    targets: ['Executive Assistant', 'Office Manager'],
    workplace: 'both',
    jobs: [
      { title: 'Executive Assistant', location: 'Phoenix, AZ', want: 'yes' },
      { title: 'Administrative Assistant', location: 'Phoenix, AZ', want: 'yes', note: 'close' },
      { title: 'Office Manager', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Executive Assistant to the CEO', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Medical Assistant', location: 'Phoenix, AZ', want: 'no' },
      { title: 'Assistant Store Manager', location: 'Phoenix, AZ', want: 'no' },
      { title: 'Teaching Assistant', location: 'Phoenix, AZ', want: 'no' },
    ],
  },
  {
    id: 'designer',
    home: 'Brooklyn, NY',
    years: 4,
    latestTitle: 'Graphic Designer',
    targets: ['Graphic Designer', 'Brand Designer'],
    workplace: 'both',
    jobs: [
      { title: 'Graphic Designer', location: 'New York, NY', want: 'yes' },
      { title: 'Brand Designer', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Visual Designer', location: 'New York, NY', want: 'yes' },
      { title: 'Marketing Designer', location: 'Remote', remote: true, want: 'yes' },
      { title: 'Product Designer', location: 'Remote', remote: true, want: 'no', note: 'UX is a different craft' },
      { title: 'Interior Designer', location: 'New York, NY', want: 'no' },
      { title: 'Fashion Designer', location: 'New York, NY', want: 'no' },
    ],
  },
  {
    id: 'bilingual-german',
    home: 'Berlin, Germany',
    years: 3,
    latestTitle: 'Projektkoordinatorin',
    targets: ['Project Coordinator', 'Project Manager'],
    workplace: 'both',
    jobs: [
      { title: 'Project Coordinator', location: 'Berlin, Germany', want: 'yes' },
      { title: 'Project Manager', location: 'Remote - Europe', remote: true, want: 'yes' },
      { title: 'Project Manager', location: 'Munich, Germany', want: 'yes' },
      { title: 'Project Manager', location: 'Remote - Germany', remote: true, want: 'yes' },
      { title: 'Project Manager', location: 'Remote (US)', remote: true, want: 'no' },
      { title: 'Project Manager', location: 'Boston, MA', want: 'no' },
      { title: 'Product Manager', location: 'Berlin, Germany', want: 'no' },
    ],
  },
]
