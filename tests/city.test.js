import { describe, it, expect } from 'vitest';
import { Finance } from '../src/sim/Finance.js';
import { GYM_PLANS, HOSPITAL, MEDICINES, DIPLOMAS, NO_COST_EMI } from '../src/sim/Life.js';
import { signalAt, isSignalised, CYCLE, SIGNAL } from '../src/world/Signals.js';
import { BUILDINGS, DISTRICTS, METRO_STATIONS, metroFare, buildingById } from '../src/data/buildings.js';
import { INTERIORS } from '../src/data/interiors.js';
import { CITY } from '../src/config.js';
import { AGENT_COUNTER } from '../src/data/interiors.js';
import { CARD, cardFare, stopsBetween, directionTo, terminalFor } from '../src/world/MetroStation.js';
import { systemPrompt, gameContext, ChatEngine } from '../src/ui/AIChat.js';

describe('round 10 city layout', () => {
  it('is a compact 5 × 5 grid with the landmarks on their own blocks, and no mall', () => {
    expect(CITY.blocks.length).toBe(5);
    expect(buildingById.mall).toBeFalsy();
    for (const id of ['hospital', 'restaurant', 'gym']) expect(buildingById[id]).toBeFalsy();
    for (const id of ['cinema', 'school', 'calc-centre']) expect(buildingById[id]).toBeTruthy();
    for (const b of BUILDINGS) { expect(Math.abs(b.x) + b.w / 2).toBeLessThan(CITY.bound); expect(Math.abs(b.z) + b.d / 2).toBeLessThan(CITY.bound); }
    // no two buildings overlap, and no district block sits under a building
    for (const a of BUILDINGS) for (const b of BUILDINGS) if (a !== b) expect(Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2).toBe(false);
    for (const list of [DISTRICTS.residential, DISTRICTS.business, DISTRICTS.parks]) for (const [x, z] of list) expect(BUILDINGS.some((b) => Math.abs(b.x - x) < 25 && Math.abs(b.z - z) < 25)).toBe(false);
    expect(DISTRICTS.centralPark).toEqual([[0, 50]]);
  });
  it('cinema has a walk-in interior with working counters', () => {
    for (const k of ['cinema']) { expect(INTERIORS[k].counters.length).toBeGreaterThan(1); expect(buildingById[INTERIORS[k].building].interior).toBe(k); }
  });
  it('metro fares rise with distance', () => {
    expect(METRO_STATIONS.length).toBe(4);
    expect(metroFare(1)).toBeLessThan(metroFare(3));
  });
});

describe('traffic signals', () => {
  it('never shows green both ways, and each way gets green every cycle', () => {
    for (let t = 0; t < CYCLE * 2; t += 0.25) {
      const x = signalAt(t, 25, -75, 'x'), z = signalAt(t, 25, -75, 'z');
      expect(x === 'green' && z === 'green').toBe(false);
      expect(x !== 'red' && z !== 'red').toBe(false);
    }
    const greens = Array.from({ length: Math.round(CYCLE * 4) }, (_, i) => signalAt(i / 4, -25, 25, 'z')).filter((s) => s === 'green').length;
    expect(greens / 4).toBeCloseTo(SIGNAL.green, 0);
  });
  it('the outer ring road has no signals', () => { expect(isSignalised(25, 25)).toBe(true); expect(isSignalised(175, 25)).toBe(false); });
});

describe('city life services', () => {
  it('gym: cost per visit falls the more you go', () => {
    const f = new Finance(); const c0 = f.cash;
    f.gymJoin('annual'); expect(f.cash).toBe(c0 - GYM_PLANS.annual.price);
    expect(f.gymVisit()).toBe(GYM_PLANS.annual.price);
    expect(() => f.gymVisit()).toThrow(/tomorrow/);
    f.advance(1); expect(f.gymVisit()).toBe(GYM_PLANS.annual.price / 2);
    expect(() => f.gymJoin('monthly')).toThrow(/runs until/);
  });
  it('hospital: no insurance means you pay; a health policy pays day care after the waiting period', () => {
    const f = new Finance();
    expect(f.hospitalVisit('daycare')).toMatchObject({ covered: 0, paid: HOSPITAL.daycare.price });
    f.buyPolicy('health', 500000);
    expect(f.hospitalVisit('daycare').why).toMatch(/waiting/);
    f.advance(31);
    expect(f.hospitalVisit('daycare')).toMatchObject({ covered: HOSPITAL.daycare.price, paid: 0 });
    expect(f.hospitalVisit('checkup').covered).toBe(HOSPITAL.checkup.price);
    expect(f.hospitalVisit('checkup').covered).toBe(0); // one free check-up a year
    expect(f.hospitalVisit('opd').covered).toBe(0);
  });
  it('pharmacy: generics save money', () => {
    const f = new Finance(), m = MEDICINES[1];
    expect(f.buyMedicine(m.id, true)).toEqual({ price: m.generic, saved: m.branded - m.generic });
  });
  it('school: pay upfront or with an education loan', () => {
    const f = new Finance(), d = DIPLOMAS[0], c0 = f.cash;
    f.enrolDiploma(d.id, 'loan'); expect(f.cash).toBe(c0); expect(f.loans.at(-1).kind).toBe('education');
    expect(() => f.enrolDiploma(d.id, 'full')).toThrow(/already/);
    f.enrolDiploma(DIPLOMAS[2].id, 'full'); expect(f.cash).toBe(c0 - DIPLOMAS[2].fee);
  });
  it('electronics: "no-cost" EMI costs more than paying in full', () => {
    const f = new Finance(), q = f.gadgetQuote('phone');
    expect(q.full).toBeCloseTo(q.g.price * (1 - NO_COST_EMI.cashDiscount), 2);
    expect(q.emiTotal).toBeGreaterThan(q.full);
    expect(() => f.buyGadget('phone', 'emi')).toThrow(/credit card/);
    const c0 = f.cash; f.buyGadget('phone', 'full'); expect(f.cash).toBeCloseTo(c0 - q.full, 2);
  });
});

describe('round 11', () => {
  it('Calculator Centre: one counter per calculator group, each with a named helper, covering every calculator', async () => {
    const { CALCULATORS } = await import('../src/sim/calculators.js');
    const cs = INTERIORS.calc.counters;
    expect(cs.length).toBe(8);
    for (const c of cs) { expect(c.helper.name).toBeTruthy(); expect(c.helper.tip.length).toBeGreaterThan(30); }
    const covered = new Set(cs.flatMap((c) => c.services.map((s) => s.replace('calc:', ''))));
    for (const k of CALCULATORS) expect(covered.has(k.id)).toBe(true);
  });
  it('cabins: Praney and Ujwal in the bank, Parth and Aanya in the tower', () => {
    expect(AGENT_COUNTER['bank-manager'].interior).toBe('bank');
    expect(AGENT_COUNTER['analyst'].interior).toBe('bank');
    expect(AGENT_COUNTER['financial-expert'].interior).toBe('tower');
    expect(AGENT_COUNTER['fund-manager'].interior).toBe('tower');
    for (const id of ['bank-manager', 'analyst-cabin', 'parth-cabin', 'aanya-cabin']) expect([...INTERIORS.bank.counters, ...INTERIORS.tower.counters].find((c) => c.id === id).cabin).toBe(true);
    expect(INTERIORS.tower.counters.find((c) => c.id === 'parth-cabin').services[0]).toBe('ai-chat');
  });
  it('metro: card fares are 10% cheaper, directions point to the right terminal', () => {
    expect(cardFare(3)).toBe(Math.round(metroFare(3) * 0.9));
    expect(stopsBetween('m-west', 'm-east')).toBe(3);
    expect(directionTo('m-west', 'm-tower')).toBe(1);
    expect(terminalFor(-1).id).toBe('m-west');
    expect(CARD.minBalance).toBeGreaterThanOrEqual(metroFare(3));
  });
  it('AI chat: prompt keeps it educational and carries the simulated game state; offline fallback answers', async () => {
    const f = new Finance();
    const ctx = gameContext(f);
    expect(ctx).toMatch(/Cash/);
    expect(systemPrompt(ctx)).toMatch(/not personal financial advice/);
    const e = new ChatEngine(); e.mode = 'offline';
    const a = await e.reply([{ role: 'user', content: 'What is a SIP?' }], ctx);
    expect(a).toMatch(/SIP/);
    expect(a).toMatch(/Offline mode/);
  });
});
