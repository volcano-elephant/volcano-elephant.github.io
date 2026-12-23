// The page templates.
import { volcano, mug } from './art.mjs';

const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const coffee = (site, text, cls = '') => site.coffee ? `<a class="coffee ${cls}" href="${e(site.coffee)}" target="_blank" rel="noopener">${mug}<span>${text}</span></a>` : '';

function shell({ site, version, title, description, path, picture, alt, data = [], type = 'website', body, cls = '', index = true }) {
  const url = site.url + path, img = site.url + picture;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
${index ? `<link rel="canonical" href="${url}">\n<meta name="robots" content="max-image-preview:large">` : '<meta name="robots" content="noindex">'}
${site.googleVerification ? `<meta name="google-site-verification" content="${e(site.googleVerification)}">` : ''}
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${e(site.name)}">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(alt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@${e(site.x)}"><meta name="twitter:creator" content="@${e(site.x)}">
<meta name="twitter:title" content="${e(title)}"><meta name="twitter:description" content="${e(description)}"><meta name="twitter:image" content="${img}"><meta name="twitter:image:alt" content="${e(alt)}">
<meta name="theme-color" content="${cls === 'home' ? '#ffc42e' : '#2d1238'}">
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-180.png">
<link rel="preload" href="/assets/fonts/bagel-fat-one.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css?v=${version}">
<script src="/assets/app.js?v=${version}" defer></script>
${data.map(json).join('\n')}
</head>
<body class="${cls}">
<a class="skip" href="#main">Skip to the games</a>
<header class="top"><a class="mark" href="/"><img src="/icon.svg" width="44" height="44" alt="">${cls === 'home' ? '' : `<span>${e(site.name)}</span>`}</a>${coffee(site, 'Buy me a coffee')}</header>
${body}
<footer>
<p>Made by <a href="https://x.com/${e(site.x)}" target="_blank" rel="me noopener">${e(site.maker)}</a>. Every game is free, with no ads and no sign-up.</p>
${coffee(site, 'Buy me a coffee')}
</footer>
</body>
</html>
`;
}

const card = (g, i, big) => `<li class="card${big ? ' big' : ''}" data-find="${e([g.title, g.tagline, ...g.tags].join(' ').toLowerCase())}">
<a href="/games/${g.slug}/"><img src="/games/${g.slug}/cover-${big ? 1280 : 640}.webp" srcset="/games/${g.slug}/cover-640.webp 640w, /games/${g.slug}/cover-1280.webp 1280w" sizes="${big ? '(max-width:800px) 94vw, 760px' : '(max-width:640px) 94vw, 560px'}" width="1280" height="720" alt="${e(g.title)} game screen"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>
<div><h3>${e(g.title)}</h3><p>${e(g.tagline || g.description)}</p></div></a></li>`;

export function home({ site, games, version }) {
  const find = games.length > 8 ? `<label class="find"><span>Find a game</span><input id="find" type="search" autocomplete="off" placeholder="Cars, drawing, Christmas"></label><p id="none" hidden>No game matches that. Try a shorter word.</p>` : '';
  return shell({
    site, version, path: '/', cls: 'home', picture: '/share.jpg', alt: `${site.name}, with an elephant in a volcano`,
    title: `${site.name}: ${site.tagline.toLowerCase()}`, description: site.description,
    data: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: site.url + '/', description: site.description, author: { '@type': 'Person', name: site.maker, url: `https://x.com/${site.x}` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Games', itemListElement: games.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${site.url}/games/${g.slug}/` })) }],
    body: `<section class="hero">
<div class="words"><h1>${e(site.name).replace(' ', '<br>')}</h1><p>${e(site.tagline)}. No download, no sign-up, no ads.</p>${games.length ? `<a class="go" id="pick" href="/games/${games[0].slug}/">Let Bobby pick a game</a>` : ''}</div>
${volcano}
</section>
<main id="main"><h2>Games in the volcano</h2>${find}
<ul class="games n${Math.min(games.length, 4)}">
${games.map((g, i) => card(g, i, i === 0)).join('\n')}
</ul></main>`,
  });
}

export function gamePage({ site, g, games, version }) {
  const url = `${site.url}/games/${g.slug}/`, others = games.filter(o => o !== g);
  const near = others.map(o => [o.tags.filter(t => g.tags.includes(t)).length, o]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`${g.title}: ${g.tagline || 'play it free in your browser'}`)}&url=${encodeURIComponent(url)}&via=${encodeURIComponent(site.x)}`;
  return shell({
    site, version, path: `/games/${g.slug}/`, cls: 'game', picture: `/games/${g.slug}/share.jpg`, alt: `${g.title} game screen`,
    title: `${g.title}: play free in your browser | ${site.name}`, description: g.description,
    data: [{
      '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], name: g.title, url, description: g.description, image: `${url}cover-1280.webp`, datePublished: g.date, genre: g.tags, inLanguage: 'en',
      gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any', isAccessibleForFree: true, author: { '@type': 'Person', name: site.maker, url: `https://x.com/${site.x}` }, offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    }, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: site.name, item: site.url + '/' }, { '@type': 'ListItem', position: 2, name: g.title, item: url }] }],
    body: `<main id="main">
<div class="intro"><h1>${e(g.title)}</h1>${g.tagline ? `<p>${e(g.tagline)}</p>` : ''}</div>
<a class="stage" id="play" href="play/" data-title="${e(g.title)}" data-coffee="${e(site.coffee)}"><img src="cover-1280.webp" srcset="cover-640.webp 640w, cover-1280.webp 1280w" sizes="(max-width:1100px) 94vw, 1060px" width="1280" height="720" alt="${e(g.title)} game screen" fetchpriority="high"><span class="go">Play ${e(g.title)}</span></a>
<div class="facts">
<section><h2>About the game</h2>${(g.about.length ? g.about : [g.description]).map(p => `<p>${e(p)}</p>`).join('')}
<p class="small">Added ${day(g.date)}. ${g.tags.length ? `${e(g.tags.join(', '))}.` : ''}</p>
<div class="share"><a href="${e(post)}" target="_blank" rel="noopener">Share on X</a><button type="button" id="copy" data-url="${url}">Copy link</button></div></section>
${g.controls.length ? `<section><h2>How to play</h2><dl>${g.controls.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl></section>` : ''}
</div>
${site.coffee ? `<aside><p>${e(g.title)} is free. If it made you smile, you can say thanks with a coffee.</p>${coffee(site, 'Buy me a coffee', 'loud')}</aside>` : ''}
${near.length ? `<h2>More games in the volcano</h2><ul class="games more">${near.map((o, i) => card(o, i + 1)).join('\n')}</ul>` : ''}
</main>`,
  });
}

export const notFound = ({ site, games, version }) => shell({
  site, version, path: '/404.html', cls: 'lost', index: false, picture: '/share.jpg', alt: site.name, title: `Page not found | ${site.name}`, description: site.description,
  body: `<main id="main"><div class="intro"><h1>This page fell in the volcano</h1><p>The link may be old, or it may have a typing mistake. The games are still here.</p></div><ul class="games more">${games.slice(0, 3).map((g, i) => card(g, i + 1)).join('\n')}</ul></main>`,
});

// The picture people see when a link is shared on X, WhatsApp and so on.
export const shareCard = ({ site, title, line, picture }) => `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:B;src:url({{base}}/assets/fonts/bagel-fat-one.woff2)}@font-face{font-family:G;src:url({{base}}/assets/fonts/gabarito.woff2);font-weight:400 900}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#ffc42e;font-family:G;color:#2d1238}
.pic{position:absolute;inset:0 0 150px;background:50% 8%/cover;bottom:140px}.bar{position:absolute;inset:auto 0 0;height:178px;background:#2d1238;color:#fff;display:flex;align-items:center;gap:28px;padding:0 48px;clip-path:polygon(0 26px,8% 10px,20% 24px,34% 4px,50% 20px,66% 2px,80% 22px,92% 8px,100% 22px,100% 100%,0 100%)}
.bar img{width:104px;margin-top:16px}.bar div{margin-top:16px;min-width:0}b{font:400 62px/1 B;display:block;color:#ffc42e;white-space:nowrap}span{font-size:30px;font-weight:500;white-space:nowrap}
h1{position:absolute;left:60px;top:70px;font:400 142px/.92 B}h1+p{position:absolute;left:66px;top:360px;font-size:36px;font-weight:600;width:420px}.volcano{position:absolute;left:0;bottom:-40px;transform:translateX(-20px)}
</style>${picture ? `<div class="pic" style="background-image:url(${picture})"></div><div class="bar"><img src="{{base}}/icon.svg"><div><b>${e(title)}</b><span>${e(line)}</span></div></div>` : `<div style="position:absolute;inset:0">${volcano}</div><h1>${e(title).replace(' ', '<br>')}</h1><p>${e(line)}</p>`}`;
