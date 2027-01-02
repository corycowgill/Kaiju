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
import { puffs, trail, randStable as rs, releasePowerPart, takePowerPart, fxStep, frontTime } from './powerVfx.js';
import { matterShape } from './powerMatter.js';
import { fxStar, fxEye, laid, LAY } from './fxBatch.js';
import { MINI_SIZE } from './miniKaiju.js';
import { lookData } from './look.js';
import { QUALITY_PROFILE, isMobile } from './quality.js';
import { thrownAt } from './groundClods.js';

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
  santa: { range: 260, width: 7, dash: 36, impact: 22, ult: 100 },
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
    this.T += dt; this.life -= dt; fxStep.dt = dt;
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

/** A line laid anew in n points. The pool keeps ribbons by the lengths of their strips: one cut off at the water's edge wherever that
 *  was made a new kind at nearly every blow by a shore, and all of them were kept, and copied at the next START. */
const evened = (pts, n) => Array.from({ length: n }, (_, j) => { const u = j / (n - 1) * (pts.length - 1), i = Math.min(pts.length - 2, u | 0), f = u - i, a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; });
/** An energy ribbon along pts ([x,y,z] in parent space), revealed over `rise` from t0. */
function ribbon(fx, parent, pts, color, width, o = {}) {
  const { energy = 1, t0 = 0, rise = 0.12, hold = 0.3, fade = 0.4, op = 1, scroll = 1, thin = 0, dash = 0 } = o; // (thin 1: a crack, that gives out in a point; dash 1: current, that runs in lengths)
  const r = trail(parent, pts, color, width, energy, thin, dash);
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
const flare = (color) => ({ sheet: 'fire_loop_8x8', color, energy: true });   // (flame of a colour of its own: tongues that stand up)
const wisp = (color) => ({ sheet: 'energy_wisp_8x8', color, energy: true });  // (curling strands of light, any way up; loops: p.f = (T * 24 + i * 9) % 63)
const glint = (color) => ({ star: true, color });                             // (a star of light, for a moment)
const splash = (color = 0xffffff) => ({ sheet: 'water_splash_8x8', color });  // (water thrown up from its foot and falling back: plays once, p.r = 0)
const spray = (color, textureWeight = 0.3) => ({ sheet: 'smoke_plume_8x8', color, textureWeight }); // (water and snow in the air: the plume sheet alone is grey smoke)
const burst = (color) => ({ sheet: 'energy_burst_8x8', color, energy: true }); // (spikes out of a white heart: plays once)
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
 *  each piece glows at its foot (a second, additive mesh on the same poses). mat.air: it hangs in the air, on lines of light that
 *  keep their height (a title match presses the rest down: fx.solid). */
function shards(fx, parent, shape, n, { heat = null, tex = null, gain = 1, tone = null, stands = false, bare = false, air = false, ...mat }, fn) {
  const k = count(n), spec = JSON.stringify(mat);
  // (its surface tile, once loaded: the tile carries the colour, so the material only scales it. 'plain': no tile, on the same
  //  program as the rest: pieces of the street, for a kaiju that brings no stone of its own)
  const plain = tex === 'plain';
  let map = plain ? _STAND_IN : tex && flipTexture(`matter_${tex}_color`, !_staging), normalMap = plain ? _STAND_IN_N : tex && flipTexture(`matter_${tex}_normal`, !_staging);
  if (bare && map) map = _STAND_IN; // (its colour is in the shape itself: only the tile's pits and scratches are wanted)
  // (the effect-set prewarm stages every element, also those whose tiles are not loaded, as they
  // load with their kaiju: a 1x1 stand-in in each slot gives the same program without the download)
  if (_staging && tex && !map) { map = _STAND_IN; normalMap = _STAND_IN_N; }
  if (map) { mat.map = map; if (!plain) mat.color = tone ? new THREE.Color(tone[0], tone[1], tone[2]).multiplyScalar(gain) : new THREE.Color().setScalar(gain); if (normalMap) { mat.normalMap = normalMap; mat.normalScale = new THREE.Vector2(1.4, 1.4); } }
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
      if (fx.solid < 1 || T > fx.solidEnd) { const s = (air ? 1 : fx.solid) * (1 - sm((T - fx.solidEnd) / 0.35)); if (!air) _o.position.y *= s; _o.scale.multiplyScalar(Math.max(1e-4, s)); }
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
/** Ballistic point: launched at t0 from (0,y0,0) with radial speed v along a, up speed u. */
function arc(Pt, a, v, u, y0, g, t) {
  Pt.x = Math.sin(a) * v * t; Pt.z = Math.cos(a) * v * t;
  Pt.y = Math.max(0.3, y0 + u * t - 0.5 * g * t * t);
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _Z = new THREE.Vector3(0, 0, 1);
function group(pos, dir) {
  const g = new THREE.Group();
  g.position.copy(pos);
  // (by its heading and its pitch, so that up stays up: turned the shortest way it rolled over wherever a kaiju faced -z, and lava dripped at the sky)
  if (dir) { _v.copy(dir).normalize(); g.quaternion.setFromEuler(new THREE.Euler(-Math.asin(cl(_v.y, -1, 1)), Math.atan2(_v.x, _v.z), 0, 'YXZ')); }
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

// ---- thrown matter: lava and water -----------------------------------------------------------
/** The sheet of thrown water by its own outline, with no mist round it (weight 3). lit: it gives its own light: melt. */
const cut = (color = 0xffffff, lit = false) => ({ sheet: 'water_splash_8x8', color, textureWeight: 3, additive: lit });
/** A card w by h with its foot at (x, y, z), thrown along (dx, dy, dz): sheets of water and tongues of melt go the way they fly, as
 *  whatever lens there is sees it (fxBatch.js laid()). */
function hurl(p, x, y, z, dx, dy, dz, w, h, how = LAY.HURL) {
  const l = Math.hypot(dx, dy, dz), q = h * 0.5 / (l || 1);
  p.x = x + dx * q; p.y = y + dy * q; p.z = z + dz * q; p.w = l ? w : 0; p.h = l ? h : 0; p.r = laid(dx, dy, dz, how);
}
/** Ballistic, and it stays where it comes down (floor): returns how long it has lain there (< 0: still in the air). */
function lob(o, a, v, u, y0, G, t, floor = 0.35) {
  const down = (u + Math.sqrt(u * u + 2 * G * Math.max(0, y0 - floor))) / G, q = Math.min(t, down);
  o.x = Math.sin(a) * v * q; o.z = Math.cos(a) * v * q; o.y = y0 + u * q - 0.5 * G * q * q;
  return t - down;
}
/** A place d beyond the middle of a power as the lens sees it: what is tall enough to hide the kaiju stands there, not before it.
 *  (Through its own eyes: out in front of them, twice as far.) */
function beyond(g, d) { const dx = g.position.x - fxEye.x, dz = g.position.z - fxEye.z, l = Math.hypot(dx, dz), k = l < 14 ? -2 * d : d; return l > 1 ? [dx / l * k, dz / l * k] : [0, -d]; }
/** Where the tall middle of a blow stands: where it landed, or, when that is at the player's own feet (a charge's end), at his back. */
const heartOf = (g, d) => (fxStar.w > 0 && Math.hypot(fxStar.x - g.position.x, fxStar.z - g.position.z) < 13 ? beyond(g, d) : null);
/** This layer is drawn after the smoke of its power (layers from the pool come in no order of their own). */
const over = (layer) => { layer.mesh.renderOrder = 0.01; return layer; };

const MAGMA = { core: 0xfff1c0, hot: 0xffa040, magma: 0xff5a1e, deep: 0xb8200c, crust: 0x2b1d17, ash: 0xa3968c, soot: 0x6f655e, flame: 0xffd2a6 };
const BASALT = { tex: 'basalt', gain: 2.5, tone: [1.06, 1, 0.94], color: 0x5a4c46, roughness: 0.92, metalness: 0.02, emissive: 0xff4a12, emissiveIntensity: 0.008 };
const BASALT_HOT = { ...BASALT, heat: 0xff6a22, stands: true };
const MELT = { ...BASALT, gain: 2, heat: 0xff7a24 }; // (gobs of it: crust adrift on the inside)
// How melt looks by its heat, from black crust (0) through red and orange to yellow-white (1)
const _HEAT = [[0.09, 0.022, 0.012], [0.6, 0.045, 0.007], [1.45, 0.19, 0.012], [2.2, 0.5, 0.035], [2.9, 1.12, 0.13]];
/** Card i of a layer is melt of heat h: each cools by itself. */
function molten(layer, i, h, k = 1) {
  const u = cl(h) * 4, a = Math.min(3, u | 0), f = u - a, A = _HEAT[a], B = _HEAT[a + 1], t = layer.mesh.fx.t;
  for (let q = 0; q < 3; q++) t[i * 3 + q] = (A[q] + (B[q] - A[q]) * f) * k;
}
/** Sheets of melt thrown up or out: every one twice, first its crust, black and a little wider, then over that the melt itself
 *  (which keeps its colour then, whatever is behind it: over pale dust it was peach). fn places sheet i and returns its heat. */
function melt(fx, parent, n, fn) {
  const layer = over(cloud(fx, parent, n * 2, cut(MAGMA.magma, true), (i, T, p, m) => {
    const h = fn(i >> 1, T, p, m >> 1);
    if (!(p.o > 0)) return;
    if (i & 1) molten(layer, i, h); else { molten(layer, i, 0.04); p.w *= 1.16; p.h *= 1.07; p.o *= 0.9; }
  }));
  return layer;
}
const cinder = {
  life: { beam: 1.7, impact: 2.8, roar: 3.0, charge: 2.4, ult: 4.4 },
  // It is spat out, not shone: ropes of melt that wind, sag and part, gobs with a crust on them riding along, sheets torn off
  // it that cool as they fly, drops all the way down. (A dead straight tube of light, white from end to end)
  beam(fx, g, L, world) {
    const thin = ownEyes(g.position) ? 0.35 : 1; // (through its own eyes it hid what it was poured on)
    const bulge = Math.min(14, L * 0.05), y = (u) => bulge * Math.sin(PI * u), pour = 0.62, fl = 0.2 + L / 620, sag = cl(L / 60); // (fl: how long a gob is on its way)
    const rope = (k, a0, ph) => Array.from({ length: 41 }, (_, i) => {
      const u = i / 40, a = ph + u * (3.1 + k * 0.9) + Math.sin(u * 9 + k * 2) * 0.7, r = a0 * (0.2 + 0.8 * sm(u * 3.2)) * (1 - 0.45 * u);
      return [Math.sin(a) * r, y(u) + Math.cos(a) * r * 0.8 - 1.5 * k * sag * Math.sin(PI * u), u * L];
    });
    ribbon(fx, g, [rope(0, 1.5, 0), rope(1, 2.1, 2.1), rope(2, 2.4, 4.2)], 0xe03408, 5.2, { rise: 0.13, hold: pour - 0.13, fade: 0.36, energy: 0.5 }); // (thick: at twice the light and half as wide again it was red film round two yellow ropes)
    ribbon(fx, g, [rope(0, 0.7, 0.4), rope(1, 1.2, 2.4)], 0xff9322, 3.2, { t0: 0.02, rise: 0.12, hold: pour - 0.16, fade: 0.26, energy: 0.7 });
    // the crack at his jaw, and one more as the pour comes full
    cloud(fx, g, 3, glint(0xffc060), (i, T, p) => { if (T < 0.1) { p.z = 1.5 + i; p.w = p.h = [26, 17, 11][i] * (0.8 + T * 3); p.r = i * 0.5; p.o = 1 - T / 0.1; } });
    over(cloud(fx, g, 3, burst(MAGMA.hot), (i, T, p) => { const u = (T - [0, 0.07, 0.24][i]) / [0.42, 0.36, 0.3][i]; if (u > 0 && u < 1) { p.z = 2 + i * 3; p.w = p.h = [27, 18, 14][i] * (0.8 + 0.3 * u); p.r = i * 1.1; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    shards(fx, g, 'clot', 20, MELT, (i, T, o) => {
      const age = T - rs(i, 0, pour), u = age / fl * rs(i + 4, 0.82, 1.08);
      if (age < 0 || u > 1) return;
      const a = i * 2.399 + age * 5, r = rs(i + 2, 0.5, 2.7) * sm(u * 3), s = (0.55 + 1.05 * Math.pow(rs(i + 6, 0, 1), 1.8)) * sm(u * 9 + 0.2);
      o.position.set(Math.sin(a) * r, y(u) + Math.cos(a) * r - 2.4 * sag * rs(i + 8, 0, 1) * Math.sin(PI * u), u * L);
      o.rotation.set(Math.sin(T * 7 + i) * 0.4, Math.cos(T * 5 + i) * 0.3, T * rs(i, 3, 9) + i); o.scale.set(s * 0.85, s * 0.85, s * 1.75);
    });
    // sheets of it torn off and thrown on ahead, each cooling by itself
    melt(fx, g, 24, (i, T, p, n) => {
      const u = 0.02 + 0.9 * (i + rs(i, 0, 1)) / n, age = T - 0.03 - u * fl * 0.9 - rs(i + 3, 0, 0.46), a = rs(i + 5, -2.3, 2.3);
      if (age < 0 || age > 0.72) return;
      const dx = Math.sin(a) * 0.6, dy = Math.cos(a) * 0.55, h = rs(i + 7, 7, 14) * (0.65 + 0.6 * age);
      hurl(p, dx * 1.4, y(u) + dy * 1.4 - 9 * age * age, u * L + age * 30, dx, dy - age * 0.7, 0.85, h * 0.66, h);
      p.f = 9 + age * 68; p.o = (1 - sm((age - 0.48) / 0.24)) * thin; return (i & 1 ? 0.95 : 0.72) - age * 0.75;
    });
    // what burns on it: tongues with their foot on the stream, blown back; the first few stand round his jaw
    over(cloud(fx, g, 22, fire(MAGMA.flame), (i, T, p, n) => {
      const jaw = i < 5, u = jaw ? 0 : 0.05 + 0.85 * (i - 5 + rs(i, 0, 1)) / (n - 5), t0 = jaw ? i * 0.03 : 0.04 + u * 0.13 + rs(i + 2, 0, 0.1), a = i * 2.399, h = jaw ? 13 : rs(i + 4, 6, 11);
      if (T < t0) return;
      if (jaw) hurl(p, Math.sin(a) * 1.5, Math.cos(a), 1.5, Math.sin(a) * 1.1, Math.cos(a) * 0.7 + 0.4, 0.5, h * 0.7, h);
      else hurl(p, Math.sin(a) * 1.6, y(u) + 0.4, u * L + T * 14, Math.sin(a) * 0.35, 0.9, -0.5, h * 0.72, h);
      p.f = (T * 34 + i * 11) % 63; p.o = env(T, t0, t0 + 0.06, jaw ? 0.5 : 0.6 + rs(i, 0, 0.12), jaw ? 0.75 : 1.02) * 0.9 * thin;
    }));
    // drops falling out of it all along, and what still drips from his jaw when it is over
    const drip = over(cloud(fx, g, 66, glow(MAGMA.magma), (i, T, p) => {
      // (every third is spat wide past his jaw, to both sides and up: from behind him that is what shows of it)
      const wide = i % 3 === 1, jaw = !wide && i % 6 === 0, u = jaw ? 0.01 : rs(i, 0.03, 0.96), age = T - (jaw ? rs(i + 2, 0.15, 1.05) : wide ? rs(i + 2, 0.02, 0.5) : 0.05 + u * fl * 0.8 + rs(i + 2, 0, pour));
      if (age < 0 || age > 1.1) return;
      if (wide) { p.x = (i & 4 ? 1 : -1) * (1 + age * rs(i + 5, 11, 30)); p.y = 0.5 + rs(i + 9, 7, 25) * age - 19 * age * age; p.z = 2 + age * rs(i + 7, 4, 18); p.w = rs(i + 3, 1.2, 2.6); p.o = cl((1.1 - age) * 3); molten(drip, i, 1 - age * 0.5, 0.6); return; }
      p.x = Math.sin(i * 5.3) * (1.1 + age * rs(i + 5, 1.5, 9)); p.z = u * L + age * (jaw ? 3 : rs(i + 7, 10, 36)); p.y = y(u) - 0.6 + rs(i + 9, -3, 8) * age - 19 * age * age;
      p.w = rs(i + 3, 0.9, 2.2); p.o = cl((1.1 - age) * 3) * cl((1.7 - T) * 4); molten(drip, i, 0.95 - age * 0.55, 0.6);
    }));
    // soot rolling up off it, lit from beneath
    // (one torn length of it, each piece laid along the stream: it was a string of separate balls)
    cloud(fx, g, 34, smoke(MAGMA.soot), (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n, age = T - 0.06 - u * 0.13 - rs(i + 2, 0, 0.16), k = rs(i + 6, 0.7, 1.35);
      if (age < 0) return;
      p.x = Math.sin(i * 3.1) * (0.8 + age * 3) * k; p.y = y(u) + 2 + age * (2 + 4.5 * k); p.z = u * L + rs(i + 9, -2, 2) + age * 9;
      p.h = (3.4 + age * 5.5) * k; p.w = p.h * 3.9; p.r = laid(0, 0, 1, LAY.ACROSS); p.f = 14 + (i * 7) % 20 + age * 18; p.o = Math.min(1, age * 5) * cl((1.7 - T) / 0.9) * 0.6 * rs(i + 14, 0.5, 1) * thin;
    });
    flash(fx, world, g, 0, MAGMA.magma, 120, 70, 0.05, 0.1, 0.45, 0.4, L * 0.5);
    at(fx, 0.03, () => { g.updateMatrixWorld(true); world.bend?.(_v.set(0, 0, 3).applyMatrix4(g.matrixWorld), 24, 0.007, 0.8); });
  },
  // It lands as melt does: a crown of it thrown up in heavy tongues, gobs that come down and lie there glowing, a low splash that
  // runs out along the ground, and only then the smoke. (Over open water: steam)
  impact(fx, g, e, world) {
    const s = e / 16, q = Math.sqrt(s), Y = Math.max(0, g.position.y), low = Y < 5, wet = low && !!world.isWater?.(g.position.x, g.position.z), floor = 0.35 - Y, H = Math.min(e, 30), own = heartOf(g, 11), [mx, mz] = own || [0, 0];
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone(), Math.min(3, 1.1 * s)); placeScorch(world, g.position, Math.min(16, e * 0.6)); });
    cloud(fx, g, 3, glint(0xffc060), (i, T, p) => { if (T < 0.09) { p.y = 2 * s; p.w = p.h = Math.min(34, H * [1.7, 1.1, 0.7][i]) * (0.8 + T * 4); p.r = i * 0.5; p.o = 1 - T / 0.09; } });
    over(cloud(fx, g, 3, burst(MAGMA.hot), (i, T, p) => { const u = (T - i * 0.05) / 0.42; if (u > 0 && u < 1) { p.y = (1 + i * 2) * s; p.w = p.h = H * [1.35, 1, 0.7][i] * (0.75 + 0.4 * u); p.r = i * 1.3; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    if (!wet) {
      melt(fx, g, 29, (i, T, p) => {
        // (the first three in the middle and tallest, already red; eleven thrown outward round them; the low ones that run out; and
        //  drawn over all of it its heart, short and white)
        const mid = i < 3, heart = i > 25, skirt = i > 13 && !heart, a = i * 2.399 + 0.5, dur = mid ? 1.35 : skirt ? 0.75 : heart ? 0.8 : 1.15, age = (T - (mid ? i * 0.09 : skirt ? 0.12 + rs(i, 0, 0.22) : heart ? (i - 26) * 0.11 : rs(i, 0, 0.08))) / dur;
        if (age < 0 || age > 1) return;
        const r = mid || heart ? 0.05 * e : skirt ? e * (0.42 + 0.5 * sm(age * 1.4)) : 0.13 * e, lean = mid ? 0.12 : skirt ? 0.55 : heart ? 0.3 : 0.62, h = H * (mid ? 1.2 - i * 0.2 : skirt ? rs(i + 5, 0.2, 0.36) : heart ? 0.55 : rs(i + 5, 0.55, 0.92));
        const back = mid || heart, q = own && !back && !skirt ? 8 : r; // (round his feet, then, not up his legs)
        hurl(p, Math.sin(a) * q + (back ? mx : 0), low ? 0 : -0.5, Math.cos(a) * q + (back ? mz : 0), Math.sin(a) * lean, 1, Math.cos(a) * lean, h * (skirt ? 0.95 : 0.72), h);
        p.f = 4 + age * 57; p.o = 1 - sm((age - 0.7) / 0.3); return (skirt ? 0.6 : mid ? 0.72 : heart ? 1.05 : rs(i + 8, 0.6, 0.9)) - age * 0.45;
      });
      const spat = over(cloud(fx, g, 48, glow(MAGMA.hot), (i, T, p) => {
        const lay = lob(p, i * 2.399, rs(i, 4, 17) * s, rs(i + 9, 9, 27) * q, 1, 36, Math.max(0, T - rs(i + 4, 0, 0.09)), floor);
        p.w = rs(i + 3, 0.9, 2.2) * q; p.o = T < 0.09 ? 0 : lay > 0 ? cl(1 - lay / rs(i + 6, 0.5, 1.7)) : 1; molten(spat, i, lay > 0 ? 0.7 - lay * 0.4 : 1 - T * 0.25, 0.6);
      }));
      shards(fx, g, 'clot', 13, MELT, (i, T, o) => {
        const a = i * 2.399 + 0.4, lay = lob(o.position, a, rs(i, 4, 12) * s, rs(i + 9, 9, 22) * q, 1, 36, T, floor), t = T - Math.max(0, lay);
        o.rotation.set(t * 6 + i, t * 3 + i * 2, 0); o.scale.setScalar((0.4 + 1.1 * Math.pow(rs(i + 5, 0, 1), 1.7)) * q * (1 - sm((T - 2.2) / 0.5))); if (lay > 0) o.scale.y *= 1 - 0.35 * sm(lay / 0.12); // (they come down soft)
      });
    }
    shards(fx, g, 'rock', 9, BASALT, (i, T, o) => {
      const a = i * 2.399 + 1.5, lay = lob(o.position, a, rs(i, 6, 14) * s, rs(i + 7, 10, 21) * q, 1, 36, T, floor), t = T - Math.max(0, lay);
      o.rotation.set(t * 5 + i, t * 3 + i * 2, 0); o.scale.setScalar(rs(i, 0.35, 1) * q * (1 - sm((T - 2.1) / 0.5)));
    });
    if (low && !wet) over(cloud(fx, g, 9, fire(MAGMA.flame), (i, T, p) => {
      const a = i * 2.399 + 1, r = rs(i, 0.15, 0.6) * e, h = rs(i + 4, 0.2, 0.34) * H, t0 = 0.12 + rs(i + 8, 0, 0.2);
      hurl(p, Math.sin(a) * r, 0, Math.cos(a) * r, 0, 1, 0, h * 0.85, h); p.f = (T * 30 + i * 7) % 63; p.o = env(T, t0, t0 + 0.12, 1.4, rs(i + 2, 1.9, 2.7)) * 0.9;
    }));
    // (dark behind it from the first moment: against a bright sky melt without its soot was pink)
    cloud(fx, g, wet ? 26 : 24, smoke(wet ? 0xf2f6f6 : MAGMA.soot, wet ? 0.45 : 1), (i, T, p) => {
      const age = T - 0.03 - i * (wet ? 0.03 : 0.042), a = i * 2.399, k = rs(i + 3, 0.7, 1.35);
      if (age < 0) return;
      p.x = mx + Math.sin(a) * (2 + age * 4) * s * k; p.z = mz + Math.cos(a) * (2 + age * 4) * s * k; p.y = (2.5 + (1 - Math.exp(-age * 2.2)) * 8.5 * k + age * 3) * Math.min(s, 1.9);
      p.w = p.h = Math.min(20, (5 + age * 6) * s * k); p.f = Math.min(62, 8 + age * 25); p.o = Math.min(1, age * 8) * cl((2.8 - T) / 1.3) * 0.56;
    });
    if (e >= 20) cinder.spikes(fx, g, 6, e * 0.3, e * 0.85, e * 0.42, 0, 0.05, 2.0);
  },
  // basalt columns punched up through the street, a stand of them at a time
  spikes(fx, g, n, r0, r1, h, t0, spread, t1) {
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i + rs(i + 3, -0.4, 0.4)) * 2.399 + 0.3, r = r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n) * rs(i + 9, 0.9, 1.08), hh = rs(i, 0.5, 1) * h;
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, tilt: rs(i, 0.02, 0.22), h: hh, w: hh * rs(i + 5, 0.3, 0.42), d: t0 + (r / r1) * spread * 4 };
    });
    breach(fx, g, pts, { chips: Math.min(26, n * 2), foot: 1.05, per: n > 12 ? 1 : 2 });
    shards(fx, g, 'spike', n, BASALT_HOT, (i, T, o) => { const q = pts[i]; if (q) erupt(o, q.x, q.z, q.a, q.tilt, q.w, q.h, T, q.d, 0.17, t1 + q.d * 0.5); });
  },
  // (given the world, a crack stops at the water's edge: the ground it splits ends there)
  // (each wanders, doubles back a little and gives out where it likes: they were straight pieces of a wheel, lit like tubes)
  cracks(fx, g, n, R, t0, w, c1 = MAGMA.hot, c2 = MAGMA.magma, world = null, energy = 0.7) {
    const lines = [[], []], M = Math.round(n * 1.6), N = 40;
    for (let k = 0; k < M; k++) {
      const pts = [], full = k % 3 !== 2, a0 = (k / M) * TAU + rs(k, -0.2, 0.2), end = R * (full ? rs(k + 7, 0.7, 1) : rs(k + 7, 0.3, 0.55));
      let turn = 0;
      for (let j = 0; j <= N; j++) {
        const u = j / N, r = 1.5 + u * end;
        turn = turn * 0.78 + rs(k * 47 + j, -0.06, 0.06); // (a random walk: kinks at every size)
        const b = a0 + turn * Math.min(1, 14 / r + 0.45) + Math.sin(u * 5 + k * 2) * 0.12 * u, x = Math.sin(b) * r, z = Math.cos(b) * r;
        if (j && world?.isWater?.(g.position.x + x, g.position.z + z)) break;
        pts.push([x, 0.35, z]);
      }
      if (pts.length > 2) lines[k % 2].push(evened(pts, N + 1));
    }
    for (let k = 0; k < 2; k++) if (lines[k].length) ribbon(fx, g, lines[k], k ? c2 : c1, w * 0.42, { t0, rise: 0.35, hold: 1.3, fade: 0.9, scroll: 0.12, energy, thin: 1 }); // (narrow and hot at heart: wide and lukewarm they were tape stuck to the street)
  },
  /** Vents that open in the ground and throw melt: q of each { x, z, d: when, h: how high }. Three sheets to a vent, the second a
   *  beat after the first, a low one round its foot. extra: more sheets of the same layer, by a function of its own. */
  vents(fx, g, vents, extra = 0, more = null) {
    const K = vents.length, wet = vents.map((q) => { _at.set(q.x, 0, q.z).applyMatrix4(g.matrixWorld); return !!fx.world.isWater?.(_at.x, _at.z); });
    melt(fx, g, extra + K * 4, (i, T, p) => {
      if (i < extra) return more(i, T, p);
      const j = (i - extra) >> 2, m = (i - extra) & 3, q = vents[j];
      if (!q || wet[j]) return;
      const dur = [1.25, 1.1, 1.2, 0.9][m], age = (T - q.d - [0, 0.07, 0.36, 0.03][m]) / dur, h = q.h * [1, 0.72, 0.86, 0.36][m] * rs(i, 0.85, 1.15), a = i * 2.399;
      if (age < 0 || age > 1) return;
      hurl(p, q.x, -0.6, q.z, Math.sin(a) * [0.1, 0.34, 0.2, 0][m], 1, Math.cos(a) * [0.1, 0.34, 0.2, 0][m], h * [0.66, 0.7, 0.62, 2][m], h);
      p.f = 5 + age * 56; p.o = 1 - sm((age - 0.72) / 0.28); return [0.8, 0.66, 1, 0.6][m] - age * 0.5;
    });
    const spat = over(cloud(fx, g, K * 8, glow(MAGMA.hot), (i, T, p) => {
      const j = i % K, q = vents[j], age = T - q.d - rs(i + 4, 0, 0.45);
      if (age < 0 || wet[j]) return;
      const lay = lob(p, i * 2.399, rs(i, 2, 11), Math.sqrt(2 * 34 * q.h) * rs(i + 7, 0.6, 1.12), 1, 34, age);
      p.x += q.x; p.z += q.z; p.w = rs(i + 3, 1, 2.3); p.o = lay > 0 ? cl(1 - lay / rs(i + 6, 0.4, 1.2)) : 1; molten(spat, i, lay > 0 ? 0.66 - lay * 0.4 : 1 - age * 0.22, 0.6);
    }));
    // (each stands in its own smoke: dark behind the bright of it, lit from its foot; steam, where it is water)
    const reek = cloud(fx, g, K * 4, smoke(MAGMA.soot), (i, T, p) => {
      const j = i % K, q = vents[j], age = T - q.d - 0.01 - Math.floor(i / K) * 0.14, k = rs(i + 2, 0.75, 1.3);
      if (age < 0) return;
      const a = i * 2.399;
      p.x = q.x + Math.sin(a) * (1.5 + age * 3); p.z = q.z + Math.cos(a) * (1.5 + age * 3); p.y = 3 + (1 - Math.exp(-age * 2.6)) * (q.h * 0.62 + 3) * k + age * 3;
      p.w = Math.min(17, (6.5 + age * 10) * k); p.h = p.w * 1.15; p.r = rs(i + 6, -0.5, 0.5); p.f = Math.min(62, 6 + age * 24); p.o = Math.min(1, age * 8) * cl(1.1 - age * 0.62) * cl((fx.maxLife - T) / 0.6) * 0.56;
    });
    for (let i = 0; i < reek.n; i++) if (wet[i % K]) reek.tint(i, 0xf2f6f6, 1.2);
    return wet;
  },
  // CALDERA BURST: the ground splits from his feet outward and throws its melt up, vent after vent
  roar(fx, g, R, world) {
    const [bx, bz] = beyond(g, 15); // (behind him: between his feet its smoke hid his legs for a second)
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone().add(_v.set(bx, 0, bz)).setY(4), 1.8); world.spawnShockwave?.(g.position.clone(), MAGMA.magma, R); });
    cinder.cracks(fx, g, 9, R, 0, 2.6, MAGMA.hot, MAGMA.magma, world);
    g.updateMatrixWorld(true);
    const K = 8, gr = Array.from({ length: K }, (_, k) => { const r = R * rs(k, 0.35, 0.92), a = (k / K) * TAU + rs(k, -0.3, 0.3); return { x: Math.sin(a) * r, z: Math.cos(a) * r, d: 0.06 + (r / R) * 0.42, h: rs(k + 5, 15, 23) }; });
    cloud(fx, g, 3, glint(0xffc060), (i, T, p) => { if (T < 0.1) { p.y = 2; p.w = p.h = [30, 20, 12][i] * (0.8 + T * 3); p.r = i * 0.5; p.o = 1 - T / 0.1; } });
    over(cloud(fx, g, 3, burst(MAGMA.hot), (i, T, p) => { const u = (T - i * 0.06) / 0.45; if (u > 0 && u < 1) { p.y = 2 + i * 2; p.w = p.h = [36, 26, 18][i] * (0.75 + 0.4 * u); p.r = i * 1.2; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    // (and a low crown of it round his feet, thrown outward)
    const wet = cinder.vents(fx, g, gr, 9, (i, T, p) => {
      const a = i / 9 * TAU + rs(i, -0.2, 0.2), age = (T - rs(i, 0, 0.08)) / 1.05, h = rs(i + 5, 8, 13);
      if (age < 0 || age > 1) return;
      hurl(p, Math.sin(a) * 9, -0.4, Math.cos(a) * 9, Math.sin(a) * 0.95, 1, Math.cos(a) * 0.95, h * 0.8, h); p.f = 14 + age * 47; p.o = 1 - sm((age - 0.72) / 0.28); return (i & 1 ? 0.72 : 0.95) - age * 0.5;
    });
    shards(fx, g, 'clot', 18, MELT, (i, T, o) => {
      const j = i % K, q = gr[j], age = T - q.d - 0.04;
      if (age < 0 || wet[j]) return;
      const lay = lob(o.position, i * 2.399, rs(i, 3, 10), rs(i + 9, 18, 33), 1, 34, age), t = age - Math.max(0, lay);
      o.position.x += q.x; o.position.z += q.z; o.rotation.set(t * 5 + i, t * 3 + i, 0); o.scale.setScalar((0.55 + 1.2 * Math.pow(rs(i + 5, 0, 1), 1.8)) * (1 - sm((T - 2.35) / 0.5)));
      if (lay > 0) o.scale.y *= 0.7;
    });
    cinder.spikes(fx, g, 12, R * 0.32, R * 0.95, 15, 0.05, 0.1, 2.1);
  },
  // BASALT RAM: every stride breaks the street open and throws melt out to both sides; it runs together in a furrow behind him, and
  // fire is torn back off his shoulders. (A few neon hairs and low flames)
  charge(fx, g, L, world) {
    const run = dashTime(L);
    g.updateMatrixWorld(true);
    const wet = [0, 1, 2, 3].map((k) => { _at.set(0, 0, L * (k + 0.5) / 4).applyMatrix4(g.matrixWorld); return !!world.isWater?.(_at.x, _at.z); }), dry = !wet.some(Boolean), sea = (z) => wet[Math.min(3, Math.max(0, z / L * 4 | 0))];
    const seam = (k) => Array.from({ length: 25 }, (_, i) => { const u = i / 24; return [Math.sin(u * 7 + k * 2.1) * (1 + k * 0.4) + rs(i + k * 31, -0.7, 0.7) + (k - 2) * 1.7, 0.4, L * (rs(k + 90, -0.04, 0.2) + u * rs(k + 95, 0.72, 0.86))]; });
    if (dry) ribbon(fx, g, [seam(0), seam(1), seam(2), seam(3), seam(4)], MAGMA.magma, 1.7, { rise: run, hold: 1.1, fade: 0.8, op: 0.95, scroll: 0.14, energy: 0.55 });
    cloud(fx, g, 3, glint(0xffc060), (i, T, p) => { if (T < 0.09) { p.y = 2; p.w = p.h = [30, 20, 12][i] * (0.8 + T * 3); p.r = i * 0.5; p.o = 1 - T / 0.09; } });
    over(cloud(fx, g, 3, burst(MAGMA.hot), (i, T, p) => { const z = L * [0, 0.4, 0.8][i], u = (T - z / L * run) / 0.38; if (u > 0 && u < 1) { p.z = z; p.y = 2; p.w = p.h = [28, 20, 22][i] * (0.75 + 0.4 * u); p.r = i * 1.4; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    const steps = Math.max(3, Math.min(7, Math.round(L / 5)));
    melt(fx, g, 28, (i, T, p) => {
      const side = i & 1 ? 1 : -1, st = (i >> 1) % steps, late = (i >> 1) >= steps, z = (st + rs(i, 0.2, 0.8)) / steps * L, age = (T - z / L * run - (late ? rs(i + 2, 0.1, 0.3) : 0.02)) / (late ? 0.85 : 1.05), h = late ? rs(i + 5, 4, 8) : rs(i + 5, 9, 15);
      if (age < 0 || age > 1 || sea(z)) return;
      hurl(p, side * 2.5, -0.3, z + age * 3, side * (late ? 1.1 : 0.75), 1, 0.35, h * 0.76, h); p.f = 5 + age * 56; p.o = 1 - sm((age - 0.72) / 0.28); return (late ? 0.66 : i % 4 < 2 ? 0.96 : 0.76) - age * 0.5;
    });
    // fire off his back and shoulders, laid the way the wind of it lays it, gone almost as he is; low flames stay in the furrow
    over(cloud(fx, g, 26, fire(MAGMA.flame), (i, T, p, n) => {
      const stay = i % 3 === 0, z = (i + rs(i, 0, 1)) / n * L, age = T - z / L * run, h = stay ? rs(i + 4, 4.5, 8) : rs(i + 4, 7, 13), a = i * 2.399, dur = stay ? rs(i + 8, 1.1, 2) : 0.26;
      if (age < 0 || age > dur || (stay && sea(z))) return;
      if (stay) hurl(p, Math.sin(a) * 3.5, 0, z, 0, 1, 0, h * 0.85, h);
      else hurl(p, Math.sin(a) * 4.5, rs(i + 6, 5, 20), z + age * 8, Math.sin(a) * 0.2, 0.35, -1, h * 0.7, h);
      p.f = (T * 32 + i * 11) % 63; p.o = env(age, 0, 0.04, dur * (stay ? 0.55 : 0.75), dur) * 0.95;
    }));
    const spark = over(cloud(fx, g, 44, glow(MAGMA.hot), (i, T, p, n) => {
      const z = (i + rs(i, 0, 1)) / n * L, age = T - z / L * run;
      if (age < 0) return;
      const lay = lob(p, (i & 1 ? 1 : -1) * rs(i + 1, 0.9, 2.2), rs(i, 5, 17), rs(i + 9, 6, 24), 1.5, 36, age); p.z += z;
      p.w = rs(i + 3, 0.9, 2); p.o = lay > 0 ? cl(1 - lay / rs(i + 6, 0.4, 1.2)) : 1; molten(spark, i, lay > 0 ? 0.66 - lay * 0.4 : 1 - age * 0.3, 0.6);
    }));
    cloud(fx, g, 22, smoke(MAGMA.soot), (i, T, p, n) => {
      const z = ((i + 0.5) / n) * L, age = T - (z / L) * run - 0.06, k = rs(i + 3, 0.7, 1.3);
      if (age < 0) return;
      p.x = Math.sin(i * 2.1) * (3 + age * 5); p.z = z; p.y = 2.5 + age * 7 * k; p.w = p.h = (5 + age * 7) * k; p.f = Math.min(62, 8 + age * 26); p.o = Math.min(1, age * 5) * cl((2.4 - T) / 1.1) * 0.46;
    });
    const kicked = (n0, v0, v1, u0, u1, lo, hi) => (i, T, o, n) => {
      const z = ((i + 0.5) / n) * L, age = T - (z / L) * run;
      if (age < 0) return;
      const lay = lob(o.position, (i % 2 ? 1 : -1) * rs(i + n0, 0.9, 2), rs(i + n0 + 4, v0, v1), rs(i + n0 + 8, u0, u1), 1.5, 36, age), t = age - Math.max(0, lay);
      o.position.z += z; o.rotation.set(t * 6 + i, t * 4, 0); o.scale.setScalar(rs(i + n0 + 2, lo, hi) * (1 - sm((T - 1.85) / 0.45)));
    };
    shards(fx, g, 'rock', 12, BASALT, kicked(0, 6, 15, 10, 22, 0.4, 1.3));
    if (dry) shards(fx, g, 'clot', 14, MELT, kicked(50, 4, 11, 9, 20, 0.5, 1.35));
    flash(fx, world, g, 5, MAGMA.magma, 130, 62, run * 0.4, 0.1, 0.5, 0.8, L * 0.6);
  },
  // EXTINCTION CALDERA: a volcano opens at his back. (Its column of flame stood on him: he was not seen for the first second)
  ult(fx, g, R, world) {
    const [vx, vz] = beyond(g, 17);
    at(fx, 0, () => { world.spawnExplosion?.(g.position.clone().add(_v.set(vx, 8, vz)), 3); placeScorch(world, g.position, 24); world.spawnShockwave?.(g.position.clone(), MAGMA.magma, R); });
    cinder.cracks(fx, g, 14, R, 0.05, 3.4, MAGMA.hot, MAGMA.magma, world);
    cloud(fx, g, 3, glint(0xffc060), (i, T, p) => { if (T < 0.12) { p.x = vx; p.z = vz; p.y = 6; p.w = p.h = [40, 26, 17][i] * (0.8 + T * 3); p.r = i * 0.5; p.o = 1 - T / 0.12; } });
    over(cloud(fx, g, 3, burst(MAGMA.hot), (i, T, p) => { const u = (T - i * 0.06) / 0.45; if (u > 0 && u < 1) { p.x = vx; p.z = vz; p.y = 8 + i * 5; p.w = p.h = [56, 40, 28][i] * (0.75 + 0.4 * u); p.r = i * 1.2; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    // rolling fire up the throat of it
    over(cloud(fx, g, 18, { sheet: 'explosion_fireball_8x8', color: 0xffffff }, (i, T, p) => {
      const age = T - 0.04 - i * 0.082, a = i * 2.399, k = rs(i, 0.75, 1.2), up = 1 - Math.exp(-age * 1.7);
      if (age < 0 || age > 1.5) return;
      p.x = vx + Math.sin(a) * (2 + 6 * up) * k; p.z = vz + Math.cos(a) * (2 + 6 * up) * k; p.y = 5 + up * (40 + 12 * k); p.w = p.h = (9 + 10 * up) * k; p.r = a + age * 0.4; p.f = 2 + age * 40; p.o = Math.min(1, age * 14) * cl((1.5 - age) / 0.3);
    }));
    // the great fountain, pulse after pulse, and six lesser vents over the streets
    g.updateMatrixWorld(true);
    const gr = Array.from({ length: 6 }, (_, k) => { const r = R * rs(k + 2, 0.32, 0.8), a = (k / 6) * TAU + rs(k + 8, -0.35, 0.35); return { x: Math.sin(a) * r, z: Math.cos(a) * r, d: 0.25 + rs(k + 4, 0, 1.15), h: rs(k + 5, 18, 28) }; });
    cinder.vents(fx, g, gr, 8, (i, T, p) => {
      const age = (T - [0.03, 0.08, 0.5, 0.58, 1.02, 1.1, 1.55, 1.62][i]) / (i & 1 ? 1.15 : 1.4), h = [44, 30, 52, 34, 46, 32, 34, 22][i], a = i * 2.1;
      if (age < 0 || age > 1) return;
      hurl(p, vx, 1, vz, Math.sin(a) * (i & 1 ? 0.5 : 0.1), 1, Math.cos(a) * (i & 1 ? 0.5 : 0.1), h * 0.62, h); p.f = 14 + age * 47; p.o = 1 - sm((age - 0.72) / 0.28); return (i & 1 ? 1 : 0.8) - age * 0.45;
    });
    const spat = over(cloud(fx, g, 46, glow(MAGMA.hot), (i, T, p) => {
      const age = T - rs(i, 0.05, 1.7);
      if (age < 0) return;
      const lay = lob(p, i * 2.399, rs(i + 1, 4, 19), rs(i + 9, 34, 60), 4, 36, age); p.x += vx; p.z += vz;
      p.w = rs(i + 3, 1.3, 2.8); p.o = lay > 0 ? cl(1 - lay / 0.8) : 1; molten(spat, i, lay > 0 ? 0.6 - lay * 0.4 : 1 - age * 0.2, 0.6);
    }));
    // (its ash climbs out of the vent and rolls over at its top, lit from below)
    cloud(fx, g, 56, smoke(MAGMA.soot), (i, T, p, n) => {
      const age = T - 0.06 - Math.pow(i / n, 1.35) * 2.5;
      if (age < 0) return;
      const up = 1 - Math.exp(-age * 1.75), k = rs(i, 0.75, 1.25), roll = Math.max(0, up - 0.45) / 0.55, a = i * 2.399 + age * 0.35, r = 2 + 4 * k * age + roll * roll * 24 * k * Math.sqrt(rs(i + 17, 0.02, 1)); // (its cap is filled: all of it rolled out alike, it was a ring with sky in it)
      p.x = vx + Math.sin(a) * r + age * 1.5; p.z = vz + Math.cos(a) * r; p.y = 6 + up * (54 + 12 * k) - roll * roll * 7 * (k - 0.6);
      p.w = p.h = Math.min(20, (8 + 11 * up + age) * k); p.f = Math.min(62, 5 + age * 16); p.o = Math.min(1, age * 4) * cl((4.4 - T) / 1.5) * 0.7;
    });
    for (let k = 0; k < (isMobile ? 1 : 3); k++) at(fx, 1.15 + k * 0.47, () => { const q = (j, a, b) => rs(k * 7 + j, a, b); lightning(world, new THREE.Vector3(vx + q(1, -7, 7), 32, vz + q(2, -7, 7)).add(g.position), new THREE.Vector3(vx + q(3, 9, 20) * (k & 1 ? -1 : 1), q(4, 50, 60), vz + q(5, -8, 8)).add(g.position), 0xffb48a, 0.3, 9); });
    // lava bombs thrown over the whole radius, each with its flame laid back along its flight; it bursts where it lands
    const NB = isMobile ? 12 : 22, bombs = Array.from({ length: NB }, (_, k) => ({ a: rs(k, 0, TAU), r: R * rs(k + 3, 0.25, 0.95), d: rs(k + 9, 0.1, 1.0), fl: rs(k + 5, 1.0, 1.6), h: rs(k + 2, 40, 75), hit: false }));
    let booms = 0;
    const path = (b, u, out) => { out.x = vx * (1 - u) + Math.sin(b.a) * b.r * u; out.z = vz * (1 - u) + Math.cos(b.a) * b.r * u; out.y = 12 + 4 * b.h * u * (1 - u) - 12 * u; };
    shards(fx, g, 'clot', NB, MELT, (i, T, o) => {
      const b = bombs[i], u = b ? (T - b.d) / b.fl : -1;
      if (u < 0 || u > 1) {
        if (u > 1 && !b.hit) { b.hit = true; if (booms++ < (isMobile ? 4 : 9)) world.spawnExplosion?.(new THREE.Vector3(Math.sin(b.a) * b.r, 0.5, Math.cos(b.a) * b.r).add(g.position), 0.6); }
        return;
      }
      path(b, u, o.position); o.rotation.set(T * 6 + i, T * 4 + i * 2, 0); o.scale.setScalar(rs(i + 30, 0.9, 2.1));
    });
    const was = { x: 0, y: 0, z: 0 };
    over(cloud(fx, g, NB * 2, fire(MAGMA.flame), (i, T, p) => {
      const b = bombs[i % NB], j = Math.floor(i / NB), u = b ? (T - b.d) / b.fl : -1;
      if (u < 0.01 || u > 1) return;
      path(b, u, p); path(b, u - 0.02, was); const x = p.x, y = p.y, z = p.z, h = (j ? 7 : 11) * rs(i + 3, 0.8, 1.25);
      hurl(p, x + (x - was.x) * 1.2, y + (y - was.y) * 1.2, z + (z - was.z) * 1.2, was.x - x, was.y - y, was.z - z, h * 0.55, h); p.f = (T * 40 + i * 9) % 63; p.o = 0.95;
    }));
    cloud(fx, g, NB * 4, smoke(MAGMA.soot), (i, T, p) => {
      const b = bombs[i % NB], j = Math.floor(i / NB), at0 = b.d + 0.08 + j * b.fl * 0.22, age = T - at0;
      if (age < 0 || at0 > b.d + b.fl) return;
      path(b, (at0 - b.d) / b.fl, p); p.y += age * 3; p.w = p.h = 2.8 + age * 7; p.f = Math.min(62, 8 + age * 30); p.o = cl(1 - age / 1.1) * 0.42;
    });
    cinder.spikes(fx, g, 24, R * 0.24, R * 0.97, 24, 0.1, 0.18, 3.2);
    flash(fx, world, g, 34, MAGMA.magma, 1200, 100, 0.05, 0.1, 1.7, 1.4);
  },
};

const SEA = { core: 0xeafffb, teal: 0x39dfd7, deep: 0x1c6fb0, foam: 0xd6f2f0, lum: 0x61ffe1, abyss: 0x0d3c5a };
// Water with a body: wet, deep blue-green under white crests, light of the deep living in its hollows (powerMatter.js: surge, swirl, gush)
const WATER = { tex: 'water', gain: 1, color: 0x1c7f96, roughness: 0.3, metalness: 0, emissive: 0x12808c, emissiveIntensity: 0.07, heat: 0x4fe8d2, stands: true };
/** Pieces of it. By day it is deep; as the light goes it gives its own (under an evening sky it was purple rock). Tokyo, always at
 *  dusk, is not in the look layer; the others are read off it. */
function waters(fx, g, shape, n, fn) {
  const day = lookData[3] > 0.5 ? cl((Math.max(lookData[76], lookData[77], lookData[78]) - 0.35) / 0.35) : fx.world.level === 'tokyo' ? 0 : 1;
  shards(fx, g, shape, n, WATER, fn).material.emissiveIntensity = 0.35 - 0.28 * day;
}
const _WET = [[0.035, 0.27, 0.42], [0.07, 0.46, 0.58], [1.2, 1.36, 1.42]]; // (a card of it: deep, thin, foam)
/** by(i): which of them card i of a layer is. */
const wetted = (layer, by) => { const t = layer.mesh.fx.t; for (let i = 0; i < layer.n; i++) { const c = _WET[by(i)]; t[i * 3] = c[0]; t[i * 3 + 1] = c[1]; t[i * 3 + 2] = c[2]; } return layer; };
const MIST = spray(0xeef8fa, 0.25), DROP = glow(0xa8ecf2);
const brine = {
  life: { beam: 1.5, impact: 2.2, roar: 2.4, charge: 2.0, ult: 4.4 },
  // A lance of water under the weight of the deep: a dense blue-green stream with cords of foam wound loosely through it, sheets peeled
  // off it and thrown on ahead, drops. (A white rod with two perfect spirals round it)
  beam(fx, g, L, world) {
    const cord = (k, a0, w) => Array.from({ length: 49 }, (_, i) => { const u = i / 48, a = k * 2.1 + u * L * 0.075 * (1 + 0.25 * Math.sin(k * 3)) + Math.sin(u * 13 + k * 2) * 0.9, r = a0 * (0.25 + 0.75 * sm(u * 4)) * (0.75 + 0.5 * Math.sin(u * w + k)); return [Math.sin(a) * r, Math.cos(a) * r, u * L]; });
    ribbon(fx, g, [cord(0, 0.9, 9), cord(1, 1.3, 13)], 0x0e7a96, 6.4, { rise: 0.1, hold: 0.38, fade: 0.24, energy: 0.38, op: 0.8 });
    ribbon(fx, g, [cord(0, 1.6, 23), cord(2, 2.4, 17), cord(3, 2.9, 29)], 0x2fb6c4, 1.9, { rise: 0.09, hold: 0.36, fade: 0.2, energy: 0.45, op: 0.75 });
    // its body: slugs of water one after the other, turning as they go
    const fl = 0.15 + L / 760;
    waters(fx, g, 'slug', 18, (i, T, o) => {
      const age = T - (i + rs(i, 0, 0.9)) / 18 * 0.56, u = age / fl * rs(i + 4, 0.86, 1.1), long = Math.min(L * 0.4, rs(i + 6, 15, 27));
      if (age < 0 || u > 1) return;
      const a = i * 2.399, k = sm(u * 7 + 0.12) * (1 - sm((u - 0.86) / 0.14)), w = rs(i + 8, 1.7, 3) * k; if (k < 0.03) return;
      o.position.set(Math.sin(a) * rs(i + 2, 0, 1.4) * k, Math.cos(a) * rs(i + 2, 0, 1.4) * k, long * 0.5 * k + u * (L - long)); o.rotation.z = T * rs(i, 6, 13) + i; o.scale.set(w, w, long * k);
    });
    cloud(fx, g, 3, glint(SEA.lum), (i, T, p) => { if (T < 0.09) { p.z = 1.5 + i; p.w = p.h = [22, 14, 9][i] * (0.8 + T * 3); p.r = i * 0.5; p.o = 1 - T / 0.09; } });
    over(cloud(fx, g, 3, burst(SEA.teal), (i, T, p) => { const u = (T - [0, 0.09, 0.25][i]) / 0.34; if (u > 0 && u < 1) { p.z = 2 + i * 3; p.w = p.h = [22, 15, 12][i] * (0.8 + 0.3 * u); p.r = i * 1.1; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    // sheets of it: the first eight are the crown that opens round his jaw, the rest peel off along its length
    wetted(cloud(fx, g, 40, cut(), (i, T, p, n) => {
      const jaw = i < 8, u = jaw ? 0 : 0.03 + 0.9 * (i - 8 + rs(i, 0, 1)) / (n - 8), age = T - (jaw ? rs(i, 0, 0.3) : 0.03 + u * 0.12 + rs(i + 3, 0, 0.45)), dur = jaw ? 0.5 : 0.62, a = i * 2.399;
      if (age < 0 || age > dur) return;
      const k = jaw ? 1.5 : 0.42, dx = Math.sin(a) * k, dy = Math.cos(a) * k, h = (jaw ? rs(i + 7, 11, 16) : rs(i + 7, 8, 16)) * (0.7 + 0.5 * age / dur); // (the crown opens wide round his head: it is seen from behind him)
      hurl(p, dx * 1.2, dy * 1.2 - 6 * age * age, u * L + age * (jaw ? 12 : 42), dx, dy, jaw ? 0.55 : 0.9, h * 0.6, h); p.f = 9 + age / dur * 47; p.o = (1 - sm((age - dur * 0.6) / (dur * 0.4))) * 0.95;
    }), (i) => [0, 2, 1][i % 3]);
    over(cloud(fx, g, 56, DROP, (i, T, p) => {
      // (drops torn off it, falling; and when the pressure goes, the last of it falls out of the air)
      const last = i % 3 === 0, u = rs(i + 5, 0.02, 1), age = T - (last ? 0.52 + rs(i, 0, 0.2) : 0.03 + u * 0.1 + rs(i, 0, 0.5)), a = i * 2.4;
      if (age < 0 || age > 0.85) return;
      const wide = i % 6 === 1; if (wide) { p.x = Math.sin(a) * (2 + age * rs(i + 11, 14, 30)); p.y = 1 + age * rs(i + 9, 6, 22) - 17 * age * age; p.z = 2 + age * rs(i + 7, 2, 14); p.w = rs(i + 2, 0.9, 1.8); p.o = cl((0.85 - age) * 3) * 0.85; return; }
      const v = last ? rs(i + 11, 0, 3) : rs(i + 11, 4, 15); p.x = Math.sin(a) * (0.8 + v * age); p.y = Math.cos(a) * (0.8 + v * age) - 17 * age * age; p.z = Math.min(L, u * L + age * (last ? 16 : 46));
      p.w = rs(i + 2, 0.7, 1.6); p.o = cl((0.85 - age) * 3) * 0.85;
    }));
    cloud(fx, g, 24, MIST, (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n, age = T - 0.06 - u * 0.1 - rs(i + 4, 0, 0.3), a = i * 2.399, r = 1.5 + age * 6;
      if (age < 0) return;
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r * 0.6 - age * 2; p.z = u * L + age * 14; p.w = p.h = (2.6 + age * 6) * rs(i + 8, 0.7, 1.4); p.f = Math.min(62, 4 + age * 40); p.o = Math.min(1, age * 8) * cl((1.4 - T) / 0.6) * 0.3;
    });
    // small lights of the deep, carried along in it
    brine.lures(fx, g, 11, (i, T, p) => {
      const u = (rs(i, 0, 1) + T * 0.55) % 1, a = i * 2.399 + T * 5, r = 2.6 + Math.sin(T * 6 + i) * 0.9;
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r; p.z = u * L; return env(T, 0.05, 0.16, 0.7, 1.15) * Math.min(1, Math.sin(u * PI) * 3);
    });
    flash(fx, world, g, 0, SEA.teal, 70, 60, 0.05, 0.1, 0.4, 0.35, L * 0.5);
  },
  impact(fx, g, e, world) {
    const s = e / 16, q = Math.sqrt(s), H = Math.min(e, 30), Y = Math.max(0, g.position.y), low = Y < 5, floor = 0.3 - Y, own = heartOf(g, 11), [mx, mz] = own || [0, 0];
    cloud(fx, g, 3, glint(SEA.lum), (i, T, p) => { if (T < 0.08) { p.y = 2.5 * s; p.w = p.h = H * [1.4, 0.9, 0.6][i]; p.r = i * 0.5; p.o = 1 - T / 0.08; } });
    over(cloud(fx, g, 3, burst(SEA.teal), (i, T, p) => { const u = (T - i * 0.06) / 0.4; if (u > 0 && u < 1) { p.y = 3 * s; p.w = p.h = H * [1.15, 0.8, 0.6][i] * (0.8 + 0.3 * u); p.r = i * 1.2; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    // a crown: the dark of it first, foam over that a moment later, the tallest in the middle
    wetted(cloud(fx, g, 34, cut(), (i, T, p) => {
      const mid = i < 5, skirt = i > 21, foam = i & 1, a = i * 2.399, dur = mid ? 1.3 : skirt ? 0.85 : 1.1, age = (T - (foam ? 0.05 : 0) - (mid ? i * 0.05 : skirt ? 0.1 + rs(i, 0, 0.2) : rs(i, 0, 0.07))) / dur;
      if (age < 0 || age > 1) return;
      const r = mid ? 0.04 * e : skirt ? e * (0.35 + 0.6 * sm(age * 1.3)) : 0.14 * e, lean = mid ? 0.1 : skirt ? 0.8 : 0.6, h = H * (mid ? 1.5 - i * 0.14 : skirt ? 0.36 : rs(i + 5, 0.65, 1.05)) * (foam ? 1.08 : 1);
      const q = own && !mid && !skirt ? 7 : r; hurl(p, Math.sin(a) * q + (mid ? mx : 0), low ? -0.3 : -1, Math.cos(a) * q + (mid ? mz : 0), Math.sin(a) * lean, 1, Math.cos(a) * lean, h * (mid ? 0.55 : 0.8), h); p.f = (foam ? 10 : 5) + age * 52; p.o = 1 - sm((age - 0.7) / 0.3);
    }), (i) => (i & 1 ? 2 : i % 4 ? 1 : 0));
    over(cloud(fx, g, 46, DROP, (i, T, p) => {
      const lay = lob(p, i * 2.399, rs(i, 4, 16) * s, rs(i + 9, 10, 29) * q, 1, 32, Math.max(0, T - rs(i + 4, 0, 0.1)), floor); p.w = rs(i + 3, 0.7, 1.7) * q; p.o = T < 0.1 || lay > 0 ? 0 : 0.85;
    }));
    if (low) {
      // the ring of it that runs out over the street, a real one
      waters(fx, g, 'surge', isMobile ? 26 : 12, (i, T, o, n) => {
        const age = T - 0.04, a = (i + rs(i, -0.25, 0.25)) / n * TAU, r = e * (0.22 + 0.72 * (1 - Math.pow(1 - cl(age / 0.95), 2.2))), h = H * 0.27 * rs(i + 5, 0.7, 1.2) * sm(age / 0.12) * (1 - sm((age - 0.5) / 0.5));
        if (age < 0 || h < 0.05) return;
        o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = a; o.scale.set(r * TAU / n * 1.65, h, h * 1.15);
      });
      cloud(fx, g, 26, MIST, (i, T, p, n) => {
        const a = (i + rs(i, -0.4, 0.4)) / n * TAU, r = e * (0.25 + 0.8 * (1 - Math.exp(-T * 3))) * rs(i + 7, 0.8, 1.02);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = Math.max(4 * s, r * TAU / n * 2.1); p.h = p.w * 0.5; p.y = p.h * 0.34 + T; p.r = rs(i, -0.3, 0.3); p.f = Math.min(62, T * 32); p.o = Math.min(1, T * 12) * cl(1 - T / 1.7) * 0.42;
      });
    }
    brine.lures(fx, g, 9, (i, T, p) => { const a = i * 2.399 + T * 1.6, k = 1 - Math.exp(-T * 3), r = e * rs(i, 0.15, 0.6) * k; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 1.5 + rs(i + 4, 2, 11) * s * k + T; return env(T, 0.06, 0.25, 1.3, 2.1); }, 2.4 * q);
    if (e >= 20) brine.spout(fx, g, 0.05, e * 1.5, 1.5, mx, mz);
  },
  /** Lights of the deep, adrift: fn places each and returns how bright it is. */
  lures(fx, g, n, fn, size = 3) {
    const beat = (i, T) => 0.62 + 0.38 * Math.sin(T * 7 + i * 1.9);
    over(cloud(fx, g, n, wisp(SEA.lum), (i, T, p) => { const o = fn(i, T, p); p.w = p.h = size * rs(i + 3, 0.7, 1.4); p.r = i + T * (i & 1 ? 2 : -2); p.f = (T * 22 + i * 9) % 63; p.o = o * beat(i, T) * 0.72; }));
    over(cloud(fx, g, n, glow(SEA.lum), (i, T, p) => { p.o = fn(i, T, p) * (0.4 + 0.6 * beat(i, T)) * 0.6; p.w = size * 0.3 * rs(i + 3, 0.7, 1.3); })); // (a bright seed in each, that draws a line as it is carried off)
  },
  /** A spout at (x, z): cords of water wound up out of the ground H high, foam thrown open at its top, all of it coming down round
   *  itself after dur. (It was steam) */
  spout(fx, g, t0, H, dur, x, z) {
    const w = H * 0.13, gone = t0 + dur, up = (T) => { const a = T - t0; return a < 0 ? 0 : (1 - Math.pow(1 - cl(a / 0.34), 3)) * (1 - 0.94 * sm((a - dur * 0.62) / (dur * 0.38))); };
    waters(fx, g, 'gush', 3, (i, T, o) => {
      const k = up(T), a = i * 2.4 + T * 3; if (k < 0.02 || T > gone) return;
      const r = i ? w * 0.75 : 0, fat = w * (i ? 0.5 : 1) * (1 + 0.12 * Math.sin(T * 13 + i) + 0.7 * sm((T - gone + 0.45) / 0.45));
      o.position.set(x + Math.sin(a) * r, 0, z + Math.cos(a) * r); o.rotation.y = -T * (7 - i) + i; o.scale.set(fat, H * k * [1, 0.72, 0.55][i], fat);
    });
    wetted(cloud(fx, g, 26, cut(), (i, T, p) => {
      // (half of them at its head, falling open every way, the rest round its foot and up its sides, over and over)
      const top = i < 13, off = rs(i, 0, 0.5), c = Math.floor((T - t0 - off) / 0.62), age = (T - t0 - off) / 0.62 - c, k = up(T), a = i * 2.399 + c * 1.3;
      if (T < t0 + off || k < (top ? 0.7 : 0.12) || T > gone) return;
      const h = top ? H * rs(i + 5, 0.3, 0.44) : H * rs(i + 5, 0.16, 0.34), lean = top ? rs(i + 8, 0.12, 0.8) : 0.4, y = top ? H * k * 0.8 : i % 3 ? 0 : H * k * rs(i + 2, 0.15, 0.6), r = w * (top ? 0.25 : 0.55);
      hurl(p, x + Math.sin(a) * r, y, z + Math.cos(a) * r, Math.sin(a) * lean, 1, Math.cos(a) * lean, h * (top ? 0.72 : 0.6), h); p.f = (top ? 20 : 6) + age * (top ? 38 : 52); p.o = 1 - sm((age - 0.7) / 0.3);
    }), () => 2);
    over(cloud(fx, g, 44, DROP, (i, T, p) => {
      const age = T - t0 - rs(i, 0.1, dur * 0.8); if (age < 0 || age > 2) return;
      const lay = lob(p, i * 2.399, rs(i + 5, 3, 13), Math.sqrt(2 * 34 * H) * rs(i, 0.45, 0.72), H * 0.45, 34, age); p.x += x; p.z += z; p.w = rs(i + 3, 0.8, 1.9); p.o = lay > 0 ? 0 : cl(2 - age) * Math.min(1, age * 12) * 0.85;
    }));
  },
  // A wall of water running out: a ragged row of breaking waves with a dark body and a hollow face, tongues and drops thrown ahead of
  // their crests, foam sliding under them. (Rings of separate puffs: balls of smoke that hung in the air, and two perfect circles)
  ringWave(fx, g, R, t0, dur, h, n = isMobile ? 56 : 34) { // (a phone draws a quarter of what is asked: its wall was eight pieces, drawn out like dough)
    const front = (age) => R * (1 - Math.pow(1 - cl(age / dur), 2.2)), swell = (age) => sm(age / 0.16) * (1 - sm((age - dur * 0.6) / (dur * 0.4)));
    waters(fx, g, 'surge', n, (i, T, o, m) => {
      const age = T - t0 - rs(i, 0, 0.05), a = (i + rs(i + 3, -0.3, 0.3)) / m * TAU, hh = h * 0.58 * rs(i + 7, 0.78, 1.16) * swell(age) * (0.9 + 0.1 * Math.sin(age * 11 + i));
      if (age < 0 || hh < 0.1) return;
      const r = Math.max(2, front(age) * rs(i + 5, 0.93, 1));
      o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = a + rs(i + 9, -0.12, 0.12); o.scale.set(Math.max(4, r * TAU / m * 1.7), hh, hh * 1.15);
    });
    wetted(cloud(fx, g, 58, cut(), (i, T, p) => {
      const now = T - t0, off = rs(i, 0, 0.5), c = Math.floor((now - off) / 0.56), birth = off + c * 0.56, age = (now - birth) / 0.56;
      if (now < off || birth > dur * 0.8) return;
      const a = (i * 7 + c * 13 + rs(i + c, 0, 1)) * 2.399, k = swell(birth + 0.12), hh = h * rs(i + 5, 0.4, 0.74) * (0.4 + 0.6 * k), r = front(now) * 0.95, sunk = swell(now); // (they stand on the wave, and go down with it)
      hurl(p, Math.sin(a) * r, h * 0.3 * Math.min(k, sunk), Math.cos(a) * r, Math.sin(a) * 0.95, 0.9, Math.cos(a) * 0.95, hh * 0.85, hh); p.f = 8 + age * 48; p.o = (1 - sm((age - 0.62) / 0.38)) * cl(sunk * 3);
    }), () => 2);
    cloud(fx, g, 46, MIST, (i, T, p, m) => {
      const age = T - t0; if (age < 0) return;
      // (every third lies along the wave's back foot, which ended on the grass like torn paper)
      const back = i % 3 === 0, a = (i + rs(i, -0.5, 0.5)) / m * TAU, r = Math.max(1, back ? front(age) * 0.97 - h * 0.93 * swell(age) : front(age - 0.03) * rs(i + 9, 0.9, 1)), size = Math.min(11, Math.max(4.5, r * TAU / m * 2)) * rs(i + 4, 0.8, 1.2);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = size * 1.5; p.h = size * 0.55; p.y = p.h * 0.34; p.r = rs(i + 2, -0.25, 0.25); p.f = Math.min(62, 6 + age * 32); p.o = env(age, 0, 0.1, dur * 0.6, dur * 1.25) * (back ? 0.7 : 0.42);
    });
    over(cloud(fx, g, 56, DROP, (i, T, p) => {
      const a = i * 2.399, born = rs(i + 3, 0, dur * 0.75), age = T - t0 - born; if (age < 0 || age > 1.1) return;
      const r = front(born) + rs(i + 5, 12, 36) * age; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 1 + h * 0.42 + rs(i + 7, 4, 17) * age - 18 * age * age; p.w = rs(i, 0.8, 1.9); p.o = p.y > 0.3 ? cl(1.1 - age) * 0.85 : 0;
    }));
  },
  // PRESSURE WAVE: the water drawn in along the ground, a breath of nothing, then all of it let go
  roar(fx, g, R, world) {
    at(fx, 0.28, () => world.spawnShockwave?.(g.position.clone(), SEA.teal, R));
    wetted(cloud(fx, g, 30, cut(), (i, T, p) => {
      if (i < 16) { // (drawn in: low sheets laid the way they run, round and inward)
        const age = T / 0.32, a = i * 2.399 + T * 3.4, r = R * rs(i + 5, 0.35, 0.62) * (1 - sm(age)) + 4, h = rs(i + 2, 8, 15), s = Math.sin(a), c = Math.cos(a); if (age > 1) return;
        hurl(p, s * r, 1, c * r, c * 0.9 - s, 0.22, -s * 0.9 - c, h * 0.62, h); p.f = 14 + age * 34; p.o = env(T, 0, 0.05, 0.24, 0.32); return;
      }
      const a = i * 2.399, age = (T - 0.27 - (i & 1 ? 0.05 : 0) - rs(i, 0, 0.06)) / 1.15, h = rs(i + 5, 15, 25); if (age < 0 || age > 1) return; // (and thrown up round him)
      hurl(p, Math.sin(a) * 7, -0.4, Math.cos(a) * 7, Math.sin(a) * 0.62, 1, Math.cos(a) * 0.62, h * 0.7, h); p.f = 6 + age * 54; p.o = 1 - sm((age - 0.7) / 0.3);
    }), (i) => (i & 1 ? 2 : i % 4 ? 1 : 0));
    cloud(fx, g, 3, glint(SEA.lum), (i, T, p) => { const t = T - 0.26; if (t > 0 && t < 0.1) { p.y = 8; p.w = p.h = [32, 21, 13][i]; p.r = i * 0.5; p.o = 1 - t / 0.1; } });
    over(cloud(fx, g, 3, burst(SEA.teal), (i, T, p) => { const u = (T - 0.27 - i * 0.06) / 0.45; if (u > 0 && u < 1) { p.y = 6 + i * 3; p.w = p.h = [38, 28, 20][i] * (0.75 + 0.4 * u); p.r = i * 1.2; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    brine.ringWave(fx, g, R, 0.28, 1.4, 22);
    brine.lures(fx, g, 20, (i, T, p) => {
      const t = T - 0.28, a = i * 2.399 + T * 0.8, r = t < 0 ? R * rs(i, 0.3, 0.6) * (1 - T / 0.3) + 3 : R * rs(i, 0.15, 0.95) * (1 - Math.exp(-t * 2.6));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 2 + rs(i + 4, 0, 13) * cl(t * 2 + 0.2) + Math.max(0, t) * 2.5; return env(T, 0.02, 0.12, 1.6, 2.35);
    }, 3.2);
  },
  // RIPTIDE LUNGE: he rides a bore. Waves stand up behind him to both sides and fall away outward, a race of foam between them.
  // (Two thin sine lines and mist)
  charge(fx, g, L, world) {
    const run = dashTime(L), race = (k) => Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [Math.sin(u * 6 + k * 2.3) * (1.4 + k * 0.5) + (k - 1) * 2.6, 0.7 + k * 0.1, u * L]; });
    ribbon(fx, g, [race(0), race(1), race(2)], 0x1fb0c8, 4.6, { rise: run, hold: 0.75, fade: 0.6, op: 0.95, scroll: 0.7, energy: 0.35 });
    cloud(fx, g, 3, glint(SEA.lum), (i, T, p) => { if (T < 0.08) { p.y = 3; p.w = p.h = [26, 17, 10][i]; p.r = i * 0.5; p.o = 1 - T / 0.08; } });
    over(cloud(fx, g, 3, burst(SEA.teal), (i, T, p) => { const z = L * [0, 0.45, 0.9][i], u = (T - z / L * run) / 0.36; if (u > 0 && u < 1) { p.z = z; p.y = 4; p.w = p.h = [24, 16, 20][i] * (0.75 + 0.4 * u); p.r = i * 1.3; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    waters(fx, g, 'surge', isMobile ? 30 : 16, (i, T, o, n) => {
      const side = i & 1 ? 1 : -1, m = Math.max(1, n >> 1), z = ((i >> 1) + 0.5 + rs(i, -0.4, 0.4)) / m * L, age = T - z / L * run - 0.02, h = rs(i + 5, 6.5, 13) * sm(age / 0.13) * (1 - sm((age - 0.14) / 0.72)); // (tallest beside him, sinking as he leaves it: they stood in an even row)
      if (age < 0 || h < 0.1) return;
      o.position.set(side * (3.2 + 9.5 * (1 - Math.exp(-age * 2.2))), 0, z + age * 4); o.rotation.y = side * (PI / 2 - 0.42) + rs(i + 9, -0.22, 0.22); o.scale.set(L / m * rs(i + 15, 1.7, 2.6), h, h * rs(i + 17, 0.95, 1.35));
    });
    wetted(cloud(fx, g, 46, cut(), (i, T, p, n) => {
      const side = i & 1 ? 1 : -1, z = ((i >> 1) + rs(i, 0, 1)) / (n >> 1) * L, late = i % 3 === 0, age = (T - z / L * run - (late ? rs(i + 2, 0.12, 0.35) : rs(i + 2, 0, 0.05))) / (late ? 0.8 : 0.95), h = late ? rs(i + 5, 6, 10) : rs(i + 5, 11, 18);
      if (age < 0 || age > 1) return;
      hurl(p, side * (3.5 + age * 7), 0.4, z + age * 6, side * 0.8, 1, 0.5, h * 0.74, h); p.f = 6 + age * 53; p.o = 1 - sm((age - 0.68) / 0.32);
    }), (i) => (i % 4 < 2 ? 2 : i % 4 === 2 ? 1 : 0));
    over(cloud(fx, g, 46, DROP, (i, T, p, n) => {
      const z = (i + rs(i, 0, 1)) / n * L, age = T - z / L * run; if (age < 0) return;
      const lay = lob(p, (i & 1 ? 1 : -1) * rs(i, 0.7, 2), rs(i + 1, 7, 19), rs(i + 9, 9, 23), 3, 32, age); p.z += z; p.w = rs(i + 3, 0.8, 1.8); p.o = lay > 0 ? 0 : 0.85;
    }));
    cloud(fx, g, 28, MIST, (i, T, p, n) => {
      const z = (i + rs(i, 0, 1)) / n * L, age = T - z / L * run - 0.05, side = i & 1 ? 1 : -1; if (age < 0) return;
      p.x = side * (2 + age * 9 * rs(i + 5, 0.3, 1)); p.z = z; p.w = (5 + age * 8) * rs(i + 6, 0.8, 1.3); p.h = p.w * 0.5; p.y = p.h * 0.36 + age; p.r = rs(i, -0.3, 0.3); p.f = Math.min(62, 6 + age * 34); p.o = Math.min(1, age * 9) * cl((1.9 - T) / 0.8) * 0.4;
    });
    brine.lures(fx, g, 12, (i, T, p) => { const z = rs(i, 0, 1) * L, age = T - z / L * run, a = i * 2.399 + T * 3; p.x = Math.sin(a) * (3 + age * 4); p.y = 4 + rs(i + 4, 0, 12) + Math.cos(a) * 1.5; p.z = z + age * 3; return env(age, 0, 0.08, 0.7, 1.3) * cl((2 - T) * 4); });
    flash(fx, world, g, 6, SEA.teal, 90, 55, run * 0.4, 0.1, 0.4, 0.7, L * 0.6);
  },
  // HADAL IMPLOSION: a whirlpool lies down over the city and winds it in, heaping up as it closes; at 1.9 s it is let go: a spout at his
  // back as tall as a tower, and the sea outward
  ult(fx, g, R, world) {
    const TURN = (T) => -T * 1.5 - T * T * 0.55, draw = (T) => 1 - 0.78 * sm(T / 1.95), [bx, bz] = beyond(g, 19), sx = bx - bz * 0.5, sz = bz + bx * 0.5, ring = fx.solid < 1, A = count(6); // (the spout a little to one side: right behind him it grew out of his head) (A: how many arms)
    waters(fx, g, 'swirl', 6, (i, T, o, n) => {
      const h = (3 + 2.6 * sm(T / 1.8)) * sm(T / 0.3) * (1 - sm((T - 1.9) / 0.22)); if (h < 0.05) return;
      const s = R * draw(T) * rs(i + 3, 0.93, 1.04); o.rotation.y = i / n * TAU + TURN(T); o.scale.set(s, h, s);
    });
    // foam and thrown sheets lie along its arms and are carried in with them
    const arm = (i, u, T, p) => { const a = (i % A) / A * TAU + u * 4.2 + TURN(T), r = R * (0.07 + 0.93 * u) * draw(T); p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; return a; };
    wetted(cloud(fx, g, 54, cut(), (i, T, p) => {
      const off = rs(i, 0, 0.6), c = Math.floor((T - off) / 0.6), age = (T - off) / 0.6 - c;
      if (T < off || T > 1.95) return;
      const u = rs(i + 5 + c * 17, 0.06, 0.98), h = rs(i + 7, 9, 17) * (1.15 - 0.4 * u), a = arm(i, u, T, p), s = Math.sin(a), k = Math.cos(a);
      hurl(p, p.x, 1.2 + 2.5 * sm(T / 1.8) * (1 - u), p.z, -k - s * 0.5, 0.5, s - k * 0.5, h * 0.62, h); p.f = 10 + age * 46; p.o = (1 - sm((age - 0.65) / 0.35)) * cl((1.95 - T) * 6);
    }), (i) => (i % 4 ? 2 : 1));
    cloud(fx, g, 60, MIST, (i, T, p, n) => {
      const m = Math.ceil(n / A), u = (Math.floor(i / A) + rs(i, 0, 1)) / m; arm(i, cl(u + 0.02), T, p); p.w = rs(i + 5, 6, 12) * (0.7 + 0.45 * u); p.h = p.w * 0.45; p.y = p.h * 0.36 + 1.4 * (1 - u); p.r = rs(i, -0.3, 0.3); p.f = (10 + T * 14 + i * 5) % 62; p.o = env(T, u * 0.25, u * 0.25 + 0.2, 1.75, 2.05) * 0.42;
    });
    cloud(fx, g, 3, glint(SEA.lum), (i, T, p) => { const t = T - 1.86; if (t > 0 && t < 0.12) { if (ring) { p.x = sx; p.z = sz; } p.y = 12; p.w = p.h = [40, 27, 17][i]; p.r = i * 0.5; p.o = 1 - t / 0.12; } });
    over(cloud(fx, g, 3, burst(SEA.teal), (i, T, p) => { const u = (T - 1.88 - i * 0.08) / 0.5; if (u > 0 && u < 1) { if (ring) { p.x = sx; p.z = sz; } p.y = 10 + i * 5; p.w = p.h = [66, 46, 32][i] * (ring ? 0.6 : 1) * (0.75 + 0.4 * u); // (in the ring, off the one lying there)
      p.r = i * 1.2; p.f = 15 + u * 34; p.o = 1 - u * u; } }));
    brine.spout(fx, g, 1.72, 60, 2.2, sx, sz);
    at(fx, 1.9, () => { world.spawnShockwave?.(g.position.clone(), SEA.teal, R * 1.05); world.shake?.(1.6, 0.6); });
    brine.ringWave(fx, g, R * 1.05, 1.9, 1.7, 26);
    brine.lures(fx, g, 28, (i, T, p) => {
      const u = rs(i, 0.1, 1);
      if (T < 1.9) { arm(i, u, T * 1.05, p); p.y = 3 + rs(i + 4, 0, 9) * (0.3 + sm(T / 1.8)); }
      else { const t = T - 1.9, a = i * 2.399 + T * 0.6, r = R * u * 0.9 * (1 - Math.exp(-t * 1.9)) + 4; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 3 + rs(i + 4, 0, 16) * cl(t * 2) + t * 2; }
      return env(T, u * 0.3, u * 0.3 + 0.3, 3.4, 4.3);
    }, 3.8);
    flash(fx, world, g, 14, SEA.lum, 170, 100, 1.86, 0.08, 0.35, 1.3);
  },
};

// ---- what the ice and the blades share: hard-edged pieces posed in the air, and splinters thrown
const _q = new THREE.Quaternion(), _AX = new THREE.Vector3(1, 0, 0), _AY = new THREE.Vector3(0, 1, 0);
/** A flat piece (a crescent lies in x and z and bows toward +z) turned in its own plane by spin, tipped by pitch, rolled, headed along yaw. */
const pose = (o, yaw, pitch, roll, spin) => o.quaternion.setFromAxisAngle(_AY, yaw).multiply(_q.setFromAxisAngle(_Z, roll)).multiply(_q.setFromAxisAngle(_AX, pitch)).multiply(_q.setFromAxisAngle(_AY, spin));
/** n splinters flung from their places, tumbling: b(i) -> { x, y, z, vx, vy, vz, d: when, s: how long, life }. One that comes
 *  down to the floor lies there till its time is up. */
function fling(fx, parent, n, shape, mat, b, { floor = 0.25, g = 30, fat = 1.4 } = {}) {
  const B = Array.from({ length: n }, (_, i) => { const q = b(i); q.land = q.y > floor ? (q.vy + Math.sqrt(q.vy * q.vy + 2 * g * (q.y - floor))) / g : 0.01; return q; });
  shards(fx, parent, shape, n, mat, (i, T, o) => {
    const q = B[i], age = q ? T - q.d : -1;
    if (!(age >= 0) || age > q.life) return;
    const t = Math.min(age, q.land), k = q.s * Math.min(1, 0.4 + age * 12) * (1 - sm((age - q.life + 0.22) / 0.22));
    o.position.set(q.x + q.vx * t, q.y + q.vy * t - 0.5 * g * t * t, q.z + q.vz * t);
    o.rotation.set(t * rs(i, 5, 13) + i, t * rs(i + 3, -9, 9) + i * 2.4, i);
    o.scale.set(k * fat, k * fat, k);
  });
}
/** Where a blow landed high on a wall: its frost and crystals grow out of that wall, back toward the kaiju, and are gone with it. */
function facing(fx, g) {
  const dx = fxStar.x - g.position.x, dz = fxStar.z - g.position.z;
  if (!(g.position.y > 5) || !(fxStar.w > 0) || Math.hypot(dx, dz) < 14) return g;
  const w = new THREE.Group();
  w.quaternion.setFromUnitVectors(_AY, _v.set(dx, 0, dz).normalize());
  g.add(w); fx.solidEnd = Math.min(fx.solidEnd, 0.9);
  return w;
}

const ICE = { core: 0xffffff, pale: 0xd9f1ff, blue: 0x73baff, ray: 0x5cc0f6, deep: 0x46a6e8, snow: 0xf2f8ff };
const ICEMAT = { tex: 'ice', gain: 0.92, tone: [0.8, 0.95, 1.08], color: 0xcdeeff, roughness: 0.1, metalness: 0.06, emissive: 0x2f7fc0, emissiveIntensity: 0.09, heat: 0x3f8fd0, stands: true };
const RIMEMAT = { tex: 'ice', gain: 1.18, tone: [0.9, 1, 1.07], color: 0xe4f4ff, roughness: 0.5, metalness: 0, emissive: 0x3f8fd0, emissiveIntensity: 0.1 }; // (frost: white where the ice is blue)
const CHIPMAT = { tex: 'ice', gain: 1.45, tone: [0.86, 0.98, 1.06], color: 0xcdeeff, roughness: 0.08, metalness: 0.08, emissive: 0x2f8fe0, emissiveIntensity: 0.05 };
const SNOWDUST = new THREE.Color(0xd2e6ff).multiplyScalar(1.4); // (the dust sheet is tan: turned to snow)
const LANCEMAT = { ...CHIPMAT, emissiveIntensity: 0.45, heat: 0x58b4f4 }; // (lit from inside)
const rime = {
  life: { beam: 2.8, impact: 2.8, roar: 3.2, charge: 3.0, ult: 4.8 },
  // ice spires out of the ground (in g's frame), each leaning out from (cx, cz)
  spires(fx, g, pts, o2) {
    const { rise = 0.16, t1 = 2.3, sink = 0.5, mat = ICEMAT } = o2;
    breach(fx, g, pts.length > 20 ? pts.map((q) => ({ ...q, w: Math.min(q.w, 7) })) : pts, { tint: SNOWDUST, foot: 0.8, per: pts.length > 20 ? 1 : 2 });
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
  // Frost that runs over the ground: n arms of m steps from r0 to r1, wandering, a feather turned off to one side and the other at
  // every step as the front goes by. (Listed step by step: a phone, which draws fewer, loses the far ends)
  feathers(n, m, r0, r1, t0, per, seed = 0) {
    const out = Array(n * (m + 1));
    for (let k = 0; k < n; k++) {
      const st = (r1 - r0) / m * rs(seed + k, 0.74, 1.02);
      let a = (k + rs(seed + k + 20, -0.32, 0.32)) / n * TAU, x = Math.sin(a) * r0, z = Math.cos(a) * r0;
      for (let j = 0; j <= m; j++) {
        const id = seed + k * 17 + j, last = j === m, side = (j + k) % 2 ? 1 : -1, l = st * (last ? 1.25 : rs(id + 40, 1.35, 2.05) * (1 - 0.3 * j / m));
        out[j * n + k] = { x, z, a: a + (last ? 0 : side * rs(id + 60, 0.35, 0.85)), l, d: t0 + (j + 0.4 * rs(id + 80, 0, 1)) / m * per };
        a += rs(id + 90, -0.3, 0.3); x += Math.sin(a) * st; z += Math.cos(a) * st;
      }
    }
    return out;
  },
  frost(fx, g, list, t1) {
    shards(fx, g, 'frond', list.length, RIMEMAT, (i, T, o) => {
      const q = list[i], age = q ? T - q.d : -1, out = sm((T - t1 - rs(i, 0, 0.5)) / 0.6);
      if (age < 0 || out >= 1) return;
      const k = 1 - Math.pow(1 - cl(age / 0.3), 3);
      o.position.set(q.x, 0.1 - out * q.l * 0.05, q.z); o.rotation.y = q.a;
      o.scale.set(q.l * (0.3 + 0.7 * k), q.l * 1.2 * (1 - 0.7 * out), q.l * k * (1 - 0.3 * out));
    });
  },
  // snow torn off the street and driven outward in G gusts, clear air between them (it was one white fog over everything)
  gusts(fx, g, R, t0, dur, n, h, G = 7, op = 0.5) {
    cloud(fx, g, n, spray(ICE.snow, 0.3), (i, T, p) => {
      const q = i % G, age = T - t0 - rs(q + 40, 0, 0.1) - rs(i + 2, 0, 0.2);
      if (age < 0 || age > dur) return;
      const u = age / dur, f = 1 - (1 - u) * (1 - u), a = (q + rs(q + 50, -0.3, 0.3)) / G * TAU + rs(i + 5, -0.23, 0.23) + age * 0.4, k = rs(i + 9, 0, 1), r = R * (0.08 + 0.92 * f * rs(i + 11, 0.7, 1.04) * rs(q + 60, 0.8, 1));
      p.w = Math.min(19, (0.09 * R + 0.13 * R * f) * rs(i + 7, 0.7, 1.25)); p.h = p.w * rs(i + 8, 0.4, 0.64);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = p.h * 0.36 + k * k * h * (0.4 + 0.6 * f);
      p.r = rs(i + 12, -0.24, 0.24); p.f = Math.min(60, 6 + u * 46); p.o = Math.min(1, age * 10) * Math.pow(1 - u, 0.9) * op;
    });
  },
  // ...and what flies in it, streaks of ice, thrown out over and over for dur
  squall(fx, g, R, t0, dur, n, h) {
    cloud(fx, g, n, glow(ICE.pale), (i, T, p) => {
      const life = rs(i + 3, 0.35, 0.75), s = T - t0 - rs(i + 2, 0, life), lap = Math.floor(s / life), age = s - lap * life;
      if (s < 0 || s - age > dur) return;
      const u = age / life, f = 1 - (1 - u) * (1 - u), j = i + lap * 31, a = j * 2.399 + u * 0.55, r = R * (0.06 + rs(j + 5, 0.45, 1) * f);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = rs(j + 7, 0.6, h) * (0.5 + 0.6 * f) - 3 * u * u;
      p.w = rs(i + 8, 0.6, 1.25); p.o = Math.min(1, u * 9) * (1 - u * u);
    });
  },
  // flakes as wide as a car is long, turning over as they come down. big: the first one lies on the street under it all, that wide
  flakes(fx, g, n, R, t0, t1, h, big = 0, wx = 0, wz = 0) {
    shards(fx, g, 'flake', n, LANCEMAT, (i, T, o) => {
      if (big && !i) {
        const k = 1 - Math.pow(1 - cl((T - 0.03) / 0.3), 3), out = sm((T - t1 + 0.5) / 0.7);
        if (k <= 0 || out >= 1) return;
        o.position.y = 0.25 - out * 3; o.rotation.set(-PI / 2, 0, 0.3 - (1 - k) * 0.7); o.scale.set(big * k, big * k, big * 0.34);
        return;
      }
      const age = T - t0 - rs(i, 0, 0.45), a = i * 2.399, r = R * Math.sqrt(rs(i + 3, 0.08, 1)), k = Math.min(1, age * 5) * (1 - sm((T - t1 - rs(i + 4, -0.5, 0.3)) / 0.35));
      if (age < 0 || k <= 0) return;
      o.position.set(Math.sin(a) * r + wx * age, Math.max(1, rs(i + 5, 0.25, 1) * h + 7 * (1 - Math.exp(-age * 3)) - age * rs(i + 6, 3, 6)), Math.cos(a) * r + wz * age);
      o.rotation.set(age * rs(i + 7, -2.2, 2.2) + i, age * rs(i + 8, -1.6, 1.6) + i * 2, 0); o.scale.setScalar(rs(i + 9, 1, 2.3) * k);
    });
  },
  // A ray of cold: a torn blue sheath, light broken into angles inside it, lances of ice streaming down it, a flake of frost
  // that cracks open round it here and there. What it tears off falls, the cold itself pours down to the street, and frost and
  // then crystals come up along the line of it. (It was a pale straight line with dots round it)
  beam(fx, g, L, world, origin, dir) {
    const V = Math.max(230, L / 0.4), M = 15;
    const kink = (k) => Array.from({ length: M + 1 }, (_, j) => { const u = j && j < M ? (j + rs(k * 31 + j, -0.42, 0.42)) / M : j / M, a = k * 2.1 + rs(k * 17 + j, 0, 2.6), r = j && j < M ? (k ? 0.8 + 1.4 * u : 0.3) * rs(k * 31 + j + 7, 0.1, 1) : 0; return [Math.sin(a) * r, Math.cos(a) * r, u * L]; });
    ribbon(fx, g, Array.from({ length: 21 }, (_, j) => [Math.sin(j * 0.9) * 0.5, Math.cos(j * 1.3) * 0.5, j / 20 * L]), ICE.deep, 10, { rise: 0.1, hold: 0.42, fade: 0.5, op: 0.9, energy: 1.15 });
    ribbon(fx, g, [kink(0), kink(1), kink(2)], ICE.ray, 3, { rise: 0.09, hold: 0.42, fade: 0.32, energy: 1.25 });
    shards(fx, g, 'facet', 38, LANCEMAT, (i, T, o) => {
      const z = ((T * V / L + rs(i + 3, 0, 1)) % 1) * L, left = T - z / V; // (left: when it left the mouth)
      if (left < 0 || left > 0.5) return;
      const a = i * 2.4 + T * 3, r = rs(i + 5, 0.1, 3), w = rs(i + 7, 0.8, 2.3) * sm(z / 9), l = Math.min(rs(i, 8, 26), L - z);
      o.position.set(Math.sin(a) * r, Math.cos(a) * r, z); o.rotation.set(rs(i + 9, -0.045, 0.045), rs(i + 10, -0.045, 0.045), i + T * 7); o.scale.set(w, w, Math.max(0.5, l));
    });
    // the crack at the mouth
    cloud(fx, g, 1, glint(ICE.ray), (i, T, p) => { p.z = 2; p.w = p.h = 30 - T * 60; p.r = 0.26; p.o = T < 0.13 ? 1 - T * 3 : 0; });
    cloud(fx, g, 2, burst(ICE.ray), (i, T, p) => { const q = (T - i * 0.07) / 0.34; if (q < 0 || q > 1) return; p.z = 2.5 + i * 4; p.w = p.h = (17 - i * 5) * (0.75 + 0.5 * q); p.r = i * 1.3; p.f = 6 + q * 42; p.o = 1 - q * q * 0.6; });
    // flakes of frost that open round it
    const F = [[7, 14, 0], [17, 8, 0.5], // (the first as wide as the beast: from behind it is all there is to see of the ray)
       [0.24 * L + 8, 6.4, 0.2], [0.46 * L + 5, 5, 0.8], [0.68 * L, 6, 0.4], [0.9 * L, 5, 0.1]].filter((f) => f[0] < L), end = (k) => 0.52 + k * 0.05;
    shards(fx, g, 'flake', 6, LANCEMAT, (i, T, o) => {
      const f = F[i], age = f ? T - f[0] / V - 0.02 : -1, e = end(i);
      if (age < 0 || T > e + 0.07) return;
      o.position.z = f[0] + age * 3; o.rotation.set(0.12 + (i & 1 ? 0.45 : -0.35), i ? (i & 1 ? -0.6 : 0.55) : 0.1, f[2] + age * (i % 2 ? -0.9 : 0.9)); // (each shows some of its face: square across the ray they were sticks from the side) o.scale.setScalar(f[1] * (1 - Math.pow(1 - cl(age / 0.14), 3)) * (1 - sm((T - e) / 0.07)));
      o.scale.z *= 0.7;
    });
    // snow stripped off it (a third of it burst out round the jaws)
    cloud(fx, g, 60, glow(ICE.pale), (i, T, p) => {
      const jaws = i % 3 === 0, z = jaws ? rs(i + 11, 1, 8) : rs(i + 11, 0, 1) * L, age = T - z / V - rs(i, 0, jaws ? 0.2 : 0.42), a = i * 2.4, v = jaws ? rs(i + 2, 30, 62) : rs(i + 2, 9, 30);
      if (age < 0 || age > 0.7) return;
      p.x = Math.sin(a) * (1.5 + v * age); p.y = Math.cos(a) * (1.5 + v * age) - 16 * age * age; p.z = z + 46 * age; p.w = rs(i + 5, 0.6, 1.3); p.o = 1 - age / 0.7;
    });
    // breath-steam, when it closes its jaws again
    cloud(fx, g, 14, spray(ICE.snow, 0.35), (i, T, p) => {
      const age = T - 0.12 - i * 0.05;
      if (age < 0 || age > 1.1) return;
      const s = i % 2 ? 1 : -1; p.x = s * (1 + age * 4.5) * rs(i, 0.4, 1.2); p.y = 0.5 + age * age * 4 + age * rs(i + 2, 2, 12); p.z = 2 + age * rs(i + 4, 3, 12);
      p.w = 2.6 + age * 6.5; p.h = p.w * 0.8; p.r = i * 1.3 + age * s; p.f = 6 + age * 40; p.o = Math.min(1, age * 7) * Math.pow(1 - age / 1.1, 1.2) * 0.5;
    });
    // ---- on the street beneath it (the effect's root: world space)
    const ground = new THREE.Group(), n = _w.copy(dir).normalize(), yaw = Math.atan2(n.x, n.z), flat = Math.hypot(n.x, n.z), slope = n.y, sy = Math.sin(yaw), cy = Math.cos(yaw);
    ground.position.set(origin.x, 0, origin.z);
    fx.mesh.add(ground);
    const under = (along, side) => ({ x: sy * along + cy * side, z: cy * along - sy * side });
    cloud(fx, ground, 42, spray(ICE.pale), (i, T, p) => {
      // (the first twelve come off the jaws, fall faster, and run out over the street to both sides of its feet)
      const jaws = i < 12, c = i % 6, z = jaws ? rs(i + 5, 0, 7) : (c + 0.5 + rs(i + 5, -0.4, 0.4)) / 6 * L, age = T - z / V - (jaws ? 0.05 : 0.12) - rs(i, 0, 0.45), k = rs(i + 6, 0.7, 1.35);
      if (age < 0) return;
      p.w = (3.5 + age * (jaws ? 5 : 6.5)) * k; p.h = p.w * (0.5 + 0.4 * Math.exp(-age * 3));
      const along = z * flat - (jaws ? 7 * cl(age) * rs(i + 7, 0.2, 1) : 0), side = jaws ? (i % 2 ? 1 : -1) * (2 + 22 * k * sm((age - 0.25) / 1.2)) : Math.sin(i * 3.3) * (1.5 + age * 4);
      p.x = sy * along + cy * side; p.z = cy * along - sy * side; p.y = Math.max(p.h * 0.34, origin.y + slope * z - 2 - age * (jaws ? 14 : 5) - age * age * (jaws ? 20 : 5));
      p.r = rs(i + 9, -0.4, 0.4); p.f = Math.min(60, 6 + age * 26); p.o = Math.min(1, age * 5) * cl((2.3 - T) / 1.1) * 0.42;
    });
    const chip = (z, side, up, d, i, v) => ({ ...under(z * flat, side), y: Math.max(0.4, origin.y + slope * z + up), vx: rs(i, -v, v) + sy * 14, vy: rs(i + 3, 1, 12), vz: rs(i + 6, -v, v) + cy * 14, d, s: rs(i + 9, 1.3, 3.2), life: rs(i + 12, 0.9, 1.7) });
    fling(fx, ground, 30, 'shard', CHIPMAT, (i) => {
      const k = F.length ? (i - 14) % F.length : -1;
      if (i < 14 || k < 0) { const z = rs(i + 21, 0.06, 0.95) * L; return chip(z, rs(i + 31, -2, 2), 0, z / V + rs(i + 41, 0.05, 0.4), i, 13); }
      const f = F[k], a = i * 2.4; return chip(f[0], Math.sin(a) * f[1] * 0.7, Math.cos(a) * f[1] * 0.7, end(k), i, 9);
    });
    rime.frost(fx, ground, Array.from({ length: 48 }, (_, i) => {
      if (i < 16) { const a = (i + rs(i, -0.3, 0.3)) / 16 * TAU; return { ...under(-8 + Math.cos(a) * 5, Math.sin(a) * 6), a: yaw + a, l: rs(i + 5, 8, 17), d: 0.03 + 0.014 * Math.abs(i - 8) + rs(i + 9, 0, 0.12) }; } // (round its feet: from behind, the rest of it is hidden by its back)
      const u = 0.06 + 0.94 * (i - 16) / 32, side = i % 2 ? 1 : -1; return { ...under(u * L * flat, side * 0.4), a: yaw + side * rs(i, 0.5, 1.05), l: Math.min(17, Math.max(7, L / 16)) * rs(i + 5, 0.75, 1.3), d: 0.05 + u * 0.3 }; }), 1.9);
    at(fx, 0.04, () => placePowerDecal(world, 'rimehorn', ground.position, 15, 0.6, 0.3)); // (the ground is white under them: on green grass they were paper ferns)
    rime.spires(fx, ground, Array.from({ length: 14 }, (_, i) => { const u = 0.12 + (i / 14) * 0.88, side = (i % 2 ? 1 : -1) * rs(i, 2, 7), h = rs(i + 2, 5, 11) * (0.6 + 0.4 * u); return { ...under(u * L * flat, side), a: yaw + (side > 0 ? PI / 2 : -PI / 2), tilt: rs(i, 0.02, 0.2), w: h * 0.42, h, d: 0.14 + u * 0.3 }; }), { t1: 2.2, sink: 0.6 });
  },
  impact(fx, g, e) {
    const s = e / 16, q = Math.sqrt(s), wall = facing(fx, g);
    cloud(fx, g, 1, glint(ICE.ray), (i, T, p) => { p.y = 3 * s; p.w = p.h = (30 - T * 80) * q; p.r = 0.4; p.o = T < 0.12 ? 1 - T * 4 : 0; });
    cloud(fx, g, 2, burst(ICE.ray), (i, T, p) => { const k = (T - i * 0.06) / 0.42; if (k < 0 || k > 1) return; p.y = (3 + i * 1.5) * s; p.w = p.h = (17 + i * 5) * s * (0.7 + 0.5 * k); p.r = i * 1.1 + 0.3; p.f = 6 + k * 42; p.o = 1 - k * k * 0.6; });
    // frost runs out, then the ice comes up through it
    rime.frost(fx, wall, rime.feathers(8, 3, e * 0.1, e * 0.98, 0.02, 0.26, 7), 1.9);
    rime.spires(fx, wall, rime.ring(e >= 20 ? 11 : 7, e * 0.12, e * 0.75, 4 * s, 8.5 * s, 0.03, 0.2), { t1: 2.1, rise: 0.13 });
    fling(fx, wall, 22, 'shard', CHIPMAT, (i) => { const a = i * 2.399, v = rs(i, 7, 20) * q; return { x: Math.sin(a) * 1.5, y: 1.5 * s, z: Math.cos(a) * 1.5, vx: Math.sin(a) * v, vy: rs(i + 3, 10, 27) * q, vz: Math.cos(a) * v, d: rs(i + 5, 0, 0.12), s: rs(i + 7, 1.1, 2.9) * q, life: rs(i + 9, 1, 1.9) }; });
    cloud(fx, g, 34, glow(ICE.pale), (i, T, p) => {
      const t = T - rs(i + 1, 0, 0.08), life = rs(i + 4, 0.5, 1.25);
      if (t < 0 || t > life) return;
      arc(p, i * 2.399, rs(i, 8, 30) * s, rs(i + 2, 8, 30) * q, 1.5, 34, t); p.w = rs(i + 6, 0.6, 1.4) * q; p.o = 1 - t / life;
    });
    rime.gusts(fx, g, e * 1.1, 0.02, 1.2, 18, 2 * s, 5, 0.46);
    // (and the cold smokes off the ice as long as it stands)
    cloud(fx, g, 9, spray(ICE.pale), (i, T, p) => { const age = T - 0.5 - i * 0.12, a = i * 2.399, r = e * rs(i, 0.15, 0.7); if (age < 0) return; p.w = (4 + age * 3) * s; p.h = p.w * 0.4; p.x = Math.sin(a) * r + age * 1.5; p.z = Math.cos(a) * r; p.y = p.h * 0.35 + age * 0.8; p.r = rs(i, -0.2, 0.2); p.f = 8 + age * 18; p.o = Math.min(1, age * 3) * cl((2.7 - T) / 0.9) * 0.24; });
  },
  // The beast's own blast of cold: a front of it breaks outward over the street in straight-sided pieces, frost races after it
  // in feathers, ice comes up through that, and the snow goes out low, in gusts
  roar(fx, g, R, world) {
    at(fx, 0, () => world.bend?.(g.position, R, 0.014, 0.75));
    cloud(fx, g, 2, burst(ICE.ray), (i, T, p) => { const k = (T - i * 0.07) / 0.45; if (k < 0 || k > 1) return; [p.x, p.z] = beyond(g, 9); p.y = 6 + i * 4; p.w = p.h = (34 + i * 12) * (0.6 + 0.5 * k); p.r = i * 1.4; p.f = 7 + k * 38; p.o = 1 - k * k; });
    rime.cracks(fx, g, R, 15, 0, 0.36, 1.4);
    rime.frost(fx, g, rime.feathers(9, 7, 4, R, 0.03, 0.6, 3), 2.3);
    rime.spires(fx, g, rime.ring(16, R * 0.3, R * 0.95, 5.5, 12, 0.12, 0.55, 4), { t1: 2.4 });
    fling(fx, g, 26, 'shard', CHIPMAT, (i) => { const a = i * 2.399, r = R * rs(i + 2, 0.15, 0.75), v = rs(i, 12, 30); return { x: Math.sin(a) * r, y: 0.6, z: Math.cos(a) * r, vx: Math.sin(a) * v, vy: rs(i + 3, 14, 30), vz: Math.cos(a) * v, d: 0.05 + r / R * 0.5, s: rs(i + 5, 1.6, 4), life: rs(i + 7, 1.1, 1.9) }; });
    rime.flakes(fx, g, 12, R * 0.8, 0.12, 2.5, 22, R * 0.3);
    rime.gusts(fx, g, R, 0, 1.6, 60, 9, 8, 0.74);
    rime.squall(fx, g, R, 0, 1.1, 90, 24);
    // the breath it was let out with
    cloud(fx, g, 12, spray(ICE.snow, 0.35), (i, T, p) => { const age = T - 0.04 - (i % 4) * 0.07, a = i * 2.399, u = age / 1.2; if (age < 0 || u > 1) return; const r = 4 + 13 * (1 - Math.pow(1 - u, 2)); p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 25 + age * 5 + rs(i, -2, 3); p.w = 4 + age * 8; p.h = p.w * 0.6; p.r = rs(i, -0.5, 0.5); p.f = 6 + u * 44; p.o = Math.min(1, age * 9) * Math.pow(1 - u, 1.3) * 0.42; });
  },
  // the street cracks from under it, n jagged lines of cold light that run out ahead of the frost (not as far as it goes: long ones were lightning)
  cracks(fx, g, R, n, t0, rise, w) {
    const M = 24, lines = Array.from({ length: n }, (_, k) => {
      const a0 = (k + rs(k + 3, -0.3, 0.3)) / n * TAU, far = R * rs(k + 7, 0.3, 0.66), r0 = R * 0.05; let a = a0;
      return Array.from({ length: M }, (_, j) => { const r = r0 + (far - r0) * (j + (j % (M - 1) ? rs(k * 25 + j, -0.4, 0.4) : 0)) / (M - 1); if (j) a += rs(k * 27 + j + 5, -0.07, 0.07); return [Math.sin(a) * r, 0.5, Math.cos(a) * r]; });
    });
    ribbon(fx, g, lines, ICE.ray, w * 0.85, { t0, rise, hold: 0.3, fade: 0.7, energy: 1.1, scroll: 0.5, thin: 1 });
  },
  // It ploughs through: a bow wave of snow thrown out and back on both sides, ice torn up with it, feathers of frost and a hedge of
  // crystals left standing along its track
  charge(fx, g, L) {
    const run = dashTime(L), when = (z) => z / L * run;
    if (!isMobile) flash(fx, fx.world, g, 9, 0x9fd0ff, 110, 55, 0, 0.08, run, 0.6, L * 0.6);
    cloud(fx, g, 1, glint(ICE.ray), (i, T, p) => { p.y = 4; p.w = p.h = 26 - T * 60; p.r = 0.3; p.o = T < 0.11 ? 1 - T * 4 : 0; });
    cloud(fx, g, 3, burst(ICE.ray), (i, T, p) => { const z = i * L * 0.46, k = (T - when(z)) / 0.4; if (k < 0 || k > 1) return; p.y = 4; p.z = z; p.w = p.h = 17 * (0.7 + 0.5 * k); p.r = i * 1.3; p.f = 7 + k * 41; p.o = 1 - k * k * 0.6; });
    // (what it splits runs along the ground on both sides of it)
    const crack = Array.from({ length: 6 }, (_, k) => { const s = k % 2 ? 1 : -1, z0 = L * (0.02 + 0.13 * k); return Array.from({ length: 9 }, (_, j) => { const u = j / 8; return [s * (1.5 + u * rs(k + 3, 7, 13) + (j ? rs(k * 9 + j, -0.9, 0.9) : 0)), 0.45, z0 + u * rs(k + 9, 7, 15) + rs(k * 9 + j + 4, -0.8, 0.8)]; }); });
    ribbon(fx, g, crack, ICE.ray, 1.7, { rise: run * 1.1, hold: 0.35, fade: 0.6, op: 0.95, energy: 1, scroll: 0.4 });
    // (each clump leaps, curls over outward, falls and is gone: it hung there as a white wall)
    cloud(fx, g, 48, spray(ICE.snow, 0.32), (i, T, p) => {
      const c = i >> 2, side = c % 2 ? 1 : -1, z = (c + 0.5) / 12 * L, k = rs(i + 4, 0.65, 1.3), age = T - when(z) - (i & 3) * 0.035, life = 1.15 * k;
      if (age < 0 || age > life) return;
      const u = age / life; p.w = (3.5 + age * 7.5) * k; p.h = p.w * (0.85 - 0.3 * u);
      p.x = side * (3 + 17 * k * (1 - Math.exp(-age * 2.6))); p.z = z + rs(i, -1.5, 1.5) - age * 3; p.y = Math.max(p.h * 0.34, 1.5 + 20 * k * age - 17 * age * age);
      p.r = -side * age * 1.1 + rs(i + 6, -0.4, 0.4); p.f = Math.min(60, 5 + u * 48); p.o = Math.min(1, age * 14) * Math.pow(1 - u, 0.8) * 0.78;
    });
    cloud(fx, g, 56, glow(ICE.pale), (i, T, p) => {
      const z = rs(i + 3, 0, 1) * L, side = i % 2 ? 1 : -1, t = T - when(z) - rs(i + 8, 0, 0.1), life = rs(i + 5, 0.45, 1);
      if (t < 0 || t > life) return;
      p.x = side * (2.5 + rs(i, 10, 34) * t); p.z = z + rs(i + 2, 4, 26) * t; p.y = Math.max(0.3, 1 + rs(i + 7, 9, 27) * t - 19 * t * t); p.w = rs(i + 6, 0.6, 1.4); p.o = 1 - t / life;
    });
    fling(fx, g, 24, 'shard', CHIPMAT, (i) => { const z = rs(i + 2, 0, 1) * L, side = i % 2 ? 1 : -1; return { x: side * 3, y: 0.8, z, vx: side * rs(i, 8, 22), vy: rs(i + 3, 11, 25), vz: rs(i + 4, 2, 17), d: when(z) + 0.02, s: rs(i + 5, 1.2, 3.4), life: rs(i + 7, 1.1, 2) }; });
    rime.frost(fx, g, Array.from({ length: 26 }, (_, i) => { const side = i % 2 ? 1 : -1, z = (i >> 1) / 13 * L * 1.04; return { x: side * 1.2, z, a: side * rs(i, 0.7, 1.35), l: rs(i + 5, 8, 15), d: when(z) + 0.03 + rs(i + 6, 0, 0.06) }; }), 2.1);
    rime.spires(fx, g, Array.from({ length: 14 }, (_, i) => { const z = ((i >> 1) / 7) * L + 4, side = i % 2 ? 1 : -1, h = rs(i, 5, 11); return { x: side * rs(i + 1, 7, 13), z: z + rs(i + 6, -1.5, 1.5), a: side * PI / 2, tilt: rs(i, 0.05, 0.25), w: h * 0.42, h, d: when(z) + 0.05 }; }), { t1: 2.3, sink: 0.6 });
  },
  // the whiteout: snow driven sideways over the whole of it, in gusts one behind the other
  whiteout(fx, g, R, t0, t1, n, wx, wz) {
    const G = 6;
    cloud(fx, g, n, spray(ICE.snow, 0.3), (i, T, p) => {
      const q = i % G, age = T - t0, u = (age * 0.36 + (q + 0.5) / G + rs(i + 3, 0, 0.1)) % 1, lat = (((q * 0.618) % 1) * 1.7 - 0.85 + rs(i + 5, -0.24, 0.24)) * R, along = (u * 2 - 1) * R, k = rs(i + 7, 0, 1);
      if (age < 0) return;
      p.w = Math.min(19, rs(i + 8, 0.12, 0.2) * R); p.h = p.w * rs(i + 9, 0.3, 0.5); p.x = wx * along - wz * lat; p.z = wz * along + wx * lat; p.y = p.h * 0.36 + k * k * 15; p.r = rs(i + 10, -0.12, 0.12);
      p.f = (12 + T * 12 + i * 7) % 48; p.o = env(age, 0, 0.35, t1 - t0 - 0.9, t1 - t0) * Math.sin(u * PI) * (Math.hypot(along, lat) < R * 1.05 ? 0.82 : 0.3);
    });
    cloud(fx, g, Math.round(n * 2.6), glow(ICE.pale), (i, T, p) => {
      const age = T - t0, u = (age * rs(i + 2, 0.55, 0.95) + rs(i, 0, 1)) % 1, lat = rs(i + 4, -0.95, 0.95) * R, along = (u * 2 - 1) * R, h = rs(i + 6, 1, 38);
      if (age < 0) return;
      p.x = wx * along - wz * lat; p.z = wz * along + wx * lat; p.y = Math.max(0.4, h - u * 9 + Math.sin(u * 14 + i) * 1.4); p.w = rs(i + 8, 0.6, 1.3); p.o = env(age, 0, 0.2, t1 - t0 - 0.7, t1 - t0) * Math.min(1, Math.sin(u * PI) * 3) * 0.95;
    });
  },
  ult(fx, g, R, world) {
    const wa = 0.7, wx = Math.sin(wa), wz = Math.cos(wa);
    at(fx, 0.14, () => world.bend?.(g.position, R, 0.022, 0.95));
    // the cold is drawn in to it...
    cloud(fx, g, 44, glow(ICE.blue), (i, T, p) => { const u = (T - rs(i, 0, 0.1)) / 0.2; if (u < 0 || u > 1) return; const a = i * 2.399 + u * 1.2, r = 30 * (1 - u * u) + 3; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 3 + rs(i + 2, 0, 28) * (1 - 0.5 * u); p.w = rs(i + 3, 0.8, 1.6); p.o = Math.min(1, u * 5); });
    // ...and breaks out
    cloud(fx, g, 1, glint(ICE.ray), (i, T, p) => { const t = T - 0.14; if (t < 0 || t > 0.14) return; p.y = 14; p.w = p.h = 70 - t * 200; p.r = 0.3; p.o = 1 - t * 4; });
    cloud(fx, g, 3, burst(ICE.ray), (i, T, p) => { const k = (T - 0.14 - i * 0.07) / 0.52; if (k < 0 || k > 1) return; [p.x, p.z] = beyond(g, 10); p.y = 7 + i * 5; p.w = p.h = (52 + i * 14) * (0.6 + 0.55 * k); p.r = i * 1.2; p.f = 7 + k * 38; p.o = 1 - k * k; }); // (behind its body: across its back their last sparks hung like stickers)
    rime.cracks(fx, g, R, 20, 0.14, 0.6, 1.8);
    rime.frost(fx, g, rime.feathers(12, 8, R * 0.05, R, 0.16, 1.0, 11), 3.6);
    // three waves of glacier spires, each further out and taller
    rime.spires(fx, g, [...rime.ring(9, R * 0.2, R * 0.4, 9, 16, 0.22, 0.25, 1), ...rime.ring(11, R * 0.4, R * 0.7, 12, 21, 0.45, 0.35, 21), ...rime.ring(12, R * 0.7, R, 14, 26, 0.75, 0.4, 41)], { t1: 3.4, sink: 0.7, rise: 0.2 });
    // (ice bursts off each wave as it comes up; and at the end off the spires, as they go)
    fling(fx, g, 48, 'shard', CHIPMAT, (i) => { const a = i * 2.399, late = i >= 34, r = R * rs(i + 2, late ? 0.25 : 0.14, 0.9), v = rs(i, 8, 26); return { x: Math.sin(a) * r, y: late ? rs(i + 6, 5, 16) : 0.8, z: Math.cos(a) * r, vx: Math.sin(a) * v, vy: late ? rs(i + 3, 2, 10) : rs(i + 3, 18, 40), vz: Math.cos(a) * v, d: late ? 3.4 + rs(i + 4, 0, 0.35) : 0.2 + r / R * 0.9, s: rs(i + 5, 2, 5), life: rs(i + 7, 1, 2.1) }; });
    rime.flakes(fx, g, 15, R * 0.6, 0.5, 4.0, 34, R * 0.36, wx * 9, wz * 9);
    rime.gusts(fx, g, R, 0.14, 1.5, 42, 10, 8, 0.7);
    rime.whiteout(fx, g, R, 0.6, 4.5, 66, wx, wz);
  },
};

const PRISM = { violet: 0xbe62ff, pink: 0xff6ad5, cyan: 0x6ae8ff, white: 0xf6e2ff, deep: 0x7a2fd0, ray: 0xa03cff };
const RAINBOW = [PRISM.violet, PRISM.pink, PRISM.cyan, PRISM.white, 0xffd36a];
const AMETHYST = { tex: 'amethyst', gain: 1.35, tone: [1.14, 0.86, 1.2], color: 0x8a52d6, roughness: 0.14, metalness: 0.12, emissive: 0x8a34e0, emissiveIntensity: 0.22, heat: 0xb050ff, stands: true };
const CUTMAT = { tex: 'amethyst', bare: true, gain: 0.7, color: 0x8a52d6, roughness: 0.42, metalness: 0.1, emissive: 0x4a18b0, emissiveIntensity: 0.16, heat: 0xffffff }; // (its colours are in its shape: powerMatter.js)
const GLASSMAT = { tex: 'amethyst', gain: 1.5, tone: [1.08, 0.9, 1.15], color: 0x8a52d6, roughness: 0.1, metalness: 0.1, emissive: 0x7a2fd0, emissiveIntensity: 0.2, heat: 0xffffff };
const vesp = {
  life: { beam: 1.6, impact: 2.0, roar: 2.4, charge: 1.6, ult: 3.8 },
  // clumps of amethyst broken up through the street
  gems(fx, g, pts, t1, sink = 0.5) {
    breach(fx, g, pts, { foot: 0.7, per: pts.length > 20 ? 1 : 2 });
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
  // Cuts, crescents of hard light: q { x y z, r, yaw pitch roll spin, d: when, hold }. Each swings open in a tenth of a second, stands
  // in the air for a moment and breaks into slivers (`per` of them). One with a move(o, t) of its own flies instead; x y z are then
  // where it breaks. more: slivers of the power's own
  cuts(fx, g, list, per, more = [], fall = 22) {
    const bits = [...more];
    for (const [j, q] of list.entries()) for (let i = 0; i < per; i++) {
      const n = j * per + i, a = rs(n + 5, -1.1, 1.1), k = rs(n + 9, 0.6, 2.2), p = _w.set(Math.sin(a), 0, Math.cos(a) - 0.68).multiplyScalar(q.r).applyQuaternion(pose(_o, q.yaw, q.pitch, q.roll, q.spin));
      bits.push({ x: q.x + p.x, y: q.y + p.y, z: q.z + p.z, vx: p.x * k + (q.vx || 0), vy: p.y * k * 0.6 + rs(n + 11, 2, 11), vz: p.z * k + (q.vz || 0), d: q.d + q.hold + rs(n + 13, 0, 0.07), s: Math.min(3.2, q.r * rs(n + 15, 0.12, 0.3)), life: rs(n + 17, 0.45, 0.95) });
    }
    shards(fx, g, 'blade', list.length, CUTMAT, (i, T, o) => {
      const q = list[i], t = q ? T - q.d : -1;
      if (t < 0 || t > q.hold + 0.07) return;
      const k = 1 - Math.pow(1 - cl(t / 0.1), 3), s = q.r * (q.move ? 0.3 + 0.7 * sm(t / (q.grow || 0.12)) : 0.4 + 0.6 * k) * (1 - sm((t - q.hold) / 0.07));
      if (q.move) q.move(o, t);
      else { pose(o, q.yaw, q.pitch, q.roll, q.spin - (1 - k) * 1.7 * (q.way || 1) + t * 0.2); o.position.set(q.x, q.y, q.z); }
      o.scale.set(s * 1.18, s, s * 0.8);
    });
    fling(fx, g, bits.length, 'sliver', GLASSMAT, (i) => bits[i], { g: fall });
  },
  // Blades that whirl out from the middle, n of them together, to R in `dur`, each banked over, with two threads of light streaming
  // from its ends for a seventh of its way (left standing whole, those arcs were hoops of neon)
  whirl(fx, g, n, y, R, d, dur, turn, size, c, seed) {
    const way = Math.sign(turn), out = [], arms = [], paths = [], M = 15;
    for (let k = 0; k < n; k++) {
      const a0 = (k + rs(seed + k, -0.22, 0.22)) / n * TAU, end = R * rs(seed + k + 5, 0.78, 1), h = y * rs(seed + k + 9, 0.6, 1.35), bank = way * rs(seed + k + 13, 0.35, 0.95), r = size * rs(seed + k + 17, 0.8, 1.2), wind = turn * rs(seed + k + 21, 0.85, 1.15);
      const spot = (u, p) => { const f = 1 - Math.pow(1 - u, 1.7), a = a0 + wind * Math.pow(u, 0.8), q = 3 + (end - 3) * f; return p.set(Math.sin(a) * q, h + 2 * Math.sin(u * 5 + k), Math.cos(a) * q); };
      const move = (o, t) => { const u = cl(t / dur); spot(Math.max(0.02, u), _v); spot(Math.max(0, u - 0.02), _w); pose(o, Math.atan2(_v.x - _w.x, _v.z - _w.z), 0.12, bank, 0); o.position.copy(_v); };
      const e = spot(1, new THREE.Vector3()); spot(0.97, _v);
      const vx = (e.x - _v.x) / (0.03 * dur) * 0.4, vz = (e.z - _v.z) / (0.03 * dur) * 0.4;
      out.push({ x: e.x, y: e.y, z: e.z, r, yaw: Math.atan2(vx, vz), pitch: 0.12, roll: bank, spin: 0, d, hold: dur * rs(seed + k + 25, 0.94, 1.02), grow: dur * 0.45, move, vx, vz });
      for (const e of [-1, 1]) { arms.push(Array.from({ length: M }, (_, j) => { spot(0.35 + 0.14 * j / (M - 1), _v); return [_v.x, _v.y, _v.z]; })); paths.push({ spot, wide: e * r * 0.8, drop: e * r * 0.8 * Math.sin(bank), flat: Math.cos(bank) }); }
    }
    if (c == null) return out;
    const { position, tangent } = ribbon(fx, g, arms, c, size * 0.17, { t0: d, rise: 0.01, hold: dur, fade: 0.15, op: 0.72 }).geometry.attributes;
    fx.layers.push((T) => {
      const u1 = cl((T - d) / dur), t0 = cl((T - d) / dur - 0.14);
      if (T < d || t0 >= 1) return;
      for (let k = 0, v = 0; k < paths.length; k++) for (let j = 0, u0 = t0; j < M; j++, v += 2) {
        const { spot, wide, drop, flat } = paths[k];
        if (!j) { spot(u1, _v).add(g.position); u0 = u1 + (t0 - u1) * sm((_v.distanceTo(fxEye) - 16) / 16); } // (by the lens it is drawn in: a broad sheet of pink across the picture)
        const u = u0 + (u1 - u0) * j / (M - 1), grown = 0.3 + 0.7 * sm(u / 0.45);
        spot(u, _v); if (u > 0.99) { spot(u - 0.01, _w); _w.sub(_v).negate(); } else { spot(u + 0.01, _w); _w.sub(_v); }
        const l = Math.hypot(_w.x, _w.z) || 1; _v.x += _w.z / l * wide * flat * grown; _v.z -= _w.x / l * wide * flat * grown; _v.y += drop * grown; if (_v.y < 0.6) _v.y = 0.6;
        for (let e = v; e < v + 2; e++) { position.setXYZ(e, _v.x, _v.y, _v.z); tangent.setXYZ(e, _w.x, _w.y, _w.z); }
      }
      position.needsUpdate = tangent.needsUpdate = true;
    });
    return out;
  },
  // splinters of white light, split into its colours, shot out of a point (a star of them, hard as glass)
  star(fx, g, n, y, len, t0, dur) {
    shards(fx, g, 'prism', n, CUTMAT, (i, T, o) => {
      const t = T - t0 - rs(i + 3, 0, dur * 0.3), u = t / (dur * 0.7);
      if (u < 0 || u > 1) return;
      const l = len * rs(i, 0.5, 1.1), w = rs(i + 5, 0.6, 1.35) * len / 34, q = 1 - Math.pow(1 - u, 3);
      o.rotation.set(-rs(i + 7, 0.02, 1.15), i * 2.399, 0); o.position.set(0, 0, 1).applyEuler(o.rotation).multiplyScalar(l * (0.04 + 0.45 * q)); o.position.y += y; o.rotation.z = i;
      o.scale.set(w * (1 - u), w * (1 - u), l * (0.35 + 0.65 * Math.sin(Math.min(1, u * 1.4) * PI)));
    });
  },
  // The prism cutter: white light at the mouth, broken into five colours of splinters that spread as wide as it cuts, and scythe cuts
  // flung down it one behind the other. Where they went by, a cut hangs in the air. (Straight tubes of pink)
  beam(fx, g, L) {
    const V = Math.max(300, L / 0.42), lane = (k) => [Math.sin(k * 1.257 + 0.4) * 5.2, Math.cos(k * 1.257 + 0.4) * 4];
    ribbon(fx, g, Array.from({ length: 21 }, (_, j) => [Math.sin(j * 1.1) * 0.6, Math.cos(j * 0.8) * 0.6, j / 20 * L]), PRISM.ray, 8, { rise: 0.08, hold: 0.36, fade: 0.36, op: 0.8 });
    const arm = (k) => Array.from({ length: 17 }, (_, j) => { const u = j / 16, [x, y] = lane(k), m = j % 16 ? 0.4 : 0; return [x * u + rs(k * 17 + j, -m, m), y * u + rs(k * 17 + j + 7, -m, m), u * L]; });
    ribbon(fx, g, [arm(0), arm(2)], PRISM.pink, 2.6, { rise: 0.09, hold: 0.3, fade: 0.3, op: 0.95 });
    ribbon(fx, g, [arm(1), arm(3)], PRISM.cyan, 2.2, { rise: 0.1, hold: 0.28, fade: 0.28, op: 0.9 });
    const lanes = [0, 1, 2, 3, 4].map(lane);
    shards(fx, g, 'prism', 40, CUTMAT, (i, T, o) => {
      const z = ((T * V / L + rs(i + 3, 0, 1)) % 1) * L, left = T - z / V;
      if (left < 0 || left > 0.42) return;
      const u = z / L, [x, y] = lanes[i % 5], w = rs(i + 7, 0.55, 1.5) * sm(z / 8);
      o.position.set(x * u + rs(i + 4, -0.8, 0.8), y * u + rs(i + 5, -0.8, 0.8), z); o.rotation.set(-y / L, x / L, i + T * 9); o.scale.set(w, w, Math.max(0.5, Math.min(rs(i, 8, 22), L - z)));
    });
    cloud(fx, g, 2, glint(PRISM.ray), (i, T, p) => { const t = T - i * 0.06; if (t < 0 || t > 0.13) return; p.z = 2 + i * 7; p.w = p.h = (30 - i * 8) - t * 90; p.r = i * 0.6 + 0.2; p.o = 1 - t * 3; });
    cloud(fx, g, 2, burst(PRISM.violet), (i, T, p) => { const k = (T - i * 0.07) / 0.32; if (k < 0 || k > 1) return; p.z = 3 + i * 3; p.w = p.h = (16 - i * 4) * (0.75 + 0.5 * k); p.r = i * 1.3; p.f = 6 + k * 42; p.o = 1 - k * k * 0.6; });
    cloud(fx, g, 6, wisp(PRISM.ray), (i, T, p) => { const age = T - i * 0.03; if (age < 0) return; p.z = 3 + i * 2.2 + age * 8; p.x = Math.sin(i * 2.4) * 1.5; p.y = Math.cos(i * 2.4) * 1.5; p.w = p.h = 6 + i * 0.7 + age * 5; p.r = i * 1.1 - T * 3; p.f = (T * 40 + i * 9) % 63; p.o = env(T, 0, 0.06, 0.4, 0.62) * 0.8; });
    const cuts = [];
    for (let k = 0; k < 6; k++) { // (the ones that fly)
      const s = k % 2 ? 1 : -1, roll = s * rs(k + 3, 0.25, 1.2), d = 0.015 + k * 0.062;
      cuts.push({ x: 0, y: 0, z: L, r: rs(k + 5, 6.4, 8.4), yaw: 0, pitch: 0.45, roll, spin: 0, d, hold: Math.max(0.05, (L - 4) / V), move: (o, t) => { pose(o, 0, 0.45 + Math.sin(t * 9 + k) * 0.2, roll + s * t * 2.2, s * t * 1.5); o.position.set(0, 0, t * V + 2); } });
    }
    const Z = [6, 15, 0.2 * L + 8, 0.36 * L + 6, 0.54 * L, 0.74 * L, 0.92 * L];
    for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, z = Math.min(L - 1, Z[k]); cuts.push({ x: 0, y: 0, z, r: rs(k + 15, 4.6, 8), yaw: s * rs(k + 17, 0.2, 1.1), pitch: PI / 2 - rs(k + 23, -0.5, 0.9), roll: s * rs(k + 27, 0, 0.5), spin: rs(k + 19, 0, TAU), way: s, d: z / V + 0.02 + k * 0.012, hold: 0.42 + k * 0.045 }); }
    vesp.cuts(fx, g, cuts, 3, [], 26);
    vesp.glints(fx, g, 46, (i, T, p) => {
      const z = rs(i + 11, 0, 1) * L, age = T - z / V - rs(i, 0, 0.4), a = i * 2.4, v = rs(i + 2, 10, 36), life = rs(i + 4, 0.25, 0.6);
      if (age < 0 || age > life) return;
      p.x = Math.sin(a) * (1 + v * age); p.y = Math.cos(a) * (1 + v * age) - 14 * age * age; p.z = z + 30 * age; p.w = rs(i + 5, 0.6, 1.3); p.o = 1 - age / life;
    });
  },
  impact(fx, g, e) {
    const s = e / 16, q = Math.sqrt(s), wall = facing(fx, g);
    cloud(fx, g, 1, glint(PRISM.ray), (i, T, p) => { p.y = 4 * s; p.w = p.h = (32 - T * 90) * q; p.r = 0.5; p.o = T < 0.12 ? 1 - T * 4 : 0; });
    cloud(fx, g, 2, burst(PRISM.violet), (i, T, p) => { const k = (T - i * 0.07) / 0.4; if (k < 0 || k > 1) return; p.y = (4 + i) * s; p.w = p.h = (17 + i * 5) * s * (0.7 + 0.5 * k); p.r = i * 1.2; p.f = 6 + k * 42; p.o = 1 - k * k * 0.6; });
    vesp.gems(fx, wall, vesp.ring(e >= 20 ? 9 : 6, e * 0.12, e * 0.62, 4 * s, 9 * s, 0.05, 0.14), 1.7);
    // three cuts through it, one after another, crossing
    const cuts = [[-0.55, 0.9, 1], [0.5, -0.8, -1], [0, 2.6, 1]].map(([yaw, spin, way], k) => ({ x: 0, y: (7 + k) * s, z: 0, r: (10.5 - k) * s, yaw, pitch: PI / 2 - 0.15 * way, roll: 0, spin, way, d: k * 0.055, hold: 0.36 + k * 0.05 }));
    vesp.cuts(fx, g, cuts, 5, Array.from({ length: 15 }, (_, i) => { const a = i * 2.399, v = rs(i, 7, 21) * q; return { x: 0, y: 2 * s, z: 0, vx: Math.sin(a) * v, vy: rs(i + 3, 9, 25) * q, vz: Math.cos(a) * v, d: rs(i + 5, 0, 0.1), s: rs(i + 7, 1, 2.7) * q, life: rs(i + 9, 0.8, 1.6) }; }), 30);
    vesp.star(fx, g, 11, 2.5 * s, 19 * s, 0, 0.3);
    vesp.glints(fx, g, 36, (i, T, p) => {
      const life = rs(i + 4, 0.4, 1.1);
      if (T > life) return;
      arc(p, i * 2.399, rs(i, 9, 32) * s, rs(i + 2, 8, 28) * q, 2, 32, T); p.w = rs(i + 6, 0.6, 1.4) * q; p.o = 1 - T / life;
    });
    cloud(fx, g, 5, wisp(PRISM.ray), (i, T, p) => { const a = i * 2.399, u = T / 0.6; if (u > 1) return; p.x = Math.sin(a) * (2 + 7 * u) * s; p.z = Math.cos(a) * (2 + 7 * u) * s; p.y = (3 + 3 * u) * s; p.w = p.h = (7 + 6 * u) * s; p.r = i * 1.3 + T * 4; p.f = (T * 34 + i * 9) % 63; p.o = Math.min(1, T * 14) * (1 - u) * 0.75; });
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => world.bend?.(g.position, R, 0.015, 0.7));
    cloud(fx, g, 2, burst(PRISM.violet), (i, T, p) => { const k = (T - i * 0.05) / 0.36; if (k < 0 || k > 1) return; p.y = 5 + i * 6; p.w = p.h = (30 + i * 8) * (0.6 + 0.5 * k); p.r = i * 1.4; p.f = 7 + k * 41; p.o = 1 - k * k * 0.5; });
    // two flights of blades, the higher one against the lower; and four cuts round the body as they leave it
    const cuts = [...vesp.whirl(fx, g, 6, 6, R, 0.03, 1.05, 2.5, 10, PRISM.ray, 3), ...vesp.whirl(fx, g, 5, 13, R * 0.86, 0.14, 1.05, -2.9, 8.5, PRISM.pink, 33)];
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.6, s = k % 2 ? 1 : -1; cuts.push({ x: Math.sin(a) * 9, y: 12 + k * 3, z: Math.cos(a) * 9, r: 11 - k, yaw: a, pitch: PI / 2 - 0.25, roll: 0, spin: s * rs(k + 3, 0.6, 1.3), way: s, d: k * 0.05, hold: 0.34 }); }
    vesp.cuts(fx, g, cuts, 3, [], 24);
    vesp.gems(fx, g, vesp.ring(15, R * 0.3, R * 0.95, 6, 12, 0.08, 0.6), 2.0);
    vesp.star(fx, g, 14, 8, 28, 0, 0.36);
    vesp.storm(fx, g, R, 0, 1, 60, 17, 1.4);
    vesp.scour(fx, g, R, 0, 1.4, 52, 0.66);
  },
  // sparks of every colour of it, streaming out with the blades, over and over for dur
  storm(fx, g, R, t0, dur, n, h, swirl) {
    vesp.glints(fx, g, n, (i, T, p) => {
      const life = rs(i + 3, 0.45, 0.95), s = T - t0 - rs(i + 2, 0, life), lap = Math.floor(s / life), age = s - lap * life;
      if (s < 0 || s - age > dur) return;
      const u = age / life, j = i + lap * n, f = 1 - (1 - u) * (1 - u), a = j * 2.399 + (i % 2 ? 1 : -1) * u * swirl, r = R * (0.05 + rs(j, 0.35, 0.95) * f);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = Math.max(0.3, rs(j + 4, 1, h) - 5 * u * u); p.w = rs(i + 5, 0.6, 1.5); p.o = Math.min(1, u * 9) * (1 - u * u);
    });
  },
  // the street's dust, cut loose where the blades went over it and lit by them: in tongues, not a ring
  scour(fx, g, R, t0, dur, n, op) {
    cloud(fx, g, n, spray(0xd2bdec, 0.6), (i, T, p) => {
      const q = i % 7, age = T - t0 - rs(q, 0, 0.12) - rs(i + 1, 0, 0.12), u = age / dur;
      if (u < 0 || u > 1) return;
      const f = 1 - (1 - u) * (1 - u), a = (q + rs(q + 9, -0.3, 0.3)) / 7 * TAU + rs(i + 3, -0.3, 0.3) + f * 1.2, r = R * f * rs(i + 4, 0.65, 1.02);
      p.w = (0.08 + 0.12 * f) * R * rs(i + 5, 0.75, 1.25); p.h = p.w * rs(i + 6, 0.38, 0.6); p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = p.h * 0.35 + age * 2; p.r = rs(i + 7, -0.25, 0.25); p.f = Math.min(60, 6 + u * 46); p.o = Math.min(1, age * 9) * Math.pow(1 - u, 1.2) * op;
    });
  },
  // The scythe dash: a cut to one side and the other at every stride, each crossing the last, and the street slit open under them
  charge(fx, g, L) {
    const run = dashTime(L), when = (z) => z / L * run, cuts = [];
    if (!isMobile) flash(fx, fx.world, g, 10, PRISM.violet, 130, 60, 0, 0.08, run, 0.55, L * 0.6);
    for (let k = 0; k < 9; k++) {
      const s = k % 2 ? 1 : -1, z = L * (0.03 + 0.115 * k), low = k % 3 === 2;
      cuts.push({ x: s * rs(k, 0.5, 4), y: low ? 5 : rs(k + 3, 10, 17), z, r: rs(k + 5, 10, 14.5) * (low ? 1.05 : 1), yaw: s * rs(k + 7, 0.3, 0.85), pitch: low ? 0.35 : PI / 2 - rs(k + 9, 0.1, 0.5), roll: low ? s * 0.5 : 0, spin: s * rs(k + 11, 0.55, 1.35), way: s, d: when(z) + 0.02, hold: rs(k + 13, 0.3, 0.46) });
    }
    vesp.cuts(fx, g, cuts, 5, [], 26);
    // (what is left in the air behind it: rags of its light, torn off and blown back. They were rods)
    cloud(fx, g, 14, wisp(PRISM.ray), (i, T, p) => { const z = (i + 0.5) / 14 * L, s = i % 2 ? 1 : -1, age = T - when(z) - 0.02, u = age / rs(i + 3, 0.35, 0.6); if (u < 0 || u > 1) return; p.x = s * rs(i, 1, 6) * (1 + u * 0.6); p.y = 5 + (i % 4) * 5 + age * 5; p.z = z - age * 16; p.w = p.h = rs(i + 5, 8, 13) * (0.7 + 0.5 * u); p.r = i * 1.7 + s * age * 6; p.f = (T * 36 + i * 9) % 63; p.o = Math.min(1, age * 20) * (1 - u) * 0.85; });
    const slit = Array.from({ length: 6 }, (_, k) => { const s = k % 2 ? 1 : -1, z = L * (0.06 + 0.15 * k + rs(k + 9, -0.05, 0.05)), w = rs(k + 3, 5, 13), skew = rs(k + 5, 6, 26), bow = rs(k + 7, 3, 14); return Array.from({ length: 9 }, (_, j) => { const u = j / 8 - 0.5; return [s * u * 2 * w + rs(k + 13, -2, 2), 0.4, z + u * skew + (0.25 - u * u) * bow]; }); });
    ribbon(fx, g, slit, PRISM.violet, 1.9, { t0: run * 0.15, rise: run * 0.7, hold: 0.55, fade: 0.55, energy: 1, scroll: 0.3 });
    cloud(fx, g, 1, glint(PRISM.ray), (i, T, p) => { p.y = 9; p.z = 2; p.w = p.h = 30 - T * 90; p.r = 0.4; p.o = T < 0.12 ? 1 - T * 4 : 0; });
    cloud(fx, g, 4, burst(PRISM.violet), (i, T, p) => { const z = L * (0.1 + 0.28 * i), k = (T - when(z)) / 0.34; if (k < 0 || k > 1) return; p.y = 8 + (i % 2) * 5; p.x = i % 2 ? 4 : -4; p.z = z; p.w = p.h = 15 * (0.7 + 0.5 * k); p.r = i * 1.3; p.f = 7 + k * 41; p.o = 1 - k * k * 0.6; });
    vesp.glints(fx, g, 50, (i, T, p) => {
      const q = cuts[i % cuts.length], t = T - q.d - rs(i, 0, 0.12), life = rs(i + 4, 0.3, 0.8), a = i * 2.4, v = rs(i + 2, 12, 38);
      if (t < 0 || t > life) return;
      p.x = q.x + Math.sin(a) * (2 + v * t); p.y = Math.max(0.3, q.y + Math.cos(a) * (2 + v * t) - 15 * t * t); p.z = q.z + rs(i + 6, 4, 26) * t; p.w = rs(i + 5, 0.6, 1.4); p.o = 1 - t / life;
    });
    cloud(fx, g, 20, spray(0xdccdf2, 0.5), (i, T, p) => { const z = (i + 0.5) / 20 * L, side = i % 2 ? 1 : -1, age = T - when(z), k = rs(i, 0.7, 1.3), u = age / 1.1; if (u < 0 || u > 1) return; p.w = (3.5 + age * 6) * k; p.h = p.w * 0.6; p.x = side * (3 + 9 * k * (1 - Math.exp(-age * 3))); p.z = z; p.y = p.h * 0.36 + age * 2.5; p.r = rs(i + 3, -0.3, 0.3); p.f = 6 + u * 46; p.o = Math.min(1, age * 12) * (1 - u) * 0.5; });
  },
  // Blades: they are drawn in, leave it in three flights that turn against each other, and rain down as slivers
  ult(fx, g, R, world) {
    at(fx, 0.12, () => world.bend?.(g.position, R, 0.02, 0.9));
    cloud(fx, g, 12, wisp(PRISM.ray), (i, T, p) => { const a = i * 2.399 + T * 5, u = T / 1.1; if (u > 1) return; const r = 14 * Math.max(0, 1 - T * 5) + 5 + 13 * u; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = 4 + (i % 4) * 7 * (0.5 + u); p.w = p.h = 11 + 6 * u; p.r = i * 1.3 - T * 5; p.f = (T * 30 + i * 9) % 63; p.o = Math.min(1, T * 9) * (1 - u) * 0.7; });
    cloud(fx, g, 1, glint(PRISM.ray), (i, T, p) => { const t = T - 0.12; if (t < 0 || t > 0.14) return; p.y = 16; p.w = p.h = 72 - t * 210; p.r = 0.4; p.o = 1 - t * 4; });
    cloud(fx, g, 2, burst(PRISM.violet), (i, T, p) => { const k = (T - 0.12 - i * 0.07) / 0.45; if (k < 0 || k > 1) return; p.y = 7 + i * 5; p.w = p.h = (46 + i * 12) * (0.6 + 0.55 * k); p.r = i * 1.2; p.f = 7 + k * 42; p.o = 1 - k * k * 0.5; });
    vesp.star(fx, g, 17, 8, 27, 0.12, 0.45);
    const cuts = [...vesp.whirl(fx, g, 7, 7, R, 0.12, 1.7, 3.6, 14, PRISM.ray, 3), ...vesp.whirl(fx, g, 6, 17, R * 0.84, 0.32, 1.7, -4.2, 12, PRISM.pink, 33), ...vesp.whirl(fx, g, 6, 9, R * 0.95, 1.15, 1.35, 3.2, 12, null, 63)];
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + 0.3, s = k % 2 ? 1 : -1; cuts.push({ x: Math.sin(a) * 14, y: 8 + k * 4.4, z: Math.cos(a) * 14, r: 12 - k * 0.6, yaw: a, pitch: PI / 2 - 0.3, roll: 0, spin: s * rs(k + 3, 0.5, 1.3), way: s, d: 0.02 + k * 0.05, hold: 0.42 }); }
    // (and a last rain of them, out of the air over all of it)
    vesp.cuts(fx, g, cuts, 2, Array.from({ length: 46 }, (_, i) => { const a = i * 2.399, r = R * Math.sqrt(rs(i, 0.03, 0.95)); return { x: Math.sin(a) * r, y: rs(i + 3, 24, 40), z: Math.cos(a) * r, vx: rs(i + 4, -5, 5), vy: -8, vz: rs(i + 5, -5, 5), d: 1.5 + rs(i + 6, 0, 1), s: rs(i + 7, 1.6, 3.4), life: rs(i + 8, 1.4, 2) }; }), 26);
    vesp.gems(fx, g, vesp.ring(24, R * 0.2, R * 0.97, 9, 21, 0.25, 1.1), 3.1, 0.6);
    vesp.storm(fx, g, R, 0.12, 2, 100, 16, 2);
    vesp.scour(fx, g, R, 0.12, 1.9, 58, 0.62);
  },
};

// ---- What thornwake's and ferrumaw's moves share
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3(), _tq = new THREE.Quaternion(), _UP = new THREE.Vector3(0, 1, 0);
/** Which way is up across a beam, in its own frame: [x, y]. (Its frame is turned any way about its line: what fell, fell sideways.) */
function upIn(g) { _ta.copy(_UP).applyQuaternion(_tq.copy(g.quaternion).invert()); const l = Math.hypot(_ta.x, _ta.y) || 1; return [_ta.x / l, _ta.y / l]; }
/** Is it open water at (x, z) of a power's frame? */
function overSea(fx, g, x, z) {
  if (typeof fx.world?.isWater !== 'function') return false;
  _tc.set(x, 0, z).applyQuaternion(g.quaternion).add(g.position);
  return !!fx.world.isWater(_tc.x, _tc.z);
}
/** Thrown from (0, y0, 0) along yaw a, out at v and up at u: it comes to rest where it lands (arc() slid on over the ground).
 *  Returns how long ago that was (under 0: still in the air). */
function toss(P, a, v, u, y0, G, t, floor = 0.3) {
  const tl = (u + Math.sqrt(Math.max(0, u * u + 2 * G * (y0 - floor)))) / G, k = Math.min(t, tl);
  P.x = Math.sin(a) * v * k; P.z = Math.cos(a) * v * k; P.y = Math.max(floor, y0 + u * k - 0.5 * G * k * k);
  return t - tl;
}
/** A ribbon whose lines are worked out anew as it goes: where(s, u, T, v, i) puts point u (0..1, the i-th) of strand s into v.
 *  wide(T): its width, of its own; len: how long a strand is once it is out, where it starts as nothing. (A drawn line that only shimmers is a wire: current crawls.) */
function alive(fx, parent, strands, segs, color, width, o, where) {
  if (isMobile) segs = Math.ceil(segs / 2); // (and a phone moves them every other frame)
  let odd = false;
  const n = segs + 1, line = (s) => Array.from({ length: n }, (_, i) => { where(s, i / segs, 0, _ta, i); return [_ta.x, _ta.y, _ta.z]; });
  const m = ribbon(fx, parent, Array.from({ length: strands }, (_, s) => line(s)), color, width, o), P = m.geometry.attributes.position, Q = m.geometry.attributes.tangent, U = m.material.uniforms;
  // (what starts as nothing has its ends in one place, and is no ring for that: taken for one, it ended in a square-cut zigzag)
  if (o.len) { U.len.value = o.len; U.loop.value = 0; }
  const ring = U.loop.value > 0.5;
  fx.layers.push((T) => {
    if (U.opacity.value < 0.004 || (isMobile && (odd = !odd))) return;
    if (o.wide) U.width.value = width * o.wide(T);
    const p = P.array, q = Q.array;
    for (let s = 0; s < strands; s++) {
      const b = s * n * 6;
      for (let i = 0, j = b; i < n; i++, j += 6) { where(s, i / segs, T, _ta, i); p[j] = p[j + 3] = _ta.x; p[j + 1] = p[j + 4] = _ta.y; p[j + 2] = p[j + 5] = _ta.z; }
      for (let i = 0, j = b; i < n; i++, j += 6) {
        const c = b + 6 * (i ? i - 1 : ring ? segs - 1 : 0), d = b + 6 * (i < segs ? i + 1 : ring ? 1 : segs), x = p[d] - p[c], y = p[d + 1] - p[c + 1], z = p[d + 2] - p[c + 2], ok = Math.abs(x) + Math.abs(y) + Math.abs(z) > 1e-4;
        q[j] = q[j + 3] = x; q[j + 1] = q[j + 4] = ok ? y : 1; q[j + 2] = q[j + 5] = z;
      }
    }
    P.needsUpdate = Q.needsUpdate = true;
  });
  return m;
}

const WOOD = { leaf: 0x62c414, glow: 0xa6e81c, moss: 0x4c9a14, honey: 0xffb52a, spore: 0xd8f24a, pollen: 0xe2dc8c, soil: 0xb79a72 };
const ROOT = { tex: 'bark', gain: 2.3, color: 0x7a5a36, roughness: 0.95, metalness: 0, emissive: 0x4f8a1a, emissiveIntensity: 0.07, stands: true }; // (a little sap-light of its own: at dusk they were black on black)
const VEIN = { ...ROOT, heat: 0x86d81e }; // (the big roots that run along the ground: the sap shows in the furrow they broke)
const DART = { tex: 'bark', gain: 2.4, color: 0x8a7040, roughness: 0.8, metalness: 0, emissive: 0x587a14, emissiveIntensity: 0.05, heat: 0xa8e61a };
const LEAVES = { tex: 'bark', gain: 2.5, color: 0x6a9a2a, roughness: 0.7, metalness: 0, emissive: 0x2c4a08, emissiveIntensity: 0.3 };
const EARTH = { tex: 'bark', gain: 2.2, color: 0x6a5f52, roughness: 1, metalness: 0 };
const thorn = {
  life: { beam: 2.2, impact: 2.9, roar: 3.6, charge: 3.0, ult: 5.0 },
  // roots heaved up out of the ground, clawing outward (their thorns and leaves are on them)
  roots(fx, g, pts, t1, per = 2) {
    breach(fx, g, pts, { tint: 0xc9b797, per });
    shards(fx, g, 'root', pts.length, ROOT, (i, T, o) => {
      const q = pts[i];
      if (!q) return;
      const lash = T > q.d ? Math.exp(-(T - q.d) * 3.2) * Math.sin((T - q.d) * 13 + i) * 0.16 + Math.sin(T * 1.7 + i) * 0.025 : 0; // (it whips as it comes up, and never quite stands still)
      erupt(o, q.x, q.z, q.a + q.turn, q.lean + lash, q.h, q.h, T, q.d, 0.24, t1 + q.d * 0.4, 0.6);
    });
  },
  root: (x, z, a, h, d, i, lean = 0.04) => ({ x, z, a, w: h * 0.26, h, d, turn: rs(i + 4, -0.5, 0.5), lean: lean + rs(i + 8, -0.12, 0.12) }),
  // (sown evenly round and outward, each a little out of its place: by chance alone they stood in two clumps with a gap between)
  ring(n, r0, r1, h0, h1, d0, dPer, seed = 0) {
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.399 + rs(i + seed, -0.35, 0.35), r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * ((i + 0.5) / n)) * rs(i + seed + 7, 0.9, 1.06), h = rs(i + seed + 2, h0, h1);
      return thorn.root(Math.sin(a) * r, Math.cos(a) * r, a, h, d0 + (r / Math.max(1, r1)) * dPer, i + seed);
    });
  },
  // where the big roots run under the street, from its feet to the rim: the sap is seen in these, and the runners come up along them
  veins(fx, g, n, R, seed = 0) {
    return Array.from({ length: n }, (_, k) => {
      const pts = [], a0 = (k + rs(k + seed, -0.3, 0.3)) / n * TAU, end = R * rs(k + seed + 7, 0.8, 1);
      let turn = 0, wet = false;
      for (let j = 0; j <= 24; j++) {
        const u = j / 24, r = 3 + u * (end - 3);
        turn = turn * 0.76 + rs(k * 31 + j + seed * 3, -0.1, 0.1);
        const b = a0 + turn * Math.min(1, 14 / r + 0.45) + Math.sin(u * 4.2 + k * 2) * 0.2 * u, x = Math.sin(b) * r, z = Math.cos(b) * r;
        wet = wet || (j > 1 && overSea(fx, g, x, z)); // (where the ground ends it goes under)
        pts.push([x, wet ? -5 : 0.4, z]);
      }
      return pts;
    });
  },
  // the sap in them: it shoots out to the rim ahead of the roots, and stays alight in the cracks that branch off
  sap(fx, g, veins, w, t0, rise, hold, fade) {
    const shoots = [0, 1].flatMap((h) => veins.map((L, k) => {
      const j0 = (h ? 15 : 6) + (k * 5) % 7, [x0, y, z0] = L[j0], [px, , pz] = L[j0 - 2], step = Math.min(34, Math.hypot(x0, z0) * 0.75) / 24;
      let a = Math.atan2(x0 - px, z0 - pz) + ((k + h) % 2 ? 0.75 : -0.75), x = x0, z = z0;
      return L.map((_, i) => { if (i) { a += rs(i * 7 + k * 31 + h * 97, -0.42, 0.42); x += Math.sin(a) * step; z += Math.cos(a) * step; } return [x, y - 0.1, z]; });
    }));
    ribbon(fx, g, veins, WOOD.moss, w * 0.4, { t0, rise, hold: 0.2, fade: 0.7, op: 0.8, scroll: 0.8, energy: 1, thin: 1 });
    ribbon(fx, g, shoots, WOOD.leaf, w * 0.26, { t0: t0 + rise * 0.5, rise: rise * 1.2, hold: hold * 0.4, fade, op: 0.75, scroll: 0.3, energy: 1, thin: 1 });
    // (it runs like a lit fuse: a flight of sparks down each of them, spitting)
    const K = veins.length, fuse = cloud(fx, g, K * 7, glow(WOOD.glow), (i, T, p) => {
      const L = veins[i % K], x = (T - t0 - rs(i, 0, 0.14)) / rise * 24, j = Math.min(23, Math.floor(x)), f = x - j;
      if (x < 0) return;
      const s = Math.max(0, x - 24) / 24 * rise, a = L[j], b = L[j + 1]; // (s: how long since it came to the end)
      if (s > 0.35 || a[1] < 0) return;
      const k = Math.min(1, f); p.x = a[0] + (b[0] - a[0]) * k + rs(i + 5, -14, 14) * s; p.z = a[2] + (b[2] - a[2]) * k + rs(i + 6, -14, 14) * s; p.y = 0.7 + Math.abs(Math.sin(T * 40 + i * 2)) * rs(i + 3, 0.3, 2.6) + rs(i + 7, 8, 26) * s - 30 * s * s;
      p.w = rs(i + 8, 0.9, 2); p.o = cl(1 - s * 2.8);
    });
    for (let i = 0; i < fuse.n; i++) if (i % 3 === 0) fuse.tint(i, WOOD.honey);
  },
  // the big roots themselves: they surface along the veins, one length after the other as the front runs out, and go on writhing
  runners(fx, g, veins, segs, R, t0, run, t1) {
    thorn.snakes(fx, g, veins.flatMap((L, k) => Array.from({ length: segs }, (_, m) => {
      const a = L[Math.round((m + 0.05) / segs * 24)], b = L[Math.round((m + 1) / segs * 24)];
      if (a[1] < 0 || b[1] < 0) return null;
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      return { x: a[0], z: a[2], yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), s: Math.min(3.3, len / 9 * 1.12), d: t0 + Math.hypot(a[0], a[2]) / R * run + rs(k + m, 0, 0.05) };
    })), t1);
  },
  snakes(fx, g, list, t1) {
    shards(fx, g, 'runner', list.length, VEIN, (i, T, o) => {
      const q = list[i], age = q ? T - q.d : -1, end = q ? t1 + q.d * 0.4 : 0;
      if (age < 0 || T > end) return;
      const u = cl(age / 0.32), k = 1 - (1 - u) * (1 - u) * (1 - u), s = sm((T - end + 0.7) / 0.7), kick = Math.exp(-age * 4) * Math.sin(age * 15);
      // (its near end first, then the rest of it out of the ground after it)
      o.position.set(q.x, (-2.2 * (1 - k) + 0.3 * kick - 2.4 * s) * q.s, q.z);
      o.rotation.set(0.24 * (1 - k) - 0.05 * kick, q.yaw + 0.05 * Math.sin(T * 2.3 + i), 0.09 * Math.sin(T * 1.9 + i * 2) + 0.2 * kick);
      o.scale.setScalar(q.s);
    });
  },
  // the street over them: lumps of it heaved up on edge as the front goes under, and others thrown (pts: x, z, a, d, s)
  heave(fx, g, pts, t1) {
    for (const q of pts) q.sea = overSea(fx, g, q.x, q.z);
    shards(fx, g, 'clod', pts.length, EARTH, (i, T, o) => {
      const q = pts[i], age = q ? T - q.d : -1;
      if (age < 0 || q.sea) return;
      if (i % 5 < 2) {
        const u = cl(age / 0.2), k = 1 - (1 - u) * (1 - u), sink = sm((T - t1) / 0.7);
        o.position.set(q.x, q.s * (0.28 * k - 0.8 * sink) - 0.1, q.z);
        o.rotation.set(k * rs(i + 3, 0.15, 0.7) + Math.exp(-age * 4) * Math.sin(age * 16) * 0.2, q.a, rs(i + 13, -0.3, 0.3) * k);
        o.scale.set(q.s, q.s * 0.8, q.s);
      } else {
        const lain = toss(o.position, q.a + rs(i + 5, -1, 1), rs(i, 3, 12), rs(i + 9, 13, 30), 0.4, 38, age), t = lain > 0 ? age - lain : age;
        o.position.x += q.x; o.position.z += q.z;
        o.rotation.set(t * rs(i, 3, 8) + i, t * 4 + i * 2, t * rs(i + 5, -4, 4));
        o.scale.setScalar(q.s * rs(i + 7, 0.22, 0.6) * (1 - sm((T - t1) / 0.6)));
      }
    });
  },
  plates: (n, r0, r1, s0, s1, d0, dPer, seed = 0) => Array.from({ length: n }, (_, i) => { const a = i * 2.399 + rs(i + seed, -0.3, 0.3), r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * ((i + 0.5) / n)); return { x: Math.sin(a) * r, z: Math.cos(a) * r, a: a + rs(i + seed + 3, -0.6, 0.6), d: d0 + (r / r1) * dPer, s: rs(i + seed + 5, s0, s1) }; }),
  // leaves in the air: from(i, v) puts the i-th flurry's start into v and returns { t0, a, out, up }; blown out, then down swinging
  leaves(fx, g, n, size, from, floor = 0.25) {
    const Q = [], O = [];
    shards(fx, g, 'leaves', n, LEAVES, (i, T, o) => {
      if (!Q[i]) { Q[i] = from(i, _tb); O[i] = _tb.clone(); }
      const q = Q[i], age = T - q.t0;
      if (age < 0) return;
      const k = (1 - Math.exp(-2.4 * age)) / 2.4, fall = 3.6 * Math.max(0, age - (1 - Math.exp(-1.6 * age)) / 1.6), a = q.a + (q.spin || 0) * k, sw = Math.sin(age * 3.3 + i) * 1.3 * Math.min(1, age), y = O[i].y + q.up * k - fall;
      o.position.set(O[i].x + Math.sin(a) * q.out * k + Math.cos(a) * sw, Math.max(floor, y), O[i].z + Math.cos(a) * q.out * k - Math.sin(a) * sw);
      if (y < floor) o.rotation.set(0.2, i, 0.1); else o.rotation.set(age * rs(i, 2, 5) + i, age * rs(i + 3, -3, 3) + i * 2, Math.sin(age * 4 + i));
      o.scale.setScalar(size * rs(i + 6, 0.7, 1.35) * Math.min(1, age * 9) * (1 - sm((T - (fx.maxLife - 0.7)) / 0.6)));
    });
  },
  // spores: they curl up out of the cracks, wink, and hang
  spores(fx, g, n, R, t0, life, hMax, front = 0.3) {
    const c = cloud(fx, g, n, glow(WOOD.spore), (i, T, p) => {
      const r = R * Math.sqrt(rs(i + 1, 0.02, 1)), age = T - t0 - (r / R) * front - rs(i, 0, 0.5);
      if (age < 0) return;
      const b = i * 2.399, k = 1 - Math.exp(-age * 1.1), a = age * rs(i + 2, 1.5, 3.4) + i, d = rs(i + 5, 0.8, 2.8) * k;
      p.x = Math.sin(b) * r + Math.sin(a) * d; p.z = Math.cos(b) * r + Math.cos(a) * d; p.y = 0.5 + hMax * rs(i + 3, 0.2, 1) * k;
      p.w = rs(i + 7, 0.55, 1.25); p.o = env(age, 0, 0.12, life * 0.65, life) * (0.55 + 0.45 * Math.sin(T * rs(i + 8, 6, 12) + i));
    });
    for (let i = 0; i < c.n; i++) if (i % 3 === 0) c.tint(i, WOOD.honey); else if (i % 3 === 1) c.tint(i, WOOD.glow);
  },
  // drops of sap flung up where the ground splits
  drops(fx, g, n, R, t0, front, v, u) {
    const c = cloud(fx, g, n, glow(WOOD.glow), (i, T, p) => {
      const b = i * 2.399, r = R * Math.sqrt(rs(i + 21, 0.01, 1)), age = T - t0 - (r / R) * front - rs(i + 22, 0, 0.1);
      if (age < 0) return;
      const lain = toss(p, b + rs(i + 23, -1.2, 1.2), rs(i + 24, 0.2, 1) * v, rs(i + 25, 0.45, 1) * u, 0.5, 40, age);
      p.x += Math.sin(b) * r; p.z += Math.cos(b) * r;
      p.w = rs(i + 26, 0.6, 1.5); p.o = lain > 0 ? cl(1 - lain * 2.5) * 0.8 : 1;
    });
    for (let i = 0; i < c.n; i++) if (i % 4 === 0) c.tint(i, WOOD.honey);
  },
  // under its feet, as it lets go: a crack of light low down, and fountains of sap
  crack(fx, g, k) {
    cloud(fx, g, 1, burst(WOOD.leaf), (i, T, p) => { if (i) return; p.y = 3 * k; p.w = p.h = (30 + T * 40) * k; p.f = 16 + T * 90; p.o = cl(1.3 - T * 2.6); });
    // (sap bursts up out of the ground about it, sheets and drops)
    cloud(fx, g, 11, cut(0x76b02a), (i, T, p) => {
      const a = i * 2.399 + 0.5, r = (6 + 1.5 * i) * k, t = T - 0.02 - r * 0.009;
      if (t < 0 || t > 1.15) return;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = rs(i, 8, 14) * k; p.h = rs(i + 3, 5, 9) * k; p.y = p.h * 0.45; p.r = 0; p.f = Math.min(62, 12 + t * 44); p.o = Math.min(1, t * 20) * cl((1.15 - t) * 4) * 0.7; // (low and torn: they stood round him like plastic grass)
    });
  },
  // the dust that rolls ahead of them, low, out to the rim
  front(fx, g, n, R, run, k) {
    const wet = [], c = cloud(fx, g, n, dust(WOOD.soil), (i, T, p) => {
      const a = i * 2.399, t = T - rs(i + 1, 0, 0.16);
      if (t < 0) return;
      const r = R * rs(i, 0.72, 1) * (1 - Math.pow(1 - cl(t / (run * 1.7)), 2));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; if (!wet[i] && overSea(fx, g, p.x, p.z)) return; // (the street's dust stays on the street)
      p.h = (3.4 + t * 4.4) * k; p.w = p.h * rs(i + 3, 1.5, 2.2); p.y = p.h * 0.36;
      p.r = rs(i + 5, -0.2, 0.2); p.f = Math.min(62, 8 + t * 26); p.o = Math.min(1, t * 9) * cl(1 - t / 2.1) * 0.5;
    });
    for (let i = 0; i < c.n; i++) { const a = i * 2.399, r = R * rs(i, 0.72, 1) * 0.92; if (overSea(fx, g, Math.sin(a) * r, Math.cos(a) * r)) { wet[i] = 1; c.tint(i, 0xd8ecff, 1.7); } }
  },
  beam(fx, g, L) {
    // a swarm of thorns, three flights of twelve: each swings out wide of the line, round it, and comes in again on what was aimed at
    const [ux, uy] = upIn(g), N = 36, F = Math.max(0.15, Math.min(0.42, L / 480)), gap = 0.12, lift = 4 + Math.min(13, L * 0.07);
    const born = (i) => Math.floor(i / 12) * gap + rs(i + 200, 0, 0.07);
    const path = (i, u, v) => {
      const a = i * 2.399 + u * rs(i + 5, 0.8, 2.4) * (i % 2 ? 1 : -1), r = 0.8 * (1 - u) + Math.sin(PI * Math.pow(cl(u), 0.75)) * rs(i + 11, 3, 13) + u * rs(i + 17, 0.3, 3.2);
      const x = Math.sin(a) * r, y = Math.cos(a) * r * 0.8 + Math.sin(PI * u) * lift;
      return v.set(x * uy + y * ux, y * uy - x * ux, u * L);
    };
    shards(fx, g, 'dart', N, DART, (i, T, o) => {
      const u = (T - born(i)) / F;
      if (u <= 0 || u >= 1) return;
      path(i, u, o.position); path(i, u + 0.02, _tb).sub(o.position).normalize();
      o.quaternion.setFromUnitVectors(_UP, _tb); o.rotateY(T * 11 + i);
      o.scale.setScalar(rs(i + 30, 6.5, 10.5) * Math.min(1, 0.25 + u * 6));
    });
    // each trails its own streak of sap, and the way it went hangs in the air a while as a haze of pollen
    const long = Math.min(0.55, 30 / L), tail = (part) => (k, s, T, v) => { const u = (T - born(k)) / F; return path(k, cl(u - long * part) * (1 - s) + cl(u) * s, v); };
    alive(fx, g, N, 8, WOOD.leaf, 2.1, { rise: 0.01, hold: gap * 2 + 0.07 + F, fade: 0.16, scroll: 1.6, len: 26 }, tail(1));
    alive(fx, g, N, 6, WOOD.honey, 0.95, { rise: 0.01, hold: gap * 2 + 0.07 + F, fade: 0.12, scroll: 1.6, len: 15, energy: 1.3 }, tail(0.55));
    const M = 14;
    ribbon(fx, g, Array.from({ length: 14 }, (_, k) => Array.from({ length: M + 1 }, (_, j) => { path((k * 5) % N, j / M, _tb); return [_tb.x, _tb.y, _tb.z]; })), 0xb9dc7a, 3.2, { t0: 0.04, rise: F + 0.2, hold: 0.1, fade: 0.9, op: 0.34, energy: 0, scroll: 0.25 });
    // the mouth: a star, a crack, and the green breath they came out on
    cloud(fx, g, 1, glint(WOOD.glow), (i, T, p) => { if (i || T > 0.1) return; p.z = 2.5; p.w = p.h = 17 * (1 - T * 3); p.r = 0.4; p.o = 1; });
    cloud(fx, g, 3, burst(WOOD.leaf), (i, T, p) => { const t = T - i * gap; if (t < 0) return; p.z = 2 + i; p.w = p.h = 13 + t * 16; p.r = i * 2; p.f = Math.min(62, 16 + t * 117); p.o = cl(1.2 - t * 3); });
    cloud(fx, g, 9, wisp(WOOD.leaf), (i, T, p) => {
      const t = T - rs(i, 0, 0.3), a = i * 2.399;
      if (t < 0 || t > 0.45) return;
      const r = 1.2 + t * 9; p.x = Math.sin(a) * r; p.y = Math.cos(a) * r; p.z = 3 + t * rs(i + 4, 18, 46);
      p.w = p.h = 4 + t * 14; p.r = i * 2.4 + t * 5; p.f = (T * 40 + i * 9) % 63; p.o = env(t, 0, 0.05, 0.16, 0.45) * 0.85;
    });
    // where they go in
    cloud(fx, g, 3, glint(WOOD.honey), (i, T, p) => { const t = T - F - i * gap - 0.03; if (t < 0 || t > 0.09) return; p.x = rs(i, -2, 2); p.y = rs(i + 5, -2, 2); p.z = L - 1; p.w = p.h = 13 - i * 2; p.r = i; p.o = 1; });
    // drops off them, that keep some of their speed and fall
    const fly = Math.min(120, 0.22 * L / F), drip = cloud(fx, g, 64, glow(WOOD.glow), (i, T, p) => {
      const k = i % N, u = rs(i + 40, 0.03, 0.92), t = T - born(k) - u * F;
      if (t < 0 || t > 0.85) return;
      path(k, u, _tb); const a = i * 1.7, s = rs(i + 41, 1, 7) * t, d = 17 * t * t;
      p.x = _tb.x + Math.sin(a) * s - ux * d; p.y = _tb.y + Math.cos(a) * s - uy * d; p.z = _tb.z + fly * (1 - Math.exp(-t * 3)) / 3 * rs(i + 42, 0.4, 1);
      p.w = rs(i + 43, 0.6, 1.5); p.o = cl(1.3 - t * 1.5);
    });
    for (let i = 0; i < drip.n; i++) if (i % 3 === 0) drip.tint(i, WOOD.honey);
    // leaves torn off them, and pollen where they went through
    shards(fx, g, 'leaves', 26, LEAVES, (i, T, o) => {
      const k = (i * 5) % N, u = (i + 0.5) / 26 * 0.95, t = T - born(k) - u * F;
      if (t < 0) return;
      path(k, u, o.position); const s = (1 - Math.exp(-t * 2.6)) / 2.6, a = i * 2.4, d = 4.2 * Math.max(0, t - s) + Math.sin(t * 5 + i) * 0.5;
      o.position.x += Math.sin(a) * 7 * s - ux * d; o.position.y += Math.cos(a) * 7 * s - uy * d; o.position.z += fly * 0.7 * s;
      o.rotation.set(t * rs(i, 5, 12) + i, t * 6 + i, t * 3); o.scale.setScalar(rs(i + 3, 0.8, 1.6) * Math.min(1, t * 12) * (1 - sm((T - 1.5) / 0.6)));
    });
    cloud(fx, g, 16, spray(WOOD.pollen, 0.4), (i, T, p, n) => {
      const u = (i + rs(i, 0, 1)) / n * 0.9, t = T - u * F - rs(i + 1, 0, 0.25);
      if (t < 0) return;
      path(i * 2, u, _tb); p.x = _tb.x * 0.6 + ux * t * 1.5; p.y = _tb.y * 0.6 + uy * t * 1.5; p.z = _tb.z + 14 * (1 - Math.exp(-t * 3));
      p.w = 3 + t * 7; p.h = p.w * 0.7; p.r = i; p.f = Math.min(62, 6 + t * 30); p.o = Math.min(1, t * 9) * cl(1.1 - t) * 0.3;
    });
  },
  impact(fx, g, e) {
    const s = e / 16, q = Math.sqrt(s), up = g.position.y, wall = up > 3.5, floor = 0.3 - up; // (wall: it went into the side of a house: nothing grows out of the air under it)
    cloud(fx, g, 2, glint(WOOD.glow), (i, T, p) => { const t = T - i * 0.13; if (i > 1 || t < 0 || t > 0.09) return; p.x = i * 2.4 * s; p.y = (1.5 + i * 2.5) * s; p.w = p.h = (17 - i * 5) * q; p.r = 0.3 + i; p.o = 1; });
    // it goes in blow by blow, as thorn after thorn strikes
    const hit = (i) => i * 0.075 + rs(i + 3, 0, 0.03);
    cloud(fx, g, 6, burst(WOOD.leaf), (i, T, p) => {
      const t = T - hit(i), a = i * 2.399, r = i ? e * rs(i, 0.15, 0.5) : 0;
      if (t < 0 || t > 0.55) return;
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = (i ? rs(i + 5, 0.5, 4) : 2) * s; p.w = p.h = (i ? 8 : 17) * q * (1 + t * 0.6); p.r = i * 2; p.f = 16 + t * 90; p.o = cl(1.5 - t * 3);
    });
    // splinters: they go off fast and flat, and lie where they fall
    shards(fx, g, 'splitwood', 44, { ...ROOT, stands: false }, (i, T, o) => {
      const t = T - hit(i % 6), a = i * 2.399;
      if (t < 0) return;
      const lain = toss(o.position, a, rs(i, 5, 14) * q, rs(i + 9, 6, 26) * q, 1.5 * s, 38, t, floor); // (as far as the blow reaches)
      if (lain > 0) o.rotation.set(1.45, a, 0); else o.rotation.set(t * rs(i + 2, 8, 18) + i, a, t * 5);
      o.scale.setScalar((1.2 + 2.4 * Math.pow(rs(i + 6, 0, 1), 2)) * q * (1 - sm((T - 2.1) / 0.6)));
    });
    // sap out of the wounds
    const sap = cloud(fx, g, 40, glow(WOOD.glow), (i, T, p) => {
      const t = T - hit(i % 6);
      if (t < 0) return;
      const lain = toss(p, i * 2.399 + 0.5, rs(i, 5, 22) * q, rs(i + 7, 8, 27) * q, 1, 42, t, floor);
      p.w = rs(i + 3, 0.6, 1.6) * Math.min(1.5, q); p.o = lain > 0 ? cl(1 - lain * 2) : 1;
    });
    for (let i = 0; i < sap.n; i++) if (i % 3 === 0) sap.tint(i, WOOD.honey);
    // vines leap out of it every way and clutch
    shards(fx, g, 'bramble', 3, { ...ROOT, stands: false }, (i, T, o) => {
      const t = T - 0.05 - i * 0.1;
      if (t < 0) return;
      const k = 1 - Math.pow(1 - cl(t / 0.3), 3), a = i * 2.2 + 0.6, r = i ? e * 0.4 : 0, w = e * (i ? 0.42 : 0.78) * k * (1 + 0.05 * Math.sin(t * 13) * Math.exp(-t * 3)) * (1 - sm((T - 2.25) / 0.55));
      o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = i * 1.7 + (1 - k) * 1.2; o.rotation.z = wall ? 0.25 : 0; o.scale.set(w, w * (0.75 + 0.25 * k), w);
    });
    if (!wall) {
      thorn.roots(fx, g, thorn.ring(8, e * 0.2, e * 0.68, 5 * s, 10.5 * s, 0.1, 0.18), 2.1);
      thorn.heave(fx, g, thorn.plates(26, e * 0.12, e * 0.8, 1.8 * q, 3.8 * q, 0.04, 0.2), 2.0);
    }
    thorn.leaves(fx, g, 20, 1.15 * Math.min(1.4, q), (i, v) => { v.set(0, 1.5 * s, 0); return { t0: hit(i % 6), a: i * 2.399, out: rs(i, 12, 34) * q, up: rs(i + 4, 14, 40) * q }; }, floor);
    thorn.spores(fx, g, 34, e * 0.75, 0.15, 2.3, 13 * s, 0.1);
    const d = cloud(fx, g, 14, dust(WOOD.soil), (i, T, p) => {
      const a = i * 2.399, t = T - rs(i + 2, 0, 0.12);
      if (t < 0) return;
      const k = 1 - Math.exp(-t * 3.4), r = e * (0.12 + 0.75 * k) * rs(i, 0.5, 1);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.h = (3.5 + t * 4) * s; p.w = p.h * 1.5; p.y = p.h * 0.36 + (i % 3 === 0 ? 5 * k * s : t);
      p.r = rs(i + 6, -0.3, 0.3); p.f = Math.min(62, 6 + t * 34); p.o = Math.min(1, t * 14) * cl(1 - t / 1.5) * 0.4;
    });
    if (overSea(fx, g, 0, 0)) for (let i = 0; i < d.n; i++) d.tint(i, 0xd8ecff, 1.7);
    cloud(fx, g, 8, spray(WOOD.pollen, 0.4), (i, T, p) => {
      const a = i * 2.399 + 1, t = T - 0.1 - i * 0.05;
      if (t < 0) return;
      const r = e * 0.35 * (0.4 + t);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = (3 + t * 5) * s; p.w = (5 + t * 5) * s; p.h = p.w * 0.75; p.r = i; p.f = Math.min(62, 8 + t * 22); p.o = Math.min(1, t * 6) * cl(1 - t / 2.2) * 0.32;
    });
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), WOOD.leaf, R));
    const veins = thorn.veins(fx, g, 8, R, 3);
    thorn.sap(fx, g, veins, 2.6, 0, 0.42, 1.3, 0.9);
    thorn.runners(fx, g, veins, 3, R, 0.05, 0.5, 2.55);
    thorn.crack(fx, g, 1);
    thorn.roots(fx, g, thorn.ring(20, R * 0.3, R * 0.95, 8, 17, 0.1, 0.55, 3), 2.6);
    thorn.heave(fx, g, thorn.plates(80, R * 0.12, R * 0.97, 1.8, 4, 0.03, 0.55), 2.5);
    thorn.leaves(fx, g, 56, 1.25, (i, v) => { const a = i * 2.399, r = R * Math.sqrt((i + 1) / 57) * 0.95; v.set(Math.sin(a) * r, 0.6, Math.cos(a) * r); return { t0: 0.06 + (r / R) * 0.55, a: a + 0.9, out: rs(i, 6, 26), up: rs(i + 5, 26, 62), spin: 1.6 }; });
    thorn.drops(fx, g, 46, R, 0.04, 0.55, 9, 34);
    thorn.spores(fx, g, 60, R, 0.15, 2.7, 22, 0.55);
    thorn.front(fx, g, 26, R, 0.55, 1);
  },
  charge(fx, g, L) {
    // the ground breaks open behind it in a wave that climbs as it goes: roots down both sides, leaning after it
    const run = dashTime(L), when = (z) => cl(z / L) * run, pts = [];
    for (let i = 0; i < 16; i++) { const u = ((i >> 1) + rs(i, 0.1, 0.9)) / 8, side = i % 2 ? 1 : -1; pts.push(thorn.root(side * rs(i + 1, 6.5, 12.5), u * L + 2, side * rs(i + 2, 0.3, 1.1), rs(i, 6, 9) + u * 6, when(u * L) + 0.05, i, 0.12)); }
    thorn.roots(fx, g, pts, 2.2);
    const N = 24, trail = [-1, 0.15, 1].map((x, k) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N, X = x * 4.6 + Math.sin(u * 7 + k * 2) * 1.6 + rs(i + k * 40, -0.9, 0.9), Z = u * L * rs(k + 4, 0.92, 1.08); return [X, i && overSea(fx, g, X, Z) ? -5 : 0.4, Z]; }));
    ribbon(fx, g, trail, WOOD.leaf, 1.2, { rise: run, hold: 0.6, fade: 0.9, op: 0.85, scroll: 0.5, energy: 0.7 });
    thorn.snakes(fx, g, Array.from({ length: 6 }, (_, i) => { const side = i % 2 ? 1 : -1, z = (i >> 1) / 3 * L; return overSea(fx, g, side * 5, z) ? null : { x: side * rs(i, 3.5, 6), z, yaw: side * rs(i + 3, 0, 0.28), s: L / 3 / 9 * 1.3 + 0.35, d: when(z) + 0.03 }; }), 2.3);
    thorn.heave(fx, g, Array.from({ length: 40 }, (_, i) => { const u = (i + 0.5) / 40, side = i % 2 ? 1 : -1; return { x: side * rs(i, 2, 10), z: u * L, a: side * rs(i + 2, 0.6, 1.8), d: when(u * L), s: rs(i + 4, 1.8, 4) }; }), 2.1);
    // leaves torn off it, from its shoulders down
    thorn.leaves(fx, g, 34, 1.15, (i, v) => { const u = (i + 0.5) / 34; v.set(rs(i, -7, 7), rs(i + 3, 3, 24), u * L); return { t0: when(u * L), a: i % 2 ? 0.7 : -0.7, out: rs(i + 5, 8, 34), up: rs(i + 6, 0, 22) }; });
    const sap = cloud(fx, g, 48, glow(WOOD.glow), (i, T, p, n) => {
      const z = (i / n) * L, age = T - when(z);
      if (age < 0) return;
      const lain = toss(p, (i % 2 ? 1 : -1) * rs(i, 0.4, 1.6), rs(i + 1, 6, 20), rs(i + 2, 10, 28), 0.5, 42, age);
      p.x += rs(i + 3, -5, 5); p.z += z; p.w = rs(i + 6, 0.6, 1.5); p.o = lain > 0 ? cl(1 - lain * 2) : 1;
    });
    for (let i = 0; i < sap.n; i++) if (i % 3 === 0) sap.tint(i, WOOD.honey);
    const d = cloud(fx, g, 22, dust(WOOD.soil), (i, T, p, n) => {
      const z = (i / n) * L, age = T - when(z), side = i % 2 ? 1 : -1;
      if (age < 0) return;
      p.x = side * (3 + rs(i, 4, 11) * (1 - Math.exp(-age * 3))); p.z = z + rs(i + 2, -2, 2); p.h = 4 + age * 5; p.w = p.h * 1.5; p.y = p.h * 0.38 + age * 1.5; p.r = rs(i + 4, -0.3, 0.3); p.f = Math.min(62, 5 + age * 34); p.o = Math.min(1, age * 12) * cl(1 - age / 1.7) * 0.5;
    });
    for (let i = 0; i < d.n; i++) if (overSea(fx, g, (i % 2 ? 1 : -1) * 8, i / d.n * L)) d.tint(i, 0xd8ecff, 1.7);
  },
  ult(fx, g, R, world) {
    // a forest torn up out of the city, in three waves: the sap runs, the roots heave, and then it flowers
    at(fx, 0, () => world.spawnShockwave?.(g.position.clone(), WOOD.leaf, R));
    const veins = thorn.veins(fx, g, 10, R, 11);
    thorn.sap(fx, g, veins, 3.4, 0, 0.6, 2.3, 1.2);
    thorn.runners(fx, g, veins, 4, R, 0.08, 0.95, 3.7);
    thorn.crack(fx, g, 1.7);
    const big = [...thorn.ring(12, R * 0.2, R * 0.46, 14, 23, 0.12, 0.35, 1), ...thorn.ring(24, R * 0.46, R * 0.98, 17, 31, 0.5, 0.75, 31)];
    thorn.roots(fx, g, big, 3.6);
    thorn.heave(fx, g, thorn.plates(96, R * 0.1, R * 0.97, 2, 5, 0.04, 0.95), 3.5);
    // (nine of them flower: light climbs the root, and the bud at its tip breaks)
    // (of those that keep their full height: headroom)
    const tall = big.filter((q) => headroom(g.position.x + q.x, g.position.z + q.z, q.h) >= 1 && !overSea(fx, g, q.x, q.z)), from = tall.length ? tall : big, buds = Array.from({ length: 9 }, (_, k) => from[Math.floor((k + 0.5) / 9 * from.length)]), opens = (k) => 1.75 + k * 0.1;
    const climb = (q, u, turn, v) => {
      // (powerMatter.js, root(): the line its three arms are wound round)
      const t = 0.24 + 0.76 * u, y = -0.34 + 1.46 * (t < 0.72 ? t : t - Math.pow((t - 0.72) / 0.28, 2) * 0.12), b = Math.pow(cl((t - 0.2) / 0.8), 2.1), k = 0.16 * Math.pow(1 - u, 0.7), a = u * 11 + turn;
      const x = 0.045 * Math.sin(t * 7) + Math.sin(a) * k, w = 0.62 * b - 0.05 * Math.sin(t * 5) + Math.cos(a) * k + y * Math.sin(q.lean), yaw = q.a + q.turn;
      return v.set(q.x + (Math.sin(yaw) * w + Math.cos(yaw) * x) * q.h, y * q.h, q.z + (Math.cos(yaw) * w - Math.sin(yaw) * x) * q.h);
    };
    ribbon(fx, g, buds.map((q, k) => Array.from({ length: 31 }, (_, i) => { climb(q, i / 30, k, _tb); return [_tb.x, _tb.y, _tb.z]; })), WOOD.honey, 0.6, { t0: 1.3, rise: 0.5, hold: 0.8, fade: 0.9, scroll: 1.2, energy: 1.2 });
    const tips = buds.map((q) => climb(q, 1, 0, new THREE.Vector3()));
    cloud(fx, g, 9, glint(WOOD.honey), (i, T, p) => { const t = T - opens(i); if (t < 0 || t > 0.11) return; p.x = tips[i].x; p.y = tips[i].y; p.z = tips[i].z; p.w = p.h = 19; p.r = i; p.o = 1; });
    cloud(fx, g, 9, burst(WOOD.honey), (i, T, p) => { const t = T - opens(i); if (t < 0 || t > 0.6) return; p.x = tips[i].x; p.y = tips[i].y; p.z = tips[i].z; p.w = p.h = 11 + t * 12; p.r = i * 2; p.f = 16 + t * 81; p.o = cl(1.4 - t * 2.4); });
    const seed = cloud(fx, g, 90, glow(WOOD.spore), (i, T, p) => {
      const k = i % 9, t = T - opens(k) - rs(i, 0, 0.12), a = i * 2.399;
      if (t < 0) return;
      const d = rs(i + 2, 9, 34) * (1 - Math.exp(-t * 2.2)) / 2.2;
      p.x = tips[k].x + Math.sin(a) * d + Math.sin(t * 2 + i) * t * 0.5; p.z = tips[k].z + Math.cos(a) * d; p.y = Math.max(0.4, tips[k].y + rs(i + 3, -6, 20) * (1 - Math.exp(-t * 2.2)) / 2.2 - 2.2 * t * t);
      p.w = rs(i + 5, 0.8, 1.9); p.o = cl(1.6 - t * 0.62) * (0.7 + 0.3 * Math.sin(T * 9 + i));
    });
    for (let i = 0; i < seed.n; i++) if (i % 2) seed.tint(i, WOOD.honey);
    thorn.leaves(fx, g, 96, 1.5, (i, v) => {
      if (i % 3 === 0) { const k = (i / 3) % 9; v.copy(tips[k]); return { t0: opens(k), a: i * 2.399, out: rs(i, 14, 44), up: rs(i + 5, 4, 34) }; }
      const a = i * 2.399, r = R * Math.sqrt((i + 1) / 97) * 0.95;
      v.set(Math.sin(a) * r, 0.6, Math.cos(a) * r); return { t0: 0.08 + (r / R) * 0.95, a: a + 0.9, out: rs(i, 8, 34), up: rs(i + 5, 36, 92), spin: 1.4 };
    });
    thorn.drops(fx, g, 60, R, 0.05, 0.95, 11, 42);
    thorn.spores(fx, g, 70, R, 0.3, 3.4, 34, 0.9);
    thorn.front(fx, g, 34, R, 0.95, 1.5);
    cloud(fx, g, 16, spray(WOOD.pollen, 0.45), (i, T, p) => {
      const q = tips[i % 9], t = T - opens(i % 9) - rs(i, 0, 0.3), a = i * 2.399;
      if (t < 0) return;
      p.x = q.x + Math.sin(a) * (2 + t * 5); p.z = q.z + Math.cos(a) * (2 + t * 5); p.y = Math.max(3, q.y - 1 - t * 3.4); p.w = 7 + t * 5; p.h = p.w * 0.6; p.r = i; p.f = Math.min(62, 8 + t * 15); p.o = Math.min(1, t * 5) * cl(1 - t / 2.8) * 0.34;
    });
  },
};

const IRON = { pink: 0xff3f7c, hot: 0xffa232, copper: 0xff7a20, spark: 0xffb24a, arc: 0xff6aa8, white: 0xffe0b0 };
const SCRAP = { tex: 'iron', bare: true, gain: 1.2, color: 0xa39c94, roughness: 0.46, metalness: 0.5, emissive: 0x4a0c1c, emissiveIntensity: 0.03, heat: 0xff7a2a };
/** n pieces of torn steel, posed by fn as one lot: fn(i, T, o). Plates with their edges still glowing, girders, wads of wreckage, and
 *  (cars) what stood parked in the street. */
function scrap(fx, g, n, fn, cars = false) {
  const kinds = isMobile ? [['plate', 1.35], ['girder', 1.7]] : [['plate', 1.35], ['girder', 1.9], ['wad', 0.75], ...(cars ? [['hulk', 0]] : [])];
  // (a car is a car's size, whatever it is posed at)
  kinds.forEach(([shape, size], k) => shards(fx, g, shape, Math.ceil(n / kinds.length), SCRAP, (i, T, o) => { fn(i * kinds.length + k, T, o); if (size) o.scale.multiplyScalar(size); else o.scale.setScalar(Math.min(1.6, o.scale.x) * 1.7); })); // (half as big again as those in the street, to be seen: at three times they were toys)
}
/** Direction a, turned about if it points at the lens: a bolt that came down between that and him laid a fog of its light over him. */
const aside = (g, a) => (Math.cos(a - Math.atan2(fxEye.x - g.position.x, fxEye.z - g.position.z)) > 0.6 ? a + PI : a);
/** A jump in the current: another one fifteen times a second for strand s at its i-th point. */
const kink = (s, i, T) => rs((((T * 15) | 0) * 37 + s * 101 + i * 7) & 1023, -1, 1);
/** ...and one that is bent as a whole, every fourth point, with the small ones on it: a thread of current is crooked at every size. */
const crook = (s, i, T) => { const q = i >> 2, f = (i & 3) / 4; return kink(s + 13, q, T) * (1 - f) + kink(s + 13, q + 1, T) * f + kink(s, i, T) * 0.28; };
const ferr = {
  life: { beam: 1.8, impact: 2.4, roar: 2.9, charge: 2.2, ult: 4.8 },
  sparks(fx, g, n, s, t0 = 0, floor = 0.3) {
    const c = cloud(fx, g, n, glow(IRON.spark), (i, T, p) => {
      const age = T - t0 - (i % 3) * 0.02;
      if (age < 0) return;
      const lain = toss(p, i * 2.399, rs(i, 5, 26) * s, rs(i + 3, 5, 26) * Math.sqrt(s), 2, 44, age, floor);
      p.w = rs(i + 6, 0.55, 1.6) * Math.min(1.6, Math.sqrt(s)); p.o = lain > 0 ? cl(1 - lain * 4) * 0.8 : cl(1.6 - age / rs(i, 0.5, 1.1));
    });
    for (let i = 0; i < c.n; i++) if (i % 4 === 0) c.tint(i, IRON.pink); else if (i % 4 === 1) c.tint(i, IRON.white);
  },
  // the field: a magnet's, drawn in what it holds: iron filings, end to end, that stream along its lines, with thin current jumping down
  // them. It bulges out of the body as nested ovals, from the crown out, round and in again at the feet (what is wider than it is high goes
  // into the street), crawls, breathes, and is flung wide as it lets go.
  // (Loops from the chest down to ground all round it had stood there like the legs of a crab; in light alone they were bent neon tubing)
  field(fx, g, n, R, t0, hold, { y0 = 15, w = 1 } = {}) {
    // (none of them toward the lens, wherever that goes: it stood inside the field, behind bands of pink as wide as a street)
    const end = t0 + 0.2 + hold, seen = () => Math.atan2(fxEye.x - g.position.x, fxEye.z - g.position.z), gap = fxStar.w > 0 ? 0.72 : 0;
    let cam = seen(), at0 = 0;
    const where = (m0, jag) => {
      let sT = -1, sS = -1, k = 0, m = 0, L = 0, wild = 1, yaw = 0; // (what is the same all along a line)
      return (s, u, T, v, i) => {
        if (T !== sT || s !== sS) {
          if (T > at0) { const d = seen() - cam; cam += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp((at0 - T) * 7)); at0 = T; }
          sT = T; sS = s; k = s % n; m = m0 + Math.floor(s / n);
          // (its own size, swelling; a shudder now and then; and out it goes)
          L = R * (rs(k + 60, 0.8, 1) - (k % 3) * 0.24) * (1 - Math.exp(-Math.max(0, T - t0) * 11)) * (1 + 0.06 * Math.sin(T * 9 + k * 2)) * (1 + 1.1 * Math.max(0, T - end));
          wild = 1 + 1.2 * Math.pow(Math.max(0, Math.sin(T * 5 + k * 1.7)), 12); yaw = cam + gap + (k + 0.5 + rs(k + 80, -0.25, 0.25)) / n * (TAU - 2 * gap) + Math.sin(T * 1.7 + k) * 0.12;
        }
        const q = 0.2 + u * (PI - 0.4), S = Math.sin(q), h = Math.sin(PI * u), c = u * (13 + 6 * m) - T * 7 + m * 2.09 + k, o = (0.35 + 1.7 * h) * w, a = yaw + Math.sin(u * 5 + T * 3 + k) * 0.06, sa = Math.sin(a), ca = Math.cos(a);
        const side = Math.sin(c) * o + (Math.sin(u * 33 - T * 19 + s) * 0.35 + crook(s, i, T) * jag) * wild * h, out = 1.5 + L * S * S * S + (Math.cos(c) * o + crook(s + 40, i, T) * jag * wild) * h;
        v.set(sa * out + ca * side, y0 + L * S * S * Math.cos(q) * 1.05, ca * out - sa * side);
      };
    };
    const o = { t0, rise: 0.12, hold: hold + 0.08, fade: 0.35, scroll: 2.4, len: R * 2.2 };
    // (thin, and gone again: the iron is what shows the line. In two ribbons, or they are too long for Kaiju Cam's tape; the ultimate, that has its draws to count, takes fewer points)
    const thread = (T) => 0.7 + 0.6 * Math.pow(Math.abs(Math.sin(T * 23)), 3);
    if (n > 9) alive(fx, g, n * 2, 44, IRON.pink, 0.36 * w, { ...o, energy: 1.2, dash: 1, wide: thread }, where(0, 1.7));
    else for (const m of [0, 1]) alive(fx, g, n, 72, IRON.pink, 0.36 * w, { ...o, energy: 1.2, dash: 1, scroll: 2.4 + m * 0.7, wide: thread }, where(m, 1.2));
    const lay = where(2, 0), per = isMobile ? 22 : 44;
    shards(fx, g, 'filing', n * per, { ...SCRAP, air: true, heat: null, emissive: 0xa02848, emissiveIntensity: 0.1 }, (i, T, o, m) => {
      const on = env(T, t0 + 0.02, t0 + 0.16, end + 0.1, end + 0.42), s = i % n, x = (((i / n) | 0) + rs(i, -0.35, 0.35)) / (m / n) + T * 0.34, u = x - Math.floor(x), foot = Math.min(1, u * 7, (1 - u) * 7);
      if (!(on > 0)) return;
      lay(s, u, T, _tb, 0); lay(s, Math.min(1, u + 0.02), T, _tc, 0); _tc.sub(_tb);
      // (one that is hidden stays where it went under: put away at his feet, a replay, which draws the way between two places, slid it there along the street)
      o.position.copy(_tb);
      if (!(on * foot > 0.02) || _tb.y < -3) return;
      const a = i * 2.399 + T * 3, off = rs(i + 5, 0.1, 0.8) * w, len = rs(i + 7, 1.8, 4.6) * w * on * foot;
      o.position.set(_tb.x + Math.sin(a) * off, _tb.y + Math.cos(a * 1.3) * off, _tb.z + Math.cos(a) * off);
      o.rotation.set(-Math.atan2(_tc.y, Math.hypot(_tc.x, _tc.z)) + rs(i + 9, -0.16, 0.16), Math.atan2(_tc.x, _tc.z) + rs(i + 11, -0.16, 0.16), a); o.scale.set(len * 0.44, len * 0.44, len);
    });
    // (sparks run down the lines, the way iron would)
    const line = where(1, 0), c = cloud(fx, g, n * 7, glow(IRON.spark), (i, T, p) => {
      const on = env(T, t0 + 0.12, t0 + 0.2, end, end + 0.2), x = T * rs(i, 0.9, 1.7) + rs(i + 9, 0, 1), u = x - Math.floor(x);
      if (!on) return;
      line(i % n, u, T, _tb, 0);
      if (_tb.y < 0.3) return;
      p.x = _tb.x; p.y = _tb.y; p.z = _tb.z; p.w = rs(i + 3, 0.7, 1.7); p.o = on * Math.min(1, u * 8, (1 - u) * 8);
    });
    for (let i = 0; i < c.n; i++) if (i % 3 === 0) c.tint(i, IRON.white);
  },
  // iron filings that stand up out of the street round it, combed along the field, shivering, and drop when it lets go
  filings(fx, g, n, r0, r1, h, t0, front, t1) {
    const pts = Array.from({ length: n }, (_, i) => { const a = i * 2.399 + rs(i, -0.3, 0.3), r = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * ((i + 0.5) / n)), x = Math.sin(a) * r, z = Math.cos(a) * r; return { x, z, a, h: h * rs(i + 5, 0.5, 1.1), d: t0 + r / r1 * front, sea: overSea(fx, g, x, z) }; });
    shards(fx, g, 'filings', n, { ...SCRAP, stands: true, emissive: 0x9a2450, emissiveIntensity: 0.16 }, (i, T, o) => {
      const q = pts[i];
      if (!q || q.sea) return;
      erupt(o, q.x, q.z, q.a, 0.28 + 0.05 * Math.sin(T * 29 + i), q.h * 1.5, q.h * (1 + 0.07 * Math.sin(T * 37 + i * 2)), T, q.d, 0.13, t1 + rs(i, 0, 0.12), 0.16);
    });
  },
  // embers that come off the pieces as they fly: pos(i, T, v) is where the i-th piece is
  embers(fx, g, n, K, pos, T0, T1, size = 1) {
    const c = cloud(fx, g, n, glow(IRON.spark), (i, T, p) => {
      const k = i % K, per = rs(i + 11, 0.22, 0.42), x = T / per + rs(i, 0, 1), t = (x - Math.floor(x)) * per, on = env(T, T0, T0 + 0.08, T1, T1 + 0.25);
      if (!on) return;
      pos(k, Math.max(0, T - t), _tb);
      const a = i * 2.399;
      p.x = _tb.x + Math.sin(a) * rs(i + 2, 2, 9) * t; p.z = _tb.z + Math.cos(a) * rs(i + 2, 2, 9) * t; p.y = _tb.y + rs(i + 4, -2, 6) * t - 20 * t * t; p.w = rs(i + 5, 0.55, 1.3) * size; p.o = on * cl(1.25 - t / per);
    });
    for (let i = 0; i < c.n; i++) if (i % 3 === 0) c.tint(i, IRON.pink);
  },
  // two pieces driven into each other: a star and a spray where they meet (hits: { t, x, y, z })
  clash(fx, g, hits, size) {
    cloud(fx, g, hits.length, glint(IRON.white), (i, T, p) => { const h = hits[i], t = h ? T - h.t : -1; if (t < 0 || t > 0.09) return; p.x = h.x; p.y = h.y; p.z = h.z; p.w = p.h = size * rs(i, 0.7, 1.2); p.r = i; p.o = 1; });
    cloud(fx, g, hits.length * 7, glow(IRON.spark), (i, T, p) => {
      const h = hits[i % hits.length], t = T - h.t, a = i * 2.399;
      if (t < 0 || t > 0.7) return;
      const v = rs(i, 10, 32);
      p.x = h.x + Math.sin(a) * v * t; p.z = h.z + Math.cos(a) * v * t; p.y = h.y + rs(i + 2, -10, 22) * t - 22 * t * t; p.w = rs(i + 3, 0.6, 1.5); p.o = cl(1.4 - t * 2);
    });
  },
  // the dust of the street drawn in toward it, low, and let go again
  drag(fx, g, n, R, gather, k) {
    const c = cloud(fx, g, n, dust(0xb9aeb0), (i, T, p) => {
      const a = i * 2.399 + T * 0.5, r = R * rs(i, 0.35, 1) * (1 - 0.5 * sm(T / gather));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.h = (3 + Math.min(1, T) * 2.4) * k; p.w = p.h * 2; p.y = p.h * 0.35;
      p.r = rs(i + 5, -0.15, 0.15); p.f = 10 + ((T * 16 + i * 3) % 34); p.o = env(T, 0, 0.12, gather + 0.3, gather + 1.1) * 0.42;
    });
    for (let i = 0; i < c.n; i++) { const a = i * 2.399, r = R * rs(i, 0.35, 1) * 0.7; if (overSea(fx, g, Math.sin(a) * r, Math.cos(a) * r)) c.tint(i, 0xd8ecff, 1.7); }
  },
  // current licking over its hide while it holds them (small, close, never the whole of it at once)
  aura(fx, g, n, t1) {
    cloud(fx, g, n, wisp(IRON.pink), (i, T, p) => {
      const x = T * 1.9 + i * 0.37, q = Math.floor(x), f = x - q, a = rs(i * 5 + q * 3, 0, TAU), y = i % 2 ? rs(i * 7 + q * 5, 13, 18) : rs(i * 7 + q * 5, 3, 21); // (half of it where the lines come out of him)
      p.x = Math.sin(a) * 7.5; p.z = Math.cos(a) * 7.5; p.y = y + f * 4; p.w = p.h = rs(i + q, 4, 7.5); p.r = i * 2 + T * 5; p.f = (T * 38 + i * 9) % 63; p.o = env(T, 0, 0.08, t1, t1 + 0.25) * Math.sin(f * PI) * 0.55;
    });
  },
  beam(fx, g, L, world, origin, dir) {
    const [ux, uy] = upIn(g), run = 0.13, bolt = (z) => 0.01 + z / L * run;
    // rings of current stand open down the line of the barrel, and snap shut on the slug one after the other as it goes through
    const NR = 10, zOf = (k) => Math.pow((k + 0.5) / NR, 1.2) * L * 0.95;
    const ring = (odd) => (s, u, T, v, i) => {
      const k = s * 2 + odd, z = zOf(k), d = T - bolt(z) - 0.03, a = u * TAU, j = u < 1 ? i : 0;
      const r = (d < 0 ? 1.7 + 10.3 * Math.pow(cl(-d / 0.12), 0.8) : 1.7 + 4.6 * (1 - Math.exp(-d * 6))) * (1 + 0.09 * Math.sin(a * 3 + k + T * 14) + 0.05 * Math.sin(a * 7 - T * 31 + k) + 0.022 * kink(k, j, T));
      v.set(Math.sin(a) * r, Math.cos(a) * r, z + Math.sin(a + k * 1.7) * r * 0.2 + kink(k + 30, j, T) * 0.15);
    };
    for (let odd = 0; odd < 2; odd++) alive(fx, g, NR / 2, 40, odd ? IRON.hot : IRON.pink, 1.7, { rise: 0.012, hold: run + 0.05, fade: 0.34, scroll: 2, energy: 1.2, wide: (T) => 1.15 - 0.5 * cl(T * 2) }, ring(odd));
    // the streak: straight as a rule for a tenth of a second, white-hot; then the air it burnt through writhes and comes apart
    const loose = (amp, f) => (s, u, T, v, i) => {
      const k = Math.max(0, T - run) * amp * Math.min(1, u * 5), w = u * L, j = 0.2;
      v.set((Math.sin(w * f + s * 2.1 + T * 5) + 0.45 * Math.sin(w * f * 2.7 - T * 8 + s)) * k + kink(s, i, T) * j, (Math.cos(w * f * 0.9 + s * 2.6 - T * 4) + 0.45 * Math.sin(w * f * 2.3 + T * 7 + s)) * k + kink(s + 9, i, T) * j, w);
    };
    const snap = (a, b) => (T) => b + a * Math.exp(-Math.max(0, T - 0.05) * 9);
    alive(fx, g, 1, 72, IRON.pink, 10, { rise: run, hold: 0.12, fade: 0.5, op: 0.85, energy: 0.85, scroll: 1.6, wide: snap(0.9, 0.42) }, loose(3, 0.07));
    alive(fx, g, 3, 72, IRON.copper, 3.8, { rise: run * 0.96, hold: 0.16, fade: 0.55, scroll: 2, wide: snap(0.8, 0.35) }, loose(7, 0.06));
    alive(fx, g, 1, 72, IRON.white, 2.7, { rise: run * 0.92, hold: 0.1, fade: 0.26, energy: 1.6, scroll: 2.4, wide: snap(0.8, 0.5) }, loose(4, 0.07));
    // the mouth, the slug (a star that is there and gone) and where it goes in
    cloud(fx, g, 6, glint(IRON.white), (i, T, p) => {
      const mouth = i < 1, end = i > 4, t = T - (mouth ? 0 : end ? bolt(L) : (i - 1) * run / 4);
      if (t < 0 || t > (mouth || end ? 0.1 : run / 4 + 0.012)) return;
      p.z = mouth ? 3 : end ? L - 1.5 : Math.min(L, (T - 0.01) / run * L); p.w = p.h = mouth ? 24 : end ? 21 : 11; p.r = i ? T * 9 : 0.12; p.o = 1;
    });
    cloud(fx, g, 3, burst(IRON.copper), (i, T, p) => { const t = T - i * 0.03; if (t < 0) return; p.z = 2 + i * 5; p.w = p.h = (17 - i * 4) * (1 + t); p.r = i * 2; p.f = 16 + t * 108; p.o = cl(1.4 - t * 3.4); });
    // current that spills sideways off the muzzle
    cloud(fx, g, 10, wisp(IRON.pink), (i, T, p) => {
      const t = T - rs(i + 1, 0, 0.05), a = i * 2.399, life = rs(i + 2, 0.2, 0.34);
      if (t < 0 || t > life) return;
      const r = 1 + 24 * t;
      p.x = Math.sin(a) * r; p.y = Math.cos(a) * r; p.z = 2 + rs(i, 0, 5) + 6 * t; p.w = p.h = 4 + t * 16; p.r = i * 2.4 + t * 9; p.f = (T * 44 + i * 9) % 63; p.o = env(t, 0, 0.03, 0.08, life) * 0.6;
    });
    // scrap jumps up off the street at the line as the slug goes by, is dragged along it, glowing, and falls
    const N = 15, from = (i) => rs(i + 1, 0.06, 0.86) * L, pull = (i, T, v) => {
      const z = from(i), t = Math.max(0, T - bolt(z)), a = rs(i + 2, -1.1, 1.1), k = Math.pow(cl(t / 0.17), 2), f = Math.max(0, t - 0.17), r = rs(i + 3, 9, 17) * (1 - k) + rs(i + 4, 1.2, 3.4) * k;
      const X = Math.sin(a) * r + rs(i + 5, -9, 9) * f, Y = -Math.cos(a) * r - 24 * f * f + rs(i + 6, 2, 13) * f; // (X across, Y up)
      return v.set(X * uy + Y * ux, Y * uy - X * ux, z + rs(i + 7, 70, 130) * (1 - Math.exp(-f * 3.2)) / 3.2 + 7 * k);
    };
    scrap(fx, g, N, (i, T, o) => {
      const t = T - bolt(from(i));
      if (t < 0) return;
      pull(i, T, o.position); o.rotation.set(t * rs(i, 8, 20) + i, t * 7 + i, t * rs(i + 3, -9, 9)); o.scale.setScalar(rs(i + 8, 1.1, 2.3) * Math.min(1, t * 14) * (1 - sm((T - 1.35) / 0.4)));
    });
    ferr.embers(fx, g, 36, N, pull, 0.1, 0.8);
    // and the wake of sparks: they start as fast as it went and are left hanging
    const wake = cloud(fx, g, 72, glow(IRON.spark), (i, T, p) => {
      const u = rs(i, 0, 0.97), t = T - bolt(u * L), a = i * 2.399, life = rs(i + 2, 0.35, 0.95);
      if (t < 0 || t > life) return;
      const r = 0.6 + rs(i + 3, 5, 24) * (1 - Math.exp(-t * 4)) * 0.4, d = 15 * t * t;
      p.x = Math.sin(a) * r - ux * d; p.y = Math.cos(a) * r - uy * d; p.z = u * L + rs(i + 4, 40, 170) * (1 - Math.exp(-t * 5)) / 5; p.w = rs(i + 5, 0.55, 1.5); p.o = cl(1.5 - 1.5 * t / life);
    });
    for (let i = 0; i < wake.n; i++) if (i % 3 === 0) wake.tint(i, IRON.pink); else if (i % 3 === 1) wake.tint(i, IRON.white);
    cloud(fx, g, 12, smoke(0xb7aeb2, 0.7), (i, T, p) => {
      const t = T - 0.05 - rs(i, 0, 0.08), a = i * 2.399;
      if (t < 0) return;
      const k = 1 - Math.exp(-t * 5);
      p.x = Math.sin(a) * (1 + 6 * k) + ux * t * 3; p.y = Math.cos(a) * (1 + 6 * k) + uy * t * 3; p.z = 2 + rs(i + 2, 0, 16) * k; p.w = p.h = 3.5 + 6 * k + t * 3; p.r = i; p.f = Math.min(62, 6 + t * 32); p.o = Math.min(1, t * 14) * cl(1 - t / 1.3) * 0.42;
    });
    at(fx, 0.03, () => {
      // (it earths itself: a fork or two from the line to the street under it)
      _w.copy(dir).normalize();
      for (let k = 0; k < 3; k++) {
        const a = origin.clone().addScaledVector(_w, L * (0.16 + k * 0.27)), b = a.clone().addScaledVector(_w, rs(k, 4, 16));
        b.x += rs(k + 3, -9, 9); b.z += rs(k + 6, -9, 9); b.y = Math.max(0.4, a.y - 26);
        lightning(world, a, b, IRON.arc, 0.32, 10);
      }
      world.bend?.(origin, 20, 0.012, 0.3);
    });
  },
  impact(fx, g, e, world) {
    const s = e / 16, q = Math.sqrt(s), up = g.position.y, floor = 0.3 - up, wall = up > 3.5, H = 5 * q + (wall ? 0 : 1);
    at(fx, 0, () => {
      world.spawnExplosion?.(g.position.clone(), Math.min(2.6, 0.9 * s));
      for (let k = 0; k < 3; k++) {
        const a = rs(k, 0, TAU), r = Math.max(9, e) * rs(k + 2, 0.6, 1.1);
        lightning(world, g.position.clone().setY(up + 3 * q), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(wall ? up + rs(k + 5, -6, 6) : 0.4), IRON.arc, 0.4, 8);
      }
    });
    // blown apart, and then it is all snatched back into one lump that shakes, and drops. (Thrown and let fall it was any wreck)
    const T1 = 0.24, T2 = 0.42, T3 = 0.86, N = 18, pos = (i, T, v) => {
      const a = i * 2.399, x = Math.sin(a) * 1.7 * q, z = Math.cos(a) * 1.7 * q, y = H + rs(i + 2, -1.5, 1.5) * q;
      if (T < T2) {
        toss(v, a, rs(i, 16, 42) * q, rs(i + 9, 12, 34) * q, 1, 30, Math.min(T, T1 + 0.05), floor);
        const k = Math.pow(cl((T - T1) / (T2 - T1)), 2); return v.set(v.x + (x - v.x) * k, v.y + (y - v.y) * k, v.z + (z - v.z) * k);
      }
      if (T < T3) { const j = 0.18 * q * (1 + Math.max(0, T - 0.7) * 4); return v.set(x + Math.sin(T * 61 + i) * j, y + Math.sin(T * 53 + i * 2) * j, z + Math.cos(T * 57 + i) * j); }
      toss(v, a, rs(i + 3, 2, 9) * q, rs(i + 4, 0, 7), y, 34, T - T3, floor); v.x += x; v.z += z; return v;
    };
    scrap(fx, g, N, (i, T, o) => {
      pos(i, T, o.position); const f = T < T2 ? T : T < T3 ? T2 : T2 + Math.min(0.5, T - T3);
      o.rotation.set(f * rs(i, 6, 15) + i, f * 8 + i * 2, f * 5); o.scale.setScalar(rs(i + 6, 1.1, 2.4) * q * (1 - sm((T - 1.85) / 0.5)));
    });
    ferr.embers(fx, g, 30, N, pos, 0.02, 0.5, Math.min(1.4, q));
    ferr.sparks(fx, g, 46, Math.max(0.7, s), 0, floor);
    ferr.clash(fx, g, [{ t: T2, x: 0, y: H, z: 0 }, { t: T2 + 0.07, x: 1.6 * q, y: H + 1.5 * q, z: 0.5 }, { t: T2 + 0.16, x: -1.4 * q, y: H - 1.2 * q, z: -1 }], 17 * q);
    cloud(fx, g, 1, glint(IRON.white), (i, T, p) => { if (i || T > 0.1) return; p.y = 2 * q; p.w = p.h = 22 * q; p.r = 0.2; p.o = 1; });
    cloud(fx, g, 2, burst(IRON.pink), (i, T, p) => { const t = i ? T - T2 : T; if (i > 1 || t < 0) return; p.y = i ? H : 2 * q; p.w = p.h = (i ? 11 : 19) * q * (1 + t * 0.6); p.r = i * 2; p.f = 16 + t * 94; p.o = cl(1.5 - t * 3); });
    // current holds the lump together
    cloud(fx, g, 9, wisp(IRON.pink), (i, T, p) => { const a = i * 2.399 + T * 5, r = 1.6 * q; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = H + Math.sin(i * 1.9) * 2 * q; p.w = p.h = rs(i, 4, 7) * q; p.r = i * 2 + T * 6; p.f = (T * 40 + i * 9) % 63; p.o = env(T, 0.28, 0.4, T3 - 0.08, T3 + 0.1) * (0.25 + 0.35 * Math.abs(Math.sin(T * 27 + i))); });
    // and it goes on striking out of the lump into the ground, somewhere else each time
    for (let k = 0; k < (isMobile ? 3 : 7); k++) at(fx, T2 - 0.06 + k * 0.075, () => {
      const a = k * 2.399 + 1, r = Math.max(7, e * rs(k + 11, 0.45, 0.95));
      lightning(world, g.position.clone().add(_w.set(Math.sin(a) * 1.5 * q, H, Math.cos(a) * 1.5 * q)), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(wall ? up + rs(k + 15, -5, 5) : 0.4), IRON.arc, 0.22, 8);
    });
    if (!wall) ferr.filings(fx, g, 14, e * 0.3, e * 1.0, 3.6 * q, 0.05, 0.12, T3 + 0.05);
  },
  roar(fx, g, R, world) {
    at(fx, 0, () => {
      world.spawnShockwave?.(g.position.clone(), IRON.pink, R);
      for (let k = 0; k < (isMobile ? 3 : 5); k++) {
        const a = aside(g, rs(k + 9, 0, TAU)), r = R * rs(k, 0.45, 0.9);
        lightning(world, g.position.clone().setY(g.position.y + 22), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(0.4), IRON.arc, 0.45, 12);
      }
    });
    ferr.field(fx, g, 9, R * 0.86, 0, 0.72);
    // everything iron in the street jerks, is dragged in along the ground, goes up, circles, and is hurled out
    const T1 = 0.8, N = 56, hits = Array.from({ length: 5 }, (_, h) => { const a = h * 1.35 + 0.4, r = R * 0.33; return { t: 0.46 + h * 0.06, x: Math.sin(a) * r, y: 11 + h * 2.6, z: Math.cos(a) * r }; });
    const pos = (i, T, v) => {
      const r0 = R * rs(i + 1, 0.42, 0.98), t = Math.min(T, T1), a = i * 2.399 + rs(i, -0.3, 0.3) + 2.34 * t * t, r = r0 + (10 - r0 * 0.6) * sm((t - 0.04) / 0.46), y = 0.5 + rs(i + 2, 6, 25) * sm((t - 0.2) / 0.38);
      if (T <= T1) { v.set(Math.sin(a) * r, y, Math.cos(a) * r); return ferr.meet(v, hits[i >> 1], T, 0.06); }
      const u = rs(i + 5, 4, 16), tl = (u + Math.sqrt(u * u + 88 * y)) / 44, f = Math.min(tl, T - T1), out = r + (R * rs(i + 6, 0.72, 1.05) - r) * f / tl;
      return v.set(Math.sin(a + f * 0.35) * out, Math.max(0.5, y + u * f - 22 * f * f), Math.cos(a + f * 0.35) * out);
    };
    const under = ferr.under(fx, g, N, pos);
    scrap(fx, g, N, (i, T, o) => {
      pos(i, T, o.position); const f = T < 0.2 ? T * 0.3 : T < T1 ? 0.06 + (T - 0.2) * 1.3 : 0.84 + (T - T1) * 2.2, still = o.position.y < 0.6 && T > T1 + 0.1;
      o.rotation.set((still ? 1 : f) * rs(i, 2, 6) + (T < 0.2 ? 0 : i), i + f * 3, still ? 0 : f * rs(i + 3, -4, 4));
      under(o, i, T < T1); o.scale.setScalar((1.5 + 2.6 * Math.pow(rs(i + 3, 0, 1), 1.6)) * Math.min(1, T * 20) * (1 - sm((T - 2.3) / 0.5)));
    }, true);
    ferr.embers(fx, g, 64, N, pos, 0.04, 1.3);
    ferr.clash(fx, g, hits, 15);
    ferr.filings(fx, g, 26, R * 0.18, R * 0.92, 4.6, 0.02, 0.3, T1 + 0.02);
    ferr.drag(fx, g, 22, R, 0.5, 1);
    ferr.sparks(fx, g, 30, 2.2, T1);
    ferr.aura(fx, g, 10, T1);
  },
  /** Pieces that lie on open water lie under it: (o, i, early) puts the i-th there while it is down, before it is picked up (early) or after
   *  it has fallen. (Cars stood parked on the lake.) */
  under(fx, g, n, pos) {
    const at0 = Array.from({ length: n + 4 }, (_, i) => { pos(i, 0, _tb); return overSea(fx, g, _tb.x, _tb.z); }), at1 = at0.map((_, i) => { pos(i, 9, _tb); return overSea(fx, g, _tb.x, _tb.z); });
    return (o, i, early) => { if ((early ? at0 : at1)[i] && o.position.y < (early ? 3 : 0.8)) o.position.y -= early ? 1.4 * (3 - o.position.y) : 4; };
  },
  /** (v, drawn to where its pair meets, about the moment they do) */
  meet(v, h, T, w) { if (h) { const b = Math.exp(-Math.pow((T - h.t) / w, 2)); v.x += (h.x - v.x) * b; v.y += (h.y - v.y) * b; v.z += (h.z - v.z) * b; } return v; },
  charge(fx, g, L) {
    const run = dashTime(L), when = (z) => cl(z / L) * run;
    // two live rails down the street either side of it, each a pair of threads, and the current that jumps across between them, arch after
    // arch, as it goes through
    alive(fx, g, 4, 44, IRON.pink, 1.8, { rise: run, hold: 0.45, fade: 0.6, scroll: 2, len: L }, (s, u, T, v, i) => { const c = u * 16 + T * 9 + s * PI, m = s >> 1; v.set((m ? 1 : -1) * 6 + Math.sin(c) * 0.9 + kink(s, i, T) * 0.25, 0.9 + 0.7 * Math.cos(c) + 0.2 * kink(s + 5, i, T), u * (L + 2)); });
    const NA = 9, arch = (off) => (s, u, T, v, i) => {
      const z = (s + 0.6) / NA * L, t = T - when(z), on = t > 0 && t < 0.42 && rs(((T * 11) | 0) + s * 17, 0, 1) > 0.18, h = (13 + rs(s, -3, 5)) * (1 - 0.75 * cl(t / 0.42)) * (1 - off * 0.16), b = PI * u, y = Math.sin(b);
      // (between strikes it is under the street)
      v.set(-Math.cos(b) * 6.2 + (Math.sin(u * 13 + T * 11 + s + off * 2) * 0.7 + kink(s + 20 + off * 40, i, T) * 0.1) * y, on ? 0.5 + y * h + (Math.sin(u * 17 - T * 14 + s) * 0.6 + kink(s + off * 40, i, T) * 0.1) * y : -6, z + (Math.sin(b * 2 + s + T * 5) * 1.6 + Math.max(0, t) * 9 + Math.cos(u * 11 + T * 8 + off * 3) * 0.9) * y);
    };
    for (let k = 0; k < 2; k++) alive(fx, g, NA, 36, k ? IRON.pink : IRON.hot, k ? 0.5 : 0.72, { rise: 0.01, hold: run + 0.45, fade: 0.25, scroll: 2.5, energy: 1.1, len: 30, dash: 1 }, arch(k));
    // what lay beside its way is snatched into its wake, follows it a little, and falls
    const N = 24, from = (i) => ((i + 0.5) / N + rs(i + 60, -0.08, 0.08)) * L * 0.95, pos = (i, T, v) => {
      const side = i % 2 ? 1 : -1, z = from(i), t = Math.max(0, T - when(z) + 0.06), x0 = rs(i, 9, 19), k = sm(t / 0.22), f = Math.max(0, t - 0.22), y = rs(i + 2, 3, 13), u = rs(i + 3, 2, 11), h = Math.min(f, (u + Math.sqrt(u * u + 76 * y)) / 38);
      return v.set(side * (x0 + (rs(i + 1, 1.5, 6) - x0) * k + rs(i + 4, 0, 8) * h), Math.max(0.5, f > 0 ? 0.5 + y + u * h - 19 * h * h : 0.5 + y * k * k), z + rs(i + 5, 14, 42) * (1 - Math.exp(-h * 2)) / 2 + 3 * k);
    };
    const under = ferr.under(fx, g, N, pos);
    scrap(fx, g, N, (i, T, o) => {
      const t = T - when(from(i)) + 0.06;
      if (t < 0) return;
      pos(i, T, o.position); under(o, i, t < 0.22); const f = Math.min(t, 1);
      o.rotation.set(f * rs(i, 4, 12) + i, f * 5 + i, f * rs(i + 3, -6, 6)); o.scale.setScalar(rs(i + 6, 1.1, 2.3) * Math.min(1, t * 12) * (1 - sm((T - 1.65) / 0.45)));
    }, true);
    ferr.embers(fx, g, 40, N, pos, 0.1, 0.9);
    // steel claws on asphalt
    const grind = cloud(fx, g, 64, glow(IRON.spark), (i, T, p, n) => {
      const z = (i / n) * L, t = T - when(z) - rs(i, 0, 0.05), side = i % 2 ? 1 : -1;
      if (t < 0) return;
      const lain = toss(p, side * rs(i + 1, 1.7, 2.8), rs(i + 2, 8, 34), rs(i + 3, 4, 20), 0.6, 44, t);
      p.x += side * 4.5; p.z += z; p.w = rs(i + 6, 0.55, 1.5); p.o = lain > 0 ? cl(1 - lain * 4) * 0.8 : 1;
    });
    for (let i = 0; i < grind.n; i++) if (i % 3 === 0) grind.tint(i, IRON.white);
    cloud(fx, g, 1, burst(IRON.pink), (i, T, p) => { if (i) return; p.y = 5; p.z = 1; p.w = p.h = 21 + T * 14; p.f = 16 + T * 99; p.o = cl(1.4 - T * 3); });
    const d = cloud(fx, g, 16, dust(0xc9bfb8), (i, T, p, n) => {
      const z = (i / n) * L, t = T - when(z), side = i % 2 ? 1 : -1;
      if (t < 0) return;
      p.x = side * (4 + rs(i, 5, 12) * (1 - Math.exp(-t * 3))); p.z = z; p.h = 3.4 + t * 4.6; p.w = p.h * 1.6; p.y = p.h * 0.36; p.r = rs(i + 5, -0.25, 0.25); p.f = Math.min(62, 6 + t * 34); p.o = Math.min(1, t * 12) * cl(1 - t / 1.6) * 0.45;
    });
    for (let i = 0; i < d.n; i++) if (overSea(fx, g, (i % 2 ? 1 : -1) * 8, i / d.n * L)) d.tint(i, 0xd8ecff, 1.7);
  },
  ult(fx, g, R, world) {
    // a maelstrom: the street's iron dragged in, whirled up in a funnel round it, drawn tight, and let fly
    let arcs = 0;
    const T1 = 2.42, T2 = 2.7;
    fx.layers.push((T) => {
      if (T < 0.2 * arcs || arcs >= (isMobile ? 6 : 13) || T > T2) return;
      const k = arcs++, a = aside(g, rs(k + 30, 0, TAU)), r = R * rs(k + 3, 0.3, 0.95);
      lightning(world, g.position.clone().add(_w.set(Math.sin(a) * 9, rs(k, 16, 44), Math.cos(a) * 9)), g.position.clone().add(_w.set(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(0.4), IRON.arc, 0.42, 12);
    });
    ferr.field(fx, g, 11, R * 0.72, 0, T2 - 0.25, { y0: 18, w: 1.2 });
    at(fx, T2, () => { world.spawnShockwave?.(g.position.clone(), IRON.pink, R); world.shake?.(1.5, 0.6); });
    flash(fx, world, g, 12, IRON.pink, 420, Math.min(130, R), T2, 0.03, 0.08, 0.6);
    const N = 88, tight = (T) => 1 - 0.5 * sm((T - T1) / (T2 - T1)), hits = Array.from({ length: 11 }, (_, h) => { const a = h * 2.1 + 0.7, r = 16 + (h % 4) * 7; return { t: 0.95 + h * 0.13, x: Math.sin(a) * r, y: 9 + ((h * 5) % 11) * 3.4, z: Math.cos(a) * r }; });
    const pos = (i, T, v) => {
      const u = rs(i, 0, 1), t = Math.min(T, T2), r0 = R * rs(i + 1, 0.35, 1), rr = (13 + Math.pow(u, 1.25) * R * 0.52 + rs(i + 4, -3, 3)) * tight(t), up = sm((t - 0.25 - u * 0.35) / 0.8);
      const a = i * 2.399 + (3.5 - 1.7 * u) * (t - (1 - Math.exp(-t * 2)) / 2) + 3.6 * Math.max(0, t - T1), r = r0 + (rr - r0) * sm((t - 0.03) / 0.95), y = 0.6 + (3 + u * 46 + Math.sin(t * 2 + i) * 2.5) * up * (1 - 0.18 * sm((t - T1) / (T2 - T1)));
      if (T <= T2) { v.set(Math.sin(a) * r, y, Math.cos(a) * r); return ferr.meet(v, hits[i >> 1], T, 0.07); }
      const s = rs(i + 5, 0, 16), tl = (s + Math.sqrt(s * s + 84 * y)) / 42, f = Math.min(tl, T - T2), out = r + (R * rs(i + 6, 0.6, 1.06) - r) * f / tl;
      return v.set(Math.sin(a + f * 0.3) * out, Math.max(0.6, y + s * f - 21 * f * f), Math.cos(a + f * 0.3) * out);
    };
    const under = ferr.under(fx, g, N, pos);
    scrap(fx, g, N, (i, T, o) => {
      pos(i, T, o.position); const f = Math.max(0, T - 0.25), still = T > T2 + 0.2 && o.position.y < 0.7;
      o.rotation.set((still ? 1 : f) * rs(i, 1.5, 4) + (f ? i : 0), i + f * 3, still ? 0 : f * rs(i + 3, -3, 3));
      under(o, i, T < T2); o.scale.setScalar((1.7 + 3.6 * Math.pow(rs(i + 3, 0, 1), 1.8)) * Math.min(1, T * 16) * (1 - sm((T - 4.1) / 0.5)));
    }, true);
    // current runs in to it along the street in long arms that wind up tighter and tighter. (Wound up through the scrap they went between it and the lens)
    alive(fx, g, 10, 64, IRON.copper, 0.85, { t0: 0.1, rise: 0.45, hold: T2 - 0.7, fade: 0.25, scroll: 2, energy: 1.1, dash: 1, len: R * 2.2, wide: (T) => 0.8 + 0.4 * Math.abs(Math.sin(T * 21)) }, (s, u, T, v, i) => {
      const m = s >= 5 ? 1 : 0, w = 0.4 + 1.5 * Math.sin(PI * u), c = u * 17 - T * 7 + m * PI + s, r = (R * 0.92 * Math.pow(1 - u, 1.35) + 7) * tight(T), a = (s % 5) * TAU / 5 + u * (2.6 + T * 0.5) + T * 1.1 + (Math.sin(c) * w + crook(s, i, T) * 1.1) / Math.max(8, r);
      v.set(Math.sin(a) * r, 0.7 + (0.5 + 0.5 * Math.cos(c)) * w + 0.3 * Math.abs(kink(s + 8, i, T)), Math.cos(a) * r);
    });
    ferr.embers(fx, g, 96, N, pos, 0.1, 3.3, 1.2);
    ferr.clash(fx, g, hits, 19);
    ferr.filings(fx, g, 34, R * 0.14, R * 0.9, 6.4, 0.05, 0.55, T2);
    ferr.drag(fx, g, 28, R, 1.4, 1.5);
    ferr.aura(fx, g, 12, T2);
    // let go: a star, a crack of light round it, sparks out to the rim
    cloud(fx, g, 1, glint(IRON.white), (i, T, p) => { const t = T - T2; if (i || t < -0.02 || t > 0.1) return; p.y = 20; p.w = p.h = 46; p.r = 0.15; p.o = 1; });
    cloud(fx, g, 1, burst(IRON.pink), (i, T, p) => { const t = T - T2; if (i || t < 0) return; p.y = 16; p.w = p.h = 46 + t * 46; p.f = 16 + t * 76; p.o = cl(1.3 - t * 2.4); });
    ferr.sparks(fx, g, 70, 3.4, T2);
    // and each piece raises its own dust where it comes down
    const down = cloud(fx, g, 24, dust(DUST), (i, T, p) => {
      const t = T - T2 - 0.75 - rs(i * 3, 0, 1) * 0.75, a = i * 2.399;
      if (t < 0) return;
      pos(i * 3, 9, _tb);
      p.x = _tb.x + Math.sin(a) * t * 3; p.z = _tb.z + Math.cos(a) * t * 3; p.h = 4 + t * 8; p.w = p.h * 1.25; p.y = p.h * 0.38; p.r = rs(i, -0.4, 0.4); p.f = Math.min(62, 6 + t * 40); p.o = Math.min(1, t * 14) * cl(1 - t / 1.2) * 0.5;
    });
    for (let i = 0; i < down.n; i++) { pos(i * 3, 9, _tb); if (overSea(fx, g, _tb.x, _tb.z)) down.tint(i, 0xd8ecff, 1.7); }
  },
};

// ---- Santa ---------------------------------------------------------------------------------------------------------
const NOEL = { red: 0xff3a30, gold: 0xffbe48, snow: 0xeef5ff, green: 0x35d060, warm: 0xffe0a0, amber: 0xff9a2a, rose: 0xff5a48 };
// (their colours are in the shapes, powerMatter.js: 'plain' keeps them and stays on the program every other piece has)
const WRAP = { tex: 'plain', color: 0xffffff, roughness: 0.5, metalness: 0.04, heat: 0xffb040 };
const PAPER = { ...WRAP, heat: null };
const GILT = { tex: 'plain', color: 0xffffff, roughness: 0.3, metalness: 0.45, heat: 0xffa030 };
const SUGAR = { tex: 'plain', color: 0xffffff, roughness: 0.32, metalness: 0, heat: 0xff4a3a, stands: true };
const CANDY = { tex: 'plain', color: 0xffffff, roughness: 0.26, metalness: 0, heat: 0xffffff }; // (it gives its own light, each stripe its own: powerMatter.js twist)
const TREE = { tex: 'plain', color: 0xffffff, roughness: 0.9, metalness: 0, heat: 0xffffff, stands: true };
const HALO = { tex: 'plain', color: 0xffffff, roughness: 0.4, metalness: 0.1, emissive: 0xff6a08, emissiveIntensity: 0.16, heat: 0xffffff, air: true };
const FLURRY = spray(NOEL.snow, 0.3);
const TINSEL = [NOEL.gold, NOEL.red, NOEL.warm, NOEL.green, NOEL.gold, NOEL.snow];
/** As many as leave at least `least` of them on a slow machine (a rope with half its lengths missing is no rope). */
const atLeast = (n, least) => { let k = n; while (count(k) < least) k += 6; return k; };
/** Thrown from b(i) -> { x, y, z, vx, vy, vz, d, s, life }: it tumbles, comes down (its middle 0.4 of its size over `floor`), hops once and lies there. */
const heave = (b, floor = 0, G = 34) => { const B = []; return (i, T, o) => {
  const q = B[i] || (B[i] = b(i)), age = T - q.d; if (age < 0 || age > q.life) return;
  const lo = floor + q.s * 0.4, land = q.y > lo ? (q.vy + Math.sqrt(q.vy * q.vy + 2 * G * (q.y - lo))) / G : 0.01, t = Math.min(age, land), h = age - land, hop = h > 0 && h < 0.36 ? Math.sin(h / 0.36 * PI) * q.s * 0.4 : 0, k = q.s * Math.min(1, 0.3 + age * 9) * (1 - sm((age - q.life + 0.3) / 0.3));
  o.position.set(q.x + q.vx * t, q.y + q.vy * t - 0.5 * G * t * t + hop, q.z + q.vz * t); o.rotation.set((land - t) * rs(i, 2, 6), i * 2.4 + t * 2, (land - t) * rs(i + 3, -5, 5)); o.scale.setScalar(k); }; };
/** What is left at T of the light on solid pieces: it goes out with them when a title match puts them away (settleKaijuPowers; 1 in Havoc). */
const shown = (fx, T) => 1 - sm((T - fx.solidEnd) / 0.35);
const noel = {
  life: { beam: 1.9, impact: 2.6, roar: 3.4, charge: 2.7, ult: 5.0 },
  /** canes that stand up out of the street, each leaning out: seen from outside it is a fence of them */
  canes(fx, g, pts, t1, foot = 0.3) {
    breach(fx, g, pts, { tint: SNOWDUST, per: 1, foot });
    shards(fx, g, 'cane', pts.length, SUGAR, (i, T, o) => { const q = pts[i]; if (q) erupt(o, q.x, q.z, q.a, q.tilt + Math.exp(-Math.max(0, T - q.d) * 4) * Math.sin((T - q.d) * 17) * 0.14, q.h, q.h, T, q.d, 0.16, t1 + q.d * 0.4); });
  },
  ring: (n, r0, r1, h0, h1, d0, per, seed = 0) => Array.from({ length: n }, (_, i) => { const a = (i + rs(i + seed, -0.35, 0.35)) / n * TAU, r = rs(i + seed + 9, r0, r1), h = rs(i + seed + 3, h0, h1); return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, tilt: rs(i + seed + 5, 0.04, 0.3), w: h * 0.3, h, d: d0 + r / Math.max(1, r1) * per }; }),
  sparks(fx, g, n, fn) { const p = over(cloud(fx, g, n, glow(NOEL.gold), fn)); for (let i = 0; i < p.n; i++) p.tint(i, TINSEL[i % 6]); return p; },
  // A rope of candy, red and white strands wound about each other, lit from inside, that turns as it runs and swells as it goes; two thin
  // ones wind wide about it, presents and peppermints ride down it, and wheels of peppermint race along it one after the other.
  // (It was four lines of light, white from a street away. And he is seen from behind, along it: dead straight, all of it was behind his
  //  own head. So it goes up over his hat and comes down on what was aimed at, and the thin ones swing out past his shoulders first)
  beam(fx, g, L, world, origin, dir) {
    const own = ownEyes(g.position), V = Math.max(230, L / 0.4), END = 0.74, GONE = 0.26, n = atLeast(140, 88);
    const high = (own ? 0.12 : 1) * Math.min(17, L * 0.24, 5 + L * 0.085), up = (z) => high * Math.sin(PI * cl(z / L) ** 0.8), head = (T) => L * cl(T / 0.1), tail = (T) => L * 1.05 * Math.pow(cl((T - END) / GONE), 1.3), near = own ? 0.4 : 1;
    // (how far out the thin ones wind: off his lips, at once as wide as he is, and closer and closer in on what was aimed at)
    const wide = (z) => (own ? 3.6 : 12.5 - 7.5 * sm((z - 14) / Math.max(20, L * 0.55))) * sm(z / 15) * (1 - 0.6 * sm((z - L + 22) / 22)), wind = (z, s, T, v) => { const a = z * 0.092 - T * 10 + s * PI, r = wide(z); return v.set(Math.sin(a) * r, up(z) + Math.cos(a) * r, z); };
    const along = (o, a, b, roll, r, fat) => { _w.copy(b).sub(a); const d = _w.length() || 1; o.position.copy(a); o.rotation.set(-Math.asin(cl(_w.y / d, -1, 1)), Math.atan2(_w.x, _w.z), roll); o.scale.set(r, r, d * fat); };
    shards(fx, g, 'twist', n, CANDY, (i, T, o, k) => {
      const M = Math.round(k * 0.3), h = head(T), t = tail(T);
      if (i < M) {
        const m = Math.min(M, Math.ceil(L / 6.6)), l = L / m, z = i * l; if (i >= m || z >= h || z + l < t) return;
        const r = (2.3 + 1.5 * Math.min(1, z / 150)) * (1 + 0.7 * Math.exp(-T * 10) + 0.1 * Math.sin(z * 0.1 - T * 34)) * (own ? 0.34 + 0.66 * sm(z / 70) : 0.8 + 0.2 * sm(z / 20)) * (T > END ? cl((z + l - t) / 26 + 0.12) : 1);
        const e = Math.min(z + l, h); along(o, _v.set(0, up(z), z), _tb.set(0, up(e), e), -T * 24, r, 1.01); return;
      }
      const c = i - M, s = c & 1, m = (k - M) >> 1, l = L / m, z = (c >> 1) * l; if ((c >> 1) >= m || z >= h || z < t) return;
      along(o, wind(z, s, T, _v), wind(Math.min(L, z + l), s, T, _tb), -T * 20, (own ? 0.38 : 0.95) * sm((z + 5) / 12), 1.06);
    });
    ribbon(fx, g, Array.from({ length: 21 }, (_, j) => [0, up(j / 20 * L), j / 20 * L]), 0xff7a60, own ? 4.5 : 12, { rise: 0.1, hold: END - 0.14, fade: 0.12, op: own ? 0.5 : 0.7, energy: 1 }); // (the glow of it, seen past its sides)
    // (the wheels: the first four)
    shards(fx, g, 'mint', 14, CANDY, (i, T, o) => {
      if (i < 4) { const z = 3 + (T - 0.03 - i * 0.17) * V * 0.5, s = (own ? 0.5 * sm((z - 24) / 50) : 1) * (6.2 + 2 * Math.min(1, z / 130)) * sm((z + 1) / 24) * (1 - sm((z - L + 12) / 10)) + 1e-4; if (z < 3 || z > L - 2) return; o.position.set(0, up(z), z); o.rotation.set(0.1 + (i & 1 ? 0.3 : -0.25), i & 1 ? -0.35 : 0.35, T * (i & 1 ? 9 : -9)); o.scale.set(s, s, s * 0.8); return; }
      const t0 = rs(i + 60, 0, 0.5), z = (T - t0) * V * 0.62, a = i * 2.4 - T * 6, s = rs(i + 5, 1.1, 2) * sm(z / 14) * near; if (z < 0 || z > L) return;
      o.position.set(Math.sin(a) * 5.4 * near, up(z) + Math.cos(a) * 5.4 * near, z); o.rotation.set(T * 11 + i, T * 8, i); o.scale.setScalar(s);
    });
    const fly = (seed) => (i, T, o) => { const t0 = rs(i + seed, 0, 0.55), z = (T - t0) * V * 0.55, s = rs(i + seed + 5, 1.9, 3.5) * sm(z / 16) * near; if (z < 0 || z > L) return; const a = i * 2.4 + seed - T * 7, r = rs(i + seed + 8, 4.6, 7.4) * near * sm(z / 16); o.position.set(Math.sin(a) * r, up(z) + Math.cos(a) * r, z); o.rotation.set(T * 9 + i, T * 7, i); o.scale.setScalar(s); };
    shards(fx, g, 'gift', 12, WRAP, fly(0)); shards(fx, g, 'giftG', 12, WRAP, fly(60));
    // the crack at his mouth
    cloud(fx, g, 2, glint(NOEL.warm), (i, T, p) => { if (T > 0.14) return; p.z = 2 + i; p.w = p.h = (own ? 0.5 : 1) * (32 - i * 12 - T * 60); p.r = 0.26 + i * 0.6; p.o = 1 - T * 3; });
    over(cloud(fx, g, 4, burst(NOEL.rose), (i, T, p) => { const t0 = [0, 0.06, 0.26, 0.5][i], q = (T - t0) / 0.36; if (q < 0 || q > 1) return; p.z = 2.5 + i * 2; p.w = p.h = [24, 17, 14, 13][i] * (0.75 + 0.5 * q) * (own ? 0.34 : 1); p.r = i * 1.3; p.f = 8 + q * 40; p.o = 1 - q * q * 0.6; }));
    // sugar and snow torn off it (a third of it bursts out round his beard, to both sides: from behind that is what shows)
    noel.sparks(fx, g, 78, (i, T, p) => {
      const jaws = i % 3 === 0, z = jaws ? rs(i + 11, 1, 8) : rs(i + 11, 0, 1) * L, age = T - z / V - rs(i, 0, jaws ? 0.6 : 0.62), a = i * 2.4, v = jaws ? rs(i + 2, 26, 56) : rs(i + 2, 8, 28); if (age < 0 || age > 0.7) return;
      p.x = Math.sin(a) * (2 + v * age); p.y = up(z) + Math.cos(a) * (2 + v * age) - 16 * age * age; p.z = z + 46 * age; p.w = rs(i + 5, 0.6, 1.4) * near; p.o = 1 - age / 0.7;
    });
    cloud(fx, g, 30, FLURRY, (i, T, p) => { const z = (i + rs(i, 0, 1)) / 30 * L, age = T - z / V - rs(i + 2, 0, 0.5), k = rs(i + 6, 0.7, 1.35), a = i * 2.399; if (age < 0) return; p.x = Math.sin(a) * (2.6 + age * 6); p.y = up(z) + Math.cos(a) * 2.6 - age * 3 - age * age * 5; p.z = z + age * 14; p.w = (3 + age * 6.5) * k * near; p.h = p.w * 0.8; p.r = i; p.f = Math.min(60, 6 + age * 34); p.o = Math.min(1, age * 7) * cl((1.9 - T) / 0.9) * 0.36; });
    // ---- on the street beneath it (the effect's root: world space): snow that falls off it and runs out to both sides of his feet
    const ground = new THREE.Group(), m = _w.copy(dir).normalize(), yaw = Math.atan2(m.x, m.z), flat = Math.hypot(m.x, m.z), slope = m.y, sy = Math.sin(yaw), cy = Math.cos(yaw);
    ground.position.set(origin.x, 0, origin.z); fx.mesh.add(ground);
    cloud(fx, ground, 40, FLURRY, (i, T, p) => {
      const feet = i < 12, c = i % 6, z = feet ? rs(i + 5, 0, 7) : (c + 0.5 + rs(i + 5, -0.4, 0.4)) / 6 * L, age = T - z / V - (feet ? 0.05 : 0.12) - rs(i, 0, 0.45), k = rs(i + 6, 0.7, 1.35); if (age < 0) return;
      p.w = (3.5 + age * (feet ? 5 : 6.5)) * k; p.h = p.w * (0.5 + 0.4 * Math.exp(-age * 3));
      const along = z * flat - (feet ? 7 * cl(age) * rs(i + 7, 0.2, 1) : 0), side = feet ? (i % 2 ? 1 : -1) * (2 + 22 * k * sm((age - 0.25) / 1.2)) : Math.sin(i * 3.3) * (1.5 + age * 4);
      p.x = sy * along + cy * side; p.z = cy * along - sy * side; p.y = Math.max(p.h * 0.34, origin.y + slope * z - 2 - age * (feet ? 14 : 5) - age * age * (feet ? 20 : 5));
      p.r = rs(i + 9, -0.4, 0.4); p.f = Math.min(60, 6 + age * 26); p.o = Math.min(1, age * 5) * cl((1.9 - T) / 0.9) * 0.42;
    });
    at(fx, 0.04, () => placePowerDecal(world, 'santa', ground.position, 15, 0.6, 0.3));
  },
  // It goes off like a sack of presents: boxes, peppermints, baubles, splinters of sugar and curls of ribbon, thrown out of a star of light
  impact(fx, g, e) {
    const s = e / 16, q = Math.sqrt(s), Y = -Math.max(0, g.position.y); // (high on a wall: they fall past it to the street)
    cloud(fx, g, 2, glint(NOEL.warm), (i, T, p) => { if (T > 0.13) return; p.y = 3 * s; p.w = p.h = (34 - i * 12 - T * 80) * q; p.r = 0.4 + i * 0.6; p.o = 1 - T * 4; });
    over(cloud(fx, g, 4, burst(NOEL.gold), (i, T, p) => { const k = (T - i * 0.05) / 0.45; if (k < 0 || k > 1) return; p.y = (3 + i * 1.2) * s; p.w = p.h = (17 + (i & 1) * 7) * s * (0.7 + 0.5 * k); p.r = i * 1.1; p.f = 8 + k * 40; p.o = 1 - k * k * 0.6; })).tint(1, NOEL.red);
    const out = (seed, lo, hi, fast = 1) => heave((i) => { const a = i * 2.399 + seed, v = rs(i + seed, 7, 19) * q * fast; return { x: Math.sin(a), y: 1.5 * s, z: Math.cos(a), vx: Math.sin(a) * v, vy: rs(i + seed + 3, 12, 29) * q, vz: Math.cos(a) * v, d: rs(i + seed + 5, 0, 0.08), s: rs(i + seed + 7, lo, hi) * q, life: rs(i + 9, 1.6, 2.4) }; }, Y);
    shards(fx, g, 'gift', 9, WRAP, out(0, 1.7, 3.6)); shards(fx, g, 'giftG', 9, WRAP, out(40, 1.7, 3.6)); shards(fx, g, 'bauble', 8, GILT, out(80, 0.8, 1.4)); shards(fx, g, 'mint', 9, CANDY, out(120, 0.9, 1.6, 1.2));
    shards(fx, g, 'crumb', 22, PAPER, out(160, 1, 2.3, 1.35)); shards(fx, g, 'curl', 14, PAPER, out(200, 1.3, 2.6, 0.9));
    noel.sparks(fx, g, 54, (i, T, p) => { const t = T - rs(i + 1, 0, 0.08), l = rs(i + 4, 0.5, 1.25); if (t < 0 || t > l) return; arc(p, i * 2.399, rs(i, 8, 30) * s, rs(i + 2, 8, 32) * q, 1.5, 34, t); p.w = rs(i + 6, 0.7, 1.6) * q; p.o = 1 - t / l; });
    rime.gusts(fx, g, e * 1.1, 0.02, 1.2, 20, 2 * s, 5, 0.5);
  },
  // Three laughs, on the beat of the one that is heard (its HOs fall at 0.05, 0.78 and 1.5 s), each bigger than the last. With each a hoop
  // of candy rolls out over the street from under him, driving the snow before it; canes stand up behind it, and the bells about him are struck again
  roar(fx, g, R, world) {
    const HO = [0.03, 0.78, 1.5], RUN = 0.9, FAR = [R * 0.82, R * 0.92, R * 1.04], reach = (u, k) => 4 + (FAR[k] - 4) * (1 - Math.pow(1 - cl(u), 2.3)), S = 32;
    for (const [k, t] of HO.entries()) at(fx, t, () => world.bend?.(g.position, FAR[k], 0.01 + 0.002 * k, 0.65));
    over(cloud(fx, g, 6, burst(NOEL.gold), (i, T, p) => { const k = (T - HO[i % 3] - (i > 2 ? 0.05 : 0)) / 0.4; if (k < 0 || k > 1) return; [p.x, p.z] = beyond(g, 9); p.y = 12 + (i % 3) * 3; p.w = p.h = (i > 2 ? 26 : 36) * (1 + (i % 3) * 0.16) * (0.6 + 0.5 * k); p.r = i * 1.4; p.f = 7 + k * 38; p.o = 1 - k * k; }));
    shards(fx, g, 'twist', atLeast(S * 3, 66), CANDY, (i, T, o, m) => {
      const per = Math.floor(m / 3), k = Math.floor(i / per), j = i % per, u = (T - HO[k]) / RUN; if (k > 2 || u <= 0 || u >= 1) return;
      const r = reach(u, k), a = j / per * TAU + k, b = a + TAU / per, w = (0.7 + (0.45 + 0.3 * k) * Math.min(1, u * 4)) * (1 - sm((u - 0.62) / 0.38)), x = Math.sin(a) * r, z = Math.cos(a) * r, dx = Math.sin(b) * r - x, dz = Math.cos(b) * r - z;
      o.position.set(x, w * 0.8 + 0.5 + 1.6 * Math.sin(u * PI), z); o.rotation.set(0, Math.atan2(dx, dz), -T * 15); o.scale.set(w, w, Math.hypot(dx, dz) * 1.03);
    });
    // (and the light each of them gives, seen to both sides of it)
    alive(fx, g, 3, 48, 0xffc050, 6.6, { rise: 0.01, hold: 2.3, fade: 0.2, op: 0.62, energy: 1, scroll: 0.6 }, (s, w, T, v) => { const u = (T - HO[s]) / RUN, r = reach(u, s); return v.set(Math.sin(w * TAU) * r, u > 0 && u < 0.86 && T < fx.solidEnd + 0.2 ? 1.4 + 1.6 * Math.sin(u * PI) : -9, Math.cos(w * TAU) * r); });
    noel.canes(fx, g, [0, 1, 2].flatMap((k) => noel.ring([4, 5, 6][k], R * [0.26, 0.5, 0.76][k], R * [0.36, 0.62, 0.92][k], 7 + k, 11 + k * 1.5, HO[k] + 0.06, 0.24, k * 30 + 4)), 2.5);
    // (they hang about his shoulders, to both sides and behind him as he is seen, never before the lens)
    const swing = (i, T) => HO.reduce((s, t) => (T > t ? Math.sin((T - t) * 8.6 + (i & 1) * PI) * (0.75 + 0.1 * (i % 3)) * Math.exp(-(T - t) * 0.9) : s), 0); // (one swing over and back to a laugh, and struck afresh by the next)
    const place = (i, T, v) => { const [bx, bz] = beyond(g, 1), a = Math.atan2(bx, bz) + (i % 2 ? 1 : -1) * (0.35 + (i >> 1) * 0.42), u = sm(T / 0.4), r = (16 + (i % 3) * 5) * (0.4 + 0.6 * u); return v.set(Math.sin(a) * r, 17 + 9 * u + (i * 5 % 4) * 2.4 + Math.sin(T * 2.2 + i) * 0.6, Math.cos(a) * r); };
    shards(fx, g, 'bell', 8, { ...GILT, air: true }, (i, T, o) => { const u = sm(T / 0.35), out = 1 - sm((T - 2.8) / 0.4), w = swing(i, T), [bx, bz] = beyond(g, 1); place(i, T, o.position); o.rotation.set(0, Math.atan2(bx, bz), w); const s = (3.4 + (i % 3) * 0.7) * u * out + 1e-4; o.position.x += Math.sin(w) * s; o.scale.setScalar(s); });
    over(cloud(fx, g, 8, glint(NOEL.warm), (i, T, p) => { let b = 0; for (const t of HO) { const q = (T - t - 0.05 - (i % 4) * 0.03) / 0.22; if (q > 0 && q < 1) b = Math.sin(q * PI); } b *= shown(fx, T); if (!b) return; place(i, T, _v); p.x = _v.x; p.y = _v.y + 1; p.z = _v.z; p.w = p.h = 13 * b; p.r = 0.3 + i; p.o = b; }));
    for (const [k, t] of HO.entries()) rime.gusts(fx, g, FAR[k], t, 1.35, 20, 7 + k * 2, 6 + k, 0.62);
    rime.squall(fx, g, R, 0, 2.2, 70, 24);
    // the breath of each laugh
    cloud(fx, g, 15, FLURRY, (i, T, p) => { const age = T - HO[i % 3] - 0.03 - rs(i, 0, 0.08), a = i * 2.399, u = age / 0.9; if (age < 0 || u > 1) return; const [bx, bz] = beyond(g, 1), r = 5 + 11 * (1 - (1 - u) ** 2); p.x = bx * r * 0.8 + Math.sin(a) * r * 0.6; p.z = bz * r * 0.8 + Math.cos(a) * r * 0.6; p.y = 25 + age * 7 + rs(i, -2, 2); p.w = 3.4 + age * 8; p.h = p.w * 0.7; p.r = rs(i, -0.5, 0.5); p.f = 6 + u * 44; p.o = Math.min(1, age * 11) * (1 - u) ** 1.3 * 0.5; });
    noel.sparks(fx, g, 48, (i, T, p) => { const t = T - HO[i % 3] - rs(i + 1, 0, 0.06), l = rs(i + 4, 0.5, 1.1); if (t < 0 || t > l) return; arc(p, i * 2.399, R * rs(i, 0.35, 1), rs(i + 2, 8, 26), 6, 30, t); p.w = rs(i + 6, 0.7, 1.5); p.o = 1 - t / l; });
  },
  /** The way of the team (charge): u along the street to where he stops and a little past it, then up over the roofs in a climbing turn to side b. */
  way: (L, b) => (u, v) => { const on = L + 8, w = Math.max(0, u - on); return v.set(b * w * w * 0.0034, w * w * 0.0034, Math.min(u, on) + w * 0.9); },
  // A sleigh of gold light takes him down the street behind five reindeer; when he sets his feet down they go on without him, up over
  // the roofs, and are gone in a fall of stars. (Snowballs as big as cars rolled out behind him: balloons)
  charge(fx, g, L) {
    const run = dashTime(L), when = (z) => z / L * run, OFF = run + 1.15, D = count(5) - 1 + count(5) % 2, S = 7, LEAD = 21 + (D - 1) / 2 * 15;
    // (they turn off to the side the lens looks past him on)
    const side = _v.copy(fxEye).sub(g.position).applyQuaternion(g.quaternion.clone().invert()).x < 0 ? -1 : 1, way = noel.way(L, side);
    const far = (T) => { const t = Math.max(0, T - run * 0.85); return L * Math.min(T / run, 0.85) + 70 * t + 22 * t * t; }; // (how far the sleigh has come)
    /** A place in the team, `ahead` of the sleigh and x to the side, y up: into o.position and o.rotation. */
    const post = (o, T, ahead, x, y) => { const u = far(T) + ahead; way(u + 1.5, _w); way(u - 1.5, _v); _w.sub(_v); const yaw = Math.atan2(_w.x, _w.z), pitch = Math.atan2(_w.y, Math.hypot(_w.x, _w.z)); way(u, o.position); o.position.x += Math.cos(yaw) * x; o.position.z -= Math.sin(yaw) * x; o.position.y += y; o.rotation.set(-pitch, yaw, 0); };
    const row = (d) => (d + 1) >> 1, ahead = (d) => 21 + ((D - 1) / 2 - row(d)) * 15, abreast = (d) => (d ? (d % 2 ? 4.6 : -4.6) : 0), size = (T, d) => S * sm(T / 0.14 + 0.2) * (1 - sm((T - OFF - row(d) * 0.05) / 0.3)), beat = (d, T) => T * 17 + d * 1.3;
    shards(fx, g, 'deer', 5, HALO, (d, T, o) => { if (d >= D || T > OFF + 0.6) return; const s = size(T, d), ph = beat(d, T); post(o, T, ahead(d), abreast(d), Math.max(0, Math.sin(ph + 0.6)) * 1.3); o.rotation.x += 0.13 * Math.sin(ph); o.scale.setScalar(s + 1e-4); });
    shards(fx, g, 'hoof', atLeast(10, 2 * D), HALO, (i, T, o) => {
      const d = i >> 1, hind = i & 1; if (d >= D || T > OFF + 0.6) return;
      const s = size(T, d), ph = beat(d, T); post(o, T, ahead(d), abreast(d), Math.max(0, Math.sin(ph + 0.6)) * 1.3);
      // (its hips: up off the ground and before or behind its middle, turned as it is)
      const p = o.rotation.x + 0.13 * Math.sin(ph), y = 0.98 * s, z = (hind ? -0.42 : 0.4) * s, h = Math.cos(p) * z + Math.sin(p) * y; o.position.y += Math.cos(p) * y - Math.sin(p) * z; o.position.x += Math.sin(o.rotation.y) * h; o.position.z += Math.cos(o.rotation.y) * h;
      o.rotation.x = p + (hind ? 0.15 : -0.2) - 0.85 * Math.sin(ph + (hind ? 2.7 : 0)); o.scale.setScalar(s + 1e-4);
    });
    shards(fx, g, 'sleigh', 1, HALO, (i, T, o) => { if (i || T > OFF + 0.6) return; post(o, T, 0, 0, 0.2); o.scale.setScalar(9.4 * sm(T / 0.14 + 0.2) * (1 - sm((T - OFF - 0.15) / 0.3)) + 1e-4); });
    // the reins, and the two grooves of light its runners leave in the street
    alive(fx, g, 2, 18, NOEL.gold, 0.7, { rise: 0.01, hold: OFF - 0.05, fade: 0.2, energy: 1, scroll: 1.5 }, (s, w, T, v) => { post(_o, T, 9 + w * (LEAD - 10), (s ? 1 : -1) * (5.4 - 3.6 * w), 9.5 + 1.2 * w - 2.2 * Math.sin(w * PI)); if (T > fx.solidEnd + 0.2) _o.position.y = -40; return v.copy(_o.position); });
    ribbon(fx, g, [-1, 1].map((s) => Array.from({ length: 13 }, (_, j) => [s * 6.9, 0.45, j / 12 * (L + 12) - 4])), NOEL.gold, 2.2, { rise: run * 1.15, hold: 1.1, fade: 0.7, energy: 1 });
    if (!isMobile) flash(fx, fx.world, g, 5, NOEL.amber, 80, 55, 0, 0.08, run, 0.7, L * 0.7);
    const spill = (seed) => heave((i) => { const late = i % 4 === 3, d = late ? run + rs(i + seed, 0.1, 0.8) : when(rs(i + seed, 0, 1) * L) + 0.02, k = i % 2 ? 1 : -1; way(far(d) - 9, _v); return { x: _v.x + k * 4, y: _v.y + 6, z: _v.z, vx: k * rs(i + seed + 1, 5, 14), vy: rs(i + seed + 2, 8, 19), vz: rs(i + seed + 3, -4, 9), d, s: rs(i + seed + 4, 1.8, 3.5), life: rs(i + 7, 1.6, 2.2) }; });
    shards(fx, g, 'gift', 12, PAPER, spill(0)); shards(fx, g, 'giftG', 12, PAPER, spill(50));
    cloud(fx, g, 1, glint(NOEL.warm), (i, T, p) => { p.y = 4; p.w = p.h = 30 - T * 60; p.r = 0.3; p.o = T < 0.12 ? 1 - T * 4 : 0; });
    // (the first of them has the nose)
    over(cloud(fx, g, 1, glint(NOEL.red), (i, T, p) => { if (i || T > OFF + 0.2) return; post(_o, T, ahead(0) + S * 1.25, 0, S * 1.6); p.x = _o.position.x; p.y = _o.position.y; p.z = _o.position.z; p.w = p.h = 6.5 + Math.sin(T * 9); p.r = 0.2; p.o = 0.95 * shown(fx, T); }));
    over(cloud(fx, g, 14, wisp(0xffd68a), (i, T, p) => { const t0 = rs(i, 0, run), t = T - t0; if (t < 0 || t > 0.5) return; const k = i % 2 ? 1 : -1; p.x = k * (5 + t * 9); p.z = far(t0) - 4 - t * 12; p.y = 2 + rs(i + 3, 0, 7) + t * 5; p.w = 11 + t * 10; p.h = 5 + t * 6; p.r = laid(k * 0.3, 0.15, -1, LAY.ACROSS); p.f = (T * 40 + i * 9) % 63; p.o = env(t, 0, 0.05, 0.16, 0.5) * 0.6; }));
    // (the light they give: soft, about each of them)
    over(cloud(fx, g, D + 1, ball(NOEL.amber), (i, T, p) => { if (i > D || T > OFF + 0.35) return; post(_o, T, i < D ? ahead(i) : 0, i < D ? abreast(i) : 0, i < D ? 8 : 5); p.x = _o.position.x; p.y = _o.position.y; p.z = _o.position.z; p.w = p.h = (i < D ? 21 : 27) + Math.sin(T * 11 + i) * 1.5; p.o = (i < D ? 0.42 : 0.24) * shown(fx, T) * Math.min(1, T * 8) * (1 - sm((T - OFF) / 0.35)); }));
    // the snow it throws up to both sides (each clump leaps, curls over outward and falls)
    cloud(fx, g, 56, FLURRY, (i, T, p) => { const c = i >> 2, k = c % 2 ? 1 : -1, z = (c + 0.5) / 14 * (L + 6), m = rs(i + 4, 0.65, 1.3), age = T - when(z) - (i & 3) * 0.035, l = 1.15 * m; if (age < 0 || age > l) return; const u = age / l; p.w = (3.6 + age * 8) * m; p.h = p.w * (0.85 - 0.3 * u); p.x = k * (6 + 17 * m * (1 - Math.exp(-age * 2.6))); p.z = z - age * 3; p.y = Math.max(p.h * 0.34, 1.5 + 21 * m * age - 17 * age * age); p.r = -k * age * 1.1 + rs(i + 6, -0.4, 0.4); p.f = Math.min(60, 5 + u * 48); p.o = Math.min(1, age * 14) * Math.pow(1 - u, 0.8) * 0.78; });
    // stars off the runners, and the fall of them behind the sleigh as it climbs
    noel.sparks(fx, g, 110, (i, T, p) => {
      const low = i % 3 === 0, t0 = low ? rs(i + 3, 0, run) : run * 0.5 + (OFF + 0.35 - run * 0.5) * rs(i + 3, 0, 1), t = T - t0, l = rs(i + 5, 0.6, 1.2); if (t < 0 || t > l || t0 > fx.solidEnd) return;
      const k = i % 2 ? 1 : -1; way(far(t0) + (low ? 0 : rs(i + 9, -14, LEAD)), _v); p.x = _v.x + k * (low ? 7 + rs(i, 6, 22) * t : rs(i + 6, 0, 7) + 3 * t); p.z = _v.z + rs(i + 2, 2, 16) * t; p.y = Math.max(0.3, _v.y + (low ? 1 + rs(i + 7, 9, 24) * t - 17 * t * t : rs(i + 7, 0, 9) - 7 * t * t)); p.w = rs(i + 6, 1, 2.6); p.o = 1 - t / l;
    });
  },
  // A forest of firs grows out over the city, wave behind wave, all their lamps lit; presents rain into it, faster and faster, and burst;
  // and last the great one comes down beyond him, strains at its ribbon, and goes off
  ult(fx, g, R, world) {
    const short = fx.solid < 1, N = 18, FALL = 0.62, M = Math.min(N * 2, 2 * count(N)), BIG = { t0: short || world.arena ? 99 : 2.15, // (a title match has no time for it, and films it from the ground)
      fall: 0.6, s: 27, x: 34, z: -44 }, heart = new THREE.Group(), HIT = BIG.t0 + BIG.fall, POP = HIT + 0.42;
    at(fx, 0.14, () => world.bend?.(g.position, R, 0.022, 0.95));
    at(fx, BIG.t0 - 0.25, () => { const [x, z] = beyond(g, 1); BIG.x = x * 46 - z * 34; BIG.z = z * 46 + x * 34; heart.position.set(BIG.x, 0, BIG.z); heart.updateMatrixWorld(true); }); // (where the lens sees it past him, to the right: straight behind him his back hid it)
    at(fx, HIT, () => { _v.set(BIG.x, 0, BIG.z).add(g.position); world.bend?.(_v, 46, 0.012, 0.5); world.shake?.(0.5, 0.35); });
    at(fx, POP, () => { _v.set(BIG.x, 0, BIG.z).add(g.position); world.bend?.(_v, R, 0.02, 0.9); world.shake?.(0.6, 0.5); });
    cloud(fx, g, 2, glint(NOEL.warm), (i, T, p) => { const t = T - (i ? POP : 0.14), l = i ? 0.3 : 0.16; if (t < 0 || t > l) return; if (i) { p.x = BIG.x; p.z = BIG.z; } p.y = i ? 16 : 22; p.w = p.h = i ? 120 - t * 200 : 84 - t * 200; p.r = 0.3; p.o = 1 - t / l * 0.7; });
    g.add(heart); flash(fx, world, heart, 16, NOEL.gold, 800, 150, POP, 0.04, 0.16, 0.9);
    const sky = over(cloud(fx, g, 7, burst(NOEL.gold), (i, T, p) => {
      if (i < 3) { const k = (T - 0.14 - i * 0.07) / 0.52; if (k < 0 || k > 1) return; [p.x, p.z] = beyond(g, 10); p.y = 20 + i * 5; p.w = p.h = (62 + i * 16) * (0.6 + 0.55 * k); p.r = i * 1.2; p.f = 7 + k * 38; p.o = 1 - k * k; return; }
      const k = (T - POP - (i - 3) * 0.06) / 0.6; if (k < 0 || k > 1) return; p.x = BIG.x; p.z = BIG.z; p.y = 13 + (i - 3) * 5; p.w = p.h = [74, 56, 88, 46][i - 3] * (0.55 + 0.55 * Math.sqrt(k)); p.r = i * 1.2; p.f = 7 + k * 40; p.o = 1 - k * k;
    }));
    for (const i of [4, 6]) if (i < sky.n) sky.tint(i, NOEL.red);
    // ---- the forest
    const firs = [...noel.ring(9, R * 0.22, R * 0.42, 10, 18, 0.22, 0.25, 1), ...noel.ring(12, R * 0.45, R * 0.72, 14, 26, 0.45, 0.35, 21), ...noel.ring(13, R * 0.75, R, 16, 32, 0.75, 0.4, 41)].map((q, i) => ({ ...q, tilt: q.tilt * 0.25, w: q.h * rs(i + 77, 0.82, 1.12) }));
    breach(fx, g, firs.map((q) => ({ ...q, w: 6 })), { tint: SNOWDUST, per: 1, foot: 0.3 });
    const END = 4.2, shook = (T, t, i, k) => (T > t ? Math.exp((t - T) * 3) * Math.sin((T - t) * 15 + i) * k : 0), sway = (i, T) => Math.sin(T * 1.6 + i) * 0.012 + shook(T, HIT, i, 0.05) + shook(T, POP, i, 0.08);
    shards(fx, g, 'fir', firs.length, TREE, (i, T, o) => { const q = firs[i]; if (q) erupt(o, q.x, q.z, q.a, q.tilt + sway(i, T), q.w, q.h, T, q.d, 0.24, END + q.d * 0.3, 0.6); });
    // (its star, and lights that wink on its boughs)
    const lit = (i, T) => { const q = firs[i]; return !q || T < q.d + 0.2 || T > END + q.d * 0.3 - 0.45 ? 0 : headroom(g.position.x + q.x, g.position.z + q.z, q.h) * fx.solid * shown(fx, T); }; // (as tall as the firs themselves: in a finisher their stars hung on in the air)
    over(cloud(fx, g, firs.length, glint(NOEL.warm), (i, T, p) => { const c = lit(i, T); if (!c) return; const q = firs[i]; p.x = q.x + Math.sin(q.a) * q.tilt * q.h; p.z = q.z + Math.cos(q.a) * q.tilt * q.h; p.y = q.h * 1.03 * c; p.w = p.h = q.h * (0.3 + 0.1 * Math.sin(T * 5 + i * 2) + 0.7 * Math.exp(-(T - q.d - 0.2) * 7) + (T > POP ? 0.35 * Math.exp((POP - T) * 2.5) : 0)) * c * sm((Math.hypot(g.position.x + q.x - fxEye.x, g.position.z + q.z - fxEye.z) - 14) / 50); p.r = 0.12 * Math.sin(T * 2 + i); p.o = 0.8; }));
    const lamps = over(cloud(fx, g, firs.length * 4, glow(NOEL.warm), (i, T, p) => { const j = i % firs.length, c = lit(j, T); if (!c) return; const q = firs[j], t = i * 3 % 5, a = i * 2.399, r = q.w * (0.45 - 0.076 * t) * 0.97; p.x = q.x + Math.sin(a) * r * c; p.z = q.z + Math.cos(a) * r * c; p.y = q.h * (0.085 + 0.157 * t) * c; p.w = (1.5 + (T > POP ? 1.6 * Math.exp((POP - T) * 2) : 0)) * (0.5 + 0.5 * Math.sin(T * rs(i + 5, 4, 9) + i)); p.o = 1; }));
    for (let i = 0; i < lamps.n; i++) lamps.tint(i, [NOEL.gold, NOEL.red, NOEL.gold, NOEL.amber][i % 4]);
    // ---- the presents (red the even ones, green the odd): each comes down, squashes, and most of them burst where they lie
    // (more of them where the lens looks than behind it)
    const [ax, az] = beyond(g, 1), ahead = Math.atan2(ax, az), box = Array.from({ length: N * 2 }, (_, j) => { const u = rs(j + 30, 0, 1), a = ahead + (j & 2 ? 1 : -1) * PI * u ** 1.7, r = R * Math.sqrt(0.07 + 0.8 * ((j * 7 % (N * 2)) + 0.5) / (N * 2)), t0 = (0.42 + 1.75 * Math.pow((j + rs(j, 0, 0.6)) / (N * 2), 0.66)) * (short ? 0.3 : 1); return { x: Math.sin(a) * r, z: Math.cos(a) * r, t0, hit: t0 + FALL, s: rs(j + 6, 4, 7.6), pop: j % 4 === 3 || j >= M ? 9 : t0 + FALL + rs(j + 9, 0.1, 0.5) }; });
    const drop = (o, T, q, fall, s, i, pop, end) => {
      const u = (T - q.t0) / fall; if (u < 0 || T > pop + 0.1) return;
      const h = T - q.t0 - fall, y = u < 1 ? 95 * (1 - u * u) : Math.abs(Math.sin(Math.min(1, h * 3) * PI)) * 0.13 * s * Math.exp(-h * 3), sq = h > 0 ? 1 - 0.34 * Math.exp(-h * 9) * Math.cos(h * 24) : 1.08, k = s * (1 + 0.35 * sm((T - pop) / 0.1)) * (1 - sm((T - end) / 0.4)) * (T > pop + 0.06 ? 0.001 : 1), v = Math.max(0, 1 - u);
      o.position.set(q.x, s * 0.4 * sq + y, q.z); o.rotation.set(v * rs(i, -4, 4), i * 1.7 + v * 3, v * rs(i + 3, -3, 3)); o.scale.set(k * (2 - sq), k * sq, k * (2 - sq));
    };
    // (and those that were in the great one)
    const spill = heave((i) => { const a = i * 2.399, v = rs(i, 14, 44); return { x: BIG.x, y: 14, z: BIG.z, vx: Math.sin(a) * v, vy: rs(i + 3, 26, 52), vz: Math.cos(a) * v, d: POP + rs(i + 5, 0, 0.06), s: rs(i + 7, 3.4, 6.4), life: 9 }; }), late = (o, T) => o.scale.multiplyScalar(1 - sm((T - 4.55) / 0.4) + 1e-4);
    shards(fx, g, 'gift', N + 9, WRAP, (i, T, o) => {
      if (i > N) { if (T > POP) { spill(i - N, T, o); late(o, T); } return; }
      if (i) { const q = box[(i - 1) * 2]; if (q) drop(o, T, q, FALL, q.s, i, q.pop, 4.2); return; }
      // (the great one shakes harder and harder before it goes)
      drop(o, T, BIG, BIG.fall, BIG.s, 0.4, POP, 9); if (T > HIT + 0.1 && T < POP) { const e = cl((T - HIT) / 0.42); o.rotation.z = Math.sin(T * 60) * 0.07 * e; o.rotation.x = Math.cos(T * 53) * 0.05 * e; o.scale.multiplyScalar(1 + 0.1 * e * e); }
    });
    shards(fx, g, 'giftG', N + 8, WRAP, (i, T, o) => { if (i >= N) { if (T > POP) { spill(i - N + 9, T, o); late(o, T); } return; } const q = box[i * 2 + 1]; if (q) drop(o, T, q, FALL, q.s, i + 40, q.pop, 4.2); });
    const spent = (t) => t > fx.solidEnd + 0.2; // (M: as many as a slow machine has bursts for, the rest lie there; spent: put away before its time came. Nothing goes off where nothing lies)
    over(cloud(fx, g, N * 2, burst(NOEL.gold), (i, T, p) => { const q = box[i], k = q && i < M && !spent(q.pop) ? (T - q.pop) / 0.4 : -1; if (k < 0 || k > 1) return; p.x = q.x; p.z = q.z; p.y = q.s * 0.7; p.w = p.h = q.s * 3.1 * (0.6 + 0.5 * k); p.r = i; p.f = 8 + k * 40; p.o = 1 - k * k; }));
    noel.sparks(fx, g, 190, (i, T, p) => {
      if (i % 3 === 0) { const t = T - POP - rs(i, 0, 0.12), l = rs(i + 4, 0.9, 1.7); if (t < 0 || t > l) return; arc(p, i * 2.399, rs(i, 6, 52), rs(i + 2, 26, 62), 12, 34, t); p.x += BIG.x; p.z += BIG.z; p.w = rs(i + 6, 1, 2.4); p.o = 1 - t / l; return; }
      const j = i % (N * 2), q = box[j], t = T - q.pop, l = rs(i + 4, 0.5, 1); if (j >= M || t < 0 || t > l || spent(q.pop)) return; arc(p, i * 2.399, rs(i, 5, 17), rs(i + 2, 12, 28), q.s * 0.5, 34, t); p.x += q.x; p.z += q.z; p.w = rs(i + 6, 0.8, 1.7); p.o = 1 - t / l;
    });
    // curls of ribbon out of every one that bursts, a third of them out of the great one, and its stars
    shards(fx, g, 'curl', 66, PAPER, (i, T, o) => {
      const big = i % 3 === 0, j = i % (N * 2), q = big ? BIG : box[j], t = T - (big ? POP : q.pop), l = rs(i + 5, 1.1, 1.8); if ((!big && j >= M) || t < 0 || t > l) return;
      const k = (1 - Math.exp(-t * 2)) / 2, a = i * 2.399, v = big ? rs(i, 10, 60) : rs(i, 6, 18), y = (big ? 14 : q.s * 0.5) + (big ? rs(i + 2, 40, 90) : rs(i + 2, 16, 34)) * k - 6 * t * t - 5 * t; if (y < 0.3) return;
      o.position.set(q.x + Math.sin(a) * v * k + Math.sin(t * 5 + i), y, q.z + Math.cos(a) * v * k); o.rotation.set(t * rs(i, 3, 8) + i, t * 5, t * rs(i + 1, -4, 4)); o.scale.setScalar((big ? rs(i + 7, 3, 5.4) : rs(i + 7, 1.6, 3)) * Math.min(1, t * 10) * (1 - sm((t - l + 0.35) / 0.35)));
    });
    shards(fx, g, 'noelStar', 18, { ...GILT, air: true }, (i, T, o) => { const t = T - POP - 0.02, l = rs(i + 5, 1.1, 1.7); if (t < 0 || t > l) return; const k = (1 - Math.exp(-t * 2.2)) / 2.2, a = i * 2.399, v = rs(i, 14, 74); o.position.set(BIG.x + Math.sin(a) * v * k, Math.max(1, 14 + rs(i + 2, 50, 104) * k - 9 * t * t), BIG.z + Math.cos(a) * v * k); o.rotation.set(0.2 * Math.sin(t * 4 + i), t * rs(i + 3, 3, 6) + i, t * 2); o.scale.setScalar(rs(i + 7, 1.6, 3.4) * Math.min(1, t * 9) * (1 - sm((t - l + 0.4) / 0.4))); });
    // (a ring of light over the ground as it breaks out, and another off the great one)
    alive(fx, g, 1, 56, NOEL.gold, 6, { t0: 0.14, rise: 0.01, hold: POP + 0.5, fade: 0.2, energy: 1, scroll: 0.5 }, (s, w, T, v) => { const big = T >= POP, u = (T - (big ? POP : 0.14)) / 0.75, r = 8 + (R * 0.95 - 8) * (1 - (1 - cl(u)) ** 2.4); return v.set((big ? BIG.x : 0) + Math.sin(w * TAU) * r, u > 0 && u < 0.92 ? 0.9 : -12, (big ? BIG.z : 0) + Math.cos(w * TAU) * r); });
    // ---- snow: thrown up as it breaks out, where each present lands, where the great one does; and driving over all of it, thinly
    rime.gusts(fx, g, R, 0.14, 1.5, 36, 10, 8, 0.66); rime.whiteout(fx, g, R, 0.6, 4.7, 40, Math.sin(0.7), Math.cos(0.7));
    cloud(fx, g, N * 4, FLURRY, (n, T, p) => {
      const i = n >> 1; if (n & 1) { const age = T - HIT - rs(i, 0, 0.06), u = age / 1.3; if (age < 0 || u > 1) return; const a = i * 2.399, r = 10 + 34 * (1 - (1 - u) ** 2.2) * rs(i + 3, 0.75, 1.1); p.w = 7 + 11 * u; p.h = p.w * 0.62; p.x = BIG.x + Math.sin(a) * r; p.z = BIG.z + Math.cos(a) * r; p.y = p.h * 0.36 + 9 * Math.sin(u * PI) * rs(i + 5, 0.2, 1); p.r = rs(i, -0.4, 0.4); p.f = 6 + u * 48; p.o = Math.min(1, age * 12) * (1 - u) * 0.75; return; }
      const q = box[i], age = q && !spent(q.hit) ? T - q.hit : -1, u = age / 0.9; if (age < 0 || u > 1) return; p.x = q.x; p.z = q.z; p.w = q.s * (1.6 + 1.9 * Math.sqrt(u)); p.h = p.w * 0.42; p.y = p.h * 0.35; p.r = rs(i, -0.2, 0.2); p.f = 6 + u * 46; p.o = Math.min(1, age * 16) * (1 - u) * 0.7;
    });
  },
};

const ELEMENTS = { cindervault: cinder, brineveil: brine, rimehorn: rime, vesperax: vesp, thornwake: thorn, ferrumaw: ferr, santa: noel };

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
  santa: { light: 0xffc66a, haze: 0xe8f0fa, hazeOp: 0.26, motes: [0xffffff, 0xffffff, 0xffd27a, 0xff6a50, 0x66e07a], rise: -3.6, size: 1, sway: 2.4, twinkle: 3.4, mark: false },
  gorrak: { light: 0x8cff8c, haze: 0x4a5a44, hazeOp: 0.3, motes: [0xaaffaa, 0x66ff66], rise: 3.5, size: 1.1, fires: 6, mark: true },
  tridon: { light: 0x9fe8ff, haze: 0x56606c, hazeOp: 0.2, motes: [0xd2f8ff, 0x5fe3ff], rise: 1.5, size: 0.8, twinkle: 12, arcs: 8, mark: true },
  mecha: { light: 0xff8844, haze: 0x3c3836, hazeOp: 0.32, motes: [0xffb060, 0xff5a3a], rise: 4.5, size: 1.0, fires: 10, mark: true },
};
const AFTER_LIFE = 7.5;

// ---- Ground marks -------------------------------------------------------------------------
// What a power leaves on the street: its element's mark (assets/vfx/power_decal_*: RGB the
// glowing pattern, A the stain under it), spreading out from the centre white-hot, cooling
// to a low ember glow, then fading with its stain. One pooled quad each, one program.
const DECALS = {
  cindervault: { tex: 'cinder', stain: 0x0b0705, op: 0.9, hot: 3.2, ember: 0.3, cool: 3.4, core: 0.6 },
  brineveil: { tex: 'brine', stain: 0x08181c, op: 0.62, hot: 1.0, ember: 0.35, cool: 5, warp: 0.16, broken: 1 },
  rimehorn: { tex: 'rime', stain: 0xb4cce0, op: 0.38, hot: 0.75, ember: 0.3, cool: 7 },
  vesperax: { tex: 'vesp', tint: 0xc04cff, stain: 0x10071a, op: 0.72, hot: 1.7, ember: 0.28, cool: 4, core: 1, warp: 0.07, broken: 0.7 },
  thornwake: { tex: 'thorn', stain: 0x161006, op: 0.8, hot: 1.5, ember: 0.6, cool: 8 },
  ferrumaw: { tex: 'ferr', tint: 0xff8a2a, stain: 0x0d0b0c, op: 0.72, hot: 2.4, ember: 0.3, cool: 4 },
  santa: { tex: 'rime', stain: 0xb8c8da, op: 0.4, hot: 0.8, ember: 0.3, cool: 6 },
  // (core: how much of the pattern's white-hot middle is taken out, warp / broken: how far it is pushed out of true and
  //  torn, which vesp's disc of light and brine's three neat hexagons of foam needed)
  // (the three originals borrow a pattern, in their own colour)
  gorrak: { tex: 'cinder', tint: 0x7dff8c, stain: 0x070b06, op: 0.9, hot: 2.1, ember: 0.28, cool: 4, core: 0.5 },
  tridon: { tex: 'cinder', tint: 0x7fd8ff, stain: 0x080c12, op: 0.75, hot: 1.9, ember: 0.22, cool: 3.2, core: 0.75, warp: 0.05 }, // (forks: the blades' broken rings were a magic circle)
  mecha: { tex: 'cinder', stain: 0x0b0705, op: 0.9, hot: 1.7, ember: 0.24, cool: 2, core: 0.9, broken: 0.5 }, // (a burn with embers in it: at full heat her rockets opened a volcano)
};
// The sheets a kaiju's powers draw with: its mark (DECALS) and the surface tiles of the matter
// its moves throw up (the `tex` of BASALT, ICEMAT, AMETHYST, ROOT / THORN, SCRAP above; gorrak's
// own roar and stomp throw basalt). vfx.js loads these per kaiju, not at boot: keep this table in
// step with the moves. A sheet missing from it still loads, on its first use (vfx.flipTexture),
// and that one effect is drawn plain until it is in.
const MATTER = { cindervault: ['basalt'], brineveil: ['water'], rimehorn: ['ice'], vesperax: ['amethyst'], thornwake: ['bark'], ferrumaw: ['iron'], gorrak: ['basalt'] };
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
const DECAL_GRID = isMobile ? 14 : 30; // cells a side: each corner asks the level whether it is over water, and how the ground lies there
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
 *  long it takes to reach its rim; hole: it lies in a crater, and must not hide it: it flares and is gone in a few seconds,
 *  with hardly a stain). Re-heats a fresh mark of the same kind under it instead. */
function placePowerDecal(world, variant, pos, R, strength = 1, spread = 0.45, hole = false) {
  if (world?.mini > 0) return placePowerDecal(world.real, variant, new THREE.Vector3(pos.x, pos.y, pos.z).multiplyScalar(world.mini), Math.max(1.01, R * world.mini), strength, spread, hole);
  const D = DECALS[variant], map = D && flipTexture(`power_decal_${D.tex}`);
  if (!map || !world?.scene || !(R > 1) || pos.y > 6) return null;
  for (const d of _decals) {
    if (!d.on || d.variant !== variant || d.hole !== hole || d.age > d.life - d.fade) continue;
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
  Object.assign(d, { on: true, variant, D, R, strength, spread, age: 0, heatAge: 0, yaw, ground: world.ground || null, laid: -1, turn: _decals.indexOf(d) % 6, hole, life: hole ? 7 : DECAL_LIFE, fade: hole ? 5 : DECAL_FADE });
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
/** A mark lies in the crater it was made with: its corners follow the ground down, as long as that is still moving. */
function _drape(d) {
  const G = d.ground && d.ground.field ? d.ground : null;
  if (!G || !d.mesh.visible || (d.age > 0.7 && (d.turn = (d.turn + 1) % 6))) return; // (by turns: nine of them under fire were a thousand corners each, every frame)
  const now = G.state ? G.state(d.mesh.position.x, d.mesh.position.z, d.R * 1.42) : -1;
  if (now >= 0 && now === d.laid) return;
  d.laid = now;
  const P = d.mesh.geometry.attributes.position, n = DECAL_GRID + 1, c = Math.cos(d.yaw) * d.R, s = Math.sin(d.yaw) * d.R, px = d.mesh.position.x, pz = d.mesh.position.z;
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) { const x = P.getX(i), z = P.getZ(i), h = G.heightAt(px + x * c + z * s, pz - x * s + z * c); P.setY(i, h ? h + 0.05 : 0); }
  P.needsUpdate = true;
}
function _tickDecal(d, dt) {
  d.age += dt; d.heatAge += dt;
  _drape(d);
  if (d.age >= d.life) { d.on = false; d.mesh.visible = false; return; }
  const u = d.mesh.material.uniforms, D = d.D, out = cl((d.life - d.age) / d.fade);
  u.reveal.value = sm(d.age / d.spread) * 1.3;
  u.glow.value = (D.ember + (D.hot - D.ember) * Math.exp(-d.heatAge / D.cool)) * d.strength * out;
  u.cool.value = sm(d.heatAge / (D.cool * 1.6));
  u.stainOp.value = D.op * (d.hole ? 0.3 : Math.min(1, 0.55 + 0.45 * d.strength)) * out;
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
  for (const d of _decals) { d.on = false; d.ground = null; d.mesh.visible = false; d.mesh.frustumCulled = true; d.mesh.parent && d.mesh.parent.remove(d.mesh); } // (ground: the old city's)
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
// Gorrak's fire: deep emerald outside, his green, a sour yellow-green in what flies off it, white only in the heart
const ATOM = { deep: 0x18c44a, body: 0x4dff62, acid: 0xb6ff52, core: 0xdcffd0 };
// ---- What Tridon and Mechra need besides: their colours, bolts, and what a bolt does where it strikes ----
const VOLT = { deep: 0x2a9cff, arc: 0x58ccff, pale: 0xaeeaff };
const fireball = (color = 0xffffff) => ({ sheet: 'explosion_fireball_8x8', color }); // (fire that rolls out, cools and is its own smoke: plays once)
/** A bolt from a to b (world). o: vfx.js's own wishes for it: wide, jag, forks, sway, turns, phase, floor. */
const voltBolt = (world, a, b, color, life, o) => { const e = vfx.spawn('chainLightning', { world, a, b, color, life, segs: 12, ...o }); if (e) world.effects.push(e); };
/** Whether the lens is in the kaiju's own head (what plays over its back would go through it). */
const ownEyes = (p) => Math.hypot(fxEye.x - p.x, fxEye.z - p.z) < 14 && Math.abs(fxEye.y - p.y) < 45;
/** Where bolts land: pts [{ x, y, z, t, s }] in the world, each at its own time t and of its own size s. A star and a crack of light,
 *  sparks thrown clear, arcs that crawl away along the street, a burn, and a little smoke off it. (They struck and left nothing.) */
function struck(fx, world, pts, { per = 9, crawl = 2, burn = true, vapour = 2 } = {}) {
  const n = pts.length, root = fx.mesh, wet = typeof world.isWater === 'function' ? world.isWater : null;
  if (!n) return;
  for (const q of pts) q.wet = !!(wet && q.y < 2 && wet(q.x, q.z));
  cloud(fx, root, n, glint(VOLT.pale), (i, T, p) => {
    const q = pts[i % n], age = T - q.t; if (age < 0 || age > 0.12) return;
    p.x = q.x; p.y = q.y + 1.4 * q.s; p.z = q.z; p.w = 24 * q.s * (1 - age * 4); p.h = p.w * 0.8; p.r = 0.14; p.o = 1 - age / 0.13;
  });
  cloud(fx, root, n * 2, burst(VOLT.arc), (i, T, p) => { // (as far as it still holds together: its last third is loose petals)
    const q = pts[i % n], late = i >= n, age = T - q.t - (late ? 0.05 : 0), u = age / (late ? 0.5 : 0.34); if (u < 0 || u > 1) return;
    p.w = p.h = (late ? 15 : 10) * q.s * (0.6 + 0.6 * Math.sqrt(u)); p.x = q.x; p.y = q.y + p.h * (late ? 0.1 : 0.16); p.z = q.z; p.r = i * 1.7; p.f = 10 + u * 26; p.o = 1 - u * u;
  });
  cloud(fx, root, n * per, glow(VOLT.pale), (i, T, p) => {
    const q = pts[i % n], age = T - q.t, l = rs(i + 3, 0.35, 0.85); if (age < 0 || age > l) return;
    arc(p, rs(i + 9, 0, TAU), rs(i + 11, 9, 34) * q.s, rs(i + 13, 6, 25) * Math.sqrt(q.s), 0.8, 48, age);
    p.x += q.x; p.y += q.y; p.z += q.z; p.w = rs(i + 15, 0.7, 1.5) * Math.sqrt(q.s); p.o = cl(1.3 * (1 - age / l));
  });
  if (vapour) {
    const s = cloud(fx, root, n * vapour, smoke(0x8f98a4, 0.9), (i, T, p) => {
      const q = pts[i % n], age = T - q.t - 0.05 - rs(i, 0, 0.1); if (age < 0 || age > 1.7) return;
      const a = i * 2.399, k = q.wet ? 1.5 : 1;
      p.x = q.x + Math.sin(a) * (0.8 + age * 2.4) * q.s; p.z = q.z + Math.cos(a) * (0.8 + age * 2.4) * q.s; p.w = p.h = (2.6 + age * 5.5) * q.s * k; p.y = q.y + p.h * 0.36 + age * 4;
      p.f = Math.min(62, 8 + age * 30); p.o = Math.min(1, age * 12) * cl((1.7 - age) / 1.2) * 0.5;
    });
    for (let i = 0; i < s.n; i++) if (pts[i % n].wet) s.tint(i, 0xe6f2f8, 1.5);
  }
  pts.forEach((q, k) => {
    if (q.y > 3) return;
    at(fx, q.t, () => { if (q.wet) { if (k < 4) world.water?.splash?.(q.x, q.z, 1.5, 'power'); } else if (burn) placeScorch(world, new THREE.Vector3(q.x, 0.2, q.z), 3.4 * q.s); });
    for (let j = 0; j < (isMobile ? Math.min(1, crawl) : crawl); j++) at(fx, q.t + 0.03 + j * 0.09, () => {
      const a = rs(k * 7 + j * 3 + 41, 0, TAU) + j * 2.4, d = rs(k * 5 + j + 71, 7, 15) * q.s;
      voltBolt(world, new THREE.Vector3(q.x, q.y + 0.6, q.z), new THREE.Vector3(q.x + Math.sin(a) * d, q.y + 0.5, q.z + Math.cos(a) * d), j % 2 ? VOLT.deep : VOLT.arc, 0.26 + 0.1 * j, { wide: 0.75, jag: 0.15, forks: 0.4, floor: q.y + 0.35 });
    });
  });
}
/** REDUCE FLASHING, or a machine set to less motion: a storm then strikes no more than three times a second. */
const calm = () => (typeof document !== 'undefined' && !!document.body?.classList?.contains('reduce-flash')) || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
/** One lamp for a row of strikes: it goes to each as it lands (pts as above; up: how high over it). */
function strobe(fx, world, pts, up, color, candela, dist, cool = 8) {
  let light = null, seq = 0, on = -1;
  fx.layers.push((T) => {
    let k = -1;
    for (let i = 0; i < pts.length; i++) if (T >= pts[i].t && (k < 0 || pts[i].t > pts[k].t)) k = i;
    if (k < 0) return;
    if (k !== on) {
      // (an ultimate brings down a street, and every blast of that takes a lamp: this one is asked for again if it was)
      if (!light || light._seq !== seq) { light = acquirePooledLight(world.scene); seq = light._seq = (light._seq || 0) + 1; light.color.set(color); light.distance = dist; }
      on = k; light.position.set(pts[k].x, pts[k].y + up, pts[k].z);
    }
    if (light._seq !== seq) return;
    light.intensity = candela * (pts[k].s || 1) * Math.exp(-(T - pts[k].t) * cool);
  });
  fx.onEnd.push(() => { if (light && light._seq === seq) { light.intensity = 0; light.color.setHex(0xffaa33); } });
}
// ---- (end of theirs) ----
const ORIGINALS = {
  gorrak: {
    // PRIMAL ROAR: the street splits, burns green in the cracks and throws its dust and stone up in a ring
    roar(fx, g, R, world) {
      cinder.cracks(fx, g, 10, R * 0.8, 0.02, 3.2, ATOM.body, ATOM.deep, world, 1.3);
      // (dust and stone come up off the street, spray off the water: what would have landed in the lake used to come up in
      //  a heap round his feet, dust and stones out of the water)
      const K = 10, ring = Array.from({ length: K }, (_, k) => ({ a: (k / K) * TAU + rs(k + 40, -0.3, 0.3), r: R * rs(k + 41, 0.3, 0.85), wet: false }));
      if (world?.isWater) for (const q of ring) q.wet = !!world.isWater(g.position.x + Math.sin(q.a) * q.r, g.position.z + Math.cos(q.a) * q.r);
      ORIGINALS.gorrak.ground(fx, g, world, 12, R * 0.75, 0.3, 0.75, 7);
      cloud(fx, g, 40, glow(ATOM.body), (i, T, p) => {
        const q = ring[i % K], age = T - 0.05 - (q.r / R) * 0.35 - rs(i + 5, 0, 0.12);
        if (age < 0 || age > 1.4) return;
        arc(p, i * 2.399, rs(i, 4, 15), rs(i + 9, 16, 34), 0.6, 30, age);
        p.x += Math.sin(q.a) * q.r; p.z += Math.cos(q.a) * q.r; p.w = rs(i + 3, 0.6, 1.5); p.o = cl(1.4 - age);
      });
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
      if (ring.some((q) => !q.wet)) cloud(fx, g, K * 7, dust(DUST), burstOf(false));
      if (ring.some((q) => q.wet)) cloud(fx, g, K * 7, spray(SEA.foam), burstOf(true));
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
    /** His fire coming up out of the split ground: n places out to radius R, each a stand of tongues, the ones further out
     *  later (over `run` s), burning for about `burn` s. None on water. */
    ground(fx, g, world, n, R, run, burn, h) {
      const at0 = Array.from({ length: n }, (_, k) => {
        const u = rs(k + 61, 0.24, 1), a = (k / n) * TAU + rs(k + 62, -0.25, 0.25), x = Math.sin(a) * u * R, z = Math.cos(a) * u * R;
        return { x, z, d: 0.06 + u * run, k: rs(k + 63, 0.65, 1.25), out: !!world?.isWater?.(g.position.x + x, g.position.z + z) };
      });
      const p = cloud(fx, g, n * 3, flare(ATOM.body), (i, T, p) => {
        const q = at0[i % n], j = Math.floor(i / n), age = T - q.d - j * 0.05;
        if (q.out || age < 0) return;
        // (one tall tongue and two at its foot; it leaps up, stands and sinks)
        const up = (1 - Math.exp(-age * 13)) * (1 - 0.55 * sm(age / burn)), c = headroom(g.position.x + q.x, g.position.z + q.z, h * 1.6);
        p.h = h * q.k * (j ? 0.72 : 1.5) * (0.35 + 0.65 * up) * c; p.w = h * q.k * (j ? 0.95 : 0.8) * (0.7 + 0.3 * c);
        p.x = q.x + (j ? (j > 1 ? 1 : -1) * h * 0.3 * q.k : 0); p.z = q.z + rs(i, -1.5, 1.5); p.y = p.h * 0.43; p.r = rs(i + 4, -0.16, 0.16);
        p.f = (T * 38 + i * 13) % 63; p.o = env(age, 0, 0.05, burn * (0.55 + 0.25 * q.k), burn * (1.1 + 0.5 * q.k));
      });
      for (let i = 0; i < p.n; i++) if (i % 3 === 2) p.tint(i, ATOM.acid);
    },
    // TAIL SWEEP: the lash itself, a torn crescent as wide as the tail is thick, and what it rips out of the street
    // (its strands lie where the tail is at that moment, kaijuActs.js sweepTurn: slow, fast, slow)
    charge(fx, g, L, world) {
      const R = 24, W = 0.26, a0 = PI - 1.75, span = 3.5, at0 = (u) => a0 + span * sm(u);
      const strand = (dr, y0, y1, bow, u0 = 0, u1 = 1, n = 26) => Array.from({ length: n + 1 }, (_, i) => {
        const u = u0 + (u1 - u0) * i / n, a = at0(u), r = (R + dr) * (1 - bow * Math.pow(Math.abs(u * 2 - 1), 2.2)) + Math.sin(u * 17 + dr) * 0.35;
        return [Math.sin(a) * r, y0 + (y1 - y0) * u + Math.sin(u * 9 + dr * 2) * 0.6, Math.cos(a) * r];
      });
      // the blade: deep outside, its colour through it, one thin white edge, and rags torn off its back
      const sheath = ribbon(fx, g, [strand(-3.5, 9.5, 6, 0.32), strand(-1, 6.5, 4, 0.24)], ATOM.deep, 9, { rise: W, hold: 0.06, fade: 0.5, energy: 0.85, scroll: 0.7 });
      const body = ribbon(fx, g, [strand(-0.6, 8.2, 5, 0.25), strand(0.6, 6.2, 3.4, 0.2)], ATOM.body, 4.6, { rise: W, hold: 0.04, fade: 0.4, energy: 1.25 });
      const edge = ribbon(fx, g, strand(1.2, 7.2, 4.2, 0.2), ATOM.core, 1.9, { rise: W, hold: 0.02, fade: 0.26, energy: 1.9 });
      const rags = ribbon(fx, g, Array.from({ length: 9 }, (_, k) => {
        const u0 = 0.06 + k * 0.095, y = rs(k + 5, 2, 6);
        return Array.from({ length: 9 }, (_, i) => { const v = i / 8, a = at0(u0 + v * 0.17), r = R * (0.92 + 0.1 * rs(k, 0, 1)) + v * v * rs(k + 9, 3, 11); return [Math.sin(a) * r, y + v * rs(k + 13, -2, 1), Math.cos(a) * r]; });
      }), ATOM.acid, 0.8, { rise: W * 1.3, hold: 0.05, fade: 0.4, energy: 1.2 });
      // (the whole blade flies on outward as it goes out: it hung where it was drawn)
      fx.layers.push((T) => { const k = 1 + 0.34 * (1 - Math.exp(-Math.max(0, T - W * 0.6) * 3)); for (const m of [sheath, body, edge, rags]) m.scale.set(k, 1, k); sheath.material.uniforms.width.value = 9 * (1 - 0.45 * sm((T - W) / 0.5)); body.material.uniforms.width.value = 4.6 * (1 - 0.6 * sm((T - W) / 0.4)); });
      // the furrow it leaves, glowing, and tongues of fire along it
      const wet = (x, z) => { _at.set(x, 0, z).applyMatrix4(g.matrixWorld); return !!world?.isWater?.(_at.x, _at.z); };
      g.updateMatrixWorld(true);
      const lines = [], rough = (k) => { let run = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = at0(0.04 + 0.92 * u), r = R + (k ? -3.4 : 0.8) + rs(k * 31 + i, -0.9, 0.9), x = Math.sin(a) * r, z = Math.cos(a) * r; if (wet(x, z)) { if (run.length > 3) lines.push(evened(run, 27)); run = []; } else run.push([x, 0.35, z]); } if (run.length > 3) lines.push(evened(run, 27)); };
      rough(0); rough(1);
      if (lines.length) ribbon(fx, g, lines, ATOM.body, 1.15, { rise: W, hold: 0.7, fade: 1.2, energy: 1.3, scroll: 0.12 });
      const flames = cloud(fx, g, 20, flare(ATOM.body), (i, T, p, n) => {
        const u = (i + 0.5) / n, a = at0(u), age = T - u * W - 0.03, r = R + rs(i, -3, 2.5), x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (age < 0 || dry[i] === false) return;
        p.h = rs(i + 3, 4, 8.5) * (1 - Math.exp(-age * 14)) * (1 - 0.5 * sm(age)); p.w = p.h * 0.85 + 1; p.x = x; p.z = z; p.y = p.h * 0.43; p.r = rs(i + 6, -0.25, 0.25);
        p.f = (T * 40 + i * 11) % 63; p.o = env(age, 0, 0.04, 0.25, rs(i + 7, 0.6, 1.25));
      });
      const dry = Array.from({ length: flames.n }, (_, i) => { const a = at0((i + 0.5) / flames.n), r = R + rs(i, -3, 2.5); return !wet(Math.sin(a) * r, Math.cos(a) * r); });
      flash(fx, world, g, 9, ATOM.body, 170, 62, 0.02, 0.08, 0.14, 0.6, -20);
      // light shed off the blade, and the crack where the lash ends
      const curls = cloud(fx, g, 24, flare(ATOM.body), (i, T, p, n) => {
        const u = (i + 0.5) / n, a = at0(u), age = T - u * W, end = rs(i + 11, 0.3, 0.55);
        if (age < 0 || age > end) return;
        // (thrown outward and on, the way the tail was going)
        const r = R * rs(i, 0.86, 1) + 17 * (1 - Math.exp(-age * 3)) * rs(i + 4, 0.4, 1), h = rs(i + 1, 7, 13) * Math.min(1, 0.4 + age * 7), on = 0.75 - age;
        hurl(p, Math.sin(a) * r, rs(i + 2, 3, 9) + age * 4, Math.cos(a) * r, Math.sin(a) + Math.cos(a) * on, 0.25, Math.cos(a) - Math.sin(a) * on, h * 0.55, h);
        p.f = (T * 44 + i * 9) % 63; p.o = env(age, 0, 0.03, end * 0.5, end);
      });
      over(curls);
      for (let i = 0; i < curls.n; i++) if (i % 3 === 0) curls.tint(i, ATOM.deep);
      cloud(fx, g, 2, burst(ATOM.body), (i, T, p) => {
        const age = T - W * 0.8 - i * 0.05, a = at0(0.93);
        if (age < 0 || age > 0.42) return;
        p.x = Math.sin(a) * R; p.z = Math.cos(a) * R; p.y = 5; p.w = p.h = (i ? 11 : 18) * (0.7 + age); p.r = i * 1.1; p.f = 7 + age * 110; p.o = cl(1.3 - age / 0.32);
      });
      cloud(fx, g, 1, glint(ATOM.body), (i, T, p) => {
        // (it rides on the tail's end, and flares up where that stops)
        const u = cl(T / W), a = at0(u), end = T - W;
        if (end > 0.09) return;
        p.x = Math.sin(a) * R; p.z = Math.cos(a) * R; p.y = 8 - 3 * u; p.w = end > 0 ? 24 : 9 + 5 * Math.sin(T * 90); p.h = p.w * 0.8; p.r = 0.2; p.o = cl(T * 20);
      });
      cloud(fx, g, 46, glow(ATOM.acid), (i, T, p, n) => {
        // (off the blade the way it goes, and outward)
        const u = (i + rs(i, 0, 1)) / n, a = at0(u), age = T - u * W, v = rs(i + 5, 12, 40), t = Math.min(age, 1.2);
        if (age < 0 || age > 1.2) return;
        const run = v * (1 - Math.exp(-t * 2)) / 2;
        p.x = Math.sin(a) * (R + run) + Math.cos(a) * run * 0.8; p.z = Math.cos(a) * (R + run) - Math.sin(a) * run * 0.8; p.y = Math.max(0.3, rs(i + 7, 2, 8) + rs(i + 8, 3, 17) * t - 17 * t * t);
        p.w = rs(i + 9, 0.6, 1.5); p.o = cl(1.35 - age / rs(i + 10, 0.6, 0.95));
      });
      const puff = cloud(fx, g, 44, dust(DUST), (i, T, p, n) => {
        const u = (i + rs(i, 0, 1)) / n, a = at0(u), age = T - u * W, k = rs(i + 5, 0, 1);
        if (age < 0) return;
        const r = R * rs(i, 0.72, 1.12) + age * (5 + 9 * k);
        p.w = (6 + age * 10) * (0.7 + 0.6 * k); p.h = p.w * 0.8; p.r = rs(i + 2, -0.5, 0.5);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = p.h * 0.34 + age * 5 * (1 - k);
        p.f = Math.min(62, 4 + age * 38); p.o = env(age, 0, 0.05, 0.6, 1.8) * 0.5;
      });
      for (let i = 0; i < puff.n; i++) { const a = at0((i + 0.5) / puff.n); if (wet(Math.sin(a) * R, Math.cos(a) * R)) puff.tint(i, 0xd8ecff, 1.7); }
      shards(fx, g, 'slab', 26, BASALT, (i, T, o, n) => {
        const u = (i + 0.5) / n, a = at0(u), age = T - u * W;
        if (age < 0) return;
        const t = Math.min(age, 1.4), r = R + rs(i, 6, 24) * t;
        o.position.set(Math.sin(a) * r, Math.max(0.5, 2 + rs(i + 3, 10, 22) * t - 17 * t * t), Math.cos(a) * r);
        o.rotation.set(T * 6 + i, T * 4, 0);
        o.scale.setScalar((1.1 + 2.6 * Math.pow(rs(i, 0, 1), 2)) * (1 - sm((T - 1.7) / 0.4)));
      });
    },
    // ATOMIC DEVASTATION, what happens round his own feet: the street splits as far as the blast reaches, a wall of green
    // fire runs out along it and stones come up off the ground. (The breath and the cloud it raises: atomicBlast.js, powerVfx.js)
    ult(fx, g, R, world) {
      cinder.cracks(fx, g, 13, R * 0.92, 0, 3.4, ATOM.body, ATOM.deep, world, 1.3);
      cloud(fx, g, 3, burst(ATOM.body), (i, T, p) => {
        const age = T - i * 0.05;
        if (age < 0 || age > 0.55) return;
        p.y = 9 + i * 5; p.w = p.h = [46, 32, 22][i] * (0.55 + age * 1.3); p.r = i * 0.9; p.f = 6 + age * 90; p.o = cl(1.4 - age / 0.38);
      });
      // the front: tongues of it racing out over the street, out where the blast ends
      const front = cloud(fx, g, 30, flare(ATOM.body), (i, T, p, n) => {
        const t = cl(T / 0.85), a = (i + rs(i, -0.4, 0.4)) / n * TAU, r = 8 + (R - 8) * (1 - Math.pow(1 - t, 2.3)) * rs(i + 3, 0.86, 1.02);
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r;
        if (t >= 1 || world?.isWater?.(g.position.x + p.x, g.position.z + p.z)) return;
        const c = headroom(g.position.x + p.x, g.position.z + p.z, 14);
        p.h = rs(i + 5, 9, 17) * (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.7) * PI * 0.55)) * (1 - 0.35 * t) * c; p.w = rs(i + 6, 10, 15) * (0.6 + 0.4 * c); p.y = p.h * 0.43; p.r = rs(i + 7, -0.2, 0.2);
        p.f = (T * 44 + i * 9) % 63; p.o = env(T, 0, 0.05, 0.42, rs(i + 8, 0.66, 0.85));
      });
      for (let i = 0; i < front.n; i++) if (i % 3 === 1) front.tint(i, ATOM.deep); else if (i % 3 === 2) front.tint(i, ATOM.acid);
      ORIGINALS.gorrak.ground(fx, g, world, 10, R * 0.72, 0.6, 1.5, 11);
      cloud(fx, g, 32, glow(ATOM.acid), (i, T, p) => {
        const d = rs(i, 0, 1), a = i * 2.399, r = 5 + d * R * 0.75, age = T - 0.04 - d * 0.5;
        if (age < 0 || age > 1.6) return;
        const t = age; p.x = Math.sin(a) * (r + 9 * t); p.z = Math.cos(a) * (r + 9 * t); p.y = Math.max(0.3, 1 + rs(i + 2, 22, 46) * t - 17 * t * t);
        p.w = rs(i + 3, 0.8, 2); p.o = cl(1.7 - age);
      });
      // stones the size of cars, lifted, held there a moment, and let go
      const lift = (n0, lo, hi) => { const sea = []; return (i, T, o) => {
        const d = rs(i + n0, 0.14, 0.8), a = i * 2.399 + n0, x = Math.sin(a) * d * R, z = Math.cos(a) * d * R, age = T - 0.05 - d * 0.55, top = rs(i + n0 + 7, 6, 21), k = i + n0;
        if (sea[i] === undefined) sea[i] = !!world?.isWater?.(g.position.x + x, g.position.z + z);
        if (age < 0 || age > 2.3 || sea[i]) return;
        o.position.set(x, age < 0.95 ? top * (1 - Math.pow(1 - age / 0.95, 3)) : Math.max(0.4, top - 26 * (age - 0.95) * (age - 0.95)), z);
        o.rotation.set(age * rs(k, 1, 3) + i, age * 2 + i * 2, age * rs(k + 3, -2, 2)); o.scale.setScalar((lo + (hi - lo) * Math.pow(rs(k + 5, 0, 1), 2)) * Math.min(1, age * 8) * (1 - sm((age - 1.95) / 0.35)));
      }; };
      shards(fx, g, 'slab', 28, BASALT, lift(0, 1.1, 3.4));
      shards(fx, g, 'rock', 24, BASALT, lift(40, 0.4, 1.4));
    },
  },
  tridon: {
    // VOLT BEAM: it leaps from the crest to the mouth, and goes: three bolts wound round each other in a torn blue sheath, that
    // strike again and again down the same way, and throw forks at the street all along it. (Four smooth pale lines.)
    beam(fx, g, L, world) {
      g.updateMatrixWorld(true);
      const W3 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld), end = 0.62, own = ownEyes(g.position);
      at(fx, 0, () => {
        const turns = Math.max(1.2, L / 46);
        for (let k = 0; k < 3; k++) voltBolt(world, W3(0, 0, 0), W3(0, 0, L), k === 1 ? VOLT.arc : k ? VOLT.deep : VOLT.pale, 0.74 + k * 0.03, { sway: 2.4 + k * 0.5, turns, phase: k * TAU / 3, wide: [0.95, 0.85, 1.1][k], jag: 0.022, forks: 0.16 });
      });
      // (over its crest and its shoulders for as long as it burns: from behind, that and what comes down beside it is all there is to see)
      if (!own) for (let k = 0; k < (isMobile ? 3 : 7); k++) at(fx, k * 0.085, () => {
        const s = k % 2 ? 1 : -1, top = W3(s * rs(k + 3, 1, 5), rs(k + 5, 5, 10), -rs(k + 7, 9, 13)), to = k % 3 ? W3(s * rs(k + 9, 9, 13), rs(k + 11, -8, 0), -rs(k + 13, 6, 12)) : W3(0, 0.4, 0.5);
        voltBolt(world, top, to, k % 3 ? VOLT.arc : VOLT.pale, 0.3, { wide: 1.8, jag: 0.16, forks: 0.55 });
      });
      // (never the same width twice: it swells and necks, and winds with them. Wide and straight it was a blue sash)
      const wound = (k, amp) => Array.from({ length: 65 }, (_, i) => { const u = i / 64, A = amp * Math.min(1, u * 7, (1 - u) * 9) * (0.8 + 0.4 * Math.sin(u * 23 + k * 2)), a = k * PI + u * Math.max(1.2, L / 46) * TAU; return [Math.sin(a) * A, Math.cos(a) * A, u * L]; });
      ribbon(fx, g, [wound(0, 2), wound(1, 2.4)], 0x167eff, 5.6, { rise: 0.05, hold: end - 0.1, fade: 0.2, op: 0.9, energy: 0.95, scroll: 1.5 });
      ribbon(fx, g, wound(0.5, 0.7), VOLT.arc, 3.2, { rise: 0.05, hold: end - 0.14, fade: 0.2, energy: 1.7, scroll: 1.7 });
      cloud(fx, g, 2, glint(VOLT.pale), (i, T, p) => { const age = T - (i ? 0.3 : 0); if (i > 1 || age < 0 || age > 0.1) return; p.z = 1.5; p.w = (i ? 15 : 30) * (1 - age * 3); p.h = p.w * 0.75; p.r = 0.1; p.o = 1 - age / 0.11; });
      cloud(fx, g, 3, burst(VOLT.arc), (i, T, p) => { const u = (T - [0, 0.03, 0.3][i]) / [0.34, 0.42, 0.34][i]; if (u < 0 || u > 1) return; p.z = [1, 5, 2][i]; p.w = p.h = [15, 9, 10][i] * (0.7 + 0.5 * u); p.r = i * 1.9; p.f = 14 + u * 40; p.o = 1 - u * u; });
      // (knots of it where the strands cross, racing down the beam)
      cloud(fx, g, 14, wisp(VOLT.arc), (i, T, p, n) => {
        const z = (T * rs(i + 3, 170, 260) + (i / n) * L) % L, k = rs(i + 5, 0.7, 1.2), a = i * 2.4 + T * 9; if (T < 0.02 || z > L * cl(T / 0.06)) return;
        p.x = Math.sin(a) * 1.6; p.y = Math.cos(a) * 1.6; p.z = z; p.w = p.h = 6 * k; p.r = a; p.f = (T * 46 + i * 9) % 63; p.o = env(T, 0.02, 0.05, end - 0.1, end + 0.12) * 0.85;
      });
      cloud(fx, g, 56, glow(VOLT.pale), (i, T, p, n) => {
        const z = ((i + 0.5) / n) * L, age = T - 0.02 - (z / L) * 0.06 - (i % 4) * rs(i + 2, 0.05, 0.16), a = rs(i, 0, TAU), l = rs(i + 21, 0.3, 0.75);
        if (age < 0 || age > l) return;
        const r = 1.5 + rs(i + 5, 9, 32) * age;
        p.x = Math.sin(a) * r; p.y = Math.cos(a) * r - 16 * age * age; p.z = z + rs(i + 7, -10, 40) * age; p.w = rs(i + 9, 0.6, 1.5); p.o = cl(1.3 * (1 - age / l));
      });
      // the forks it throws at the street, one after the other down its way
      const pts = [], K = isMobile ? 4 : 9;
      for (let k = 0; k < K; k++) {
        const u = (k + rs(k + 31, 0.25, 0.75)) / K, a = W3(0, 0, u * L), side = (k % 2 ? 1 : -1) * rs(k + 33, 4, 13);
        if (a.y < 3 || a.y > 60 || u * L < 14) continue;
        const f = W3(side, 0, u * L + rs(k + 35, 2, 12)), q = { x: f.x, y: 0.2, z: f.z, t: 0.05 + u * 0.06 + ((k * 5) % K) / K * 0.62, s: 0.62 };
        pts.push(q);
        at(fx, q.t, () => voltBolt(world, W3(0, 0, u * L), new THREE.Vector3(q.x, q.y + 0.3, q.z), k % 3 ? VOLT.arc : VOLT.pale, 0.3, { wide: 1.35, jag: 0.12, forks: 0.4 }));
      }
      // (and off its own shoulders, wide enough to be seen past it)
      if (!own) for (let k = 0; k < (isMobile ? 2 : 4); k++) {
        const s = k % 2 ? 1 : -1, f = W3(s * rs(k + 51, 17, 25), 0, rs(k + 53, -8, 12)), q = { x: f.x, y: 0.2, z: f.z, t: 0.05 + k * 0.15, s: 0.75 };
        pts.push(q); at(fx, q.t, () => voltBolt(world, W3(s * 9, 0, -8), new THREE.Vector3(q.x, q.y + 0.3, q.z), k % 3 ? VOLT.arc : VOLT.pale, 0.32, { wide: 1.6, jag: 0.12, forks: 0.4 }));
      }
      struck(fx, world, pts, { per: 6, crawl: 1 });
    },
    // Where it strikes: arcs that run away from the place over whatever stands there, and a long fall of sparks
    impact(fx, g, e, world) {
      const s = e / 16, o = g.position, low = 0.4 - o.y;
      cloud(fx, g, 1, glint(VOLT.pale), (i, T, p) => { if (i || T > 0.13) return; p.w = 34 * s * (1 - T * 3); p.h = p.w * 0.8; p.r = 0.1; p.o = 1 - T / 0.14; });
      cloud(fx, g, 3, burst(VOLT.arc), (i, T, p) => { const u = (T - i * 0.07) / 0.45; if (u < 0 || u > 1) return; p.w = p.h = (18 - i * 3) * s * (0.6 + 0.6 * Math.sqrt(u)); p.x = i * 1.5; p.y = i; p.r = i * 2.1; p.f = 14 + u * 40; p.o = 1 - u * u; });
      cloud(fx, g, 46, glow(VOLT.pale), (i, T, p) => {
        const age = T - (i % 3) * 0.08, l = rs(i + 3, 0.5, 1.3); if (age < 0 || age > l) return;
        const a = rs(i + 9, 0, TAU), v = rs(i + 11, 7, 30) * s; p.x = Math.sin(a) * v * age; p.z = Math.cos(a) * v * age; p.y = Math.max(low, rs(i + 13, -4, 24) * age - 22 * age * age);
        p.w = rs(i + 15, 0.7, 1.7); p.o = cl(1.3 * (1 - age / l));
      });
      cloud(fx, g, 5, wisp(VOLT.arc), (i, T, p) => { const a = i * 2.399, r = 2 + T * 7; p.x = Math.sin(a) * r * s; p.z = Math.cos(a) * r * s; p.y = Math.max(low + 2, Math.sin(i * 1.9) * 3 * s); p.w = p.h = (7 + T * 8) * s; p.r = a + T * 4; p.f = (T * 40 + i * 11) % 63; p.o = env(T, 0, 0.04, 0.16, 0.5 + i * 0.05) * 0.8; });
      for (let k = 0; k < (isMobile ? 4 : 9); k++) at(fx, 0.02 + k * 0.075, () => {
        const a = k * 2.399 + rs(k, -0.4, 0.4), d = rs(k + 3, 8, 18) * s;
        voltBolt(world, o.clone(), new THREE.Vector3(o.x + Math.sin(a) * d, Math.max(0.5, o.y + rs(k + 5, -11, 6) * s), o.z + Math.cos(a) * d), k % 2 ? VOLT.deep : VOLT.arc, 0.3, { jag: 0.16, forks: 0.45, floor: 0.35 });
      });
    },
    // STORM CRY: a bolt goes up from the crest, the sky draws together over it, and answers
    roar(fx, g, R, world) { ORIGINALS.tridon.storm(fx, g, R, world, 46, isMobile ? 5 : 11, 1.5, false); },
    // THUNDERSTORM: the same sky, wider and darker, and for twice as long
    ult(fx, g, R, world) { ORIGINALS.tridon.storm(fx, g, R, world, 60, isMobile ? 9 : 22, 2.8, true); },
    storm(fx, g, R, world, H, strikes, dur, great) {
      const quiet = calm(), end = dur + 1.4, on = (T) => env(T, 0, 0.3, end - 1.1, end), o = g.position;
      if (quiet) strikes = Math.floor(dur * 2);
      const pts = Array.from({ length: strikes }, (_, k) => {
        let a = k * 2.399 + rs(k + 60, -0.5, 0.5); const r = R * rs(k + 61, 0.3, 0.92);
        for (let j = 0; j < 4 && headroom(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, 40) < 1; j++) a += 0.8; // (not between the lens and the kaiju)
        return { x: o.x + Math.sin(a) * r, y: Math.max(0.2, o.y), z: o.z + Math.cos(a) * r, t: 0.14 + (k / strikes) * dur + rs(k + 77, 0, 0.09), s: (k % 3 ? 0.8 : 1.2) * (great ? 1.15 : 1) };
      });
      // The cloud, from its top down: pale heads that boil up out of it, its grey body, a dark ragged foot. The nearer its middle
      // the faster it turns, and each strike is seen inside it before it comes out. (A few flat grey smears, all of one height)
      const wide = (w, top) => Math.min(top, w * R), N = 60;
      const sky = cloud(fx, g, N, smoke(0xffffff, 0.92), (i, T, p, n) => {
        const u = i / n, tier = u < 0.36 ? 0 : u < 0.7 ? 1 : 2, j = rs(i + 5, 0, 1), k = Math.sqrt(rs(i + 9, 0.01, 1)), r = Math.min(R, 74) * k * [0.62, 0.8, 0.95][tier] * (1.4 - 0.4 * sm(T / 0.5)), a = i * 2.399 + T * (0.75 - 0.5 * k) + (1 - sm(T / 0.6)) * 0.9;
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r;
        p.w = [wide(0.5, 34), wide(0.68, 46), wide(0.66, 44)][tier] * (0.75 + 0.5 * j) * (0.6 + 0.4 * sm(T / 0.45)); p.h = p.w * [0.74, 0.5, 0.3][tier];
        p.y = H + [8 + 13 * (1 - k) * j, 3 + 4 * (1 - k), -0.5 - 3 * j * (1 - k)][tier] + Math.sin(T * 1.3 + i) * 0.6;
        p.r = rs(i + 6, -0.3, 0.3) * (tier === 2 ? 0.4 : 1); p.f = 34 + 9 * Math.sin(T * 0.8 + i * 1.7); p.o = on(T) * [0.8, 0.92, 0.88][tier] * (1 - 0.35 * k * k);
      });
      for (let i = 0; i < sky.n; i++) { const u = i / sky.n; sky.tint(i, u < 0.36 ? 0xc6d2e0 : u < 0.7 ? 0x8694a6 : 0x586474, great ? 0.82 : 1); }
      const inside = pts.map((q) => ({ x: o.x + (q.x - o.x) * 0.55, y: H + 1, z: o.z + (q.z - o.z) * 0.55, t: Math.max(0, q.t - 0.07), s: q.s }));
      // (the one in the cloud does not reach the street: the whole block would blink with every strike)
      strobe(fx, world, inside, 0, 0x8cd0ff, great ? 7500 : 5500, 45, 6.5);
      strobe(fx, world, pts, 5, 0x9ad4ff, 300, 48, 9);
      // up from the crest, and the answers
      const from = (q, k) => new THREE.Vector3(o.x + (q.x - o.x) * 0.55 + rs(k, -5, 5), H + 5, o.z + (q.z - o.z) * 0.55 + rs(k + 4, -5, 5));
      if (!ownEyes(o) && !quiet) for (let k = 0; k < (great ? 5 : 3); k++) at(fx, 0.02 + k * (great ? 0.5 : 0.36), () => voltBolt(world, new THREE.Vector3(o.x + rs(k + 3, -2, 2), o.y + 25, o.z + rs(k + 5, -2, 2)), new THREE.Vector3(o.x + rs(k + 7, -14, 14), H - 2, o.z + rs(k + 9, -14, 14)), VOLT.pale, 0.34, { wide: k ? 1.1 : 1.7, jag: 0.13, forks: 0.5 }));
      pts.forEach((q, k) => at(fx, q.t, () => {
        voltBolt(world, from(q, k), new THREE.Vector3(q.x, q.y + 0.3, q.z), k % 3 ? VOLT.arc : VOLT.pale, k % 3 ? 0.36 : 0.5, { wide: k % 3 ? 1.15 : 1.75, jag: 0.1, forks: 0.34 });
        if (great && k % 2 === 0) world.spawnExplosion?.(new THREE.Vector3(q.x, q.y + 0.4, q.z), 0.8);
      }));
      // (and some that never come down, but run along under it)
      for (let k = 0; k < (quiet ? 0 : isMobile ? 2 : great ? 8 : 4); k++) at(fx, 0.3 + (k / (great ? 8 : 4)) * dur, () => {
        const a = rs(k + 21, 0, TAU), b = a + rs(k + 23, 0.7, 1.6), r = R * rs(k + 25, 0.2, 0.8);
        voltBolt(world, new THREE.Vector3(o.x + Math.sin(a) * r, H - 5, o.z + Math.cos(a) * r), new THREE.Vector3(o.x + Math.sin(b) * R * 0.85, H - 4, o.z + Math.cos(b) * R * 0.85), VOLT.arc, 0.45, { wide: 0.85, jag: 0.12, forks: 0.4 });
      });
      struck(fx, world, pts, { per: great ? 7 : 9, crawl: great ? 1 : 2 });
      // its rain, driven round with it
      cloud(fx, g, great ? 120 : 90, spray(0xb4cfe4, 0), (i, T, p) => {
        const a = rs(i + 80, 0, TAU) + T * 0.2, r = R * 0.95 * Math.sqrt(rs(i + 81, 0.03, 1)), u = (T * 2.3 + rs(i + 82, 0, 1)) % 1;
        p.x = Math.sin(a) * r + u * 4; p.z = Math.cos(a) * r; p.y = (H - 6) * (1 - u) + 0.5;
        p.w = 0.3; p.h = 7; p.r = 0.09; p.f = 9; p.o = on(T) * cl(T * 2 - 0.5) * 0.42 * cl(Math.hypot(p.x + o.x - fxEye.x, p.y + o.y - fxEye.y, p.z + o.z - fxEye.z) / 22 - 0.6); // (none by the lens: a drop there was as tall as a house)
      });
    },
    // THUNDER SLAM: it goes off with a crack, throws bolts down behind it as it runs, and where it stops the sky comes down on it
    charge(fx, g, L, world) {
      g.updateMatrixWorld(true);
      const run = dashTime(L), W3 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld), y0 = Math.max(0.2, g.position.y);
      const pts = [{ x: g.position.x, y: y0, z: g.position.z, t: 0, s: 0.9 }];
      for (let k = 0; k < (isMobile ? 3 : 7); k++) {
        const u = (k + 0.5) / 7, side = k % 2 ? 1 : -1, f = W3(side * rs(k + 3, 6, 13), 0, u * L - rs(k + 5, 2, 10)), q = { x: f.x, y: y0, z: f.z, t: u * run + 0.06 + (k % 3) * 0.12, s: 0.65 };
        pts.push(q);
        at(fx, q.t, () => voltBolt(world, W3(side * rs(k + 7, 2, 5), rs(k + 9, 10, 20), Math.min(L, q.t / run * L) - 5), new THREE.Vector3(q.x, q.y + 0.3, q.z), k % 2 ? VOLT.arc : VOLT.pale, 0.34, { wide: 1.3, jag: 0.13, forks: 0.4 }));
      }
      // (either side of it and ahead, so that it stands between them)
      [[-13, 7, 0], [12, 10, 0.05], [3, 17, 0.12]].forEach(([x, z, d], k) => {
        const f = W3(x, 0, L + z), top = W3(x * 0.4, 74, L - 4 + k * 5), q = { x: f.x, y: y0, z: f.z, t: run + 0.02 + d, s: k ? 1 : 1.3 };
        pts.push(q); at(fx, q.t, () => voltBolt(world, top, new THREE.Vector3(q.x, q.y + 0.3, q.z), VOLT.pale, 0.46, { wide: 1.7, jag: 0.1, forks: 0.3 }));
      });
      struck(fx, world, pts, { per: 8, crawl: 1 });
      strobe(fx, world, pts, 6, 0x8cd0ff, 260, 46, 8);
      // (what hangs in the air where it went by, one length of it after the other)
      for (let k = 0; k < (isMobile ? 3 : 5); k++) at(fx, run * (0.24 + k * 0.18), () => {
        const z1 = L * (0.24 + k * 0.18), s = k % 2 ? 1 : -1;
        voltBolt(world, W3(s * rs(k + 3, 3, 7), rs(k + 5, 6, 22), z1 - L * 0.5), W3(-s * rs(k + 7, 1, 5), rs(k + 9, 8, 20), z1 - 3), k % 3 ? VOLT.arc : VOLT.pale, 0.42, { wide: 1.25, jag: 0.12, forks: 0.4 });
      });
      cloud(fx, g, 12, wisp(VOLT.arc), (i, T, p, n) => {
        const u = (i + 0.5) / n, age = T - u * run; if (age < 0 || age > 0.7) return;
        const a = i * 2.399; p.x = Math.sin(a) * (4 + age * 5); p.y = 11 + Math.cos(a) * 7; p.z = u * L - 5; p.w = p.h = (8 + age * 7) * rs(i, 0.75, 1.25); p.r = a + T * 5; p.f = (T * 44 + i * 9) % 63; p.o = Math.min(1, age * 20) * cl(1 - age / 0.65) * 0.85;
      });
      cloud(fx, g, 40, glow(VOLT.pale), (i, T, p, n) => {
        const u = (i + 0.5) / n, age = T - u * run, l = rs(i + 11, 0.4, 1.1); if (age < 0 || age > l) return;
        p.x = rs(i, -5, 5) + rs(i + 2, -16, 16) * age; p.z = u * L - rs(i + 4, 6, 30) * age; p.y = Math.max(0.4, rs(i + 5, 2, 18) + rs(i + 6, 2, 14) * age - 24 * age * age); p.w = rs(i + 7, 0.7, 1.6); p.o = cl(1.3 * (1 - age / l));
      });
    },
  },
  mecha: {
    // PLASMA CANNON: what the shot does to the gun. Fire thrown out of both sides of its muzzle at every beat of it and turning to
    // smoke, the vents on its back opened wide, then a barrel that glows and drips. (A hoop of light. The beam: powerVfx.js)
    beam(fx, g) {
      const own = ownEyes(g.position), t0 = 0.035, beats = [t0, 0.27, 0.45], vents = [[6.4, -4.5, -10, 0.9, 0.35, -0.3], [-6.4, -4.5, -10, -0.9, 0.35, -0.3], [2.8, -3.5, -13, 0.5, 0.6, -0.55], [-2.8, -3.5, -13, -0.5, 0.6, -0.55]];
      cloud(fx, g, 14, fireball(), (i, T, p) => {
        const late = i >= 10, age = T - beats[late ? 1 + (i & 1) : 0] - (i >> 1) * 0.008, side = (late ? i >> 1 & 1 : i & 1) ? 1 : -1, k = late ? 0.7 : 1, j = (i >> 1) % 5; if (age < 0 || age > 0.75 || (own && j)) return; // (through its own eyes: only what is at the muzzle)
        // (one tongue of it to a side, thickest at the muzzle: balls of fire hung in the air by themselves)
        const far = (1.4 + 2.5 * j) * (1 - Math.exp(-age * 9)) * k; p.x = side * (1 + far); p.y = [0.2, 0.7, -0.6, 1.3, 0.4][j] * (far * 0.12 + 0.2) + age * age * 5; p.z = 1.5 + far * 0.25;
        p.w = p.h = (3 + (6.6 - j * 0.75) * (1 - Math.exp(-age * 9))) * k; p.r = i * 1.3 + age * side; p.f = Math.min(62, 3 + j * 2 + age * 70); p.o = cl((0.75 - age) / 0.35);
      });
      cloud(fx, g, 12, fireball(0xffe2c8), (i, T, p) => {
        const v = vents[i & 3], age = T - t0 - 0.02 - (i >> 2) * 0.045, far = 5.5 * (1 - Math.exp(-age * 9)) * (1 - (i >> 2) * 0.25); if (age < 0 || age > 0.42) return;
        p.x = v[0] + v[3] * far; p.y = v[1] + v[4] * far; p.z = v[2] + v[5] * far; p.w = p.h = 1.8 + 2.4 * (1 - Math.exp(-age * 9)); p.r = i * 1.9; p.f = Math.min(62, 4 + age * 80); p.o = cl((0.42 - age) / 0.2);
      });
      let hot = 0;
      const steam = cloud(fx, g, 31, smoke(0xe4dfd8, 0.75), (i, T, p) => {
        const v = vents[i & 3], age = T - t0 - 0.02 - (i >> 2) * 0.085, far = 12 * (1 - Math.exp(-age * 3.2)) * rs(i + 9, 0.8, 1.15), k = rs(i, 0.75, 1.3); if (age < 0 || age > 1.25) return;
        const y = age < 0.13; if ((hot >> i & 1) !== +y) { hot ^= 1 << i; y ? steam.tint(i, 0xff9a54, 1.8) : steam.tint(i, 0xe4dfd8); }
        p.x = v[0] + v[3] * far + Math.sin(i * 2.4) * age * 2.4; p.y = v[1] + v[4] * far + age * (1.8 + 2.6 * (i >> 2) / 7); p.z = v[2] + v[5] * far;
        p.w = p.h = (1.8 + far * 0.36 + age * 3) * k; p.f = Math.min(62, 6 + age * 38); p.o = Math.min(1, age * 18) * cl((1.25 - age) / 0.9) * 0.44;
      });
      cloud(fx, g, own ? 4 : 14, smoke(0xa39c95, 0.9), (i, T, p) => {
        // (out to both sides, as the fire went: all the way round it was an arch of smoke over the barrel)
        const age = T - t0 - (i % 3) * 0.05, side = i % 2 ? 1 : -1, r = 2 + rs(i + 3, 4, 15) * (1 - Math.exp(-age * 5)); if (age < 0) return;
        p.x = side * r; p.y = rs(i, -3, 3.5) * (0.4 + r * 0.06) + age * age * 5; p.z = 2 + 7 * (1 - Math.exp(-age * 4)); p.w = p.h = (3 + age * 6.5) * rs(i + 5, 0.8, 1.25); p.f = Math.min(62, 6 + age * 32); p.o = Math.min(1, age * 16) * cl((1.55 - T) / 1.1) * 0.5;
      });
      cloud(fx, g, 4, wisp(0xff4210), (i, T, p) => { p.x = Math.sin(i * 2.4 + T) * 0.9; p.y = Math.cos(i * 2.4 + T) * 0.8; p.z = i * 0.5; p.w = p.h = 4.4 - i * 0.5; p.r = i + T * 2; p.f = (T * 20 + i * 13) % 63; p.o = env(T, 0.5, 0.6, 0.7, 0.95) * 0.8; });
      cloud(fx, g, 10, glow(0xff9436), (i, T, p) => { const age = T - 0.5 - i * 0.07; if (age < 0 || age > 0.9) return; p.x = rs(i, -1.2, 1.2); p.z = rs(i + 3, -1, 2); p.y = -0.6 - 20 * age * age; p.w = rs(i + 5, 0.8, 1.6); p.o = cl(1.4 - age / 0.65); });
    },
    // Where it lands: a crack, molten stuff thrown out of the hole in gobbets that go on burning as they fall, runs of it down
    // the wall (or out over the street), and black smoke lit from under
    impact(fx, g, e, world) {
      const s = e / 16, o = g.position, low = 0.4 - o.y, high = o.y > 6, wet = !high && !!world.isWater?.(o.x, o.z);
      cloud(fx, g, 1, glint(0xffb060), (i, T, p) => { if (i || T > 0.12) return; p.y = 1.5 * s; p.w = 36 * s * (1 - T * 3.5); p.h = p.w * 0.75; p.r = 0.1; p.o = 1 - T / 0.13; });
      cloud(fx, g, 4, burst(0xff5a1c), (i, T, p) => { const u = (T - 0.04 - i * 0.05) / (0.36 + i * 0.05); if (u < 0 || u > 1) return; p.w = p.h = (20 - i * 3) * s * (0.55 + 0.65 * Math.sqrt(u)); p.x = Math.sin(i * 2.4) * i; p.y = 1 + i * 0.8; p.r = i * 1.9; p.f = 14 + u * 40; p.o = 1 - u * u; });
      if (!wet) {
        cloud(fx, g, 40, glow(0xff8a30), (i, T, p) => {
          const born = (i % 4) * 0.045, age = T - born, a = rs(i + 9, 0, TAU), v = rs(i + 11, 5, 26) * s, l = rs(i + 3, 0.7, 1.5); if (age < 0 || age > l) return;
          p.x = Math.sin(a) * v * age; p.z = Math.cos(a) * v * age; p.y = 0.5 + rs(i + 13, 8, 30) * Math.sqrt(s) * age - 19 * age * age; if (p.y < low) return;
          p.w = rs(i + 15, 0.9, 2.2) * Math.sqrt(s); p.o = cl(1.3 * (1 - age / l));
        });
        if (high) ribbon(fx, g, Array.from({ length: 7 }, (_, k) => {
          const a = k * 2.399, r = rs(k + 3, 1, 4.5) * s, len = Math.min(o.y - 0.5, rs(k + 5, 5, 15) * s);
          return Array.from({ length: 9 }, (_, i) => { const u = i / 8; return [Math.sin(a) * r + Math.sin(u * 5 + k) * 0.5, 1 - u * len, Math.cos(a) * r + Math.cos(u * 4 + k) * 0.5]; });
        }), 0xff7a22, 1.5, { t0: 0.08, rise: 0.55, hold: 0.3, fade: 0.65, energy: 0.8, scroll: 0.1 });
        cloud(fx, g, 10, fire(0xffa060), (i, T, p) => {
          const a = i * 2.399, r = rs(i, 1, 6) * s, k = rs(i + 5, 0.7, 1.3); p.w = 5 * s * k; p.h = 6.5 * s * k; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = (high ? 0 : low) + p.h * 0.45;
          p.r = rs(i, -0.2, 0.2); p.f = (T * 34 + i * 7) % 63; p.o = env(T, 0.05, 0.14, 0.7, 1.1 + i * 0.07) * 0.9;
        });
      }
      cloud(fx, g, 14, smoke(wet ? 0xeef4f6 : 0x5e5650, 0.95), (i, T, p) => {
        const age = T - 0.08 - i * 0.035, a = i * 2.399, k = rs(i, 0.8, 1.3), r = (1.5 + age * 5) * s; if (age < 0) return;
        p.x = Math.sin(a) * r + age * 1.5; p.z = Math.cos(a) * r; p.y = (1 + age * (wet ? 12 : 9)) * s; p.w = p.h = (4 + age * 7.5) * s * k; p.f = Math.min(62, 6 + age * 30); p.o = Math.min(1, age * 9) * cl((1.7 - T) / 0.9) * 0.6;
      });
      if (wet) world.water?.splash?.(o.x, o.z, 2.5, 'power');
    },
    // MISSILE BARRAGE: what the launch does to the place it stands on: backblast down off the shoulders, exhaust that rolls over the
    // street and drives its dust before it, burning bits of propellant raining down (the missiles, their flames and trails: powerVfx.js)
    roar(fx, g, R, world) {
      const wet = !!world?.isWater?.(g.position.x, g.position.z);
      let hot = 0;
      const roll = cloud(fx, g, 22, smoke(0xd6d0c8, 0.85), (i, T, p) => {
        const a = (i / 8) * TAU + rs(i, -0.4, 0.4), age = T - (i % 8) * 0.045 - (i >> 3) * 0.06, k = rs(i + 5, 0.75, 1.35); if (age < 0 || age > 2) return;
        const y = age < 0.16; if ((hot >> i & 1) !== +y) { hot ^= 1 << i; y ? roll.tint(i, 0xff9c58, 1.7) : roll.tint(i, 0xd6d0c8); }
        const r = 5 + 15 * (1 - Math.exp(-age * 2.6)) * k; p.x = Math.cos(a) * r; p.z = Math.sin(a) * r; p.y = 20 - 13 * (1 - Math.exp(-age * 3.2)) * k + age * 4;
        p.w = p.h = (4 + 11 * (1 - Math.exp(-age * 1.9))) * k; p.f = Math.min(62, 6 + age * 28); p.o = Math.min(1, age * 14) * cl((2 - age) / 1.4) * 0.46;
      });
      cloud(fx, g, 34, glow(0xffa850), (i, T, p) => {
        const age = T - rs(i + 20, 0, 0.4), l = rs(i + 26, 0.6, 1.5); if (age < 0 || age > l) return;
        arc(p, rs(i + 21, 0, TAU), rs(i + 22, 6, 26), rs(i + 23, -6, 14), rs(i + 24, 16, 25), 34, age); if (p.y < 0.4) return;
        p.w = rs(i + 25, 0.7, 1.7); p.o = cl(1.3 * (1 - age / l));
      });
      const front = cloud(fx, g, 40, dust(DUST), (i, T, p) => {
        const j = i % 4, age = T - 0.06 - j * 0.035, a = (i + rs(i, -0.4, 0.4)) / 40 * TAU, out = 1 - Math.exp(-age * 3.2), r = 7 + (Math.min(44, R * 0.6) - 7) * out * rs(i + 30, 0.72, 1) * (1 - j * 0.12); if (age < 0) return;
        p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = (6 + 9 * out + age * 2) * rs(i + 31, 0.8, 1.3); p.h = p.w * 0.6; p.y = p.h * 0.34 + age * 1.6; p.r = rs(i + 32, -0.35, 0.35); p.f = Math.min(62, 4 + age * 34); p.o = env(age, 0, 0.05, 0.4, 1.5) * 0.55;
      });
      if (wet) for (let i = 0; i < front.n; i++) front.tint(i, 0xd8ecff, 1.7);
    },
    // Everything it has: two volleys, and the street under it swept clean
    ult(fx, g, R, world) {
      ORIGINALS.mecha.roar(fx, g, R, world);
      const wet = !!world?.isWater?.(g.position.x, g.position.z);
      // (the exhaust strikes the street and runs out along it, burning)
      if (!wet) cloud(fx, g, 18, fire(0xffa060), (i, T, p) => {
        const a = (i + rs(i, -0.4, 0.4)) / 18 * TAU, wave = i & 1 ? 0.3 : 0.05, age = T - wave - 0.06, l = rs(i + 3, 0.5, 1.2); if (age < 0 || age > l) return;
        const r = 6 + 24 * (1 - Math.exp(-age * 3.4)) * rs(i + 7, 0.6, 1.1); p.w = 6.5 * rs(i + 9, 0.7, 1.3); p.h = p.w * 1.1 * (1 - 0.5 * age / l); p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.y = p.h * 0.45;
        p.r = rs(i, -0.25, 0.25); p.f = (T * 36 + i * 7) % 63; p.o = Math.min(1, age * 16) * cl((l - age) / 0.35);
      });
      cloud(fx, g, 3, burst(0xff9a30), (i, T, p) => { const u = (T - [0, 0.05, 0.28][i]) / 0.3; if (u < 0 || u > 1) return; p.y = 24; p.w = p.h = [24, 15, 18][i] * (0.6 + 0.6 * Math.sqrt(u)); p.r = i * 2; p.f = 14 + u * 40; p.o = 1 - u * u; });
    },
    // ROCKET DASH: what its rockets do to the street: two burning tracks, torn and uneven, flames left standing in them that go out
    // one by one, dust thrown to both sides (the rockets themselves: powerVfx.js, afterburner). (Two straight glowing rods)
    charge(fx, g, L, world) {
      g.updateMatrixWorld(true);
      const run = dashTime(L), wet = Array.from({ length: 9 }, (_, i) => { _at.set(0, 0, i / 8 * L).applyMatrix4(g.matrixWorld); return !!world.isWater?.(_at.x, _at.z); }), sea = (u) => wet[Math.min(8, Math.round(u * 8))];
      if (!wet.some(Boolean)) for (let j = 0; j < 3; j++) ribbon(fx, g, Array.from({ length: 10 }, (_, k) => {
        const q = j * 10 + k, z0 = L * (j + rs(q + 3, 0, 0.8)) / 3, len = rs(q + 5, 2.5, 8), lean = rs(q + 11, -0.45, 0.45); let x = (k & 1 ? 1 : -1) * rs(q + 7, 0.8, 5);
        return Array.from({ length: 9 }, (_, i) => { x += rs(q * 23 + i, -0.55, 0.55) + lean * len / 8; return [x, 0.35, z0 + len * i / 8]; });
      }), 0xff5c14, 0.85, { t0: run * j / 3, rise: run / 3 + 0.05, hold: 0.5 + j * 0.15, fade: 1.1, energy: 0.55, scroll: 0.12 });
      cloud(fx, g, 20, fire(0xffa868), (i, T, p, n) => {
        const u = (i + rs(i, 0, 0.8)) / n, age = T - u * run - 0.03, l = rs(i + 7, 0.6, 1.9), k = rs(i + 9, 0.6, 1.35); if (age < 0 || age > l || sea(u)) return;
        p.h = (4.5 + 5 * Math.exp(-age * 5)) * k * (1 - 0.6 * sm(age / l)); p.w = p.h * 0.72; p.x = (i % 2 ? 1 : -1) * rs(i + 11, 1.6, 4.4); p.z = u * L; p.y = p.h * 0.45; p.r = rs(i, -0.18, 0.18); p.f = (T * 32 + i * 9) % 63; p.o = Math.min(1, age * 18) * cl((l - age) / 0.3);
      });
      const thrown = cloud(fx, g, 30, dust(DUST), (i, T, p, n) => {
        const u = i / n, age = T - u * run - 0.02, side = i % 2 ? 1 : -1, out = 1 - Math.exp(-age * 3), k = rs(i + 3, 0.7, 1.3); if (age < 0 || age > 1.6) return;
        p.x = side * (3 + 13 * out * k); p.z = u * L - 7 * out; p.w = (4 + 9 * out + age * 2) * k; p.h = p.w * 0.66; p.y = p.h * 0.34 + age * 2; p.r = rs(i + 5, -0.4, 0.4); p.f = Math.min(62, 4 + age * 34); p.o = env(age, 0, 0.05, 0.35, 1.6) * 0.55;
      });
      for (let i = 0; i < thrown.n; i++) if (sea(i / thrown.n)) thrown.tint(i, 0xd8ecff, 1.7);
      cloud(fx, g, 44, glow(0xffa24a), (i, T, p, n) => {
        const u = i / n, age = T - u * run, side = i % 2 ? 1 : -1, l = rs(i + 6, 0.4, 1.1); if (age < 0 || age > l || sea(u)) return;
        p.x = side * (2.2 + rs(i, 4, 20) * age); p.z = u * L - rs(i + 2, 10, 44) * age; p.y = 0.5 + rs(i + 3, 4, 17) * age - 21 * age * age; if (p.y < 0.2) return;
        p.w = rs(i + 4, 0.7, 1.7); p.o = cl(1.3 * (1 - age / l));
      });
      cloud(fx, g, 1, glint(0xffd0a0), (i, T, p) => { if (i || T > 0.11) return; p.y = 6; p.z = -6; p.w = 30 * (1 - T * 4); p.h = p.w * 0.7; p.r = 0.1; p.o = 1 - T / 0.12; });
      for (let k = 0; k < Math.ceil(L / 9); k++) at(fx, k * 9 / L * run, () => { _at.set(rs(k, -1, 1), 0, k * 9).applyMatrix4(g.matrixWorld); placeScorch(world, _at.setY(0.2), 5.5); });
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
  if (move === 'beam') fx.rides = g; // (what goes along with the mouth: where its forks struck the street stays there)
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
// ---- The stomp ------------------------------------------------------------------------------
// The foot comes down out of a leap and everything within R of it is struck (game.js: what it hits). The wall of dust that runs
// out with it is powerVfx.js's front; here is the blow itself: a crack of light under the foot in the kaiju's own colour, the
// street broken up round it and jumping as the front goes by, and the kaiju's element going out along the ground.
// (All nine had the same ring of small brown tufts, with nothing in the middle of it.)
const STREET = { tex: 'plain', color: 0x6d675e, roughness: 0.97, metalness: 0 };
const _sc = new THREE.Color(), _sd = new THREE.Color();
/** ...of the colour of what was struck (groundClods.js): the same material but for that. */
const streetOf = (earth) => (earth ? { ...STREET, color: earth.soft ? earth.bit : _sc.set(STREET.color).lerp(_sd.set(earth.bit), 0.6).getHex() } : STREET);
const anyTurn = () => Math.random() * TAU;
/** A ribbon that lies on the street goes down with it, while that gives way. */
function sinks(fx, g, mesh, world) {
  const G = world?.ground, P = mesh.geometry.attributes.position;
  if (G?.field?.at instanceof Map) fx.layers.push((T) => { if (!G.field.count || T > 0.9) return; for (let v = 0; v < P.count; v++) P.setY(v, 0.3 + G.heightAt(g.position.x + P.getX(v), g.position.z + P.getZ(v))); P.needsUpdate = true; });
}
/** Splits that run out from under the foot, kinked like something torn, each with two branches; returns points on them
 *  ({ x, z, a, d: when the split is there }). (Where one meets water it stops.) */
function splits(fx, g, n, R, w, c1, c2, world, o = {}) {
  const lines = [[], []], N = 15, seed = Math.floor(Math.random() * 600), ph = anyTurn(), on = [], rise = o.rise ?? 0.3;
  const walk = (x, z, a, len, s, twig) => {
    const pts = [[x, 0.3, z]]; let lean = 0, stopped = false;
    for (let j = 1; j <= N; j++) {
      lean = lean * 0.5 + rs(s + j, -0.62, 0.62);
      const b = a + lean, d = stopped ? 0.004 : len / N * rs(s + j + 40, 0.6, 1.4), nx = x + Math.sin(b) * d, nz = z + Math.cos(b) * d;
      if (!stopped && world?.isWater?.(g.position.x + nx, g.position.z + nz)) stopped = true;
      x = nx; z = nz; pts.push([x, 0.3, z]);
      if (!twig && !stopped && j % 3 === 2) on.push({ x, z, a: b, d: (j / N) * rise });
    }
    return pts;
  };
  for (let k = 0; k < n; k++) {
    const a = ph + (k + rs(seed + k, -0.36, 0.36)) / n * TAU, main = walk(Math.sin(a) * 1.5, Math.cos(a) * 1.5, a, R * rs(seed + k + 9, 0.6, 1), seed + k * 17), side = k % 2 ? 1 : -1;
    lines[k % 2].push(main);
    for (const [from, s, l] of [[main[3 + (k % 3)], side, 0.36], [main[8 + (k % 4)], -side, 0.24]]) lines[k % 2].push(walk(from[0], from[2], a + s * rs(seed + k + 21, 0.55, 1), R * l * rs(seed + k + 31, 0.7, 1.25), seed + k * 23 + s * 7 + 9, true));
  }
  for (let k = 0; k < 2; k++) sinks(fx, g, ribbon(fx, g, lines[k], k ? c2 : c1, w * (k ? 0.66 : 0.55), { rise, hold: 0.3, fade: 1, op: 1, scroll: 0.14, energy: 1.2, thin: 1, ...o }), world);
  return on;
}
/** Tongues of fire (kind) that stand up out of those splits as the front passes, hi u high. */
function licks(fx, g, on, n, kind, hi, op = 0.9) {
  if (on.length) over(cloud(fx, g, n, kind, (i, T, p) => {
    const q = on[(i * 7) % on.length], age = T - q.d - rs(i + 3, 0, 0.12), end = rs(i + 7, 0.55, 1.25);
    if (age < 0 || age > end) return;
    const up = Math.sin(Math.min(1, age / end * 1.15 + 0.12) * PI * 0.86), h = hi * rs(i, 0.45, 1.1) * up;
    hurl(p, q.x + rs(i + 11, -0.6, 0.6), -0.1, q.z + rs(i + 13, -0.6, 0.6), Math.sin(q.a) * 0.3, 1, Math.cos(q.a) * 0.3, h * rs(i + 5, 0.55, 0.85), h);
    p.f = (T * 34 + i * 11) % 63; p.o = op * Math.min(1, age * 16) * cl((end - age) / 0.3);
  }));
}
/** Bits flung out of the crater, falling back within R and lying there (or gone, where that is water); size lo..hi, flat: how thick. */
let _overSea = false; // (the stomp being built comes down on water)
let _under = null;    // (...or has dug a hole: how the ground lies at (x, z) from its middle)
const flung = (R, lo, hi, seed = 0, flat = 1, sea = _overSea, under = _under) => (i, T, o) => {
  const a = i * 2.399 + seed, v = R * rs(i + seed + 1, 0.3, 0.85), u = rs(i + seed + 2, 12, 27), far = under && T > 0.25 ? v * (u + Math.sqrt(u * u + 52.8)) / 44 : 0; // (how far out it comes down)
  const lay = lob(o.position, a, v, u, 0.6, 44, T, far ? 0.16 + under(Math.sin(a) * far, Math.cos(a) * far) : 0.16), t = T - Math.max(0, lay), s = (lo + (hi - lo) * Math.pow(rs(i + seed + 6, 0, 1), 1.8)) * Math.min(1, T * 20) * (1 - sm((T - 1.65) / 0.45)) * (sea ? 1 - sm(lay / 0.1) : 1);
  o.rotation.set(t * rs(i + 3, 4, 11) + i, t * rs(i + 4, -7, 7) + i * 2, t * rs(i + 5, -6, 6)); o.scale.set(s, s * flat, s);
};
const flecks = (fx, g, n, color, R, size = 1, up = 1, t0 = 0) => over(cloud(fx, g, n, glow(color), (i, T, p) => {
  const age = T - t0 - rs(i + 9, 0, 0.05), life = rs(i + 4, 0.45, 1.15);
  if (age < 0 || age > life) return;
  arc(p, i * 2.399, R * rs(i, 0.35, 1.5) * (1 - 0.32 * age), rs(i + 1, 5, 25) * up, 0.8, 42, age);
  p.w = p.h = rs(i + 2, 0.45, 1.2) * size; p.o = p.y <= 0.31 ? 0 : cl((life - age) / (life * 0.6));
}));
/** A crown thrown up round the foot, `mid` tall ones in the middle and the rest leaning out, H high (kind: a `cut` sheet). */
const crown = (fx, g, n, mid, kind, H, r, each = null, f0 = 5) => {
  const layer = over(cloud(fx, g, n, kind, (i, T, p) => {
    const in_ = i < mid, a = i * 2.399 + 0.7, dur = in_ ? 1.25 : rs(i + 1, 0.8, 1.15), age = (T - (in_ ? i * 0.06 : rs(i, 0, 0.12))) / dur;
    if (age <= 0 || age >= 1) return;
    const d = in_ ? 0.4 : r * rs(i + 3, 0.6, 1.15), lean = in_ ? 0.12 : rs(i + 4, 0.55, 1.15), h = H * (in_ ? 1.15 - i * 0.16 : rs(i + 5, 0.42, 0.85));
    hurl(p, Math.sin(a) * d, -0.2, Math.cos(a) * d, Math.sin(a) * lean, 1, Math.cos(a) * lean, h * 0.8, h, in_ ? LAY.HURL : LAY.HURL_FADE); p.f = f0 + age * (60 - f0); p.o = 1 - sm((age - 0.7) / 0.3); // (one that leans at the lens is a flat plate: left out)
    each?.(layer, i, age);
  }));
  return layer;
};
/** Jets blown flat along the ground out of the middle: flames that lie down and point outward, len u long, spent by t1. */
const jets = (fx, g, n, kind, r0, len, t1, seed = 0, op = 0.95) => over(cloud(fx, g, n, kind, (i, T, p, m) => {
  const a = (i + rs(i + seed, -0.4, 0.4)) / m * TAU + seed, t0 = rs(i + seed + 1, 0, 0.06), q = (T - t0) / (t1 * rs(i + seed + 2, 0.7, 1)); if (q <= 0 || q >= 1) return;
  const go = 1 - Math.pow(1 - q, 2.4), d = r0 + len * 0.55 * go, h = len * rs(i + seed + 3, 0.6, 1.1) * (0.35 + 0.65 * go) * (1 - 0.35 * q);
  hurl(p, Math.sin(a) * d, 0.7, Math.cos(a) * d, Math.sin(a), 0.2, Math.cos(a), h * 0.62, h); p.f = (T * 46 + i * 13) % 63; p.o = op * Math.min(1, q * 9) * (1 - q * q);
}));
/** Smoke that comes up off the hot ground once the blow is over. */
const soot = (fx, g, n, r, color) => cloud(fx, g, n, smoke(color), (i, T, p) => {
  const age = T - 0.18 - rs(i, 0, 0.3); if (age < 0) return;
  const a = i * 2.399, d = r * Math.sqrt(rs(i + 1, 0.1, 1)) + age * 1.5; p.x = Math.sin(a) * d + age; p.z = Math.cos(a) * d; p.w = p.h = 2.5 + (1 - Math.exp(-age * 2)) * 6 * rs(i + 2, 0.7, 1.2); p.y = p.h * 0.36 + age * rs(i + 3, 2, 5);
  p.r = i + age * 0.4; p.f = Math.min(62, 9 + age * 24); p.o = Math.min(1, age * 5) * cl((2.2 - T) / 1.1) * 0.5;
});
/** Sparks ground out of the street, skating along it. */
const grind = (fx, g, n, color, R) => over(cloud(fx, g, n, glow(color), (i, T, p) => {
  const age = T - rs(i + 7, 0, 0.12), l = rs(i + 4, 0.3, 0.75); if (age < 0 || age > l) return;
  const a = i * 2.399 + Math.sin(age * 5 + i) * 0.05, d = 2 + R * rs(i, 0.7, 1.7) * (1 - Math.exp(-age * 2.4)); p.x = Math.sin(a) * d; p.z = Math.cos(a) * d; p.y = 0.45 + Math.abs(Math.sin(age * rs(i + 5, 6, 13))) * rs(i + 6, 0.3, 2.2) * (1 - age / l); p.w = rs(i + 2, 0.55, 1.25); p.o = cl((l - age) / (l * 0.5));
}));
const bolt = (world, g, x0, y0, z0, x1, y1, z1, color, life) => lightning(world, new THREE.Vector3(x0, y0, z0).add(g.position), new THREE.Vector3(x1, y1, z1).add(g.position), color, life, 8);
const forks = (world, g, R, n, color, life) => { for (let k = 0; k < n; k++) { const a = anyTurn(), r = R * rs(k + 2, 0.5, 0.95); bolt(world, g, 0, 2, 0, Math.sin(a) * r, 0.6, Math.cos(a) * r, color, life); } };
const STOMPS = {
  cindervault: { light: 0xff7a22, land(fx, g, R, world, wet) {
    // melt spat up out of the ground in a crown that falls back and lies glowing, and fire standing in the splits
    const on = wet ? [] : splits(fx, g, 7, R, 1.3, MAGMA.hot, MAGMA.magma, world, { hold: 0.75, energy: 0.8 });
    licks(fx, g, on, 16, fire(MAGMA.flame), 7);
    crown(fx, g, 15, 3, cut(MAGMA.magma, true), 11, R * 0.2, (layer, i, age) => molten(layer, i, 1 - age * 0.75), 15);
    const spat = over(cloud(fx, g, 46, glow(MAGMA.hot), (i, T, p) => { const lay = lob(p, i * 2.399, R * rs(i, 0.25, 1.15), rs(i + 9, 9, 24), 1, 42, T); p.w = rs(i + 3, 0.7, 1.9); p.o = lay > 0 ? (wet ? 0 : cl(1 - lay / rs(i + 6, 0.4, 1.3))) : 1; molten(spat, i, lay > 0 ? 0.66 - lay * 0.4 : 1 - T * 0.25, 0.6); }));
    shards(fx, g, 'rock', 10, BASALT, flung(R, 0.3, 1.1));
    soot(fx, g, 9, R * 0.45, 0x8a7a70);
  } },
  brineveil: { light: 0x3fe6dc, front: 'sea', land(fx, g, R) {
    // a sea let go out of the foot: sheets of it stand up and fall outward, over the wall of water that is its front
    // (from where it has begun to break up: whole sheets of it looked like ice)
    // (every other one deep water, between the white of the rest)
    const deep = (layer) => { for (let i = 1; i < layer.n; i += 2) layer.tint(i, 0x63b9c6); };
    deep(crown(fx, g, 22, 5, cut(0xe4f6fa), 16, R * 0.22, null, 25)); deep(crown(fx, g, 14, 0, cut(0xc6ecf0), 8, R * 0.42, null, 27));
    over(cloud(fx, g, 50, DROP, (i, T, p) => { const lay = lob(p, i * 2.399, R * rs(i, 0.25, 1.1), rs(i + 9, 10, 27), 1, 38, T); p.w = rs(i + 3, 0.6, 1.4); p.o = lay > 0 ? 0 : 0.85; }));
  } },
  rimehorn: { light: 0x8ccbff, front: 'snow', land(fx, g, R, world, wet) {
    // frost that grows out over the ground in feathers, one rank out of the tips of the last
    const ph = anyTurn();
    shards(fx, g, 'frond', 26, RIMEMAT, (i, T, o) => {
      const far = i >= 11, k = far ? i - 11 : i, n = far ? 15 : 11, a = ph + (k + rs(i, -0.35, 0.35)) / n * TAU, r0 = far ? R * rs(i + 5, 0.36, 0.5) : 1.5, L = R * (far ? rs(i + 7, 0.36, 0.58) : rs(i + 7, 0.42, 0.6)), t0 = frontTime(r0, R), grow = 1 - Math.pow(1 - cl((T - t0) / 0.34), 3), out = 1 - sm((T - 1.75) / 0.5);
      if (T < t0 || grow <= 0) return;
      o.position.set(Math.sin(a) * r0, 0.16 + (i % 5) * 0.03, Math.cos(a) * r0); o.rotation.y = a + rs(i + 9, -0.3, 0.3); o.scale.set(L * 0.9 * (0.35 + 0.65 * grow) * out, L * 0.7 * out, L * grow * out);
    });
    if (!wet) shards(fx, g, 'crystal', 9, ICEMAT, (i, T, o) => { const a = ph + i * 2.399, r = R * rs(i + 1, 0.42, 0.95), h = rs(i + 2, 3, 6.5); erupt(o, Math.sin(a) * r, Math.cos(a) * r, a, rs(i + 3, 0.05, 0.4), h * 0.46, h, T, frontTime(r, R), 0.12, 1.7, 0.45); });
    shards(fx, g, 'flake', 12, CHIPMAT, flung(R * 0.8, 0.7, 1.9, 40));
    flecks(fx, g, 34, ICE.pale, R, 0.9, 1);
  } },
  vesperax: { light: 0xb45cff, land(fx, g, R, world, wet) {
    // light cut into blades: they stab out along the ground, and draw back in to nothing
    const ph = anyTurn();
    shards(fx, g, 'prism', 13, { ...CUTMAT, gain: 0.4, heat: 0x9a4dff }, (i, T, o, n) => {
      const a = ph + (i + rs(i, -0.35, 0.35)) / n * TAU, t0 = rs(i + 5, 0, 0.09), age = T - t0, L = R * rs(i + 1, 0.55, 1.02), go = 1 - Math.pow(1 - cl(age / 0.16), 3), out = sm((age - 0.24) / 0.3), w = rs(i + 7, 1.1, 2.3);
      if (age < 0 || out >= 1) return;
      o.position.set(Math.sin(a) * L * out * 0.8, 1.2, Math.cos(a) * L * out * 0.8); o.rotation.y = a; o.rotation.x = -rs(i + 3, 0.02, 0.34); o.scale.set(w * (1 - out), w * (1 - out), L * go * (1 - out * 0.8));
    });
    if (!wet) shards(fx, g, 'gem', 9, AMETHYST, (i, T, o) => { const a = ph + i * 2.399, r = R * rs(i + 1, 0.3, 0.92), h = rs(i + 2, 3.2, 7.5); erupt(o, Math.sin(a) * r, Math.cos(a) * r, a, rs(i + 3, 0.05, 0.34), h * 0.46, h, T, frontTime(r, R), 0.1, 1.65, 0.4); });
    shards(fx, g, 'sliver', 18, GLASSMAT, flung(R * 0.95, 1, 2.8, 60));
    const p = flecks(fx, g, 40, 0xffffff, R, 1.1, 1.1); for (let i = 0; i < p.n; i++) p.tint(i, RAINBOW[i % RAINBOW.length]);
  } },
  thornwake: { light: 0xa6e02c, land(fx, g, R, world, wet) {
    // roots let go of the ground and run, and what grew on it goes up in splinters and leaves
    const ph = anyTurn();
    if (!wet) {
      splits(fx, g, 6, R, 0.7, WOOD.leaf, WOOD.moss, world, { op: 0.75 });
      shards(fx, g, 'runner', 6, { ...ROOT, stands: false }, (i, T, o, n) => {
        const a = ph + (i + rs(i, -0.3, 0.3)) / n * TAU, s = R * rs(i + 2, 0.066, 0.092), r0 = R * 0.08, u = 1 - Math.pow(1 - cl((T - rs(i + 4, 0, 0.06)) / 0.42), 2.4), down = sm((T - 1.6) / 0.55);
        if (u <= 0) return;
        o.position.set(Math.sin(a) * r0, -3.2 * s * (1 - u) - 3.4 * s * down + Math.sin(T * 24 + i) * 0.25 * Math.exp(-T * 5), Math.cos(a) * r0); o.rotation.y = a; o.scale.set(s, s, s * (0.35 + 0.65 * u));
      });
      shards(fx, g, 'splitwood', 16, { ...ROOT, stands: false }, flung(R * 0.9, 0.9, 2.6, 20));
    }
    shards(fx, g, 'leaves', 22, LEAVES, (i, T, o) => {
      // (up with the blast, then down slowly, turning)
      const a = i * 2.399 + ph, v = R * rs(i + 1, 0.3, 0.9), go = 1 - Math.exp(-T * 2.6);
      o.position.set(Math.sin(a) * v * go + Math.sin(T * 3 + i) * 0.8, Math.max(0.3, 1 + rs(i + 2, 4, 15) * (1 - Math.exp(-T * 3.4)) - T * T * rs(i + 3, 1.4, 3)), Math.cos(a) * v * go + Math.cos(T * 2.6 + i) * 0.8);
      o.rotation.set(T * rs(i + 4, 2, 6) + i, T * 3 + i * 2, Math.sin(T * 5 + i)); o.scale.setScalar(rs(i + 5, 0.9, 1.7) * Math.min(1, T * 12) * (1 - sm((T - 1.7) / 0.5)));
    });
    flecks(fx, g, 26, WOOD.spore, R, 0.9, 0.8);
  } },
  santa: { light: 0xffc058, front: 'snow', land(fx, g, R, world, wet) {
    // the street jumps under him: presents are bounced off it, sugar flies, and a ring of canes stands up where the snow front has gone by
    const ph = anyTurn();
    if (!wet) shards(fx, g, 'cane', 11, SUGAR, (i, T, o) => { const a = ph + (i + rs(i, -0.3, 0.3)) / 11 * TAU, r = R * rs(i + 1, 0.55, 0.92), h = rs(i + 2, 5, 8.5), t = T - frontTime(r, R); erupt(o, Math.sin(a) * r, Math.cos(a) * r, a, rs(i + 3, 0.08, 0.32) + (t > 0 ? Math.exp(-t * 5) * Math.sin(t * 19) * 0.16 : 0), h, h, T, frontTime(r, R), 0.12, 1.75, 0.45); });
    shards(fx, g, 'gift', 9, PAPER, flung(R * 0.95, 1.7, 3.4)); shards(fx, g, 'giftG', 9, PAPER, flung(R * 0.95, 1.7, 3.4, 40)); shards(fx, g, 'crumb', 18, PAPER, flung(R * 1.1, 0.9, 1.9, 80)); shards(fx, g, 'curl', 9, PAPER, flung(R, 1.4, 2.6, 120));
    const p = flecks(fx, g, 44, NOEL.gold, R, 1.1, 1.1); for (let i = 0; i < p.n; i++) p.tint(i, TINSEL[i % 6]);
    // (snow shaken loose, low, in a ring that opens: it does not climb his legs)
    cloud(fx, g, 26, FLURRY, (i, T, p) => { const a = i * 2.399 + ph, age = T - 0.02 - rs(i, 0, 0.08), u = age / 1.1; if (age < 0 || u > 1) return; const r = 5 + (R * rs(i + 1, 0.7, 1.05) - 5) * (1 - (1 - u) ** 2.4); p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = 4 + 7 * u; p.h = p.w * 0.5; p.y = p.h * 0.34 + rs(i + 2, 0, 3.4) * Math.sin(u * PI); p.r = rs(i + 3, -0.3, 0.3); p.f = 6 + u * 48; p.o = Math.min(1, age * 14) * (1 - u) * 0.66; });
  } },
  ferrumaw: { light: 0xff5a7c, land(fx, g, R, world, wet) {
    if (!wet) splits(fx, g, 5, R, 0.7, IRON.pink, IRON.copper, world, { op: 0.9, hold: 0.2 });
    // iron under the street, wrenched up in plates, and the steel of its feet grinding fire out of the road
    shards(fx, g, 'plate', 13, { ...SCRAP, heat: null }, flung(R, 1.1, 3, 0));
    shards(fx, g, 'girder', 6, { ...SCRAP, heat: null }, flung(R * 0.8, 2, 4.2, 30));
    if (!wet) shards(fx, g, 'filings', 13, { ...SCRAP, stands: true }, (i, T, o) => { const a = i * 2.399, r = R * rs(i + 1, 0.3, 0.95), h = rs(i + 2, 1.4, 3.2); erupt(o, Math.sin(a) * r, Math.cos(a) * r, a, 0.15, h * 0.9, h, T, frontTime(r, R), 0.1, 1.5, 0.4); });
    grind(fx, g, 50, IRON.spark, R);
    flecks(fx, g, 26, 0xffd9a0, R, 1, 1.2);
    at(fx, 0.02, () => forks(world, g, R, 3, IRON.arc, 0.32));
  } },
  gorrak: { light: 0x45ff6a, land(fx, g, R, world, wet) {
    // the green light he carries, squeezed out along the ground and up through what it split
    const on = wet ? [] : splits(fx, g, 8, R, 1.2, 0x5dff7c, 0x1fdc52, world, { hold: 0.55 });
    jets(fx, g, 12, flare(0x2fe85a), 3, 13, 0.42, 5);
    licks(fx, g, on, 18, flare(0x36f060), 8.5, 0.95);
    shards(fx, g, 'rock', 12, BASALT, flung(R, 0.35, 1.2));
    flecks(fx, g, 40, 0x7dff8c, R, 1.05, 1);
    soot(fx, g, 7, R * 0.4, 0x5c665a);
  } },
  tridon: { light: 0x4fd6ff, land(fx, g, R, world) {
    // the charge he fell with goes to earth: bolts that fork out over the ground, and again from where they struck
    const ends = [], ph = anyTurn(), n = isMobile ? 4 : 7;
    for (let k = 0; k < n; k++) { const a = ph + (k + rs(k, -0.3, 0.3)) / n * TAU, r = R * rs(k + 4, 0.6, 0.98); ends.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, a, d: 0.01 + (k % 3) * 0.05 }); }
    for (const [k, q] of ends.entries()) at(fx, q.d + 0.005, () => { bolt(world, g, 0, 1.4, 0, q.x, 0.7, q.z, k % 2 ? 0x5fe3ff : 0xaef0ff, 0.34 + 0.06 * (k % 3)); });
    if (!isMobile) for (const k of [0, 2, 4, 6]) at(fx, 0.22 + k * 0.04, () => { const q = ends[k], b = q.a + (k % 4 ? 0.8 : -0.8); bolt(world, g, q.x, 0.8, q.z, q.x + Math.sin(b) * R * 0.34, 0.6, q.z + Math.cos(b) * R * 0.34, 0x5fe3ff, 0.26); });
    over(cloud(fx, g, 7, glint(0x7fe0ff), (i, T, p) => { const q = ends[i % ends.length], u = (T - q.d) / 0.16; if (u < 0 || u > 1) return; p.x = q.x; p.z = q.z; p.y = 1; p.w = 6 + 5 * u; p.h = 5 + 4 * u; p.r = i * 0.2; p.o = 1 - u * u; }));
    jets(fx, g, 10, flare(0x2fb4ff), 3, 9, 0.3, 9, 0.85);
    flecks(fx, g, 40, 0x9fe8ff, R, 1, 1);
    over(cloud(fx, g, 28, glow(0xaef0ff), (i, T, p) => { const q = ends[i % ends.length], age = T - q.d, l = rs(i + 4, 0.3, 0.75); if (age < 0 || age > l) return; arc(p, i * 2.399, rs(i, 5, 18), rs(i + 1, 5, 17), 0.6, 40, age); p.x += q.x; p.z += q.z; p.w = rs(i + 2, 0.4, 1); p.o = p.y <= 0.31 ? 0 : 1 - age / l; }));
  } },
  mecha: { light: 0xff8a3a, land(fx, g, R, world, wet) {
    // the rockets that brake her fall, blown flat along the street: blue at the nozzle, then a carpet of rolling fire, then black smoke
    if (!wet) splits(fx, g, 5, R, 0.9, 0xffa040, 0xff5a1e, world, { op: 0.85, hold: 0.3 });
    jets(fx, g, 12, flare(0x3f8cff), 2.5, 9, 0.26, 3);
    jets(fx, g, 20, fire(MAGMA.flame), 4, 17, 0.5, 11, 1);
    over(cloud(fx, g, 26, { sheet: 'explosion_fireball_8x8', color: 0xffffff }, (i, T, p, n) => {
      // (close together and low, each at its own distance: one sheet of it, not a ring of balls)
      const a = (i + rs(i, -0.4, 0.4)) / n * TAU * 3, age = T - 0.03 - rs(i + 2, 0, 1) ** 2 * 0.26, l = rs(i + 6, 0.55, 1.05); if (age < 0 || age > l) return;
      const go = 1 - Math.exp(-age * 5), r = 2 + go * R * rs(i + 3, 0.16, 0.7), s = (3 + 7 * go) * rs(i + 4, 0.5, 1.4);
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.w = s * 1.3; p.h = s * 0.95; p.y = s * 0.3 + age * 1.8; p.r = rs(i + 8, -1.6, 1.6); p.f = Math.min(62, 6 + age / l * 35); p.o = cl((l - age) / 0.45) * 0.95; // (gone before it is only smoke: black balls)
    }));
    grind(fx, g, 34, 0xffb060, R);
    flecks(fx, g, 26, 0xffb868, R, 1, 1.1);
    soot(fx, g, 10, R * 0.5, 0x6a645f);
  } },
};
/** A stomp of `variant` lands at pos (its feet) and strikes out to R. dug: the street has given way under it (groundPrints.js stomp),
 *  and needs no plates stood round the foot to say so. False for a kaiju without one. */
export function spawnPowerStomp(world, variant, pos, R, dug = false) {
  const S = STOMPS[variant];
  if (!S || !world?.scene || !world.effects || !(R > 1)) return false;
  const p = pos.clone(); p.y = Math.max(0.2, p.y);
  const root = new THREE.Group(), g = group(p, null), wet = !!world.isWater?.(p.x, p.z), ph = anyTurn(), M = world.mini || 1;
  const earth = wet ? null : thrownAt(world, p.x * M, p.z * M);
  _under = dug && world.ground ? (x, z) => world.ground.heightAt((p.x + x) * M, (p.z + z) * M) / M : null;
  root.name = `${variant}_stomp`;
  root.add(g); g.updateMatrixWorld(true);
  const fx = new KaijuFx(world, root, 2.3);
  // the crack: a star, spikes of light behind the legs, and more of it pressed out flat under the sole
  over(cloud(fx, g, 1, glint(S.light), (i, T, p) => { const q = T / 0.12; if (q > 1) return; p.y = 2.4; p.w = 26 + 14 * q; p.h = 15 + 8 * q; p.r = 0; p.o = 1 - q * q; }));
  over(cloud(fx, g, 3, burst(S.light), (i, T, p) => { const l = [0.36, 0.3, 0.46][i], q = T / l; if (q > 1) return; const s = [24, 15, 28][i] * (0.68 + 0.42 * q); p.y = [3.4, 2, 1.7][i]; p.w = s; p.h = s * [0.9, 0.9, 0.44][i]; p.r = i === 2 ? 0 : ph + i * 1.3; p.f = 9 + q * 34; p.o = 1 - q * q * q; }));
  // the street: broken up round the foot, plates of it on end leaning every way, others hopping where the front goes by, bits flung
  if (!wet) {
    const RIM = 14, HOP = 12, soft = !!earth?.soft, wetAt = typeof world.isWater === 'function' ? (x, z) => world.isWater(p.x + x, p.z + z) : () => false, fly = flung(R * 0.95, 0.4, 1.2, 80, 0.8);
    const low = _under || (() => 0); // (what hops lies in the crater, or on its lip)
    // (earth does not break into plates: round clods, fewer, and on a lawn torn off pieces of it, green side up or down)
    if (soft) {
      const clod = flung(R * 0.8, 0.5, 1.5, 80, 0.8); shards(fx, g, 'rock', 22, streetOf(earth), clod);
      if (earth.sod !== null) shards(fx, g, 'slab', 9, { ...STREET, color: earth.sod }, flung(R * 0.62, 0.9, 2.1, 130, 0.7));
    } else shards(fx, g, 'slab', 36, streetOf(earth), (i, T, o) => {
      const n = Math.floor(i * 36 / Math.max(1, count(36))), out = 1 - sm((T - 1.7) / 0.45); // (fewer of them on a phone: some of every kind)
      if (n < RIM) {
        if (dug) return;
        const near = n % 3 === 0, a = ph + (n + rs(n, -0.45, 0.45)) / RIM * TAU, r = near ? rs(n + 3, 3.4, 5) : rs(n + 3, 5.4, 9.4), u = cl((T - r * 0.005) / 0.12), s = near ? rs(n + 5, 2.6, 4.4) : rs(n + 5, 1.3, 3.4), x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (u <= 0 || wetAt(x, z)) return;
        const tilt = rs(n + 7, 0.25, 1.05) * u, hop = 0.5 * Math.exp(-T * 6) * Math.abs(Math.sin(T * 26));
        o.position.set(x, (0.42 * Math.sin(tilt) * u + hop * 0.3) * s - 0.1 - (1 - out) * s * 0.5, z); o.rotation.y = a + rs(n + 9, -0.8, 0.8); o.rotation.x = -tilt; o.rotation.z = rs(n + 11, -0.3, 0.3) * u; o.scale.set(s, s * 0.62, s * 1.05); o.scale.multiplyScalar(Math.max(0.01, u * (0.3 + 0.7 * out)));
      } else if (n < RIM + HOP) {
        const a = ph + n * 2.399, r = R * Math.sqrt(rs(n + 1, 0.12, 0.92)), x = Math.sin(a) * r, z = Math.cos(a) * r, age = T - frontTime(r, R), v = rs(n + 2, 9, 17) * (1.1 - 0.5 * r / R), y = v * age - 21 * age * age, s = rs(n + 4, 0.9, 2.3);
        if (age < 0 || wetAt(x, z)) return;
        const k = Math.min(age, v / 21); // (it lies as it fell)
        const X = x + Math.sin(a) * k * 5, Z = z + Math.cos(a) * k * 5;
        o.position.set(X, Math.max(0.1 + low(X, Z), y), Z); o.rotation.set(k * rs(n + 5, -3, 3) * (y > 0 ? 1 : 0.2), a + k * 2, k * rs(n + 6, -2.4, 2.4) * (y > 0 ? 1 : 0.2)); o.scale.set(s * out, s * 0.66 * out, s * out);
      } else fly(n, T, o);
    });
  }
  _overSea = wet; S.land(fx, g, R, world, wet); _overSea = false; _under = null;
  flash(fx, world, g, 6, S.light, 300, 44 + R, 0, 0.02, 0.07, 0.6);
  at(fx, 0.001, () => { placePowerDecal(world, variant, p, Math.min(16, R * 0.52) * (dug ? 0.8 : 1), dug ? 0.34 : 0.8, 0.22, dug); world.bend?.(p, R * 1.3, 0.015, 0.5); });
  _live.push(fx.start());
  if (_live.length > MAX_LIVE) _live.shift().dispose();
  return true;
}
/** What a kaiju's stomp drives out in front of it: 'sea', 'snow', or the dust of the street (powerVfx.js pressure). */
export const stompFront = (variant) => STOMPS[variant]?.front || '';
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
let _lensed = false;
/** Run fn with the lens and the kaiju where they are in the large measure a small kaiju's powers are made in (miniKaiju.js). */
export function bigLens(fn) {
  if (_lensed) return fn();
  const { x, y, z } = fxEye, sx = fxStar.x, sy = fxStar.y, sz = fxStar.z, sw = fxStar.w;
  _lensed = true; fxEye.multiplyScalar(1 / MINI_SIZE); fxStar.multiplyScalar(1 / MINI_SIZE);
  try { return fn(); } finally { _lensed = false; fxEye.set(x, y, z); fxStar.set(sx, sy, sz, sw); }
}
/** Tick the live powers (game.js, next to updateAtomicBlasts). */
export function updateKaijuPowers(dt) {
  for (let i = _live.length - 1; i >= 0; i--) {
    const fx = _live[i];
    if (fx.world?.mini > 0) bigLens(() => fx.tick(dt)); else fx.tick(dt);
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
/** The kit, for the breath of Gorrak (atomicBlast.js), whose layers hang on his jaws and his back. */
export const powerKit = { KaijuFx, cloud, ribbon, evened, shards, hurl, over, env, cl, sm, glow, glint, burst, wisp, flare, smoke, dust, spray, DUST, ATOM, mark: placePowerDecal,
  /** His other moves, and those of Tridon and Mechra that have ribbons of their own, on a staging group (built, never ticked): the
   *  pool keeps their ribbons and stones for play. (20 u up: some of them are only there above the street) */
  stage(world) { _staging = true; try { for (const [who, move, R] of [['gorrak', 'charge', 20], ['gorrak', 'roar', 50], ['gorrak', 'ult', 90], ['tridon', 'beam', 90], ['mecha', 'charge', 20], ['mecha', 'impact', 16]]) { const g = new THREE.Group(); g.position.y = 20; world.scene.add(g); ORIGINALS[who][move](new KaijuFx(world, g, 1), g, R, world); } } finally { _staging = false; } },
};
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
