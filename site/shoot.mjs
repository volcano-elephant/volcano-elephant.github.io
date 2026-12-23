// The camera. It opens a game in a hidden browser and takes its picture.
// If it cannot start, the site still builds, only with simpler pictures.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };

export async function shooter(root, warn) {
  let browser;
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  } catch (e) {
    warn(`The camera did not start: ${e.message.split('\n')[0]}`);
    return { game: async () => null, card: async () => null, close: async () => { } };
  }
  const server = http.createServer((q, r) => {
    let p = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream', 'access-control-allow-origin': '*' });
    fs.createReadStream(p).pipe(r);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const snap = async (size, open, wait) => {
    const page = await browser.newPage({ viewport: size });
    try { await open(page); await page.waitForTimeout(wait); return await page.screenshot({ type: 'jpeg', quality: 88, timeout: 60000 }); }
    catch (e) { warn(`Picture failed: ${e.message.split('\n')[0]}`); return null; }
    finally { await page.close().catch(() => { }); }
  };
  return {
    game: url => snap({ width: 1280, height: 720 }, p => p.goto(base + url, { waitUntil: 'load', timeout: 45000 }), 10000),
    card: html => snap({ width: 1200, height: 630 }, async p => { await p.setContent(html.replaceAll('{{base}}', base), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); }, 150),
    close: async () => { await browser.close(); server.close(); },
  };
}
