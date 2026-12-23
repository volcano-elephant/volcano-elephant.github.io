// Small extras. The site still works without this file.
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// "Let Bobby pick a game": his trunk shoots out a game, then we go to it.
const pick = $('#pick');
if (pick) {
  let busy = false;
  const cards = [...document.querySelectorAll('.card a')];
  const go = ev => {
    if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); if (busy) return;
    const a = cards[Math.floor(Math.random() * cards.length)];
    if (calm) { location.href = a.href; return; }
    busy = true;
    const t = $('.trunk').getBoundingClientRect(), x = t.right - t.width * .1, y = t.top + t.height * .05, W = Math.min(innerWidth * .78, 620), H = W * 9 / 16;
    $('.hero').classList.add('puff');
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('i'), s = 12 + Math.random() * 30, dx = (Math.random() - .5) * innerWidth * .8, up = 120 + Math.random() * 260; b.className = 'blob'; b.style.width = b.style.height = s + 'px'; document.body.append(b);
      const at = (px, py, k) => ({ transform: `translate(${x + px}px,${y + py}px) scale(${k})` });
      b.animate([{ ...at(0, 0, .2), easing: 'ease-out' }, { ...at(dx * .5, -up, 1), easing: 'ease-in' }, at(dx, innerHeight, 1)], { duration: 900 + Math.random() * 500, delay: 250 + i * 12, fill: 'both' });
    }
    const p = document.createElement('div'), im = new Image(); im.src = a.querySelector('img').currentSrc || a.querySelector('img').src.replace('640', '1280'); im.alt = ''; p.className = 'pop'; p.style.width = W + 'px'; p.style.height = H + 'px'; p.append(im); document.body.append(p);
    p.animate([{ transform: `translate(${x - W / 2}px,${y - H / 2}px) scale(.02) rotate(-40deg)`, easing: 'cubic-bezier(.2,.9,.3,1.150)' }, { transform: `translate(${(innerWidth - W) / 2}px,${(innerHeight - H) / 2}px) scale(1) rotate(-2deg)` }], { duration: 750, delay: 300, fill: 'both' });
    setTimeout(() => location.href = a.href, 1650);
  };
  pick.addEventListener('click', go); $('.bobby').addEventListener('click', go);
  addEventListener('pageshow', e => { if (e.persisted) { busy = false; document.querySelectorAll('.pop,.blob').forEach(n => n.remove()); $('.hero').classList.remove('puff'); } });
}

// Search box. It appears by itself when the site has more than eight games.
const find = $('#find');
if (find) find.addEventListener('input', () => {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
  document.querySelectorAll('.card').forEach(c => { c.hidden = !words.every(w => c.dataset.find.includes(w)); if (!c.hidden) n++; });
  $('#none').hidden = n > 0;
});

// Play: the game opens over the page and fills the window.
const play = $('#play');
if (play) {
  let box = null;
  const open = () => {
    if (box) return;
    box = document.createElement('div'); box.className = 'theatre';
    box.innerHTML = '<nav><button type="button" class="x">Close game</button><b></b><a target="_blank" rel="noopener">Buy me a coffee</a><button type="button" class="f">Full screen</button></nav><iframe allow="fullscreen; autoplay; gamepad; hid; bluetooth; accelerometer; gyroscope" allowfullscreen></iframe>';
    box.querySelector('b').textContent = play.dataset.title;
    const c = box.querySelector('a'); if (play.dataset.coffee) c.href = play.dataset.coffee; else c.remove();
    const f = box.querySelector('iframe'), fs = box.querySelector('.f'); f.title = play.dataset.title; f.src = play.href;
    if (!f.requestFullscreen) fs.remove(); else fs.onclick = () => { f.requestFullscreen(); f.focus(); };
    f.onload = () => { f.focus(); f.contentWindow.focus(); };
    box.querySelector('.x').onclick = () => history.state && history.state.playing ? history.back() : close();
    document.body.append(box); document.documentElement.classList.add('playing');
  };
  const close = () => { if (!box) return; box.remove(); box = null; document.documentElement.classList.remove('playing'); play.focus({ preventScroll: true }); };
  play.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.pushState({ playing: 1 }, '', '#play'); open(); });
  addEventListener('popstate', () => location.hash === '#play' ? open() : close());
  if (location.hash === '#play') { history.replaceState({}, '', location.pathname); history.pushState({ playing: 1 }, '', '#play'); open(); }
}

const copy = $('#copy');
if (copy) copy.onclick = async () => { try { await navigator.clipboard.writeText(copy.dataset.url); copy.textContent = 'Link copied'; } catch { prompt('Copy this link', copy.dataset.url); } setTimeout(() => copy.textContent = 'Copy link', 2000); };
