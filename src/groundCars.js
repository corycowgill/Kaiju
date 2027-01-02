// The traffic on broken streets. A car leans with the ground under it, goes slowly over what is only rough, and stops where
// the street has gone: then it takes another lane, or turns round, or waits. One that stood where the hole opened goes down
// with it and stays there. And a car blown up leaves its burnt shell, which is thrown, tumbles and comes to lie in the crater.
//
// Every car asks once a frame or less (city.js Car: _follow, _afterMove), and only on a street that a blow has reached: an
// edge of the road net is marked by the blow (`pit`: 1 rough, 2 no way through).
import * as THREE from 'three';
import { isMobile, Q_LOW, Q_HIGH } from './quality.js';
import { onStirAll, onWhole, groundY, restY, wholeAt, stirring, stance, newStance, downhill, settleTo, slopeQuat } from './groundStand.js';

const ROAD = 0.27;                 // (city.js ROAD_Y: a car's root hangs that far over the street)
const DEEP = -0.62, STEP = 0.36;   // what no car drives into: that far down, or a step like that within STRIDE
const STRIDE = 0.6;
let K = null;                      // city.js: { laneOffset, lanes, laneNo, laneIn, net() }
let _marked = [];
/** What city.js knows of its lanes. */
export function carsKit(kit) { K = kit; }

onStirAll((x0, z0, x1, z1, healed) => {
  const net = K && K.net(); if (net) _mark(net, x0, z0, x1, z1, healed);
  for (const r of carWrecks) { const p = r.position, w = r.userData.wreck; if (p.x > x0 - 1 && p.x < x1 + 1 && p.z > z0 - 1 && p.z < z1 + 1) { w.still = false; w.t = Math.min(w.t, 1); w.slid = 0; } }
});
onWhole(() => { for (const e of _marked) e.pit = 0; _marked = []; for (const w of carWrecks) w.userData.wreck.still = false; });

/** The height a car of that lane finds t along the edge from `from`, once the blow is done. */
function _at(net, e, from, off, t) {
  const A = net.nodes[from], s = from === e.a ? 1 : -1;
  return restY(A.x + e.dx * s * t - e.dz * s * off, A.z + e.dz * s * t + e.dx * s * off);
}
/** The streets a blow has reached (the box of it): rough, or shut. healed: the ground there is whole again (a city has thousands of
 *  streets: only those marked are looked at). */
function _mark(net, x0, z0, x1, z1, healed = false) {
  for (const e of healed ? _marked : net.edges) {
    if (e.deck) continue;
    const A = net.nodes[e.a], B = net.nodes[e.b], w = e.laneOff * 2 + 1;
    if (Math.max(A.x, B.x) < x0 - w || Math.min(A.x, B.x) > x1 + w || Math.max(A.z, B.z) < z0 - w || Math.min(A.z, B.z) > z1 + w) continue;
    let low = 0;
    const off = K.laneOffset(e, 0.3);
    for (const [from, side] of [[e.a, off], [e.b, off]]) { let last = 0; for (let t = 0; t <= e.len; t += 1) { const h = _at(net, e, from, side, t); if (h !== 0) low = Math.max(low, h < DEEP || Math.abs(h - last) > STEP * 1.6 ? 2 : 1); last = h; } }
    if (low && !e.pit) _marked.push(e);
    net.openWays ||= (ways, but) => openStreets(net, ways, but); // (city.js Car asks it where there is one)
    e.pit = low;
  }
  if (healed) _marked = _marked.filter((e) => e.pit);
}
/** Of the ways on from a junction, those that are not shut by a hole (all of them, if none is open). */
function openStreets(net, ways, but = -1) {
  if (!_marked.length) return ways;
  const open = ways.filter((ei) => net.edges[ei].pit !== 2);
  return open.some((ei) => ei !== but) ? open : ways;
}
/** Is the street broken t along this edge? (Nobody is set down there.) */
export function brokenLane(net, ei, from, t, lane = 0.3) { const e = net.edges[ei]; return !!e.pit && Math.abs(_at(net, e, from, K.laneOffset(e, lane), t)) > 0.12; }

/** How far c can go along lane `lane` of its edge: to the first place that no car drives into (99: none within look); _rough: how rough it is till there. */
let _rough = 0;
function _room(c, e, lane, look) {
  const net = c.net, off = K.laneOffset(e, lane), nose = c.len / 2;
  let last = null; _rough = 0;
  for (let d = 0; d < look; d += STRIDE) {
    const t = c.t + d; if (t > e.len + 1) break;
    const h = _at(net, e, c.from, off, t);
    if (last !== null && d > nose * 0.6 && (h < DEEP || h > 1.1 || Math.abs(h - last) > STEP)) return d - nose - 0.3;
    _rough = Math.max(_rough, Math.abs(h)); last = h;
  }
  return 99;
}
const _here = (c, e, lane, t, from) => { const n = K.laneNo(e, lane), now = c._seen || 0; for (const o of c.net._occ?.get(c.edge) || []) if (o !== c && !o.dead && o.from === from && now - (o._seen || 0) < 600 && K.laneNo(e, o.lane) === n && Math.abs(o.t - t) < (o.len + c.len) * 0.6) return true; return false; };
// At a hole they come together from several streets, and not by the lanes: here each one minds the cars themselves.
const _jam = new Set(); let _nr = 0;
/** How far it is from c's bumper to the next car before it, whatever street that one is on (99: none near). */
function _bumper(c) {
  const p = c.root.position, yaw = c.root.rotation.y, s = Math.sin(yaw), k = Math.cos(yaw); let best = 99;
  for (const o of _jam) {
    if (o === c) continue;
    const q = o.root.position, dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dx) + Math.abs(dz) > 9) continue;
    const u = dx * s + dz * k; if (u <= 0) continue;
    const y = o.root.rotation.y, along = Math.abs(Math.cos(y - yaw)), across = Math.abs(Math.sin(y - yaw));
    if (Math.abs(dx * k - dz * s) > 0.36 + across * o.len * 0.45) continue;
    // (two that cross: the later one waits)
    if (o.speed > 0.4 && c._jamNo < o._jamNo && -(dx * Math.sin(y) + dz * Math.cos(y)) > 0) continue;
    const g = u - c.len / 2 - along * o.len / 2 - across * 0.18 - 0.14;
    if (g < best) best = g;
  }
  return best;
}
/** c is on an edge that a blow has reached: the speed it may go (v at most), and what it does when it stands before a hole. */
export function pitAhead(c, e, v, dt) {
  c._jamNo ??= ++_nr; _jam.add(c);
  if (c._gap === undefined || (c._gapTurn = !c._gapTurn)) c._gap = _bumper(c); // (every other frame)
  const gap = c._gap;
  if (gap < 4) {
    const s = Math.sqrt(9 * Math.max(0, gap)); if (s < v) v = s; if (c.speed > s) c.speed = s;
    if (gap < -0.05 && c.speed < 0.3 && c.t > 0.1) c.t = Math.max(0.05, c.t - dt * 0.7); // (into the one before it: it backs off)
  }
  const room = _room(c, e, c.lane, c.len / 2 + 1.6 + Math.min(7, c.speed * c.speed * 0.13)), rough = _rough;
  if (room < 90) {
    const s = Math.sqrt(12 * Math.max(0, room));
    if (s < v) v = s; if (c.speed > s) c.speed = s;
    if (room < 1.1 && c.speed < 0.5) {
      c.speed = v = room < 0.3 ? 0 : v;
      const w = c._pitT = (c._pitT || 0) + dt, wait = 0.8 + (c._rides ??= Math.random()) * 2.8;
      if (w > wait) {
        c._pitT = wait - 1.2;
        // another lane that goes on past it, the nearest first
        const n = K.lanes(e), mine = K.laneNo(e, c.lane);
        for (let k = 1; k < n; k++) for (const q of [mine + k, mine - k]) {
          if (q < 0 || q >= n) continue;
          const lane = (q + 0.5) / n;
          if (_room(c, e, lane, 9) < 90 || _here(c, e, lane, c.t, c.from)) continue;
          c.lane = lane; c._posedFrom = null; c._pitT = 0; return Math.min(c.cruise, 2);
        }
        // or back the way it came
        const other = c.from === e.a ? e.b : e.a;
        if (!e.way && !_here(c, e, c.lane, e.len - c.t, other)) { c.t = e.len - c.t; c.from = other; c._aheadOf = -1; c._pitT = 0; return Math.min(c.cruise, 2); }
      }
      if (w > 4) c._still = Math.max(c._still || 0, 6); // (nobody looking, it is taken out of there: keepTrafficNear)
    }
  } else c._pitT = 0;
  if (rough > 0.05) v = Math.min(v, c.cruise * (rough > 0.3 ? 0.42 : 0.62));
  return v;
}

const _D = { x: 0, z: 0, k: 0 };
/** After c has moved (city.js _afterMove): on the ground there is, leaning as it does. */
export function carOnGround(c, dt) {
  const r = c.root, p = r.position;
  let o = c._gs;
  if (!o) { if (c._up || wholeAt(p.x, p.z, c.len * 0.4)) return; o = c._gs = newStance(); }
  else if (c._up) { o.on = false; o.g = o.v = o.pitch = o.roll = 0; return; }
  // (a streetcar's height is set by its line, but only while it runs: if it is still what was put here last, it was not)
  const base = !c.onLine ? ROAD : p.y === c._putY ? c._lineY : p.y;
  c._lineY = base; c._putY = undefined;
  if (!stance(o, p.x, p.z, r.rotation.y, c.len * 0.36, 0.12 + c.len * 0.05, dt)) return;
  r.rotation.order = 'YXZ'; p.y = c._putY = base + o.g; r.rotation.x = o.pitch; r.rotation.z = o.roll;
  // the ground has gone from under it: there it stays
  if (!c._stuck && stirring(p.x, p.z) && restY(p.x, p.z) < DEEP - 0.1) { c._stuck = 0.01; c.speed = 0; c._still = 6; c._spin = (Math.random() - 0.5) * 1.6; }
}
/** One that has gone down in a hole: it slides to the foot of the wall, and stands. */
export function stuckCar(c, dt) {
  c.speed = 0; c._still = 6; c._jamNo ??= ++_nr; _jam.add(c);
  const p = c.root.position;
  if (c._stuck > 3 && !stirring(p.x, p.z)) return;
  c._stuck += dt;
  // (two in one hole lie beside each other)
  for (const o of _jam) if (o !== c && o._stuck) { const q = o.root.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), r = Math.min(1.9, 0.34 + (c.len + o.len) * 0.2); if (d < r) { const v = Math.min(r - d, 2 * dt) / (d || 1); p.x += (d ? dx : 1) * v; p.z += dz * v; } }
  downhill(p.x, p.z, _D);
  if (_D.k > 0.34 && c._stuck < 2.4) { const v = Math.min(3, _D.k * 3.4) * dt; p.x += _D.x * v; p.z += _D.z * v; c.root.rotation.y += c._spin * dt; }
}
/** c is set down somewhere else: nothing of that is left. */
export function carAfresh(c) { c._stuck = 0; c._pitT = 0; const o = c._gs; if (o) { o.on = false; o.g = o.v = o.pitch = o.roll = 0; c.root.position.y = ROAD; c.root.rotation.x = c.root.rotation.z = 0; } }

// ------------------------------------------------------------------ burnt shells
const CAP = isMobile ? (Q_LOW ? 0 : 5) : Q_HIGH ? 18 : Q_LOW ? 6 : 12;
/** The shells lying about now: their roots, drawn with the traffic's batches (game.js _batchSets). */
export const carWrecks = [];
const _burnt = new Map(), _box3 = new THREE.Box3(), _b = new THREE.Box3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
/** What is left of any paint: soot, bare steel, rust. (Their own pictures darkened were an orange cab still; most of them are
 *  compressed, and cannot be read.) A model's parts each take their shade from where they lie in its picture. */
let _sootT = null;
function _soot() {
  if (_sootT) return _sootT;
  const n = 32, d = new Uint8Array(n * n * 4), h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (y * n + x) * 4, a = h(x >> 2, y >> 2), b = h(x + 40, y), v = 36 + 46 * a * a + 20 * b, rust = h((x + 1) >> 2, (y + 90) >> 1) > 0.72 ? 1 : 0;
    d[o] = v * (1 + 0.16 * rust); d[o + 1] = v * (0.965 - 0.03 * rust); d[o + 2] = v * (0.93 - 0.15 * rust); d[o + 3] = 255;
  }
  const t = _sootT = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
/** Burnt out: the same shader, its colour gone. One for all the paints of a model. (trod: pressed flat by a foot, it keeps its paint, under the dirt.) */
function _burntOf(src, trod) {
  const key = (trod ? 't' : '') + src.type + (src.map?.uuid || '-') + (src.normalMap?.uuid || '-') + (src.vertexColors ? 'v' : '') + src.side;
  let m = _burnt.get(key);
  if (!m) {
    m = src.clone(); m.name = 'burnt ' + (src.name || 'car'); m.userData.shared = true;
    if (Object.hasOwn(src, 'onBeforeCompile')) m.onBeforeCompile = src.onBeforeCompile;
    if (Object.hasOwn(src, 'customProgramCacheKey')) m.customProgramCacheKey = src.customProgramCacheKey;
    if (src.map && !trod) m.map = _soot();
    if (trod) m.color?.setRGB(0.42, 0.37, 0.33); else if (src.map) m.color?.setRGB(0.9, 0.88, 0.86); else m.color?.setRGB(0.15, 0.128, 0.115); if (m.roughness !== undefined) m.roughness = 1; if (m.metalness !== undefined) m.metalness = trod ? 0.15 : 0;
    if (m.emissive) m.emissiveIntensity = 0; if (m.envMapIntensity !== undefined) m.envMapIntensity = trod ? 0.35 : 0.2;
    _burnt.set(key, m);
  }
  return m;
}
/** c has just blown up (city.js explode): what is left of it. from: what did it (the kaiju's place), or null. */
export function leaveWreck(c, scene, from) {
  if (!CAP || !scene || c.onLine || c._up) return;
  const p = c.root.position, d = from ? Math.hypot(p.x - from.x, p.z - from.z) : 20;
  if (d > 130) return;
  // (the one farthest off makes room)
  if (carWrecks.length >= CAP) { let far = 0, fd = -1; for (const [i, w] of carWrecks.entries()) { const q = from ? Math.hypot(w.position.x - from.x, w.position.z - from.z) : 0; if (q > fd) { fd = q; far = i; } } if (fd < d) return; _gone(far); }
  c.root.updateMatrixWorld(true);
  const trod = d < 5.5, root = new THREE.Group(), inv = _m.copy(c.root.matrixWorld).invert(); _box3.makeEmpty();
  c.root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.transparent || o.isInstancedMesh) return; // (its glass is gone)
    const q = new THREE.Mesh(o.geometry, _burntOf(o.material, trod)); q.matrixAutoUpdate = false; q.receiveShadow = true;
    q.matrix.multiplyMatrices(inv, o.matrixWorld); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _box3.union(_b.copy(o.geometry.boundingBox).applyMatrix4(q.matrix)); root.add(q);
  });
  if (!root.children.length) return;
  const hH = (_box3.max.y - _box3.min.y) / 2, hW = (_box3.max.x - _box3.min.x) / 2, mid = (_box3.max.y + _box3.min.y) / 2;
  for (const q of root.children) { q.matrix.elements[13] -= mid; }
  const big = c.len > 1.7, lie = trod || big ? 0 : Math.random(), flat = trod ? 0.24 : 0.5 + Math.random() * 0.2, out = trod ? 0 : (0.6 + Math.random() * 2.2) * (big ? 0.4 : 1), k = d || 1;
  root.scale.set(trod ? 1.14 : 1.03, flat, trod ? 1.1 : 0.94 + Math.random() * 0.06);
  const over = lie > 0.72 ? Math.PI : lie > 0.5 ? (Math.random() < 0.5 ? -1 : 1) * 1.42 : 0; // (on its wheels, on its side, on its roof)
  const w = root.userData.wreck = {
    half: Math.abs(over) > 1 && Math.abs(over) < 2 ? hW * 0.96 : hH * flat * 0.94, hl: c.len * 0.36, hw: hW * 0.8, yaw: c.root.rotation.y, over, turn: 0, spin: trod ? 0 : (Math.random() - 0.5) * (big ? 1.4 : 5),
    roll: 0, x: from ? (p.x - from.x) / k * out : 0, z: from ? (p.z - from.z) / k * out : 0, y: 0, v: trod ? 0 : (big ? 2 : 3.2 + Math.random() * 4.2) * Math.max(0.35, 1 - d / 60), air: !trod, t: 0, smoke: trod || isMobile ? 0 : 3 + Math.floor(Math.random() * 4), still: false, slid: 0,
  };
  const g = groundY(p.x, p.z); w.y = g;
  root.position.set(p.x, g + w.half, p.z); root.rotation.order = 'YXZ'; root.rotation.y = w.yaw; root.userData.carWreck = true;
  scene.add(root); carWrecks.push(root);
}
function _gone(i) { const r = carWrecks[i]; r.removeFromParent(); carWrecks.splice(i, 1); }
/** A new city, or a run that begins anew. */
export function clearWrecks() { while (carWrecks.length) _gone(carWrecks.length - 1); for (const m of _burnt.values()) m.dispose(); _burnt.clear(); _marked = []; _jam.clear(); }

/** Once a frame, before the traffic moves (game.js). */
let _sweep = 0;
export function tickCarGround(dt, world) {
  if ((_sweep = (_sweep + 1) % 8) === 0) for (const c of _jam) if (c.dead || !(c._stuck || c.net?.edges[c.edge]?.pit)) _jam.delete(c);
  for (const r of carWrecks) {
    const w = r.userData.wreck, p = r.position;
    if (w.smoke > 0 && (w.fume = (w.fume ?? Math.random()) - dt) < 0) { w.fume = 0.7 + Math.random() * 0.9; w.smoke--; world.spawnSmoke?.(new THREE.Vector3(p.x, p.y + 0.2, p.z), 0.5, true); }
    if (w.still) continue;
    w.t += dt;
    const h = groundY(p.x, p.z);
    if (w.air) {
      w.v -= 17 * dt; w.y += w.v * dt; p.x += w.x * dt; p.z += w.z * dt; w.yaw += w.spin * 0.5 * dt;
      w.turn += (w.over - w.turn) * (1 - Math.exp(-dt * 3.2)); r.rotation.z += w.spin * dt;
      r.rotation.x = Math.sin(w.t * 5) * 0.25 * Math.min(1, Math.abs(w.spin));
      if (w.y <= h) { w.y = h; if (w.v < -3.5 && !w.hop) { w.hop = true; w.v *= -0.28; w.x *= 0.5; w.z *= 0.5; w.spin *= 0.4; world.spawnTrackDust?.(new THREE.Vector3(p.x, h + 0.1, p.z), 0.7); } else { w.air = false; w.g = h; w.v = 0; w.roll = r.rotation.z; w.nose = r.rotation.x; } }
      p.y = w.y + w.half; r.rotation.y = w.yaw;
      continue;
    }
    w.g = w.y; const up = settleTo(w, h, dt); w.y = w.g;
    downhill(p.x, p.z, _D);
    const slides = _D.k > 0.5 && w.slid < 3.2 && !up;
    if (slides) { const v = Math.min(3.2, 1 + w.slid * 2) * dt; w.slid += v; p.x += _D.x * v; p.z += _D.z * v; w.yaw += w.spin * 0.2 * dt; }
    // (on the slope: its own lie first, then the turn of the ground)
    const k = 1 - Math.exp(-dt * 9), to = w.over + Math.round((w.roll - w.over) / 6.28318) * 6.28318;
    w.roll += (to - w.roll) * k; w.nose = (w.nose || 0) * (1 - k);
    slopeQuat(p.x, p.z, _q2, 0.66, 0.5, false); if (!w.q) w.q = new THREE.Quaternion(); w.q.slerp(_q2, k);
    r.quaternion.copy(w.q).multiply(_q.setFromEuler(_e.set(w.nose, w.yaw, w.roll)));
    p.y = w.y + w.half;
    if (!up && !slides && w.t > 1.6 && Math.abs(w.roll - to) < 0.01 && !stirring(p.x, p.z, 1)) w.still = true;
  }
}
