// Seattle's buses: the articulated trolleybuses under the wires of Third Avenue and the red ones of the rapid lines, nose to tail and
// stopping at the town's own stops; the Pike and Pine line; the rows of them that wait at the bases in SoDo; the bus lanes, the words
// on the street, the shelters and the flags of the stops (assets/levels/seattle_buses.json, tools/build_seattle_buses.py; OpenStreetMap
// contributors, ODbL 1.0). They go as the streetcars do (seattleRails.js Stock): on lines of their own through the traffic.
// A bus stands along z about its middle, its nose to +z, wheels on y 0; .36 u a metre, as the cars are.
import * as THREE from 'three';
import { Skin, METAL, SHINY, GLOW } from './seattleParkKit.js';
import { sampler } from './seattleRails.js';

const PI = Math.PI, two = [-1, 1], W = 0.92, H = W / 2, F = 4.05, R = 2.5, S40 = 4.4, DARK = 0x1c1f22, GLASS = SHINY + 0x18242c, GOLD = 0xe9a21c, GREY = 0x5a6063;
/** Half a cross-section ([x, y] from its foot up to the middle), run from z0 to z1 on both sides; P1: the section at z1. */
const hull = (a, c, P, z0, z1, P1 = P) => { for (let i = 0; i + 1 < P.length; i++) for (const s of two) { const p = [s * P[i][0], P[i][1]], q = [s * P[i + 1][0], P[i + 1][1]], u = [s * P1[i][0], P1[i][1]], v = [s * P1[i + 1][0], P1[i + 1][1]]; if (s > 0) a.quad(c, [...u, z1], [...p, z0], [...q, z0], [...v, z1]); else a.quad(c, [...p, z0], [...u, z1], [...v, z1], [...q, z0]); } };
const sideQ = (s, x, y, h, z0, z1) => (s > 0 ? [[x, y, z1], [x, y, z0], [x, y + h, z0], [x, y + h, z1]] : [[-x, y, z0], [-x, y, z1], [-x, y + h, z1], [-x, y + h, z0]]);
/** A front (d 1) or a back (-1) in three facets, bulging k0 at y0 and k1 at y1. */
const face = (a, c, z, d, y0, y1, k0, k1, f = 0.3, h = H) => { const Q = (p, q, r, s) => a.quad(c, ...(d > 0 ? [p, q, r, s] : [q, p, s, r])); Q([-f, y0, z + d * k0], [f, y0, z + d * k0], [f, y1, z + d * k1], [-f, y1, z + d * k1]); Q([f, y0, z + d * k0], [h, y0, z], [h, y1, z], [f, y1, z + d * k1]); Q([-h, y0, z], [-f, y0, z + d * k0], [-f, y1, z + d * k1], [-h, y1, z]); };
const BODY = [[H, 0.5], [H, 1.1], [H - 0.035, 1.17], [H - 0.12, 1.21], [0, 1.225]], SKIRT = [[H, 0.12], [H, 0.5]];
const HUMP = [[H - 0.1, 1.2], [H - 0.13, 1.31], [H - 0.2, 1.345], [0, 1.35]], LOW = HUMP.map(([x]) => [x * 0.96, 1.2]);
const wheel = (a, z) => { for (const s of two) { a.quad(DARK, ...sideQ(s, H + 0.003, 0.05, 0.36, z - 0.225, z + 0.225)); if (a.lite) continue; a.at(s * (H + 0.007), 0.17, z, s * PI / 2, () => { a.disc(0x141516, 0.17, 0, 0, 0, 0, 12); a.disc(0x8f9598, 0.105, 0, 0, 0.004, 0, 10); a.disc(0x34383a, 0.05, 0, 0, 0.007, 0, 8); }); } a.box(0x111213, W * 0.9, 0.3, 0.34, 0, 0.03, z); };
const panes = (a, z0, z1, n, skip = []) => { const d = (z1 - z0) / n; for (const s of two) { a.quad(DARK, ...sideQ(s, H + 0.002, 0.56, 0.4, z0, z1)); if (a.lite) continue; for (let i = 0; i < n; i++) if (!(s < 0 && skip.includes(i))) a.quad(GLASS, ...sideQ(s, H + 0.005, 0.59, 0.34, z0 + (i + 0.07) * d, z0 + (i + 0.93) * d)); } };
const door = (a, z, w = 0.42) => { a.quad(DARK, ...sideQ(-1, H + 0.006, 0.12, 0.85, z - w / 2, z + w / 2)); if (a.lite) return; for (const q of two) a.quad(GLASS, ...sideQ(-1, H + 0.009, 0.17, 0.74, z + q * w / 4 - w * 0.19, z + q * w / 4 + w * 0.19)); for (const q of [-1, 0, 1]) a.box(GOLD, 0.012, 0.84, 0.022, -H - 0.01, 0.125, z + q * w / 2); };
const front = (a, z) => {
  face(a, GLASS, z, 1, 0.52, 1.0, 0.15, 0.09); face(a, DARK, z, 1, 1.0, 1.11, 0.09, 0.075); face(a, GOLD, z, 1, 0.24, 0.42, 0.165, 0.155); face(a, DARK, z, 1, 0.1, 0.24, 0.2, 0.19, 0.32, H + 0.01); a.quad(DARK, [-0.32, 0.24, z + 0.19], [0.32, 0.24, z + 0.19], [H, 0.24, z], [-H, 0.24, z]);
  for (const s of two) a.box(GLOW + 0xfff3d6, 0.1, 0.06, 0.03, s * 0.27, 0.3, z + 0.145).box(DARK, 0.06, 0.18, 0.05, s * (H + 0.09), 0.72, z + 0.1); if (a.lite) return;
  a.box(GLOW + 0xffa52e, 0.46, 0.06, 0.012, 0, 1.025, z + 0.082).box(DARK, 0.012, 0.46, 0.012, 0, 0.53, z + 0.125); for (const s of two) a.bar(DARK, [s * H, 0.98, z - 0.02], [s * (H + 0.09), 0.88, z + 0.1], 0.02).bar(DARK, [s * 0.04, 0.53, z + 0.16], [s * 0.24, 0.72, z + 0.135], 0.012);
  for (const y of [0.3, 0.36]) a.bar(METAL + 0xb9bfc1, [-0.3, y, z + 0.36], [0.3, y, z + 0.36], 0.016); for (const s of two) a.bar(METAL + 0xb9bfc1, [s * 0.3, 0.3, z + 0.19], [s * 0.3, 0.3, z + 0.4], 0.018).bar(METAL + 0xb9bfc1, [s * 0.3, 0.3, z + 0.38], [s * 0.3, 0.52, z + 0.38], 0.016); // (the rack for bicycles)
};
const back = (a, z) => { face(a, DARK, z, -1, 0.12, 0.24, 0.06, 0.06, 0.34); face(a, GOLD, z, -1, 0.24, 0.5, 0.05, 0.05, 0.34); face(a, 0x2a2e31, z, -1, 0.52, 0.94, 0.054, 0.044, 0.32); for (const s of two) a.box(GLOW + 0xd8261c, 0.07, 0.13, 0.02, s * 0.37, 0.56, z - 0.03).box(GLOW + 0xd8261c, 0.05, 0.05, 0.02, s * 0.37, 1.02, z - 0.03); if (!a.lite) for (let i = 0; i < 5; i++) a.box(0x111314, 0.5, 0.022, 0.012, 0, 0.58 + i * 0.07, z - 0.056); };
const hump = (a, z0, z1) => { hull(a, 0xffffff, HUMP, z0, z1); hull(a, 0xffffff, LOW, z1, z1 + 0.3, HUMP.map(([x]) => [x * 0.9, 1.2])); a.quad(0xffffff, [-H + 0.13, 1.21, z1 + 0.34], [H - 0.13, 1.21, z1 + 0.34], [H - 0.2, 1.345, z1], [-H + 0.2, 1.345, z1]).quad(0xffffff, [H - 0.13, 1.21, z0 - 0.3], [-H + 0.13, 1.21, z0 - 0.3], [-H + 0.2, 1.345, z0], [H - 0.2, 1.345, z0]); };
const name = (a, z, y, h = 0.085) => { if (!a.lite) for (const s of two) a.text('METRO', h, s * (H + 0.003), y, z, s * PI / 2, 0xf0ede4, { deep: 0.003 }); };
const longF = {
  paint: (a) => { const z1 = F / 2 - 0.16, z0 = -F / 2 + 0.16; hull(a, 0xffffff, BODY, z0, z1); face(a, 0xffffff, z1, 1, 0.42, 0.52, 0.155, 0.15); face(a, 0xffffff, z1, 1, 1.11, 1.21, 0.075, 0.0, 0.3); a.quad(0xffffff, [-H, 1.21, z1], [H, 1.21, z1], [0.3, 1.224, z1 - 0.05], [-0.3, 1.224, z1 - 0.05]); hump(a, -1.3, 1.25); },
  rest: (a) => { const z1 = F / 2 - 0.16, z0 = -F / 2 + 0.16; hull(a, GOLD, SKIRT, z0, z1); panes(a, z0 + 0.1, z1 - 0.06, 7, [1, 6]); door(a, z1 - 0.26); door(a, -0.72); wheel(a, 0.82); wheel(a, -1.3); front(a, z1); a.box(DARK, W * 0.94, 0.08, F - 0.4, 0, 0.09, 0).box(0x26292b, W - 0.1, 0.94, 0.05, 0, 0.18, z0); name(a, z1 - 0.72, 1.0); },
};
const longR = {
  paint: (a) => { const z0 = -R / 2 + 0.06, z1 = R / 2 - 0.22; hull(a, 0xffffff, BODY, z0, z1); face(a, 0xffffff, z0, -1, 0.5, 1.21, 0.05, 0.02, 0.34); hump(a, -0.75, -0.1); },
  rest: (a) => {
    const z0 = -R / 2 + 0.06, z1 = R / 2 - 0.22; hull(a, GOLD, SKIRT, z0, z1); panes(a, z0 + 0.45, z1 - 0.05, 4, [2]); door(a, 0.25); wheel(a, -0.42); back(a, z0); a.box(DARK, W * 0.94, 0.08, R - 0.3, 0, 0.09, 0);
    const n = a.lite ? 1 : 6, B = (k) => [[H - 0.02 - k, 0.18], [H - 0.02 - k, 1.1 - k], [H - 0.12, 1.17 - k], [0, 1.18 - k]]; for (let i = 0; i < n; i++) { const p = z1 + i * 0.46 / n, q = z1 + (i + 1) * 0.46 / n, m = (p + q) / 2; hull(a, 0x8b9092, B(0.05), p, m, B(0)); hull(a, 0x7c8183, B(0), m, q, B(0.05)); } // (the folds between its two halves)
  },
};
const short = {
  paint: (a) => { const z1 = S40 / 2 - 0.16, z0 = -S40 / 2 + 0.06; hull(a, 0xffffff, BODY, z0, z1); face(a, 0xffffff, z1, 1, 0.42, 0.52, 0.155, 0.15); face(a, 0xffffff, z1, 1, 1.11, 1.21, 0.075, 0.0, 0.3); a.quad(0xffffff, [-H, 1.21, z1], [H, 1.21, z1], [0.3, 1.224, z1 - 0.05], [-0.3, 1.224, z1 - 0.05]); face(a, 0xffffff, z0, -1, 0.5, 1.21, 0.05, 0.02, 0.34); hump(a, -1.2, 1.35); },
  rest: (a) => { const z1 = S40 / 2 - 0.16, z0 = -S40 / 2 + 0.06; hull(a, GOLD, SKIRT, z0, z1); panes(a, z0 + 0.45, z1 - 0.06, 7, [2, 6]); door(a, z1 - 0.26); door(a, -0.5); wheel(a, 0.98); wheel(a, -1.25); front(a, z1); back(a, z0); a.box(DARK, W * 0.94, 0.08, S40 - 0.4, 0, 0.09, 0); name(a, z1 - 0.72, 1.0); },
};
/** The two poles of a trolleybus, from its roof up and back to the wire. */
const poles = (a) => { a.box(METAL + 0x6a7073, 0.34, 0.06, 0.4, 0, 1.22, 0.95); for (const s of two) { a.bar(METAL + 0xd8dcdc, [s * 0.11, 1.28, 1.0], [s * 0.09, 1.78, -1.15], 0.022); if (!a.lite) a.box(DARK, 0.03, 0.05, 0.07, s * 0.09, 1.76, -1.17); } };

/** Those that go with the traffic (city.js _levelCars): made here, in metres. */
export function busVehicles(phone) {
  const make = (c) => (low = false) => { const a = new Skin(low || phone), quad = a.quad; a.quad = function (t, ...p) { return quad.call(this, t === 0xffffff ? c : t, ...p); }; short.paint(a); short.rest(a); const g = a.build().children[0]; g.geometry.scale(1 / 0.36, 1 / 0.36, 1 / 0.36); const s = new THREE.Group(); s.add(g); return s; };
  return [['metro_bus_blue', BLUE], ['metro_bus_green', GREEN], ['metro_bus_teal', TEAL]].slice(0, phone ? 1 : 3).map(([url, c]) => ({ url, len: 12.4, weight: 2, parked: false, minRoadW: 5.5, ready: true, build: make(c) }));
}

/** A way for a bus through the town: the streets between the places in via, along their right hand side, the corners rounded. */
function route(net, via, kerb) {
  const N = net.nodes, near = ([x, z]) => { let b = -1, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (n.edges.length && d < bd) { bd = d; b = i; } }); return b; }, on = [near(via[0])], E = [];
  for (let k = 1; k < via.length; k++) {
    const a = on[on.length - 1], b = near(via[k]), D = new Map([[a, 0]]), P = new Map(), open = new Set([a]);
    while (open.size) { let c = -1; for (const q of open) if (c < 0 || D.get(q) < D.get(c)) c = q; if (c === b) break; open.delete(c); for (const i of N[c].edges) { const e = net.edges[i], o = e.a === c ? e.b : e.a, d = D.get(c) + e.len * (e.laneOff >= 1.2 ? 1 : 2.5); if (d < (D.get(o) ?? 1e9)) { D.set(o, d); P.set(o, i); open.add(o); } } }
    const run = []; for (let c = b; c !== a;) { const i = P.get(c); if (i === undefined) return null; const e = net.edges[i]; c = e.a === c ? e.b : e.a; run.push([i, c]); } run.reverse(); for (const r of run) E.push(r); on.push(b);
  }
  const L = E.map(([i, from]) => { const e = net.edges[i], k = e.a === from ? 1 : -1, dx = e.dx * k, dz = e.dz * k, h = e.laneOff * 2, n = e.laneOff < 1 ? 1 : Math.min(4, Math.max(1, Math.floor((h - 0.75) / 0.78))), o = h < 2 ? h * 0.42 : kerb && e.busOnly ? h - 0.72 : (n - 0.5) * (h - 0.75) / n, a = N[from], b = N[e.a === from ? e.b : e.a]; return { a: [a.x - dz * o, a.z + dx * o], b: [b.x - dz * o, b.z + dx * o], dx, dz }; }), out = [L[0].a];
  for (let i = 0; i + 1 < L.length; i++) {
    const p = L[i], q = L[i + 1], c = p.dx * q.dz - p.dz * q.dx, f = p.dx * q.dx + p.dz * q.dz; if (Math.abs(c) < 0.2 && f > 0) { out.push([(p.b[0] + q.a[0]) / 2, (p.b[1] + q.a[1]) / 2]); continue; }
    const t = Math.abs(c) < 0.05 ? 0 : ((q.a[0] - p.a[0]) * q.dz - (q.a[1] - p.a[1]) * q.dx) / c, m = [p.a[0] + p.dx * t, p.a[1] + p.dz * t], r = Math.min(2.4, Math.hypot(m[0] - p.a[0], m[1] - p.a[1]) * 0.45, Math.hypot(q.b[0] - m[0], q.b[1] - m[1]) * 0.45), A = [m[0] - p.dx * r, m[1] - p.dz * r], B = [m[0] + q.dx * r, m[1] + q.dz * r];
    for (let j = 0; j <= 6; j++) { const u = j / 6, v = 1 - u; out.push([A[0] * v * v + 2 * m[0] * u * v + B[0] * u * u, A[1] * v * v + 2 * m[1] * u * v + B[1] * u * u]); }
  }
  out.push(L[L.length - 1].b); return out.filter((p, i) => !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.02);
}

const E3 = [293.2, 49.1], J3 = [171.1, 129.6], D3 = [-134, -224.3], N1 = [-194.5, -300], SOUTH = [202.5, 443];
const PURPLE = 0x3a2458, BLUE = 0x1b3f78, GREEN = 0x205a44, TEAL = 0x20646a, RED = 0x8f2025;
// The rows at the bases: [x, z of the first, how many, how far apart, long]
const YARD = [[208.4, 376.8, 9, 1.22, true], [208.4, 383.7, 9, 1.22, true], [213, 414, 8, 1.24, true], [213, 421, 8, 1.24, true], [213, 427.9, 8, 1.24, true], [237.9, 402, 5, 1.24, false], [239.2, 412.6, 3, 1.24, false], [235.4, 428.4, 6, 1.24, false], [267.2, 397.6, 14, 1.24, true], [267.8, 404.3, 6, 1.24, false]];

/** Is this in one of their yards? */
export const inYard = (x, z) => YARD.some(([X, Z, n, d, long]) => { const l = (long ? F + R : S40) / 2 + 0.8; return x > X - 1.6 && x < X + (n - 1) * d + 1.6 && z > Z - l && z < Z + l; });

/** Those that run and those that stand (stock: before it is built). among: amongCars; streets of net marked busOnly have the kerb's lane. */
export function runBuses({ stock, net, data, lite, among }) {
  const S = stock; S.kind('busF', F, W, longF.paint, longF.rest); S.kind('busR', R, W, longR.paint, longR.rest); S.kind('bus', S40, W, short.paint, short.rest); S.kind('poles', 0.02, 0.1, poles);
  const leg = (via, stopK) => { const P = route(net, via, true); if (!P) return null; const path = sampler(P), all = data.stops.map(([x, z]) => path.of(x, z)).filter((q) => q[1] < 3.2).map((q) => q[0]).sort((a, b) => a - b); return { path, go: true, in: true, out: true, stops: all.filter((d, i) => d > 8 && d < path.total - 8 && (!i || d - all[i - 1] > 7)).filter((d, i) => i % stopK === 0) }; };
  const o = { gap: 0, speed: 3.4, pull: 1.3, brake: 1.8, dwell: 3.2, rest: 6, rail: 0.05 }, B = ['busF', 'busR', 'poles'], C = ['busF', 'busR'];
  const lines = [
    // (the trolleybuses, down James Street and up Third to Queen Anne; the rapid ones from the south, out by Elliott Avenue; Pike and Pine)
    ['3', B, 2, [E3, J3, D3, N1, [-194, -444]], [[-213.4, -444.7], [-214, -236], D3, J3, E3], [PURPLE, PURPLE, PURPLE, PURPLE], 9],
    ['D', C, 2, [SOUTH, [202.3, 223.4], [183.8, 150.8], D3, N1, [-213.8, -357.6], [-293.2, -358.1]], [[-293.2, -290.1], [-240.6, -224.8], [-214, -224.3], D3, [183.8, 150.8], [202.3, 223.4], SOUTH], [RED, BLUE, RED, GREEN, BLUE, TEAL], 10],
    ['P', ['bus', 'poles'], 2, [[219.6, -149.5], [47, -35], [70, -28], [220.7, -120.4]], null, [PURPLE, PURPLE, PURPLE], 3],
  ];
  let n = 0; const paths = [];
  for (const [line, cars, stopK, north, south, tints, many] of lite ? lines.slice(0, 2) : lines) {
    const legs = [leg(north, stopK), south && leg(south, stopK)].filter(Boolean); if (!legs.length) continue; const free = among(net, S, legs, [0.75]); paths.push(...legs.map((l) => l.path.pts));
    for (const [k, l] of legs.entries()) for (let i = 0; i < (lite ? 2 : many); i++) { S.train({ ...o, line: 'bus' + line, cars, legs, leg: k, head: l.path.total * ((i + 0.3 + (line === 'D' ? 0.42 : 0)) / (lite ? 2 : many)) % l.path.total, tint: tints[(i + k) % tints.length], free }); n++; }
  }
  const T = [BLUE, GREEN, PURPLE, TEAL, BLUE, RED, GREEN]; let y = 0;
  for (const [x, z, m, d, long] of lite ? YARD.slice(0, 2) : YARD) for (let i = 0; i < m; i++) { if ((y * 7 + i * 5) % 11 === 0) { y++; continue; } const l = long ? F + R : S40, X = x + i * d, a = [X, z + l / 2], b = [X, z - l / 2]; S.train({ ...o, line: 'yard', cars: long ? C : ['bus'], legs: [{ path: sampler([b, a]), go: false }], head: l, tint: T[(i + y) % T.length] }); y++; }
  return { running: n, parked: y, paths };
}

/** The bus lanes on the ground, their words, the shelters and the flags. edgeAt(x, z, within) -> [px, pz, nx, nz, dx, dz, half]. */
export function dressBuses({ scene, world, lite, net, data, beds, inlaid, edgeAt, free, shelter }) {
  const g = new Skin(lite), words = [], third = net.edges.filter((e) => e.busOnly && e.len > 9), c = 0x6b2a25;
  const strip = (x, z, dx, dz, l, w) => g.quad(c, [x - dz * w / 2, 0.066, z + dx * w / 2], [x + dx * l - dz * w / 2, 0.066, z + dz * l + dx * w / 2], [x + dx * l + dz * w / 2, 0.066, z + dz * l - dx * w / 2], [x + dz * w / 2, 0.066, z - dx * w / 2]);
  const lane = (A, dx, dz, len, h, red) => { const o = h - 0.95; if (red) strip(A[0] - dz * o, A[1] + dx * o, dx, dz, len, 1.1); for (let d = 1.6; d < len - 2; d += 13) words.push([A[0] - dz * o + dx * d, A[1] + dx * o + dz * d, Math.atan2(dx, dz) + PI]); };
  for (const [side, P] of data.lanes) for (let i = 0; i + 1 < P.length; i++) { // (from the way's own line over to the street of the game)
    const [a, b] = side > 0 ? [P[i], P[i + 1]] : [P[i + 1], P[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) continue; const X = (b[0] - a[0]) / l, Z = (b[1] - a[1]) / l;
    for (let d = 1.5; d < l; d += 3) { const e = edgeAt(a[0] + X * d, a[1] + Z * d, 1.5); if (!e || Math.abs(X * e[4] + Z * e[5]) < 0.95 || e[6] < 2.2) continue; const k = X * e[4] + Z * e[5] > 0 ? 1 : -1, x = e[0] - e[4] * k * 1.5, z = e[1] - e[5] * k * 1.5; if (net.nodes.some((n) => n.edges.length > 2 && Math.hypot(n.x - e[0], n.z - e[1]) < 5.4)) continue; const o = e[6] - 0.95; strip(x - e[5] * k * o, z + e[4] * k * o, e[4] * k, e[5] * k, 3.02, 1.1); if (d === 1.5) words.push([e[0] - e[5] * k * o, e[1] + e[4] * k * o, Math.atan2(e[4] * k, e[5] * k) + PI]); }
  }
  for (const e of third) for (const k of two) { const n = net.nodes[k > 0 ? e.a : e.b]; lane([n.x + e.dx * k * 4.2, n.z + e.dz * k * 4.2], e.dx * k, e.dz * k, e.len - 8, e.laneOff * 2, false); }
  const put = (o) => { o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); }, m = g.build().children[0]; if (m) { m.material = inlaid; m.name = 'bus lanes'; put(m); }
  const t = new Skin(lite); t.text('ONLY', 0.95, 0, 1.15, 0, 0, 0xe8e6de, { deep: 0.001, wide: 0.24, bold: 0.055 }).text('BUS', 0.95, 0, 0, 0, 0, 0xe8e6de, { deep: 0.001, wide: 0.26, bold: 0.055 }); const G = t.build().children[0].geometry; G.rotateX(-PI / 2);
  const im = new THREE.InstancedMesh(G, inlaid, words.length || 1), M = new THREE.Matrix4(); words.forEach(([x, z, r], i) => im.setMatrixAt(i, M.makeRotationY(r).setPosition(x, 0.068, z))); im.count = words.length; im.name = 'bus only'; im.frustumCulled = false; put(im);
  // (the stops: on the walk beside their street; a shelter where there is room for one, else its flag alone)
  let flags = 0, roofs = 0;
  for (const [i, [x, z]] of data.stops.entries()) {
    const e = edgeAt(x, z, 3.5); if (!e || lite && i % 4) continue; const s = (x - e[0]) * e[2] + (z - e[1]) * e[3] >= 0 ? 1 : -1, at = (o, d = 0) => [e[0] + e[2] * s * (e[6] + o) + e[4] * d, e[1] + e[3] * s * (e[6] + o) + e[5] * d], nx = e[2] * s, nz = e[3] * s, ry = Math.atan2(nx, nz); // (its open side to the street)
    const p = at(0.22); if (!free(...p)) continue; flags++; const q = at(0.62, 1.7), f = at(0.62, 0.8), h = at(0.62, 2.6);
    if (free(...q) && free(...f) && free(...h) && shelter(q[0], q[1], ry)) roofs++;
    beds.piece(p[0], p[1], 0.3, (b) => b.at(p[0], 0.03, p[1], ry + PI / 2, () => { b.box(METAL + 0x4a5054, 0.035, 1.02, 0.035, 0, 0, 0).box(0x1f4f8f, 0.03, 0.2, 0.26, 0, 0.8, 0.12).box(0xe9b52c, 0.034, 0.05, 0.26, 0, 0.75, 0.12).box(0xf0eee6, 0.034, 0.07, 0.2, 0, 0.88, 0.12); if (!lite) b.box(0xd8d9d4, 0.03, 0.2, 0.14, 0, 0.42, 0.02); }));
  }
  return { words: words.length, flags, shelters: roofs };
}
