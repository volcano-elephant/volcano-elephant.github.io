/* ui.js: buttons, screens and the main loop. */
const show = (id, v) => { $(id).hidden = !v; };
function go(m) { mode = m; document.body.dataset.end = ''; document.body.dataset.mode = m; ['title', 'draw', 'map', 'hud', 'card'].forEach(k => show(k, k == (m == 'play' ? 'hud' : m))); if (m == 'title' || m == 'map') { P = null; Snd.music('bells'); } if (m == 'map') { village = null; layMap(); } if (m == 'draw') { Snd.music('deck'); } $('sound').hidden = false; }
function showHud() { go('play'); const L = P.L; document.querySelectorAll('#tools [data-t]').forEach(b => { const i = TOOLS.indexOf(b.dataset.t); b.hidden = i >= L.tools; }); $('pies').innerHTML = P.pies.map(() => '<i></i>').join(''); layPies(); }
function layPies() { [...$('pies').children].forEach((e, i) => e.classList.toggle('on', !!P.pies[i].got)); }
const NAMES = { cane: 'Candy cane: walk on it', snow: 'Snow: makes things quiet', jelly: 'Jelly: bounce on it', treat: 'Biscuit: for hungry pets', balloon: 'Balloon: jump up and grab it', rubber: 'Rubber: rub out a drawing' };
function pickTool(k) { if (!k || (k != 'rubber' && TOOLS.indexOf(k) >= P.L.tools)) return; tool = k; document.querySelectorAll('#tools button').forEach(b => { const on = b.dataset.t == k; b.setAttribute('aria-pressed', on); if (on) b.classList.remove('nudge'); }); $('tip').textContent = NAMES[k]; $('tip').classList.remove('go'); void $('tip').offsetWidth; $('tip').classList.add('go'); }
let nudged = ''; function nudge(k) { if (nudged == k) return; nudged = k; document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('nudge', b.dataset.t == k)); setTimeout(() => { nudged = ''; document.querySelectorAll('#tools button').forEach(b => b.classList.remove('nudge')); }, 1500); }
let toastT = 0; function toast(s, d = 2) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), d * 1000); }

/* ---------- end of a house ---------- */
function finish() {
  const i = P.i, got = P.pies.filter(p => p.got).length, s = 1 + (got == P.pies.length ? 1 : 0) + (P.wakes == 0 ? 1 : 0); Save.done[i] = Math.max(Save.done[i] || 0, s); Save.far = Math.max(Save.far, Math.min(7, i + 1)); store(); const all = LEVELS.every((_, k) => Save.done[k]), end = i == 7 && all;
  $('cardT').textContent = end ? 'Merry Christmas!' : (P.wakes ? ['Presents delivered!', 'What a night!', 'Phew, you did it!'][i % 3] : ['Ho ho hush!', 'Nobody saw a thing!', 'Quiet as a mouse!'][i % 3]); $('cardS').textContent = end ? `Every house has presents. ${Save.name ? 'Father Christmas was drawn by ' + Save.name + '.' : 'Your drawing saved Christmas.'}` : L8(i); $('stars').innerHTML = [['Presents under the tree', 1], [`Mince pies: ${got} of ${P.pies.length}`, got == P.pies.length], [P.wakes ? `Woke someone up: ${P.wakes} ${P.wakes == 1 ? 'time' : 'times'}` : 'Nobody woke up', !P.wakes]].map(q => `<li class="${q[1] ? 'on' : ''}"><b></b><span>${q[0]}</span></li>`).join('');
  $('next').textContent = i == 7 ? 'Back to the village' : 'Next house'; $('next').dataset.n = i == 7 ? '' : i + 1; show('card', true); document.body.dataset.end = 1; $('next').focus({ preventScroll: true });
}
const L8 = i => i < 7 ? `Next stop: ${LEVELS[i + 1].name}` : 'That was the last house.';

/* ---------- map buttons ---------- */
function layMap() { const sp = mapSpots(), s = mapScale(); $('spots').innerHTML = LEVELS.map((L, i) => { const open = i <= Save.far; return `<button data-i="${i}" ${open ? '' : 'disabled'} style="left:${sp[i][0]}px;top:${sp[i][1] - 110 * s}px;width:${Math.max(120, 170 * s)}px;height:${128 * s + 48}px"><span>${open ? L.name : 'Not yet'}<em>${[1, 2, 3].map(k => `<i class="${(Save.done[i] || 0) >= k ? 'on' : ''}"></i>`).join('')}</em></span></button>`; }).join(''); }
$('spots').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { Snd.boot(); Snd.play('click'); startLevel(+b.dataset.i); } });

/* ---------- drawing screen ---------- */
const COLS = ['#e2364a', '#fffdf6', '#35203a', '#f6c9a4', '#c98a5e', '#8a5637', '#ff9bb0', '#ffd05a', '#f0873c', '#2f9a5f', '#3f78d0', '#8a4fc0'], CN = ['Red', 'White', 'Black', 'Peach', 'Tan', 'Brown', 'Pink', 'Gold', 'Orange', 'Green', 'Blue', 'Purple'];
let sampleN = 0, pv = $('pv').getContext('2d'), builtOK = false;
function rebuild() { builtOK = Hero.build($('paper')); $('ready').disabled = !builtOK; if (!builtOK) Hero.parts = null; }
$('cols').innerHTML = COLS.map((k, i) => `<button data-c="${k}" style="--k:${k}" aria-label="${CN[i]}" title="${CN[i]}"></button>`).join('');
function markPad() { document.querySelectorAll('#cols button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c == Pad.col)); document.querySelectorAll('#sizes button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s == Pad.size)); document.querySelectorAll('#ptools [data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p == Pad.tool)); }
$('cols').onclick = e => { const b = e.target.closest('button'); if (b) { Pad.col = b.dataset.c; if (Pad.tool == 'rub') Pad.tool = 'pen'; markPad(); } }; $('sizes').onclick = e => { const b = e.target.closest('button'); if (b) { Pad.size = +b.dataset.s; if (Pad.tool == 'fill') Pad.tool = 'pen'; markPad(); } };
$('ptools').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = b.dataset.p, a = b.dataset.a; if (p) Pad.tool = p; if (a == 'undo') { Pad.back(); rebuild(); } if (a == 'clear') { Pad.save(); Pad.clear(); rebuild(); } if (a == 'guide') { const g = $('guide'); g.hidden = !g.hidden; b.setAttribute('aria-pressed', !g.hidden); } markPad(); };
Pad.init($('paper'), rebuild); Pad.leak = () => { const e = $('leak'); e.classList.add('on'); clearTimeout(Pad.lt); Pad.lt = setTimeout(() => e.classList.remove('on'), 2600); };
{ const g = $('guide'); g.width = PW * PS; g.height = PH * PS; Hero.guide(g.getContext('2d')); }
function preview() { const e = $('pv'), w = e.clientWidth, h = e.clientHeight; if (!w) return; const d = Math.min(2, devicePixelRatio || 1); if (e.width != Math.round(w * d)) { e.width = Math.round(w * d); e.height = Math.round(h * d); } const c = pv, r = Math.min(w / 2, h * .42), X = w / 2, Y = r + 2; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.save(); c.beginPath(); c.arc(X, Y, r - 3, 0, TAU); c.clip(); c.fillStyle = lg(c, 0, 0, 0, Y + r, '#22347f', '#7f8fd6', '#e8b9c6'); c.fillRect(0, 0, w, h); for (let i = -1; i < 5; i++) pine(c, X - r + ((i * r * .62 - T * 26) % (r * 3) + r * 3) % (r * 3) - r * .4, Y + r * .58, r * .75, '#3f6f9c', '#e6eeff'); c.fillStyle = '#f4f7ff'; c.beginPath(); c.ellipse(X, Y + r * 1.02, r * 1.3, r * .5, 0, 0, TAU); c.fill(); if (Hero.parts) Hero.draw(c, X, Y + r * .72, r * 1.38, { t: T, ph: T * 7, walk: Math.sin(T * .5) > -.6 ? .9 : 0 }); c.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const y = ((i * 47 + T * (18 + i % 5 * 5)) % (r * 2)); c.beginPath(); c.arc(X - r + (i * 71 + Math.sin(T + i) * 9) % (r * 2), y, 1.4 + i % 3 * .6, 0, TAU); c.fill(); } c.restore(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; c.beginPath(); c.arc(X, Y, r - 3, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = r * .06; c.lineCap = 'round'; c.beginPath(); c.arc(X, Y, r * .84, 3.5, 4.2); c.stroke(); poly(c, [[X - r * .72, Y + r * .74], [X + r * .72, Y + r * .74], [X + r * .86, h - 2], [X - r * .86, h - 2]], lg(c, 0, Y + r * .7, 0, h, '#d9434a', '#8f1e35')); box(c, X - r * .78, Y + r * .7, r * 1.56, r * .1, 5, '#ffd36f'); }

/* ---------- buttons ---------- */
function loadPic(done) { if (!Save.pic) return done(false); const im = new Image(); im.onload = () => { Pad.clear(); Pad.c.drawImage(im, 0, 0, $('paper').width, $('paper').height); done(Hero.build($('paper'))); }; im.onerror = () => done(false); im.src = Save.pic; }
const press = (id, f) => $(id).addEventListener('click', e => { Snd.boot(); Snd.play('click'); e.currentTarget.blur(); f(e); });
press('start', () => { rebuild(); go('draw'); markPad(); }); press('keep', () => go('map'));
press('ready', () => { if (!builtOK) return; Save.name = $('artist').value.trim().slice(0, 24); try { const s = mk(PW, PH); s.getContext('2d').drawImage($('paper'), 0, 0, PW, PH); Save.pic = s.toDataURL('image/png'); } catch (e) { } store(); Snd.play('win'); if (Save.far == 0 && !Save.done[0]) startLevel(0); else go('map'); });
press('redraw', () => { rebuild(); go('draw'); markPad(); }); press('home', () => go('title')); press('toMap', () => go('map')); press('next', e => { const n = $('next').dataset.n; if (n === '') go('map'); else startLevel(+n); }); press('again', () => startLevel(P.i)); press('cardMap', () => go('map')); press('hint', askHint); press('sample', () => { Pad.save(); Pad.clear(); Hero.sample(Pad.c, sampleN++); rebuild(); }); press('restart', () => startLevel(P.i));
press('sound', () => { Snd.mute(Snd.on); $('sound').setAttribute('aria-pressed', Snd.on); $('sound').setAttribute('aria-label', Snd.on ? 'Turn sound off' : 'Turn sound on'); });
$('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b && P) { b.blur(); Snd.boot(); Snd.play('click'); pickTool(b.dataset.t); } });
document.querySelectorAll('#tools canvas').forEach(e => { e.width = e.height = 128; toolIcon(e, e.parentElement.dataset.t); });
document.querySelectorAll('#pad button').forEach(b => { const k = b.dataset.k, on = e => { e.preventDefault(); In.touch[k] = 1; if (k == 'jump') In.jumpP = .14; if (k == 'd') In.downP = 1; b.classList.add('on'); Snd.boot(); }, off = () => { In.touch[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, off)); b.addEventListener('contextmenu', e => e.preventDefault()); });
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch'); addEventListener('touchstart', () => { if (!document.body.classList.contains('touch')) document.body.classList.add('touch'); }, { passive: true, once: true });
$('artist').addEventListener('keydown', e => { if (e.key == 'Enter') $('ready').click(); });

/* ---------- main loop ---------- */
let last = 0, acc = 0, slow = 0, piesSeen = -1;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); if (!VW) { resize(); return; } if (document.hidden) return; T += dt; step(dt); if (raw > .026 && raw < .2) slow++; else slow = Math.max(0, slow - .5); if (slow > 90 && quality > .55) { quality *= .78; slow = 0; resize(); }
}
function step(dt) {
  if (mode == 'play' && P) { pollPad(); if ($('card').hidden) { acc += dt; while (acc > 1 / 120) { acc -= 1 / 120; tick(1 / 120); } } else P.t += dt; moveCam(dt); drawPlay(dt); const m = clamp(P.meter, 0, 100), k = m > 66 ? 2 : m > 30 ? 1 : 0; $('bar').style.transform = `scaleX(${m / 100})`; $('meter').dataset.k = P.st == 'woken' ? 3 : k; $('ink').style.setProperty('--f', clamp(inkLeft(), 0, 1)); const g = P.pies.filter(p => p.got).length; if (g != piesSeen) { piesSeen = g; layPies(); } }
  else if (mode == 'draw') { drawScene(dt); preview(); } else drawScene(dt);
}
let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); P0.pic = null; if (mode == 'map') layMap(); }, 120); });
function boot(d) { resize(); loadPic(ok => { if (!ok) { Hero.sample(Pad.c, 0); Hero.build($('paper')); Pad.clear(); } $('keep').hidden = !ok; $('start').textContent = ok ? 'Draw a new one' : 'Draw Father Christmas'; $('start').classList.toggle('second', ok); $('artist').value = Save.name || ''; go('title'); if (d && d.i >= 0 && ok) startLevel(d.i); requestAnimationFrame(frame); }); }
window.claude?.hot?.snapshot?.(() => ({ i: mode == 'play' && P ? P.i : -1 }));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
