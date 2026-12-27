export const brand = {
  name: 'LokLekha',
  wordmark: 'LOKLEKHA',
  tagline: 'Read the Republic',
} as const;

export const navLinks = [
  {label: 'Today', href: '#master-hero'},
  {label: 'Politics', href: '#chapter-04'},
  {label: 'Governance', href: '#chapter-04'},
  {label: 'Accountability', href: '#chapter-02'},
  {label: 'Research & News', href: '#chapter-02'},
] as const;

export const pillars = [
  {
    index: '01',
    title: 'Parliament',
    accent: '#E07820',
    summary:
      'Follow questions, debates, bills, committee scrutiny, and recorded positions across both houses.',
    points: [
      'Questions & floor debates',
      'Bills & legislative stages',
      'MPs, parties & committees',
    ],
    tag: 'LEGISLATIVE RECORD',
  },
  {
    index: '02',
    title: 'Government',
    accent: '#1A365D',
    summary:
      'Track cabinet decisions, ministry notifications, national schemes, and federal coordination with states.',
    points: [
      'Cabinet & ministry orders',
      'Schemes & policy circulars',
      'Centre & state governance',
    ],
    tag: 'EXECUTIVE ACTION',
  },
  {
    index: '03',
    title: 'Public Money & Outcomes',
    accent: '#1B6B3A',
    summary:
      'Connect budget allocations to actual expenditure, infrastructure delivery, and independent audit findings.',
    points: [
      'Budgets & actual spend',
      'Public projects & timelines',
      'Audit & delivery review',
    ],
    tag: 'PUBLIC ACCOUNTABILITY',
  },
] as const;

export const searchShortcuts = [
  {label: 'Opening Film — Sansad Bhavan to 2047 Vision', category: 'Master Film', href: '#master-hero'},
  {label: 'The Record — Platform Principle', category: 'Editorial', href: '#chapter-02'},
  {label: 'Parliament, Government & Public Money', category: 'Pillars', href: '#chapter-04'},
  {label: 'Daily Briefing & Citizen Services', category: 'Briefing', href: '#chapter-05'},
] as const;
