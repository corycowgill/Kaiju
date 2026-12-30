// What stands at street level of New York's landmark models: the flat stretches of dark glass between their piers, side by side, so that
// doors, shop windows and lobbies can be hung there (src/levels/nycTowerFeet.js draws them).
//   node tools/nyc_feet.mjs [--png <folder>] <landmark id> ..      writes src/levels/nycFeet.js (all the ids named, or the ones in it already)
// Each side of a model is looked at straight on (its depth and its colour, eight samples a metre, the lowest eight metres); a stretch
// is kept if it is one plane, 1.4 m wide or more, dark, and starts at the pavement. Units in the table: tenths of a metre, in the model's frame.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(path.join(R, 'package.json')), sharp = require('sharp');
const { MeshoptDecoder } = await import(pathToFileURL(path.join(R, 'assets/vendor/three-0.160.0/examples/jsm/libs/meshopt_decoder.module.js'))); await MeshoptDecoder.ready;
const OUT = path.join(R, 'src/levels/nycFeet.js'), args = process.argv.slice(2), pi = args.indexOf('--png'), png = pi < 0 ? null : args.splice(pi, 2)[1];
const { NYC_LANDMARK_GLBS } = await import(pathToFileURL(path.join(R, 'src/levels/nycManifest.js')));
const ids = args.length ? args : Object.keys((await import(pathToFileURL(OUT))).FEET);
const CT = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 1], 5126: [4, 'getFloat32', 1] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const PM = 8, HM = 8, SIDE = { s: (x, y, z) => [x, y, z], n: (x, y, z) => [-x, y, -z], e: (x, y, z) => [-z, y, x], w: (x, y, z) => [z, y, -x] };

async function model(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const views = j.bufferViews.map((v) => { const e = v.extensions?.EXT_meshopt_compression; if (!e) return { d: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), s: v.byteStride }; const t = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(t, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter); return { d: t, s: e.byteStride }; });
  const acc = (i) => { const a = j.accessors[i], v = views[a.bufferView], [size, get, one] = CT[a.componentType], k = NC[a.type], st = v.s || size * k, o = new Float32Array(a.count * k), dv = new DataView(v.d.buffer, v.d.byteOffset, v.d.byteLength); for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) o[q * k + c] = dv[get]((a.byteOffset || 0) + q * st + c * size, true) / (a.normalized ? one : 1); return o; };
  const img = async (i) => { const t = j.textures?.[i]; if (!t) return null; const q = await sharp(Buffer.from(views[j.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView].d)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: q.data, w: q.info.width, h: q.info.height }; };
  const out = [];
  for (const nd of j.nodes) { if (nd.mesh === undefined) continue; const s = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0]; for (const p of j.meshes[nd.mesh].primitives) { const P = acc(p.attributes.POSITION); for (let i = 0; i < P.length; i++) P[i] = P[i] * s[i % 3] + t[i % 3]; const pb = j.materials?.[p.material]?.pbrMetallicRoughness || {}; out.push({ P, I: acc(p.indices), U: p.attributes.TEXCOORD_0 === undefined ? null : acc(p.attributes.TEXCOORD_0), tx: pb.baseColorTexture ? await img(pb.baseColorTexture.index) : null, tt: pb.baseColorTexture?.extensions?.KHR_texture_transform, f: pb.baseColorFactor || [1, 1, 1, 1] }); } }
  return out;
}
/** One side straight on: depth and brightness on a grid. */
function look(tris, to) {
  const V = tris.map(({ P }) => { const o = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) o.set(to(P[i], P[i + 1], P[i + 2]), i); return o; });
  let x0 = 1e9, x1 = -1e9; for (const v of V) for (let i = 0; i < v.length; i += 3) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); }
  const W = Math.ceil((x1 - x0) * PM), H = HM * PM, Z = new Float32Array(W * H).fill(-1e9), L = new Uint8Array(W * H);
  tris.forEach(({ I, U, tx, tt, f }, k) => { const v = V[k]; for (let i = 0; i < I.length; i += 3) {
    const c = [I[i], I[i + 1], I[i + 2]], X = c.map((q) => (v[q * 3] - x0) * PM), Y = c.map((q) => (HM - v[q * 3 + 1]) * PM), D = c.map((q) => v[q * 3 + 2]), ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (ar > -1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(H - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(W - 1, Math.max(...X)); x++) {
      const px = x + 0.5, py = y + 0.5, w1 = ((px - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (py - Y[0])) / ar, w2 = ((X[1] - X[0]) * (py - Y[0]) - (px - X[0]) * (Y[1] - Y[0])) / ar, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const d = w0 * D[0] + w1 * D[1] + w2 * D[2]; if (d <= Z[y * W + x]) continue; Z[y * W + x] = d; let g = 200 * (f[0] * 0.3 + f[1] * 0.6 + f[2] * 0.1);
      if (tx && U) { let u = w0 * U[c[0] * 2] + w1 * U[c[1] * 2] + w2 * U[c[2] * 2], q = w0 * U[c[0] * 2 + 1] + w1 * U[c[1] * 2 + 1] + w2 * U[c[2] * 2 + 1]; if (tt) { u = u * (tt.scale?.[0] ?? 1) + (tt.offset?.[0] || 0); q = q * (tt.scale?.[1] ?? 1) + (tt.offset?.[1] || 0); } u -= Math.floor(u); q -= Math.floor(q); const o = (Math.min(tx.h - 1, Math.floor(q * tx.h)) * tx.w + Math.min(tx.w - 1, Math.floor(u * tx.w))) * 3; g = tx.d[o] * 0.3 + tx.d[o + 1] * 0.6 + tx.d[o + 2] * 0.1; }
      L[y * W + x] = g; } } });
  return { x0, W, H, Z, L };
}
const table = {};
for (const id of ids) {
  const def = NYC_LANDMARK_GLBS.find((g) => g.id === id); if (!def) { console.log('no model', id); continue; }
  const tris = await model(path.join(R, 'assets/buildings/nyc', def.file)), sides = {};
  for (const [k, to] of Object.entries(SIDE)) {
    const { x0, W, H, Z, L } = look(tris, to), at = (x, m) => (H - 1 - Math.floor(m * PM)) * W + x, runs = [];
    let front = -1e9; for (let x = 0; x < W; x++) front = Math.max(front, Z[at(x, 1.6)]);
    for (let x = 0; x < W;) {
      const d = Z[at(x, 1.6)]; let e = x; while (e + 1 < W && Math.abs(Z[at(e + 1, 1.6)] - d) < 0.05) e++;
      const w = (e - x + 1) / PM, m = (x + e) >> 1;
      if (d > front - 14 && w >= 1.4 && Math.abs(Z[at(m, 0.3)] - d) < 0.4) {
        let h = 1.6; while (h < HM - 0.2 && Math.abs(Z[at(m, h + 0.125)] - d) < 0.06) h += 0.125;
        let s = 0, n = 0; for (let y = 0.8; y < Math.min(h, 3.4); y += 0.25) for (let u = x + 1; u < e; u += 2) { s += L[at(u, y)]; n++; }
        const lum = s / Math.max(1, n); runs.push([x0 + x / PM, x0 + (e + 1) / PM, d, h, lum]);
      }
      x = e + 1;
    }
    sides[k] = runs.filter((r) => r[4] < 95).map(([a, b, d, h]) => [a, b, d, h].map((v) => Math.round(v * 10)));
    if (png) { const C = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = Z[i] < -1e8 ? 160 : L[i]; for (const [a, b, , h, l] of runs) for (let x = Math.round((a - x0) * PM); x < (b - x0) * PM; x++) for (const y of [0.2, Math.min(h, 7.7)]) { const o = at(Math.min(W - 1, x), y) * 3; C[o + (l < 95 ? 1 : 0)] = 255; } await sharp(C, { raw: { width: W, height: H, channels: 3 } }).png().toFile(path.join(png, `${id}_${k}.png`)); }
  }
  let lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const { P } of tris) for (let i = 0; i < P.length; i += 3) for (const q of [0, 1]) { lo[q] = Math.min(lo[q], P[i + q * 2]); hi[q] = Math.max(hi[q], P[i + q * 2]); }
  sides.c = [0, 1].map((q) => Math.round((lo[q] + hi[q]) * 5)); // (the middle of its box, which is what the game sets it down by)
  table[id] = sides; console.log(id.padEnd(26), Object.entries(sides).filter(([k]) => k !== 'c').map(([k, r]) => k + ' ' + r.length + '/' + Math.round(r.reduce((s, q) => s + q[1] - q[0], 0) / 10) + 'm').join('  '));
}
fs.writeFileSync(OUT, `// Made by tools/nyc_feet.mjs from the models themselves: do not edit. By landmark and side (s: the model's front, +z; e: +x; n: back; w: -x), the\n// flat stretches of dark glass at the pavement: [from, to (left to right, seen from outside), how far out, how high]; c: the middle of the model's box. Tenths of a metre.\nexport const FEET = {\n${Object.entries(table).map(([id, s]) => `  ${id}: ${JSON.stringify(s).replace(/"/g, '')},`).join('\n')}\n};\n`);
