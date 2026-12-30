// What stands in Washington's squares and gardens and on the Mall: the carousel, kiosks, food trucks, gates and works in the gardens,
// Columbus Circle, the Capitol's east plaza, the Metro's ways down, the plans laid in the paving; and the smaller waters that run.
// Units: .2 u a metre. +X east, -Z north. (The memorials: dcMonuments.js; the ground under all of it: dcParks.js.)
import { figure } from './dcStatues.js';
import * as THREE from 'three';
import { Mason, material, smooth } from './dcMason.js';
import { Y, THINGS, cut } from './dcParks.js';
import { BRONZE, VERD, GOLD, STEEL, IRON, WATER, tube, ball, plinth, basin, dish, lion } from './dcSites.js';
import { flagpole, stoneArc } from './dcMonuments.js';

const PI = Math.PI, cos = Math.cos, sin = Math.sin;

// ---- plans laid in the paving: one picture for all three ----
let _inlay = null;
function inlay() {
  if (_inlay) return _inlay;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d');
  // the Granite Sea: the world about Washington, on the projection the Navy's floor has (Lambert's equal areas; outlines far simplified)
  const LAND = [[-168, 66, -156, 71, -128, 70, -110, 68, -95, 72, -82, 68, -80, 62, -94, 59, -92, 56, -82, 53, -79, 55, -77, 62, -65, 59, -56, 52, -65, 47, -70, 43, -76, 36, -81, 31, -80, 25, -83, 30, -90, 29, -97, 27, -97, 21, -90, 21, -87, 16, -83, 14, -80, 9, -85, 11, -95, 16, -105, 20, -112, 28, -117, 33, -124, 41, -124, 48, -134, 57, -150, 60, -163, 55, -165, 61], [-80, 9, -72, 12, -62, 10, -51, 4, -35, -6, -39, -15, -48, -27, -58, -38, -66, -46, -69, -54, -74, -50, -72, -35, -70, -18, -81, -5, -77, 3], [-55, 82, -20, 81, -22, 70, -42, 60, -53, 66, -68, 76],
    [-9, 43, -9, 37, 3, 42, 12, 44, 16, 38, 20, 40, 24, 36, 28, 41, 36, 36, 34, 30, 43, 13, 58, 20, 57, 25, 48, 30, 62, 25, 72, 20, 77, 8, 80, 15, 90, 22, 98, 10, 104, 1, 101, 13, 109, 12, 108, 21, 121, 28, 122, 38, 127, 35, 130, 43, 141, 52, 156, 51, 163, 60, 179, 66, 178, 70, 140, 73, 105, 78, 70, 73, 44, 67, 30, 70, 15, 69, 5, 61, 11, 56, 0, 50, -4, 48, -1, 44], [-6, 35, 10, 37, 20, 31, 32, 31, 43, 12, 51, 12, 40, -4, 40, -15, 33, -26, 20, -35, 12, -17, 9, 4, -8, 4, -17, 14, -16, 22], [-5, 50, 1, 52, -2, 57, -5, 58, -4, 54], [131, 32, 140, 35, 142, 41, 145, 44, 140, 41, 136, 35], [-74, 20, -85, 22, -78, 21], [-24, 64, -14, 65, -18, 66]];
  g.fillStyle = '#6f7478'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); const f0 = 38.9 * PI / 180, l0 = -77 * PI / 180, proj = (lo, la) => { const f = la * PI / 180, l = lo * PI / 180 - l0, k = Math.sqrt(2 / Math.max(0.05, 1 + sin(f0) * sin(f) + cos(f0) * cos(f) * cos(l))); return [k * cos(f) * sin(l) * 122, -k * (cos(f0) * sin(f) - sin(f0) * cos(f) * cos(l)) * 122]; };
  g.strokeStyle = 'rgba(210,214,214,.35)'; g.lineWidth = 1.5; for (let a = 0; a < 12; a++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a * PI / 6) * 256, sin(a * PI / 6) * 256); g.stroke(); } for (const r of [64, 128, 192, 244]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.fillStyle = '#c3c2bb'; for (const p of LAND) { g.beginPath(); for (let i = 0; i < p.length; i += 2) { const a = [p[i], p[i + 1]], b = [p[(i + 2) % p.length], p[(i + 3) % p.length]]; for (let k = 0; k < 4; k++) g.lineTo(...proj(a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4)); } g.fill(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // L'Enfant's plan of 1791 on Freedom Plaza: his avenues in white marble over the grid in dark granite, the two houses, the river's bank (the plan is in the public domain; simplified)
  g.save(); g.translate(0, 512); g.beginPath(); g.rect(0, 0, 1024, 256); g.clip(); g.fillStyle = '#57595a'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#b9b6ae'; g.lineWidth = 3; for (let x = 20; x < 1024; x += 34) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 12; y < 256; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.fillStyle = '#5c7044'; g.fillRect(250, 128, 440, 34); g.fillRect(228, 62, 60, 80); g.fillStyle = '#7d8a90'; g.beginPath(); g.moveTo(0, 150); g.quadraticCurveTo(120, 170, 200, 256); g.lineTo(0, 256); g.fill();
  g.strokeStyle = '#efece4'; g.lineWidth = 8; for (const [a, b, c, d] of [[258, 84, 724, 144], [258, 84, 40, 20], [258, 84, 470, -40], [724, 144, 1040, 30], [724, 144, 1040, 236], [724, 144, 560, -30], [724, 144, 900, 280], [724, 144, 560, 280], [258, 84, 90, 256], [0, 60, 1024, 150], [724, 144, 724, -10], [258, 84, 258, -10], [430, 256, 700, -10], [880, 0, 1024, 120]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  g.fillStyle = '#efece4'; for (const [x, y, r] of [[258, 84, 16], [724, 144, 20], [470, 60, 10], [560, 116, 9], [860, 90, 10], [130, 48, 10], [640, 40, 9], [900, 200, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#8c4a3a'; g.fillRect(250, 78, 16, 12); g.fillRect(714, 136, 20, 16); g.restore();
  // a floor of big squares in two greys (the Capitol's east plaza)
  g.fillStyle = '#8d8a8c'; g.fillRect(512, 0, 512, 512); g.fillStyle = '#a19b99'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.fillRect(512 + x * 64 + 6, y * 64 + 6, 52, 52); g.strokeStyle = '#77696a'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.strokeRect(512 + i * 64, 0, 64, 512); g.strokeRect(512, i * 64, 512, 64); }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; map.userData.shared = true;
  _inlay = new THREE.MeshStandardMaterial({ name: 'dc inlay', map, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetUnits: -5 }); _inlay.userData.shared = true; return _inlay;
}
/** A ring laid flat over the paving with a part of that picture on it: uv(x, z) -> pixels. */
function lay(out, ring, uv, y = Y + 0.012) { const v = out.p.length / 3; for (const [x, z] of ring) { out.p.push(x, y, z); const [a, b] = uv(x, z); out.u.push(a / 1024, b / 1024); out.n.push(0, 1, 0); } for (let i = 1; i + 1 < ring.length; i++) out.i.push(v, v + i, v + i + 1); }

function paving(S) {
  if (S.dry) return;
  const o = { p: [], n: [], u: [], i: [] };
  { const [x, z, r] = [122.2, -136.2, 3.38]; lay(o, Array.from({ length: 48 }, (_, i) => [x + cos(-i / 48 * 2 * PI) * r, z + sin(-i / 48 * 2 * PI) * r]), (a, b) => [256 + (a - x) / r * 252, 256 + (b - z) / r * 252]); }
  lay(o, [[-22.4, -172.6], [-3.4, -172.6], [-3.4, -177.2], [-22.4, -177.2]], (a, b) => [(a + 22.4) / 19 * 1022 + 1, 513 + (b + 177.2) / 4.6 * 254]);
  if (!S.lite) for (let x = 377; x < 397; x += 4) for (let z = -66; z < -14; z += 4) { const w = (a, b) => a < 383.2 || (a - 395.6) ** 2 / 190 + (Math.abs(b + 40) - 18.6) ** 2 / 113 > 1; if ([0, 4].every((a) => [0, 4].every((b) => w(x + a, z + b)))) lay(o, [[x, z + 4], [x + 4, z + 4], [x + 4, z], [x, z]], (a, b) => [512 + (a - x) / 4 * 256, (b - z) / 4 * 256]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i);
  const m = new THREE.Mesh(g, inlay()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'dc inlay'; S.c.scene.add(m);
}

/** A horse of the carousel on its pole, prancing toward -x. */
function horse(m, c, x, y, z, ry) {
  m.at(x, z, ry, () => {
    tube(m, c, [[0.13, 0.02, 0], [0.05, 0.03, 0], [-0.08, 0.03, 0], [-0.12, 0.06, 0]], [0.04, 0.06, 0.055, 0.045], 6); tube(m, c, [[-0.1, 0.05, 0], [-0.17, 0.16, 0], [-0.22, 0.17, 0]], [0.045, 0.03, 0.012], 5); tube(m, 0xf0e8d0, [[0.13, 0.05, 0], [0.18, 0.0, 0]], [0.02, 0.006], 4); m.box([0xb03030, 0x2a5a9a, 0xd8a830][Math.abs(Math.round(x * 7 + z * 11)) % 3], 0.09, 0.02, 0.13, 0.01, 0.075, 0);
    for (const s of [-1, 1]) { tube(m, c, [[0.1, 0, s * 0.03], [0.15, -0.09, s * 0.03], [0.12, -0.17, s * 0.03]], [0.022, 0.014, 0.011], 4); tube(m, c, [[-0.1, 0, s * 0.03], [-0.17, -0.04, s * 0.03], [-0.14, -0.12, s * 0.03]], [0.02, 0.013, 0.01], 4); } tube(m, GOLD, [[0, -0.28, 0], [0, 0.62, 0]], 0.008, 4);
  }, y);
}
function carousel(S) {
  const { put, run, c } = S, x = 94.2, z = -24.4;
  if (S.dry) S.put('smithsonian_carousel', '', x, z, [3.1, 3.1, 2], null); if (S.dry || S.shut(x, z, 2) || S.lite) return;
  const make = (m) => {
    m.cyl(0x8a5a3a, 1.42, 1.42, 0.1, 28, 0, 0.06, 0).cyl(0xd8cba8, 0.26, 0.3, 1.0, 14, 0, 0.16, 0); const H = [0xf2ead8, 0x3a3430, 0x9a5a34, 0x6fa8b8, 0xd8c8a0, 0xc06a4a];
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = i % 3 === 0 ? 1.22 : i % 3 === 1 ? 0.92 : 0.62; horse(m, H[i % 6], cos(a) * r, 0.46 + (i % 2) * 0.07, sin(a) * r, -a - PI / 2 + PI); }
    // the canopy: twelve sails of yellow and turquoise, a cresting of red and white panels, a point
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832, P = (t, r, y) => [cos(t) * r, y, -sin(t) * r], k = i % 2 ? 0xf0c528 : 0x35b8b4; m.quad(k, P(a, 1.55, 1.2), P(b, 1.55, 1.2), P(b, 0.12, 1.82), P(a, 0.12, 1.82)).quad(0x9a8a70, P(b, 1.55, 1.19), P(a, 1.55, 1.19), P(a, 0.12, 1.3), P(b, 0.12, 1.3)); for (let q = 0; q < 2; q++) { const u = a + (b - a) * q / 2, v = a + (b - a) * (q + 1) / 2; m.quad(q ? 0xf0ece0 : 0xc84a38, P(u, 1.57, 1.0), P(v, 1.57, 1.0), P(v, 1.55, 1.2), P(u, 1.55, 1.2)).quad(0xe8dcc0, P(v, 1.55, 1.0), P(u, 1.55, 1.0), P(u, 1.53, 1.2), P(v, 1.53, 1.2)); } m.lathe(GOLD, [[0.015, 0.16], [0.015, 1.1]], 4, cos(a) * 1.4, sin(a) * 1.4); }
    m.lathe(0xb83028, [[0.14, 1.8], [0.06, 1.9], [0.09, 1.96], [0.001, 2.16]], 10);
  };
  const m = new Mason(2, false); make(m); const g = m.geometry(), { K, scene, buildings, grid } = c, b = new K.Building(x, z, 3, 3, 2.1, { skipWindows: true });
  b._skipBodyIM = true; b.maxHp = b.hp = 26; b.landmarkId = 'smithsonian_carousel'; b.landmarkName = 'The Carousel on the Mall'; b.pendingGLB = 'smithsonian_carousel (procedural)'; b.debrisTint = 0xd8b850; b.uproot = { label: 'THE CAROUSEL', power: 1.2 };
  b.group.matrixAutoUpdate = false; b.group.updateMatrix(); scene.add(b.group); buildings.push(b); grid.add(b);
  const q = new THREE.Mesh(g, material()); q.position.set(x, 0, z); q.castShadow = q.receiveShadow = true; q.name = 'dc carousel'; scene.add(q); b.customMesh = q; b._skipFar = true;
  c.animators.push({ update(dt) { if (!b.destroyed && q.parent === scene && b.hp === b.maxHp) q.rotation.y -= dt * 0.55; } });
  S.arc('carousel_fence', '', x, z, 2.05, 0.3, 6.0, 14, [0.06, 0.24], (w, l) => { w.box(IRON, l, 0.02, 0.02, 0, 0.21, 0).box(IRON, l, 0.02, 0.02, 0, 0.04, 0); for (let i = 0; i < 7; i++) w.box(IRON, 0.012, 0.24, 0.012, -l / 2 + l * (i + 0.5) / 7, 0, 0, 'tb'); }, { hp: 2, soft: true, tint: 0x33383a });
  put('carousel_booth', '', x - 2.9, z + 0.4, [0.7, 0.7, 0.7], (w) => { w.box(0xe2d3cf, 0.62, 0.16, 0.62).box(0x8a9a82, 0.6, 0.3, 0.6, 0, 0.16, 0); for (let i = 0; i < 4; i++) w.at(0, 0, i * PI / 2, () => w.pic('pane', [-0.2, 0.305], [0.2, 0.305], 0.19, 0.42)); w.hip(0x7d9c86, 0.72, 0.72, 0.46, 0.24, 0, 0, 0.06); }, { hp: 7, soft: true, lift: 'TICKET BOOTH', power: 0.7 }); void run;
}

/** A refreshment kiosk; a lunch wagon at the kerb, its awning out to +z. */
const kiosk = (m, roof = 0x5f8f8a) => { m.box(0xe6dfcf, 1.5, 0.5, 0.9); for (const s of [0, PI]) m.at(0, 0, s, () => { m.pic('shop', [-0.6, 0.455], [-0.05, 0.455], 0.17, 0.42).pic('shop', [0.05, 0.455], [0.6, 0.455], 0.17, 0.42).box(0x6a5a48, 1.4, 0.03, 0.12, 0, 0.15, 0.5); }); m.hip(roof, 1.6, 1.0, 0.5, 0.3, 0, 0, 0.14); m.box(roof, 0.3, 0.12, 0.3, 0, 0.74, 0).hip(roof, 0.36, 0.36, 0.86, 0.1); };
const wagon = (c, k) => (m) => {
  m.box(c, 1.14, 0.44, 0.44, -0.08, 0.1, 0).box(c, 0.24, 0.26, 0.42, 0.6, 0.1, 0).box(0xe8e6e0, 0.7, 0.05, 0.3, -0.12, 0.54, 0); m.quad(0x20262a, [0.72, 0.36, -0.19], [0.72, 0.36, 0.19], [0.52, 0.52, 0.19], [0.52, 0.52, -0.19]).quad(c, [0.5, 0.36, 0.21], [0.72, 0.36, 0.21], [0.5, 0.54, 0.21], null).quad(c, [0.72, 0.36, -0.21], [0.5, 0.36, -0.21], [0.5, 0.54, -0.21], null);
  m.pic('menu', [-0.6, 0.225], [-0.42, 0.225], 0.2, 0.48).pic(k % 2 ? 'shop' : 'storefront', [-0.36, 0.225], [0.32, 0.225], 0.28, 0.48); m.quad([0xc83a30, 0x2f6a4a, 0xe0a828, 0x2a5a8a][k % 4], [-0.4, 0.44, 0.5], [0.36, 0.44, 0.5], [0.36, 0.53, 0.225], [-0.4, 0.53, 0.225]).quad(0xd8d2c4, [0.36, 0.44, 0.5], [-0.4, 0.44, 0.5], [-0.4, 0.53, 0.225], [0.36, 0.53, 0.225]).box(STEEL, 0.74, 0.015, 0.1, -0.02, 0.26, 0.27);
  for (const x of [-0.42, 0.5]) for (const s of [-1, 1]) tube(m, 0x1c1e20, [[x, 0.09, s * 0.17], [x, 0.09, s * 0.23]], 0.09, 10);
};

// (where the food trucks and the coaches stand on the paving by the Mall: on a desktop they are fleet.js's own, dcStanding.js)
const FOOD_AT = [[32.2, -52.1, 0], [33.9, -52.1, 0], [35.6, -52.1, 0], [-0.5, -51.5, 0], [103, -52.9, 0], [119.6, -53.2, 0], [121.6, -53.2, 0], [123.6, -53.2, 0], [32.4, -17.7, PI], [34.2, -17.7, PI], [135, -46, PI / 2], [135, -39, PI / 2], [135, -36.6, PI / 2], [211.6, -35.4, -PI / 2], [-29.6, -45, -PI / 2], [-29.6, -42.8, -PI / 2]];
const COACH_AT = [[-327.24, -3.1, 2.216], [-320.85, -79.44, -2.125], [-59.07, -72.21, 1.699], [-61.42, -55.64, -1.012], [-27.86, -11.28, 0.015], [5.13, -11.77, 0.015], [79.86, -58.3, -3.124], [44.6, 5.54, 3.142], [74.6, 5.54, 3.142], [-68.89, 145.38, 1.161], [-82.27, 162.45, -1.935], [-354.85, -11.02, 2.82], [-362, -40.54, 0.785]];
const TRUCKS = ['food_halal', 'taco_truck', 'food_tea', 'food_empanada', 'ice_cream_van'], BUSES = ['coach_white', 'coach_blue', 'sightseeing_bus', 'coach_silver'];
/** The same as [vehicle, x, z, heading]: a row spread to the length a truck has beside the traffic. */
export const onTheKerb = () => {
  const out = COACH_AT.filter(([x]) => ![-27.86, 5.13, 79.86].includes(x)).map(([x, z, r], i) => [BUSES[i % 4], x, z, r + PI / 2]);
  let was = null; FOOD_AT.forEach(([x, z, r], i) => { const u = [Math.cos(r), -Math.sin(r)], near = was && was.r === r && Math.hypot(was.x0 - x, was.z0 - z) < 2.6 && Math.abs((x - was.x0) * u[0] + (z - was.z0) * u[1]) > 1; const d = near ? Math.sign((x - was.x0) * u[0] + (z - was.z0) * u[1]) * 2.75 : 0, X = near ? was.x + u[0] * d : x, Z = near ? was.z + u[1] * d : z; was = { x: X, z: Z, x0: x, z0: z, r }; out.push([TRUCKS[i % 5], X, Z, r - PI / 2]); });
  return out;
};

function onTheMall(S) {
  const { put } = S;
  carousel(S);
  for (const [i, [x, z, r]] of [[-5.4, -47.6, 0], [27.4, -23.6, 0], [103.6, -47.6, PI / 2], [152.4, -21.4, 0], [180.6, -23, PI / 2], [121.6, -50.4, 0]].entries()) { put('mall_kiosk_' + i, 'Refreshment kiosk', x, z, [1.5, 0.9, 1.0], (m) => kiosk(m), { ry: r, hp: 12, soft: true, lift: 'KIOSK', power: 0.9 }); if (!S.lite) for (let k = 0; k < 4; k++) S.prop(S.thing('table', THINGS.table), x + (r ? 1.6 : -1.4 + k * 0.95), z + (r ? -1.4 + k * 0.95 : 1.4), r + PI / 2); }
  const C = [0xd8482c, 0xf0f0ea, 0x2f7a5a, 0xe8b030, 0x3a6ea8, 0xb0407a, 0x6ab0a8, 0x3a3a40];
  if (S.dry || S.lite) for (const [i, [x, z, r]] of FOOD_AT.entries()) put('food_truck_' + i, 'Food truck', x, z, [1.4, 0.6, 0.6], wagon(C[(i * 3) % 8], i), { ry: r, hp: 7, soft: true, lift: 'FOOD TRUCK', power: 0.8, tint: C[(i * 3) % 8] });
  // the nation's Christmas tree on the Ellipse, a blue spruce in its round of fence and paving
  if (S.c.tree) S.c.tree(-110, -152.4, 0.62, 'pine');
}

function gardens(S) {
  const { put, run, arc, jets } = S;
  // ---- behind the Castle: the gate of red stone, the ring of granite, the little falls of the fountain garden ----
  for (const x of [66.4, 68.9, 71.1, 73.6]) put('renwick_gate', 'Renwick Gates', x, 4.3, [0.44, 0.44, 0.98], (m) => { m.box('brown', 0.44, 0.1, 0.44).box('brown', 0.34, 0.6, 0.34, 0, 0.1, 0).box('brown', 0.44, 0.07, 0.44, 0, 0.7, 0).hip('brown', 0.4, 0.4, 0.77, 0.18); }, { hp: 9, tint: 0x7a5040 });
  for (const [a, b] of [[66.6, 68.7], [69.1, 70.9], [71.3, 73.4]]) run('renwick_gate', 'Renwick Gates', [a, 4.3], [b, 4.3], [0.06, 0.66], (m, l) => { for (const y of [0.05, 0.5]) m.box(IRON, l, 0.03, 0.03, 0, y, 0); for (let i = 0; i < 12; i++) { const X = -l / 2 + l * (i + 0.5) / 12, h = 0.52 + 0.12 * sin((i + 0.5) / 12 * PI); m.box(IRON, 0.016, h, 0.016, X, 0.03, 0, 'tb').box(GOLD, 0.022, 0.04, 0.022, X, 0.03 + h, 0); } }, { hp: 3, tint: 0x33383a });
  for (const x of [59.9, 64.3]) put('moongate', 'Moongate Garden', x, -5, [0.22, 1.9, 1.9], (m) => { const R = 0.62, n = 20; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI - PI / 2, b = (i + 1) / n * 2 * PI - PI / 2, P = (t) => [s * 0.11, 0.78 + sin(t) * R, -s * cos(t) * R], q = (t) => { const c1 = cos(t), s1 = sin(t), k = 0.92 / Math.max(Math.abs(c1), Math.abs(s1)); return [s * 0.11, Math.max(0, 0.78 + s1 * k), -s * c1 * k]; }; m.quad('pink', P(a), q(a), q(b), P(b)).quad('pink', P(b), [0, P(b)[1], P(b)[2]], [0, P(a)[1], P(a)[2]], P(a)); } m.box('pink', 0.28, 0.08, 2.0, 0, 1.7, 0); for (const z of [-0.92, 0.92]) m.box('pink', 0.22, 1.7, 0.02, 0, 0, z); }, { hp: 12, lift: 'GRANITE MOON GATE', power: 0.8 });
  put('haupt_chadar', '', 78, -7, [1.7, 0.3, 0.6], (m) => m.box('pink', 1.8, 0.58, 0.24).box('pink', 1.9, 0.05, 0.32, 0, 0.58, 0), { hp: 12 }); jets.of(null, (j) => { j.fall([77.4, -6.86], [78.6, -6.86], 0.55, 0.06, -0.04); for (const [a, b] of [[77, -4.8], [79, -4.8], [77, -3], [79, -3]]) j.up(a, 0.06, b, 0.3, 0.04); });
  for (const [a, b, h] of [[109, -10, 0.9], [90, -16, 0.7]]) { const q = put('garden_fountain', 'Garden fountain', a, b, [1.4, 1.4, h], (m) => { basin(m, 'granite', 0.68, 0.14); dish(m, VERD, 0.36, 0.1, h * 0.62, 0, 0, 0.07); dish(m, VERD, 0.18, h * 0.6, h * 0.94, 0, 0, 0.035, 12); }, { hp: 11, lift: 'IRON FOUNTAIN', power: 0.7 }); if (q) jets.of(q, (j) => j.up(a, h * 0.92, b, 0.3, 0.04).spill(a, b, 0.18, h * 0.94, h * 0.62, 0.04, 8).spill(a, b, 0.36, h * 0.62, 0.1, 0.05, 10)); }
  // ---- the Gallery's sculpture garden: works in the round, of the game's own making, where works stand; the glass pavilion ----
  const RED = 0xb8342a, works = [
    ['STEEL TREE', 113.4, -64.4, [1.3, 1.3, 2.7], 1, (m) => { m.lathe(STEEL, [[0.16, 0], [0.09, 0.2], [0.075, 0.9]], 7); const grow = (p, d, l, r, n) => { const q = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; tube(m, STEEL, [p, q], [r, r * 0.66], 5); if (n) for (let i = 0; i < (n > 2 ? 4 : 2); i++) { const a = i * 2.4 + n * 1.3 + p[0] * 5, e = [d[0] * 0.55 + cos(a) * 0.62, d[1] * 0.5 + 0.42, d[2] * 0.55 + sin(a) * 0.62], k = Math.hypot(...e); grow(q, e.map((v) => v / k), l * 0.72, r * 0.66, n - 1); } }; grow([0, 0.85, 0], [0, 1, 0], 0.42, 0.075, 4); }],
    ['BLOCK PYRAMID', 131.4, -64.6, [1.6, 1.6, 1.0], 1.1, (m) => { for (let i = 0; i < 9; i++) m.box('white', 1.6 - i * 0.18, 0.11, 1.6 - i * 0.18, 0, i * 0.11, 0, 'b'); }],
    ['RED STABILE', 117.4, -63.6, [1.7, 1.1, 1.2], 1, (m) => { const P = [[-0.8, 0, 0.2], [0.7, 0, 0.42], [0.35, 0, -0.5], [-0.35, 0, -0.45]], T = [0, 1.05, 0], f = (a, b, c) => m.quad(RED, a, b, c, null).quad(RED, b, a, c, null); for (const [i, p] of P.entries()) f([p[0] - 0.1, 0, p[2]], [p[0] + 0.1, 0, p[2]], [T[0] + (i - 1.5) * 0.1, T[1], T[2]]); f([-0.3, 0.6, 0.02], [0.4, 0.55, 0.1], [0.75, 1.2, -0.1]); f([-0.1, 0.8, 0], [0.1, 0.7, 0], [-0.7, 1.1, 0.1]); }],
    ['STEEL CUBES', 122.4, -62.9, [0.9, 0.5, 1.2], 0.9, (m) => { for (const [a, b, c1, r] of [[0, 0.2, 0, 0.2], [0.22, 0.5, 0.05, 0.6], [-0.16, 0.72, 0, 1.1], [0.14, 0.98, -0.04, 0.3]]) m.at(a, c1, r, () => m.box(STEEL, 0.36, 0.24, 0.3, 0, b - 0.12, 0)); m.box('granite', 0.6, 0.08, 0.5); }],
    ['BRONZE STELE', 132.4, -78.6, [0.5, 0.3, 1.0], 0.7, (m) => m.box('granite', 0.5, 0.08, 0.36).box(0x6a5a44, 0.32, 0.9, 0.05, 0, 0.08, 0)], ['STONE ROCKS', 125.2, -84, [1.4, 0.7, 0.36], 0.8, (m) => { for (const [a, b, r, h] of [[-0.44, 0, 0.34, 0.3], [0.1, 0.1, 0.26, 0.2], [0.5, -0.06, 0.2, 0.34]]) m.lathe(0x26282a, [[r, 0], [r * 0.9, h * 0.8], [r * 0.5, h], [1e-6, h]], 5, a, b, { a0: a * 3, a1: a * 3 + 2 * PI }); }],
    ['GRANITE SEATS', 130, -83.6, [1.2, 1.2, 0.16], 0.8, (m) => { for (let i = 0; i < 6; i++) { const a = i * PI / 3; m.at(cos(a) * 0.5, sin(a) * 0.5, -a, () => m.box('pink', 0.2, 0.16, 0.3)); } }], ['YELLOW BEAMS', 127, -80, [1.5, 0.9, 1.3], 0.9, (m) => { for (const [a, b] of [[[-0.7, 0, 0.3], [0.5, 1.2, -0.1]], [[0.6, 0, 0.3], [-0.4, 1.1, 0]], [[0, 0, -0.4], [0.05, 1.3, 0.1]]]) tube(m, 0xe0a828, [a, b], 0.055, 4); }],
    ['BLUE HARE', 131.6, -68.6, [0.7, 0.7, 0.9], 0.7, (m) => { ball(m, 'granite', 0.3, 0, 0.18, 0, 8, 0.7); tube(m, BRONZE, [[-0.1, 0.36, 0], [0, 0.52, 0], [0.12, 0.66, 0], [0.16, 0.7, 0]], [0.08, 0.1, 0.07, 0.04], 7); for (const s of [-1, 1]) tube(m, BRONZE, [[0.12, 0.72, s * 0.02], [0.04, 0.95, s * 0.05]], [0.025, 0.012], 4); }]];
  for (const [name, x, z, size, power, make] of works) put('sculpture_garden_work', 'National Gallery of Art Sculpture Garden', x, z, size, make, { hp: 12, lift: name, power });
  put('pavilion_cafe', 'Pavilion Cafe', 112.3, -73.2, [2.6, 7.6, 1.1], (m) => { m.box('concrete', 2.7, 0.06, 7.7); m.strip('dark', [-1.1, 3.6], [1.1, 3.6], 0.06, 0.8).strip('dark', [1.1, 3.6], [1.1, -3.6], 0.06, 0.8).strip('dark', [1.1, -3.6], [-1.1, -3.6], 0.06, 0.8).strip('dark', [-1.1, -3.6], [-1.1, 3.6], 0.06, 0.8); m.box(0x54706a, 2.9, 0.12, 7.9, 0, 0.82, 0).box(0x7d9c92, 1.5, 0.16, 6.6, 0, 0.94, 0); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) tube(m, 0x54706a, [[s * 1.36, 0.06, -3.6 + i * 0.9], [s * 1.36, 0.6, -3.6 + i * 0.9], [s * 1.0, 0.84, -3.6 + i * 0.9]], 0.025, 4); }, { hp: 34, as: 'pavilion_caf', tint: 0x6a8a82, H: 1.1 });
  jets.of(null, (j) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; j.arc([122.35 + cos(a) * 3.8, 0.06, -73 + sin(a) * 3.8], [122.35 + cos(a) * 1.3, 0.06, -73 + sin(a) * 1.3], 0.9, 0.07); } j.up(122.35, 0.06, -73, 1.2, 0.1); });
  for (const [i, [x, z]] of [[206.4, -77], [208.6, -74.4], [211.2, -76.4], [207.2, -71.4], [211, -71.6], [209.2, -79.4], [211.2, -79.6]].entries()) put('fourth_street_pyramid', 'National Gallery of Art plaza', x, z, [1.2, 1.2, 0.8], (m) => { const h = 0.5 + (i % 3) * 0.16; for (let k = 0; k < 3; k++) { const a = k * 2.0944 + i, b = a + 2.0944, r = 0.62, A = [cos(a) * r, 0.02, -sin(a) * r], B = [cos(b) * r, 0.02, -sin(b) * r]; m.quad(k ? 0x8fb0bc : 0xb8d0d8, A, B, [0.05, h, 0], null); tube(m, STEEL, [A, [0.05, h, 0]], 0.014, 4); } }, { hp: 4, soft: true, tint: 0xa8c4d0, lift: 'GLASS PYRAMID', power: 0.6 }); jets.of(null, (j) => { for (let i = 0; i < 9; i++) j.up(205.2 + i * 0.9, 0.06, -82.2, 0.42, 0.045); });
  // ---- the Hirshhorn's garden of stacked stone and still water, bronzes about it (of the game's own making) ----
  { const id = 'hirshhorn_sculpture_garden', nm = 'Hirshhorn Sculpture Garden', X0 = 111.9, X1 = 131.5, Z0 = -27.2, Z1 = -19.0, wall = (m, l, i) => { for (let k = 0; k < 4; k++) m.box(['concrete', 0x8f8a80, 0xa39e92, 0x86827a][(k + i) % 4], l + 0.01, 0.1, 0.22 + ((k * 7 + i) % 3) * 0.02, 0, k * 0.1, 0, k < 3 ? 'tb' : ''); }, o = { hp: 10, tint: 0x9a958a };
    for (const [a, b] of [[[X0, Z0], [119, Z0]], [[125, Z0], [X1, Z0]], [[X1, Z0], [X1, Z1]], [[X1, Z1], [125, Z1]], [[119, Z1], [X0, Z1]], [[X0, Z1], [X0, Z0]]]) run(id, nm, a, b, [0.3, 0.42], wall, o, 2.2); for (const [a, b] of [[[114.4, -24.6], [114.4, -19.8]], [[129.8, -25], [129.8, -20.4]], [[126.4, -19.6], [129.4, -19.6]]]) run(id, nm, a, b, [0.3, 0.42], wall, o, 2.2);
    const B = [(m) => { tube(m, BRONZE, [[-0.5, 0.2, 0], [-0.2, 0.32, 0.05], [0.1, 0.2, 0], [0.5, 0.26, 0]], [0.12, 0.16, 0.1, 0.14], 8); }, (m) => { ball(m, BRONZE, 0.2, 0, 0.62, 0, 10, 1.3); tube(m, BRONZE, [[0, 0.1, 0], [0, 0.4, 0]], 0.05, 6); }, (m) => { for (let i = 0; i < 3; i++) m.at(0, 0, i * 0.7, () => m.box(BRONZE, 0.44 - i * 0.1, 0.2, 0.2, 0, 0.1 + i * 0.2, 0)); }, (m) => { tube(m, BRONZE, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * PI; return [cos(a) * 0.26, 0.44 + sin(a) * 0.28, 0]; }), 0.07, 7); }];
    for (const [i, [x, z]] of [[113, -25.8], [113, -22.4], [113, -20], [116.6, -25.6], [117, -20], [127.6, -25.6], [130.6, -25.8], [130.6, -23.2], [130.6, -20.4], [127.8, -21.8], [116.4, -22.6], [124, -20]].entries()) put(id, nm, x, z, [0.9, 0.6, 0.9], (m) => { m.box('concrete', 0.6 + (i % 4 === 0 ? 0.5 : 0), 0.12, 0.5); B[i % 4](m); }, { ry: i * 0.9, hp: 9, lift: 'BRONZE', power: 0.7, tint: 0x5a4a38 });
  }
}

function capitolHill(S) {
  const { put, run, jets } = S;
  // ---- the two skylights over the visitors' hall and the plaza's fountains ----
  for (const z of [-45.1, -35.5]) put('capitol_skylight', 'Capitol Visitor Center skylight', 382.5, z, [5.4, 3.4, 0.24], (m) => { m.box('granite', 5.6, 0.12, 0.24, 0, 0, 1.68).box('granite', 5.6, 0.12, 0.24, 0, 0, -1.68).box('granite', 0.24, 0.12, 3.2, 2.7, 0, 0).box('granite', 0.24, 0.12, 3.2, -2.7, 0, 0); m.box(0x20313a, 5.16, 0.12, 3.12, 0, 0, 0, 'nesw'); for (let i = 0; i <= 8; i++) m.box(STEEL, 0.03, 0.14, 3.12, -2.58 + i * 0.645, 0, 0, 'b'); for (let i = 0; i <= 4; i++) m.box(STEEL, 5.16, 0.135, 0.03, 0, 0, -1.56 + i * 0.78, 'b'); }, { hp: 9, soft: true, tint: 0x6a8a98, phone: 1 });
  for (const z of [-44.6, -35.6]) { const b = put('capitol_plaza_fountain', 'Capitol east plaza', 391.8, z, [2.4, 2.4, 0.16], (m) => { m.box('granite', 2.4, 0.16, 0.2, 0, 0, 1.1).box('granite', 2.4, 0.16, 0.2, 0, 0, -1.1).box('granite', 0.2, 0.16, 2.0, 1.1, 0, 0).box('granite', 0.2, 0.16, 2.0, -1.1, 0, 0).box(WATER, 2.0, 0.1, 2.0, 0, 0, 0, 'nesw'); }, { hp: 16 }); jets.of(b, (j) => { for (const a of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) j.up(391.8 + a, 0.1, z + c, 0.7, 0.07); }); }
  // Olmsted's bronze lanterns and seats at the head of the walk to the plaza
  for (const [a, b] of [[398.4, -46.8], [398.4, -32.6], [404, -51.6], [404, -28], [340.4, -50.6], [340.4, -29.6]]) put('capitol_lamp', 'Capitol lamp', a, b, [0.5, 0.5, 1.25], (m) => { m.box('sand', 0.5, 0.42, 0.5).box('granite', 0.56, 0.05, 0.56, 0, 0.42, 0); m.lathe(BRONZE, [[0.12, 0.47], [0.05, 0.56], [0.04, 0.8], [0.09, 0.84]], 8).lathe(0xf2ead0, [[0.08, 0.84], [0.11, 1.02], [0.09, 1.08]], 8).lathe(BRONZE, [[0.13, 1.08], [0.04, 1.17], [0.001, 1.25]], 8); }, { hp: 9, lift: 'BRONZE LANTERN', power: 0.6 });
  // ---- the terrace fountain over the Senate's garage and the long pool below it; the House's two basins; the Court's; Neptune's ----
  jets.of(null, (j) => {
    j.up(362.9, 0.06, -124.2, 1.7, 0.16); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; j.arc([362.9 + cos(a) * 1.9, 0.06, -124.2 + sin(a) * 1.9], [362.9 + cos(a) * 0.8, 0.06, -124.2 + sin(a) * 0.8], 0.6, 0.07); }
    for (let i = 0; i < 9; i++) j.up(360 + i * 0.7, 0.06, -131.5, 0.6, 0.06); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) j.arc([362.85 + s * 2, 0.06, -144.6 + i * 1.6], [362.85 + s * 0.5, 0.06, -144.6 + i * 1.6], 0.5, 0.05);
    for (const x of [349, 377]) { j.up(x, 0.06, 54, 1.0, 0.1); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; j.arc([x + cos(a) * 1.05, 0.06, 54 + sin(a) * 1.05], [x + cos(a) * 0.4, 0.06, 54 + sin(a) * 0.4], 0.3, 0.05); } }
    for (const z of [-63.2, -53]) j.up(427.6, 0.06, z, 0.6, 0.07);
  });
  { const x = 422.1, z = -15.2, b = put('court_of_neptune', 'Court of Neptune Fountain', x, z, [2.2, 6.4, 0.8], (m) => { m.lathe('granite', [[2.9, 0], [2.86, 0.12], [2.94, 0.14], [2.94, 0.2], [2.72, 0.2], [2.7, 0.1]], 20, 0.9, 0, { a0: PI / 2, a1: PI * 1.5 }); m.quad(WATER, [0.9, 0.14, 2.7], [0.9, 0.14, -2.7], [-1.0, 0.14, -1.9], [-1.0, 0.14, 1.9]).quad(WATER, [-1.0, 0.14, 1.9], [-1.0, 0.14, -1.9], [-1.7, 0.14, -0.6], [-1.7, 0.14, 0.6]); 
      // (rough rock tumbling out of the three niches, turtles and frogs of bronze on it; the god and his court are not here)
      const rock = (r, a, b, y, h, t) => m.lathe([0x8b867a, 0x9a9488, 0x79746a][Math.abs(t * 7 | 0) % 3], [[r, y], [r * 0.86, y + h * 0.55], [r * 0.45, y + h], [1e-3, y + h * 1.02]], 5, a, b, { a0: t, a1: t + 2 * PI });
      for (const [i, s] of [-1.2, 0, 1.2].entries()) for (let k = 0; k < 7; k++) { const t = i * 2.1 + k * 1.7; rock(0.17 + 0.05 * sin(t * 3), 0.62 - (k % 3) * 0.3 + 0.05 * sin(t), s + (k - 3) * 0.13, 0.06, 0.42 - (k % 3) * 0.12 + 0.06 * sin(t * 5), t); }
      for (const [a, b] of [[-0.5, -1.7], [-0.9, -0.8], [-0.9, 0.8], [-0.5, 1.7]]) { rock(0.16, a, b, 0.05, 0.14, a + b); ball(m, VERD, 0.1, a, 0.22, b, 8, 0.6); ball(m, VERD, 0.045, a - 0.11, 0.24, b, 6); } }, { hp: 34 }); if (b) jets.of(b, (j) => { for (const s of [-1.6, -0.8, 0.8, 1.6]) j.arc([x + 0.4, 0.4, z + s], [x - 0.9, 0.16, z + s * 0.5], 0.3, 0.06); }); }
  // ---- before the station: Columbus's fountain, the two round ones, the balustrade between them, the bell, the three flags ----
  { const id = 'columbus_fountain', nm = 'Columbus Fountain', x = 405.5, z = -186.3, b = put(id, nm, x, z, [4.4, 3.4, 3.35], (m) => {
      m.box('marble', 1.9, 0.14, 1.5, 0, 0, -0.6).box('marble', 1.5, 0.62, 1.0, 0, 0.14, -0.6).box('marble', 1.62, 0.08, 1.12, 0, 0.76, -0.6).box('marble', 0.84, 0.4, 0.84, 0, 0.84, -0.6).box('marble', 0.96, 0.07, 0.96, 0, 1.24, -0.6).box('marble', 0.56, 1.3, 0.56, 0, 1.31, -0.6, 'tb').box('marble', 0.7, 0.1, 0.7, 0, 2.61, -0.6); ball(m, 'marble', 0.26, 0, 2.98, -0.6, 16);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; m.at(cos(a) * 0.27, -0.6 + sin(a) * 0.27, -a, () => { tube(m, 'marble', [[0, 2.71, 0], [0.03, 2.84, 0], [0.06, 2.93, 0]], [0.05, 0.06, 0.02], 5); for (const s of [-1, 1]) m.quad('marble', [0, 2.74, 0], [0.02, 2.86, s * 0.2], [0, 3.0, s * 0.26], null).quad('marble', [0.02, 2.86, s * 0.2], [0, 2.74, 0], [0, 3.0, s * 0.26], null); }); }
      // the prow of a ship over the basin, he stands above it; the old world and the new sit to either side
      m.box('marble', 0.42, 0.36, 0.5, 0, 0.84, 0.0); tube(m, 'marble', [[0, 0.42, -0.1], [0, 0.44, 0.4], [0, 0.62, 0.8]], [0.3, 0.24, 0.02], 8); m.lathe('marble', [[2.05, 0], [2.0, 0.14], [2.1, 0.17], [2.1, 0.22], [1.9, 0.22], [1.88, 0.1]], 22, 0, 0, { a0: PI, a1: 2 * PI }); m.lathe(WATER, [[1.9, 0.15], [0.001, 0.15]].reverse(), 22, 0, 0, { a0: PI, a1: 2 * PI });
      dish(m, 'marble', 0.7, 0.14, 0.4, 0, 0.7, 0.16); figure(m, 'columbus', 'marble', 0.55, 0, 1.2, 0.02); for (const s of [-1, 1]) figure(m, 'robed_man', 'marble', 0.42, s * 0.5, 0.84, -0.5, s * PI / 2);
    }, { hp: 60, lift: 'COLUMBUS FOUNTAIN', power: 1.3, H: 3.3, phone: 1, ry: 0.22 });
    if (b) jets.of(b, (j) => { const f = (a, y, c) => [x + a * cos(0.22) + c * sin(0.22), y, z - a * sin(0.22) + c * cos(0.22)]; for (const a of [-1.2, -0.7, 0.7, 1.2]) j.arc(f(a, 0.5, -0.1), f(a * 1.05, 0.16, 0.8), 0.2, 0.06); const [p, , q] = f(0, 0, 0.7); j.spill(p, q, 0.7, 0.4, 0.16, 0.06, 14); });
    for (const s of [-1, 1]) put('columbus_lion_' + (s < 0 ? 'west' : 'east'), nm, x + s * 3.1 * cos(0.22), z - s * 3.1 * sin(0.22) - 0.2, [1.3, 0.6, 0.86], (m) => { m.box('marble', 1.2, 0.3, 0.56).box('marble', 1.26, 0.05, 0.62, 0, 0.3, 0); m.at(0, 0, 0, () => lion(m, 'marble', 1), 0.35); }, { ry: -PI / 2 + 0.22, hp: 18, lift: 'MARBLE LION', power: 0.9 });
    for (const [a, c] of [[397.6, -193.4], [417.2, -188.4]]) { const q = put('columbus_circle_fountain', 'Columbus Circle', a, c, [2.4, 2.4, 0.9], (m) => { m.cyl('marble', 1.4, 1.4, 0.05, 26, 0, 0, 0); basin(m, 'marble', 1.12, 0.2, 0, 0.05); dish(m, 'marble', 0.52, 0.12, 0.84, 0, 0, 0.12); }, { hp: 22, lift: 'MARBLE FOUNTAIN', power: 1, phone: 1 }); if (q) jets.of(q, (j) => j.up(a, 0.82, c, 0.5, 0.06).spill(a, c, 0.52, 0.84, 0.2, 0.06, 12)); }
    for (const P of [[[398.6, -192.2], [399.6, -189.6], [401.4, -187.9], [403, -187]], [[408.4, -185.9], [410.6, -185.8], [413, -186.3], [415.8, -187.8]]]) for (let i = 0; i + 1 < P.length; i++) run('columbus_balustrade', 'Columbus Circle', P[i], P[i + 1], [0.2, 0.3], (m, l) => { m.box('marble', l + 0.02, 0.06, 0.18).box('marble', l + 0.04, 0.05, 0.2, 0, 0.25, 0); for (let k = 0; k < Math.round(l / 0.14); k++) m.box('marble', 0.07, 0.19, 0.08, -l / 2 + 0.07 + k * 0.14, 0.06, 0, 'tb'); }, { hp: 7, phone: 1 }, 1.4);
    for (const [i, [a, c]] of [[402.8, -192.4], [407.4, -191.2], [412, -190]].entries()) flagpole(S, 'columbus_flag_' + i, 'Columbus Circle', a, c, 5.2, i === 1 ? 'flag' : i ? 'dcflag' : 'flag', { hp: 10, power: 0.8 });
    put('freedom_bell', 'Freedom Bell, American Legion', 406.6, -189.6, [1.2, 0.8, 1.1], (m) => { m.box('granite', 1.5, 0.08, 1.1); for (const s of [-1, 1]) { tube(m, 0x5a5e60, [[s * 0.62, 0.08, 0.3], [s * 0.5, 0.98, 0]], 0.04, 5); tube(m, 0x5a5e60, [[s * 0.62, 0.08, -0.3], [s * 0.5, 0.98, 0]], 0.04, 5); } m.box(0x4a3626, 1.2, 0.1, 0.14, 0, 0.94, 0).lathe(0x7a6234, [[0.42, 0.24], [0.4, 0.28], [0.29, 0.44], [0.24, 0.7], [0.2, 0.82], [0.1, 0.92], [0.001, 0.94]], 18); m.lathe(0x3a2e1c, [[0.4, 0.26], [0.2, 0.7], [0.001, 0.8]].reverse(), 14); }, { hp: 12, lift: 'THE FREEDOM BELL', power: 0.9 }); }
}

function southWest(S) {
  const { put, run, jets } = S;
  jets.of(null, (j) => { for (const [a, b, h] of [[182.6, 199.6, 0.7], [186.6, 203.4, 0.9], [183, 205, 0.6], [186.4, 199.4, 0.6]]) j.up(a, 0.06, b, h, 0.08); });
  // ---- East Potomac: the tennis club's white dome, the pins on the greens ----
  put('east_potomac_tennis_dome', 'East Potomac Tennis Center', -25.3, 193.1, [14, 7.6, 2.3], (m) => { const n = 9, L = 13, W = 7.2, P = (i, x) => { const a = PI * i / n, e = Math.max(0, 1 - ((Math.abs(x) / (L / 2)) ** 6)) ** 0.5; return [x, sin(a) * 2.2 * e, cos(a) * W / 2 * (0.4 + 0.6 * e)]; }; for (let k = 0; k < 10; k++) for (let i = 0; i < n; i++) { const a = -L / 2 + L * k / 10, b = a + L / 10; m.quad(k % 2 ? 0xe9ebe8 : 0xdfe2e0, P(i, a), P(i, b), P(i + 1, b), P(i + 1, a)); } m.box(0x9aa09c, 0.9, 0.5, 0.8, L / 2 + 0.2, 0, 0); }, { ry: 0.12, hp: 20, soft: true, tint: 0xe4e6e2, phone: 1 });
  for (const [x, z] of [[12, 232], [28, 252], [-4, 262], [44, 268], [-30, 262], [6, 246], [58, 274], [-8, 238], [22, 268]]) S.prop(S.thing('pin', (m) => { m.lathe(0xf0f0e8, [[0.012, 0], [0.01, 0.48]], 4).quad(0xc8302c, [0, 0.36, 0], [0.18, 0.41, 0], [0, 0.47, 0], null).quad(0xc8302c, [0.18, 0.41, 0], [0, 0.36, 0], [0, 0.47, 0], null); }), x, z, x);
  // ---- Freedom Plaza's round fountain, the oval at the Reagan Building ----
  jets.of(null, (j) => { for (let i = 0; i < 5; i++) j.up(-27.6 + (i % 3) * 0.7, 0.06, -176.4 + Math.floor(i / 3) * 1.8 + (i % 2) * 0.6, 0.6, 0.06); });
  for (const [a, b] of [[-28, -131]]) { const q = put('oscar_straus_fountain', 'Oscar Straus Memorial Fountain', a, b, [2.6, 2.6, 0.24], (m) => basin(m, 'granite', 1.3, 0.22), { hp: 20, lift: 'FOUNTAIN' }); if (q) jets.of(q, (j) => { j.up(a, 0.14, b, 0.9, 0.09); for (let i = 0; i < 8; i++) { const t = i * PI / 4; j.arc([a + cos(t) * 1.1, 0.16, b + sin(t) * 1.1], [a + cos(t) * 0.3, 0.16, b + sin(t) * 0.3], 0.3, 0.05); } }); } void run;
}

/** The Metro's ways down: a slot between granite parapets, the glass vault over it, the brown pylon with its bands. */
function metro(S) {
  const { put, c } = S, at = c.J.metro || []; let n = 0;
  for (const [X, Z, name, ry] of at) {
    if (S.shut(X, Z, 2)) continue; n++;
    put('metro_entrance_' + n, name + ' Metro station', X, Z, [3.2, 1.3, 0.95], (m) => {
      m.box(0x0e1012, 2.9, 0.056, 0.92, 0, 0, 0, 'nesw'); for (const s of [-1, 1]) m.box('granite', 3.1, 0.24, 0.12, 0, 0, s * 0.54).box(STEEL, 3.1, 0.03, 0.05, 0, 0.27, s * 0.54); m.box('granite', 0.12, 0.24, 1.2, -1.5, 0, 0);
      for (const z of [-0.23, 0, 0.23]) for (let i = 0; i < 9; i++) m.box(0x3c4042, 0.12, 0.012, 0.18, 1.2 - i * 0.28, 0.058, z, 'b'); // (the treads, seen from above)
      const A = (i) => { const a = PI * i / 6; return [cos(a) * 0.66, 0.26 + sin(a) * 0.66]; }; for (let k = 0; k < 5; k++) { const x = -1.35 + k * 0.62; tube(m, 0x5c6468, Array.from({ length: 7 }, (_, i) => [x, A(i)[1], A(i)[0]]), 0.022, 4); } for (let i = 0; i < 6; i++) { const [a, b] = [A(i), A(i + 1)]; if (i > 1 && i < 4) m.quad(0xa9c0c8, [-1.35, a[1], a[0]], [1.13, a[1], a[0]], [1.13, b[1], b[0]], [-1.35, b[1], b[0]]).quad(0x7f959c, [1.13, a[1] - 0.012, a[0]], [-1.35, a[1] - 0.012, a[0]], [-1.35, b[1] - 0.012, b[0]], [1.13, b[1] - 0.012, b[0]]); }
    }, { ry, hp: 14, tint: 0x9a9a96, H: 1, phone: 1 });
    const px = X + cos(ry) * 2.05 + sin(ry) * 0.5, pz = Z - sin(ry) * 2.05 + cos(ry) * 0.5;
    if (c.K.hasProp('dc_metro_pylon')) { const p = c.K.cloneProp('dc_metro_pylon', 0.95); p.position.set(px, 0, pz); p.rotation.y = ry; p.userData.instance = true; p.userData.instanceTile = Infinity; c.scene.add(p); }
    else S.prop(S.thing('pylon', (m) => m.box(0x4a3428, 0.16, 0.95, 0.16).box(0xf0f0ec, 0.17, 0.16, 0.17, 0, 0.74, 0, 'tb')), px, pz, ry);
  }
}

// ---- the coaches at the kerb where the visitors get down, and the geese of the ponds ----
const COACH = [[0xe9e9e4, 0x8c2430], [0x1f3f66, 0xc9ccd0], [0xf0efe9, 0x2f6d5a], [0xb9c0c4, 0x22303c], [0xe8e4d8, 0xc8742a]];
/** A touring coach, 12.5 m long, its front to +x; open: the double-decker of the sightseeing rounds, its top without a roof. */
function coach(m, [body, line], open) {
  const L = 2.5, W = 0.51, y = 0.08, H = open ? 0.6 : 0.64; m.box(body, L, 0.2, W, 0, y, 0, 'tb').box(0x1a2024, L * 0.985, 0.2, W * 0.985, 0, y + 0.2, 0, 'tb').box(body, L, H - 0.4, W, 0, y + 0.4, 0, 'b'); m.box(line, L * 0.8, 0.05, W + 0.008, -0.12, y + 0.11, 0, 'ewtb');
  for (let i = 0; i < 6; i++) m.box(body, 0.03, 0.2, W + 0.004, -L / 2 + 0.05 + i * L / 5.4, y + 0.2, 0, 'tb'); m.box(0x20282d, 0.012, 0.3, W * 0.88, L / 2 + 0.002, y + 0.14, 0, 'tbw');
  for (const s of [-1, 1]) { for (const x of [0.78, -0.66, -0.88]) m.at(x, s * (W / 2 - 0.05), 0, () => { const n = m.far ? 6 : 12, r = 0.1; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, k = s * 0.055, A = [cos(a) * r, 0.1 + sin(a) * r, k], B = [cos(b) * r, 0.1 + sin(b) * r, k], O = [0, 0.1, k]; if (s > 0) m.quad(0x17191b, O, A, B, null); else m.quad(0x17191b, O, B, A, null); } }); m.box(0xf2ecd8, 0.012, 0.05, 0.09, L / 2 + 0.006, y + 0.05, s * 0.17, 'tb').box(0x20262a, 0.05, 0.1, 0.03, L / 2 - 0.04, y + 0.36, s * (W / 2 + 0.05)); }
  if (open) { for (const s of [-1, 1]) m.box(body, L * 0.96, 0.14, 0.025, 0, y + H, s * (W / 2 - 0.02), 'b'); m.box(body, 0.025, 0.14, W, -L / 2 + 0.05, y + H, 0, 'b').box(0x3a474e, 0.02, 0.2, W * 0.94, L / 2 - 0.06, y + H, 0, 'b'); if (!m.far) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.box(0x2c5a86, 0.05, 0.13, 0.17, -L / 2 + 0.26 + i * 0.23, y + H, s * 0.12, 'b'); }
  else m.box(0xd8dad8, 0.5, 0.05, W * 0.6, -0.5, y + H, 0, 'b').box(0xd8dad8, 0.3, 0.04, W * 0.5, 0.55, y + H, 0, 'b');
}
function visitors(S) {
  if (S.dry || S.lite) COACH_AT.forEach(([x, z, ry], i) => { const o = i % 4 === 2; S.put('tour_bus_' + i, o ? 'Sightseeing bus' : 'Tour coach', x, z, [2.5, 0.55, o ? 0.86 : 0.76], (m) => coach(m, o ? [0xb3202a, 0xe8c24a] : COACH[i % 5], o), { ry, hp: 12, soft: true, lift: 'TOUR BUS', power: 0.9, tint: o ? 0xb3202a : COACH[i % 5][0] }); });
  if (S.dry || S.lite) return;
  // (Canada geese on the grass by the water, a dozen here and there, heads down or up; they lie flat with the lawn when it is trodden on)
  const goose = (m, up) => { m.lathe(0x6d6151, [[0.001, 0.03], [0.045, 0.05], [0.058, 0.085], [0.04, 0.12], [0.001, 0.135]], 7, 0, 0).quad(0x8d8069, [-0.05, 0.1, 0.025], [-0.05, 0.1, -0.025], [-0.13, 0.11, 0], null).quad(0xd9d2c2, [-0.05, 0.06, -0.025], [-0.05, 0.06, 0.025], [-0.12, 0.1, 0], null); tube(m, 0x191714, up ? [[0.035, 0.1, 0], [0.055, 0.17, 0], [0.06, 0.21, 0]] : [[0.035, 0.1, 0], [0.09, 0.09, 0], [0.115, 0.035, 0]], [0.018, 0.012, 0.011], 5); ball(m, 0x191714, 0.016, up ? 0.072 : 0.122, up ? 0.216 : 0.026, 0, 6); };
  let k = 7; const R = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (const [x, z, n, w] of [[-236, -48.6, 14, 2.2], [-196, -57, 9, 1.8], [-262, -20.2, 12, 2.6], [-282, 28, 11, 2.4], [-226, 74, 8, 1.6], [-132, 122.5, 9, 1.2], [-150, 170, 10, 2.4], [-352, 226, 9, 2], [277, -14.4, 7, 1.2]])
    for (let i = 0; i < n; i++) { const a = R() * 2 * PI, r = Math.sqrt(R()) * w, u = x + cos(a) * r * 1.5, v = z + sin(a) * r, t = R() * 6.3, s = 0.92 + R() * 0.2, up = R() < 0.4; if (S.shut(u, v, 0.2) || S.c.isWater?.(u, v)) continue; const g = cut((m) => m.at(u, v, t, () => goose(m, up)), false); S.trod.add(smooth(), g, u, v, 0.1 * s); }
}

// ---- the playground of Garfield Park: swings, a tower with its slides, a climbing dome, springers; the volleyball net on its sand ----
function playground(S) {
  const nm = 'Garfield Playground', o = (more) => ({ hp: 5, soft: true, tint: 0x4a7ab0, ...more }), POST = 0x2f5f8f, SEAT = 0x1d2022;
  const swings = (n, red) => (m) => { const L = n * 0.32, H = 0.5; tube(m, red ? 0xb8402c : POST, [[-L / 2, H, 0], [L / 2, H, 0]], 0.014, 6); for (const x of [-L / 2, L / 2]) for (const s of [-1, 1]) tube(m, red ? 0xb8402c : POST, [[x, H, 0], [x, 0, s * 0.2]], 0.014, 6);
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * 0.32, t = [0.06, -0.12, 0, 0.1][i % 4]; for (const s of [-0.045, 0.045]) if (!m.far) tube(m, 0x9a9da0, [[x + s, H, 0], [x + s, 0.12 + Math.abs(t) * 0.12, t]], 0.004, 3); m.box(SEAT, 0.1, 0.012, 0.05, x, 0.11 + Math.abs(t) * 0.12, t); } };
  const slide = (m, c, x, z, ry, h, l) => m.at(x, z, ry, () => { const P = [[0, h], [0.05, h * 0.97], [l * 0.75, 0.09], [l, 0.06]]; for (let i = 0; i < 3; i++) { const [a, p] = P[i], [b, q] = P[i + 1]; m.quad(c, [a, p, 0.05], [b, q, 0.05], [b, q, -0.05], [a, p, -0.05]).quad(c, [a, p - 0.02, -0.05], [b, q - 0.02, -0.05], [b, q - 0.02, 0.05], [a, p - 0.02, 0.05]); for (const s of [1, -1]) { const u = s * 0.055; m.quad(c, [a, p - 0.02, u], [b, q - 0.02, u], [b, q + 0.05, u], [a, p + 0.05, u]).quad(c, [b, q - 0.02, u], [a, p - 0.02, u], [a, p + 0.05, u], [b, q + 0.05, u]); } } });
  const deck = (m, x, z, h, roof) => { m.box(0x6a6f73, 0.3, 0.02, 0.3, x, h, z); for (const u of [-1, 1]) for (const v of [-1, 1]) m.box(POST, 0.02, roof ? h + 0.42 : h + 0.2, 0.02, x + u * 0.14, 0, z + v * 0.14, 'b'); for (const y of [0.09, 0.17]) for (const v of [-1, 1]) m.box(0xe0b030, 0.28, 0.012, 0.012, x, h + y, z + v * 0.14, 'ew'); if (roof) for (let k = 0; k < 4; k++) m.at(x, z, k * PI / 2, () => m.quad(roof, [-0.2, h + 0.4, 0.2], [0.2, h + 0.4, 0.2], [0, h + 0.56, 0], null).quad(roof, [0.2, h + 0.4, 0.2], [-0.2, h + 0.4, 0.2], [0, h + 0.56, 0], null)); };
  S.put('playground_swings', nm, 453.6, 143.55, [1.4, 0.45, 0.52], swings(4), o({ ry: -0.3 })); S.put('playground_swings', nm, 454.05, 140.3, [1.1, 0.45, 0.52], swings(3, true), o({ ry: 0.6 }));
  S.put('playground_tower', nm, 455.7, 145.4, [1.7, 1.2, 1], (m) => { deck(m, -0.25, 0, 0.32, 0x2f7a4a); deck(m, 0.35, 0.05, 0.24, 0xc8482c); m.box(0x7a5a3a, 0.34, 0.018, 0.2, 0.05, 0.27, 0.02); slide(m, 0xe0b030, -0.25, 0.14, -PI / 2, 0.32, 0.55); slide(m, 0x2f7a4a, 0.5, 0.05, 0, 0.24, 0.4); for (let i = 0; i < 5; i++) m.box(0x9a9da0, 0.02, 0.012, 0.22, -0.42 - i * 0.02, 0.28 - i * 0.06, 0); for (const s of [-1, 1]) tube(m, 0x9a9da0, [[-0.4, 0.36, s * 0.11], [-0.52, 0, s * 0.11]], 0.008, 4); }, o({ hp: 8 }));
  S.put('playground_climber', nm, 455.4, 139.1, [0.9, 0.9, 0.44], (m) => { const n = 7, P = (i, k) => { const a = (i + k * 0.5) / n * 2 * PI, t = k * PI / 6; return [cos(a) * cos(t) * 0.42, sin(t) * 0.42, sin(a) * cos(t) * 0.42]; }; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const p = P(i, k); for (const q of k ? [P(i + 1, k), ...(k < 2 ? [P(i, k + 1), P(i - 1, k + 1)] : [[0, 0.43, 0]])] : [P(i, 1), P(i - 1, 1)]) tube(m, 0x2f8a5a, [p, q], 0.009, m.far ? 3 : 5); } }, o());
  for (const [x, z, c, t] of [[453.4, 146.4, 0xd8a028, 0.4], [451.7, 146.6, 0x3a6ab0, 2.1], [456, 141.6, 0xc8482c, 1.2]]) S.put('playground_springer', nm, x, z, [0.26, 0.12, 0.22], (m) => { m.lathe(0x54585a, [[0.03, 0], [0.022, 0.03], [0.03, 0.06], [0.022, 0.09]], 6); ball(m, c, 0.05, 0, 0.13, 0, 8); tube(m, c, [[-0.1, 0.15, 0], [0, 0.12, 0], [0.09, 0.15, 0], [0.12, 0.2, 0]], [0.02, 0.045, 0.04, 0.02], 6); }, o({ ry: t, hp: 3 }));
  S.put('volleyball_net', 'Garfield Park', 468.1, 150.1, [2.3, 0.1, 0.5], (m) => { for (const s of [-1, 1]) m.box(0x5a5e60, 0.025, 0.5, 0.025, s * 1.12, 0, 0, 'b'); for (const y of [0.29, 0.475]) m.box(0xe8e6dc, 2.22, 0.014, 0.006, 0, y, 0, 'ew'); if (!m.far) for (let i = 1; i < 28; i++) m.box(0x34383a, 0.005, 0.18, 0.005, -1.12 + i * 0.08, 0.3, 0, 'tb'); }, o({ hp: 3 }));
}

export function buildSquares(S) {
  visitors(S); playground(S);
  paving(S); onTheMall(S); gardens(S); capitolHill(S); southWest(S); metro(S); void stoneArc; void plinth;
}
