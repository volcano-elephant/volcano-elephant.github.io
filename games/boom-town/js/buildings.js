// ---------------------------------------------------------------
// Puts the right walls, roofs and broken edges on every room.
// The child only places rooms. This file decides how they look.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { N, NX, NY, NZ, LAYER, CS, CH, ix, iy, iz, cx, cy, cz, idx } from './sim.js';
import { surfaceMaterial, depthMaterial, cellData, touchCells, uniforms } from './materials.js';
import * as P from './parts.js';

const m4 = new THREE.Matrix4(), HALF = Math.PI / 2;
export const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// A pool draws many copies of one shape at once.
export class Pool {
  constructor(scene, maker, mat, dep, cap = 512) {
    this.scene = scene; this.geo = maker.geo ? maker.geo() : maker; this.mat = mat; this.dep = dep; this.n = 0; this.at = new Map(); this.keys = []; this.make(cap);
  }
  make(cap) {
    const old = this.mesh, g = this.geo.clone(); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    const m = this.mesh = new THREE.InstancedMesh(g, this.mat, cap); m.customDepthMaterial = this.dep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = this.n; this.cap = cap; m.visible = this.n > 0;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); g.attributes.aCell.array.set(old.geometry.attributes.aCell.array); this.scene.remove(old); old.geometry.dispose(); old.dispose(); }
    this.scene.add(m);
  }
  add(key, cell, mat) {
    let s = this.at.get(key); if (s === undefined) { if (this.n >= this.cap) this.make(this.cap * 2); s = this.n++; this.at.set(key, s); this.keys[s] = key; }
    mat.toArray(this.mesh.instanceMatrix.array, s * 16); this.mesh.geometry.attributes.aCell.array[s] = cell; this.dirty = true;
  }
  remove(key) {
    const s = this.at.get(key); if (s === undefined) return; this.at.delete(key); const l = --this.n;
    if (s !== l) { const a = this.mesh.instanceMatrix.array, c = this.mesh.geometry.attributes.aCell.array; a.copyWithin(s * 16, l * 16, l * 16 + 16); c[s] = c[l]; this.keys[s] = this.keys[l]; this.at.set(this.keys[s], s); }
    this.dirty = true;
  }
  clear() { this.at.clear(); this.n = 0; this.dirty = true; }
  flush() {
    if (!this.dirty) return; this.dirty = false; const m = this.mesh; m.count = this.n; m.visible = this.n > 0; const a = m.instanceMatrix, c = m.geometry.attributes.aCell;
    a.clearUpdateRanges(); c.clearUpdateRanges(); a.addUpdateRange(0, this.n * 16); c.addUpdateRange(0, this.n); a.needsUpdate = c.needsUpdate = true;
  }
}

export class Buildings {
  constructor(scene, sim) {
    this.sim = sim; const mat = this.mat = surfaceMaterial({ cells: true }), dep = this.dep = depthMaterial(true);
    const pool = (mk, cap) => { const p = new Pool(scene, mk, mat, dep, cap); this.pools.push(p); return p; }; this.pools = [];
    this.walls = P.WALLS.map((f, t) => f && [pool(f(false), 1024), pool(f(true), 64)]);
    this.room = pool(P.ROOMS.solid(), 1024); this.rooms = { 4: pool(P.ROOMS[4](), 512), 6: pool(P.ROOMS[6](), 256) };
    this.torn = pool(P.tornEdge(), 1024); this.slab = pool(P.brokenSlab(), 512);
    this.roof = [1, 2, 3, 4, 5, 6].map(t => pool(P.flatRoof(t), 64)); this.para = [1, 2, 3, 4, 5, 6].map(t => pool(P.parapet(t), 64));
    this.gable = pool(P.gable(), 64); this.props = P.PROPS.map(f => pool(f(), 32)); this.mast = pool(P.mastTop(), 8);
    this.wallBits = new Uint8Array(N); this.running = false; this.has = new Uint8Array(N);
  }
  reset() { for (const p of this.pools) p.clear(); this.has.fill(0); cellData.fill(0); touchCells(); }
  same(i, j) { const s = this.sim; return s.type[j] && s.body[j] === s.body[i]; }
  nb(i, d) { const x = ix(i), z = iz(i), y = iy(i); switch (d) { case 0: return z < NZ - 1 ? i + NX : -1; case 1: return x < NX - 1 ? i + 1 : -1; case 2: return z > 0 ? i - NX : -1; case 3: return x > 0 ? i - 1 : -1; case 4: return y < NY - 1 ? i + LAYER : -1; default: return y > 0 ? i - LAYER : -1; } }
  // remember which sides are real outside walls, just before things break
  freeze() { const { type } = this.sim; for (let i = 0; i < N; i++) { let b = 0; if (type[i]) for (let d = 0; d < 6; d++) { const j = this.nb(i, d); if (j < 0 || !type[j]) b |= 1 << d; } this.wallBits[i] = b; } this.running = true; }
  wipe(i) {
    const k = i * 8; for (const w of this.walls) if (w) for (const p of w) for (let d = 0; d < 4; d++) p.remove(k + d);
    for (let d = 0; d < 4; d++) { this.torn.remove(k + d); for (const p of this.para) p.remove(k + d); }
    this.room.remove(k); this.rooms[4].remove(k); this.rooms[6].remove(k); this.slab.remove(k); this.slab.remove(k + 1); for (const p of this.roof) { p.remove(k); p.remove(k + 1); } this.gable.remove(k); for (const p of this.props) p.remove(k); this.mast.remove(k); this.has[i] = 0;
  }
  refresh(i) {
    const s = this.sim, t = s.type[i]; if (this.has[i]) this.wipe(i); if (!t) return; this.has[i] = 1;
    const x = cx(ix(i)), y = cy(iy(i)), z = cz(iz(i)), k = i * 8, fy = iy(i); let open = 0, torn = false, sides = 0;
    for (let d = 0; d < 6; d++) { const j = this.nb(i, d); if (j < 0 || !this.same(i, j)) open |= 1 << d; }
    if (!open || open === 32 && !fy) return;
    const real = this.running ? this.wallBits[i] : 63;
    for (let d = 0; d < 4; d++) if (open >> d & 1) {
      m4.makeRotationY(d * HALF).setPosition(x + (d === 1 ? 3 : d === 3 ? -3 : 0), y, z + (d === 0 ? 3 : d === 2 ? -3 : 0));
      if (real >> d & 1) { this.walls[t][fy ? 0 : 1].add(k + d, i, m4); sides |= 1 << d; if (t !== 7 && open & 16 && real & 16) this.para[t - 1].add(k + d, i, m4); }
      else { torn = true; if (t !== 4) this.torn.add(k + d, i, m4); }
    }
    m4.makeTranslation(x, y, z);
    if (this.rooms[t]) { if (open & 31 || fy) this.rooms[t].add(k, i, m4); } else if (torn) this.room.add(k, i, m4);
    if (open & 16) {
      if (!(real & 16)) this.slab.add(k, i, m4);
      else if (t === 7) { const a = this.nb(i, 1), b = this.nb(i, 3), c = this.nb(i, 0), d = this.nb(i, 2), f = j => j >= 0 && s.type[j] === 7; if (!(f(a) || f(b)) && (f(c) || f(d))) m4.makeRotationY(HALF).setPosition(x, y, z); this.gable.add(k, i, m4); }
      else { this.roof[t - 1].add(k, i, m4); const h = hash(i % LAYER + 5), q = hash(i % LAYER + 77); if (h < .05 && fy > 14) this.mast.add(k, i, m4); else if (h < .42 && t !== 4) { m4.makeRotationY(((q * 4) | 0) * HALF).setPosition(x, y, z); this.props[(q * 97 | 0) % 4].add(k, i, m4); } }
    }
    if (open & 32 && fy) { m4.makeRotationX(Math.PI).setPosition(x, y, z); (real & 32 ? this.roof[t - 1 > 5 ? 1 : t - 1] : this.slab).add(k + 1, i, m4); }
  }
  // look again at a room and the six around it
  around(i) { this.refresh(i); for (let d = 0; d < 6; d++) { const j = this.nb(i, d); if (j >= 0 && this.sim.type[j]) this.refresh(j); } }
  place(i, birth) { this.note(i); cellData[i * 4 + 3] = birth; }
  note(i) { const s = this.sim, o = i * 4; cellData[o] = s.body[i]; cellData[o + 1] = s.dmg[i]; cellData[o + 2] = s.stress[i]; }
  noteAll() { const s = this.sim; for (let i = 0; i < N; i++) if (s.type[i]) { const o = i * 4; cellData[o] = s.body[i]; cellData[o + 1] = s.dmg[i]; cellData[o + 2] = s.stress[i]; } touchCells(); }
  flush() { for (const p of this.pools) p.flush(); }
}
