// Origin locations. Footprints are in world metres (centre x/z, width along x, depth along z).
// `door` is the side of the footprint holding the entrance; it faces a boulevard.
// `services` are the working features inside (see ui/Services.js). Every building is open to everyone.

export const BUILDINGS = [
  {
    id: 'accofintra-hq', name: 'AccoFinTra Tower', short: 'ACCOFINTRA', style: 'tower', interior: 'tower',
    x: 0, z: -6, w: 28, d: 20, h: 120, color: 0x141a24, accent: 0xd4a846, door: '+z',
    blurb: 'The heart of Origin and the tallest building in the city. Walk in: agents at 15 counters handle funds, SIPs, bonds and derivatives, gold, research and IPOs, savings schemes, insurance, retirement, tax, property, jobs, your credit report, KYC and UPI, courses and AccoFinTra investor relations.',
    services: [],
  },
  {
    id: 'stock-exchange', name: 'Origin Stock Exchange', short: 'STOCK EXCHANGE', style: 'bse', interior: 'exchange',
    x: 50, z: 0, w: 30, d: 28, h: 92, color: 0xcfc8b8, accent: 0xd4a846, door: '+z', desk: 'exchange-desk',
    blurb: 'A tall exchange tower with a trading hall, inspired by Mumbai\'s historic exchange building. Trade shares and ETFs at the counters, watch the giant index board, and bid for IPOs at the listings desk.',
    services: [],
  },
  {
    id: 'bank', name: 'Origin Bank', short: 'ORIGIN BANK', style: 'bank', interior: 'bank',
    x: -50, z: 0, w: 30, d: 24, h: 15, color: 0xe6dfd0, accent: 0x2fbf71, door: '+x', desk: 'bank-desk',
    blurb: 'A classic banking hall with separate counters: accounts and cards, deposits, loans, and the manager\'s cabin.',
    services: [],
  },
  {
    id: 'car-showroom', name: 'Origin Motors Showroom', short: 'MOTORS', style: 'showroom',
    x: 100, z: -50, w: 30, d: 20, h: 9, color: 0x1f2630, accent: 0xd4a846, door: '-x',
    blurb: 'Scooters to sports cars. Pay in full or with a car loan, then live with insurance, fuel and depreciation. A car is a cost, not an investment.',
    services: ['car-showroom', 'calc:emi'],
  },
  {
    id: 'clothing-store', name: 'Style Studio', short: 'STYLE STUDIO', style: 'boutique',
    x: -100, z: 50, w: 22, d: 18, h: 11, color: 0xf1e9e4, accent: 0xc0577a, door: '+x',
    blurb: 'Outfits and accessories for your avatar. Everything you buy stays in your wardrobe; change looks any time from your phone.',
    services: ['clothing-store', 'calc:budget'],
  },
  {
    id: 'fuel-station', name: 'Origin Fuels and EV Charging', short: 'FUEL · EV', style: 'pump',
    x: -50, z: -50, w: 8, d: 7, h: 4.5, color: 0xe8e4da, accent: 0xe5534b, door: '+x',
    blurb: 'Petrol, CNG and EV fast charging. Park your vehicle under the canopy and fill up.',
    services: ['fuel-station'],
  },
  {
    id: 'home', name: 'Your Home', short: 'HOME', style: 'house', interior: 'home',
    x: 46, z: 46, w: 16, d: 12, h: 7.5, color: 0xf0e6d6, accent: 0xb5563c, door: '-z',
    blurb: 'Your own house with a garage. Check your portfolio on the laptop, change clothes, rest, or take a car out of the garage.',
    services: [],
  },
  {
    id: 'cinema', name: 'Cineplex Origin', short: 'CINEPLEX', style: 'cinema', interior: 'cinema',
    x: -50, z: 50, w: 30, d: 28, h: 16, color: 0x1b1d24, accent: 0xe5534b, door: '+x',
    blurb: 'A four-screen multiplex. Tickets, snacks, and a lesson in how much the popcorn really costs.',
    services: [],
  },
  {
    id: 'school', name: 'Origin Public School and College', short: 'SCHOOL', style: 'school',
    x: -100, z: -50, w: 34, d: 24, h: 12, color: 0xb5563c, accent: 0xf2f2ee, door: '+x',
    blurb: 'Evening diploma courses for adults, with fees paid upfront or through an education loan (and its tax benefit).',
    services: ['school', 'calc:emi'],
  },
  {
    id: 'calc-centre', name: 'Origin Calculator Centre', short: 'CALC CENTRE', style: 'calc', interior: 'calc',
    x: 0, z: -50, w: 30, d: 24, h: 13, color: 0x20252d, accent: 0xf0c868, door: '+z',
    blurb: 'Every money calculator under one roof, each with a helper who explains what to type in and how to read the answer.',
    services: [],
  },
];

// Services that used to have their own buildings now live at counters inside AccoFinTra Tower.
// Old ids still resolve (waypoints, agent "show me" buttons) and lead to the tower.
export const MOVED_TO_TOWER = ['bond-market', 'derivatives', 'commodities', 'research', 'mutual-fund', 'fintech', 'academy', 'insurance', 'retirement', 'real-estate', 'govt-savings', 'tax-office', 'job-centre', 'credit-bureau'];

// Bus stops (shelters on the pavement). The city bus loops through them in this order.
export const BUS_STOPS = [
  { id: 'bs-tower', name: 'AccoFinTra Tower and Exchange', x: 12, z: 20.5, road: 'z', at: 25 },
  { id: 'bs-bank', name: 'Bank and Cinema', x: -62, z: 20.5, road: 'z', at: 25 },
  { id: 'bs-style', name: 'Style Studio', x: -79.5, z: 62, road: 'x', at: -75 },
  { id: 'bs-bazaar', name: 'Bazaar', x: 38, z: -70.5, road: 'z', at: -75 },
  { id: 'bs-mart', name: 'Home and East Homes', x: 79.5, z: 62, road: 'x', at: 75 },
  { id: 'bs-motors', name: 'Motors', x: 79.5, z: -38, road: 'x', at: 75 },
  { id: 'bs-north', name: 'School and Fuels', x: -88, z: -70.5, road: 'z', at: -75 },
];

// Block uses (block centre coordinates). The 5 × 5 core is hand-placed; the outer ring is generated.
// Blocks holding a landmark building are left out automatically. (0, 50) is Central Park (built separately).
const CORE = {
  residential: [[-100, 0], [100, 0], [100, 50]],
  parks: [],
  bazaar: [[50, -50]],
  business: [],
};
const LANDMARKS = { lake: [], stadium: [], centralPark: [[0, 50]] };
const RING = [-100, -50, 0, 50, 100], RING_Z = [-50, 0, 50];
const hasBuilding = (x, z) => BUILDINGS.some((b) => Math.abs(b.x - x) < 25 && Math.abs(b.z - z) < 25);
const extra = { residential: [], parks: [], business: [] };
const taken = (x, z) => [...Object.values(CORE), ...Object.values(LANDMARKS)].some((l) => l.some(([a, b]) => a === x && b === z)) || hasBuilding(x, z);
for (const x of RING) for (const z of RING_Z) {
  if (Math.max(Math.abs(x), Math.abs(z)) <= 100 || taken(x, z)) continue;
  const k = ((x * 7 + z * 13) / 50 + 100) % 9; // deterministic variety
  if (z <= -150 || (x >= 150 && z <= 50)) extra[k < 1.5 ? 'parks' : 'business'].push([x, z]);
  else extra[k < 2 ? 'parks' : 'residential'].push([x, z]);
}
const free = (l) => l.filter(([x, z]) => !hasBuilding(x, z));
export const DISTRICTS = {
  residential: free([...CORE.residential, ...extra.residential]),
  parks: free([...CORE.parks, ...extra.parks]),
  bazaar: CORE.bazaar,
  business: free([...CORE.business, ...extra.business]),
  ...LANDMARKS,
};

// Origin Metro Blue Line: an elevated line over the boulevard at z = -25 (behind AccoFinTra Tower).
// Each station has a street entrance on the north pavement. Fares are illustrative.
export const METRO_Z = -25;
export const METRO_STATIONS = [
  { id: 'm-west', name: 'West End', x: -100 },
  { id: 'm-exchange', name: 'Origin Bank', x: -50, side: 1 },
  { id: 'm-tower', name: 'Stock Exchange', x: 50 },
  { id: 'm-east', name: 'Motors and East End', x: 100 },
];
export const metroFare = (stops) => [0, 20, 30, 40][Math.min(3, stops)];

/** Entrance point (outside the door) and the yaw a player faces when walking in. */
export function doorPoint(b, offset = 1.9) {
  switch (b.door) {
    case '+z': return { x: b.x, z: b.z + b.d / 2 + offset, face: Math.PI };
    case '-z': return { x: b.x, z: b.z - b.d / 2 - offset, face: 0 };
    case '+x': return { x: b.x + b.w / 2 + offset, z: b.z, face: -Math.PI / 2 };
    case '-x': return { x: b.x - b.w / 2 - offset, z: b.z, face: Math.PI / 2 };
    default: throw new Error(`bad door side ${b.door}`);
  }
}

export const buildingById = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
for (const id of MOVED_TO_TOWER) buildingById[id] = buildingById['accofintra-hq'];
