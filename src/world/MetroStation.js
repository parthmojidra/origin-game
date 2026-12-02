import * as THREE from 'three';
import { CollisionWorld } from './Collision.js';
import { createCharacter, animateCharacter } from '../entities/Character.js';
import { signTexture, labelTexture } from '../utils/textures.js';
import { METRO_STATIONS, metroFare } from '../data/buildings.js';
import { trainMesh } from './CityExtras.js';

// A walk-in Origin Metro station. The journey works like a real metro:
//   1. buy a token (for one destination) or a smart card at the ticket counter or a machine,
//   2. tap in at the fare gates,
//   3. wait on the platform while the board counts down to the next train,
//   4. board when the doors open, ride, and get off,
//   5. tap out at the destination's gates (token collected, card charged) and walk out to the street.
// The concourse is in front (south), the gate line across the middle, the platform and track at the back.

export const CARD = { price: 150, deposit: 50, discount: 0.1, minBalance: 40, topups: [100, 200, 500] };
export const HEADWAY = 26; // seconds between trains (game feel, not a real timetable)
const DWELL = 16, RUN_IN = 8;
const W = 44, D = 34, H = 7;
const TRACK_Z = -13.4, EDGE_Z = -10.4, GATE_Z = 1;

const hex = (c) => '#' + new THREE.Color(c).getHexString();
const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
export const stationIndex = (id) => METRO_STATIONS.findIndex((s) => s.id === id);
export const stopsBetween = (a, b) => Math.abs(stationIndex(a) - stationIndex(b));
export const cardFare = (n) => Math.round(metroFare(n) * (1 - CARD.discount));
/** +1 when the train runs towards the east end of the line, -1 towards the west end. */
export const directionTo = (from, to) => Math.sign(stationIndex(to) - stationIndex(from));
export const terminalFor = (dir) => (dir > 0 ? METRO_STATIONS[METRO_STATIONS.length - 1] : METRO_STATIONS[0]);

const CROWD = [
  { skin: 0xc08a64, shirt: 0x5aa9e6, pants: 0x2a3340, hair: 0x15110d, hairStyle: 'short', top: 'tshirt' },
  { skin: 0xa77450, shirt: 0xc0577a, pants: 0xc0577a, hair: 0x1a120c, hairStyle: 'long', top: 'saree' },
  { skin: 0xd1a27c, shirt: 0xf08a3c, pants: 0x22262c, hair: 0x241811, hairStyle: 'bob', top: 'kurta' },
  { skin: 0x8f5d3c, shirt: 0xf2f2ee, pants: 0x3d5a80, hair: 0x0d0d0d, hairStyle: 'short', top: 'shirt' },
];

export class MetroStation {
  constructor(stationId, { environment = null } = {}) {
    this.isMetro = true;
    this.station = METRO_STATIONS.find((s) => s.id === stationId);
    this.key = `metro:${stationId}`;
    this.def = { title: `Origin Metro · ${this.station.name}`, counters: [] };
    this.building = null;
    this.counters = [];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a2230);
    this.scene.environment = environment; this.scene.environmentIntensity = 0.45;
    this.collision = new CollisionWorld(Infinity);
    this.spots = [];
    this.animated = [];
    this.spawn = { x: 0, z: D / 2 - 4.4, yaw: Math.PI };
    this.dir = 1; // platform direction shown on the board
    this.train = { state: 'away', t: HEADWAY * (0.35 + Math.random() * 0.4), x: 999, dir: 1 };
    this._build();
  }

  // ------------------------------------------------------------------ geometry
  _add(m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); this.scene.add(m); return m; }

  _build() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xffffff, 0x4a5260, 1.0));
    const key = new THREE.DirectionalLight(0xfff4e0, 0.7); key.position.set(5, 12, 6); s.add(key);
    // floor: concourse granite, platform with tactile strip, sunken track bed
    const platDepth = D / 2 - EDGE_Z, bedDepth = EDGE_Z + D / 2;
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, platDepth).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.25 })), 0, 0, (EDGE_Z + D / 2) / 2);
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, 0.55).rotateX(-Math.PI / 2), lam(0xf0c868)), 0, 0.012, EDGE_Z + 0.55);
    this._add(new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, 0.3), lam(0xbdb7ab)), 0, -0.6, EDGE_Z - 0.15);
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, bedDepth).rotateX(-Math.PI / 2), lam(0x3a3530)), 0, -1.2, (EDGE_Z - D / 2) / 2);
    for (const o of [-0.72, 0.72]) this._add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, 0.1), lam(0x9aa0a6)), 0, -1.05, TRACK_Z + o);
    for (let x = -W / 2; x < W / 2; x += 1.2) this._add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 2.4), lam(0x5a4a3a)), x, -1.14, TRACK_Z);
    this.collision.addBox(0, (EDGE_Z - 0.2 - D / 2) / 2, W + 2, bedDepth - 0.2, 4); // never step onto the track
    // shell
    const wallM = lam(0xe7e3da, { side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wallM, wallM, lam(0xf2f0ea, { side: THREE.BackSide }), new THREE.MeshBasicMaterial({ visible: false }), wallM, wallM]);
    this._add(shell, 0, H / 2 - 1.2, 0);
    for (const [x, z, bw, bd] of [[0, -D / 2 - 0.5, W + 2, 1], [0, D / 2 + 0.5, W + 2, 1], [-W / 2 - 0.5, 0, 1, D + 2], [W / 2 + 0.5, 0, 1, D + 2]]) this.collision.addBox(x, z, bw, bd, H);
    // blue line band and tunnel mouths on the back wall
    this._add(new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, 0.05), new THREE.MeshLambertMaterial({ color: 0x2e6fd6, emissive: 0x2e6fd6, emissiveIntensity: 0.3 })), 0, 3.6, -D / 2 + 0.06);
    for (const sx of [-1, 1]) this._add(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 4.6).rotateY(sx * Math.PI / 2), lam(0x0c0f14)), sx * (W / 2 - 0.05), 1.1, TRACK_Z);
    for (let x = -W / 2 + 4; x < W / 2; x += 6) for (let z = -D / 2 + 4; z < D / 2; z += 6) this._add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfffaf0 })), x, H - 1.22, z);
    // pillars
    for (const x of [-14, 14]) for (const z of [-4, 8]) { this._add(new THREE.Mesh(new THREE.BoxGeometry(0.9, H, 0.9), lam(0xcfd6df)), x, H / 2 - 1.2, z); this.collision.addBox(x, z, 0.9, 0.9, H); }

    this._entrance(); this._ticketing(); this._gates(); this._platform(); this._train(); this._crowd();
  }

  /** Two-faced hanging sign, readable from both sides. */
  _sign(text, accent, sub, w, h, x, y, z) {
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(text, accent, sub, w / h) });
    const g = new THREE.Group(); g.position.set(x, y, z); this.scene.add(g);
    for (const ry of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.y = ry; m.position.z = ry ? -0.03 : 0.03; g.add(m); }
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), lam(0x14181f)));
    return g;
  }

  _entrance() {
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(4, 3).rotateY(Math.PI), new THREE.MeshLambertMaterial({ color: 0x9fc2d4, emissive: 0xbfe0ff, emissiveIntensity: 0.6 })), 0, 1.5, D / 2 - 0.03);
    this._sign('EXIT TO STREET', 0x2fbf71, this.station.name.toUpperCase(), 3.6, 0.6, 0, 3.4, D / 2 - 0.4);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2fbf71, transparent: true, opacity: 0.7 }));
    this._add(ring, 0, 0.02, D / 2 - 1.2);
    this.spots.push({ kind: 'exit', x: 0, z: D / 2 - 1.2, label: 'Exit to the street', sub: this.station.name });
    // big station name over the gates, facing the entrance
    this._sign(this.station.name.toUpperCase(), 0x2e6fd6, 'ORIGIN METRO · BLUE LINE', 12, 1.5, 0, 4.6, GATE_Z);
  }

  _ticketing() {
    // staffed ticket and customer-care counter on the west side
    const g = new THREE.Group(); g.position.set(-W / 2 + 2.2, 0, 9); g.rotation.y = Math.PI / 2; this.scene.add(g);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(4, 1.1, 0.9), lam(0x2e6fd6)); desk.position.set(0, 0.55, 0.4); g.add(desk);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.06, 1), new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.2 })); top.position.set(0, 1.12, 0.4); g.add(top);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 0.04), new THREE.MeshLambertMaterial({ color: 0xcfe3ee, transparent: true, opacity: 0.3, depthWrite: false })); glass.position.set(0, 1.75, 0.8); glass.renderOrder = 2; g.add(glass);
    const staff = createCharacter({ skin: 0xb98a62, shirt: 0x2e6fd6, pants: 0x1c2333, hair: 0x15110d, hairStyle: 'short', top: 'shirt' }, { blobShadow: false });
    staff.root.position.set(0, 0, -0.4); g.add(staff.root); this.staff = staff;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('TICKETS · SMART CARD', 0x2e6fd6, 'CUSTOMER CARE · TOP-UP', 5) })); sign.position.set(0, 3, 0); g.add(sign);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.34), new THREE.MeshBasicMaterial({ map: labelTexture('Station staff', 'Ticket counter', '#2e6fd6'), transparent: true })); plate.position.set(-1.2, 1.3, 0.88); plate.rotation.x = -0.25; g.add(plate);
    this.collision.addBox(-W / 2 + 2.6, 9, 1.2, 4.2, 1.2);
    this.spots.push({ kind: 'metro', act: 'ticket', x: -W / 2 + 4.6, z: 9, label: 'Ticket counter', sub: 'Tokens, smart card and top-ups' });
    this._ringAt(-W / 2 + 4.6, 9, 0x2e6fd6);
    // two ticket vending machines on the east side
    for (const z of [5.5, 10.5]) {
      const m = new THREE.Group(); m.position.set(W / 2 - 0.7, 0, z); m.rotation.y = -Math.PI / 2; this.scene.add(m);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.8), lam(0x2e6fd6)); body.position.y = 1; m.add(body);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55), new THREE.MeshBasicMaterial({ map: tvmScreen(), toneMapped: false })); scr.position.set(0, 1.45, 0.41); m.add(scr);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), lam(0x0c0f14)); slot.position.set(0, 0.8, 0.41); m.add(slot);
      this.collision.addBox(W / 2 - 0.7, z, 0.9, 1.3, 2);
      this.spots.push({ kind: 'metro', act: 'ticket', x: W / 2 - 2.4, z, label: 'Ticket vending machine', sub: 'Pay by UPI or card' });
      this._ringAt(W / 2 - 2.4, z, 0x2e6fd6);
    }
    // line map on the south wall near the machines
    const map = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), new THREE.MeshBasicMaterial({ map: lineMapTex(this.station.id) })); this._add(map, 11, 2.4, D / 2 - 0.06).rotation.y = Math.PI;
    const fares = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), new THREE.MeshBasicMaterial({ map: fareTex(this.station.id) })); this._add(fares, -11, 2.4, D / 2 - 0.06).rotation.y = Math.PI;
  }

  _ringAt(x, z, color) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.58, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65 }));
    this._add(r, x, 0.02, z);
  }

  _gates() {
    // automatic fare gates: cabinets with flaps; glass barriers out to the side walls
    const cab = lam(0xc9ccd1), top = lam(0x2b2f38), green = new THREE.MeshBasicMaterial({ color: 0x2cff6a }), red = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    this.flaps = [];
    for (let i = 0; i < 6; i++) {
      const x = -7.5 + i * 3;
      this._add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 1.8), cab), x, 0.52, GATE_Z);
      this._add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 1.85), top), x, 1.07, GATE_Z);
      this._add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 12).rotateX(-Math.PI / 2), i < 3 ? green : red), x, 1.11, GATE_Z + 0.5);
      if (i < 5) for (const s of [-1, 1]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.04), new THREE.MeshLambertMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.6 }));
        this._add(f, x + 1.5 + s * 0.75, 0.75, GATE_Z); f.userData = { home: x + 1.5 + s * 0.75, s }; this.flaps.push(f);
      }
    }
    const glass = new THREE.MeshLambertMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.3, depthWrite: false });
    for (const s of [-1, 1]) { const g = this._add(new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 7.7, 1.3, 0.05), glass), s * (7.7 + (W / 2 - 7.7) / 2), 0.65, GATE_Z); g.renderOrder = 2; }
    this.collision.addBox(0, GATE_Z, W + 2, 0.5, 1.4);
    this._sign('ENTRY', 0x2fbf71, 'TAP TOKEN OR CARD', 3, 0.6, -4.5, 2.4, GATE_Z);
    this._sign('EXIT', 0xe5534b, 'TAP TO LEAVE', 3, 0.6, 4.5, 2.4, GATE_Z);
    this.spots.push({ kind: 'metro', act: 'tapin', x: -4.5, z: GATE_Z + 1.7, label: 'Tap in at the entry gates', sub: 'Token or smart card' });
    this.spots.push({ kind: 'metro', act: 'tapout', x: 4.5, z: GATE_Z - 1.7, label: 'Tap out at the exit gates', sub: 'Token collected, card charged' });
    this._ringAt(-4.5, GATE_Z + 1.7, 0x2fbf71); this._ringAt(4.5, GATE_Z - 1.7, 0xe5534b);
    this.animated.push((dt) => { const open = (this._gateOpen = Math.max(0, (this._gateOpen || 0) - dt)) > 0; for (const f of this.flaps) f.position.x = f.userData.home + (open ? f.userData.s * 0.5 : 0); });
  }

  _platform() {
    // next-train board hanging over the platform, facing the waiting passengers
    this.boardCanvas = document.createElement('canvas'); this.boardCanvas.width = 1024; this.boardCanvas.height = 192;
    this.boardTex = new THREE.CanvasTexture(this.boardCanvas); this.boardTex.colorSpace = THREE.SRGBColorSpace;
    for (const x of [-10, 10]) {
      const bm = new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false });
      const b = this._add(new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2), bm), x, 3.6, -4.2);
      this._add(new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2), bm), x, 3.6, -4.4).rotation.y = Math.PI;
      this._add(new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.4, 0.15), lam(0x14181f)), x, 3.6, -4.3);
      for (const o of [-2.6, 2.6]) this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), lam(0x555b63)), x + o, 5, -4.3);
      b.renderOrder = 1;
    }
    this._sign('PLATFORM 1', 0x2e6fd6, 'BLUE LINE · STAND BEHIND THE YELLOW LINE', 7, 0.9, 0, 3.6, -4.15);
    const wood = lam(0x8a6440);
    for (const x of [-16, -3, 16]) { this._add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.6), wood), x, 0.45, -6.5); this.collision.addBox(x, -6.5, 2.4, 0.6, 0.9); }
    this.spots.push({ kind: 'metro', act: 'board-info', x: 0, z: -8.4, label: 'Wait for the train here', sub: 'Watch the board' });
  }

  _train() {
    const g = new THREE.Group(); g.position.set(999, -0.55, TRACK_Z); this.scene.add(g);
    g.add(trainMesh(false));
    this.doors = [];
    const dm = lam(0xdfe3e8), dark = new THREE.MeshBasicMaterial({ color: 0x2a3340 });
    for (let k = -1; k <= 1; k++) for (const o of [-1.3, 1.3]) {
      const cx = k * 11.4 + o;
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), dark); hole.position.set(cx, 1.6, 1.5); hole.visible = false; g.add(hole);
      const pair = [];
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.47, 2.15, 0.05), dm); p.position.set(cx + s * 0.24, 1.6, 1.51); p.userData = { home: cx + s * 0.24, s }; g.add(p); pair.push(p); }
      this.doors.push({ hole, pair, x: cx });
    }
    this.trainGroup = g;
  }

  _crowd() {
    this.people = [];
    [[-8, -7.6, Math.PI], [6, -8, Math.PI], [12, -7.2, 0.5], [-14, 12, 2], [9, 13, 3.6]].forEach(([x, z, r], i) => {
      const ch = createCharacter({ ...CROWD[i % CROWD.length] }, { blobShadow: false });
      ch.root.position.set(x, 0, z); ch.root.rotation.y = r; this.scene.add(ch.root); this.people.push(ch);
      this.collision.addCircle(x, z, 0.4);
    });
  }

  // ------------------------------------------------------------------ simulation
  /** Seconds until the next train's doors open (0 while it is in the platform). */
  nextTrainIn() {
    const t = this.train;
    if (t.state === 'dwell') return 0;
    if (t.state === 'arriving') return t.t;
    if (t.state === 'departing') return (RUN_IN - t.t) + HEADWAY + RUN_IN;
    return t.t + RUN_IN;
  }
  canBoard() { return this.train.state === 'dwell' && this.train.t > 1.5; }

  /** Show a train already in the platform (used when you arrive on it). */
  arriveWith(dir) { this.dir = dir; this.train = { state: 'dwell', t: 5, dir, x: 0 }; }
  setDirection(dir) {
    if (dir === this.dir) return;
    this.dir = dir;
    if (this.train.state === 'away') this.train.dir = dir;
  }

  update(dt, hour, t) {
    const tr = this.train;
    tr.t -= dt;
    const enter = (s, dur) => { tr.state = s; tr.t = dur; };
    if (tr.state === 'away' && tr.t <= 0) { tr.dir = this.dir; enter('arriving', RUN_IN); }
    else if (tr.state === 'arriving' && tr.t <= 0) enter('dwell', DWELL);
    else if (tr.state === 'dwell' && tr.t <= 0) enter('departing', RUN_IN);
    else if (tr.state === 'departing' && tr.t <= 0) enter('away', HEADWAY);
    // position: decelerate in, accelerate out (the train runs in direction tr.dir along +x/-x)
    const L = 70;
    if (tr.state === 'arriving') { const u = tr.t / RUN_IN; tr.x = -tr.dir * L * u * u; }
    else if (tr.state === 'dwell') tr.x = 0;
    else if (tr.state === 'departing') { const u = 1 - tr.t / RUN_IN; tr.x = tr.dir * L * u * u; }
    else tr.x = 999;
    this.trainGroup.position.x = tr.x;
    this.trainGroup.visible = tr.state !== 'away';
    const open = tr.state === 'dwell' ? Math.min(1, (DWELL - tr.t) / 1.2, tr.t / 1.2) : 0;
    for (const d of this.doors) { d.hole.visible = open > 0.05; for (const p of d.pair) p.position.x = p.userData.home + p.userData.s * 0.5 * Math.max(0, open); }
    // board spots appear at the doors while they are open
    this.spots = this.spots.filter((s) => s.act !== 'board');
    if (this.canBoard()) for (const k of [-1, 0, 1]) this.spots.push({ kind: 'metro', act: 'board', x: k * 11.4, z: EDGE_Z + 1.1, label: 'Board the train', sub: `Towards ${terminalFor(tr.dir).name}` });
    animateCharacter(this.staff, dt, 0);
    for (const p of this.people) animateCharacter(p, dt, 0);
    for (const f of this.animated) f(dt, t);
    this._boardTimer = (this._boardTimer || 0) - dt;
    if (this._boardTimer <= 0) { this._boardTimer = 0.25; this._drawBoard(); }
  }

  _drawBoard() {
    const c = this.boardCanvas, g = c.getContext('2d');
    g.fillStyle = '#05070b'; g.fillRect(0, 0, 1024, 192);
    g.fillStyle = '#2e6fd6'; g.fillRect(0, 0, 14, 192);
    g.font = '700 46px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle';
    const tr = this.train, s = Math.max(0, Math.ceil(this.nextTrainIn()));
    const dest = terminalFor(tr.state === 'away' ? this.dir : tr.dir).name;
    g.fillStyle = '#f0c868'; g.fillText(`BLUE LINE  ${dest.toUpperCase()}`.slice(0, 34), 40, 56);
    g.fillStyle = tr.state === 'dwell' ? '#2cff6a' : '#ffffff';
    const msg = tr.state === 'dwell' ? 'BOARDING NOW · DOORS OPEN' : tr.state === 'arriving' ? 'TRAIN ARRIVING · STAND BACK' : `NEXT TRAIN  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    g.fillText(msg, 40, 136);
    this.boardTex.needsUpdate = true;
  }

  nearest(p) {
    let best = null, bd = 2.3;
    for (const s of this.spots) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  /** Where the player appears: 'street' (from the entrance) or 'platform' (off a train). */
  spawnAt(where) { return where === 'platform' ? { x: 0, z: EDGE_Z + 2.2, yaw: 0 } : this.spawn; }
  openGate() { this._gateOpen = 1.6; }
  paidSide(p) { return p.z < GATE_Z; }
}

// ------------------------------------------------------------------ textures
function tvmScreen() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176; const g = c.getContext('2d');
  g.fillStyle = '#0b1424'; g.fillRect(0, 0, 256, 176); g.fillStyle = '#2e6fd6'; g.fillRect(0, 0, 256, 40);
  g.fillStyle = '#fff'; g.font = '800 20px system-ui'; g.fillText('BUY TOKEN', 16, 27);
  g.font = '600 15px system-ui'; ['Choose destination', 'Pay by UPI or card', 'Top up smart card'].forEach((l, i) => { g.fillStyle = i ? '#cfd6df' : '#f0c868'; g.fillText(`${i + 1}. ${l}`, 16, 72 + i * 32); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lineMapTex(here) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 280; const g = c.getContext('2d');
  g.fillStyle = '#f7f5ef'; g.fillRect(0, 0, 1024, 280);
  g.fillStyle = '#0b1424'; g.font = '800 30px system-ui'; g.fillText('ORIGIN METRO · BLUE LINE', 36, 52);
  g.strokeStyle = '#2e6fd6'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(110, 150); g.lineTo(914, 150); g.stroke();
  METRO_STATIONS.forEach((s, i) => {
    const x = 110 + i * (804 / (METRO_STATIONS.length - 1));
    g.fillStyle = '#fff'; g.strokeStyle = '#2e6fd6'; g.lineWidth = 6; g.beginPath(); g.arc(x, 150, s.id === here ? 22 : 15, 0, Math.PI * 2); g.fill(); g.stroke();
    if (s.id === here) { g.fillStyle = '#e5534b'; g.beginPath(); g.arc(x, 150, 9, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#0b1424'; g.font = `${s.id === here ? 800 : 600} 22px system-ui`; g.textAlign = 'center'; g.fillText(s.name, x, 210);
    if (s.id === here) { g.fillStyle = '#e5534b'; g.font = '700 18px system-ui'; g.fillText('YOU ARE HERE', x, 108); }
    g.textAlign = 'left';
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fareTex(here) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 280; const g = c.getContext('2d');
  g.fillStyle = '#0b1424'; g.fillRect(0, 0, 512, 280); g.fillStyle = '#2e6fd6'; g.fillRect(0, 0, 512, 54);
  g.fillStyle = '#fff'; g.font = '800 26px system-ui'; g.fillText('FARES FROM HERE', 20, 37);
  g.font = '600 20px system-ui';
  METRO_STATIONS.filter((s) => s.id !== here).forEach((s, i) => {
    const n = stopsBetween(here, s.id);
    g.fillStyle = '#e8eefc'; g.fillText(s.name, 20, 92 + i * 40);
    g.fillStyle = '#f0c868'; g.textAlign = 'right'; g.fillText(`₹${metroFare(n)} · card ₹${cardFare(n)}`, 492, 92 + i * 40); g.textAlign = 'left';
  });
  g.fillStyle = '#8b93a1'; g.font = '500 15px system-ui'; g.fillText('Illustrative fares. Smart card saves 10% on every ride.', 20, 266);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export { hex };
