// ---------------------------------------------------------------
// The game itself: camera, touch, buttons, building and blowing up.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { Sim, N, NX, NY, NZ, LAYER, CS, CH, ix, iy, iz, cx, cy, cz, idx } from './sim.js';
import { loadTextures, uniforms, setBody, bodyData, touchCells, cellData, surfaceMaterial, depthMaterial, L } from './materials.js';
import { Buildings } from './buildings.js';
import { Dust, Debris } from './dust.js';
import { buildCity, sky, SUN, Heap, Crane } from './city.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { Maker } from './parts.js';
import { PRESETS } from './presets.js';

const $ = id => document.getElementById(id), canvas = $('c'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const say = p => { $('bb').style.width = 3 + p * 97 + '%'; };
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('msg').textContent = 'This game needs 3D graphics (WebGL 2). Please try Chrome on a computer.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 6000), sim = new Sim(), snd = new Sound();
let B, dust, debris, city, heap, crane, post, skyM, sunL, grid, ghost, ghostE, marks, ready = false;
let mode = 'build', tool = 1, bomb = 1, delay = 1, time = 0, slow = false, gt = 0;
const undo = [], pend = [], sounds = []; let charges = [], snap = null, group = 0;

// ---------- camera ----------
const cam = { yaw: .72, pitch: .34, dist: 150, t: new THREE.Vector3(0, 12, 0) }, goal = { yaw: .72, pitch: .34, dist: 150, t: new THREE.Vector3(0, 12, 0) }; let shake = 0, spin = 0, idle = 0;
const v = new THREE.Vector3(), ray = new THREE.Raycaster(), m4 = new THREE.Matrix4();
function moveCam(dt) {
  const k = 1 - Math.exp(-dt * 9); goal.pitch = clamp(goal.pitch, -.12, 1.45); goal.dist = clamp(goal.dist, 18, 950); goal.yaw += spin * dt * 1.7;
  if (mode === 'run' && idle > 1.2) goal.yaw += dt * .05; if (mode === 'done') goal.yaw += dt * .06;
  cam.yaw += (goal.yaw - cam.yaw) * k; cam.pitch += (goal.pitch - cam.pitch) * k; cam.dist += (goal.dist - cam.dist) * k; cam.t.lerp(goal.t, k);
  const c = Math.cos(cam.pitch), p = camera.position; p.set(cam.t.x + Math.sin(cam.yaw) * c * cam.dist, cam.t.y + Math.sin(cam.pitch) * cam.dist, cam.t.z + Math.cos(cam.yaw) * c * cam.dist);
  const g = 2 + sim.heapAt(p.x, p.z); if (p.y < g) p.y = g; camera.lookAt(cam.t);
  if (shake > .001) { const s = Math.min(1.6, shake), t = time * 34; p.x += (Math.sin(t * 1.1) + Math.sin(t * 2.3)) * s * .22; p.y += (Math.sin(t * 1.7) + Math.cos(t * 2.9)) * s * .22; camera.rotateZ(Math.sin(t * 1.3) * s * .0022); camera.rotateX(Math.cos(t * 1.9) * s * .0022); shake *= Math.exp(-dt * 3.2); }
  camera.updateMatrixWorld();
}
const topY = () => { let t = 0; for (let i = N - 1; i >= 0; i--) if (sim.type[i]) { t = (iy(i) + 1) * CH; break; } return t; };
function frame(h, w = 40) { const f = Math.tan(camera.fov * Math.PI / 360); goal.t.set(0, h * .47, 0); goal.dist = Math.max(95, Math.max((h * .60 + 14) / f, (w * 1.0 + 20) / f / Math.min(1.5, camera.aspect))); }

// ---------- find what the pointer touches ----------
function pick(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); const o = ray.ray.origin, d = ray.ray.direction, sz = [CS, CH, CS], n = [NX, NY, NZ], lo = [-NX * CS / 2, 0, -NZ * CS / 2], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
  let t0 = 0, t1 = 1e9, ax = -1; for (let a = 0; a < 3; a++) { const hi = lo[a] + sz[a] * n[a]; let p = (lo[a] - O[a]) / D[a], q = (hi - O[a]) / D[a]; if (p > q) [p, q] = [q, p]; if (p > t0) { t0 = p; ax = a; } if (q < t1) t1 = q; } if (t0 > t1) return null;
  const c = [], st = [], tm = [], td = []; for (let a = 0; a < 3; a++) { const p = (O[a] + D[a] * (t0 + 1e-4) - lo[a]) / sz[a]; c[a] = clamp(Math.floor(p), 0, n[a] - 1); st[a] = D[a] > 0 ? 1 : -1; td[a] = Math.abs(sz[a] / D[a]); tm[a] = ((c[a] + (st[a] > 0 ? 1 : 0)) * sz[a] + lo[a] - O[a]) / D[a]; }
  let t = t0; for (let k = 0; k < 400; k++) {
    const i = idx(c[0], c[1], c[2]); if (sim.type[i]) { const nr = [0, 0, 0]; if (ax >= 0) nr[ax] = -st[ax]; return { i, c, n: nr, ax, p: [O[0] + D[0] * t, O[1] + D[1] * t, O[2] + D[2] * t] }; }
    ax = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2); t = tm[ax]; c[ax] += st[ax]; tm[ax] += td[ax];
    if (c[1] < 0) return { i: -1, c: [c[0], -1, c[2]], n: [0, 1, 0], ax: 1, p: [O[0] + D[0] * t, 0, O[2] + D[2] * t] }; if (c[ax] < 0 || c[ax] >= n[ax]) return null;
  } return null;
}
function planeCell(x, y, s) {           // where the pointer is on the sheet we are drawing on
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera); const o = ray.ray.origin, d = ray.ray.direction, a = s.ax, w = a === 1 ? s.at : s.at, t = (w - [o.x, o.y, o.z][a]) / [d.x, d.y, d.z][a]; if (!(t > 0) || t > 3000) return null;
  const p = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], c = [clamp(Math.floor(p[0] / CS + NX / 2), 0, NX - 1), clamp(Math.floor(p[1] / CH), 0, NY - 1), clamp(Math.floor(p[2] / CS + NZ / 2), 0, NZ - 1)]; c[a] = s.c[a]; return c;
}
const rect = (a, b) => { const o = []; for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let z = Math.min(a[2], b[2]); z <= Math.max(a[2], b[2]); z++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) o.push(idx(x, y, z)); return o; };

// ---------- building ----------
function build(list, types, { rec = true, quick = false } = {}) {
  const op = [], T = time; let k = 0; list = list.filter(i => !sim.type[i]); if (!list.length) return 0; const y0 = Math.min(...list.map(iy)), step = .06, w = quick ? 0 : .10;
  for (const i of list) { const t = typeof types === 'function' ? types(i) : types; op.push([i, 0, t]); sim.put(i, t); const o = iy(i) - y0, b = T + w + o * step; B.place(i, b); pend.push({ i, t: b + uniforms.uDrop.value * .92 }); if (!sounds.some(s => s.t > time && s.y === iy(i))) sounds.push({ t: b + uniforms.uDrop.value * .8, y: iy(i), i }); k++; }
  for (const i of list) B.refresh(i); touchCells(); if (rec) undo.push(op); const last = list[list.length - 1]; crane.goto(cx(ix(last)), cy(iy(last)), cz(iz(last))); hookT = T + w + (iy(last) - y0) * step; hookI = last; save(); return list.length;
}
function remove(list, rec = true) { const op = []; for (const i of list) if (sim.type[i]) { op.push([i, sim.type[i], 0]); dust.puff(cx(ix(i)), cy(iy(i)), cz(iz(i)), 2.5); B.wipe(i); sim.take(i); } for (const [i] of op) for (let d = 0; d < 6; d++) { const j = B.nb(i, d); if (j >= 0 && sim.type[j]) B.refresh(j); } if (op.length) { snd.take(); if (rec) undo.push(op); shadow(); save(); } }
let hookT = -9, hookI = 0;
function wipeAll() { sim.reset(); city.sink?.(); B.reset(); B.running = false; debris.clear(); dust.clear(); heap.update(); charges = []; marks.sync(); pend.length = sounds.length = 0; for (let k = 0; k < 256; k++) setBody(k, null); foot = null; shadow(); }
function restore(types) { wipeAll(); for (let i = 0; i < N; i++) if (types[i]) { sim.put(i, types[i]); B.note(i); cellData[i * 4 + 3] = -99; } for (let i = 0; i < N; i++) if (types[i]) B.refresh(i); touchCells(); shadow(); }
function save() { clearTimeout(save.t); save.t = setTimeout(() => { try { let s = '', p = 0, n = 0; for (let i = 0; i <= N; i++) { const t = i < N ? sim.type[i] : -1; if (t === p) n++; else { if (n) s += p + 'x' + n + ','; p = t; n = 1; } } localStorage.setItem('boomtown.site', s); } catch { } }, 400); }
function load() { try { const s = localStorage.getItem('boomtown.site'); if (!s) return null; const a = new Uint8Array(N); let i = 0, any = false; for (const p of s.split(',')) { if (!p) continue; const [t, n] = p.split('x').map(Number); if (!(t >= 0 && t <= 7) || !(n > 0) || i + n > N) return null; a.fill(t, i, i + n); if (t) any = true; i += n; } return any ? a : null; } catch { return null; } }

// ---------- the "add floors" arrow ----------
let foot = null, holding = 0, holdT = 0, rate = 0, grown = null;
function footprint(x, y, z) {           // the whole flat roof around this room
  const s = idx(x, y, z), t = sim.type; if (!t[s]) return null; const seen = new Set([s]), st = [s], out = []; const free = i => y === NY - 1 || !t[i + LAYER]; if (!free(s)) return null;
  while (st.length) { const i = st.pop(); out.push(i); for (let d = 0; d < 4; d++) { const j = B.nb(i, d); if (j >= 0 && t[j] && free(j) && !seen.has(j)) { seen.add(j); st.push(j); } } } let a = 0, b = 0; for (const i of out) { a += cx(ix(i)); b += cz(iz(i)); } return { cells: out, y, x: a / out.length, z: b / out.length };
}
function setFoot(c) { if (!c) { foot = null; return; } let y = c[1]; while (y < NY - 1 && sim.type[idx(c[0], y + 1, c[2])]) y++; while (y >= 0 && !sim.type[idx(c[0], y, c[2])]) y--; foot = y < 0 ? null : footprint(c[0], y, c[2]); }
function growOne(dir) {
  if (!foot) return false; const c = foot.cells;
  if (dir > 0) { if (foot.y >= NY - 1) { $('grow').classList.remove('no'); void $('grow').offsetWidth; $('grow').classList.add('no'); snd.beep(); return false; } $('grow').classList.remove('no'); const n = c.map(i => i + LAYER); build(n, i => sim.type[i - LAYER], { rec: false, quick: true }); for (const i of n) grown.push([i, 0, sim.type[i]]); foot = { ...foot, cells: n, y: foot.y + 1 }; }
  else { if (foot.y < 1) return false; for (const i of c) grown.push([i, sim.type[i], 0]); remove(c, false); foot = { ...foot, cells: c.map(i => i - LAYER), y: foot.y - 1 }; if (!foot.cells.every(i => sim.type[i])) { const q = foot.cells.find(i => sim.type[i]); setFoot(q === undefined ? null : [ix(q), iy(q), iz(q)]); } }
  const h = (foot ? foot.y + 1 : 1) * CH; if (h > 30) { const f = Math.tan(camera.fov * Math.PI / 360), need = (h * .74 + 20) / f; if (goal.dist < need) goal.dist = need; goal.t.y = Math.max(goal.t.y, h * .60); } return true;
}
function hold(dir) { if (!foot || mode !== 'build') return; snd.start(); holding = dir; holdT = 0; rate = 0; grown = []; growOne(dir); }
function release() { if (holding && grown && grown.length) undo.push(grown); holding = 0; grown = null; }
for (const [id, d] of [['up', 1], ['dn', -1]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } hold(d); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, release); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { hold(d); release(); } }); }

// ---------- pointer ----------
const ptr = new Map(); let drag = null, hover = null, pinch = null;
function showGhost(list, bad = false) { const m = ghost; m.count = Math.min(list.length, 1600); for (let k = 0; k < m.count; k++) { const i = list[k]; m.setMatrixAt(k, m4.makeTranslation(cx(ix(i)), cy(iy(i)), cz(iz(i)))); ghostE.setMatrixAt(k, m4); } ghostE.count = m.count; m.instanceMatrix.needsUpdate = ghostE.instanceMatrix.needsUpdate = true; const c = bad ? '#ff2a12' : '#ffb01f'; m.material.color.set(c); ghostE.material.color.set(bad ? '#ff5038' : '#fff2c8'); }
const spot = h => { if (tool === 0) return h.i >= 0 ? h.c.slice() : null; const c = h.i < 0 ? [h.c[0], 0, h.c[2]] : h.c.map((q, a) => q + h.n[a]); return c[0] < 0 || c[2] < 0 || c[0] >= NX || c[2] >= NZ || c[1] < 0 || c[1] >= NY ? null : c; };
function onHover(x, y) {
  if (mode !== 'build' && mode !== 'bomb') { showGhost([]); return; } const h = pick(x, y); hover = h; canvas.style.cursor = h ? 'pointer' : 'grab'; if (!h) { showGhost([]); return; }
  if (mode === 'build') { const c = spot(h); showGhost(c ? [idx(...c)] : [], tool === 0); if (h.i >= 0) setFoot(h.c); if (c && tool) crane.goto(cx(c[0]), 0, cz(c[2])); } else showGhost(h.i >= 0 ? around(h, bomb) : [], true);
}
const around = (h, b) => { if (!b) return [h.i]; const o = []; for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { const a = h.c[0] + x, e = h.c[1] + y, f = h.c[2] + z; if (a < 0 || e < 0 || f < 0 || a >= NX || e >= NY || f >= NZ || Math.hypot(x, y * .9, z) > 1.55) continue; const i = idx(a, e, f); if (sim.type[i]) o.push(i); } return o; };
canvas.addEventListener('pointerdown', e => {
  snd.start(); idle = 0; canvas.focus({ preventScroll: true }); hideHint(); try { canvas.setPointerCapture(e.pointerId); } catch { } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 2) { drag = null; showGhost([]); const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (ptr.size > 2) return;
  const h = e.button === 0 && !e.altKey ? pick(e.clientX, e.clientY) : null; hover = h;
  if (h && mode === 'build') { const c = spot(h); if (c) { const a = h.ax < 0 ? 1 : h.ax; drag = { kind: 'build', s: { c, ax: a, at: h.p[a] }, list: [idx(...c)] }; showGhost(drag.list, tool === 0); return; } }
  if (h && h.i >= 0 && mode === 'bomb') { drag = { kind: 'bomb', on: !charges.some(q => q.i === h.i), g: ++group }; charge(h, drag); return; }
  drag = { kind: 'cam', x: e.clientX, y: e.clientY }; canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (e.pointerType !== 'touch') onHover(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; idle = 0;
  if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; goal.dist *= pinch.d / Math.max(20, d); goal.yaw -= (x - pinch.x) * .006; goal.pitch += (y - pinch.y) * .005; pinch = { d, x, y }; return; }
  if (!drag) return; if (drag.kind === 'cam') { goal.yaw -= dx * .0062; goal.pitch += dy * .005; }
  else if (drag.kind === 'build') { const c = planeCell(e.clientX, e.clientY, drag.s); if (c) { drag.list = rect(drag.s.c, c); showGhost(tool ? drag.list.filter(i => !sim.type[i]) : drag.list.filter(i => sim.type[i]), tool === 0); } }
  else if (drag.kind === 'bomb') { const h = pick(e.clientX, e.clientY); if (h && h.i >= 0) charge(h, drag); }
});
const end = e => {
  ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; const d = drag; drag = null; if (!d || e.type === 'pointercancel') { showGhost([]); return; }
  if (d.kind === 'build') { const a = d.s.c; d.list.sort((p, q) => Math.hypot(ix(p) - a[0], iy(p) - a[1], iz(p) - a[2]) - Math.hypot(ix(q) - a[0], iy(q) - a[1], iz(q) - a[2])); if (tool) { build(d.list, tool); setFoot(a); } else { remove(d.list); setFoot(null); } bumpHint(1); showGhost([]); } if (e.pointerType === 'mouse') onHover(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('pointerleave', () => { if (!drag) showGhost([]); });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); idle = 0; const pad = !e.ctrlKey && (e.wheelDeltaY ? e.wheelDeltaY === -3 * e.deltaY : e.deltaMode === 0) && e.deltaMode === 0;
  if (pad) { goal.yaw += e.deltaX * .0045; goal.pitch += e.deltaY * .0035; return; }
  const f = Math.exp(clamp(e.deltaY * (e.ctrlKey ? .012 : e.deltaMode ? .05 : .0016), -.35, .35)); if (f < 1) { const h = pick(e.clientX, e.clientY); if (h) goal.t.lerp(v.set(...h.p), (1 - f) * .9); } else goal.t.lerp(v.set(0, Math.min(goal.t.y, topY() * .5 + 8), 0), (f - 1) * .8); goal.dist *= f;
}, { passive: false });
for (const [id, d] of [['rl', -1], ['rr', 1]]) { const b = $(id); b.addEventListener('pointerdown', () => { spin = d; idle = 0; }); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, () => spin = 0); b.addEventListener('click', e => { if (!e.detail) goal.yaw += d * .5; }); }

// ---------- charges ----------
function charge(h, d) {
  const have = charges.findIndex(q => q.i === h.i); if (!d.on) { if (have >= 0) { charges.splice(have, 1); marks.sync(); snd.take(); } return; } if (have >= 0 || charges.length >= 400) return;
  const n = h.n, dir = n[2] > 0 ? 0 : n[0] > 0 ? 1 : n[2] < 0 ? 2 : n[0] < 0 ? 3 : -1; charges.push({ i: h.i, big: bomb, dir, g: d.g }); marks.sync(); snd.tick(); bumpHint(2);
}
const GAPS = [0, .28, .9];
function plan() {          // turn the stuck-on charges into a firing list
  const gs = [...new Set(charges.map(c => c.g))].sort((a, b) => a - b); return charges.map(c => { let face = 0; if (!c.big && !c.full && c.dir >= 0) { const back = B.nb(c.i, (c.dir + 2) % 4); if (back < 0 || !sim.type[back]) face = [3, 1, 4, 2][c.dir]; } return { i: c.i, r: c.big ? 1.5 : 0, face, t: .05 + gs.indexOf(c.g) * GAPS[delay] + (delay ? (c.i * 13 % 7) * .012 : 0) }; });
}
function wand() {          // places charges like a real demolition team: the middle first
  charges = []; const t = sim.type; let g = group; const lab = new Int32Array(LAYER).fill(-1); for (let c = 0; c < LAYER; c++) { if (!t[c] || lab[c] >= 0) continue; const st = [c], all = []; lab[c] = c; while (st.length) { const i = st.pop(); all.push(i); for (let d = 0; d < 4; d++) { const j = B.nb(i, d); if (j >= 0 && t[j] && lab[j] < 0) { lab[j] = c; st.push(j); } } } let a = 0, b = 0, top = 0; for (const i of all) { a += ix(i); b += iz(i); let y = 0; while (y < NY && t[i + y * LAYER]) y++; top = Math.max(top, y); } a /= all.length; b /= all.length;
    for (const y of top > 30 ? [0, (top * .45) | 0] : [0]) for (const i of all) { const j = i + y * LAYER; if (!t[j]) continue; const r = Math.hypot(ix(i) - a, iz(i) - b); if (y && r > 1.6) continue; let dir = -1; for (let d = 0; d < 4; d++) { const q = B.nb(j, d); if (q < 0 || !t[q]) dir = d; } charges.push({ i: j, big: 0, dir, g: group + 1 + Math.round(r) + (y ? 2 : 0), full: 1 }); g = Math.max(g, group + 1 + Math.round(r) + 2); } }
  group = g; marks.sync(); snd.tick();
}

// ---------- modes ----------
function setMode(m) { mode = m; document.body.className = m; showGhost([]); grid.visible = m === 'build'; crane.park = m !== 'build'; if (m !== 'bomb') setX(false); $('grow').style.display = 'none'; tray(); $('go').disabled = m === 'bomb' && !charges.length; $('goi').innerHTML = m === 'bomb' ? '<path d="M24 5v14M24 43V29M5 24h14M43 24H29M10.500 10.500l8 8M37.500 37.500l-8-8M37.500 10.500l-8 8M10.500 37.500l8-8"/>' : '<path d="M12 18h7v24h-7zM20.500 18h7v24h-7zM29 18h7v24h-7z" fill="currentColor" stroke="none"/><path d="M12 27h24" stroke="#a5140e"/><path d="M24 17c0-7 5-3 6-10M34 4l1-2M35 8l3 0M30 3l-2-2"/>'; }
function setX(on) { $('xray').setAttribute('aria-pressed', on); xr = on ? 1 : 0; if (on && mode === 'bomb') { sim.prepare(); let mx = 1; for (let i = 0; i < N; i++) mx = Math.max(mx, sim.P[i]); for (let i = 0; i < N; i++) sim.stress[i] = sim.P[i] / mx; B.noteAll(); } } let xr = 0;
$('xray').onclick = () => setX(!xr);
$('go').onclick = () => { snd.start(); if (mode === 'build') { if (!sim.count) { bumpHint(0, true); return; } settle(); charges = charges.filter(c => sim.type[c.i]); marks.sync(); setMode('bomb'); frame(topY()); bumpHint(3); } else if (mode === 'bomb' && charges.length) fire(); };
$('back').onclick = () => { if (mode === 'run') rebuild(); else { charges = []; marks.sync(); setMode('build'); } };
$('undo').onclick = () => { const op = undo.pop(); if (!op) return; settle(); for (const [i, a, b] of op.slice().reverse()) { B.wipe(i); if (a) { sim.put(i, a); B.note(i); cellData[i * 4 + 3] = -99; } else sim.take(i); } for (const [i] of op) B.around(i); touchCells(); foot = null; shadow(); snd.take(); save(); };
$('trash').onclick = () => { const l = []; for (let i = 0; i < N; i++) if (sim.type[i]) l.push([i, sim.type[i], 0]); if (!l.length) return; undo.push(l); wipeAll(); snd.crunch(.5); frame(0); save(); };
$('snd').onclick = () => { snd.start(); $('w').style.display = snd.toggle() ? '' : 'none'; };
$('pre').onclick = () => $('gal').classList.add('s'); $('gal').onclick = e => { if (e.target === $('gal')) $('gal').classList.remove('s'); };
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); };
$('rep').onclick = () => { slow = true; $('slow').setAttribute('aria-pressed', true); restore(snap.types); charges = snap.charges.map(c => ({ ...c })); goal.yaw += 1.1; frame(topY() * 1.05, 60); boomNow(); replay = true; }; $('reb').onclick = () => rebuild();
function rebuild() { if (!snap) return; replay = false; restore(snap.types); $('end').classList.remove('s'); setMode('build'); snd.cheer(); frame(topY()); idle = 0; }
function settle() { for (const p of pend) if (sim.type[p.i]) { cellData[p.i * 4 + 3] = -99; } for (const p of pend) B.around(p.i); pend.length = 0; touchCells(); shadow(); }
let counting = 0; function fire() { settle(); mode = 'run'; document.body.className = 'run'; snap = { types: sim.type.slice(), charges: charges.map(c => ({ ...c })) }; slow = false; $('slow').setAttribute('aria-pressed', false); setX(false); showGhost([]); frame(topY() * 1.05, 60); const my = ++counting; [3, 2, 1].forEach((n, k) => setTimeout(() => { if (my !== counting || mode !== 'run') return; const e = $('num'); e.textContent = n; e.classList.remove('s'); void e.offsetWidth; e.classList.add('s'); snd.beep(); }, k * 720)); setTimeout(() => { if (my === counting && mode === 'run') { snd.beep(true); boomNow(); } }, 2160); }
let replay = false, runT = 0, stillT = 0, cells0 = 1; function boomNow() { replay = false; mode = 'run'; document.body.className = 'run'; $('end').classList.remove('s'); $('num').classList.remove('s'); const list = plan(); cells0 = sim.count; B.freeze(); sim.detonate(list); charges = []; runT = stillT = calm = 0; act.n = 0; acc = 0; idle = 9; B.noteAll(); crane.park = true; grid.visible = false; mats.clear(); }
function finish() { mode = 'done'; document.body.className = 'done'; const p = Math.round(100 * (1 - standing() / cells0)); $('pc').textContent = p + '%'; $('pc').style.setProperty('--p', p + '%'); $('end').classList.add('s'); idle = 9; const tl = standing() ? topY() : 0; goal.dist = Math.max(goal.dist, 135, tl * 1.9); goal.t.y = Math.max(8, tl * .42); goal.pitch = .34; if (p > 60) snd.cheer(); }
const standing = () => { let n = 0; for (let i = 0; i < N; i++) if (sim.type[i] && !sim.body[i]) n++; return n; };

// ---------- picture buttons ----------
const thumbs = {}; let thumbB = [];
const ICON = { bin: '<svg viewBox="0 0 48 48" fill="none" stroke="#e0241b" stroke-width="5" stroke-linecap="round"><path d="M10 10l28 28M38 10 10 38"/></svg>', wand: '<svg viewBox="0 0 48 48" fill="none" stroke="#1d2b33" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="m7 41 22-22"/><path d="m33 5 2.500 7.500L43 15l-7.500 2.500L33 25l-2.500-7.500L23 15l7.500-2.500z" fill="#ffc928"/><path d="M14 8v6M11 11h6M40 30v6M37 33h6"/></svg>', d0: '<svg viewBox="0 0 48 48" fill="#e0241b"><circle cx="11" cy="24" r="7"/><circle cx="24" cy="24" r="7"/><circle cx="37" cy="24" r="7"/></svg>', d1: '<svg viewBox="0 0 48 48" fill="#e0241b"><circle cx="10" cy="34" r="4.500"/><circle cx="23" cy="25" r="6.500"/><circle cx="37" cy="14" r="8.500"/></svg>', d2: '<svg viewBox="0 0 48 48" fill="none" stroke="#1d2b33" stroke-width="4" stroke-linecap="round"><circle cx="24" cy="26" r="16"/><path d="M24 16v10l7 5M19 5h10"/></svg>' };
function tray() {
  const t = $('tray'); t.textContent = ''; const add = (label, on, act, inner) => { const b = document.createElement('button'); b.className = 't'; b.setAttribute('aria-label', label); if (on !== null) b.setAttribute('aria-pressed', on); if (typeof inner === 'string') b.innerHTML = inner; else if (inner) b.append(inner); b.onclick = () => { snd.start(); snd.tick(); act(); tray(); }; t.append(b); };
  if (mode === 'build') { ['', 'Glass tower', 'Flats', 'Brick', 'Steel frame', 'Strong core', 'Pillars', 'House'].forEach((n, k) => { if (k) add(n, tool === k, () => tool = k, thumbs[k]); }); add('Remove blocks', tool === 0, () => tool = 0, ICON.bin); }
  else if (mode === 'bomb') { add('Small charge', !bomb, () => bomb = 0, thumbs.s); add('Big charge', !!bomb, () => bomb = 1, thumbs.b); add(['All at once', 'One after another', 'Slowly'][delay], null, () => delay = (delay + 1) % 3, ICON['d' + delay]); add('Place charges for me', null, () => { wand(); $('go').disabled = !charges.length; }, ICON.wand); add('Remove all charges', null, () => { charges = []; marks.sync(); }, ICON.bin); }
}
class Marks {           // the charges you can see on the walls
  constructor() {
    const s = new Maker(), r = '#d4281c', { PLASTER: PL, METAL: ME, LAMP: LA } = L; for (const x of [-.75, -.25, .25, .75]) s.cyl(x, 0, .3, .24, .24, 2, 10, r, PL); for (const y of [-.5, .5]) s.box(0, y, .3, 2.2, .2, .62, '#24282b', PL); s.box(0, 0, .72, .8, .7, .3, '#24282b', ME); this.led = new Maker().box(0, .1, .9, .34, .34, .12, '#ff2a10', LA);
    const b = new Maker(); b.cyl(0, 0, 1, .95, .95, 2.5, 18, '#f2b417', ME); for (const y of [-.8, 0, .8]) b.cyl(0, y, 1, 1.02, 1.02, .16, 18, '#24282b', ME); b.box(0, .4, 1.9, 1.0, .6, .3, '#24282b', ME); this.ledB = new Maker().box(0, .4, 2.08, .4, .34, .1, '#ff2a10', LA);
    const mat = surfaceMaterial({}), dep = depthMaterial(false); this.sets = [s, this.led, b, this.ledB].map((g, k) => { const m = new THREE.InstancedMesh(g.geo(), mat, 400); m.count = 0; m.frustumCulled = false; m.castShadow = !(k & 1); m.customDepthMaterial = dep; scene.add(m); if (k & 1) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(1200).fill(1), 3); return m; }); this.solo = [s, b];
  }
  sync() { const n = [0, 0]; for (const c of charges) { const d = c.dir < 0 ? 0 : c.dir, y = c.dir < 0; const p = y ? m4.makeRotationX(-Math.PI / 2) : m4.makeRotationY(d * Math.PI / 2); const x = cx(ix(c.i)), z = cz(iz(c.i)); p.setPosition(x + (y ? 0 : [0, 3.2, 0, -3.2][d]), cy(iy(c.i)) + (y ? CH / 2 + .2 : 0), z + (y ? 0 : [3.2, 0, -3.2, 0][d])); const k = c.big ? 1 : 0; this.sets[k * 2].setMatrixAt(n[k], p); this.sets[k * 2 + 1].setMatrixAt(n[k], p); c.k = n[k]++; } for (let q = 0; q < 4; q++) { this.sets[q].count = n[q >> 1]; this.sets[q].instanceMatrix.needsUpdate = true; } if (mode === 'bomb') $('go').disabled = !charges.length; shadow(); }
  clear() { for (const m of this.sets) m.count = 0; }
  blink(t) { if (!charges.length) return; const gs = [...new Set(charges.map(c => c.g))].sort((a, b) => a - b), n = gs.length, per = delay ? Math.max(.9, n * .22 + .5) : .9, ph = t % per; for (const c of charges) { const w = delay ? gs.indexOf(c.g) * .22 : 0, on = ph >= w && ph < w + .2 ? 3 : .12; this.sets[c.big ? 3 : 1].instanceColor.setXYZ(c.k, on, on, on); } this.sets[1].instanceColor.needsUpdate = this.sets[3].instanceColor.needsUpdate = true; }
}
const mats = { clear: () => marks.clear() };

// ---------- a small pointing hand shows what to do ----------
let hint = 0, hintT = 0; function bumpHint(k, force) { if (force) { hint = 0; hintT = 9; } if (k === 1 && hint === 0) { hint = 1; hintT = 0; } if (k === 3) { hint = 3; hintT = 0; } if (k === 2) hint = 9; } function hideHint() { $('hint').classList.remove('s'); hintT = Math.min(hintT, 0); }
function drawHint(dt) { hintT += dt; const h = $('hint'); let p = null; if (!$('gal').classList.contains('s') && !drag) { if (mode === 'build' && hint === 0 && !sim.count && hintT > 1.6) { const a = Math.sin(time * 1.7) * .5 + .5; v.set(-9 + a * 21, 0, 9 + a * 6); p = v; } else if (mode === 'bomb' && hint === 3 && !charges.length && hintT > 1.8) { let q = null; for (let i = 0; i < LAYER; i++) if (sim.type[i] && (!q || ix(i) + iz(i) > ix(q) + iz(q))) q = i; if (q !== null) p = v.set(cx(ix(q)) + 3, 1.8, cz(iz(q)) + 1 + Math.sin(time * 5) * .6); } } if (!p) { h.classList.remove('s'); return; } p.project(camera); h.style.transform = `translate(${(p.x * .5 + .5) * innerWidth - 20}px,${(-p.y * .5 + .5) * innerHeight}px)`; h.classList.add('s'); }

// ---------- sunlight ----------
let shDirty = 2; const shadow = () => { shDirty = Math.max(shDirty, 2); };
function fitSun() { const h = Math.max(20, topY(), mode === 'run' || mode === 'done' ? sunL.h || 0 : 0); sunL.h = h; const r = Math.max(105, h * .62 + 40), c = sunL.shadow.camera; sunL.target.position.set(0, h * .42, 0); sunL.position.copy(sunL.target.position).addScaledVector(SUN.dir, 900); sunL.target.updateMatrixWorld(); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 200; c.far = 1700; c.updateProjectionMatrix(); sunL.shadow.normalBias = r / 4096 * 3.2; } }

// ---------- physics to pictures ----------
let calm = 0; const act = { x: 0, y: 0, z: 0, n: 0 };
// the camera turns towards the action, unless the child is steering
function follow(dt) {
  let m = 0, x = 0, y = 0, z = 0, r = 0; for (const b of sim.bodies) if (b && !b.asleep) { m += b.m; x += b.p[0] * b.m; y += b.p[1] * b.m; z += b.p[2] * b.m; r = Math.max(r, b.rad); }
  if (m) { act.x = x / m; act.y = y / m; act.z = z / m; act.n = r; } else if (!act.n) return; if (idle < 2.5) return; const k = 1 - Math.exp(-dt * .9), f = Math.tan(camera.fov * Math.PI / 360);
  goal.t.x += (act.x * .8 - goal.t.x) * k; goal.t.z += (act.z * .8 - goal.t.z) * k; goal.t.y += (Math.max(9, act.y * .85) - goal.t.y) * k; const want = Math.max(125, (Math.max(act.y * 1.25, sim.standTop * .5) + 24) / f); goal.dist += (want - goal.dist) * k * .8; goal.pitch += (Math.max(.20, .13 + 18 / (act.y + 40)) - goal.pitch) * k * .6;
}
let acc = 0; const prev = new Float32Array(bodyData.length), cur = new Float32Array(bodyData.length), alive = new Uint8Array(256), DC = [null, [.60, .60, .60], [.66, .62, .56], [.61, .50, .43], [.52, .49, .46], [.62, .60, .56], [.60, .58, .54], [.64, .56, .47]];
function events() {
  const ev = sim.events, crowd = debris.live.length; let crush = 0, gl = 0, fl = 0; const near = new Set();
  for (const e of ev) {
    if (e.kind === 0) { B.wipe(e.i); near.add(e.i); crush++; if (crush < 26) { debris.burst(e, crowd); dust.floor(e.x, e.y, e.z, e.vx, e.vy, e.vz, DC[e.type], crush < 8 ? .8 : .15); if (e.y < 34 && Math.random() < .55) dust.ground(e.x, e.z, clamp(cells0 / 600, .3, 1.3), DC[e.type]); } if (e.type === 1) gl++; }
    else if (e.kind === 1) { dust.puff(e.x, e.y - 1.8, e.z, 1.5, DC[e.type]); B.note(e.i); if (Math.random() < .5) snd.creak(.7); }
    else if (e.kind === 2) { dust.blast(e.x, e.y, e.z, e.power); fl++; const d = camera.position.distanceTo(v.set(e.x, e.y, e.z)); snd.boom(clamp(1.15 - d / 900, .35, 1) * (e.power ? 1 : .75), d / 1100); shake += clamp(90 / d, .15, .9) * (e.power ? 1 : .55); post.flash = Math.min(.5, post.flash + .12); }
    else if (e.kind === 5) { const o = e.o, x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2, w = (o.x1 - o.x0) / 2; for (let q = 0; q < 40; q++) { const a = Math.random() * 6.28, c = Math.cos(a), s = Math.sin(a), sp = 6 + Math.random() * 16; dust.add(x + c * w, Math.random() * o.h, z + s * w, c * sp, 2 + Math.random() * 5, s * sp, 7 + Math.random() * 6, 9, 8 + Math.random() * 8, DC[2 + (q % 2)], .6, { lift: .4, wait: Math.random() * 1.6 }); } for (let q = 0; q < 36; q++) debris.burst({ type: 3, x: x + (Math.random() - .5) * w * 2, y: Math.random() * o.h, z: z + (Math.random() - .5) * w * 2, vx: 0, vy: 0, vz: 0, power: .5 }, 900); snd.boom(.7); snd.crunch(1); shake += .5; }
    else if (e.kind === 3) { for (const i of e.cells) for (let d = 0; d < 6; d++) { const j = B.nb(i, d); if (j < 0 || !sim.type[j] || sim.body[j] !== sim.body[i]) { near.add(i); if (j >= 0 && sim.type[j]) B.refresh(j); } } for (const i of e.cells) { B.note(i); if (sim.type[i]) near.add(-1 - i); } }
  }
  for (const k of near) { if (k < 0) { const i = -1 - k; if (near.has(i)) B.refresh(i); } else { for (let d = 0; d < 6; d++) { const j = B.nb(k, d); if (j >= 0 && sim.type[j]) B.refresh(j); } } }
  if (crush || fl) calm = 0;
  if (crush) { snd.crunch(clamp(crush / 6, .25, 1)); shake += Math.min(.16, crush * .012); if (gl) snd.glass(clamp(gl / 5, .3, 1)); } ev.length = 0;
}
function pose() { for (let k = 1; k < sim.bodies.length; k++) { const b = sim.bodies[k]; if (!b) { alive[k] = 0; continue; } setBody(k, b); for (let r = 0; r < 3; r++) { const o = (r * 256 + k) * 4; for (let q = 0; q < 4; q++) cur[o + q] = bodyData[o + q]; } if (!alive[k]) { alive[k] = 1; for (let r = 0; r < 3; r++) { const o = (r * 256 + k) * 4; for (let q = 0; q < 4; q++) prev[o + q] = cur[o + q]; } } } }
function run(dt) {
  runT += dt; let sc = slow ? .22 : 1; if ((!slow || replay) && sim.nb && !sim.charges.length && calm > .7) { let mx = 0; for (const b of sim.bodies) if (b && !b.asleep) mx = Math.max(mx, Math.hypot(...b.v) + Math.hypot(...b.o) * b.rad); if (mx > .02 && mx < 9) sc = 1.9; } const sdt = Math.min(dt, .05) * sc; acc += sdt; let n = 0;
  while (acc >= 1 / 60 && n < 4) { prev.set(cur); sim.step(); events(); pose(); acc -= 1 / 60; n++; } if (n === 4) acc = 0; const a = clamp(acc * 60, 0, 1);
  for (let k = 1; k < sim.bodies.length; k++) if (alive[k]) for (let r = 0; r < 3; r++) { const o = (r * 256 + k) * 4; for (let q = 0; q < 4; q++) bodyData[o + q] = prev[o + q] + (cur[o + q] - prev[o + q]) * a; } uniforms.uBodies.value.needsUpdate = true;
  if (n) { B.noteAll(); if (sim.cityHot || city.was) { city.sink(); city.was = sim.cityHot; } if (sim.heapDirty) { sim.heapDirty = false; if (!(sim.tick & 1)) heap.update(); else sim.heapDirty = true; } } debris.step(sdt); dust.step(sdt, (x, z) => sim.heapAt(x, z), 1 + clamp((calm - 1.5) * .5, 0, 2.2)); shDirty = 2;
  follow(dt); calm += sdt; if (calm > 4) for (const b of sim.bodies) if (b && !b.asleep && Math.hypot(...b.v) < 1.2) { b.asleep = true; b.v.fill(0); b.o.fill(0); }
  const p = Math.min(1, sim.motion / 6e5), pw = Math.min(1, sim.power / 4e7); snd.levels(p * .55 + pw * .6, pw + (debris.hits || 0) * .02, 0); shake = Math.max(shake, Math.min(.75, pw * 1.1)); if (sim.time < 6 && debris.live.length < 1) snd.creak(.5);
  if (sim.still && !debris.live.length || sim.still && stillT > 2.5) { stillT += dt; if (stillT > 1.6 && mode === 'run') finish(); } else if (sim.still) stillT += dt; else stillT = 0; if (runT > 75 / sc && mode === 'run') finish(); return sdt;
}

// ---------- every frame ----------
let last = 0, px = 1, slowF = 0, fastF = 0, W = 0, H = 0; const maxPx = Math.min(devicePixelRatio || 1, 1.6);
function resize(force) { const w = innerWidth, h = innerHeight; if (!force && w === W && h === H) return; W = w; H = h; renderer.setPixelRatio(px); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 56 : 42; camera.updateProjectionMatrix(); post.size(Math.max(2, Math.floor(w * px)), Math.max(2, Math.floor(h * px))); }
function tick(now) { requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (window.__hold) return; frameStep(Math.min(raw, .1)); 
  // keep it smooth: fewer pixels when the computer is busy
  if (raw < .2) { if (raw > .029) slowF++; else slowF = Math.max(0, slowF - .5); if (raw < .0185) fastF++; else fastF = 0; if (slowF > 24) { slowF = 0; fastF = 0; if (px > .62) { px = Math.max(.6, px * .85); resize(true); } else post.ao = false; } if (fastF > 420 && px < maxPx && mode !== 'run') { fastF = 0; px = Math.min(maxPx, px * 1.12); resize(true); } } }
export function frameStep(dt, draw = true) {
  time += dt; uniforms.uTime.value = time; idle += dt; resize(); if (!ready) return; uniforms.uXray.value += (xr - uniforms.uXray.value) * Math.min(1, dt * 8);
  if (holding) { holdT += dt; if (holdT > .28) { rate += dt * Math.min(26, 5 + (holdT - .28) * 9); while (rate >= 1) { rate--; if (!growOne(holding)) { rate = 0; holdT = .28; if (holding > 0 && foot && foot.y >= NY - 1) release(); break; } } } }
  let landed = false; for (let k = 0; k < pend.length;) { if (pend[k].t <= time) { const { i } = pend[k]; if (sim.type[i]) for (let d = 0; d < 6; d++) { const j = B.nb(i, d); if (j >= 0 && sim.type[j]) B.refresh(j); } pend[k] = pend[pend.length - 1]; pend.pop(); landed = true; } else k++; } if (landed || pend.length) shadow();
  for (let k = sounds.length - 1; k >= 0; k--) if (sounds[k].t <= time) { const s = sounds[k]; snd.place(s.y); if (s.y < 1 || Math.random() < .2) dust.puff(cx(ix(s.i)), s.y * CH + .5, cz(iz(s.i)), 1.6); sounds.splice(k, 1); }
  let sdt = dt; if (mode === 'run' || mode === 'done') sdt = run(dt); else { dust.step(dt, () => 0); snd.levels(0, 0, crane.moving); }
  let hy; const u = (time - hookT) / uniforms.uDrop.value, by = (iy(hookI) + 1) * CH + 3.6; if (u < 1.15) hy = by + (u < 0 ? 14 : u < 1 ? (1 - u) * (1 - u) * 14 : 0); else hy = Math.max(topH() + 10, 16); crane.update(dt, topH(), hy); if (crane.moving > .02) shadow(); city.tick(dt, mode === 'run' || mode === 'bomb');
  if (mode === 'bomb') marks.blink(time); moveCam(dt); city.clearView(camera, cam.t, dt); post.flash *= Math.exp(-dt * 14); drawHint(dt);
  const g = $('grow'); if (mode === 'build' && foot && (!drag || holding) && ready) { v.set(foot.x, (foot.y + 1) * CH + 4, foot.z).project(camera); if (v.z < 1) { g.style.display = 'flex'; $('cnt').textContent = foot.y + 1; const h = 176, x = clamp((v.x * .5 + .5) * W, 60, W - 60), y = clamp((-v.y * .5 + .5) * H, h + 80, H - 130); g.style.transform = `translate(${x.toFixed(1)}px,${(y - h).toFixed(1)}px) translateX(-50%)`; } else g.style.display = 'none'; } else g.style.display = 'none';
  B.flush(); dust.upload(camera); skyM.position.copy(camera.position); if (!draw) return; render();
}
let thT = -1, thV = 0; const topH = () => { if (time !== thT) { thT = time; if (mode === 'build') thV = topY(); } return thV; };
function render() { if (shDirty > 0) { shDirty--; fitSun(); renderer.shadowMap.needsUpdate = true; } post.render(scene, camera, time); }

// ---------- start ----------
function shot(size, setup) { const c = document.createElement('canvas'); c.width = c.height = size; const s = [camera.aspect, camera.fov]; renderer.setPixelRatio(1); renderer.setSize(size * 2, size * 2, false); post.size(size * 2, size * 2); camera.aspect = 1; camera.fov = 26; camera.updateProjectionMatrix(); setup(); camera.updateMatrixWorld(); B.flush(); skyM.position.copy(camera.position); shDirty = 1; render(); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, size, size); camera.aspect = s[0]; camera.fov = s[1]; return c; }
const breathe = () => new Promise(r => setTimeout(r));
async function main() {
  const tex = await loadTextures(p => say(p * .6)); skyM = sky(); scene.add(skyM);
  sunL = new THREE.DirectionalLight(SUN.color, 1.0); sunL.castShadow = true; sunL.shadow.mapSize.set(4096, 4096); sunL.shadow.bias = -.0003; sunL.shadow.radius = 1.6; scene.add(sunL, sunL.target); scene.fog = new THREE.FogExp2(new THREE.Color(.50, .68, .94), .00021);
  city = buildCity(scene, tex, sim); say(.68); await breathe();
  // photograph the city once, so that glass can mirror it
  { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(1, 5000, rt); cc.position.set(0, 46, 0); scene.add(cc); const pm = new THREE.PMREMGenerator(renderer); const amb = new THREE.HemisphereLight('#a9c4e8', '#8d8577', 2.4); scene.add(amb); renderer.shadowMap.needsUpdate = true; skyM.position.set(0, 46, 0); cc.update(renderer, scene); scene.remove(amb, cc); scene.environment = pm.fromCubemap(rt.texture).texture; scene.environmentIntensity = .95; }
  say(.76); await breathe();
  B = new Buildings(scene, sim); dust = new Dust(tex.puff, SUN); debris = new Debris(scene, sim); heap = new Heap(scene, sim); crane = new Crane(scene); post = new Post(renderer, dust); marks = new Marks();
  { const g = new THREE.BoxGeometry(CS + .12, CH + .12, CS + .12); ghost = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: .34, depthWrite: false, fog: false }), 1600); ghost.count = 0; ghost.frustumCulled = false; ghost.renderOrder = 5; const e = new Maker(), a = CS / 2 + .06, b = CH / 2 + .06; for (const x of [-a, a]) for (const z of [-a, a]) e.box(x, 0, z, .14, CH + .2, .14, '#fff', 0); for (const y of [-b, b]) for (const s of [-a, a]) e.box(0, y, s, CS, .14, .14, '#fff', 0).box(s, y, 0, .14, .14, CS, '#fff', 0); ghostE = new THREE.InstancedMesh(e.geo(), new THREE.MeshBasicMaterial({ fog: false }), 1600); ghostE.count = 0; ghostE.frustumCulled = false; scene.add(ghost, ghostE); }
  { const p = [], w = NX * CS / 2; for (let i = 0; i <= NX; i++) { const a = -w + i * CS; p.push(a, .1, -w, a, .1, w, -w, .1, a, w, .1, a); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff6da', transparent: true, opacity: .42, fog: false })); scene.add(grid); }
  // pictures for the buttons are photos of the real blocks
  const keep = [city.group, crane.root, grid], hide = on => keep.forEach(o => o.visible = !on); const bg = new THREE.Color('#a8c8dc'); hide(true); skyM.visible = false; scene.background = bg;
  for (let t = 1; t <= 7; t++) { const i = idx(8, 0, 8), up = idx(8, 1, 8); sim.put(i, t); B.place(i, -99); if (t !== 7) { sim.put(up, t); B.place(up, -99); } touchCells(); B.refresh(i); if (t !== 7) B.refresh(up); thumbs[t] = shot(128, () => { const y = t === 7 ? 2.9 : 3.9; camera.position.set(3 + 15, y + 9.5, 3 + 22); camera.lookAt(3, y, 3); }); wipeAll(); say(.78 + t * .015); await breathe(); }
  for (const [k, q] of [['s', 0], ['b', 1]]) { const m = new THREE.Mesh(marks.solo[q].geo(), surfaceMaterial({})), l = new THREE.Mesh((q ? marks.ledB : marks.led).geo(), m.material); scene.add(m, l); thumbs[k] = shot(128, () => { const s = q ? 9.5 : 8; camera.position.set(s * .5, s * .35, s); camera.lookAt(0, 0, q ? .9 : .3); }); scene.remove(m, l); }
  hide(false); skyM.visible = true; scene.background = null; const gd = $('gal').firstElementChild;
  let k = 0; for (const f of PRESETS) { wipeAll(); f((x, y, z, t) => { if (x >= 0 && z >= 0 && x < NX && z < NZ && y >= 0 && y < NY) sim.put(idx(x, y, z), t); }); const types = sim.type.slice(); restore(types); const h = topY(); thumbs['p' + k] = shot(220, () => { const d = Math.max(150, h * 2.75); grid.visible = false; crane.root.visible = false; camera.position.set(d * .52, h * .42 + d * .30, d * .80); camera.lookAt(0, h * .45, 0); }); const b = document.createElement('button'); b.setAttribute('aria-label', 'Building ' + (k + 1)); b.append(thumbs['p' + k]); b.onclick = () => { snd.start(); $('gal').classList.remove('s'); const l = []; for (let i = 0; i < N; i++) if (sim.type[i]) l.push([i, sim.type[i], 0]); wipeAll(); const list = []; for (let i = 0; i < N; i++) if (types[i]) list.push(i); const max = iy(list[list.length - 1]); undo.push(l.concat(list.map(i => [i, 0, types[i]]))); for (const i of list) { sim.put(i, types[i]); const b = time + .1 + iy(i) / Math.max(12, max) * 1.5; B.place(i, b); } for (const i of list) B.refresh(i); touchCells(); for (let y = 0; y <= max; y += Math.max(1, max / 24 | 0)) sounds.push({ t: time + .1 + y / Math.max(12, max) * 1.5 + .4, y, i: list[0] }); pend.push({ i: list[list.length - 1], t: time + 2.2 }); frame(topY()); hint = 2; save(); shadow(); }; gd.append(b); k++; say(.89 + k * .016); await breathe(); }
  wipeAll(); grid.visible = true; crane.root.visible = true; const old = load(); if (old) { restore(old); hint = 2; } px = Math.min(maxPx, 1.25); resize(true); setMode('build'); frame(topY()); Object.assign(cam, { yaw: 1.5, pitch: .5, dist: goal.dist * 1.5 }); cam.t.copy(goal.t); ready = true; frameStep(.016); say(1); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 650); requestAnimationFrame(t => { last = t; tick(t); });
}
addEventListener('keydown', e => { if (!ready) return; if (e.key === 'ArrowLeft') spin = -1; else if (e.key === 'ArrowRight') spin = 1; else if (mode === 'build' && e.key >= '1' && e.key <= '7') { tool = +e.key; tray(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); if (mode === 'build') $('undo').click(); } else if (e.key === 'Escape') $('gal').classList.remove('s'); }); addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) spin = 0; }); addEventListener('blur', () => { spin = 0; release(); });
window.__game = { sim, frameStep, cam, goal, camera, get B() { return B; }, get dust() { return dust; }, get debris() { return debris; }, get post() { return post; }, get mode() { return mode; }, restore, setMode, fire: () => boomNow(), setCharges: c => { charges = c; snap = { types: sim.type.slice(), charges: c.map(q => ({ ...q })) }; marks.sync(); }, wand, frame, idx, renderer, set time(t) { time = t; }, setX, resizeTo: q => { px = q; resize(true); } };
main().catch(e => { console.error(e); $('msg').textContent = 'Something went wrong. Please reload the page.'; });
