// Washington's map as the game lays it (streets at their widths, the blocks and landmarks that stand), for tools/build_dc_parks.py:
//   node tools/dump_dc_layout.mjs out.json
globalThis.window = { matchMedia: () => ({ matches: false }), innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1, location: { search: '', href: 'http://x/' }, addEventListener() {} };
globalThis.location = window.location; globalThis.screen = { width: 1600, height: 900 }; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? (s) => ({ width: s.length * 15 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : t[k] ?? (() => {})), set: (t, k, v) => { t[k] = v; return true; } }) }), addEventListener() {}, createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) };
const fs = await import('node:fs'), root = new URL('../', import.meta.url);
globalThis.fetch = async (u) => { const p = new URL(String(u).replace(/^\.\//, '').split('?')[0], root); return fs.existsSync(p) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } : { ok: false, status: 404 }; };
const { loadDcLayout } = await import('../src/levels/dc.js'), L = await loadDcLayout();
const { BUILT } = await import('../src/levels/dcBuildings.js');
const rings = Object.fromEntries(BUILT.filter((e) => e.ring?.length).map((e) => [e.id, { x: e.x, z: e.z, rot: e.rot || 0, ring: e.ring }]));
// the outlines of all that stands, and the plain blocks, whose walls are read from their models (tools/build_dc_grounds.py)
const raw = JSON.parse(fs.readFileSync(new URL('assets/levels/dc_layout.json', root), 'utf8')), up = new Set([...L.buildings.map((b) => b.id), ...BUILT.map((e) => e.of)]), outlines = raw.buildings.filter((b) => b.footprint && up.has(b.id)).map((b) => b.footprint);
// what the monuments, squares and piers stand on (ground, trees and benches keep clear of it)
const dry = await (await import('./lib/dc_dry.mjs')).drySites(L);
fs.writeFileSync(process.argv[2], JSON.stringify({ sites: dry.filter((s) => !s[8]?.afloat && s[0] !== 'dc_pier' && !s[0].startsWith('metro_')).map((s) => [s[0], ...s.slice(1, 6).map((v) => +v.toFixed(2))]), bounds: L.bounds, roads: L.roads.map(({ id, name, kind, expressway, width, points }) => ({ id, name, kind, expressway, width, points })), water: L.water, buildings: L.buildings.map((b) => ({ id: b.id, x: b.x, z: b.z, w: b.w, d: b.d, rot: b.rotY || 0, h: b.h })), landmarks: L.landmarks.map((l) => ({ id: l.id, x: l.x, z: l.z, w: l.w, d: l.d, rot: l.rotY || 0, h: l.h, kind: l.kind, ...rings[l.id] })), parks: L.parks, plain: L.plain, rings: outlines }));
console.log('roads', L.roads.length, 'blocks', L.buildings.length, 'landmarks', L.landmarks.length);
