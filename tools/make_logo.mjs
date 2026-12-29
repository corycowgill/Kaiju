// The game's logo (index.html .mn-logo: the seal, KAIJU, HAVOC, the line under it) as one picture with nothing behind it, for
// the first screen a new visitor sees: the letters it is set in are half a megabyte. Run it when the logo changes:
//   node tools/make_logo.mjs        needs playwright, Chrome and Python with Pillow; writes assets/ui/logo.webp
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright');
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(REPO, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (/\.js$/.test(f) || !f.startsWith(REPO) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } // (the page as it is, without the game)
  r.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ viewport: { width: 1000, height: 460 }, deviceScaleFactor: 1.6 })).newPage();
await page.goto(`http://127.0.0.1:${srv.address().port}/?taste=0`, { waitUntil: 'load' });
await page.evaluate(async () => {
  const logo = document.querySelector('.mn-logo'), menu = document.getElementById('menu');
  for (const o of [...document.body.children]) if (o !== menu && !/STYLE|LINK/.test(o.tagName)) o.remove();
  for (const o of [...menu.children]) if (o !== logo) o.remove();
  const s = document.createElement('style');
  s.textContent = `html,body,#menu{background:transparent!important}#menu{display:block!important;opacity:1!important;visibility:visible!important;transform:none!important}
    #menu .mn-logo{transform:translate(90px,85px)!important;transition:none!important}.mn-logo *{animation:none!important}`;
  document.head.append(s); menu.className = ''; menu.dataset.step = 'title';
  await Promise.all([['400 108px "Yuji Boku"', '怪獣'], ['900 172px "Noto Sans JP"', 'HAVOC'], ['400 64px "Bebas Neue"', 'KAIJU'], ['700 24px "Noto Sans JP"', logo.querySelector('.lg-sub').textContent]].map(([f, t]) => document.fonts.load(f, t)));
  await document.fonts.ready; await new Promise((r) => setTimeout(r, 600));
});
const png = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kh-logo-')), 'logo.png');
await page.screenshot({ path: png, omitBackground: true }); await browser.close(); srv.close();
const out = path.join(REPO, 'assets/ui/logo.webp');
console.log(execFileSync('python', ['-I', '-c', `import sys; from PIL import Image; im = Image.open(sys.argv[1]).convert('RGBA'); im = im.crop(im.getbbox()); im.save(sys.argv[2], 'WEBP', quality=80, alpha_quality=84, method=6); print(im.size)`, png, out], { encoding: 'utf8' }).trim(), fs.statSync(out).size, 'bytes');
