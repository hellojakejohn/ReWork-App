// The company boards the job feed reads (docs/job-feed-plan.md). Every one was checked live on
// 2026-11-08. Add freely: a board that stops answering is skipped and logged, never fatal.
// Dropped Dec 12 (404 daily since at least Dec 8): Greenhouse udemy, Ashby cursor.
import type { Board, WorkdayBoard } from './boards'

// Full lists, pulled daily by /api/cron/pull-jobs.
const GREENHOUSE = [
    'stripe', 'airbnb', 'figma', 'discord', 'coinbase', 'robinhood', 'dropbox', 'gitlab',
    'cloudflare', 'datadog', 'instacart', 'reddit', 'lyft', 'pinterest', 'twitch', 'duolingo',
    'asana', 'brex', 'chime', 'gusto', 'affirm', 'samsara', 'toast', 'squarespace', 'flexport',
    'andurilindustries', 'databricks', 'mongodb', 'elastic', 'okta', 'twilio', 'peloton',
    'sweetgreen', 'airtable', 'betterment', 'bitgo', 'blockchain', 'calendly', 'carta',
    'checkr', 'cockroachlabs', 'coursera', 'doximity', 'epicgames', 'faire', 'fivetran',
    'flatironhealth', 'gemini', 'glossier', 'hellofresh', 'honeycomb', 'intercom', 'justworks',
    'lattice', 'lucidmotors', 'medium', 'mercury', 'mixpanel', 'nextdoor', 'nuro', 'oscar',
    'pagerduty', 'ripple', 'roblox', 'rubrik', 'scaleai', 'seatgeek', 'sofi', 'sumologic',
    'tripadvisor', 'upstart', 'verkada', 'yext', 'zocdoc', 'block', 'taskrabbit',
    'everlane', 'mejuri', 'parachutehome', 'harrys', 'stitchfix', 'onemedical',
    // Nov 14: health care and service jobs (checked live).
    'blankstreet', 'cloverhealth', 'honor', 'omadahealth', 'talkspace', 'doordashusa', 'oura', 'instawork',
    // Nov 19 (checked live): car sales and delivery, public safety, restaurants, groceries,
    // health care, lending, insurance, logistics, space.
    'carvana', 'axon', 'opentable', 'misfitsmarket', 'thrivemarket', 'weee', 'thefarmersdog',
    'renttherunway', 'tia', 'galileo', 'sezzle', 'oportun', 'missionlane', 'coalition',
    'project44', 'fourkites', 'wikimedia', 'relativity', 'astranis',
    // Nov 22 (checked live): sales, support and home services roles, open to career changers.
    'stockx', 'bird', 'lendingtree', 'yotpo', 'attentive', 'klaviyo', 'dialpad', 'five9',
    'housecall', 'workstream',
    // Nov 22 (checked live): urgent care, behavioral health, retail stores, freight and
    // warehouses, schools and child care.
    'convenientmd', 'midihealth', 'charliehealth', 'reformation', 'aloyoga', 'shipmonk',
    'uberfreight', 'achievementfirst', 'wonderschool',
    // Dec 3 (checked live, US openings): fleet safety sales and support, rewards app, therapy
    // practices, women's health clinics. Added to fill in for Workday, which blocks our servers.
    'gomotive', 'fetch', 'twochairs', 'mavenclinic',
    // Dec 4 (checked live): real estate and home buying, marketing and social media tools,
    // small business software, travel, nonprofits and education.
    'orchard', 'roofstock', 'homelight', 'pacaso', 'hootsuite', 'sproutsocial', 'later',
    'constantcontact', 'godaddy', 'thirdlove', 'tripactions', 'mozilla', 'khanacademy',
    // Dec 12 (checked live, mostly outside the US): banks and payments in the UK, EU, Gulf and
    // Nigeria, travel and delivery in Europe and Asia, crypto exchanges, open source.
    'monzo', 'n26', 'deliveroo', 'contentful', 'trivago', 'cabify', 'celonis', 'moniepoint',
    'jumia', 'groww', 'inmobi', 'gocardless', 'druva', 'highradius', 'tide', 'adyen', 'ebury',
    'mirakl', 'algolia', 'dataiku', 'bybit', 'okx', 'binance', 'canonical', 'fireblocks',
    'catawiki', 'wise', 'tamara', 'flix', 'wolt', 'agoda', 'xendit', 'vtex', 'grafanalabs',
    'vercel', 'cultureamp', 'careem', 'appen', 'turing', 'contentstack', 'commercetools',
    // Dec 28 (Duet healthcare sheet, listed live that day or recently; dead ones are skipped by the pull): clinics, home health, dental, therapy, telehealth
    'join3yhealth', '42northdental', 'abilitypath', 'archivehealth', 'ascendhealthcare',
    'bouldercare', 'bythebayhealth', 'cabrillohospice', 'cadencehealth', 'cadrehospice',
    'cardioone', 'centriaautism', 'cortica', 'dental365', 'drayerpt', 'engageseniortherapy',
    'ennoblecare', 'evergreennephrology', 'firsthand', 'foresightmentalhealth', 'forgehealth',
    'fusionjobs', 'geissmedhospice', 'gracent', 'greathillsdental', 'greenbrookmedical',
    'growtherapy', 'healthlink', 'hopehospiceandhealthservices', 'hopscotchprimarycare',
    'instridehealth', 'interwellhealth', 'kins', 'luminaryhospice', 'nomadhealth', 'nspt',
    'usenourish', 'nvnaandhospice', 'onepeakmedical', 'oosmanagementcorp', 'openfertility',
    'osptofcapecodcareers', 'overstoryhealth', 'parallellearning', 'parsleyhealth',
    'peregrinehealth', 'pct', 'pineparkhealth', 'pomelocare', 'resultspt', 'riviamind1',
    'sanfranciscocampusforjewishliving', 'sensiblecare', 'silverado', 'solmentalhealth',
    'mathersplendido', 'sportandspinephysicaltherapy', 'springhealth66', 'strivehealth',
    'talkspacetherapist', 'hellotend', 'theplaceforchildrenwithautism', 'urpt', 'adahealth',
    'avimedical', 'doccla',
    // Dec 28 (Duet teacher + local jobs sheet, confirmed live; dead ones are skipped by the pull): K-12 schools and charters, MN employers, accounting firms, local sales
    'edmentum', 'kokualinkedin', 'northmarq', 'rewardsnetwork', 'tactilemedical', 'filson',
    'brilliantearth', 'brookecharterschools', 'springfieldprep',
    'washingtonyuyingpubliccharterschool', 'coneyislandprep', 'unitedcharterschools',
    'theaustincentersforexceptionalstudents', 'stannesbelfieldschool',
    'kokuaeducationpartnerreferrals', 'eastharlemtutorialprogram', 'chicagoguestteachers',
    'drizquierdocharterschools', 'pharosacademy', 'bullischarterschool', 'hopeacademynorthcoast',
    'inksterpreparatoryacademy', 'ambercharterschools', 'districtofcolumbiainternationalschool',
    'mlkcharterschoolofexcellence', 'newarkacademy', 'allinc', 'archerlewisservicesllc',
    'topelforman', 'hannistbourgeois', 'jacksonthornton', 'sweeneyconrad', 'kreischermiller',
    'ppco', 'biggskofford', 'supportingstrategies', 'tjt', 'blackmanandsloop', 'glennburdette',
    'saxllp', 'tronconisegarra', 'stronghouse', '1800gotjunk', 'monroetractor', 'olipop',
    'siboneinc', 'packardculliganwater', 'hexarmor',
]
const LEVER = [
    'palantir', 'spotify', 'zoox', 'gopuff', 'jumpcloud', 'anchorage', 'ro', 'veeva', 'tala',
    'lyrahealth', 'pointclickcare', 'everlywell', 'aledade', 'grailbio',
    'arrivelogistics',
    // Dec 3 (checked live): care navigation, investing support, pet care.
    'includedhealth', 'wealthfront', 'rover',
    // Dec 12 (checked live): India payments and shopping, Turkey retail, fashion, cross-border pay.
    'paytm', 'meesho', 'zeta', 'nium', 'trendyol', 'farfetch', 'toptal', 'cred', 'blablacar',
    // Dec 28 (Duet healthcare sheet, listed live that day or recently; dead ones are skipped by the pull): clinics, home health, dental, therapy, telehealth
    '21hhs', 'abtaba', 'appletreedental', 'ahschc', 'celerion', 'circadiahealth',
    'circlecareservices', 'coloradocoalition', 'dabsinc', 'EnaraHealth', 'er-meds', 'fyzicalhq',
    'getlabs', 'givinghhc', 'guidestareldercare', 'heyjane', 'kidsdentalbrands',
    'carolinacenterforaba', 'koalahealth', 'lifeforce', 'lifestance', 'max-ssm',
    'medcarepediatric', 'mhnchicago', 'meds', 'momentshospice-2', 'mylaurelhealth', 'next-health',
    'nurtureandnatureaba', 'paradigm-health', 'ppwi', 'porter', 'roshalimaging', 'simonmed',
    'spear', 'spineandsportsmed', 'springoakliving', 'synapticure', 'thrive-therapies', 'vida',
    'vivo-care', 'vohra', 'wc-br', 'willowhealth', '32Co', 'nekohealth', 'numan',
    // Dec 28 (Duet teacher + local jobs sheet, confirmed live; dead ones are skipped by the pull): K-12 schools and charters, MN employers, accounting firms, local sales
    'Aprio', 'tkda', 'sogoodsoyou', 'protolabs', 'andersencorp', 'beautybarrage', 'riverdale',
    'intrepidcollegeprep', 'ghj', 'singerlewak', 'hcvt', 'bpmcpa', 'cfgi', 'lgt-cpa', 'lendbuzz',
    'gonetspeed', 'legacyrestorationllc', 'restaurant365', 'penumbrainc',
]
const ASHBY = [
    'ramp', 'notion', 'linear', 'openai', 'supabase', 'posthog', 'replit', 'ashby',
    'cohere', 'clickup', 'zapier', 'hex', 'modal', 'perplexity', 'elevenlabs', 'plaid',
    'snowflake', 'docker', 'benchling', 'watershed', 'quora', 'multiverse', 'harvey',
    // Nov 19 (checked live): mental health and clinics, plus a few large boards.
    'headway', 'commure', 'vanta', 'drata', 'sentry', 'attio',
    // Nov 22 (checked live): eating disorder and psychiatry clinics.
    'equip', 'talkiatry',
    // Dec 3 (checked live): therapy networks, contract AI training work, primary care.
    'sondermind', 'mercor', 'rula', 'sesame',
    // Dec 12 (checked live, mostly Europe, India and Africa): fintech, health insurance and
    // clinics, groceries, car sales, AI labs.
    'airwallex', 'legora', 'pennylane', 'alan', 'doctolib', 'langchain', 'n8n', 'lovable',
    'rohlik', 'qonto', 'mollie', 'sarvam', 'carwow', 'lemfi', 'incident', 'glia', 'anyscale',
    'motorway', 'paxos', 'pleo', 'synthesia', 'phantom', 'zilch', 'ledger', 'pika', 'oyster',
    'safe', 'alchemy', 'bitvavo', 'primer', 'flink', 'paddle', 'stellar',
    // Dec 28 (Duet healthcare sheet, listed live that day or recently; dead ones are skipped by the pull): clinics, home health, dental, therapy, telehealth
    'fira-health', 'bravehealth', 'hellobrightline', 'color-health', 'compass-surgical-partners',
    'elevare-health', 'flaglerhealth', 'hightop-health', 'knownwell', 'pharmacy1sthealth',
    'Prava%20Therapy', 'sailorhealth', 'salma-health', 'vynca', 'oviva',
    // Dec 28 (Duet teacher + local jobs sheet, confirmed live; dead ones are skipped by the pull): K-12 schools and charters, MN employers, accounting firms, local sales
    'Rivermont-Schools', 'knowledge-road', 'New-Story-Schools-PA', 'opened',
    'elevate-charter-schools', 'Links-Academy', 'the-learning-spectrum', 'River-Rock-Academy',
    'green-tree-school-and-services', 'Rebecca-School', 'Plan-Bee-Academy', 'reprally', 'spoton',
]

export const LIST_BOARDS: Board[] = [
  ...GREENHOUSE.map((slug) => ({ ats: 'greenhouse' as const, slug })),
  ...LEVER.map((slug) => ({ ats: 'lever' as const, slug })),
  ...ASHBY.map((slug) => ({ ats: 'ashby' as const, slug })),
]

// Big employers on Workday: thousands of jobs each, 20 per request, so they are searched by
// the person's target title when matching instead of pulled whole.
export const WORKDAY_BOARDS: WorkdayBoard[] = [
  { company: 'Target', tenant: 'target', host: 'target.wd5.myworkdayjobs.com', site: 'targetcareers' },
  { company: '3M', tenant: '3m', host: '3m.wd1.myworkdayjobs.com', site: 'Search' },
  { company: 'NVIDIA', tenant: 'nvidia', host: 'nvidia.wd5.myworkdayjobs.com', site: 'NVIDIAExternalCareerSite' },
  { company: 'Medtronic', tenant: 'medtronic', host: 'medtronic.wd1.myworkdayjobs.com', site: 'MedtronicCareers' },
  { company: 'U.S. Bank', tenant: 'usbank', host: 'usbank.wd1.myworkdayjobs.com', site: 'US_Bank_Careers' },
  { company: 'Ecolab', tenant: 'ecolab', host: 'ecolab.wd1.myworkdayjobs.com', site: 'Ecolab_External' },
  { company: 'Ameriprise Financial', tenant: 'ameriprise', host: 'ameriprise.wd5.myworkdayjobs.com', site: 'Ameriprise' },
  { company: 'Salesforce', tenant: 'salesforce', host: 'salesforce.wd12.myworkdayjobs.com', site: 'External_Career_Site' },
  { company: 'Intel', tenant: 'intel', host: 'intel.wd1.myworkdayjobs.com', site: 'External' },
  { company: 'Xcel Energy', tenant: 'xcelenergy', host: 'xcelenergy.wd1.myworkdayjobs.com', site: 'External' },
  { company: 'Adobe', tenant: 'adobe', host: 'adobe.wd5.myworkdayjobs.com', site: 'external_experienced' },
  { company: 'Workday', tenant: 'workday', host: 'workday.wd5.myworkdayjobs.com', site: 'Workday' },
  { company: 'Mastercard', tenant: 'mastercard', host: 'mastercard.wd1.myworkdayjobs.com', site: 'CorporateCareers' },
  { company: 'Capital One', tenant: 'capitalone', host: 'capitalone.wd12.myworkdayjobs.com', site: 'Capital_One' },
  { company: 'PNC', tenant: 'pnc', host: 'pnc.wd5.myworkdayjobs.com', site: 'External' },
  { company: 'CVS Health', tenant: 'cvshealth', host: 'cvshealth.wd1.myworkdayjobs.com', site: 'CVS_Health_Careers' },
  { company: 'Humana', tenant: 'humana', host: 'humana.wd5.myworkdayjobs.com', site: 'Humana_External_Career_Site' },
  { company: 'The Home Depot', tenant: 'homedepot', host: 'homedepot.wd5.myworkdayjobs.com', site: 'CareerDepot' },
  { company: "Lowe's", tenant: 'lowes', host: 'lowes.wd5.myworkdayjobs.com', site: 'LWS_External_CS' },
  { company: 'Nike', tenant: 'nike', host: 'nike.wd1.myworkdayjobs.com', site: 'nke' },
  { company: 'Disney', tenant: 'disney', host: 'disney.wd5.myworkdayjobs.com', site: 'disneycareer' },
  { company: 'AT&T', tenant: 'att', host: 'att.wd1.myworkdayjobs.com', site: 'ATTGeneral' },
  { company: 'Verizon', tenant: 'verizon', host: 'verizon.wd12.myworkdayjobs.com', site: 'verizon-careers' },
  { company: 'Pfizer', tenant: 'pfizer', host: 'pfizer.wd1.myworkdayjobs.com', site: 'PfizerCareers' },
  { company: 'Abbott', tenant: 'abbott', host: 'abbott.wd5.myworkdayjobs.com', site: 'abbottcareers' },
  { company: 'Cardinal Health', tenant: 'cardinalhealth', host: 'cardinalhealth.wd1.myworkdayjobs.com', site: 'EXT' },
  { company: 'PwC', tenant: 'pwc', host: 'pwc.wd3.myworkdayjobs.com', site: 'Global_Experienced_Careers' },
  { company: 'Accenture', tenant: 'accenture', host: 'accenture.wd103.myworkdayjobs.com', site: 'AccentureCareers' },
  { company: 'Boeing', tenant: 'boeing', host: 'boeing.wd1.myworkdayjobs.com', site: 'EXTERNAL_CAREERS' },
  // Added Nov 9 (non-tech: health care, retail, food, logistics, insurance; many in MN). Each
  // checked live. Not on public Workday search: Walmart, Comcast (422), Best Buy US, Target-style
  // own sites (UnitedHealth, Mayo, Fairview, HealthPartners, Cargill, Starbucks). Dropped: Chipotle
  // and Kohl's (places are store numbers), FedEx (that site is Latin America only).
  { company: 'Allina Health', tenant: 'allina', host: 'allina.wd5.myworkdayjobs.com', site: 'External', state: 'MN' },
  { company: 'Essentia Health', tenant: 'essentiahealth', host: 'essentiahealth.wd1.myworkdayjobs.com', site: 'Essentia_Health' },
  { company: 'Sanford Health', tenant: 'sanford', host: 'sanford.wd5.myworkdayjobs.com', site: 'SanfordHealth' },
  { company: 'Elevance Health', tenant: 'elevancehealth', host: 'elevancehealth.wd1.myworkdayjobs.com', site: 'ANT' },
  { company: 'Cigna', tenant: 'cigna', host: 'cigna.wd5.myworkdayjobs.com', site: 'cignacareers' },
  { company: 'McKesson', tenant: 'mckesson', host: 'mckesson.wd3.myworkdayjobs.com', site: 'External_Careers' },
  { company: 'Baxter', tenant: 'baxter', host: 'baxter.wd1.myworkdayjobs.com', site: 'baxter' },
  { company: 'Johnson & Johnson', tenant: 'jj', host: 'jj.wd5.myworkdayjobs.com', site: 'jj' },
  { company: 'Nordstrom', tenant: 'nordstrom', host: 'nordstrom.wd501.myworkdayjobs.com', site: 'nordstrom_careers' },
  { company: 'General Mills', tenant: 'genmills', host: 'genmills.wd1.myworkdayjobs.com', site: 'GMI_External_Careers' },
  { company: "Land O'Lakes", tenant: 'landolakes', host: 'landolakes.wd1.myworkdayjobs.com', site: 'landolakes' },
  { company: 'Sysco', tenant: 'sysco', host: 'sysco.wd5.myworkdayjobs.com', site: 'syscocareers' },
  { company: 'Polaris', tenant: 'polaris', host: 'polaris.wd5.myworkdayjobs.com', site: 'polarisjobs' },
  { company: 'C.H. Robinson', tenant: 'chrobinson', host: 'chrobinson.wd5.myworkdayjobs.com', site: 'chrobinson' },
  { company: 'Ryder', tenant: 'ryder', host: 'ryder.wd5.myworkdayjobs.com', site: 'rydercareers' },
  { company: 'J.B. Hunt', tenant: 'jbhunt', host: 'jbhunt.wd501.myworkdayjobs.com', site: 'Careers' },
  { company: 'Thrivent', tenant: 'thrivent', host: 'thrivent.wd5.myworkdayjobs.com', site: 'External' },
  { company: 'Travelers', tenant: 'travelers', host: 'travelers.wd5.myworkdayjobs.com', site: 'External' },
  { company: 'Wells Fargo', tenant: 'wf', host: 'wf.wd1.myworkdayjobs.com', site: 'WellsFargoJobs' },
  // Added Nov 14 (checked live). Skipped: Banner Health (places are hospital names, no state)
  // and Mosaic (mostly Brazil and Canada, towns without a state).
  { company: 'Graco', tenant: 'graco', host: 'graco.wd501.myworkdayjobs.com', site: 'graco_Careers' },
  { company: 'Pentair', tenant: 'pentair', host: 'pentair.wd5.myworkdayjobs.com', site: 'pentair_Careers' },
  { company: 'Prime Therapeutics', tenant: 'primetherapeutics', host: 'primetherapeutics.wd1.myworkdayjobs.com', site: 'primetherapeuticscareers' },
  { company: 'Werner Enterprises', tenant: 'werner', host: 'werner.wd501.myworkdayjobs.com', site: 'werner' },
  // Added Nov 19 (checked live): hospitals in NC, IL, WI, GA; auto parts; restaurants.
  { company: 'Advocate Health', tenant: 'aah', host: 'aah.wd115.myworkdayjobs.com', site: 'External' },
  { company: 'LKQ', tenant: 'lkqcorp', host: 'lkqcorp.wd5.myworkdayjobs.com', site: 'ExternalCareerSite-LKQ' },
  { company: "Ted's Montana Grill", tenant: 'tedsmontanagrill', host: 'tedsmontanagrill.wd503.myworkdayjobs.com', site: 'TMG_External_Career_Site' },
  { company: 'TopBuild', tenant: 'topbuild', host: 'topbuild.wd501.myworkdayjobs.com', site: 'DI_External' },
  // Added Nov 22 (checked live, 8s apart): hospitals, retail, logistics, schools, call centers, hotels.
  { company: 'Endeavor Health', tenant: 'nshs', host: 'nshs.wd1.myworkdayjobs.com', site: 'ns-eeh' },
  { company: "Children's Healthcare of Atlanta", tenant: 'choa', host: 'choa.wd12.myworkdayjobs.com', site: 'externalcareers' },
  { company: 'NewYork-Presbyterian', tenant: 'nyp', host: 'nyp.wd1.myworkdayjobs.com', site: 'nypcareers' },
  { company: 'Rochester Regional Health', tenant: 'rrhs', host: 'rrhs.wd5.myworkdayjobs.com', site: 'RRH' },
  { company: 'Memorial Hermann', tenant: 'memorialhermann', host: 'memorialhermann.wd5.myworkdayjobs.com', site: 'external' },
  { company: 'TJX (T.J. Maxx, Marshalls, HomeGoods)', tenant: 'tjx', host: 'tjx.wd1.myworkdayjobs.com', site: 'TJX_EXTERNAL' },
  { company: 'JD Sports', tenant: 'jdgroupnam', host: 'jdgroupnam.wd1.myworkdayjobs.com', site: 'JD_Careers' },
  { company: 'C&S Wholesale Grocers', tenant: 'cswg', host: 'cswg.wd1.myworkdayjobs.com', site: 'CS_Careers' },
  { company: 'Mondelez', tenant: 'mdlz', host: 'mdlz.wd3.myworkdayjobs.com', site: 'External' },
  { company: 'Genuine Parts (NAPA)', tenant: 'genpt', host: 'genpt.wd1.myworkdayjobs.com', site: 'Careers' },
  { company: 'FleetPride', tenant: 'fleetpride', host: 'fleetpride.wd1.myworkdayjobs.com', site: 'fleetpridecareer' },
  { company: 'DNOW', tenant: 'distributionnow', host: 'distributionnow.wd5.myworkdayjobs.com', site: 'DNOW_Careers' },
  { company: 'Cleveland Metropolitan School District', tenant: 'clevelandmetroschools', host: 'clevelandmetroschools.wd1.myworkdayjobs.com', site: 'jobs' },
  { company: 'Douglas County School District', tenant: 'dcsd', host: 'dcsd.wd5.myworkdayjobs.com', site: 'DCSD' },
  { company: 'Academy District 20', tenant: 'asd', host: 'asd.wd5.myworkdayjobs.com', site: 'ASD20' },
  { company: 'Stride K12', tenant: 'strideinc', host: 'strideinc.wd1.myworkdayjobs.com', site: 'SK' },
  { company: 'Vertex Education', tenant: 'vertexeducation', host: 'vertexeducation.wd1.myworkdayjobs.com', site: 'LegacyCareers' },
  { company: 'AAA The Auto Club Group', tenant: 'acg', host: 'acg.wd1.myworkdayjobs.com', site: 'careers' },
  { company: 'Sagility', tenant: 'sagility', host: 'sagility.wd1.myworkdayjobs.com', site: 'eQuest' },
  { company: 'Assurant', tenant: 'assurant', host: 'assurant.wd1.myworkdayjobs.com', site: 'Assurant_Careers' },
  { company: 'Benchmark Pyramid', tenant: 'benchmark', host: 'benchmark.wd1.myworkdayjobs.com', site: 'PGH_Careers' },
  { company: 'Atrium Hospitality', tenant: 'atriumhospitality', host: 'atriumhospitality.wd5.myworkdayjobs.com', site: 'AtriumHospitality' },
  { company: 'HRI Hospitality', tenant: 'hriproperties', host: 'hriproperties.wd12.myworkdayjobs.com', site: 'HRI_Hospitality' },
  { company: "Dave & Buster's", tenant: 'daveandbusters', host: 'daveandbusters.wd1.myworkdayjobs.com', site: 'Dave_and_Busters_Careers' },
]
