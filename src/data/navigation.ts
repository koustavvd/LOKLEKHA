export type EvidenceType =
  | 'Official Record'
  | 'Government Claim'
  | 'Opposition Statement'
  | 'Independent Research'
  | 'LokLekha Analysis'
  | 'AI-Assisted';

export interface SubRouteConfig {
  slug: string;
  path: string;
  label: string;
  shortLabel?: string;
  eyebrow: string;
  description: string;
  plannedScope: string[];
  primarySources: string[];
  evidenceTypes: EvidenceType[];
  stage: string;
}

export interface PrimarySectionConfig {
  key: 'today' | 'parliament' | 'politics' | 'governance' | 'public-money' | 'research';
  label: string;
  path: string;
  accent: string;
  eyebrow: string;
  summary: string;
  overviewScope: string[];
  primarySources: string[];
  stage: string;
  children: SubRouteConfig[];
}

export const PRIMARY_NAV: PrimarySectionConfig[] = [
  {
    key: 'today',
    label: 'Today',
    path: '/today',
    accent: '#B85D16',
    eyebrow: 'WORKING PLATFORM · OVERVIEW',
    summary:
      'Daily entry point to LokLekha. Houses the Daily Parliament Briefing once connected, alongside structured access to Parliament, Politics, Governance, Public Money, and Research.',
    overviewScope: [],
    primarySources: [],
    stage: 'Phase 1 Next',
    children: [],
  },
  {
    key: 'parliament',
    label: 'Parliament',
    path: '/parliament',
    accent: '#1A365D',
    eyebrow: 'LEGISLATIVE RECORD',
    summary:
      'Proceedings, daily business, debates, parliamentary questions, bills, and voting records across both Houses of the Parliament of India.',
    overviewScope: [
      'Lok Sabha and Rajya Sabha session status and sitting calendars',
      'Order Papers, daily synopses, and verbatim floor proceedings',
      'Starred and Unstarred questions with ministerial replies',
      'Bills, committee referrals, amendments, and recorded votes',
    ],
    primarySources: ['Digital Sansad (sansad.in)', 'India Code (indiacode.nic.in)', 'eGazette (egazette.gov.in)'],
    stage: 'Scheduled · Phase 2–3',
    children: [
      {
        slug: 'lok-sabha',
        path: '/parliament/lok-sabha',
        label: 'Lok Sabha',
        eyebrow: 'PARLIAMENT · LOWER HOUSE',
        description:
          'Daily sittings, business lists, debates, questions, and legislative record of the House of the People.',
        plannedScope: [
          'Sitting schedule, session state, and daily List of Business',
          'Speaker rulings, Zero Hour matters, and major floor debates',
          'Recorded division counts and voice-vote outcomes',
        ],
        primarySources: ['Digital Sansad — Lok Sabha (sansad.in/ls)'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 2',
      },
      {
        slug: 'rajya-sabha',
        path: '/parliament/rajya-sabha',
        label: 'Rajya Sabha',
        eyebrow: 'PARLIAMENT · UPPER HOUSE',
        description:
          'Daily sittings, debates, Special Mentions, questions, and legislative business of the Council of States.',
        plannedScope: [
          'Sitting schedule, Chairman notices, and List of Business',
          'Special Mentions, Calling Attention motions, and floor discussions',
          'House-level bill revisions and voting records',
        ],
        primarySources: ['Digital Sansad — Rajya Sabha (sansad.in/rs)'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 2',
      },
      {
        slug: 'proceedings',
        path: '/parliament/proceedings',
        label: 'Proceedings',
        eyebrow: 'PARLIAMENT · DAILY RECORD',
        description:
          'Chronological archive of parliamentary synopses, verbatim transcripts, and official documents by sitting date.',
        plannedScope: [
          'Date-indexed sitting archive across Budget, Monsoon, and Winter sessions',
          'Links to official daily synopsis and transcript PDFs',
          'Clear status markers when Parliament is in recess or adjourned',
        ],
        primarySources: ['Digital Sansad Daily Synopsis & Debates'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 2',
      },
      {
        slug: 'questions',
        path: '/parliament/questions',
        label: 'Parliamentary questions',
        shortLabel: 'Questions',
        eyebrow: 'PARLIAMENT · OVERSIGHT',
        description:
          'Searchable archive of Starred and Unstarred questions posed by MPs and written or oral replies from ministries.',
        plannedScope: [
          'Filter by House, ministry, MP, session, and date',
          'Original question text alongside the official ministerial answer document',
          'Separation of factual answer data from government claims',
        ],
        primarySources: ['Digital Sansad Q&A Archive'],
        evidenceTypes: ['Official Record', 'Government Claim'],
        stage: 'Scheduled · Phase 2',
      },
      {
        slug: 'debates',
        path: '/parliament/debates',
        label: 'Debates',
        eyebrow: 'PARLIAMENT · DISCUSSIONS',
        description:
          'Structured index of major legislative and policy discussions, with neutral attribution of participating members.',
        plannedScope: [
          'Discussion metadata: topic, House, date, rule invoked, and duration',
          'Attributed speaker list with direct transcript links',
          'Neutral framing across Treasury and Opposition interventions',
        ],
        primarySources: ['Digital Sansad Verbatim Debates'],
        evidenceTypes: ['Official Record', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 2',
      },
      {
        slug: 'bills',
        path: '/parliament/bills',
        label: 'Bills and legislation',
        shortLabel: 'Bills',
        eyebrow: 'PARLIAMENT · LEGISLATION',
        description:
          'Track legislative proposals from introduction and committee review through House passage, assent, and Gazette notification.',
        plannedScope: [
          'Stage-by-stage timeline: Introduced → Committee → Passed → Assent',
          'Original bill text PDFs, committee reports, and enacted statutes',
          'Plain-language summary of what changes, citing exact clauses',
        ],
        primarySources: ['Digital Sansad Bills Portal', 'India Code', 'eGazette'],
        evidenceTypes: ['Official Record', 'Independent Research', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 3',
      },
    ],
  },
  {
    key: 'politics',
    label: 'Politics',
    path: '/politics',
    accent: '#8F641B',
    eyebrow: 'REPRESENTATION & ELECTIONS',
    summary:
      'Non-partisan profiles of political parties, Members of Parliament, public representatives, constituencies, and official electoral history.',
    overviewScope: [
      'National and regional party directories with official ECI recognition',
      'MP profiles grounded in House participation and committee records',
      'Election results, voter turnout, and historical constituency comparisons',
      'Clear separation of official records and documented party statements',
    ],
    primarySources: ['Election Commission of India (eci.gov.in)', 'Digital Sansad (sansad.in)'],
    stage: 'Scheduled · Phase 4, 5 & 8',
    children: [
      {
        slug: 'parties',
        path: '/politics/parties',
        label: 'Political parties',
        shortLabel: 'Parties',
        eyebrow: 'POLITICS · PARTIES',
        description:
          'National and state-recognised political parties, current seat counts from official records, and dated policy positions.',
        plannedScope: [
          'Official ECI recognition status and founding metadata',
          'Lok Sabha and Rajya Sabha representation sourced from House rosters',
          'Documented positions and manifesto archives with original dates',
        ],
        primarySources: ['Election Commission of India', 'Digital Sansad Member Rosters'],
        evidenceTypes: ['Official Record', 'Opposition Statement'],
        stage: 'Scheduled · Phase 5',
      },
      {
        slug: 'mps',
        path: '/politics/mps',
        label: 'Members of Parliament',
        shortLabel: 'MPs',
        eyebrow: 'POLITICS · PARLIAMENTARIANS',
        description:
          'Individual Lok Sabha and Rajya Sabha member records covering constituencies, committees, questions, speeches, and available votes.',
        plannedScope: [
          'Constituency / state, House, term, and party affiliation history',
          'Attendance strictly where officially published (noting ministerial exemptions)',
          'Parliamentary questions, debates, Private Members’ Bills, and committee seats',
        ],
        primarySources: ['Digital Sansad Member Profiles'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 4',
      },
      {
        slug: 'politicians',
        path: '/politics/politicians',
        label: 'Politicians',
        eyebrow: 'POLITICS · PUBLIC REPRESENTATIVES',
        description:
          'Directory of elected and public officeholders with verifiable biographical records and documented official disclosures.',
        plannedScope: [
          'Chronological officeholding history from official gazettes and assemblies',
          'Links to official Form 26 affidavits where filed with the ECI',
          'Documented public statements labelled with date, venue, and source',
        ],
        primarySources: ['Election Commission of India Affidavits', 'Official Gazettes'],
        evidenceTypes: ['Official Record', 'Opposition Statement'],
        stage: 'Scheduled · Phase 4 & 8',
      },
      {
        slug: 'elections',
        path: '/politics/elections',
        label: 'Elections',
        eyebrow: 'POLITICS · ELECTORAL RECORD',
        description:
          'Official Lok Sabha and State Assembly election results, turnout records, and historical electoral trends.',
        plannedScope: [
          'Verified result tables and seat shares from ECI statistical reports',
          'Historical turnout and margin comparisons across election cycles',
          'Candidate filing references without speculative projections',
        ],
        primarySources: ['Election Commission of India Statistical Reports'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 8',
      },
      {
        slug: 'constituencies',
        path: '/politics/constituencies',
        label: 'Constituencies',
        eyebrow: 'POLITICS · GEOGRAPHY',
        description:
          'Parliamentary constituency directory linking geography, current representatives, and historical election records.',
        plannedScope: [
          'State-wise and reserved-category index matching official delimitation data',
          'Current sitting MP link and past election outcomes',
          'Foundation for future Find Your Representative citizen lookup',
        ],
        primarySources: ['Election Commission of India', 'Delimitation Commission'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 8 & 10',
      },
    ],
  },
  {
    key: 'governance',
    label: 'Governance',
    path: '/governance',
    accent: '#22543D',
    eyebrow: 'EXECUTIVE ACTION & POLICY',
    summary:
      'Structure and decisions of the Union Government, ministries, policies, national schemes, and documented implementation outcomes.',
    overviewScope: [
      'Cabinet decisions and Union ministerial portfolios',
      'Official policy circulars, notifications, and Gazette orders',
      'Public schemes distinguishing stated targets from verified delivery',
      'Implementation tracking anchored to official reports and audits',
    ],
    primarySources: ['Press Information Bureau (pib.gov.in)', 'eGazette (egazette.gov.in)', 'Ministry Portals'],
    stage: 'Scheduled · Phase 7',
    children: [
      {
        slug: 'central-government',
        path: '/governance/central-government',
        label: 'Central government',
        eyebrow: 'GOVERNANCE · UNION EXECUTIVE',
        description:
          'Cabinet structure, Council of Ministers portfolios, and formal Cabinet decisions with official press and Gazette citations.',
        plannedScope: [
          'Current portfolio allocation from Cabinet Secretariat notifications',
          'Chronological log of Cabinet approvals (tagged as Government Claim until notified)',
          'Links to Gazette implementation orders where applicable',
        ],
        primarySources: ['Cabinet Secretariat', 'Press Information Bureau', 'eGazette'],
        evidenceTypes: ['Official Record', 'Government Claim'],
        stage: 'Scheduled · Phase 7',
      },
      {
        slug: 'ministries',
        path: '/governance/ministries',
        label: 'Ministries',
        eyebrow: 'GOVERNANCE · DEPARTMENTS',
        description:
          'Union ministries and attached departments with mandates, ministers, linked bills, budget heads, and key schemes.',
        plannedScope: [
          'Structured profile for each Union Ministry and department',
          'Cross-links to parliamentary questions, bills, and budget allocations',
          'Annual report and outcome-document references',
        ],
        primarySources: ['Union Ministry Annual Reports', 'India.gov.in Directory'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 7',
      },
      {
        slug: 'policies',
        path: '/governance/policies',
        label: 'Policies',
        eyebrow: 'GOVERNANCE · POLICY RECORD',
        description:
          'National policies, regulatory frameworks, rules, and official notifications explained in plain language with citations.',
        plannedScope: [
          'Draft consultations, final policy texts, and Gazette rules',
          'Plain-language summary of scope, timeline, and affected citizens',
          'Revision history linking amendments to source documents',
        ],
        primarySources: ['eGazette', 'MyGov / Ministry Consultations'],
        evidenceTypes: ['Official Record', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 7',
      },
      {
        slug: 'schemes',
        path: '/governance/schemes',
        label: 'Government schemes',
        shortLabel: 'Schemes',
        eyebrow: 'GOVERNANCE · PUBLIC PROGRAMMES',
        description:
          'Central Sector and Centrally Sponsored schemes detailing eligibility, nodal ministry, stated targets, and official status.',
        plannedScope: [
          'Scheme purpose, launch date, nodal ministry, and eligibility framework',
          'Clear distinction between announced targets and audited progress',
          'Cross-links to Union Budget allocation lines',
        ],
        primarySources: ['Union Budget Statements', 'Ministry Scheme Portals'],
        evidenceTypes: ['Official Record', 'Government Claim'],
        stage: 'Scheduled · Phase 7',
      },
      {
        slug: 'implementation',
        path: '/governance/implementation',
        label: 'Implementation and outcomes',
        shortLabel: 'Implementation',
        eyebrow: 'GOVERNANCE · DELIVERY REVIEW',
        description:
          'Evidence-based comparison of announced goals against parliamentary replies, outcome budgets, and audit findings.',
        plannedScope: [
          'Timeline linking announcements to notifications, funding, and audits',
          'Direct citations to Standing Committee and CAG observations',
          'Explicit "Unverified / Insufficient Data" markers where evidence is absent',
        ],
        primarySources: ['Standing Committee Reports', 'CAG Reports', 'Outcome Budget'],
        evidenceTypes: ['Official Record', 'Independent Research', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 7',
      },
    ],
  },
  {
    key: 'public-money',
    label: 'Public Money',
    path: '/public-money',
    accent: '#22543D',
    eyebrow: 'BUDGETS, SPENDING & AUDITS',
    summary:
      'Transparent tracking of the Union Budget, actual expenditure, ministry allocations, public schemes, and CAG audit reports.',
    overviewScope: [
      'Union Budget Receipts, Expenditure, and Deficit statements (BE / RE / Actuals)',
      'Ministry-wise and department-wise spending comparisons',
      'Scheme-level allocations and reported utilisation',
      'CAG compliance and performance audit findings linked to source PDFs',
    ],
    primarySources: ['India Budget (indiabudget.gov.in)', 'Controller General of Accounts (cga.nic.in)', 'CAG (cag.gov.in)'],
    stage: 'Scheduled · Phase 6',
    children: [
      {
        slug: 'union-budget',
        path: '/public-money/union-budget',
        label: 'Union Budget',
        eyebrow: 'PUBLIC MONEY · ANNUAL BUDGET',
        description:
          'Structured breakdown of Budget Estimates (BE), Revised Estimates (RE), and Actuals from official Budget documents.',
        plannedScope: [
          'Fiscal year overview covering revenue, capital spending, and borrowings',
          'Plain-language glossary explaining fiscal metrics and budget heads',
          'Source citations to Expenditure Profile and Budget at a Glance PDFs',
        ],
        primarySources: ['India Budget (indiabudget.gov.in)'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 6',
      },
      {
        slug: 'expenditure',
        path: '/public-money/expenditure',
        label: 'Government expenditure',
        shortLabel: 'Expenditure',
        eyebrow: 'PUBLIC MONEY · ACCOUNTS',
        description:
          'Monthly and annual actual Union expenditure compared against budgeted estimates using official accounts data.',
        plannedScope: [
          'Monthly fiscal tracking sourced from Controller General of Accounts releases',
          'Revenue vs. capital expenditure comparisons with exact fiscal units',
          'No decorative charts — visualisations render only from verified series',
        ],
        primarySources: ['Controller General of Accounts (cga.nic.in)'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 6',
      },
      {
        slug: 'ministry-spending',
        path: '/public-money/ministry-spending',
        label: 'Ministry-wise spending',
        shortLabel: 'Ministry Spending',
        eyebrow: 'PUBLIC MONEY · DEMANDS FOR GRANTS',
        description:
          'Year-on-year allocations and actuals broken down by Union Ministry and Demand for Grants.',
        plannedScope: [
          'Comparable multi-year allocation tables with nominal units noted',
          'Cross-links to ministry profiles and Standing Committee grant reviews',
          'Transparent annotations when budget heads are merged or renamed',
        ],
        primarySources: ['Demands for Grants (indiabudget.gov.in)'],
        evidenceTypes: ['Official Record'],
        stage: 'Scheduled · Phase 6',
      },
      {
        slug: 'allocations',
        path: '/public-money/allocations',
        label: 'Public schemes and allocations',
        shortLabel: 'Allocations',
        eyebrow: 'PUBLIC MONEY · SCHEME FUNDING',
        description:
          'Funding allocations and reported utilisation for major Central Sector and Centrally Sponsored schemes.',
        plannedScope: [
          'Side-by-side BE, RE, and Actuals per scheme where reported',
          'Direct links to parliamentary replies on unspent balances',
          'Clear distinction between announced outlay and annual budget release',
        ],
        primarySources: ['Expenditure Budget Statements', 'Parliamentary Q&A'],
        evidenceTypes: ['Official Record', 'Government Claim'],
        stage: 'Scheduled · Phase 6',
      },
      {
        slug: 'cag-audits',
        path: '/public-money/cag-audits',
        label: 'CAG reports and audit findings',
        shortLabel: 'CAG Audits',
        eyebrow: 'PUBLIC MONEY · INDEPENDENT AUDIT',
        description:
          'Structured index of Comptroller and Auditor General reports, audit observations, and reported compliance status.',
        plannedScope: [
          'Report number, year, ministry, audit type, and full PDF reference',
          'Concise plain-language summary of key findings and government response',
          'Follow-up status in Public Accounts Committee reports where available',
        ],
        primarySources: ['Comptroller and Auditor General of India (cag.gov.in)'],
        evidenceTypes: ['Official Record', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 6',
      },
    ],
  },
  {
    key: 'research',
    label: 'Research',
    path: '/research',
    accent: '#1A365D',
    eyebrow: 'EXPLAINERS & NATIONAL ISSUES',
    summary:
      'Citation-backed backgrounders and neutral explainers across core national domains, separating verified official data from open policy debates.',
    overviewScope: [
      'Structured template: Summary → Background → Verified Data → Open Questions → Sources',
      'Cross-links to relevant bills, budgets, parliamentary debates, and audits',
      'Clear separation between independent research and LokLekha synthesis',
      'Zero opinion presented as fact',
    ],
    primarySources: ['Official Datasets', 'CAG Reports', 'Independent Research Institutions'],
    stage: 'Scheduled · Phase 9',
    children: [
      {
        slug: 'economy',
        path: '/research/economy',
        label: 'Economy',
        eyebrow: 'RESEARCH · ECONOMY',
        description:
          'Explainers on growth, inflation, public debt, taxation, trade, and Union fiscal policy anchored to official series.',
        plannedScope: [
          'Plain-language primers grounded in MoSPI, RBI, and Budget releases',
          'Methodology notes explaining revisions and base years',
          'Direct links to relevant Finance Bills and Budget debates',
        ],
        primarySources: ['MoSPI', 'RBI', 'India Budget'],
        evidenceTypes: ['Official Record', 'Independent Research', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'education',
        path: '/research/education',
        label: 'Education',
        eyebrow: 'RESEARCH · EDUCATION',
        description:
          'Evidence-based briefings on school and higher education policy, funding, learning outcomes, and statutory bodies.',
        plannedScope: [
          'Official UDISE+ and AISHE statistical context',
          'Budget and scheme tracking for national education programmes',
          'Neutral overview of ongoing policy debates and state variations',
        ],
        primarySources: ['Ministry of Education', 'UDISE+', 'AISHE'],
        evidenceTypes: ['Official Record', 'Independent Research'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'healthcare',
        path: '/research/healthcare',
        label: 'Healthcare',
        eyebrow: 'RESEARCH · HEALTHCARE',
        description:
          'Source-first explainers on public health infrastructure, health spending, insurance schemes, and regulatory decisions.',
        plannedScope: [
          'National Health Accounts and NFHS references with survey years',
          'Central vs. state health funding structure explained plainly',
          'Audit and Standing Committee observations on health schemes',
        ],
        primarySources: ['Ministry of Health & Family Welfare', 'NFHS', 'CAG Reports'],
        evidenceTypes: ['Official Record', 'Independent Research'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'employment',
        path: '/research/employment',
        label: 'Employment',
        eyebrow: 'RESEARCH · EMPLOYMENT',
        description:
          'Clear guides to labour-force surveys, job-market indicators, labour codes, and employment programmes.',
        plannedScope: [
          'PLFS definitions explained clearly (LFPR, WPR, unemployment rate)',
          'Status of labour laws, rules, and state notifications',
          'Official allocations and expenditure under employment schemes',
        ],
        primarySources: ['MoSPI PLFS', 'Ministry of Labour & Employment'],
        evidenceTypes: ['Official Record', 'Independent Research'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'agriculture',
        path: '/research/agriculture',
        label: 'Agriculture',
        eyebrow: 'RESEARCH · AGRICULTURE',
        description:
          'Structured explainers on MSP, procurement, subsidies, irrigation, farm income surveys, and agricultural policy.',
        plannedScope: [
          'Historical MSP and procurement figures from CACP / FCI sources',
          'Food and fertiliser subsidy allocations from the Union Budget',
          'Neutral synthesis of institutional and farmer-focused debates',
        ],
        primarySources: ['CACP', 'Ministry of Agriculture', 'India Budget'],
        evidenceTypes: ['Official Record', 'Independent Research'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'infrastructure',
        path: '/research/infrastructure',
        label: 'Infrastructure',
        eyebrow: 'RESEARCH · INFRASTRUCTURE',
        description:
          'Briefings on transport, energy, digital public infrastructure, urban projects, and capital expenditure execution.',
        plannedScope: [
          'Official project cost and timeline tracking where published',
          'Capital outlay comparisons across railways, roads, power, and ports',
          'CAG audit observations on delays and cost overruns',
        ],
        primarySources: ['MoSPI Project Monitoring', 'CAG Reports', 'Union Ministries'],
        evidenceTypes: ['Official Record', 'Independent Research'],
        stage: 'Scheduled · Phase 9',
      },
      {
        slug: 'explainers',
        path: '/research/explainers',
        label: 'National policy explainers',
        shortLabel: 'Explainers',
        eyebrow: 'RESEARCH · PRIMERS',
        description:
          'Timeless civic guides explaining how India’s Parliament, federalism, budgets, courts, and laws actually work.',
        plannedScope: [
          'How a Bill becomes an Act in India',
          'Understanding Starred vs. Unstarred Questions and Zero Hour',
          'How to read the Union Budget and a CAG Audit Report',
        ],
        primarySources: ['Constitution of India', 'Rules of Procedure (LS & RS)'],
        evidenceTypes: ['Official Record', 'LokLekha Analysis'],
        stage: 'Scheduled · Phase 9',
      },
    ],
  },
];

export const FOOTER_LINKS = {
  platform: [
    {label: 'Today', path: '/today'},
    {label: 'Parliament', path: '/parliament'},
    {label: 'Politics', path: '/politics'},
    {label: 'Governance', path: '/governance'},
    {label: 'Public Money', path: '/public-money'},
    {label: 'Research', path: '/research'},
  ],
  transparency: [
    {label: 'About LokLekha', path: '/about'},
    {label: 'Methodology & Neutrality', path: '/methodology'},
    {label: 'Source Transparency', path: '/sources'},
    {label: 'Watch Opening Film', path: '/'},
  ],
} as const;

export function findPrimarySection(pathname: string): PrimarySectionConfig | undefined {
  return PRIMARY_NAV.find(
    (section) => pathname === section.path || pathname.startsWith(`${section.path}/`),
  );
}

export function findSubRoute(
  pathname: string,
): {section: PrimarySectionConfig; sub: SubRouteConfig} | undefined {
  for (const section of PRIMARY_NAV) {
    const sub = section.children.find((c) => c.path === pathname);
    if (sub) return {section, sub};
  }
  return undefined;
}
