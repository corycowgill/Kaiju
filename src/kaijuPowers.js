// The six newer kaiju's powers (beam / roar / charge / ultimate, and the impact
// a beam, a charge or a signature slam ends in), one element each: magma,
// abyssal water, ice, prismatic blades, roots and thorns, magnetised scrap.
// Built from the power art kit in powerVfx.js (screen-facing energy ribbons,
// instanced atlas puffs and glow cards, all three programs shared with the
// original powers and linked by the vfx prewarm) plus solid instanced matter
// (rock, ice, crystal, root, thorn, scrap) on the same lit program as the
// explosion's fragments. Everything is built once at spawn; the per-frame
// work only writes instance attributes and uniforms.
import * as THREE from 'three';
import vfx, { flipTexture, placeScorch, acquirePooledLight, loadSheets } from './vfx.js';
import { puffs, trail, randStable as rs, releasePowerPart, takePowerPart } from './powerVfx.js';
import { matterShape } from './powerMatter.js';
import { fxStar, fxEye } from './fxBatch.js';
import { QUALITY_PROFILE, isMobile } from './quality.js';

const TAU = Math.PI * 2, PI = Math.PI;

// Gameplay numbers per kaiju: beam range / hit half-width, charge dash and
// blast radius, ultimate radius (game.js fireBeam / fireCharge / fireUltimate). (impact and ult were cut by
// a quarter in v1.29.92: the blasts read too large)
export const KAIJU_POWERS = Object.freeze({
  cindervault: { range: 205, width: 8, dash: 26, impact: 26, ult: 82 },
  brineveil: { range: 265, width: 6, dash: 38, impact: 16, ult: 93 },
  rimehorn: { range: 295, width: 5, dash: 27, impact: 26, ult: 105 },
  vesperax: { range: 230, width: 7, dash: 46, impact: 15, ult: 75 },
  thornwake: { range: 220, width: 8, dash: 29, impact: 22, ult: 102 },
  ferrumaw: { range: 320, width: 4, dash: 34, impact: 19, ult: 90 },
});

// ---------------------------------------------------------------- helpers
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
// 0 before a, ramps up to b, holds to c, down to d
const env = (T, a, b, c, d) => (T <= a || T >= d ? 0 : T < b ? (T - a) / (b - a) : T <= c ? 1 : 1 - (T - c) / (d - c));
const count = (n) => Math.max(3, Math.round(n * Math.max(0.35, QUALITY_PROFILE.particleMul) * (isMobile ? 0.7 : 1)));

/** One power: a group of layers ticked on sim time, everything freed at the end. */
class KaijuFx {
  constructor(world, group, life) {
    this.world = world; this.mesh = group; this.life = life; this.maxLife = life;
    this.T = 0; this.dead = false; this.layers = []; this.onEnd = [];
    // its solid pieces (rock, ice, crystal, root, scrap): how big they are, and when they go back into the ground
    this.solid = 1; this.solidEnd = Infinity;
  }
  start() { this.world.scene.add(this.mesh); this.mesh.updateMatrixWorld(true); for (const f of this.layers) f(0, 0); return this; }
  tick(dt) {
    if (this.dead) return;
    this.T += dt; this.life -= dt;
    if (this.life <= 0) { this.dispose(); return; }
    for (const f of this.layers) f(this.T, dt);
  }
  dispose() {
    this.dead = true;
    for (const f of this.onEnd) f();
    this.mesh.removeFromParent();
    // (puff layers and ribbons go back to powerVfx's pool for the next power: no buffers made in play)
    const pooled = [];
    this.mesh.traverse((o) => {
      if (o.userData.poolKey) { pooled.push(o); return; }
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData.keep && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material && !o.material.userData?.shared) o.material.dispose();
    });
    for (const o of pooled) releasePowerPart(o);
  }
}

/** An energy ribbon along pts ([x,y,z] in parent space), revealed over `rise` from t0. */
function ribbon(fx, parent, pts, color, width, o = {}) {
  const { energy = 1, t0 = 0, rise = 0.12, hold = 0.3, fade = 0.4, op = 1, scroll = 1 } = o;
  const r = trail(parent, pts, color, width, energy);
  fx.layers.push((T) => {
    r.uniforms.time.value = T * scroll;
    r.uniforms.reveal.value = cl((T - t0) / rise) * 1.06;
    r.uniforms.opacity.value = op * env(T, t0, t0 + 0.02, t0 + rise + hold, t0 + rise + hold + fade);
  });
  return r.mesh;
}

/** Instanced puffs (atlas smoke / fire, or additive glow cards); fn fills P per puff. */
const P = { x: 0, y: 0, z: 0, w: 1, h: 1, r: 0, o: 0, f: 0 };
function cloud(fx, parent, n, opts, fn) {
  const p = puffs(parent, count(n), flipTexture, opts);
  fx.layers.push((T) => {
    for (let i = 0; i < p.n; i++) {
      P.x = P.y = P.z = 0; P.w = P.h = 1; P.r = i * 2.399; P.o = 0; P.f = 0;
      fn(i, T, P, p.n);
      p.set(i, P.x, P.y, P.z, P.w, P.h, P.r, P.o, P.f);
    }
    p.flush();
  });
  return p;
}
const glow = (color) => ({ hot: true, ember: true, color }); // (specks: sparks, embers, drops of light)
const ball = (color) => ({ hot: true, color });              // (a soft ball of light)
const smoke = (color, textureWeight = 1) => ({ sheet: 'smoke_plume_8x8', color, textureWeight });
const fire = (color) => ({ sheet: 'fire_loop_8x8', color, additive: true });
const flare = (color) => ({ sheet: 'fire_loop_8x8', color, additive: true, textureWeight: 0 }); // (flame of a colour of its own: the sheet's is orange whatever it is tinted)
const spray = (color, textureWeight = 0.3) => ({ sheet: 'smoke_plume_8x8', color, textureWeight }); // (water and snow in the air: the plume sheet alone is grey smoke)
const burst = (color) => ({ sheet: 'energy_burst_8x8', color, additive: true });
const dust = (color) => ({ sheet: 'dust_burst_8x8', color, textureWeight: 0.6 });
const DUST = 0xd6cdbd; // the street's own (the sheet is tan already: tinted brown it was mud)

// ---- What the camera must see past: the pieces that stand up out of the ground, and what flies by the lens
const _at = new THREE.Vector3();
/** The share of its height h a piece standing at (x, z) may keep, so it does not hide the kaiju from the player: under the
 *  line from the lens to its knees. (An ultimate's spires and roots stood between the two like a fence.) */
function headroom(x, z, h) {
  if (!(fxStar.w > 0) || !(h > 0)) return 1;
  const dx = fxStar.x - fxEye.x, dz = fxStar.z - fxEye.z, L = Math.hypot(dx, dz);
  if (L < 14) return 1; // (seen through its own eyes)
  const px = x - fxEye.x, pz = z - fxEye.z, u = (px * dx + pz * dz) / (L * L);
  if (u < -0.15 || u > 0.93) return 1;
  const off = Math.abs(px * dz - pz * dx) / L, half = 6 + 7 * cl(u), k = sm((off - half - h * 0.18) / 9);
  if (k >= 1) return 1;
  const room = Math.max(2.5, (fxEye.y + (7 - fxEye.y) * cl(u)) * 0.72);
  return room >= h ? 1 : k + (1 - k) * room / h;
}
/** ...and of its size a piece that flies past the lens. */
const pastLens = (p, size) => sm((p.distanceTo(fxEye) - size * 1.4 - 5) / 12);
const _matterMats = new Map(); // look -> its material (shared by every piece that has it)
let _staging = false;          // inside the 'kaijuPowers' prewarm builder (see shards)
const _STAND_IN = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), _STAND_IN_N = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
_STAND_IN.colorSpace = THREE.SRGBColorSpace; _STAND_IN.needsUpdate = _STAND_IN_N.needsUpdate = true;
const _o = new THREE.Object3D();
_o.rotation.order = 'YXZ';
/** Instanced solid pieces; fn poses _o per piece (scale 0 = hidden). mat.heat: the colour
 *  each piece glows at its foot (a second, additive mesh on the same poses). */
function shards(fx, parent, shape, n, { heat = null, tex = null, gain = 1, tone = null, stands = false, bare = false, ...mat }, fn) {
  const k = count(n), spec = JSON.stringify(mat);
  // (its surface tile, once loaded: the tile carries the colour, so the material only scales it)
  let map = tex && flipTexture(`matter_${tex}_color`, !_staging), normalMap = tex && flipTexture(`matter_${tex}_normal`, !_staging);
  if (bare && map) map = _STAND_IN; // (its colour is in the shape itself: only the tile's pits and scratches are wanted)
  // (the effect-set prewarm stages every element, also those whose tiles are not loaded, as they
  // load with their kaiju: a 1x1 stand-in in each slot gives the same program without the download)
  if (_staging && tex && !map) { map = _STAND_IN; normalMap = _STAND_IN_N; }
  if (map) { mat.map = map; mat.color = tone ? new THREE.Color(tone[0], tone[1], tone[2]).multiplyScalar(gain) : new THREE.Color().setScalar(gain); if (normalMap) { mat.normalMap = normalMap; mat.normalScale = new THREE.Vector2(1.4, 1.4); } }
  // (pooled like the puff layers, with one material per kind: a new material has its program
  // looked up from scratch on its first draw, in the very frame the power goes off)
  const look = `${spec}|${gain}|${map ? tex : ''}|${!!normalMap}`, key = `matter|${shape}|${k}|${look}`;
  let mesh = takePowerPart(key);
  if (!mesh) {
    const m = _matterMats.get(look) || new THREE.MeshStandardMaterial({ ...mat, vertexColors: true });
    _matterMats.set(look, m); m.userData.shared = true;
    mesh = new THREE.InstancedMesh(matterShape(shape).geo, m, k);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = 'kaiju_power_matter'; mesh.userData.poolKey = key; mesh.userData.vfxPool = true; // (game.js's teardown keeps its buffer)
  }
  // (a material staged with the stand-ins takes its real tiles the first time they are there:
  // a texture swap, same program)
  if (map && map !== _STAND_IN && mesh.material.map === _STAND_IN && !bare) mesh.material.map = map;
  if (normalMap && normalMap !== _STAND_IN_N && mesh.material.normalMap === _STAND_IN_N) mesh.material.normalMap = normalMap;
  let glowMesh = null;
  if (heat != null && matterShape(shape).hot) {
    const hot = `heat|${heat}`;
    const m = _matterMats.get(hot) || new THREE.MeshBasicMaterial({ color: heat, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
    _matterMats.set(hot, m); m.userData.shared = true;
    // (a new mesh each time, over the pooled one's matrices: three draws what is equally far in the
    // order it was made, and the glow goes over the power's smoke, whose layers come from the pool)
    glowMesh = new THREE.InstancedMesh(matterShape(shape).hot, m, 0);
    glowMesh.count = k;
    glowMesh.frustumCulled = false;
    glowMesh.name = 'kaiju_power_matter_heat';
    Object.assign(glowMesh.userData, { poolKey: 'heat', once: true, vfxPool: true });
    glowMesh.instanceMatrix = mesh.instanceMatrix;
    parent.add(glowMesh);
  }
  parent.add(mesh);
  fx.layers.push((T) => {
    for (let i = 0; i < k; i++) {
      _o.position.set(0, 0, 0); _o.rotation.set(0, 0, 0); _o.scale.set(1e-4, 1e-4, 1e-4);
      fn(i, T, _o, k);
      if (_o.scale.y > 2e-4) {
        _at.copy(_o.position).applyMatrix4(parent.matrixWorld);
        const c = stands ? headroom(_at.x, _at.z, _o.scale.y) : pastLens(_at, _o.scale.y);
        if (c < 1) { if (stands) _o.position.y *= c; _o.scale.multiplyScalar(Math.max(1e-4, c)); }
      }
      if (fx.solid < 1 || T > fx.solidEnd) { const s = fx.solid * (1 - sm((T - fx.solidEnd) / 0.35)); _o.position.y *= s; _o.scale.multiplyScalar(Math.max(1e-4, s)); }
      _o.updateMatrix();
      mesh.setMatrixAt(i, _o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return mesh;
}
/** fn() once, when the effect's clock passes t. */
function at(fx, t, fn) {
  let done = false;
  fx.layers.push((T) => { if (!done && T >= t) { done = true; fn(); } });
}
/** A piece that comes up whole out of the ground at (x, z), leaning out along yaw a, stands, then goes back into it: up from
 *  t0 over `rise`, gone by t1. Its shape goes on below the ground (powerMatter.js), and the more it leans the deeper it is
 *  set, so its foot is never seen. (It grew from nothing on a flat foot, and a lean lifted half of that into the air.) */
function erupt(o, x, z, a, tilt, w, h, T, t0, rise, t1, sink = 0.5) {
  if (T < t0 || T > t1) return;
  const u = cl((T - t0) / rise), g = 1 - (1 - u) * (1 - u) * (1 - u), s = sm((T - (t1 - sink)) / sink), over = Math.sin(cl((T - t0) / (rise * 2.4)) * PI) * 0.05;
  o.position.set(x, -w * 0.3 * Math.sin(Math.abs(tilt)) - h * (1.08 * (1 - g) + 1.08 * s * s - over), z);
  o.rotation.y = a; o.rotation.x = tilt;
  o.scale.set(w, h, w);
}
/** The street where such pieces break through it: dust off each foot (spray, where that is water) and bits of it thrown up. */
function breach(fx, g, pts, { tint = DUST, per = 2, chips = 0, mat = BASALT, foot = 0.42 } = {}) { // (foot: how far out its shape meets the ground, of its width)
  const w = fx.world, wet = typeof w.isWater === 'function' ? w.isWater : null;
  g.updateMatrixWorld(true);
  const sea = pts.map((q) => { if (!wet || !q) return false; _at.set(q.x, 0, q.z).applyMatrix4(g.matrixWorld); return !!wet(_at.x, _at.z); });
  const p = cloud(fx, g, pts.length * per, { sheet: 'dust_burst_8x8', color: tint, textureWeight: 0.55 }, (i, T, p) => {
    const q = pts[i % pts.length], age = T - (q ? q.d : 9e9) - rs(i, 0, 0.07);
    if (age < 0) return;
    const a = i * 2.399, r = (q.w * 0.8 + 1) * (0.5 + 1.1 * (1 - Math.exp(-age * 3.2)));
    p.w = q.w * 1.7 + 2.5 + age * 6; p.h = p.w * 0.8;
    p.x = q.x + Math.sin(a) * r; p.z = q.z + Math.cos(a) * r; p.y = p.h * 0.32 + age * (sea[i % pts.length] ? 5 : 2.6);
    p.r = rs(i, -0.5, 0.5); p.f = Math.min(62, 8 + age * 36); p.o = Math.min(1, age * 14) * cl(1 - age / 1.7) * 0.62;
  });
  for (let i = 0; i < p.n; i++) if (sea[i % pts.length]) p.tint(i, 0xd8ecff, 1.7); // (the dust sheet is tan: turned to white)
  // (and the water stays broken round each foot for as long as it stands: they were cut off clean where they met the sea)
  const wade = pts.filter((q, i) => q && sea[i]);
  if (wade.length) cloud(fx, g, wade.length * (foot > 0.6 ? 6 : 4), { sheet: 'smoke_plume_8x8', color: 0xeaf4f8, textureWeight: 0.45 }, (i, T, p) => {
    const q = wade[i % wade.length], age = T - q.d;
    if (age < 0) return;
    const a = i * 2.399, wash = 1 + 0.16 * Math.sin(age * 3.1 + i * 1.7), k = headroom(g.position.x + q.x, g.position.z + q.z, q.h);
    p.x = q.x + Math.sin(a) * q.w * foot * wash * k; p.z = q.z + Math.cos(a) * q.w * foot * wash * k;
    p.w = (q.w * (0.4 + foot * 0.85) + 1.4) * wash * k; p.h = p.w * 0.42; p.y = p.h * 0.22; p.r = rs(i, -0.25, 0.25); p.f = 16 + (i * 7 + age * 5) % 30;
    p.o = Math.min(1, age * 7) * 0.62 * (1 - sm((T - Math.min(fx.solidEnd, fx.maxLife - 1.5)) / 0.8));
  });
  let n = 0;
  sea.forEach((on, i) => { if (on && n++ < 5) at(fx, pts[i].d, () => { _at.set(pts[i].x, 0, pts[i].z).applyMatrix4(g.matrixWorld); w.water?.splash?.(_at.x, _at.z, 2, 'power'); w.water?.ripple?.(_at.x, _at.z, 0.9); }); });
  if (chips) shards(fx, g, 'slab', chips, mat, (i, T, o) => {
    const q = pts[i % pts.length], age = T - q.d - 0.02;
    if (age < 0 || sea[i % pts.length]) return;
    const t = Math.min(age, 1.5), a = i * 2.399;
    arc(o.position, a, rs(i, 4, 13), rs(i + 9, 9, 22), 0.4, 34, t);
    o.position.x += q.x; o.position.z += q.z;
    o.rotation.set(t * rs(i, 3, 8) + i, t * 4 + i * 2, t * rs(i + 5, -4, 4));
    o.scale.setScalar(rs(i + 3, 0.7, 2) * (1 - sm((age - 1.7) / 0.5)));
  });
}
/** How long the body takes to run a charge of length L (game.js: DASH): what a charge leaves behind it keeps pace. */
const dashTime = (L) => Math.min(0.55, L / 95 + 0.06);
/** The air it tore through: strands of colour drawn out behind a charge, each its own length and none of them straight,
 *  in two ribbons (colours a and b). (Three rods of light, end to end.) */
function slipstream(fx, g, L, run, a, b, w = 1.9) {
  const lines = [[], []];
  for (let k = 0; k < 8; k++) {
    const pts = [], z0 = L * rs(k + 3, -0.05, 0.5), z1 = L * rs(k + 13, 0.72, 1.02), r = rs(k + 23, 3.5, 8), h = rs(k + 33, 3, 21), a0 = rs(k + 43, 0, TAU);
    for (let i = 0; i <= 14; i++) { const u = i / 14, q = a0 + u * rs(k + 53, -1.6, 1.6); pts.push([Math.sin(q) * r * (0.45 + 0.55 * u) + Math.sin(u * 6 + k) * 0.8, h + Math.cos(q) * 3.4 + (1 - u) * rs(k + 63, -3, 3) + Math.sin(u * 5 + k * 2) * 0.7, z0 + (z1 - z0) * u]); }
    lines[k % 2].push(pts);
  }
  ribbon(fx, g, lines[0], a, w, { rise: run, hold: 0.18, fade: 0.45, op: 0.7, energy: 0.8 });
  ribbon(fx, g, lines[1], b, w * 0.75, { rise: run, hold: 0.18, fade: 0.4, op: 0.7, energy: 0.9 });
}
/** Ballistic point: launched at t0 from (0,y0,0) with radial speed v along a, up speed u. */
function arc(Pt, a, v, u, y0, g, t) {
  Pt.x = Math.sin(a) * v * t; Pt.z = Math.cos(a) * v * t;
  Pt.y = Math.max(0.3, y0 + u * t - 0.5 * g * t * t);
}
// a polyline turned about y by ay after rolling about z by az (and moved by dx, dy, dz)
function turn(pts, ay, az = 0, dx = 0, dy = 0, dz = 0) {
  const cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  return pts.map(([x, y, z]) => { const x1 = x * cz - y * sz, y1 = x * sz + y * cz; return [x1 * cy + z * sy + dx, y1 + dy, -x1 * sy + z * cy + dz]; });
}
function circlePts(n, r = 1, y = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push([Math.sin(a) * r, y, Math.cos(a) * r]); }
  return pts;
}
// A crescent in the local XZ plane, bowed toward +z, spanning `span` rad of a circle of radius r
function crescentPts(r, span, n = 20) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * span; pts.push([Math.sin(a) * r, 0, Math.cos(a) * r - r]); }
  return pts;
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _Z = new THREE.Vector3(0, 0, 1);
function group(pos, dir) {
  const g = new THREE.Group();
  g.position.copy(pos);
  if (dir) { _v.copy(dir).normalize(); g.quaternion.setFromUnitVectors(_Z, _v); }
  return g;
}
const lightning = (world, a, b, color, life = 0.4, segs = 10) => {
  const e = vfx.spawn('chainLightning', { world, a, b, color, life, segs });
  if (e) world.effects.push(e);
};

// ---------------------------------------------------------------- per element
// Each element: beam(fx, g, L), impact(fx, g, e), roar(fx, g, R), charge(fx, g, L), ult(fx, g, R).
// g is the effect's root group: beams along +z from the mouth; the rest at ground level
// (charge along +z from where the dash started). Lifetimes are the fx's.

const MAGMA = { core: 0xfff1c0, hot: 0xffa040, magma: 0xff5a1e, deep: 0xb8200c, crust: 0x2b1d17, ash: 0xa3968c, soot: 0x6f655e };
const BASALT = { tex: 'basalt', gain: 2.5, tone: [1.06, 1, 0.94], color: 0x5a4c46, roughness: 0.92, metalness: 0.02, emissive: 0xff4a12, emissiveIntensity: 0.008 };
const BASALT_HOT = { ...BASALT, heat: 0xff6a22, stands: true };
const cinder = {
  life: { beam: 1.7, impact: 2.6, roar: 3.0, charge: 2.4, ult: 4.4 },
  beam(fx, g, L) {
    const bulge = Math.min(14, L * 0.05), pts = [];
    for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push([Math.sin(u * 9) * 0.4, bulge * Math.sin(PI * u), u * L]); }
    const y = (u) => bulge * Math.sin(PI * u);
    ribbon(fx, g, pts, MAGMA.deep, 11, { rise: 0.14, hold: 0.55, fade: 0.5, op: 0.55 });
    ribbon(fx, g, pts, MAGMA.magma, 6.5, { rise: 0.12, hold: 0.55, fade: 0.45 });
    ribbon(fx, g, pts, MAGMA.core, 2.2, { rise: 0.1, hold: 0.5, fade: 0.35 });
    // a rolling sleeve of flame along the jet
    cloud(fx, g, 22, fire(0xff8a3a), (i, T, p, n) => {
      const u = (i + 0.5) / n, born = u * 0.12;
      p.x = Math.sin(i * 2.4) * 1.5; p.y = y(u) + Math.cos(i * 1.7) * 1.2; p.z = u * L;
      p.w = p.h = 7 + 4 * rs(i, 0, 1) + (T - born) * 4; p.f = (T * 32 + i * 9) % 63;
      p.o = env(T, born, born + 0.06, 0.62, 1.05) * 0.85;
    });
    // molten globs streaming down the jet
    cloud(fx, g, 60, glow(MAGMA.hot), (i, T, p) => {
      const ph = (T * rs(i + 7, 1.5, 2.3) + rs(i + 3, 0, 1)) % 1, a = i * 2.4, r = 0.8 + rs(i + 5, 1, 4.4) * ph;
      p.x = Math.sin(a) * r; p.y = y(ph) + Math.cos(a) * r - 3 * ph * ph; p.z = ph * L;
      p.w = p.h = 0.9 + rs(i, 0, 1.7); p.o = env(T, 0, 0.05, 0.6, 0.95) * 0.9;
    });
    // ash and smoke boiling off it
    cloud(fx, g, 40, smoke(MAGMA.ash), (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n, age = T - 0.06 - u * 0.12 - rs(i + 2, 0, 0.16), k = rs(i + 6, 0.6, 1.5);
      if (age < 0) return;
      p.x = Math.sin(i * 3.1) * (1 + age * 4) * k; p.y = y(u) + 1 + age * (3 + 5 * k); p.z = u * L + rs(i + 9, -2, 2);
      p.w = p.h = (3 + age * 8) * k; p.f = Math.min(62, 6 + age * 30); p.o = Math.min(1, age * 6) * cl((1.7 - T) / 0.9) * 0.4;
    });
    // drips falling out of it
    cloud(fx, g, 20, glow(MAGMA.magma), (i, T, p, n) => {
      const u = (i + 0.5) / n, age = T - 0.08 - u * 0.15;
      if (age < 0) return;
      p.x = Math.sin(i * 5.3) * 2; p.z = u * L; p.y = y(u) - 14 * age * age;
      p.w = 0.9; p.h = 2.4; p.r = 0; p.o = cl(1 - age / 1.1) * 0.9;
    });
  },
  impact(fx, g, e, world) {
    const s = e / 16;
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone(), Math.min(3, 1.1 * s)); placeScorch(world, g.position, Math.min(16, e * 0.6)); });
    cloud(fx, g, 30, glow(MAGMA.hot), (i, T, p) => {
      const t = Math.min(T, 1.6), a = i * 2.399;
      arc(p, a, rs(i, 5, 15) * s, rs(i, 10, 24) * Math.sqrt(s), 1, 34, t);
      p.w = p.h = rs(i, 0.8, 1.9) * Math.sqrt(s); p.o = cl(1 - T / 1.7) * 0.95;
    });
    cloud(fx, g, 10, fire(0xff9a50), (i, T, p) => {
      const a = i * 2.399, r = rs(i, 0.2, 0.55) * e;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 1.2 * s;
      p.w = 5 * s; p.h = 3.6 * s; p.f = (T * 30 + i * 7) % 63; p.o = env(T, 0, 0.1, 1.4, 2.5) * 0.75;
    });
    cloud(fx, g, 14, smoke(MAGMA.ash), (i, T, p) => {
      const age = T - 0.1 - i * 0.03, a = i * 2.399;
      if (age < 0) return;
      p.x = Math.sin(a) * (2 + age * 3) * s; p.z = Math.cos(a) * (2 + age * 3) * s; p.y = (3 + age * 9) * s;
      p.w = p.h = (4 + age * 6) * s; p.f = Math.min(62, 8 + age * 24); p.o = Math.min(1, age * 5) * cl((2.6 - T) / 1.2) * 0.55;
    });
    shards(fx, g, 'rock', 12, BASALT, (i, T, o) => {
      const t = Math.min(T, 1.4), a = i * 2.399 + 0.4;
      arc(o.position, a, rs(i, 4, 11) * s, rs(i, 9, 20) * Math.sqrt(s), 1, 34, t);
      o.rotation.set(T * 5 + i, T * 3 + i * 2, 0);
      o.scale.setScalar(rs(i, 0.4, 1.2) * Math.sqrt(s) * (1 - sm((T - 2) / 0.6)));
    });
    if (e >= 20) cinder.spikes(fx, g, 6, e * 0.3, e * 0.85, e * 0.42, 0, 0.05, 2.0);
  },
  // basalt columns punched up through the street, a stand of them at a time
  spikes(fx, g, n, r0, r1, h, t0, spread, t1) {
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i + rs(i + 3, -0.4, 0.4)) * 2.399 + 0.3, r = r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n) * rs(i + 9, 0.9, 1.08), hh = rs(i, 0.5, 1) * h;
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, tilt: rs(i, 0.02, 0.22), h: hh, w: hh * rs(i + 5, 0.3, 0.42), d: t0 + (r / r1) * spread * 4 };
    });
    breach(fx, g, pts, { chips: Math.min(26, n * 2), foot: 1.05 });
    shards(fx, g, 'spike', n, BASALT_HOT, (i, T, o) => { const q = pts[i]; if (q) erupt(o, q.x, q.z, q.a, q.tilt, q.w, q.h, T, q.d, 0.17, t1 + q.d * 0.5); });
  },
  // (given the world, a crack stops at the water's edge: the ground it splits ends there)
  // (each wanders, doubles back a little and gives out where it likes: they were straight pieces of a wheel, lit like tubes)
  cracks(fx, g, n, R, t0, w, c1 = MAGMA.hot, c2 = MAGMA.magma, world = null) {
    const lines = [[], []], M = Math.round(n * 1.6), N = 22;
    for (let k = 0; k < M; k++) {
      const pts = [], full = k % 3 !== 2, a0 = (k / M) * TAU + rs(k, -0.2, 0.2), end = R * (full ? rs(k + 7, 0.7, 1) : rs(k + 7, 0.3, 0.55));
      let turn = 0;
      for (let j = 0; j <= N; j++) {
        const u = j / N, r = 1.5 + u * end;
        turn = turn * 0.72 + rs(k * 29 + j, -0.09, 0.09); // (a random walk: kinks at every size)
        const b = a0 + turn * Math.min(1, 14 / r + 0.45) + Math.sin(u * 5 + k * 2) * 0.12 * u, x = Math.sin(b) * r, z = Math.cos(b) * r;
        if (j && world?.isWater?.(g.position.x + x, g.position.z + z)) break;
        pts.push([x, 0.35, z]);
      }
      if (pts.length > 2) lines[k % 2].push(pts);
    }
    for (let k = 0; k < 2; k++) if (lines[k].length) ribbon(fx, g, lines[k], k ? c2 : c1, w * 0.55, { t0, rise: 0.35, hold: 1.3, fade: 0.9, op: 0.85, scroll: 0.12, energy: 0.55 });
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone().setY(4), 1.8); world.spawnShockwave?.(g.position.clone(), MAGMA.magma, R); });
    cinder.cracks(fx, g, 9, R, 0, 2.6, MAGMA.hot, MAGMA.magma, world);
    const K = 9;
    // lava fountains bursting up in a ring that runs outward
    const gr = Array.from({ length: K }, (_, k) => { const r = R * rs(k, 0.35, 0.92); return { a: (k / K) * TAU + rs(k, -0.3, 0.3), r, d: 0.05 + (r / R) * 0.4 }; });
    cloud(fx, g, K * 5, fire(0xff7a2a), (i, T, p) => {
      const q = gr[i % K], j = Math.floor(i / K), age = T - q.d - j * 0.05;
      if (age < 0) return;
      p.x = Math.sin(q.a) * q.r; p.z = Math.cos(q.a) * q.r;
      // (a fountain stands on the ground and gives out at its top: these blew away over the roofs as pink rags)
      const up = 1 - Math.exp(-age * 5);
      p.y = 2.6 + j * 3.1 * up; p.w = 7.5 - j * 0.9 + age * 2; p.h = (9 - j * 0.8) * (0.5 + 0.5 * up); p.r = rs(i, -0.25, 0.25); p.f = (T * 34 + i * 5) % 63;
      p.o = env(age, 0, 0.08, 0.6 - j * 0.05, 1.25 - j * 0.1) * 0.9;
    });
    cloud(fx, g, K * 5, glow(MAGMA.hot), (i, T, p) => {
      const q = gr[i % K], age = T - q.d;
      if (age < 0) return;
      const t = Math.min(age, 1.8);
      arc(p, i * 2.4, rs(i, 2, 9), rs(i, 18, 34), 1, 30, t);
      p.x += Math.sin(q.a) * q.r; p.z += Math.cos(q.a) * q.r;
      p.w = p.h = rs(i, 1, 2.6); p.o = cl(1 - age / 1.9);
    });
    cloud(fx, g, 32, smoke(MAGMA.ash), (i, T, p) => {
      const a = i * 2.399, age = T - 0.1;
      if (age < 0) return;
      const r = R * (1 - Math.exp(-age * 2.4)) * rs(i, 0.5, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 4 + age * 8;
      p.w = p.h = 9 + age * 6; p.f = Math.min(62, 10 + age * 20); p.o = Math.min(1, age * 4) * cl((3 - T) / 1.3) * 0.42;
    });
    cinder.spikes(fx, g, 12, R * 0.32, R * 0.95, 15, 0.05, 0.1, 2.1);
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    slipstream(fx, g, L, run, MAGMA.magma, MAGMA.hot, 2.6);
    // a molten scar where it ran
    cloud(fx, g, 16, fire(0xff6a20), (i, T, p, n) => {
      const z = ((i + 0.5) / n) * L, t0 = (z / L) * run;
      p.x = Math.sin(i * 2.7) * 3; p.z = z; p.y = 1.2;
      p.w = 10; p.h = 6; p.f = (T * 30 + i * 11) % 63; p.o = env(T, t0, t0 + 0.05, 1.3, 2.3) * 0.9;
    });
    cloud(fx, g, 22, smoke(MAGMA.ash), (i, T, p, n) => {
      const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
      if (age < 0) return;
      p.x = Math.sin(i * 2.1) * (3 + age * 4); p.z = z; p.y = 3 + age * 6;
      p.w = p.h = 6 + age * 6; p.f = Math.min(62, 8 + age * 24); p.o = Math.min(1, age * 5) * cl((2.4 - T) / 1.1) * 0.5;
    });
    shards(fx, g, 'rock', 14, BASALT, (i, T, o, n) => {
      const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
      if (age < 0) return;
      const t = Math.min(age, 1.3), side = i % 2 ? 1 : -1;
      o.position.set(side * (4 + rs(i, 6, 14) * t), Math.max(0.5, 2 + rs(i, 12, 22) * t - 17 * t * t), z + rs(i, 0, 8) * t);
      o.rotation.set(T * 6 + i, T * 4, 0);
      o.scale.setScalar(rs(i, 0.5, 1.3) * (1 - sm((T - 1.8) / 0.5)));
    });
  },
  ult(fx, g, R, world) {
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone().setY(8), 3); placeScorch(world, g.position, 24); world.spawnShockwave?.(g.position.clone(), MAGMA.magma, R); });
    cinder.cracks(fx, g, 14, R, 0.05, 3.4, MAGMA.hot, MAGMA.magma, world);
    // the eruption column and its ash crown
    cloud(fx, g, 26, fire(0xffa040), (i, T, p) => {
      const age = T - i * 0.04, a = i * 2.399;
      if (age < 0) return;
      p.x = Math.sin(a) * (3 + age * 2); p.z = Math.cos(a) * (3 + age * 2); p.y = 6 + age * 26;
      p.w = p.h = 14 + age * 6; p.f = (T * 30 + i * 7) % 63; p.o = env(age, 0, 0.1, 1.2, 2.2) * 0.95;
    });
    // (it climbs out of the vent and rolls over at its top: the crown used to be there from the start, black balls in the sky)
    cloud(fx, g, 64, smoke(MAGMA.soot), (i, T, p) => {
      const born = (i / 64) * 1.5, age = T - 0.12 - born;
      if (age < 0) return;
      const up = 1 - Math.exp(-age * 1.5), k = rs(i, 0.7, 1.3), roll = Math.max(0, up - 0.45) / 0.55, a = i * 2.399 + age * 0.35;
      const r = 2 + 5 * k * age + roll * roll * 24 * k;
      p.x = Math.sin(a) * r + age * 1.5; p.z = Math.cos(a) * r; p.y = 5 + up * (52 + 12 * k) - roll * roll * 7 * (k - 0.6);
      p.w = p.h = (9 + 17 * up + 3 * age) * k; p.f = Math.min(62, 5 + age * 18);
      p.o = Math.min(1, age * 4) * cl((4.4 - T) / 1.6) * 0.6;
    });
    // lava bombs thrown over the whole radius, each with its fire and smoke behind it; it bursts where it lands
    const NB = isMobile ? 12 : 22, bombs = Array.from({ length: NB }, (_, k) => ({ a: rs(k, 0, TAU), r: R * rs(k + 3, 0.25, 0.95), d: rs(k + 9, 0.1, 1.0), fl: rs(k + 5, 1.0, 1.6), h: rs(k + 2, 40, 75), hit: false }));
    let booms = 0;
    const path = (b, u, out) => { out.x = Math.sin(b.a) * b.r * u; out.z = Math.cos(b.a) * b.r * u; out.y = 20 + 4 * b.h * u * (1 - u) - 20 * u; };
    shards(fx, g, 'bomb', NB, { ...BASALT, heat: 0xff7a2a }, (i, T, o) => {
      const b = bombs[i], u = b ? (T - b.d) / b.fl : -1;
      if (u < 0 || u > 1) {
        if (u > 1 && !b.hit) { b.hit = true; if (booms++ < (isMobile ? 4 : 9)) world.spawnExplosion?.(new THREE.Vector3(Math.sin(b.a) * b.r, 0.5, Math.cos(b.a) * b.r).add(g.position), 0.9); }
        return;
      }
      path(b, u, o.position); o.rotation.set(T * 6 + i, T * 4 + i * 2, 0); o.scale.setScalar(rs(i + 30, 0.7, 1.5));
    });
    cloud(fx, g, NB * 4, fire(0xffa860), (i, T, p) => {
      const b = bombs[i % NB], j = Math.floor(i / NB), u = (T - b.d - 0.028 * j) / b.fl;
      if (u < 0 || u > 1) return;
      path(b, u, p); p.w = p.h = 4.4 - j * 0.7; p.r = i * 1.7; p.f = (T * 40 + i * 9) % 63; p.o = 0.95 - j * 0.18;
    });
    cloud(fx, g, NB * 6, smoke(MAGMA.soot), (i, T, p) => {
      const b = bombs[i % NB], j = Math.floor(i / NB), at0 = b.d + 0.06 + j * b.fl * 0.15, age = T - at0;
      if (age < 0 || at0 > b.d + b.fl) return;
      path(b, (at0 - b.d) / b.fl, p); p.y += age * 3; p.w = p.h = 2.4 + age * 6; p.f = Math.min(62, 8 + age * 30); p.o = cl(1 - age / 1.1) * 0.42;
    });
    cinder.spikes(fx, g, 24, R * 0.24, R * 0.97, 24, 0.1, 0.18, 3.2);
  },
};

const SEA = { core: 0xeafffb, teal: 0x39dfd7, deep: 0x1c6fb0, foam: 0xd6f2f0, lum: 0x61ffe1, abyss: 0x0d3c5a };
const brine = {
  life: { beam: 1.5, impact: 2.2, roar: 2.4, charge: 1.8, ult: 4.4 },
  beam(fx, g, L) {
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], SEA.deep, 14, { rise: 0.1, hold: 0.45, fade: 0.4, op: 0.5 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], SEA.teal, 6.5, { rise: 0.09, hold: 0.45, fade: 0.4 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], SEA.core, 2.4, { rise: 0.08, hold: 0.42, fade: 0.3 });
    // a churning double helix of current around the jet
    for (let k = 0; k < 2; k++) {
      const pts = [];
      for (let i = 0; i <= 80; i++) { const u = i / 80, a = u * L * 0.16 + k * PI, r = 2.6 + u * 1.5; pts.push([Math.sin(a) * r, Math.cos(a) * r, u * L]); }
      const m = ribbon(fx, g, pts, k ? SEA.lum : SEA.foam, 1.3, { rise: 0.12, hold: 0.42, fade: 0.4, op: 0.9 });
      fx.layers.push((T) => { m.rotation.z = T * 9 * (k ? 1 : -1); });
    }
    cloud(fx, g, 44, spray(SEA.foam), (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n, age = T - u * 0.1 - rs(i + 4, 0, 0.12);
      if (age < 0) return;
      const a = i * 2.399, r = 1 + age * 7;
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r * 0.6 + age * 3; p.z = u * L + age * 10;
      p.w = p.h = (2.4 + age * 8) * rs(i + 8, 0.7, 1.4); p.f = Math.min(62, 4 + age * 40); p.o = Math.min(1, age * 8) * cl((1.4 - T) / 0.7) * 0.36;
    });
    cloud(fx, g, 60, glow(SEA.foam), (i, T, p) => {
      // (drops torn off the jet, falling away from it: they were a comb of little sticks all along it)
      const u = rs(i + 5, 0, 1), ph = (T * 1.6 + rs(i, 0, 1)) % 1, a = i * 2.4, r = 1.2 + 6 * ph * rs(i + 11, 0.4, 1);
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r - 5 * ph * ph; p.z = Math.min(L, u * L + ph * 22);
      p.w = p.h = rs(i + 2, 0.6, 1.4); p.o = env(T, 0, 0.04, 0.5, 0.8) * 0.85;
    });
    cloud(fx, g, 18, glow(SEA.lum), (i, T, p, n) => {
      const u = (i + 0.5) / n, a = i * 2.399 + T * 1.5;
      p.x = Math.sin(a) * 6; p.y = Math.cos(a) * 4; p.z = u * L;
      p.w = p.h = 1.3; p.o = env(T, 0.05, 0.2, 0.9, 1.5) * (0.5 + 0.5 * Math.sin(T * 12 + i));
    });
  },
  impact(fx, g, e) {
    const s = e / 16;
    cloud(fx, g, 1, burst(SEA.teal), (i, T, p) => { p.y = 3 * s; p.w = p.h = 18 * s; p.f = Math.min(63, T * 70); p.o = cl(1 - T / 0.8); });
    cloud(fx, g, 30, spray(SEA.foam), (i, T, p) => {
      const a = i * 2.399, t = Math.min(T, 1.6);
      arc(p, a, rs(i, 3, 9) * s, rs(i, 14, 28) * Math.sqrt(s), 1, 22, t);
      p.w = p.h = (3 + T * 6) * s * rs(i + 5, 0.7, 1.2); p.y += p.h * 0.3; p.f = Math.min(62, T * 40); p.o = Math.min(1, T * 12) * cl((2.2 - T) / 1) * 0.5;
    });
    cloud(fx, g, 50, glow(SEA.foam), (i, T, p) => {
      const a = i * 2.399, t = Math.min(T, 1.4);
      arc(p, a, rs(i, 4, 14) * s, rs(i, 12, 30) * Math.sqrt(s), 1, 30, t);
      p.w = p.h = rs(i + 3, 0.6, 1.5) * Math.sqrt(s); p.o = cl(1 - T / 1.4);
    });
    // a ring of spray running out along the ground
    cloud(fx, g, 34, spray(0xe6f6f5), (i, T, p, n) => {
      const a = (i + rs(i, -0.4, 0.4)) / n * TAU, r = e * (0.3 + 0.9 * (1 - Math.exp(-T * 3))) * rs(i + 7, 0.85, 1.05);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = Math.max(5 * s, r * TAU / n * 2); p.h = p.w * 0.7; p.y = p.h * 0.36 + T * 1.5;
      p.r = rs(i, -0.4, 0.4); p.f = Math.min(62, T * 30); p.o = Math.min(1, T * 16) * cl(1 - T / 1.6) * 0.5;
    });
    if (e >= 20) brine.spout(fx, g, 0, e * 1.6, 1.6);
  },
  // a column of water thrown straight up, opening at its top and coming down round itself
  spout(fx, g, t0, H, dur) {
    const G = 46, v0 = Math.sqrt(2 * G * H), up = v0 / G;
    cloud(fx, g, 90, spray(SEA.foam), (i, T, p, n) => {
      const age = T - t0 - (i / n) * dur * 0.55;
      if (age < 0 || age > up * 2) return;
      const k = rs(i, 0.55, 1), y = v0 * Math.sqrt(k) * age - 0.5 * G * age * age;
      if (y < -1) return;
      const a = i * 2.399, r = 1 + rs(i + 5, 1.2, 5) * age * age;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = Math.max(1.5, y); p.r = rs(i, -0.2, 0.2);
      // (drawn out the way it flies, and thinning as it comes down: a column of water, not of steam)
      p.w = 3 + age * 3.4; p.h = p.w * (1.2 + 0.9 * Math.abs(v0 - G * age) / v0); p.f = Math.min(62, 6 + age * 26); p.o = Math.min(1, age * 9) * cl((up * 2 - age) / (up * 1.3)) * 0.55;
    });
    cloud(fx, g, 50, glow(SEA.foam), (i, T, p, n) => {
      const age = T - t0 - (i / n) * dur * 0.5;
      if (age < 0 || age > 2) return;
      arc(p, i * 2.399, rs(i + 5, 2, 9), v0 * rs(i, 0.6, 1.05), 1, G, age);
      p.w = p.h = rs(i, 0.8, 1.8); p.o = p.y > 0.4 ? cl(2 - age) : 0;
    });
  },
  // A wall of water running out: a broken crest over a foaming foot that never leaves the ground, thrown spray above it.
  // (Three rings of separate grey puffs at three heights: balls of smoke that hung in the air.)
  ringWave(fx, g, R, t0, dur, h) {
    const front = (age) => R * (1 - Math.pow(1 - cl(age / dur), 2.2));
    cloud(fx, g, 168, spray(SEA.foam, 0.22), (i, T, p, n) => {
      const age = T - t0;
      if (age < 0) return;
      const rank = i % 4, m = n / 4, up = Math.sin(cl(age / dur) * PI * 0.92 + 0.18), a = ((i - rank) / 4 + rs(i, -0.5, 0.5)) / m * TAU + rank * 0.4;
      const lag = rank === 3 ? 0.09 : rank * 0.035, r = Math.max(0.5, front(age - lag) * rs(i + 9, 0.95, 1.03));
      const gap = r * TAU / m, size = Math.min(15, Math.max(4.5, gap * 1.9)) * rs(i + 4, 0.8, 1.25);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r;
      p.w = size * (rank === 3 ? 1.6 : 1.2); p.h = size * (rank === 3 ? 0.7 : 1);
      p.y = rank === 3 ? p.h * 0.3 : p.h * 0.3 + rank * h * 0.17 * up * rs(i + 6, 0.6, 1.3);
      p.r = rs(i + 2, -0.6, 0.6); p.f = Math.min(62, 4 + age * 34); p.o = env(age, 0, 0.08, dur * 0.5, dur * 1.1) * [0.55, 0.42, 0.3, 0.4][rank];
    });
    cloud(fx, g, 70, glow(SEA.foam), (i, T, p) => {
      const a = i * 2.399, born = rs(i + 3, 0, dur * 0.7), age = T - t0 - born;
      if (age < 0 || age > 1.1) return;
      const r = front(born) + rs(i + 5, 8, 26) * age;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 1 + h * 0.3 + rs(i + 7, 6, 18) * age - 17 * age * age;
      p.w = p.h = rs(i, 0.7, 1.7); p.o = p.y > 0.3 ? cl(1.1 - age) : 0;
    });
    for (let k = 0; k < 2; k++) {
      const m = ribbon(fx, g, circlePts(48, 1, 0.6), k ? SEA.lum : SEA.teal, 3, { t0: t0 + k * 0.08, rise: 0.01, hold: dur * 0.35, fade: dur * 0.5, op: 0.6 });
      fx.layers.push((T) => { const r = Math.max(0.01, front(T - t0 - k * 0.08)); m.scale.set(r, 1, r); });
    }
  },
  roar(fx, g, R, world) {
    at(fx, 0.28, () => world.spawnShockwave?.(g.position.clone(), SEA.teal, R));
    // the water pulled in, then the pressure released
    cloud(fx, g, 44, spray(SEA.foam), (i, T, p, n) => {
      const a = (i + rs(i, -0.5, 0.5)) / n * TAU + T * 3, r = R * rs(i + 5, 0.35, 0.6) * (1 - cl(T / 0.3));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 1.8 + (i % 3) * 1.6;
      p.w = 8; p.h = 4.4; p.r = rs(i, -0.4, 0.4); p.f = 10 + T * 30; p.o = env(T, 0, 0.06, 0.22, 0.32) * 0.55;
    });
    cloud(fx, g, 1, burst(SEA.teal), (i, T, p) => { p.y = 10; p.w = p.h = 46; p.f = Math.min(63, Math.max(0, T - 0.26) * 60); p.o = env(T, 0.26, 0.3, 0.5, 1.1); });
    brine.ringWave(fx, g, R, 0.28, 1.4, 22);
    cloud(fx, g, 36, glow(SEA.lum), (i, T, p) => {
      const age = T - 0.28, a = i * 2.399 + T * 0.8;
      if (age < 0) return;
      const r = R * rs(i, 0.2, 1) * cl(age * 1.5);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + rs(i, 0, 14) + age * 3;
      p.w = p.h = 1.7; p.o = env(age, 0, 0.1, 1.2, 2) * (0.6 + 0.4 * Math.sin(T * 10 + i));
    });
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    for (let k = 0; k < 2; k++) {
      const pts = [];
      for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * 8 + k * PI; pts.push([Math.sin(a) * 6, 9 + Math.cos(a) * 6, u * L]); }
      ribbon(fx, g, pts, k ? SEA.lum : SEA.foam, 3, { rise: run, hold: 0.45, fade: 0.6, op: 0.95 });
    }
    ribbon(fx, g, [[0, 9, 0], [0, 9, L]], SEA.teal, 8, { rise: run, hold: 0.4, fade: 0.5, op: 0.65 });
    // spray thrown off both sides of the wake
    cloud(fx, g, 56, spray(SEA.foam), (i, T, p, n) => {
      const z = ((i >> 1) + rs(i, 0, 1)) / (n >> 1) * L, age = T - (z / L) * run, side = i % 2 ? 1 : -1, k = rs(i + 5, 0.6, 1.3);
      if (age < 0) return;
      p.w = p.h = (3.5 + age * 7) * k;
      p.x = side * (4 + age * 10 * k); p.z = z; p.y = p.h * 0.34 + (age * 12 - 9 * age * age) * k; p.f = Math.min(62, age * 36); p.o = Math.min(1, age * 10) * cl((1.6 - T) / 0.7) * 0.55;
    });
    cloud(fx, g, 30, glow(SEA.foam), (i, T, p, n) => {
      const z = (i / n) * L, age = T - (z / L) * run;
      if (age < 0 || age > 1) return;
      arc(p, (i % 2 ? 1 : -1) * rs(i, 1.1, 2), rs(i, 6, 14), rs(i, 10, 18), 3, 30, age);
      p.z += z; p.w = p.h = rs(i, 0.8, 1.8); p.o = 1 - age;
    });
  },
  ult(fx, g, R, world) {
    // a whirlpool winding the city in, a spout, then the sea let go
    const arms = 6, lines = [[], []];
    for (let k = 0; k < arms; k++) {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const u = i / 40, a = (k / arms) * TAU + u * 4.2; pts.push([Math.sin(a) * R * u, 0.8, Math.cos(a) * R * u]); }
      lines[k % 2].push(pts);
    }
    for (let k = 0; k < 2; k++) {
      const m = ribbon(fx, g, lines[k], k ? SEA.teal : SEA.foam, 3.6, { rise: 0.35, hold: 1.4, fade: 0.4, op: 0.5, energy: 0.4 });
      fx.layers.push((T) => { m.rotation.y = -T * 1.8; const s = 1 - 0.75 * sm(T / 1.9); m.scale.set(s, 1, s); });
    }
    // (the foam lies along its arms and is drawn in with them)
    cloud(fx, g, 132, spray(SEA.foam, 0.22), (i, T, p, n) => {
      const m = Math.ceil(n / arms), u = (Math.floor(i / arms) + rs(i, 0, 1)) / m, a = ((i % arms) / arms) * TAU + u * 4.2 - T * 1.8 + rs(i + 3, -0.1, 0.1), r = R * u * (1 - 0.75 * sm(T / 1.9)) + rs(i + 7, -2, 2);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = rs(i + 5, 5, 10) * (0.6 + 0.5 * u); p.h = p.w * 0.55; p.y = p.h * 0.36 + (1 - u) * 5 * sm(T / 1.8) * rs(i + 9, 0.2, 1);
      p.r = rs(i, -0.4, 0.4); p.f = (10 + T * 14 + i * 5) % 62; p.o = env(T, u * 0.3, u * 0.3 + 0.2, 1.7, 2.05) * 0.5;
    });
    brine.spout(fx, g, 1.5, 58, 2.2);
    at(fx, 1.9, () => { world.spawnShockwave?.(g.position.clone(), SEA.teal, R * 1.05); world.shake?.(1.6, 0.6); });
    brine.ringWave(fx, g, R * 1.05, 1.9, 1.7, 26);
    cloud(fx, g, 60, glow(SEA.lum), (i, T, p) => {
      const u = rs(i, 0.1, 1), a = i * 2.399 + T * (3 - u * 1.5), r = T < 1.9 ? R * u * (1 - 0.8 * sm(T / 1.9)) : R * u * (0.2 + 0.9 * sm((T - 1.9) / 1.2));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + rs(i, 0, 20);
      p.w = p.h = 1.6; p.o = env(T, 0, 0.3, 3.4, 4.3) * (0.6 + 0.4 * Math.sin(T * 9 + i));
    });
  },
};

const ICE = { core: 0xffffff, pale: 0xd9f1ff, blue: 0x73baff, deep: 0x2f6fd0, snow: 0xf2f8ff };
const ICEMAT = { tex: 'ice', gain: 0.92, tone: [0.8, 0.95, 1.08], color: 0xcdeeff, roughness: 0.1, metalness: 0.06, emissive: 0x2f7fc0, emissiveIntensity: 0.05, heat: 0x3f8fd0, stands: true };
const rime = {
  life: { beam: 2.8, impact: 2.8, roar: 3.2, charge: 3.0, ult: 4.8 },
  // ice spires out of the ground (in g's frame), each leaning out from (cx, cz)
  spires(fx, g, pts, o2) {
    const { rise = 0.16, t1 = 2.3, sink = 0.5, mat = ICEMAT } = o2;
    breach(fx, g, pts, { tint: 0xf0f6fb, foot: 0.8 });
    shards(fx, g, 'crystal', pts.length, mat, (i, T, o) => {
      const q = pts[i];
      if (!q) return;
      erupt(o, q.x, q.z, q.a + i, q.tilt * Math.cos(i), q.w, q.h, T, q.d, rise, t1 + q.d * 0.4, sink);
    });
  },
  ring(n, r0, r1, h0, h1, d0, dPer, seed = 0) {
    return Array.from({ length: n }, (_, i) => {
      const a = rs(i + seed, 0, TAU), r = rs(i + seed + 11, r0, r1), h = rs(i + seed + 3, h0, h1);
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, tilt: rs(i + seed + 5, 0.02, 0.2), w: h * rs(i + 4, 0.36, 0.5), h, d: d0 + (r / Math.max(1, r1)) * dPer };
    });
  },
  beam(fx, g, L, world, origin, dir) {
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], ICE.deep, 10, { rise: 0.12, hold: 0.5, fade: 0.5, op: 0.45 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], ICE.blue, 4.2, { rise: 0.11, hold: 0.5, fade: 0.45 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], ICE.core, 1.6, { rise: 0.1, hold: 0.48, fade: 0.35 });
    cloud(fx, g, 34, glow(ICE.snow), (i, T, p) => {
      const ph = (T * 1.4 + i * 0.618) % 1, a = i * 2.4 + T * 4, r = 2 + 3 * rs(i, 0, 1);
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r; p.z = ph * L;
      p.w = p.h = 1.2 + 0.6 * Math.sin(T * 20 + i); p.o = env(T, 0, 0.05, 0.6, 1.0) * 0.9;
    });
    // frost vapour hanging where it passed
    cloud(fx, g, 44, spray(ICE.pale), (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n, age = T - u * 0.11 - rs(i + 3, 0, 0.1);
      if (age < 0) return;
      p.x = Math.sin(i * 3.3) * (1.5 + age * 2.5); p.y = Math.cos(i * 2.1) * (1 + age) - age * 2; p.z = u * L;
      p.w = p.h = (3 + age * 4) * rs(i + 6, 0.7, 1.4); p.f = Math.min(62, 6 + age * 18); p.o = Math.min(1, age * 6) * cl((2.8 - T) / 1.4) * 0.34;
    });
    // and a line of ice spikes grown up out of the street beneath it
    const ground = new THREE.Group();
    ground.position.set(origin.x, 0, origin.z);
    const yaw = Math.atan2(dir.x, dir.z), flat = Math.hypot(dir.x, dir.z) || 1, pts = [];
    for (let i = 0; i < 16; i++) {
      const u = 0.12 + (i / 16) * 0.88, along = u * L * flat, side = (i % 2 ? 1 : -1) * rs(i, 2, 7);
      const h = rs(i + 2, 5, 11) * (0.6 + 0.4 * u);
      pts.push({ x: Math.sin(yaw) * along + Math.cos(yaw) * side, z: Math.cos(yaw) * along - Math.sin(yaw) * side, a: yaw + (side > 0 ? PI / 2 : -PI / 2), tilt: rs(i, 0.02, 0.2), w: h * 0.42, h, d: u * 0.12 });
    }
    fx.mesh.add(ground); // (the effect's root: world space)
    rime.spires(fx, ground, pts, { t1: 2.2, sink: 0.6 });
  },
  impact(fx, g, e) {
    const s = e / 16;
    rime.spires(fx, g, rime.ring(e >= 20 ? 11 : 7, e * 0.12, e * 0.75, 4 * s, 8.5 * s, 0, 0.12), { t1: 2.1 });
    cloud(fx, g, 24, spray(ICE.pale), (i, T, p) => {
      const a = i * 2.399, r = e * (0.2 + 0.8 * (1 - Math.exp(-T * 3))) * rs(i, 0.4, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + T * 3;
      p.w = p.h = (5 + T * 5) * s; p.f = Math.min(62, T * 24); p.o = Math.min(1, T * 10) * cl((2.6 - T) / 1.2) * 0.5;
    });
    cloud(fx, g, 28, glow(ICE.snow), (i, T, p) => {
      const t = Math.min(T, 1.5);
      arc(p, i * 2.399, rs(i, 4, 12) * s, rs(i, 8, 22) * Math.sqrt(s), 1, 26, t);
      p.w = p.h = 1.3 * Math.sqrt(s); p.o = cl(1 - T / 1.6) * (0.6 + 0.4 * Math.sin(T * 25 + i));
    });
    cloud(fx, g, 1, burst(ICE.blue), (i, T, p) => { p.y = 4 * s; p.w = p.h = 16 * s; p.f = Math.min(63, T * 70); p.o = cl(1 - T / 0.8); });
  },
  blizzard(fx, g, R, t0, dur, n, h) {
    // (driven snow: long low drifts turning round it, not clouds of grey smoke on three floors)
    cloud(fx, g, Math.round(n * 1.7), spray(ICE.snow, 0.25), (i, T, p) => {
      const age = T - t0 - rs(i + 2, 0, 0.25);
      if (age < 0) return;
      const f = 1 - Math.pow(1 - cl(age / dur), 2), k = Math.pow(rs(i + 5, 0, 1), 1.8), a = i * 2.399 + age * (1.7 - k), r = R * f * Math.sqrt(rs(i, 0.12, 1.1));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = rs(i + 7, 9, 17) + age * 4; p.h = p.w * rs(i + 8, 0.34, 0.6);
      p.y = p.h * 0.4 + k * h; p.r = rs(i + 9, -0.25, 0.25);
      p.f = Math.min(62, 8 + age * 18); p.o = env(age, 0, 0.15, dur * 0.7, dur * 1.25) * 0.36;
    });
    cloud(fx, g, n * 3, glow(ICE.snow), (i, T, p) => {
      const age = T - t0;
      if (age < 0) return;
      const a = i * 2.399 + age * 2.2, r = R * cl(age / dur + 0.15) * rs(i, 0.2, 1.05);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = Math.max(0.3, rs(i, 1, h * 1.3) - age * 3 + Math.sin(age * 5 + i));
      p.w = p.h = rs(i + 3, 0.7, 1.5); p.o = env(age, 0, 0.1, dur, dur * 1.3);
    });
  },
  roar(fx, g, R) {
    cloud(fx, g, 1, burst(ICE.blue), (i, T, p) => { p.y = 10; p.w = p.h = 40; p.f = Math.min(63, T * 60); p.o = cl(1 - T / 1); });
    rime.blizzard(fx, g, R, 0, 1.6, 54, 20);
    rime.spires(fx, g, rime.ring(20, R * 0.3, R * 0.95, 5.5, 12, 0.05, 0.5, 4), { t1: 2.5 });
    const m = ribbon(fx, g, circlePts(48, 1, 0.6), ICE.pale, 2.6, { rise: 0.01, hold: 0.8, fade: 0.8, op: 0.8 });
    fx.layers.push((T) => { const r = Math.max(0.01, R * (1 - Math.pow(1 - cl(T / 1.2), 2))); m.scale.set(r, 1, r); });
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    const pts = [];
    for (let i = 0; i < 18; i++) {
      const z = ((i >> 1) / 9) * L + 4, side = i % 2 ? 1 : -1, h = rs(i, 5, 11);
      pts.push({ x: side * rs(i + 1, 6, 12), z: z + rs(i + 6, -1.5, 1.5), a: side * PI / 2, tilt: rs(i, 0.05, 0.25), w: h * 0.42, h, d: (z / L) * run });
    }
    rime.spires(fx, g, pts, { t1: 2.4, sink: 0.6 });
    slipstream(fx, g, L, run, ICE.pale, ICE.blue);
    cloud(fx, g, 48, spray(ICE.snow), (i, T, p, n) => {
      const z = (i + rs(i, 0, 1)) / n * L, age = T - (z / L) * run, side = i % 2 ? 1 : -1, k = rs(i + 4, 0.6, 1.3);
      if (age < 0) return;
      p.w = p.h = (4.5 + age * 5) * k;
      p.x = side * (4 + age * 7 * k); p.z = z; p.y = p.h * 0.36 + age * 3 * k;
      p.f = Math.min(62, 6 + age * 20); p.o = Math.min(1, age * 8) * cl((2.8 - T) / 1.2) * 0.42;
    });
  },
  ult(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), ICE.blue, R));
    cloud(fx, g, 1, burst(ICE.pale), (i, T, p) => { p.y = 16; p.w = p.h = 80; p.f = Math.min(63, T * 50); p.o = cl(1 - T / 1.3); });
    // three waves of glacier spires, each further out and taller
    rime.spires(fx, g, [...rime.ring(9, R * 0.2, R * 0.4, 9, 16, 0.05, 0.25, 1), ...rime.ring(12, R * 0.4, R * 0.7, 12, 21, 0.35, 0.35, 21),
      ...rime.ring(13, R * 0.7, R, 14, 26, 0.7, 0.4, 41)], { t1: 3.4, sink: 0.7, rise: 0.2 });
    rime.blizzard(fx, g, R * 1.05, 0.1, 2.6, 80, 30);
    cloud(fx, g, 40, spray(ICE.pale), (i, T, p) => {
      const a = i * 2.399, r = R * rs(i, 0.1, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2.4;
      p.w = 18; p.h = 6; p.r = rs(i, -0.1, 0.1); p.f = (10 + T * 10) % 62; p.o = env(T, 0.4 + (r / R) * 0.8, 1.2 + (r / R) * 0.8, 3.6, 4.8) * 0.45;
    });
  },
};

const PRISM = { violet: 0xbe62ff, pink: 0xff6ad5, cyan: 0x6ae8ff, white: 0xf6e2ff, deep: 0x7a2fd0 };
const RAINBOW = [PRISM.violet, PRISM.pink, PRISM.cyan, PRISM.white, 0xffd36a];
const AMETHYST = { tex: 'amethyst', gain: 1.35, tone: [1.08, 0.92, 1.1], color: 0x8a52d6, roughness: 0.14, metalness: 0.12, emissive: 0x7a2fd0, emissiveIntensity: 0.06, heat: 0xb050ff, stands: true };
const vesp = {
  life: { beam: 1.2, impact: 2.0, roar: 2.4, charge: 1.4, ult: 3.8 },
  // scythe crescents, baked into one mesh per colour: each [r, span, roll, dx, dy, dz, upright]
  blades(fx, parent, list, c1, c2, o) {
    const outer = [], inner = [];
    for (const [r, span, roll, dx = 0, dy = 0, dz = 0, upright = false] of list) {
      const shape = (rr, sp) => (upright ? crescentPts(rr, sp).map(([x, , z]) => [x, -z, 0]) : crescentPts(rr, sp));
      outer.push(turn(shape(r, span), 0, roll, dx, dy, dz));
      inner.push(turn(shape(r * 0.97, span * 0.9), 0, roll, dx, dy, dz));
    }
    const w = list[0][0];
    return [ribbon(fx, parent, outer, c1, w * 0.3, o), ribbon(fx, parent, inner, c2, w * 0.09, o)];
  },
  // clumps of amethyst broken up through the street
  gems(fx, g, pts, t1, sink = 0.5) {
    breach(fx, g, pts, { foot: 0.7 });
    shards(fx, g, 'gem', pts.length, AMETHYST, (i, T, o) => { const q = pts[i]; if (q) erupt(o, q.x, q.z, q.a + i, q.tilt, q.w, q.h, T, q.d, 0.14, t1 + q.d * 0.3, sink); });
  },
  ring(n, r0, r1, h0, h1, d0, dPer) {
    return Array.from({ length: n }, (_, i) => {
      const a = (i + rs(i, -0.4, 0.4)) * 2.399, r = r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n) * rs(i + 3, 0.9, 1.06), h = rs(i + 6, h0, h1);
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, tilt: rs(i + 9, -0.16, 0.16), h, w: h * rs(i + 12, 0.36, 0.5), d: d0 + (r / Math.max(1, r1)) * dPer };
    });
  },
  glints(fx, g, n, fn) {
    const p = cloud(fx, g, n, glow(0xffffff), fn);
    for (let i = 0; i < p.n; i++) p.tint(i, RAINBOW[i % RAINBOW.length]);
  },
  beam(fx, g, L) {
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], PRISM.deep, 9, { rise: 0.06, hold: 0.48, fade: 0.4, op: 0.6 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], PRISM.violet, 4, { rise: 0.06, hold: 0.48, fade: 0.35 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], PRISM.white, 1.6, { rise: 0.05, hold: 0.46, fade: 0.3 });
    // the light split into a fan of colours
    ribbon(fx, g, [[[0, 0, 0], [-0.06 * L, -0.02 * L, L]], [[0, 0, 0], [0.06 * L, 0.02 * L, L]]], PRISM.pink, 1.8, { rise: 0.08, hold: 0.44, fade: 0.35, op: 0.9 });
    ribbon(fx, g, [[0, 0, 0], [0, 0.035 * L, L]], PRISM.cyan, 1.8, { rise: 0.08, hold: 0.44, fade: 0.35, op: 0.9 });
    // three scythe crescents riding the beam, one behind the other
    const rider = new THREE.Group();
    g.add(rider);
    vesp.blades(fx, rider, [[10, 1.9, 0, 0, 0, 0], [9, 1.8, 0.9, 0, 0, -24], [9, 1.8, -0.9, 0, 0, -48]], PRISM.violet, PRISM.white, { rise: 0.04, hold: 0.55, fade: 0.2, op: 0.95 });
    fx.layers.push((T) => { rider.position.z = Math.min(L + 48, T * 340); rider.visible = rider.position.z < L + 40; });
    vesp.glints(fx, g, 40, (i, T, p) => {
      const u = rs(i, 0, 1), a = i * 2.4;
      p.x = Math.sin(a) * rs(i, 1, 4) + u * L * (i % 3 - 1) * 0.04; p.y = Math.cos(a) * rs(i, 1, 4); p.z = u * L;
      p.w = p.h = 1.8 * (0.4 + 0.6 * Math.abs(Math.sin(T * 30 + i))); p.o = env(T, u * 0.1, u * 0.1 + 0.03, 0.65, 1.05);
    });
  },
  impact(fx, g, e) {
    const s = e / 16;
    vesp.gems(fx, g, vesp.ring(e >= 20 ? 9 : 6, e * 0.12, e * 0.62, 4 * s, 9 * s, 0, 0.1), 1.7);
    // an X of two blades through the hit
    vesp.blades(fx, g, [[10 * s, 2.2, 0.8, 0, 9 * s, 0, true], [10 * s, 2.2, -0.8, 0, 9 * s, 0, true]], PRISM.pink, PRISM.white, { rise: 0.08, hold: 0.2, fade: 0.3 });
    vesp.glints(fx, g, 30, (i, T, p) => {
      const t = Math.min(T, 1.3);
      arc(p, i * 2.399, rs(i, 5, 14) * s, rs(i, 8, 20) * Math.sqrt(s), 2, 24, t);
      p.w = p.h = 1.1 * Math.sqrt(s); p.o = cl(1 - T / 1.4);
    });
    cloud(fx, g, 1, burst(PRISM.violet), (i, T, p) => { p.y = 4 * s; p.w = p.h = 16 * s; p.f = Math.min(63, T * 70); p.o = cl(1 - T / 0.7); });
  },
  // a ring of blades (arcs of the unit circle, scaled out to the front) spinning at height y
  bladeRing(fx, g, nArc, y, R, t0, dur, spin, c) {
    const ring = new THREE.Group(), outer = [], inner = [];
    ring.position.y = y;
    g.add(ring);
    for (let k = 0; k < nArc; k++) {
      const a = (k / nArc) * TAU;
      outer.push(turn(crescentPts(1, 0.9).map(([x, , z]) => [x, 0, z + 1]), a));
      inner.push(turn(crescentPts(0.98, 0.8).map(([x, , z]) => [x, 0, z + 0.98]), a));
    }
    const o = { t0, rise: 0.06, hold: dur * 0.6, fade: dur * 0.4 };
    ribbon(fx, ring, outer, c, 3.4, o);
    ribbon(fx, ring, inner, PRISM.white, 1, o);
    fx.layers.push((T) => {
      const r = Math.max(0.01, R * (0.1 + 0.9 * sm((T - t0) / dur)));
      ring.scale.set(r, 1, r); ring.rotation.y = T * spin;
    });
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), PRISM.violet, R));
    vesp.bladeRing(fx, g, 6, 5, R, 0, 1.1, 3, PRISM.violet);
    vesp.bladeRing(fx, g, 5, 12, R * 0.85, 0.08, 1.1, -3.6, PRISM.pink);
    vesp.gems(fx, g, vesp.ring(16, R * 0.3, R * 0.95, 6, 12, 0, 0.5), 2.0);
    vesp.glints(fx, g, 50, (i, T, p) => {
      const a = i * 2.399 + T * 2, r = R * rs(i, 0.1, 1) * cl(T * 1.4);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = rs(i, 2, 18);
      p.w = p.h = 1.4 * (0.4 + 0.6 * Math.abs(Math.sin(T * 24 + i))); p.o = env(T, 0, 0.1, 1.5, 2.3);
    });
    cloud(fx, g, 44, spray(0xe0d2f4, 0.4), (i, T, p, n) => {
      const a = (i + rs(i, -0.4, 0.4)) / n * TAU, r = R * (1 - Math.pow(1 - cl(T / 1.2), 2)) * rs(i + 4, 0.92, 1.04);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2.4; p.r = rs(i, -0.3, 0.3);
      p.w = Math.max(7, r * TAU / n * 1.8); p.h = 6; p.f = Math.min(62, T * 40); p.o = cl(1 - T / 1.3) * 0.35;
    });
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    slipstream(fx, g, L, run, PRISM.pink, PRISM.cyan);
    // an X slashed through the air at the end of the dash
    vesp.blades(fx, g, [[16, 2.4, 0.75, 0, 14, L * 0.85, true], [16, 2.4, -0.75, 0, 14, L * 0.85, true]], PRISM.violet, PRISM.white, { t0: 0.12, rise: 0.08, hold: 0.4, fade: 0.45 });
    vesp.glints(fx, g, 30, (i, T, p, n) => {
      const z = (i / n) * L, age = T - (z / L) * run;
      if (age < 0) return;
      p.x = Math.sin(i * 2.4) * (3 + age * 6); p.y = 3 + rs(i, 0, 16) + age * 3; p.z = z;
      p.w = p.h = 1.8; p.o = cl(1 - age / 1);
    });
  },
  ult(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), PRISM.violet, R));
    // a tornado of blades thrown out over the radius
    vesp.bladeRing(fx, g, 6, 5, R, 0, 2.6, 4.2, PRISM.violet);
    vesp.bladeRing(fx, g, 5, 13, R * 0.75, 0.15, 2.6, -5, PRISM.pink);
    vesp.bladeRing(fx, g, 4, 27, R * 0.3, 0.3, 2.6, 6, PRISM.cyan); // (no wider: the camera stands at half the radius)
    vesp.gems(fx, g, vesp.ring(26, R * 0.2, R * 0.97, 9, 21, 0.2, 1.1), 3.1, 0.6);
    vesp.glints(fx, g, 90, (i, T, p) => {
      const u = rs(i, 0.05, 1), a = i * 2.399 + T * (5 - 3 * u), r = R * u * cl(T / 2);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = rs(i, 2, 44);
      p.w = p.h = 1.6 * (0.4 + 0.6 * Math.abs(Math.sin(T * 22 + i))); p.o = env(T, 0, 0.2, 3, 3.8);
    });
    cloud(fx, g, 1, burst(PRISM.violet), (i, T, p) => { p.y = 18; p.w = p.h = 70; p.f = Math.min(63, T * 50); p.o = cl(1 - T / 1.2); });
  },
};

const WOOD = { leaf: 0xa4c653, glow: 0xe4ff8c, moss: 0x7aa233, spore: 0xd9ff7a, earth: 0x8c7454 };
const ROOT = { tex: 'bark', gain: 2.3, color: 0x7a5a36, roughness: 0.95, metalness: 0, emissive: 0x3f7a12, emissiveIntensity: 0.03, heat: 0x7fc424, stands: true };
const THORN = { tex: 'bark', gain: 2.4, color: 0x8a7040, roughness: 0.8, metalness: 0, emissive: 0x587a14, emissiveIntensity: 0.05 };
const thorn = {
  life: { beam: 1.6, impact: 2.8, roar: 3.4, charge: 2.8, ult: 4.8 },
  // roots heaved up out of the ground, clawing outward (their thorns are on them)
  roots(fx, g, pts, t1) {
    breach(fx, g, pts, { tint: 0xc9b797, chips: Math.min(24, pts.length) });
    shards(fx, g, 'root', pts.length, ROOT, (i, T, o) => {
      const q = pts[i];
      if (!q) return;
      const lash = T > q.d ? Math.exp(-(T - q.d) * 3.2) * Math.sin((T - q.d) * 13 + i) * 0.16 : 0; // (it whips as it comes up)
      erupt(o, q.x, q.z, q.a + rs(i + 4, -0.5, 0.5), rs(i + 8, -0.08, 0.16) + lash, q.h, q.h, T, q.d, 0.24, t1 + q.d * 0.4, 0.6);
    });
  },
  ring(n, r0, r1, h0, h1, d0, dPer, seed = 0) {
    return Array.from({ length: n }, (_, i) => {
      const a = rs(i + seed, 0, TAU), r = rs(i + seed + 7, r0, r1), h = rs(i + seed + 2, h0, h1);
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, w: h * 0.26, h, d: d0 + (r / Math.max(1, r1)) * dPer };
    });
  },
  spores(fx, g, n, R, t0, life, hMax) {
    cloud(fx, g, n, glow(WOOD.spore), (i, T, p) => {
      const age = T - t0 - rs(i, 0, 0.4);
      if (age < 0) return;
      const a = i * 2.399 + age * 0.6, r = R * rs(i + 1, 0.1, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + age * rs(i, 3, 9) + Math.sin(age * 3 + i) * 1.5;
      p.w = p.h = 1.5 + Math.sin(T * 6 + i) * 0.4; p.o = env(age, 0, 0.2, life * 0.7, life) * 0.85;
      if (p.y > hMax) p.o = 0;
    });
  },
  beam(fx, g, L) {
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], WOOD.moss, 9, { rise: 0.12, hold: 0.55, fade: 0.45, op: 0.65 });
    ribbon(fx, g, [[[-2, 0, 0], [-0.07 * L, 0, L]], [[2, 0, 0], [0.07 * L, 0, L]], [[0, 1, 0], [0, 0.04 * L, L]]], WOOD.glow, 2.2, { rise: 0.12, hold: 0.5, fade: 0.35, op: 0.9 });
    // a volley of thorns, fanned and staggered
    const N = 18, speed = 300;
    const tip = (i, T, out) => {
      const d = (i % 6) * 0.03 + Math.floor(i / 6) * 0.05, z = Math.max(0, T - d) * speed;
      const fan = rs(i, -1, 1) * 0.07, lift = rs(i + 4, -1, 1) * 0.04;
      out.set(fan * Math.min(z, L), lift * Math.min(z, L) + 2 * Math.sin(Math.min(1, z / L) * PI), Math.min(z, L));
      return z < L + 2 && T >= d;
    };
    shards(fx, g, 'thorn', N, THORN, (i, T, o) => {
      if (!tip(i, T, o.position)) return;
      o.rotation.x = PI / 2;
      const s = rs(i, 0.8, 1.3);
      o.scale.set(1.7 * s, 11 * s, 1.7 * s);
    });
    // spore wakes behind each thorn
    cloud(fx, g, N * 3, glow(WOOD.spore), (i, T, p) => {
      const k = i % N, j = Math.floor(i / N);
      if (!tip(k, T - j * 0.025, _v)) return;
      p.x = _v.x; p.y = _v.y; p.z = _v.z; p.w = p.h = 2.6 - j * 0.6; p.o = 0.9 - j * 0.2;
    });
    cloud(fx, g, 12, dust(0x8fae58), (i, T, p) => {
      const a = i * 2.399, t = T;
      p.x = Math.sin(a) * (1 + t * 8); p.y = Math.cos(a) * (1 + t * 6); p.z = 3 + t * 12;
      p.w = p.h = 3 + t * 8; p.f = Math.min(62, t * 50); p.o = cl(1 - t / 0.8) * 0.5;
    });
  },
  impact(fx, g, e) {
    const s = e / 16, big = e >= 20;
    thorn.roots(fx, g, thorn.ring(big ? 9 : 6, e * 0.12, e * 0.66, 5 * s, 10 * s, 0, 0.12), 2.0);
    thorn.spores(fx, g, 24, e * 0.6, 0, 2.2, 30);
    cloud(fx, g, 16, dust(0x8f7a58), (i, T, p) => {
      const a = i * 2.399, r = e * (0.2 + 0.8 * (1 - Math.exp(-T * 3))) * rs(i, 0.5, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + T * 2;
      p.w = p.h = (5 + T * 5) * s; p.f = Math.min(62, T * 30); p.o = cl(1 - T / 2) * 0.55;
    });
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), WOOD.leaf, R));
    cinder.cracks(fx, g, 10, R, 0, 2, WOOD.leaf, WOOD.moss, world);
    cloud(fx, g, 1, burst(WOOD.leaf), (i, T, p) => { p.y = 8; p.w = p.h = 44; p.f = Math.min(63, T * 60); p.o = cl(1 - T / 1); });
    thorn.roots(fx, g, thorn.ring(26, R * 0.26, R * 0.95, 9, 18, 0.04, 0.6, 3), 2.6);
    thorn.spores(fx, g, 44, R, 0.1, 2.8, 40);
    // (leaves whirled up with it)
    cloud(fx, g, 60, spray(0x86a63e, 0), (i, T, p) => {
      const a = i * 2.399 + T * 1.1, r = R * rs(i, 0.2, 1) * cl(T * 1.6);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = Math.max(0.6, 3 + rs(i + 2, 0, 14) - T * 2 + Math.sin(T * 5 + i));
      p.w = 0.7; p.h = 0.35 + 0.4 * Math.abs(Math.sin(T * 9 + i)); p.r = T * 5 + i; p.f = 20; p.o = env(T, 0.1, 0.3, 1.8, 2.8) * 0.8;
    });
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const z = ((i >> 1) / 8) * L + 3, side = i % 2 ? 1 : -1, h = rs(i, 7, 13);
      pts.push({ x: side * rs(i + 1, 6, 11), z, a: side * PI / 2 + rs(i, -0.6, 0.6), w: h * 0.26, h, d: (z / L) * run });
    }
    thorn.roots(fx, g, pts, 2.2);
    slipstream(fx, g, L, run, WOOD.leaf, WOOD.glow);
    cloud(fx, g, 24, dust(0x8f7a58), (i, T, p, n) => {
      const z = (i / n) * L, age = T - (z / L) * run;
      if (age < 0) return;
      p.x = Math.sin(i * 2.4) * (3 + age * 6); p.z = z; p.y = 2 + age * 4;
      p.w = p.h = 6 + age * 6; p.f = Math.min(62, age * 34); p.o = cl(1 - age / 1.6) * 0.55;
    });
  },
  ult(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), WOOD.leaf, R));
    // a forest torn up out of the city
    cinder.cracks(fx, g, 14, R, 0.05, 2.4, WOOD.leaf, WOOD.moss, world);
    cloud(fx, g, 1, burst(WOOD.leaf), (i, T, p) => { p.y = 14; p.w = p.h = 80; p.f = Math.min(63, T * 50); p.o = cl(1 - T / 1.2); });
    thorn.roots(fx, g, [...thorn.ring(14, R * 0.18, R * 0.45, 14, 24, 0.05, 0.4, 1), ...thorn.ring(24, R * 0.45, R, 16, 30, 0.45, 0.8, 31)], 3.4);
    thorn.spores(fx, g, 80, R, 0.2, 3.8, 60);
    cloud(fx, g, 34, spray(0xb9c98f, 0.4), (i, T, p) => {
      const a = i * 2.399, r = R * rs(i, 0.1, 1), age = T - 0.3 - (r / R) * 0.8;
      if (age < 0) return;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 6 + age * 6;
      p.w = p.h = 14 + age * 6; p.f = Math.min(62, 8 + age * 16); p.o = Math.min(1, age * 3) * cl((4.6 - T) / 1.6) * 0.45;
    });
  },
};

const IRON = { pink: 0xff6589, hot: 0xffd0ac, copper: 0xefad72, spark: 0xffc27a, arc: 0xff8fc0 };
const SCRAP = { tex: 'iron', bare: true, gain: 1.5, color: 0xa39c94, roughness: 0.46, metalness: 0.5, emissive: 0x4a0c1c, emissiveIntensity: 0.03 };
/** n pieces of torn steel in three kinds (girders, sheets, wads of wreckage), posed by fn as one lot: fn(i, T, o). */
function scrap(fx, g, n, fn) {
  const kinds = isMobile || n < 9 ? [['sheet', 1.15], ['girder', 1.7]] : [['sheet', 1.15], ['girder', 1.8], ['wad', 0.8]];
  kinds.forEach(([shape, size], k) => shards(fx, g, shape, Math.ceil(n / kinds.length), SCRAP, (i, T, o) => { fn(i * kinds.length + k, T, o); o.scale.multiplyScalar(size); }));
}
const ferr = {
  life: { beam: 1.2, impact: 2.2, roar: 2.6, charge: 1.6, ult: 4.4 },
  sparks(fx, g, n, s, t0 = 0) {
    cloud(fx, g, n, glow(IRON.spark), (i, T, p) => {
      const age = T - t0;
      if (age < 0) return;
      const t = Math.min(age, 1.2);
      arc(p, i * 2.399, rs(i, 6, 18) * s, rs(i, 6, 22) * Math.sqrt(s), 2, 34, t);
      p.w = p.h = rs(i + 6, 0.7, 1.7) * Math.sqrt(s); p.o = cl(1 - age / rs(i, 0.5, 1.2));
    });
  },
  beam(fx, g, L, world, origin, dir) {
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], IRON.pink, 9, { rise: 0.04, hold: 0.4, fade: 0.5, op: 0.65 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], IRON.hot, 3.4, { rise: 0.035, hold: 0.38, fade: 0.4 });
    ribbon(fx, g, [[0, 0, 0], [0, 0, L]], 0xffffff, 1.4, { rise: 0.03, hold: 0.36, fade: 0.3 });
    // the rails: coil rings strung out along the shot, flashing in sequence
    const NR = 12, rings = [[], []];
    for (let k = 0; k < NR; k++) {
      const z = Math.pow((k + 0.5) / NR, 1.4) * L * 0.95, r = 2.6 + (k % 3) * 0.8;
      rings[k % 2].push(circlePts(30, r, 0).map(([x, , y]) => [x, y, z]));
    }
    for (let k = 0; k < 2; k++) {
      const m = ribbon(fx, g, rings[k], k ? IRON.copper : IRON.pink, 0.9, { t0: k * 0.04, rise: 0.02, hold: 0.1, fade: 0.3, op: 0.8 });
      fx.layers.push((T) => { const sc = 1 + T * 1.6; m.scale.set(sc, sc, 1); });
    }
    // scrap slugs fired down the rail
    scrap(fx, g, 10, (i, T, o) => {
      const z = Math.max(0, T - i * 0.025) * 420;
      if (z > L || T < i * 0.025) return;
      o.position.set(Math.sin(i * 2.4) * 1.5, Math.cos(i * 2.4) * 1.5, z);
      o.rotation.set(T * 30 + i, T * 20, i);
      o.scale.setScalar(rs(i, 1.2, 2.2));
    });
    cloud(fx, g, 36, glow(IRON.spark), (i, T, p) => {
      const u = rs(i, 0, 1), age = T - u * 0.06, t = Math.min(Math.max(0, age), 0.8), a = i * 2.399;
      p.x = Math.sin(a) * rs(i, 4, 14) * t; p.y = Math.cos(a) * rs(i, 4, 14) * t - 10 * t * t; p.z = u * L;
      p.w = p.h = rs(i + 4, 0.8, 1.7); p.o = age < 0 ? 0 : cl(1 - age / 0.8);
    });
    at(fx, 0.02, () => {
      _w.copy(dir).normalize();
      for (let k = 0; k < 2; k++) {
        const b = origin.clone().addScaledVector(_w, L * (0.45 + k * 0.4));
        b.x += rs(k, -6, 6); b.y += rs(k + 1, -4, 4);
        lightning(world, origin, b, IRON.arc, 0.35, 10);
      }
    });
  },
  impact(fx, g, e, world) {
    const s = e / 16;
    at(fx, 0, () => {
      world.spawnExplosion?.(g.position.clone(), Math.min(2.6, 0.9 * s));
      for (let k = 0; k < (e >= 20 ? 3 : 2); k++) {
        const a = rs(k, 0, TAU), r = e * rs(k + 2, 0.5, 1.1);
        lightning(world, g.position.clone().setY(g.position.y + 4 * s), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(0.4), IRON.arc, 0.4, 8);
      }
    });
    ferr.sparks(fx, g, 40, s);
    if (e >= 20) ferr.field(fx, g, 8, e * 1.5, e * 0.8, 0, 0.5, IRON.pink, IRON.copper);
    scrap(fx, g, e >= 20 ? 18 : 10, (i, T, o) => {
      const t = Math.min(T, 1.5);
      arc(o.position, i * 2.399, rs(i, 5, 14) * s, rs(i, 8, 20) * Math.sqrt(s), 1, 30, t);
      o.rotation.set(T * 7 + i, T * 5 + i, i);
      o.scale.setScalar(rs(i, 1.2, 2.6) * Math.sqrt(s) * (1 - sm((T - 1.7) / 0.5)));
    });
    cloud(fx, g, 1, burst(IRON.pink), (i, T, p) => { p.y = 3 * s; p.w = p.h = 15 * s; p.f = Math.min(63, T * 70); p.o = cl(1 - T / 0.7); });
  },
  // magnetic field lines: loops out of the body that land on the ground around it
  field(fx, g, n, R, H, t0, hold, c1, c2) {
    const lines = [[], []];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, pts = [];
      for (let i = 0; i <= 24; i++) {
        // (out of its chest, and each loop its own size: they were one neat fountain out of its feet)
        const u = i / 24, r = R * rs(k + 40, 0.55, 1.05) * u, y = 15 + H * rs(k + 50, 0.6, 1.15) * Math.sin(PI * u) * (1 - u * 0.35) - 15 * u, b = a + rs(k + 60, -0.5, 0.5) * u;
        pts.push([Math.sin(b) * r, Math.max(0.5, y), Math.cos(b) * r]);
      }
      lines[k % 2].push(pts);
    }
    for (let k = 0; k < 2; k++) {
      const m = ribbon(fx, g, lines[k], k ? c1 : c2, 1.1, { t0, rise: 0.25, hold, fade: 0.4, op: 0.6, scroll: 3, energy: 0.7 });
      fx.layers.push((T) => { m.rotation.y = (T - t0) * 0.4; });
    }
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => {
      world.spawnShockwave?.(g.position.clone(), IRON.pink, R);
      for (let k = 0; k < (isMobile ? 3 : 6); k++) {
        const a = rs(k + 9, 0, TAU), r = R * rs(k, 0.45, 0.9);
        lightning(world, g.position.clone().setY(g.position.y + 22), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(0.4), IRON.arc, 0.5, 12);
      }
    });
    ferr.field(fx, g, 10, R * 0.85, 26, 0, 0.9, IRON.pink, IRON.copper);
    // scrap dragged up off the street, held in orbit, then thrown out
    scrap(fx, g, 42, (i, T, o) => {
      const a0 = rs(i, 0, TAU), r0 = R * rs(i + 1, 0.3, 0.75), lift = rs(i + 2, 6, 22), sz = 1.2 + 2.6 * Math.pow(rs(i + 3, 0, 1), 2);
      if (T < 0.8) {
        const k = sm(T / 0.5), a = a0 + T * 2.4, r = r0 * (1 - 0.35 * k);
        o.position.set(Math.sin(a) * r, 0.5 + lift * k, Math.cos(a) * r);
      } else {
        const t = T - 0.8, a = a0 + 0.8 * 2.4, r = r0 * 0.65 + t * rs(i, 40, 70);
        o.position.set(Math.sin(a) * r, Math.max(0.4, lift + 10 * t - 25 * t * t), Math.cos(a) * r);
      }
      o.rotation.set(T * 4 + i, T * 3, i);
      o.scale.setScalar(sz * (1 - sm((T - 2.1) / 0.4)));
    });
    cloud(fx, g, 46, glow(IRON.spark), (i, T, p) => {
      const a = i * 2.399 + T * 2.4, r = R * rs(i, 0.15, 0.8), y = rs(i, 2, 22);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = y;
      p.w = p.h = rs(i + 6, 0.8, 1.7); p.o = env(T, 0, 0.1, 0.8, 1.4) * Math.abs(Math.sin(T * 25 + i));
    });
  },
  charge(fx, g, L) {
    const run = dashTime(L);
    const pts = [];
    for (let i = 0; i <= 90; i++) { const u = i / 90, a = u * L * 0.3; pts.push([Math.sin(a) * 7, 8 + Math.cos(a) * 7, u * L]); }
    ribbon(fx, g, pts, IRON.pink, 3, { rise: run, hold: 0.45, fade: 0.55, op: 0.95 });
    ribbon(fx, g, [[0, 8, -3], [0, 8, L]], IRON.hot, 7, { rise: run, hold: 0.4, fade: 0.5, op: 0.65 });
    cloud(fx, g, 40, glow(IRON.spark), (i, T, p, n) => {
      const z = (i / n) * L, age = T - (z / L) * run;
      if (age < 0 || age > 1) return;
      arc(p, (i % 2 ? 1 : -1) * rs(i, 1.2, 2.2), rs(i, 8, 18), rs(i, 6, 14), 1, 30, age);
      p.z += z; p.w = p.h = rs(i + 6, 0.8, 1.7); p.o = 1 - age;
    });
    scrap(fx, g, 12, (i, T, o) => {
      const z = (i / 12) * L, age = T - (z / L) * run;
      if (age < 0) return;
      const t = Math.min(age, 1.1);
      arc(o.position, (i % 2 ? 1 : -1) * rs(i, 1, 2), rs(i, 6, 14), rs(i, 8, 16), 1, 30, t);
      o.position.z += z; o.rotation.set(T * 8 + i, T * 5, 0); o.scale.setScalar(rs(i, 1.2, 2.4) * (1 - sm((T - 1.2) / 0.4)));
    });
  },
  ult(fx, g, R, world) {
    // a maelstrom of scrap whirled up around it, held, then let fly
    let arcs = 0;
    fx.layers.push((T) => {
      if (T < 0.15 * arcs || arcs >= (isMobile ? 8 : 18) || T > 3) return;
      const k = arcs++, a = rs(k + 30, 0, TAU), r = R * rs(k + 3, 0.3, 0.95);
      lightning(world, g.position.clone().setY(g.position.y + rs(k, 20, 50)), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(0.4), IRON.arc, 0.45, 12);
    });
    ferr.field(fx, g, 14, R * 0.9, 50, 0, 2.6, IRON.pink, IRON.copper);
    at(fx, 2.7, () => { world.spawnShockwave?.(g.position.clone(), IRON.pink, R); world.shake?.(1.5, 0.6); });
    scrap(fx, g, 96, (i, T, o) => {
      const u = rs(i, 0, 1), a0 = rs(i + 1, 0, TAU), sz = 1.1 + 3.1 * Math.pow(rs(i + 3, 0, 1), 2.4);
      const rr = 14 + u * R * 0.7, y = 4 + u * 50 + Math.sin(T * 2 + i) * 3;
      if (T < 2.7) {
        const k = sm(T / 0.8), a = a0 + T * (3.2 - 1.8 * u);
        o.position.set(Math.sin(a) * rr * (0.4 + 0.6 * k), 0.5 + (y - 0.5) * k, Math.cos(a) * rr * (0.4 + 0.6 * k));
      } else {
        const t = T - 2.7, a = a0 + 2.7 * (3.2 - 1.8 * u), r = rr + t * rs(i, 50, 90);
        o.position.set(Math.sin(a) * r, Math.max(0.4, y + 6 * t - 22 * t * t), Math.cos(a) * r);
      }
      o.rotation.set(T * 3 + i, T * 4 + i * 2, i);
      o.scale.setScalar(sz * (1 - sm((T - 3.9) / 0.4)));
    });
    cloud(fx, g, 70, glow(IRON.spark), (i, T, p) => {
      const u = rs(i, 0, 1), a = i * 2.399 + T * (3.2 - 1.8 * u), r = 14 + u * R * 0.7;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 4 + u * 50;
      p.w = p.h = rs(i + 6, 0.8, 1.9); p.o = env(T, 0.3, 0.5, 2.6, 3) * Math.abs(Math.sin(T * 20 + i));
    });
    ferr.sparks(fx, g, 50, 3.5, 2.7);
  },
};

const ELEMENTS = { cindervault: cinder, brineveil: brine, rimehorn: rime, vesperax: vesp, thornwake: thorn, ferrumaw: ferr };

// ---------------------------------------------------------------- shared by every element
/** The power lights the street: one of the pooled point lights (vfx.js; taken over by
 *  whoever asks next, so the _seq check), y above the power's origin (and fwd along it, a
 *  beam), on an envelope. Intensity is in candela with inverse-square falloff, the sun about 2: 520 at
 *  40 u up (clear of the kaiju's head) gives the street below a sixth of the sun. */
function flash(fx, world, parent, y, color, intensity, dist, t0, rise, hold, fade, fwd = 0) {
  let light = null, seq = 0;
  fx.layers.push((T) => {
    if (T < t0) return;
    if (!light) {
      light = acquirePooledLight(world.scene);
      seq = light._seq = (light._seq || 0) + 1;
      light.color.set(color); light.distance = dist;
      parent.localToWorld(light.position.set(0, 0, fwd)); light.position.y += y;
    }
    if (light._seq === seq) light.intensity = intensity * env(T, t0, t0 + rise, t0 + rise + hold, t0 + rise + hold + fade);
  });
  fx.onEnd.push(() => { if (light && light._seq === seq) { light.intensity = 0; light.color.setHex(0xffaa33); } });
}

// What an ultimate leaves behind for a few seconds, per kaiju (the three originals too):
// light: the colour its powers throw on the street. haze: ground-hugging smoke of that tint.
// motes: glowing specks, rising (rise > 0: embers, spores) or falling (snow, spray), twinkling
// or steady. fires: small flames left burning. arcs: stray lightning along the ground.
// mark: a burn on the ground under impacts and ultimates (not for water and ice).
const AFTER = {
  cindervault: { light: 0xff7a2a, haze: 0x4a3a34, hazeOp: 0.3, motes: [0xffa040, 0xff5a1e], rise: 5, size: 1.1, fires: 9, mark: true },
  brineveil: { light: 0x61ffe1, haze: 0xbfe6e6, hazeOp: 0.26, motes: [0xd6f2f0, 0x61ffe1], rise: -9, size: 0.8, mark: false },
  rimehorn: { light: 0xa8d8ff, haze: 0xe8f4ff, hazeOp: 0.3, motes: [0xffffff, 0xd9f1ff], rise: -3.2, size: 0.9, sway: 2.2, mark: false },
  vesperax: { light: 0xbe62ff, haze: 0x7a4aa8, hazeOp: 0.16, motes: [0xf6e2ff, 0x6ae8ff, 0xff6ad5], rise: 0.8, size: 1.3, twinkle: 7, mark: true },
  thornwake: { light: 0xc8f06a, haze: 0x8c7454, hazeOp: 0.22, motes: [0xd9ff7a, 0xa4c653], rise: 2.2, size: 0.9, sway: 3, mark: true },
  ferrumaw: { light: 0xff8fa8, haze: 0x5a4a50, hazeOp: 0.2, motes: [0xffc27a, 0xff8fc0], rise: 1.2, size: 0.8, twinkle: 13, arcs: 7, mark: true },
  gojira: { light: 0x8cff8c, haze: 0x4a5a44, hazeOp: 0.3, motes: [0xaaffaa, 0x66ff66], rise: 3.5, size: 1.1, fires: 6, mark: true },
  ghidorah: { light: 0x9fe8ff, haze: 0x56606c, hazeOp: 0.2, motes: [0xd2f8ff, 0x5fe3ff], rise: 1.5, size: 0.8, twinkle: 12, arcs: 8, mark: true },
  mecha: { light: 0xff8844, haze: 0x3c3836, hazeOp: 0.32, motes: [0xffb060, 0xff5a3a], rise: 4.5, size: 1.0, fires: 10, mark: true },
};
const AFTER_LIFE = 7.5;

// ---- Ground marks -------------------------------------------------------------------------
// What a power leaves on the street: its element's mark (assets/vfx/power_decal_*: RGB the
// glowing pattern, A the stain under it), spreading out from the centre white-hot, cooling
// to a low ember glow, then fading with its stain. One pooled quad each, one program.
const DECALS = {
  cindervault: { tex: 'cinder', stain: 0x0b0705, op: 0.9, hot: 3.2, ember: 0.3, cool: 4.5 },
  brineveil: { tex: 'brine', stain: 0x08181c, op: 0.62, hot: 1.0, ember: 0.35, cool: 5, warp: 0.16, broken: 1 },
  rimehorn: { tex: 'rime', stain: 0xb4cce0, op: 0.38, hot: 0.75, ember: 0.3, cool: 7 },
  vesperax: { tex: 'vesp', stain: 0x10071a, op: 0.72, hot: 1.5, ember: 0.28, cool: 4, core: 1, warp: 0.05 },
  thornwake: { tex: 'thorn', stain: 0x161006, op: 0.8, hot: 1.5, ember: 0.6, cool: 8 },
  ferrumaw: { tex: 'ferr', stain: 0x0d0b0c, op: 0.72, hot: 2.4, ember: 0.3, cool: 4 },
  // (core: how much of the pattern's white-hot middle is taken out, warp / broken: how far it is pushed out of true and
  //  torn, which vesp's disc of light and brine's three neat hexagons of foam needed)
  // (the three originals borrow a pattern, in their own colour)
  gojira: { tex: 'cinder', tint: 0x7dff8c, stain: 0x070b06, op: 0.9, hot: 2.1, ember: 0.28, cool: 4, core: 0.5 },
  ghidorah: { tex: 'vesp', tint: 0x7fd8ff, stain: 0x080c12, op: 0.75, hot: 1.9, ember: 0.22, cool: 3.2, core: 1, warp: 0.05 },
  mecha: { tex: 'cinder', stain: 0x0b0705, op: 0.9, hot: 2.2, ember: 0.22, cool: 3.4, core: 0.4 },
};
// The sheets a kaiju's powers draw with: its mark (DECALS) and the surface tiles of the matter
// its moves throw up (the `tex` of BASALT, ICEMAT, AMETHYST, ROOT / THORN, SCRAP above; gojira's
// own roar and stomp throw basalt). vfx.js loads these per kaiju, not at boot: keep this table in
// step with the moves. A sheet missing from it still loads, on its first use (vfx.flipTexture),
// and that one effect is drawn plain until it is in.
const MATTER = { cindervault: ['basalt'], rimehorn: ['ice'], vesperax: ['amethyst'], thornwake: ['bark'], ferrumaw: ['iron'], gojira: ['basalt'] };
/** The power sheets of a kaiju variant (names for vfx.loadSheets). */
export function powerArt(variant) {
  const D = DECALS[variant];
  return [...(D ? [`power_decal_${D.tex}`] : []), ...(MATTER[variant] || []).flatMap((n) => [`matter_${n}_color`, `matter_${n}_normal`])];
}
/** Load them (once each); resolves when they are in. Awaited wherever a kaiju is loaded. */
export function ensurePowerArt(...variants) { return loadSheets([...new Set(variants.filter(Boolean).flatMap(powerArt))]); }
const DECAL_LIFE = 38, DECAL_FADE = 9, MAX_DECALS = isMobile ? 4 : 9;
const _DECAL_VS = `
attribute float land;
varying vec2 vUv; varying float vLand;
#include <fog_pars_vertex>
void main() {
 vUv = uv; vLand = land;
 vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
 gl_Position = projectionMatrix * mvPosition;
 #include <fog_vertex>
}`;
const _DECAL_FS = `
uniform sampler2D map; uniform vec3 stain; uniform vec3 tint; uniform float mono;
uniform float reveal; uniform float glow; uniform float cool; uniform float stainOp; uniform float time;
uniform vec3 wear; uniform float seed; // (core, warp, broken: see DECALS)
varying vec2 vUv; varying float vLand;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
 vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
 return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
void main() {
 vec2 p = vUv * 2.0 - 1.0;
 float r = length(p);
 vec2 off = (vec2(noise(p * 2.3 + seed), noise(p * 2.3 + seed + 17.0)) - 0.5) * 1.4 + (vec2(noise(p * 6.1 + seed), noise(p * 6.1 + seed + 31.0)) - 0.5) * 0.5;
 vec4 t = texture2D(map, clamp(vUv + off * wear.y * (1.0 - smoothstep(0.7, 1.0, r)), 0.0, 1.0));
 t *= mix(1.0, smoothstep(0.3, 0.62, noise(p * 7.0 + seed * 2.0) * 0.65 + noise(p * 17.0) * 0.35), wear.z);
 t.rgb *= mix(1.0, 0.03 + 0.97 * smoothstep(0.14, 0.46, r + (noise(p * 9.0 + seed) - 0.5) * 0.26), wear.x);
 // the mark spreads from the centre, its leading edge the hottest and a little ragged
 float edge = reveal + (noise(p * 5.0) - 0.5) * 0.16;
 // (nothing burns into open water: the mark stops at the shore)
 float shown = (1.0 - smoothstep(edge - 0.1, edge, r)) * smoothstep(0.3, 0.7, vLand);
 float front = smoothstep(edge - 0.3, edge, r) * shown * step(reveal, 1.25);
 float lum = max(t.r, max(t.g, t.b));
 vec3 pattern = mix(t.rgb, tint * lum, mono);
 // (it cools from the rim inward, and breathes while it does)
 float breathe = 0.82 + 0.36 * noise(p * 7.0 + vec2(time * 0.7, -time * 0.45));
 float heat = glow * mix(1.0, clamp(1.25 - r * 1.1, 0.0, 1.0), cool) * breathe * (1.0 + 2.5 * front);
 float a = t.a * stainOp * shown;
 // (its hottest parts keep their colour: at three times white the middle of a mark was a flat white pool)
 vec3 hot = pattern * heat * shown; float peak = max(hot.r, max(hot.g, hot.b));
 if (peak > 0.7) hot *= (0.7 + 0.95 * (1.0 - exp(-(peak - 0.7) / 0.95))) / peak;
 vec3 rgb = stain * (0.75 + 0.5 * lum) * a + hot;
 #ifdef USE_FOG
  #ifdef FOG_EXP2
   float f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
   float f = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  rgb = mix(rgb, fogColor * a, f);
 #endif
 if (a < 0.003 && dot(rgb, vec3(1.0)) < 0.003) discard;
 gl_FragColor = vec4(rgb, a);
}`;
const _decals = [];
let _decalNext = 0;
const DECAL_GRID = 14; // cells a side: each corner asks the level whether it is over water
function _decalMesh() {
  // (a grid of its own per mark, for its shoreline)
  const _decalGeo = new THREE.PlaneGeometry(2, 2, DECAL_GRID, DECAL_GRID); _decalGeo.rotateX(-PI / 2); _decalGeo.userData.keep = true;
  _decalGeo.setAttribute('land', new THREE.BufferAttribute(new Float32Array(_decalGeo.attributes.position.count).fill(1), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      map: { value: null }, stain: { value: new THREE.Color() }, tint: { value: new THREE.Color() }, mono: { value: 0 },
      reveal: { value: 0 }, glow: { value: 0 }, cool: { value: 0 }, stainOp: { value: 0 }, time: { value: 0 }, wear: { value: new THREE.Vector3() }, seed: { value: 0 },
    }]),
    vertexShader: _DECAL_VS, fragmentShader: _DECAL_FS, fog: true,
    transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
  });
  const mesh = new THREE.Mesh(_decalGeo, mat);
  mesh.name = 'kaiju_power_decal'; mesh.renderOrder = -1; mesh.matrixAutoUpdate = false;
  return mesh;
}
/** Lay variant's mark at pos, radius R (strength scales its glow and stain; spread is how
 *  long it takes to reach its rim). Re-heats a fresh mark of the same kind under it instead. */
function placePowerDecal(world, variant, pos, R, strength = 1, spread = 0.45) {
  const D = DECALS[variant], map = D && flipTexture(`power_decal_${D.tex}`);
  if (!map || !world?.scene || !(R > 1) || pos.y > 6) return null;
  for (const d of _decals) {
    if (!d.on || d.variant !== variant || d.age > DECAL_LIFE - DECAL_FADE) continue;
    const dx = d.mesh.position.x - pos.x, dz = d.mesh.position.z - pos.z;
    if (dx * dx + dz * dz < d.R * d.R * 0.3 && R < d.R * 1.5) { d.heatAge = 0; d.age = Math.min(d.age, d.spread); d.strength = Math.max(d.strength, strength); return d; }
  }
  // Where the mark would lie on water: none there, and none at all if little of it is on land
  const yaw = rs(++_decalNext * 7.1, 0, TAU), wet = typeof world.isWater === 'function' ? world.isWater : null;
  if (wet && wet(pos.x, pos.z) && _landShare(wet, pos, R, yaw, null) < 0.2) return null;
  let d = _decals.find((x) => !x.on);
  if (!d && _decals.length < MAX_DECALS) { d = { mesh: _decalMesh(), on: false }; _decals.push(d); }
  if (!d) d = _decals.reduce((a, b) => (a.age > b.age ? a : b));
  const u = d.mesh.material.uniforms;
  Object.assign(d, { on: true, variant, D, R, strength, spread, age: 0, heatAge: 0 });
  u.map.value = map; u.stain.value.setHex(D.stain); u.tint.value.setHex(D.tint ?? 0xffffff); u.mono.value = D.tint != null ? 1 : 0;
  u.wear.value.set(D.core || 0, D.warp || 0, D.broken || 0); u.seed.value = (_decalNext * 7.31) % 50;
  // (stacked a hair apart so two marks over each other never fight for the same depth)
  d.mesh.position.set(pos.x, 0.14 + (_decalNext % 16) * 0.006, pos.z);
  d.mesh.rotation.y = yaw;
  const land = d.mesh.geometry.attributes.land;
  if (wet) _landShare(wet, pos, R, yaw, land); else land.array.fill(1);
  land.needsUpdate = true;
  d.mesh.scale.set(R, 1, R);
  d.mesh.updateMatrix();
  d.mesh.visible = true;
  if (d.mesh.parent !== world.scene) world.scene.add(d.mesh);
  _tickDecal(d, 0);
  return d;
}
/** The share of a mark's grid (centre pos, radius R, turned yaw) that is on land; writes 1 / 0 per corner into attr when given. */
function _landShare(wet, pos, R, yaw, attr) {
  const n = DECAL_GRID + 1, c = Math.cos(yaw), s = Math.sin(yaw);
  let dry = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // (the plane's own vertex order: x from -1 to 1 across a row, z from -1 to 1 down the rows; then turned about y)
    const lx = (i / DECAL_GRID * 2 - 1) * R, lz = (j / DECAL_GRID * 2 - 1) * R;
    const on = wet(pos.x + lx * c + lz * s, pos.z - lx * s + lz * c) ? 0 : 1;
    dry += on;
    if (attr) attr.array[j * n + i] = on;
  }
  return dry / (n * n);
}
function _tickDecal(d, dt) {
  d.age += dt; d.heatAge += dt;
  if (d.age >= DECAL_LIFE) { d.on = false; d.mesh.visible = false; return; }
  const u = d.mesh.material.uniforms, D = d.D, out = cl((DECAL_LIFE - d.age) / DECAL_FADE);
  u.reveal.value = sm(d.age / d.spread) * 1.3;
  u.glow.value = (D.ember + (D.hot - D.ember) * Math.exp(-d.heatAge / D.cool)) * d.strength * out;
  u.cool.value = sm(d.heatAge / (D.cool * 1.6));
  u.stainOp.value = D.op * Math.min(1, 0.55 + 0.45 * d.strength) * out;
  u.time.value = d.age;
}
/** Shader prewarm (game.js _prewarmShaders): every pooled mark, drawn on `stage` in the warm
 *  frame in this run's kaiju's own pattern; resetKaijuPowers puts them away again. (The first
 *  mark of a run linked the program on its own frame, and each of the first few made a grid.) */
export function stagePowerDecals(stage, cfgs) {
  for (const cfg of cfgs) {
    const D = cfg && DECALS[cfg.variant], map = D && flipTexture(`power_decal_${D.tex}`);
    if (!map) continue;
    while (_decals.length < MAX_DECALS) _decals.push({ mesh: _decalMesh(), on: false });
    for (const d of _decals) { d.mesh.material.uniforms.map.value = map; d.mesh.visible = true; stage.add(d.mesh); }
    return;   // (one program for all of them)
  }
}
function _dropDecals() {
  for (const d of _decals) { d.on = false; d.mesh.visible = false; d.mesh.frustumCulled = true; d.mesh.parent && d.mesh.parent.remove(d.mesh); }
}
/** The live ground marks (tests, QA). */
export function livePowerDecals() { return _decals.filter((d) => d.on); }
/** The aftermath over radius R, starting t0 into fx (g at ground level). */
function linger(fx, g, R, A, world, t0 = 0) {
  const r = Math.min(R, 110) * 0.6, end = t0 + AFTER_LIFE, live = (T) => env(T, t0, t0 + 1.2, end - 2.6, end);
  // (wide, low, level wisps that sit on the street: a big square card would cut into it)
  // (over water it is mist, thin and drawn out: soot and road dust lay on the lake in brown patches)
  const wet = new Uint8Array(30), mist = cloud(fx, g, 30, smoke(A.haze, 0.8), (i, T, p) => {
    const age = T - t0 - rs(i, 0, 1.2);
    if (age < 0) return;
    const a = i * 2.399 + age * 0.04, d = r * Math.sqrt(rs(i + 3, 0.02, 1)) + age * 1.1;
    p.h = rs(i + 5, 5, 9) + age * 0.5; p.w = p.h * rs(i + 6, 1.8, 2.6);
    if (wet[i]) { p.h *= 0.6; p.w *= 1.9; }
    p.x = Math.sin(a) * d; p.z = Math.cos(a) * d; p.y = p.h * 0.56 + rs(i + 7, 0, 3) + age * 0.5;
    p.r = rs(i + 8, -0.12, 0.12); p.f = Math.min(62, 22 + age * 4);
    p.o = live(T) * Math.min(1, age) * (wet[i] ? 0.11 : A.hazeOp);
  });
  if (typeof world?.isWater === 'function') {
    g.updateMatrixWorld(true);
    for (let i = 0; i < mist.n; i++) { const a = i * 2.399, d = r * Math.sqrt(rs(i + 3, 0.02, 1)); _at.set(Math.sin(a) * d, 0, Math.cos(a) * d).applyMatrix4(g.matrixWorld); if (world.isWater(_at.x, _at.z)) { wet[i] = 1; mist.tint(i, 0xdcebf2, 1.15); } }
  }
  const H = A.rise < 0 ? 46 : 30, loop = H / Math.abs(A.rise);
  for (let k = 0; k < A.motes.length; k++) {
    cloud(fx, g, Math.round(110 / A.motes.length), glow(A.motes[k]), (i, T, p) => {
      const j = i * 7 + k * 131, u = ((T - t0) / loop + rs(j, 0, 1)) % 1;
      const a = rs(j + 1, 0, TAU), d = r * 1.1 * Math.sqrt(rs(j + 2, 0.01, 1)), sway = A.sway || 0.6;
      p.x = Math.sin(a) * d + Math.sin(T * 0.9 + j) * sway; p.z = Math.cos(a) * d + Math.cos(T * 0.7 + j * 1.3) * sway;
      p.y = A.rise < 0 ? H * (1 - u) + 0.4 : 0.6 + H * u;
      p.w = p.h = A.size * rs(j + 4, 1.0, 2.2);
      const tw = A.twinkle ? 0.35 + 0.65 * Math.max(0, Math.sin(T * A.twinkle + j)) : 1;
      p.o = live(T) * Math.sin(u * PI) * tw * 0.95;
    });
  }
  if (A.fires) {
    const wet = typeof world?.isWater === 'function' ? world.isWater : null, doused = [];
    cloud(fx, g, A.fires, fire(A.motes[0]), (i, T, p) => {
      const a = rs(i + 11, 0, TAU), d = r * rs(i + 12, 0.12, 0.8), s = rs(i + 13, 4, 8), burn = rs(i + 14, 0.55, 1);
      p.x = Math.sin(a) * d; p.z = Math.cos(a) * d; p.y = s * 0.45;
      // (no fire burns on open water)
      if (doused[i] === undefined) doused[i] = !!(wet && wet(g.position.x + p.x, g.position.z + p.z));
      if (doused[i]) return;
      p.w = s; p.h = s * 1.25; p.f = (T * 24 + i * 9) % 63;
      p.o = env(T, t0, t0 + 0.6, t0 + AFTER_LIFE * burn - 1.6, t0 + AFTER_LIFE * burn) * 0.8;
    });
  }
  for (let k = 0; k < (A.arcs || 0) * (isMobile ? 0.5 : 1); k++) {
    at(fx, t0 + 0.4 + rs(k + 21, 0, 1) * (AFTER_LIFE - 2.8), () => {
      const a = rs(k + 22, 0, TAU), d = r * rs(k + 23, 0.2, 0.9), b = a + rs(k + 24, 0.5, 1.4), e = Math.min(r, d + rs(k + 25, 6, 16));
      lightning(world, new THREE.Vector3(Math.sin(a) * d, 0.8, Math.cos(a) * d).add(g.position), new THREE.Vector3(Math.sin(b) * e, rs(k + 26, 0.6, 5), Math.cos(b) * e).add(g.position), A.motes[1], 0.32, 7);
    });
  }
}
/** The lingering aftermath of an ultimate at pos over radius R: the six elements get it with
 *  their own power; this is for the three original kaiju, whose ultimates are built elsewhere. */
export function spawnPowerAftermath(world, variant, pos, R, delay = 1.6) {
  const A = AFTER[variant];
  if (!A || !world?.scene || !world.effects || !(R > 1)) return false;
  const p = pos.clone(); p.y = Math.max(0.2, p.y);
  const root = new THREE.Group(), g = group(p, null);
  root.name = `${variant}_after`;
  root.add(g);
  const fx = new KaijuFx(world, root, delay + AFTER_LIFE);
  ORIGINALS[variant]?.ult?.(fx, g, R, world);
  linger(fx, g, R, A, world, delay);
  flash(fx, world, g, 40, A.light, 520, Math.min(170, R * 1.2), 0, 0.12, 0.5, 1.8);
  placePowerDecal(world, variant, p, Math.min(R, 110) * 0.62, 1, 0.9);
  _live.push(fx.start());
  if (_live.length > MAX_LIVE) _live.shift().dispose();
  return true;
}
// ---- the three original kaiju -------------------------------------------------------------
// Their powers are built in game.js / vfx.js (the atomic breath, the forked lightning, the
// plasma cannon, the missile barrage...). These are the layers those lack next to the six
// elements': matter thrown up, weather, exhaust, a path left on the ground. Same toolkit, same
// conventions: beam along +z from the mouth, charge along +z from where it started, the rest
// centred at ground level.
const circle = (r, y, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * (k / n); return [Math.sin(a) * r, y, Math.cos(a) * r]; });
const helix = (L, r, turns, ph, n = 22, z0 = 0) => Array.from({ length: n + 1 }, (_, k) => { const u = k / n, a = ph + u * turns * TAU; return [Math.sin(a) * r, Math.cos(a) * r, z0 + u * (L - z0)]; });
const ORIGINALS = {
  gojira: {
    // PRIMAL ROAR: the street splits and throws its dust and stone up in a ring
    roar(fx, g, R, world) {
      cinder.cracks(fx, g, 10, R * 0.8, 0.02, 3.4, 0xe6ffe0, 0x2aff6a, world);
      // (dust and stone come up off the street, spray off the water: what would have landed in the lake used to come up in
      //  a heap round his feet, dust and stones out of the water)
      const K = 10, ring = Array.from({ length: K }, (_, k) => ({ a: (k / K) * TAU + rs(k + 40, -0.3, 0.3), r: R * rs(k + 41, 0.3, 0.85), wet: false }));
      if (world?.isWater) for (const q of ring) q.wet = !!world.isWater(g.position.x + Math.sin(q.a) * q.r, g.position.z + Math.cos(q.a) * q.r);
      // (spread over the street about each burst, and the street's own colour: ten brown pillars stood round it)
      const burstOf = (sea) => (i, T, p) => {
        const q = ring[i % K]; if (q.wet !== sea) return;
        const j = Math.floor(i / K), k = rs(i + 11, 0, 1), age = T - 0.04 - (q.r / R) * 0.35 - j * 0.02;
        if (age < 0) return;
        const a = i * 2.399, r = (1.5 + 8 * k) * (0.4 + 0.9 * (1 - Math.exp(-age * 3)));
        p.w = 6 + 5 * (1 - k) + age * 9; p.h = p.w * 0.85; p.r = rs(i, -0.6, 0.6);
        p.x = Math.sin(q.a) * q.r + Math.sin(a) * r; p.z = Math.cos(q.a) * q.r + Math.cos(a) * r; p.y = p.h * 0.34 + (1 - k) * (12 * (1 - Math.exp(-age * 2.6)) - age * 1.5);
        p.f = Math.min(62, 4 + age * 40); p.o = env(age, 0, 0.06, 0.5, 1.6) * 0.5;
      };
      if (ring.some((q) => !q.wet)) cloud(fx, g, K * 9, dust(DUST), burstOf(false));
      if (ring.some((q) => q.wet)) cloud(fx, g, K * 9, spray(SEA.foam), burstOf(true));
      // slabs of the street and what was under it, thrown up and falling back
      const thrown = (fall, n0, lo, hi) => (i, T, o) => {
        const q = ring[(i + n0) % K], age = T - 0.05 - (q.r / R) * 0.35;
        if (age < 0 || q.wet) return;
        const t = Math.min(age, fall), s = lo + (hi - lo) * Math.pow(rs(i + n0, 0, 1), 2);
        arc(o.position, i * 2.399, rs(i + n0, 2, 9), rs(i + n0 + 9, 11, 27), 0.5, 34, t);
        o.position.x += Math.sin(q.a) * q.r; o.position.z += Math.cos(q.a) * q.r;
        o.rotation.set(t * rs(i, 2, 6) + i, t * 3 + i * 2, t * rs(i + 3, -4, 4));
        o.scale.setScalar(s * (1 - sm((T - 1.9) / 0.5)));
      };
      shards(fx, g, 'slab', 34, BASALT, thrown(1.6, 0, 1.4, 4.4));
      shards(fx, g, 'rock', 22, BASALT, thrown(1.6, 50, 0.3, 1.1));
    },
    // TAIL SWEEP: the tail's arc behind it, in dust, stone and a green edge of light
    charge(fx, g) {
      const R = 24, a0 = PI * 0.5, a1 = PI * 1.5;
      ribbon(fx, g, [circle(R, 5, a0, a1), circle(R - 3, 8, a0, a1)], 0x8cff9a, 6, { rise: 0.26, hold: 0.25, fade: 0.6, op: 0.95 });
      ribbon(fx, g, circle(R - 1.5, 6.5, a0, a1), 0xf2fff0, 3, { rise: 0.26, hold: 0.2, fade: 0.5 });
      cloud(fx, g, 64, dust(DUST), (i, T, p, n) => {
        const u = (i + rs(i, 0, 1)) / n, a = a0 + (a1 - a0) * u, age = T - u * 0.26, k = rs(i + 5, 0, 1);
        if (age < 0) return;
        const r = R * rs(i, 0.72, 1.12) + age * (5 + 9 * k);
        p.w = (6 + age * 10) * (0.7 + 0.6 * k); p.h = p.w * 0.8; p.r = rs(i + 2, -0.5, 0.5);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = p.h * 0.34 + age * 5 * (1 - k);
        p.f = Math.min(62, 4 + age * 38); p.o = env(age, 0, 0.05, 0.6, 1.8) * 0.5;
      });
      shards(fx, g, 'slab', 26, BASALT, (i, T, o, n) => {
        const u = (i + 0.5) / n, a = a0 + (a1 - a0) * u, age = T - u * 0.26;
        if (age < 0) return;
        const t = Math.min(age, 1.4), r = R + rs(i, 6, 24) * t;
        o.position.set(Math.sin(a) * r, Math.max(0.5, 2 + rs(i + 3, 10, 22) * t - 17 * t * t), Math.cos(a) * r);
        o.rotation.set(T * 6 + i, T * 4, 0);
        o.scale.setScalar((1.1 + 2.6 * Math.pow(rs(i, 0, 1), 2)) * (1 - sm((T - 1.7) / 0.4)));
      });
    },
  },
  ghidorah: {
    // VOLT BEAM: two cores wound round each other inside the forks, shedding sparks
    beam(fx, g, L) {
      // (enough points to the turn: at four they were zigzags) and one straight core, so there is a beam for them to wind round
      const turns = L / 38, n = Math.min(150, Math.max(24, Math.round(turns * 14)));
      ribbon(fx, g, [[0, 0, 0], [0, 0, L]], 0x3fbdf0, 9, { rise: 0.06, hold: 0.45, fade: 0.5, op: 0.5 });
      ribbon(fx, g, [[0, 0, 0], [0, 0, L]], 0xe6fbff, 2.6, { rise: 0.06, hold: 0.42, fade: 0.4, energy: 1.6 });
      ribbon(fx, g, helix(L, 2.2, turns, 0, n), 0xbdf2ff, 2.6, { rise: 0.07, hold: 0.45, fade: 0.5, energy: 1.6, scroll: 3 });
      ribbon(fx, g, helix(L, 2.2, turns, PI, n), 0x5fe3ff, 2.6, { rise: 0.07, hold: 0.45, fade: 0.5, energy: 1.4, scroll: 3 });
      cloud(fx, g, 34, glow(0xd2f8ff), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - 0.04 - (z / L) * 0.07, a = rs(i, 0, TAU);
        if (age < 0) return;
        const r = 1.5 + rs(i + 5, 5, 16) * age;
        p.x = Math.sin(a) * r; p.y = Math.cos(a) * r - 9 * age * age; p.z = z + rs(i + 7, -3, 3);
        p.w = p.h = rs(i + 9, 1, 2.2) * (0.6 + 0.4 * Math.sin(T * 40 + i)); p.o = cl(1 - age / 1.1);
      });
    },
    // STORM CRY: a thunderhead turning overhead that strikes the ground around it, and its rain
    roar(fx, g, R, world) { ORIGINALS.ghidorah.storm(fx, g, R, world, 46, isMobile ? 4 : 8, 1.45); },
    // THUNDERSTORM: the same sky, wider and darker, and for twice as long
    ult(fx, g, R, world) { ORIGINALS.ghidorah.storm(fx, g, R, world, 60, isMobile ? 8 : 20, 2.7); },
    storm(fx, g, R, world, H, strikes, dur) {
      const end = dur + 1.3, on = (T) => env(T, 0, 0.35, end - 0.9, end);
      // (a dark, flat underside with paler heads above it, drawn together out of clear air: it was a few grey smears)
      cloud(fx, g, 64, smoke(0xc4d0de, 0.85), (i, T, p, n) => {
        const k = i / n, a = i * 2.399 + T * 0.3, r = R * Math.sqrt(k + 0.02) * 0.95 * (1.35 - 0.35 * sm(T / 0.5)), top = i % 3 === 0;
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = H + (top ? rs(i + 3, 5, 13) * (1.2 - k) : rs(i + 3, -3, 3));
        p.w = rs(i + 4, 0.42, 0.68) * R * 0.95; p.h = p.w * (top ? 0.72 : 0.42); p.r = rs(i + 6, -0.18, 0.18); p.f = 22 + ((T * 5 + i * 7) % 30); p.o = on(T) * (top ? 0.75 : 0.8);
      });
      const strike = Array.from({ length: strikes }, (_, k) => 0.12 + (k / strikes) * dur + rs(k + 77, 0, 0.08));
      cloud(fx, g, 9, ball(0xcfefff), (i, T, p) => {
        // (the cloud lit from inside as each strike goes)
        const a = i * 2.399, r = R * rs(i + 20, 0.1, 0.7);
        let k = 0;
        for (let s = i % 3; s < strikes; s += 3) if (T >= strike[s]) k = Math.max(k, Math.exp(-(T - strike[s]) * 9));
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = H - 1; p.w = R * 0.75; p.h = R * 0.4; p.o = on(T) * k * 0.55;
      });
      for (let k = 0; k < strikes; k++) {
        const a = rs(k + 60, 0, TAU), r = R * rs(k + 61, 0.25, 0.95), t0 = strike[k];
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        at(fx, t0, () => lightning(world, new THREE.Vector3(x * 0.6, H - 4, z * 0.6).add(g.position), new THREE.Vector3(x, 0.6, z).add(g.position), 0xbff2ff, 0.34, 9));
        cloud(fx, g, 12, glow(0xeaffff), (i, T, p) => {
          const age = T - t0;
          if (age < 0 || age > 0.7) return;
          arc(p, rs(i + k * 9, 0, TAU), rs(i + k, 6, 16), rs(i + k * 3, 8, 18), 0.6, 40, age);
          p.x += x; p.z += z; p.w = p.h = i ? rs(i, 1, 2.4) : 14 * (1 - age); p.o = cl(1 - age / 0.7) * (i ? 1 : 0.8);
        });
      }
      cloud(fx, g, 150, spray(0xc6dcea, 0), (i, T, p) => {
        const a = rs(i + 80, 0, TAU), r = R * 0.9 * Math.sqrt(rs(i + 81, 0.02, 1)), u = (T * 2.1 + rs(i + 82, 0, 1)) % 1;
        p.x = Math.sin(a) * r + u * 3; p.z = Math.cos(a) * r; p.y = (H - 6) * (1 - u) + 0.5;
        p.w = 0.22; p.h = 5; p.r = 0.07; p.f = 9; p.o = on(T) * cl(T * 2 - 0.4) * 0.5;
      });
    },
    // THUNDER SLAM: the dash leaves its own lightning hanging in the air, and sparks on the street
    charge(fx, g, L) {
      const run = dashTime(L);
      // (real bolts that strike and strike again along the way it came, not three painted zigzags)
      for (let k = 0; k < (isMobile ? 3 : 5); k++) at(fx, run * (0.25 + k * 0.17), () => {
        g.updateMatrixWorld(true);
        const y = 5 + k * 4, a = new THREE.Vector3(rs(k, -4, 4), y, -1).applyMatrix4(g.matrixWorld), b = new THREE.Vector3(rs(k + 5, -4, 4), y + rs(k + 9, -3, 3), L * (0.62 + k * 0.09)).applyMatrix4(g.matrixWorld);
        lightning(fx.world, a, b, k % 2 ? 0x5fe3ff : 0xbff2ff, 0.55 + 0.1 * k);
      });
      slipstream(fx, g, L, run, 0x5fe3ff, 0xbdf2ff, 1.5);
      cloud(fx, g, 30, glow(0xd2f8ff), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
        if (age < 0 || age > 1.6) return;
        p.x = rs(i, -7, 7) * (0.4 + age); p.z = z + rs(i + 4, -2, 2); p.y = Math.max(0.4, rs(i + 5, 1, 12) + rs(i + 6, 2, 9) * age - 16 * age * age);
        p.w = p.h = rs(i + 7, 1, 2.4) * (0.5 + 0.5 * Math.sin(T * 34 + i)); p.o = cl(1.6 - age);
      });
      cloud(fx, g, 14, smoke(0xb8dcec, 0.7), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
        if (age < 0) return;
        p.x = Math.sin(i * 2.1) * (2 + age * 4); p.z = z; p.y = 4 + age * 5;
        p.w = p.h = 7 + age * 7; p.f = Math.min(62, 10 + age * 26); p.o = Math.min(1, age * 5) * cl((2.1 - T) / 1) * 0.36;
      });
    },
  },
  mecha: {
    // PLASMA CANNON: the muzzle's flash and collar, a coil of containment round the shot, heat off the barrel
    beam(fx, g, L) {
      // (its containment went round it in a coil of thirty points: a zigzag wider than the shot. What is left of it is the
      //  collar the shot blows off the muzzle)
      const hoops = ribbon(fx, g, circle(3.2, 0, 0, TAU, 28).map(([x, , z]) => [x, z, 2]), 0xffb0b0, 1.3, { rise: 0.03, hold: 0.06, fade: 0.26, energy: 1.5, op: 0.8 });
      fx.layers.push((T) => { const k = 1 + T * 4; hoops.scale.set(k, k, 1 + T * 3); });
      cloud(fx, g, 6, burst(0xffc890), (i, T, p) => {
        p.z = 1 + i * 0.8; p.w = p.h = (7 + i * 1.8) * (0.5 + T * 4); p.f = Math.min(62, T * 150 + i * 4); p.o = cl(1 - T / 0.4) * 0.9;
      });
      cloud(fx, g, 12, smoke(0xa49a92, 0.8), (i, T, p) => {
        const age = T - 0.12 - i * 0.03;
        if (age < 0) return;
        p.x = Math.sin(i * 2.4) * (1.5 + age * 3); p.y = 1 + age * 7; p.z = rs(i, 0, 16);
        p.w = p.h = 4 + age * 6; p.f = Math.min(62, 8 + age * 30); p.o = Math.min(1, age * 6) * cl((1.5 - T) / 0.7) * 0.4;
      });
    },
    // MISSILE BARRAGE: the launch: backblast rolling off the shoulders, sparks, dust blown flat
    roar(fx, g, R) {
      cloud(fx, g, 14, smoke(0xd8d0c8, 0.55), (i, T, p) => {
        const a = i * 2.399, age = T - rs(i, 0, 0.25);
        if (age < 0) return;
        const r = 6 + age * rs(i + 3, 10, 22);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = rs(i + 4, 16, 30) + age * 5;
        p.w = p.h = 11 + age * 11; p.f = Math.min(62, 6 + age * 26); p.o = Math.min(1, age * 7) * cl((2.2 - T) / 1.2) * 0.42;
      });
      cloud(fx, g, 10, fire(0xffb070), (i, T, p) => {
        const a = i * 2.399 + 0.6, age = T - rs(i + 10, 0, 0.2);
        if (age < 0 || age > 0.6) return;
        p.x = Math.sin(a) * 6; p.z = Math.cos(a) * 6; p.y = rs(i + 11, 18, 28);
        p.w = p.h = 6 + age * 9; p.f = (T * 40 + i * 9) % 63; p.o = cl(1 - age / 0.7) * 0.95;
      });
      cloud(fx, g, 30, glow(0xffc27a), (i, T, p) => {
        const age = T - rs(i + 20, 0, 0.3);
        if (age < 0 || age > 1.6) return;
        arc(p, rs(i + 21, 0, TAU), rs(i + 22, 4, 14), rs(i + 23, 2, 12), rs(i + 24, 16, 28), 30, age);
        p.w = p.h = rs(i + 25, 0.9, 2); p.o = cl(1.6 - age) * 0.9;
      });
      cloud(fx, g, 34, dust(DUST), (i, T, p) => {
        const a = i * 2.399, age = T - 0.05;
        if (age < 0) return;
        const r = Math.min(R * 0.5, 8 + age * 46) * rs(i + 30, 0.7, 1);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + age * 2;
        p.w = 12 + age * 8; p.h = 5 + age * 3; p.f = Math.min(62, age * 50); p.o = env(age, 0, 0.06, 0.5, 1.3) * 0.6;
      });
    },
    // ROCKET DASH: the burn it rode in on: flame, exhaust, a scorched line and sparks off the street
    charge(fx, g, L) {
      const run = dashTime(L);
      ribbon(fx, g, [[[-2.2, 0.6, 0], [-2.2, 0.6, L]], [[2.2, 0.6, 0], [2.2, 0.6, L]]], 0xff8a3a, 3.4, { rise: run, hold: 0.9, fade: 1, op: 0.9 });
      cloud(fx, g, 26, flare(0x6fb4ff), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
        if (age < 0 || age > 1.3) return;
        p.x = Math.sin(i * 2.7) * 2.5; p.z = z; p.y = 9 + rs(i, -3, 3);
        p.w = p.h = (11 - age * 4) * rs(i + 5, 0.7, 1.2); p.f = (T * 90 + i * 11) % 63; p.o = cl(1.1 - age) * 0.8;
      });
      cloud(fx, g, 16, smoke(0xd0c8c0, 0.55), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - (z / L) * run - 0.08;
        if (age < 0) return;
        p.x = Math.sin(i * 2.1) * (3 + age * 5); p.z = z; p.y = 6 + age * 7;
        p.w = p.h = 11 + age * 11; p.f = Math.min(62, 8 + age * 24); p.o = Math.min(1, age * 5) * cl((2.3 - T) / 1.1) * 0.45;
      });
      cloud(fx, g, 26, glow(0xffc27a), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
        if (age < 0 || age > 1.5) return;
        const side = i % 2 ? 1 : -1;
        p.x = side * (2.2 + rs(i, 3, 12) * age); p.z = z + rs(i + 2, 0, 6) * age; p.y = Math.max(0.3, 0.6 + rs(i + 3, 5, 13) * age - 15 * age * age);
        p.w = p.h = rs(i + 4, 0.9, 1.9); p.o = cl(1.5 - age);
      });
    },
  },
};
/** For the three original kaiju, whose powers are built elsewhere: what `dress` gives the six
 *  (the power's light on the street, a mark on the ground), a burst of the kaiju's own motes,
 *  and the kaiju's own layers for the move (ORIGINALS). move: 'impact' (a beam's hit, extent
 *  ~16), 'roar' (extent = its radius), 'beam' / 'charge' (from pos along dir, extent = length). */
export function spawnPowerAccent(world, variant, move, pos, extent, dir = null) {
  const A = AFTER[variant], own = ORIGINALS[variant]?.[move], along = move === 'beam' || move === 'charge';
  if (!A || ELEMENTS[variant] || !world?.scene || !world.effects || !(extent > 1)) return false;
  if (along ? !(own && dir && dir.lengthSq() > 1e-6) : (move !== 'impact' && move !== 'roar')) return false;
  const p = pos.clone();
  if (move !== 'impact' && move !== 'beam') p.y = Math.max(0.2, move === 'charge' ? 0.2 : p.y);
  const root = new THREE.Group(), g = group(p, along ? dir : null);
  root.name = `${variant}_${move}_accent`;
  root.add(g);
  const fx = new KaijuFx(world, root, move === 'roar' ? 2.9 : move === 'charge' ? 2.4 : 1.7), s = extent / 16;
  if (move === 'impact') {
    placePowerDecal(world, variant, p, Math.max(6, Math.min(18, extent * 0.6)), 0.85, 0.3);
    for (let k = 0; k < A.motes.length; k++) cloud(fx, g, Math.round(26 / A.motes.length), glow(A.motes[k]), (i, T, q) => {
      const j = i * 5 + k * 97, t = Math.min(T, 1.3);
      arc(q, rs(j, 0, TAU), rs(j + 1, 4, 13) * s, rs(j + 2, 7, 19) * Math.sqrt(s), 0.6, 30, t);
      q.w = q.h = rs(j + 3, 0.5, 1.3) * Math.sqrt(s); q.o = cl(1 - T / 1.4) * 0.95;
    });
    cloud(fx, g, 8, smoke(A.haze, 0.8), (i, T, q) => {
      const a = i * 2.399, age = T - i * 0.02;
      if (age < 0) return;
      q.x = Math.sin(a) * (1.5 + age * 3) * s; q.z = Math.cos(a) * (1.5 + age * 3) * s; q.y = (1 + age * 5) * s;
      q.w = q.h = (4 + age * 6) * s; q.f = Math.min(62, 8 + age * 30); q.o = Math.min(1, age * 6) * cl((1.6 - T) / 0.8) * 0.5;
    });
  } else if (move === 'roar') {
    placePowerDecal(world, variant, p, Math.min(extent, 90) * 0.5, 0.6, 0.7);
    // (motes thrown up off the street in a ring that runs out with the roar)
    for (let k = 0; k < A.motes.length; k++) cloud(fx, g, Math.round(48 / A.motes.length), glow(A.motes[k]), (i, T, q) => {
      const j = i * 5 + k * 97, a = rs(j, 0, TAU), d = extent * rs(j + 1, 0.2, 1), t = T - d / extent * 0.55;
      if (t < 0 || t > 1.5) return;
      q.x = Math.sin(a) * d; q.z = Math.cos(a) * d; q.y = 0.6 + rs(j + 2, 5, 14) * t - 6 * t * t;
      if (q.y < 0.3) return;
      q.w = q.h = rs(j + 3, 0.6, 1.4); q.o = cl(1.5 - t) * 0.9;
    });
  }
  if (own) own(fx, g, extent, world);
  dress(fx, g, move, extent, variant, world, true);
  _live.push(fx.start());
  if (_live.length > MAX_LIVE) _live.shift().dispose();
  return true;
}
/** What every element's power adds to its own layers: its light on the street, a burn on the
 *  ground, and (an ultimate) the aftermath, as an effect of its own that outlives the power. */
function dress(fx, g, move, extent, variant, world, stub) {
  const A = AFTER[variant];
  if (!A) return;
  const lit = !isMobile || move === 'ult';
  if (move === 'beam' && lit) flash(fx, world, g, 0, A.light, 90, 60, 0, 0.08, fx.maxLife * 0.45, fx.maxLife * 0.4, 12);
  else if (move === 'impact' && lit) flash(fx, world, g, 4, A.light, Math.min(120, 20 + extent * 2.5), 34 + extent, 0, 0.05, 0.12, 0.7);
  else if (move === 'roar' && lit) flash(fx, world, g, 34, A.light, 300, Math.min(110, extent * 1.1), 0, 0.1, 0.35, 0.9);
  else if (move === 'ult') flash(fx, world, g, 40, A.light, 520, Math.min(170, extent * 1.2), 0, 0.12, 0.6, 1.8);
  // (cindervault marks the ground itself)
  if (A.mark && variant !== 'cindervault' && (move === 'ult' || move === 'impact')) at(fx, 0.05, () => placeScorch(world, g.position, move === 'ult' ? 22 : Math.min(14, extent * 0.5)));
  // its element's mark on the ground
  if (move === 'ult') at(fx, 0.12, () => placePowerDecal(world, variant, g.position, Math.min(extent, 110) * 0.62, 1, 0.9));
  else if (move === 'impact') at(fx, 0.04, () => placePowerDecal(world, variant, g.position, Math.max(6, Math.min(18, extent * 0.6)), 0.85, 0.3));
  else if (move === 'roar') at(fx, 0.15, () => placePowerDecal(world, variant, g.position, Math.min(extent, 90) * 0.5, 0.6, 0.7));
  if (move === 'ult' && !stub) at(fx, fx.maxLife * 0.5, () => {
    const root = new THREE.Group(), g2 = group(g.position, null);
    root.name = `${variant}_after`;
    root.add(g2);
    const after = new KaijuFx(world, root, AFTER_LIFE);
    linger(after, g2, extent, A, world, 0);
    _live.push(after.start());
    if (_live.length > MAX_LIVE) _live.shift().dispose();
  });
}

/**
 * Spawn one of a newer kaiju's powers. move: 'beam' (position = muzzle, direction, extent = length),
 * 'charge' (position = where the dash started, direction = the dash, extent = its length),
 * 'roar' / 'ult' (position = the kaiju's feet, extent = radius), 'impact' (position = the hit point,
 * extent = its size: ~16 for a beam, 25-40 for a charge or a slam). False for any other kaiju.
 * match: a title match move, filmed from the ground among them: the pieces that stand up out of the ground are half as
 * big and gone again after a second and a bit (spires taller than the kaiju stood between the lens and the cover).
 */
export function spawnKaijuPower(world, cfg, move, position, opts) {
  const fx = build(world, cfg, move, position, opts);
  if (!fx) return false;
  // Held here, not in world.effects: a power that levels a block spawns enough collapse effects
  // to hit world.effects' cap, which retires the oldest first (this power, the frame it started)
  _live.push(fx);
  if (_live.length > MAX_LIVE) _live.shift().dispose();
  return true;
}
const _live = [], MAX_LIVE = 24;
/** Whatever solid pieces still stand sink away now (the title match: a hold, a cover or a finisher begins among them). */
export function settleKaijuPowers() { for (const fx of _live) if (fx.solidEnd > fx.T) fx.solidEnd = fx.T; }
/** Tick the live powers (game.js, next to updateAtomicBlasts). */
export function updateKaijuPowers(dt) {
  for (let i = _live.length - 1; i >= 0; i--) {
    const fx = _live[i];
    fx.tick(dt);
    if (fx.dead) _live.splice(i, 1);
  }
  for (const d of _decals) if (d.on) _tickDecal(d, dt);
}
/** Drop every live power (a level teardown). */
export function resetKaijuPowers() {
  for (const fx of _live) if (!fx.dead) fx.dispose();
  _live.length = 0;
  _dropDecals();
}
/** The live powers (tests, QA; game.js keeps a beam at the mouth it comes from). */
export function liveKaijuPowers() { return _live; }

function build(world, cfg, move, position, { direction, extent, match } = {}) {
  const E = ELEMENTS[cfg?.variant];
  if (!E || !E[move] || !world?.scene || !world.effects || !(extent > 0.01)) return null;
  const directional = move === 'beam' || move === 'charge';
  if (directional && !(direction && direction.lengthSq() > 1e-6)) return null;
  const pos = position.clone();
  let dir = null;
  if (move === 'charge') {
    // (along the ground it stands on: position is the feet, as for roar / ult - a raised ring included)
    dir = _v.set(direction.x, 0, direction.z);
    if (dir.lengthSq() < 1e-6) return null;
    pos.y = Math.max(0.2, pos.y);
  } else if (move === 'beam') dir = direction;
  else if (move !== 'impact') pos.y = Math.max(0.2, pos.y);
  // root: world space (for pieces placed in world terms); g: the power's own frame
  const root = new THREE.Group(), g = group(pos, dir);
  root.name = `${cfg.variant}_${move}`;
  root.add(g);
  const fx = new KaijuFx(world, root, E.life[move]);
  if (match) { fx.solid = 0.5; fx.solidEnd = 1.3; }
  if (move === 'beam') fx.rides = g; // (what goes along with the mouth: the ice it grows out of the street stays there)
  E[move](fx, g, Math.min(extent, 420), world, position, direction);
  dress(fx, g, move, Math.min(extent, 420), cfg.variant, world, false);
  return fx.start();
}

// Prewarm: _stageVfx (game.js) calls every vfx builder with a stub world whose scene is a
// staging group. Stage each element's big impact there (every material kind they use), so
// their programs are linked with the rest of the effect set even if the kit's change.
vfx.registerBuilder('kaijuPowers', (opts) => {
  if (!opts?.world?.scene) return null;
  const stub = Object.create(opts.world);
  stub.effects = [];
  stub.spawnExplosion = stub.spawnShockwave = stub.shake = () => {};
  // (built, never ticked: the staged copies keep their programs acquired)
  _staging = true;
  try { for (const variant of Object.keys(ELEMENTS)) build(stub, { variant }, 'impact', new THREE.Vector3(0, 2, 0), { extent: 30 }); } finally { _staging = false; }
  return null;
});
