// Power art direction. A blow is told in beats: a glint and a crack of light (a frame or two), the body of it (fire, water,
// light, stone: layered, torn, moving), what it throws (sparks that streak, matter that falls), and a long cool aftermath.
// Light is shaded by its heat, never one flat colour: deep at its edge, its own colour through its body, white in its heart
// (fxBatch.js: FX_RAMP). No full-screen additive shells or domes.
import * as THREE from 'three';
import { isMobile, QUALITY_PROFILE } from './quality.js';
import { miniOf } from './miniKaiju.js';
import { FxMesh, sheetLayer, FX_MATTER, FX_FIRE, FX_HOT, FX_ENERGY, FX_STAR, FX_NOISE, FX_RAMP, fxEye, laid, LAY } from './fxBatch.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rand = (a, b) => a + Math.random() * (b - a);
const count = n => Math.max(4, Math.round(n * Math.max(.3, QUALITY_PROFILE.particleMul)));
const smooth01 = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// Pooled parts: a puff layer, a trail, a fragment batch is kept (mesh, geometry, material)
// when its effect ends and handed to the next effect of the same shape, so a power
// allocates no buffers in play (up-front loading audit: ~1,000 new GPU buffers per 10 s
// of powers on NYC). mesh.userData.poolKey marks a pooled part; shared parts
// (userData.shared on geometry / material) are never disposed. game.js's START loading
// stages every power, then warmPowerPool tops the pool up and draws it once.
const _pool = new Map();
const _noMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16), 16);
let _cap = 24; // parts kept per kind (raised to the warm fill)
const _poolStats = { made: 0, reused: 0, given: 0, byKey: {} };
if (typeof window !== 'undefined') window.__powerPool = { pool: _pool, stats: _poolStats }; // (QA: the up-front loading audit)
const _take = (key) => { const a = _pool.get(key); if (a && a.length) { _poolStats.reused++; return a.pop(); } _poolStats.made++; _poolStats.byKey[key] = (_poolStats.byKey[key] || 0) + 1; return null; };
// Shared, never disposed: the explosion's rock fragment and the barrage missile
let _cg = null, _cm = null, _mg = null, _mm = null;
const _shared = (o) => { o.userData.shared = true; return o; };
/** A lump of broken stone or concrete, about one unit across: a ball of facets pushed in and out, longer than it is tall.
 *  seed: which one. (They were twelve-sided dice.) */
export function rubbleGeometry(size = 1, seed = 1, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 53.3) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.72 + 0.46 * h(+x.toFixed(2), +y.toFixed(2), +z.toFixed(2));
    // (two flat breaks across it, as a slab has)
    x *= k; y *= k; z *= k; y = Math.min(y, 0.52); const c = x * 0.8 + z * 0.6; if (c > 0.66) { x -= (c - 0.66) * 0.8; z -= (c - 0.66) * 0.6; }
    p.setXYZ(i, x * 1.12 * size, y * 0.78 * size, z * 0.92 * size);
  }
  g.computeVertexNormals();
  return g;
}
const _chunkGeo = () => _cg || (_cg = _shared(rubbleGeometry(.13, 3, 0)));
const _chunkMat = () => _cm || (_cm = _shared(new THREE.MeshStandardMaterial({ color: 0x59534b, roughness: 1 })));
/** A missile, nose up: a tube with an ogive on it and four fins. (It was a cone.) */
const _missileGeo = () => {
  if (_mg) return _mg;
  const body = new THREE.LatheGeometry([[0, .82], [.05, .76], [.1, .64], [.125, .48], [.125, -.72], [.09, -.8], [0, -.8]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 8).toNonIndexed();
  const P = [...body.attributes.position.array], N = [...body.attributes.normal.array];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = [[.11, -.4], [.34, -.74], [.34, -.86], [.11, -.8]].map(([r, y]) => [c * r, y, s * r]);
    for (const f of [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]]) for (const i of f) { P.push(...q[i]); const w = f[0] ? -1 : 1; N.push(-s * w, 0, c * w); }
  }
  _mg = _shared(new THREE.BufferGeometry());
  _mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); _mg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return _mg;
};
const _missileMat = () => _mm || (_mm = _shared(new THREE.MeshStandardMaterial({ color: 0xa9adb0, roughness: .5, metalness: .35 })));
// Every explosion's rock fragments in one instanced draw per scene (it was one per explosion: ~21
// of a fight frame's draws). Explosion k owns instances [k, k + 1) * ROCKS, written in world
// space; the last one takes the place of one that ends.
const ROCKS = count(10), ROCK_OWNERS = isMobile ? 96 : 256; // (world.effects is capped at 45-60 / 180)
const _rocks = new WeakMap();
function _takeRocks(scene) {
  let R = _rocks.get(scene);
  if (!R) {
    const mesh = new THREE.InstancedMesh(_chunkGeo(), _chunkMat(), ROCKS * ROCK_OWNERS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.boundingSphere = new THREE.Sphere(); mesh.count = 0;
    mesh.name = 'blast_ballistic_fragments'; mesh.userData.vfxPool = true; // (game.js's teardown keeps its buffer)
    _rocks.set(scene, R = { mesh, owners: [] });
  }
  if (R.mesh.parent !== scene) scene.add(R.mesh);
  if (R.owners.length >= ROCK_OWNERS) return null;
  const own = { R, k: R.owners.length };
  R.owners.push(own);
  R.mesh.count = R.owners.length * ROCKS;
  return own;
}
function _dirtyRocks({ mesh }) {
  const a = mesh.instanceMatrix;
  a.clearUpdateRanges(); a.addUpdateRange(0, mesh.count * 16); a.needsUpdate = true;
}
function _giveRocks(own) {
  const { R, k } = own, last = R.owners.pop();
  if (last !== own) {
    R.mesh.instanceMatrix.array.copyWithin(k * ROCKS * 16, last.k * ROCKS * 16, (last.k + 1) * ROCKS * 16);
    last.k = k; R.owners[k] = last;
  }
  R.mesh.count = R.owners.length * ROCKS;
  if (R.mesh.count) _dirtyRocks(R); else R.mesh.removeFromParent();
}
// (the collapse / explosion family runs many at once: a rampage's collapses kept 50-100 of
// each alive on NYC; the world's effect cap is 180 desktop, 45-60 phones)
const _HEAVY = /explosion_fireball|^puff\|2\|energy_burst|^puff\|(12|16|24|30)\|smoke_plume_8x8\|0\||^puff\|(1|8|10|34)\|smoke_plume_8x8\|1\||dust_burst|__grit/;
/** START loading: every pooled kind topped up (heavy kinds to heavyMin, the rest to min: copies
 *  of the staged parts) and all of them drawn once with the level's fog, so the buffers of a
 *  run's worth of simultaneous powers exist before play. Returns the number of parts. */
export function warmPowerPool(renderer, camera, fog = null, min = 8, heavyMin = 48) {
  const sc = new THREE.Scene(); sc.fog = fog;
  let n = 0;
  for (const [key, a] of _pool) {
    const want = _HEAVY.test(key) ? heavyMin : key.startsWith('matter|') ? 2 : min; // (solid pieces: a few live at most; a stomp can follow the last one before that is done)
    while (a.length && a.length < want) {
      const src = a[0], c = src.clone();
      if (src.isFxMesh) { c.fx = _puffData(src.fx.n, src.fx.kind, src.fx.weight); c.matrixAutoUpdate = false; }
      if (!src.geometry.userData.shared) c.geometry = src.geometry.clone();
      if (!src.material.userData.shared) c.material = src.material.clone();
      if (src.geometry.isInstancedBufferGeometry) c.geometry.instanceCount = src.geometry.instanceCount;
      a.push(c);
    }
    if (a.length > _cap) _cap = a.length;
    for (const m of a) { m.frustumCulled = false; sc.add(m); n++; }
  }
  renderer.render(sc, camera);
  for (const [, a] of _pool) for (const m of a) sc.remove(m); // (every pooled part is frustumCulled false already)
  return n;
}
/** A part of this kind from the pool, back at its parent's origin (null: none free, the caller
 *  makes one and tags it userData.poolKey = key). */
export function takePowerPart(key) { const m = _take(key); if (m) _reset(m); return m; }
/** A pooled part back to the pool (an effect that does its own teardown: kaijuPowers.js). */
export function releasePowerPart(mesh) { _give(mesh); }
// (a part comes back where its last effect left it: placed at its parent's origin again)
function _reset(mesh) { mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1); mesh.visible = true; mesh.renderOrder = 0; }
function _give(mesh) {
  const k = mesh.userData.poolKey;
  _poolStats.given++;
  mesh.removeFromParent();
  // (its matrices are another mesh's, back in the pool: three must not free them. What the draw path keeps for it goes)
  if (mesh.userData.once) { if (mesh.isInstancedMesh) { const at = mesh.instanceMatrix; mesh.instanceMatrix = _noMatrix; mesh.dispose(); mesh.instanceMatrix = at; } return; }
  let a = _pool.get(k);
  if (!a) _pool.set(k, a = []);
  if (a.length < _cap) a.push(mesh);
  else { if (!mesh.geometry.userData.shared) mesh.geometry.dispose(); if (!mesh.material.userData.shared) mesh.material.dispose(); if (mesh.isInstancedMesh) mesh.dispose(); }
}

export class PowerEffect {
  // moves: animate() moves the group itself (else its matrix is worked out once)
  constructor(world, group, life, animate, moves = false) {
    this.mesh = group; this.life = this.maxLife = life; this.dead = false;
    if (!moves) { group.updateMatrix(); group.matrixAutoUpdate = false; }
    this.animate = animate; world.scene.add(group); animate(0, 0);
  }
  tick(dt) {
    if (this.dead) return;
    this.life -= dt; fxStep.dt = dt;
    if (this.life <= 0) {
      this.dead = true; this.mesh.removeFromParent();this.onDispose?.();
      const geometries = new Set(), materials = new Set(), pooled = [];
      this.mesh.traverse(o => {
        if (o.userData.poolKey) { pooled.push(o); return; }
        if (o.geometry && !o.geometry.userData.shared) geometries.add(o.geometry);
        for (const m of [].concat(o.material || [])) if (!m.userData.shared) materials.add(m);
      });
      for (const o of pooled) _give(o);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose(); // atlas textures belong to the cache
      return;
    }
    this.animate(this.maxLife - this.life, dt);
  }
}

// A layer of puffs (per-puff atlas frame, size, rotation and opacity; a procedural wispy mask
// before its sheet loads). Nothing of its own on the GPU: fxBatch.js draws every live layer's
// puffs together, in the order three sorts the layers in.
const _puffData = (n, kind, weight) => ({ kind, n, d: new Float32Array(n * 8), t: new Float32Array(n * 3), sheet: -1, weight });
const _pc = new THREE.Color();
/** The step of the effect being ticked (s): how fast its sparks fly is worked out from where they were. */
export const fxStep = { dt: 0 };
const _was = new WeakMap(); // a spark layer's fx -> x y z vx vy vz lit, per spark
// ember: a hot card is a spark, drawn out along the way it flies, not a soft ball of light. star: a glint, four long points
// and four short. energy: light of the card's own colour, its strength read off a grey sheet (energy_wisp_8x8 loops,
// energy_burst_8x8 plays once) or the fire's (fxBatch.js)
export function puffs(group, n, getTexture, { sheet = 'smoke_plume_8x8', hot = false, ember = false, star = false, energy = false, color = 0xffffff, textureWeight = star ? FX_STAR : energy ? FX_ENERGY : ember ? 0 : 1, additive = false } = {}) {
  if (star) hot = true; if (energy) additive = true;
  if (sheet === 'explosion_fireball_8x8') textureWeight += 2; // (its flames keep their own light: the matter kind is shaded by the day)
  const key = `puff|${n}|${sheet}|${+hot}|${+additive}|${textureWeight}`, old = _take(key);
  const mesh = old || new FxMesh(_puffData(n, hot ? FX_HOT : additive ? FX_FIRE : FX_MATTER, textureWeight));
  const fx = mesh.fx, d = fx.d, t = fx.t;
  _pc.set(color);
  for (let i = 0; i < n; i++) { t[i * 3] = _pc.r; t[i * 3 + 1] = _pc.g; t[i * 3 + 2] = _pc.b; }
  if (old) {
    // (a pooled layer comes back with the last effect's puffs: hidden)
    _reset(mesh);
    for (let i = 0; i < n; i++) d[i * 8 + 6] = 0;
  } else {
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; // (always at its group's origin)
    mesh.name = hot ? 'power_embers' : 'power_textured_matter'; mesh.userData.poolKey = key;
  }
  group.add(mesh);
  const spark = hot && textureWeight === 0;
  let was = null;
  if (spark) { was = _was.get(fx); if (!was) _was.set(fx, was = new Float32Array(n * 7)); else for (let i = 0; i < n; i++) was[i * 7 + 6] = 0; }
  return {
    n, mesh,
    tint(i, hex, k = 1) { _pc.setHex(hex); t[i * 3] = _pc.r * k; t[i * 3 + 1] = _pc.g * k; t[i * 3 + 2] = _pc.b * k; },
    set(i, x, y, z, w, h, rotation, opacity, frame = 0) {
      const o = i * 8;
      if (spark) {
        const q = i * 7, dt = fxStep.dt, lit = opacity >= .004;
        if (!lit || !was[q + 6]) was[q + 3] = was[q + 4] = was[q + 5] = 0;
        else if (dt > 1e-4) {
          const vx = (x - was[q]) / dt, vy = (y - was[q + 1]) / dt, vz = (z - was[q + 2]) / dt;
          // (one that goes round and round jumps back to where it began: it keeps the speed it had)
          if (!(vx * was[q + 3] + vy * was[q + 4] + vz * was[q + 5] < 0 && vx * vx + vy * vy + vz * vz > 14400)) { was[q + 3] = vx; was[q + 4] = vy; was[q + 5] = vz; }
        }
        was[q] = x; was[q + 1] = y; was[q + 2] = z; was[q + 6] = lit ? 1 : 0;
        d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = was[q + 3]; d[o + 5] = was[q + 4]; d[o + 6] = opacity < 0 ? 0 : opacity > 1 ? 1 : opacity; d[o + 7] = was[q + 5];
        return;
      }
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = h; d[o + 5] = rotation;
      d[o + 6] = opacity < 0 ? 0 : opacity > 1 ? 1 : opacity; d[o + 7] = frame;
    },
    flush() { fx.sheet = hot ? -1 : sheetLayer(getTexture(sheet)); },
  };
}

const TRAIL_VS = `
attribute vec3 tangent; attribute float side;
uniform float width; uniform float mini; uniform float len; varying vec2 vUv; varying float vS; varying float vLen; varying float vFace; uniform float energy; uniform float dash;
#include <fog_pars_vertex>
void main() {
 // (vS: how far along it, in world units, whatever its group is scaled by)
 vLen=len*length(mat3(modelMatrix)*tangent)/max(1e-4,length(tangent)*mini); vUv=uv; vS=uv.x*vLen; vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
 vec3 tv=normalize((modelViewMatrix*vec4(tangent,0.0)).xyz);
 vec3 eye=normalize(-mvPosition.xyz);
 vec3 across=cross(tv,eye); float d=length(across);
 across=d>.001?across/d:vec3(1,0,0);
 // (a ring of mist seen from its side folds over where it runs toward the lens: stars of torn paper. A beam may do that)
 vFace=mix(smoothstep(.3,.75,d),1.0,min(1.0,energy));
 // (current that jumps past the lens is not there: a thread of it was a pipe across the picture)
 vFace*=mix(1.0,smoothstep(4.0*mini,24.0*mini,-mvPosition.z),dash);
 mvPosition.xyz+=across*side*width*mini*.5;
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const TRAIL_FS = `
uniform vec3 color; uniform float time; uniform float opacity;
uniform float reveal; uniform float energy; uniform float loop; uniform float thin; uniform float dash; // (thin 1: it tapers to a point at its far end, as a crack does; dash 1: it runs in lengths with gaps between them, as current does)
varying vec2 vUv; varying float vS; varying float vLen; varying float vFace;
#include <fog_pars_fragment>
${FX_NOISE}${FX_RAMP}
void main() {
 // A stream: light through its middle, its edge torn by what races along it. (Its noise was laid over its whole length,
 // however long: a long beam came out as a row of beads.)
 float e=min(1.0,energy), v=abs(vUv.y*2.0-1.0), body;
 // (drawn out to nothing at both ends, over a few units: cut square, a short one was a rod. A closed ring has none)
 float taper=min(7.0,vLen*.3), ends=mix(smoothstep(0.0,taper,vS)*smoothstep(0.0,taper,vLen-vS),1.0,loop);
 body=max(0.0,1.0-v/(.35+.65*ends));
 // n: its ragged edge, m: how thick it is here, q: the threads in it, drawn out along its length
 float n=fbm(vec2(vS*.19-time*24.0,vUv.y*3.0)), m=noise(vec2(vS*.06-time*9.0,3.7));
 float bent=vUv.y*7.0+2.6*noise(vec2(vS*.05-time*6.0,9.1)), q=1.0-abs(2.0*noise(vec2(vS*.055-time*11.0,bent))-1.0);
 q=pow(q,3.0);
 float torn=smoothstep(.16,.7,body*(.8+.7*m)+(n-.5)*(.7+.9*v));
 float edge=torn*(pow(body,2.2)*(.3+.5*n)+pow(body,1.1)*q*.75);
 float tip=clamp(5.0/max(1.0,vLen),.02,.3), head=1.0-smoothstep(reveal-tip,reveal,vUv.x+(n-.5)*tip); // (its front end fades over 5 units too)
 vec3 rgb=color; float a=clamp(edge*head*ends*opacity*vFace,0.0,1.0);
 // (mist takes the light of the hour, as the cards of smoke do: it kept its noon white into the evening)
 #ifdef USE_FOG
 if(e<=0.0&&uLook[0].w>.5) rgb=min(rgb,rgb*uLook[19].rgb*1.5+uLook[3].rgb*.072);
 #endif
 if(e>0.0) {
  // Energy: a body with an outline that swells and necks as it races along, threads wound through it, surges of light that
  // run down it, shaded by its heat. (It was a soft tube, as bright at its edge as through its middle)
  // (its heart is rounded and never narrower than a pixel: a thin one had a dotted seam down its middle)
  float rim=(1.0-.78*thin*vUv.x)*(.46+.34*noise(vec2(vS*.045-time*7.0,3.7))+.30*noise(vec2(vS*.17-time*20.0,vUv.y*1.6+7.0)))*(.28+.72*ends);
  float on=mix(1.0,smoothstep(.34,.60,noise(vec2(vS*.045-time*9.0,2.3))*.72+noise(vec2(vS*.16-time*21.0,8.1))*.28),dash); rim*=.35+.65*on;
  float vc=max(v,fwidth(vUv.y)), b=max(0.0,1.0-(sqrt(vc*vc+.012)-.1095)/max(.02,rim)), surge=smoothstep(.58,.92,noise(vec2(vS*.038-time*14.0,1.3)));
  float I=(.74*pow(b,1.35)+.42*q*sqrt(b)+(n-.5)*.70*(1.0-b)*step(.001,b)+.50*surge*b*b)*mix(.62,1.0,e)*min(1.35,.8+.2*energy);
  I*=.18+.82*on;
  float out0=(1.0-clamp(opacity,0.0,1.0))*.45; I=max(0.0,I-out0)/(1.0-out0);
  rgb=fxRamp(color,min(1.0,I)); a=clamp(smoothstep(.02,.24,I)*head*ends*min(1.0,opacity*1.35)*vFace,0.0,1.0);
 }
 gl_FragColor=vec4(rgb,a);
 if(a<.003) discard;
 #include <fog_fragment>
 // Premultiplied: energy adds its light and hides a little of what is behind it (only added, it turned pale on a day sky)
 gl_FragColor.rgb*=gl_FragColor.a;
 gl_FragColor.a*=mix(1.0,.66,e);
}`;
// points: one polyline [[x,y,z], ...], or several ([[[x,y,z], ...], ...]) drawn as one mesh
// (a small kaiju's powers stand in a group a sixth of the size: miniKaiju.js)
function trailSize() { this.material.uniforms.mini.value = miniOf(this); }
export function trail(group, points, color, width, energy = 1, thin = 0, dash = 0) {
  const pos = [], tangents = [], uv = [], sides = [], idx = [];
  const strips = Array.isArray(points[0][0]) ? points : [points];
  const L0 = strips[0], end = L0[L0.length - 1], loop = Math.hypot(L0[0][0] - end[0], L0[0][1] - end[1], L0[0][2] - end[2]) < 1e-3 ? 1 : 0;
  let len = 0;
  for (const line of strips) for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]) / strips.length;
  // (pooled by its topology: the strips' lengths; positions and tangents rewritten in place)
  const key = `trail|${strips.map((l) => l.length).join(',')}|${energy ? 1 : 0}`, old = _take(key);
  if (old) {
    const P = old.geometry.attributes.position, Tn = old.geometry.attributes.tangent;
    let v = 0;
    for (const line of strips) for (let i = 0; i < line.length; i++) {
      const p = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      for (let k = 0; k < 2; k++, v++) { P.setXYZ(v, p[0], p[1], p[2]); Tn.setXYZ(v, b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    }
    P.needsUpdate = Tn.needsUpdate = true;
    old.geometry.computeBoundingSphere();
    const u = old.material.uniforms;
    u.color.value.setHex(color); u.width.value = width; u.time.value = 0; u.opacity.value = 1; u.reveal.value = 1.03; u.energy.value = energy; u.len.value = len; u.loop.value = loop; u.thin.value = thin; u.dash.value = dash;
    _reset(old); old.onBeforeRender = trailSize; group.add(old); // (a clone in the pool has not got it)
    return { mesh: old, uniforms: u };
  }
  let base = 0;
  for (const line of strips) {
    for (let i = 0; i < line.length; i++) {
      const p = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      for (let k = 0; k < 2; k++) {
        pos.push(...p); tangents.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        uv.push(i / (line.length - 1), k); sides.push(k ? 1 : -1);
      }
      if (i < line.length - 1) { const j = base + i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    base += line.length * 2;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', pos, 3], ['tangent', tangents, 3], ['uv', uv, 2], ['side', sides, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  g.setIndex(idx);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    color: { value: new THREE.Color(color) }, width: { value: width }, mini: { value: 1 }, time: { value: 0 },
    opacity: { value: 1 }, reveal: { value: 1.03 }, energy: { value: energy }, len: { value: len }, loop: { value: loop }, thin: { value: thin }, dash: { value: dash },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, premultipliedAlpha: true });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'power_directional_trail'; mesh.frustumCulled = false; mesh.onBeforeRender = trailSize; group.add(mesh);
  mesh.userData.poolKey = key;
  return { mesh, uniforms };
}

// The front of a blow (pressure): how long it runs, how hard it brakes, and when it passes r on its way out to R
const FRONT_RUN = .93, FRONT_K = 2.7;
export const frontTime = (r, R) => FRONT_RUN * (1 - Math.pow(1 - Math.min(.995, Math.max(0, r / R)), 1 / FRONT_K));

export function oriented(pos, dir) {
  const g = new THREE.Group(); g.position.copy(pos);
  // (turned by its heading and its pitch, so that up stays up: the shortest turn from +z rolled it over wherever a kaiju faced -z)
  if (dir) { const d = dir.clone().normalize(); g.quaternion.setFromEuler(new THREE.Euler(-Math.asin(clamp(d.y, -1, 1)), Math.atan2(d.x, d.z), 0, 'YXZ')); }
  return g;
}

export function powerBuilders(getTexture, placeScorch = () => {}, lightBurst = () => null) {
  // (the same light, hotter: its second colour comes up first, so that red burns to orange and yellow, not to pink)
  const deeper = (hex) => { _pc.setHex(hex); return _pc.setRGB(Math.pow(_pc.r, 1.45) * .88, Math.pow(_pc.g, 1.45) * .88, Math.pow(_pc.b, 1.45) * .88).getHex(); };
  const hotter = (hex) => { _pc.setHex(hex); const lo = Math.min(_pc.r, _pc.g, _pc.b), k = c => Math.pow(c, c === lo ? .75 : .32); return _pc.setRGB(k(_pc.r), k(_pc.g), k(_pc.b)).getHex(); };
  /** The great beam (Mechra's cannon, two of the ultimates). Light is drawn in to where it leaves from; a star and a crack; then a
   *  fat, torn body in three threads that kick as it fires and fires again, a white heart, clots of it racing down it, a coil that
   *  holds it together till it bursts; at the end the last of it leaves the barrel and runs out along its way.
   *  (Three smooth rods, one in the other, that faded where they hung.) */
  function beam({ world, origin, dir, length = 100, color = 0xff5a24 }) {
    const group = oriented(origin, dir), life = 1.15, T0 = .035, OFF = .6, hot = hotter(color), beats = [T0, .27, .45];
    const thread = (k, amp) => Array.from({ length: 25 }, (_, i) => { const u = i / 24, A = amp * Math.min(1, u * 6); return [Math.sin(u * 13 + k * 2.1) * A, Math.cos(u * 9.5 + k * 1.3) * A, u * length]; });
    const turns = clamp(length / 24, 2, 9), wound = (ph) => Array.from({ length: 97 }, (_, i) => { const u = i / 96, a = ph + u * turns * TAU, r = 2.6 + 1.2 * u; return [Math.sin(a) * r, Math.cos(a) * r, u * length]; });
    // (deep outside, its own colour through the middle, hot in its heart: one width of one colour was a strip of red paper)
    const body = trail(group, [thread(1, 1.5), thread(2, 2)], deeper(color), 9, .72), flow = trail(group, [thread(0, .4), thread(5, 1.3)], color, 5.6, 1);
    const core = trail(group, thread(3, .5), hot, 3.2, 1.8);
    const coil = trail(group, [wound(0), wound(Math.PI)], hot, 1.6, 1.2);
    const star = puffs(group, 2, getTexture, { star: true, color: hot });
    const crack = puffs(group, 4, getTexture, { sheet: 'energy_burst_8x8', energy: true, color });
    const clots = puffs(group, count(16), getTexture, { sheet: 'energy_wisp_8x8', energy: true, color });
    const sparks = puffs(group, count(60), getTexture, { hot: true, ember: true, color: hot });
    return new PowerEffect(world, group, life, T => {
      const age = T - T0, front = clamp(age / .06), gone = clamp((T - OFF) / .22), out = gone * gone * (3 - 2 * gone);
      let kick = 0; for (const b of beats) if (T >= b) kick = Math.max(kick, Math.exp(-(T - b) * 11));
      const thick = (.62 + .55 * kick) * (1 - .55 * gone) * (1 + .07 * Math.sin(T * 63) + .05 * Math.sin(T * 107));
      for (const [j, tr] of [body, flow, core, coil].entries()) {
        const u = tr.uniforms; u.time.value = T * (j === 3 ? .6 : 1 + j * .25) + j * 3; u.reveal.value = front * 1.06;
        tr.mesh.visible = age > 0 && gone < 1; tr.mesh.scale.z = Math.max(.001, 1 - out); tr.mesh.position.z = length * out;
        u.width.value = j === 3 ? 1.5 + kick : [10.5, 6.2, 3.3][j] * thick;
        u.opacity.value = clamp(age / .02) * (1 - gone * gone) * (j === 3 ? .9 * clamp((.56 - T) / .26) : 1);
      }
      // (it turns, and lets go: wider and thinner, before the shot is over)
      const loose = clamp((T - .3) / .36), s = .75 + .25 * front + .9 * loose * loose; coil.mesh.rotation.z = T * 21; coil.mesh.scale.x = coil.mesh.scale.y = s;
      for (let i = 0; i < 2; i++) { const b = T - beats[i], w = i ? 15 : 30; star.set(i, 0, 0, 1.5, w, w * .7, .1, b < 0 || b > .11 ? 0 : 1 - b / .11); }
      for (let i = 0; i < 4; i++) {
        const b = T - beats[[0, 0, 1, 2][i]] - (i === 1 ? .03 : 0), q = b / (i ? .32 : .42), w = [15, 9, 10, 9][i] * (.7 + .55 * Math.sqrt(clamp(q)));
        crack.set(i, 0, 0, [1.2, 6, 2, 2][i], w, w, i * 1.7, q < 0 || q > 1 ? 0 : 1 - q * q, 14 + q * 40);
      }
      for (let i = 0; i < clots.n; i++) {
        // (before it goes, the first of them are drawn in to where it will leave from)
        if (age < 0) { const q = clamp(T / T0), a = i * 2.399, r = 7 * (1 - q); clots.set(i, Math.sin(a) * r, Math.cos(a) * r, 1 + r * .4, 4, 4, a, i < 6 ? q * .8 : 0, (i * 9) % 63); continue; }
        const z = (age * randStable(i + 3, 190, 280) + (i / clots.n) * length) % length, k = randStable(i + 5, .7, 1.25), near = clamp(z / 8), a = i * 2.4;
        clots.set(i, Math.sin(a) * 1.3 * near, Math.cos(a) * 1.3 * near, z, 6 * k * thick * (.6 + .6 * near), 6 * k * thick * (.6 + .6 * near), a + T * 7,
          z > front * length || z < out * length ? 0 : (1 - gone) * .92, (T * 40 + i * 9) % 63);
      }
      for (let i = 0; i < sparks.n; i++) {
        // (thrown off it as the front goes by and all along its burning, on down its way, falling as they cool)
        const z0 = randStable(i + 40, 0, 1), born = T0 + z0 * .09 + (i % 3) * randStable(i + 60, .06, .2), q = T - born, a = i * 2.4, r = 1.2 + randStable(i, 9, 30) * q;
        sparks.set(i, Math.cos(a) * r, Math.sin(a) * r - 15 * q * q, Math.min(length, z0 * length + q * randStable(i + 20, 25, 80)), randStable(i + 9, .6, 1.5), 0, 0, q < 0 ? 0 : clamp(1.15 - q / randStable(i + 11, .28, .62)));
      }
      star.flush(); crack.flush(); clots.flush(); sparks.flush();
    }, true); // (it goes along with the mouth: game.js moves it)
  }

  /** Everything that blows up. In its order: a glint and a burst of light (two frames of a comic's explosion), fire that rolls
   *  out through its own smoke and cools (its sheet), sparks and stones thrown clear, burning pieces that draw fingers of smoke
   *  after them, a skirt of dust, and smoke that climbs away.
   *  (It was one dark ball that grew, and its sparks were four hundredths of a unit wide.) */
  function explosion({world,pos,args=[]}) {
    const scale=clamp(args[0]??1,.25,4),group=oriented(pos),life=3.2;
    group.scale.setScalar(scale);
    const glint=puffs(group,1,getTexture,{star:true,color:0xffc46a});
    const crack=puffs(group,2,getTexture,{sheet:'energy_burst_8x8',energy:true,color:0xff9a3c});
    const flame=puffs(group,count(6),getTexture,{sheet:'explosion_fireball_8x8'});
    const smoke=puffs(group,count(12),getTexture,{color:0xaca69c});
    const ARMS=6,tails=puffs(group,count(30),getTexture,{color:0x8f877d});
    const dust=puffs(group,count(14),getTexture,{sheet:'dust_burst_8x8',color:0xb8ac94,textureWeight:.5});
    const embers=puffs(group,count(34),getTexture,{hot:true,ember:true,color:0xffa253});
    const rocks=_takeRocks(world.scene),gx=group.position.x,gy=group.position.y,gz=group.position.z,turn=rand(0,TAU);
    // (a layer whose every card is out is hidden: half of a live explosion's, most of its life)
    const sea=!!(pos.y<4&&world.isWater?.(pos.x,pos.z)),flameEnd=sea?.85:1.35,airborne=pos.y>5||sea,F=Array.from({length:flame.n},(_,i)=>({a:turn+i*2.399,r:i?rand(.9,1.8):0,d:i*.035,k:i?rand(.5,.85):1,up:rand(.6,1.5)}));
    // (what is thrown out of it burning: up, over and down, each its own way)
    const A=Array.from({length:ARMS},(_,k)=>({x:Math.sin(turn+k*1.05+rand(-.3,.3)),z:Math.cos(turn+k*1.05+rand(-.3,.3)),v:rand(5,13),u:rand(8,17)}));
    const thrown=(q,t,o)=>{const s=(1-Math.exp(-t*1.6))/1.6;o[0]=q.x*q.v*s;o[1]=1.2+q.u*t-11*t*t;o[2]=q.z*q.v*s;return o;},at=[0,0,0];
    if(airborne)dust.mesh.visible=false;
    if(sea)for(let i=0;i<smoke.n;i++)smoke.tint(i,0xdfe6ea); // (over water the fire goes over into steam)
    let rocksT=-1;
    if(pos.y<4)placeScorch(world,pos,3.4*scale);
    const lamp=lightBurst(world,pos,scale);
    const effect=new PowerEffect(world,group,life,T=>{
      lamp?.update(T);
      if(T>.13)glint.mesh.visible=false;else glint.set(0,0,1.6,0,15+T*50,11+T*30,.12,1-T/.13);
      if(T>.42)crack.mesh.visible=false;else for(let i=0;i<crack.n;i++){const q=T/(i?.42:.3);crack.set(i,0,1.6,0,(i?11:7.5)*(.75+.35*q),(i?11:7.5)*(.75+.35*q),turn+i*1.1,q<1?1-q*q*.5:0,8+q*46);}
      if(T>flameEnd)flame.mesh.visible=false;else for(let i=0;i<flame.n;i++) {
        const f=F[i],age=Math.max(0,T-f.d),out=1-Math.exp(-age*4.5),size=(3.4+8.2*out)*f.k;
        flame.set(i,Math.sin(f.a)*f.r*(.5+1.6*out),1.5+f.up*(1.5*out+age*1.6),Math.cos(f.a)*f.r*(.5+1.6*out),size,size,f.a*1.7+age*.25,
          T<f.d?0:clamp((flameEnd-T)/.3),Math.min(62,2+age*48));
      }
      for(let i=0;i<smoke.n;i++) {
        const delay=.22+i*.03,age=Math.max(0,T-delay),a=i*2.399;
        const r=(1-Math.exp(-age*2.5))*randStable(i,1.5,5.0),size=2.2+Math.sqrt(age)*3.4;
        smoke.set(i,Math.sin(a)*r+age*.7,1.2+age*randStable(i,1.4,3.4),Math.cos(a)*r,
          size,size*randStable(i,.8,1.3),a+age*.12,T<delay?0:Math.min(1,age*5)*clamp((life-T)/1.2)*.48,
          Math.min(62,6+age*18));
      }
      if(T>1.75)tails.mesh.visible=false;else for(let i=0;i<tails.n;i++) {
        // (a link stays where the piece was when it left it, and swells there)
        const j=Math.floor(i/ARMS),e=.05+j*.085,age=T-e;
        if(age<0){tails.set(i,0,0,0,1,1,0,0);continue;}
        thrown(A[i%ARMS],e,at);const size=(1+2.3*(1-Math.exp(-age*3)))*(1.15-j*.12);
        tails.set(i,at[0]+age*.4,Math.max(size*.3,at[1]+age*.9),at[2],size,size,i*1.7+age*.3,Math.min(1,age*14)*clamp(1-age/1.35)*.62,10+Math.min(1,age/1.35)*48);
      }
      if(T>1.8)dust.mesh.visible=false;else if(!airborne)for(let i=0;i<dust.n;i++) {
        // (low and wide, lying down along the street: it stood about the blast in four thin tufts)
        const a=i*2.399,r=(1-Math.exp(-T*4.2))*randStable(i,4,11),size=1.6+(1-Math.exp(-T*3))*4;
        dust.set(i,Math.cos(a)*r,size*.2+T*.3,Math.sin(a)*r,size*1.75,size*.62,randStable(i,-.35,.35),
          Math.min(1,T*20)*clamp(1-T/1.8)*.6,Math.min(62,12+T*29));
      }
      if(T>1.25)embers.mesh.visible=false;else for(let i=0;i<embers.n;i++) {
        if(i<ARMS){const y=thrown(A[i],T,at)[1];embers.set(i,at[0],y,at[2],1.25-T*.5,0,0,y<.1?0:clamp(1.3-T/.7));continue;}
        const a=turn+i*2.399,v=randStable(i,7,34)*(1-Math.exp(-T*3))/3,y=1+T*randStable(i+7,4,22)-14*T*T;
        embers.set(i,Math.sin(a)*v,y,Math.cos(a)*v,randStable(i+3,.3,.8),0,0,y<.1?0:clamp(1.25-T/randStable(i,.4,1.1)));
      }
      // (the rocks fly for 1.8 s, lie there, and shrink away over the last .45: written only then)
      const t=Math.min(T,1.8),k=clamp((life-T)/.45);
      if(rocks&&(t!==rocksT||k<1)) {
        rocksT=t;
        const M=rocks.R.mesh.instanceMatrix.array,s=k*scale;
        for(let i=0,o=rocks.k*ROCKS*16;i<ROCKS;i++,o+=16) {
          const a=i*2.399,v=randStable(i,2,7)*t;
          // (turned t*4+i about x after t*7+i about y: three's XYZ Euler)
          const cx=Math.cos(t*4+i),sx=Math.sin(t*4+i),cy=Math.cos(t*7+i),sy=Math.sin(t*7+i);
          M[o]=cy*s;M[o+1]=sx*sy*s;M[o+2]=-cx*sy*s;M[o+3]=0;
          M[o+4]=0;M[o+5]=cx*s;M[o+6]=sx*s;M[o+7]=0;
          M[o+8]=sy*s;M[o+9]=-sx*cy*s;M[o+10]=cx*cy*s;M[o+11]=0;
          M[o+12]=gx+Math.sin(a)*v*scale;M[o+13]=gy+Math.max(.07,randStable(i,3,9)*t-7*t*t)*scale;M[o+14]=gz+Math.cos(a)*v*scale;M[o+15]=1;
        }
        _dirtyRocks(rocks.R);
      }
      glint.flush();crack.flush();flame.flush();smoke.flush();tails.flush();dust.flush();embers.flush();
    });
    effect.onDispose=()=>{lamp?.dispose();if(rocks)_giveRocks(rocks);};return effect;
  }

  function dustBurst({world,pos,args=[]}) {
    const radius=clamp(args[0]??14,1,35),group=oriented(pos),life=2.5;
    // (one layer size for every burst, so they share one pool: the burst's own count lit, the rest hidden)
    const dust=puffs(group,count(32),getTexture,{sheet:'dust_burst_8x8',color:0xb8ae9d,textureWeight:.4}),dustN=count(Math.min(32,(args[1]??8)*2));
    const wet=!!world.isWater?.(pos.x,pos.z)&&pos.y<4;
    // (spray; and on land no two of them the same shade: one flat tan, it was a paper cloud)
    for(let i=0;i<dust.n;i++)if(wet)dust.tint(i,0xe4f1f6,1.9);else dust.tint(i,0xb8ae9d,randStable(i+17,.82,1.22));
    const grit=puffs(group,count(12),getTexture,{sheet:'__grit',color:0x5c564c});
    return new PowerEffect(world,group,life,T=>{
      for(let i=0;i<dustN;i++) {
        const delay=i%4*.035,age=Math.max(0,T-delay),a=i*2.399;
        const r=radius*(1-Math.exp(-age*2.6))*randStable(i,.3,1),size=1+radius*.22+age*2;
        dust.set(i,Math.sin(a)*r+age*.6,size*.4+Math.sqrt(age)*radius*.07,Math.cos(a)*r,size*1.4,size,a+age*.06,
          T<delay?0:Math.min(1,age*14)*clamp((life-T)/1.4)*.58,Math.min(62,5+age*24));
      }
      if(T>1.1)grit.mesh.visible=false;else for(let i=0;i<grit.n;i++) {
        const a=i*2.399,v=randStable(i,2,radius*.6),t=Math.min(T,1);
        grit.set(i,Math.sin(a)*v*t,Math.max(.04,t*randStable(i,2,6)-6*t*t),Math.cos(a)*v*t,.1+radius*.012,.13+radius*.014,a,clamp(1-T/1.1));
      }
      dust.flush();grit.flush();
    });
  }

  function tracer({world,origin,dir,length=100,role='infantry'}) {
    // (a hair of light a twentieth of a unit wide: at the other end of a street nobody saw it pass)
    const group=oriented(origin,dir),tank=role==='tank',speed=tank?650:1100;
    const duration=length/speed+.07,streak=tank?20:role==='helicopter'?13:11;
    const ribbon=trail(group,[[0,0,0],[0,0,streak*.5],[0,0,streak]],tank?0xff9a3c:0xffb851,tank?.75:role==='helicopter'?.42:.24,1.6);
    const positions=ribbon.mesh.geometry.attributes.position;
    return new PowerEffect(world,group,duration,T=>{
      const head=Math.min(length,T*speed+1),tail=Math.max(0,head-streak*(1-clamp((T-duration+.07)/.07)*.8));
      for(let i=0;i<6;i++)positions.setZ(i,tail+(head-tail)*(i>>1)/2);
      positions.needsUpdate=true;ribbon.uniforms.time.value=T;ribbon.uniforms.len.value=Math.max(.5,head-tail);
      ribbon.uniforms.opacity.value=clamp((duration-T)/.07);
    });
  }

  /** Where a shot lands: a star and a crack of light on the surface, sparks that skid off it, the dust of what was hit thrown out
   *  along its face (normal). kind 'kaiju': off a hide as hard as rock, nothing but light, sparks and gun smoke. role 'shell': a
   *  cannon's round, with a lick of fire. energy: where a beam comes down. */
  function ballisticImpact({world,pos,normal=new THREE.Vector3(0,1,0),role='infantry',kind='concrete',color=0x8bd9ff,energy=false}) {
    const shell=role==='shell',hide=kind==='kaiju',group=oriented(pos),scale=energy?3:role==='tank'?3.5:shell?2.9:role==='helicopter'?1.2:.62;
    const life=energy?1.8:role==='tank'||shell?1.7:1.05,turn=rand(0,TAU);
    const dust=puffs(group,count(energy?18:12),getTexture,hide?{color:0x8d8983,textureWeight:.9}:{sheet:'dust_burst_8x8',color:0xb4ab98,textureWeight:.5});
    const sparks=puffs(group,count(energy?34:shell?26:16),getTexture,{hot:true,ember:true,color:energy?color:hide?0xffc070:0xffa95e});
    const crack=puffs(group,energy?3:2,getTexture,{sheet:'energy_burst_8x8',energy:true,color:energy?color:0xff9a3c});
    const star=puffs(group,1,getTexture,{star:true,color:energy?color:0xffc27a});
    const flame=shell?puffs(group,3,getTexture,{sheet:'explosion_fireball_8x8'}):energy?puffs(group,4,getTexture,{sheet:'energy_wisp_8x8',energy:true,color}):null;
    const n=normal.clone().normalize(),side=new THREE.Vector3().crossVectors(n,new THREE.Vector3(0,1,0));
    if(side.lengthSq()<.001)side.set(1,0,0);else side.normalize();
    const up=new THREE.Vector3().crossVectors(n,side).normalize();
    if(energy && pos.y<4)placeScorch(world,pos,4);
    const lamp=energy||scale>2?lightBurst(world,pos,energy?.8:.5,{color:energy?color:0xffa050,quiet:true}):null;
    // (out: along the normal, over: across the face, turned a)
    const put=(p,i,a,over,out,lift,w,h,r,o,f)=>{const c=Math.cos(a)*over,q=Math.sin(a)*over;p.set(i,side.x*c+up.x*q+n.x*out,side.y*c+up.y*q+n.y*out+lift,side.z*c+up.z*q+n.z*out,w,h,r,o,f);};
    const effect=new PowerEffect(world,group,life,T=>{
      lamp?.update(T);
      for(let i=0;i<dust.n;i++) {
        const a=turn+i*2.399,k=randStable(i,.35,1),go=1-Math.exp(-T*5.5),size=scale*(.5+k*(1-Math.exp(-T*3))*1.9);
        put(dust,i,a,go*scale*k*1.5,scale*(.2+go*(1.6-k)*1.3),T*.8,size*(hide?1:1.35),size*(hide?1:.8),a*.2+T*.3,
          Math.min(1,T*35)*clamp((life-T)/(life*.75))*(hide?.42:.55),Math.min(62,8+T*46));
      }
      for(let i=0;i<sparks.n;i++) {
        // (most of them skid off along the face, the rest fly straight back out of it)
        const a=turn+i*2.399,v=randStable(i,2.4,8.5)*Math.sqrt(scale)*1.9,t=(1-Math.exp(-T*2.2))/2.2,back=i%3===0;
        put(sparks,i,a,v*t*(back?.35:1),scale*.1+v*t*(back?1.1:.45),v*t*.35-13*T*T,Math.max(.24,scale*randStable(i+3,.12,.26)),0,0,clamp(1.3-T/randStable(i+9,.4,.95)),0);
      }
      const cl0=energy?.42:.12;
      // (not its last frames: loose petals round nothing, a firework)
      if(T>cl0)crack.mesh.visible=false;else for(let i=0;i<crack.n;i++){const q=T/cl0,s=energy?scale*(5.6-i*1.5)*(.7+.4*q):scale*(i?1.5:2.3)*(.75+.45*q);
        put(crack,i,0,0,scale*(.25+.4*i),0,s,s,turn+i*1.9,1-q*q*.8,(energy?6:9)+q*(energy?34:18));}
      if(T>.08)star.mesh.visible=false;else put(star,0,0,0,scale*.35,0,scale*(3.6+T*24),scale*(3+T*18),turn*.05,1-T/.08);
      if(flame){const end=energy?.55:.62;if(T>end)flame.mesh.visible=false;else for(let i=0;i<flame.n;i++){const age=Math.max(0,T-i*.03),q=1-Math.exp(-age*6),s=energy?scale*(1.6+2.6*q)*(1-i*.14):scale*(.9+1.7*q)*(1-i*.2);
        put(flame,i,turn+i*2.1,scale*q*(i?.7:.1),scale*(.3+q*.7),age*2,s,s,turn+i*2+age*(energy?3:.6),T<i*.03?0:clamp((end-T)/.25)*(energy?.8:1),energy?(T*40+i*17)%63:Math.min(62,3+age*78));}}
      dust.flush();sparks.flush();crack.flush();star.flush();flame?.flush();
    });
    effect.onDispose=()=>lamp?.dispose();return effect;
  }

  /** Something is about to leave the source (jaws, a cannon): sparks of its colour drawn in from all round, faster as they come,
   *  light that winds itself up there, and in the last moment a star. (Twenty motes a finger wide: nobody saw them.) */
  function charge({world,source,life=1.3,color=0x77d9ff}) {
    const group=new THREE.Group(),sparks=puffs(group,count(26),getTexture,{hot:true,ember:true,color});
    const curl=puffs(group,6,getTexture,{sheet:'energy_wisp_8x8',energy:true,color}),star=puffs(group,1,getTexture,{star:true,color});
    return new PowerEffect(world,group,life,T=>{
      source.getWorldPosition(group.position);
      const u=T/life,build=u*u*.6+u*.4;
      for(let i=0;i<sparks.n;i++) {
        // (each falls in along a curl of its own, from as far out as his shoulders)
        const last=randStable(i+3,.22,.42),q=T/last+randStable(i,0,1),k=q%1,in0=1-k*k,a=i*2.399+Math.floor(q)*1.7+k*1.4,b=randStable((i*3+Math.floor(q)*17)%1000,-.9,1.1),r=randStable(i+5,7,13)*in0;
        sparks.set(i,Math.sin(a)*Math.cos(b)*r,Math.sin(b)*r,Math.cos(a)*Math.cos(b)*r,randStable(i+7,.45,.95)*(.6+.6*build),0,0,Math.min(1,k*5)*(T<last*randStable(i,0,.5)?0:1)*(1-.3*k));
      }
      for(let i=0;i<curl.n;i++) {
        const s=(1.6+4.6*build)*randStable(i+2,.6,1.25)*(1+.12*Math.sin(T*47+i*2)),a=i*2.1+T*7;
        curl.set(i,Math.sin(a)*s*.16,Math.cos(a)*s*.16,Math.sin(a*1.7)*s*.2,s,s*randStable(i+4,.6,1),i*1.7-T*randStable(i+6,5,11),clamp(T*9-i*.25)*.9,(T*34+i*9)%63);
      }
      const end=life-T;if(end<.09)star.set(0,0,0,0,11+60*(.09-end),9+48*(.09-end),.15,1);else star.set(0,0,0,0,1,1,0,0);
      sparks.flush();curl.flush();star.flush();
    },true);
  }

  /** The front a blow drives out along the ground: a low sharp edge of dust licking ahead, the wall of it standing up right behind
   *  and curling over, what it leaves hanging, and bits of the street thrown up where it goes by. It stops where the blow does
   *  (args[1]). Over water a curtain of it is thrown up instead. args[2]: 'sea' or 'snow', where its kaiju brings that with it.
   *  args[3]: the colour of the dust at (x, z), null for a street's own (groundClods.js).
   *  (It was three dozen brown tufts, all of a size.) */
  function pressure({ world, pos, args = [] }, ultimate = false) {
    const radius = args[1] ?? 60, life = ultimate ? 1.9 : 1.55, run = ultimate || radius > 60 ? life * .72 : FRONT_RUN, snow = args[2] === 'snow', own = typeof args[3] === 'function' ? args[3] : null;
    const group = oriented(pos); group.position.y = .12;
    const wall = puffs(group, count(ultimate ? 84 : 66), getTexture, { color: 0xe6dccb });
    const skirt = puffs(group, count(ultimate ? 70 : 48), getTexture, { sheet: 'dust_burst_8x8', color: 0xdcd6cc });
    const grit = puffs(group, count(30), getTexture, { color: 0x4a453b });
    const turn = rand(0, TAU), wet = args[2] === 'sea' ? () => true : typeof world.isWater === 'function' ? world.isWater : null, seaW = new Uint8Array(wall.n), seaS = new Uint8Array(skirt.n), seaG = new Uint8Array(grit.n);
    const front = T => { const u = 1 - clamp(T / run); return radius * (1 - Math.pow(u, FRONT_K)); }, H = clamp(radius * .16, Math.min(3.4, radius * .26), ultimate ? 13 : 10);
    // (rank 0 is the edge itself, every other card; 1 the crest over it, 2 what trails behind)
    const rankOf = i => i % 2 === 0 ? 0 : i % 4 === 1 ? 1 : 2, angW = i => turn + (i + randStable(i, -.5, .5)) / wall.n * TAU, angS = i => turn + .3 + (i + randStable(i + 3, -.5, .5)) / skirt.n * TAU, angG = i => turn + i * 2.399;
    let any = false;
    // (each a shade of its own, darker at its foot: one flat colour, it was cut out of paper. Over water it is foam that is driven out)
    const dustAt = a => own?.(pos.x + Math.cos(a) * radius * .5, pos.z + Math.sin(a) * radius * .5);
    for (let i = 0; i < wall.n; i++) {
      const a = angW(i), sea = wet && wet(pos.x + Math.cos(a) * radius * .6, pos.z + Math.sin(a) * radius * .6); if (sea) { seaW[i] = 1; any = true; wall.tint(i, 0xe2f0f6, 2.1); } else wall.tint(i, snow ? 0xdcecfb : dustAt(a) ?? 0xefdbb6, (snow ? 1.75 : 1.12) * randStable(i + 31, .78, 1.16) * [.94, 1.16, 1][rankOf(i)]);
    }
    for (let i = 0; i < skirt.n; i++) { const a = angS(i); if (wet && wet(pos.x + Math.cos(a) * radius * .6, pos.z + Math.sin(a) * radius * .6)) { seaS[i] = 1; skirt.tint(i, 0xa9cdff, 2.4); } else skirt.tint(i, snow ? 0xb4d4ff : dustAt(a) ?? 0xd6d2cc, (snow ? 2.1 : 1) * randStable(i + 61, .85, 1.2)); }
    if (wet) for (let i = 0; i < grit.n; i++) if (wet(pos.x + Math.cos(angG(i)) * radius * .5, pos.z + Math.sin(angG(i)) * radius * .5)) seaG[i] = 1;
    const curtain = any ? puffs(group, count(ultimate ? 72 : 60), getTexture, { sheet: 'water_splash_8x8', textureWeight: 3, color: 0xe2f4ff }) : null;
    return new PowerEffect(world, group, life, T => {
      const t = T / life, F = front(T), u = clamp(T / run), swell = .4 + .75 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .72), late = clamp((T - run * .66) / (life - run * .66));
      for (let i = 0; i < wall.n; i++) {
        const rank = rankOf(i), a = angW(i), sea = seaW[i], k = randStable(i + 5, .72, 1.3);
        const r = Math.max(1.2, rank === 0 ? F * randStable(i + 9, .955, 1.01) : rank === 1 ? F * .94 - H * .25 : front(Math.max(0, T - .12)) * randStable(i + 9, .5, .86));
        const gap = r * TAU / wall.n * (rank ? 4 : 2), h = H * k * [.86, 1.06, 1.15][rank] * swell * (1 + .5 * late) * (sea ? .34 : 1), w = Math.max(h * 1.1, Math.min(ultimate ? 24 : 19, gap * (rank ? 1.5 : 2.1)));
        // (it stands up behind its own edge and thins from the back: the front stays sharp to the end of its run)
        const o = Math.min(1, T * 22) * (rank === 0 ? Math.pow(1 - late, 1.15) * .92 : rank === 1 ? Math.pow(1 - late, 1.35) * .74 : Math.pow(1 - late, 1.6) * .42);
        wall.set(i, Math.cos(a) * r, h * [.34, .62, .42][rank] + late * 1.6, Math.sin(a) * r, w, h, randStable(i, -.3, .3) + late * randStable(i + 2, -.4, .4), o * (sea ? .46 : 1), Math.min(62, [15, 20, 24][rank] + t * 40));
      }
      for (let i = 0; i < skirt.n; i++) {
        const a = angS(i), sea = seaS[i], ahead = i % 3 !== 0, r = Math.max(1, ahead ? F * randStable(i + 13, .98, 1.09) : F * randStable(i + 13, .3, .8)), gap = r * TAU / skirt.n;
        const w = clamp(gap * (ahead ? 2 : 2.6), 2.2, 18) * randStable(i + 7, .8, 1.25), h = Math.min(w * .5, H * .7) * (sea ? .6 : 1);
        skirt.set(i, Math.cos(a) * r, h * .3 + late * .8, Math.sin(a) * r, w, h, randStable(i, -.16, .16), Math.min(1, T * 25) * Math.pow(1 - late, ahead ? 1.5 : 1.1) * (ahead ? .7 : .4) * (sea ? .5 : 1), Math.min(62, 9 + t * 50));
      }
      if (T > 1.35) grit.mesh.visible = false; else for (let i = 0; i < grit.n; i++) {
        // (thrown up out of the ground as it passes them)
        const a = angG(i), r0 = radius * Math.sqrt(randStable(i + 2, .02, .85)), born = run * (1 - Math.pow(1 - r0 / radius, 1 / FRONT_K)), age = T - born, g = 26, v = randStable(i + 6, 7, 15);
        const y = v * age - g * age * age * .5, r = r0 + randStable(i + 8, 2, 9) * age, s = randStable(i + 11, .3, .85);
        grit.set(i, Math.cos(a) * r, Math.max(.1, y), Math.sin(a) * r, s * 1.3, s, a + age * 5, age < 0 || y < 0 || seaG[i] ? 0 : .95, 20);
      }
      if (curtain) for (let i = 0; i < curtain.n; i++) {
        // (a wall of it in two ranks that runs with the front and falls back where that stops. Crowns dotted over the water were a
        //  field of little fir trees)
        const back = i & 1, a = turn + (i + randStable(i, -.5, .5)) / curtain.n * TAU, r = Math.max(1.5, front(Math.max(0, T - back * .09)) * randStable(i + 4, .9, 1.02) * (back ? .88 : 1)), q = T / (run + randStable(i + 12, .1, .55));
        const x = Math.cos(a) * r, z = Math.sin(a) * r, h = H * randStable(i + 9, .5, .9) * (.55 + .6 * Math.sin(Math.min(1, u * 1.3) * Math.PI * .7));
        curtain.set(i, x, h * .42, z, Math.max(h * 1.2, Math.min(h * 3, r * TAU / curtain.n * 8)), h, randStable(i, -.1, .1), q >= 1 || !wet(pos.x + x, pos.z + z) ? 0 : .92 * Math.min(1, T * 20) * Math.min(1, (1 - q) * 2.6), 21 + randStable(i + 21, 0, 9) + q * 32);
      }
      wall.flush(); skirt.flush(); grit.flush(); curtain?.flush();
    });
  }

  function breath({ world, origin, dir, length = 28, life = .7 }) {
    // (the breath of a roar: it left one faint grey puff. Torn vapour that shoots out, spreads and stops, each part its own way)
    const group = oriented(origin, dir);
    const vapor = puffs(group, count(30), getTexture, { color: 0xe8edee, textureWeight: .8 });
    return new PowerEffect(world, group, life, T => {
      for (let i = 0; i < vapor.n; i++) {
        const birth = i / vapor.n * life * .42, age = Math.max(0, T - birth), a = i * 2.399, k = randStable(i, .55, 1);
        const z = (1 - Math.exp(-age * 4.6)) * length * k, spread = z * randStable(i + 5, .05, .24), size = 1.2 + z * .2 + age * 5;
        vapor.set(i, Math.sin(a) * spread, Math.cos(a) * spread + age * age * 3, z, size, size * randStable(i + 7, .65, 1),
          a + age * 1.4, T < birth ? 0 : Math.min(1, age * 16) * clamp((life - T) / .35) * .36, 8 + age / life * 50);
      }
      vapor.flush();
    });
  }

  function sound({ world, pos, args = [] }) {
    const radius = args[2] ?? 80, life = args[3] ?? 1.4;
    // (three fronts of pressure, seen where they squeeze the damp out of the air. They were three dozen white streaks that
    //  hung in it like torn paper, and then too thin to be seen at all)
    // (open on the side of the lens: the near half of each hung as a white belt across the beast until it had passed the camera)
    const ex = fxEye.x - pos.x, ez = fxEye.z - pos.z, shut = Math.hypot(ex, ez) < 14, a0 = Math.atan2(ex, ez);
    const group = oriented(pos), fronts = [], ring = Array.from({ length: 49 }, (_, i) => { const a = shut ? i / 48 * TAU : a0 + 1.05 + i / 48 * (TAU - 2.1); return [Math.sin(a) * (1 + Math.sin(a * 3 + 1) * .03), Math.sin(a * 5) * .02, Math.cos(a) * (1 + Math.sin(a * 4) * .03)]; });
    if (shut) ring[48] = [...ring[0]]; // (closed exactly: a ring has no ends to fade)
    for (let k = 0; k < 3; k++) fronts.push(trail(group, ring, 0xeef3f5, 1, 0));
    return new PowerEffect(world, group, life, T => {
      for (let k = 0; k < 3; k++) {
        const { mesh, uniforms } = fronts[k], p = clamp((T - k * .13) / (life - .26)), r = Math.max(.01, (1 - Math.pow(1 - p, 2.1)) * radius);
        mesh.scale.set(r, r * .5, r); mesh.rotation.y = k * .12; uniforms.width.value = 2 + r * [.2, .14, .1][k]; uniforms.time.value = T * .12 + k;
        uniforms.opacity.value = p > 0 && p < 1 ? [.62, .46, .34][k] * Math.pow(1 - p, 1.15) * Math.min(1, p * 9) : 0;
      }
    });
  }

  /** A tail or a wing swung round: the edge it cuts the air with, the air torn along behind it, and the street's dust dragged after
   *  it, all of them running round the arc at its speed. args: yaw, colour. (Three faint grey lines: nobody saw it pass.) */
  function slash({ world, pos, args = [] }, wing = false) {
    const yaw = args[0] || 0, life = wing ? .62 : .8, radius = wing ? 17 : 23, y0 = wing ? 5 : 2.2, sweep = life * .36;
    const group = oriented(pos); group.rotation.y = yaw;
    const arcAt = (r, y, a0, a1, bow) => Array.from({ length: 33 }, (_, i) => { const u = i / 32, a = (a0 + (a1 - a0) * u) * Math.PI, q = r * (1 - bow * Math.pow(1 - u, 2)); return [Math.sin(a) * q, y + Math.sin(u * Math.PI) * 1.4, -Math.cos(a) * q]; });
    const air = trail(group, [arcAt(radius - 1.2, y0 + .4, -.66, .66, .1), arcAt(radius - 4.4, y0 + 2.2, -.6, .55, .16)], wing ? 0xd6e2ea : 0xe0d8c6, wing ? 3 : 6.5, 0);
    const edge = trail(group, [arcAt(radius, y0, -.68, .68, .06), arcAt(radius - 2.2, y0 + 1.5, -.62, .6, .12)], args[1] ?? (wing ? 0xbfd8ea : 0xffe2b0), 1.5, .5);
    const dust = puffs(group, count(36), getTexture, { color: wing ? 0xdcd8d0 : 0xd8cbb4 });
    const grit = puffs(group, count(14), getTexture, { hot: true, ember: true, color: 0xffb060 });
    return new PowerEffect(world, group, life, T => {
      const t = T / life;
      air.uniforms.time.value = T * .5; air.uniforms.reveal.value = Math.min(1.05, T / sweep * 1.05); air.uniforms.opacity.value = Math.min(1, T * 30) * clamp((1 - t) / .6) * (wing ? .24 : .6); // (a dash ends in three of these at once: they lay round the feet like plates)
      edge.uniforms.time.value = T; edge.uniforms.reveal.value = Math.min(1.05, T / sweep * 1.05); edge.uniforms.opacity.value = clamp((sweep * 1.5 - T) / (sweep * .8)) * .7;
      for (let i = 0; i < dust.n; i++) {
        const u = i / dust.n, birth = u * sweep, age = Math.max(0, T - birth), a = (u * 1.32 - .66) * Math.PI + randStable(i, -.05, .05), k = randStable(i + 5, .6, 1.35);
        const r = radius * randStable(i + 9, .78, 1.02) + (1 - Math.exp(-age * 4)) * 8 * k, sz = (2.8 + (1 - Math.exp(-age * 4)) * 6.5) * k;
        dust.set(i, Math.sin(a) * r, sz * .34 + age * 1.5, -Math.cos(a) * r, sz * 1.3, sz, randStable(i, -.5, .5) + age, T < birth ? 0 : Math.min(1, age * 18) * clamp((life - T) / (life * .55)) * .72, Math.min(62, 12 + age * 60));
      }
      if (wing) grit.mesh.visible = false; else for (let i = 0; i < grit.n; i++) {
        const u = randStable(i + 2, 0, 1), birth = u * sweep, age = T - birth, a = (u * 1.32 - .66) * Math.PI, r = radius + age * randStable(i, 4, 20), along = a + age * randStable(i + 6, .3, 1.1);
        grit.set(i, Math.sin(along) * r, .6 + randStable(i + 4, 3, 11) * age - 15 * age * age, -Math.cos(along) * r, randStable(i + 8, .3, .7), 0, 0, age < 0 ? 0 : clamp(1 - age / .5));
      }
      dust.flush(); grit.flush();
    });
  }

  /** The rockets on Mechra's back while it runs from fromPos to toPos (kaijuPowers.js: dashTime): two plumes that go along with it, a
   *  white-hot bell to each, torn blue flame where they end, and the exhaust left hanging, lit while it is young.
   *  (A smear of blue that lay along the whole way at once.) */
  function afterburner({ world, fromPos, toPos, color = 0x66aaff }) {
    const dir = toPos.clone().sub(fromPos), len = dir.length();
    if (len < .01) return null;
    const group = oriented(fromPos, dir), run = Math.min(.55, len / 95 + .06), life = 1.7, PL = 25, X = 3.7, Y = 15.5, hot = hotter(color);
    // (they blow back and a little down, spreading: each plume in its own frame, z 0 at the bell)
    const jet = (side, l, n) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return [side * (X + 2.2 * u), -u * l * .22, -u * l]; });
    const plume = trail(group, [jet(-1, PL, 11), jet(1, PL, 11)], color, 7, .85), core = trail(group, [jet(-1, PL * .8, 7), jet(1, PL * .8, 7)], color, 2.4, 1.2);
    const stars = puffs(group, 2, getTexture, { star: true, color: hot }); // (a row of them down each plume was a string of fairy lights)
    const torn = puffs(group, count(14), getTexture, { sheet: 'energy_wisp_8x8', energy: true, color });
    const crack = puffs(group, 2, getTexture, { sheet: 'energy_burst_8x8', energy: true, color });
    const smoke = puffs(group, count(30), getTexture, { color: 0xd6d6d8 });
    const sparks = puffs(group, count(30), getTexture, { hot: true, ember: true, color: 0xffc27a });
    const tinted = new Uint8Array(smoke.n);
    return new PowerEffect(world, group, life, T => {
      const at = Math.min(1, T / run), z = at * len - 8, off = clamp((T - run) / .16), on = clamp(T / .03) * (1 - off), beat = 1 + .1 * Math.sin(T * 91) + .07 * Math.sin(T * 143);
      for (const [j, tr] of [plume, core].entries()) {
        const u = tr.uniforms; tr.mesh.visible = on > 0; tr.mesh.position.set(0, Y, z); tr.mesh.scale.z = tr.mesh.scale.y = Math.max(.05, (.55 + .45 * clamp(T / .1)) * (1 - .7 * off));
        u.time.value = T * 1.3 + j * 5; u.width.value = [6.4, 2.2][j] * beat * (1 + .8 * Math.exp(-T * 18)); u.opacity.value = on;
      }
      for (let i = 0; i < 2; i++) stars.set(i, (i ? 1 : -1) * X, Y, z, 9 * beat, 7.2 * beat, .3, on * .9); // (the bell's own glare)
      for (let i = 0; i < torn.n; i++) {
        const side = i % 2 ? 1 : -1, u = ((T * 5.5 + i * .618) % 1) * .75 + .35, w = 3.5 + 6 * u;
        torn.set(i, side * (X + 2.4 * u) + Math.sin(i * 2.1) * u, Y - u * PL * .22 + Math.cos(i * 1.7) * u, z - u * PL, w, w, i * 1.9 + T * 5, on * clamp((1.1 - u) * 2.5) * .8, (T * 48 + i * 9) % 63);
      }
      for (let i = 0; i < 2; i++) { const q = T / .34, w = 11 + 8 * Math.sqrt(clamp(q)); crack.set(i, (i ? 1 : -1) * X, Y - 1, -9, w, w, i * 2.2, q > 1 ? 0 : 1 - q * q, 12 + q * 24); }
      for (let i = 0; i < smoke.n; i++) {
        const u = (i + randStable(i, 0, 1)) / smoke.n, age = T - u * run - .03, k = randStable(i + 5, .7, 1.35), a = i * 2.399;
        if (age < 0) { smoke.set(i, 0, 0, 0, 1, 1, 0, 0); continue; }
        // (young, it is lit through by the flame it came out of)
        const young = age < .15 ? 1 : 0; if (young !== tinted[i]) { tinted[i] = young; young ? smoke.tint(i, 0x9fd0ff, 1.7) : smoke.tint(i, 0xd6d6d8); }
        const far = 1 - Math.exp(-age * 3.2), w = (3 + 9 * far) * k;
        smoke.set(i, (i % 2 ? 1 : -1) * (X + 4.5 * far) + Math.sin(a) * 2.4 * far, Y - 2 - 6 * far + age * 3.4 + Math.cos(a) * 1.6, u * len - 9 - 13 * far, w, w * .88, a + age * .3, Math.min(1, age * 12) * clamp((1.35 - age) / .9) * .5, Math.min(62, 6 + age * 34));
      }
      for (let i = 0; i < sparks.n; i++) {
        const u = i / sparks.n, q = T - u * run, a = i * 2.399, side = i % 2 ? 1 : -1;
        sparks.set(i, side * X + Math.sin(a) * 11 * q, Math.max(.3, Y - 2 + Math.cos(a) * 9 * q - 6 * q - 15 * q * q), u * len - 9 - q * randStable(i, 28, 62), randStable(i + 3, .6, 1.3), 0, 0, q < 0 ? 0 : clamp(1.2 - q / randStable(i + 7, .35, .8)));
      }
      stars.flush(); torn.flush(); crack.flush(); smoke.flush(); sparks.flush();
    });
  }

  /** The atomic cloud. In its order: a crack of light where it was struck, a ball of wound light that lifts off the ground, a
   *  wall of fire running out along the street with the dust behind it, then the cloud: the fire climbs on its own stem, rolls
   *  over into a cap and is folded into the smoke, which it lights from inside until it goes out; sparks, small fires, haze.
   *  color: the light it burns with (args[0], or orange). scale 1: a cap about 50 u across at 55 u up. reach: how far its
   *  front runs along the ground (u). hit: where it was struck, if that is not the ground. air: it went off in the sky (no
   *  stem, no front). tall: how high it climbs for its width. wall: the dust of the street too (false: the caller sends a shockwave of its own out with it).
   *  (It was a flat green blur under brown smoke, all of it one tone and all of it at once.) */
  function devastation({ world, pos, scale = 1, args = [], color = args[0] ?? 0xff9b38, reach = 52 * scale, hit = null, air = false, wall = true, tall = 1 }) {
    const group = oriented(pos); group.position.y = Math.max(.1, pos.y);
    group.scale.setScalar(scale);
    const mix = (a, b, t) => { const k = clamp(t), c = s => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * k); return c(16) << 16 | c(8) << 8 | c(0); };
    const own = (color >> 16 & 255) > (color >> 8 & 255) + 40; // (orange: the sheet of real fire is that already)
    const deep = mix(color, 0x000000, .38), sour = own ? 0xffc64a : mix(color, 0xf6ff3a, .5), R = reach / scale, turn = rand(0, TAU), hy = hit ? Math.max(2, (hit.y - group.position.y) / scale) : 5;
    const star = puffs(group, 1, getTexture, { star: true, color });
    const crack = puffs(group, 4, getTexture, { sheet: 'energy_burst_8x8', energy: true, color });
    const smoke = puffs(group, count(isMobile ? 50 : scale > 1.5 ? 106 : 82), getTexture, { color: 0xb4aca0 }), folds = puffs(group, count(24), getTexture, { color: 0xb4aca0 });
    const skirt = puffs(group, wall ? count(isMobile ? 20 : 40) : 4, getTexture, { sheet: 'dust_burst_8x8', color: 0xd6cdbd, textureWeight: .7 });
    const blaze = puffs(group, count(50), getTexture, own ? { sheet: 'fire_loop_8x8', additive: true, color: 0xffb070 } : { sheet: 'fire_loop_8x8', energy: true, color });
    blaze.mesh.renderOrder = .002; folds.mesh.renderOrder = .004; // (the fire between the smoke behind it and the folds in front)
    const front = puffs(group, count(32), getTexture, { sheet: 'fire_loop_8x8', energy: true, color });
    const embers = puffs(group, count(46), getTexture, { hot: true, ember: true, color: sour });
    const N = smoke.n, M = folds.n, life = 5.8, big = (scale > 1.5 ? 27 : 19) / scale, wet = typeof world.isWater === 'function' ? (x, z) => world.isWater(pos.x + x * scale, pos.z + z * scale) : () => false;
    const S = Array.from({ length: N + M }, (_, i) => ({ a: i * 2.399 + turn, part: i >= N ? (i - N) % 7 > 4 ? 1 : 0 : [0, 1, 0, 3, 0, 1, 0, 2, 0, 0, 3, 1, 0, 2][i % 14], u: rand(0, 1), ph: (i * .719 % 1) * TAU + rand(-.3, .3), /* (not .618: that is a's own step, and the cap leaned over) */ k: rand(.78, 1.3), d: rand(0, .3), g: mix(i >= N ? 0xa29c93 : 0x77726c, 0xe2dcd2, rand(0, 1)) }));
    // (over water it is spray that is driven out, and nothing burns there)
    const sea = Array.from({ length: Math.max(front.n, skirt.n) }, () => 0), FIRES = air ? 0 : 7;
    for (let i = 0; i < front.n; i++) { if (i % 3 === 1) front.tint(i, deep); else if (i % 3 === 2) front.tint(i, sour); }
    if (!own) for (let i = 0; i < blaze.n; i++) if (i % 4 === 1) blaze.tint(i, deep); else if (i % 4 === 3) blaze.tint(i, sour);
    const drySkirt = Array.from({ length: skirt.n }, (_, i) => { const a = (i + randStable(i, -.4, .4)) / skirt.n * TAU; const w = wet(Math.sin(a) * R * .7, Math.cos(a) * R * .7); if (w) skirt.tint(i, 0xb4d2f4, 2.1); return !w; });
    const rise = t => 36 * tall * (1 - Math.exp(-t * 1.2)), wide = t => 6 + (scale > 1.5 ? 13 : 17) * (1 - Math.exp(-t * .95)), tubeOf = t => 4.8 + 6 * clamp(t / 1.5);
    const lampOn = lightBurst(world, group.position, scale, { color });
    const effect = new PowerEffect(world, group, life, T => {
      const H = air ? 3 + 9 * (1 - Math.exp(-T)) : rise(T), W = wide(T), tube = tubeOf(T), out = clamp((life - T) / 1.9), glowing = Math.exp(-T * .62);
      // (it climbs inside the cap: the smoke round it is lit from within, and the street under it)
      if (lampOn) { lampOn.move?.(group.position.y + (6 + H * .82) * scale, 34 + 74 * scale); lampOn.set?.(820 * scale * clamp(T * 30) * Math.exp(-T * .68) * clamp((4.2 - T) / 1.2) * (.88 + .12 * Math.sin(T * 39) + .1 * Math.sin(T * 23))); }
      if (T > .13) star.mesh.visible = false; else star.set(0, 0, hy, 0, 46 - 130 * T, 38 - 110 * T, .1, 1 - T * 2);
      if (T > .75) crack.mesh.visible = false; else for (let i = 0; i < crack.n; i++) {
        const age = T - [0, .03, .1, .22][i], q = age / [.42, .5, .36, .44][i], sz = [25, 34, 17, 23][i] * (.62 + .5 * clamp(q));
        crack.set(i, 0, hy + i * 2.5, 0, sz, sz, turn + i * 1.15, age < 0 || q > 1 ? 0 : 1 - q * q * .7, 5 + clamp(q) * 44);
      }
      for (let i = 0; i < N + M; i++) {
        const s = S[i], fold = i >= N, p = fold ? folds : smoke, q = fold ? i - N : i, age = Math.max(0, T - s.d);
        let r, y, sz, heat, o = 1;
        if (s.part === 0) {
          // the cap, rolling: up through its middle, out over its top, down round its rim and in again underneath, where the fire is
          const w = (fold ? .25 + s.ph * .36 : s.ph) + (fold ? .5 * Math.sin(age + s.ph) : age * 2.3 / (1 + age * .3)), t = tube * (fold ? 1.05 : .4 + .6 * Math.sqrt(s.u));
          r = Math.max(0, W - tube * .55 - Math.cos(fold ? Math.PI - w : w) * t); y = 7 + H + Math.sin(w) * t * .8; sz = (fold ? 6.5 + 6 * clamp(T / 1.6) : 8.5 + 8.5 * clamp(T / 1.5) + T * .5) * s.k;
          heat = glowing * (fold ? .1 + .3 * s.u : .3 + .85 * clamp(.5 + .5 * Math.cos(w + .9)));
        } else if (s.part === 3) {
          // its dome
          const d = Math.sqrt(s.u) * .62; r = d * W; y = 7 + H + tube * .55 + W * .3 * (1 - d * d); sz = (6.5 + 7 * clamp(T / 1.6)) * s.k; heat = glowing * .35;
        } else if (s.part === 1) {
          // the stem, streaming up into it, twisted, thick at its foot
          const v = air ? 2 : (s.u + age * .26) % 1; y = v * (H + 5); r = (2.2 + 6 * Math.pow(1 - v, 3) + 3.4 * Math.pow(v, 5) + 1.3 * Math.sin(v * 9 + s.ph - T * 3)) * s.k * (fold ? 1.25 : 1); sz = (5.5 + 3.8 * clamp(T)) * s.k; o = Math.min(1, v * 9) * clamp((1 - v) * 7);
          heat = glowing * (1.1 - v * .55);
        } else { const g = 1 - Math.exp(-age * 1.7); r = (3 + 8.5 * g) * s.k; sz = (6 + 6 * g) * s.k; y = sz * .34 + age * 1.1; o = air ? 0 : clamp((3.8 - T) / 1.6); heat = glowing * .6; }
        heat = clamp(heat * 1.2 * s.k); sz = Math.min(big, sz);
        p.tint(q, mix(s.g, heat > .55 ? mix(color, sour, heat - .3) : color, heat * 1.3), 1 + 1.7 * heat * heat);
        p.set(q, Math.sin(s.a + age * .16) * r + T * 1.1, y, Math.cos(s.a + age * .16) * r, sz, sz * (.82 + .14 * Math.sin(s.ph)), s.a + age * .14, T < s.d ? 0 : Math.min(1, age * 5) * out * o * (fold ? .8 * clamp(T * 1.6 - .5) * clamp((3.4 - T) / 1.3) : .9), Math.min(50, 13 + s.u * 6 + age * 6));
      }
      // the fire: the ball it starts as, then what shows between the folds of the cap, licking outward as that rolls, and up the stem
      for (let i = 0; i < blaze.n; i++) {
        const cap = i % 10 < 6, k = randStable(i, .7, 1.3), late = smooth01((T - .1) / .45), a = i * 2.399 + turn + T * (cap ? .5 : 1.6), ball = 2 + 9 * (1 - Math.exp(-T * 7)), b = Math.acos(randStable(i + 20, -.3, 1));
        const far = randStable(i + 50, 0, 1), roll = .5 + .5 * Math.sin(i * 1.9 + T * 2.6), r1 = cap ? W * (.04 + (scale > 1.5 ? .52 : .4) * far) : 2.2 * k, up = cap ? 0 : .72 * randStable(i + 9, 0, 1), y1 = cap ? 5 + H + far * tube * .3 : .5 + up * H;
        const r = Math.sin(b) * ball * k * (1 - late) + r1 * late, y = (hy * .5 + Math.cos(b) * ball * k) * (1 - late) + y1 * late, end = cap ? .3 + 1.75 * k : 1.9 * k;
        // (each tongue stands away from the middle of the ball; under the cap they fan out from the head of the stem and curl up round
        //  its rim, their feet in one another; on the stem, up)
        const vr = Math.sin(b) * (1 - late) + (cap ? 1 : .15) * late, vy = (Math.cos(b) + .25) * (1 - late) + (cap ? .12 + 1.1 * roll * (.3 + far) : 1) * late;
        const go = clamp((end - T) / (end * .4)), h = Math.min(18 / scale, (cap ? 9 + W * .3 : 7 + H * .3) * k * (.5 + .6 * clamp(T * 6))) * (.7 + .3 * go), sn = Math.sin(a), cs = Math.cos(a);
        blaze.set(i, sn * r + T * 1.1 + sn * vr * h * .3, y + vy * h * .3, cs * r + cs * vr * h * .3, h * randStable(i + 30, .5, .75) * (cap ? 1 : .7), h, laid(sn * vr, vy, cs * vr, LAY.BLAZE), air && !cap && late > .5 ? 0 : clamp(T * 25) * Math.min(1, go * 1.9) * (cap || late < .5 ? 1 : .7 + .3 * Math.sin(T * 21 + i * 2)), (T * 38 + i * 7) % 63);
      }
      // the front: tongues of it standing up along the street, running out to where the blast ends; a few go on burning
      for (let i = 0; i < front.n; i++) {
        const stay = i < FIRES, a = (i + randStable(i, -.4, .4)) / front.n * TAU * (stay ? front.n / FIRES : 1) + turn, t = clamp(T / .8);
        const r = stay ? randStable(i + 2, 4, 15) : 4 + (R - 4) * (1 - Math.pow(1 - t, 2.2)) * randStable(i + 3, .86, 1.03), x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (!sea[i] || !stay && T < .85) sea[i] = air || wet(x, z) ? 1 : 2;
        const h = stay ? randStable(i + 5, 3.5, 6.5) * (.8 + .2 * Math.sin(T * 9 + i)) : randStable(i + 5, 6, 11) * (.4 + .6 * Math.min(1, t * 3)) * (1 - .4 * t);
        front.set(i, x, h * .43, z, h * randStable(i + 6, .8, 1.15), h, randStable(i + 7, -.2, .2), sea[i] === 1 ? 0 : stay ? clamp((T - .4) * 4) * clamp((randStable(i + 8, 3, 4.6) - T) / .9) * .95 : clamp(T * 22) * clamp((randStable(i + 8, .62, .95) - T) / .3), (T * 40 + i * 11) % 63);
      }
      if (air || !wall || T > 3.4) skirt.mesh.visible = false;
      else for (let i = 0; i < skirt.n; i++) {
        const a = (i + randStable(i, -.4, .4)) / skirt.n * TAU, g = 1 - Math.exp(-T * 2.6), r = 5 + (R - 5) * g * randStable(i + 3, .78, .98), sz = (4.5 + 8 * g) * randStable(i + 7, .75, 1.3);
        if (drySkirt[i]) skirt.tint(i, mix(0xd6cdbd, color, .75 * Math.exp(-T * 3)), 1 + .7 * Math.exp(-T * 3));
        skirt.set(i, Math.sin(a) * r, sz * .3 + T * .8, Math.cos(a) * r, sz * 1.5, sz * .85, randStable(i, -.4, .4), Math.min(1, T * 12) * clamp((3.3 - T) / 2.2) * .55, Math.min(62, 5 + T * 20));
      }
      if (T > 2.6) embers.mesh.visible = false;
      else for (let i = 0; i < embers.n; i++) {
        const a = i * 2.399 + turn, v = randStable(i, 10, 46), drag = (1 - Math.exp(-T * 1.1)) / 1.1, y = hy * .6 + randStable(i + 4, 14, 58) * drag - 11 * T * T;
        embers.set(i, Math.cos(a) * v * drag, Math.max(.2, y), Math.sin(a) * v * drag, randStable(i + 9, .6, 1.7), 0, 0, y < .2 ? 0 : clamp(1.4 - T / randStable(i, 1, 2)));
      }
      star.flush(); crack.flush(); smoke.flush(); folds.flush(); skirt.flush(); blaze.flush(); front.flush(); embers.flush();
    });
    effect.onDispose = () => lampOn?.dispose?.();
    effect.keep = true; // (game.js: not one of those retired when the list is full)
    return effect;
  }

  /** A volley of missiles. Each leaves with a flash and a kick of flame the other way, climbs on its motor, leans over and comes
   *  down on its mark; its smoke stays where it was let go, bright beside the flame, and spreads and drifts as it ages.
   *  (Strings of grey dots behind darts that all came out of one point.) */
  function missiles({ world, origin, radius = 60, count: requested = 8 }) {
    const group = new THREE.Group(), n = Math.min(requested, isMobile ? 10 : 18);
    // (as many cards whatever the volley: the same parts come back from the pool)
    const N = n > 10 ? 18 : 10, TAIL = Math.max(9, Math.round((isMobile ? 80 : 110) / N)), smoke = puffs(group, N * TAIL, getTexture, { color: 0xdedad2 });
    const stars = puffs(group, N, getTexture, { star: true, color: 0xffa64a });
    const blast = puffs(group, N, getTexture, { sheet: 'energy_burst_8x8', energy: true, color: 0xff9a30 });
    const kick = puffs(group, N * 2, getTexture, { sheet: 'explosion_fireball_8x8' }); // (fire that turns to its own smoke)
    const motor = puffs(group, N, getTexture, { sheet: 'energy_wisp_8x8', energy: true, color: 0xff7a1e });
    const grit = puffs(group, N * 3, getTexture, { hot: true, ember: true, color: 0xffb468 });
    const BURN = 6, PATH = 23, hid = (n) => Array.from({ length: N }, (_, i) => Array.from({ length: n + 1 }, (_, j) => [i, -60, j * .01]));
    const burn = trail(group, hid(BURN), 0xffa02c, 1.7, 1.6), line = trail(group, hid(PATH), 0xd9d5cd, 2, 0); // (the smoke's unbroken heart: the cards billow out of it)
    const geom = _missileGeo(), mat = _missileMat(); // (shared, never disposed)
    const start = origin.clone(); start.y = Math.max(12, start.y);
    const lamp = lightBurst(world, start, 1.1);
    const bodies = Array.from({ length: n }, (_, i) => {
      let a = i / n * TAU + rand(-.15, .15); const r = radius * rand(.5, .95);
      // (none by the lens: one that came down past it laid its smoke across the whole picture)
      const ex = fxEye.x - start.x, ez = fxEye.z - start.z, ed = Math.hypot(ex, ez); if (ed > 12 && ed < radius * 1.3) { const off = Math.atan2(Math.sin(a - Math.atan2(ez, ex)), Math.cos(a - Math.atan2(ez, ex))); if (Math.abs(off) < .5) a += (off < 0 ? -.5 : .5) - off; }
      const flight = rand(.8, 1.15), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x);
      const target = start.clone().addScaledVector(out, r); target.y = .4;
      // (off the one shoulder or the other as the player sees them: all round it, half of them went off before its head and hid it)
      const from = start.clone(); from.y += rand(0, 2.5);
      if (ed > 12 && ed < 150) { const s = (out.z * ex - out.x * ez) < 0 ? -1 : 1, d = s * rand(6.5, 9.5) / ed; from.x -= ez * d; from.z += ex * d; from.addScaledVector(out, 1.5); } else from.addScaledVector(out, ed > 12 ? 6.8 : 11);
      // (up and a little out off the rail, over the top, and down on it: the two middle points of its curve, swung to one side)
      const swing = rand(-.32, .32) * r, climb = from.clone().addScaledVector(out, r * .08).addScaledVector(side, swing); climb.y += 20 + radius * .16 + rand(-4, 8);
      const over = target.clone().addScaledVector(out, -r * .3).addScaledVector(side, swing * 1.5); over.y = start.y + 16 + radius * .12 + rand(-3, 9);
      const body = new THREE.Mesh(geom, mat); body.name = 'power_missile'; body.scale.setScalar(1.7); group.add(body);
      return { body, target, from, climb, over, side, out, flight, delay: i * .045, ph: rand(0, TAU), landed: false, lit: new Uint8Array(TAIL), way: new Float32Array(PATH * 3 + 3), laid: false };
    });
    const point = (m, t, out) => {
      const w = clamp(t / m.flight), u = Math.pow(w, 1.22), v = 1 - u; // (slow off the rail)
      out.set(0, 0, 0).addScaledVector(m.from, v * v * v).addScaledVector(m.climb, 3 * v * v * u).addScaledVector(m.over, 3 * v * u * u).addScaledVector(m.target, u * u * u);
      const hunt = Math.sin(u * 13 + m.ph) * Math.sin(u * Math.PI) * .9; // (and never quite straight)
      out.addScaledVector(m.side, hunt); out.y += hunt * .5;
      return out;
    };
    const p = new THREE.Vector3(), q = new THREE.Vector3(), head = new THREE.Vector3(), up2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), BP = burn.mesh.geometry.attributes.position, BT = burn.mesh.geometry.attributes.tangent, LP = line.mesh.geometry.attributes.position, LT = line.mesh.geometry.attributes.tangent;
    let far = 0; for (const m of bodies) for (let j = 0; j <= PATH; j++) { point(m, j / PATH * m.flight, p); if (j) far += p.distanceTo(q) / n; q.copy(p); m.way.set([p.x, p.y, p.z], j * 3); }
    const life = Math.min(2.9, (n - 1) * .045 + 2.35);
    const fx = new PowerEffect(world, group, life, T => {
      lamp?.update(T - Math.min(n - 1, Math.floor(T / .045)) * .045);
      burn.uniforms.time.value = T; burn.uniforms.len.value = 9;
      line.uniforms.time.value = T * .015; line.uniforms.len.value = far; line.uniforms.width.value = 1.7 + T * .8; line.uniforms.opacity.value = .66 * clamp((life - .55 - T) / 1.2); // (it goes out with its cards: what stayed was a sheaf of searchlights)
      for (let i = 0; i < n; i++) {
        const m = bodies[i], age = T - m.delay, flies = age >= 0 && age < m.flight;
        m.body.visible = flies;
        point(m, age, p); m.body.position.copy(p);
        point(m, age + .01, q); q.sub(p); const sp = Math.max(20, q.length() * 100), tail = 1.5 / sp; // (its fire sits at its tail, by distance: by time it flew a length behind)
        if (q.lengthSq() > .00001) m.body.quaternion.setFromUnitVectors(up, q.normalize());
        if (age >= m.flight && !m.landed) {
          // (kept to its end: the list of effects is full at that moment, and they landed without a flash)
          m.landed = true; const had = world.effects.length; world.spawnExplosion?.(m.target.clone(), 1.15);
          if (world.effects.length > had) world.effects[world.effects.length - 1].keep = true;
        }
        // its flame: a drawn-out streak, a torn knot of fire at its tail and the glare of the motor
        for (let j = 0, v = i * (BURN + 1) * 2; j <= BURN; j++) {
          point(m, Math.min(age, m.flight) - tail - j * .017, p); point(m, Math.min(age, m.flight) - tail - .01 - j * .017, q); q.sub(p);
          if (q.lengthSq() < 1e-6) q.set(0, -1, 0); if (!flies) p.set(0, -60, j * .01);
          for (let k = 0; k < 2; k++, v++) { BP.setXYZ(v, p.x, p.y, p.z); BT.setXYZ(v, q.x, q.y, q.z); }
        }
        // what it has flown of its way so far: the line of its smoke
        if (age >= 0 && !m.laid) {
          m.laid = age >= m.flight; point(m, age, head); point(m, age - .02, up2); up2.subVectors(head, up2);
          for (let j = 0, v = i * (PATH + 1) * 2; j <= PATH; j++) {
            const flown = j / PATH * m.flight <= age;
            if (flown) p.fromArray(m.way, j * 3); else p.copy(head);
            // (what waits at its head points the way it flies: each in the direction of its own later place, they stood out of it as a fan)
            const jn = Math.min(PATH, j + 1), jo = Math.max(0, j - 1); if (flown) { q.fromArray(m.way, jn * 3); q.x -= m.way[jo * 3]; q.y -= m.way[jo * 3 + 1]; q.z -= m.way[jo * 3 + 2]; } else q.copy(up2);
            for (let k = 0; k < 2; k++, v++) { LP.setXYZ(v, p.x, p.y, p.z); LT.setXYZ(v, q.x, q.y, q.z); }
          }
          LP.needsUpdate = LT.needsUpdate = true;
        }
        point(m, age - tail, p);
        motor.set(i, p.x, p.y, p.z, 3.6, 3.6, m.ph + T * 9, flies ? .95 : 0, (T * 60 + i * 9) % 63);
        const g = age / .1, launch = age >= 0 && g < 1;
        stars.set(i, launch ? m.from.x : p.x, launch ? m.from.y : p.y, launch ? m.from.z : p.z, launch ? 14 * (1 - g * .4) : 4.6, launch ? 11 * (1 - g * .4) : 4.6, .2 + i, launch ? 1 - g * .6 : flies ? .9 : 0);
        const b = age / .26, bw = 9 * (.7 + .8 * Math.sqrt(clamp(b))); blast.set(i, m.from.x, m.from.y, m.from.z, bw, bw, i, b < 0 || b > 1 ? 0 : 1 - b * b, 14 + b * 38);
        for (let k = 0; k < 2; k++) {
          const u = 1 - Math.exp(-Math.max(0, age) * 5.5), w = (k ? 2.4 + 3.8 * u : 3 + 2.4 * u), d = (k ? 8 : 2.5) * u;
          kick.set(i * 2 + k, m.from.x - m.out.x * d * .5, m.from.y - d, m.from.z - m.out.z * d * .5, w, w, i * 1.7 + k * 2, age < k * .02 ? 0 : clamp((.62 - age) / .3), Math.min(62, 3 + age * 74));
        }
        for (let k = 0; k < 3; k++) {
          const j = i * 3 + k, a = j * 2.399;
          grit.set(j, m.from.x + Math.sin(a) * randStable(j, 5, 15) * age, m.from.y - randStable(j + 5, 2, 16) * age - 14 * age * age, m.from.z + Math.cos(a) * randStable(j, 5, 15) * age, randStable(j + 9, .6, 1.3), 0, 0, age < 0 ? 0 : clamp(1.15 - age / .6));
        }
        for (let j = 0; j < TAIL; j++) {
          const born = (j + .3 + randStable(i * 31 + j, 0, .5)) / TAIL * m.flight * .97, old = age - born, o = i * TAIL + j;
          if (old < 0) { smoke.set(o, 0, 0, 0, 1, 1, 0, 0); m.lit[j] = 0; continue; }
          const young = old < .11 ? 1 : 2; if (m.lit[j] !== young) { m.lit[j] = young; young < 2 ? smoke.tint(o, 0xffa45c, 1.9) : smoke.tint(o, 0xf4f0ea, 1.55); }
          point(m, born, p);
          const far = 1 - Math.exp(-old * 2.6), w = 2.5 + 7.6 * far * randStable(o, .7, 1.35);
          smoke.set(o, p.x + randStable(o + 7, -1.6, 1.6) * far + old * .9, p.y + old * 1.3 + randStable(o + 17, -1.5, 1.5) * far, p.z + randStable(o + 27, -1.6, 1.6) * far, w, w * .9, i * 1.7 + j + old * .4,
            clamp(1 - old / randStable(o + 37, 1.2, 1.9)) * Math.min(1, old * 30) * (.6 - .16 * far), Math.min(62, 9 + old * 34));
        }
      }
      BP.needsUpdate = BT.needsUpdate = true;
      smoke.flush(); stars.flush(); blast.flush(); kick.flush(); motor.flush(); grit.flush();
    });
    fx.keep = true; // (in the air until they land: they blinked out over a falling block)
    fx.onDispose = () => lamp?.dispose();
    // The missileSwarm maker's contract is self-registering.
    world.effects.push(fx);
  }

  /** The air a charge tears through: strands of it drawn in behind the body and let go (one draw; they were ten hairlines, a draw each). */
  function wind({ world, origin, dir }) {
    const group = oriented(origin, dir), K = isMobile ? 5 : 8;
    const one = trail(group, Array.from({ length: K }, (_, i) => {
      const a = i * 2.399 + rand(-.3, .3), r = rand(5, 11), z0 = rand(-8, 6), l = rand(20, 38), tw = rand(-.7, .7);
      return Array.from({ length: 13 }, (_, j) => { const t = j / 12, q = a + tw * t, k = r * (1.15 - .45 * t); return [Math.sin(q) * k, Math.cos(q) * k * .7 + Math.sin(t * 5 + i) * .5, z0 + t * l]; });
    }), 0xd8e4ea, 1.7, 0);
    return new PowerEffect(world, group, .5, T => {
      group.position.copy(origin).addScaledVector(dir, T * 42);
      const u = one.uniforms; u.time.value = T * .7; u.reveal.value = clamp(T / .12) * 1.06; u.width.value = 1.7 + T * 5;
      u.opacity.value = Math.sin(Math.min(1, T / .5) * Math.PI) * .42;
    }, true);
  }

  /** A touch of light where something strikes, or is about to fire: a star, and sparks thrown off it. (Eight dots a tenth of a
   *  unit wide: it was never seen.) */
  function contact({ world, pos, args = [], color = 0xffd79b }, launch = false) {
    const c = args[0] ?? color, k = launch ? 1.8 : 1, group = oriented(pos), life = launch ? .42 : .3, turn = rand(0, TAU);
    const star = puffs(group, 1, getTexture, { star: true, color: c }), sparks = puffs(group, count(launch ? 18 : 10), getTexture, { hot: true, ember: true, color: c });
    return new PowerEffect(world, group, life, T => {
      const q = T / .1; if (q > 1) star.mesh.visible = false; else star.set(0, 0, 0, 0, k * (3 + 2.4 * q), k * (2.5 + 1.8 * q), turn * .06, 1 - q * q);
      for (let i = 0; i < sparks.n; i++) {
        const a = turn + i * 2.399, v = randStable(i + 1, 6, 19) * k, el = randStable(i + 5, -.45, 1);
        sparks.set(i, Math.sin(a) * v * T, el * v * T - 10 * T * T, Math.cos(a) * v * T, randStable(i + 3, .2, .42) * k, 0, 0, clamp(1.15 - T / (life * randStable(i + 7, .55, 1))));
      }
      star.flush(); sparks.flush();
    });
  }

  /** A shot leaves the barrel: a star and a crack of fire at its mouth, tongues of it thrown along the shot (dir) and out of the sides
   *  of the brake, and the gun's own smoke, lit by them, that rolls away after. args: how big (a rifle .2, a tank .9, a giant 1.6),
   *  dir. (It was a ball of light that swelled round the gun like a soap bubble, then a row of three soft dots.) */
  function muzzle({ world, pos, args = [] }) {
    // (bigger where it is far off: at the other end of an avenue a tank's was a dot)
    const size = args[0] ?? .5, S = Math.min(2, (.5 + size * 1.25) * clamp(Math.hypot(pos.x - fxEye.x, pos.y - fxEye.y, pos.z - fxEye.z) / 55, 1, 1.8)), dir = args[1] || null, group = oriented(pos, dir), life = size >= .5 ? .75 : .4, turn = rand(0, TAU);
    const star = puffs(group, 1, getTexture, { star: true, color: 0xffc070 }), crack = puffs(group, 2, getTexture, { sheet: 'energy_burst_8x8', energy: true, color: 0xff8f34 });
    const tongue = puffs(group, count(12), getTexture, { hot: true, ember: true, color: 0xffa24a }), smoke = puffs(group, count(7), getTexture, { color: 0xbab2a8 });
    // (the flame itself, cards laid along the shot as the lens sees it: three out of the mouth, one out of either side of the brake)
    const jet = dir ? puffs(group, 5, getTexture, { sheet: 'fire_loop_8x8', energy: true, color: 0xff8a2a }) : null, off = dir ? new THREE.Vector3(dir.z || 1e-3, 0, -dir.x).normalize().applyQuaternion(group.quaternion.clone().invert()) : null; // (off: level, across the barrel, in the group's own frame, where the shot runs along +z)
    const lamp = size >= .8 ? lightBurst(world, pos, size * .45, { quiet: true }) : null;
    const effect = new PowerEffect(world, group, life, T => {
      lamp?.update(T);
      let q = T / .075; if (q > 1) star.mesh.visible = false; else star.set(0, 0, 0, dir ? S * .4 : 0, S * (5 + 3 * q), S * (3.6 + 2 * q), 0, 1 - q * q);
      const j = T / .15; if (jet && j > 1) jet.mesh.visible = false; else if (jet) for (let i = 0; i < 5; i++) {
        const vent = i > 2, L = S * (vent ? 3 : [6.6, 4.6, 3.4][i]) * (.55 + .6 * Math.sqrt(Math.min(1, j * 1.6))), sx = i === 3 ? 1 : -1;
        if (vent && size < .5) { jet.set(i, 0, 0, 0, 0, 0, 0, 0); continue; }
        const q2 = vent ? sx * L * .42 : 0; jet.set(i, q2 * off.x, q2 * off.y, q2 * off.z + L * (vent ? .16 : .44), L * (vent ? .34 : .4), L, vent ? laid(sx * off.x, sx * off.y, sx * off.z + .35, LAY.JET) : laid(0, 0, 1, LAY.JET), 1 - j * j, (T * 90 + i * 17 + turn * 9) % 63);
      }
      // (its first half only: later it is a ring of loose petals, a firework)
      q = T / (dir ? .09 : .13); if (q > 1) crack.mesh.visible = false; else for (let i = 0; i < 2; i++) { const s = S * (i ? 2 : 3.4) * (.75 + .45 * q); crack.set(i, 0, 0, dir ? S * (i ? 1.5 : .3) : 0, s, s, turn + i * 2, 1 - q * q * .7, 9 + q * 17); }
      if (T > .24) tongue.mesh.visible = false; else for (let i = 0; i < tongue.n; i++) {
        const a = turn + i * 2.399, vent = i % 4 === 3, v = S * randStable(i, 16, 46), w = S * randStable(i + 3, .5, 1.05), o = clamp(1.2 - T / randStable(i + 5, .08, .2)), wide = vent ? v * .55 * T : S * randStable(i + 9, 0, .2) + v * T * .13;
        // (the vents blow level out to both sides, half as far)
        if (!dir) tongue.set(i, Math.cos(a) * v * T, Math.sin(a) * v * T, Math.sin(a * 1.7) * v * T, w, 0, 0, o);
        else tongue.set(i, vent ? (i & 4 ? wide : -wide) : Math.cos(a) * wide, vent ? 0 : Math.sin(a) * wide, S * .3 + v * T * (vent ? .12 : 1), w * (vent ? .8 : 1), 0, 0, o);
      }
      for (let i = 0; i < smoke.n; i++) {
        const age = T - .02 - i * .008, go = 1 - Math.exp(-Math.max(0, age) * 7), a = turn + i * 2.399, vent = i % 3 === 2, s = S * (.8 + 2.3 * go * randStable(i + 2, .7, 1.2));
        smoke.set(i, vent ? (i & 1 ? 1 : -1) * S * 2.4 * go : Math.cos(a) * S * .5 * go, S * age * .9 + (vent ? 0 : Math.sin(a) * S * .4 * go), dir ? S * (vent ? .2 : .6 + (1 + i * .55) * go) : Math.sin(a * 1.7) * S * go, s, s * .85, a + age, age < 0 ? 0 : clamp(1 - age / (life - .08)) * .5, 9 + clamp(age / life) * 46);
      }
      star.flush(); crack.flush(); jet?.flush(); tongue.flush(); smoke.flush();
    });
    effect.onDispose = () => lamp?.dispose(); return effect;
  }

  /** Something goes into the water: a sheet of it stands up over the place, others lean out round it a beat later, foam runs out over
   *  the surface, drops fly clear and come down, and a mist hangs where it was. args: size (a foot .5, a shell 1, a stomp 2, a
   *  falling block 3), 'foot'. (A handful of white dots and two neat rings.) */
  function waterSplash({ world, pos, args = [] }) {
    const size = clamp(args[0] ?? 1, .3, 3.2), foot = args[1] === 'foot', H = foot ? 2.4 + size * 2.4 : 3.6 + size * 4.6, life = 1.35 + size * .22, turn = rand(0, TAU), group = oriented(pos);
    group.position.y = Math.max(.2, pos.y);
    const sheet = puffs(group, count(8), getTexture, { sheet: 'water_splash_8x8', textureWeight: 3, color: 0xdcf1ff }), foam = puffs(group, count(22), getTexture, { color: 0xdfeff6, textureWeight: .35 });
    const drops = puffs(group, count(22), getTexture, { hot: true, ember: true, color: 0x9fc4d6 });
    const K = Array.from({ length: sheet.n }, (_, i) => ({ a: turn + i * 2.399, r: i ? rand(.18, .42) * H : 0, h: i ? rand(.4, .78) * H : H, d: i ? rand(.03, .16) : 0, dur: (i ? rand(.75, 1.05) : 1.15) * (.72 + .16 * size) }));
    for (let i = 0; i < foam.n; i++) foam.tint(i, 0xdfeff6, randStable(i + 7, 1, 1.5));
    const lit = foot ? 4 : sheet.n;
    return new PowerEffect(world, group, life, T => {
      for (let i = 0; i < sheet.n; i++) {
        const s = K[i], q = (T - s.d) / s.dur, r = s.r + (i ? T * 2.2 : 0);
        if (q <= 0 || q >= 1 || i >= lit) { sheet.set(i, 0, 0, 0, 1, 1, 0, 0); continue; }
        // (its foot stays on the water)
        sheet.set(i, Math.sin(s.a) * r, s.h * .46, Math.cos(s.a) * r, s.h * randStable(i + 11, .85, 1.2), s.h, i ? randStable(i, -.13, .13) : 0, Math.min(1, (1 - q) * 3.5) * .95, 5 + q * 56);
      }
      for (let i = 0; i < foam.n; i++) {
        const mist = i % 4 === 3, a = turn + i * 2.399, go = 1 - Math.exp(-T * (mist ? 2 : 3.4)), r = go * H * (mist ? .28 : .78) * randStable(i + 3, .4, 1.05), w = (1.6 + H * (mist ? .34 : .38) * go) * randStable(i + 5, .8, 1.3);
        foam.set(i, Math.sin(a) * r, mist ? H * .2 + T * 1.4 : w * .12, Math.cos(a) * r, w, w * (mist ? .85 : .34), randStable(i, -.2, .2), Math.min(1, T * 14) * Math.pow(1 - T / life, 1.2) * (mist ? .34 : .62), Math.min(62, 12 + T * 28));
      }
      for (let i = 0; i < drops.n; i++) {
        const a = turn + i * 2.399, k = Math.sqrt(H), y = .4 + k * randStable(i + 7, 2.2, 6) * T - 11 * T * T, r = k * randStable(i, .5, 2.6) * T;
        drops.set(i, Math.sin(a) * r, y, Math.cos(a) * r, randStable(i + 3, .16, .4) * (.7 + size * .3), 0, 0, y < .1 || (foot && i > 10) ? 0 : .8);
      }
      sheet.flush(); foam.flush(); drops.flush();
    });
  }

  /** A water main has burst under the street: a column of it stands up out of the hole, tears into rags at its head, hangs there as mist
   *  and comes down all round, foaming where it lands. args: for how long (s), how high (u). It starts with a jump, throbs, and dies away. */
  function waterJet({ world, pos, args = [] }) {
    const runs = args[0] || 7, H = args[1] ?? 18, life = runs + 1.6, group = oriented(pos), turn = rand(0, TAU), lean = [rand(-.05, .05), rand(-.05, .05)], lift = Math.min(0, pos.y + .7) - pos.y;
    const core = puffs(group, count(13), getTexture, { sheet: 'water_splash_8x8', textureWeight: 3, color: 0xe4f4ff }), fall = puffs(group, count(18), getTexture, { sheet: 'water_splash_8x8', textureWeight: 3, color: 0xd6ecfa });
    const mist = puffs(group, count(16), getTexture, { color: 0xc4dcee, textureWeight: .3 }), foam = puffs(group, count(16), getTexture, { sheet: 'water_splash_8x8', textureWeight: 3, color: 0xe4f4ff }); // (the mist bluer than it is: in a low sun a white cloud of it was sand)
    const drops = puffs(group, count(26), getTexture, { hot: true, ember: true, color: 0xa6c8d8 });
    for (let i = 0; i < core.n; i++) core.tint(i, 0xe4f4ff, randStable(i + 40, .9, 1.2));
    return new PowerEffect(world, group, life, T => {
      // (how hard it runs)
      const on = clamp(T / .35, 0, 1), off = clamp((life - T) / 1.9, 0, 1), push = on * (2 - on) * (.25 + .75 * off) * (1 + .16 * Math.exp(-T * 2.2) * Math.sin(T * 9)) * (1 + .05 * Math.sin(T * 7.3) + .04 * Math.sin(T * 17.1 + 1)), h = H * push, dim = Math.min(1, off * 1.6);
      for (let i = 0; i < core.n; i++) {
        const c = T / .56 + i / core.n * 3, q = c % 1, n = Math.floor(c), wide = i % 3 === 2, tall = h * (wide ? randStable(i + n * 7, .42, .66) : randStable(i + n * 7, .82, 1.12));
        core.set(i, lean[0] * tall + randStable(i + n * 3, -.35, .35), lift + tall * .47, lean[1] * tall + randStable(i + n * 5, -.35, .35), tall * (wide ? .72 : .44) * randStable(i + n, .85, 1.2), tall * 1.06, randStable(i + n * 11, -.06, .06), Math.min(1, q * 9, (1 - q) * 4) * dim * (wide ? .7 : .95), 14 + q * 30);
      }
      for (let i = 0; i < fall.n; i++) {
        // (what the head has thrown off: sheets of drops, head down, faster and faster)
        const c = T / 1.15 + i / fall.n, q = c % 1, n = Math.floor(c), a = turn + (i + n * 5) * 2.399, r = h * (.05 + .2 * randStable(i + n * 3, .35, 1) * Math.sqrt(q)), y = h * randStable(i + n * 9, .72, .95) * (1 - q * q * .92), s = h * randStable(i + n, .24, .38);
        fall.set(i, Math.sin(a) * r + lean[0] * y, lift + y, Math.cos(a) * r + lean[1] * y, s * .8, s, Math.PI + randStable(i + n * 2, -.2, .2), T < q * 1.15 ? 0 : Math.min(1, q * 5, (1 - q) * 5) * .62 * dim, 34 + q * 16);
      }
      for (let i = 0; i < mist.n; i++) {
        const c = T / 1.9 + i / mist.n, q = c % 1, n = Math.floor(c), a = turn + (i + n * 3) * 2.399, r = h * (.06 + .24 * q) * randStable(i + n, .5, 1.1), w = h * (.13 + .24 * q) * randStable(i + n * 7, .8, 1.25);
        mist.set(i, Math.sin(a) * r, lift + h * (i % 3 ? .92 - .5 * q * q : .2 + .18 * q), Math.cos(a) * r, w, w * .9, randStable(i + n, -3, 3), T < q * 1.9 ? 0 : Math.min(1, q * 4) * Math.pow(1 - q, 1.3) * .22 * dim, 10 + q * 38);
      }
      for (let i = 0; i < foam.n; i++) {
        // (what comes down throws up crowns of its own, all round)
        const c = T / .62 + i / foam.n, q = c % 1, n = Math.floor(c), a = turn + (i + n * 3) * 2.399, r = h * .23 * Math.sqrt(randStable(i + n * 7, .04, 1)), w = randStable(i + n * 5, 1.5, 3.4) * (.35 + .65 * push);
        foam.set(i, Math.sin(a) * r, lift + w * .4, Math.cos(a) * r, w * 1.25, w, 0, T < q * .62 ? 0 : Math.min(1, q * 8, (1 - q) * 3) * .8 * dim, 6 + q * 48);
      }
      for (let i = 0; i < drops.n; i++) {
        const L = 1.25, c = T / L + i / drops.n, q = c % 1, t = q * L, n = Math.floor(c), a = turn + (i + n * 7) * 2.399, up = Math.sqrt(h) * randStable(i + n, 4.2, 6.6), y = up * t - 15 * t * t, v = randStable(i + n * 3, 1, 4.4);
        drops.set(i, Math.sin(a) * v * t, lift + y, Math.cos(a) * v * t, randStable(i + n * 5, .14, .32), 0, 0, y < .1 || T < t ? 0 : .75 * dim);
      }
      core.flush(); fall.flush(); mist.flush(); foam.flush(); drops.flush();
    });
  }

  return {
    explosion, dustBurst, waterJet, muzzleFlash: muzzle, weaponTracer: tracer, ballisticImpact, kaijuCharge: charge,
    beam, shockwave: pressure, soundRings: sound, breathCone: breath,
    tailSweep: o => slash(o), wingSlash: o => slash(o, true),
    wingFlap: o => slash({ ...o, args: [(o.args?.[0] || 1) * 1.2] }, true),
    afterburner, windStreaks: wind, atomicDome: o => pressure({ ...o, args: [0, o.args?.[0] || 130] }, true),
    atomicDevastation: devastation, beamImpact: o=>ballisticImpact({...o,energy:true}), missileSwarm: missiles,
    atomicDetonation: o => devastation({ ...o, scale: o.scale ?? .5 }),
    hitPulse: contact, missileLaunchFlash: o => contact(o, true), waterSplash,
  };
}

const _stable = Float64Array.from({ length: 1024 }, (_, i) => (Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1 + 1) % 1);
/** A fixed random number in [a, b) for i (an effect's i-th particle always gets the same one). */
export function randStable(i, a, b) {
  // (asked for ~5,000 times a frame by the live effects: the first 1024 come from a table)
  const u = i < 1024 && i >= 0 && (i | 0) === i ? _stable[i] : (Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1 + 1) % 1;
  return a + u * (b - a);
}
