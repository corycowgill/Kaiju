// Gorrak's atomic breath, start to finish. In its beats:
//  charge (0.4 s): the spikes of his back light up one after another from the tail to the nape, each a blade of light
//    wreathed in its own fire, with a star as it catches and small arcs jumping between them. (From the
//    game's camera, behind him, that is what tells the player it is coming; the gather at the jaws is powerVfx.js charge.)
//  breath (out of the jaws for as long as it burns, wherever they are by now): a white-hot core, its own green round it,
//    a torn emerald sheath, three threads wound round that and widening, rags of fire licking off, sparks; under it the
//    street splits and burns, over water it steams
//  detonation where it lands: powerVfx.js atomicDetonation (crack, fireball, front, cap and stem), a glowing mark
//  after: the light runs out through the tips of the spikes, steam off his back, smoke along the way it went
// The ultimate, ATOMIC DEVASTATION, is the same act twice as wide with a cloud to match (game.js _ultimateBreath).
// Gameplay fires through onDetonate, once, when the head of the breath arrives.
//
// All of it is the powers' kit (kaijuPowers.js powerKit): pooled ribbons and cards, no programs or buffers of its own.
import * as THREE from 'three';
import { spawn as spawnVFX, registerBuilder, placeScorch, acquirePooledLight } from './vfx.js';
import { trail, randStable as rs } from './powerVfx.js';
import { powerKit } from './kaijuPowers.js';
import { LEGACY_VFX } from './quality.js';
import { bigLens } from './kaijuPowers.js';

const { KaijuFx, cloud, ribbon, hurl, over, env, cl, sm, glow, glint, burst, flare, smoke, dust, DUST, mark } = powerKit;
const TAU = Math.PI * 2;
const SLOTS = 3;                    // breath cooldown 6 s vs ~3 s per breath, and the ultimate's
const CHARGE = 0.4;
const TRAVEL_SPEED = 420;           // u/s -> 0.3-0.45 s to 125-190u
const HOLD = 0.5, OUT = 0.36;       // burns on after it lands, then narrows and goes out

// ---- his back -------------------------------------------------------------
// Twenty-two of its spikes, tail to nape: foot and tip in the model's bind pose (u, the body 31.9 high, facing +z).
// They are found again as vertices of whatever copy of the model is loaded (nearest to these), and followed as its skin moves.
const SPIKES = [
  0.1, 11.9, -11.4, 0, 11.6, -13.6, -1.2, 13, -9.1, -1.7, 12.9, -11.3, 0.9, 14.2, -8.3, 0.8, 14.1, -11.1, 0, 15.8, -7.5, 0, 14.9, -12.7,
  1.4, 16.2, -6.6, 2.1, 15.6, -10.6, -0.8, 17.2, -6.5, -1.1, 16.7, -9.4, 0.1, 18.7, -7.4, -0.4, 18.2, -11.4, -3.2, 19.2, -4.9, -4.8, 18.3, -9.2,
  3.3, 19.2, -4.8, 4.8, 18.3, -9.2, 0.4, 20.9, -5.6, 2.1, 20.8, -11.6, -2.6, 20.2, -4.9, -3.7, 21.3, -10.3, 3.1, 22.3, -4.4, 4.8, 23.1, -8.9,
  -2.4, 22.3, -4.7, -4.4, 22.5, -11.9, 0.4, 23.1, -5.2, 1.1, 27.1, -10.3, -3.6, 23.7, -4.1, -5.8, 25.6, -9.6, 2.6, 24, -3.9, 4.7, 27.1, -9,
  -0.5, 25.1, -4, -0.7, 28.9, -10.5, 1.5, 24.7, -3.9, 3.2, 29, -10.4, -2.3, 25.9, -2.5, -4.5, 30.1, -8.3, 2.5, 25.1, -3.1, 4.7, 29.2, -8.4,
  -2.3, 26.7, -1, -3.1, 29.5, -3.3, 2.3, 26.7, -1, 3, 29.4, -3.3,
];
const BIND = { min: [-11.8, 0, -13.6], size: [23.6, 31.9, 27.2] };
const N = SPIKES.length / 6;
const _backs = new WeakMap(); // geometry -> its vertices for foot, tip, foot, tip...
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

/** { mesh, at } of the body under root, or null (a stand-in without a skin). */
function backOf(root) {
  let mesh = null;
  root?.traverse?.((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) return null;
  let at = _backs.get(mesh.geometry);
  if (!at) {
    const g = mesh.geometry, P = g.attributes.position, n = P.count, X = new Float32Array(n * 3);
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, lo = b.min.toArray(), hi = b.max.toArray();
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) X[i * 3 + c] = BIND.min[c] + (P.getComponent(i, c) - lo[c]) / Math.max(1e-6, hi[c] - lo[c]) * BIND.size[c];
    at = new Uint32Array(N * 2);
    for (let k = 0; k < N * 2; k++) {
      const x = SPIKES[k * 3], y = SPIKES[k * 3 + 1], z = SPIKES[k * 3 + 2];
      let best = Infinity;
      for (let i = 0, o = 0; i < n; i++, o += 3) { const dx = X[o] - x, dy = X[o + 1] - y, dz = X[o + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; at[k] = i; } }
    }
    _backs.set(g, at);
  }
  return { mesh, at };
}

/** A ribbon whose strands are laid anew every frame: lay(k, u, out, T) puts strand k's point u (0..1) into out. */
function live(fx, parent, strands, n, color, width, energy, lay, tick) {
  const r = trail(parent, Array.from({ length: strands }, (_, k) => Array.from({ length: n }, (_, i) => [k, 0, i * 0.1])), color, width, energy);
  const A = r.mesh.geometry.attributes, P = A.position.array, D = A.tangent.array, L = new Float32Array(n * 3), u = r.uniforms;
  fx.layers.push((T) => {
    let v = 0, len = 0;
    for (let k = 0; k < strands; k++) {
      for (let i = 0; i < n; i++) { lay(k, i / (n - 1), _v, T); L[i * 3] = _v.x; L[i * 3 + 1] = _v.y; L[i * 3 + 2] = _v.z; }
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, o = i * 3, dx = L[b] - L[a], dy = L[b + 1] - L[a + 1], dz = L[b + 2] - L[a + 2];
        if (i) len += Math.hypot(L[o] - L[o - 3], L[o + 1] - L[o - 2], L[o + 2] - L[o - 1]);
        for (let s = 0; s < 2; s++, v += 3) { P[v] = L[o]; P[v + 1] = L[o + 1]; P[v + 2] = L[o + 2]; D[v] = dx; D[v + 1] = dy; D[v + 2] = dz; }
      }
    }
    A.position.needsUpdate = A.tangent.needsUpdate = true;
    u.len.value = Math.max(0.01, len / strands); u.loop.value = 0; u.time.value = T;
    tick(u, T);
  });
  return r.mesh;
}

/** One of the pooled lamps, that goes where it is told: fn(T, light) places it and gives its candela. */
function lamp(fx, world, color, dist, fn) {
  let light = null, seq = 0;
  fx.layers.push((T) => {
    if (!light) { light = acquirePooledLight(world.scene); seq = light._seq = (light._seq || 0) + 1; light.color.set(color); light.distance = dist; }
    if (light._seq === seq) light.intensity = fn(T, light);
  });
  fx.onEnd.push(() => { if (light && light._seq === seq) { light.intensity = 0; light.color.setHex(0xffaa33); } });
}

/** The colours of a breath of this colour. */
function shades(hex) {
  if (hex === 0x66ff66) return powerKit.ATOM;
  const c = new THREE.Color(hex), to = (h, k) => c.clone().lerp(_c.set(h), k).getHex();
  return { deep: c.clone().multiplyScalar(0.6).getHex(), body: hex, acid: to(0xffff60, 0.3), core: to(0xffffff, 0.75) };
}
const _c = new THREE.Color();

// ---- the charge along his back ---------------------------------------------
/** s: the breath it belongs to (s.t its clock, s.charge when it leaves him, s.end when it is over). */
function spines(s, root) {
  const back = root === 'stage' ? null : backOf(root);
  if (!back && root !== 'stage') return null;
  const g = new THREE.Group(), fx = new KaijuFx(s.world, g, 12), C = s.shade, big = s.girth > 1.2;
  const F = new Float32Array(N * 3), E = new Float32Array(N * 3), H = new Float32Array(N), Z = new Float32Array(N); // foot, tip, how hot, how far it has run out
  let hot = 0, pulse = 0, last = 0;
  const from = (A, k, out) => out.set(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]);
  const along = (k, u, out) => { const o = k * 3; return out.set(F[o] + (E[o] - F[o]) * u, F[o + 1] + (E[o + 1] - F[o + 1]) * u, F[o + 2] + (E[o + 2] - F[o + 2]) * u); };
  const on = (k) => s.charge * (0.04 + 0.78 * k / (N - 1));
  fx.layers.push((T) => {
    hot = 0; pulse = T > s.charge ? Math.exp(-(T - s.charge) * 5) : 0; last = -1;
    for (let k = 0; k < N; k++) {
      if (back) { back.mesh.getVertexPosition(back.at[k * 2], _v).applyMatrix4(back.mesh.matrixWorld).toArray(F, k * 3); back.mesh.getVertexPosition(back.at[k * 2 + 1], _v).applyMatrix4(back.mesh.matrixWorld).toArray(E, k * 3); }
      if (back && s.world.mini > 0) for (let c = k * 3; c < k * 3 + 3; c++) { F[c] /= s.world.mini; E[c] /= s.world.mini; }
      Z[k] = cl((T - s.end - 0.3 * k / N) / 0.6);
      H[k] = cl((T - on(k)) / 0.07) * (1 - Z[k]); hot += H[k] / N;
      if (T >= on(k)) last = k;
    }
    if (T > s.end + 1.5) fx.life = 0;
  });
  // the spikes themselves: blades of light, foot to tip and a little past it; as it ends it runs out through the tips
  live(fx, g, N, 5, C.body, 1.5, 1.05, (k, u, out) => { const top = 1.22 * cl(H[k] * 1.4) + 0.16 * pulse, lo = Z[k]; along(k, H[k] > 0.01 ? lo + (Math.max(lo, Z[k] > 0 ? 1.22 : top) - lo) * u : u * 0.02, out); },
    (u, T) => { u.width.value = (1.35 + 0.25 * Math.sin(T * 47) * cl(hot) + 1.1 * pulse) * (big ? 1.3 : 1); u.reveal.value = 1.06; u.opacity.value = cl(hot * 6) * (0.86 + 0.14 * Math.sin(T * 61)); });
  // arcs from tip to tip, struck afresh twenty times a second
  live(fx, g, 5, 11, C.body, 0.8, 1.3, (k, u, out, T) => {
    const f = Math.floor(T * 20) * 7 + k * 31, n = Math.max(3, last), a = Math.floor(rs(f % 1000, 0, n)), b = Math.min(N - 1, a + 2 + Math.floor(rs((f + 3) % 1000, 0, 3)));
    if (last < 3 || H[a] < 0.5 || H[b] < 0.5) { from(E, a, out); out.y += u * 0.02; return; }
    from(E, a, _w); from(E, b, out); out.lerp(_w, 1 - u);
    const j = Math.sin(u * Math.PI), q = (f + Math.round(u * 10) * 13) % 1000, o = a * 3;
    out.x += j * (rs(q, -1.2, 1.2) + (E[o] - F[o]) * 0.22); out.y += j * (rs(q + 5, -1, 1.4) + (E[o + 1] - F[o + 1]) * 0.22); out.z += j * (rs(q + 9, -1.2, 1.2) + (E[o + 2] - F[o + 2]) * 0.22);
  }, (u, T) => { u.reveal.value = 1.06; u.opacity.value = cl(hot * 3) * (T > s.end ? 0 : 1); });
  // each wreathed in its own fire, which stands along it, however he bends; a second, shorter tongue flickers at its foot
  const wreath = over(cloud(fx, g, 36, flare(C.body), (i, T, p) => {
    const k = i % N, two = i >= N, o = k * 3; if (H[k] < 0.05) return;
    const dx = E[o] - F[o], dy = E[o + 1] - F[o + 1], dz = E[o + 2] - F[o + 2], L = Math.hypot(dx, dy, dz) || 1, lick = 0.85 + 0.15 * Math.sin(T * 31 + i * 1.7);
    const h = (two ? rs(i, 3, 5) : Math.max(4.5, L * 1.3)) * H[k] * lick * (1 + 0.55 * pulse) * (big ? 1.2 : 1);
    along(k, two ? 0.05 : 0.3, _v); hurl(p, _v.x, _v.y, _v.z, dx, dy + L * (two ? 0.9 : 0.35), dz, h * (two ? 0.8 : 0.5), h);
    p.f = (T * 40 + i * 11) % 63; p.o = Math.min(1, H[k] * 1.6);
  }));
  for (let i = 0; i < wreath.n; i++) if (i % 4 === 1) wreath.tint(i, C.deep); else if (i % 4 === 3) wreath.tint(i, C.acid);
  cloud(fx, g, 24, glow(C.acid), (i, T, p) => {
    const k = (i * 7) % N, life = rs(i, 0.4, 0.75), t = ((T / life + rs(i + 3, 0, 1)) % 1) * life, o = k * 3;
    if (H[k] < 0.15) return;
    const v = rs(i + 4, 0.7, 2.6);
    p.x = E[o] + (E[o] - F[o]) * v * t + rs(i + 5, -4, 4) * t; p.y = E[o + 1] + rs(i + 6, 7, 20) * t - 9 * t * t; p.z = E[o + 2] + (E[o + 2] - F[o + 2]) * v * t + rs(i + 7, -4, 4) * t;
    p.w = rs(i + 8, 0.45, 1.05); p.o = cl(1.4 - 1.4 * t / life);
  });
  // a star on each as it catches
  cloud(fx, g, 2, glint(C.body), (i, T, p) => {
    const k = last - i * 2, age = k >= 0 ? T - on(k) : 9;
    if (k < 0 || age > 0.08 || T > s.charge + 0.05) return;
    from(E, k, _v); p.x = _v.x; p.y = _v.y; p.z = _v.z; p.w = 9 - 60 * age; p.h = p.w * 0.85; p.r = 0.15 + i; p.o = 1;
  });
  // steam off his back once it has gone out
  cloud(fx, g, 11, smoke(0xb9c8b8, 0.8), (i, T, p) => {
    const age = T - s.end - rs(i, 0.05, 0.5), k = (i * 2 + 1) % N;
    if (age < 0 || age > 1) return;
    along(k, 0.6, _v); p.x = _v.x + age * 1.4; p.y = _v.y + 1 + age * 7; p.z = _v.z; p.w = p.h = 2.6 + age * 5.5; p.f = 8 + age * 40; p.o = Math.sin(age * Math.PI) * 0.4;
  });
  lamp(fx, s.world, C.body, 46, (T, l) => { from(E, 12, _v); from(E, 3, _w); l.position.set((_v.x + _w.x) * 0.5, (_v.y + _w.y) * 0.5 + 1, (_v.z + _w.z) * 0.5).add(_v.sub(from(F, 12, _w)).multiplyScalar(0.7)); return 95 * hot * (0.8 + 0.2 * Math.sin(T * 53)) * (1 + 1.3 * pulse) * (big ? 1.7 : 1); });
  return fx;
}

// ---- the breath ------------------------------------------------------------
/** g's frame: +z along dir and +y as near up as it can be (setFromUnitVectors rolls it over when it looks down -z). */
function aim(g, origin, dir, stretch) {
  _w.crossVectors(_up, dir); if (_w.lengthSq() < 1e-6) _w.set(1, 0, 0); _w.normalize();
  _v.crossVectors(dir, _w);
  g.position.copy(origin); g.quaternion.setFromRotationMatrix(_m.makeBasis(_w, _v, dir)); g.scale.set(1, 1, stretch);
}
/** Clock from the release. s.travel to get there, s.hold on, OUT to go out. */
function breath(s) {
  const L = s.dist, W = s.girth, C = s.shade, world = s.world, tr = s.travel, burn = tr + s.hold, first = s.first;
  const root = new THREE.Group(), g = new THREE.Group(), fx = new KaijuFx(world, root, burn + 2.1);
  root.add(g); aim(g, s.origin, s.dir, 1);
  if (s.follow) fx.layers.push((T) => {
    if (T > burn + OUT) return;
    s.getMouth(s.origin); _v.subVectors(s.pos, s.origin); const d = Math.max(1, _v.length()); s.dir.copy(_v).divideScalar(d);
    aim(g, s.origin, s.dir, d / L);
  });
  const line = (fn, n) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  // (they begin down his throat: a ribbon is drawn out to nothing at its ends, and there was a gap at his teeth)
  const z0 = (u) => u * (L + 4) - 4;
  // (always as many points, however far it goes: the pool keeps ribbons by their shape, and none is made in play)
  const turnsOf = (every) => L / every;
  // (each layer lies over the last whichever way the pool dealt them out)
  let order = 0.01;
  const layer = (pts, color, width, o, spin = 0) => {
    const m = ribbon(fx, g, pts, color, width, { rise: tr, hold: s.hold, fade: OUT, ...o });
    m.renderOrder = order; order += 0.01;
    const u = m.material.uniforms, late = o.late ?? 0;
    fx.layers.push((T) => {
      // it kicks as it leaves him, breathes while it burns, and dies from the outside in
      u.width.value = width * (1 + 0.55 * Math.exp(-T * 11)) * (1 + 0.1 * Math.sin(T * 43 + width)) * (1 - 0.8 * sm((T - burn - late) / (OUT * 0.9)));
      if (spin) m.rotation.z = T * spin;
    });
    return m;
  };
  const op = first ? 0.5 : 1;
  layer([0, 1].map((k) => line((u) => { const a = k * 3 + Math.sin(u * 5 + k * 2) * 1.8, r = (0.25 + 1.9 * u) * W; return [Math.sin(a) * r, Math.cos(a) * r, z0(u)]; }, 24)), C.deep, 14 * W, { energy: 0.9, op: 0.92 * op, scroll: 0.8 });
  layer([0, 1].map((k) => { const t = turnsOf(75); return line((u) => { const a = k * Math.PI + u * t * TAU, r = (0.35 + 1.05 * u) * W; return [Math.sin(a) * r, Math.cos(a) * r, z0(u)]; }, 40); }), C.body, 7 * W, { energy: 1.15, op }, -6);
  layer([0, 1, 2].map((k) => { const t = turnsOf(44 * W); return line((u) => { const a = k * TAU / 3 + u * t * TAU + Math.sin(u * 13 + k * 2) * 0.55, r = (0.9 + 3.3 * Math.pow(u, 0.8)) * W * (0.72 + 0.4 * Math.sin(u * 19 + k * 2.6)); return [Math.sin(a) * r, Math.cos(a) * r, 1 + u * (L - 1)]; }, 72); }), C.acid, 1.5 * W, { energy: 1.15, op: 0.95 * op, scroll: 1.5 }, -17);
  layer(line((u) => [Math.sin(u * 23) * 0.22 * W, Math.sin(u * 17 + 1) * 0.22 * W, z0(u)], 20), C.core, 2.8 * W, { energy: 1.9, op, late: 0.06 });
  // rags of it that peel off and lick away outward, thrown round to another side every few frames
  const M = 12, rags = layer(Array.from({ length: M }, (_, k) => {
    const z0 = (k + rs(k, 0.1, 0.8)) / M * L * 0.93, a0 = k * 2.4, reach = Math.min(L - z0, rs(k + 3, 9, 19)), r1 = rs(k + 5, 3.4, 8.5) * (0.55 + 0.6 * z0 / L) * W;
    return line((v) => { const a = a0 + v * rs(k + 7, 0.5, 1.6), r = 0.7 * W + r1 * v * v; return [Math.sin(a) * r, Math.cos(a) * r, z0 + reach * v]; }, 8);
  }), C.body, 1.7 * W, { energy: 1.15, op });
  fx.layers.push((T) => { const f = Math.floor(T * 17); rags.rotation.z = f * 2.1 + (T * 17 - f) * 0.35; });
  // tongues of it streaming along inside and off its edge, foot to the jaws, longer and wilder the further out; its head is all fire
  const V = s.hold > 0.6 ? 190 : 230, stream = cloud(fx, g, 36, flare(C.body), (i, T, p) => {
    const head = L * cl(T / tr), front = i < 7, run = rs(i, 0, 1) + T * V * rs(i + 1, 0.8, 1.2) / L, u = front ? (head - 6 - i * 3) / L : run % 1, z = u * L;
    if (z < 0 || z > head || (front && T > tr + 0.12) || run - u > (burn + 0.1) * V / L) return;
    const a = i * 2.399 + T * 5, r = (0.3 + 2.3 * u) * rs(i + 2, 0.2, 1) * W, h = (front ? rs(i + 3, 11, 17) : (6 + 11 * Math.pow(u, 0.6)) * rs(i + 3, 0.7, 1.25)) * (0.5 + 0.5 * W), out = rs(i + 5, 0.05, 0.34);
    hurl(p, Math.sin(a) * r, Math.cos(a) * r, z, Math.sin(a) * out, Math.cos(a) * out, L / Math.max(1, s.dist), h * rs(i + 4, 0.42, 0.62), h);
    p.f = (T * 46 + i * 9) % 63; p.o = (first ? 0.45 : 0.95) * cl(u * 12) * cl((burn + OUT * 0.7 - T) / 0.2);
  });
  for (let i = 0; i < stream.n; i++) if (i % 3 === 1) stream.tint(i, C.deep); else if (i % 3 === 2 && i % 2) stream.tint(i, C.acid);
  stream.mesh.renderOrder = 0.015;
  // sparks thrown off it all the way, back a little and falling
  const shed = cloud(fx, g, 38, glow(C.acid), (i, T, p) => {
    const life = rs(i, 0.35, 0.7), q = T / life + rs(i + 1, 0, 1), t = (q % 1) * life, born = T - t, u = rs((i * 7 + Math.floor(q) * 53) % 1000, 0.02, 1);
    if (born < u * tr || born > burn + 0.1) return;
    const a = i * 2.399 + Math.floor(q), v = rs(i + 2, 7, 26) * (0.7 + 0.3 * W), r = 1.2 * W + v * t;
    p.x = Math.sin(a) * r; p.y = Math.cos(a) * r - 13 * t * t; p.z = u * L + rs(i + 3, -10, 34) * t; p.w = rs(i + 4, 0.5, 1.25); p.o = cl(1.5 - 1.5 * t / life);
  });
  shed.mesh.renderOrder = 0.06;
  // the jaws: a crack of light as it goes, then fire that licks back past his cheeks for as long as it burns
  if (!first) {
    const jaws = cloud(fx, g, 12, flare(C.body), (i, T, p) => {
      const n = Math.floor(T * 13 + i * 0.37), a = i * 2.399 + n * 1.9, k = (T * 13 + i * 0.37) % 1, h = rs(i + 1, 5, 9) * (0.55 + 0.6 * k) * (0.4 + 0.6 * W);
      hurl(p, Math.sin(a) * 0.9 * W, Math.cos(a) * 0.9 * W, 1.8 - 2 * k, Math.sin(a), Math.cos(a) + 0.25, 0.35 - 1.3 * k, h * 0.6, h); p.f = (T * 42 + i * 9) % 63;
      p.o = Math.sin(Math.min(1, k * 1.15 + 0.1) * Math.PI) * cl(T * 20) * cl((burn + OUT * 0.6 - T) / 0.15);
    });
    for (let i = 0; i < jaws.n; i++) if (i % 2) jaws.tint(i, i % 4 === 1 ? C.deep : C.acid);
    jaws.mesh.renderOrder = 0.055;
    const crack = cloud(fx, g, 3, burst(C.body), (i, T, p) => {
      const age = T - i * 0.05;
      if (age < 0 || age > 0.45) return;
      p.z = 0.5 + i * 1.3; p.w = p.h = [18, 12, 21][i] * (0.6 + age) * W; p.r = i * 1.3; p.f = 6 + age * 105; p.o = cl(1.4 - age / 0.3);
    });
    crack.mesh.renderOrder = 0.055;
    cloud(fx, g, 1, glint(C.body), (i, T, p) => { if (T > 0.1) return; p.z = 2; p.w = (24 - 90 * T) * Math.min(W, 1.3); p.h = p.w * 0.8; p.r = 0.12; p.o = 1; });
  }
  under(s, fx, root, burn);
  // the lamp goes with its head down the street, then stands over the way it took
  lamp(fx, world, C.body, 74, (T, l) => {
    const u = T < tr ? T / tr : 0.42; l.position.copy(s.origin).addScaledVector(s.dir, Math.max(9, u * L)); l.position.y = Math.max(5, l.position.y - 3);
    return 230 * W * (0.85 + 0.15 * Math.sin(T * 57)) * cl(T * 20) * cl((burn + OUT - T) / OUT);
  });
  return fx;
}
/** What it does to the ground it passes over: two furrows that glow, tongues of fire, dust knocked aside, a haze that stays.
 *  Over water: steam, and nothing burns. */
function under(s, fx, root, burn) {
  const { world, travel: tr, dist: L, girth: W, shade: C } = s, dx = s.dir.x, dz = s.dir.z, flat = Math.hypot(dx, dz);
  if (flat * L < 12) return;
  const from = 0.16, at = (u, side, out) => { const x = s.origin.x + dx * L * u, z = s.origin.z + dz * L * u; return out.set(x + dz / flat * side, Math.max(0, s.origin.y + s.dir.y * L * u), z - dx / flat * side); };
  const sea = (v) => !!world.isWater?.(v.x, v.z), n = 30, lines = [];
  // (the lower it goes the harder it bites)
  const bite = (u) => cl(1.25 - Math.max(0, s.origin.y + s.dir.y * L * u) / 34, 0.25, 1);
  for (let k = 0; k < 2; k++) {
    let run = [];
    for (let i = 0; i <= n; i++) {
      const u = from + (1 - from) * i / n; at(u, (k ? 1 : -1) * (0.9 + 1.3 * u) + rs(k * 60 + i, -1.1, 1.1), _v);
      if (sea(_v)) { if (run.length > 3) lines.push(powerKit.evened(run, n + 1)); run = []; } else run.push([_v.x, 0.36, _v.z]);
    }
    if (run.length > 3) lines.push(powerKit.evened(run, n + 1));
  }
  if (lines.length) ribbon(fx, root, lines, C.body, 1.3 * W, { t0: tr * from + 0.05, rise: tr, hold: 0.8, fade: 1, energy: 1.3, scroll: 0.12 });
  if (!LEGACY_VFX) for (let k = 0; k < 4; k++) { at(0.4 + k * 0.17, rs(k, -1.5, 1.5), _v); if (_v.y < 24) placeScorch(world, _v.setY(0.1), (4 + k * 1.6) * W); }
  const spot = (i, m, side) => at(from + (1 - from) * (i + rs(i, 0.1, 0.9)) / m, rs(i + 9, -side, side), new THREE.Vector3());
  let F = [];
  const flames = cloud(fx, root, 18, flare(C.body), (i, T, p) => {
    const q = F[i]; if (!q || q.sea) return;
    const age = T - q.u * tr - 0.05, end = rs(i + 5, 0.7, 1.5);
    if (age < 0) return;
    p.h = rs(i + 3, 4.5, 9) * q.k * Math.min(W, 1.5) * (1 - Math.exp(-age * 12)) * (1 - 0.55 * sm(age / end)); p.w = p.h * 0.8 + 1; p.x = q.v.x; p.z = q.v.z; p.y = p.h * 0.43; p.r = rs(i + 4, -0.22, 0.22);
    p.f = (T * 40 + i * 11) % 63; p.o = env(age, 0, 0.05, end * 0.6, end);
  });
  F = Array.from({ length: flames.n }, (_, i) => { const v = spot(i, flames.n, 2.6), u = from + (1 - from) * (i + 0.5) / flames.n; return { v, u, k: bite(u), sea: sea(v) }; });
  for (let i = 0; i < flames.n; i++) if (i % 3 === 2) flames.tint(i, C.acid);
  let D = [];
  const kick = cloud(fx, root, W > 1.5 ? 6 : 22, dust(DUST), (i, T, p) => {
    const q = D[i]; if (!q) return;
    const age = T - q.u * tr - 0.03;
    if (age < 0) return;
    const out = (3 + 11 * (1 - Math.exp(-age * 2.6))) * (i % 2 ? 1 : -1);
    p.w = (4 + age * 7) * (0.7 + 0.5 * q.k) * (q.sea ? 1.3 : 1); p.h = p.w * (q.sea ? 0.95 : 0.75); p.x = q.v.x + dz / flat * out; p.z = q.v.z - dx / flat * out; p.y = p.h * 0.33 + age * (q.sea ? 6 : 2.4); p.r = rs(i, -0.5, 0.5);
    p.f = Math.min(62, 6 + age * 36); p.o = env(age, 0, 0.06, 0.5, 1.7) * 0.5 * q.k;
  });
  D = Array.from({ length: kick.n }, (_, i) => { const v = spot(i, kick.n, 1.5), u = from + (1 - from) * (i + 0.5) / kick.n; return { v, u, k: bite(u), sea: sea(v) }; });
  for (let i = 0; i < kick.n; i++) if (D[i].sea) kick.tint(i, 0xd8ecff, 1.8);
  // the way it went, hanging in the air a moment
  cloud(fx, root, 12, smoke(0xa9b8a6, 0.85), (i, T, p) => {
    const age = T - burn - 0.1 - i * 0.02;
    if (age < 0) return;
    const u = (i + 0.6) / 12.5; at(u, rs(i, -1.5, 1.5), _v); p.x = _v.x + age; p.y = _v.y + 1 + age * 4.5; p.z = _v.z; p.w = (4.5 + age * 6) * rs(i + 2, 0.7, 1.3); p.h = p.w * 0.8; p.f = 10 + age * 28; p.o = Math.min(1, age * 5) * cl(1 - age / 1.6) * 0.34;
  });
}

// ---- firing it ---------------------------------------------------------------
const _slots = [];
function drop(s) { s.spine?.dead === false && s.spine.dispose(); s.jet?.dead === false && s.jet.dispose(); s.spine = s.jet = s.onRelease = s.onDetonate = s.getMouth = null; }

function positionShot(s, origin, dir, dist) {
  s.origin.copy(origin); s.dir.copy(dir).normalize(); s.dist = dist;
  s.travel = s.quick || Math.min(0.5, Math.max(0.3, dist / TRAVEL_SPEED));
  s.pos.copy(origin).addScaledVector(s.dir, dist);
}

/**
 * Fire a breath from origin (the mouth) along dir, detonating dist ahead.
 * getMouth(point) says where the animated jaws are.
 * onRelease() may supply the final { origin, dir, distance } once charging ends.
 * onDetonate(pos) runs once when the breath reaches that point.
 * kaijuRoot: the body whose back lights up. charge / quick (s to get there) / hold / girth / blast (the size of the
 * detonation) / tall (how high its cloud climbs for that) / reach (how far its front runs): the ultimate's are its own.
 */
export function fireAtomicBreath(scene, origin, dir, dist, color, onDetonate, opts = {}) {
  if (_slots.length >= SLOTS) drop(_slots.shift());
  const s = {
    t: 0, detonated: false, spine: null, jet: null, world: opts.world || { scene, effects: [] }, shade: shades(color), color,
    origin: new THREE.Vector3(), dir: new THREE.Vector3(), pos: new THREE.Vector3(), dist: 0, travel: 0, end: Infinity,
    onDetonate, onRelease: opts.onRelease || null, getMouth: opts.getMouth || null, first: !!opts.first, follow: !!opts.follow && !!opts.getMouth,
    charge: opts.charge ?? CHARGE, hold: opts.hold ?? HOLD, quick: opts.quick || 0, girth: (opts.girth ?? 1) * (opts.first ? 0.55 : 1), blast: opts.blast ?? (opts.kaijuRoot ? 1 : 0.5), reach: opts.reach ?? 45, tall: opts.tall ?? 1,
  };
  positionShot(s, origin, dir, dist);
  _slots.push(s);
  if (opts.kaijuRoot && !s.first) { s.spine = spines(s, opts.kaijuRoot); s.spine?.start(); }
  return s;
}

/** Per frame (game loop). */
export function updateAtomicBlasts(dt) {
  for (let i = _slots.length - 1; i >= 0; i--) {
    const s = _slots[i];
    if (s.world.mini > 0) bigLens(() => step(s, dt)); else step(s, dt);
    if (s.detonated && s.jet?.dead !== false && s.spine?.dead !== false && _slots[i] === s) _slots.splice(i, 1);
  }
}
function step(s, dt) {
  s.t += dt;
  s.spine?.dead === false && s.spine.tick(dt);
  if (s.t < s.charge) return;
  if (!s.jet) {
    const release = s.onRelease, shot = release && release();
    s.onRelease = null;
    if (shot) positionShot(s, shot.origin, shot.dir, shot.distance);
    s.end = s.charge + s.travel + s.hold;
    s.jet = breath(s).start(); s.jet.tick(s.t - s.charge);
  } else if (!s.jet.dead) s.jet.tick(dt);
  if (!s.detonated && s.t - s.charge >= s.travel) detonate(s);
}

/** It has arrived: the blast, the mark it burns, and the gameplay. */
function detonate(s) {
  s.detonated = true;
  const P = s.pos, world = s.world, high = P.y > 26; // (up against a jet or a tower's top: it goes off in the air)
  if (!LEGACY_VFX) {
    const at = P.clone(); if (!high) at.y = 0.1;
    const e = spawnVFX('atomicDetonation', { world, pos: at, hit: P.clone(), color: s.color, scale: s.blast, reach: s.reach, air: high, wall: false, tall: s.tall });
    if (e) world.effects?.push(e);
    if (!high) { placeScorch(world, at, 15 * Math.min(1.4, s.blast + 0.2)); mark(world, 'gorrak', at, Math.min(34, Math.max(s.reach * 0.62, s.blast * 18)), 1, 0.4); }
  } else { const e = spawnVFX(s.blast > 1 ? 'atomicDevastation' : 'explosion', { world, pos: P.clone(), args: [s.blast > 1 ? s.color : 3] }); if (e) world.effects?.push(e); }
  const fn = s.onDetonate;
  s.onDetonate = null;
  fn?.(P);
}

/** Hide everything (restart / game over cleanup). */
export function resetAtomicBlasts() {
  for (const s of _slots) drop(s);
  _slots.length = 0;
}

// Prewarm: _stageVfx calls vfx builders with a stub world whose scene is a staging group. One breath, one lit back and one
// of each of his other moves there, so the ribbons they are made of wait in the pool.
registerBuilder('atomicBlast', ({ world }) => {
  const s = { world: Object.assign(Object.create(world), { isWater: null }), shade: shades(0x66ff66), girth: 1, travel: 0.4, hold: HOLD, charge: CHARGE, end: 9, first: false, follow: false, origin: new THREE.Vector3(0, 22, 0), dir: new THREE.Vector3(0, -0.2, 1).normalize(), pos: new THREE.Vector3(0, 4, 90), dist: 90 };
  spines(s, 'stage').start(); breath(s).start(); powerKit.stage(s.world);
  return null;
});
