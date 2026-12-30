// The people of San Francisco's streets, by townPeople.js (the festival's nine Meshy characters): on Union Square and the other squares, on
// Pier 39 and before the sea lions, at the Ferry Plaza's market, in the queue for the cable car, up and down the pavements that are full by
// day. Where they stand comes from the survey (assets/levels/sf_parks.json: its paving, its benches) and the streets.
const PI = Math.PI;

// How many to a square unit (25 square metres) of paving: [x0, z0, x1, z1, share, on the grass]
const SQUARES = [
  [-66, 103, -40, 122, 0.3, 0], [-112, -183, -85, -164, 0.12, 0.05], [-24, -51, -7, -31, 0.3, 0], [-184, 270, -146, 300, 0.12, 0], [-68, 183, -56, 194, 0.3, 0],
  [150, -66, 195, -20, 0.1, 0.03], [176, -56, 188, -40, 0.2, 0], [205, -58, 231, -18, 0.2, 0], [48, -230, 66, -205, 0.1, 0.03], [18, 165, 56, 204, 0.12, 0.07], [14, 144, 34, 166, 0.16, 0], [36, 200, 76, 227, 0.07, 0.02],
  [-246, 282, -217, 319, 0.06, 0.02], [-352, -335, -286, -293, 0.07, 0.02], [244, 10, 283, 68, 0.07, 0.03], [88, -111, 106, -90, 0.08, 0.03], [-141, 11, -130, 27, 0.12, 0.03], [-20, 13, -3, 29, 0.1, 0], [185, 58, 210, 83, 0.12, 0.06],
  [-80, -345, -54, -327, 0.16, 0.04], [-137, -352, -90, -336, 0.2, 0.03], [290, 318, 300, 330, 0.3, 0], [246, 300, 300, 330, 0.12, 0], [34, -56, 46, -43, 0.14, 0.06], [255, 358, 308, 392, 0.03, 0.02], [280, 255, 303, 302, 0.05, 0.02], [291, 167, 303, 218, 0.07, 0.02], [138, -76, 166, -55, 0.05, 0.03],
];
const PAVED = { slab: 1, brick: 1, plaza: 1, deck: 1, path: 0.7, gravel: 0.5, court: 0.12, play: 0.25, lawn: -1, turf: -1 };
// The round flower beds before Pier 39 (sfShore.js pier39)
const BEDS = [[-7.4, 0.4, 1.25], [2.2, 0.9, 1.4], [6.4, 0.2, 1.1], [-0.2, 1.5, 0.7]];
// The pavements that are full: [names, box, one in how many units]
const WALKS = [
  [/^Grant Avenue$/, [-60, -112, 0, 52], 2.2], [/^Stockton Street$/, [-100, -115, -45, -8], 1.9], [/^(Powell|Geary|Post|Stockton) Street$/, [-95, 85, -5, 190], 3], [/^(Sutter Street|Grant Avenue|Maiden Lane|O'Farrell Street|Ellis Street)$/, [-95, 50, 10, 150], 5],
  [/^Market Street$/, [-190, -30, 180, 300], 5], [/^Columbus Avenue$/, [-190, -250, -10, -80], 4.5], [/^(Broadway|Green Street|Vallejo Street|Union Street)$/, [-110, -170, 0, -90], 7], [/^(Jefferson|Beach) Street$/, [-320, -345, -110, -290], 3], [/^(Taylor|Mason|Hyde) Street$/, [-270, -345, -180, -285], 5],
  [/^(Washington|Clay|Jackson|Pacific|Sacramento) (Street|Avenue)$/, [-70, -100, 0, -5], 6], [/^(Montgomery|Kearny|Sansome|California|Pine|Bush|Battery) Street$/, [-30, -60, 130, 60], 8], [/^(Mission|2nd|3rd|1st|Fremont|New Montgomery|Howard) Street$/, [20, 20, 200, 200], 8],
  [/^(Polk|Larkin|Hayes) Street$/, [-330, -150, -180, 330], 9], [/^(Turk|Eddy|Ellis|Jones|Leavenworth|Taylor|Golden Gate) (Street|Avenue)$/, [-200, 130, -80, 270], 8], [/^(Union|Chestnut|Hyde) Street$/, [-330, -260, -190, -140], 9], [/^King Street$/, [180, 290, 290, 345], 4], [/^(4th|3rd|Townsend|Brannan) Street$/, [120, 180, 290, 345], 10], [/^Leavenworth Street$/, [-245, -205, -225, -190], 2],
];

/** Everyone. people: TownPeople; J: the survey; free(x, z): no house, no lane, no water there; deck(x, z): how high a pier is there. -> how many */
export function peopleTown({ people: H, J, roads, parks, lite, lean, free, deck, buildings, inside }) {
  const k = lite ? 0.2 : lean ? 0.6 : 1, r = () => H._r(), pick = () => (r() < 0.72 ? 'stand' : r() < 0.6 ? 'hold' : 'photo'), top = (x, z) => 0.045 + (deck(x, z) || 0);
  const share = (x, z) => SQUARES.find(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
  const lone = (x, z, ry, pose = pick()) => { if (free(x, z)) H.add(x, z, ry, pose, top(x, z)); };
  const W = (x, z, ry) => (u, v) => [x + Math.cos(ry) * u + Math.sin(ry) * v, z - Math.sin(ry) * u + Math.cos(ry) * v], F = W(-97.5, -342.6, -0.13), n = {}, tell = (what) => { n[what] = H.all.length - (n.all || 0); n.all = H.all.length; };
  // the squares: some by themselves, most in twos and threes, some on their way across
  const beds = [J.ground.bed, J.ground.water, J.base.bed].flatMap((l) => l?.g || []).filter((P) => SQUARES.some((s) => P[0][0][0] > s[0] && P[0][0][0] < s[2] && P[0][0][1] > s[1] && P[0][0][1] < s[3])), rounds = BEDS.map(([u, v, R]) => [...F(u, v), R + 0.15]);
  const bare = (x, z) => free(x, z) && !beds.some((P) => inside(x, z, P[0])) && !rounds.some(([a, b, R]) => (a - x) ** 2 + (b - z) ** 2 < R * R);
  for (const [g, by] of Object.entries(PAVED)) for (const P of [...(J.ground[g]?.g || []), ...(J.base[g]?.g || []), ...(g === 'slab' ? parks.filter((p) => p.surface === 'paved' || p.surface === 'pier').map((p) => [p.polygon]) : [])]) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const S = SQUARES.filter((s) => s[0] < x1 && s[2] > x0 && s[1] < z1 && s[3] > z0); if (!S.length) continue;
    for (const s of S) {
      const a0 = Math.max(x0, s[0]), a1 = Math.min(x1, s[2]), b0 = Math.max(z0, s[1]), b1 = Math.min(z1, s[3]), n = (a1 - a0) * (b1 - b0) * (by < 0 ? s[5] : s[4] * by) * k / 2.1; // (a try is two people, often)
      for (let i = 0; i < n || r() < n - i; i++) { const x = a0 + r() * (a1 - a0), z = b0 + r() * (b1 - b0); if (!inside(x, z, P[0]) || P.slice(1).some((h) => inside(x, z, h)) || !bare(x, z)) continue; const m = r(); if (m < 0.3) H.add(x, z, r() * 6.28, pick(), top(x, z)); else H.knot(x, z, m < 0.75 ? 2 : m < 0.93 ? 3 : 4, top(x, z)); }
    }
  }
  tell('squares');
  // on the benches
  for (const [x, z, ry = 0] of J.bench || []) if (r() < (lite ? 0.12 : 0.5) * (share(x, z) ? 1 : 0.5) && free(x, z)) for (const w of r() < 0.5 ? [(r() - 0.5) * 0.3] : [-0.17, 0.17]) H.add(x + Math.cos(ry) * w + Math.sin(ry) * 0.02, z - Math.sin(ry) * w + Math.cos(ry) * 0.02, ry, 'sit', 0.155 + (deck(x, z) || 0));
  tell('benches');
  // across the squares
  const cross = (P, n, w) => { const l = P.filter(([x, z]) => free(x, z)); if (l.length === P.length) H.stroll(P, Math.max(1, Math.round(n * k)), w, top(...P[0])); };
  cross([[-62.5, 117.5], [-52, 113.6], [-43.5, 114.2]], 10, 0.6); cross([[-60, 107.8], [-52.5, 112.6], [-44.5, 117.2]], 8, 0.5);
  // the queue for the cable car at Powell and Market, round its turntable, and the lookers-on; the two at the wharf
  for (const [x, z, n] of [[-56.4, 183.3, 46], [-294.4, -311.8, 24], [-189.05, -271.2, 16]]) for (let i = 0, m = n * (lite ? 0.35 : 1); i < m; i++) { const t = 0.4 + i * 0.235 + r() * 0.1, R = 2.25 + i * 0.028 + r() * 0.12, X = x + Math.sin(t) * R, Z = z + Math.cos(t) * R; if (free(X, Z)) H.add(X, Z, i % 4 ? t + PI + (r() - 0.5) * 0.7 : t + PI / 2, i % 5 === 0 ? 'photo' : i % 3 ? 'stand' : 'hold', 0.045); }
  tell('cable car');
  // Pier 39: along the way between the shops, at the carts, and at the rail before the sea lions
  const P = W(-103.5, -381.2, 0.325), Y = deck(...P(0, 10)) || 0.8, pier = buildings.find((b) => b.landmarkId === 'pier_39' || b.id === 'pier_39');
  { const from = H.all.length; H.stroll([P(0, 26), P(0.2, 12), P(-0.2, 0), P(0, -10.5)], Math.round(84 * k), 0.62, Y + 0.03); H.stroll([P(-0.6, 26), P(-0.6, 16)], Math.round(14 * k), 0.4, Y + 0.03); if (pier) for (const q of H.all.slice(from)) q.on = pier; }
  if (pier) for (let i = 0, m = 30 * (lite ? 0.35 : 1); i < m; i++) { const v = -16 + (i + r() * 0.8) * 19 / m, [x, z] = P(-11.25 + r() * 0.5, v); H.add(x, z, Math.atan2(-125.5 - x, -391 - z) + (r() - 0.5) * 0.5, i % 3 ? 'photo' : 'stand', Y + 0.03); H.all[H.all.length - 1].on = pier; }
  for (let i = 0, n = 70 * k; i < n; i++) { const [x, z] = F(-10.5 + r() * 21, -2.4 + r() * 4.6); if (bare(x, z)) H.knot(x, z, 1 + Math.floor(r() * 3.4), top(x, z)); }
  { const [x, z] = F(-2.9, -1.2); for (let i = 0; i < 9 * (lite ? 0.4 : 1); i++) { const t = i * 0.7 + r() * 0.3, X = x + Math.sin(t) * 2.1, Z = z + Math.cos(t) * 2.1; lone(X, Z, t + PI, i % 2 ? 'photo' : 'stand'); } } // (round the crab)
  tell('pier 39');
  // the crooked block of Lombard Street, from its foot and from its head; Coit Tower's terrace; the Dragon Gate; the sails of the ballpark
  for (const [x, z, n, X, Z, w] of [[-238.2, -199.6, 12, -252, -201.5, 2.4], [-263.9, -202.4, 9, -250, -199, 1.6], [-20.5, -212.5, 10, -10, -230, 3], [-1.4, 53.5, 7, -2.6, 46, 1.8], [186.5, -44.8, 9, 194, -55.8, 3], [259.5, -28, 6, 300, -20, 2]]) for (let i = 0; i < n * (lite ? 0.35 : 1); i++) for (let t = 0; t < 8; t++) { const a = x + (r() - 0.5) * w * 2, b = z + (r() - 0.5) * w * 2; if (!free(a, b)) continue; H.add(a, b, Math.atan2(X - a, Z - b) + (r() - 0.5) * 0.6, i % 3 ? 'photo' : 'stand', top(a, b)); break; }
  tell('sights');
  // the pavements
  const OUT = [0.62, 0.3, 0.05, -0.25, -0.5]; // (how far in from the kerb: where a wall stands close, on the pavement built out before it)
  let n0 = H.all.length; const cap = lite ? 150 : lean ? 620 : 1050;
  for (const q of roads) {
    if (q.expressway || q.tunnel || !q.name) continue; const W = WALKS.filter(([re]) => re.test(q.name)); if (!W.length) continue;
    for (const s of [-1, 1]) {
      let run = [], every = 0; const cut = () => { const l = (run.length - 1) * 0.5; if (l > 1.4 && H.all.length - n0 < cap) { const m = l / every * k, c = Math.floor(m) + (r() < m % 1 ? 1 : 0), P = run.filter((_, i) => i % 4 === 0 || i === run.length - 1); if (c) H.stroll(P, c, 0.16, top(...P[P.length >> 1])); } run = []; };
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
