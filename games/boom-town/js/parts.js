// ---------------------------------------------------------------
// The shapes of the building parts: walls, windows, roofs, rubble.
// Everything is made from simple boxes, in metres.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { L } from './materials.js';
const col = h => new THREE.Color(h);

export class Maker {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.s = []; this.seed = [0, 0, .8, 0]; }
  tri(a, b, c, color, mat, n) {
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l); }
    const k = color.isColor ? color : col(color);
    for (const q of [a, b, c]) { this.p.push(...q); this.n.push(...n); this.c.push(k.r, k.g, k.b); this.m.push(mat); this.s.push(...this.seed); }
    return this;
  }
  quad(a, b, c, d, color, mat) { return this.tri(a, b, c, color, mat).tri(a, c, d, color, mat); }
  // box from centre and size; skip = sides that nobody can see
  box(x, y, z, w, h, d, color, mat, skip = '', rot = null) {
    const X = w / 2, Y = h / 2, Z = d / 2, v = [[-X, -Y, -Z], [X, -Y, -Z], [X, Y, -Z], [-X, Y, -Z], [-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]];
    if (rot) { const e = new THREE.Euler(...rot), q = new THREE.Vector3(); for (const a of v) { q.set(...a).applyEuler(e); a[0] = q.x; a[1] = q.y; a[2] = q.z; } }
    for (const a of v) { a[0] += x; a[1] += y; a[2] += z; }
    const F = { f: [4, 5, 6, 7], b: [1, 0, 3, 2], r: [5, 1, 2, 6], l: [0, 4, 7, 3], t: [7, 6, 2, 3], u: [0, 1, 5, 4] };
    for (const k in F) if (!skip.includes(k)) { const [a, b, c, e] = F[k]; this.quad(v[a], v[b], v[c], v[e], color, mat); }
    return this;
  }
  cyl(x, y, z, r0, r1, h, seg, color, mat, cap = true, axis = 'y') {
    const P = (a, r, t) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return axis === 'y' ? [x + c, y + t, z + s] : axis === 'x' ? [x + t, y + c, z + s] : [x + s, y + c, z + t]; };
    for (let i = 0; i < seg; i++) { const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319; this.quad(P(b, r0, -h / 2), P(a, r0, -h / 2), P(a, r1, h / 2), P(b, r1, h / 2), color, mat); if (cap) { this.tri(P(a, r1, h / 2), P(0, 0, h / 2), P(b, r1, h / 2), color, mat); this.tri(P(b, r0, -h / 2), P(0, 0, -h / 2), P(a, r0, -h / 2), color, mat); } }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(); const f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aMat', this.m, 1); f('aSeed', this.s, 4); return g;
  }
}
const M = () => new Maker(), { CONCRETE: CO, BRICK: BR, PLASTER: PL, METAL: ME, GLASS: GL, TILES: TI, LAMP: LA } = L;
const H = 3.6, h2 = 1.8;

// ---- outside walls. x: -3..3, y: -1.8..1.8, outside is +z ----
function glassWall(ground) {
  const m = M(), al = '#8d979d', dark = '#20262b', gl = '#5f8da3';
  const y0 = ground ? -h2 : -h2 + .62;
  m.quad([-3, y0, -.1], [3, y0, -.1], [3, h2, -.1], [-3, h2, -.1], ground ? '#a9c2c8' : gl, GL);
  if (!ground) m.box(0, -h2 + .31, -.06, 6, .62, .1, '#3b4a52', ME, 'bu').box(0, -h2 + .62, .02, 6, .07, .12, al, ME, 'blr').box(0, -h2 + .02, .02, 6, .07, .12, al, ME, 'blr');
  for (let i = 0; i < (ground ? 3 : 5); i++) { const x = -3 + i * (ground ? 3 : 1.5); m.box(x, 0, .05, ground ? .16 : .07, H, .3, i % 4 && !ground ? al : dark, ME, 'btu'); }
  if (ground) { m.box(0, h2 - .3, .1, 6, .6, .3, dark, ME, 'b').box(0, h2 - .72, .9, 6, .1, 1.7, al, ME, 'b').box(0, -h2 + .06, 0, 6, .12, .3, dark, ME, 'bu'); m.box(-1.5, -.55, .0, 1.5, 2.5, .1, dark, ME, 'b').quad([-2.15, -1.7, .06], [-.85, -1.7, .06], [-.85, .6, .06], [-2.15, .6, .06], '#a9c2c8', GL); m.box(-1.5, -.5, .12, .05, .9, .06, '#d8dcdd', ME); for (const x of [-1.5, 1.5]) m.box(x, h2 - .78, .9, .8, .02, .2, '#fff0d0', LA, 'tb'); }
  return m;
}
function flatsWall(ground) {
  const m = M(), w = '#e9e4da', w2 = '#b9a78f', fr = '#33363a';
  // wall around a wide window with a balcony
  m.box(-2.55, 0, -.1, .9, H, .3, w, PL, 'btu').box(2.75, 0, -.1, .5, H, .3, w, PL, 'btu').box(.2, h2 - .3, -.1, 4.6, .6, .3, w, PL, 'blr');
  if (ground) { m.box(.2, -h2 + .45, -.1, 4.6, .9, .3, '#7d776e', CO, 'blru'); }
  else m.box(.2, -h2 + .15, -.1, 4.6, .3, .3, w, PL, 'blru');
  const b = ground ? -h2 + .9 : -h2 + .3, t = h2 - .6; m.quad([-2.1, b, -.16], [2.5, b, -.16], [2.5, t, -.16], [-2.1, t, -.16], '#9db4b8', GL);
  for (const x of [-2.07, -.55, .98, 2.47]) m.box(x, (b + t) / 2, -.1, .08, t - b, .12, fr, ME, 'btu'); m.box(.2, t - .04, -.1, 4.6, .08, .12, fr, ME, 'blr').box(.2, b + .04, -.1, 4.6, .08, .12, fr, ME, 'blr');
  if (!ground) {
    m.box(.2, -h2 + .11, .75, 4.9, .22, 1.5, '#cfcac0', CO, 'b'); m.box(-2.2, -h2 + .75, .72, .1, 1.1, 1.4, w2, PL, 'b');
    m.quad([-2.2, -h2 + .22, 1.46], [2.6, -h2 + .22, 1.46], [2.6, -h2 + 1.15, 1.46], [-2.2, -h2 + 1.15, 1.46], '#8ba5aa', L.PLAIN).quad([2.6, -h2 + .22, 1.45], [2.6, -h2 + .22, 0], [2.6, -h2 + 1.15, 0], [2.6, -h2 + 1.15, 1.45], '#8ba5aa', L.PLAIN);
    m.box(.2, -h2 + 1.18, 1.46, 4.9, .06, .08, fr, ME).box(2.6, -h2 + 1.18, .75, .06, .06, 1.45, fr, ME); for (const x of [-2.2, -.6, 1, 2.6]) m.box(x, -h2 + .7, 1.46, .05, .95, .05, fr, ME, 'tu');
  }
  return m;
}
function brickWall(ground) {
  const m = M(), b = '#e6d8cf', s = '#d9d2c4', fr = '#2c3a35';
  const W = 1.3, y0 = ground ? -1.0 : -.95, y1 = ground ? 1.15 : 1.05, xs = [-1.5, 1.5];
  m.box(0, (y1 + h2) / 2, 0, 6, h2 - y1, .3, b, BR, 'blr').box(0, (y0 - h2) / 2, 0, 6, y0 + h2, .3, b, BR, 'blru');
  for (const [x, w] of [[-2.575, .85], [0, 1.7], [2.575, .85]]) m.box(x, (y0 + y1) / 2, 0, w, y1 - y0, .3, b, BR, 'btu');
  for (const x of xs) {
    m.quad([x - W / 2, y0, -.06], [x + W / 2, y0, -.06], [x + W / 2, y1, -.06], [x - W / 2, y1, -.06], '#a5b8b8', GL);
    m.box(x, y0 - .07, .16, W + .3, .14, .22, s, PL, 'b').box(x, y1 + .13, .1, W + .36, .27, .16, s, PL, 'b');
    m.box(x, (y0 + y1) / 2, -.01, .07, y1 - y0, .09, fr, ME, 'btu').box(x, y0 + (y1 - y0) * .55, -.01, W, .07, .09, fr, ME, 'blr');
    for (const e of [-1, 1]) m.box(x + e * (W / 2 - .04), (y0 + y1) / 2, -.01, .08, y1 - y0, .09, fr, ME, 'btu'); m.box(x, y1 - .04, -.01, W, .08, .09, fr, ME, 'blr').box(x, y0 + .04, -.01, W, .08, .09, fr, ME, 'blr');
  }
  m.box(0, h2 - .1, .18, 6, .2, .1, s, PL, 'blr'); if (ground) m.box(0, -h2 + .25, .06, 6, .5, .32, '#8e8a82', CO, 'blru');
  return m;
}
function steelWall() {        // open frame: cross braces, rail and beam on the outside
  const m = M(), r = '#b3402a', y = '#d9a21b';
  const br = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); m.box((x0 + x1) / 2, (y0 + y1) / 2, .02, l, .16, .1, r, ME, '', [0, 0, a]); };
  br(-2.8, -1.6, 2.8, 1.5); br(-2.8, 1.5, 2.8, -1.6);
  m.box(0, -h2 + .12, .06, 6, .34, .1, r, ME, 'lr').box(0, -h2 + 1.15, .1, 6, .05, .05, y, ME, 'lr').box(0, -h2 + .7, .1, 6, .04, .04, y, ME, 'lr'); for (const x of [-2, 0, 2]) m.box(x, -h2 + .72, .1, .05, .9, .05, y, ME, 'tu');
  return m;
}
function coreWall(ground) {
  const m = M(), c = '#d8d5cf'; m.box(0, 0, -.05, 6, H, .3, c, CO, 'btulr');
  for (let i = 0; i < 4; i++) m.box(-2.25 + i * 1.5, 0, .17, .55, H, .18, '#e4e1da', CO, 'btu'); m.box(0, h2 - .07, .18, 6, .14, .22, '#a5a19a', CO, 'blr');
  if (ground) { m.box(0, -.6, .2, 1.3, 2.4, .2, '#4b545a', ME, 'b').box(.45, -.6, .32, .06, .3, .06, '#ddd', ME); m.box(0, .8, .32, .3, .12, .1, '#fff0d0', LA, 'b'); }
  return m;
}
function pillarWall() {
  const m = M(); m.box(0, -h2 + .55, -.12, 6, .9, .16, '#c9c5bd', CO, 'lr').box(0, h2 - .12, -.05, 6, .24, .3, '#bdb9b0', CO, 'lr'); m.box(0, -h2 + .55, -.02, 6, .12, .05, '#e0b21c', PL, 'blr'); return m;
}
function houseWall(ground) {
  const m = M(), w = '#ece3cf', t = '#5b3a24', s = '#4d6b73';
  const y0 = -.75, y1 = .85; m.box(0, (y1 + h2) / 2, 0, 6, h2 - y1, .26, w, PL, 'blr').box(0, (y0 - h2) / 2, 0, 6, y0 + h2, .26, w, PL, 'blru');
  const holes = ground ? [[-1.55, .75], [1.6, 1.1]] : [[-1.6, 1.1], [1.6, 1.1]]; let x = -3;
  for (const [c, w_] of holes) { m.box((x + c - w_ / 2) / 2, .05, 0, c - w_ / 2 - x, y1 - y0, .26, w, PL, 'btu'); x = c + w_ / 2; } m.box((x + 3) / 2, .05, 0, 3 - x, y1 - y0, .26, w, PL, 'btu');
  for (const [c, w_] of holes) {
    m.quad([c - w_ / 2, y0, -.05], [c + w_ / 2, y0, -.05], [c + w_ / 2, y1, -.05], [c - w_ / 2, y1, -.05], '#b5c4c0', GL);
    m.box(c, y0 - .05, .14, w_ + .2, .1, .2, '#ddd6c6', PL, 'b').box(c, .05, 0, .06, y1 - y0, .1, '#eee', ME, 'btu').box(c, .1, 0, w_, .06, .1, '#eee', ME, 'blr');
    for (const e of [-1, 1]) m.box(c + e * (w_ / 2 + .3), .05, .16, .5, y1 - y0 + .06, .06, s, ME, 'b');
  }
  if (ground) { m.box(0, -h2 + .2, .05, 6, .4, .3, '#8e8a82', CO, 'blru').box(0, -.68, .14, 1.0, 2.24, .08, t, PL, 'b').box(0, .5, .5, 1.6, .1, .9, '#7a3524', TI, 'b').box(.35, -.7, .2, .07, .07, .07, '#d9b84a', ME); m.box(0, -h2 + .1, .5, 1.5, .2, .8, '#aaa59a', CO, 'b'); }
  return m;
}
export const WALLS = [null, glassWall, flatsWall, brickWall, steelWall, coreWall, pillarWall, houseWall];

// ---- whole-room shapes: for open blocks where you can see inside ----
function steelFrame() {
  const m = M(), r = '#b3402a';
  for (const x of [-2.82, 2.82]) for (const z of [-2.82, 2.82]) { m.box(x, 0, z, .34, H, .06, r, ME, 'tu').box(x, 0, z + .14, .34, H, .06, r, ME, 'tu').box(x, 0, z - .14, .34, H, .06, r, ME, 'tu').box(x, 0, z, .08, H, .3, r, ME, 'tu'); }
  m.box(0, -h2 + .12, 0, 5.96, .16, 5.96, '#a9a59d', CO); for (const z of [-2.8, 0, 2.8]) m.box(0, h2 - .2, z, 5.9, .3, .16, r, ME, 'lr'); for (const x of [-2.8, 2.8]) m.box(x, h2 - .2, 0, .16, .3, 5.9, r, ME, 'fb');
  m.box(1.4, -1.35, -1.2, 1.2, .6, .9, '#8a6a42', PL, 'u').box(-1.6, -1.42, 1.3, .9, .5, 1.4, '#7c7f80', CO, 'u'); return m;
}
function pillarRoom() {
  const m = M(), c = '#c4c0b8'; m.box(0, -h2 + .12, 0, 6, .24, 6, '#9d9a93', CO).box(0, h2 - .1, 0, 6, .2, 6, '#b5b1a9', CO, 't');
  for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) { m.cyl(x, 0, z, .3, .3, H - .4, 10, c, CO, false); m.box(x, -h2 + .75, z, .64, .3, .64, '#e0b21c', PL, 'tu'); }
  m.box(0, h2 - .26, 0, .25, .08, 2.4, '#fff2d8', LA); return m;
}
// the inside of a normal room, seen when a wall is torn off
function room() {
  const m = M(), p = '#b9ae9c', q = '#8fa0a5', A = 2.9, B = 1.62;
  const face = (a, b, c, d, k, t) => m.quad(a, b, c, d, k, t);
  face([-A, -B, A], [A, -B, A], [A, -B, -A], [-A, -B, -A], '#8d8579', CO); face([-A, B, -A], [A, B, -A], [A, B, A], [-A, B, A], '#c9c6be', CO);
  face([-A, -B, -A], [A, -B, -A], [A, B, -A], [-A, B, -A], p, PL); face([A, -B, A], [-A, -B, A], [-A, B, A], [A, B, A], p, PL); face([-A, -B, A], [-A, -B, -A], [-A, B, -A], [-A, B, A], q, PL); face([A, -B, -A], [A, -B, A], [A, B, A], [A, B, -A], q, PL);
  m.box(-1.2, -1.2, .8, 1.8, .8, .9, '#5a4636', PL, 'u').box(1.5, -.9, -1.4, .7, 1.4, 1.6, '#93a0a4', ME, 'u'); return m;
}
export const ROOMS = { solid: room, 4: steelFrame, 6: pillarRoom };

// ---- broken edges ----
function jag(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
export function tornEdge() {
  const m = M(), r = jag(77), c = '#a9a59d', k = '#6d3b22';
  for (const y of [-h2 + .1, h2 - .1]) for (let i = 0; i < 9; i++) { const x = -3 + (i + .5) * 6 / 9, d = .15 + r() * .75; m.box(x, y, -.2 + d / 2 - .1, 6 / 9, .2 + r() * .05, d + .2, c, CO, 'b'); if (r() > .3) { const l = .5 + r() * 1.1; m.box(x + r() * .2, y - .1 * l * r(), d + l / 2 - .3, .035, .035, l, k, ME, '', [.25 + r() * .7, r() - .5, 0]); } }
  for (const x of [-2.75, 2.75]) m.box(x, 0, -.1, .45, H, .45, '#b9b5ac', CO, 'btu');
  m.box(-2.1, .7, -.12, .9, 2.1, .14, '#c9bfae', PL, '', [0, 0, .12]).box(1.7, -1.35, -.1, 1.4, .8, .14, '#c9bfae', PL, '', [0, 0, -.1]);
  return m;
}
export function brokenSlab() {     // top or bottom of a torn-off part (faces up)
  const m = M(), r = jag(991), k = '#6d3b22';
  m.box(0, h2 - .1, 0, 6, .2, 6, '#aaa69e', CO, 'u');
  for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) { const h = .3 + r() * .9; m.box(x, h2 + h / 2, z, .5, h, .5, '#b9b5ac', CO, 'u', [r() * .1, r(), r() * .1]); for (let i = 0; i < 4; i++) { const l = .8 + r(); m.box(x + (i & 1 ? .15 : -.15), h2 + h + l / 2 - .2, z + (i & 2 ? .15 : -.15), .04, l, .04, k, ME, 'u', [(r() - .5) * .9, 0, (r() - .5) * .9]); } }
  for (let i = 0; i < 7; i++) { const s = .3 + r() * .7; m.box((r() - .5) * 5, h2 + s * .2, (r() - .5) * 5, s, s * .5, s * .8, i % 3 ? '#a39f97' : '#a08a78', CO, 'u', [r(), r() * 3, r()]); }
  return m;
}

// ---- roofs ----
export function flatRoof(t) {
  const m = M(); const c = { 1: '#8b8d8c', 2: '#a5a098', 3: '#77736d', 5: '#9b978f', 6: '#a5a29a', 4: '#a9a59d' }[t];
  m.box(0, h2 + .06, 0, 6, .12, 6, c, CO, 'u'); return m;
}
export function parapet(t) {
  const m = M(), k = { 1: ['#7d888e', ME], 2: ['#e9e4da', PL], 3: ['#e6d8cf', BR], 4: ['#d9a21b', ME], 5: ['#d8d5cf', CO], 6: ['#c9c5bd', CO] }[t];
  if (t === 4) { m.box(0, h2 + 1.1, -.05, 6, .06, .06, ...k, 'lr').box(0, h2 + .6, -.05, 6, .05, .05, ...k, 'lr'); for (const x of [-2.9, -1, 1, 2.9]) m.box(x, h2 + .55, -.05, .06, 1.1, .06, ...k, 'u'); return m; }
  m.box(0, h2 + .45, -.02, 6, .9, .28, ...k, 'ulr').box(0, h2 + .93, -.02, 6, .1, .42, '#b9b6ae', CO, 'lr'); return m;
}
export const PROPS = [
  () => { const m = M(); m.box(0, h2 + .75, 0, 2.6, 1.3, 1.8, '#b9bdbd', ME, 'u').box(0, h2 + 1.44, 0, 2.7, .08, 1.9, '#8f9696', ME); m.cyl(-.6, h2 + 1.55, 0, .5, .5, .16, 12, '#3a3f42', ME).cyl(.6, h2 + 1.55, 0, .5, .5, .16, 12, '#3a3f42', ME); m.box(1.7, h2 + .4, .4, 1.2, .35, .35, '#c5c9c9', ME); return m; },
  () => { const m = M(); for (const x of [-.8, .8]) for (const z of [-.8, .8]) m.box(x, h2 + .7, z, .12, 1.4, .12, '#4c4238', ME, 'u'); m.cyl(0, h2 + 2.5, 0, 1.25, 1.2, 2.3, 14, '#8a6a4a', PL).cyl(0, h2 + 3.95, 0, 1.4, .05, .7, 14, '#4a4e50', ME); return m; },
  () => { const m = M(); m.box(0, h2 + 1.2, 0, 2.6, 2.3, 2.8, '#c9c4ba', CO, 'u').box(0, h2 + 1, 1.42, .9, 1.9, .06, '#556066', ME, 'b').box(0, h2 + 2.4, 0, 2.9, .14, 3.1, '#8b8d8c', ME); return m; },
  () => { const m = M(); for (let i = 0; i < 3; i++) for (const x of [-1.2, 1.2]) m.box(x, h2 + .65, -1.8 + i * 1.8, 2.1, .06, 1.3, '#16263f', L.PLAIN, '', [.45, 0, 0]).box(x, h2 + .35, -1.5 + i * 1.8, .06, .6, .06, '#999', ME); return m; },
];
export function mastTop() { const m = M(); m.cyl(0, h2 + 1, 0, .9, .7, 2, 10, '#9aa2a6', ME).cyl(0, h2 + 7, 0, .3, .2, 10, 8, '#d7dbdc', ME).cyl(0, h2 + 16, 0, .12, .04, 9, 6, '#c23b2a', ME).box(0, h2 + 20.6, 0, .35, .35, .35, '#ff3020', LA); return m; }
export function gable() {            // pitched roof, the ridge runs along x
  const m = M(), o = .5, y0 = h2 - .05, y1 = h2 + 2.7, a = 3 + o, k = '#d9b7a6';
  m.quad([-3, y0 - .3, a], [3, y0 - .3, a], [3, y1, 0], [-3, y1, 0], k, TI).quad([3, y0 - .3, -a], [-3, y0 - .3, -a], [-3, y1, 0], [3, y1, 0], k, TI);
  m.quad([-3, y0 - .5, a - .1], [-3, y1 - .2, 0], [3, y1 - .2, 0], [3, y0 - .5, a - .1], '#6a5444', PL).quad([3, y0 - .5, -a + .1], [3, y1 - .2, 0], [-3, y1 - .2, 0], [-3, y0 - .5, -a + .1], '#6a5444', PL);
  m.box(0, y0 - .35, a - .02, 6, .22, .08, '#f0ebdf', PL, 'lr').box(0, y0 - .35, -a + .02, 6, .22, .08, '#f0ebdf', PL, 'lr').box(0, y1 + .04, 0, 6, .14, .34, '#8d4a34', TI, 'lr');
  for (const s of [-1, 1]) { const x = s * 2.98, p = [[x, h2 - .1, 3], [x, h2 - .1, -3], [x, y1 - .15, 0]]; if (s > 0) m.tri(p[0], p[1], p[2], '#ece3cf', PL); else m.tri(p[1], p[0], p[2], '#ece3cf', PL); m.box(s * 3.02, (y0 + y1) / 2 - .15, a / 2, .08, .24, Math.hypot(a, y1 - y0 + .3), '#f0ebdf', PL, '', [Math.atan2(y1 - y0 + .3, a), 0, 0]).box(s * 3.02, (y0 + y1) / 2 - .15, -a / 2, .08, .24, Math.hypot(a, y1 - y0 + .3), '#f0ebdf', PL, '', [-Math.atan2(y1 - y0 + .3, a), 0, 0]); }
  m.box(1.4, h2 + 2.3, -1.1, .8, 2, .8, '#e6d8cf', BR).box(1.4, h2 + 3.34, -1.1, .95, .12, .95, '#8e8a82', CO).cyl(1.4, h2 + 3.6, -1.1, .18, .15, .45, 8, '#a5533b', TI); return m;
}

// ---- loose rubble pieces, size about 1 ----
function shard(seed, sx, sy, sz, c, mat) {
  const r = jag(seed), g = new THREE.IcosahedronGeometry(.62, 0), p = g.attributes.position, m = M(), key = {};
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); const s = key[k] || (key[k] = .65 + r() * .7); p.setXYZ(i, p.getX(i) * s * sx, Math.max(-.42, Math.min(.42, p.getY(i) * s)) * sy, p.getZ(i) * s * sz); }
  for (let i = 0; i < p.count; i += 3) m.tri(...[0, 1, 2].map(k => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), c, mat); return m;
}
export const DEBRIS = [
  () => shard(11, 1, 1, 1, '#ffffff', CO), () => shard(29, 1.2, .8, .9, '#ffffff', CO),
  () => { const m = M(), r = jag(5); m.quad([-.5, .06, .42], [.5, .06, .35], [.44, .06, -.5], [-.36, .06, -.46], '#ffffff', CO).quad([-.36, -.06, -.46], [.44, -.06, -.5], [.5, -.06, .35], [-.5, -.06, .42], '#ffffff', CO); const e = [[-.5, .42], [.5, .35], [.44, -.5], [-.36, -.46]]; for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; m.quad([a[0], -.06, a[1]], [b[0], -.06, b[1]], [b[0], .06, b[1]], [a[0], .06, a[1]], '#d5d0c8', CO); } for (let i = 0; i < 5; i++) m.box(.62, 0, -.36 + i * .17, .4, .012, .012, '#6d3b22', ME, 'l', [0, (r() - .5) * .8, (r() - .5) * .9]); return m; },
  () => { const m = M(); m.box(0, 0, 0, 1, .2, .2, '#ffffff', CO, '', [.1, 0, .03]); for (const s of [-1, 1]) for (const y of [-.06, .06]) for (const z of [-.06, .06]) m.box(s * .6, y * 1.4, z * 1.5, .28, .014, .014, '#6d3b22', ME, '', [0, y * 6, z * 6 * s]); return m; },
  () => M().box(0, .09, 0, 1, .025, .2, '#ffffff', ME).box(0, -.09, 0, 1, .025, .2, '#ffffff', ME).box(0, 0, 0, 1, .16, .025, '#ffffff', ME),
  () => shard(47, 1.1, .7, .7, '#ffffff', BR),
];
