// Records which assets the game asks for before its menu can be used, for the first visit (src/firstStreetAhead.js fetches them
// while the street is played). Run it when the menu's or the first city's files change:
//   node tools/make_first_files.mjs        needs playwright and Chrome; writes src/firstStreetFiles.js
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', mp4: 'video/mp4', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(REPO, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`, browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu'] }), FILES = {};
for (const [name, opt] of [['computer', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }]]) {
  const page = await (await browser.newContext(opt)).newPage(), seen = new Set();
  page.on('request', (q) => { const u = q.url(); if (u.startsWith(`${base}assets/`) && !/^assets\/(vendor|fonts)\//.test(u.slice(base.length))) seen.add(u.slice(base.length).replace(/\?h=\w+$/, '')); });
  await page.goto(`${base}?taste=0`); await page.waitForFunction(() => window.__boot?.done, null, { timeout: 180000 });
  FILES[name] = [...seen]; await page.close();
}
await browser.close(); srv.close();
const size = (l) => (l.reduce((n, f) => n + fs.statSync(path.join(REPO, f.replace(/\?.*/, ''))).size, 0) / 1e6).toFixed(1);
fs.writeFileSync(path.join(REPO, 'src/firstStreetFiles.js'), `// Made by tools/make_first_files.mjs: do not edit. What the game fetches on its way to the menu, in order.\nexport const FILES = {\n${Object.entries(FILES).map(([k, l]) => `  ${k}: ${JSON.stringify(l).replaceAll('","', '",\n    "')},`).join('\n')}\n};\n`);
for (const [k, l] of Object.entries(FILES)) console.log(k, l.length, 'files', size(l), 'MB');
