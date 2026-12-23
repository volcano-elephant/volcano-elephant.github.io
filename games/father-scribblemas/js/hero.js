/* hero.js: the drawing paper, and the trick that turns a flat drawing into a moving paper puppet.
   The drawing is cut into six pieces (head, body, two arms, two legs). Each piece swings on its own pin. */
const PW = 420, PH = 560, PS = 2; // guide size, and how sharp the paper is
const JOINT = { head: [210, 238], armL: [136, 292], armR: [284, 292], legL: [178, 430], legR: [242, 430], torso: [210, 340] };
const Hero = {
  parts: null, trim: 0,
  /* which piece owns this spot on the paper */
  owner(x, y) { if (y < 250) return 'head'; if (y < 292 && ((x - 210) / 84) ** 2 + ((y - 236) / 58) ** 2 < 1) return 'head'; if (y >= 446) return x < 210 ? 'legL' : 'legR'; const e = this.side(y); if (x < e) return 'armL'; if (x > 420 - e) return 'armR'; return 'torso'; },
  /* the line down the side of the body, where the arm meets the coat */
  side(y) { if (y > 392) return 103; const t = clamp((y - 262) / 172, 0, 1); return (1 - t) ** 2 * 148 + 2 * t * (1 - t) * 108 + t * t * 122 - (y > 330 ? 11 : 4); },
  /* returns false when there is almost nothing on the paper */
  build(paper) {
    const w = paper.width, h = paper.height, k = 4, sw = w / k | 0, sh = h / k | 0, sm = mk(sw, sh), sc = sm.getContext('2d', { willReadFrequently: true });
    sc.drawImage(paper, 0, 0, sw, sh); const a = sc.getImageData(0, 0, sw, sh).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (a[(y * sw + x) * 4 + 3] > 60) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (n < 140) return false;
    // make small or off-centre drawings fit the puppet
    const bw = (x1 - x0 + 1) * k / PS, bh = (y1 - y0 + 1) * k / PS, s = Math.min(518 / bh, 404 / bw), art = mk(PW, PH), c = art.getContext('2d'); c.imageSmoothingQuality = 'high';
    const ox = 210 - (x0 * k / PS + bw / 2) * s, oy = 542 - (y1 + 1) * k / PS * s; c.setTransform(s / PS, 0, 0, s / PS, ox, oy); c.drawImage(paper, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0);
    // paper cut-out: everything you cannot reach from the outside belongs to him
    const cut = this.cutout(art);
    this.parts = {}; this.edge = {};
    ['head', 'torso', 'armL', 'armR', 'legL', 'legR'].forEach(p => { const m = this.mask(p); [['parts', art], ['edge', cut]].forEach(([o, src]) => { const q = mk(PW, PH), g = q.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); this[o][p] = q; }); });
    return true;
  },
  mask(p) { this.m = this.m || {}; if (this.m[p]) return this.m[p]; const q = mk(PW, PH), c = q.getContext('2d'), d = c.createImageData(PW, PH); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (this.owner(x, y) == p) d.data[(y * PW + x) * 4 + 3] = 255; c.putImageData(d, 0, 0);
    // a round overlap at each joint hides the cut when the piece swings
    if (p != 'torso' && p != 'head') { const j = JOINT[p]; ell(c, j[0], j[1], p[0] == 'a' ? 24 : 30, p[0] == 'a' ? 26 : 18, '#000'); } if (p == 'torso') c.fillRect(116, 236, 188, 40); if (p == 'torso') c.fillRect(122, 436, 176, 18); return this.m[p] = q; },
  cutout(art) {
    const c = art.getContext('2d'), d = c.getImageData(0, 0, PW, PH).data, W = PW + 2, H = PH + 2, wall = new Uint8Array(W * H), r = 6, off = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) off.push([i, j]);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (d[(y * PW + x) * 4 + 3] > 50) { const i = (y * PW + x) * 4; const e = x && x < PW - 1 && y && y < PH - 1 && d[i + 7] > 50 && d[i - 1] > 50 && d[i + PW * 4 + 3] > 50 && d[i - PW * 4 + 3] > 50; if (e) wall[(y + 1) * W + x + 1] = 1; else for (const o of off) { const X = x + 1 + o[0], Y = y + 1 + o[1]; if (X > 0 && Y > 0 && X < W - 1 && Y < H - 1) wall[Y * W + X] = 1; } }
    const st = [0]; const out = new Uint8Array(W * H); out[0] = 1; while (st.length) { const i = st.pop(), x = i % W, y = i / W | 0; if (x && !out[i - 1] && !wall[i - 1]) { out[i - 1] = 1; st.push(i - 1); } if (x < W - 1 && !out[i + 1] && !wall[i + 1]) { out[i + 1] = 1; st.push(i + 1); } if (y && !out[i - W] && !wall[i - W]) { out[i - W] = 1; st.push(i - W); } if (y < H - 1 && !out[i + W] && !wall[i + W]) { out[i + W] = 1; st.push(i + W); } }
    const q = mk(PW, PH), g = q.getContext('2d'), im = g.createImageData(PW, PH); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = (y * PW + x) * 4; if (!out[(y + 1) * W + x + 1]) { im.data[i] = 255; im.data[i + 1] = 250; im.data[i + 2] = 236; im.data[i + 3] = 255; } } g.putImageData(im, 0, 0);
    const soft = mk(PW, PH), sg = soft.getContext('2d'); sg.filter = 'blur(1px)'; sg.drawImage(q, 0, 0); return soft;
  },
  /* draw him with his feet at x,y. pose: t time, walk 0..1, dir, air, vy, mood, sq squash, hold, shade */
  draw(c, x, y, h, o) {
    if (!this.parts) return; const s = h / 520, t = o.t || 0, w = o.walk || 0, ph = o.ph || 0, sw = Math.sin(ph) * w, bob = Math.abs(Math.cos(ph)) * w * 10, br = Math.sin(t * 2.2) * (1 - w);
    let A = { armL: -sw * .55 - .05 * br, armR: -sw * .55 + .05 * br, legL: sw * .5, legR: -sw * .5, head: Math.sin(ph * 2 + .6) * .05 * w + .02 * br, torso: 0 }, lean = w * .05;
    if (o.air) { const up = clamp((o.vy || 0) / 700, -1, 1); A = { armL: .9 + up * .5, armR: -.9 - up * .5, legL: .35, legR: -.35, head: up * .1, torso: 0 }; }
    if (o.hold) { A = { armL: .25, armR: -2.5, legL: .2 + Math.sin(t * 3) * .15, legR: -.12 + Math.sin(t * 3 + 1) * .15, head: -.08, torso: 0 }; }
    if (o.mood == 'cheer') { const q = Math.sin(t * 12) * .25; A = { armL: 2.3 + q, armR: -2.3 + q, legL: .1, legR: -.1, head: q * .3, torso: 0 }; }
    if (o.mood == 'freeze') { A = { armL: 1.1, armR: -1.1, legL: 0, legR: 0, head: 0, torso: 0 }; lean = Math.sin(t * 50) * .008; }
    if (o.mood == 'slide') { A = { armL: 2.8, armR: -2.8, legL: .1, legR: -.1, head: Math.sin(t * 30) * .05, torso: 0 }; }
    c.save(); c.translate(x, y); c.scale((o.dir || 1) * s * (1 + (o.sq || 0) * .5), s * (1 - (o.sq || 0))); c.rotate(lean); c.translate(-210, -540 - bob);
    if (o.sack !== false) this.sack(c, o.mood == 'cheer' ? .4 : 1, sw);
    const put = (set, p) => { const j = JOINT[p], hd = p == 'head' ? br * 2 : 0; c.save(); c.translate(j[0], j[1] + hd); c.rotate(A[p]); c.translate(-j[0], -j[1]); c.drawImage(this[set][p], 0, 0); c.restore(); };
    const order = ['armL', 'legL', 'legR', 'torso', 'armR', 'head']; if (o.hold || o.mood == 'cheer' || o.mood == 'slide' || o.air) order.splice(0, 6, 'armL', 'armR', 'legL', 'legR', 'torso', 'head');
    for (const p of order) put('edge', p); for (const p of order) put('parts', p);
    if (o.mood == 'freeze') this.lampshade(c);
    c.restore();
  },
  sack(c, k, sw) { c.save(); c.translate(108, 300 + sw * 8); c.rotate(-.18 + sw * .06); c.scale(k * .55 + .45, k * .55 + .45); [[-60, -92, 1], [-14, -106, 2], [28, -88, 4]].forEach(q => gift(c, q[0], q[1] + 46, 50, 54, q[2], (q[0]) * .005)); c.fillStyle = lg(c, -100, 0, 70, 0, '#c78f56', '#8f5a34'); c.beginPath(); c.moveTo(-72, -70); c.quadraticCurveTo(-134, 40, -84, 108); c.quadraticCurveTo(-20, 142, 48, 104); c.quadraticCurveTo(90, 30, 46, -70); c.quadraticCurveTo(-14, -48, -72, -70); c.fill(); c.strokeStyle = '#fff3d6'; c.lineWidth = 9; c.beginPath(); c.moveTo(-74, -70); c.quadraticCurveTo(-14, -46, 48, -70); c.stroke(); star(c, -16, 30, 32, '#e9b54a'); box(c, -52, 62, 30, 28, 3, '#d9434a'); c.restore(); },
  lampshade(c) { c.fillStyle = lg(c, 90, 0, 330, 0, '#fff0bd', '#f5b95a'); c.beginPath(); c.moveTo(150, -30); c.lineTo(270, -30); c.lineTo(350, 180); c.lineTo(70, 180); c.fill(); box(c, 64, 172, 292, 18, 8, '#d9714a'); box(c, 144, -38, 132, 14, 6, '#d9714a'); for (let i = 0; i < 9; i++) ell(c, 86 + i * 31, 198, 7, 10, '#d9714a'); star(c, 210, 78, 30, '#e8665a'); },
  /* dotted helper lines on the paper */
  guide(c) {
    c.save(); c.scale(PS, PS); c.strokeStyle = 'rgba(70,86,150,.5)'; c.lineWidth = 2.6; c.setLineDash([2, 9]); c.lineCap = 'round'; const S = f => { c.beginPath(); f(); c.stroke(); };
    S(() => { c.moveTo(132, 112); c.quadraticCurveTo(170, 24, 262, 28); c.quadraticCurveTo(262, 60, 290, 112); }); S(() => c.arc(272, 32, 17, 0, TAU)); S(() => c.roundRect(120, 106, 180, 30, 15)); S(() => c.arc(210, 170, 78, -.4, Math.PI + .4)); S(() => { c.moveTo(134, 182); c.quadraticCurveTo(140, 282, 210, 288); c.quadraticCurveTo(280, 282, 286, 182); }); S(() => c.ellipse(185, 164, 6, 8, 0, 0, TAU)); S(() => c.ellipse(235, 164, 6, 8, 0, 0, TAU)); S(() => c.ellipse(210, 184, 13, 10, 0, 0, TAU));
    S(() => { c.moveTo(148, 262); c.quadraticCurveTo(108, 340, 122, 434); c.lineTo(298, 434); c.quadraticCurveTo(312, 340, 272, 262); }); S(() => c.roundRect(117, 356, 186, 24, 6));
    S(() => { c.moveTo(136, 268); c.quadraticCurveTo(92, 288, 62, 366); c.moveTo(114, 338); c.quadraticCurveTo(108, 352, 98, 382); }); S(() => c.arc(72, 392, 25, 0, TAU)); S(() => { c.moveTo(284, 268); c.quadraticCurveTo(328, 288, 358, 366); c.moveTo(306, 338); c.quadraticCurveTo(312, 352, 322, 382); }); S(() => c.arc(348, 392, 25, 0, TAU));
    S(() => { c.moveTo(142, 436); c.lineTo(142, 492); c.moveTo(200, 436); c.lineTo(200, 492); c.moveTo(220, 436); c.lineTo(220, 492); c.moveTo(278, 436); c.lineTo(278, 492); }); S(() => c.roundRect(118, 490, 86, 50, 20)); S(() => c.roundRect(216, 490, 86, 50, 20)); c.restore();
  },
  /* a ready-made drawing for someone who wants to play straight away */
  sample(c, n) {
    const K = [['#e2364a', '#a91f3a'], ['#2f9a5f', '#1d6b48'], ['#3f78d0', '#2a5096'], ['#8a4fc0', '#5f3390']][n % 4], sk = ['#f6c9a4', '#c98a5e', '#8a5637', '#f2bd97'][n % 4]; c.save(); c.scale(PS, PS); c.lineCap = c.lineJoin = 'round';
    const F = (f, col, lw = 5) => { c.beginPath(); f(); c.fillStyle = col; c.fill(); c.strokeStyle = '#35203a'; c.lineWidth = lw; c.stroke(); };
    [[142, 118], [220, 216]].forEach(([a, b]) => { F(() => c.roundRect(a, 420, 58, 86, 8), K[1]); F(() => c.roundRect(b, 490, 86, 50, 20), '#35203a'); F(() => c.roundRect(a - 5, 480, 68, 20, 10), '#fffdf6'); });
    [[1, 0], [-1, 420]].forEach(([s, o]) => { const X = x => o + s * x; F(() => { c.moveTo(X(140), 268); c.quadraticCurveTo(X(92), 288, X(56), 368); c.lineTo(X(98), 386); c.quadraticCurveTo(X(112), 340, X(136), 326); }, K[0]); F(() => c.arc(X(72), 394, 24, 0, TAU), '#4c9a7c'); c.save(); c.translate(X(77), 372); c.rotate(s * .42); F(() => c.roundRect(-29, -10, 58, 20, 10), '#fffdf6'); c.restore(); });
    F(() => { c.moveTo(148, 262); c.quadraticCurveTo(104, 340, 118, 436); c.lineTo(302, 436); c.quadraticCurveTo(316, 340, 272, 262); c.closePath(); }, K[0]); F(() => c.roundRect(196, 262, 28, 174, 4), '#fffdf6'); F(() => c.roundRect(112, 420, 196, 24, 12), '#fffdf6'); F(() => c.roundRect(110, 354, 200, 28, 5), '#35203a'); F(() => c.roundRect(186, 348, 48, 40, 7), '#ffd05a');
    F(() => c.arc(210, 170, 78, 0, TAU), sk); F(() => { c.moveTo(130, 168); c.quadraticCurveTo(116, 280, 210, 292); c.quadraticCurveTo(304, 280, 290, 168); c.quadraticCurveTo(272, 196, 246, 190); c.quadraticCurveTo(210, 176, 174, 190); c.quadraticCurveTo(148, 196, 130, 168); }, '#fffdf6'); F(() => c.ellipse(210, 226, 16, 10, 0, 0, Math.PI), '#c0394a', 4); F(() => { c.moveTo(210, 204); c.quadraticCurveTo(170, 190, 152, 214); c.quadraticCurveTo(186, 228, 210, 210); c.quadraticCurveTo(234, 228, 268, 214); c.quadraticCurveTo(250, 190, 210, 204); }, '#fffdf6', 4);
    ell(c, 185, 162, 7, 10, '#35203a'); ell(c, 235, 162, 7, 10, '#35203a'); ell(c, 187, 158, 2.6, 3, '#fff'); ell(c, 237, 158, 2.6, 3, '#fff'); ell(c, 156, 186, 13, 9, 'rgba(235,90,90,.55)'); ell(c, 264, 186, 13, 9, 'rgba(235,90,90,.55)'); F(() => c.ellipse(210, 184, 14, 11, 0, 0, TAU), '#ee8a78', 4);
    F(() => { c.moveTo(128, 116); c.quadraticCurveTo(168, 20, 266, 28); c.quadraticCurveTo(256, 60, 292, 116); c.closePath(); }, K[0]); F(() => c.arc(274, 34, 18, 0, TAU), '#fffdf6'); F(() => c.roundRect(116, 104, 188, 34, 17), '#fffdf6'); c.restore();
  }
};

/* ---------- the drawing pad ---------- */
const Pad = {
  col: '#e2364a', size: 12, tool: 'pen', undo: [], used: false,
  init(cv, onChange) {
    this.cv = cv; cv.width = PW * PS; cv.height = PH * PS; this.c = cv.getContext('2d', { willReadFrequently: true }); this.c.lineCap = this.c.lineJoin = 'round'; let last = null, mid = null, id = null;
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    cv.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); const p = at(e); this.save(); this.used = true; if (this.tool == 'fill') { const ok = this.fill(p[0] | 0, p[1] | 0); if (!ok) { this.undo.pop(); this.leak && this.leak(); } onChange(); return; } id = e.pointerId; cv.setPointerCapture(id); last = mid = p; this.style(); this.c.beginPath(); this.c.arc(p[0], p[1], this.size * PS / 2, 0, TAU); this.c.fill(); });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (L.length ? L : [e]).forEach(v => { const p = at(v), m = [(last[0] + p[0]) / 2, (last[1] + p[1]) / 2]; this.c.beginPath(); this.c.moveTo(mid[0], mid[1]); this.c.quadraticCurveTo(last[0], last[1], m[0], m[1]); this.c.stroke(); last = p; mid = m; }); });
    const up = e => { if (e.pointerId !== id) return; if (last) { this.c.beginPath(); this.c.moveTo(mid[0], mid[1]); this.c.lineTo(last[0], last[1]); this.c.stroke(); } id = null; this.c.globalCompositeOperation = 'source-over'; onChange(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  },
  style() { const c = this.c; c.globalCompositeOperation = this.tool == 'rub' ? 'destination-out' : 'source-over'; c.strokeStyle = c.fillStyle = this.col; c.lineWidth = this.size * PS * (this.tool == 'rub' ? 1.7 : 1); },
  save() { this.undo.push(this.c.getImageData(0, 0, this.cv.width, this.cv.height)); if (this.undo.length > 14) this.undo.shift(); },
  back() { const u = this.undo.pop(); if (u) this.c.putImageData(u, 0, 0); },
  clear() { this.c.globalCompositeOperation = 'source-over'; this.c.clearRect(0, 0, this.cv.width, this.cv.height); },
  /* paint pot. Says no when the shape has a gap and the paint would run off the paper */
  fill(x, y) {
    const w = this.cv.width, h = this.cv.height, im = this.c.getImageData(0, 0, w, h), D = im.data, i0 = (y * w + x) * 4, T = [D[i0], D[i0 + 1], D[i0 + 2], D[i0 + 3]], C = [1, 3, 5].map(i => parseInt(this.col.slice(i, i + 2), 16));
    const same = i => { const a = D[i + 3]; if (T[3] < 40) return a < 150; return a > 40 && Math.abs(D[i] - T[0]) + Math.abs(D[i + 1] - T[1]) + Math.abs(D[i + 2] - T[2]) < 90; }, seen = new Uint8Array(w * h), st = [y * w + x], got = []; seen[st[0]] = 1;
    while (st.length) { const p = st.pop(), X = p % w, Y = p / w | 0; if (!same(p * 4)) { got.push(p); continue; } if (T[3] < 40 && (!X || !Y || X == w - 1 || Y == h - 1)) return false; got.push(p); if (X && !seen[p - 1]) { seen[p - 1] = 1; st.push(p - 1); } if (X < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; st.push(p + 1); } if (Y && !seen[p - w]) { seen[p - w] = 1; st.push(p - w); } if (Y < h - 1 && !seen[p + w]) { seen[p + w] = 1; st.push(p + w); } }
    for (const p of got) { const i = p * 4, a = same(i) && !(T[3] < 40) ? 0 : D[i + 3] / 255; if (T[3] < 40) { D[i] = D[i] * a + C[0] * (1 - a); D[i + 1] = D[i + 1] * a + C[1] * (1 - a); D[i + 2] = D[i + 2] * a + C[2] * (1 - a); D[i + 3] = 255; } else if (a == 0) { D[i] = C[0]; D[i + 1] = C[1]; D[i + 2] = C[2]; D[i + 3] = 255; } }
    this.c.putImageData(im, 0, 0); return true;
  }
};
