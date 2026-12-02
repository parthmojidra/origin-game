// First-play demo: a short animated walkthrough of how Origin works, shown to new players after the welcome
// card (and any time from Menu > Controls > Replay the demo). It ends by starting the guided city tour.
import { el } from './dom.js';

const MAP = `<svg viewBox="0 0 300 180" class="demo-map" aria-hidden="true">
  <rect x="0" y="0" width="300" height="180" rx="14" fill="#0e1622"/>
  ${[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${14 + c * 56}" y="${14 + r * 54}" width="48" height="44" rx="6" fill="#18263a"/>`).join('')).join('')}
  <rect x="70" y="68" width="48" height="44" rx="6" fill="#1d5fae" class="pulse"/><text x="94" y="94" text-anchor="middle">BANK</text>
  <rect x="126" y="68" width="48" height="44" rx="6" fill="#3d9cf5" class="pulse d2"/><text x="150" y="88" text-anchor="middle">ACCO</text><text x="150" y="100" text-anchor="middle">FINTRA</text>
  <rect x="182" y="68" width="48" height="44" rx="6" fill="#1d5fae" class="pulse d3"/><text x="206" y="88" text-anchor="middle">STOCK</text><text x="206" y="100" text-anchor="middle">EXCH.</text>
  <rect x="70" y="122" width="48" height="44" rx="6" fill="#7a2f2b"/><text x="94" y="148" text-anchor="middle">CINEMA</text>
  <rect x="182" y="122" width="48" height="44" rx="6" fill="#2a6b48"/><text x="206" y="148" text-anchor="middle">HOME</text>
  <circle cx="206" cy="160" r="5" fill="#8fcbff" class="you"/>
</svg>`;

const SLIDES = (touch) => [
  { icon: '🏙️', kicker: 'Welcome to ORIGIN', title: 'Learn money by living it',
    body: 'Origin is a city where every building teaches a money skill. You start at home with ₹10,00,000 of simulated money. Spend it, save it, invest it and see what happens, with no real money at risk.' },
  { icon: touch ? '🕹️' : '⌨️', kicker: 'Controls', title: 'Walk, look and talk',
    body: touch ? 'Left joystick to walk. Drag on the right to look around. Tap TALK near a glowing door, a counter or anyone with a name tag.'
      : 'W A S D to walk, Shift to run. Drag the mouse to look, scroll to zoom. Press E at a glowing door, a counter or anyone with a name tag.',
    keys: touch ? ['Joystick', 'Drag', 'TALK'] : ['W A S D', 'E', 'M map', 'P portfolio', 'T phone'] },
  { map: true, kicker: 'The city', title: 'Money district in the middle',
    body: 'Origin Bank for accounts, FDs and loans. AccoFinTra Tower for mutual funds, insurance and expert cabins. The Stock Exchange for shares, ETFs and IPOs. Your home is in the south-east.' },
  { icon: '🚇', kicker: 'Getting around', title: 'Metro, buses, autos or your own car',
    body: 'Every ride has a fare, and every car has an EMI, fuel and insurance. The Calc Centre, School, Motors and Fuel station sit in the north row. Open the map any time to set a waypoint.' },
  { icon: '🎬', kicker: 'Cineplex', title: 'Free Money Shorts on IMAX',
    body: 'Four short films on SIPs, emergency funds, the 50/30/20 rule and the credit card minimum due trap. Tickets are free at the Box Office.' },
  { icon: '🧭', kicker: 'Your first mission', title: 'Take the guided tour',
    body: 'Open your laptop, step outside, then follow the blue route to the Bank, the Stock Exchange and the Cineplex. Everything is simulated and for learning only, not financial advice.' },
];

export function showDemo(root, { touch = false, onDone } = {}) {
  const slides = SLIDES(touch);
  const back = el(`<div class="demo-back" role="dialog" aria-modal="true" aria-label="How to play Origin">
    <div class="demo-card">
      <div class="demo-top"><span class="origin-logo" role="img" aria-label="ORIGIN"></span><button class="demo-skip" data-demo-skip>Skip demo</button></div>
      <div class="demo-stage"></div>
      <div class="demo-dots">${slides.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
      <div class="demo-nav"><button class="fw-btn ghost" data-prev>Back</button><button class="fw-btn primary" data-next>Next</button></div>
    </div></div>`);
  const stage = back.querySelector('.demo-stage'), next = back.querySelector('[data-next]'), prev = back.querySelector('[data-prev]');
  let i = 0, done = false;
  const finish = () => { if (done) return; done = true; back.classList.add('out'); setTimeout(() => back.remove(), 250); onDone?.(); };
  const show = () => {
    const s = slides[i];
    stage.innerHTML = `<div class="demo-slide">
      ${s.map ? MAP : `<div class="demo-icon">${s.icon}</div>`}
      <div class="demo-kicker">${s.kicker}</div><h2>${s.title}</h2><p>${s.body}</p>
      ${s.keys ? `<div class="demo-keys">${s.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</div>` : ''}</div>`;
    back.querySelectorAll('.demo-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    prev.style.visibility = i ? 'visible' : 'hidden';
    next.textContent = i === slides.length - 1 ? 'Start the tour' : 'Next';
  };
  next.addEventListener('click', () => { if (i < slides.length - 1) { i++; show(); } else finish(); });
  prev.addEventListener('click', () => { if (i) { i--; show(); } });
  back.querySelector('[data-demo-skip]').addEventListener('click', finish);
  back.querySelectorAll('.demo-dots i').forEach((d) => d.addEventListener('click', () => { i = Number(d.dataset.i); show(); }));
  const key = (e) => { if (!back.isConnected) return document.removeEventListener('keydown', key);
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); next.click(); } else if (e.key === 'ArrowLeft') prev.click(); else if (e.key === 'Escape') finish(); };
  document.addEventListener('keydown', key);
  show(); root.appendChild(back);
  return { close: finish };
}
