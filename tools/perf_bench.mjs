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
// --kaiju <key>      default godzilla
// --mode <m>         havoc | title | vs | lone                          default havoc
// --scenario <s>     spin | run | fight | rampage (comma list ok)       default spin,run,fight
// --frames <n>       frames per scenario                                default 600
// --size <WxH>       viewport                                           default 1920x1080
// --dpr <n>          device pixel ratio                                 default 1
// --q <tier>         low | med | high                                   default high
// --wave <n>         wave spawned for fight / rampage                   default 7
// --passes           GPU time per pass (shadow / scene / bloom / ...)
// --profile <file>   write a V8 CPU profile and print the top self-time functions
// --shots <dir>      save the canvas every --shotEvery frames, for tools/perf_diff.mjs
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
// Determinism: once a scenario starts, performance.now, requestAnimationFrame's timestamp and
// setTimeout run on a virtual clock that advances exactly 1/60 s per frame, and Math.random is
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
const level = opt('level', 'tokyo'), kaiju = opt('kaiju', 'godzilla'), mode = opt('mode', 'havoc'), q = opt('q', 'high');
const scenarios = opt('scenario', 'spin,run,fight').split(',');
const frames = +opt('frames', 600), wave = +opt('wave', 7);
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const dpr = +opt('dpr', 1), label = opt('label', path.basename(REPO));
const shotDir = opt('shots', ''), shotEvery = +opt('shotEvery', 120);
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

// --repeat: one child per run, then the median of each number
if (+opt('repeat', 1) > 1) {
  const n = +opt('repeat', 1), tmp = path.join(os.tmpdir(), `kaiju_bench_${process.pid}.jsonl`), rest = argv.filter((a, i) => a !== '--repeat' && argv[i - 1] !== '--repeat' && a !== '--json' && argv[i - 1] !== '--json');
  for (let i = 0; i < n; i++) spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...rest, '--json', tmp], { stdio: flag('verbose') ? 'inherit' : 'ignore' });
  const rows = fs.existsSync(tmp) ? fs.readFileSync(tmp, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  for (const sc of scenarios) {
    const rs = rows.filter((r) => r.scenario === sc); if (!rs.length) { console.log(`${sc}: no results`); continue; }
    const med = (k) => { const a = rs.map((r) => r[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
    console.log(`${label.padEnd(12)} ${level.padEnd(8)} ${sc.padEnd(8)} x${rs.length} | fps ${med('fps').toFixed(0).padStart(4)}  1%low ${med('low1').toFixed(0).padStart(4)} | p50 ${med('p50').toFixed(2)} p95 ${med('p95').toFixed(2)} p99 ${med('p99').toFixed(2)} max ${med('max').toFixed(1)} | cpu ${med('cpu').toFixed(2)} (render ${med('render').toFixed(2)}) gpu ${med('gpu').toFixed(2)} | draws ${med('draws').toFixed(0)} tris ${(med('tris') / 1e6).toFixed(2)}M | >16.7ms ${med('hitches')} >33ms ${med('hitch33')}`);
    if (opt('json', '')) fs.appendFileSync(opt('json', ''), JSON.stringify({ label, level, scenario: sc, runs: rs.length, ...Object.fromEntries(['fps', 'low1', 'p50', 'p95', 'p99', 'max', 'cpu', 'render', 'gpu', 'draws', 'tris', 'hitches', 'hitch33'].map((k) => [k, med(k)])) }) + '\n');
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
const server = http.createServer((rq, res) => {
  const p = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
  const file = path.join(REPO, p === '/' ? 'index.html' : p);
  if (!file.startsWith(REPO)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, ISO); res.end(); return; }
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
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
page.on('pageerror', (e) => problems.push(`[pageerror] ${String(e && e.stack || e).slice(0, 500)}`));
await page.route((u) => !u.href.startsWith(base) && !u.href.startsWith('blob:') && !u.href.startsWith('data:'), (route) => {
  const m = route.request().url().match(/unpkg\.com\/three@[^/]+\/(.+?)(\?.*)?$/);
  const file = m && path.join(HERE, 'node_modules', 'three', m[1]);
  // (three draws four Math.random()s for the UUID of every object it makes: off the game's seeded stream, or making
  // one object fewer would play a different fight)
  if (file && /three\.module\.js$/.test(file)) {
    const src = fs.readFileSync(file, 'utf8').replace(/function generateUUID\(\) \{[\s\S]*?\n\}/, (f) => f.replace(/Math\.random\(\)/g, '__uuidRandom()'))
      .replace(/^/, 'let __uuidSeed = 1; const __uuidRandom = () => { __uuidSeed = (Math.imul(__uuidSeed, 1664525) + 1013904223) >>> 0; return __uuidSeed / 4294967296; };\n');
    return route.fulfill({ body: src, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } });
  }
  if (file && fs.existsSync(file)) return route.fulfill({ path: file, contentType: MIME[path.extname(file)] || 'application/octet-stream', headers: { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' } });
  return route.abort();
});

// ---------------------------------------------------------------- in the page, before the game
if (flag('real')) await context.addInitScript(() => { window.__benchReal = true; });
await page.addInitScript((n) => { window.__benchSeed = n; }, +opt('seed', 0));
if (shotDir) await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
await page.addInitScript(() => {
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window);
  const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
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
  performance.now = () => (!B.on ? realNow() + B.off : B.arming ? B.virt + realNow() - B.armedAt : B.frozen ? B.virt : B.virt + Math.min(window.__benchReal ? 1e4 : 16, Math.max(0, realNow() - B.t0)));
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
      B.virt += 1000 / 60; B.frame++;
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
  await page.goto(`${base}/?debug&q=${q}&level=${level}&vo=0${opt('query', '')}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__qa && document.querySelectorAll('.monster-card').length > 0, null, { timeout: 120000, polling: 200 });
  await page.addStyleTag({ content: '#debug-banner { display: none !important; }' });
  await page.waitForTimeout(2500);
  await page.evaluate(([m]) => { const e = document.getElementById('game-mode'); if (e) { e.value = m; e.dispatchEvent(new Event('change', { bubbles: true })); } }, [mode]);
  await page.evaluate(([key, frozen]) => {
    window.__bench.frozen = frozen; window.__bench.seed(777); window.__bench.arm();
    (document.querySelector(`.monster-card[data-key="${key}"]`) || document.querySelector('.monster-card')).click();
    const go = document.getElementById('startBtn'); go.disabled = false; go.click();
  }, [kaiju, !!shotDir]);
  // (polled from here: the page's own timers are on the virtual clock from START on)
  for (const end = Date.now() + 300000; ;) {
    if (await page.evaluate(() => window.__bench.held === true)) break;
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
  console.log(`== ${label} | ${level} ${kaiju} ${mode} q=${q} ${W}x${H}@${dpr} | load ${loadS}s | ${gpu.name.replace(/ANGLE \((.*)\)/, '$1').slice(0, 60)} | buffer ${gpu.buf.join('x')} timer=${gpu.timer}`);

  const cdp = opt('profile', '') || +opt('hitch', 0) ? await context.newCDPSession(page) : null;

  for (const scenario of scenarios) {
    const shotsHere = [];
    if (shotDir) await page.exposeFunction(`__saveShot_${scenario}`, (n, b64) => { const f = path.join(shotDir, `${level}_${scenario}_${String(n).padStart(4, '0')}.png`); fs.writeFileSync(f, Buffer.from(b64.split(',')[1], 'base64')); shotsHere.push(f); });
    if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await new Promise((r) => setTimeout(r, 100)); }
    // (the profiler's clock against the page's: a busy loop both can see, 200-320 ms apart without it)
    const profNow = cdp ? await page.evaluate(() => { const now = () => window.__bench.realNow(); function __clockMark(t0) { let x = 0; while (now() - t0 < 40) x += Math.sqrt(x + 1); return x; } const t0 = now(); __clockMark(t0); return t0; }) : 0;
    const r = await page.evaluate(async ({ scenario, mode, frames, wave, passes, shots, shotEvery, rng }) => {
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
      if (comp) { const o = comp.render; comp.render = function (...a) { const t = B.realNow(); o.apply(this, a); renderMs += B.realNow() - t; }; undo.push(() => { comp.render = o; }); }

      // Shader programs first built during play (each one is a stall), and what drew with them
      out.compiles = [];
      { const o = rd.renderBufferDirect; let n = rd.info.programs.length, top = Math.max(-1, ...rd.info.programs.map((p) => p.id));
        rd.renderBufferDirect = function (cam, sc, g, m, ob, gr) {
          const r0 = B.realNow();
          o.call(this, cam, sc, g, m, ob, gr);
          const rd1 = B.realNow() - r0; // (a draw that held everything up: a program used for the first time, a layout the driver had not met)
          if (rd1 > 8) (out.slow || (out.slow = [])).push(`#${B.frame} ${rd1.toFixed(0)} ms: ${cam.isOrthographicCamera ? 'shadow ' : ''}${ob.name || ob.type}{${Object.keys(ob.userData).slice(0, 4)}} ${m.type}${m.name ? ':' + m.name : ''} ${Object.keys(g.attributes)}`);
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
      let pi = 0;
      const drive = (n) => {
        S.hp = S.maxHp; S.gameOver = false;
        if (S.upgradePending) { const c = document.querySelector('#upgrade-cards > *'); if (c) c.click(); }
        if (scenario === 'spin') { S.yaw = yaw0 + n / frames * Math.PI * 2; return; }
        const yaw = yaw0 + Math.sin(n / 210) * 1.9 + n / 900;
        S.yaw = yaw;
        hold('KeyW', scenario !== 'fight' || (n % 180) < 90);
        hold('ShiftLeft', scenario !== 'fight');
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
      const p0 = rd.info.programs.length, WARM = 90;
      // (undrawn time in the hold let the GPU idle down: a second and a half of play first, not measured)
      if (!B.pinned) { // (what the menu and the loading frames left running for a different length of time)
        // (the clock too, at a round value past any load time: started from the real clock, the low bits of each frame's dt
        // differ per run, and a 0.35 s wind-up, exactly 21 frames, ended on frame 21 or 22)
        B.virt = 2 ** 20;
        B.pinned = true; qa.world.time = 100; const k = S.kaiju;
        k.mixer && k.mixer.setTime(0); qa.camera.position.copy(k.root.position); qa.camera.position.y += 40; qa.camera.position.z -= 40;
      }
      B.seed(1717); if (rng) B.traceRng();
      await new Promise((resolve) => { B.frame = 0; B.onFrame = () => { S.hp = S.maxHp; }; B.after = () => { if (B.frame >= WARM) { B.onFrame = B.after = null; B.held = true; resolve(); } }; B.held = false; });
      B.seed(4242); B.frame = 0;
      await new Promise((resolve) => {
        let prev = 0; B.held = false;
        B.before = (t) => {
          if (prev) { const d = t - prev; if (B.frame > 8) { out.intervals.push(d); if (d > 16.7) out.hitches.push([B.frame - 1, +d.toFixed(1)]); } }
          out.marks.push(t); prev = t; renderMs = 0; rd.info.reset(); poll(); if (!passes) begin('frame');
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
    }, { scenario, mode, frames, wave, passes: flag('passes'), shots: !!shotDir, shotEvery, rng: flag('rng') });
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
          console.log('      in all: ' + [...incl].sort((a, b) => b[1] - a[1]).filter(([k, v]) => v > 1500 && !/^(tick|comp|p\.|rd\.|sm\.|obj)/.test(k)).slice(0, 26).map(([k, v]) => `${(v / 1000).toFixed(0)} ${k.replace(/ [\w.]+:\d+$/, '')}`).join(' | '));
          for (const [k, v] of [...stacks].sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`      ${(v / 1000).toFixed(1).padStart(6)} ms  ${k}`);
        }
      }
    }
    const iv = r.intervals, avg = mean(iv), worst1 = mean([...iv].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(iv.length * 0.01))));
    console.log(`${scenario.padEnd(8)} fps ${(1000 / avg).toFixed(0).padStart(4)}  1%low ${(1000 / worst1).toFixed(0).padStart(4)} | frame p50 ${f2(pct(iv, 0.5))} p95 ${f2(pct(iv, 0.95))} p99 ${f2(pct(iv, 0.99))} max ${f2(pct(iv, 1))} | cpu ${f2(mean(r.cpu))} p95 ${f2(pct(r.cpu, 0.95))} (render ${f2(mean(r.render))}) | gpu ${f2(mean(r.gpu))} p95 ${f2(pct(r.gpu, 0.95))} | draws ${mean(r.calls).toFixed(0)} max ${Math.max(...r.calls)} tris ${(mean(r.tris) / 1e6).toFixed(2)}M | >16.7ms ${r.hitches.length} >33ms ${r.hitches.filter((h) => h[1] > 33).length} | prog ${r.programs}(+${r.newPrograms}) tex ${r.textures} fx ${mean(r.effects).toFixed(0)} en ${r.enemies} pr ${r.pr} heap ${r.heapMB}MB`);
    if (flag('passes')) console.log('   passes: ' + Object.entries(r.pass).map(([k, v]) => `${k} ${mean(v).toFixed(2)} (p95 ${pct(v, 0.95).toFixed(2)}, n${v.length})`).join(' | '));
    if (r.slow) console.log('   slow draws: ' + r.slow.slice(0, 8).join(' | '));
    if (r.hitches.length) console.log('   worst: ' + [...r.hitches].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, d]) => `#${n}:${d}`).join('  '));
    if (r.compiles.length) { console.log(`   shader programs built during play: ${r.compiles.length}`); for (const c of r.compiles.slice(0, 20)) console.log(`      #${c.f} ${c.prog} | ${c.mat} | ${c.obj}`); }
    if (flag('rng')) fs.writeFileSync(path.join(shotDir, `rng_${scenario}.json`), JSON.stringify(await page.evaluate(() => window.__bench.rng)));
    if (opt('probe', '')) console.log('   probe: ' + JSON.stringify(await page.evaluate(fs.readFileSync(opt('probe', ''), 'utf8')), null, 1));
    if (opt('json', '')) fs.appendFileSync(opt('json', ''), JSON.stringify({ label, level, kaiju, mode, q, size: [W, H], dpr, scenario, frames, fps: 1000 / avg, low1: 1000 / worst1, p50: pct(iv, 0.5), p95: pct(iv, 0.95), p99: pct(iv, 0.99), max: pct(iv, 1), cpu: mean(r.cpu), render: mean(r.render), gpu: mean(r.gpu), gpuP95: pct(r.gpu, 0.95), draws: mean(r.calls), tris: mean(r.tris), hitches: r.hitches.length, hitch33: r.hitches.filter((h) => h[1] > 33).length, pass: Object.fromEntries(Object.entries(r.pass).map(([k, v]) => [k, mean(v)])), pr: r.pr }) + '\n');
  }
  const seen = new Set(), list = problems.filter((p) => !seen.has(p) && seen.add(p));
  if (list.length) { console.log(`console: ${list.length} distinct`); for (const p of list.slice(0, 12)) console.log('  ' + p); }
  await browser.close(); server.close(); process.exit(0);
} catch (e) {
  console.log('FAILED: ' + String(e && e.stack || e).slice(0, 900));
  for (const p of problems.slice(0, 12)) console.log('  ' + p);
  await browser.close(); server.close(); process.exit(1);
}
