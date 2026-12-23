/* art.js: every picture in the game is painted here with canvas shapes. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function lg(c, x0, y0, x1, y1, ...s) { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; }
function rg(c, x, y, r, ...s) { const g = c.createRadialGradient(x, y, 0, x, y, r); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; }
function box(c, x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function ell(c, x, y, a, b, f, rot = 0) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); }
function poly(c, pts, f) { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
function ln(c, x0, y0, x1, y1, w, s) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
function star(c, x, y, r, f, n = 5, k = .45, rot = -Math.PI / 2) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
/* mix two hex colours */
function mix(a, b, t) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); }
const dark = (h, t = .3) => mix(h, '#1a1038', t), lite = (h, t = .3) => mix(h, '#fff6df', t);

/* soft round glow pictures, made once for each colour */
const glowCache = {};
function glow(col) { if (!glowCache[col]) { const c = mk(128, 128), g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, `rgba(${col},1)`); r.addColorStop(.35, `rgba(${col},.55)`); r.addColorStop(.7, `rgba(${col},.15)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); glowCache[col] = c; } return glowCache[col]; }
function addGlow(c, x, y, r, col, a = 1) { c.globalAlpha = a; c.drawImage(glow(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

/* ---------- sky, hills and village ---------- */
function paintSky(w, h) {
  const cv = mk(w, h), c = cv.getContext('2d'), R = rng(7);
  c.fillStyle = lg(c, 0, 0, 0, h, '#0d1546', '#1c2f7c', '#3d56a8', '#8a86c9', '#e8b3c0'); c.fillRect(0, 0, w, h);
  // northern lights
  const Q = 6, au = mk(w / Q + 2, h / Q + 2), a2 = au.getContext('2d');
  for (let k = 0; k < 3; k++) {
    const y0 = h * (.12 + k * .09), col = ['110,240,200', '130,190,255', '200,150,255'][k];
    for (let x = 0; x < w + Q; x += Q) {
      const t = x / w, y = y0 + Math.sin(t * 5 + k * 2) * h * .06 + Math.sin(t * 13 + k) * h * .02, len = h * (.16 + .08 * Math.sin(t * 9 + k * 3));
      const a = .3 * (.5 + .5 * Math.sin(t * 7 + k * 1.7)), g = a2.createLinearGradient(0, (y - len) / Q, 0, y / Q);
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.8, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); a2.fillStyle = g; a2.fillRect(x / Q | 0, (y - len) / Q, 1, len / Q);
    }
  }
  c.imageSmoothingQuality = 'high'; c.drawImage(au, 0, 0, au.width * Q, au.height * Q);
  for (let i = 0; i < w * h / 5200; i++) { const y = R() * R() * h * .8; c.globalAlpha = .35 + R() * .65; const r = R() < .06 ? 1.8 : .5 + R() * .8; ell(c, R() * w, y, r, r, '#fff8e0'); }
  c.globalAlpha = 1; return cv;
}
function paintMoon(r) {
  const cv = mk(r * 6, r * 6), c = cv.getContext('2d'), m = r * 3;
  c.fillStyle = rg(c, m, m, m, 'rgba(255,240,200,.55)', 'rgba(255,226,190,.22)', 'rgba(200,190,255,.08)', 'rgba(200,190,255,0)'); c.fillRect(0, 0, r * 6, r * 6);
  c.save(); c.beginPath(); c.arc(m, m, r, 0, TAU); c.clip(); c.fillStyle = lg(c, m - r, m - r, m + r, m + r, '#fffdf0', '#ffeec2', '#f3cf9c'); c.fillRect(0, 0, r * 6, r * 6);
  [[-.35, -.2, .2], [.3, .25, .26], [.1, -.5, .12], [-.25, .45, .15], [.52, -.18, .1]].forEach(q => { ell(c, m + q[0] * r, m + q[1] * r, q[2] * r, q[2] * r, 'rgba(222,178,130,.38)'); ell(c, m + q[0] * r + 2, m + q[1] * r + 2, q[2] * r * .85, q[2] * r * .85, 'rgba(255,240,205,.5)'); });
  c.restore(); return cv;
}
function pine(c, x, y, h, col, snow) {
  box(c, x - h * .04, y - h * .12, h * .08, h * .14, 0, dark(col, .5));
  for (let i = 0; i < 4; i++) {
    const w = h * (.30 - i * .06), yy = y - h * (.08 + i * .21), t = yy - h * .33;
    c.fillStyle = lg(c, x - w, 0, x + w, 0, lite(col, .12), col, dark(col, .3)); c.beginPath(); c.moveTo(x, t); c.quadraticCurveTo(x + w * .35, yy - h * .1, x + w, yy); c.quadraticCurveTo(x + w * .5, yy + h * .035, x, yy + h * .02); c.quadraticCurveTo(x - w * .5, yy + h * .035, x - w, yy); c.quadraticCurveTo(x - w * .35, yy - h * .1, x, t); c.fill();
    if (snow) { c.fillStyle = snow; c.beginPath(); c.moveTo(x, t); c.quadraticCurveTo(x - w * .35, yy - h * .1, x - w, yy); c.quadraticCurveTo(x - w * .62, yy - h * .055, x - w * .4, yy - h * .02); c.quadraticCurveTo(x - w * .2, yy - h * .09, x, yy - h * .07); c.quadraticCurveTo(x + w * .08, yy - h * .16, x + w * .25, yy - h * .13); c.quadraticCurveTo(x + w * .12, yy - h * .22, x, t); c.fill(); }
  }
}
function tinyHouse(c, x, y, s, col, lit, R) {
  const w = 46 * s, h = 30 * s;
  c.fillStyle = lg(c, x - w / 2, 0, x + w / 2, 0, lite(col, .1), dark(col, .25)); c.fillRect(x - w / 2, y - h, w, h);
  box(c, x + w * .2, y - h - 24 * s, 8 * s, 18 * s, 0, dark(col, .4));
  poly(c, [[x - w * .62, y - h + 2], [x, y - h - 24 * s], [x + w * .62, y - h + 2]], '#eef2ff'); poly(c, [[x, y - h - 24 * s], [x + w * .62, y - h + 2], [x + w * .2, y - h + 2]], '#b9c4ee');
  if (lit) [-.3, .02, .3].forEach(k => { if (R() < .8) { box(c, x + k * w - 4 * s, y - h * .72, 8 * s, 11 * s, 2, '#ffd980'); } });
}
/* one long tile of hills that repeats sideways */
function paintHills(w, h, k) {
  const cv = mk(w, h), c = cv.getContext('2d'), R = rng(50 + k), P = [['#7d86cf', '#a9a8df'], ['#5d74c4', '#93a6e4'], ['#a9bdf0', '#dfe8ff']][k];
  const f = x => h * (.42 + .12 * Math.sin(x / w * TAU * 2 + k * 2) + .06 * Math.sin(x / w * TAU * 5 + k));
  const trees = [], homes = [];
  if (k < 2) for (let i = 0; i < 26 + k * 8; i++) trees.push([R() * w, .5 + R() * .7]);
  if (k == 1) for (let i = 0; i < 9; i++) homes.push([60 + i * (w - 100) / 9 + R() * 40, R()]);
  trees.sort((a, b) => a[1] - b[1]);
  const tcol = ['#5a66b4', '#34508f', '#2d4a80'][k];
  trees.forEach(t => { for (const o of [0, -w, w]) pine(c, t[0] + o, f(t[0]) + 8, (k ? 92 : 52) * t[1], tcol, ['#9aa3dd', '#bccaf2'][k]); });
  c.fillStyle = lg(c, 0, h * .25, 0, h, P[1], P[0]); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, f(x)); c.lineTo(w, h); c.fill();
  homes.forEach(t => tinyHouse(c, t[0], f(t[0]) + 14, .8 + t[1] * .4, ['#8a5a86', '#7a4f6e', '#54629c'][Math.floor(t[1] * 3)], true, R));
  if (k == 2) { c.globalAlpha = .5; for (let i = 0; i < 60; i++) { const x = R() * w; ell(c, x, f(x) + 20 + R() * h * .5, 30 + R() * 60, 3 + R() * 5, R() < .5 ? '#fff' : '#a5b6ea'); } c.globalAlpha = 1; }
  return cv;
}

/* ---------- wallpaper and rooms ---------- */
const STYLES = {
  holly: { wall: '#d2574a', pat: '#e98468', acc: '#5fa36c', wains: '#f5dfbd', floor: '#b9763f' },
  pine: { wall: '#4c9a7c', pat: '#74b996', acc: '#f0cf72', wains: '#f1dcb4', floor: '#a9683a' },
  stars: { wall: '#5879cf', pat: '#7d9ae4', acc: '#ffe08a', wains: '#f8ead2', floor: '#c48a52' },
  plum: { wall: '#a45c9b', pat: '#c583ba', acc: '#ffd2c4', wains: '#f0d3dd', floor: '#9b5d44' },
  mustard: { wall: '#e2a748', pat: '#f1c475', acc: '#c8573c', wains: '#93583b', floor: '#8c4f31' },
  tile: { wall: '#dcebe6', pat: '#8cc7c3', acc: '#e4685b', wains: '#54a3a4', floor: '#d8b98a' },
  stone: { wall: '#a7a1bb', pat: '#8a84a4', acc: '#c9c3d8', wains: '#857ea0', floor: '#7d7694' },
  wood: { wall: '#c98b55', pat: '#a96b3b', acc: '#e2ac74', wains: '#a5683c', floor: '#8b5130' }
};
function paintWall(c, x, y, w, h, st, R, key) {
  const S = STYLES[st]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = lg(c, 0, y, 0, y + h, lite(S.wall, .06), S.wall, dark(S.wall, .1)); c.fillRect(x, y, w, h);
  if (st == 'holly') for (let j = 0; j < 7; j++) for (let i = 0; i < w / 44 + 1; i++) { const X = x + i * 44 + (j % 2) * 22, Y = y + j * 30 + 12; ell(c, X - 5, Y, 6, 2.8, S.acc, .5); ell(c, X + 5, Y, 6, 2.8, S.acc, -.5); ell(c, X, Y - 1, 2.3, 2.3, '#ffe2a8'); }
  if (st == 'pine') for (let X = x; X < x + w; X += 36) { c.fillStyle = S.pat; c.fillRect(X, y, 16, h); c.fillStyle = 'rgba(240,207,114,.55)'; c.fillRect(X + 24, y, 2, h); }
  if (st == 'stars') for (let j = 0; j < 7; j++) for (let i = 0; i < w / 50 + 1; i++) { const X = x + i * 50 + (j % 2) * 25, Y = y + j * 32 + 14; if ((i + j) % 3) star(c, X, Y, 5, S.acc); else { c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(X, Y, 7, .6, 5.2); c.arc(X + 3, Y - 1, 5, 4.9, .9, true); c.fill(); } }
  if (st == 'plum') for (let j = 0; j < 5; j++) for (let i = 0; i < w / 56 + 1; i++) { const X = x + i * 56 + (j % 2) * 28, Y = y + j * 46 + 20; c.strokeStyle = S.pat; c.lineWidth = 2.4; c.beginPath(); c.ellipse(X, Y, 11, 18, 0, 0, TAU); c.stroke(); ell(c, X, Y, 4, 9, S.pat); ell(c, X, Y - 24, 3, 3, S.acc); }
  if (st == 'mustard') for (let X = x; X < x + w; X += 48) { c.fillStyle = S.pat; c.fillRect(X, y, 24, h); for (let Y = y + 14; Y < y + h; Y += 34) { ell(c, X + 36, Y, 4, 4, S.acc); ell(c, X + 36, Y + 8, 1.5, 5, '#7e8a42'); } }
  if (st == 'tile') { c.strokeStyle = '#b9d3cd'; c.lineWidth = 2; for (let X = x; X < x + w; X += 30) ln(c, X, y, X, y + h, 2, '#bfd8d2'); for (let Y = y; Y < y + h; Y += 30) ln(c, x, Y, x + w, Y, 2, '#bfd8d2'); for (let j = 0; j < 8; j++) for (let i = 0; i < w / 30; i++) if ((i * 3 + j * 5) % 7 == 0) { box(c, x + i * 30 + 3, y + j * 30 + 3, 24, 24, 2, S.pat); star(c, x + i * 30 + 15, y + j * 30 + 15, 9, '#f6fffc', 8, .5); } }
  if (st == 'stone') for (let j = 0; j < 8; j++) for (let X = x - (j % 2) * 34; X < x + w; X += 68) { const t = R(); box(c, X + 2, y + j * 30 + 2, 64, 26, 5, t < .3 ? '#b7b1ca' : t < .6 ? '#a19ab6' : '#aca6c0'); c.fillStyle = 'rgba(255,250,255,.22)'; c.fillRect(X + 6, y + j * 30 + 3, 56, 2.5); }
  if (st == 'wood') for (let j = 0; j < 8; j++) { const Y = y + j * 30; c.fillStyle = lg(c, 0, Y, 0, Y + 30, '#dca066', '#c58550', '#9a5f35'); c.fillRect(x, Y, w, 29); for (let i = 0; i < w / 120; i++) { const X = x + R() * w; ell(c, X, Y + 14, 7, 4, 'rgba(120,68,35,.5)'); ln(c, X + 14, Y + 8 + R() * 12, X + 60, Y + 8 + R() * 12, 1.2, 'rgba(120,68,35,.35)'); } }
  // wainscot panels
  if (st != 'stone' && st != 'wood') {
    const wy = y + h - 74; c.fillStyle = lg(c, 0, wy, 0, wy + 74, S.wains, dark(S.wains, .12)); c.fillRect(x, wy, w, 74);
    for (let X = x + 8; X < x + w - 12; X += 58) { box(c, X, wy + 16, 48, 44, 4, dark(S.wains, .14)); box(c, X + 2, wy + 18, 46, 42, 3, lite(S.wains, .25)); }
    box(c, x, wy - 4, w, 9, 0, lite(S.wains, .4)); c.fillStyle = 'rgba(40,15,50,.22)'; c.fillRect(x, wy + 5, w, 4);
  }
  c.fillStyle = dark(S.wains, .2); c.fillRect(x, y + h - 10, w, 10);
  c.fillStyle = lite(S.wains, .3); c.fillRect(x, y, w, 9); c.fillStyle = 'rgba(40,15,50,.28)'; c.fillRect(x, y + 9, w, 6);
  c.restore();
}
/* green garland with lights; returns where the bulbs are so they can glow */
function garland(c, x0, x1, y, sag, out) {
  const n = Math.max(1, Math.round((x1 - x0) / 130)), w = (x1 - x0) / n, R = rng(x0 * 3 + y);
  for (let i = 0; i < n; i++) for (let t = 0; t <= 1; t += .045) { const X = x0 + (i + t) * w, Y = y + sag * 4 * t * (1 - t); for (let k = 0; k < 4; k++) { const a = R() * TAU; ln(c, X, Y, X + Math.cos(a) * 9, Y + Math.sin(a) * 7, 2.6, k < 2 ? '#2f7d4c' : '#56a861'); } }
  const col = ['255,90,70', '255,210,90', '110,200,255', '140,240,140'];
  for (let i = 0; i < n; i++) { for (let t = .12; t < 1; t += .19) { const X = x0 + (i + t) * w, Y = y + sag * 4 * t * (1 - t) + 5, k = Math.floor(R() * 4); ell(c, X, Y, 3.6, 4.6, `rgb(${col[k]})`); out.push([X, Y, col[k], R() * 6]); } bow(c, x0 + i * w + 2, y, .8); }
}
function bow(c, x, y, s, col = '#d92f3c') { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [[-3, 2], [-10, 20], [-3, 17], [0, 4]], dark(col, .2)); poly(c, [[3, 2], [10, 20], [3, 17], [0, 4]], dark(col, .2)); ell(c, -8, 0, 8.5, 5.5, col, .3); ell(c, 8, 0, 8.5, 5.5, col, -.3); ell(c, -8, 0, 4, 2.2, dark(col, .3), .3); ell(c, 8, 0, 4, 2.2, dark(col, .3), -.3); ell(c, 0, 0, 4, 4, lite(col, .25)); c.restore(); }

/* ---------- furniture: (0,0) is the middle of the bottom edge ---------- */
const shadow = (c, w) => ell(c, 4, 0, w * .56, 6, 'rgba(30,10,45,.28)');
const books = (c, x, y, w, h, R) => { let X = x; const P = ['#d8574b', '#e9b44c', '#4f8fc0', '#6aa86f', '#a565a0', '#f0dcb4', '#3f5f94']; while (X < x + w - 7) { const bw = 5 + R() * 6, bh = h * (.65 + R() * .33), k = P[Math.floor(R() * 7)]; box(c, X, y - bh, bw, bh, 1, k); c.fillStyle = 'rgba(255,240,200,.6)'; c.fillRect(X + 1, y - bh * .8, bw - 2, 2); X += bw + .8; } };
const FLOOR = {
  armchair: { w: 104, h: 100, d(c, R, S) { const k = ['#c64c4a', '#3f8c86', '#d08a3a'][Math.floor(R() * 3)]; shadow(c, 100); box(c, -40, -98, 80, 80, 24, lg(c, -40, 0, 40, 0, lite(k, .1), dark(k, .15))); box(c, -34, -44, 68, 26, 8, lite(k, .18)); box(c, -52, -60, 24, 54, 11, lite(k, .06)); box(c, 28, -60, 24, 54, 11, dark(k, .12)); box(c, -48, -22, 96, 16, 5, dark(k, .22)); [[-40], [34]].forEach(q => box(c, q[0], -8, 7, 8, 2, '#5a3320')); [-16, 0, 16].forEach((q, i) => ell(c, q, -72 - (i % 2) * 8, 2.4, 2.4, dark(k, .35))); } },
  sofa: { w: 176, h: 88, d(c, R) { const k = ['#4b7fb8', '#7a9a52', '#b5597f'][Math.floor(R() * 3)]; shadow(c, 170); box(c, -76, -86, 152, 72, 20, lg(c, 0, -86, 0, 0, lite(k, .14), dark(k, .1))); box(c, -66, -44, 64, 26, 9, lite(k, .24)); box(c, 2, -44, 64, 26, 9, lite(k, .2)); box(c, -88, -58, 26, 52, 12, lite(k, .1)); box(c, 62, -58, 26, 52, 12, dark(k, .14)); box(c, -82, -22, 164, 15, 5, dark(k, .22)); c.save(); c.translate(-46, -50); c.rotate(.3); box(c, -14, -14, 28, 28, 6, '#f1c65c'); star(c, 0, 0, 9, '#fff3cf'); c.restore(); box(c, 34, -62, 26, 26, 6, '#e8665a'); } },
  bookcase: { w: 116, h: 172, d(c, R) { shadow(c, 110); box(c, -56, -172, 112, 172, 4, lg(c, -56, 0, 56, 0, '#a5673a', '#7a4527')); for (let i = 0; i < 4; i++) { const y = -164 + i * 40; box(c, -49, y, 98, 35, 2, '#4d2a20'); books(c, -46, y + 34, i % 2 ? 60 : 92, 30, R); if (i % 2) { ell(c, 28, y + 22, 11, 12, '#7fb8d8'); ell(c, 25, y + 18, 4, 5, '#c7e8f5'); } } box(c, -60, -177, 120, 9, 3, '#bd7c49'); } },
  dresser: { w: 116, h: 92, d(c, R) { shadow(c, 110); box(c, -54, -86, 108, 80, 6, lg(c, 0, -86, 0, 0, '#ead2a4', '#c9a16a')); for (let i = 0; i < 3; i++) { box(c, -47, -78 + i * 24, 94, 20, 4, '#f6e3be'); ell(c, -20, -68 + i * 24, 3, 3, '#a5673a'); ell(c, 20, -68 + i * 24, 3, 3, '#a5673a'); } box(c, -58, -92, 116, 8, 3, '#b98852'); box(c, -40, -122, 28, 32, 4, '#c9873c'); box(c, -36, -118, 20, 24, 2, '#bfe0ea'); ell(c, 24, -104, 11, 13, '#e2675c'); for (let i = 0; i < 5; i++) ell(c, 24 + Math.cos(i * 1.3) * 10, -122 + Math.sin(i * 1.3) * 7, 6, 6, i % 2 ? '#fff' : '#ffd1c9'); } },
  lamp: { w: 60, h: 156, light: [0, -132, 210, '255,196,120'], d(c, R) { shadow(c, 44); box(c, -18, -6, 36, 6, 3, '#6d3d26'); box(c, -2.5, -120, 5, 116, 2, '#a5673a'); c.fillStyle = lg(c, 0, -156, 0, -112, '#fff3c9', '#ffcf7d'); c.beginPath(); c.moveTo(-16, -156); c.lineTo(16, -156); c.lineTo(30, -114); c.lineTo(-30, -114); c.fill(); box(c, -31, -117, 62, 5, 2, '#d9714a'); } },
  plant: { w: 56, h: 84, d(c) { shadow(c, 46); poly(c, [[-18, -30], [18, -30], [13, 0], [-13, 0]], '#cc6b45'); box(c, -21, -34, 42, 8, 3, '#e08358'); for (let i = 0; i < 9; i++) { const a = -Math.PI * (.12 + i * .095); ell(c, Math.cos(a) * 16, -46 + Math.sin(a) * 22, 17, 7, i % 2 ? '#3f8a55' : '#5cab66', a); } for (let i = 0; i < 3; i++) star(c, -14 + i * 14, -62 - (i % 2) * 12, 11, '#e03b45', 6, .42); } },
  clock: { w: 62, h: 184, d(c) { shadow(c, 56); box(c, -28, -184, 56, 184, 6, lg(c, -28, 0, 28, 0, '#93532e', '#673621')); box(c, -32, -188, 64, 10, 5, '#b06f3f'); box(c, -32, -10, 64, 10, 3, '#b06f3f'); ell(c, 0, -152, 22, 22, '#e3b45b'); ell(c, 0, -152, 18, 18, '#fff5da'); ln(c, 0, -152, 0, -165, 2.4, '#4a2a2a'); ln(c, 0, -152, 4, -160, 2.4, '#4a2a2a'); box(c, -16, -122, 32, 92, 5, '#3c201a'); ln(c, 0, -122, 5, -62, 2, '#e3b45b'); ell(c, 5, -58, 9, 9, '#f2cd72'); } },
  table: { w: 140, h: 100, d(c) { shadow(c, 124); [-52, 44].forEach(x => box(c, x, -60, 9, 60, 3, '#8a4f2d')); box(c, -68, -70, 136, 12, 5, '#c07c46'); c.fillStyle = '#e4594f'; c.beginPath(); c.moveTo(-44, -71); c.lineTo(44, -71); c.lineTo(50, -48); for (let i = 0; i < 5; i++) c.quadraticCurveTo(40 - i * 20, -38, 30 - i * 20, -48); c.fill(); box(c, -30, -100, 18, 30, 3, 'rgba(230,245,255,.8)'); box(c, -28, -92, 14, 21, 2, '#fffdf4'); ell(c, 16, -73, 24, 5, '#fff'); [4, 16, 28].forEach(x => ell(c, x, -79, 8, 6, '#d99a4c')); } },
  stove: { w: 108, h: 112, light: [0, -34, 90, '255,140,60'], d(c) { shadow(c, 100); box(c, -50, -96, 100, 92, 8, lg(c, -50, 0, 50, 0, '#5a6076', '#3a3e54')); box(c, -54, -100, 108, 10, 4, '#7d849c'); box(c, -36, -62, 72, 44, 6, '#22202e'); box(c, -31, -57, 62, 34, 4, '#ff9a48'); for (let i = 0; i < 4; i++) ell(c, -22 + i * 15, -30, 7, 11, '#ffd668'); [-32, -12, 8, 28].forEach(x => ell(c, x, -78, 5, 5, '#e0e4f0')); box(c, -30, -126, 44, 26, 8, '#d9534a'); box(c, -34, -128, 52, 6, 3, '#f07b69'); ell(c, -8, -131, 4, 4, '#3a2a2a'); } },
  sink: { w: 150, h: 100, d(c) { shadow(c, 144); box(c, -72, -84, 144, 80, 5, '#f3e7cf'); [-66, 4].forEach(x => { box(c, x, -72, 62, 60, 4, '#dcc9a5'); box(c, x + 4, -68, 54, 52, 3, '#f8eed9'); }); ell(c, -10, -44, 3, 3, '#a5673a'); ell(c, 12, -44, 3, 3, '#a5673a'); box(c, -76, -92, 152, 11, 4, '#8ea6b4'); c.strokeStyle = '#d5dee6'; c.lineWidth = 6; c.beginPath(); c.moveTo(-6, -92); c.lineTo(-6, -116); c.arc(6, -116, 12, Math.PI, 0); c.stroke(); box(c, 34, -108, 22, 16, 3, '#6aa8d0'); box(c, 40, -114, 20, 8, 3, '#8cc4e2'); } },
  fridge: { w: 78, h: 168, d(c, R) { shadow(c, 74); box(c, -36, -168, 72, 164, 12, lg(c, -36, 0, 36, 0, '#bfe6dc', '#82bfb5')); ln(c, -36, -112, 36, -112, 3, '#5f9f97'); box(c, 22, -146, 5, 24, 2, '#f4fffb'); box(c, 22, -100, 5, 36, 2, '#f4fffb'); box(c, -24, -98, 26, 20, 1, '#fff'); star(c, -11, -88, 7, '#e55b50'); box(c, -20, -72, 22, 24, 1, '#ffeeb0'); ell(c, -9, -60, 6, 6, '#5c96cf'); } },
  toybox: { w: 98, h: 74, d(c) { shadow(c, 92); ell(c, -20, -56, 15, 15, '#b97b48'); ell(c, -32, -68, 6, 6, '#b97b48'); ell(c, -8, -68, 6, 6, '#b97b48'); ell(c, -20, -52, 7, 5, '#e2b27c'); ell(c, -25, -59, 2, 2, '#2a1a1a'); ell(c, -15, -59, 2, 2, '#2a1a1a'); ell(c, 18, -54, 14, 14, '#5fa8dd'); ell(c, 18, -54, 14, 5, '#fff3cf', .4); box(c, -45, -46, 90, 44, 5, lg(c, 0, -46, 0, 0, '#ef7a5f', '#cc4f43')); box(c, -48, -50, 96, 9, 4, '#ffd36f'); ['A', 'B', 'C'].forEach((t, i) => { c.fillStyle = '#fff3cf'; c.font = '800 20px Grandstander,sans-serif'; c.textAlign = 'center'; c.fillText(t, -26 + i * 26, -15); }); } },
  horse: { w: 112, h: 98, d(c) { c.strokeStyle = '#c64c4a'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.arc(0, -70, 72, .9, Math.PI - .9); c.stroke(); [-24, 18].forEach(x => ln(c, x, -40, x * 1.35, -10, 8, '#e8cfa3')); ell(c, -2, -50, 34, 17, '#f4dfb8'); poly(c, [[16, -56], [34, -92], [50, -78], [34, -44]], '#f4dfb8'); ell(c, 44, -82, 15, 9, '#f4dfb8', .4); poly(c, [[30, -98], [22, -60], [12, -58], [22, -90]], '#a5532f'); ell(c, 42, -86, 2, 2, '#33202a'); c.strokeStyle = '#a5532f'; c.lineWidth = 7; c.beginPath(); c.moveTo(-34, -54); c.quadraticCurveTo(-52, -52, -50, -30); c.stroke(); box(c, -16, -68, 26, 14, 6, '#4b8f6a'); } },
  dolls: { w: 100, h: 126, d(c) { shadow(c, 92); box(c, -42, -80, 84, 80, 2, '#ffd9cf'); poly(c, [[-50, -78], [0, -126], [50, -78]], '#d9534a'); ln(c, -42, -40, 42, -40, 4, '#fff'); ln(c, 0, -80, 0, 0, 4, '#fff'); [[-32, -70, '#7fb8d8'], [10, -70, '#f1c65c'], [-32, -32, '#8cc98c'], [10, -32, '#c58cc0']].forEach(q => box(c, q[0], q[1], 22, 24, 2, q[2])); star(c, 0, -96, 9, '#ffe9a6'); } },
  desk: { w: 140, h: 118, light: [36, -104, 110, '255,205,130'], d(c, R) { shadow(c, 130); box(c, -64, -66, 36, 62, 3, '#93532e'); [0, 1, 2].forEach(i => { box(c, -60, -62 + i * 20, 28, 16, 2, '#b06f3f'); ell(c, -46, -54 + i * 20, 2.4, 2.4, '#f2cd72'); }); box(c, 50, -66, 9, 66, 2, '#93532e'); box(c, -70, -74, 140, 11, 4, '#bd7c49'); books(c, -56, -74, 46, 26, R); box(c, 32, -80, 20, 6, 2, '#3f8c66'); ln(c, 42, -80, 42, -100, 3, '#e3b45b'); c.fillStyle = '#4fae83'; c.beginPath(); c.ellipse(42, -100, 22, 13, 0, Math.PI, 0); c.fill(); } },
  piano: { w: 160, h: 122, d(c) { shadow(c, 154); box(c, -76, -112, 152, 108, 5, lg(c, -76, 0, 76, 0, '#7c3f3a', '#4c2433')); box(c, -80, -118, 160, 9, 3, '#a05a4c'); box(c, -78, -62, 156, 18, 3, '#fffdf4'); for (let i = 0; i < 18; i++) { ln(c, -74 + i * 8.7, -62, -74 + i * 8.7, -44, 1, '#cbb'); if (i % 7 != 2 && i % 7 != 6) box(c, -72 + i * 8.7, -62, 5, 10, 1, '#2a1a2a'); } box(c, -26, -100, 24, 28, 1, '#fff3cf'); box(c, 0, -100, 24, 28, 1, '#fff8e4'); [-94, -88, -82].forEach(y => { ln(c, -22, y, -6, y, 1.2, '#876'); ln(c, 4, y, 20, y, 1.2, '#876'); }); } },
  armour: { w: 72, h: 160, d(c) { shadow(c, 60); box(c, -26, -10, 52, 10, 3, '#6d6684'); [-12, 4].forEach(x => box(c, x - 2, -60, 12, 52, 5, '#c3c8dc')); box(c, -22, -118, 44, 62, 14, lg(c, -22, 0, 22, 0, '#eef1fb', '#9298b8')); ell(c, -27, -108, 11, 11, '#d7dbec'); ell(c, 27, -108, 11, 11, '#a7adca'); box(c, -33, -104, 11, 46, 5, '#c3c8dc'); box(c, 22, -104, 11, 46, 5, '#9298b8'); box(c, -15, -148, 30, 30, 11, '#dfe3f2'); box(c, -11, -138, 22, 6, 2, '#2b2740'); poly(c, [[0, -148], [-14, -172], [12, -160]], '#d9434a'); ln(c, 38, -2, 38, -160, 4, '#8a5a3a'); poly(c, [[38, -178], [30, -156], [46, -156]], '#dfe3f2'); } },
  barrel: { w: 66, h: 72, d(c) { shadow(c, 60); c.fillStyle = lg(c, -30, 0, 30, 0, '#c98b55', '#8b5130'); c.beginPath(); c.moveTo(-24, -70); c.quadraticCurveTo(-38, -35, -24, 0); c.lineTo(24, 0); c.quadraticCurveTo(38, -35, 24, -70); c.fill(); [-56, -18].forEach(y => box(c, -30, y, 60, 6, 2, '#6d6684')); ell(c, 0, -70, 24, 6, '#e2ac74'); } }
};
/* wall things: (0,0) is the middle */
const WALL = {
  window: { w: 104, h: 116, light: [0, 40, 190, '120,150,255'], d(c, R) { box(c, -46, -56, 92, 108, 6, '#fff1d6'); c.fillStyle = lg(c, 0, -50, 0, 46, '#1f3182', '#5a73c9', '#c4b4e0'); c.fillRect(-40, -50, 80, 96); for (let i = 0; i < 12; i++) ell(c, -38 + R() * 76, -48 + R() * 60, 1, 1, '#fff'); pine(c, -20 + R() * 40, 48, 44, '#2f4d86', '#c8d5f8'); c.fillStyle = '#f2f6ff'; c.beginPath(); c.moveTo(-40, 46); c.quadraticCurveTo(-16, 26, 6, 38); c.quadraticCurveTo(26, 46, 40, 34); c.lineTo(40, 46); c.fill(); box(c, -3, -50, 6, 96, 0, '#fff1d6'); box(c, -40, -8, 80, 6, 0, '#fff1d6');[[-37, 2], [3, 2], [-37, -48], [3, -48]].forEach(q => { c.fillStyle = 'rgba(255,255,255,.13)'; poly(c, [[q[0] + 4, q[1] + 34], [q[0] + 22, q[1] + 2], [q[0] + 32, q[1] + 2], [q[0] + 12, q[1] + 36]], 'rgba(255,255,255,.14)'); }); const k = ['#d9534a', '#4c9a7c', '#e2a748'][Math.floor(R() * 3)];[-1, 1].forEach(s => { c.fillStyle = lg(c, s * 56, 0, s * 26, 0, k, lite(k, .2)); c.beginPath(); c.moveTo(s * 56, -62); c.lineTo(s * 14, -62); c.quadraticCurveTo(s * 20, -20, s * 48, 0); c.lineTo(s * 50, 58); c.lineTo(s * 58, 58); c.fill(); box(c, s * 50 - 7, -4, 14, 6, 3, '#ffd980'); }); box(c, -62, -66, 124, 8, 4, '#a5673a'); box(c, -52, 50, 104, 9, 3, '#ffe6bd'); } },
  picture: { w: 74, h: 60, d(c, R) { const t = Math.floor(R() * 4); box(c, -34, -27, 68, 54, 4, '#d39a42'); box(c, -30, -23, 60, 46, 2, '#8a5327'); const s = ['#bfe0ea', '#ffe1b8', '#c9d4ff', '#f6d2cf'][t]; box(c, -27, -20, 54, 40, 1, s); if (t == 0) { ell(c, 0, 10, 13, 11, '#fff'); ell(c, 0, -5, 8, 8, '#fff'); poly(c, [[0, -5], [9, -3], [0, -2]], '#f08a3a'); box(c, -7, -17, 14, 6, 1, '#33304a'); } if (t == 1) { ell(c, 0, 6, 13, 12, '#b97b48'); ell(c, 0, 9, 5, 4, '#e24b43'); ln(c, -7, -5, -13, -16, 3, '#7a4527'); ln(c, 7, -5, 13, -16, 3, '#7a4527'); ell(c, -5, 1, 1.7, 1.7, '#211'); ell(c, 5, 1, 1.7, 1.7, '#211'); } if (t == 2) { pine(c, 0, 18, 34, '#3f8a55', '#fff'); } if (t == 3) { bow(c, 0, -4, 1.2); } } },
  wreath: { w: 72, h: 72, d(c) { for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, q = 24 + (i % 3) * 3; ell(c, Math.cos(a) * q, Math.sin(a) * q, 9, 3.4, i % 2 ? '#2f7d4c' : '#5cab66', a + 1 + i % 3); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ell(c, Math.cos(a) * 26, Math.sin(a) * 26, 3.6, 3.6, '#e33e45'); } bow(c, 0, 24, 1.3); } },
  sconce: { w: 40, h: 60, light: [0, -20, 170, '255,176,96'], flame: 1, d(c) { box(c, -9, 0, 18, 26, 6, '#d39a42'); c.strokeStyle = '#d39a42'; c.lineWidth = 4; c.beginPath(); c.arc(0, 4, 12, 0, Math.PI); c.stroke(); box(c, -4, -16, 8, 20, 2, '#fff3cf'); } },
  shelf: { w: 116, h: 60, d(c, R) { box(c, -54, 16, 108, 8, 3, '#a5673a'); poly(c, [[-44, 24], [-34, 24], [-44, 36]], '#7a4527'); poly(c, [[44, 24], [34, 24], [44, 36]], '#7a4527'); books(c, -48, 16, 50, 34, R); ell(c, 18, 6, 10, 11, '#7fc4b6'); ell(c, 40, 2, 9, 14, '#e8a13f'); ell(c, 37, -2, 3, 5, '#ffdc9a'); } },
  stockings: { w: 140, h: 60, d(c) { ln(c, -64, -22, 64, -22, 3, '#8a5327'); ['#d9434a', '#4c9a7c', '#4b7fb8'].forEach((k, i) => { c.save(); c.translate(-42 + i * 42, -20); c.rotate((i - 1) * .06); c.fillStyle = k; c.beginPath(); c.moveTo(-9, 6); c.lineTo(9, 6); c.lineTo(9, 30); c.quadraticCurveTo(26, 34, 22, 46); c.quadraticCurveTo(4, 52, -6, 44); c.quadraticCurveTo(-10, 38, -9, 6); c.fill(); box(c, -12, 0, 24, 11, 5, '#fffaf0'); star(c, 0, 24, 5, '#ffe08a'); c.restore(); }); } },
  shield: { w: 70, h: 80, d(c, R) { ln(c, -28, -34, 28, 34, 4, '#dfe3f2'); ln(c, 28, -34, -28, 34, 4, '#b7bcd4'); c.fillStyle = lg(c, -24, 0, 24, 0, '#d9534a', '#9a2f42'); c.beginPath(); c.moveTo(-24, -28); c.lineTo(24, -28); c.quadraticCurveTo(26, 14, 0, 32); c.quadraticCurveTo(-26, 14, -24, -28); c.fill(); star(c, 0, -4, 14, '#ffd980'); } },
  bunting: { w: 150, h: 40, d(c) { const P = ['#e8665a', '#ffd36f', '#6aa8d0', '#7cc07f', '#c58cc0']; for (let i = 0; i < 6; i++) { const x = -62 + i * 25, y = -10 + Math.sin(i / 5 * Math.PI) * 12; poly(c, [[x - 10, y], [x + 10, y], [x, y + 20]], P[i % 5]); } } }
};
const KINDS = {
  bedroom: [['dresser', 'lamp', 'armchair', 'plant', 'bookcase'], ['window', 'picture', 'wreath', 'shelf']],
  nursery: [['toybox', 'horse', 'dolls', 'lamp', 'dresser'], ['bunting', 'window', 'shelf', 'picture']],
  living: [['armchair', 'lamp', 'sofa', 'clock', 'piano', 'plant', 'bookcase'], ['window', 'picture', 'stockings', 'wreath']],
  kitchen: [['stove', 'sink', 'table', 'fridge', 'plant'], ['window', 'shelf', 'picture']],
  library: [['bookcase', 'desk', 'bookcase', 'armchair', 'clock', 'lamp'], ['picture', 'window', 'sconce', 'wreath']],
  hall: [['plant', 'clock', 'table', 'armchair', 'lamp'], ['sconce', 'picture', 'window', 'wreath']],
  castle: [['armour', 'barrel', 'armour', 'bookcase', 'table'], ['sconce', 'shield', 'window', 'sconce', 'wreath']]
};

/* ---------- bricks, floors and the whole house, painted once ---------- */
function bricks(c, x, y, w, h, col, R) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = dark(col, .45); c.fillRect(x, y, w, h); for (let j = 0; j < h / 13 + 1; j++) for (let X = x - (j % 2) * 14; X < x + w; X += 28) { const t = R(); box(c, X + 1, y + j * 13 + 1, 26, 11, 2, t < .33 ? lite(col, .12) : t < .66 ? col : dark(col, .12)); c.fillStyle = 'rgba(255,235,210,.16)'; c.fillRect(X + 2, y + j * 13 + 1.5, 23, 2); } c.restore(); }
function planks(c, x, w, y, h, col, R) { c.fillStyle = lg(c, 0, y, 0, y + h, lite(col, .25), col, dark(col, .4)); c.fillRect(x, y, w, h); c.fillStyle = lite(col, .5); c.fillRect(x, y, w, 2.5); for (let X = x + 20 + R() * 40; X < x + w; X += 46 + R() * 50) { ln(c, X, y + 1, X, y + 9, 1.4, dark(col, .5)); ell(c, X + 5, y + 5, 1.1, 1.1, dark(col, .5)); } c.fillStyle = 'rgba(30,8,40,.3)'; c.fillRect(x, y + h - 5, w, 5); }
function snowCap(c, pts, th, R) { // thick snow on a line, with soft drips
  c.fillStyle = lg(c, 0, Math.min(...pts.map(p => p[1])) - th, 0, Math.max(...pts.map(p => p[1])) + th, '#ffffff', '#dfe8ff', '#b3c3f2');
  c.beginPath(); pts.forEach((p, i) => { if (!i) c.moveTo(p[0], p[1] - 2); else c.lineTo(p[0], p[1]); });
  for (let i = pts.length - 1; i > 0; i--) { const a = pts[i], b = pts[i - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 46)); if (i == pts.length - 1) c.lineTo(a[0], a[1] + th * .8); for (let k = 0; k < n; k++) { const t = (k + 1) / n, X = lerp(a[0], b[0], t), Y = lerp(a[1], b[1], t), pX = lerp(a[0], b[0], t - .5 / n), pY = lerp(a[1], b[1], t - .5 / n); c.quadraticCurveTo(pX, pY + th * (1.35 + R() * 1.1), X, Y + th * (.45 + R() * .3)); } }
  c.closePath(); c.fill();
}
const FY = f => (f + 1) * 250;
function paintHouse(L, G, sc) {
  const X0 = -170, Y0 = -330, W = L.W, Yb = FY(L.n - 1), w = W + 340, h = Yb + 190 - Y0;
  const cv = mk(w * sc, h * sc), c = cv.getContext('2d'), R = rng(L.seed || 11);
  c.scale(sc, sc); c.translate(-X0, -Y0); c.lineCap = 'round'; c.lineJoin = 'round';
  const castle = L.castle, wc = L.wall, rc = L.roof, bulbs = [], lights = [];
  const cx = L.chim[0], cf = L.chim[1], top = G.chimTop;
  // gables behind the roof give the house its outline
  for (let i = 0; i < Math.round(W / 620); i++) {
    const x = 260 + i * 620; if (Math.abs(x - cx) < 130 || x > W - 170) continue;
    if (castle) { bricks(c, x - 62, -290, 124, 230, '#8e88ab', R); for (let k = 0; k < 4; k++) box(c, x - 66 + k * 36, -312, 24, 26, 3, '#a49ec0'); poly(c, [[x - 70, -310], [x, -330], [x + 70, -310]], '#e8eeff'); box(c, x - 13, -250, 26, 44, 13, '#ffd47a'); ell(c, x, -180, 5, 5, '#6d6684'); lights.push({ x, y: -226, r: 90, col: '255,190,100', out: 1 }); }
    else { poly(c, [[x - 92, -70], [x - 92, -140], [x, -232], [x + 92, -140], [x + 92, -70]], lg(c, x - 92, 0, x + 92, 0, lite(wc, .15), dark(wc, .15))); box(c, x - 24, -160, 48, 56, 24, '#fff1d6'); box(c, x - 19, -155, 38, 48, 19, '#ffcf73'); box(c, x - 2, -155, 4, 48, 0, '#fff1d6'); box(c, x - 19, -132, 38, 4, 0, '#fff1d6'); snowCap(c, [[x - 112, -128], [x, -244], [x + 112, -128]], 15, R); lights.push({ x, y: -130, r: 100, col: '255,196,110', out: 1 }); }
  }
  // roof
  const rp = G.roofLine;
  poly(c, [[-72, 6], [90, -92], [W - 90, -92], [W + 72, 6]], lg(c, 0, -96, 0, 6, rc, dark(rc, .25)));
  c.save(); c.beginPath(); [[-72, 6], [90, -92], [W - 90, -92], [W + 72, 6]].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.clip();
  for (let j = 0; j < 6; j++) for (let X = -90 - (j % 2) * 15; X < W + 90; X += 30) { const t = R(); c.fillStyle = t < .3 ? lite(rc, .13) : t < .65 ? rc : dark(rc, .14); c.beginPath(); c.roundRect(X + 1, -96 + j * 18, 28, 20, [0, 0, 12, 12]); c.fill(); c.strokeStyle = dark(rc, .4); c.lineWidth = 1; c.stroke(); } c.restore();
  planks(c, -26, W + 52, 0, 26, '#8a5a4a', R);
  // outside walls
  const wallPaint = (x, y, ww, hh) => { bricks(c, x, y, ww, hh, castle ? '#8e88ab' : wc, R); };
  wallPaint(-26, 0, 26, Yb + 130); wallPaint(W, 0, 26, Yb + 130);
  // rooms
  const busy = [];
  L.rooms.forEach(([f, x0, x1, st, kind], ri) => {
    const y = FY(f) - 226, S = STYLES[st]; paintWall(c, x0, y, x1 - x0, 226, st, R, kind);
    c.save(); c.beginPath(); c.rect(x0, y, x1 - x0, 226); c.clip();
    // keep furniture out of the way of the puzzle
    const no = []; const add = (a, b) => no.push([a, b]);
    if (cf == f) add(cx - 100, cx + 100); else if (f < cf) add(cx - 50, cx + 50);
    if (L.tree[0] == f) add(L.tree[1] - 120, L.tree[1] + 120);
    (L.beds || []).forEach(b => b[0] == f && add(b[1] - 95, b[1] + 95)); (L.blocks || []).forEach(b => b[0] == f && add(b[1] - 20, b[1] + b[2] + 20));
    if (f == L.n - 1) (L.pits || []).forEach(p => add(p[0], p[1])); (L.holes || []).forEach(p => { if (p[0] == f) add(p[1], p[2]); if (p[0] == f - 1) add(p[1], p[2]); });
    (L.toys || []).forEach(t => t[0] == f && add(t[1] - 26, t[1] + 26)); (L.clocks || []).forEach(t => t[0] == f && add(t[1] - 34, t[1] + 34)); (L.cps || []).forEach(t => t[0] == f && add(t[1] - 24, t[1] + 24));
    const free = (a, b, extra = []) => a > x0 + 14 && b < x1 - 14 && ![...no, ...extra].some(q => b > q[0] && a < q[1]);
    const [fl, wl] = KINDS[kind], tall = []; let i = Math.floor(R() * 3), X = x0 + 24;
    while (X < x1 - 60) { let placed = 0; for (let k = 0; k < fl.length; k++) { const n = fl[(i + k) % fl.length], it = FLOOR[n]; if (free(X, X + it.w)) { c.save(); c.translate(X + it.w / 2, FY(f)); it.d(c, R, S); c.restore(); if (it.h > 80) tall.push([X - 6, X + it.w + 6]); if (it.light) lights.push({ x: X + it.w / 2 + it.light[0], y: FY(f) + it.light[1], r: it.light[2], col: it.light[3] }); X += it.w + 24 + R() * 60; i += k + 1; placed = 1; break; } } if (!placed) X += 26; }
    const no2 = []; if (cf == f) no2.push([cx - 100, cx + 100]); else if (f < cf) no2.push([cx - 50, cx + 50]); if (L.tree[0] == f) no2.push([L.tree[1] - 105, L.tree[1] + 105]); (L.pies || []).forEach(p => { if (Math.abs(p[1] - (y + 80)) < 80) no2.push([p[0] - 30, p[0] + 30]); });
    X = x0 + 20; i = Math.floor(R() * 4);
    while (X < x1 - 50) { let placed = 0; for (let k = 0; k < wl.length; k++) { const n = wl[(i + k) % wl.length], it = WALL[n], m = X + it.w / 2; if (X + it.w < x1 - 12 && ![...no2, ...tall].some(q => X + it.w > q[0] && X < q[1])) { c.save(); c.translate(m, y + 84); it.d(c, R, S); c.restore(); if (it.light) lights.push({ x: m + it.light[0], y: y + 84 + it.light[1], r: it.light[2], col: it.light[3], flame: it.flame ? [m, y + 84 - 20] : null, moon: n == 'window' }); X += it.w + 30 + R() * 50; i += k + 1; placed = 1; break; } } if (!placed) X += 24; }
    // soft haze pushes the furniture back so the toys and Father Christmas stand out
    c.globalAlpha = .2; c.fillStyle = S.wall; c.fillRect(x0, y, x1 - x0, 226); c.globalAlpha = 1;
    c.fillStyle = lg(c, 0, y, 0, y + 60, 'rgba(30,8,50,.35)', 'rgba(30,8,50,0)'); c.fillRect(x0, y, x1 - x0, 60);
    if (st != 'stone') garland(c, x0 + 12, x1 - 12, y + 14, 16, bulbs); else for (let q = x0 + 90; q < x1; q += 260) { poly(c, [[q - 24, y], [q + 24, y], [q + 24, y + 80], [q, y + 62], [q - 24, y + 80]], '#c6404c'); star(c, q, y + 34, 13, '#ffd980'); }
    c.restore();
  });
  // chimney flue, cut open so you can see him slide
  const fy = FY(cf); if (cf > 0 || 1) { bricks(c, cx - 42, top + 14, 84, fy - 118 - top, '#b5574a', R); box(c, cx - 25, top + 4, 50, fy - 110 - top, 4, lg(c, cx - 25, 0, cx + 25, 0, '#2a1626', '#45283a', '#2a1626')); }
  box(c, cx - 50, top, 100, 16, 4, '#d2715f'); box(c, cx - 25, top - 1, 50, 8, 3, '#2a1626'); snowCap(c, [[cx - 53, top + 1], [cx - 28, top - 4]], 9, R); snowCap(c, [[cx + 28, top - 4], [cx + 53, top + 1]], 9, R);
  // fireplace
  bricks(c, cx - 76, fy - 116, 152, 116, '#c26652', R); box(c, cx - 40, fy - 84, 80, 84, [38, 38, 0, 0], '#241222'); box(c, cx - 92, fy - 128, 184, 16, 4, '#e9c48f'); c.fillStyle = 'rgba(40,10,40,.3)'; c.fillRect(cx - 82, fy - 112, 164, 5); box(c, cx - 25, fy - 128, 50, 14, 0, '#e9c48f');
  [-68, 68].forEach((q, i) => { c.save(); c.translate(cx + q, fy - 114); const k = i ? '#4c9a7c' : '#d9434a'; c.fillStyle = k; c.beginPath(); c.moveTo(-8, 4); c.lineTo(8, 4); c.lineTo(8, 26); c.quadraticCurveTo(22, 30, 18, 40); c.quadraticCurveTo(2, 45, -6, 38); c.fill(); box(c, -11, 0, 22, 9, 4, '#fffaf0'); c.restore(); });
  // floors
  for (let f = 0; f < L.n; f++) G.slabs[f].forEach(s => { const st = (L.rooms.find(r => r[0] == f && s.x + s.w / 2 >= r[1] && s.x + s.w / 2 <= r[2]) || L.rooms.find(r => r[0] == f))[3]; if (f == L.n - 1) { bricks(c, s.x, s.y, s.w, 132, '#8b7f9c', R); c.fillStyle = lg(c, 0, s.y, 0, s.y + 132, 'rgba(20,10,50,.1)', 'rgba(20,10,50,.65)'); c.fillRect(s.x, s.y, s.w, 132); } planks(c, s.x, s.w, s.y, 24, STYLES[st].floor, R); });
  // cellar pits
  if (L.pits) L.pits.forEach(([a, b]) => { c.fillStyle = lg(c, 0, Yb, 0, Yb + 130, '#3a2350', '#150a2a'); c.fillRect(a, Yb, b - a, 132); c.save(); c.beginPath(); c.rect(a, Yb, b - a, 132); c.clip(); for (let i = 0; i < 3; i++) { c.save(); c.translate(a + 40 + i * (b - a - 80) / 2, Yb + 132); c.globalAlpha = .55; FLOOR.barrel.d(c); c.restore(); } c.globalAlpha = 1; for (let i = 0; i < 3; i++) { const X = a + 28 + R() * (b - a - 60), Y = Yb + 60 + R() * 30; ell(c, X, Y, 2.2, 3, '#ffe08a'); ell(c, X + 9, Y, 2.2, 3, '#ffe08a'); } c.restore();[[a, 1], [b, -1]].forEach(([x, s]) => { poly(c, [[x, Yb], [x + s * 20, Yb + 3], [x + s * 9, Yb + 9], [x + s * 26, Yb + 14], [x, Yb + 24]], '#a9683a'); }); });
  (L.holes || []).forEach(([f, a, b]) => { const r = L.rooms.find(q => q[0] == f && (a + b) / 2 > q[1] && (a + b) / 2 < q[2]); c.fillStyle = lg(c, 0, FY(f) - 2, 0, FY(f) + 26, dark(STYLES[r[3]].wains, .35), dark(STYLES[r[3]].wains, .6)); c.fillRect(a, FY(f) - 2, b - a, 28); });
  (L.holes || []).forEach(([f, a, b]) => [[a, 1], [b, -1]].forEach(([x, s]) => { if (x > 4 && x < W - 4) poly(c, [[x, FY(f)], [x + s * 14, FY(f) + 3], [x + s * 6, FY(f) + 9], [x + s * 18, FY(f) + 14], [x, FY(f) + 24]], '#a9683a'); }));
  // landings (half-way shelves you can drop down on)
  (L.lands || []).forEach(([f, a, b]) => { const y = FY(f) + 125; for (let X = a + 14; X < b; X += 40) box(c, X, y + 10, 7, 115, 2, '#7a4527'); planks(c, a, b - a, y, 16, '#c98b55', R); });
  // dividing walls with doorways
  G.doors.forEach(([f, x]) => { const y = FY(f); c.fillStyle = '#6d3d26'; c.fillRect(x - 8, y - 226, 16, 98); box(c, x - 15, y - 136, 30, 14, 3, '#e9c48f'); box(c, x - 13, y - 126, 6, 126, 0, 'rgba(233,196,143,.85)'); box(c, x + 7, y - 126, 6, 126, 0, 'rgba(190,140,90,.85)'); bow(c, x, y - 134, 1); });
  // roof snow, icicles and the light string
  if (castle) { for (let X = -40; X < W + 30; X += 58) if (Math.abs(X + 18 - cx) > 60) { box(c, X, -110, 36, 26, 3, '#a49ec0'); } }
  snowCap(c, rp, 20, R); box(c, -76, 2, W + 152, 9, 3, dark(rc, .35));
  for (let X = -66; X < W + 70; X += 17 + R() * 20) { const q = 12 + R() * 26; poly(c, [[X - 4, 10], [X + 4, 10], [X, 10 + q]], 'rgba(214,232,255,.9)'); ln(c, X - 1, 11, X - .5, 10 + q * .6, 1.2, '#fff'); }
  // the string stays outside the rooms
  for (let X = -60, i = 0; X < W + 66; X += 26, i++) { const k = ['255,90,70', '255,210,90', '110,200,255', '140,240,140', '255,140,220'][i % 5]; ell(c, X, 8 + 4 * Math.sin(i), 4.6, 6, `rgb(${k})`); bulbs.push([X, 8, k, i * .9, 1]); }
  [[-26, -1], [W + 26, 1]].forEach(([x, s]) => { c.fillStyle = lg(c, 0, Yb - 30, 0, Yb + 130, '#fbfdff', '#c2d0f6'); c.beginPath(); c.moveTo(x, Yb + 135); c.lineTo(x, Yb - 26); c.quadraticCurveTo(x + s * 50, Yb + 6, x + s * 90, Yb + 74); c.quadraticCurveTo(x + s * 112, Yb + 112, x + s * 144, Yb + 135); c.fill(); });
  return { cv, X0, Y0, w, h, sc, bulbs: bulbs.filter(b => b[4] || Math.abs(b[0] - cx) > 48 || b[1] > fy), lights };
}

/* ---------- Christmas tree ---------- */
let treeCv = null; const TREE_BULBS = [];
function treePic() {
  if (treeCv) return treeCv; const S = 2.4, cv = mk(220 * S, 226 * S), c = cv.getContext('2d'), R = rng(99); c.scale(S, S); c.translate(110, 222); c.lineCap = 'round';
  ell(c, 4, -1, 74, 8, 'rgba(30,10,45,.35)'); poly(c, [[-24, -32], [24, -32], [18, 0], [-18, 0]], '#d9434a'); box(c, -27, -36, 54, 9, 4, '#ffd36f'); box(c, -7, -54, 14, 22, 0, '#7a4527');
  for (let i = 0; i < 5; i++) { const w = 88 - i * 16, y = -44 - i * 30; c.fillStyle = lg(c, -w, 0, w, 0, '#4fae6a', '#2f8553', '#1c5a45'); c.beginPath(); c.moveTo(0, y - 56); c.quadraticCurveTo(w * .3, y - 16, w, y); const n = 7; for (let k = 1; k <= n; k++) { const x = w - k * 2 * w / n; c.quadraticCurveTo(x + w / n, y + 13, x, y + (k == n ? 0 : 1)); } c.quadraticCurveTo(-w * .3, y - 16, 0, y - 56); c.fill(); for (let k = 0; k < 40 - i * 5; k++) { const t = R(), yy = y - t * 44, x = (R() * 2 - 1) * w * (1 - t) * .82; ln(c, x, yy, x + (x > 0 ? 6 : -6), yy + 6, 2, x < 0 ? 'rgba(140,220,140,.45)' : 'rgba(10,60,50,.35)'); } c.strokeStyle = '#ffdf8a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-w * .78, y - 8); c.quadraticCurveTo(0, y + 14, w * .74, y - 14); c.stroke(); }
  const B = ['#e8484d', '#ffd05a', '#5fb0ea', '#f7f2ff', '#e67ac0']; for (let i = 0; i < 24; i++) { const t = Math.floor(R() * 5), w = 74 - t * 14, x = (R() * 2 - 1) * w, y = -50 - t * 30 + R() * 8 - 4, r = 5 + R() * 3; ell(c, x, y, r, r, B[i % 5]); ell(c, x - r * .3, y - r * .35, r * .3, r * .3, 'rgba(255,255,255,.85)'); }
  for (let i = 0; i < 34; i++) { const t = R() * 4.6, w = 78 - t * 15; TREE_BULBS.push([(R() * 2 - 1) * w, -46 - t * 30, ['255,90,70', '255,220,110', '110,200,255', '140,240,140'][i % 4], R() * 6]); }
  star(c, 0, -212, 17, '#ffe27a'); star(c, 0, -212, 9, '#fff6cf'); treeCv = cv; return cv;
}
function drawTree(c, x, y, on, t) {
  c.drawImage(treePic(), x - 110, y - 222, 220, 226); c.globalCompositeOperation = 'lighter';
  if (on > 0) { TREE_BULBS.forEach(b => addGlow(c, x + b[0], y + b[1], 13, b[2], on * (.55 + .45 * Math.sin(t * 4 + b[3])))); addGlow(c, x, y - 212, 74 * on, '255,220,120', on * .5); } else addGlow(c, x, y - 212, 26, '255,220,120', .3 + .1 * Math.sin(t * 2));
  c.globalCompositeOperation = 'source-over';
}
const GIFT = [['#e8484d', '#ffe08a'], ['#4b8fd0', '#ffffff'], ['#58ab6b', '#ffd05a'], ['#a565a0', '#ffd2ea'], ['#f0a83c', '#d9434a']];
function gift(c, x, y, w, h, k, rot = 0) { const [a, b] = GIFT[k % 5]; c.save(); c.translate(x, y); c.rotate(rot); box(c, -w / 2, -h, w, h, 3, lg(c, -w / 2, 0, w / 2, 0, lite(a, .15), dark(a, .15))); box(c, -w * .1, -h, w * .2, h, 0, b); box(c, -w / 2, -h * .62, w, h * .18, 0, b); box(c, -w / 2 - 1.5, -h, w + 3, h * .22, 2, lite(a, .12)); box(c, -w * .1, -h, w * .2, h * .22, 0, b); bow(c, 0, -h, w / 38, b); c.restore(); }
function pie(c, x, y, r) { ell(c, x, y + r * .55, r * .95, r * .4, '#c9d2e8'); poly(c, [[x - r, y - r * .1], [x + r, y - r * .1], [x + r * .72, y + r * .6], [x - r * .72, y + r * .6]], '#c98338'); for (let i = -3; i < 4; i++) ln(c, x + i * r * .27, y, x + i * r * .2, y + r * .52, 1.4, '#a5652a'); ell(c, x, y - r * .1, r * 1.05, r * .5, '#e9ad5c'); ell(c, x, y - r * .16, r * .88, r * .38, '#f6cf8b'); c.save(); c.translate(x, y - r * .2); c.scale(1, .5); star(c, 0, 0, r * .62, '#d99746'); c.restore(); ell(c, x - r * .4, y - r * .35, 1.4, 1, '#fff'); ell(c, x + r * .3, y - r * .3, 1.4, 1, '#fff'); }

/* ---------- people asleep ---------- */
const WHO = { girl: ['#f3c7a2', '#a5532f', '#e8a13f'], boy: ['#e9b58c', '#4a2a22', '#5b8fd0'], gran: ['#f6d3bd', '#eceaf2', '#b56aa8'], dad: ['#d9a077', '#5a3524', '#4c9a7c'], kid: ['#a8704a', '#2c1c22', '#e8665a'] };
/* wake: 0 fast asleep, 1 wide awake */
function drawBed(c, x, y, who, t, wake) {
  const [skin, hair, quilt] = WHO[who], br = wake < .9 ? Math.sin(t * 1.8) * 2 : 0, up = ease(clamp((wake - .8) * 5, 0, 1));
  ell(c, x, y, 84, 7, 'rgba(30,10,45,.3)'); box(c, x - 84, y - 92, 14, 92, 6, '#a5673a'); ell(c, x - 77, y - 94, 9, 9, '#d39a42'); box(c, x + 70, y - 60, 12, 60, 5, '#8a5327'); ell(c, x + 76, y - 62, 8, 8, '#d39a42');
  box(c, x - 74, y - 34, 148, 20, 4, '#7a4527'); box(c, x - 72, y - 50, 144, 22, 8, '#fdf6e6'); box(c, x - 70, y - 66, 48, 22, 11, '#fff');
  c.save(); c.translate(x - 44, y - 66 - up * 26); c.rotate(-.35 * (1 - up)); if (up > 0) box(c, -14, 10, 28, 30, 9, quilt); ell(c, 0, 0, 16, 15, skin);
  if (who == 'gran') { for (let i = 0; i < 6; i++) ell(c, -13 + i * 5.2, -10 - Math.sin(i / 5 * 3.14) * 6, 6, 6, hair); } else { c.fillStyle = hair; c.beginPath(); c.arc(0, -1, 16.5, Math.PI * .98, Math.PI * 1.98); c.quadraticCurveTo(4, -8, -16, -2); c.fill(); if (who == 'girl') { ell(c, -17, 4, 6, 10, hair, .3); } }
  if (who == 'dad' || who == 'boy') { poly(c, [[-15, -6], [15, -7], [-6 + br, -34], [-24, -22 + br]], '#d9434a'); box(c, -17, -10, 34, 7, 3, '#fff'); ell(c, -25, -21 + br, 5, 5, '#fff'); }
  c.lineCap = 'round'; if (up > .5) { ell(c, -5, 0, 3.4, 4.4, '#fff'); ell(c, 7, 0, 3.4, 4.4, '#fff'); ell(c, -4, .5, 1.7, 2.4, '#2a1a2a'); ell(c, 8, .5, 1.7, 2.4, '#2a1a2a'); ell(c, 2, 9, 3, 3.6, '#a4413f'); } else { c.strokeStyle = '#5a3340'; c.lineWidth = 1.7;[-5, 7].forEach((q, i) => { c.beginPath(); if (wake > .5 && i) { ell(c, q, 0, 2.6, 2 * (wake - .3), '#fff'); ell(c, q, 0, 1.4, 1.4, '#2a1a2a'); } else { c.arc(q, -1, 3.2, .3, Math.PI - .3); c.stroke(); } }); ell(c, 2, 8, 2.2 + br * .4, 1.8 + br * .4, '#b5605a'); }
  ell(c, -9, 6, 3.4, 2.2, 'rgba(235,110,100,.45)'); if (who == 'dad') { ell(c, 2, 5, 8, 2.6, hair); } c.restore();
  // patchwork quilt that breathes
  c.save(); c.beginPath(); c.moveTo(x - 30, y - 28); c.lineTo(x - 30, y - 60); c.quadraticCurveTo(x - 6, y - 82 - br * 1.6, x + 24, y - 72 - br); c.quadraticCurveTo(x + 58, y - 76 - br, x + 74, y - 52); c.lineTo(x + 76, y - 18); c.lineTo(x - 28, y - 16); c.closePath(); c.fillStyle = quilt; c.fill(); c.clip();
  const P = [lite(quilt, .35), '#fff3cf', quilt, '#e8665a', dark(quilt, .15), '#ffd36f']; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const X = x - 32 + i * 19, Y = y - 86 + j * 19 - br * (1 - j / 4); box(c, X, Y, 18.4, 18.4, 1, P[(i * 2 + j * 3) % 6]); if ((i + j) % 2) star(c, X + 9, Y + 9, 4, 'rgba(255,255,255,.65)'); } c.fillStyle = lg(c, 0, y - 80, 0, y - 16, 'rgba(255,240,210,.15)', 'rgba(50,10,60,.35)'); c.fillRect(x - 40, y - 90, 130, 80); c.restore(); box(c, x - 34, y - 62 - br, 16, 34, 7, '#fff');
}

/* ---------- pets ---------- */
function drawPet(c, x, y, dir, kind, t, mood) { // mood: walk, bark, eat, happy
  c.save(); c.translate(x, y); ell(c, 0, 0, 36, 5, 'rgba(30,10,45,.3)'); c.scale(dir, 1); c.lineCap = 'round'; const dog = kind == 'dog', k = dog ? '#d9924e' : '#8c8fb0', k2 = dog ? '#fff0d6' : '#e9ebfa', w = mood == 'walk' ? Math.sin(t * 9) : 0, hop = mood == 'bark' ? Math.abs(Math.sin(t * 14)) * 5 : mood == 'happy' ? Math.abs(Math.sin(t * 6)) * 3 : 0, eat = mood == 'eat';
  c.translate(0, -hop);
  c.strokeStyle = k; c.lineWidth = dog ? 8 : 7; c.beginPath(); c.moveTo(-24, -34); const wag = Math.sin(t * (mood == 'happy' || eat ? 22 : 5)) * (mood == 'happy' || eat ? 10 : 4); c.quadraticCurveTo(-40, -40, dog ? -38 + wag : -42 + wag * .5, dog ? -58 : -72); c.stroke();
  [[-18, w], [-10, -w], [14, -w], [22, w]].forEach(([q, s], i) => ln(c, q, -22, q + s * 8, -3 + hop, 8, i % 2 ? dark(k, .18) : k));
  ell(c, 0, -31, 31, 16, lg(c, 0, -48, 0, -15, lite(k, .15), k, dark(k, .12))); ell(c, 4, -22, 18, 7, k2); if (dog) ell(c, -10, -38, 11, 8, '#a8622f');
  c.save(); c.translate(26, eat ? -26 : -48); c.rotate(eat ? .7 + Math.sin(t * 16) * .1 : mood == 'bark' ? -.25 : 0); box(c, -14, 8, 22, 9, 4, dog ? '#d9434a' : '#4c9a7c'); ell(c, -4, 19, 4, 4, '#ffd36f');
  ell(c, 0, 0, 17, 15, k); if (dog) { ell(c, 13, 4, 11, 8, k2); ell(c, 22, 0, 4, 3.4, '#2a1a2a'); ell(c, -10, 2, 7, 14, '#a8622f', .3); if (mood == 'bark') { poly(c, [[8, 8], [23, 6], [14, 17]], '#8c2f3a'); } else if (mood == 'happy') ell(c, 14, 13, 4, 6, '#f07b86'); } else { poly(c, [[-13, -8], [-10, -27], [1, -13]], k); poly(c, [[3, -13], [12, -26], [15, -7]], k); poly(c, [[-9, -13], [-8, -21], [-3, -14]], '#f3b6c0'); ell(c, 8, 5, 8, 6, k2); ell(c, 11, 2, 2.4, 1.8, '#e8758a');[0, 1].forEach(i => { ln(c, 12, 5 + i * 3, 27, 3 + i * 6, 1, '#fff'); }); if (mood == 'bark') ell(c, 9, 10, 4, 4, '#8c2f3a'); }
  if (mood == 'happy' || eat) { c.strokeStyle = '#2a1a2a'; c.lineWidth = 2; c.beginPath(); c.arc(5, -3, 3.4, Math.PI, 0); c.stroke(); } else { ell(c, 5, -4, 3.2, 3.8, '#fff'); ell(c, 6, -4, 1.9, 2.6, '#2a1a2a'); } c.restore(); c.restore();
}

/* ---------- noisy things on the floor ---------- */
const TOYS = ['duck', 'drum', 'xylo', 'tins'];
function drawToy(c, x, y, k, sq, t) { c.save(); c.translate(x, y); ell(c, 0, 0, 22, 4, 'rgba(30,10,45,.3)'); c.scale(1 + sq * .25, 1 - sq * .35);
  if (k == 'duck') { ell(c, -2, -11, 18, 11, '#ffd23f'); ell(c, -5, -13, 8, 5, '#f2b32a', -.2); poly(c, [[-18, -14], [-26, -22], [-14, -19]], '#ffd23f'); ell(c, 9, -25, 10, 10, '#ffdd5c'); poly(c, [[17, -27], [28, -23], [17, -20]], '#f4803a'); ell(c, 12, -27, 2, 2.4, '#2a1a2a'); ell(c, -4, -18, 6, 2, 'rgba(255,255,255,.6)'); }
  if (k == 'drum') { box(c, -20, -28, 40, 26, 4, lg(c, -20, 0, 20, 0, '#ee5b55', '#a92c40')); c.strokeStyle = '#ffe08a'; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(-20 + i * 8, i % 2 ? -5 : -25); c.stroke(); ell(c, 0, -28, 21, 6, '#ffd36f'); ell(c, 0, -29, 18, 4.6, '#fff8e4'); ln(c, -18, -44, 4, -31, 3.4, '#d39a42'); ell(c, 4, -31, 3.6, 3.6, '#fff'); ln(c, 20, -46, -4, -31, 3.4, '#b97b48'); }
  if (k == 'xylo') { box(c, -26, -9, 52, 5, 2, '#8a5327');['#e8484d', '#f0a83c', '#ffdd5c', '#58ab6b', '#4b8fd0', '#a565a0'].forEach((q, i) => box(c, -25 + i * 8.6, -18 + i * .6, 7.4, 15 - i, 2, q)); ln(c, 4, -22, 26, -30, 3, '#d39a42'); ell(c, 4, -22, 4, 4, '#e8484d'); }
  if (k == 'tins') { [[-13, 0], [11, 0], [-1, -21]].forEach(([a, b], i) => { box(c, a - 11, b - 22, 22, 22, 3, lg(c, a - 11, 0, a + 11, 0, '#eef1fb', '#9298b8')); box(c, a - 11, b - 17, 22, 12, 0, ['#e8665a', '#4c9a7c', '#f0a83c'][i]); ell(c, a, b - 22, 11, 3, '#dfe3f2'); }); }
  c.restore(); }
function drawAlarm(c, x, y, ring, t) { const s = ring ? Math.sin(t * 70) * 2.5 : 0; c.save(); c.translate(x + s, y); ell(c, -s, 0, 22, 4, 'rgba(30,10,45,.3)'); ln(c, -10, -8, -15, 0, 5, '#b8873a'); ln(c, 10, -8, 15, 0, 5, '#b8873a'); ell(c, -13, -45, 10, 8, '#ffd36f', -.6); ell(c, 13, -45, 10, 8, '#e3a83f', .6); ell(c, 0, -25, 21, 21, '#d9434a'); ell(c, 0, -25, 17, 17, '#fff8e4'); ln(c, 0, -25, 0, -37, 2.6, '#33202a'); ln(c, 0, -25, 8, -22, 2.6, '#33202a'); ell(c, 0, -25, 2.4, 2.4, '#d9434a'); ln(c, 0, -46, s * 2, -54, 3, '#8a5327'); ell(c, s * 2, -54, 4, 4, '#8a5327'); c.restore(); }
function drawCreak(c, x0, x1, y, t) { const n = Math.round((x1 - x0) / 40), w = (x1 - x0) / n, R = rng(x0); for (let i = 0; i < n; i++) { const x = x0 + i * w, tilt = (R() - .5) * 5; c.save(); c.translate(x + w / 2, y + 2); c.rotate(tilt / w); box(c, -w / 2 + 1.5, -5, w - 3, 13, 2, i % 2 ? '#e8a765' : '#d58f4e'); c.fillStyle = 'rgba(255,235,190,.6)'; c.fillRect(-w / 2 + 3, -4.5, w - 6, 2); c.strokeStyle = '#6b3518'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-w * .3, -4); c.lineTo(-w * .12, 1); c.lineTo(-w * .02, -2); c.lineTo(w * .14, 5); c.stroke();[-1, 1].forEach(s => { ln(c, s * w * .38, -5, s * w * .38 + s, -11, 2.4, '#b9c2da'); ell(c, s * w * .38 + s, -11, 3.6, 1.8, '#e4e9f7'); }); c.restore(); } }
function drawBlock(c, b) { const { x, y, w, h } = b; c.save(); ell(c, x + w / 2, y + h, w * .55, 7, 'rgba(30,10,45,.35)'); box(c, x, y, w, h, 6, lg(c, x, 0, x + w, 0, '#c47a45', '#8b4c2d')); box(c, x + w / 2 - 1.5, y + 12, 3, h - 22, 0, '#5f3020');[0, 1].forEach(i => { const X = x + 8 + i * (w / 2 - 2); box(c, X, y + 14, w / 2 - 15, h - 30, 5, '#a9633a'); box(c, X + 3, y + 17, w / 2 - 20, h - 36, 4, '#d48d55'); star(c, X + w / 4 - 8, y + h * .45, 13, '#ffd36f'); }); ell(c, x + w / 2 - 8, y + h * .55, 3.4, 3.4, '#ffe08a'); ell(c, x + w / 2 + 8, y + h * .55, 3.4, 3.4, '#ffe08a'); box(c, x - 6, y - 3, w + 12, 11, 4, '#e0a066'); c.fillStyle = 'rgba(255,245,215,.6)'; c.fillRect(x - 3, y - 2, w + 6, 2.5); c.restore(); }
function drawLantern(c, x, y, on, t) { ell(c, x, y, 14, 3, 'rgba(30,10,45,.3)'); box(c, x - 12, y - 8, 24, 8, 3, '#3f5f94'); box(c, x - 9, y - 38, 18, 31, 3, on ? '#ffe9a6' : '#7787b8'); ln(c, x - 9, y - 38, x - 9, y - 7, 2.6, '#2f4777'); ln(c, x + 9, y - 38, x + 9, y - 7, 2.6, '#2f4777'); poly(c, [[x - 14, y - 38], [x, y - 52], [x + 14, y - 38]], '#4f73b2'); c.strokeStyle = '#4f73b2'; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y - 55, 5, 0, TAU); c.stroke(); box(c, x - 3, y - 20, 6, 13, 1, '#fff3cf'); if (on) flame(c, x, y - 20, .55, t); }
function flame(c, x, y, s, t) { const w = Math.sin(t * 13 + x) * 2 * s; c.fillStyle = '#ff9d3a'; c.beginPath(); c.moveTo(x - 6 * s, y); c.quadraticCurveTo(x - 7 * s, y - 10 * s, x + w, y - 22 * s); c.quadraticCurveTo(x + 7 * s, y - 10 * s, x + 6 * s, y); c.fill(); c.fillStyle = '#fff0a0'; c.beginPath(); c.moveTo(x - 3 * s, y); c.quadraticCurveTo(x - 3 * s, y - 6 * s, x + w * .5, y - 12 * s); c.quadraticCurveTo(x + 3 * s, y - 6 * s, x + 3 * s, y); c.fill(); }
function drawFire(c, x, y, a, t) { ln(c, x - 26, y - 5, x + 22, y - 10, 10, '#7a4527'); ln(c, x + 26, y - 5, x - 20, y - 11, 10, '#5f3020'); if (a > 0) for (let i = 0; i < 5; i++) flame(c, x - 24 + i * 12, y - 6, a * (1.7 + .5 * Math.sin(t * 9 + i * 2) + (i == 2 ? .8 : 0)), t + i); }

/* ---------- sleigh and reindeer ---------- */
function drawDeer(c, x, y, s, t, sil) { c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; const k = sil || '#a8683c', d = sil || '#7c4526', w = Math.sin(t * 8); [[-16, w], [-9, -w], [12, -w], [19, w]].forEach(([q, a]) => ln(c, q, -30, q + a * 7, -1, 5, d)); ell(c, 0, -36, 24, 12, k); poly(c, [[12, -42], [24, -66], [36, -58], [24, -32]], k); ell(c, 34, -64, 13, 8, k, .25); c.strokeStyle = sil || '#e3bf8e'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(27, -70); c.quadraticCurveTo(20, -84, 28, -98); c.moveTo(23, -83); c.lineTo(14, -92); c.moveTo(31, -71); c.quadraticCurveTo(34, -84, 44, -94); c.moveTo(35, -84); c.lineTo(34, -96); c.stroke(); ell(c, 46, -62, 4.4, 4, sil || (Math.round(s * 100) % 2 ? '#e33e45' : '#33202a')); if (!sil) { ell(c, 35, -67, 2, 2.3, '#211'); ell(c, -24, -40, 6, 4, '#fff0d6'); box(c, 14, -52, 13, 7, 3, '#d9434a'); ell(c, 24, -44, 3.6, 3.6, '#ffd36f'); box(c, -12, -49, 20, 13, 4, '#d9434a'); } c.restore(); }
function drawSleigh(c, x, y, s, sil) { c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.strokeStyle = sil || '#e9b54a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-58, -4); c.lineTo(46, -4); c.quadraticCurveTo(70, -6, 66, -26); c.stroke();[-34, 24].forEach(q => ln(c, q, -5, q, -20, 5, sil || '#e9b54a')); if (!sil) { gift(c, -30, -48, 26, 26, 1, -.1); gift(c, -4, -50, 22, 30, 2, .1); gift(c, -46, -44, 18, 34, 4, -.2); } c.fillStyle = sil || lg(c, 0, -70, 0, -14, '#ee4a50', '#a8233c'); c.beginPath(); c.moveTo(-66, -72); c.quadraticCurveTo(-52, -52, -40, -48); c.lineTo(18, -46); c.quadraticCurveTo(40, -48, 52, -62); c.quadraticCurveTo(62, -30, 38, -16); c.lineTo(-44, -16); c.quadraticCurveTo(-72, -30, -66, -72); c.fill(); if (!sil) { c.strokeStyle = '#ffd36f'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-64, -68); c.quadraticCurveTo(-52, -50, -40, -46); c.lineTo(18, -44); c.quadraticCurveTo(40, -46, 52, -60); c.stroke(); c.lineWidth = 2.4; c.beginPath(); c.arc(-14, -30, 8, 0, TAU); c.moveTo(12, -30); c.arc(8, -30, 5, 0, TAU); c.moveTo(-30, -30); c.arc(-35, -30, 5, 0, TAU); c.stroke(); } else { ell(c, -4, -74, 13, 15, sil); poly(c, [[-14, -82], [8, -84], [-16, -102]], sil); ell(c, -40, -64, 18, 18, sil); } c.restore(); }

/* ---------- things the player draws ---------- */
function pathOf(c, p) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); const e = p[p.length - 1]; c.lineTo(e[0], e[1]); }
function drawCane(c, p, w = 15) {
  if (p.length < 2) return; c.lineCap = c.lineJoin = 'round'; pathOf(c, p.map(q => [q[0] + 2, q[1] + 4])); c.strokeStyle = 'rgba(30,8,50,.35)'; c.lineWidth = w + 3; c.stroke(); pathOf(c, p); c.strokeStyle = '#8f1e35'; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = '#fffaf2'; c.lineWidth = w; c.stroke();
  let d = 6; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, h = w / 2 - .6; while (d < L) { const x = a[0] + ux * d, y = a[1] + uy * d; const q = (u, v) => [x + ux * u - uy * v, y + uy * u + ux * v]; poly(c, [q(-7, h), q(0, h), q(7, -h), q(0, -h)], '#e2364a'); d += 17; } d -= L; }
  c.save(); c.translate(0, -w * .22); pathOf(c, p); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = w * .16; c.stroke(); c.restore();
}
function drawJelly(c, p, t = 0, wob = 0) { if (p.length < 2) return; const q = p.map((a, i) => [a[0], a[1] + Math.sin(t * 30 + i * .9) * wob * 9 + Math.sin(t * 3 + i * .6) * 1]); c.lineCap = c.lineJoin = 'round'; pathOf(c, q); c.strokeStyle = 'rgba(120,20,110,.75)'; c.lineWidth = 26; c.stroke(); c.strokeStyle = '#e94fae'; c.lineWidth = 21; c.stroke(); c.strokeStyle = 'rgba(255,170,225,.8)'; c.lineWidth = 10; c.stroke(); c.save(); c.translate(0, -5.5); pathOf(c, q); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.setLineDash([16, 13]); c.stroke(); c.setLineDash([]); c.restore(); }
function drawPuffs(c, P, fade = 1) { P.forEach(p => ell(c, p.x + 1, p.y + 3, p.r + 1.5, p.r * .85 + 1, `rgba(110,135,210,${.55 * fade})`)); P.forEach(p => ell(c, p.x, p.y, p.r, p.r * .86, '#e6eeff')); P.forEach(p => ell(c, p.x - p.r * .2, p.y - p.r * .3, p.r * .72, p.r * .55, '#ffffff')); }
function shapePath(c, p) { c.beginPath(); const n = p.length; c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.closePath(); }
function boundsOf(p) { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[0]); e = Math.max(e, q[1]); }); return { x0: a, y0: b, x1: d, y1: e, cx: (a + d) / 2, cy: (b + e) / 2, w: d - a, h: e - b }; }
function drawBiscuit(c, p, eaten = 0) { const b = boundsOf(p), R = rng(Math.round(b.w * 7 + b.h)); c.save(); shapePath(c, p); c.lineJoin = 'round'; c.strokeStyle = '#9c5a24'; c.lineWidth = 9; c.stroke(); c.fillStyle = lg(c, 0, b.y0, 0, b.y1, '#f3c07a', '#d58f43'); c.fill(); c.strokeStyle = '#e9ad5c'; c.lineWidth = 3.5; c.stroke(); shapePath(c, p); c.clip(); for (let i = 0; i < 4 + b.w * b.h / 260; i++) { const x = b.x0 + R() * b.w, y = b.y0 + R() * b.h; ell(c, x, y, 3.4, 3, '#6b3518'); ell(c, x - 1, y - 1, 1, .8, '#b57748'); } c.restore(); }
const BAL = ['#e8484d', '#4b8fd0', '#58ab6b', '#f0a83c', '#c25fb5'];
function drawBalloon(c, p, t, col = 0, dx = 0, dy = 0, s = 1) { const b = boundsOf(p), k = BAL[col % 5]; c.save(); c.translate(b.cx + dx, b.cy + dy); c.scale(s, s); c.rotate(Math.sin(t * 1.6) * .05); c.translate(-b.cx, -b.cy); c.strokeStyle = '#fff3cf'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.cx, b.y1 + 6); c.quadraticCurveTo(b.cx + Math.sin(t * 2) * 9, b.y1 + 24, b.cx, b.y1 + 44); c.stroke(); poly(c, [[b.cx, b.y1 - 3], [b.cx - 7, b.y1 + 10], [b.cx + 7, b.y1 + 10]], dark(k, .2)); shapePath(c, p); c.lineJoin = 'round'; c.fillStyle = rg(c, b.cx - b.w * .2, b.cy - b.h * .25, Math.max(b.w, b.h) * .85, lite(k, .55), k, dark(k, .35)); c.fill(); c.strokeStyle = dark(k, .3); c.lineWidth = 2.5; c.stroke(); shapePath(c, p); c.clip(); ell(c, b.cx - b.w * .22, b.cy - b.h * .24, b.w * .11, b.h * .17, 'rgba(255,255,255,.75)', .4); c.restore(); }
const circ = (x, y, r, k = 1.15, n = 16) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r * k]);
/* little pictures for the tool buttons */
function toolIcon(cv, kind) { const s = cv.width / 64, c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.scale(s, s);
  if (kind == 'cane') { drawCane(c, Array.from({ length: 12 }, (_, i) => [8 + i * 4.4, 44 - Math.sin(i / 11 * 3.14) * 22]), 12); }
  if (kind == 'snow') drawPuffs(c, [[18, 42, 11], [46, 42, 11], [32, 40, 14], [25, 29, 9], [38, 28, 9]].map(q => ({ x: q[0], y: q[1], r: q[2] })));
  if (kind == 'jelly') { c.save(); c.translate(32, 36); c.scale(.8, .8); drawJelly(c, [[-24, 8], [-12, 12], [0, 13], [12, 12], [24, 8]]); c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -28); c.moveTo(-9, -20); c.lineTo(0, -29); c.lineTo(9, -20); c.stroke(); c.restore(); }
  if (kind == 'treat') { const b = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, x = Math.cos(a), y = Math.sin(a); b.push([32 + x * 20 + Math.sign(x) * (Math.abs(x) > .6 ? 5 : 0), 33 + y * (Math.abs(x) > .55 ? 15 : 8)]); } drawBiscuit(c, b); }
  if (kind == 'balloon') { c.save(); c.translate(0, -6); drawBalloon(c, circ(32, 28, 15), .6); c.restore(); }
  if (kind == 'rubber') { c.save(); c.translate(32, 33); c.rotate(-.5); box(c, -22, -11, 44, 24, 5, '#f48fa6'); box(c, -22, -11, 18, 24, 5, '#fff3e4'); box(c, -8, -11, 6, 24, 0, '#5b8fd0'); c.restore(); } }
