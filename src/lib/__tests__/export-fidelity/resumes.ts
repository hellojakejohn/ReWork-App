// Made-up resumes for the export checks: long, thin, accented, two pages, awkward strings.
import type { ParsedResume } from '@/types/parsed-resume'

const base = (over: Partial<ParsedResume> & { contact: ParsedResume['contact'] }): ParsedResume => ({
  summary: '',
  skills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
  extraSections: [],
  ...over,
})

const bullet = (n: number) =>
  `Delivered initiative ${n}: cut cycle time by ${10 + n}% across 4 teams by rewriting the intake process, adding dashboards for leadership, and training 12 new hires on the revised workflow.`

const role = (i: number, bullets: number) => ({
  id: `exp_${i}`,
  title: `Senior Operations Manager ${i}`,
  company: `Northwind Logistics ${i}`,
  location: 'Saint Paul, MN',
  startDate: `${2024 - i * 2}-01`,
  endDate: i === 1 ? '' : `${2025 - i * 2}-12`,
  current: i === 1,
  bullets: Array.from({ length: bullets }, (_, b) => bullet(i * 10 + b)),
})

export const RESUMES: Record<string, ParsedResume> = {
  thin: base({
    contact: { fullName: 'Sam Lee', headline: '', email: 'sam@example.com', phone: '', location: '', links: [] },
    experience: [{ id: 'exp_1', title: 'Cashier', company: 'Corner Market', location: '', startDate: '2023', endDate: '', current: true, bullets: ['Ran the register'] }],
  }),
  oneLine: base({ contact: { fullName: 'Q', headline: '', email: '', phone: '', location: '', links: [] } }),
  accented: base({
    contact: { fullName: 'José Núñez-Ångström', headline: 'Ingeniero de Software', email: 'jose.nunez@example.com', phone: '+34 600 123 456', location: 'Zürich, Switzerland', links: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/jose-nunez' }] },
    summary: 'Ingeniero con experiencia en sistemas distribuidos, café y señalización. Dvořák, Łukasz, Trần Văn Đức, Анна Иванова and Αθηνά all worked with me.',
    skills: [{ group: 'Lenguajes', items: ['TypeScript', 'Español', 'Français'] }],
    experience: [{ id: 'exp_1', title: 'Líder Técnico', company: 'Crédito Ágil S.A.', location: 'Málaga', startDate: '2019-03', endDate: '', current: true, bullets: ['Reduje la latencia un 35% en el módulo de préstamos', 'Coordiné a 6 ingenieros en Zürich y Kraków'] }],
    education: [{ id: 'edu_1', school: 'Universität Zürich', credential: 'Diplom', field: 'Informatik', startDate: '2011', endDate: '2016', details: ['Beca de excelencia'] }],
  }),
  cjkAndCyrillic: base({
    contact: { fullName: 'Анна Иванова', headline: 'Руководитель проектов', email: 'anna@example.com', phone: '', location: 'Москва', links: [] },
    experience: [{ id: 'exp_1', title: 'Менеджер', company: 'ООО Ромашка', location: '', startDate: '2018', endDate: '2024', current: false, bullets: ['Увеличила выручку на 20%', 'Руководила командой из 8 человек'] }],
  }),
  longOnePage: base({
    contact: { fullName: 'Morgan Ellis', headline: 'Operations Leader', email: 'morgan.ellis@example.com', phone: '(612) 555-0100', location: 'Minneapolis, MN', links: [{ label: 'LinkedIn', url: 'linkedin.com/in/morganellis' }] },
    summary: 'Operations leader with 12 years running warehouses, fleets and customer support teams.',
    skills: [{ group: 'Tools', items: ['Excel', 'SQL', 'Tableau', 'SAP'] }],
    experience: [role(1, 4), role(2, 3)],
    education: [{ id: 'edu_1', school: 'University of Minnesota', credential: 'B.S.', field: 'Business', startDate: '2008', endDate: '2012', details: [] }],
  }),
  twoPages: base({
    contact: { fullName: 'Priya Raman', headline: 'Program Director', email: 'priya.raman@example.com', phone: '(651) 555-0199', location: 'Saint Paul, MN', links: [{ label: 'LinkedIn', url: 'https://linkedin.com/in/priyaraman' }, { label: 'Site', url: 'priya.example.com' }] },
    summary: 'Program director who has launched 30 products and led 80 people. '.repeat(3).trim(),
    skills: [{ group: 'Leadership', items: ['Roadmaps', 'Budgets', 'Hiring', 'Coaching'] }, { group: 'Tools', items: ['Jira', 'Excel', 'Looker'] }],
    experience: [role(1, 6), role(2, 6), role(3, 6), role(4, 6), role(5, 5)],
    projects: [{ id: 'proj_1', name: 'Warehouse Dashboard', url: 'github.com/priya/dash', dates: '2022', bullets: ['Built a live inventory board', 'Cut stockouts 18%'], tech: ['React', 'Postgres'] }],
    education: [{ id: 'edu_1', school: 'Carleton College', credential: 'B.A.', field: 'Economics', startDate: '2004', endDate: '2008', details: ['Magna cum laude', 'Varsity captain'] }],
    certifications: [{ name: 'PMP', issuer: 'PMI', date: '2015' }, { name: 'Six Sigma Black Belt', issuer: '', date: '' }],
    extraSections: [{ heading: 'Volunteering', items: ['Food bank board member, 2019 to present', 'Mentored 12 students'] }],
  }),
  awkwardStrings: base({
    contact: { fullName: 'R&D "Pat" O\u2019Neil', headline: 'Engineer \u2014 Platform & Tools', email: 'pat+resume@example.com', phone: '', location: 'Remote', links: [{ label: 'Portfolio', url: 'https://example.com/a/very/long/path/that/never/breaks/' + 'x'.repeat(40) }] },
    summary: 'Built 50% faster pipelines; saved $1.2M/yr (#1 in region) at A&B Corp. C++/C#/F# fan. 100% remote.',
    skills: [{ group: '', items: ['C++', 'C#', 'F#', 'Node.js', 'CI/CD'] }],
    experience: [{ id: 'exp_1', title: 'Staff Engineer', company: 'A&B Corp.', location: '', startDate: '2020', endDate: '', current: true, bullets: ['Shipped a ' + 'supercalifragilisticexpialidocious'.repeat(4) + ' scheduler', '', '   ', 'Wrote 4,000 tests; reached 99.9% uptime'] }],
    projects: [{ id: 'proj_1', name: 'Mega Project', url: 'https://github.com/pat/' + 'long-repo-name-'.repeat(6), dates: '', bullets: ['Open source'], tech: [] }],
  }),
}
