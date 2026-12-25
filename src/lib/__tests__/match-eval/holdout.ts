// HELD-OUT personas: written before the title-family table existed and not tuned against.
// If a case here fails, fix the table in general terms (a family, a rule), never by adding
// the exact title. Verdicts are a careful recruiter's.
import type { Persona } from './cases'

export const HOLDOUT: Persona[] = [
  {
    id: 'paralegal',
    home: 'Atlanta, GA',
    years: 4,
    latestTitle: 'Paralegal',
    targets: [
      'Paralegal',
      'Legal Assistant'
    ],
    workplace: 'both',
        jobs: [
      {
        title: 'Legal Assistant',
        location: 'Atlanta, GA',
        want: 'yes',
      },
      {
        title: 'Litigation Paralegal',
        location: 'Atlanta, GA',
        want: 'yes',
      },
      {
        title: 'Legal Secretary',
        location: 'Atlanta, GA',
        want: 'yes',
      },
      {
        title: 'Corporate Paralegal',
        location: 'Remote',
        want: 'yes',
        remote: true
      },
      {
        title: 'Associate Attorney',
        location: 'Atlanta, GA',
        want: 'no',
      },
      {
        title: 'Medical Assistant',
        location: 'Atlanta, GA',
        want: 'no',
      },
      {
        title: 'Executive Assistant',
        location: 'Atlanta, GA',
        want: 'no',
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
    id: 'cna',
    home: 'Houston, TX',
    years: 2,
    latestTitle: 'Certified Nursing Assistant',
    targets: [
      'Certified Nursing Assistant',
      'Patient Care Technician'
    ],
    workplace: 'near',
        jobs: [
      {
        title: 'CNA',
        location: 'Houston, TX',
        want: 'yes',
      },
      {
        title: 'Patient Care Technician',
        location: 'Houston, TX',
        want: 'yes',
      },
      {
        title: 'Nursing Assistant',
        location: 'Houston, TX',
        want: 'yes',
      },
      {
        title: 'Home Health Aide',
        location: 'Houston, TX',
        want: 'yes',
      },
      {
        title: 'Registered Nurse',
        location: 'Houston, TX',
        want: 'no',
      },
      {
        title: 'Phlebotomist',
        location: 'Houston, TX',
        want: 'no',
      },
      {
        title: 'Medical Assistant',
        location: 'Houston, TX',
        want: 'no',
      },
      {
        title: 'Account Executive',
        location: 'Houston, TX',
        want: 'no',
      }
    ]
  },
  {
    id: 'barista-lead',
    home: 'Seattle, WA',
    years: 3,
    latestTitle: 'Barista',
    targets: [
      'Shift Supervisor',
      'Barista'
    ],
    workplace: 'near',
        jobs: [
      {
        title: 'Barista',
        location: 'Seattle, WA',
        want: 'yes',
      },
      {
        title: 'Shift Supervisor',
        location: 'Seattle, WA',
        want: 'yes',
      },
      {
        title: 'Cafe Shift Lead',
        location: 'Seattle, WA',
        want: 'yes',
      },
      {
        title: 'Store Manager',
        location: 'Seattle, WA',
        want: 'no',
      },
      {
        title: 'Line Cook',
        location: 'Seattle, WA',
        want: 'no',
      },
      {
        title: 'Bartender',
        location: 'Seattle, WA',
        want: 'no',
      },
      {
        title: 'Warehouse Supervisor',
        location: 'Seattle, WA',
        want: 'no',
      }
    ]
  },
  {
    id: 'electrician',
    home: 'Cleveland, OH',
    years: 1,
    latestTitle: 'Electrical Apprentice',
    targets: [
      'Electrician',
      'Electrical Apprentice'
    ],
    workplace: 'near',
    levels: [
      'junior',
      'mid'
    ],
    jobs: [
      {
        title: 'Journeyman Electrician',
        location: 'Cleveland, OH',
        want: 'yes',
      },
      {
        title: 'Electrician Helper',
        location: 'Cleveland, OH',
        want: 'yes',
      },
      {
        title: 'Electrical Technician',
        location: 'Cleveland, OH',
        want: 'yes',
      },
      {
        title: 'Electrician',
        location: 'Cleveland, OH',
        want: 'yes',
      },
      {
        title: 'Plumber',
        location: 'Cleveland, OH',
        want: 'no',
      },
      {
        title: 'HVAC Technician',
        location: 'Cleveland, OH',
        want: 'no',
      },
      {
        title: 'Electrical Engineer',
        location: 'Cleveland, OH',
        want: 'no',
      },
      {
        title: 'Master Electrician',
        location: 'Cleveland, OH',
        want: 'no',
      }
    ]
  },
  {
    id: 'driver',
    home: 'Dallas, TX',
    years: 6,
    latestTitle: 'Truck Driver',
    targets: [
      'CDL Truck Driver',
      'Delivery Driver'
    ],
    workplace: 'near',
        jobs: [
      {
        title: 'Delivery Driver',
        location: 'Dallas, TX',
        want: 'yes',
      },
      {
        title: 'Class A Truck Driver',
        location: 'Dallas, TX',
        want: 'yes',
      },
      {
        title: 'Local CDL Driver',
        location: 'Dallas, TX',
        want: 'yes',
      },
      {
        title: 'Courier',
        location: 'Dallas, TX',
        want: 'yes',
      },
      {
        title: 'Warehouse Associate',
        location: 'Dallas, TX',
        want: 'no',
      },
      {
        title: 'Dispatcher',
        location: 'Dallas, TX',
        want: 'no',
      },
      {
        title: 'Forklift Operator',
        location: 'Dallas, TX',
        want: 'no',
      },
      {
        title: 'Driver Recruiter',
        location: 'Dallas, TX',
        want: 'no',
      }
    ]
  },
  {
    id: 'india-data-analyst',
    home: 'Pune, India',
    years: 1,
    latestTitle: 'Data Analyst',
    targets: [
      'Data Analyst',
      'Business Analyst'
    ],
    workplace: 'both',
    levels: [
      'junior',
      'mid'
    ],
    jobs: [
      {
        title: 'Data Analyst',
        location: 'Pune, India',
        want: 'yes',
      },
      {
        title: 'Business Intelligence Analyst',
        location: 'Remote - India',
        want: 'yes',
        remote: true
      },
      {
        title: 'Reporting Analyst',
        location: 'Mumbai, India',
        want: 'yes',
      },
      {
        title: 'Business Analyst',
        location: 'Remote - APAC',
        want: 'yes',
        remote: true
      },
      {
        title: 'Senior Data Analyst',
        location: 'Pune, India',
        want: 'no',
      },
      {
        title: 'Financial Analyst',
        location: 'Pune, India',
        want: 'no',
      },
      {
        title: 'Data Entry Clerk',
        location: 'Pune, India',
        want: 'no',
      },
      {
        title: 'Data Analyst',
        location: 'New York, NY',
        want: 'no',
      }
    ]
  },
  {
    id: 'ph-social',
    home: 'Manila, Philippines',
    years: 3,
    latestTitle: 'Social Media Manager',
    targets: [
      'Social Media Manager',
      'Community Manager'
    ],
    workplace: 'remote',
        jobs: [
      {
        title: 'Social Media Manager',
        location: 'Remote - APAC',
        want: 'yes',
        remote: true
      },
      {
        title: 'Community Manager',
        location: 'Remote - Worldwide',
        want: 'yes',
        remote: true
      },
      {
        title: 'Social Media Specialist',
        location: 'Remote - Philippines',
        want: 'yes',
        remote: true
      },
      {
        title: 'Content Creator',
        location: 'Remote - Worldwide',
        want: 'yes',
        remote: true
      },
      {
        title: 'Virtual Assistant',
        location: 'Remote - Worldwide',
        want: 'no',
        remote: true
      },
      {
        title: 'Graphic Designer',
        location: 'Remote - APAC',
        want: 'no',
        remote: true
      },
      {
        title: 'Social Media Manager',
        location: 'Remote (US only)',
        want: 'no',
        remote: true
      }
    ]
  },
  {
    id: 'br-procurement',
    home: 'Sao Paulo, Brazil',
    years: 5,
    latestTitle: 'Procurement Analyst',
    targets: [
      'Procurement Specialist',
      'Buyer'
    ],
    workplace: 'both',
        jobs: [
      {
        title: 'Purchasing Agent',
        location: 'Sao Paulo, Brazil',
        want: 'yes',
      },
      {
        title: 'Buyer',
        location: 'Remote - LATAM',
        want: 'yes',
        remote: true
      },
      {
        title: 'Sourcing Specialist',
        location: 'Sao Paulo, Brazil',
        want: 'yes',
      },
      {
        title: 'Procurement Analyst',
        location: 'Remote - Brazil',
        want: 'yes',
        remote: true
      },
      {
        title: 'Accounts Payable Clerk',
        location: 'Sao Paulo, Brazil',
        want: 'no',
      },
      {
        title: 'Sales Representative',
        location: 'Sao Paulo, Brazil',
        want: 'no',
      },
      {
        title: 'Procurement Specialist',
        location: 'Chicago, IL',
        want: 'no',
      }
    ]
  },
  {
    id: 're-assistant',
    home: 'Tampa, FL',
    years: 2,
    latestTitle: 'Real Estate Assistant',
    targets: [
      'Transaction Coordinator',
      'Real Estate Assistant'
    ],
    workplace: 'both',
        jobs: [
      {
        title: 'Transaction Coordinator',
        location: 'Tampa, FL',
        want: 'yes',
      },
      {
        title: 'Closing Coordinator',
        location: 'Remote',
        want: 'yes',
        remote: true
      },
      {
        title: 'Real Estate Coordinator',
        location: 'Tampa, FL',
        want: 'yes',
      },
      {
        title: 'Listing Coordinator',
        location: 'Tampa, FL',
        want: 'yes',
      },
      {
        title: 'Property Manager',
        location: 'Tampa, FL',
        want: 'no',
      },
      {
        title: 'Leasing Agent',
        location: 'Tampa, FL',
        want: 'no',
      },
      {
        title: 'Software Engineer',
        location: 'Tampa, FL',
        want: 'no',
      }
    ]
  },
  {
    id: 'pharm-tech',
    home: 'Boise, ID',
    years: 3,
    latestTitle: 'Pharmacy Technician',
    targets: [
      'Pharmacy Technician'
    ],
    workplace: 'near',
        jobs: [
      {
        title: 'Pharmacy Technician',
        location: 'Boise, ID',
        want: 'yes',
      },
      {
        title: 'Retail Pharmacy Technician',
        location: 'Boise, ID',
        want: 'yes',
      },
      {
        title: 'Pharmacy Assistant',
        location: 'Boise, ID',
        want: 'yes',
      },
      {
        title: 'Pharmacy Clerk',
        location: 'Boise, ID',
        want: 'yes',
      },
      {
        title: 'Pharmacist',
        location: 'Boise, ID',
        want: 'no',
      },
      {
        title: 'Medical Assistant',
        location: 'Boise, ID',
        want: 'no',
      },
      {
        title: 'Sales Associate',
        location: 'Boise, ID',
        want: 'no',
      }
    ]
  },
  {
    id: 'uk-teacher',
    home: 'Leeds, UK',
    years: 6,
    latestTitle: 'Primary School Teacher',
    targets: [
      'Primary School Teacher'
    ],
    workplace: 'near',
        jobs: [
      {
        title: 'Primary School Teacher',
        location: 'Leeds, UK',
        want: 'yes',
      },
      {
        title: 'Class Teacher',
        location: 'Leeds, UK',
        want: 'yes',
      },
      {
        title: 'KS2 Teacher',
        location: 'Leeds, UK',
        want: 'yes',
      },
      {
        title: 'Teaching Assistant',
        location: 'Leeds, UK',
        want: 'no',
      },
      {
        title: 'Headteacher',
        location: 'Leeds, UK',
        want: 'no',
      },
      {
        title: 'Software Engineer',
        location: 'Leeds, UK',
        want: 'no',
      },
      {
        title: 'Primary School Teacher',
        location: 'Dallas, TX',
        want: 'no',
      }
    ]
  },
  {
    id: 'lagos-service',
    home: 'Lagos, Nigeria',
    years: 2,
    latestTitle: 'Customer Service Representative',
    targets: [
      'Customer Service Representative'
    ],
    workplace: 'both',
        jobs: [
      {
        title: 'Call Center Agent',
        location: 'Lagos, Nigeria',
        want: 'yes',
      },
      {
        title: 'Customer Care Executive',
        location: 'Lagos, Nigeria',
        want: 'yes',
      },
      {
        title: 'Customer Support Agent',
        location: 'Remote - Africa',
        want: 'yes',
        remote: true
      },
      {
        title: 'Customer Service Representative',
        location: 'Lagos, Nigeria',
        want: 'yes',
      },
      {
        title: 'Sales Executive',
        location: 'Lagos, Nigeria',
        want: 'no',
      },
      {
        title: 'Customer Success Manager',
        location: 'Lagos, Nigeria',
        want: 'no',
      },
      {
        title: 'Backend Engineer',
        location: 'Remote - Africa',
        want: 'no',
        remote: true
      }
    ]
  }
]
