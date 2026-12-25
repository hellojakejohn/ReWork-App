// HELD-OUT set 3: smallest, written last, scored once after the families and the group/veto
// rules were final. This is the number to trust for how the gate does on fields it was not
// tuned against.
import type { Persona } from './cases'

export const HOLDOUT3: Persona[] = [
  {
    id: 'dental-hygienist',
    home: 'Omaha, NE',
    years: 4,
    latestTitle: 'Dental Hygienist',
    targets: [
      'Dental Hygienist',
      'Dental Assistant'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Registered Dental Hygienist',
        location: 'Omaha, NE',
        want: 'yes',
      },
      {
        title: 'Dental Assistant',
        location: 'Omaha, NE',
        want: 'yes',
      },
      {
        title: 'Dental Office Receptionist',
        location: 'Omaha, NE',
        want: 'no',
      },
      {
        title: 'Dentist',
        location: 'Omaha, NE',
        want: 'no',
      },
      {
        title: 'Medical Assistant',
        location: 'Omaha, NE',
        want: 'no',
      },
      {
        title: 'Dental Sales Representative',
        location: 'Omaha, NE',
        want: 'no',
      }
    ]
  },
  {
    id: 'chef-line',
    home: 'Nashville, TN',
    years: 6,
    latestTitle: 'Line Cook',
    targets: [
      'Line Cook',
      'Sous Chef'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Prep Cook',
        location: 'Nashville, TN',
        want: 'yes',
      },
      {
        title: 'Sous Chef',
        location: 'Nashville, TN',
        want: 'yes',
      },
      {
        title: 'Grill Cook',
        location: 'Nashville, TN',
        want: 'yes',
      },
      {
        title: 'Executive Chef',
        location: 'Nashville, TN',
        want: 'no',
      },
      {
        title: 'Server',
        location: 'Nashville, TN',
        want: 'no',
      },
      {
        title: 'Dishwasher',
        location: 'Nashville, TN',
        want: 'no',
      },
      {
        title: 'Cook County Auditor',
        location: 'Nashville, TN',
        want: 'no',
      }
    ]
  },
  {
    id: 'mx-marketing',
    home: 'Mexico City, Mexico',
    years: 3,
    latestTitle: 'Marketing Specialist',
    targets: [
      'Marketing Specialist',
      'Digital Marketing Specialist'
    ],
    workplace: 'both',
    jobs: [
      {
        title: 'Digital Marketing Analyst',
        location: 'Mexico City, Mexico',
        want: 'yes',
      },
      {
        title: 'Marketing Specialist',
        location: 'Remote - LATAM',
        want: 'yes',
        remote: true
      },
      {
        title: 'Growth Marketing Specialist',
        location: 'Remote - Mexico',
        want: 'yes',
        remote: true
      },
      {
        title: 'SEO Specialist',
        location: 'Mexico City, Mexico',
        want: 'yes',
      },
      {
        title: 'Marketing Specialist',
        location: 'Madrid, Spain',
        want: 'no',
      },
      {
        title: 'Sales Specialist',
        location: 'Mexico City, Mexico',
        want: 'no',
      },
      {
        title: 'Marketing Director',
        location: 'Mexico City, Mexico',
        want: 'no',
      },
      {
        title: 'Software Engineer',
        location: 'Remote - LATAM',
        want: 'no',
        remote: true
      }
    ]
  },
  {
    id: 'construction-pm',
    home: 'Phoenix, AZ',
    years: 9,
    latestTitle: 'Construction Project Manager',
    targets: [
      'Construction Project Manager',
      'Superintendent'
    ],
    workplace: 'near',
    jobs: [
      {
        title: 'Assistant Project Manager, Construction',
        location: 'Phoenix, AZ',
        want: 'yes',
      },
      {
        title: 'General Superintendent',
        location: 'Phoenix, AZ',
        want: 'yes',
      },
      {
        title: 'Construction Manager',
        location: 'Phoenix, AZ',
        want: 'yes',
      },
      {
        title: 'Project Manager, IT',
        location: 'Phoenix, AZ',
        want: 'no',
      },
      {
        title: 'Software Project Manager',
        location: 'Phoenix, AZ',
        want: 'no',
      },
      {
        title: 'Estimator',
        location: 'Phoenix, AZ',
        want: 'no',
      }
    ]
  },
  {
    id: 'au-nurse',
    home: 'Sydney, Australia',
    years: 5,
    latestTitle: 'Registered Nurse',
    targets: [
      'Registered Nurse',
      'Clinical Nurse'
    ],
    workplace: 'both',
    jobs: [
      {
        title: 'Registered Nurse - Emergency',
        location: 'Sydney, Australia',
        want: 'yes',
      },
      {
        title: 'Clinical Nurse Specialist',
        location: 'Sydney, Australia',
        want: 'yes',
      },
      {
        title: 'Enrolled Nurse',
        location: 'Sydney, Australia',
        want: 'no',
      },
      {
        title: 'Nurse Practitioner',
        location: 'Sydney, Australia',
        want: 'no',
      },
      {
        title: 'Registered Nurse',
        location: 'Remote (US only)',
        want: 'no',
        remote: true
      },
      {
        title: 'Nursing Student Placement',
        location: 'Sydney, Australia',
        want: 'no',
      }
    ]
  }
]
