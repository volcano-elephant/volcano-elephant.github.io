/* audio.js: every sound is made here with the Web Audio API. The tunes are old carols, played on a music box. */
const Snd = {
  on: true, ac: null, tune: null, next: 0, i: 0,
  boot() { if (this.ac) { if (this.ac.state == 'suspended') this.ac.resume(); return; } try { const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = A.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(A.destination); const n = A.sampleRate * 1.8 | 0, b = A.createBuffer(2, n, A.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; } const v = A.createConvolver(); v.buffer = b; this.wet = A.createGain(); this.wet.gain.value = .32; this.wet.connect(v); v.connect(this.out); this.mus = A.createGain(); this.mus.gain.value = .5; this.mus.connect(this.out); this.mus.connect(this.wet); this.fx = A.createGain(); this.fx.gain.value = .9; this.fx.connect(this.out); this.fx.connect(this.wet); setInterval(() => this.tick(), 60); } catch (e) { this.ac = null; } },
  mute(v) { this.on = !v; if (this.out) this.out.gain.linearRampToValueAtTime(this.on ? .8 : 0, this.ac.currentTime + .1); },
  f(n) { const m = /([A-G])(#|b)?(\d)/.exec(n), s = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] == '#' ? 1 : m[2] ? -1 : 0) + (+m[3] + 1) * 12; return 440 * 2 ** ((s - 69) / 12); },
  tone(f, t, d, v, type = 'sine', to = this.fx, f2) { const A = this.ac, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .03); },
  bell(f, t, d, v, to) { this.tone(f, t, d, v, 'sine', to); this.tone(f * 3.01, t, d * .35, v * .22, 'sine', to); this.tone(f * 5.4, t, d * .12, v * .1, 'sine', to); },
  hiss(t, d, v, freq = 2000, q = .8, f2) { const A = this.ac, n = A.sampleRate * d | 0, b = A.createBuffer(1, n, A.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; const s = A.createBufferSource(); s.buffer = b; const l = A.createBiquadFilter(); l.type = 'bandpass'; l.frequency.setValueAtTime(freq, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); l.Q.value = q; const g = A.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l); l.connect(g); g.connect(this.fx); s.start(t); },
  play(n, k = 1) {
    if (!this.ac || !this.on) return; const t = this.ac.currentTime + .005, T = (...a) => this.tone(...a);
    switch (n) {
      case 'step': this.hiss(t, .05, .05 * k, 700, 1); break; case 'jump': T(260, t, .16, .12, 'sine', this.fx, 520); break;
      case 'land': this.hiss(t, .09, .13, 260, 1); break; case 'thud': T(120, t, .3, .5, 'triangle', this.fx, 45); this.hiss(t, .16, .3, 400, .7); break;
      case 'boing': T(170, t, .4, .26, 'triangle', this.fx, 620); T(340, t + .03, .3, .1, 'sine', this.fx, 980); break;
      case 'creak': T(190, t, .28, .1, 'sawtooth', this.fx, 310); T(97, t, .28, .1, 'square', this.fx, 140); this.hiss(t, .25, .08, 900, 4, 1500); break;
      case 'duck': T(720, t, .1, .2, 'square', this.fx, 1150); T(1050, t + .11, .14, .16, 'square', this.fx, 620); break;
      case 'drum': [0, .1, .2].forEach(d => { T(180, t + d, .16, .3, 'triangle', this.fx, 80); this.hiss(t + d, .1, .2, 1800); }); break;
      case 'xylo': [0, 4, 7, 11, 16].forEach((q, i) => this.bell(620 * 2 ** (q / 12), t + i * .05, .4, .16, this.fx)); break;
      case 'tins': for (let i = 0; i < 6; i++) this.bell(900 + Math.random() * 1500, t + i * .06, .18, .12, this.fx); this.hiss(t, .3, .12, 3500); break;
      case 'ring': for (let i = 0; i < 9; i++) this.bell(i % 2 ? 1500 : 1760, t + i * .05, .12, .1, this.fx); break;
      case 'bark': T(330, t, .13, .28, 'sawtooth', this.fx, 170); this.hiss(t, .1, .2, 900, 1); break; case 'meow': T(520, t, .16, .16, 'sawtooth', this.fx, 860); T(860, t + .15, .3, .14, 'sawtooth', this.fx, 420); break;
      case 'munch': [0, .14, .28].forEach(d => this.hiss(t + d, .07, .25, 1700, 1.4)); break; case 'snow': this.hiss(t, .22, .1, 3200, .6, 900); break; case 'steam': this.hiss(t, 1.1, .35, 4200, .5, 1200); break;
      case 'pie': [0, 4, 7].forEach((q, i) => this.bell(1046 * 2 ** (q / 12), t + i * .07, .5, .2, this.fx)); break; case 'lamp': this.bell(784, t, .7, .16, this.fx); this.bell(1175, t + .09, .7, .12, this.fx); break;
      case 'draw': T(700 + Math.random() * 500, t, .05, .025, 'sine'); break; case 'pop': T(420, t, .1, .22, 'sine', this.fx, 1200); break; case 'rub': this.hiss(t, .18, .16, 1400, 2, 700); break;
      case 'deflate': T(600, t, .7, .07, 'sawtooth', this.fx, 160); break; case 'click': T(880, t, .07, .12, 'sine', this.fx, 1320); break;
      case 'wake': T(330, t, .22, .2, 'triangle', this.fx, 440); T(440, t + .24, .4, .2, 'triangle', this.fx, 300); break; case 'poof': this.hiss(t, .5, .25, 700, .6, 3800); for (let i = 0; i < 5; i++) this.bell(1300 + i * 260, t + .1 + i * .05, .4, .07, this.fx); break;
      case 'slide': this.hiss(t, 1.1, .2, 500, 1.2, 1300); break; case 'gift': this.bell(660 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][k % 8] / 12), t, .6, .2, this.fx); break;
      case 'jingle': for (let i = 0; i < 6; i++) this.bell(2200 + (i % 3) * 320, t + i * .09, .18, .06, this.fx); break;
      case 'win': 'G4 C5 E5 G5 E5 G5 C6'.split(' ').forEach((q, i) => this.bell(this.f(q), t + i * .11, .9, .2, this.fx)); break;
    }
  },
  T: {
    silent: { bpm: 84, bar: 3, m: 'G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:.5 D4 C4:6', c: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
    sneak: { bpm: 132, bar: 4, pizz: 1, up: 3, m: 'E4 E4 B4 B4 A4 G4 F#4 E4 D4 E4 F#4 G4 A4 B4:3 E4 E4 B4 B4 A4 G4 F#4 E4 D4 E4 F#4 G4 A4 B4:3 B4 C5 A4 B4 C5 D5 E5 B4 A4 G4 E4 F#4 G4 A4:2 G4 A4 B4:2 C5 B4 B4 A4 G4 F#4 E4:2 G4:.5 F#4:.5 E4 A4:2 G4 A4 B4 C5 D5 E5 B4 A4 G4 F#4 E4:3', c: 'Em Em C B Em Em C B Am G Am C G D Em Am G D Em' },
    deck: { bpm: 144, bar: 4, m: 'G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 D5:1.5 E5:.5 F5 D5 E5:1.5 F5:.5 G5 D5 E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 B5 A5 G5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5 D5 C5:2', c: 'C C G C C C G C G C C G C C F C' },
    bells: { bpm: 168, bar: 4, m: 'E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4', c: 'C C C C F C G G C C C C F C G C' }
  },
  music(n) { if (this.want == n) return; this.want = n; this.tune = null; this.next = 0; },
  tick() {
    if (!this.ac || !this.want || !this.on) return; const A = this.ac, S = this.T[this.want];
    if (!this.tune) { const ev = [], CH = { C: ['C3', 'E3', 'G3'], G: ['G2', 'B2', 'D3'], F: ['F2', 'A2', 'C3'], Em: ['E2', 'G2', 'B2'], B: ['B2', 'D#3', 'F#3'], Am: ['A2', 'C3', 'E3'], D: ['D3', 'F#3', 'A3'] }; let b = 0, last = 0; S.m.split(' ').forEach(q => { const [n, d = 1] = q.split(':'); ev.push([b, n, +d, 0]); b += +d; }); last = b; const o = S.up ? 1 : 0; S.c.split(' ').forEach((k, i) => { for (let j = 0; j < S.bar; j++) { const at = o + i * S.bar + j; if (at < last) ev.push([at, CH[k][S.bar == 3 ? j : [0, 2, 1, 2][j]], 1, 1]); } }); ev.sort((a, b) => a[0] - b[0]); this.tune = { ev, len: Math.ceil((last + S.bar) / S.bar) * S.bar }; this.i = 0; this.t0 = Math.max(A.currentTime + .25, 0); }
    const sp = 60 / S.bpm; if (A.currentTime - this.t0 > this.tune.len * sp + 1) this.t0 = A.currentTime + .1;
    while (1) { const e = this.tune.ev[this.i]; if (!e) { this.i = 0; this.t0 += this.tune.len * sp; break; } const t = this.t0 + e[0] * sp; if (t > A.currentTime + .25) break; if (t > A.currentTime - .05) { const f = this.f(e[1]); if (e[3]) this.tone(f, t, S.pizz ? .22 : .6, .13, 'triangle', this.mus); else { this.bell(f * (S.pizz ? 1 : 2), t, S.pizz ? .5 : 1.6, .17, this.mus); if (!S.pizz) this.bell(f, t, 1, .06, this.mus); } } this.i++; }
  }
};
