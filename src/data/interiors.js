// Walk-in interiors. Each counter is staffed by its named agent during office hours (9 am to 6 pm in game
// time) and by a desk colleague the rest of the day, so every service works around the clock.
// `services` are the screens that open at the counter (see ui/Services.js and ui/LifeServices.js).

export const OFFICE_HOURS = [9, 18];
export const onDuty = (hour) => hour >= OFFICE_HOURS[0] && hour < OFFICE_HOURS[1];

export const INTERIORS = {
  tower: {
    building: 'accofintra-hq', title: 'AccoFinTra Tower · Service Hall', w: 52, d: 36, h: 7.5, theme: 'tower', token: 'A',
    counters: [
      // back wall (north), left to right
      { id: 'mutual-fund', name: 'Mutual Funds', agent: 'mf-advisor', accent: 0x2fbf71, services: ['mf-invest', 'calc:lumpsum', 'calc:swp'], blurb: 'Invest a lump sum in AccoFinTra funds, track NAVs and redeem.' },
      { id: 'sip-desk', name: 'SIP Desk', agent: 'sip-coach', accent: 0x58c48b, services: ['mf-sip', 'calc:sip', 'calc:stepup'], blurb: 'Start, step up or stop SIPs.' },
      { id: 'bonds-fno', name: 'Bonds and Derivatives', agent: 'etf-specialist', accent: 0x5aa9e6, services: ['bond-desk', 'fno', 'calc:bond', 'calc:option'], blurb: 'G-Secs, T-bills and corporate bonds on one side; futures and options paper trading on the other.' },
      { id: 'commodities', name: 'Gold and Commodities', agent: null, accent: 0xf0c868, services: ['gold-desk', 'commodity-board'], blurb: 'Digital gold and silver, Sovereign Gold Bonds and commodity prices.' },
      { id: 'research', name: 'Research and IPOs', agent: null, accent: 0x5aa9e6, services: ['results', 'ipo', 'company-research'], blurb: 'Quarterly results, analyst views and the IPO desk.' },
      { id: 'govt-savings', name: 'Small Savings', agent: 'savings-agent', accent: 0xe5534b, services: ['govt-schemes', 'calc:ppf'], blurb: 'PPF, NSC, SCSS and Sukanya Samriddhi.' },
      // east wall
      { id: 'insurance', name: 'Insurance', agent: 'insurance-consultant', accent: 0x9b7fd4, services: ['insurance-desk', 'calc:cover'], blurb: 'Term, health and motor cover.' },
      { id: 'retirement', name: 'Retirement and EPF', agent: 'retirement-planner', accent: 0x2fbf71, services: ['epf', 'nps', 'calc:retirement', 'calc:epf'], blurb: 'EPF, NPS and annuities.' },
      { id: 'tax-office', name: 'Tax Desk', agent: 'tax-consultant', accent: 0xd4a846, services: ['tax-filing', 'holding-periods'], blurb: 'Compare regimes, file your return and see your capital gains.' },
      { id: 'real-estate', name: 'Property and REITs', agent: null, accent: 0xb5563c, services: ['property', 'calc:rental'], blurb: 'Buy, rent or sell homes and invest in a REIT.' },
      { id: 'job-centre', name: 'Jobs and Budgeting', agent: 'budget-coach', accent: 0xf08a3c, services: ['jobs', 'calc:budget'], blurb: 'Find a job, read your payslip and plan your budget.' },
      // west wall
      { id: 'credit-bureau', name: 'Credit Bureau', agent: null, accent: 0x2fbf71, services: ['credit-report'], blurb: 'Your credit score and report, free to check.' },
      { id: 'fintech', name: 'FinTech and Cyber Safety', agent: 'cyber-officer', accent: 0x5aa9e6, services: ['kyc-upi', 'scam-lab', 'link-lab'], blurb: 'KYC, UPI, the scam lab and link safety.' },
      { id: 'academy', name: 'Financial Academy', agent: 'professor', accent: 0xd4a846, desk: 'academy-desk', services: ['courses', 'doubling-lab', 'journal', 'calc:inflation', 'calc:cagr'], blurb: 'Courses, certificates and money maths.' },
      { id: 'aft-ir', name: 'AccoFinTra Investor Relations', agent: null, accent: 0xd4a846, services: ['aft-investor', 'careers', 'market-board'], blurb: 'AccoFinTra results, dividends, the AGM letter and careers.' },
      // private cabins on the south wall, either side of the entrance
      { id: 'parth-cabin', cabin: true, name: 'Financial Expert\'s Cabin', agent: 'financial-expert', accent: 0xd4a846, services: ['ai-chat', 'calc:goal', 'calc:retirement'], blurb: 'Ask the Financial Expert anything about money. AI-powered, educational answers.' },
      { id: 'aanya-cabin', cabin: true, name: 'Fund Manager\'s Cabin', agent: 'fund-manager', accent: 0x2fbf71, services: ['mf-invest', 'mf-sip', 'calc:cagr'], blurb: 'How the AccoFinTra funds are run: NAVs, expense ratios and staying invested.' },
    ],
  },
  bank: {
    building: 'bank', title: 'Origin Bank · Banking Hall', w: 40, d: 26, h: 7, theme: 'bank', token: 'B',
    counters: [
      { id: 'bank-accounts', name: 'Accounts, UPI and Cards', agent: 'card-counsellor', accent: 0x2fbf71, services: ['bank-accounts', 'credit-report', 'calc:card'], blurb: 'Savings, debit card, UPI and credit card.' },
      { id: 'bank-deposits', name: 'Fixed and Recurring Deposits', agent: 'deposits-officer', accent: 0x16a085, services: ['bank-deposits', 'calc:fd', 'calc:rd'], blurb: 'Open or break FDs and RDs.' },
      { id: 'bank-loans', name: 'Loans', agent: 'loan-officer', accent: 0x3d5a80, services: ['bank-loans', 'calc:emi'], blurb: 'Personal loans priced by your credit score, EMI maths.' },
      // private cabins on the side walls
      { id: 'bank-manager', cabin: true, name: 'Bank Manager\'s Cabin', agent: 'bank-manager', accent: 0xd4a846, desk: 'bank-desk', services: ['interest-wall', 'bank-loans', 'calc:fd', 'calc:emi'], blurb: 'The interest wall, loans and a chat with the manager.' },
      { id: 'analyst-cabin', cabin: true, name: 'Financial Analyst\'s Cabin', agent: 'analyst', accent: 0x5aa9e6, services: ['results', 'company-research', 'ipo', 'calc:cagr'], blurb: 'Quarterly results, company research and IPO notes, explained by the analyst.' },
    ],
  },
  exchange: {
    building: 'stock-exchange', title: 'Origin Stock Exchange · Trading Hall', w: 46, d: 34, h: 11, theme: 'exchange', token: 'E',
    counters: [
      { id: 'trading', name: 'Share Trading', agent: 'stock-broker', accent: 0xd4a846, desk: 'exchange-desk', services: ['trade-stocks', 'market-board'], blurb: 'Buy and sell shares of the eight listed Origin companies.' },
      { id: 'etf-desk', name: 'ETFs', agent: null, accent: 0x5aa9e6, services: ['trade-etfs'], blurb: 'Index, gold, silver and liquid ETFs.' },
      { id: 'listings', name: 'Listings and IPOs', agent: null, accent: 0x2fbf71, services: ['ipo', 'company-research'], blurb: 'Bid for IPOs and read company fundamentals.' },
    ],
  },
  calc: {
    building: 'calc-centre', title: 'Origin Calculator Centre', w: 44, d: 30, h: 8, theme: 'calc', token: 'K',
    counters: [
      { id: 'calc-sip', name: 'SIP and Step-up', agent: null, accent: 0x2fbf71, services: ['calc:sip', 'calc:stepup'], blurb: 'Monthly investing and yearly step-ups.',
        helper: { name: 'Kabir', tip: 'Type how much you can invest every month, the years, and a return you think is fair. Then try a 10% yearly step-up and compare.', look: { skin: 0xb98a62, shirt: 0x2fbf71, pants: 0x1c2333, hair: 0x15110d, hairStyle: 'short', top: 'shirt' } } },
      { id: 'calc-lump', name: 'Lump Sum, CAGR and SWP', agent: null, accent: 0x5aa9e6, services: ['calc:lumpsum', 'calc:cagr', 'calc:swp'], blurb: 'One-time investments, growth rates and withdrawals.',
        helper: { name: 'Ishita', tip: 'CAGR turns a start and end value into one yearly growth rate. Use it to compare any two investments fairly.', look: { skin: 0xd1a27c, shirt: 0x5aa9e6, pants: 0x22262c, hair: 0x241811, hairStyle: 'bob', top: 'kurta' } } },
      { id: 'calc-goal', name: 'Goals and Inflation', agent: null, accent: 0xf08a3c, services: ['calc:goal', 'calc:inflation'], blurb: 'What a goal will cost later, and how much to save for it.',
        helper: { name: 'Rohan', tip: 'Prices rise every year. Put in today\'s cost of your goal and see what it will cost when you need it.', look: { skin: 0x8f5d3c, shirt: 0xf08a3c, pants: 0x2a3340, hair: 0x0d0d0d, hairStyle: 'short', top: 'tshirt' } } },
      { id: 'calc-fd', name: 'FD and RD', agent: null, accent: 0x16a085, services: ['calc:fd', 'calc:rd'], blurb: 'Bank deposits with quarterly compounding.',
        helper: { name: 'Meher', tip: 'Banks compound FDs every quarter. Remember that FD interest is taxed at your slab rate.', look: { skin: 0xa77450, shirt: 0x16a085, pants: 0x16a085, hair: 0x1a120c, hairStyle: 'long', top: 'saree' } } },
      { id: 'calc-loan', name: 'Loans, EMI and Cards', agent: null, accent: 0x3d5a80, services: ['calc:emi', 'calc:card'], blurb: 'EMIs, total interest and credit card costs.',
        helper: { name: 'Dev', tip: 'Look at total interest, not just the EMI. A longer tenure lowers the EMI but raises what you pay overall.', look: { skin: 0xc08a64, shirt: 0x3d5a80, pants: 0x1a1d22, hair: 0x15110d, hairStyle: 'short', top: 'shirt', accessory: 'tie' } } },
      { id: 'calc-retire', name: 'Retirement, EPF and PPF', agent: null, accent: 0xd4a846, services: ['calc:retirement', 'calc:epf', 'calc:ppf'], blurb: 'Your retirement number and long-term savings.',
        helper: { name: 'Tara', tip: 'Start with your monthly expenses today. The planner grows them for inflation and works out the corpus you need.', look: { skin: 0xb98a6a, shirt: 0xd4a846, pants: 0x22262c, hair: 0x1a120c, hairStyle: 'bun', top: 'kurta' } } },
      { id: 'calc-protect', name: 'Insurance, Emergency and Budget', agent: null, accent: 0x9b7fd4, services: ['calc:cover', 'calc:emergency', 'calc:budget'], blurb: 'Life cover, emergency fund and the 50/30/20 budget.',
        helper: { name: 'Neel', tip: 'Protect first: an emergency fund of six months of expenses, then enough term cover for your family.', look: { skin: 0xd1a27c, shirt: 0x9b7fd4, pants: 0x1c2333, hair: 0x241811, hairStyle: 'short', top: 'shirt' } } },
      { id: 'calc-market', name: 'Bonds, Options and Property', agent: null, accent: 0xe5534b, services: ['calc:bond', 'calc:option', 'calc:rental'], blurb: 'Bond prices, option payoffs and rental yield.',
        helper: { name: 'Zoya', tip: 'When interest rates go up, bond prices go down. Move the yield slider and watch the price change.', look: { skin: 0xc08a64, shirt: 0xe5534b, pants: 0x2a3340, hair: 0x15110d, hairStyle: 'long', top: 'kurta' } } },
    ],
  },
  cinema: {
    building: 'cinema', title: 'Cineplex Origin · Lobby', w: 40, d: 30, h: 9, theme: 'cinema', token: 'C',
    counters: [
      { id: 'cine-tickets', name: 'Box Office', agent: null, accent: 0xe5534b, services: ['cinema-tickets'], blurb: 'Book seats for today\'s shows.' },
      { id: 'cine-snacks', name: 'Popcorn and Snacks', agent: null, accent: 0xf0c868, services: ['cinema-snacks'], blurb: 'Combos, and what they cost you over a year of movie nights.' },
    ],
  },
  home: { building: 'home', title: 'Your Home', w: 22, d: 16, h: 3.2, theme: 'home', counters: [] },
};

/** Which interior and counter each named agent works at. */
export const AGENT_COUNTER = {};
for (const [key, def] of Object.entries(INTERIORS)) for (const c of def.counters) if (c.agent) AGENT_COUNTER[c.agent] = { interior: key, counter: c.id, name: c.name };
/** Where each moved service now lives. */
export const COUNTER_OF_SERVICE_BUILDING = {};
for (const c of INTERIORS.tower.counters) COUNTER_OF_SERVICE_BUILDING[c.id] = c.id;

// Desk colleagues who cover counters outside office hours or where no named agent is assigned.
export const COLLEAGUE_LOOKS = [
  { skin: 0xc08a64, shirt: 0xf2f2ee, pants: 0x23303f, hair: 0x15110d, hairStyle: 'short', accessory: 'badge', top: 'shirt' },
  { skin: 0xa77450, shirt: 0x3d5a80, pants: 0x22262c, hair: 0x1a120c, hairStyle: 'bun', accessory: 'badge', top: 'shirt' },
  { skin: 0xd1a27c, shirt: 0xe8e4da, pants: 0x1c2333, hair: 0x241811, hairStyle: 'bob', accessory: 'badge', top: 'shirt' },
  { skin: 0x8f5d3c, shirt: 0x2a3340, pants: 0x1a1d22, hair: 0x0d0d0d, hairStyle: 'short', accessory: 'tie', top: 'suit', outer: 0x2a3340 },
];
