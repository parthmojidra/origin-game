import * as THREE from 'three';
import { CollisionWorld } from './Collision.js';
import { createCharacter, seatPose } from '../entities/Character.js';
import { signTexture } from '../utils/textures.js';
import { LINEUP } from '../data/lineup.js';

// An IMAX auditorium for one film. The trailer plays on a 32 m screen; sound runs through
// "Origin Surround 3D": the stereo track is spread over 13 virtual speakers (screen L/C/R, side and rear
// surrounds, four overhead height speakers and a subwoofer), each placed in the hall with HRTF 3D audio,
// so it changes as you walk around or sit in different seats. Plus a room reverb. This is a 3D-audio
// simulation in the browser; licensed Dolby Atmos decoding is not available on the web.

const W = 44, D = 52, H = 24;
const SCREEN_W = 32, SCREEN_H = 18; // 16:9, IMAX-sized
const SCREEN_Y = 3 + SCREEN_H / 2, SCREEN_Z = -D / 2 + 0.6;
const ROWS = 12, ROW0 = -6, PITCH = 1.9, PER_SIDE = 22, SEAT_W = 0.72, AISLE = 1.1;
const RISE = 0.0; // flat floor so you can walk anywhere

let sharedCtx = null;
export function audioContext() {
  if (!sharedCtx) { const C = window.AudioContext || window.webkitAudioContext; if (C) sharedCtx = new C(); }
  return sharedCtx;
}

/** Seat centres: row r, column c on the left (-1) or right (+1) block. */
function seatPos(r, side, c) {
  return { x: side * (AISLE + SEAT_W / 2 + c * SEAT_W), z: ROW0 + r * PITCH };
}

export class CinemaHall {
  constructor(filmId, { environment = null } = {}) {
    this.isTheatre = true;
    this.film = LINEUP.find((m) => m.id === filmId);
    this.screenNo = LINEUP.indexOf(this.film) + 1;
    this.key = `theatre:${filmId}`;
    this.def = { title: `Screen ${this.screenNo} IMAX · ${this.film.title}`, counters: [] };
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020203);
    this.scene.environment = environment; this.scene.environmentIntensity = 0.15;
    this.collision = new CollisionWorld(Infinity);
    this.spots = [];
    this.animated = [];
    this.spawn = { x: W / 2 - 3.5, z: D / 2 - 3, yaw: Math.PI };
    this._build();
  }

  _add(m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); this.scene.add(m); return m; }

  _build() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0x8090b0, 0x1a1012, 0.45); s.add(this.hemi);
    this.spill = new THREE.PointLight(0xffffff, 0, 70, 1.2); this.spill.position.set(0, SCREEN_Y, SCREEN_Z + 10); s.add(this.spill);
    // shell: dark acoustic walls, carpet
    const wall = new THREE.MeshLambertMaterial({ color: 0x15161c, side: THREE.BackSide });
    this._add(new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall), 0, H / 2, 0);
    for (const [x, z, bw, bd] of [[0, -D / 2 - 0.5, W + 2, 1], [0, D / 2 + 0.5, W + 2, 1], [-W / 2 - 0.5, 0, 1, D + 2], [W / 2 + 0.5, 0, 1, D + 2]]) this.collision.addBox(x, z, bw, bd, H);
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2a1a24 })), 0, 0.01, 0);
    // side-wall acoustic panels (alternating tones) and wall-wash lights
    const panA = new THREE.MeshLambertMaterial({ color: 0x1d1f28 }), panB = new THREE.MeshLambertMaterial({ color: 0x24202c });
    for (const sx of [-1, 1]) for (let z = -D / 2 + 6; z < D / 2 - 2; z += 4) {
      const p = this._add(new THREE.Mesh(new THREE.BoxGeometry(0.2, H - 6, 3.6), (z / 4) % 2 ? panA : panB), sx * (W / 2 - 0.15), (H - 6) / 2 + 2, z);
      const wash = this._add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6).rotateY(-sx * Math.PI / 2), new THREE.MeshBasicMaterial({ color: this.film.color })), sx * (W / 2 - 0.3), 1.2, z);
      wash.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.film.color).multiplyScalar(0.6) });
      void p;
    }
    // the screen: black masking frame, silver border and the picture
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ color: 0x050506 })), 0, H / 2, -D / 2 + 0.05);
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W + 0.6, SCREEN_H + 0.6), new THREE.MeshBasicMaterial({ color: 0x1a1a1c })), 0, SCREEN_Y, SCREEN_Z - 0.02);
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0c, toneMapped: false });
    this.screen = this._add(new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), this.screenMat), 0, SCREEN_Y, SCREEN_Z);
    // stage in front of the screen
    this._add(new THREE.Mesh(new THREE.BoxGeometry(W, 1, 3), new THREE.MeshLambertMaterial({ color: 0x0d0d10 })), 0, 0.5, -D / 2 + 1.5);
    this.collision.addBox(0, -D / 2 + 1.5, W, 3, 1);
    // speakers you can see: screen channels behind the masking edges, surrounds on walls, height arrays above
    const spk = new THREE.MeshLambertMaterial({ color: 0x0b0b0d }), grille = new THREE.MeshLambertMaterial({ color: 0x24262c });
    const speakerBox = (x, y, z, ry = 0, scale = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(scale); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.6), spk)); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.25), grille); f.position.z = 0.31; g.add(f); s.add(g); };
    for (const sx of [-1, 1]) for (const z of [-8, 2, 12, 20]) speakerBox(sx * (W / 2 - 0.5), 9, z, -sx * Math.PI / 2);
    for (const x of [-12, -4, 4, 12]) speakerBox(x, 9, D / 2 - 0.5, Math.PI);
    for (const sx of [-1, 1]) for (const z of [-4, 10]) { const g = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 1), spk); this._add(g, sx * 9, H - 0.4, z); }
    // seats: two blocks with a centre aisle and side aisles; instanced for speed
    const seatGeo = new THREE.BoxGeometry(0.62, 0.5, 0.62).translate(0, 0.25, 0);
    const backGeo = new THREE.BoxGeometry(0.62, 0.8, 0.14).translate(0, 0.85, 0.3);
    const armGeo = new THREE.BoxGeometry(0.08, 0.3, 0.6).translate(-0.35, 0.6, 0);
    const n = ROWS * PER_SIDE * 2;
    const seatMat = new THREE.MeshLambertMaterial({ color: 0x8a1a28 }), armMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1e });
    const seats = new THREE.InstancedMesh(seatGeo, seatMat, n), backs = new THREE.InstancedMesh(backGeo, seatMat, n), arms = new THREE.InstancedMesh(armGeo, armMat, n);
    const m4 = new THREE.Matrix4();
    this.seatList = [];
    let k = 0;
    for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) for (let c = 0; c < PER_SIDE; c++) {
      const p = seatPos(r, side, c);
      m4.makeTranslation(p.x, RISE * r, p.z); seats.setMatrixAt(k, m4); backs.setMatrixAt(k, m4); arms.setMatrixAt(k, m4); k++;
      this.seatList.push({ r, side, c, x: p.x, z: p.z });
    }
    for (const im of [seats, backs, arms]) { im.computeBoundingSphere(); s.add(im); }
    for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) {
      const x0 = seatPos(r, side, 0).x, x1 = seatPos(r, side, PER_SIDE - 1).x, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0) + SEAT_W;
      this.collision.addBox(cx, ROW0 + r * PITCH + 0.1, w, 0.85, 1.2);
      // row number lights on the aisle ends
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ map: signTexture(String.fromCharCode(65 + r), 0xf0c868, '', 1.5) }));
      this._add(lab, side * (AISLE - 0.05), 0.5, ROW0 + r * PITCH - 0.32).rotation.y = 0;
    }
    // aisle step lights
    const stepM = new THREE.MeshBasicMaterial({ color: 0xffc070 });
    for (let r = 0; r < ROWS; r++) for (const x of [-AISLE + 0.15, AISLE - 0.15, -W / 2 + 1.2, W / 2 - 1.2]) this._add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.08), stepM), x, 0.03, ROW0 + r * PITCH);
    // back wall: exits
    const exitX = W / 2 - 3.5;
    this._add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshLambertMaterial({ color: 0x0a0a0c })), exitX, 1.5, D / 2 - 0.05).rotation.y = Math.PI;
    const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: signTexture('EXIT', 0x2fbf71, 'TO LOBBY', 3.2), toneMapped: false })); this._add(ex, exitX, 3.4, D / 2 - 0.08).rotation.y = Math.PI;
    this.spots.push({ kind: 'exit', x: exitX, z: D / 2 - 1.4, label: 'Exit to the lobby', sub: `Screen ${this.screenNo}` });
    // a few other moviegoers already seated
    const looks = [
      { skin: 0xc08a64, shirt: 0x5aa9e6, pants: 0x2a3340, hair: 0x15110d, hairStyle: 'short', top: 'tshirt' },
      { skin: 0xa77450, shirt: 0xc0577a, pants: 0xc0577a, hair: 0x1a120c, hairStyle: 'long', top: 'saree' },
      { skin: 0xd1a27c, shirt: 0xf08a3c, pants: 0x22262c, hair: 0x241811, hairStyle: 'bob', top: 'kurta' },
      { skin: 0x8f5d3c, shirt: 0xf2f2ee, pants: 0x3d5a80, hair: 0x0d0d0d, hairStyle: 'short', top: 'shirt' },
    ];
    this.audience = [];
    this.taken = new Set();
    [[4, -1, 6], [4, -1, 7], [6, 1, 3], [7, 1, 12], [8, -1, 15], [5, 1, 8], [9, -1, 2], [3, 1, 18]].forEach(([r, side, c], i) => {
      const p = seatPos(r, side, c), ch = createCharacter(looks[i % looks.length], { blobShadow: false });
      ch.root.position.set(p.x, 0.5 - 0.9, p.z + 0.05); ch.root.rotation.y = Math.PI;
      seatPose(ch, 'sit');
      s.add(ch.root); this.audience.push(ch); this.taken.add(`${r}:${side}:${c}`);
    });
  }

  /** Static spots first (exit), else the nearest free seat. */
  nearest(p) {
    let best = null, bd = 2.2;
    for (const s of this.spots) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    if (best) return best;
    let seat = null, sd = 1.15;
    for (const st of this.seatList) {
      if (this.taken.has(`${st.r}:${st.side}:${st.c}`)) continue;
      const d = Math.hypot(st.x - p.x, st.z + 0.75 - p.z);
      if (d < sd) { sd = d; seat = st; }
    }
    if (!seat) return null;
    return { kind: 'seat', seat, x: seat.x, z: seat.z, label: `Sit in seat ${String.fromCharCode(65 + seat.r)}${seat.side < 0 ? PER_SIDE - seat.c : PER_SIDE + 1 + seat.c}`, sub: 'Enjoy the show' };
  }

  spawnAt() { return this.spawn; }

  // ------------------------------------------------------------------ video and 3D sound
  /** All-in-one build: trailers are embedded in the page as base64 and turned into same-origin blob URLs on demand. */
  static embedded(id) { return typeof document !== 'undefined' && document.getElementById(`clip-${id}`); }
  static async blobUrl(id) {
    const el = CinemaHall.embedded(id); if (!el) return null;
    if (!el._url) { const r = await fetch(`data:video/mp4;base64,${el.textContent.trim()}`); el._url = URL.createObjectURL(await r.blob()); el.textContent = ''; }
    return el._url;
  }

  async start() {
    const emb = CinemaHall.embedded(this.film.id);
    // Opened from disk (file://) with separate trailer files: browsers forbid drawing that video onto the 3D screen
    // and routing it through Web Audio, so the film plays in a cinema overlay instead. Embedded trailers (blob URLs)
    // are same-origin, so they always get the full 3D screen and surround sound.
    const local = !emb && typeof location !== 'undefined' && location.protocol === 'file:';
    if (!this.video) {
      const v = document.createElement('video');
      if (!local && !emb) v.crossOrigin = 'anonymous';
      v.src = emb ? await CinemaHall.blobUrl(this.film.id) : this.film.clip; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
      v.addEventListener('error', () => { this.overlay?.remove(); this.overlay = null; } );
      v.addEventListener('error', () => this.onError?.(`Trailer file not found: ${this.film.clip}. Keep the "trailers" folder next to index.html.`));
      this.video = v;
      if (local) {
        this.overlay = document.createElement('div'); this.overlay.className = 'cine-overlay';
        const frame = document.createElement('div'); frame.className = 'cine-frame'; frame.appendChild(v);
        const cap = document.createElement('div'); cap.className = 'cine-cap'; cap.textContent = `Screen ${this.screenNo} IMAX · ${this.film.title}`;
        this.overlay.append(frame, cap);
      } else {
        const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        this.videoTex = tex;
        v.addEventListener('loadedmetadata', () => {
          const a = v.videoWidth / v.videoHeight, sa = SCREEN_W / SCREEN_H;
          this.screen.scale.set(a >= sa ? 1 : a / sa, a >= sa ? sa / a : 1, 1);
        });
        this._audio(v);
      }
    }
    if (this.overlay) { const hud = document.getElementById('hud-root'); hud ? hud.parentNode.insertBefore(this.overlay, hud) : document.body.appendChild(this.overlay); }
    else { this.screenMat.map = this.videoTex; this.screenMat.color.set(0xffffff); this.screenMat.needsUpdate = true; }
    try { this.video.currentTime = 0; } catch { /* not loaded yet */ }
    if (!local) audioContext()?.resume?.();
    return this.video.play();
  }

  stop() { if (this.video) this.video.pause(); this.overlay?.remove(); }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 1; if (!this.master && this.video) this.video.muted = m; }

  _audio(v) {
    const ctx = audioContext(); if (!ctx) return;
    let src;
    try { src = ctx.createMediaElementSource(v); } catch { return; } // file:// or blocked: plain video sound
    const master = ctx.createGain(); this.master = master;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    const split = ctx.createChannelSplitter(2);
    src.connect(split);
    const L = ctx.createGain(), R = ctx.createGain(); split.connect(L, 0); split.connect(R, 1);
    const C = ctx.createGain(); C.gain.value = 0.5; L.connect(C); R.connect(C); // centre = mid
    const spk = (x, y, z, input, gain) => {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 8; p.rolloffFactor = 0.7; p.maxDistance = 80;
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
      const g = ctx.createGain(); g.gain.value = gain; input.connect(g); g.connect(p); p.connect(master);
    };
    const sz = SCREEN_Z + 0.5;
    spk(-13, SCREEN_Y, sz, L, 1.0); spk(0, SCREEN_Y, sz, C, 1.1); spk(13, SCREEN_Y, sz, R, 1.0);       // screen L / C / R
    for (const z of [-8, 2, 12, 20]) { spk(-W / 2 + 0.5, 9, z, L, 0.28); spk(W / 2 - 0.5, 9, z, R, 0.28); } // side surrounds
    spk(-8, 9, D / 2 - 0.5, L, 0.3); spk(8, 9, D / 2 - 0.5, R, 0.3);                                       // rear surrounds
    for (const z of [-4, 10]) { spk(-9, H - 0.5, z, L, 0.22); spk(9, H - 0.5, z, R, 0.22); }              // overhead height layer
    // subwoofer (LFE): low end, not positional, felt everywhere
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110; lp.Q.value = 0.8;
    const sub = ctx.createGain(); sub.gain.value = 0.9; C.connect(lp); lp.connect(sub); sub.connect(master);
    // room reverb: a short generated impulse for a large treated hall
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.12; C.connect(rev); rev.connect(wet); wet.connect(master);
  }

  /** Keep the 3D-audio listener on the camera. */
  _listen(camera) {
    const ctx = sharedCtx; if (!ctx || !this.master) return;
    const l = ctx.listener, p = camera.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }

  update(dt, hour, t, camera) {
    if (camera) this._listen(camera);
    // the screen lights the room: brightness follows the picture roughly (cheap: a slow flicker while playing)
    const playing = this.video && !this.video.paused;
    this.spill.intensity = playing ? 22 + Math.sin(t * 2.3) * 4 + Math.sin(t * 7.1) * 2 : 0;
    this.hemi.intensity = playing ? 0.3 : 0.55;
    for (const f of this.animated) f(dt, t);
  }
}
