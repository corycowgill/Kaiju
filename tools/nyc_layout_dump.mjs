// New York's layout as the game has it (roads widened and their two carriageways merged, lots settled, landmarks moved) for the
// tools that lay things into its streets: node tools/nyc_layout_dump.mjs out.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), noop = () => {};
const file = (u) => path.join(REPO, decodeURIComponent(String(u).replace(/^\.\//, '').replace(/[?#].*$/, '')));
const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : (k === 'getImageData' || k === 'createImageData') ? (x, y, w = 4, h = 4) => ({ data: new Uint8ClampedArray(w * h * 4) }) : /^create/.test(k) ? () => ({ addColorStop: noop }) : t[k] ?? noop), set: () => true });
const el = () => ({ style: {}, width: 4, height: 4, getContext: () => ctx, addEventListener: (t, f) => { if (t === 'error') setTimeout(() => f({ type: t }), 0); }, /* (no picture is ever read here: say so, or whoever waits for one waits for good) */ removeEventListener: noop, setAttribute: noop });
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElement: el, createElementNS: el };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120', maxTouchPoints: 0 } });
Object.assign(globalThis, { location: { search: '?q=high&level=nyc' }, innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1, localStorage: { getItem: () => null, setItem: noop }, sessionStorage: { getItem: () => null, setItem: noop }, Image: class { set src(v) {} } });
globalThis.fetch = async (u) => (fs.existsSync(file(u)) ? new Response(fs.readFileSync(file(u))) : new Response(null, { status: 404 }));
const { loadNycLayout } = await import(pathToFileURL(path.join(REPO, 'src/levels/nyc.js')).href), L = await loadNycLayout();
fs.writeFileSync(process.argv[2], JSON.stringify({ bounds: L.bounds, roads: L.roads, buildings: L.buildings, landmarks: L.landmarks, water: L.water, parks: L.parks.map(({ name, kind, surface, polygon }) => ({ name, kind, surface, polygon })) }));
process.exit(0);
