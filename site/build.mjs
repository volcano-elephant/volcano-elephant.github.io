// Builds the whole website into dist/. You do not need to edit this file to add a game.
// Every file or folder inside games/ becomes a game page, a home page card, a sitemap entry and a share picture.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { home, gamePage, notFound, shareCard } from './pages.mjs';
import { shooter } from './shoot.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'dist'), GAMES = path.join(ROOT, 'games'), CACHE = path.join(ROOT, '.cache');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
site.url = site.url.replace(/\/+$/, '');
site.x = site.x.replace(/^.*\//, '').replace(/^@/, '');
const IMG = ['.webp', '.jpg', '.jpeg', '.png'];
const warn = m => console.log(process.env.GITHUB_ACTIONS ? `::warning::${m}` : `Warning: ${m}`);

const slugify = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = s => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const nameFrom = s => s.replace(/\s*\(\d+\)$/, '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, c => c.toUpperCase());
function metaTag(html, name) {
  const tag = (html.match(/<meta\b[^>]*>/gi) || []).find(t => new RegExp(`name\\s*=\\s*["']${name}["']`, 'i').test(t));
  const m = tag && tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  return m ? plain(m[1] ?? m[2]) : '';
}
function shorten(s, max = 160) {
  if (s.length <= max) return s;
  let out = '';
  for (const part of s.match(/[^.!?]+[.!?]+/g) || []) { if ((out + part).length > max) break; out += part; }
  return out.trim() || s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}
function firstSaved(p) {
  try { const d = execFileSync('git', ['log', '--diff-filter=A', '--format=%cs', '--', p], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').pop(); if (d) return d; } catch { }
  return new Date().toISOString().slice(0, 10);
}
function hashOf(p) {
  const h = crypto.createHash('sha1');
  const walk = f => { if (fs.statSync(f).isDirectory()) fs.readdirSync(f).sort().forEach(n => walk(path.join(f, n))); else h.update(fs.readFileSync(f)); };
  walk(p); return h.digest('hex').slice(0, 12);
}

function readGame(entry) {
  const full = path.join(GAMES, entry), isDir = fs.statSync(full).isDirectory();
  const ext = path.extname(entry).toLowerCase();
  if (entry.startsWith('.') || (!isDir && !['.html', '.htm'].includes(ext))) {
    if (!isDir && !entry.startsWith('.') && ![...IMG, '.json', '.md'].includes(ext)) warn(`games/${entry} was skipped. Upload an .html file, or a folder with an .html file in it.`);
    return null;
  }
  const base = isDir ? entry : entry.slice(0, -ext.length);
  let page = full;
  if (isDir) {
    const pages = fs.readdirSync(full).filter(f => /\.html?$/i.test(f));
    const pick = pages.find(f => /^index\.html?$/i.test(f)) || pages[0];
    if (!pick) { warn(`games/${entry} was skipped. It has no .html file in it.`); return null; }
    page = path.join(full, pick);
  }
  const infoFile = isDir ? path.join(full, 'game.json') : path.join(GAMES, base + '.json');
  let info = {};
  if (fs.existsSync(infoFile)) try { info = JSON.parse(fs.readFileSync(infoFile, 'utf8')); } catch (e) { warn(`${path.relative(ROOT, infoFile)} has a typing mistake, so it was ignored: ${e.message}`); }
  const html = fs.readFileSync(page, 'utf8');
  const title = info.title || plain((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '') || nameFrom(base);
  const found = metaTag(html, 'description') || metaTag(html, 'claude:search');
  const cover = isDir ? IMG.map(e => path.join(full, 'cover' + e)).find(fs.existsSync) : IMG.map(e => path.join(GAMES, base + e)).find(fs.existsSync);
  return {
    slug: slugify(info.slug || nameFrom(base)), title, full, isDir, page, html, cover,
    tagline: info.tagline || '',
    description: shorten(info.description || found || `Play ${title} free in your browser. No download and no sign-up.`),
    about: info.about || (found ? [found] : []),
    controls: info.controls || [], tags: info.tags || [],
    date: info.date || firstSaved(path.relative(ROOT, full)),
  };
}

function copyGame(g) {
  const to = path.join(OUT, 'games', g.slug, 'play');
  fs.mkdirSync(to, { recursive: true });
  if (g.isDir) fs.cpSync(g.full, to, { recursive: true, filter: f => !/(^|\/)(game\.json|cover\.(webp|jpe?g|png)|\.DS_Store)$/i.test(f) });
  // The game page is the one Google should list, so the bare game file asks not to be listed.
  const tag = '<meta name="robots" content="noindex">';
  const html = /<head[^>]*>/i.test(g.html) ? g.html.replace(/<head[^>]*>/i, m => m + '\n' + tag) : tag + g.html;
  fs.writeFileSync(path.join(to, 'index.html'), html);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const seen = new Set();
const games = fs.readdirSync(GAMES).map(e => { try { return readGame(e); } catch (err) { warn(`games/${e} was skipped: ${err.message}`); return null; } }).filter(g => {
  if (!g || !g.slug) return false;
  if (seen.has(g.slug)) { warn(`Two games are both called "${g.slug}". Only the first is on the site.`); return false; }
  return seen.add(g.slug);
}).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
games.forEach(copyGame);

// Shared files. The version number changes when a file changes, so visitors never see an old copy.
const version = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'site/style.css'))).update(fs.readFileSync(path.join(ROOT, 'site/app.js'))).digest('hex').slice(0, 8);
for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(OUT, 'assets', f));
fs.cpSync(path.join(ROOT, 'site/fonts'), path.join(OUT, 'assets/fonts'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'site/icon.svg'), path.join(OUT, 'icon.svg'));
await sharp(path.join(ROOT, 'site/icon.svg'), { density: 300 }).resize(180, 180).png().toFile(path.join(OUT, 'icon-180.png'));

// Pictures: use cover.jpg when there is one. If not, open the game and take a photo of it.
const camera = await shooter(OUT, warn);
for (const g of games) {
  const dir = path.join(OUT, 'games', g.slug);
  let src = g.cover;
  if (!src) {
    const kept = path.join(CACHE, `${g.slug}-${hashOf(g.full)}.jpg`);
    if (!fs.existsSync(kept)) { const shot = await camera.game(`/games/${g.slug}/play/`); if (shot) fs.writeFileSync(kept, shot); else warn(`Could not take a picture of ${g.title}. Add your own cover.jpg.`); }
    if (fs.existsSync(kept)) src = kept;
  }
  let buf = src ? fs.readFileSync(src) : await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#ff4d2e' } }).jpeg().toBuffer();
  try { await sharp(buf).metadata(); } catch { warn(`The cover for ${g.title} is not a picture I can read.`); buf = await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#ff4d2e' } }).jpeg().toBuffer(); }
  for (const w of [640, 1280]) await sharp(buf).rotate().resize(w, w * 9 / 16, { fit: 'cover' }).webp({ quality: 80 }).toFile(path.join(dir, `cover-${w}.webp`));
  const wide = await sharp(buf).rotate().resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  const card = await camera.card(shareCard({ site, title: g.title, line: g.tagline || 'Play free in your browser', picture: `data:image/jpeg;base64,${wide.toString('base64')}` }));
  fs.writeFileSync(path.join(dir, 'share.jpg'), card || wide);
}
const front = await camera.card(shareCard({ site, title: site.name, line: site.tagline }));
if (front) fs.writeFileSync(path.join(OUT, 'share.jpg'), front);
else if (games[0]) fs.copyFileSync(path.join(OUT, 'games', games[0].slug, 'share.jpg'), path.join(OUT, 'share.jpg'));
await camera.close();

const write = (p, s) => fs.writeFileSync(path.join(OUT, p), s);
write('index.html', home({ site, games, version }));
for (const g of games) write(`games/${g.slug}/index.html`, gamePage({ site, g, games, version }));
write('404.html', notFound({ site, games, version }));
const newest = games[0]?.date || new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<url><loc>${site.url}/</loc><lastmod>${newest}</lastmod></url>
${games.map(g => `<url><loc>${site.url}/games/${g.slug}/</loc><lastmod>${g.date}</lastmod><image:image><image:loc>${site.url}/games/${g.slug}/cover-1280.webp</image:loc></image:image></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
write('.nojekyll', '');
console.log(`Built ${games.length} games: ${games.map(g => g.title).join(', ')}`);
