// The people of Washington, by townPeople.js (the festival's nine Meshy characters): up and down the Mall's gravel walks, before the museums, at
// the White House's fence, round the Tidal Basin, on the steps of Lincoln's and Jefferson's memorials, at the Wharf, Union Station and Gallery
// Place. Where they stand comes from the survey (assets/levels/dc_parks.json: its walks, its paving, its benches) and the streets. At the
// memorials to the dead they stand or walk, and are few. Units: .2 u a metre, +X east, -Z north.
const PI = Math.PI;

// How many tries to a square unit (25 square metres) of paving: [x0, z0, x1, z1, share]
const SQUARES = [
  [-29, -48, 126, -18, 0.055], [126, -48, 252, -18, 0.045], [108, -86, 135, -59, 0.12], [108, -28, 131, -18, 0.2], [54, -14, 111, 5, 0.09], [-97, -41, -83, -24, 0.34], // the Mall, the sculpture garden, the Air and Space forecourt, the Castle's gardens, the Monument
  [-331, -46, -288, -12, 0.1], [-290, -42, -192, -18, 0.05], [-192, -47, -168, -15, 0.1], [-319, -74, -291, -60, 0.09], [-319, -5, -295, 11, 0.1], [-255, 30, -243, 44, 0.2], [-243, 90, -200, 121, 0.09], [-130, 128, -97, 145, 0.16], // Lincoln, the pool, the memorials, King, Roosevelt, Jefferson
  [-141, -241, -86, -234, 0.34], [-139, -266, -86, -241, 0.05], [-91, -258, -86, -190, 0.05], [-29, -176, 0, -170, 0.18], [-29, -146, 17, -110, 0.07], [105, -146, 141, -124, 0.18], [195, -204, 236, -153, 0.05], // Pennsylvania Avenue by the White House, Lafayette Square, Freedom Plaza, the Reagan Building's court, the Navy Memorial, Judiciary Square
  [371, -67, 402, -13, 0.08], [398, -43, 425, -6, 0.08], [271, -65, 299, -14, 0.06], [265, 0, 312, 21, 0.09], [392, -197, 421, -179, 0.24], [203, -80, 212, -67, 0.2], // the Capitol's plaza, the Library's and the Court's fronts, its west foot, the Botanic Garden, Columbus Circle, between the Galleries
  [-455, -205, -428, -150, 0.025], [-366, -106, -353, -95, 0.06], [144, 249, 160, 266, 0.1], [197, 245, 209, 251, 0.2], [-282, -254, -266, -237, 0.14], [40, 150, 90, 200, 0.12], [90, 195, 160, 262, 0.08], [440, 180, 470, 262, 0.08],
];
const PAVED = { gravel: 1, plaza: 1, granite: 1, brick: 1, setts: 1, slate: 1, boards: 1, path: 0.7, step: 0.4 };
// ... and on the grass: [x0, z0, x1, z1, how many tries]
const LAWNS = [[2, -39, 126, -30, 26], [146, -41, 250, -32, 16], [-160, -58, -100, -12, 14], [-82, -58, -34, -12, 16], [-60, -12, -36, 0, 3], [-132, -262, -96, -246, 7], [-190, 14, -160, 30, 4], [274, -48, 292, -16, 6]];
// The walks one strolls along: the line, how many, how far to either side, how high it lies
const WALKS = [
  [[[-27, -41.2], [48, -42], [126, -43.4], [190, -44.4], [250, -45.4]], 92, 1.1], [[[-27, -27.5], [48, -28.3], [126, -29.8], [190, -30.7], [250, -31.7]], 84, 0.8], // the Mall's two walks of gravel
  [[[-286, -40.3], [-240, -41], [-196, -41.8]], 26, 0.4], [[[-286, -18.4], [-240, -19.2], [-196, -19.9]], 26, 0.4], [[[-286, -34.8], [-240, -35.6], [-196, -36.6]], 12, 0.35], [[[-286, -24], [-240, -24.7], [-196, -24.9]], 12, 0.35], // by the Reflecting Pool
  [[[-317.6, -61.2], [-307.4, -71.4], [-306.4, -71.6], [-292, -69.2]], 13, 0.2], // by the wall of names
];
// Who looks at what: [x, z, how many, looks to x, z, how wide a knot]
const SIGHTS = [
  [-113, -235.4, 22, -113.6, -214, 6], [-113.5, -157.6, 10, -113.6, -212, 3.4], [-322, -28, 8, -350, -28, 2.6], [-292, -29.4, 9, -240, -30, 3], [-91, -26.6, 8, -91, -33, 4], [-90, -40.6, 7, -91, -33, 3.4], [-113.6, 134, 9, -113.6, 100, 4], [-243.5, 41.4, 6, -247.2, 39.8, 1.8],
  [384, -40, 10, 366, -40, 4], [433, -58.4, 5, 443, -58, 2.4], [122, -89, 9, 122, -100, 2.6], [40, -221, 5, 36, -226, 2], [115, -240, 9, 118, -248, 3], [123, -128.5, 6, 123, -136, 3], [70.5, -56.4, 12, 70, -66, 5], [176, -16.4, 9, 176, -6, 5], [1, -55, 9, 0, -66, 5], [70, -10.6, 5, 70, -18, 3], [-48, 21.6, 5, -48, 30, 2.4],
];
// The pavements that are full: [names, box, one person to how many units]
const STREETS = [
  [/^7th Street Northwest$/, [100, -276, 175, -90], 3.2], [/^(F|G) Street Northwest$/, [0, -260, 175, -190], 4], [/^H Street Northwest$/, [95, -276, 210, -240], 4], [/^(6th|8th|9th|10th|11th|12th) Street Northwest$/, [20, -276, 190, -110], 6], [/^E Street Northwest$/, [-20, -200, 180, -150], 7],
  [/^Pennsylvania Avenue Northwest$/, [-90, -240, 250, -90], 6], [/^Pennsylvania Avenue Northwest$/, [-476, -276, -140, -230], 9], [/^(13th|14th|15th) Street Northwest$/, [-90, -276, 0, -80], 6], [/^(17th|18th|19th) Street Northwest$/, [-260, -276, -160, -110], 9], [/^(I|H|G) Street Northwest$/, [-476, -276, -20, -200], 10], [/^(21st|22nd|23rd) Street Northwest$/, [-400, -276, -240, -200], 9],
  [/^Constitution Avenue Northwest$/, [-60, -110, 260, -50], 5], [/^Madison Drive Northwest$/, [-40, -70, 260, -40], 4], [/^Jefferson Drive Southwest$/, [-40, -30, 260, 0], 4.5], [/^Independence Avenue Southwest$/, [-60, 0, 300, 20], 6], [/^14th Street Southwest$/, [-70, 0, 0, 80], 5], [/^Independence Avenue Southwest$/, [-260, 0, -60, 60], 10],
  [/^Maine Avenue Southwest$/, [40, 130, 210, 276], 5], [/^(4th|M) Street Southwest$/, [160, 180, 260, 276], 9], [/^(M|Half|1st) Street Southeast$/, [370, 200, 476, 276], 6], [/^(L'Enfant Plaza|7th Street|D Street|C Street|6th Street|12th Street) Southwest$/, [0, 20, 280, 130], 11],
  [/^(1st Street|Constitution Avenue|Massachusetts Avenue|2nd Street|D Street) Northeast$/, [380, -200, 476, -60], 9], [/^(1st Street|Independence Avenue|Pennsylvania Avenue|New Jersey Avenue|C Street) Southeast$/, [350, -10, 476, 90], 8], [/^(Massachusetts Avenue|New Jersey Avenue|North Capitol Street|E Street|1st Street) Northwest$/, [250, -276, 400, -110], 11], [/^Columbus Circle Northeast$/, [385, -200, 440, -170], 4],
];

/** How high one stands on a memorial's stairs and floors: [landmark, from its middle to local (across, out of its front), height or null]. */
const STAIRS = [
  ['lincoln_memorial', (x, z) => { // (its front is east; dcMall.js lincoln: terrace .86, floor 1.46, the lower stair of nine risers, the upper of seven)
    if (Math.abs(z) < 2.3) { if (x > 5.7 && x < 7.5) return 0.86 * (9 - Math.floor((x - 5.7) / 0.2)) / 9; if (x > 4.15 && x <= 5.7) return 0.88; if (x > 3.7 && x <= 4.15) return 1.2; if (x <= 3.7 && x > 2.5) return 1.46; }
    return x > -0.9 && x <= 2.5 && Math.abs(z) < 1.15 ? 1.46 : null; }],
  ['jefferson_memorial', (x, z) => (z > -4.6 && z < 0 || Math.hypot(x, z - 0.6) < 2.8 ? (Math.abs(x) < 1.7 || Math.hypot(x, z - 0.6) < 2.8 ? 0.82 : null) : z <= -5.35 && z > -6.85 && Math.abs(x) < 3 ? 0.8 * (8 - Math.floor((-5.35 - z) / 0.1875)) / 8 : null)],
];

/** Everyone. people: TownPeople; J: the survey, unpacked; free(x, z): no house, no lane, no water there; low(x, z): something low stands there. -> how many of what */
export function peopleTown({ people: H, J, roads, landmarks, buildings, lite, lean, free, low, inside }) {
  const k = lite ? 0.2 : lean ? 0.6 : 1, r = () => H._r(), Y = 0.045, pick = () => (r() < 0.72 ? 'stand' : r() < 0.6 ? 'hold' : 'photo'), n = {}, tell = (what) => { n[what] = H.all.length - (n.all || 0); n.all = H.all.length; };
  const beds = [...(J.ground.bed || []), ...(J.ground.water || []), ...J.hedges.map(([, l]) => l)].map((P) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, z0, x1, z1, P[0]]; });
  const bare = (x, z) => free(x, z) && !low(x, z) && !beds.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && inside(x, z, b[4]));
  const some = (x, z) => { const m = r(); if (m < 0.3) H.add(x, z, r() * 6.28, pick(), Y); else H.knot(x, z, m < 0.75 ? 2 : m < 0.93 ? 3 : 4, Y); };
  // the stairs: where the ground is not the ground
  const stairs = STAIRS.map(([id, f]) => { const l = landmarks.find((o) => o.id === id), b = buildings.find((o) => o.landmarkId === id); return l && b && { x: l.x, z: l.z, b, f }; }).filter(Boolean);
  const up = (x, z) => { for (const s of stairs) if (Math.abs(x - s.x) < 10 && Math.abs(z - s.z) < 10 && !s.b.destroyed) { const y = s.f(x - s.x, z - s.z); if (y != null) return y; } return 0; };
  H.ground = (x, z) => Y + up(x, z);
  // the squares: some by themselves, most in twos and threes
  for (const [g, by] of Object.entries(PAVED)) for (const P of J.ground[g] || []) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (const s of SQUARES) {
      const a0 = Math.max(x0, s[0]), a1 = Math.min(x1, s[2]), b0 = Math.max(z0, s[1]), b1 = Math.min(z1, s[3]); if (a0 >= a1 || b0 >= b1) continue; const m = (a1 - a0) * (b1 - b0) * s[4] * by * k;
      for (let i = 0; i < m || r() < m - i; i++) { const x = a0 + r() * (a1 - a0), z = b0 + r() * (b1 - b0); if (inside(x, z, P[0]) && !P.slice(1).some((h) => inside(x, z, h)) && bare(x, z)) some(x, z); }
    }
  }
  tell('squares');
  for (const [x0, z0, x1, z1, m] of LAWNS) for (let i = 0; i < m * k; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (bare(x, z)) some(x, z); }
  tell('lawns');
  J.benches.forEach(([x, z, ry = 0]) => { if (r() < (lite ? 0.1 : 0.42) && free(x, z)) for (const w of r() < 0.5 ? [(r() - 0.5) * 0.3] : [-0.17, 0.17]) H.add(x + Math.cos(ry) * w + Math.sin(ry) * 0.02, z - Math.sin(ry) * w + Math.cos(ry) * 0.02, ry, 'sit', 0.155); });
  tell('benches');
  for (const [P, m, w] of WALKS) { // (in stretches, where the way is clear)
    let run = [], all = []; for (let i = 0; i + 1 < P.length; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), q = Math.ceil(l / 1.5); for (let j = i ? 1 : 0; j <= q; j++) { const p = [P[i][0] + (P[i + 1][0] - P[i][0]) * j / q, P[i][1] + (P[i + 1][1] - P[i][1]) * j / q]; if (free(...p)) run.push(p); else { if (run.length > 3) all.push(run); run = []; } } }
    if (run.length > 3) all.push(run); const L = all.reduce((q, a) => q + a.length, 0); for (const a of all) { const c = m * k * a.length / L; H.stroll(a, Math.floor(c) + (r() < c % 1 ? 1 : 0), w, Y); }
  }
  tell('walks');
  for (const [x, z, m, X, Z, w] of SIGHTS) for (let i = 0; i < m * (lite ? 0.35 : 1); i++) for (let t = 0; t < 8; t++) { const a = x + (r() - 0.5) * w * 2, b = z + (r() - 0.5) * 2.2; if (!bare(a, b)) continue; H.add(a, b, Math.atan2(X - a, Z - b) + (r() - 0.5) * 0.6, i % 3 ? 'photo' : 'stand', Y); break; }
  tell('sights');
  // on the stairs, sitting and standing, and before the two men themselves
  for (const s of stairs) { const east = s.b.landmarkId === 'lincoln_memorial'; for (let i = 0; i < 34 * (lite ? 0.4 : 1); i++) {
    const sit = i % 3 > 0, out = r(), side = (r() * 2 - 1) * (east ? 2.1 : 2.8), rise = east ? 0.2 : 0.1875, e = east ? 5.7 : 5.35, d = e + (Math.floor(out * 8) + 0.5) * rise, x = s.x + (east ? d : side), z = s.z + (east ? side : -d), y = up(x, z); if (!y) continue;
    H.add(x, z, (east ? PI / 2 : PI) + (r() - 0.5) * 0.5 + (sit ? 0 : r() < 0.5 ? PI : 0), sit ? 'sit' : pick(), y + (sit ? 0.02 : 0)); }
  for (let i = 0; i < 10 * (lite ? 0.4 : 1); i++) { const x = s.x + (east ? 0.1 + r() * 2.2 : (r() * 2 - 1) * 1.6), z = s.z + (east ? (r() * 2 - 1) * 1.0 : -2.0 + r() * 1.2), y = up(x, z); if (y) H.add(x, z, east ? -PI / 2 + (r() - 0.5) * 0.7 : (r() - 0.5) * 0.8, i % 2 ? 'photo' : 'stand', y); } }
  tell('stairs');
  // the pavements
  const OUT = [0.62, 0.4, 0.2]; const n0 = H.all.length, cap = lite ? 150 : lean ? 560 : 950; // (how far in from the kerb)
  for (const q of roads) {
    if (q.expressway || q.tunnel || !q.name) continue; const W = STREETS.filter(([re]) => re.test(q.name)); if (!W.length) continue;
    for (const s of [-1, 1]) {
      let run = [], every = 0; const cut = () => { const l = (run.length - 1) * 0.5; if (l > 1.4 && H.all.length - n0 < cap) { const m = l / every * k, c = Math.floor(m) + (r() < m % 1 ? 1 : 0), P = run.filter((_, i) => i % 4 === 0 || i === run.length - 1); if (c) H.stroll(P, c, 0.16, Y); } run = []; };
      let t = 0; for (let i = 0; i + 1 < q.points.length; i++) {
        const [p, e] = [q.points[i], q.points[i + 1]], l = Math.hypot(e[0] - p[0], e[1] - p[1]); if (l < 1e-6) continue; const X = (e[0] - p[0]) / l, Z = (e[1] - p[1]) / l;
        for (; t < l; t += 0.5) { const cx = p[0] + X * t, cz = p[1] + Z * t, w = W.find(([, b]) => cx > b[0] && cx < b[2] && cz > b[1] && cz < b[3]); let x = 0, z = 0; const ok = w && OUT.some((e) => { const o = s * (q.width / 2 + e); x = cx - Z * o; z = cz + X * o; return free(x, z); }); if (!ok) { cut(); continue; } if (run.length && Math.hypot(run[run.length - 1][0] - x, run[run.length - 1][1] - z) > 0.9) cut(); every = w[2]; run.push([x, z]); }
        t -= l;
      }
      cut();
    }
  }
  tell('pavements'); return n;
}
