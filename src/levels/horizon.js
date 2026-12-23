// What lies past the last streets of a city: its mountains, and the streets painted on the ground out there.
//
// The mountains. Each city had its own copy of this, drawing every range as a row of pointed tents of one height at both
// ends: from a roof one saw a flat bar with sharp corners hanging over the ground, sky below it. A range now
//  - runs out into the plain at its two ends, and its foot melts into the air (it is drawn see-through there, so whatever
//    colour the sky has at that bearing, noon or dusk, is the colour of its haze),
//  - rides with the eye in height as well: mountains sixty kilometres off stand on the horizon from the street and from a
//    roof alike,
//  - has a ridge line made of long spurs and small ones, and slopes the sun lights from its own side.
import * as THREE from 'three';

const R0 = 1400, D2R = Math.PI / 180; // (inside the 1500 u sky, which rides with the camera like this does)
const _hash = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const _noise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return _hash(i, s) * (1 - u) + _hash(i + 1, s) * u; };
/** -1..1, three octaves (no finer than the columns the ridge is drawn in: finer, it was a row of vertical smears). */
const _fbm = (x, s) => { let a = 0.57, v = 0, f = 1; for (let o = 0; o < 3; o++) { v += a * (_noise(x * f, s + o * 17) * 2 - 1); a *= 0.5; f *= 2.1; } return v; };
const _ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * ranges: [{ from, to (bearings, degrees clockwise from north), peaks: [[bearing, height, half width], ...], base (the height
 * between them), rough (0..1, how broken the ridge is), clear (0..1, how much of it the haze leaves), snow (the height from
 * which it lies, or none), cone (a volcano: { at, h, half, flat }, its flanks hollow, its top rounded), ends (degrees over
 * which it runs out) }]. Heights in u at 1400 u: 24 u is one degree.
 * tones: { rock, forest, snow }; az: the sun's bearing [x, z] (the look's).
 */
export function horizonMesh(name, ranges, { rock, forest, snow = 0xf4f6fa, az = [1, 0] }) {
  const pos = [], col = [], idx = [], cR = new THREE.Color(rock), cF = new THREE.Color(forest), cS = new THREE.Color(snow), c = new THREE.Color();
  const sl = Math.hypot(az[0], az[1]) || 1, sx = az[0] / sl, sz = az[1] / sl;
  const HILLS = [1, 0.9, 0.8, 0.68, 0.55, 0.42, 0.28, 0.14, -0.1], PEAK = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.63, 0.56, 0.49, 0.42, 0.34, 0.24, 0.1, -0.1]; // (rows down a slope: shares of the ridge's height)
  ranges.forEach((g, gi) => {
    const ROWS = g.cone ? PEAK : HILLS, step = g.cone ? 0.11 : 0.17, N = Math.max(8, Math.round((g.to - g.from) / step)), ends = g.ends ?? Math.min(9, (g.to - g.from) * 0.3), seed = gi * 41 + 7;
    const ridge = (b) => {
      let e = (g.base || 0) ** 4;
      for (const [pb, ph, pw] of g.peaks || []) { const t = Math.abs(b - pb) / pw; if (t < 1) e += (ph * (1 - t * t) ** 1.5) ** 4; }
      e = e ** 0.25;
      let y = e * (1 + (g.rough ?? 0.3) * _fbm(b * 0.42, seed));
      if (g.cone) {
        const t = Math.abs(b - g.cone.at) / g.cone.half, flat = g.cone.flat ?? 0.03;
        if (t < 1) y = Math.max(y, g.cone.h * (1 - Math.max(0, Math.sqrt(t * t + flat * flat) - flat)) ** 1.95 * (1 + 0.035 * _fbm(b * 1.3, seed + 5) * Math.min(1, t * 6)));
      }
      return y * _ease(g.from, g.from + ends, b) * _ease(g.to, g.to - ends, b);
    };
    const i0 = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const b = g.from + (g.to - g.from) * i / N, a = b * D2R, sa = Math.sin(a), ca = Math.cos(a), y = ridge(b);
      const run = Math.max(0, Math.min(1, y / 10)); // (as it runs out it thins)
      for (const v of ROWS) {
        const h = v < 0 ? -8 : y * v;
        // spurs come down from the ridge, spreading as they go: which way each faces, by the sun
        const s = (q) => _fbm(q * 0.55 + (1 - v) * 0.7 * (_hash(gi, 3) - 0.5), seed + 23) * (0.55 + 0.9 * (1 - v)), spur = (s(b + 0.4) - s(b - 0.4)) * 2.6;
        // (a volcano's fan out from its summit, and its flanks face away to either side: with a range's, which run straight
        //  down, there was a pale oblong set in the snow)
        let fan = spur;
        if (g.cone) {
          const f = Math.max(0, Math.min(1, h / g.cone.h)), u = Math.max(-1.6, Math.min(1.6, (b - g.cone.at) / (g.cone.half * (1 - f ** 0.51) + 1.1))), r = (q) => _fbm(q * 2.6 + f * 0.5, seed + 23);
          fan += (-0.75 * u + (r(u + 0.1) - r(u - 0.1)) * 1.5 * (1 - 0.6 * f) - spur) * (1 - _ease(0.85, 1.35, Math.abs(u)));
        }
        const turn = Math.max(-1.6, Math.min(1.6, fan));
        const nx = -sa - turn * ca, nz = ca - turn * sa, nl = Math.hypot(nx, nz), lit = Math.max(0, (nx * sx + nz * sz) / nl);
        const white = g.snow ? _ease(g.snow - 9, g.snow + 5, h + (g.cone ? 13 : 9) * _fbm(b * (g.cone ? 0.85 : 0.5) + h * 0.03, seed + 31) + 9 * (0.5 - lit)) : 0, wood = 1 - _ease(12, 46, h);
        c.copy(cR).lerp(cF, wood * 0.75).lerp(cS, white).multiplyScalar(0.72 + 0.5 * lit);
        pos.push(sa * R0, h, -ca * R0);
        col.push(c.r, c.g, c.b, v < 0 ? 0 : run * (g.clear ?? 0.5) * (0.12 + 0.88 * _ease(0, 34, h)) * (1 + (g.cone ? 0.25 : 0.1) * white));
      }
      if (i) {
        const n = ROWS.length, p = i0 + (i - 1) * n, q = p + n;
        for (let k = 0; k + 1 < n; k++) idx.push(p + k, p + k + 1, q + k, q + k, p + k + 1, q + k + 1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = -1; m.matrixAutoUpdate = false; m.name = name;
  // (three computes the model-view matrix after onBeforeRender: about the camera, every draw)
  m.onBeforeRender = (r, s, cam) => { const e = cam.matrixWorld.elements; m.matrixWorld.makeTranslation(e[12], e[13] - 6, e[14]); };
  return m;
}

/**
 * The ground past the edge: streets, pavements and lots painted on it, one tile of 2 blocks across by 4 along, laid on
 * downtown's grid. (It was 8 to 12 pixels to the unit, pale squares with green ovals for trees: from the last street of the
 * map one looked at a board game. The trees out there stand now, outskirts.js outskirtTrees, and the lots differ.)
 * o: rects [[x0, x1, z0, z1]], islands (polygons laid over the far water, all of them past the edge), toU, toV (a place
 * along and across the grid), BU, BV (a block with its street), ST (the street), lawn (what grows on an open lot).
 */
export function outerGround({ rects, islands = [], toU, toV, BU, BV, ST, lawn = '#56633f', seed = 1, polygonGeom = null }) {
  const TV = BV * 2, TU = BU * 4, TS = 1024, pv = TS / TV, pu = TS / TU, rnd = ((n) => () => _hash(n++, seed + 0.5))(1);
  const cv = document.createElement('canvas'); cv.width = cv.height = TS;
  const g = cv.getContext('2d');
  const box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x * pv, y * pu, w * pv, h * pu); };
  box('#55565a', 0, 0, TV, TU);
  for (let i = 0; i < 2; i++) box('#b29a4e', i * BV - 0.06, 0, 0.12, TU);
  for (let j = 0; j < 4; j++) for (let t = 0.6; t < TV; t += 5) box('#b29a4e', t, j * BU - 0.07, 1.8, 0.14);
  // (dashes on the long streets break at the junctions)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) box('#55565a', i * BV - ST / 2, j * BU - ST / 2, ST, ST);
  const LOTS = ['#77756f', '#6b6a68', '#807d77', '#5f6063', '#716d66', '#696a68'];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    const x = i * BV + ST / 2, y = j * BU + ST / 2, w = BV - ST, h = BU - ST, W = 0.95;
    box('#a5a19a', x, y, w, h); box('#8f8c87', x + 0.14, y + 0.14, w - 0.28, h - 0.28); // kerb, pavement
    // lots back to back, each with a ground of its own
    for (const row of [0, 1]) {
      const y0 = y + W + row * (h - 2 * W) / 2, lh = (h - 2 * W) / 2, n = 3 + Math.floor(rnd() * 3), cuts = Array.from({ length: n - 1 }, (_, k) => (k + 1 + (rnd() - 0.5) * 0.5) / n);
      [0, ...cuts].forEach((c0, k) => {
        const x0 = x + W + c0 * (w - 2 * W), lw = ((cuts[k] ?? 1) - c0) * (w - 2 * W), r = rnd();
        box(r < 0.24 ? lawn : LOTS[Math.floor(rnd() * LOTS.length)], x0, y0, lw, lh);
        if (r > 0.62) for (let t = 0.5; t < lw - 0.4; t += 1) box('#a9a9a4', x0 + t, y0 + (row ? 0.4 : lh - 2.2), 0.09, 1.8); // a yard with bays for cars
        box('#55534f', x0, y0, 0.08, lh); box('#55534f', x0, y0 + (row ? 0 : lh - 0.08), lw, 0.08); // walls and fences
      });
    }
  }
  // wear and oil, so that no two units are one flat colour (soft at the rim: seen from the street, hard ones are bubbles)
  for (let k = 0; k < 900; k++) {
    const x = rnd() * TS, y = rnd() * TS, r = 14 + rnd() * rnd() * 90, tone = rnd() < 0.55 ? '16,17,20' : '232,228,220', a = 0.02 + rnd() * 0.035;
    for (const ox of [0, x < 110 ? TS : x > TS - 110 ? -TS : 0]) for (const oy of [0, y < 110 ? TS : y > TS - 110 ? -TS : 0]) {
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      q.addColorStop(0, `rgba(${tone},${a})`); q.addColorStop(0.5, `rgba(${tone},${a * 0.5})`); q.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let k = 0; k < 9000; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'; g.fillRect(rnd() * TS, rnd() * TS, 1 + rnd() * 2, 1 + rnd() * 2); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  const pos = [], uv = [], idx = [];
  for (const [x0, x1, z0, z1] of rects) {
    if (x1 <= x0 || z1 <= z0) continue;
    const i0 = pos.length / 3;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) pos.push(x, 0.03, z);
    idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  for (const poly of islands) {
    const pg = polygonGeom(poly, 0.24, 1), i0 = pos.length / 3;
    pos.push(...pg.attributes.position.array); for (const i of pg.index.array) idx.push(i + i0);
    pg.dispose();
  }
  for (let i = 0; i < pos.length; i += 3) uv.push(toV(pos[i], pos[i + 2]) / TV, -toU(pos[i], pos[i + 2]) / TU);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, fog: true }));
  m.userData.outerGround = true;
  m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}
