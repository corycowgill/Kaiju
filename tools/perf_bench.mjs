// Measure the game's frame cost on the REAL GPU, deterministically.
//
// (tools/browser_look.mjs renders on a software rasteriser: for pictures. This one runs the
// installed Chrome on the machine's own graphics card: for frame times.)
//
//   node tools/perf_bench.mjs --level chicago --scenario fight --frames 900
//   node tools/perf_bench.mjs --root ../kaiju-baseline --label before     # any other checkout
//
// --root <dir>       checkout to serve                                  default: this repo
// --level <key>      tokyo | chicago | nyc | sf | dc | seattle          default tokyo
// --kaiju <key>      default gorrak
// --mode <m>         havoc | title | vs | lone                          default havoc
// --scenario <s>     spin | run | fight | rampage (comma list ok)       default spin,run,fight
// --frames <n>       frames per scenario                                default 600
// --size <WxH>       viewport                                           default 1920x1080
// --dpr <n>          device pixel ratio                                 default 1
// --q <tier>         low | med | high                                   default high (--phone: the game's own choice, med)
// --phone            a phone: 844x390 at 2 pixels a point, touch, an Android browser's name (--size, --dpr and --q still count);
//                    the question before its download is answered by itself. The graphics card is still this machine's:
//                    script times and draw counts say something about a phone, GPU times do not
// --cpu <n>          script runs n times slower, from the start of the runs on (4: what browser tools take for a mid-range phone)
// --hz <n>           the clock's step, 1/n s a frame: 30, 60, 144 ...   default 60
//                    --frames and --shotEvery stay frames (5 s of play: 150 at 30, 720 at 144); blows, waves and turns come
//                    at the same moments of play. At 30 the game does what it does on a slow machine: after some eight
//                    seconds of play, counted over all scenarios, it drops the smooth edges; its resolution (pr in the
//                    results) only where there is any to lose, with --dpr above 1 or on a phone
// --simple           without the real physics engine (Rapier): loose pieces fall by the game's fallback rule, which costs
//                    less and falls otherwise. Default: the engine from node_modules, there before the run begins
// --wave <n>         wave spawned for fight / rampage                   default 7
// --passes           GPU time per pass (shadow / scene / bloom / ...)
// --gpucheck         after each scenario, draw its last frame 30 times more with nothing else going on, and print the median
//                    GPU time: what that picture really costs (and 30 times with the shadow map, drawn every second frame).
//                    Next to it, gpu* of the last ten frames of play: what is much more there is waiting. (How good it is:
//                    Tokyo, 1080p, RTX 4060: 7.8 ms, and 7.3 with the card kept busy beforehand so that it never waits; the
//                    same picture at a tenth of the resolution: 3.9 and 2.7. So below some 4 ms this one too is partly waiting)
// --census           draws and triangles a frame by what they are of (loose pieces, far city, cards ...). Slows the script a
//                    little: not for comparing times
// --profile <file>   write a V8 CPU profile and print the top self-time functions
// --shots <dir>      save the canvas every --shotEvery frames, for tools/perf_diff.mjs
//                    (saving one takes some 100 ms: those frames are among the long ones of the results)
// --shotEvery <n>    default 120
// --json <file>      append the results as JSON lines
// --headed           a visible window
// --vsync            keep vsync on (real frame pacing; default: uncapped)
// --hitch <n>        profile, and print the JS stacks behind the n worst frames
// --repeat <n>       run everything n times (fresh browser each) and print the median
// --real             within a frame the clock runs on past 16 ms: work the game limits by time is limited as in play
//                    (the runs of a pair then differ a little)
// --label <s>        tag for the output
// --probe <file.js>  evaluate this expression in the page after each scenario, print its result
// --seed <n>         another run of the dice: a change to the game changes the fight, so compare averages over a few seeds
// --rng              with --shots: log every Math.random() call site per frame (why two runs of one build differ)
// --query <s>        extra query string, e.g. "&foo=1"
//
// Reading a line:
//   gpu*             waiting is in it, in a light picture most of it: the timer query runs from a frame's first command to its
//                    last, and between them the card waits for the script to send more. So it follows cpu, and a change
//                    in it is no proof that the picture costs more or less. For that: --gpucheck
//   >33ms, >50ms     frames longer than that; "over" is the sum of what they took beyond 33 ms: how much jank in all
//   run 1a2b3c4d     a fingerprint of the draws, triangles and effects of every frame: with --shots two runs of one build
//                    print the same (frame by frame in frames_*.json next to the pictures)
//
// Determinism: once a scenario starts, performance.now, requestAnimationFrame's timestamp and
// setTimeout run on a virtual clock that advances exactly 1/60 s (--hz) per frame, and Math.random is
// reseeded. Frame n is then the same simulated moment in every build, however fast it draws, so
// a before/after pair costs the same work and can be compared pixel for pixel. The costs
// themselves are measured on the real clock.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const tryReq = (...names) => { for (const n of names) { try { return req(n); } catch (e) { /* next */ } } throw new Error('needs playwright or playwright-core (set NODE_PATH)'); };
const { chromium } = tryReq('playwright-core', 'playwright', process.env.PW_DIR ? path.join(process.env.PW_DIR, 'node_modules/playwright-core') : 'playwright');

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def; };
const flag = (name) => argv.includes('--' + name);
const REPO = path.resolve(opt('root', HERE));
const level = opt('level', 'tokyo'), kaiju = opt('kaiju', 'gorrak'), mode = opt('mode', 'havoc'), phone = flag('phone'), qAsk = opt('q', phone ? '' : 'high');
const scenarios = opt('scenario', 'spin,run,fight').split(',');
const frames = +opt('frames', 600), wave = +opt('wave', 7);
const [W, H] = opt('size', phone ? '844x390' : '1920x1080').split('x').map(Number);
const dpr = +opt('dpr', phone ? 2 : 1), hz = +opt('hz', 60), cpuSlow = +opt('cpu', 1), label = opt('label', path.basename(REPO));
const shotDir = opt('shots', ''), shotEvery = +opt('shotEvery', 120);
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
if (!(hz >= 10 && hz <= 1000)) { console.log(`--hz ${opt('hz')}: a number of frames a second, 10 to 1000`); process.exit(1); }
const SIMPLE_WARNING = '!! ------------------------------------------------------------------------------------------------\n!! PHYSICS IS THE SIMPLE RULE, NOT RAPIER: loose pieces cost less here than in play, and fall otherwise\n!! ------------------------------------------------------------------------------------------------';
const jankText = (h33, h50, over) => `>33ms ${h33} >50ms ${h50} over ${over.toFixed(0)}ms`;
const printCensus = (c) => { const all = Object.entries(c).sort((x, y) => y[1][0] - x[1][0]), sum = all.reduce((t, [, [d, n]]) => [t[0] + d, t[1] + n], [0, 0]); console.log('   census, draws and triangles a frame:'); for (const [k, [d, n]] of [...all, ['in all', sum]]) console.log(`      ${k.padEnd(44)}${d.toFixed(1).padStart(8)}${(n / 1e3).toFixed(1).padStart(10)}k`); };

// --repeat: one child per run, then the median of each number
if (+opt('repeat', 1) > 1) {
  const n = +opt('repeat', 1), tmp = path.join(os.tmpdir(), `kaiju_bench_${process.pid}.jsonl`), rest = argv.filter((a, i) => a !== '--repeat' && argv[i - 1] !== '--repeat' && a !== '--json' && argv[i - 1] !== '--json');
  for (let i = 0; i < n; i++) spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...rest, '--json', tmp], { stdio: flag('verbose') ? 'inherit' : 'ignore' });
  const rows = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  for (const sc of scenarios) {
    const rs = rows.filter((r) => r.scenario === sc); if (!rs.length) { console.log(`${sc}: no results`); continue; }
    const med = (k) => { const a = rs.map((r) => r[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
    console.log(`${label.padEnd(12)} ${level.padEnd(8)} ${sc.padEnd(8)} x${rs.length} | fps ${med('fps').toFixed(0).padStart(4)}  1%low ${med('low1').toFixed(0).padStart(4)} | p50 ${med('p50').toFixed(2)} p95 ${med('p95').toFixed(2)} p99 ${med('p99').toFixed(2)} max ${med('max').toFixed(1)} | cpu ${med('cpu').toFixed(2)} (render ${med('render').toFixed(2)}) gpu* ${med('gpu').toFixed(2)}${rs[0].gpuPicture ? ` picture ${med('gpuPicture').toFixed(2)}` : ''} | draws ${med('draws').toFixed(0)} tris ${(med('tris') / 1e6).toFixed(2)}M | >16.7ms ${med('hitches')} ${jankText(med('hitch33'), med('hitch50'), med('over33ms'))} | physics ${rs[0].physics} | run ${[...new Set(rs.map((r) => r.run))].join(' ')}`);
    if (rs[0].physics === 'simple' && !rs[0].phone) console.log(SIMPLE_WARNING);
    if (rs[0].census) printCensus(rs[0].census); // (of the first run)
    if (opt('json', '')) fs.appendFileSync(opt('json', ''), JSON.stringify({ label, level, scenario: sc, runs: rs.length, physics: rs[0].physics, hz, phone, ...Object.fromEntries(['fps', 'low1', 'p50', 'p95', 'p99', 'max', 'cpu', 'render', 'gpu', 'gpuPicture', 'gpuShadowed', 'draws', 'tris', 'hitches', 'hitch33', 'hitch50', 'over33ms'].filter((k) => rs[0][k] !== undefined).map((k) => [k, med(k)])) }) + '\n');
  }
  fs.rmSync(tmp, { force: true });
  process.exit(0);
}

// One benchmark at a time on this machine, whoever starts it: wait for the lock
const LOCK = path.join(os.tmpdir(), 'kaiju_perf_bench.lock');
for (let waited = false; ;) {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch (e) {
    let alive = true; try { process.kill(+fs.readFileSync(LOCK, 'utf8'), 0); } catch (e2) { alive = e2.code === 'EPERM'; }
    if (!alive) { fs.rmSync(LOCK, { force: true }); continue; }
    if (!waited) { console.log('(waiting for another benchmark to finish)'); waited = true; }
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 500));
  }
}
process.on('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.rmSync(LOCK); } catch (e) { /* gone */ } });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(1));
// Hybrid CPUs: the browser (which inherits this) on the first --cores logical CPUs, the fast ones
if (process.platform === 'win32' && +opt('cores', 16) > 0 && os.cpus().length > +opt('cores', 16)) {
  try { execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${process.pid}).ProcessorAffinity=${2 ** +opt('cores', 16) - 1}`]); } catch (e) { /* unpinned */ }
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
// (cross-origin isolated: performance.now at 5 us instead of 100 us)
const ISO = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless', 'cross-origin-resource-policy': 'cross-origin', 'cache-control': 'no-store' };
const warnedRewrite = new Set();
// (three draws four Math.random()s for the UUID of every object it makes: off the game's seeded stream, or making
// one object fewer would play a different fight)
const uuidsApart = (file) => fs.readFileSync(file, 'utf8').replace(/function generateUUID\(\) \{[\s\S]*?\n\}/, (f) => f.replace(/Math\.random\(\)/g, '__uuidRandom()'))
  .replace(/^/, 'let __uuidSeed = 1; const __uuidRandom = () => { __uuidSeed = (Math.imul(__uuidSeed, 1664525) + 1013904223) >>> 0; return __uuidSeed / 4294967296; };\n');
const server = http.createServer((rq, res) => {
  const p = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
  const file = path.join(REPO, p === '/' ? 'index.html' : p);
  if (!file.startsWith(REPO)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile() || (flag('simple') && /[\\/]vendor[\\/]rapier/.test(file))) { res.writeHead(404, ISO); res.end(); return; }
    if (/[\\/]vendor[\\/].*three\.module\.js$/.test(file)) { res.writeHead(200, { ...ISO, 'content-type': MIME['.js'] }); res.end(uuidsApart(file)); return; }
    // (car, tree and debris models are listed in the order their downloads finish, and the game picks them by a
    // random index, parked cars and street trees already while the city is built: kept in URL order after every
    // load, or one extra module file in a build moves which model stands where)
    if (/[\\/]src[\\/]city\.js$/.test(file)) {
      let out = fs.readFileSync(file, 'utf8');
      const edits = [
        ['export function spawnCars(', 'const __byUrl = (a) => a.sort((x, y) => (x.__url < y.__url ? -1 : x.__url > y.__url ? 1 : 0));\nexport function spawnCars('],
        ['_carTemplates.push({', '_carTemplates.push({ __url: def.url,'],
        ['if (onProgress) onProgress(idx + 1, list.length, def.url', '__byUrl(_carTemplates); if (onProgress) onProgress(idx + 1, list.length, def.url'],
        ['_treeTemplates.push({ scene: s,', '__byUrl(_treeTemplates.push({ __url: url, scene: s,'],
        ['_debrisTemplates.push({', '__byUrl(_debrisTemplates.push({ __url: url,'],
      ];
      for (const [from, to] of edits) {
        if (!out.includes(from)) { if (!warnedRewrite.has(from)) { warnedRewrite.add(from); console.log(`!! perf_bench: city.js no longer contains "${from}": runs may not be deterministic`); } continue; }
        out = out.replace(from, to);
      }
      // (the two push() calls wrapped above: close them and sort)
      out = out.replace(/__byUrl\(_treeTemplates\.push\((\{[^;]*?\})\);/, '_treeTemplates.push($1); __byUrl(_treeTemplates);')
        .replace(/__byUrl\(_debrisTemplates\.push\((\{[^;]*?\})\);/, '_debrisTemplates.push($1); __byUrl(_debrisTemplates);');
      res.writeHead(200, { ...ISO, 'content-type': MIME['.js'] }); res.end(out); return;
    }
    res.writeHead(200, { ...ISO, 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-webgl', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=CalculateNativeWinOcclusion,UseEcoQoSForBackgroundProcess',
  `--window-size=${W},${H}`];
if (!flag('vsync')) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
const browser = await chromium.launch({ channel: 'chrome', headless: !flag('headed'), args });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, ...(phone ? { isMobile: true, hasTouch: true, userAgent: `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split('.')[0]}.0.0.0 Mobile Safari/537.36` } : {}) });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
page.on('pageerror', (e) => problems.push(`[pageerror] ${String(e && e.stack || e).slice(0, 500)}`));
// (the libraries came from unpkg.com up to v1.31.1: answered from node_modules, for --root on an older build)
await page.route((u) => !u.href.startsWith(base) && !u.href.startsWith('blob:') && !u.href.startsWith('data:'), (route) => {
  const m = route.request().url().match(/unpkg\.com\/(three|@dimforge\/rapier3d-compat)@[^/]+\/(.+?)(\?.*)?$/);
  const file = m && !(flag('simple') && m[1] !== 'three') && path.join(HERE, 'node_modules', m[1], m[2]);
  if (file && /three\.module\.js$/.test(file)) return route.fulfill({ body: uuidsApart(file), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } });
  if (file && fs.existsSync(file)) return route.fulfill({ path: file, contentType: MIME[path.extname(file)] || 'application/octet-stream', headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } });
  return route.abort();
});

// ---------------------------------------------------------------- in the page, before the game
if (flag('real')) await context.addInitScript(() => { window.__benchReal = true; });
await page.addInitScript(([n, hz]) => { window.__benchSeed = n; window.__benchHz = hz; }, [+opt('seed', 0), hz]);
if (shotDir) await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
await page.addInitScript(() => {
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window);
  const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
  // (a frame's step, and how far the clock moves within one: never into the next)
  const STEP = 1000 / window.__benchHz, WITHIN = window.__benchHz === 60 ? 16 : STEP * 0.96;
  const B = window.__bench = { realNow, on: false, off: 0, virt: 0, t0: 0, frozen: false, frame: 0, onFrame: null, after: null };
  // Seeded RNG (mulberry32)
  let seed = 12345;
  B.seed = (s) => { seed = (s + (window.__benchSeed || 0)) >>> 0; };
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // (never runs backwards: what a scenario gained or lost on the real clock is kept as an offset)
  // Within a frame it moves with the real one, so work the game slices by time (wreck bakes, texture uploads)
  // keeps its budget; B.frozen (--shots) holds it still, for pictures that match exactly.
  // (what runs off the frame loop, on real intervals, e.g. the loading screen's tips, draws from a stream of its own)
  let seed2 = 99;
  const rnd2 = () => { seed2 = (Math.imul(seed2, 1664525) + 1013904223) >>> 0; return seed2 / 4294967296; };
  const outside = (fn) => (...a) => { const o = B.out; B.out = true; try { return fn(...a); } finally { B.out = o; } };
  const realSI = window.setInterval.bind(window);
  window.setInterval = (fn, ms, ...a) => realSI(typeof fn === 'function' ? outside(fn) : fn, ms, ...a);
  Math.random = () => (B.out ? rnd2() : rnd());
  B.traceRng = () => { const log = B.rng = []; Error.stackTraceLimit = 4; Math.random = () => { const st = new Error().stack.split('\n').slice(2, 4).map((l) => l.replace(/.*\/(src|build)\//, '').replace(/\?v=[^:]*/, '').trim()).join(' < '); (log[B.frame] ||= []).push(st); return B.out ? rnd2() : rnd(); }; };
  performance.now = () => (!B.on ? realNow() + B.off : B.arming ? B.virt + realNow() - B.armedAt : B.frozen ? B.virt : B.virt + Math.min(window.__benchReal ? 1e4 : WITHIN, Math.max(0, realNow() - B.t0)));
  B.start = () => { B.virt = performance.now(); B.t0 = realNow(); B.frame = 0; B.on = true; };
  B.stop = () => { B.off = B.virt - realNow(); B.on = false; };
  // Virtual timeouts while a scenario runs
  const pending = []; let vid = 1e9;
  window.setTimeout = (fn, ms = 0, ...a) => {
    if (B.out && typeof fn === 'function') return realST(outside(fn), ms, ...a);
    if (!B.on || B.arming || B.held || typeof fn !== 'function') return realST(fn, ms, ...a);
    const id = vid++; pending.push({ id, at: B.virt + ms, fn, a }); return id;
  };
  window.clearTimeout = (id) => { const i = pending.findIndex((p) => p.id === id); if (i >= 0) pending.splice(i, 1); else realCT(id); };
  // One driver: every rAF callback of a frame runs inside one measured slice
  let queue = [], armed = false, rid = 1;
  // START -> play: the game hides #menu right before it spawns traffic and crowds. From that instant the
  // RNG is seeded and the clock virtual (frames with no time in them until the run is on), and once the loading screen is gone the game is HELD (its frame
  // callbacks wait) until a scenario lets it go: every run plays the same frames from the same state.
  B.arm = () => {
    const menu = document.getElementById('menu'), ls = document.getElementById('loading-screen');
    const add = menu.classList.add.bind(menu.classList);
    menu.classList.add = (...c) => { add(...c); if (c.includes('hidden')) B.seed(4242); if (c.includes('hidden') && !B.on) { B.seed(4242); B.start(); B.arming = true; B.armedAt = realNow(); } };
    B.ready = () => B.arming && !ls.classList.contains('visible');
  };
  const pump = (t) => {
    armed = false;
    if (B.ready && B.ready()) { B.arming = false; B.held = true; }
    if (B.held) { armed = true; realRAF(pump); return; }
    const run = queue; queue = [];
    if (B.on && !B.arming) {
      B.virt += STEP; B.frame++; B.ticks++;
      pending.sort((a, b) => a.at - b.at || a.id - b.id);
      while (pending.length && pending[0].at <= B.virt) { const p = pending.shift(); try { p.fn(...p.a); } catch (e) { console.error(e); } }
    }
    const stamp = B.on ? B.virt : t + B.off;
    const t0 = B.t0 = realNow();
    if (B.before) B.before(t0);
    if (B.on && B.onFrame) B.onFrame(B.frame);
    for (const r of run) if (r.cb) { try { r.cb(stamp); } catch (e) { console.error(e); throw e; } }
    if (B.after) B.after(t0, realNow());
    if (queue.length && !armed) { armed = true; realRAF(pump); }
  };
  window.requestAnimationFrame = (cb) => { const r = { id: rid++, cb }; queue.push(r); if (!armed) { armed = true; realRAF(pump); } return r.id; };
  window.cancelAnimationFrame = (id) => { for (const r of queue) if (r.id === id) r.cb = null; };
});

const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f2 = (x) => x.toFixed(2).padStart(6);

try {
  const t0 = Date.now();
  await page.goto(`${base}/?debug${qAsk && '&q=' + qAsk}&level=${level}&vo=0${opt('query', '')}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__qa && document.querySelectorAll('.monster-card').length > 0, null, { timeout: 120000, polling: 200 });
  await page.addStyleTag({ content: '#debug-banner { display: none !important; }' });
  await page.waitForTimeout(2500);
  // The rigid-body engine is fetched once the city stands, and arrived on a different frame of play each run: asked for here
  // already, of the page's own copy of the module (the import map gives it the ?v= the game imports it by). Not on a
  // phone: the game does without it there
  const game = await page.evaluate(async (want) => {
    const mod = (f) => import(new URL(f, document.baseURI).href).catch(() => ({})), Q = await mod('./src/quality.js'), P = await mod('./src/chunkPhysics.js');
    if (want && !Q.isMobile && P.loadChunkPhysics) await P.loadChunkPhysics();
    return { q: Q.QUALITY || '?', mobile: !!Q.isMobile };
  }, !flag('simple')), q = game.q;
  if (phone && !game.mobile) console.log('!! perf_bench: --phone, but the game does not take this for a phone (src/quality.js)');
  // What the pieces fall by: the world the game made for them, or, before anything has come loose, the one it would make
  const physicsNow = () => page.evaluate(async () => {
    const mod = (f) => import(new URL(f, document.baseURI).href).catch(() => ({})), C = await mod('./src/city.js'), P = await mod('./src/chunkPhysics.js'), Q = await mod('./src/quality.js');
    const made = C.getStructStats ? C.getStructStats().engine : 'none';
    return made !== 'none' ? made : !P.chunkPhysicsReady ? 'none' : P.chunkPhysicsReady() && !Q.isMobile ? 'rapier' : 'simple';
  });
  await page.evaluate(([m]) => { const e = document.getElementById('game-mode'); if (e) { e.value = m; e.dispatchEvent(new Event('change', { bubbles: true })); } }, [mode]);
  await page.evaluate(([key, frozen]) => {
    window.__bench.frozen = frozen; window.__bench.seed(777); window.__bench.arm();
    (document.querySelector(`.monster-card[data-key="${key}"]`) || document.querySelector('.monster-card')).click();
    const go = document.getElementById('startBtn'); go.disabled = false; go.click();
  }, [kaiju, !!shotDir]);
  // (polled from here: the page's own timers are on the virtual clock from START on)
  for (const end = Date.now() + 300000; ;) {
    // (a phone asks before its first download. Whenever that is answered, the dice start again: the city is built after it)
    if (await page.evaluate(() => {
      const w = document.getElementById('mobile-data-warn');
      if (w && !w.classList.contains('hidden')) { window.__bench.seed(777); document.getElementById('data-warn-ok').click(); }
      return window.__bench.held === true;
    })) break;
    if (Date.now() > end) throw new Error('the run never started');
    await new Promise((r) => setTimeout(r, 200));
  }
  const loadS = ((Date.now() - t0) / 1000).toFixed(1);
  await new Promise((r) => setTimeout(r, 1500));
  const gpu = await page.evaluate(() => {
    const gl = window.__qa.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return { name: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'), iso: window.crossOriginIsolated,
      buf: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  });
  const physics0 = await physicsNow();
  console.log(`== ${label} | ${level} ${kaiju} ${mode} q=${q} ${W}x${H}@${dpr}${game.mobile ? ' phone' : ''}${cpuSlow > 1 ? ` cpu/${cpuSlow}` : ''}${hz !== 60 ? ` ${hz}Hz` : ''} | physics ${physics0} | load ${loadS}s | ${gpu.name.replace(/ANGLE \((.*)\)/, '$1').slice(0, 60)} | buffer ${gpu.buf.join('x')} timer=${gpu.timer}`);
  if (physics0 === 'simple' && !game.mobile) console.log(SIMPLE_WARNING);
  console.log('   (gpu*: the card\'s waiting for the script is in it. What the picture itself costs: --gpucheck)');
  if (cpuSlow > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpuSlow });

  const cdp = opt('profile', '') || +opt('hitch', 0) ? await context.newCDPSession(page) : null;

  for (const scenario of scenarios) {
    const shotsHere = [];
    if (shotDir) await page.exposeFunction(`__saveShot_${scenario}`, (n, b64) => { const f = path.join(shotDir, `${level}_${scenario}_${String(n).padStart(4, '0')}.png`); fs.writeFileSync(f, Buffer.from(b64.split(',')[1], 'base64')); shotsHere.push(f); });
    if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await new Promise((r) => setTimeout(r, 100)); }
    // (the profiler's clock against the page's: a busy loop both can see, 200-320 ms apart without it)
    const profNow = cdp ? await page.evaluate(() => { const now = () => window.__bench.realNow(); function __clockMark(t0) { let x = 0; while (now() - t0 < 40) x += Math.sqrt(x + 1); return x; } const t0 = now(); __clockMark(t0); return t0; }) : 0;
    const r = await page.evaluate(async ({ scenario, mode, frames, wave, passes, shots, shotEvery, rng, hz, census }) => {
      const B = window.__bench, qa = window.__qa, S = qa.state, rd = qa.renderer, gl = rd.getContext();
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
      const held = new Set();
      const hold = (code, on) => { if (on !== held.has(code)) { on ? held.add(code) : held.delete(code); key(code, on); } };
      rd.info.autoReset = false;
      const out = { marks: [], intervals: [], cpu: [], gpu: [], calls: [], tris: [], programs: 0, textures: 0, geometries: 0, pass: {}, hitches: [], render: [], enemies: 0, effects: [], fx: [] };

      // GPU time: one query around the frame, or one per pass
      const inflight = []; let cur = null;
      const begin = (tag) => { if (!ext || cur) return; const qy = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qy); cur = { qy, tag, frame: B.frame }; };
      const end = () => { if (!cur) return; gl.endQuery(ext.TIME_ELAPSED_EXT); inflight.push(cur); cur = null; };
      const gpuFrames = new Map();
      const poll = () => {
        while (inflight.length) {
          const it = inflight[0];
          if (!gl.getQueryParameter(it.qy, gl.QUERY_RESULT_AVAILABLE)) break;
          const ms = gl.getQueryParameter(it.qy, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(it.qy); inflight.shift();
          if (gl.getParameter(ext.GPU_DISJOINT_EXT)) continue;
          if (it.tag === 'frame') out.gpu.push(ms); else { (out.pass[it.tag] ||= []).push(ms); }
        }
      };
      const undo = [];
      const wrap = (obj, name, tag) => { const o = obj[name]; obj[name] = function (...a) { if (cur) return o.apply(this, a); begin(tag); try { return o.apply(this, a); } finally { end(); } }; undo.push(() => { obj[name] = o; }); };
      const comp = qa.composer && qa.composer();
      if (passes) {
        // (the shadow map renders inside the RenderPass: timed apart, the scene is the rest)
        if (comp) comp.passes.forEach((p, i) => { if (i > 0) wrap(p, 'render', p.constructor.name.replace(/^_/, '') + (p.constructor.name === 'ShaderPass' ? '(cine)' : '')); });
        const sm = rd.shadowMap, smr = sm.render;
        sm.render = function (...a) { if (cur && cur.tag === 'Scene') { end(); begin('Shadow'); smr.apply(this, a); end(); begin('Scene'); } else smr.apply(this, a); };
        undo.push(() => { sm.render = smr; });
        if (comp) { const p = comp.passes[0], o = p.render; p.render = function (...a) { begin('Scene'); try { return o.apply(this, a); } finally { end(); } }; undo.push(() => { p.render = o; }); }
      }
      // CPU time in the render call alone
      let renderMs = 0;
      { const R = comp || rd, o = R.render; R.render = function (...a) { const t = B.realNow(); o.apply(this, a); renderMs += B.realNow() - t; }; undo.push(() => { R.render = o; }); } // (a phone on low has no composer)

      // --census: what a draw is of, by the flags its maker left on it (src: userData)
      const FLAGS = { fallBand: 'falling building', fallCore: 'falling building: its floors', fallDamage: 'building with holes, or its stump', fallWreck: 'wreck lying', fallFire: 'fires', fallScorch: 'scorched ground',
        rubblePool: 'rubble pieces', rubbleHeap: 'rubble heaps', heroDebris: 'big debris', grit: 'grit', contactShadow: 'contact shadows', roofKit: 'roof and wall kit', carBatch: 'cars and other movers, batched', lodFar: 'far city tile', backdrop: 'backdrop', outerGround: 'ground', groundView: 'broken ground, prints, cracks' };
      const kindOf = (cam, sc, m, ob) => {
        const u = ob.userData, own = u.stShared ? (u.structId > 1 ? 'loose piece' : 'broken building') : 'building with holes, or its stump';
        if (sc && cam.isOrthographicCamera) return 'full-screen pass';
        return (sc ? '' : 'shadow: ') + (u.structInner ? own + ': its rooms' : u.stShared ? own : FLAGS[Object.keys(FLAGS).find((k) => u[k])] || (ob.isKit ? 'roof and wall kit' : ob.isFxMesh ? 'effect cards' : ob.isSkinnedMesh ? 'skinned (kaiju, people, soldiers)'
          : ob.isPoints || ob.isLine || ob.isSprite ? 'points, lines, sprites' : m.isShaderMaterial ? 'other shader (sky, effects)' : ob.isInstancedMesh ? (ob.count === 1 ? 'instanced, one copy' : 'instanced, many copies') : 'plain mesh'));
      };
      let counting = false; // (the frames the results are of: not the warm-up's)
      if (census) out.census = {};
      const counted = (cam, sc, m, ob, d, t) => { const e = out.census[kindOf(cam, sc, m, ob)] ||= [0, 0]; e[0] += d; e[1] += t; };

      // Shader programs first built during play (each one is a stall), and what drew with them
      out.compiles = [];
      { const o = rd.renderBufferDirect; let n = rd.info.programs.length, top = Math.max(-1, ...rd.info.programs.map((p) => p.id));
        rd.renderBufferDirect = function (cam, sc, g, m, ob, gr) {
          const d0 = rd.info.render.calls, t0 = rd.info.render.triangles, r0 = B.realNow();
          o.call(this, cam, sc, g, m, ob, gr);
          const rd1 = B.realNow() - r0; // (a draw that held everything up: a program used for the first time, a layout the driver had not met)
          if (rd1 > 8) (out.slow || (out.slow = [])).push(`#${B.frame} ${rd1.toFixed(0)} ms: ${cam.isOrthographicCamera ? 'shadow ' : ''}${ob.name || ob.type}{${Object.keys(ob.userData).slice(0, 4)}} ${m.type}${m.name ? ':' + m.name : ''} ${Object.keys(g.attributes)}`);
          if (counting) counted(cam, sc, m, ob, rd.info.render.calls - d0, rd.info.render.triangles - t0);
          if (rd.info.programs.length !== n) {
            n = rd.info.programs.length; const p = rd.info.programs[n - 1], path = [];
            if (!p || p.id <= top) return; // (one was deleted)
            top = p.id;
            for (let x = ob; x && x.parent; x = x.parent) path.push((x.name || x.type) + (Object.keys(x.userData).length ? '{' + Object.keys(x.userData).slice(0, 3) + '}' : ''));
            out.compiles.push({ f: B.frame, prog: p && p.name, mat: `${m.type}${m.name ? ':' + m.name : ''} transp=${m.transparent} map=${!!m.map} nrm=${!!m.normalMap} inst=${!!ob.isInstancedMesh} skin=${!!ob.isSkinnedMesh} vc=${m.vertexColors} side=${m.side} fog=${m.fog} cam=${cam.isOrthographicCamera ? 'ortho' : 'persp'} frag=${(m.fragmentShader || '').replace(/\s+/g, ' ').slice(0, 70)}`, obj: path.slice(0, 4).join(' < '), keyLen: p && p.cacheKey.length });
          }
        }; undo.push(() => { rd.renderBufferDirect = o; }); }

      // ---- the scripted run
      const yaw0 = S.yaw, POW = ['beam', 'stomp', 'roar', 'charge', 'stomp', 'ult'];
      let pi = 0, done = 0;
      // (written in sixtieths of a second, n; at another --hz a frame is more or less than one of them. The frame it is called with: f)
      const drive = (f) => {
        const n = f * 60 / hz;
        S.hp = S.maxHp; S.gameOver = false;
        if (S.upgradePending) { const c = document.querySelector('#upgrade-cards > *'); if (c) c.click(); }
        if (scenario === 'spin') { S.yaw = yaw0 + f / frames * Math.PI * 2; return; }
        const yaw = yaw0 + Math.sin(n / 210) * 1.9 + n / 900;
        S.yaw = yaw;
        hold('KeyW', scenario !== 'fight' || (n % 180) < 90);
        hold('ShiftLeft', scenario !== 'fight');
        while (done < Math.floor(n)) act(++done);
      };
      // What happens at one moment: every sixtieth has its turn once
      const act = (n) => {
        if (scenario === 'run') { if (n % 150 === 75) qa.power('stomp'); return; }
        if (scenario === 'fight') {
          if (mode === 'havoc' && (n === 1 || n % 900 === 0)) qa.wave(wave);
          if (mode !== 'havoc' && n % 70 === 30) { key('KeyE', true); key('KeyE', false); }
          if (mode !== 'havoc' && n % 70 === 60) { key('KeyF', true); key('KeyF', false); }
          if (n % 48 === 24) qa.power(POW[pi++ % POW.length]);
          if (n % 30 === 5) window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
          if (n % 30 === 12) window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
        }
        if (scenario === 'rampage') {
          if (n === 1 && mode === 'havoc') qa.wave(wave);
          if (n % 30 === 15) qa.power(POW[pi++ % POW.length]);
        }
      };

      // ---- go
      const p0 = rd.info.programs.length, WARM = Math.round(1.5 * hz);
      // (undrawn time in the hold let the GPU idle down: a second and a half of play first, not measured)
      if (!B.pinned) { // (what the menu and the loading frames left running for a different length of time)
        // (the clock too, at a round value past any load time: started from the real clock, the low bits of each frame's dt
        // differ per run, and a 0.35 s wind-up, exactly 21 frames, ended on frame 21 or 22)
        B.virt = 2 ** 20;
        B.pinned = true; qa.world.time = 100; const k = S.kaiju;
        k.mixer && k.mixer.setTime(0); qa.camera.position.copy(k.root.position); qa.camera.position.y += 40; qa.camera.position.z -= 40;
        // (the shadow map is drawn every second frame, and whether those are the odd ones or the even hung on how many frames the
        // loading screen had taken: one run in five drew other shadows than the rest. Asked for in the very first frame,
        // it is put off by one each time, from then on: always the even ones)
        let flag = rd.shadowMap.needsUpdate, late = false, due = 0; B.ticks = 0;
        Object.defineProperty(rd.shadowMap, 'needsUpdate', { configurable: true, get: () => flag || (due > 0 && B.ticks >= due),
          set: (v) => { if (v && B.ticks === 1 && !rd.shadowMap.autoUpdate) late = true; if (v && late && !B.held) due = B.ticks + 1; else { flag = v; if (!v && B.ticks >= due) due = 0; } } });
      }
      B.seed(1717); if (rng) B.traceRng();
      await new Promise((resolve) => { B.frame = 0; B.onFrame = () => { S.hp = S.maxHp; }; B.after = () => { if (B.frame >= WARM) { B.onFrame = B.after = null; B.held = true; resolve(); } }; B.held = false; });
      B.seed(4242); B.frame = 0;
      await new Promise((resolve) => {
        let prev = 0; B.held = false;
        B.before = (t) => {
          if (prev) { const d = t - prev; if (B.frame > 8) { out.intervals.push(d); if (d > 16.7) out.hitches.push([B.frame - 1, +d.toFixed(1)]); } }
          out.marks.push(t); prev = t; renderMs = 0; rd.info.reset(); counting = census && B.frame > 8; poll(); if (!passes) begin('frame');
        };
        B.onFrame = drive;
        B.after = (a, b) => {
          if (!passes) end();
          if (B.frame > 8) { out.cpu.push(b - a); out.render.push(renderMs); out.calls.push(rd.info.render.calls); out.tris.push(rd.info.render.triangles); out.effects.push(qa.world.effects.length); out.enemies = Math.max(out.enemies, qa.world.enemies.length); }
          if (shots && B.frame % shotEvery === 0) window[`__saveShot_${scenario}`](B.frame, rd.domElement.toDataURL('image/png'));
          if (B.frame >= frames) { B.held = true; resolve(); }
        };
      });
      B.before = B.after = B.onFrame = null; B.held = true;
      for (const c of [...held]) hold(c, false);
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
      for (const u of undo.reverse()) u();
      for (let i = 0; i < 30 && inflight.length; i++) { await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); poll(); }
      rd.info.autoReset = true;
      out.programs = rd.info.programs.length; out.newPrograms = rd.info.programs.length - p0; out.textures = rd.info.memory.textures; out.geometries = rd.info.memory.geometries;
      out.pr = window.__dynRes ? window.__dynRes().pr : 0;
      out.heapMB = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
      return out;
    }, { scenario, mode, frames, wave, passes: flag('passes'), shots: !!shotDir, shotEvery, rng: flag('rng'), hz, census: flag('census') });
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      const byId = new Map(profile.nodes.map((n) => [n.id, n])), dts = profile.timeDeltas;
      for (const n of profile.nodes) for (const c of n.children || []) byId.get(c).parent = n;
      const nm = (n) => { const c = n.callFrame; return `${c.functionName || '(anon)'} ${path.basename(c.url.split('?')[0])}:${c.lineNumber + 1}`; };
      if (opt('profile', '')) {
        fs.writeFileSync(opt('profile', '').replace(/(\.cpuprofile)?$/, `_${level}_${scenario}.cpuprofile`), JSON.stringify(profile));
        const self = new Map(), incl = new Map();
        profile.samples.forEach((id, i) => {
          const n = byId.get(id), k = nm(n); self.set(k, (self.get(k) || 0) + dts[i]);
          const seenK = new Set(); for (let p = n; p; p = p.parent) { const kk = nm(p); if (!seenK.has(kk)) { seenK.add(kk); incl.set(kk, (incl.get(kk) || 0) + dts[i]); } }
        });
        const tot = [...self.values()].reduce((a, b) => a + b, 0), top = +opt('top', 32);
        const show = (m, title, filter = () => true) => { console.log(`   -- ${title}, ${scenario} (ms/frame)`); for (const [k, v] of [...m].filter(([k]) => filter(k)).sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`   ${(v / 1000 / frames).toFixed(3).padStart(7)}  ${(v / tot * 100).toFixed(1).padStart(5)}%  ${k}`); };
        show(self, 'CPU self time');
        show(incl, 'CPU inclusive time (game code)', (k) => !/three\.module|^\(|pump|:0$/.test(k));
      }
      if (+opt('hitch', 0)) {
        const T = []; let t = profile.startTime; for (const d of dts) { t += d; T.push((t - profile.startTime) / 1000); }
        const i0 = profile.samples.findIndex((id) => byId.get(id).callFrame.functionName === '__clockMark');
        if (i0 < 0) console.log('   (profiler clock not calibrated: stacks may belong to a neighbouring frame)');
        const off = profNow - (i0 >= 0 ? T[i0] : 0); for (let i = 0; i < T.length; i++) T[i] += off;
        const m = r.marks, worst = m.slice(1).map((x, i) => ({ f: i + 1, a: m[i], d: x - m[i] })).sort((a, b) => b.d - a.d).slice(0, +opt('hitch', 0));
        console.log(`   -- worst frames, ${scenario}`);
        for (const w of worst.sort((a, b) => a.f - b.f)) {
          const stacks = new Map(), incl = new Map(); let n = 0;
          for (let i = 0; i < T.length; i++) if (T[i] >= w.a && T[i] < w.a + w.d) {
            const st = []; for (let p = byId.get(profile.samples[i]); p && st.length < 40; p = p.parent) { const k = nm(p); if (!/^\((root)\)|pump perf|^pump|evaluate/.test(k)) st.push(k); }
            const k = st.slice(0, +opt('stack', 7)).join(' < '); stacks.set(k, (stacks.get(k) || 0) + dts[i]); n++;
            for (const f of new Set(st)) if (!/three\.module/.test(f)) incl.set(f, (incl.get(f) || 0) + dts[i]);
          }
          console.log(`   #${w.f} ${w.d.toFixed(1)} ms`);
          console.log('      in all: ' + [...incl].sort((a, b) => b[1] - a[1]).filter(([k, v]) => v > 1500 && !/^(tick|comp|R\.|p\.|rd\.|sm\.|obj)/.test(k)).slice(0, 26).map(([k, v]) => `${(v / 1000).toFixed(0)} ${k.replace(/ [\w.]+:\d+$/, '')}`).join(' | '));
          for (const [k, v] of [...stacks].sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`      ${(v / 1000).toFixed(1).padStart(6)} ms  ${k}`);
        }
      }
    }
    // (30 draws of the finished frame: a query round each, the card done with one before the next is sent)
    const pic = !flag('gpucheck') ? null : await page.evaluate(async () => {
      const qa = window.__qa, rd = qa.renderer, gl = rd.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), comp = qa.composer && qa.composer();
      if (!ext) return null;
      const pause = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
      const run = async (shadow) => {
        const ms = [];
        for (let i = -3; i < 30; i++) { // (three to get going)
          rd.shadowMap.needsUpdate = shadow; gl.finish();
          const qy = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qy);
          if (comp) comp.render(); else rd.render(qa.world.scene, qa.camera);
          gl.endQuery(ext.TIME_ELAPSED_EXT); gl.finish();
          for (let k = 0; k < 2000 && !gl.getQueryParameter(qy, gl.QUERY_RESULT_AVAILABLE); k++) await pause();
          if (i >= 0 && gl.getQueryParameter(qy, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) ms.push(gl.getQueryParameter(qy, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(qy);
        }
        return ms;
      };
      return { plain: await run(false), shadowed: rd.shadowMap.enabled ? await run(true) : [] };
    });
    const physics = await physicsNow();
    // (a frame a picture was saved in is the tool's own doing, a tenth of a second: not counted here)
    const h33 = r.hitches.filter((h) => h[1] > 33 && !(shotDir && h[0] % shotEvery === 0)), h50 = h33.filter((h) => h[1] > 50), over33 = h33.reduce((t, h) => t + h[1] - 33, 0);
    let print = 0x811c9dc5; for (const a of [r.calls, r.tris, r.effects]) for (const x of a) print = Math.imul(print ^ x, 16777619) >>> 0;
    print = print.toString(16).padStart(8, '0');
    if (shotDir) fs.writeFileSync(path.join(shotDir, `frames_${level}_${scenario}.json`), JSON.stringify({ from: 9, draws: r.calls, tris: r.tris, effects: r.effects }));
    const iv = r.intervals, avg = mean(iv), worst1 = mean([...iv].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(iv.length * 0.01))));
    console.log(`${scenario.padEnd(8)} fps ${(1000 / avg).toFixed(0).padStart(4)}  1%low ${(1000 / worst1).toFixed(0).padStart(4)} | frame p50 ${f2(pct(iv, 0.5))} p95 ${f2(pct(iv, 0.95))} p99 ${f2(pct(iv, 0.99))} max ${f2(pct(iv, 1))} | cpu ${f2(mean(r.cpu))} p95 ${f2(pct(r.cpu, 0.95))} (render ${f2(mean(r.render))}) | gpu* ${f2(mean(r.gpu))} p95 ${f2(pct(r.gpu, 0.95))} | draws ${mean(r.calls).toFixed(0)} max ${Math.max(...r.calls)} tris ${(mean(r.tris) / 1e6).toFixed(2)}M | >16.7ms ${r.hitches.length} ${jankText(h33.length, h50.length, over33)} | prog ${r.programs}(+${r.newPrograms}) tex ${r.textures} fx ${mean(r.effects).toFixed(0)} en ${r.enemies} pr ${r.pr} heap ${r.heapMB}MB | run ${print}`);
    if (physics !== physics0) console.log(`   !! physics ${physics} in this run, not ${physics0}`);
    if (pic) console.log(`   gpucheck: the last frame's picture ${pct(pic.plain, 0.5).toFixed(2)} ms${pic.shadowed.length ? `, with the shadow map ${pct(pic.shadowed, 0.5).toFixed(2)} ms` : ''} (median of ${pic.plain.length} draws, ${pct(pic.plain, 0).toFixed(2)} to ${pct(pic.plain, 1).toFixed(2)}); gpu* of the last ten frames ${pct(r.gpu.slice(-10), 0.5).toFixed(2)}`);
    if (r.census) { for (const e of Object.values(r.census)) { e[0] /= r.calls.length; e[1] /= r.calls.length; } printCensus(r.census); }
    if (flag('passes')) console.log('   passes: ' + Object.entries(r.pass).map(([k, v]) => `${k} ${mean(v).toFixed(2)} (p95 ${pct(v, 0.95).toFixed(2)}, n${v.length})`).join(' | '));
    if (r.slow) console.log('   slow draws: ' + r.slow.slice(0, 8).join(' | '));
    if (r.hitches.length) console.log('   worst: ' + [...r.hitches].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, d]) => `#${n}:${d}`).join('  '));
    if (r.compiles.length) { console.log(`   shader programs built during play: ${r.compiles.length}`); for (const c of r.compiles.slice(0, 20)) console.log(`      #${c.f} ${c.prog} | ${c.mat} | ${c.obj}`); }
    if (flag('rng')) fs.writeFileSync(path.join(shotDir, `rng_${scenario}.json`), JSON.stringify(await page.evaluate(() => window.__bench.rng)));
    if (opt('probe', '')) console.log('   probe: ' + JSON.stringify(await page.evaluate(fs.readFileSync(opt('probe', ''), 'utf8')), null, 1));
    if (opt('json', '')) fs.appendFileSync(opt('json', ''), JSON.stringify({ label, level, kaiju, mode, q, size: [W, H], dpr, phone: game.mobile, cpuSlow, hz, physics, scenario, frames, fps: 1000 / avg, low1: 1000 / worst1, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: pct(iv, 1), cpu: mean(r.cpu), render: mean(r.render), gpu: mean(r.gpu), gpuP95: pct(r.gpu, 0.95), ...(pic ? { gpuPicture: pct(pic.plain, 0.5), gpuShadowed: pct(pic.shadowed, 0.5) } : {}), draws: mean(r.calls), tris: mean(r.tris), hitches: r.hitches.length, hitch33: h33.length, hitch50: h50.length, over33ms: over33, run: print, pass: Object.fromEntries(Object.entries(r.pass).map(([k, v]) => [k, mean(v)])), pr: r.pr, ...(r.census ? { census: r.census } : {}) }) + '\n');
  }
  const seen = new Set(), list = problems.filter((p) => !seen.has(p) && seen.add(p));
  if (list.length) { console.log(`console: ${list.length} distinct`); for (const p of list.slice(0, 12)) console.log('  ' + p); }
  await browser.close(); server.close(); process.exit(0);
} catch (e) {
  console.log('FAILED: ' + String(e && e.stack || e).slice(0, 900));
  for (const p of problems.slice(0, 12)) console.log('  ' + p);
  await browser.close(); server.close(); process.exit(1);
}
