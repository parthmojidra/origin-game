// Cineplex lineup: Origin Money Shorts, four animated finance-tip films made for the game (shorts/make.py).
// Each entry: { id, title, short, poster, color, status: 'now' | 'soon', clip: 'trailers/<id>.mp4',
//   price: [IMAX seat, IMAX recliner], times: [...] }. Up to four entries get a screen each.
import sip from '../assets/posters/sip.jpg';
import emergency from '../assets/posters/emergency.jpg';
import budget from '../assets/posters/budget.jpg';
import creditcard from '../assets/posters/creditcard.jpg';

const TIMES = ['10:00', '12:30', '15:00', '18:00', '21:00'];
export const LINEUP = [
  { id: 'sip', title: 'Money Shorts 1: The Power of SIP', short: 'POWER OF SIP', poster: sip, color: 0x3d9cf5, status: 'now', clip: 'trailers/sip.mp4', price: [0, 0], times: TIMES },
  { id: 'emergency', title: 'Money Shorts 2: Emergency Fund', short: 'EMERGENCY FUND', poster: emergency, color: 0x2fbf71, status: 'now', clip: 'trailers/emergency.mp4', price: [0, 0], times: TIMES },
  { id: 'budget', title: 'Money Shorts 3: The 50/30/20 Rule', short: '50/30/20 RULE', poster: budget, color: 0xf0b446, status: 'now', clip: 'trailers/budget.mp4', price: [0, 0], times: TIMES },
  { id: 'creditcard', title: 'Money Shorts 4: The Minimum Due Trap', short: 'MINIMUM DUE TRAP', poster: creditcard, color: 0xe5534b, status: 'now', clip: 'trailers/creditcard.mp4', price: [0, 0], times: TIMES },
];
export const statusLabel = (m) => (m.status === 'now' ? 'NOW SHOWING' : 'COMING SOON');
export const filmById = Object.fromEntries(LINEUP.map((m) => [m.id, m]));
export const COMING_SOON = { title: 'Origin Money Shorts', sub: 'Finance tips on the big screen · coming soon' };
