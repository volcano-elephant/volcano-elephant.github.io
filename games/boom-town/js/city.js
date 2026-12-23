// ---------------------------------------------------------------
// The world around the building site: sky, streets, houses, trees, cars.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { Maker } from './parts.js';
import { L, surfaceMaterial, depthMaterial, uniforms } from './materials.js';
import { HN, HS } from './sim.js';
export const SUN = { dir: new THREE.Vector3(.62, .66, .50).normalize(), color: new THREE.Color(5.2, 4.55, 3.7), sky: new THREE.Color(.52, .64, .85) };
let sd = 4242; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const pick = a => a[(R() * a.length) | 0];

const clampf = (v, m) => Math.max(-m, Math.min(m, v));
export function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN.dir }, uTime: uniforms.uTime },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`varying vec3 d; uniform vec3 sun; uniform float uTime;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} 
      float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
      void main(){ vec3 r=normalize(d); float y=max(r.y,0.); float c=max(dot(r,sun),0.); vec3 z=vec3(.115,.27,.62),ho=vec3(.58,.75,.96); vec3 s=mix(ho,z,1.-exp(-y*4.2)); s=mix(s,vec3(1.05,.90,.72),exp(-y*9.)*(.06+.5*pow(c,3.)));
        s+=vec3(1.,.82,.58)*(pow(c,900.)*70.+pow(c,60.)*.35+pow(c,8.)*.13);
        if(r.y>.015){ vec2 p=r.xz/(r.y+.10)*1.15+vec2(uTime*.0035,0.); float f=fb(p),f2=fb(p+sun.xz*.16); float k=smoothstep(.50,.74,f)*smoothstep(.015,.16,r.y); float l=clamp(.72+(f-f2)*3.6,0.,1.35); vec3 cl=mix(vec3(.50,.56,.66),vec3(1.75,1.62,1.46),l); cl+=pow(c,10.)*vec3(.7,.55,.35)*(1.-k*.6); s=mix(s,cl,k*.92); }
        if(r.y<.012) s=mix(s,vec3(.50,.68,.94),smoothstep(.012,-.004,r.y));
        gl_FragColor=vec4(s,1.); }` });
  const me = new THREE.Mesh(new THREE.IcosahedronGeometry(4500, 4), m); me.frustumCulled = false; me.renderOrder = -10; return me;
}

export function buildCity(scene, tex, sim) {
  const near = new THREE.Group(), out = {}; const mat = surfaceMaterial({}), gmat = surfaceMaterial({ detail2: true }), cmat = surfaceMaterial({ defines: { CITYFADE: 1 } }), dep = depthMaterial(false);
  const add = (mk, m, cast = true) => { const me = new THREE.Mesh(mk.geo(), m); me.castShadow = cast; me.receiveShadow = true; me.customDepthMaterial = dep; me.matrixAutoUpdate = false; near.add(me); return me; };
  const { CONCRETE: CO, BRICK: BR, PLASTER: PL, METAL: ME, ASPHALT: AS, DIRT: DI, CITY: CI, PLAIN: PN, LAMP: LA } = L;
  // --- ground, roads, pavements
  const g = new Maker(), Q = 140, flat = (x0, z0, x1, z1, y, c, l) => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, l);
  flat(-5000, -5000, 5000, 5000, -.02, '#c9cbd0', AS); flat(-56, -56, 56, 56, .06, '#e4d9c8', DI);
  const pave = '#c3bfb6', white = '#e9e9e4';
  const frame = (r0, r1, y, h) => { for (const [a, b, c, d] of [[-r1, r0, r1, r1], [-r1, -r1, r1, -r0], [r0, -r0, r1, r0], [-r1, -r0, -r0, r0]]) g.box((a + c) / 2, y, (b + d) / 2, c - a, h, d - b, pave, CO, 'u'); };
  frame(56.3, 62, .05, .2);
  const N = 4, blocks = []; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { if (!i && !j) continue; blocks.push([i, j]); g.box(i * Q, .05, j * Q, 124, .2, 124, pave, CO, 'u'); }
  const dash = (x, z, w, d) => flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, .012, white, PL);
  for (let i = -2; i <= 1; i++) for (let j = -2; j <= 2; j++) { const x = (i + .5) * Q, z0 = j * Q; for (let k = -6; k <= 6; k++) { dash(x, z0 + k * 9, .18, 4); dash(z0 + k * 9, x, 4, .18); } for (const s of [-1, 1]) for (let k = -5; k <= 5; k++) { dash(x + k * 1.25, z0 + s * 65, .6, 3.4); dash(z0 + s * 65, x + k * 1.25, 3.4, .6); } }
  add(g, gmat, false);
  // --- buildings
  const near_ = new Maker(), far_ = new Maker(), cols = ['#cfc6b6', '#b9b2a6', '#d8d2c6', '#a8a29a', '#c7b79f', '#8f959a', '#bfc4c6', '#dcd6cb'], bricks = ['#a8674f', '#94583f', '#b98268', '#7d5a4c'], gls = ['#5f7480', '#6b7f86', '#4c5f6d', '#7f8d92'];
  const bld = (m, x, z, w, d, h, detail) => {
    const from = m.p.length; const st = R(), s = st < .3 ? .1 : st < .58 ? .35 : st < .85 ? .6 : .85, c = s === .6 ? pick(bricks) : s === .1 || s === .85 ? pick(gls) : pick(cols); const id = solid.length + 1; m.seed = [R(), s, .8, id]; const y = .15;
    m.box(x, y + h / 2, z, w, h, d, c, CI, 'u'); if (h > 45 && R() < .7) { const k = .55 + R() * .25, h2 = h * (.2 + R() * .35); m.box(x, y + h + h2 / 2, z, w * k, h2, d * k, c, CI, 'u'); h += h2; w *= k; d *= k; }
    m.seed = [R(), 0, .8, id]; m.box(x, y + h + .4, z, w + .3, .8, d + .3, '#b8b3a9', CO, 'u'); m.box(x, y + h + .3, z, w - .5, .81, d - .5, '#8a8780', CO, 'u');
    if (detail) { m.box(x, y + 4, z, w + .5, .35, d + .5, '#b8b3a9', CO); const n = 1 + (R() * 3 | 0); for (let i = 0; i < n; i++) m.box(x + (R() - .5) * w * .6, y + h + 1.7, z + (R() - .5) * d * .6, 2 + R() * 3, 2 + R() * 1.6, 2 + R() * 3, pick(['#b9bdbd', '#a7a49c', '#8f9696']), ME, 'u'); if (R() < .3) { m.cyl(x + w * .2, y + h + 2.8, z - d * .2, 1.4, 1.4, 2.8, 12, '#8a6a4a', PL); m.cyl(x + w * .2, y + h + 4.6, z - d * .2, 1.6, .1, .9, 12, '#4a4e50', ME); } }
  };
  const solid = [], parks = [];
  for (const [i, j] of blocks) {
    const ring = Math.max(Math.abs(i), Math.abs(j)), cx = i * Q, cz = j * Q, m = ring < 2 ? near_ : far_;
    if ((i === 1 && j === 1) || (i === -1 && j === 0) || (ring > 1 && R() < .08)) { parks.push([cx, cz]); continue; }
    const n = 2 + (R() * 2 | 0), s = 124 / n; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (ring > 1 && R() < .07) continue; const w = s - 5 - R() * 7, d = s - 5 - R() * 7, tall = ring === 1 ? 13 + R() * 22 : ring === 2 ? 15 + R() * R() * 75 : 18 + R() * R() * 120; const X = cx - 62 + (a + .5) * s, Z = cz - 62 + (b + .5) * s, h = Math.round(tall / 3.5) * 3.5 + .5, f0 = m.p.length; bld(m, X, Z, w, d, h, ring < 3); solid.push({ x0: X - w / 2, x1: X + w / 2, z0: Z - d / 2, z1: Z + d / 2, h, m_: m === near_ ? 0 : 1, a: f0, b: m.p.length }); }
  }
  // simple far blocks, out to the horizon
  for (let i = -11; i <= 11; i++) for (let j = -11; j <= 11; j++) { const ring = Math.max(Math.abs(i), Math.abs(j)); if (ring <= N) continue; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (R() < .16) continue; const h = 9 + R() * R() * R() * 110, st = R(); far_.seed = [R(), st < .3 ? .1 : st < .6 ? .35 : st < .85 ? .6 : .85, .8, 0]; far_.box(i * Q - 31 + a * 62 + R() * 8, h / 2, j * Q - 31 + b * 62 + R() * 8, 30 + R() * 24, h, 30 + R() * 24, st > .6 && st < .85 ? pick(bricks) : pick(cols), CI, 'u'); } }
  const cm = [add(near_, cmat), add(far_, cmat, false)], orig = cm.map(q => q.geometry.attributes.position.array.slice()); sim.setCity(solid);
  // neighbours that stand in front of the camera become see-through
  const fd = new Float32Array(1024 * 4), ft = new THREE.DataTexture(fd, 1024, 1, THREE.RGBAFormat, THREE.FloatType); uniforms.uFade.value = ft; ft.needsUpdate = true;
  out.clearView = (cam, t, dt) => { const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, dx = t.x * .5 - cx, dz = t.z * .5 - cz, len = Math.hypot(dx, dz) + .01; solid.forEach((o, k) => { const mx = (o.x0 + o.x1) / 2 - cx, mz = (o.z0 + o.z1) / 2 - cz, s = (mx * dx + mz * dz) / len, l = Math.abs(mx * dz - mz * dx) / len, r = Math.hypot(o.x1 - o.x0, o.z1 - o.z0) / 2; const block = s > -r - 4 && s < len - 40 && l < r + 12 + 58 * Math.max(0, s) / len && o.h + 4 > cy * (1 - Math.max(0, s - r) / len) ? 1 : 0, f = fd[(k + 1) * 4]; fd[(k + 1) * 4] = f + clampf(block - f, dt * 5); }); ft.needsUpdate = true; };
  // a hit neighbour sinks into its own rubble
  out.sink = () => { for (const o of solid) { const dy = o.H - o.h; if (dy === (o.dy || 0)) continue; o.dy = dy; const g = cm[o.m_].geometry.attributes.position, s = orig[o.m_], full = o.h <= .4 ? 400 : dy; for (let i = o.a; i < o.b; i += 3) { g.array[i] = s[i] + dy * .02 * (s[i + 1] % 1 - .5); g.array[i + 1] = s[i + 1] - full; } g.addUpdateRange(o.a, o.b - o.a); g.needsUpdate = true; } };
  // hills on the horizon
  const hi = new Maker(); hi.seed = [0, 0, 1, 0]; for (let k = 0; k < 3; k++) { const n = 72, r = 1900 + k * 420, H = a => (60 + k * 95) * (.45 + .55 * Math.abs(Math.sin(a * 3 + k * 2) * Math.cos(a * 5.3 + k)) + .16 * Math.sin(a * 23 + k * 5)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; hi.quad([Math.cos(b) * r, -20, Math.sin(b) * r], [Math.cos(a) * r, -20, Math.sin(a) * r], [Math.cos(a) * r, H(a), Math.sin(a) * r], [Math.cos(b) * r, H(b % 6.2832), Math.sin(b) * r], ['#5d6b58', '#6d7a72', '#8792a0'][k], PN); } } add(hi, mat, false);
  // --- building site things
  const s = new Maker(); 
  for (let k = 0; k < 4; k++) for (let i = -9; i <= 9; i++) { const t = i * 6, y = 1.15, c = i % 3 ? '#e9ebe9' : '#d8862b', A = 57.2; if (k === 0 && Math.abs(i) < 2) continue; if (k < 2) s.box(t, y, k ? -A : A, 5.9, 2.1, .08, c, ME); else s.box(k === 2 ? A : -A, y, t, .08, 2.1, 5.9, c, ME); }
  const cont = (x, z, c, r) => { const w = r ? 2.4 : 6, d = r ? 6 : 2.4; s.box(x, 1.4, z, w, 2.6, d, c, ME, 'u'); for (let i = 0; i < 12; i++) { if (r) { s.box(x + 1.22, 1.4, z - 2.75 + i * .5, .06, 2.4, .2, c, ME); s.box(x - 1.22, 1.4, z - 2.75 + i * .5, .06, 2.4, .2, c, ME); } else { s.box(x - 2.75 + i * .5, 1.4, z + 1.22, .2, 2.4, .06, c, ME); s.box(x - 2.75 + i * .5, 1.4, z - 1.22, .2, 2.4, .06, c, ME); } } };
  cont(-53.5, 40, '#2f6d9a', 1); cont(-53.5, 33, '#b0452f', 1); cont(-53.5, -40, '#d8dad6', 1); cont(53.5, -44, '#d8dad6', 1); cont(53.5, -37, '#3d7a55', 1);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) s.box(52.5 + k * .5, .3 + i * .32, 30, .35, .3, 9, '#a5472e', ME); for (let i = 0; i < 14; i++) s.cyl(52.2 + (i % 5) * .62, .4 + ((i / 5) | 0) * .55, 16, .3, .3, 7, 10, '#a9a59d', CO, false, 'z');
  for (let i = 0; i < 4; i++) s.box(-52.6, .3 + i * .26, 12, 2.6, .2, 5, '#c79a5b', PL); s.cyl(53, 1.4, 2, 4.2, .3, 2.8, 16, '#d9c08a', DI, false);
  add(s, mat);
  // street lamps
  const la = new Maker(); la.cyl(0, 4.2, 0, .11, .07, 8.4, 8, '#4a5257', ME).box(0, 8.4, .9, .1, .1, 1.9, '#4a5257', ME).box(0, 8.35, 1.7, .3, .12, .8, '#5c6468', ME).box(0, 8.28, 1.7, .22, .03, .6, '#fff4dc', PL).cyl(0, .4, 0, .2, .16, .8, 8, '#4a5257', ME);
  const inst = (mk, m, list, cast = true) => { const me = new THREE.InstancedMesh(mk.geo ? mk.geo() : mk, m, list.length); list.forEach((t, i) => me.setMatrixAt(i, t)); me.castShadow = cast; me.receiveShadow = true; me.customDepthMaterial = dep; me.frustumCulled = false; near.add(me); return me; };
  const T = (x, z, r, s = 1, y = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s, s));
  const lamps = []; for (let i = -2; i <= 1; i++) for (let k = -7; k <= 7; k++) { const a = (i + .5) * Q, t = k * 35 + 8; lamps.push(T(a - 9.2, t, Math.PI / 2), T(t, a - 9.2, 0)); } inst(la, mat, lamps);
  // --- trees: a trunk and many small cards of leaves
  const tr = new Maker(); tr.cyl(0, 1.7, 0, .24, .14, 3.4, 7, '#6e5a46', PL, false); const lv = { p: [], n: [], u: [] }, ve = (x, y, z) => new THREE.Vector3(x, y, z);
  for (let k = 0; k < 17; k++) { const a = k * 2.4, y = 1 - k / 16 * 1.75, rr = Math.sqrt(Math.max(0, 1 - y * y)), c = ve(Math.cos(a) * rr * 1.35, 5 + y * 1.55, Math.sin(a) * rr * 1.35), e = new THREE.Euler(R() * 6, R() * 6, R() * 6), z = 1.75 + R() * .7; const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ve(u * z, v * z, 0).applyEuler(e).add(c)); for (const i of [0, 1, 2, 0, 2, 3]) { const p = P[i], n = p.clone().sub(ve(0, 4.4, 0)).normalize(); lv.p.push(p.x, p.y, p.z); lv.n.push(n.x, n.y, n.z); lv.u.push([0, 1, 1, 0][i], [0, 0, 1, 1][i]); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lv.p, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(lv.n, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(lv.u, 2));
  const lm = new THREE.MeshStandardMaterial({ map: tex.leaf, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, color: '#cfd2bd' }); lm.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  const trees = []; for (let i = -1; i <= 0; i++) for (let k = -9; k <= 9; k++) { const a = (i + .5) * Q, t = k * 15.5; if (Math.abs(Math.abs(t) - 70) < 12) continue; for (const s of [-1, 1]) { trees.push(T(a + s * 11, t, R() * 6, .85 + R() * .5), T(t, a + s * 11, R() * 6, .85 + R() * .5)); } }
  const pk = new Maker(); for (const [x, z] of parks) { pk.quad([x - 56, .17, z + 56], [x + 56, .17, z + 56], [x + 56, .17, z - 56], [x - 56, .17, z - 56], '#7f9a4e', DI); pk.box(x, .17, z, 112, .04, 4, '#d9cdb4', DI, 'u').box(x, .17, z, 4, .04, 112, '#d9cdb4', DI, 'u').cyl(x, .5, z, 7, 7, .8, 28, '#c9c5bd', CO).cyl(x, .92, z, 6.4, 6.4, .06, 28, '#3f6673', PN); if (Math.hypot(x, z) < 300) for (let i = 0; i < 46; i++) { const a = x + (R() - .5) * 106, b = z + (R() - .5) * 106; if (Math.abs(a - x) < 4 || Math.abs(b - z) < 4 || Math.hypot(a - x, b - z) < 10) continue; trees.push(T(a, b, R() * 6, .9 + R() * .9)); } } add(pk, gmat, false);
  inst(tr, mat, trees); const lf = inst(lg, lm, trees); lf.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.leaf, alphaTest: .42, side: THREE.DoubleSide });
  { const c = new THREE.Color(); trees.forEach((_, i) => lf.setColorAt(i, c.setHSL(.15 + R() * .07, .18 + R() * .2, .62 + R() * .2))); }
  // --- cars
  const car = new Maker(), dk = '#15191c'; car.seed = [0, 0, .22, .35]; car.box(0, .62, 0, 1.76, .52, 4.3, '#ffffff', PN).box(0, .84, .1, 1.70, .1, 4.1, '#ffffff', PN);
  const cab = (w0, w1, z0, z1, z2, z3, y0, y1, c) => { const a = [[-w0, y0, z0], [w0, y0, z0], [w0, y0, z1], [-w0, y0, z1]], b = [[-w1, y1, z2], [w1, y1, z2], [w1, y1, z3], [-w1, y1, z3]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; car.quad(a[j], a[i], b[i], b[j], c, PN); } car.quad(b[3], b[2], b[1], b[0], '#ffffff', PN); }; car.seed = [0, 0, .06, .4]; cab(.82, .62, -1.75, 1.15, -1.1, .45, .88, 1.42, dk);
  car.seed = [0, 0, .9, 0]; for (const x of [-.82, .82]) for (const z of [-1.35, 1.35]) { car.cyl(x, .34, z, .34, .34, .24, 14, '#111314', PN, true, 'x'); car.cyl(x * 1.02, .34, z, .19, .19, .25, 8, '#9aa0a3', PN, true, 'x'); } for (const x of [-.6, .6]) { car.box(x, .72, 2.16, .36, .14, .04, '#f4f6f4', PN).box(x, .74, -2.16, .32, .14, .04, '#a01812', PN); } car.box(0, .42, 0, 1.6, .2, 4.36, '#1b1d1e', PN);
  const cc = ['#d9dbdc', '#1d2023', '#6d7377', '#9b1f1a', '#1f4a7a', '#c9c3b4', '#33513f', '#d08a1d', '#eceded'], parked = []; for (let i = -2; i <= 1; i++) for (let k = -24; k <= 24; k++) { const a = (i + .5) * Q, t = k * 6.6; if (R() < .5 || Math.abs(((t + 70 + 700) % 140)) < 16 || Math.abs(((t + 70 + 700) % 140)) > 124) continue; const f = R() < .5; if (i === -1 || i === 0 ? Math.abs(t) < 62 && R() < .55 : false) continue; parked.push(f ? T(a + 6.7, t, 0) : T(t, a + 6.7, Math.PI / 2)); }
  const pc = inst(car, mat, parked); const tint = me => { for (let i = 0; i < me.count; i++) me.setColorAt(i, new THREE.Color(pick(cc))); }; tint(pc);
  const mv = []; for (let i = 0; i < 26; i++) mv.push({ ax: i & 1, lane: (pick([-1.5, -.5, .5, 1.5])) * Q, dir: R() < .5 ? 1 : -1, t: R() * 560 - 280, v: 9 + R() * 6 }); out.cars = inst(car, mat, mv.map(() => new THREE.Matrix4())); tint(out.cars); out.cars.castShadow = false;
  let go = 1; out.tick = (dt, stop) => { go += ((stop ? 0 : 1) - go) * Math.min(1, dt * 1.5); mv.forEach((c, i) => { c.t += c.v * dt * go * c.dir; if (c.t > 290) c.t = -290; if (c.t < -290) c.t = 290; const o = c.lane + (c.ax ? 1 : -1) * 2.6 * c.dir; out.cars.setMatrixAt(i, c.ax ? T(c.t, o, c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : T(o, c.t, c.dir > 0 ? 0 : Math.PI)); }); out.cars.instanceMatrix.needsUpdate = true; };
  out.group = near; scene.add(near); return out;
}

// The pile of rubble: a soft sheet that rises where things land.
export class Heap {
  constructor(scene, sim) {
    this.sim = sim; const g = this.g = new THREE.PlaneGeometry(1, 1, HN - 1, HN - 1), n = HN * HN; this.pos = g.attributes.position; this.nor = g.attributes.normal; const one = (v, k) => new THREE.BufferAttribute(new Float32Array(n * k).fill(v), k);
    g.setAttribute('color', one(1, 3)); g.setAttribute('aMat', one(L.RUBBLE, 1)); g.setAttribute('aSeed', one(.5, 4)); this.jit = new Float32Array(n); for (let i = 0; i < n; i++) this.jit[i] = Math.random();
    const ix = []; for (let z = 0; z < HN - 1; z++) for (let x = 0; x < HN - 1; x++) { const a = x + z * HN; ix.push(a, a + HN, a + 1, a + 1, a + HN, a + HN + 1); } g.setIndex(ix);
    const m = this.mesh = new THREE.Mesh(g, surfaceMaterial({ detail2: true, defines: { HEAP: 1 } })); m.customDepthMaterial = depthMaterial(false); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); this.update();
  }
  update() {
    const h = this.sim.heap, P = this.pos.array, M = this.nor.array, C = this.g.attributes.color.array; let any = false;
    for (let z = 0, k = 0; z < HN; z++) for (let x = 0; x < HN; x++, k++) { const v = h[k], j = this.jit[k]; if (v > .03) any = true; P[k * 3] = (x - HN / 2 + .5) * HS + (j - .5) * .9; P[k * 3 + 2] = (z - HN / 2 + .5) * HS + (this.jit[(k * 7) % (HN * HN)] - .5) * .9; P[k * 3 + 1] = v > .03 ? v + (j - .5) * Math.min(1.7, v * .8) + .05 : -.7; const c = .36 + .24 * j; C[k * 3] = c; C[k * 3 + 1] = c * .97; C[k * 3 + 2] = c * .92; }
    for (let z = 1; z < HN - 1; z++) for (let x = 1; x < HN - 1; x++) { const k = x + z * HN; if (P[k * 3 + 1] < -.6 && !(h[k + 1] || h[k - 1] || h[k + HN] || h[k - HN])) { M[k * 3] = 0; M[k * 3 + 1] = 1; M[k * 3 + 2] = 0; continue; } const f = q => Math.max(0, P[q * 3 + 1]), a = f(k - 1) - f(k + 1), b = f(k - HN) - f(k + HN), l = 1 / Math.hypot(a, HS * 2, b); M[k * 3] = a * l; M[k * 3 + 1] = HS * 2 * l; M[k * 3 + 2] = b * l; }
    this.pos.needsUpdate = this.nor.needsUpdate = this.g.attributes.color.needsUpdate = true; this.mesh.visible = any;
  }
}

// The tower crane. It grows with the building and always swings to where you build.
export class Crane {
  constructor(scene) {
    const mat = surfaceMaterial({}), dep = depthMaterial(false), y = '#e2a417', { METAL: ME, CONCRETE: CO, PLAIN: PN } = L, S = 5.6; this.S = S; this.x = 0; this.z = -54; const root = this.root = new THREE.Group(); root.position.set(this.x, 0, this.z); scene.add(root);
    const mesh = (mk, p) => { const m = new THREE.Mesh(mk.geo(), mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dep; m.frustumCulled = false; p.add(m); return m; };
    const strut = (m, a, b, w, c = y) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(d[0] / l, d[1] / l, d[2] / l)), e = new THREE.Euler().setFromQuaternion(q); m.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, l, w, w, c, ME, '', [e.x, e.y, e.z]); };
    const ms = new Maker(), a = 1.1; for (const [x, z] of [[-a, -a], [a, -a], [a, a], [-a, a]]) strut(ms, [x, 0, z], [x, S, z], .22); const c4 = [[-a, -a], [a, -a], [a, a], [-a, a]]; for (let i = 0; i < 4; i++) { const p = c4[i], q = c4[(i + 1) % 4]; strut(ms, [p[0], 0, p[1]], [q[0], 0, q[1]], .12); strut(ms, [p[0], 0, p[1]], [q[0], S / 2, q[1]], .11); strut(ms, [q[0], S / 2, q[1]], [p[0], S, p[1]], .11); }
    this.mast = new THREE.InstancedMesh(ms.geo(), mat, 80); for (let i = 0; i < 80; i++) this.mast.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, i * S, 0)); this.mast.castShadow = this.mast.receiveShadow = true; this.mast.customDepthMaterial = dep; this.mast.frustumCulled = false; root.add(this.mast);
    mesh(new Maker().box(0, .6, 0, 6, 1.2, 6, '#c9c5bd', CO, 'u'), root);
    const top = this.top = new THREE.Group(); root.add(top); const t = new Maker(), J = this.J = 118; t.cyl(0, .4, 0, 1.6, 1.6, .8, 16, '#4b5054', ME).box(0, 1.6, 0, 2.4, 1.8, 2.4, y, ME); strut(t, [-.8, 2, 0], [0, 13, 0], .3); strut(t, [.8, 2, -.8], [0, 13, 0], .3); strut(t, [.8, 2, .8], [0, 13, 0], .3);
    for (let i = 0; i < 33; i++) { const x0 = 1 + i * 3.55, x1 = x0 + 3.55, f = 1 - i / 60, h = 1.9 * f + .3, w = .9; strut(t, [x0, 2.4, -w], [x1, 2.4, -w], .15); strut(t, [x0, 2.4, w], [x1, 2.4, w], .15); strut(t, [x0, 2.4 + h, 0], [x1, 2.4 + h, 0], .18); strut(t, [x0, 2.4, -w], [x0 + 1.77, 2.4 + h, 0], .09); strut(t, [x0, 2.4, w], [x0 + 1.77, 2.4 + h, 0], .09); strut(t, [x1, 2.4, -w], [x0 + 1.77, 2.4 + h, 0], .09); strut(t, [x1, 2.4, w], [x0 + 1.77, 2.4 + h, 0], .09); strut(t, [x0, 2.4, -w], [x0, 2.4, w], .08); }
    for (const z of [-.9, .9]) strut(t, [-1, 2.4, z], [-27, 2.4, z], .24); t.box(-14, 2.5, 0, 26, .1, 1.7, '#77797a', ME); t.box(-23.5, 1.3, 0, 5.5, 3.4, 1.9, '#a9a59d', CO); strut(t, [0, 13, 0], [-24, 2.6, 0], .1, '#555'); strut(t, [0, 13, 0], [45, 4.2, 0], .1, '#555'); strut(t, [0, 13, 0], [86, 3.6, 0], .1, '#555');
    t.box(1.2, .7, 2.2, 2.2, 2.3, 1.7, '#f2f3f1', ME); t.seed = [0, 0, .08, .4]; t.box(2.0, 1.0, 2.2, .7, 1.3, 1.74, '#1b2930', PN); t.seed = [0, 0, .8, 0]; mesh(t, top);
    this.trolley = mesh(new Maker().box(0, 2.2, 0, 1.8, .3, 2.1, '#4b5054', ME), top); const cb = new Maker(); for (const z of [-.35, .35]) cb.box(0, -.5, z, .05, 1, .05, '#2b2e30', ME, 'tu'); this.cable = mesh(cb, top); const hk = new Maker(); hk.box(0, .7, 0, .8, 1.1, 1, y, ME).box(0, 0, 0, .18, .5, .18, '#333', ME); for (const [x, z] of c4) strut(hk, [0, -.2, 0], [x * 2.3, -3.4, z * 2.3], .05, '#333'); this.hook = mesh(hk, top);
    this.h = 40; this.ang = -.7; this.va = 0; this.r = 60; this.hy = 14; this.to = null; this.want = 40; this.moving = 0; this.set();
  }
  goto(x, y, z) { this.to = { x: x - this.x, y, z: z - this.z }; this.park = false; }
  set() { const n = Math.ceil(this.h / this.S); this.mast.count = Math.min(80, n); this.H = n * this.S; const k = this.h / this.H; this.mast.scale.y = k; this.top.position.y = this.h; this.top.rotation.y = -this.ang; this.trolley.position.x = this.r; const len = Math.max(2, this.h + 2 - this.hy); this.cable.position.set(this.r, 2.1, 0); this.cable.scale.y = len; this.hook.position.set(this.r, 2.1 - len, 0); }
  update(dt, topY, hookY) {
    this.want = this.park ? 30 : Math.max(38, topY + 24); this.h += (this.want - this.h) * Math.min(1, dt * 3); let ta = this.ang, tr = this.r; if (this.park) { ta = Math.PI * .5 + 2.6; tr = 20; } else if (this.to) { ta = Math.atan2(this.to.z, this.to.x); tr = Math.min(this.J - 2, Math.max(6, Math.hypot(this.to.x, this.to.z))); }
    let d = ta - this.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); const k = 1 - Math.exp(-dt * (this.park ? 1.2 : 11)); this.ang += d * k; this.r += (tr - this.r) * k; const hy = this.park ? this.h - 6 : hookY; this.hy += (hy - this.hy) * (1 - Math.exp(-dt * 16)); this.moving = Math.abs(d) * 4 + Math.abs(tr - this.r) * .05 + Math.abs(this.want - this.h) * .1; this.set();
  }
}
