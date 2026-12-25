// HELD-OUT set 2: new fields and adversarial near-misses, written after the title families
// existed, scored once before any change. Same rule as holdout.ts: fix in general terms.
import type { Persona } from './cases'

export const HOLDOUT2: Persona[] = [
  {
    id: 'hotel-front-desk',
    home: 'Orlando, FL',
    years: 3,
    latestTitle: 'Front Desk Agent',
    targets: [
      'Front Desk Agent',
      'Guest Services Representative'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Hotel Receptionist',
        location: 'Orlando, FL',
        want: 'yes',
      },
      {
        title: 'Guest Services Agent',
        location: 'Orlando, FL',
        want: 'yes',
      },
      {
        title: 'Front Office Associate',
        location: 'Orlando, FL',
        want: 'yes',
      },
      {
        title: 'Concierge',
        location: 'Orlando, FL',
        want: 'yes',
      },
      {
        title: 'Housekeeper',
        location: 'Orlando, FL',
        want: 'no',
      },
      {
        title: 'Front End Developer',
        location: 'Orlando, FL',
        want: 'no',
      },
      {
        title: 'Hotel General Manager',
        location: 'Orlando, FL',
        want: 'no',
      },
      {
        title: 'Desk Side Support Technician',
        location: 'Orlando, FL',
        want: 'no',
      }
    ]
  },
  {
    id: 'mechanic',
    home: 'Detroit, MI',
    years: 5,
    latestTitle: 'Automotive Technician',
    targets: [
      'Automotive Technician',
      'Mechanic'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Auto Mechanic',
        location: 'Detroit, MI',
        want: 'yes',
      },
      {
        title: 'Diesel Mechanic',
        location: 'Detroit, MI',
        want: 'yes',
      },
      {
        title: 'Service Technician, Automotive',
        location: 'Detroit, MI',
        want: 'yes',
      },
      {
        title: 'Lube Technician',
        location: 'Detroit, MI',
        want: 'yes',
      },
      {
        title: 'Mechanical Engineer',
        location: 'Detroit, MI',
        want: 'no',
      },
      {
        title: 'Auto Parts Sales Associate',
        location: 'Detroit, MI',
        want: 'no',
      },
      {
        title: 'Service Advisor',
        location: 'Detroit, MI',
        want: 'no',
      },
      {
        title: 'IT Technician',
        location: 'Detroit, MI',
        want: 'no',
      }
    ]
  },
  {
    id: 'hr-recruiter',
    home: 'Charlotte, NC',
    years: 4,
    latestTitle: 'Recruiter',
    targets: [
      'Recruiter',
      'Talent Acquisition Specialist'
    ],
    workplace: 'both',
    jobs: [
      {
        title: 'Technical Recruiter',
        location: 'Remote',
        want: 'yes',
        remote: true
      },
      {
        title: 'Talent Acquisition Partner',
        location: 'Charlotte, NC',
        want: 'yes',
      },
      {
        title: 'Recruiting Coordinator',
        location: 'Charlotte, NC',
        want: 'yes',
      },
      {
        title: 'Corporate Recruiter',
        location: 'Charlotte, NC',
        want: 'yes',
      },
      {
        title: 'HR Generalist',
        location: 'Charlotte, NC',
        want: 'no',
      },
      {
        title: 'Payroll Specialist',
        location: 'Charlotte, NC',
        want: 'no',
      },
      {
        title: 'Sales Recruiter Trainee',
        location: 'Charlotte, NC',
        want: 'yes',
      },
      {
        title: 'Software Engineer',
        location: 'Remote',
        want: 'no',
        remote: true
      }
    ]
  },
  {
    id: 'kenya-accounts',
    home: 'Nairobi, Kenya',
    years: 3,
    latestTitle: 'Accounts Assistant',
    targets: [
      'Accounts Assistant',
      'Accounting Clerk'
    ],
    workplace: 'both',
    jobs: [
      {
        title: 'Bookkeeper',
        location: 'Nairobi, Kenya',
        want: 'yes',
      },
      {
        title: 'Accounts Payable Clerk',
        location: 'Nairobi, Kenya',
        want: 'yes',
      },
      {
        title: 'Accountant',
        location: 'Remote - Africa',
        want: 'yes',
        remote: true
      },
      {
        title: 'Finance Assistant',
        location: 'Nairobi, Kenya',
        want: 'yes',
      },
      {
        title: 'Account Manager',
        location: 'Nairobi, Kenya',
        want: 'no',
      },
      {
        title: 'Chief Accountant',
        location: 'Nairobi, Kenya',
        want: 'no',
      },
      {
        title: 'Software Engineer',
        location: 'Remote - Africa',
        want: 'no',
        remote: true
      },
      {
        title: 'Accounts Assistant',
        location: 'Austin, TX',
        want: 'no',
      }
    ]
  },
  {
    id: 'yoga-instructor',
    home: 'Boulder, CO',
    years: 6,
    latestTitle: 'Yoga Instructor',
    targets: [
      'Fitness Instructor',
      'Personal Trainer'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Personal Trainer',
        location: 'Boulder, CO',
        want: 'yes',
      },
      {
        title: 'Group Fitness Instructor',
        location: 'Boulder, CO',
        want: 'yes',
      },
      {
        title: 'Yoga Teacher',
        location: 'Boulder, CO',
        want: 'yes',
      },
      {
        title: 'Wellness Coach',
        location: 'Boulder, CO',
        want: 'yes',
      },
      {
        title: 'Physical Therapist',
        location: 'Boulder, CO',
        want: 'no',
      },
      {
        title: 'Gym Front Desk Associate',
        location: 'Boulder, CO',
        want: 'no',
      },
      {
        title: 'Driving Instructor',
        location: 'Boulder, CO',
        want: 'no',
      },
      {
        title: 'High School Teacher',
        location: 'Boulder, CO',
        want: 'no',
      }
    ]
  },
  {
    id: 'germany-engineer',
    home: 'Hamburg, Germany',
    years: 7,
    latestTitle: 'Mechanical Engineer',
    targets: [
      'Mechanical Engineer',
      'Design Engineer'
    ],
    workplace: 'both',
    jobs: [
      {
        title: 'Mechanical Design Engineer',
        location: 'Hamburg, Germany',
        want: 'yes',
      },
      {
        title: 'Maschinenbauingenieur / Mechanical Engineer',
        location: 'Hamburg, Germany',
        want: 'yes',
      },
      {
        title: 'Product Design Engineer',
        location: 'Remote - Europe',
        want: 'yes',
        remote: true
      },
      {
        title: 'R&D Engineer',
        location: 'Hamburg, Germany',
        want: 'yes',
      },
      {
        title: 'Software Engineer',
        location: 'Hamburg, Germany',
        want: 'no',
      },
      {
        title: 'Electrical Engineer',
        location: 'Hamburg, Germany',
        want: 'no',
      },
      {
        title: 'Sales Engineer',
        location: 'Hamburg, Germany',
        want: 'no',
      },
      {
        title: 'Mechanical Engineer',
        location: 'Houston, TX',
        want: 'no',
      }
    ]
  },
  {
    id: 'social-worker',
    home: 'Philadelphia, PA',
    years: 5,
    latestTitle: 'Social Worker',
    targets: [
      'Social Worker',
      'Case Manager'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Clinical Social Worker',
        location: 'Philadelphia, PA',
        want: 'yes',
      },
      {
        title: 'Behavioral Health Case Manager',
        location: 'Philadelphia, PA',
        want: 'yes',
      },
      {
        title: 'Child Welfare Caseworker',
        location: 'Philadelphia, PA',
        want: 'yes',
      },
      {
        title: 'Community Health Worker',
        location: 'Philadelphia, PA',
        want: 'yes',
      },
      {
        title: 'Legal Case Manager',
        location: 'Philadelphia, PA',
        want: 'no',
      },
      {
        title: 'Insurance Claims Case Manager',
        location: 'Philadelphia, PA',
        want: 'no',
      },
      {
        title: 'Software Engineer',
        location: 'Philadelphia, PA',
        want: 'no',
      },
      {
        title: 'Social Media Manager',
        location: 'Philadelphia, PA',
        want: 'no',
      }
    ]
  },
  {
    id: 'student-cs',
    home: 'Madison, WI',
    years: 0,
    latestTitle: 'Software Engineering Intern',
    targets: [
      'Software Engineer',
      'Backend Developer'
    ],
    workplace: 'both',
    levels: [
      'junior'
    ],
    jobs: [
      {
        title: 'Software Engineer I',
        location: 'Remote',
        want: 'yes',
        remote: true
      },
      {
        title: 'Junior Backend Developer',
        location: 'Madison, WI',
        want: 'yes',
      },
      {
        title: 'Software Developer',
        location: 'Remote',
        want: 'yes',
        remote: true
      },
      {
        title: 'Web Developer',
        location: 'Madison, WI',
        want: 'yes',
      },
      {
        title: 'Staff Software Engineer',
        location: 'Remote',
        want: 'no',
        remote: true
      },
      {
        title: 'Software Sales Representative',
        location: 'Madison, WI',
        want: 'no',
      },
      {
        title: 'Software Test Technician',
        location: 'Madison, WI',
        want: 'no',
      },
      {
        title: 'Engineering Manager',
        location: 'Remote',
        want: 'no',
        remote: true
      }
    ]
  }
]
