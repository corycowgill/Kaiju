// Power art direction: thin directional energy, textured matter, short hot
// flashes and long cool aftermath. No full-screen additive shells or domes.
import * as THREE from 'three';
import { isMobile, QUALITY_PROFILE } from './quality.js';
import { FxMesh, sheetLayer, FX_MATTER, FX_FIRE, FX_HOT, FX_NOISE } from './fxBatch.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rand = (a, b) => a + Math.random() * (b - a);
const count = n => Math.max(4, Math.round(n * Math.max(.3, QUALITY_PROFILE.particleMul)));

// Pooled parts: a puff layer, a trail, a fragment batch is kept (mesh, geometry, material)
// when its effect ends and handed to the next effect of the same shape, so a power
// allocates no buffers in play (up-front loading audit: ~1,000 new GPU buffers per 10 s
// of powers on NYC). mesh.userData.poolKey marks a pooled part; shared parts
// (userData.shared on geometry / material) are never disposed. game.js's START loading
// stages every power, then warmPowerPool tops the pool up and draws it once.
const _pool = new Map();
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
const _HEAVY = /explosion_fireball|^puff\|(16|24)\|smoke_plume_8x8\|0\||^puff\|(8|20)\|smoke_plume_8x8\|1\||dust_burst|__grit/;
/** START loading: every pooled kind topped up (heavy kinds to heavyMin, the rest to min: copies
 *  of the staged parts) and all of them drawn once with the level's fog, so the buffers of a
 *  run's worth of simultaneous powers exist before play. Returns the number of parts. */
export function warmPowerPool(renderer, camera, fog = null, min = 8, heavyMin = 48) {
  const sc = new THREE.Scene(); sc.fog = fog;
  let n = 0;
  for (const [key, a] of _pool) {
    const want = _HEAVY.test(key) ? heavyMin : key.startsWith('matter|') ? 1 : min; // (solid pieces: a few live at most)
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
  if (mesh.userData.once) return; // (nothing of its own to keep or to free)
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
    this.life -= dt;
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
// ember: a hot card is a speck with a faint halo, not a soft ball of light (fxBatch.js)
export function puffs(group, n, getTexture, { sheet = 'smoke_plume_8x8', hot = false, ember = false, color = 0xffffff, textureWeight = ember ? 0 : 1, additive = false } = {}) {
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
  return {
    n, mesh,
    tint(i, hex, k = 1) { _pc.setHex(hex); t[i * 3] = _pc.r * k; t[i * 3 + 1] = _pc.g * k; t[i * 3 + 2] = _pc.b * k; },
    set(i, x, y, z, w, h, rotation, opacity, frame = 0) {
      const o = i * 8;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = h; d[o + 5] = rotation;
      d[o + 6] = opacity < 0 ? 0 : opacity > 1 ? 1 : opacity; d[o + 7] = frame;
    },
    flush() { fx.sheet = hot ? -1 : sheetLayer(getTexture(sheet)); },
  };
}

const TRAIL_VS = `
attribute vec3 tangent; attribute float side;
uniform float width; uniform float len; varying vec2 vUv; varying float vS; varying float vLen; varying float vFace; uniform float energy;
#include <fog_pars_vertex>
void main() {
 // (vS: how far along it, in world units, whatever its group is scaled by)
 vLen=len*length(mat3(modelMatrix)*tangent)/max(1e-4,length(tangent)); vUv=uv; vS=uv.x*vLen; vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
 vec3 tv=normalize((modelViewMatrix*vec4(tangent,0.0)).xyz);
 vec3 eye=normalize(-mvPosition.xyz);
 vec3 across=cross(tv,eye); float d=length(across);
 across=d>.001?across/d:vec3(1,0,0);
 // (a ring of mist seen from its side folds over where it runs toward the lens: stars of torn paper. A beam may do that)
 vFace=mix(smoothstep(.3,.75,d),1.0,min(1.0,energy));
 mvPosition.xyz+=across*side*width*.5;
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const TRAIL_FS = `
uniform vec3 color; uniform float time; uniform float opacity;
uniform float reveal; uniform float energy; uniform float loop;
varying vec2 vUv; varying float vS; varying float vLen; varying float vFace;
#include <fog_pars_fragment>
${FX_NOISE}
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
 float core=pow(max(0.0,1.0-v*(1.7+2.4*m)),2.0)*(.35+.9*n);
 vec3 rgb=color*(1.0+.5*e*body)+mix(color,vec3(1.0),.55)*(core*1.3*energy);
 float a=clamp(edge*head*ends*opacity*vFace,0.0,1.0);
 gl_FragColor=vec4(rgb,a);
 if(a<.003) discard;
 #include <fog_fragment>
 // Premultiplied: energy adds its light and hides a little of what is behind it (only added, it turned pale on a day sky)
 gl_FragColor.rgb*=gl_FragColor.a;
 gl_FragColor.a*=mix(1.0,.42,e);
}`;
// points: one polyline [[x,y,z], ...], or several ([[[x,y,z], ...], ...]) drawn as one mesh
export function trail(group, points, color, width, energy = 1) {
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
    u.color.value.setHex(color); u.width.value = width; u.time.value = 0; u.opacity.value = 1; u.reveal.value = 1.03; u.energy.value = energy; u.len.value = len; u.loop.value = loop;
    _reset(old); group.add(old);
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
    color: { value: new THREE.Color(color) }, width: { value: width }, time: { value: 0 },
    opacity: { value: 1 }, reveal: { value: 1.03 }, energy: { value: energy }, len: { value: len }, loop: { value: loop },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, premultipliedAlpha: true });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'power_directional_trail'; mesh.frustumCulled = false; group.add(mesh);
  mesh.userData.poolKey = key;
  return { mesh, uniforms };
}

export function oriented(pos, dir) {
  const g = new THREE.Group(); g.position.copy(pos);
  if (dir) g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
  return g;
}

export function powerBuilders(getTexture, placeScorch = () => {}, lightBurst = () => null) {
  function beam({ world, origin, dir, length = 100, color = 0x66aaff }) {
    // (three threads as thin as a finger: nobody saw the cannon fire. Now a sheath, a stream and a white-hot core)
    const group = oriented(origin, dir), life = .62;
    const traces = [];
    for (let j = 0; j < 3; j++) {
      const pts = Array.from({ length: 17 }, (_, i) => [0, 0, i / 16 * length]);
      traces.push(trail(group, pts, j < 2 ? color : 0xfff0e8, [7.5, 3.6, 1.5][j]));
    }
    const sparks = puffs(group, count(40), getTexture, { hot: true, ember: true, color });
    return new PowerEffect(world, group, life, T => {
      const fade = Math.min(1, T / .035) * clamp((life - T) / .18);
      for (const [j, tr] of traces.entries()) {
        tr.uniforms.time.value = T + j; tr.uniforms.opacity.value = fade * [.5, 1, 1][j];
        tr.uniforms.width.value = [7.5, 3.6, 1.5][j] * (.55 + .45 * fade) * (1 + .12 * Math.sin(T * 70 + j));
        tr.uniforms.reveal.value = clamp((T - .02) / .12) * 1.06;
      }
      for (let i = 0; i < sparks.n; i++) {
        // (thrown off it, each from its own place, falling as it cools)
        const a = i * 2.4, out = 1 + randStable(i, 4, 16) * T;
        sparks.set(i, Math.cos(a) * out, Math.sin(a) * out - 12 * T * T, randStable(i + 40, 0, 1) * length,
          randStable(i, .5, 1.1), randStable(i, .5, 1.1), a, fade * (T < .12 * randStable(i + 40, 0, 1) ? 0 : 1));
      }
      sparks.flush();
    });
  }

  function explosion({world,pos,args=[]}) {
    const scale=clamp(args[0]??1,.25,4),group=oriented(pos),life=3.2;
    group.scale.setScalar(scale);
    const flame=puffs(group,count(6),getTexture,{sheet:'explosion_fireball_8x8'});
    const smoke=puffs(group,count(16),getTexture,{color:0xaca69c});
    const dust=puffs(group,count(12),getTexture,{sheet:'dust_burst_8x8',color:0xb8ac94,textureWeight:.4});
    const embers=puffs(group,count(20),getTexture,{hot:true,color:0xffa253});
    const rocks=_takeRocks(world.scene),gx=group.position.x,gy=group.position.y,gz=group.position.z;
    // (a layer whose every card is out is hidden: half of a live explosion's, most of its life)
    const flameEnd=.65+flame.n*.024,airborne=pos.y>5;
    if(airborne)dust.mesh.visible=false;
    let rocksT=-1;
    if(pos.y<4)placeScorch(world,pos,3.4*scale);
    const lamp=lightBurst(world,pos,scale);
    const effect=new PowerEffect(world,group,life,T=>{
      lamp?.update(T);
      if(T>flameEnd)flame.mesh.visible=false;else for(let i=0;i<flame.n;i++) {
        const age=Math.max(0,T-i*.024),a=i*2.399,r=age*3;
        const size=2+age*6;
        flame.set(i,Math.sin(a)*r,.4+age*3,Math.cos(a)*r,size,size,a,
          T<i*.024?0:clamp(1-age/.65)*.88,Math.min(63,age*95));
      }
      for(let i=0;i<smoke.n;i++) {
        const delay=.08+i*.018,age=Math.max(0,T-delay),a=i*2.399;
        const r=(1-Math.exp(-age*2.5))*randStable(i,1.5,5.5),size=1.6+Math.sqrt(age)*3;
        smoke.set(i,Math.sin(a)*r+age*.7,.7+age*randStable(i,1.1,2.8),Math.cos(a)*r,
          size,size*randStable(i,.8,1.3),a+age*.12,T<delay?0:Math.min(1,age*5)*clamp((life-T)/1.2)*.48,
          Math.min(62,6+age*18));
      }
      if(T>1.8)dust.mesh.visible=false;else if(!airborne)for(let i=0;i<dust.n;i++) {
        const a=i*2.399,r=(1-Math.exp(-T*3))*randStable(i,3,10),size=1+T*3.5;
        dust.set(i,Math.cos(a)*r,.25+size*.28+T*.3,Math.sin(a)*r,size*1.5,size*.7,a,
          Math.min(1,T*16)*clamp(1-T/1.8)*.50,Math.min(62,T*37));
      }
      if(T>1.1)embers.mesh.visible=false;else for(let i=0;i<embers.n;i++) {
        const a=i*2.399,v=randStable(i,3,12),age=Math.min(T,1.1);
        embers.set(i,Math.sin(a)*v*age,Math.max(.12,age*randStable(i,4,12)-8*age*age),Math.cos(a)*v*age,
          .045,.15+clamp(1-T/.5)*.4,a,clamp(1-T/randStable(i,.35,1.1))*.75);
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
      flame.flush();smoke.flush();dust.flush();embers.flush();
    });
    effect.onDispose=()=>{lamp?.dispose();if(rocks)_giveRocks(rocks);};return effect;
  }

  function dustBurst({world,pos,args=[]}) {
    const radius=clamp(args[0]??14,1,35),group=oriented(pos),life=2.5;
    // (one layer size for every burst, so they share one pool: the burst's own count lit, the rest hidden)
    const dust=puffs(group,count(32),getTexture,{sheet:'dust_burst_8x8',color:0xb8ae9d,textureWeight:.4}),dustN=count(Math.min(32,(args[1]??8)*2));
    if(world.isWater?.(pos.x,pos.z)&&pos.y<4)for(let i=0;i<dust.n;i++)dust.tint(i,0xe4f1f6,1.9); // (spray)
    const grit=puffs(group,count(12),getTexture,{sheet:'__grit',color:0x666056});
    return new PowerEffect(world,group,life,T=>{
      for(let i=0;i<dustN;i++) {
        const delay=i%4*.035,age=Math.max(0,T-delay),a=i*2.399;
        const r=radius*(1-Math.exp(-age*1.8))*randStable(i,.3,1),size=1+radius*.22+age*2;
        dust.set(i,Math.sin(a)*r+age*.6,size*.4+Math.sqrt(age)*radius*.07,Math.cos(a)*r,size*1.4,size,a+age*.06,
          T<delay?0:Math.min(1,age*10)*clamp((life-T)/1.2)*.52,Math.min(62,age*26));
      }
      if(T>1.1)grit.mesh.visible=false;else for(let i=0;i<grit.n;i++) {
        const a=i*2.399,v=randStable(i,2,radius*.6),t=Math.min(T,1);
        grit.set(i,Math.sin(a)*v*t,Math.max(.04,t*randStable(i,2,6)-6*t*t),Math.cos(a)*v*t,.07,.12,a,clamp(1-T/1.1));
      }
      dust.flush();grit.flush();
    });
  }

  function tracer({world,origin,dir,length=100,role='infantry'}) {
    const group=oriented(origin,dir),speed=role==='tank'?650:1100;
    const duration=length/speed+.045,streak=role==='tank'?11:7;
    const ribbon=trail(group,[[0,0,0],[0,0,streak]],0xffd0a0,role==='tank'?.11:.035);
    const positions=ribbon.mesh.geometry.attributes.position;
    return new PowerEffect(world,group,duration,T=>{
      const head=Math.min(length,T*speed+1),tail=Math.max(0,head-streak);
      for(let i=0;i<4;i++)positions.setZ(i,i<2?tail:head);
      positions.needsUpdate=true;ribbon.uniforms.time.value=T;
      ribbon.uniforms.opacity.value=clamp((duration-T)/.045)*.85;
    });
  }

  function ballisticImpact({world,pos,normal=new THREE.Vector3(0,1,0),role='infantry',kind='concrete',color=0x8bd9ff,energy=false}) {
    const group=oriented(pos),scale=energy?3:role==='tank'?3.5:role==='helicopter'?1.1:.55;
    const life=energy?1.8:role==='tank'?2:1.05;
    const dust=puffs(group,count(energy?18:10),getTexture,{sheet:'dust_burst_8x8',color:kind==='kaiju'?0x9babb0:0xb4ab98,textureWeight:.5});
    const sparks=puffs(group,count(energy?26:14),getTexture,{hot:true,color:energy?color:0xffb772});
    const n=normal.clone().normalize(),side=new THREE.Vector3().crossVectors(n,new THREE.Vector3(0,1,0));
    if(side.lengthSq()<.001)side.set(1,0,0);else side.normalize();
    const up=new THREE.Vector3().crossVectors(n,side).normalize();
    if(energy && pos.y<4)placeScorch(world,pos,4);
    return new PowerEffect(world,group,life,T=>{
      for(let i=0;i<dust.n;i++) {
        const a=i*2.399,v=randStable(i,.8,2.8)*scale,r=Math.sqrt(T)*v;
        const outward=T*scale*randStable(i,.5,2),size=scale*(.3+Math.sqrt(T)*2);
        dust.set(i,side.x*Math.cos(a)*r+up.x*Math.sin(a)*r+n.x*outward,
          side.y*Math.cos(a)*r+up.y*Math.sin(a)*r+n.y*outward+T*.6,
          side.z*Math.cos(a)*r+up.z*Math.sin(a)*r+n.z*outward,size,size*.8,a,
          Math.min(1,T*35)*clamp((life-T)/.7)*.45,Math.min(62,T*55));
      }
      for(let i=0;i<sparks.n;i++) {
        const a=i*2.399,v=randStable(i,2,9)*scale,t=Math.min(T,.65);
        const forward=randStable(i,1,5)*scale*t;
        sparks.set(i,side.x*Math.cos(a)*v*t+up.x*Math.sin(a)*v*t+n.x*forward,
          side.y*Math.cos(a)*v*t+up.y*Math.sin(a)*v*t+n.y*forward-6*t*t,
          side.z*Math.cos(a)*v*t+up.z*Math.sin(a)*v*t+n.z*forward,
          i?.035*scale:scale*.7,i?.18*scale:scale*.7,a,
          i?clamp(1-T/.45)*.8:clamp(1-T/.055));
      }
      dust.flush();sparks.flush();
    });
  }

  function charge({world,source,life=1.3,color=0x77d9ff}) {
    const group=new THREE.Group(),motes=puffs(group,count(20),getTexture,{hot:true,color});
    return new PowerEffect(world,group,life,T=>{
      source.getWorldPosition(group.position);
      const buildup=T/life;
      for(let i=0;i<motes.n;i++) {
        const cycle=(T*1.5+i*.618)%1,a=i*2.399+T*2,r=(1-cycle)*(1+2*buildup);
        motes.set(i,Math.sin(a)*r,Math.cos(a)*r*.6,Math.sin(a*1.7)*r,
          i?.08:.35+buildup*.6,i?.25:.35+buildup*.6,a,(i?Math.sin(cycle*Math.PI):buildup)*.6);
      }
      motes.flush();
    },true);
  }

  function pressure({ world, pos, args = [] }, ultimate = false) {
    const radius = args[1] ?? 60, life = ultimate ? 1.8 : 1.45;
    const group = oriented(pos); group.position.y = .12;
    // (a wall of dust rolling out along the street: three dozen brown tufts were all there was of a stomp. Half of it is
    //  the plume sheet: the dust sheet alone is one leaning shape, over and over)
    const dust = puffs(group, count(ultimate ? 80 : 54), getTexture, { sheet: 'dust_burst_8x8', color: 0xdcd6cc });
    const roll = puffs(group, count(ultimate ? 60 : 40), getTexture, { color: 0xe6dfd2 });
    const grit = puffs(group, count(24), getTexture, { color: 0x514c42 });
    const turn = rand(0, TAU), wet = typeof world.isWater === 'function' ? world.isWater : null, sea = [new Uint8Array(dust.n), new Uint8Array(roll.n)];
    // (over water it is spray that is driven out, not the dust of a street)
    if (wet) for (const [layer, p] of [dust, roll].entries()) for (let i = 0; i < p.n; i++) {
      const a = turn + layer * .4 + (i + randStable(i, -.45, .45)) / p.n * TAU;
      if (wet(pos.x + Math.cos(a) * radius * .55, pos.z + Math.sin(a) * radius * .55)) { sea[layer][i] = 1; layer ? p.tint(i, 0xe2f0f6, 2.2) : p.tint(i, 0xa9cdff, 2.5); } // (the dust sheet is tan)
    }
    return new PowerEffect(world, group, life, T => {
      const t = T / life, front = radius * (1 - Math.pow(1 - t, 3));
      for (const [layer, p] of [dust, roll].entries()) for (let i = 0; i < p.n; i++) {
        // (all the way round, each a little off its place, the back ranks slower)
        const a = turn + layer * .4 + (i + randStable(i, -.45, .45)) / p.n * TAU, r = Math.max(1.5, front * (layer ? .82 : 1) * randStable(i + 9, .82, 1.04));
        const gap = r * TAU / p.n, size = Math.min(ultimate ? 17 : 13, Math.max(gap * 1.5, 2.2 + radius * .06)) * randStable(i + 5, .75, 1.25) * (.6 + .55 * t);
        // (spray is thrown higher at first, in tongues of unlike height, and thins out sooner. It was a string of flat white loaves)
        const sw = sea[layer][i], up = sw ? (.7 + 1.1 * randStable(i + 21, 0, 1)) * (1 + .5 * Math.sin(Math.min(1, t * 2.6) * Math.PI)) : 1, h = size * (sw ? .62 * up : .85);
        p.set(i, Math.cos(a) * r, sw ? h * .36 : size * .3 + t * (ultimate ? 3.4 : 1.8), Math.sin(a) * r,
          size * (sw ? (layer ? 1.75 : 1.35) : layer ? 1.25 : 1.45), h, sw ? randStable(i, -.12, .12) : layer ? randStable(i, -.4, .4) : randStable(i, -.5, .5),
          Math.pow(1 - t, sw ? 1.7 : 1.3) * (sw ? (layer ? .42 : .34) : layer ? .5 : .55) * Math.min(1, T * 14), layer ? 14 + t * 48 : 6 + t * 55);
      }
      for (let i = 0; i < grit.n; i++) {
        const a = i * 2.399, v = randStable(i, 6, Math.min(radius, 25));
        grit.set(i, Math.cos(a) * v * T, Math.max(.05, 5 * T - 8 * T * T), Math.sin(a) * v * T,
          .12, .2, a, (1 - t) * .75);
      }
      dust.flush(); roll.flush(); grit.flush();
    });
  }

  function breath({ world, origin, dir, length = 28, life = .7 }) {
    const group = oriented(origin, dir);
    const vapor = puffs(group, count(24), getTexture, { color: 0xdfe4e4, textureWeight: .8 });
    return new PowerEffect(world, group, life, T => {
      for (let i = 0; i < vapor.n; i++) {
        const birth = i / vapor.n * .28, age = Math.max(0, T - birth), a = i * 2.399;
        const z = age / life * length, spread = z * .12;
        vapor.set(i, Math.sin(a) * spread, Math.cos(a) * spread, z, 1.4 + age * 11, 1.2 + age * 9,
          a, T < birth ? 0 : clamp((life - T) / .3) * .2, 8 + age / life * 50);
      }
      vapor.flush();
    });
  }

  function sound({ world, pos, args = [] }) {
    const radius = args[2] ?? 80, life = args[3] ?? 1.4;
    // (three fronts of pressure, seen where they squeeze the damp out of the air. They were three dozen white streaks that
    //  hung in it like torn paper)
    const group = oriented(pos), fronts = [], ring = Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return [Math.sin(a), Math.sin(a * 5) * .012, Math.cos(a)]; });
    for (let k = 0; k < 3; k++) fronts.push(trail(group, ring, 0xe9eef0, 1, 0));
    return new PowerEffect(world, group, life, T => {
      for (let k = 0; k < 3; k++) {
        const { mesh, uniforms } = fronts[k], p = clamp((T - k * .13) / (life - .26)), r = Math.max(.01, (1 - Math.pow(1 - p, 1.7)) * radius);
        mesh.scale.set(r, r * .5, r); uniforms.width.value = 1.2 + r * .16; uniforms.time.value = T * .12 + k;
        uniforms.opacity.value = p > 0 && p < 1 ? .2 * Math.pow(1 - p, 1.4) * Math.min(1, p * 8) : 0;
      }
    });
  }

  function slash({ world, pos, args = [] }, wing = false) {
    const yaw = args[0] || 0, life = wing ? .6 : .7, radius = wing ? 17 : 23;
    const group = oriented(pos); group.rotation.y = yaw;
    const traces = [];
    for (let j = 0; j < 3; j++) {
      const pts = Array.from({ length: 49 }, (_, i) => {
        const a = (i / 48 * 1.35 - .68) * Math.PI, r = radius - j * 1.4;
        return [Math.sin(a) * r, (wing ? 5 : 1.2) + Math.sin(a * 2) * .5, -Math.cos(a) * r];
      });
      traces.push(trail(group, pts, wing ? 0xbfcbd3 : 0xc4bba6, j ? 1.3 : 3, 0));
    }
    const dust = puffs(group, count(20), getTexture, { sheet: 'dust_burst_8x8', color: 0xb4a991 });
    return new PowerEffect(world, group, life, T => {
      const t = T / life;
      for (const tr of traces) {
        tr.uniforms.time.value = T; tr.uniforms.reveal.value = Math.min(1.05, t * 2);
        tr.uniforms.opacity.value = Math.sin(t * Math.PI) * .34;
      }
      for (let i = 0; i < dust.n; i++) {
        const birth = i / dust.n * life * .5, age = Math.max(0, T - birth), a = (i / dust.n * 1.35 - .68) * Math.PI;
        const r = radius + age * 9, sz = 1 + age * 7;
        dust.set(i, Math.sin(a) * r, .5 + age * 1.8, -Math.cos(a) * r, sz * 1.7, sz, a,
          T < birth ? 0 : clamp(1 - age / .5) * .55, age * 80);
      }
      dust.flush();
    });
  }

  function afterburner({ world, fromPos, toPos, color = 0x66aaff }) {
    const dir = toPos.clone().sub(fromPos), len = dir.length();
    if (len < .01) return null;
    const group = oriented(fromPos, dir), smoke = puffs(group, count(28), getTexture, { color: 0x989fa6 });
    const fire = puffs(group, count(22), getTexture, { hot: true, color });
    return new PowerEffect(world, group, .95, T => {
      for (let i = 0; i < smoke.n; i++) {
        const u = i / smoke.n, size = .6 + T * 4;
        smoke.set(i, Math.sin(i * 2.3) * T, 3 + T * 2, u * len, size, size, i, clamp(1 - T) * .4, 8 + T * 45);
      }
      for (let i = 0; i < fire.n; i++) {
        const u = i / fire.n;
        fire.set(i, Math.sin(i * 4.1) * .5, 3, u * len, .25, 1.7, i, clamp(1 - T / .3) * .8);
      }
      smoke.flush(); fire.flush();
    });
  }

  /** The atomic cloud: a fireball that climbs on its own stem and rolls over into a cap, a skirt of dust running out from
   *  under it. color: the light it burns with (args[0], or orange). It used to lose its place in the list of effects to
   *  the first hundred buildings it brought down, and was gone in half a second. */
  function devastation({ world, pos, scale = 1, args = [], color = args[0] ?? 0xff9b38 }) {
    const group = oriented(pos); group.position.y = Math.max(.1, pos.y);
    group.scale.setScalar(scale);
    const N = count(isMobile ? 60 : 130), smoke = puffs(group, N, getTexture, { color: 0xb4aca0 });
    const skirt = puffs(group, count(isMobile ? 20 : 44), getTexture, { sheet: 'dust_burst_8x8', color: 0xd6cdbd, textureWeight: .7 });
    // (the fire sheet is orange whatever it is tinted: light of another colour is flame without it)
    const own = (color >> 16 & 255) > (color >> 8 & 255) + 40, blaze = puffs(group, count(34), getTexture, { sheet: 'fire_loop_8x8', additive: true, color: own ? 0xffb070 : color, textureWeight: own ? 1 : 0 });
    const embers = puffs(group, count(70), getTexture, { hot: true, ember: true, color });
    // (what it throws up along the water is spray: there was a ring of street dust on the lake)
    if (typeof world.isWater === 'function') for (let i = 0; i < skirt.n; i++) { const a = i / skirt.n * TAU; if (world.isWater(pos.x + Math.sin(a) * 34 * scale, pos.z + Math.cos(a) * 34 * scale)) skirt.tint(i, 0xb4d2f4, 2.1); }
    const life = 4.6, S = Array.from({ length: N }, (_, i) => ({ a: i * 2.399, cap: i % 10 < 7, u: rand(0, 1), ph: rand(0, TAU), k: rand(.75, 1.25), d: rand(0, .35) }));
    const rise = t => 50 * (1 - Math.exp(-t * .95)), wide = t => 7 + 21 * (1 - Math.exp(-t * .8));
    const effect = new PowerEffect(world, group, life, T => {
      const H = rise(T), W = wide(T), out = clamp((life - T) / 1.7);
      for (let i = 0; i < N; i++) {
        const s = S[i], age = Math.max(0, T - s.d);
        let r, y, sz;
        if (s.cap) {
          // rolling: up through its middle, out over its top, down round its rim and in again underneath
          const w = s.ph + age * 2.1 / (1 + age * .35), tube = (5 + 6 * clamp(T / 1.6)) * (.35 + .65 * Math.sqrt(s.u));
          r = Math.max(0, W - tube * .55 - Math.cos(w) * tube); y = 6 + H + Math.sin(w) * tube * .75; sz = (8 + 9 * clamp(T / 1.8)) * s.k;
        } else { const v = s.u; y = v * (H + 4); r = (3.2 + 5 * Math.pow(1 - v, 3) + 1.6 * Math.sin(v * 9 + s.ph - T * 3)) * s.k; sz = (6 + 4 * clamp(T)) * s.k; }
        smoke.set(i, Math.sin(s.a + age * .12) * r + T * 1.2, y, Math.cos(s.a + age * .12) * r, sz, sz * .92, s.a + age * .1, T < s.d ? 0 : Math.min(1, age * 5) * out * .72, Math.min(62, 8 + age * 12));
      }
      for (let i = 0; i < skirt.n; i++) {
        const a = (i + randStable(i, -.4, .4)) / skirt.n * TAU, r = 6 + 46 * (1 - Math.exp(-T * 1.7)) * randStable(i + 3, .8, 1.05), sz = (6 + 9 * (1 - Math.exp(-T * 1.4))) * randStable(i + 7, .8, 1.3);
        skirt.set(i, Math.sin(a) * r, sz * .3 + T * .8, Math.cos(a) * r, sz * 1.5, sz * .8, randStable(i, -.4, .4), Math.min(1, T * 9) * clamp((3.4 - T) / 2) * .5, Math.min(62, 5 + T * 20));
      }
      // the fire inside it, seen while it is young
      for (let i = 0; i < blaze.n; i++) {
        const u = i / blaze.n, cap = i % 3 > 0, a = i * 2.399 + T, k = randStable(i, .7, 1.3), r = cap ? W * .62 * Math.sqrt(randStable(i + 5, .02, 1)) : 2.6 * k, sz = (cap ? 11 : 8) * k * (.6 + .5 * clamp(T * 2));
        blaze.set(i, Math.sin(a) * r + T * 1.2, cap ? 4 + H + 4 * Math.sin(i * 1.7 + T * 3) : u * H, Math.cos(a) * r, sz, sz, i * 1.3, clamp(T * 9) * clamp((cap ? 2 : 1.5) - T) * (own ? .85 : .55), (T * 34 + i * 7) % 63);
      }
      // (and the flash it begins with: the first two of them)
      const f = clamp(1 - T / .3); for (let i = 0; i < 2 && f > 0; i++) { const sz = (i ? 24 : 46) * (.7 + T * 3); blaze.set(i, 0, 6, 0, sz, sz * .8, i * 1.9, f, (T * 40 + i * 20) % 63); }
      for (let i = 0; i < embers.n; i++) {
        const a = i * 2.399, v = randStable(i, 10, 38), sz = randStable(i + 9, .8, 2);
        embers.set(i, Math.cos(a) * v * T, Math.max(.2, 3 + randStable(i + 4, 14, 44) * T - 15 * T * T), Math.sin(a) * v * T, sz, sz, a, clamp(1 - T / randStable(i, .9, 1.9)));
      }
      smoke.flush(); skirt.flush(); blaze.flush(); embers.flush();
    });
    effect.keep = true; // (game.js: not one of those retired when the list is full)
    return effect;
  }

  function missiles({ world, origin, radius = 60, count: requested = 8 }) {
    const group = new THREE.Group(), n = Math.min(requested, isMobile ? 10 : 18);
    const TAIL = isMobile ? 7 : 13, smoke = puffs(group, n * TAIL, getTexture, { color: 0xd8d4cc });
    const jets = puffs(group, n, getTexture, { hot: true, color: 0xffb052 });
    const geom = _missileGeo(), mat = _missileMat(); // (shared, never disposed)
    const start = origin.clone(); start.y = Math.max(12, start.y);
    const bodies = Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU + rand(-.15, .15), r = radius * rand(.5, .95), flight = rand(.8, 1.15);
      const target = start.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); target.y = .4;
      const body = new THREE.Mesh(geom, mat); body.name = 'power_missile'; group.add(body);
      return { body, target, flight, delay: i * .045, landed: false };
    });
    const point = (m, t, out) => {
      const u = clamp(t / m.flight);
      out.lerpVectors(start, m.target, u); out.y += Math.sin(u * Math.PI) * (18 + radius * .1);
      return out;
    };
    const p = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const fx = new PowerEffect(world, group, 2.25, T => {
      for (let i = 0; i < n; i++) {
        const m = bodies[i], age = T - m.delay;
        m.body.visible = age >= 0 && age < m.flight;
        point(m, age, p); m.body.position.copy(p);
        point(m, age + .01, q); q.sub(p);
        if (q.lengthSq() > .00001) m.body.quaternion.setFromUnitVectors(up, q.normalize());
        if (age >= m.flight && !m.landed) {
          // (kept to its end: the list of effects is full at that moment, and they landed without a flash)
          m.landed = true; const had = world.effects.length; world.spawnExplosion?.(m.target.clone(), 1.15);
          if (world.effects.length > had) world.effects[world.effects.length - 1].keep = true;
        }
        point(m, Math.max(0, age - .012), p);
        jets.set(i, p.x, p.y, p.z, 1.1, 1.1, i, m.body.visible ? .9 : 0);
        // (a trail, not a string of beads: closer together than they are wide)
        const gap = isMobile ? .03 : .021;
        for (let j = 0; j < TAIL; j++) {
          const sample = Math.min(age, m.flight) - (j + .7) * gap, old = Math.max(0, age - m.flight) + (j + .7) * gap;
          point(m, sample, p);
          smoke.set(i * TAIL + j, p.x + randStable(i * 31 + j, -.4, .4), p.y + old * 2 + randStable(i * 17 + j, -.4, .4), p.z, 2.3 + old * 7, 2.3 + old * 7, i * 1.7 + j,
            age < 0 || sample < 0 ? 0 : clamp(1 - old / .75) * .42, 12 + old * 50);
        }
      }
      smoke.flush(); jets.flush();
    });
    fx.keep = true; // (in the air until they land: they blinked out over a falling block)
    // The missileSwarm maker's contract is self-registering.
    world.effects.push(fx);
  }

  function wind({ world, origin, dir, count: n = 10 }) {
    const group = oriented(origin, dir), traces = [];
    for (let i = 0; i < Math.min(n, isMobile ? 6 : 12); i++) {
      const a = i * 2.399, r = rand(3, 9);
      const pts = Array.from({ length: 17 }, (_, j) => {
        const t = j / 16;
        return [Math.sin(a) * r * (1 + t * .3), Math.cos(a) * r * .4, t * 32];
      });
      traces.push(trail(group, pts, 0xb4c5cb, .18 + i % 3 * .08, 0));
    }
    return new PowerEffect(world, group, .45, T => {
      group.position.copy(origin).addScaledVector(dir, T * 28);
      for (const tr of traces) {
        tr.uniforms.time.value = T; tr.uniforms.reveal.value = clamp(T / .08) * 1.05;
        tr.uniforms.opacity.value = Math.sin(T / .45 * Math.PI) * .65;
      }
    }, true);
  }

  function contact({ world, pos, args = [], color = 0xffd79b }, launch = false) {
    const group = oriented(pos), sparks = puffs(group, count(launch ? 16 : 8), getTexture,
      { hot: true, color: args[0] ?? color });
    const life = launch ? .32 : .24;
    return new PowerEffect(world, group, life, T => {
      const t = T / life;
      for (let i = 0; i < sparks.n; i++) {
        const a = i * 2.399, r = t * (launch ? 4 : 1.8);
        sparks.set(i, Math.sin(a) * r, Math.sin(a * 1.7) * r, Math.cos(a) * r,
          .10, .35 + (launch ? .7 : .2), a, (1 - t) * .65);
      }
      sparks.flush();
    });
  }

  /** A shot leaves the barrel: a star of fire at its mouth and a tongue along the shot (dir), out in a tenth of a second,
   *  with a wisp of smoke after it. (It was a ball of light that swelled round the gun like a soap bubble.) */
  function muzzle({ world, pos, args = [] }) {
    const size = args[0] ?? .5, dir = args[1] || null, group = oriented(pos, dir), life = .3;
    const fire = puffs(group, 7, getTexture, { hot: true, color: 0xffc47a }), smoke = puffs(group, 2, getTexture, { color: 0x9a948a });
    const turn = rand(0, TAU);
    return new PowerEffect(world, group, life, T => {
      const t = clamp(T / .1), out = 1 - t * t;
      fire.set(0, 0, 0, size * .25, size * (1.5 + t), size * (1.5 + t), turn, out);
      for (let i = 1; i < fire.n; i++) {
        const a = turn + i * 2.399, k = i / fire.n, z = dir ? size * k * (1.6 + 2.6 * t) : 0, r = size * (dir ? .16 * k : .5 + t) , w = size * (1.15 - .75 * k) * (.7 + .5 * t);
        fire.set(i, Math.cos(a) * r, Math.sin(a) * r, z, w, w, a, out * (.95 - .4 * k));
      }
      for (let i = 0; i < smoke.n; i++) {
        const q = clamp((T - .03) / (life - .03)), s = size * (.8 + 2.2 * q);
        smoke.set(i, 0, q * size * .5, dir ? size * (.6 + i * .8 + q * 1.4) : i * size * .3, s, s, turn + i, T < .03 ? 0 : (1 - q) * .3, 6 + q * 30);
      }
      fire.flush(); smoke.flush();
    });
  }

  return {
    explosion, dustBurst, muzzleFlash: muzzle, weaponTracer: tracer, ballisticImpact, kaijuCharge: charge,
    beam, shockwave: pressure, soundRings: sound, breathCone: breath,
    tailSweep: o => slash(o), wingSlash: o => slash(o, true),
    wingFlap: o => slash({ ...o, args: [(o.args?.[0] || 1) * 1.2] }, true),
    afterburner, windStreaks: wind, atomicDome: o => pressure({ ...o, args: [0, o.args?.[0] || 130] }, true),
    atomicDevastation: devastation, beamImpact: o=>ballisticImpact({...o,energy:true}), missileSwarm: missiles,
    atomicDetonation: o => devastation({ ...o, scale: .42 }),
    hitPulse: contact, missileLaunchFlash: o => contact(o, true),
  };
}

const _stable = Float64Array.from({ length: 1024 }, (_, i) => (Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1 + 1) % 1);
/** A fixed random number in [a, b) for i (an effect's i-th particle always gets the same one). */
export function randStable(i, a, b) {
  // (asked for ~5,000 times a frame by the live effects: the first 1024 come from a table)
  const u = i < 1024 && i >= 0 && (i | 0) === i ? _stable[i] : (Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1 + 1) % 1;
  return a + u * (b - a);
}
