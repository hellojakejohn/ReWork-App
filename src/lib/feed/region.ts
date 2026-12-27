// Where a person lives and which places a remote job is open to. Most of the pool is US
// boards, and "Remote" there usually means remote in the US. Someone in Italy or Mumbai
// should see the remote jobs that say Europe, India, EMEA or worldwide, not US-only ones.
import { usState } from './prefilter'

type Region = 'europe' | 'emea' | 'apac' | 'latam' | 'americas'

interface Country {
  code: string
  regions: Region[]
  /** Lowercase names, local spellings and big job cities. */
  names: string[]
}

const EU: Region[] = ['europe', 'emea']
const COUNTRIES: Country[] = [
  { code: 'ca', regions: ['americas'], names: ['canada', 'toronto', 'vancouver', 'montreal', 'mississauga', 'ottawa', 'calgary', 'ontario', 'british columbia', 'quebec', 'alberta'] },
  { code: 'gb', regions: EU, names: ['united kingdom', 'uk', 'england', 'scotland', 'wales', 'london', 'manchester', 'edinburgh', 'glasgow', 'bristol', 'cambridge, uk'] },
  { code: 'ie', regions: EU, names: ['ireland', 'dublin', 'cork'] },
  { code: 'de', regions: EU, names: ['germany', 'deutschland', 'berlin', 'munich', 'münchen', 'hamburg', 'frankfurt', 'cologne', 'köln'] },
  { code: 'fr', regions: EU, names: ['france', 'paris', 'lyon'] },
  { code: 'es', regions: EU, names: ['spain', 'españa', 'espana', 'barcelona', 'madrid', 'valencia'] },
  { code: 'it', regions: EU, names: ['italy', 'italia', 'milan', 'milano', 'rome', 'roma', 'turin', 'torino', 'venice', 'venezia', 'mestre', 'bologna', 'florence', 'firenze', 'naples', 'napoli'] },
  { code: 'nl', regions: EU, names: ['netherlands', 'amsterdam', 'rotterdam', 'utrecht', 'the hague'] },
  { code: 'pt', regions: EU, names: ['portugal', 'lisbon', 'lisboa', 'porto'] },
  { code: 'pl', regions: EU, names: ['poland', 'polska', 'warsaw', 'warszawa', 'krakow', 'kraków', 'wroclaw', 'wrocław'] },
  { code: 'ch', regions: EU, names: ['switzerland', 'zurich', 'zürich', 'geneva', 'basel'] },
  { code: 'at', regions: EU, names: ['austria', 'vienna', 'wien'] },
  { code: 'be', regions: EU, names: ['belgium', 'brussels'] },
  { code: 'se', regions: EU, names: ['sweden', 'stockholm'] },
  { code: 'dk', regions: EU, names: ['denmark', 'copenhagen'] },
  { code: 'no', regions: EU, names: ['norway', 'oslo'] },
  { code: 'fi', regions: EU, names: ['finland', 'helsinki'] },
  { code: 'hu', regions: EU, names: ['hungary', 'budapest'] },
  { code: 'cz', regions: EU, names: ['czech', 'czechia', 'prague'] },
  { code: 'ro', regions: EU, names: ['romania', 'bucharest'] },
  { code: 'gr', regions: EU, names: ['greece', 'athens'] },
  { code: 'ua', regions: EU, names: ['ukraine', 'kyiv', 'kiev'] },
  { code: 'ee', regions: EU, names: ['estonia', 'tallinn'] },
  { code: 'tr', regions: ['emea'], names: ['türkiye', 'turkiye', 'turkey', 'istanbul'] },
  { code: 'il', regions: ['emea'], names: ['israel', 'tel aviv'] },
  { code: 'ae', regions: ['emea'], names: ['united arab emirates', 'uae', 'dubai', 'abu dhabi'] },
  { code: 'za', regions: ['emea'], names: ['south africa', 'cape town', 'johannesburg'] },
  { code: 'ng', regions: ['emea'], names: ['nigeria', 'lagos', 'abuja'] },
  { code: 'ke', regions: ['emea'], names: ['kenya', 'nairobi'] },
  { code: 'eg', regions: ['emea'], names: ['egypt', 'cairo'] },
  { code: 'in', regions: ['apac'], names: ['india', 'mumbai', 'bangalore', 'bengaluru', 'hyderabad', 'pune', 'delhi', 'new delhi', 'gurgaon', 'gurugram', 'noida', 'chennai', 'kolkata', 'ahmedabad', 'maharashtra', 'karnataka', 'telangana', 'tamil nadu', 'gujarat'] },
  { code: 'sg', regions: ['apac'], names: ['singapore'] },
  { code: 'jp', regions: ['apac'], names: ['japan', 'tokyo', 'osaka'] },
  { code: 'kr', regions: ['apac'], names: ['south korea', 'korea', 'seoul'] },
  { code: 'au', regions: ['apac'], names: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth'] },
  { code: 'nz', regions: ['apac'], names: ['new zealand', 'auckland', 'wellington'] },
  { code: 'ph', regions: ['apac'], names: ['philippines', 'manila'] },
  { code: 'pk', regions: ['apac'], names: ['pakistan', 'karachi', 'lahore'] },
  // Dec 12: countries the new international boards post in (Gulf, Southeast Asia, Africa, more of Europe).
  { code: 'sa', regions: ['emea'], names: ['saudi arabia', 'ksa', 'riyadh', 'jeddah', 'dammam'] },
  { code: 'qa', regions: ['emea'], names: ['qatar', 'doha'] },
  { code: 'ma', regions: ['emea'], names: ['morocco', 'casablanca', 'rabat'] },
  { code: 'gh', regions: ['emea'], names: ['ghana', 'accra'] },
  { code: 'lt', regions: EU, names: ['lithuania', 'vilnius'] },
  { code: 'lv', regions: EU, names: ['latvia', 'riga'] },
  { code: 'bg', regions: EU, names: ['bulgaria', 'sofia'] },
  { code: 'hr', regions: EU, names: ['croatia', 'zagreb'] },
  { code: 'rs', regions: EU, names: ['serbia', 'belgrade'] },
  { code: 'sk', regions: EU, names: ['slovakia', 'bratislava'] },
  { code: 'si', regions: EU, names: ['slovenia', 'ljubljana'] },
  { code: 'cy', regions: EU, names: ['cyprus', 'limassol', 'nicosia'] },
  { code: 'lu', regions: EU, names: ['luxembourg'] },
  { code: 'id', regions: ['apac'], names: ['indonesia', 'jakarta', 'bali'] },
  { code: 'th', regions: ['apac'], names: ['thailand', 'bangkok'] },
  { code: 'my', regions: ['apac'], names: ['malaysia', 'kuala lumpur'] },
  { code: 'vn', regions: ['apac'], names: ['vietnam', 'viet nam', 'ho chi minh', 'hanoi'] },
  { code: 'hk', regions: ['apac'], names: ['hong kong'] },
  { code: 'tw', regions: ['apac'], names: ['taiwan', 'taipei'] },
  { code: 'cn', regions: ['apac'], names: ['china', 'shanghai', 'beijing', 'shenzhen'] },
  { code: 'mx', regions: ['latam', 'americas'], names: ['mexico', 'méxico', 'mexico city', 'guadalajara'] },
  { code: 'br', regions: ['latam', 'americas'], names: ['brazil', 'brasil', 'são paulo', 'sao paulo', 'rio de janeiro'] },
  { code: 'ar', regions: ['latam', 'americas'], names: ['argentina', 'buenos aires'] },
  { code: 'co', regions: ['latam', 'americas'], names: ['colombia', 'bogota', 'bogotá', 'medellin', 'medellín'] },
  { code: 'cl', regions: ['latam', 'americas'], names: ['chile', 'santiago'] },
  // Dec 18: places real users write that used to read as "can't tell" and fell back to US jobs.
  { code: 'bd', regions: ['apac'], names: ['bangladesh', 'dhaka', 'chittagong'] },
  { code: 'lk', regions: ['apac'], names: ['sri lanka', 'colombo'] },
  { code: 'np', regions: ['apac'], names: ['nepal', 'kathmandu'] },
  { code: 'ug', regions: ['emea'], names: ['uganda', 'kampala'] },
  { code: 'tz', regions: ['emea'], names: ['tanzania', 'dar es salaam', 'dodoma'] },
  { code: 'et', regions: ['emea'], names: ['ethiopia', 'addis ababa'] },
  { code: 'rw', regions: ['emea'], names: ['rwanda', 'kigali'] },
  { code: 'tn', regions: ['emea'], names: ['tunisia', 'tunis'] },
  { code: 'jo', regions: ['emea'], names: ['amman', 'hashemite kingdom of jordan'] },
  { code: 'kw', regions: ['emea'], names: ['kuwait'] },
  { code: 'pe', regions: ['latam', 'americas'], names: ['peru', 'perú'] },
  { code: 'cr', regions: ['latam', 'americas'], names: ['costa rica'] },
  { code: 'pa', regions: ['latam', 'americas'], names: ['panama', 'panamá'] },
  { code: 'uy', regions: ['latam', 'americas'], names: ['uruguay', 'montevideo'] },
  { code: 'ec', regions: ['latam', 'americas'], names: ['ecuador', 'quito'] },
  // Dec 25: more places a resume can name, so a person there is not read as a US person.
  { code: 'zw', regions: ['emea'], names: ['zimbabwe', 'harare'] },
  { code: 'zm', regions: ['emea'], names: ['zambia', 'lusaka'] },
  { code: 'sn', regions: ['emea'], names: ['senegal', 'dakar'] },
  { code: 'cm', regions: ['emea'], names: ['cameroon', 'douala', 'yaounde', 'yaoundé'] },
  { code: 'ci', regions: ['emea'], names: ['ivory coast', "cote d'ivoire", 'côte d’ivoire', 'abidjan'] },
  { code: 'dz', regions: ['emea'], names: ['algeria', 'algiers'] },
  { code: 'iq', regions: ['emea'], names: ['iraq', 'baghdad'] },
  { code: 'lb', regions: ['emea'], names: ['lebanon', 'beirut'] },
  { code: 'om', regions: ['emea'], names: ['oman', 'muscat'] },
  { code: 'bh', regions: ['emea'], names: ['bahrain', 'manama'] },
  { code: 'mm', regions: ['apac'], names: ['myanmar', 'yangon'] },
  { code: 'kh', regions: ['apac'], names: ['cambodia', 'phnom penh'] },
  { code: 'mn', regions: ['apac'], names: ['mongolia', 'ulaanbaatar'] },
  { code: 'kz', regions: ['apac'], names: ['kazakhstan', 'almaty', 'astana'] },
  { code: 'uz', regions: ['apac'], names: ['uzbekistan', 'tashkent'] },
  { code: 'am', regions: EU, names: ['armenia', 'yerevan'] },
  { code: 'az', regions: EU, names: ['azerbaijan', 'baku'] },
  { code: 'by', regions: EU, names: ['belarus', 'minsk'] },
  { code: 'md', regions: EU, names: ['moldova', 'chisinau'] },
  { code: 'al', regions: EU, names: ['albania', 'tirana'] },
  { code: 'mk', regions: EU, names: ['north macedonia', 'skopje'] },
  { code: 'ba', regions: EU, names: ['bosnia', 'sarajevo'] },
  { code: 'me', regions: EU, names: ['montenegro', 'podgorica'] },
  { code: 'is', regions: EU, names: ['iceland', 'reykjavik', 'reykjavík'] },
  { code: 'mt', regions: EU, names: ['malta', 'valletta'] },
  { code: 'do', regions: ['latam', 'americas'], names: ['dominican republic', 'santo domingo'] },
  { code: 'jm', regions: ['americas'], names: ['jamaica', 'kingston, jamaica'] },
  { code: 'tt', regions: ['americas'], names: ['trinidad', 'port of spain'] },
  { code: 'gt', regions: ['latam', 'americas'], names: ['guatemala'] },
  { code: 'hn', regions: ['latam', 'americas'], names: ['honduras', 'tegucigalpa'] },
  { code: 'sv', regions: ['latam', 'americas'], names: ['el salvador', 'san salvador'] },
  { code: 'ni', regions: ['latam', 'americas'], names: ['nicaragua', 'managua'] },
  { code: 'bo', regions: ['latam', 'americas'], names: ['bolivia', 'la paz'] },
  { code: 'py', regions: ['latam', 'americas'], names: ['paraguay', 'asuncion', 'asunción'] },
  { code: 've', regions: ['latam', 'americas'], names: ['venezuela', 'caracas'] },
  { code: 'af', regions: ['apac'], names: ['afghanistan', 'kabul'] },
  { code: 'ir', regions: ['emea'], names: ['iran', 'tehran'] },
  { code: 'mu', regions: ['emea'], names: ['mauritius'] },
  { code: 'bw', regions: ['emea'], names: ['botswana', 'gaborone'] },
  { code: 'na', regions: ['emea'], names: ['namibia', 'windhoek'] },
  { code: 'mz', regions: ['emea'], names: ['mozambique', 'maputo'] },
  { code: 'ao', regions: ['emea'], names: ['angola', 'luanda'] },
  { code: 'sd', regions: ['emea'], names: ['sudan', 'khartoum'] },
  { code: 'ly', regions: ['emea'], names: ['libya', 'tripoli'] },
]

/** Country codes we recognise in a location (not the US). */
export const COUNTRY_CODES: string[] = COUNTRIES.map((c) => c.code)
const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]))
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NAME_RE = COUNTRIES.map((c) => ({ code: c.code, re: new RegExp(`(?<![\\p{L}])(?:${c.names.map(esc).join('|')})(?![\\p{L}])`, 'iu') }))
/** A place that ends in ", XX" (a US state code), maybe with a zip or "USA" after it. */
const US_TAIL = /,\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?(?:,?\s*(?:USA|US|United States))?\s*$/
const US_WORDS = /\b(united states|usa|us)\b|\bu\.s\.(a\.)?/i

/** The countries a location names (not the US). "Remote in US, Remote in Canada" -> ["ca"]. */
function namedCountries(location: string): string[] {
  // "Vienna, VA", "Dublin, OH" and "Naples, FL" end in a US state code: the city shares a name
  // with a foreign one but the place is American. Judged per place ("Toronto, ON; Austin, TX").
  const kept = location.split(/[;|]|\sor\s/i).filter((part) => !(US_TAIL.test(part) && usState(part)))
  const text = kept.join(' ').replace(/\bnew (mexico|england|south wales)\b|\blos lagos\b/gi, ' ')
  return NAME_RE.filter(({ re }) => re.test(text)).map(({ code }) => code)
}

/**
 * Where the person lives: "us", a country code ("it", "in"), or null when we can't tell. A US
 * state code after a comma wins ("Paris, TX"), then a named country or city, then any US sign.
 */
export function personCountry(location: string): string | null {
  if (!location?.trim()) return null
  if (/,\s*[A-Z]{2}\b/.test(location) && usState(location)) return 'us'
  const named = namedCountries(location)
  if (named.length) return named[0]
  return usState(location) || US_WORDS.test(location) ? 'us' : null
}

export interface OpenTo {
  global: boolean
  us: boolean
  countries: string[]
  regions: Region[]
}

/** Which places a job's location says it is open to. Nothing at all = we can't tell. */
export function openTo(location: string): OpenTo {
  const l = location.toLowerCase()
  const regions: Region[] = []
  if (/\bemea\b|\bafrica\b|middle east|\bmena\b|\bgcc\b/.test(l)) regions.push('emea')
  if (/\beurope\b|\beuropean\b|\beu\b|\bcet\b|\bnordics?\b|\bdach\b/.test(l)) regions.push('europe')
  if (/\bapac\b|\bapj\b|asia[- ]pacific|\basia\b|\banz\b|\basean\b|southeast asia/.test(l)) regions.push('apac')
  if (/\blatam\b|latin america|south america/.test(l)) regions.push('latam')
  if (/\bamer\b|\bamericas\b|north america/.test(l)) regions.push('americas')
  return {
    // "Anywhere in Belgium" is Belgium, not the world (it showed Belgian jobs to someone in Pakistan).
    global: /\b(global|worldwide|anywhere|international|any location)\b/.test(l.replace(/\banywhere in (?!the world\b)/g, 'in ')),
    us: !!usState(location) || US_WORDS.test(location),
    countries: namedCountries(location),
    regions,
  }
}

export const saysNothing = (o: OpenTo) => !o.global && !o.us && !o.countries.length && !o.regions.length

/** Is a job with this location open to someone in `country`? */
export function openToPerson(o: OpenTo, country: string): boolean {
  if (o.global) return true
  if (country === 'us') return o.us || o.regions.includes('americas')
  if (o.countries.includes(country)) return true
  const regions = BY_CODE.get(country)?.regions ?? []
  return o.regions.some((r) => regions.includes(r))
}

const GLOBAL_TERMS = ['global', 'worldwide', 'anywhere', 'international', 'any location']
/** Every word openTo reads as one of these regions. */
const REGION_TERMS: Record<Region, string[]> = {
  emea: ['emea', 'africa', 'middle east', 'mena', 'gcc'],
  europe: ['europe', 'eu', 'cet', 'nordic', 'dach'],
  apac: ['apac', 'apj', 'asia', 'anz', 'asean'],
  latam: ['latam', 'latin america', 'south america'],
  americas: ['amer', 'north america'],
}

/**
 * Substrings that every location open to this country contains at least one of: its own names, its
 * regions, "worldwide". A rough DB filter, so it lets extras through; openTo makes the call.
 */
export function locationTerms(code: string): string[] {
  const c = BY_CODE.get(code)
  if (!c) return GLOBAL_TERMS
  return [...c.names, ...c.regions.flatMap((r) => REGION_TERMS[r]), ...GLOBAL_TERMS]
}

/** The regions a list of country names covers ("Italy", "India" -> europe, emea, apac). */
export function regionsOf(names: string[]): Region[] {
  const out = new Set<Region>()
  for (const n of names) for (const c of namedCountries(n)) for (const r of BY_CODE.get(c)?.regions ?? []) out.add(r)
  return [...out]
}

const REGION_WORD: Record<Region, string> = { europe: 'Europe', emea: 'EMEA', apac: 'APAC', latam: 'LATAM', americas: 'Americas' }
export const regionWord = (r: Region) => REGION_WORD[r]

/** A country's English name, for messages ("it" -> "Italy"). */
export function countryName(code: string): string {
  const n = BY_CODE.get(code)?.names[0] ?? code
  return n.length <= 3 ? n.toUpperCase() : n.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase())
}

/**
 * For someone outside the US: is this job in their list, and is it a sure fit? A remote job
 * that names their country, region or "worldwide" is sure. A bare "Remote" may be US-only,
 * so it stays in but ranks lower. On-site jobs count only in their own country.
 */
export function abroadFit(job: { location: string; remote: boolean }, country: string, workplace: 'remote' | 'near' | 'both'): 'sure' | 'maybe' | null {
  const o = openTo(job.location)
  if (job.remote && workplace !== 'near') {
    if (openToPerson(o, country)) return 'sure'
    if (saysNothing(o)) return 'maybe'
  }
  if (workplace !== 'remote' && o.countries.includes(country)) return 'sure'
  return null
}
