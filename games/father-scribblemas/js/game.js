/* game.js: the rules. Moving, drawing, noise, pets, balloons, light and the camera. */
const cv = document.getElementById('c'), cx2 = cv.getContext('2d', { alpha: false });
const $ = id => document.getElementById(id);
let VW = 0, VH = 0, DPR = 1, quality = 1, S = 1, mode = 'title', T = 0;
const Save = { done: {}, pic: null, name: '', far: 0 };
try { Object.assign(Save, JSON.parse(localStorage.getItem('scribblemas') || '{}')); } catch (e) { }
function store() { try { localStorage.setItem('scribblemas', JSON.stringify(Save)); } catch (e) { } }

/* ---------- input ---------- */
const In = { l: 0, r: 0, u: 0, d: 0, jump: 0, jumpP: 0, downP: 0, keys: {}, touch: {}, pad: {} };
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => { if (mode != 'play' || e.metaKey || e.ctrlKey) return; const k = KEY[e.code]; if (k) { e.preventDefault(); if (!e.repeat) { if (k == 'jump') In.jumpP = .14; if (k == 'd') In.downP = 1; } In.keys[k] = 1; } const n = +e.key; if (n >= 1 && n <= 5 && n <= P.L.tools) pickTool(TOOLS[n - 1]); if (e.code == 'KeyE' || e.key == '0') pickTool('rubber'); if (e.code == 'KeyH') askHint(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) In.keys[k] = 0; });
addEventListener('blur', () => { In.keys = {}; });
function pollPad() {
  const q = In.pad, was = q.jump, wd = q.d; q.l = q.r = q.jump = q.d = 0; let gp = []; try { gp = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { }
  for (const g of gp) { if (!g) continue; const a = g.axes, b = i => g.buttons[i] && g.buttons[i].pressed; if (a[0] < -.4 || b(14)) q.l = 1; if (a[0] > .4 || b(15)) q.r = 1; if (a[1] > .7 || b(13)) q.d = 1; if (g.mapping != 'standard' && a.length > 9 && a[9] >= -1.05 && a[9] <= 1.05) { const h = Math.round((a[9] + 1) * 3.5); if (h >= 1 && h <= 3) q.r = 1; if (h >= 5) q.l = 1; if (h >= 3 && h <= 5) q.d = 1; } if (b(0) || b(1) || b(2) || b(3)) q.jump = 1; }
  if (q.jump && !was) In.jumpP = .14; if (q.d && !wd) In.downP = 1;
  for (const k of ['l', 'r', 'd', 'jump']) In[k] = In.keys[k] || In.touch[k] || q[k] ? 1 : 0;
}

/* ---------- the house as solid shapes ---------- */
const HH = 80, HW = 15, STEP = 26;
function geometry(L) {
  const G = { slabs: [], solids: [], doors: [], roofLine: [[-64, -4], [90, -100], [L.W - 90, -100], [L.W + 64, -4]], chimTop: -164 }, W = L.W, n = L.n, Yb = G.Yb = FY(n - 1);
  for (let f = 0; f < n; f++) { const gaps = [...(L.holes || []).filter(h => h[0] == f).map(h => [h[1], h[2]]), ...(f == n - 1 ? L.pits || [] : [])].sort((a, b) => a[0] - b[0]); let x = 0; const s = []; gaps.forEach(g => { if (g[0] > x) s.push({ x, y: FY(f), w: g[0] - x, h: f == n - 1 ? 220 : 24, f }); x = g[1]; }); if (x < W) s.push({ x, y: FY(f), w: W - x, h: f == n - 1 ? 220 : 24, f }); G.slabs.push(s); G.solids.push(...s); }
  G.solids.push({ x: -26, y: 0, w: 26, h: Yb + 240 }, { x: W, y: 0, w: 26, h: Yb + 240 }, { x: -40, y: 0, w: W + 80, h: 24, roof: 1 }, { x: L.chim[0] - 50, y: G.chimTop, w: 100, h: 72, chim: 1 });
  (L.lands || []).forEach(([f, a, b]) => G.solids.push({ x: a, y: FY(f) + 125, w: b - a, h: 16 }));
  G.blocks = (L.blocks || []).map(([f, x, w, h, side]) => ({ x, y: FY(f) - h, w, h, f, side, block: 1 })); G.solids.push(...G.blocks);
  for (let f = 0; f < n; f++) { const r = L.rooms.filter(q => q[0] == f).map(q => q[1]).filter(x => x > 0); r.forEach(x => { G.doors.push([f, x]); G.solids.push({ x: x - 8, y: FY(f) - 226, w: 16, h: 98 }); }); }
  return G;
}

/* ---------- one play-through ---------- */
let P = null, tool = 'cane', house = null;
const INK = 1500;
function startLevel(i) {
  const L = LEVELS[i]; T = 0; P = { i, L, G: geometry(L), strokes: [], bits: [], rings: [], meter: 0, quiet: 0, wakes: 0, lastHint: -9, hintT: 0, idle: 0, t: 0, st: 'play', stT: 0, treeOn: 0, seenHint: {}, puffs: 0, bal: 0, bubble: null, gifts: [] };
  const roofY = -100; P.h = { x: L.chim[0] > 560 ? 330 : L.W - 480 > L.chim[0] + 520 ? L.chim[0] + 430 : 330, y: roofY, vx: 0, vy: 0, dir: 1, g: 1, ph: 0, sq: 0, walk: 0, from: roofY, out: 1, coyote: 0, hold: null, glide: 0 };
  if (P.h.x > L.chim[0]) P.h.dir = -1; P.sleigh = P.h.x + (P.h.dir > 0 ? -110 : 110); P.cp = { x: P.h.x, y: P.h.y, out: 1 };
  P.fire = L.fire ? 1 : 0; P.beds = (L.beds || []).map(b => ({ f: b[0], x: b[1], y: FY(b[0]), who: b[2], w: 0 })); P.toys = (L.toys || []).map(t => ({ f: t[0], x: t[1], y: FY(t[0]), k: t[2], sq: 0, on: 0 })); P.clocks = (L.clocks || []).map((t, k) => ({ f: t[0], x: t[1], y: FY(t[0]), t: 2 + k, ring: 0 }));
  P.pets = (L.pets || []).map(q => ({ f: q[0], a: q[1], b: q[2], kind: q[3], x: (q[1] + q[2]) / 2, y: FY(q[0]), dir: -1, mood: 'walk', t: 0 })); P.creaks = (L.creaks || []).map(q => ({ f: q[0], a: q[1], b: q[2], y: FY(q[0]), t: 0 })); P.pies = L.pies.map(p => ({ x: p[0], y: p[1], got: 0 })); P.cps = L.cps.map(p => ({ f: p[0], x: p[1], y: FY(p[0]), on: 0 }));
  P.tree = { x: L.tree[1], y: FY(L.tree[0]), f: L.tree[0] }; P.cam = { x: P.h.x, y: P.h.y - 60 }; bake(); mode = 'play'; pickTool(L.teach || 'cane'); showHud(); snapCam(); Snd.music(L.music); toast(L.name, 2.6);
}
function bake() { if (!P) return; const L = P.L, w = L.W + 340, h = P.G.Yb + 520; house = paintHouse(L, P.G, Math.min(S * DPR, 2.2, Math.sqrt(13e6 / (w * h)))); }
const strokeLen = s => s.len * (s.kind == 'snow' ? .6 : 1);
const inkLeft = () => 1 - P.strokes.reduce((a, s) => a + strokeLen(s), 0) / INK;

/* where would something land if it fell from here? */
function groundBelow(x, y) {
  if (y < 0) { if (Math.abs(x - P.L.chim[0]) < 46) { if (y < P.G.chimTop + 30) return { y: FY(P.L.chim[1]) - 2, flue: 1 }; } return { y: roofY(x) }; }
  let best = 1e9; for (const s of P.G.solids) if (!s.roof && !s.chim && x >= s.x && x <= s.x + s.w && s.y >= y - 6 && s.y < best) best = s.y; return { y: best };
}
function roofY(x) { const r = P.G.roofLine; for (let i = 1; i < r.length; i++) if (x <= r[i][0]) { const t = clamp((x - r[i - 1][0]) / (r[i][0] - r[i - 1][0]), 0, 1); return lerp(r[i - 1][1], r[i][1], t); } return r[3][1]; }
function covered(x, y, r) { for (const s of P.strokes) if (s.kind == 'snow') for (const p of s.puffs) if (p.set && Math.abs(p.x - x) < r && Math.abs(p.gy - y) < 40) return true; return false; }

function noise(n, x, y) { if (P.st != 'play') return; P.meter += n; P.quiet = 0; P.rings.push({ x, y, t: 0, n }); if (P.meter >= 100) wake(); }
function wake() { P.meter = 100; P.wakes++; P.st = 'woken'; P.stT = 0; let b = null, d = 1e9; P.beds.forEach(q => { const e = Math.abs(q.x - P.h.x) + Math.abs(q.y - P.h.y) * 1.5; if (e < d) { d = e; b = q; } }); P.waker = b; P.h.vx = 0; P.h.hold = null; Snd.play('wake'); }
function bits(x, y, n, col, sp = 140, g = 200, life = .8) { if (P.bits.length > 260) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random() * .7); P.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .3, g, t: 0, life: life * (.6 + Math.random() * .6), r: 2 + Math.random() * 3, col: Array.isArray(col) ? col[Math.floor(Math.random() * col.length)] : col }); } }
function poof() { const h = P.h; bits(h.x, h.y - 40, 26, ['#fff', '#dfe8ff', '#ffe9a6'], 220, -60, .9); Snd.play('poof'); Object.assign(h, { x: P.cp.x, y: P.cp.y, vx: 0, vy: 0, from: P.cp.y, out: P.cp.out, hold: null, glide: 0, g: 1 }); P.st = 'play'; P.meter = 0; P.waker = null; P.grace = 4; bits(h.x, h.y - 40, 26, ['#fff', '#dfe8ff', '#ffe9a6'], 220, -60, .9); P.hintT = 6; }

/* ---------- moving Father Christmas ---------- */
function hitsSolid(x, y, w = HW) { for (const s of P.G.solids) if (x + w > s.x && x - w < s.x + s.w && y - 3 > s.y && y - HH + 6 < s.y + s.h) return s; return null; }
/* look for the highest line under his feet: roofs, candy canes and jelly */
function lineUnder(x, prev, now, grounded, dx) {
  let best = null; const up = grounded ? STEP : 6 + Math.abs(dx) * 1.5, dn = grounded ? 12 : 0;
  const test = (pts, off, s) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (x < lo - .01 || x > hi + .01) continue; const w = b[0] - a[0], y = (Math.abs(w) < .5 ? Math.min(a[1], b[1]) : lerp(a[1], b[1], (x - a[0]) / w)) - off; if (prev <= y + up && now >= y - dn && (!best || y < best.y)) best = { y, s, slope: Math.abs(w) < .5 ? 20 : (b[1] - a[1]) / w }; } };
  if (P.h.out) test(P.G.roofLine, 0, null); for (const s of P.strokes) if (s.live && !(P.h.drop && P.h.drop == s)) { if (s.kind == 'cane') test(s.pts, 8, s); else if (s.kind == 'jelly') test(s.pts, 11, s); } return best;
}
function moveHero(dt) {
  const h = P.h, want = (In.r - In.l), hold = h.hold; In.jumpP = Math.max(0, In.jumpP - dt); h.coyote = Math.max(0, h.coyote - dt);
  if (want) h.dir = want; let sp = hold ? 165 : 235; if (h.g && h.slope) sp *= Math.max(.1, 1 / Math.sqrt(1 + h.slope * h.slope)); const acc = h.g ? 2200 : 1300; h.vx += clamp(want * sp - h.vx, -acc * dt, acc * dt);
  if (h.push) { h.vx = h.push; h.push *= .97; if (Math.abs(h.push) < 40) h.push = 0; }
  if (hold) { h.vy += clamp(-150 - h.vy, -900 * dt, 900 * dt); hold.time -= dt; h.from = h.y; if (hold.time <= 0 || In.jumpP > 0 || In.downP) { In.jumpP = 0; dropBalloon(hold.time <= 0); } }
  else { h.vy += (h.glide > 0 ? 420 : 1650) * dt; if (h.glide > 0) { h.glide -= dt; h.vy = Math.min(h.vy, 150); h.from = h.y; } h.vy = Math.min(h.vy, 930); if (!In.jump && h.vy < -260 && h.jumping) h.vy += 1500 * dt; }
  if (In.jumpP > 0 && (h.g || h.coyote > 0) && !hold) { In.jumpP = 0; h.vy = -565; h.g = 0; h.coyote = 0; h.jumping = 1; h.sq = -.16; Snd.play('jump'); }
  if (In.downP && h.g && h.on) { h.drop = h.on; h.g = 0; h.y += 3; setTimeout(() => { if (P && P.h == h) h.drop = null; }, 260); } In.downP = 0;
  // sideways
  const ox = h.x, oy = h.y; let dx = h.vx * dt; h.x += dx; h.x = clamp(h.x, h.out ? -36 : HW, P.L.W + (h.out ? 36 : -HW));
  let s = hitsSolid(h.x, h.y); if (s) { const top = s.y; if (h.g && top > h.y - STEP && !hitsSolid(h.x, top)) h.y = top; else if (!h.g && !hold && want && top > h.y - (h.jellied ? 48 : 16) && top < h.y && !hitsSolid(h.x + want * 4, top)) { h.y = top; h.vy = 0; h.x += want * 4; h.sq = .12; h.from = top; } /* grab the ledge */ else { h.x = dx > 0 ? s.x - HW - .01 : dx < 0 ? s.x + s.w + HW + .01 : h.x; if (hitsSolid(h.x, h.y)) h.x = ox; h.vx = 0; } }
  // up and down
  const was = h.g, prev = h.y; if (!h.g || h.vy < 0) h.y += h.vy * dt; let land = null; h.slope = 0;
  if (h.vy < 0) { for (const q of P.G.solids) if (h.x + HW - 2 > q.x && h.x - HW + 2 < q.x + q.w && h.y - HH < q.y + q.h && prev - HH >= q.y + q.h - 8 && h.y > q.y) { h.y = q.y + q.h + HH; h.vy = hold ? 0 : 10; } h.g = 0; h.on = null; }
  else {
    const l = lineUnder(h.x, Math.min(prev, oy), h.y + (was ? .5 : 0), was, h.x - ox); let top = null; for (const q of P.G.solids) if (h.x + HW - 3 > q.x && h.x - HW + 3 < q.x + q.w && prev <= q.y + 4 && h.y >= q.y - (was ? 5 : 0) && (top === null || q.y < top.y)) top = q;
    if (l && (!top || l.y <= top.y + 1)) { if (l.y < oy - 2 && hitsSolid(h.x, l.y, 9) && was) { h.x = ox; h.y = oy; land = { y: oy, s: h.on }; h.vx = 0; } else land = l; } else if (top) land = { y: top.y, s: null, solid: top };
    if (land) { h.y = land.y; h.slope = land.slope || 0; if (land.s && land.s.kind == 'jelly') { bounce(land.s); return; } if (!was) touchDown(land); h.g = 1; h.on = land.s; h.vy = 0; h.from = h.y; h.jumping = 0; h.jellied = 0; if (land.solid && land.solid.chim && Math.abs(h.x - P.L.chim[0]) < 38) enterChimney(); }
    else { if (was) { h.coyote = .1; h.vy = 0; } h.g = 0; h.on = null; }
  }
  if (h.out && h.y > 20 && !h.inside) h.y = Math.min(h.y, 0);
}
function touchDown(l) { const h = P.h, fall = h.y - h.from; h.sq = clamp(h.vy / 2600, .06, .3); if (fall > 160 && !h.out) { if (covered(h.x, h.y, 26)) { Snd.play('snow'); bits(h.x, h.y, 14, '#fff', 120); } else { Snd.play('thud'); noise(46, h.x, h.y); bits(h.x, h.y, 10, '#e8cfa3', 90); } } else Snd.play('land'); }
function bounce(s) { const h = P.h; h.vy = In.jump ? -1090 : -1010; h.g = 0; h.on = null; h.sq = -.28; h.from = h.y; h.jumping = 0; h.jellied = 1; s.wob = 1; Snd.play('boing'); bits(h.x, h.y, 6, '#ff9bd6', 120); }
function dropBalloon(tired) { const h = P.h, b = h.hold; h.hold = null; h.glide = tired ? 1.3 : .25; h.vy = 0; h.from = h.y; b.gone = 1; P.strokes = P.strokes.filter(q => q != b); Snd.play('deflate'); P.fly = { b, x: h.x, y: h.y - 120, t: 0 }; }
function enterChimney() {
  const h = P.h, c = P.L.chim; if (P.fire > .3) { if (P.st == 'play') { h.vy = -430; h.push = (h.x < P.sleigh ? 1 : -1) * 300; h.g = 0; h.y -= 4; Snd.play('steam'); bits(c[0], P.G.chimTop - 10, 16, ['#ffb04d', '#ff7a3c', '#ffe08a'], 170, -90); toast('Too hot! Drop snow down the chimney.', 3); P.hintT = 8; } return; }
  P.st = 'chimney'; P.stT = 0; h.vx = 0; h.y0 = h.y; Snd.play('slide');
}

/* ---------- each tick ---------- */
function tick(dt) {
  const h = P.h; P.t += dt; P.stT += dt; h.sq *= Math.exp(-9 * dt);
  if (P.st == 'play') {
    moveHero(dt); const moving = h.g ? Math.min(1, Math.abs(h.vx) / 200 + (h.slope ? .3 * (Math.abs(In.r - In.l)) : 0)) : 0; h.walk += (moving - h.walk) * Math.min(1, dt * 14); const o = Math.floor(h.ph / Math.PI); h.ph += dt * (4 + 9 * h.walk) * (h.walk > .05 ? 1 : 0); if (Math.floor(h.ph / Math.PI) != o && h.g) Snd.play('step', h.out ? 2 : 1);
    P.quiet += dt; if (P.quiet > .9) P.meter = Math.max(0, P.meter - 13 * dt);
    if (!h.out && h.y > P.G.Yb + 105) { toast('Whoops!', 1.4); poof(); return; }
    if (Math.abs(h.vx) + Math.abs(h.vy) < 5) P.idle += dt; else P.idle = 0;
    obstacles(dt); if (P.st != 'play') return;
    if (!h.out && Math.abs(h.x - P.tree.x) < 95 && Math.abs(h.y - P.tree.y) < 8 && h.g) { P.st = 'deliver'; P.stT = 0; h.dir = h.x < P.tree.x ? 1 : -1; h.vx = 0; h.walk = 0; P.meter = 0; Snd.play('jingle'); }
  } else if (P.st == 'chimney') {
    const c = P.L.chim, y1 = FY(c[1]), y0 = P.G.chimTop, D = .45 + (y1 - y0) / 900, k = clamp((P.stT - .35) / D, 0, 1); h.x += (c[0] - h.x) * Math.min(1, dt * 12); h.y = P.stT < .35 ? y0 - Math.sin(P.stT / .35 * Math.PI) * 26 : lerp(y0, y1, k * k); if (P.stT > .3 && Math.random() < dt * 40) bits(c[0], h.y - 60, 1, '#5a4a66', 60, 200, .6);
    if (k >= 1) { P.st = 'play'; h.out = 0; h.y = y1; h.g = 1; h.from = y1; h.sq = .3; h.dir = 1; bits(h.x, y1 - 10, 22, ['#5a4a66', '#3b2f4a', '#8a7a96'], 190, 60, .9); Snd.play('land'); P.cp = { x: h.x, y: y1, out: 0 }; }
  } else if (P.st == 'woken') { if (P.stT > 2.1) poof(); }
  else if (P.st == 'deliver') {
    P.treeOn = clamp((P.stT - 2) / .8, 0, 1); const n = 7; for (let i = P.gifts.length; i < n; i++) if (P.stT > .45 + i * .22) { P.gifts.push({ t: 0, k: i, x0: h.x - h.dir * 14, y0: h.y - 46, x1: P.tree.x + (i - 3) * 27 + (i % 2 ? 4 : -4), y1: P.tree.y + (i % 2 ? 0 : -1), w: 26 + (i * 7) % 12, h: 22 + (i * 11) % 18 }); Snd.play('gift', i); }
    if (P.stT > 2 && !P.lit) { P.lit = 1; Snd.play('win'); bits(P.tree.x, P.tree.y - 200, 50, ['#ffe08a', '#fff', '#ff9bd6', '#9be0ff'], 300, 160, 1.6); } if (P.stT > 4.1 && !P.over) { P.over = 1; finish(); }
  }
  P.gifts.forEach(g => { const o = g.t; g.t = Math.min(1, g.t + dt * 1.9); if (g.t == 1 && o < 1) bits(g.x1, g.y1 - 14, 6, '#ffe9a6', 90); });
  P.beds.forEach(b => { const to = P.st == 'woken' && b == P.waker ? 1 : P.meter / 100 * .72; b.w += (to - b.w) * Math.min(1, dt * 6); });
  for (const s of P.strokes) { s.wob = (s.wob || 0) * Math.exp(-5 * dt); if (s.kind == 'snow') s.puffs.forEach(p => { if (p.set) return; p.vy += 900 * dt; p.y += p.vy * dt; if (p.y >= p.gy2) { p.y = p.gy2; p.set = 1; if (p.flue) { p.r = 0; if (P.fire > 0) { P.fire = Math.max(0, P.fire - .17); Snd.play('steam'); bits(p.x, p.gy - 20, 6, ['#fff', '#dfe8ff'], 100, -140, 1); } } } }); if (s.kind == 'treat' && !s.set && s.live) { s.vy = (s.vy || 0) + 1100 * dt; const b = boundsOf(s.pts), g = groundBelow(b.cx, b.cy).y; let d = s.vy * dt; if (b.y1 + d >= g) { d = g - b.y1; s.set = 1; s.gy = g; Snd.play('land'); } s.pts.forEach(p => p[1] += d); } }
  P.strokes = P.strokes.filter(s => !s.gone); if (P.fly) { P.fly.t += dt; if (P.fly.t > 1.2) P.fly = null; }
  P.bits.forEach(b => { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .985; }); P.bits = P.bits.filter(b => b.t < b.life); P.rings.forEach(r => r.t += dt); P.rings = P.rings.filter(r => r.t < .9);
  P.toys.forEach(t => t.sq *= Math.exp(-7 * dt)); if (P.hintT > 0) P.hintT -= dt; if (P.grace > 0) P.grace -= dt;
}
function obstacles(dt) {
  const h = P.h, near = (y, d = 12) => Math.abs(h.y - y) < d && !h.out;
  for (const c of P.creaks) { c.t -= dt; if (near(c.y, 4) && h.g && !h.on && h.x > c.a && h.x < c.b && Math.abs(h.vx) > 30 && c.t <= 0 && !covered(h.x, c.y, 20)) { c.t = .36; Snd.play('creak'); noise(29, h.x, c.y); } }
  for (const t of P.toys) { const hit = near(t.y, 24) && Math.abs(h.x - t.x) < 27 && !(h.on && h.y < t.y - 24); if (hit && !t.on) { t.on = 1; if (!covered(t.x, t.y, 22)) { t.sq = 1; Snd.play(t.k); noise(40, t.x, t.y - 15); } else Snd.play('snow'); } if (!hit) t.on = 0; }
  for (const c of P.clocks) { c.t += dt; const cyc = c.t % 6.2, cov = covered(c.x, c.y, 24); c.cov = cov; const r = cyc > 4.5 && !cov && Math.abs(h.y - c.y) < 140 && Math.abs(h.x - c.x) < 640 && !h.out; if (r) { if (!c.ring) c.n = 0; c.n -= dt; if (c.n <= 0) { c.n = .5; Snd.play('ring'); noise(14, c.x, c.y - 26); } } c.ring = r; if (P.st != 'play') return; }
  for (const d of P.pets) pet(d, dt);
  for (const p of P.pies) if (!p.got && Math.hypot(h.x - p.x, h.y - 42 - p.y) < 50) { p.got = 1; Snd.play('pie'); bits(p.x, p.y, 16, ['#ffe08a', '#fff'], 170, 100); }
  for (const c of P.cps) if (!c.on && near(c.y) && Math.abs(h.x - c.x) < 24) { c.on = 1; P.cp = { x: c.x, y: c.y, out: 0 }; Snd.play('lamp'); bits(c.x, c.y - 28, 12, '#ffe08a', 120, 60); }
  if (!h.hold) for (const s of P.strokes) if (s.kind == 'balloon' && s.live && !s.used) { const b = boundsOf(s.pts); if (Math.abs(h.x - b.cx) < b.w / 2 + 20 && h.y - HH - 26 < b.y1 + 44 && h.y > b.y0 + 10) { s.used = 1; s.time = 5.4; h.hold = s; h.g = 0; h.on = null; Snd.play('pop'); break; } }
}
function pet(d, dt) {
  const h = P.h; d.t += dt; const seg = P.G.slabs[d.f].find(s => d.x >= s.x && d.x <= s.x + s.w) || { x: d.a, w: d.b - d.a };
  if (d.mood == 'happy') { d.dir = h.x > d.x ? 1 : -1; return; } if (d.mood == 'eat') { if (d.t > .5 && !d.m) { d.m = 1; Snd.play('munch'); } if (d.t > 1.5) { d.food.gone = 1; d.mood = 'happy'; bits(d.x, d.y - 60, 10, '#ff8fae', 90, -60, 1.1); Snd.play('pie'); } return; }
  const food = P.strokes.find(s => s.kind == 'treat' && s.set && Math.abs(s.gy - d.y) < 30 && !s.gone && (() => { const b = boundsOf(s.pts); return Math.abs(b.cx - d.x) < 760 && b.cx > seg.x - 20 && b.cx < seg.x + seg.w + 20; })());
  if (food) { const b = boundsOf(food.pts), to = b.cx + (d.x < b.cx ? -34 : 34); d.dir = b.cx > d.x ? 1 : -1; d.mood = 'walk'; const s = to - d.x; if (Math.abs(s) < 5) { d.mood = 'eat'; d.t = 0; d.food = food; } else d.x += Math.sign(s) * Math.min(Math.abs(s), 250 * dt); return; }
  const see = !h.out && !(P.grace > 0) && Math.abs(h.x - d.x) < 215 && Math.abs(h.y - d.y) < 95;
  if (see) { if (d.mood != 'bark') { d.mood = 'bark'; d.t = 0; d.n = .45; } d.dir = h.x > d.x ? 1 : -1; d.n -= dt; if (d.n <= 0) { d.n = .85; Snd.play(d.kind == 'dog' ? 'bark' : 'meow'); noise(33, d.x + d.dir * 30, d.y - 48); } }
  else { d.mood = 'walk'; d.x += d.dir * 55 * dt; if (d.x < d.a) d.dir = 1; if (d.x > d.b) d.dir = -1; }
}

/* ---------- drawing things into the house ---------- */
let pen = null;
const toWorld = (sx, sy) => [(sx - VW / 2) / S + P.cam.x, (sy - VH / 2) / S + P.cam.y];
cv.addEventListener('pointerdown', e => { if (mode != 'play' || pen || e.button) return; e.preventDefault(); Snd.boot(); if (P.st == 'deliver') return; const p = toWorld(e.clientX, e.clientY); pen = { id: e.pointerId, tool, s: null }; cv.setPointerCapture(e.pointerId); if (tool == 'rubber') { rub(p); return; } pen.s = { kind: tool, pts: [p], len: 0, live: 0, col: P.bal++ }; P.strokes.push(pen.s); });
cv.addEventListener('pointermove', e => { if (!pen || e.pointerId != pen.id || !P) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (L.length ? L : [e]).forEach(v => { const p = toWorld(v.clientX, v.clientY); if (pen.tool == 'rubber') return rub(p); addPoint(pen.s, p); }); });
const penUp = e => { if (!pen || e.pointerId != pen.id) return; const s = pen.s; pen = null; if (s && P) finishStroke(s); }; cv.addEventListener('pointerup', penUp); cv.addEventListener('pointercancel', penUp);
function addPoint(s, p) { const q = s.pts[s.pts.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 6 || s.len > 760) return; s.pts.push(p); s.len += d; if (Math.random() < .35) Snd.play('draw'); bits(p[0], p[1], 1, ['#ffe9a6', '#fff'], 60, 60, .5); trimInk(s); }
/* the crayon never runs dry: when the pot is empty the oldest drawing fades away */
function trimInk(keep) { let g = 0; while (inkLeft() < 0 && g++ < 9) { const o = P.strokes.find(s => s != keep && s != P.h.on && s != P.h.hold && s.live); if (!o) break; fade(o); } }
function fade(o) { P.strokes = P.strokes.filter(s => s != o); (o.puffs || o.pts.map(p => ({ x: p[0], y: p[1] }))).forEach((p, i) => i % 3 || bits(p.x, p.y, 1, ['#fff', '#ffe9a6'], 60, 40)); }
function rub(p) { const o = P.strokes.find(s => (s.puffs || s.pts.map(q => ({ x: q[0], y: q[1] }))).some(q => Math.hypot(q.x - p[0], q.y - p[1]) < 24)); if (o && o != P.h.hold) { fade(o); Snd.play('rub'); } }
function smooth(p) { for (let k = 0; k < 2; k++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4] : q); return p; }
function finishStroke(s) {
  const k = s.kind, p0 = s.pts[0];
  if (k == 'cane' || k == 'jelly') { if (s.len < 16) { P.strokes = P.strokes.filter(q => q != s); return; } s.pts = smooth(s.pts); s.live = 1; Snd.play('pop'); }
  if (k == 'snow') { s.puffs = []; const put = (x, y) => { const jx = x + (Math.random() - .5) * 8, g = groundBelow(jx, y), toy = [...P.toys, ...P.clocks].some(t => Math.abs(t.x - jx) < 24 && Math.abs(t.y - g.y) < 9), r = 8 + Math.random() * 6; s.puffs.push({ x: jx, y, vy: 0, r, gy: g.y, gy2: g.y - (toy && Math.random() < .75 ? 10 + Math.random() * 26 : 2 + Math.random() * 3), flue: g.flue, set: 0 }); }; if (s.pts.length < 3) for (let i = 0; i < 5; i++) put(p0[0] + (i - 2) * 9, p0[1]); let acc = 0; for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (acc += d; acc > 8; acc -= 8) { const t = clamp(1 - acc / d, 0, 1); put(lerp(a[0], b[0], t), lerp(a[1], b[1], t)); } } s.live = 1; Snd.play('snow'); }
  if (k == 'treat' || k == 'balloon') { let b = boundsOf(s.pts); if (s.len < 40 || b.w < 12 || b.h < 12) s.pts = circ(p0[0], p0[1], k == 'treat' ? 17 : 32, k == 'treat' ? .8 : 1.15); else { s.pts = smooth(s.pts); const n = Math.max(1, Math.floor(s.pts.length / 26)); s.pts = s.pts.filter((_, i) => i % n == 0); b = boundsOf(s.pts); const m = Math.max(b.w, b.h), lo = k == 'treat' ? 32 : 52, hi = k == 'treat' ? 64 : 120, f = m < lo ? lo / m : m > hi ? hi / m : 1; s.pts = s.pts.map(q => [b.cx + (q[0] - b.cx) * f, b.cy + (q[1] - b.cy) * f]); } s.len = clamp(s.len, 90, 260); s.live = 1; Snd.play('pop'); }
  trimInk(s);
}

/* ---------- hints: a ghost drawing that shows what to do ---------- */
function puzzles() {
  if (P.puz) return P.puz; const L = P.L, a = [], F = FY; const line = (x0, x1, y, arc = 0, n = 14) => Array.from({ length: n + 1 }, (_, i) => [lerp(x0, x1, i / n), y - Math.sin(i / n * Math.PI) * arc]);
  (L.pits || []).forEach(q => a.push({ f: L.n - 1, x0: q[0], x1: q[1], kind: 'cane', pts: line(q[0] - 34, q[1] + 34, F(L.n - 1) - 10, 16) })); (L.creaks || []).forEach(q => a.push({ f: q[0], x0: q[1], x1: q[2], kind: 'snow', pts: line(q[1] - 8, q[2] + 8, F(q[0]) - 96, 8) }));
  const cl = []; [...(L.toys || []), ...(L.clocks || [])].sort((p, q) => p[0] - q[0] || p[1] - q[1]).forEach(t => { const e = cl[cl.length - 1]; if (e && e[0] == t[0] && t[1] - e[2] < 90) e[2] = t[1]; else cl.push([t[0], t[1], t[1]]); }); cl.forEach(q => a.push({ f: q[0], x0: q[1] - 24, x1: q[2] + 24, kind: 'snow', pts: line(q[1] - 30, q[2] + 30, F(q[0]) - 104, 8) }));
  (L.blocks || []).forEach(q => { const near = q[4] > 0 ? q[1] - 62 : q[1] + q[2] + 62; a.push({ f: q[0], x0: q[1], x1: q[1] + q[2], kind: 'jelly', pts: line(near - 42, near + 42, F(q[0]) - 8, -4) }); });
  (L.holes || []).forEach(q => { if ((L.lands || []).some(l => l[0] == q[0] && l[1] == q[1])) return; const m = (q[1] + q[2]) / 2; a.push(L.tools >= 5 ? { f: q[0] + 1, x0: m - 50, x1: m + 50, up: 1, kind: 'balloon', pts: [...circ(m, F(q[0] + 1) - 140, 32), [m + 32, F(q[0] + 1) - 140]] } : { f: q[0] + 1, x0: m - 50, x1: m + 50, up: 1, kind: 'jelly', pts: line(m - 55, m + 55, F(q[0] + 1) - 8, -4) }); });
  return P.puz = a;
}
function currentHint() {
  const h = P.h, L = P.L; if (h.out) return P.fire > .3 ? { kind: 'snow', pts: Array.from({ length: 24 }, (_, i) => [L.chim[0] + Math.sin(i * 1.3) * 26, P.G.chimTop - 96 + i * 1.6]), first: 'fire' } : null;
  let best = null, bd = 470; for (const z of puzzles()) { if (Math.abs(h.y - FY(z.f)) > 130 || h.y > FY(z.f) + 20) continue; const d = h.x < z.x0 ? z.x0 - h.x : h.x > z.x1 ? h.x - z.x1 : 0, ahead = (z.x0 + z.x1) / 2 > h.x == h.dir > 0; if (!ahead && d > 60) continue; if (P.strokes.some(s => s.live && s.kind == z.kind && (s.puffs || s.pts.map(q => ({ x: q[0], y: q[1] }))).some(q => q.x > z.x0 - 60 && q.x < z.x1 + 60 && Math.abs(q.y - FY(z.f)) < 190))) continue; if (d < bd) { bd = d; best = z; } }
  for (const d of P.pets) if (d.mood == 'walk' || d.mood == 'bark') { const dd = Math.abs(d.x - h.x); if (Math.abs(d.y - h.y) < 60 && dd < 520 && dd < bd + 60 && (d.x > h.x) == (h.dir > 0) && !P.strokes.some(s => s.kind == 'treat')) { const g = P.G.slabs[d.f].find(q => d.x >= q.x && d.x <= q.x + q.w) || { x: d.a, w: d.b - d.a }, m = clamp(d.x + (h.x < d.x ? -1 : 1) * Math.min(150, dd * .5), g.x + 34, g.x + g.w - 34); return { kind: 'treat', pts: [...circ(m, d.y - 80, 20, .8), [m + 20, d.y - 80]], pet: 1 }; } }
  return best;
}
function askHint() { P.hintT = 7; Snd.play('click'); if (!currentHint()) toast(P.h.out ? 'Hop onto the chimney!' : 'Keep going to the tree!', 2); }
