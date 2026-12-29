// The picture behind the logo while the first visit's street loads: the street's own opening shot (src/firstStreet.js), as the
// game draws it, so the city takes over from it where it stands. Run it when that shot or those blocks change:
//   node tools/make_first_still.mjs        needs playwright, Chrome with a graphics card, Python with Pillow; writes assets/ui/first_street.webp
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', wasm: 'application/wasm', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(REPO, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(REPO) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--force_high_performance_gpu', '--mute-audio'] });
// (wider than any screen: the picture is as high as the window, its sides cut)
const page = await (await browser.newContext({ viewport: { width: 2100, height: 900 } })).newPage();
await page.route(/^https:/, (r) => r.abort()); // (the console ?debug brings)
await page.goto(`http://127.0.0.1:${srv.address().port}/?taste=1&debug`);
await page.addStyleTag({ content: 'body>:not(#game),#first-taste>*,#game>:not(canvas){visibility:hidden!important}' });
await page.waitForFunction(() => window.__qa?.first, null, { timeout: 90000 }); await page.evaluate(() => { window.__qa.first.hold = 0.02; });
await page.waitForFunction(() => window.__taste.playable && window.__qa.first.time > 0, null, { timeout: 90000 }); await page.waitForTimeout(6000);
const png = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kh-still-')), 'still.png'); await page.screenshot({ path: png }); await browser.close(); srv.close();
const out = path.join(REPO, 'assets/ui/first_street.webp');
console.log(execFileSync('python', ['-I', '-c', `import sys; from PIL import Image; im = Image.open(sys.argv[1]).convert('RGB').resize((1680, 720), Image.LANCZOS); im.save(sys.argv[2], 'WEBP', quality=62, method=6); print(im.size)`, png, out], { encoding: 'utf8' }).trim(), fs.statSync(out).size, 'bytes');
