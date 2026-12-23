// Look at the game in a real (headless) browser: serve the repo, open it with ?debug, start a
// run from the menu, optionally fire a power, and save screenshots plus the console's errors.
//
//   node tools/browser_look.mjs --level nyc --kaiju godzilla --power ult --shots 6 --every 400
//
// --level <key>    city (tokyo, chicago, nyc, sf, dc, seattle)          default tokyo
// --kaiju <key>    monster key as in src/monsters.js                     default godzilla
// --q <tier>       low | med | high                                      default high
// --power <name>   beam | roar | charge | stomp | ult, fired before the first shot
// --shots <n>      screenshots to take                                   default 1
// --every <ms>     time between them                                     default 500
// --settle <ms>    time in the run before the power / first shot         default 2500
// --menu           screenshot the menu instead of starting a run (with --script: the script walks the menu)
// --pad            give the page a fake standard gamepad, window.__pad (press / down / up / axis), for --script
// --click <css>    click this in the menu first (repeatable), e.g. --click "#lab-btn"
// --mode <m>      the menu's MODE list (havoc | title | vs | lone); --players <p> its PLAYERS list (solo | local | tutorial)
// --eval <js>      run this in the page before the first shot (window.__qa is there)
// --size <WxH>     viewport                                              default 1280x720
// --mobile         a phone-sized touch viewport (844x390)
// --script <file>  an .mjs whose default export async ({ page, shot, wait }) => {} runs once the run has
//                  settled, in place of --power / --shots (several powers, several moments, one load)
// --qs <a=b&c>   more query string for the page (e.g. kcam: Kaiju Cam on)
// --gpu            draw on this machine's graphics card instead of in software (real looks, real frame rate): the
//                  installed Chrome when there is one, held to the fast cores (Windows puts a browser without a window
//                  on the slow ones: everything ran at a third of a player's speed), and the game's own web fonts load
// --out <dir>      where the PNGs go                                     default ./.look (git-ignored)
//
// three.js is served from node_modules in place of the CDN, and other outside hosts are cut
// off (but for the web fonts, with --gpu), so this needs no network. WebGL runs on the software rasteriser: frames are slow, so
// judge pictures here and frame rate on real hardware.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
// (require, not import: a globally installed playwright is found through NODE_PATH, which import ignores)
const { chromium } = createRequire(import.meta.url)('playwright');

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def; };
const flag = (name) => argv.includes('--' + name);
const all = (name) => argv.flatMap((a, i) => (a === '--' + name && argv[i + 1] !== undefined ? [argv[i + 1]] : []));

const level = opt('level', 'tokyo'), kaiju = opt('kaiju', 'godzilla'), q = opt('q', 'high'), power = opt('power', '');
const shots = Math.max(1, +opt('shots', 1)), every = +opt('every', 500), settle = +opt('settle', 2500);
const mobile = flag('mobile'), [W, H] = (mobile ? '844x390' : opt('size', '1280x720')).split('x').map(Number);
const out = path.resolve(opt('out', path.join(REPO, '.look')));
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const send = (res, file) => {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size });
    fs.createReadStream(file).pipe(res);
  });
};
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(REPO, p === '/' ? 'index.html' : p);
  if (!file.startsWith(REPO)) { res.writeHead(403); res.end(); return; }
  send(res, file);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

if (flag('gpu') && process.platform === 'win32') {
  try { (await import('node:child_process')).execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${process.pid}).ProcessorAffinity=${2 ** 16 - 1}`]); } catch (e) { /* fewer cores: unpinned */ }
}
const launch = (o) => (flag('gpu') ? chromium.launch({ channel: 'chrome', ...o }).catch(() => chromium.launch(o)) : chromium.launch(o));
const browser = await launch({ args: [...(flag('gpu') ? ['--use-angle=d3d11', '--enable-gpu', '--force_high_performance_gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion,UseEcoQoSForBackgroundProcess'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text().slice(0, 400)}`); });
page.on('pageerror', (e) => problems.push(`[pageerror] ${String(e && e.stack || e).slice(0, 600)}`));
// three from node_modules where the page asks the CDN for it; nothing else leaves the machine
// (a phone is asked before it downloads the game: yes)
if (mobile) await page.addInitScript(() => { setInterval(() => { const b = document.getElementById('data-warn-ok'); if (b && b.offsetParent) b.click(); }, 300); });
// A fake gamepad the page sees through navigator.getGamepads (window.__pad.press(i) / .axis(i, v)), for menu scripts
if (flag('pad')) await page.addInitScript(() => {
  const btn = () => ({ pressed: false, touched: false, value: 0 });
  const pad = { id: 'Fake Xbox Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
    buttons: Array.from({ length: 17 }, btn), axes: [0, 0, 0, 0] };
  navigator.getGamepads = () => [pad, null, null, null];
  window.__pad = {
    pad,
    down(i) { pad.buttons[i].pressed = true; pad.buttons[i].value = 1; pad.timestamp++; },
    up(i) { pad.buttons[i].pressed = false; pad.buttons[i].value = 0; pad.timestamp++; },
    async press(i, ms = 120) { this.down(i); await new Promise((r) => setTimeout(r, ms)); this.up(i); await new Promise((r) => setTimeout(r, ms)); },
    axis(i, v) { pad.axes[i] = v; pad.timestamp++; },
  };
  setTimeout(() => window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pad })), 500);
});
await page.route((u) => !u.href.startsWith(base), (route) => {
  // (three, and the rigid-body engine of the collapses: any package the page asks unpkg for that is installed here)
  const m = route.request().url().match(/unpkg\.com\/((?:@[^/]+\/)?[^/@]+)@[^/]+\/(.+?)(\?.*)?$/);
  const file = m && path.join(REPO, 'node_modules', m[1], m[2]);
  if (file && fs.existsSync(file)) return route.fulfill({ path: file, contentType: MIME[path.extname(file)] || 'application/octet-stream' });
  if (flag('gpu') && /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(route.request().url())) return route.continue();
  return route.abort();
});

const gone = (id) => page.waitForFunction((i) => { const e = document.getElementById(i); if (!e) return true; const c = getComputedStyle(e); return c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05 || !e.offsetParent && c.position !== 'fixed'; }, id, { timeout: 600000, polling: 500 });
// (the ?debug log banner sits over the top of the page: not part of the picture)
const tidy = () => page.addStyleTag({ content: '#debug-banner { display: none !important; }' }).catch(() => {});
let n = 0;
const shot = async (label) => {
  const file = path.join(out, `${String(++n).padStart(2, '0')}_${label}.png`);
  await page.screenshot({ path: file });
  console.log('shot ' + file);
};
const finish = async (code) => {
  const seen = new Set(), list = problems.filter((p) => !seen.has(p) && seen.add(p));
  console.log(list.length ? `console: ${list.length} distinct errors / warnings` : 'console: clean');
  for (const p of list.slice(0, 40)) console.log('  ' + p);
  await browser.close(); server.close();
  process.exit(code);
};

try {
  await page.goto(`${base}/?debug&q=${q}&level=${level}&vo=0${opt('qs', '') ? '&' + opt('qs', '') : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__qa && document.querySelectorAll('.monster-card').length > 0, null, { timeout: 120000 });
  await gone('boot-screen'); await tidy();
  for (const css of all('click')) { await page.click(css, { timeout: 15000 }); await page.waitForTimeout(400); }
  if (flag('menu')) {
    await page.waitForTimeout(settle);
    if (opt('eval', '')) await page.evaluate(opt('eval', ''));
    // (--menu --script: the script walks the menu itself; window.__pad is a fake gamepad it can press)
    if (opt('script', '')) {
      const mod = await import(pathToFileURL(path.resolve(opt('script', ''))).href);
      await mod.default({ page, shot, wait: (ms) => page.waitForTimeout(ms) });
      await finish(0);
    }
    for (let i = 0; i < shots; i++) { await shot('menu'); if (i < shots - 1) await page.waitForTimeout(every); }
    await finish(0);
  }
  // The menu's own controls, as its code documents for QA: the kaiju's card, then the start button
  // --mode / --players: the menu's MODE and PLAYERS lists, set before the run starts
  await page.evaluate(([mode, players]) => {
    const set = (id, v) => { const el = document.getElementById(id); if (v && el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } };
    set('game-mode', mode); set('match-players', players);
  }, [opt('mode', ''), opt('players', '')]);
  const started = await page.evaluate((key) => {
    const card = document.querySelector(`.monster-card[data-key="${key}"]`) || document.querySelector('.monster-card');
    if (!card) return 'no kaiju card';
    card.click();
    const go = document.getElementById('startBtn');
    if (!go) return 'no start button';
    go.disabled = false; go.click();
    return card.dataset.key;
  }, kaiju);
  console.log('started as ' + started);
  await page.waitForFunction(() => { const s = window.__qa && window.__qa.state; return !!(s && s.kaiju && s.kaiju.root && s.kaiju.root.parent); }, null, { timeout: 600000, polling: 1000 });
  await gone('loading-screen');
  await page.waitForTimeout(settle);
  if (opt('eval', '')) await page.evaluate(opt('eval', ''));
  if (opt('script', '')) {
    const mod = await import(pathToFileURL(path.resolve(opt('script', ''))).href);
    await mod.default({ page, shot, wait: (ms) => page.waitForTimeout(ms) });
    await finish(0);
  }
  if (power) await page.evaluate((p) => window.__qa.power(p), power);
  for (let i = 0; i < shots; i++) { await shot(`${level}_${started}_${power || 'play'}`); if (i < shots - 1) await page.waitForTimeout(every); }
  await finish(0);
} catch (e) {
  console.log('FAILED: ' + String(e && e.message || e).split('\n')[0]);
  try { await shot('failed'); } catch (e2) { /* page gone */ }
  await finish(1);
}
