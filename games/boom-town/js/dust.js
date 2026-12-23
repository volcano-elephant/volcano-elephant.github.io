// ---------------------------------------------------------------
// Dust clouds, fire, sparks and loose rubble.
// ---------------------------------------------------------------
import * as THREE from 'three';
import { uniforms, surfaceMaterial, depthMaterial } from './materials.js';
import { DEBRIS } from './parts.js';
import { CS, CH, NX, NY, NZ, idx } from './sim.js';
const R = Math.random;

export class Dust {
  constructor(tex, sun) {
    const MAX = this.max = 1500; this.p = []; this.scene = new THREE.Scene();
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c); this.g = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: tex }, depth: { value: null }, res: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 1 }, sun: { value: sun.dir }, sunC: { value: sun.color }, skyC: { value: sun.sky } },
      vertexShader: /* glsl */`attribute vec4 iA,iB; attribute vec2 iC; varying vec2 vUv; varying vec2 vQ; varying vec4 vC; varying float vZ,vR,vF,vSz; 
        void main(){ vec4 mv=viewMatrix*vec4(iA.xyz,1.); float c=cos(iC.x),s=sin(iC.x); vQ=position.xy; mv.xy+=mat2(c,s,-s,c)*position.xy*iA.w; vZ=-mv.z; vSz=iA.w; vR=iC.x; vF=iB.w<0.?1.:0.; vC=vec4(iB.rgb,abs(iB.w)); float f=mod(iC.y,4.); vUv=(position.xy*.5+.5)*.5+vec2(mod(f,2.),floor(f*.5))*.5; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`uniform sampler2D tex,depth; uniform vec2 res; uniform float near,far; uniform vec3 sun,sunC,skyC; varying vec2 vUv,vQ; varying vec4 vC; varying float vZ,vR,vF,vSz;
        void main(){ vec4 t=texture2D(tex,vUv); float d=texture2D(depth,gl_FragCoord.xy/res).x; float z=near*far/(far-d*(far-near)); float soft=clamp((z-vZ)/(vSz*.55+.5),0.,1.)*clamp((vZ-2.)/(vSz*.5+3.),0.,1.);
          float a=t.a*vC.a*soft; if(a<.003) discard; vec2 n2=t.xy*2.-1.; float c=cos(vR),s=sin(vR); n2=mat2(c,s,-s,c)*n2; vec2 r2=mat2(c,s,-s,c)*vQ; vec3 n=normalize(vec3(n2*.9+r2*.55,sqrt(max(.05,1.-dot(r2,r2)*.5)))); vec3 L=normalize((viewMatrix*vec4(sun,0.)).xyz);
          float li=clamp(dot(n,L)*.80+.24,0.,1.); vec3 col=vC.rgb*(sunC*li*li*.30+skyC*(.42+.34*n.y))*mix(.78,1.08,t.b); 
          if(vF>.5){ float h=t.b*vC.a; col=mix(vec3(6.,1.1,.12),vec3(22.,12.,4.),smoothstep(.35,.9,h))*(t.b*.9+.15)*vC.r; a*=.95; }
          gl_FragColor=vec4(col*a,a); }`,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene.add(m); this.order = [];
  }
  clear() { this.p.length = 0; }
  add(x, y, z, vx, vy, vz, size, grow, life, c, a, o = {}) {
    if (this.p.length >= this.max) { let k = (R() * this.p.length) | 0; for (let q = 0; q < 5; q++) { const j = (R() * this.p.length) | 0; if (this.p[j].t / this.p[j].life > this.p[k].t / this.p[k].life) k = j; } this.p.splice(k, 1); }
    const q = o.fire ? 1 : .66 + R() * .5; c = [c[0] * q, c[1] * q, c[2] * q]; this.p.push({ x, y, z, vx, vy, vz, s: size, g: grow, t: 0, life, c, a, r: R() * 6.28, w: (R() - .5) * .25, f: (R() * 4) | 0, drag: o.drag || 1.1, lift: o.lift || 0, fire: o.fire || 0, wait: o.wait || 0 });
  }
  // a floor turning to powder: air shoots out sideways
  floor(x, y, z, vx, vy, vz, c, k = 1) { const V = Math.min(1, Math.hypot(vx, vy, vz) / 26), G = 1 + V * 1.5; const n = 1 + (R() < k ? 1 : 0); for (let i = 0; i < n; i++) { const a = R() * 6.28, q = 6 + R() * 13; this.add(x + Math.cos(a) * 2.5, y + (R() - .5) * 3, z + Math.sin(a) * 2.5, Math.cos(a) * q * (1 + V * .6) + vx * .35, 1 + R() * 3 + V * R() * 13 + vy * .1, Math.sin(a) * q * (1 + V * .6) + vz * .35, (3 + R() * 3) * G, (5 + R() * 5) * G, 6 + R() * 8 + V * 5, c, .55 + R() * .3, { drag: 1.1, lift: .3 + V * .5 }); } }
  ground(x, z, k, c) { const a = R() * 6.28, q = 14 + R() * 20 * k; this.add(x + Math.cos(a) * 5, 2 + R() * 3, z + Math.sin(a) * 5, Math.cos(a) * q, 1 + R() * 6 * k, Math.sin(a) * q, 6 + R() * 5 * k, 9 + R() * 7 * k, 10 + R() * 10, c, .6, { drag: .7, lift: .25 }); }
  blast(x, y, z, r) {
    const k = .8 + r * .55; for (let i = 0; i < 9; i++) { const a = R() * 6.28, b = R() * 1.8 - .5, q = (10 + R() * 14) * k; this.add(x, y, z, Math.cos(a) * q, b * q * .8, Math.sin(a) * q, 1.4 * k + R(), 13 * k, .28 + R() * .3, [1, 1, 1], .95, { drag: 4.5, fire: 1 }); }
    for (let i = 0; i < 12; i++) { const a = R() * 6.28, q = (8 + R() * 22) * k; this.add(x, y, z, Math.cos(a) * q, R() * 9, Math.sin(a) * q, 2 + R() * 2, 5 + R() * 4 * k, 3 + R() * 5, i % 3 ? [.52, .49, .45] : [.20, .19, .185], .7, { drag: 1.8, lift: .7, wait: R() * .08 }); }
  }
  puff(x, y, z, s, c = [.62, .57, .5]) { this.add(x + (R() - .5) * 4, y, z + (R() - .5) * 4, (R() - .5) * 5, .6 + R(), (R() - .5) * 5, s, 2.5, 1.1 + R() * .8, c, .35, { drag: 2 }); }
  step(dt, heapAt, age = 1) {
    let n = 0; const wind = [1.3, 0, .6];
    for (const p of this.p) {
      if (p.wait > 0) { p.wait -= dt; this.p[n++] = p; continue; }
      p.t += dt * age; if (p.t > p.life) continue; const k = Math.exp(-p.drag * dt); const u = Math.min(1, p.t / 4);
      p.vx = wind[0] * u + (p.vx - wind[0] * u) * k; p.vz = wind[2] * u + (p.vz - wind[2] * u) * k; p.vy = p.vy * k + p.lift * dt * (p.t > .5 ? 1.2 : 1); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; p.s += p.g * dt * Math.exp(-p.t * .55);
      const h = heapAt(p.x, p.z) + p.s * .28; if (p.y < h) { p.y += (h - p.y) * Math.min(1, dt * 6); if (p.vy < 0) p.vy = 0; } this.p[n++] = p;
    }
    this.p.length = n;
  }
  upload(cam) {
    const P = this.p, o = this.order; o.length = 0; const e = cam.position; for (const p of P) if (p.wait <= 0) { p.d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2 + (p.z - e.z) ** 2; o.push(p); } o.sort((a, b) => b.d - a.d);
    const A = this.a.array, B = this.b.array, C = this.c.array; let k = 0, X = 0, Y = 0, Z = 0, Q = 1e-6; for (const p of o) if (!p.fire) { X += p.x; Y += p.y; Z += p.z; Q++; } X /= Q; Y /= Q; Z /= Q; const L = this.mat.uniforms.sun.value;
    for (const p of o) { const dx = p.x - X, dy = p.y - Y * .6, dz = p.z - Z, dl = Math.hypot(dx, dy, dz) + 12, sh = p.fire ? 1 : .70 + .52 * (dx * L.x + dy * L.y * 1.3 + dz * L.z) / dl; const f = p.t / p.life, fade = p.fire ? 1 - f : Math.min(1, p.t * 5) * Math.pow(1 - f, 1.25); A[k * 4] = p.x; A[k * 4 + 1] = p.y; A[k * 4 + 2] = p.z; A[k * 4 + 3] = p.s; B[k * 4] = p.c[0] * sh; B[k * 4 + 1] = p.c[1] * sh; B[k * 4 + 2] = p.c[2] * (sh * .9 + .1); B[k * 4 + 3] = (p.fire ? -1 : 1) * Math.max(.0001, p.a * fade); C[k * 2] = p.r; C[k * 2 + 1] = p.f; k++; }
    this.g.instanceCount = k; this.mesh.visible = k > 0; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; }
  }
}

const TINT = [null, ['#9a9890', '#b0ada4', '#7f8a8f'], ['#e2ddd2', '#c9c2b5', '#b5b0a6'], ['#e6d8cf', '#cbb9ae', '#d9c9c0'], ['#b3402a', '#a63a26', '#a9a59d'], ['#d8d5cf', '#c4c0b8', '#b9b6ae'], ['#c4c0b8', '#a9a59d', '#bdb9b0'], ['#ece3cf', '#d9b7a6', '#6a5444']].map(a => a && a.map(c => new THREE.Color(c)));
const v = new THREE.Vector3(), q = new THREE.Quaternion(), dq = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler();
export class Debris {
  constructor(scene, sim) {
    this.sim = sim; this.cap = 1100; const mat = surfaceMaterial({ cells: false }), dep = depthMaterial(false);
    this.sets = DEBRIS.map(f => { const me = new THREE.InstancedMesh(f().geo(), mat, this.cap); me.customDepthMaterial = dep; me.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; me.count = 0; scene.add(me); return { me, n: 0, next: 0, items: [] }; }); this.live = [];
  }
  clear() { this.live.length = 0; for (const t of this.sets) { t.me.count = 0; t.n = t.next = 0; t.items.length = 0; } }
  spawn(kind, type, x, y, z, vx, vy, vz, sx, sy, sz) {
    const t = this.sets[kind]; let k; if (t.n < this.cap) k = t.n++; else { k = t.next; t.next = (t.next + 1) % this.cap; const o = t.items[k]; if (o) o.dead = true; }
    const c = TINT[type][(R() * 3) | 0], b = .75 + R() * .35; t.me.instanceColor.setXYZ(k, c.r * b, c.g * b, c.b * b); t.me.instanceColor.needsUpdate = true;
    const o = { t, k, x, y, z, vx, vy, vz, sx, sy, sz, q: new THREE.Quaternion().setFromEuler(e.set(R() * 6, R() * 6, R() * 6)), wx: (R() - .5) * 9, wy: (R() - .5) * 5, wz: (R() - .5) * 9, rest: 0, dead: false, float: R() < .8, r: Math.min(sx, sy * 1.2, sz) * .4 }; t.items[k] = o; this.live.push(o); t.me.count = t.n;
  }
  // one room falls apart into slabs, beams and lumps
  burst(ev, crowd) {
    const n = crowd > 1500 ? 3 : crowd > 700 ? 5 : 9, T = ev.type; for (let i = 0; i < n; i++) {
      const r = R(), a = R() * 6.28, out = 1.5 + R() * 5 + (ev.power >= 1 ? 9 * R() : 0), x = ev.x + (R() - .5) * 5, y = ev.y + (R() - .5) * 3, z = ev.z + (R() - .5) * 5, vx = ev.vx + Math.cos(a) * out, vy = ev.vy + R() * 3, vz = ev.vz + Math.sin(a) * out;
      if (r < .30) { const k = 1.4 + R() * 2.4; this.spawn(2, T === 3 ? 2 : T, x, y, z, vx, vy, vz, k, 2 + R(), k * (.6 + R() * .5)); }
      else if (r < .48) this.spawn(T === 4 || T === 1 ? 4 : 3, T === 1 ? 1 : T, x, y, z, vx, vy, vz, 2 + R() * 3, 1.6, 1.6); else if (r < .70 && T === 3) { const k = .5 + R() * 1.4; this.spawn(5, 3, x, y, z, vx, vy, vz, k, k, k); }
      else { const k = .35 + R() * R() * 2; this.spawn(R() < .5 ? 0 : 1, T, x, y, z, vx, vy, vz, k * (1 + R() * .5), k, k * (1 + R() * .4)); }
    }
  }
  step(dt) {
    const S = this.sim; let n = 0; this.hits = 0;
    for (const o of this.live) {
      if (o.dead) continue; o.vy -= 9.81 * dt; const px = o.x, pz = o.z; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      const gx = Math.floor(o.x / CS + NX / 2), gy = Math.floor(o.y / CH), gz = Math.floor(o.z / CS + NZ / 2);
      if (gx >= 0 && gz >= 0 && gy >= 0 && gx < NX && gz < NZ && gy < NY) { const j = idx(gx, gy, gz); if (S.type[j] && !S.body[j]) { o.x = px; o.z = pz; o.vx *= -.3; o.vz *= -.3; if (gy < NY - 1 && !S.type[idx(gx, gy + 1, gz)] && o.y > (gy + .6) * CH) { o.y = (gy + 1) * CH + o.r + .12; o.vy = Math.abs(o.vy) * .2; o.vx += (R() - .5) * 2; o.vz += (R() - .5) * 2; } } }
      let h = S.heapAt(o.x, o.z) + o.r * .7; if (Math.abs(o.x) > 62 || Math.abs(o.z) > 62) { const b = S.obstAt(o.x, o.z); if (b && b.h > 1) { if (o.y > b.h - 5) h = Math.max(h, b.h + o.r * .7); else { o.x = px; o.z = pz; o.vx *= -.3; o.vz *= -.3; } } }
      if (o.y < h) {
        const hit = -o.vy; if (hit > 6) this.hits++; o.y = h; if (o.vy < 0) o.vy = hit > 3 ? hit * (.18 + R() * .14) : 0; const gxh = S.heapAt(o.x + 1, o.z) - S.heapAt(o.x - 1, o.z), gzh = S.heapAt(o.x, o.z + 1) - S.heapAt(o.x, o.z - 1);
        o.vx = o.vx * .72 - gxh * .6 * R(); o.vz = o.vz * .72 - gzh * .6 * R(); o.wx *= .6; o.wy *= .6; o.wz *= .6; v.set(0, 1, 0).applyQuaternion(o.q); const sg = v.y < 0 ? -1 : 1; dq.setFromUnitVectors(v, s.set(-gxh * .5 * sg, sg, -gzh * .5 * sg).normalize()); q.copy(dq).multiply(o.q); o.q.slerp(q, .16);
        if (Math.abs(o.vx) + Math.abs(o.vz) < .9 && hit < 1.5) o.rest++; else o.rest = 0;
      } else { const w = Math.hypot(o.wx, o.wy, o.wz) + 1e-6; dq.setFromAxisAngle(v.set(o.wx / w, o.wy / w, o.wz / w), w * dt); o.q.premultiply(dq); }
      m.compose(v.set(o.x, o.y, o.z), o.q, s.set(o.sx, o.sy, o.sz)).toArray(o.t.me.instanceMatrix.array, o.k * 16); o.t.dirty = true;
      if (o.rest < 25 || S.cityHot) this.live[n++] = o;
    }
    this.live.length = n;
    // pieces that lie on the pile are lifted when more rubble arrives below them
    if (S.heapHot > 0 && ((this.beat = (this.beat || 0) + 1) & 3) === 0) for (const t of this.sets) for (const o of t.items) if (o && o.rest >= 25 && o.float) { const h = S.heapAt(o.x, o.z) + o.r * .75; if (h > o.y + .05) { o.y = h; t.me.instanceMatrix.array[o.k * 16 + 13] = h; t.dirty = true; } }
    for (const t of this.sets) if (t.dirty) { t.dirty = false; t.me.instanceMatrix.needsUpdate = true; }
  }
}
