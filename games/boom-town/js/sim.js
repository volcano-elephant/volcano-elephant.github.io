// ---------------------------------------------------------------
// The collapse engine. No graphics in here: only blocks and forces.
//
// Every block is a room, 6 x 6 metres and 3.6 metres high.
//  1. Standing buildings: we work out how the weight flows down
//     through the columns (solveLattice) and how it leans on what is
//     left at each floor (checkFloors). Too much load = it breaks.
//  2. Falling parts: a "body" is a group of rooms that moves as one.
//     It can only push as hard as its columns can bear, so it
//     crushes floor by floor, and it snaps when it bends too much.
// ---------------------------------------------------------------
export const CS = 6, CH = 3.6, NX = 16, NZ = 16, NY = 100;
export const N = NX * NZ * NY, LAYER = NX * NZ;
export const G = 9.81;
export const idx = (x, y, z) => x + NX * (z + NZ * y);
export const ix = i => i % NX, iz = i => ((i / NX) | 0) % NZ, iy = i => (i / LAYER) | 0;
export const cx = x => (x - NX / 2 + 0.5) * CS;       // centre of a block, in metres
export const cz = z => (z - NZ / 2 + 0.5) * CS;
export const cy = y => (y + 0.5) * CH;

// m: weight in tonnes. sf: how much stronger than needed. brittle: how fast it fails.
// duct: how far a beam can bend (metres) before it snaps.
// tens: grip when pulled. tie: smallest grip. beam: how well floors hang on neighbours. lat: strength from the side.
export const MATS = [
  null,
  { tie: 9, name: 'glass', m: 40, sf: 2.7, brittle: 1.0, tens: .42, beam: 3.0, lat: 9, duct: .22 },
  { tie: 8, name: 'flats', m: 58, sf: 2.7, brittle: 1.5, tens: .22, beam: 2.3, lat: 11, duct: .13 },
  { tie: 2.2, name: 'brick', m: 62, sf: 2.1, brittle: 2.6, tens: .07, beam: 1.15, lat: 7, duct: .06 },
  { tie: 12, name: 'steel', m: 24, sf: 3.2, brittle: .7, tens: .8, beam: 4.2, lat: 9, duct: .4 },
  { tie: 11, name: 'core', m: 95, sf: 4.0, brittle: 1.2, tens: .5, beam: 4.0, lat: 22, duct: .15 },
  { tie: 4, name: 'pillars', m: 42, sf: 1.8, brittle: 1.8, tens: .2, beam: 1.9, lat: 7, duct: .11 },
  { tie: 2, name: 'house', m: 26, sf: 2.0, brittle: 2.0, tens: .12, beam: 1.2, lat: 6, duct: .09 },
];

const WX = [0, -1.9, 1.9, 0, 0], WZ = [0, 0, 0, -1.9, 1.9];   // where the support moves after a one-sided blast
export const HN = 240, HS = 2.5;                      // rubble height map: 240 x 240 squares of 2.5 m
const D8 = [1, -1, HN, -HN, HN + 1, HN - 1, -HN + 1, -HN - 1];
const ON = 300, OS = 4;                               // where the neighbours stand: 300 x 300 squares of 4 m
const MAXB = 200;                                     // most falling bodies at once

export class Sim {
  constructor() {
    this.type = new Uint8Array(N);
    this.body = new Int16Array(N);                    // 0 = standing, >0 = falling body number
    this.lx = new Uint8Array(N); this.ly = new Uint8Array(N); this.lz = new Uint8Array(N);
    this.w = new Float32Array(N); this.ext = new Float32Array(N);
    this.efx = new Float32Array(N); this.efz = new Float32Array(N);
    this.u = new Float32Array(N); this.P = new Float32Array(N);
    this.kv = new Float32Array(N); this.cap = new Float32Array(N); this.dmg = new Float32Array(N);
    this.tcap = new Float32Array(N); this.bcap = new Float32Array(N); this.lat = new Float32Array(N);
    this.ground = new Uint8Array(N);                  // fixed to the ground?
    this.surf = new Uint8Array(N);
    this.wedge = new Uint8Array(N);                   // blown away on one side: 1 +x, 2 -x, 3 +z, 4 -z
    this.stress = new Float32Array(N);
    this.par = new Int32Array(N);
    this.S = {}; for (const k of ['W', 'Wx', 'Wz', 'Fx', 'Fz', 'FxH', 'FzH']) this.S[k] = new Float64Array(N);
    this.T = {}; for (const k of ['k', 'x', 'z', 'xx', 'zz', 'xz', 'cap', 'r', 'cx', 'cz', 'a', 'b', 'c']) this.T[k] = new Float64Array(N);
    this.cp = new Float64Array(NY); this.dp = new Float64Array(NY);
    this.colTop = new Int16Array(LAYER);
    this.heap = new Float32Array(HN * HN);
    this.obst = []; this.omap = new Int16Array(ON * ON);
    this.reset();
  }
  // the buildings of the city: { x0, x1, z0, z1, h }
  setCity(list) { this.obst = list; list.forEach((o, k) => { o.H = o.h; o.m = (o.x1 - o.x0) * (o.z1 - o.z0) * o.h * .3; for (let z = Math.ceil(o.z0 / OS - .5); z <= Math.floor(o.z1 / OS - .5); z++) for (let x = Math.ceil(o.x0 / OS - .5); x <= Math.floor(o.x1 / OS - .5); x++) if (Math.abs(x) < ON / 2 && Math.abs(z) < ON / 2) this.omap[x + ON / 2 + (z + ON / 2) * ON] = k + 1; }); this.reset(); }
  obstAt(x, z) { const a = Math.floor(x / OS) + ON / 2, b = Math.floor(z / OS) + ON / 2; if (a < 0 || b < 0 || a >= ON || b >= ON) return null; const k = this.omap[a + b * ON]; return k ? this.obst[k - 1] : null; }
  stepCity(dt) {
    let hot = 0; this.obst.forEach((o, k) => { if (!o.down) { if (o.hit > o.m * 5) { o.down = 1; o.v = 1; this.events.push({ kind: 5, k, o }); } else return; }
      if (o.h <= .4) return; hot = 1; o.v += 6.5 * dt; const d = Math.min(o.h, o.v * dt); o.h -= d; const A = (o.x1 - o.x0) * (o.z1 - o.z0);
      this.inflow.push({ x: (o.x0 + o.x1) / 2, z: (o.z0 + o.z1) / 2, v: d * A * .16, t: this.time, r: Math.sqrt(A) * .62 }); }); this.cityHot = hot;
  }
  reset() {
    for (const a of [this.type, this.body, this.lx, this.ly, this.lz, this.w, this.ext, this.efx, this.efz, this.u, this.P, this.kv, this.cap, this.dmg, this.surf, this.stress, this.heap, this.ground, this.wedge]) a.fill(0);
    this.bodies = new Array(MAXB + 1).fill(null); this.nb = 0;
    this.events = []; this.charges = []; this.inflow = [];
    this.time = 0; this.tick = 0; this.seed = 1234567; this.active = false; this.quiet = 0; this.running = false;
    for (const o of this.obst) { o.h = o.H; o.hit = 0; o.down = 0; o.v = 0; } this.cityHot = 0; this.heapHot = 0; this.hx0 = this.hz0 = HN; this.hx1 = this.hz1 = 0;
    this.heapMax = 0; this.standTop = 0; this.motion = 0; this.power = 0; this.count = 0;
  }
  rnd() { let t = (this.seed += 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  // ---------- building ----------
  put(i, t) { if (!this.type[i]) this.count++; this.type[i] = t; this.body[i] = 0; this.dmg[i] = 0; }
  take(i) { if (this.type[i]) this.count--; this.type[i] = 0; this.body[i] = 0; this.dmg[i] = 0; this.stress[i] = 0; }

  // The "engineer": sizes every column and beam for the weight it carries,
  // so that anything a child builds can stand.
  prepare() {
    const { type, w, kv, cap, tcap, bcap, lat, u, P } = this;
    this.colTop.fill(-1);
    for (let i = 0; i < N; i++) {
      const t = type[i]; if (!t) { w[i] = 0; continue; }
      const m = MATS[t]; w[i] = m.m * G; this.body[i] = 0; this.dmg[i] = 0; this.ext[i] = this.efx[i] = this.efz[i] = 0;
      const y = iy(i), x = ix(i), z = iz(i); this.wedge[i] = 0;
      this.lx[i] = x < NX - 1 && type[i + 1] ? 1 : 0;
      this.lz[i] = z < NZ - 1 && type[i + NX] ? 1 : 0;
      this.ly[i] = y < NY - 1 && type[i + LAYER] ? 1 : 0;
      this.ground[i] = y === 0 ? 1 : 0;
      this.colTop[x + NX * z] = Math.max(this.colTop[x + NX * z], y);
      bcap[i] = m.beam * w[i]; lat[i] = m.lat * w[i] * 2.2;
    }
    // first guess: straight down each column
    for (let c = 0; c < LAYER; c++) {
      let load = 0;
      for (let y = this.colTop[c]; y >= 0; y--) { const i = c + y * LAYER; if (!type[i]) { load = 0; continue; } load += w[i]; P[i] = load; }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) if (type[i]) kv[i] = Math.max(P[i], 6 * w[i]) * 2 / 0.0072;
      if (!pass) for (let c = 0; c < LAYER; c++) { let s = 0; for (let y = 0; y <= this.colTop[c]; y++) { const i = c + y * LAYER; if (type[i]) { s += P[i] / kv[i]; u[i] = s; } } }
      this.solveLattice(pass ? 140 : 80);
    }
    for (let i = 0; i < N; i++) this.cap[i] = 1e12;
    this.checkFloors(0, true);
    for (let i = 0; i < N; i++) {
      if (!type[i]) continue;
      const m = MATS[type[i]], d = Math.max(P[i], this.stress[i], 5 * w[i]);
      cap[i] = d * m.sf * (0.96 + 0.08 * this.rnd()); tcap[i] = m.tens * d + m.tie * w[i];
      // beams strong enough for bridges and overhangs
      const y = iy(i);
      if (this.lx[i]) { const f = this.shear(i, i + 1) * 1.7; if (f > bcap[i]) bcap[i] = f; if (f > bcap[i + 1]) bcap[i + 1] = f; }
      if (this.lz[i]) { const f = this.shear(i, i + NX) * 1.7; if (f > bcap[i]) bcap[i] = f; if (f > bcap[i + NX]) bcap[i + NX] = f; }
    }
    for (let i = 0; i < N; i++) this.stress[i] = type[i] ? P[i] / cap[i] : 0;
    this.standTop = 0; for (let c = 0; c < LAYER; c++) this.standTop = Math.max(this.standTop, (this.colTop[c] + 1) * CH);
  }
  ks(a, b) { return Math.min(this.bcap[a], this.bcap[b]) / 0.035; }
  shear(a, b) { return Math.abs(this.ks(a, b) * (this.u[a] - this.u[b])); }

  solveLattice(sweeps) {
    const { type, body, lx, ly, lz, w, ext, u, P, kv, cp, dp, bcap } = this;
    const st = i => type[i] && !body[i];
    for (let s = 0; s < sweeps; s++) for (let col = 0; col < 2; col++)
      for (let z = 0; z < NZ; z++) for (let x = (z + col) & 1; x < NX; x += 2) {
        const c = x + NX * z, top = this.colTop[c]; if (top < 0) continue;
        let pc = 0, pd = 0;
        for (let y = 0; y <= top; y++) {
          const i = c + y * LAYER;
          if (!type[i] || body[i]) { cp[y] = pc = 0; dp[y] = pd = 0; continue; }
          let kb = 0, ki = 0;
          if (y === 0) { if (this.ground[i]) kb = kv[i]; }
          else if (ly[i - LAYER] && st(i - LAYER)) kb = ki = kv[i];
          const ka = y < top && ly[i] && st(i + LAYER) ? kv[i + LAYER] : 0;
          let d = 1e-2 * kv[i] * .001 + kb + ka, r = w[i] + ext[i], k, j;
          if (x > 0 && lx[j = i - 1] && st(j)) { k = Math.min(bcap[i], bcap[j]) / Math.max(.035, Math.abs(u[i] - u[j])); d += k; r += k * u[j]; }
          if (x < NX - 1 && lx[i] && st(j = i + 1)) { k = Math.min(bcap[i], bcap[j]) / Math.max(.035, Math.abs(u[i] - u[j])); d += k; r += k * u[j]; }
          if (z > 0 && lz[j = i - NX] && st(j)) { k = Math.min(bcap[i], bcap[j]) / Math.max(.035, Math.abs(u[i] - u[j])); d += k; r += k * u[j]; }
          if (z < NZ - 1 && lz[i] && st(j = i + NX)) { k = Math.min(bcap[i], bcap[j]) / Math.max(.035, Math.abs(u[i] - u[j])); d += k; r += k * u[j]; }
          const m = d - ki * pc; pd = (r + ki * pd) / m; pc = ka / m; cp[y] = pc; dp[y] = pd;
        }
        let un = 0;
        for (let y = top; y >= 0; y--) { const i = c + y * LAYER; if (!type[i] || body[i]) { un = 0; continue; } un = u[i] = dp[y] + cp[y] * un; }
      }
    for (let i = 0; i < N; i++) if (st(i)) {
      const b = i - LAYER;
      P[i] = b < 0 ? (this.ground[i] ? kv[i] * u[i] : 0) : (ly[b] && st(b) ? kv[i] * (u[i] - u[b]) : 0);
    }
  }
  find(a) { const p = this.par; while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; }
  join(a, b) {
    a = this.find(a); b = this.find(b); if (a === b) return; const S = this.S;
    this.par[b] = a; for (const k in S) S[k][a] += S[k][b];
  }
  capEff(i) { return this.cap[i] * (1 - .6 * this.dmg[i]); }
  // columns that bend slowly squash and harden before they give way
  get tough() { return this.nb ? 2.5 : 1; }

  // Goes floor by floor from the top. For each floor: is the weight above still
  // balanced on the columns that are left? This is what makes a building topple
  // towards the side you blew up.
  checkFloors(dt, design = false) {
    // first find the weakest floor, then break it there
    this.weak = null; let c = this.floors(dt, design, null);
    if (this.weak && !design) { this.floors(dt, false, this.weak); c = true; } return c;
  }
  floors(dt, design, at) {
    const { type, body, ly, lx, lz, w, ext, efx, efz, S, T, par, kv, dmg, stress } = this;
    if (design) stress.fill(0);
    let changed = false; const tough = this.tough;
    let top = 0; for (let c = 0; c < LAYER; c++) if (this.colTop[c] > top) top = this.colTop[c];
    for (let y = top; y >= (at ? at.y : 0); y--) {
      const a = y * LAYER, b = a + LAYER;
      for (let i = a; i < b; i++) {
        if (!type[i] || body[i]) continue;
        par[i] = i; const W = w[i] + ext[i], X = cx(i % NX), Z = cz(iz(i)), H = (y + .5) * CH;
        S.W[i] = W; S.Wx[i] = W * X; S.Wz[i] = W * Z; S.Fx[i] = efx[i]; S.Fz[i] = efz[i]; S.FxH[i] = efx[i] * H; S.FzH[i] = efz[i] * H;
        T.k[i] = 0;
        const up = i + LAYER; if (y < NY - 1 && ly[i] && type[up] && !body[up]) this.join(i, up);
        if (i % NX && lx[i - 1] && type[i - 1] && !body[i - 1]) this.join(i, i - 1);
        if (i - a >= NX && lz[i - NX] && type[i - NX] && !body[i - NX]) this.join(i, i - NX);
      }
      for (let i = a; i < b; i++) if (type[i] && !body[i]) { const r = this.find(i); T.k[r] = T.x[r] = T.z[r] = T.xx[r] = T.zz[r] = T.xz[r] = T.cap[r] = T.r[r] = 0; }
      const sup = i => y === 0 ? this.ground[i] : (ly[i - LAYER] && type[i - LAYER] && !body[i - LAYER]);
      for (let i = a; i < b; i++) if (type[i] && !body[i] && sup(i)) {
        const r = this.find(i), g = y ? this.wedge[i - LAYER] : 0, k = g ? kv[i] * .5 : kv[i], X = cx(i % NX) + WX[g], Z = cz(iz(i)) + WZ[g];
        T.k[r] += k; T.x[r] += k * X; T.z[r] += k * Z; T.xx[r] += k * (X * X + (g ? 1 : 6)); T.zz[r] += k * (Z * Z + (g ? 1 : 6)); T.xz[r] += k * X * Z; T.cap[r] += this.capEff(i) * (g ? .5 : 1);
      }
      // fit a tilted plane of load through the remaining columns
      for (let i = a; i < b; i++) if (type[i] && !body[i] && par[i] === i || (type[i] && !body[i] && this.find(i) !== i)) {
        const r = this.find(i); if (T.r[r] < 0 || T.r[r] === 1) continue; T.r[r] = 1;
        if (T.k[r] <= 0) { T.r[r] = -2; continue; }
        const K = T.k[r], mx = T.x[r] / K, mz = T.z[r] / K, W = S.W[r];
        const Ixx = T.xx[r] - K * mx * mx, Izz = T.zz[r] - K * mz * mz, Ixz = T.xz[r] - K * mx * mz, D = Ixx * Izz - Ixz * Ixz;
        const h = y * CH, Mx = S.Wx[r] - W * mx + (S.FxH[r] - h * S.Fx[r]), Mz = S.Wz[r] - W * mz + (S.FzH[r] - h * S.Fz[r]);
        T.cx[r] = mx; T.cz[r] = mz; T.a[r] = W / K; T.b[r] = (Mx * Izz - Mz * Ixz) / D; T.c[r] = (Mz * Ixx - Mx * Ixz) / D;
        const sh = Math.hypot(S.Fx[r], S.Fz[r]);
        if (!design) { const sev = Math.max(1.05 * W / (T.cap[r] * tough), sh / (.5 * W + .3 * T.cap[r])); if (sev > 1 && (!this.weak || sev > this.weak.sev)) this.weak = { sev, y, i }; }
      }
      for (let i = a; i < b; i++) if (type[i] && !body[i] && sup(i)) {
        const r = this.find(i), g = y ? this.wedge[i - LAYER] : 0, q = kv[i] * (T.a[r] + T.b[r] * (cx(i % NX) + WX[g] - T.cx[r]) + T.c[r] * (cz(iz(i)) + WZ[g] - T.cz[r]) + .6 * (g ? 1 : 3) * (Math.abs(T.b[r]) + Math.abs(T.c[r])));
        if (design) { if (q > stress[i]) stress[i] = q; continue; }
        const ratio = q / this.capEff(i) / tough * (g ? 1.6 : 1); if (ratio > stress[i]) stress[i] = ratio;
        if (q < -this.tcap[i]) { if (y) ly[i - LAYER] = 0; else this.ground[i] = 0; changed = true; }
        if (ratio > 1.3 && (!this.weak || ratio / 1.3 > this.weak.sev)) this.weak = { sev: ratio / 1.3, y, i };
      }
      if (!design) for (let i = a; i < b; i++) if (type[i] && !body[i]) {
        const r = this.find(i); if (T.r[r] !== -2 && !(at && y === at.y && r === this.find(at.i))) continue;
        const cells = []; for (let j = a; j < N; j++) if (type[j] && !body[j] && this.find(j) === r) cells.push(j);
        this.makeBody(cells); changed = true; if (at && y === at.y) return true;
      }
    }
    return changed;
  }

  stepStanding(dt) {
    const { type, body, P, dmg, stress, lx, lz } = this;
    this.solveLattice(5);
    for (let i = 0; i < N; i++) if (type[i] && !body[i]) stress[i] = P[i] / this.capEff(i) / this.tough;
    let busy = this.checkFloors(dt);
    for (let i = 0; i < N; i++) {
      if (!type[i] || body[i]) continue;
      const r = stress[i];
      if (r > 1) { busy = true; const m = MATS[type[i]]; const was = dmg[i]; dmg[i] += dt * (r - .85) * 3.2 * m.brittle * (.6 + .8 * this.rnd()); if (was < .25 && dmg[i] >= .25) this.emit(1, i, .4); }
      if (P[i] < -this.tcap[i]) { const b = i - LAYER; if (b >= 0) { this.ly[b] = 0; busy = true; } }
      let j;
      if (lx[i] && type[j = i + 1] && !body[j]) { const q = Math.abs(this.u[i] - this.u[j]) / Math.min(MATS[type[i]].duct, MATS[type[j]].duct); if (q > .5) busy = true; if (q > 1 && this.rnd() < (q - 1) * 2 + .04) { lx[i] = 0; this.emit(1, i, .3); } }
      if (lz[i] && type[j = i + NX] && !body[j]) { const q = Math.abs(this.u[i] - this.u[j]) / Math.min(MATS[type[i]].duct, MATS[type[j]].duct); if (q > .5) busy = true; if (q > 1 && this.rnd() < (q - 1) * 2 + .04) { lz[i] = 0; this.emit(1, i, .3); } }
      if (dmg[i] >= 1) { this.crush(i, 0, -1, 0, 0); busy = true; }
    }
    for (let i = 0; i < N; i++) { if (this.ext[i]) { this.ext[i] *= .5; if (this.ext[i] < 1) this.ext[i] = 0; busy = true; } if (this.efx[i] || this.efz[i]) { this.efx[i] *= .5; this.efz[i] *= .5; if (Math.abs(this.efx[i]) + Math.abs(this.efz[i]) < 1) this.efx[i] = this.efz[i] = 0; busy = true; } }
    if (busy) this.quiet = 0; else if (++this.quiet > 60) this.active = false;
    if (!(this.tick & 15)) { let t = 0; for (let c = 0; c < LAYER; c++) { let y = this.colTop[c]; while (y >= 0 && (!type[c + y * LAYER] || body[c + y * LAYER])) y--; this.colTop[c] = y; t = Math.max(t, (y + 1) * CH); } this.standTop = t; }
  }

  // kinds: 0 crushed, 1 crack, 2 blast, 3 body made
  emit(kind, i, power, vx = 0, vy = 0, vz = 0) {
    const e = { kind, i, power, type: this.type[i], body: this.body[i], x: 0, y: 0, z: 0, vx, vy, vz, q: null };
    const B = this.bodies[e.body];
    if (e.body && B) { const p = B.world(cx(ix(i)), cy(iy(i)), cz(iz(i))); e.x = p[0]; e.y = p[1]; e.z = p[2]; e.q = B.q.slice(); }
    else { e.x = cx(ix(i)); e.y = cy(iy(i)); e.z = cz(iz(i)); }
    this.events.push(e); return e;
  }
  // A room is destroyed and turns into rubble.
  crush(i, vx, vy, vz, power = 0) {
    const t = this.type[i]; if (!t) return;
    const e = this.emit(0, i, power, vx, vy, vz);
    const b = this.body[i];
    if (b) this.bodies[b].remove(i); else { this.active = true; this.quiet = 0; }
    this.type[i] = 0; this.body[i] = 0; this.count--; this.surf[i] = 0;
    const vol = MATS[t].m * .17, up = Math.max(0, e.y - this.heapAt(e.x, e.z));
    this.inflow.push({ x: e.x + vx * .15, z: e.z + vz * .15, v: vol, t: this.time + Math.sqrt(up * .2) * .9, r: 4 + this.rnd() * 8 + Math.min(16, up * .12 + Math.hypot(vx, vz) * .2) });
  }
  heapAt(x, z) {
    const a = x / HS + HN / 2 - .5, b = z / HS + HN / 2 - .5, i = a | 0, j = b | 0;
    if (a < 0 || b < 0 || i >= HN - 1 || j >= HN - 1) return 0;
    const f = a - i, g = b - j, h = this.heap, k = i + j * HN;
    return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + HN] * (1 - f) + h[k + HN + 1] * f) * g;
  }
  stepHeap() {
    const h = this.heap;
    if (this.inflow.length) {
      let n = 0;
      for (const s of this.inflow) {
        if (s.t > this.time) { this.inflow[n++] = s; continue; }
        for (let k = 0; k < 8; k++) {
          const a = this.rnd() * 6.283, r = s.r * Math.sqrt(this.rnd()), x = Math.round((s.x + Math.cos(a) * r) / HS + HN / 2 - .5), z = Math.round((s.z + Math.sin(a) * r) / HS + HN / 2 - .5);
          if (x > 1 && z > 1 && x < HN - 2 && z < HN - 2) { h[x + z * HN] += s.v / 8 / (HS * HS); if (x < this.hx0) this.hx0 = x; if (x > this.hx1) this.hx1 = x; if (z < this.hz0) this.hz0 = z; if (z > this.hz1) this.hz1 = z; }
        }
        this.heapHot = 90;
      }
      this.inflow.length = n;
    }
    if (this.heapHot > 0) {
      this.heapHot--; let mx = 0; const tal0 = 1.12; if (this.hx0 > 1) this.hx0--; if (this.hz0 > 1) this.hz0--; if (this.hx1 < HN - 2) this.hx1++; if (this.hz1 < HN - 2) this.hz1++;
      for (let rep = 0; rep < 2; rep++) for (let z = this.hz0; z <= this.hz1; z++) for (let x = this.hx0; x <= this.hx1; x++) {
        const k = x + z * HN, v = h[k]; if (v < .02) continue; if (v > mx) mx = v;
        const tal = tal0 * (.45 + 1.1 * ((k * 2654435761 >>> 8) % 1000) / 1000);   // some heaps are steeper than others
        for (let d = 0; d < 8; d++) { const j = k + D8[d], e = h[k] - h[j] - (d < 4 ? tal : tal * 1.414); if (e > 0) { const q = e * (d < 4 ? .13 : .07); h[k] -= q; h[j] += q; } }
      }
      this.heapMax = mx; this.heapDirty = true;
    }
  }

  // ---------- falling bodies ----------
  makeBody(cells, from = null) {
    if (!cells.length) return null;
    let id = 0; for (let k = 1; k <= MAXB; k++) if (!this.bodies[k]) { id = k; break; }
    if (cells.length < 3 && from || !id) {
      const v = [0, 0, 0];
      for (const i of cells) { if (from) from.velAt(cx(ix(i)), cy(iy(i)), cz(iz(i)), v); this.crush(i, v[0], v[1], v[2], .2); }
      return null;
    }
    const B = new Body(this, id, cells, from); this.bodies[id] = B; this.nb++;
    this.events.push({ kind: 3, id, cells });
    this.active = true; this.quiet = 0;
    return B;
  }
  // Charges: list of { i, t (seconds), r (radius in blocks) }
  detonate(charges) { this.prepare(); this.charges = charges.map(c => ({ ...c })); this.running = true; this.active = true; this.quiet = 0; this.time = 0; }
  blast(c) {
    const X = ix(c.i), Y = iy(c.i), Z = iz(c.i), r = c.r;
    const e = this.emit(2, c.i, r); e.face = c.face || 0;
    if (c.face && this.type[c.i] && !this.wedge[c.i]) {      // small charge on a wall: cuts one side, like the notch in a tree
      this.wedge[c.i] = c.face; this.emit(4, c.i, .5).face = c.face; this.active = true; this.quiet = 0; if (this.body[c.i]) this.bodies[this.body[c.i]].wake(); return;
    }
    const o = Math.ceil(r + 1.2);
    for (let y = Math.max(0, Y - o); y <= Math.min(NY - 1, Y + o); y++) for (let z = Math.max(0, Z - o); z <= Math.min(NZ - 1, Z + o); z++) for (let x = Math.max(0, X - o); x <= Math.min(NX - 1, X + o); x++) {
      const i = idx(x, y, z); if (!this.type[i]) continue;
      const d = Math.hypot(x - X, (y - Y) * .9, z - Z);
      if (d <= r + .05) { const k = 9 / (d + .8), a = this.rnd() - .5, b = this.rnd() - .5; this.crush(i, (x - X + a) * k, 3 + this.rnd() * 5, (z - Z + b) * k, 1); }
      else if (d < r + 1.2) this.dmg[i] = Math.min(.9, this.dmg[i] + .22 * this.rnd());
    }
    this.active = true; this.quiet = 0;
  }
  step() {
    const dt = 1 / 60; this.time += dt; this.tick++;
    if (this.charges.length) { const now = this.charges.filter(c => c.t <= this.time); if (now.length) { this.charges = this.charges.filter(c => c.t > this.time); for (const c of now) this.blast(c); } }
    if (this.active) this.stepStanding(dt);
    this.power = 0; this.motion = 0;
    if (this.nb) for (let s = 0; s < 2; s++) {
      for (let k = 1; k <= MAXB; k++) { const B = this.bodies[k]; if (B && !B.asleep) B.forces(dt / 2); }
      for (let k = 1; k <= MAXB; k++) { const B = this.bodies[k]; if (B && !B.asleep) B.move(dt / 2); }
      for (let k = 1; k <= MAXB; k++) { const B = this.bodies[k]; if (B) B.after(dt / 2); }
    }
    for (let k = 1; k <= MAXB; k++) { const B = this.bodies[k]; if (B) { if (!B.n) { this.bodies[k] = null; this.nb--; } else if (!B.asleep) this.motion += Math.hypot(B.v[0], B.v[1], B.v[2]) * B.m; } }
    this.stepCity(dt); this.stepHeap();
  }
  get still() { return !this.active && !this.charges.length && !this.inflow.length && !this.cityHot && this.motion < 1; }
}

const PT = []; for (const y of [-.5, .5]) for (const x of [-.42, .42]) for (const z of [-.42, .42]) PT.push([x * CS, y * CH, z * CS]);
const tmp = [0, 0, 0], tv = [0, 0, 0], tw = [0, 0, 0], hitN = [0, 0, 0];
let hitD = 0, hitJ = 0, hitAx = 0;

export class Body {
  constructor(sim, id, cells, from) {
    this.s = sim; this.id = id; this.cells = cells; this.n = cells.length; this.asleep = false; this.rest = 0; this.age = 0;
    this.q = from ? from.q.slice() : [0, 0, 0, 1];
    this.R = from ? from.R.slice() : [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.sum = new Float64Array(10);
    for (const i of cells) { sim.body[i] = id; this.addSum(i, 1); }
    this.f = [0, 0, 0]; this.tq = [0, 0, 0]; this.over = 0;
    this.con = []; this.dirty = true; this.dirtyT = 0; this.com = [0, 0, 0]; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.o = from ? from.o.slice() : [0, 0, 0];
    this.massProps();
    if (from) { const w = from.world(this.com[0], this.com[1], this.com[2]); this.p = [w[0], w[1], w[2]]; from.velAt(this.com[0], this.com[1], this.com[2], this.v); }
    else this.p = this.com.slice();
    this.list = []; this.rebuild();
  }
  addSum(i, k) {
    const m = MATS[this.s.type[i]].m * k, x = cx(ix(i)), y = cy(iy(i)), z = cz(iz(i)), S = this.sum;
    S[0] += m; S[1] += m * x; S[2] += m * y; S[3] += m * z; S[4] += m * x * x; S[5] += m * y * y; S[6] += m * z * z; S[7] += m * x * y; S[8] += m * y * z; S[9] += m * x * z;
  }
  massProps() {
    const S = this.sum, m = this.m = Math.max(S[0], 1), c = this.com; c[0] = S[1] / m; c[1] = S[2] / m; c[2] = S[3] / m;
    const xx = S[4] - m * c[0] * c[0] + m * 3, yy = S[5] - m * c[1] * c[1] + m * 1.1, zz = S[6] - m * c[2] * c[2] + m * 3, xy = S[7] - m * c[0] * c[1], yz = S[8] - m * c[1] * c[2], xz = S[9] - m * c[0] * c[2];
    const a = yy + zz, b = -xy, d = -xz, e = xx + zz, f = -yz, g = xx + yy;
    this.I = [a, b, d, b, e, f, d, f, g];
    const A = e * g - f * f, Bb = d * f - b * g, C = b * f - d * e, D = 1 / (a * A + b * Bb + d * C);
    this.Ii = [A * D, Bb * D, C * D, Bb * D, (a * g - d * d) * D, (b * d - a * f) * D, C * D, (b * d - a * f) * D, (a * e - b * b) * D];
  }
  world(x, y, z) { const R = this.R, c = this.com; x -= c[0]; y -= c[1]; z -= c[2]; tw[0] = this.p[0] + R[0] * x + R[1] * y + R[2] * z; tw[1] = this.p[1] + R[3] * x + R[4] * y + R[5] * z; tw[2] = this.p[2] + R[6] * x + R[7] * y + R[8] * z; return tw; }
  velAt(x, y, z, out) { const p = this.world(x, y, z), rx = p[0] - this.p[0], ry = p[1] - this.p[1], rz = p[2] - this.p[2], o = this.o, v = this.v; const a = v[0] + o[1] * rz - o[2] * ry, b = v[1] + o[2] * rx - o[0] * rz, c = v[2] + o[0] * ry - o[1] * rx; out[0] = a; out[1] = b; out[2] = c; }
  remove(i) {
    // keep the motion right when the centre of mass moves
    this.addSum(i, -1); this.n--; const s = this.s, oc = this.com.slice(); this.lost = (this.lost || 0) + 1;
    if (this.n > 0) { const S = this.sum, m = S[0], nx = S[1] / m, ny = S[2] / m, nz = S[3] / m; const v = [0, 0, 0]; this.velAt(nx, ny, nz, v); const w = this.world(nx, ny, nz), p = [w[0], w[1], w[2]]; this.p = p; this.v = v; this.massProps(); }
    this.dirty = true; this.wake();
    const x = ix(i), y = iy(i), z = iz(i);
    const nb = j => { if (s.body[j] === this.id && s.type[j] && !s.surf[j]) { s.surf[j] = 1; this.list.push(j); } };
    if (x) nb(i - 1); if (x < NX - 1) nb(i + 1); if (z) nb(i - NX); if (z < NZ - 1) nb(i + NX); if (y) nb(i - LAYER); if (y < NY - 1) nb(i + LAYER);
  }
  wake() { this.asleep = false; this.rest = 0; }
  // list the outside rooms, and the strength of every slice
  rebuild() {
    const s = this.s, { type, body, lx, ly, lz } = s, id = this.id;
    this.cells = this.cells.filter(i => type[i] && body[i] === id); this.n = this.cells.length; this.list = [];
    const mk = n => { const a = []; for (let k = 0; k < 11; k++) a.push(new Float64Array(n + 1)); return a; };
    const X = this.sx = mk(NX), Y = this.sy = mk(NY), Z = this.sz = mk(NZ);   // 0 m,1 mx,2 my,3 mz, 4 T,5 V,6 n,7 c1,8 c2,9 c11,10 c22
    this.lo = [99, 999, 99]; this.hi = [0, 0, 0]; let rad = 0;
    for (const i of this.cells) {
      const x = ix(i), y = iy(i), z = iz(i), m = MATS[type[i]].m, w = m * G, a = cx(x) - this.com[0], b = cy(y) - this.com[1], c = cz(z) - this.com[2];
      rad = Math.max(rad, a * a + b * b + c * c);
      if (x < this.lo[0]) this.lo[0] = x; if (y < this.lo[1]) this.lo[1] = y; if (z < this.lo[2]) this.lo[2] = z;
      if (x > this.hi[0]) this.hi[0] = x; if (y > this.hi[1]) this.hi[1] = y; if (z > this.hi[2]) this.hi[2] = z;
      for (const [A, k] of [[X, x], [Y, y], [Z, z]]) { A[0][k] += m; A[1][k] += m * a; A[2][k] += m * b; A[3][k] += m * c; }
      let open = 0, j;
      const same = j => type[j] && body[j] === id;
      if (x < NX - 1 && same(j = i + 1) && lx[i]) this.link(X, x + 1, Math.min(s.bcap[i], s.bcap[j]) * 3, Math.min(s.bcap[i], s.bcap[j]) * 2.4, b, c); else open = 1;
      if (z < NZ - 1 && same(j = i + NX) && lz[i]) this.link(Z, z + 1, Math.min(s.bcap[i], s.bcap[j]) * 3, Math.min(s.bcap[i], s.bcap[j]) * 2.4, a, b); else open = 1;
      if (y < NY - 1 && same(j = i + LAYER) && ly[i]) { const t = Math.min(s.tcap[i], s.tcap[j]); this.link(Y, y + 1, t, t * .8 + 4 * w, a, c); } else open = 1;
      if (!open && (!same(i - 1) || !same(i - NX) || y === 0 || !same(i - LAYER) || !lx[i - 1] || !lz[i - NX] || !ly[i - LAYER])) open = 1;
      s.surf[i] = open; if (open) this.list.push(i);
    }
    this.rad = Math.sqrt(rad) + 5; this.dirty = false; this.dirtyT = 0;
  }
  link(A, k, T, V, p, q) { A[4][k] += T; A[5][k] += V; A[6][k]++; A[7][k] += p; A[8][k] += q; A[9][k] += p * p; A[10][k] += q * q; }

  // Is this point inside a room of `id`? If so: how deep, and which way out.
  inside(id, x, y, z, vx, vy, vz) {
    const s = this.s, gx = Math.floor(x / CS + NX / 2), gy = Math.floor(y / CH), gz = Math.floor(z / CS + NZ / 2);
    if (gx < 0 || gz < 0 || gy < 0 || gx >= NX || gz >= NZ || gy >= NY) return false;
    const j = gx + NX * (gz + NZ * gy); if (!s.type[j] || s.body[j] !== id) return false;
    const fx = x - cx(gx), fy = y - cy(gy), fz = z - cz(gz), g = s.wedge[j];
    if (g && fx * WX[g] + fz * WZ[g] < 0) return false;
    const same = k => s.type[k] && s.body[k] === id;
    let best = 1e9; hitJ = j; hitD = CH / 2 - fy; hitN[0] = 0; hitN[1] = 1; hitN[2] = 0; hitAx = 1;
    const tr = (open, d, n, ax, sg, bias) => { if (!open) return; const sc = d / (Math.max(0, -n) + bias); if (sc < best) { best = sc; hitD = d; hitN[0] = hitN[1] = hitN[2] = 0; hitN[ax] = sg; hitAx = ax; } };
    tr(gy === NY - 1 || !same(j + LAYER), CH / 2 - fy, vy, 1, 1, .6);
    tr(gy > 0 && !same(j - LAYER), CH / 2 + fy, -vy, 1, -1, .1);
    tr(gx === NX - 1 || !same(j + 1), CS / 2 - fx, vx, 0, 1, .04);
    tr(gx === 0 || !same(j - 1), CS / 2 + fx, -vx, 0, -1, .04);
    tr(gz === NZ - 1 || !same(j + NX), CS / 2 - fz, vz, 2, 1, .04);
    tr(gz === 0 || !same(j - NX), CS / 2 + fz, -vz, 2, -1, .04);
    return true;
  }
  push(i, rx, ry, rz, fx, fy, fz) { this.f[0] += fx; this.f[1] += fy; this.f[2] += fz; const a = ry * fz - rz * fy, b = rz * fx - rx * fz, c = rx * fy - ry * fx; this.tq[0] += a; this.tq[1] += b; this.tq[2] += c; this.con.push(i, fx, fy, fz, a, b, c); }

  forces() {
    const s = this.s, R = this.R, c = this.com, p = this.p, o = this.o, v = this.v, kills = this.kills = [];
    const others = [];
    for (let k = 1; k <= MAXB; k++) { const B = s.bodies[k]; if (B && B !== this && B.n && Math.hypot(B.p[0] - p[0], B.p[1] - p[1], B.p[2] - p[2]) < B.rad + this.rad) others.push(B); }
    const lowG = Math.max(s.heapMax, s.obst.length ? 24 : 0) + 5, lowC = 130, lowS = s.standTop + 5, gridR = NX * CS / 2 + 5;
    for (let q = 0; q < this.list.length; q++) {
      const i = this.list[q]; if (!s.type[i] || s.body[i] !== this.id) continue;
      const lx0 = cx(ix(i)) - c[0], ly0 = cy(iy(i)) - c[1], lz0 = cz(iz(i)) - c[2];
      const wx = R[0] * lx0 + R[1] * ly0 + R[2] * lz0, wy = R[3] * lx0 + R[4] * ly0 + R[5] * lz0, wz = R[6] * lx0 + R[7] * ly0 + R[8] * lz0;
      const Y = p[1] + wy, nearG = Y < lowG, nearC = s.obst.length && Y < lowC && (Math.abs(p[0] + wx) > 60 || Math.abs(p[2] + wz) > 60), nearS = Y < lowS && Math.abs(p[0] + wx) < gridR && Math.abs(p[2] + wz) < gridR;
      if (!nearG && !nearS && !nearC && !others.length) continue;
      const up = R[4];
      for (let k = 0; k < 8; k++) {
        const P = PT[k], ax = R[0] * P[0] + R[1] * P[1] + R[2] * P[2], ay = R[3] * P[0] + R[4] * P[1] + R[5] * P[2], az = R[6] * P[0] + R[7] * P[1] + R[8] * P[2];
        const rx = wx + ax, ry = wy + ay, rz = wz + az, x = p[0] + rx, y = p[1] + ry, z = p[2] + rz;
        if (nearG) {
          const d = s.heapAt(x, z) - y;
          if (d > 0) { const vx = v[0] + o[1] * rz - o[2] * ry, vy = v[1] + o[2] * rx - o[0] * rz, vz = v[2] + o[0] * ry - o[1] * rx; this.contact(i, rx, ry, rz, 0, 1, 0, d, vx, vy, vz, Math.abs(up), null, -1, 0); continue; }
        }
        if (nearC) {
          const B = s.obstAt(x, z);
          if (B && y < B.h) {
            const vx = v[0] + o[1] * rz - o[2] * ry, vy = v[1] + o[2] * rx - o[0] * rz, vz = v[2] + o[0] * ry - o[1] * rx, top = B.h - y, sx = vx > 0 ? x - B.x0 : B.x1 - x, sz = vz > 0 ? z - B.z0 : B.z1 - z;
            const a = top / (Math.max(0, -vy) + .5), b = sx / (Math.abs(vx) + .05), c = sz / (Math.abs(vz) + .05), nx = b < a && b < c ? -Math.sign(vx) || 1 : 0, nz = c < a && c <= b ? -Math.sign(vz) || 1 : 0, ny = nx || nz ? 0 : 1, d = nx ? sx : nz ? sz : top;
            const F0 = Math.hypot(this.f[0], this.f[1], this.f[2]); this.contact(i, rx, ry, rz, nx, ny, nz, Math.max(.02, d), vx, vy, vz, Math.abs(R[1] * nx + R[4] * ny + R[7] * nz), null, -1, 0); B.hit += Math.abs(Math.hypot(this.f[0], this.f[1], this.f[2]) - F0) / 120; continue;
          }
        }
        if (nearS && y < s.standTop) {
          const vx = v[0] + o[1] * rz - o[2] * ry, vy = v[1] + o[2] * rx - o[0] * rz, vz = v[2] + o[0] * ry - o[1] * rx;
          if (this.inside(0, x, y, z, vx, vy, vz)) { this.contact(i, rx, ry, rz, hitN[0], hitN[1], hitN[2], hitD, vx, vy, vz, Math.abs(R[1] * hitN[0] + R[4] * hitN[1] + R[7] * hitN[2]), null, hitJ, hitAx === 1 ? 1 : 0); continue; }
        }
        for (const B of others) {
          const Q = B.R, a = x - B.p[0], b = y - B.p[1], e = z - B.p[2]; if (a * a + b * b + e * e > B.rad * B.rad) continue;
          const X = Q[0] * a + Q[3] * b + Q[6] * e + B.com[0], Yy = Q[1] * a + Q[4] * b + Q[7] * e + B.com[1], Z = Q[2] * a + Q[5] * b + Q[8] * e + B.com[2];
          const O = B.o, V = B.v, vx = v[0] + o[1] * rz - o[2] * ry - (V[0] + O[1] * e - O[2] * b), vy = v[1] + o[2] * rx - o[0] * rz - (V[1] + O[2] * a - O[0] * e), vz = v[2] + o[0] * ry - o[1] * rx - (V[2] + O[0] * b - O[1] * a);
          if (this.inside(B.id, X, Yy, Z, Q[0] * vx + Q[3] * vy + Q[6] * vz, Q[1] * vx + Q[4] * vy + Q[7] * vz, Q[2] * vx + Q[5] * vy + Q[8] * vz)) {
            const n0 = hitN[0], n1 = hitN[1], n2 = hitN[2], nx = Q[0] * n0 + Q[1] * n1 + Q[2] * n2, ny = Q[3] * n0 + Q[4] * n1 + Q[5] * n2, nz = Q[6] * n0 + Q[7] * n1 + Q[8] * n2;
            this.contact(i, rx, ry, rz, nx, ny, nz, hitD, vx, vy, vz, Math.abs(R[1] * nx + R[4] * ny + R[7] * nz), B, hitJ, hitAx === 1 ? 1 : 0, a, b, e); break;
          }
        }
      }
    }
  }
  // Push back, but never harder than the columns can bear. Past that, they buckle.
  contact(i, rx, ry, rz, nx, ny, nz, d, vx, vy, vz, axial, B, j, jAxial, bx, by, bz) {
    const s = this.s; let cap = (s.capEff(i) * axial * axial + s.lat[i] * (1 - axial * axial)) * .25, mine = true;
    if (j >= 0) { const cj = (jAxial ? s.capEff(j) : s.lat[j]) * .25; const a = cap * (.75 + .5 * ((i * 7919 % 97) / 97)), b = cj * (.75 + .5 * ((j * 6101 % 89) / 89)); if (b < a) { mine = false; } if (cj < cap) cap = cj; }
    const vn = vx * nx + vy * ny + vz * nz;
    // a slow push bends the columns (a hinge), a fast hit shatters them
    const soft = d > .16 ? 1 - (.12 + .66 * Math.min(1, Math.max(0, -vn - .3) / 3)) * Math.min(1, (d - .16) / .7) : 1;
    if (j >= 0 && jAxial) cap *= 1 + .8 * Math.max(0, 1 - Math.max(0, -vn) / 2.5);
    let F = Math.min(cap / .16 * (jAxial ? d + .07 : d), cap) * soft * (1 - .7 * Math.max(-1, Math.min(1, vn / 1.5)));
    const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, vt = Math.hypot(tx, ty, tz), mu = .55 * F / Math.max(vt, 1.5);
    const fx = nx * F - tx * mu, fy = ny * F - ty * mu, fz = nz * F - tz * mu;
    this.push(i, rx, ry, rz, fx, fy, fz); s.power += F * Math.max(0, -vn);
    if (B) { B.push(j, bx, by, bz, -fx, -fy, -fz); if (B.asleep && F > 400) B.wake(); }
    else if (j >= 0) { s.ext[j] += Math.max(0, fy) * .25; s.efx[j] -= fx * .25; s.efz[j] -= fz * .25; s.active = true; s.quiet = 0; }
    const lim = axial > .7 && ny > .5 || jAxial ? 1.7 : 5;
    if (d > lim) this.kills.push(mine ? i : j, mine ? 1 : 0, vx, vy, vz);
    else if (d > .5 && mine && s.dmg[i] < .8) s.dmg[i] = Math.min(.8, d / lim);
    else if (d > .5 && !mine && s.dmg[j] < .8) s.dmg[j] = Math.min(.8, d / lim);
  }
  move(dt) {
    const m = this.m, v = this.v, o = this.o, R = this.R; this.age += dt; this.dirtyT += dt;
    const ax = this.f[0] / m, ay = this.f[1] / m - G, az = this.f[2] / m;
    // turn: work in the body's own axes
    const t = this.tq, tl = [R[0] * t[0] + R[3] * t[1] + R[6] * t[2], R[1] * t[0] + R[4] * t[1] + R[7] * t[2], R[2] * t[0] + R[5] * t[1] + R[8] * t[2]];
    const w = [R[0] * o[0] + R[3] * o[1] + R[6] * o[2], R[1] * o[0] + R[4] * o[1] + R[7] * o[2], R[2] * o[0] + R[5] * o[1] + R[8] * o[2]];
    const I = this.I, J = this.Ii, Iw = [I[0] * w[0] + I[1] * w[1] + I[2] * w[2], I[3] * w[0] + I[4] * w[1] + I[5] * w[2], I[6] * w[0] + I[7] * w[1] + I[8] * w[2]];
    const g0 = tl[0] - (w[1] * Iw[2] - w[2] * Iw[1]), g1 = tl[1] - (w[2] * Iw[0] - w[0] * Iw[2]), g2 = tl[2] - (w[0] * Iw[1] - w[1] * Iw[0]);
    const al = [J[0] * g0 + J[1] * g1 + J[2] * g2, J[3] * g0 + J[4] * g1 + J[5] * g2, J[6] * g0 + J[7] * g1 + J[8] * g2];
    if (this.n > 5 && this.age > .12 && (this.con.length || Math.hypot(...w) > .05)) this.checkBreak([ax, ay + G, az], al, w);
    else this.cut = null;
    v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt;
    for (let k = 0; k < 3; k++) w[k] = (w[k] + al[k] * dt) * .9995;
    const wl = Math.hypot(w[0], w[1], w[2]); if (wl > 3) for (let k = 0; k < 3; k++) w[k] *= 3 / wl;
    o[0] = R[0] * w[0] + R[1] * w[1] + R[2] * w[2]; o[1] = R[3] * w[0] + R[4] * w[1] + R[5] * w[2]; o[2] = R[6] * w[0] + R[7] * w[1] + R[8] * w[2];
    const p = this.p, q = this.q; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    const h = dt / 2, [x, y, z, W] = q;
    q[0] += h * (o[0] * W + o[1] * z - o[2] * y); q[1] += h * (o[1] * W + o[2] * x - o[0] * z); q[2] += h * (o[2] * W + o[0] * y - o[1] * x); q[3] += h * (-o[0] * x - o[1] * y - o[2] * z);
    const L = 1 / Math.hypot(...q); for (let k = 0; k < 4; k++) q[k] *= L; this.setR();
    const e = Math.hypot(v[0], v[1], v[2]) + Math.hypot(o[0], o[1], o[2]) * Math.min(30, this.rad);
    // only go to sleep if nothing is still pushing it over
    const A = this.avg || (this.avg = [0, 0, 0, 0, 0, 0]), rr = Math.min(200, this.rad); [ax, ay, az, al[0] * rr, al[1] * rr, al[2] * rr].forEach((f, k) => A[k] += (f - A[k]) * .04);
    if (e < .35 && this.con.length && Math.hypot(...A) < .3) { this.rest += dt; const k = 1 - dt * 3; for (let a = 0; a < 3; a++) { v[a] *= k; o[a] *= k; } if (this.rest > 1.2) { this.asleep = true; v.fill(0); o.fill(0); } } else this.rest = Math.max(0, this.rest - dt);
    if (p[1] < -30 || Math.abs(p[0]) > 600 || Math.abs(p[2]) > 600) { for (const i of this.cells) if (this.s.type[i] && this.s.body[i] === this.id) { this.s.type[i] = 0; this.s.body[i] = 0; this.s.count--; } this.n = 0; }
  }
  setR() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w); R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w); R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y); }

  // Cut the body in half in the mind, at every floor and every bay.
  // Would the joints hold the two halves together? If not, it snaps there.
  checkBreak(aw, al, w) {
    this.cut = null; if (this.dirty) return; const R = this.R, con = this.con, loc = (x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
    const a = loc(aw[0], aw[1], aw[2]); let worst = 1, W = null;
    const buf = this.buf || (this.buf = [NX, NY, NZ].map(n => new Float64Array((n + 1) * 6))); for (const b of buf) b.fill(0);
    for (let k = 0; k < con.length; k += 7) {
      const i = con[k], f = loc(con[k + 1], con[k + 2], con[k + 3]), t = loc(con[k + 4], con[k + 5], con[k + 6]);
      const ks = [ix(i), iy(i), iz(i)]; for (let ax = 0; ax < 3; ax++) { const b = buf[ax], o = ks[ax] * 6; b[o] += f[0]; b[o + 1] += f[1]; b[o + 2] += f[2]; b[o + 3] += t[0]; b[o + 4] += t[1]; b[o + 5] += t[2]; }
    }
    for (let ax = 0; ax < 3; ax++) {
      const S = ax === 0 ? this.sx : ax === 1 ? this.sy : this.sz, b = buf[ax], lo = this.lo[ax], hi = this.hi[ax], size = ax === 1 ? CH : CS;
      const Q = [0, 0, 0], M = [0, 0, 0];
      for (let k = hi; k > lo; k--) {
        const m = S[0][k];
        if (m > 0) {
          const rx = S[1][k] / m, ry = S[2][k] / m, rz = S[3][k] / m, wr = w[0] * rx + w[1] * ry + w[2] * rz, w2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
          const x = m * (a[0] + al[1] * rz - al[2] * ry + w[0] * wr - w2 * rx), y = m * (a[1] + al[2] * rx - al[0] * rz + w[1] * wr - w2 * ry), z = m * (a[2] + al[0] * ry - al[1] * rx + w[2] * wr - w2 * rz);
          Q[0] += x; Q[1] += y; Q[2] += z; M[0] += ry * z - rz * y; M[1] += rz * x - rx * z; M[2] += rx * y - ry * x;
        }
        const o = k * 6; for (let e = 0; e < 3; e++) { Q[e] -= b[o + e]; M[e] -= b[o + 3 + e]; }
        const n = S[6][k]; if (!n) continue;
        const c1 = S[7][k] / n, c2 = S[8][k] / n, h = (k - (ax === 1 ? 0 : NX / 2)) * size - this.com[ax];
        const r = ax === 0 ? [h, c1, c2] : ax === 1 ? [c1, h, c2] : [c1, c2, h], e1 = ax === 0 ? 1 : 0, e2 = ax === 2 ? 1 : 2;
        const T = S[4][k], V = S[5][k], qn = Q[ax], sh = Math.hypot(Q[e1], Q[e2]), cw = CS * CS / 12;
        const mm = [M[0] - (r[1] * Q[2] - r[2] * Q[1]), M[1] - (r[2] * Q[0] - r[0] * Q[2]), M[2] - (r[0] * Q[1] - r[1] * Q[0])];
        const g1 = Math.sqrt(Math.max(0, S[9][k] / n - c1 * c1) + cw), g2 = Math.sqrt(Math.max(0, S[10][k] / n - c2 * c2) + cw), cN = Math.max(0, qn);
        const z = sh / (V + .6 * cN) + Math.max(0, -qn) / T + Math.abs(mm[e1]) / ((T + 1.6 * cN) * g2) + Math.abs(mm[e2]) / ((T + 1.6 * cN) * g1);
        if (z > worst) { worst = z; W = [ax, k, z]; this.why = [sh / (V + .6 * cN), Math.max(0, -qn) / T, Math.abs(mm[e1]) / ((T + 1.6 * cN) * g2), Math.abs(mm[e2]) / ((T + 1.6 * cN) * g1)]; }
      }
    }
    if (W) { this.over += Math.min(1, worst - .9) * .10; if (this.over >= 1) { this.cut = W; } } else this.over = Math.max(0, this.over - .1);
  }
  after() {
    const s = this.s, K = this.kills; this.f.fill(0); this.tq.fill(0); this.con.length = 0; if (this.asleep) return;
    if (K && K.length) { for (let k = 0; k < K.length; k += 5) { const i = K[k]; if (s.type[i]) { const b = s.body[i]; const f = K[k + 1] ? .35 : .5; s.crush(i, K[k + 2] * f, K[k + 3] * f, K[k + 4] * f, .5); if (b === 0) s.active = true; } } this.kills = null; }
    if (this.n <= 0) return;
    if (this.cut) { const [ax, k] = this.cut; this.cut = null; this.over = 0; this.split(i => (ax === 0 ? ix(i) : ax === 1 ? iy(i) : iz(i)) < k); return; }
    if (this.dirty && (this.dirtyT > (this.n > 4000 ? .4 : .1) || this.n < 40)) { this.dirtyT = 0; this.split(null); }
    if (this.n > 0 && this.n < 3) { const v = [0, 0, 0]; for (const i of this.cells.slice()) if (s.type[i] && s.body[i] === this.id) { this.velAt(cx(ix(i)), cy(iy(i)), cz(iz(i)), v); s.crush(i, v[0], v[1], v[2], .2); } }
  }
  // find the pieces that still hang together
  split(side) {
    const s = this.s, { type, body, lx, ly, lz } = s, id = this.id, cells = this.cells.filter(i => type[i] && body[i] === id);
    if (side) for (const i of cells) { const a = side(i); if (lx[i] && side(i + 1) !== a) lx[i] = 0; if (lz[i] && side(i + NX) !== a) lz[i] = 0; if (ly[i] && side(i + LAYER) !== a) ly[i] = 0; }
    const seen = s.par, parts = []; for (const i of cells) seen[i] = -1;
    const ok = j => type[j] && body[j] === id && seen[j] === -1;
    for (const c of cells) {
      if (seen[c] !== -1) continue; const st = [c], out = []; seen[c] = 1;
      while (st.length) {
        const i = st.pop(); out.push(i); const x = ix(i), y = iy(i), z = iz(i); let j;
        if (x && lx[j = i - 1] && ok(j)) { seen[j] = 1; st.push(j); } if (x < NX - 1 && lx[i] && ok(j = i + 1)) { seen[j] = 1; st.push(j); }
        if (z && lz[j = i - NX] && ok(j)) { seen[j] = 1; st.push(j); } if (z < NZ - 1 && lz[i] && ok(j = i + NX)) { seen[j] = 1; st.push(j); }
        if (y && ly[j = i - LAYER] && ok(j)) { seen[j] = 1; st.push(j); } if (y < NY - 1 && ly[i] && ok(j = i + LAYER)) { seen[j] = 1; st.push(j); }
      }
      parts.push(out);
    }
    if (parts.length <= 1) { this.cells = cells; this.rebuild(); return; }
    parts.sort((a, b) => b.length - a.length);
    if (side) for (const i of parts[1].slice(0, 60)) if (s.rnd() < .5) s.emit(1, i, .7);
    // the biggest piece keeps this body, the others get their own
    const old = Object.assign(Object.create(Body.prototype), { q: this.q.slice(), R: this.R.slice(), p: this.p.slice(), v: this.v.slice(), o: this.o.slice(), com: this.com.slice() });
    for (let k = 1; k < parts.length; k++) { for (const i of parts[k]) { this.addSum(i, -1); } }
    this.cells = parts[0]; this.n = parts[0].length;
    this.massProps(); const w = old.world(this.com[0], this.com[1], this.com[2]); this.p = [w[0], w[1], w[2]]; old.velAt(this.com[0], this.com[1], this.com[2], this.v = [0, 0, 0]);
    for (let k = 1; k < parts.length; k++) { for (const i of parts[k]) body[i] = 0; const B = s.makeBody(parts[k], old); if (B) B.age = 0; }
    this.age = 0; this.rebuild();
  }
}
