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
const _chunkGeo = () => _cg || (_cg = _shared(new THREE.DodecahedronGeometry(.13, 0)));
const _chunkMat = () => _cm || (_cm = _shared(new THREE.MeshStandardMaterial({ color: 0x59534b, roughness: 1 })));
const _missileGeo = () => _mg || (_mg = _shared(new THREE.ConeGeometry(.22, 1.6, 6)));
const _missileMat = () => _mm || (_mm = _shared(new THREE.MeshStandardMaterial({ color: 0x48535e, roughness: .55, metalness: .65 })));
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
export function puffs(group, n, getTexture, { sheet = 'smoke_plume_8x8', hot = false, color = 0xffffff, textureWeight = 1, additive = false } = {}) {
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
    tint(i, hex) { _pc.setHex(hex); t[i * 3] = _pc.r; t[i * 3 + 1] = _pc.g; t[i * 3 + 2] = _pc.b; },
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
uniform float width; varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
 vUv=uv; vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
 vec3 tv=normalize((modelViewMatrix*vec4(tangent,0.0)).xyz);
 vec3 eye=normalize(-mvPosition.xyz);
 vec3 across=cross(tv,eye); float d=length(across);
 across=d>.001?across/d:vec3(1,0,0);
 mvPosition.xyz+=across*side*width*.5;
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const TRAIL_FS = `
uniform vec3 color; uniform float time; uniform float opacity;
uniform float reveal; uniform float energy;
varying vec2 vUv;
#include <fog_pars_fragment>
${FX_NOISE}
void main() {
 float edge=pow(max(0.0,1.0-abs(vUv.y*2.0-1.0)),2.5);
 float n=fbm(vec2(vUv.x*37.0-time*22.0,vUv.y*4.0));
 float grit=smoothstep(.22,.65,n);
 float head=1.0-smoothstep(reveal-.025,reveal,vUv.x);
 float ends=smoothstep(0.0,.04,vUv.x)*(1.0-smoothstep(.94,1.0,vUv.x));
 float pulse=.7+.3*sin(vUv.x*65.0-time*38.0);
 vec3 rgb=mix(color,color+vec3(.65),pow(edge,5.0)*energy);
 gl_FragColor=vec4(rgb,edge*grit*head*ends*opacity*mix(1.0,pulse,energy));
 if(gl_FragColor.a<.003) discard;
 #include <fog_fragment>
}`;
// points: one polyline [[x,y,z], ...], or several ([[[x,y,z], ...], ...]) drawn as one mesh
export function trail(group, points, color, width, energy = 1) {
  const pos = [], tangents = [], uv = [], sides = [], idx = [];
  const strips = Array.isArray(points[0][0]) ? points : [points];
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
    u.color.value.setHex(color); u.width.value = width; u.time.value = 0; u.opacity.value = 1; u.reveal.value = 1.03; u.energy.value = energy;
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
    opacity: { value: 1 }, reveal: { value: 1.03 }, energy: { value: energy },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    blending: energy ? THREE.AdditiveBlending : THREE.NormalBlending });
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
    const group = oriented(origin, dir), life = .48;
    const traces = [];
    for (let j = 0; j < 3; j++) {
      const pts = Array.from({ length: 65 }, (_, i) => {
        const z = i / 64 * length, r = j ? .65 : 0, a = i * .55 + j * 2.8;
        return [Math.sin(a) * r, Math.cos(a) * r, z];
      });
      traces.push(trail(group, pts, j ? color : 0xc3eaff, j ? .62 : .30));
    }
    const sparks = puffs(group, count(24), getTexture, { hot: true, color });
    return new PowerEffect(world, group, life, T => {
      const fade = Math.min(1, T / .035) * clamp((life - T) / .18);
      for (const [j, tr] of traces.entries()) {
        tr.uniforms.time.value = T + j; tr.uniforms.opacity.value = fade * (j ? .55 : .9);
        tr.uniforms.reveal.value = clamp((T - .035) / .14) * 1.06;
      }
      for (let i = 0; i < sparks.n; i++) {
        const phase = (T * 2.3 + i * .618) % 1, a = i * 2.4;
        sparks.set(i, Math.cos(a) * (1 + phase * 2), Math.sin(a) * (1 + phase * 2), phase * length,
          .12, randStable(i, .6, 1.5), a, fade * .75);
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
    const radius = args[1] ?? 60, life = ultimate ? 1.4 : 1.05;
    const group = oriented(pos); group.position.y = .12;
    const dust = puffs(group, count(ultimate ? 70 : 36), getTexture, { sheet: 'dust_burst_8x8', color: 0xc5b69c });
    const grit = puffs(group, count(24), getTexture, { color: 0x514c42 });
    const phase = Array.from({ length: dust.n }, () => rand(0, TAU));
    return new PowerEffect(world, group, life, T => {
      const t = T / life, front = radius * (1 - Math.pow(1 - t, 2.6));
      for (let i = 0; i < dust.n; i++) {
        const a = phase[i], wobble = .86 + .14 * Math.sin(i * 7.3);
        const r = front * wobble;
        const size = Math.min(14, 1.2 + radius * .11) * (.45 + t);
        dust.set(i, Math.cos(a) * r, .7 + Math.sin(t * Math.PI) * (ultimate ? 4 : 1.7), Math.sin(a) * r,
          size * 1.5, size, a * .25, (1 - t) * .65 * Math.min(1, t * 12), t * 61);
      }
      for (let i = 0; i < grit.n; i++) {
        const a = i * 2.399, v = randStable(i, 6, Math.min(radius, 25));
        grit.set(i, Math.cos(a) * v * T, Math.max(.05, 5 * T - 8 * T * T), Math.sin(a) * v * T,
          .12, .2, a, (1 - t) * .75);
      }
      dust.flush(); grit.flush();
    });
  }

  function breath({ world, origin, dir, length = 28, life = .7 }) {
    const group = oriented(origin, dir);
    const vapor = puffs(group, count(24), getTexture, { sheet: '__vapor', color: 0xbbc6c8 });
    return new PowerEffect(world, group, life, T => {
      for (let i = 0; i < vapor.n; i++) {
        const birth = i / vapor.n * .28, age = Math.max(0, T - birth), a = i * 2.399;
        const z = age / life * length, spread = z * .12;
        vapor.set(i, Math.sin(a) * spread, Math.cos(a) * spread, z, 1 + age * 7, .6 + age * 4,
          a, T < birth ? 0 : clamp((life - T) / .3) * .14, 8 + age / life * 50);
      }
      vapor.flush();
    });
  }

  function sound({ world, pos, args = [] }) {
    const radius = args[2] ?? 80, life = args[3] ?? 1.4;
    const group = oriented(pos), vapor = puffs(group, count(36), getTexture, { sheet: '__vapor', color: 0xced4cf });
    return new PowerEffect(world, group, life, T => {
      for (let i = 0; i < vapor.n; i++) {
        const band = i % 3, a = i * 2.399, age = T - band * .13, p = clamp(age / (life - .26));
        const r = Math.max(.01, p * radius);
        vapor.set(i, Math.sin(a) * r, Math.sin(a * 3.1) * r * .15, Math.cos(a) * r,
          1 + r * .16, .5 + r * .045, a, age < 0 ? 0 : .36 * Math.sin(p * Math.PI), p * 62);
      }
      vapor.flush();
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
      traces.push(trail(group, pts, wing ? 0xbfcbd3 : 0xc4bba6, j ? .28 : .7, 0));
    }
    const dust = puffs(group, count(20), getTexture, { sheet: 'dust_burst_8x8', color: 0xb4a991 });
    return new PowerEffect(world, group, life, T => {
      const t = T / life;
      for (const tr of traces) {
        tr.uniforms.time.value = T; tr.uniforms.reveal.value = Math.min(1.05, t * 2);
        tr.uniforms.opacity.value = Math.sin(t * Math.PI) * .6;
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

  function devastation({ world, pos, scale = 1 }) {
    const group = oriented(pos); group.position.y = Math.max(.1, pos.y);
    group.scale.setScalar(scale);
    const smoke = puffs(group, count(isMobile ? 40 : 95), getTexture, { color: 0xa29c91 });
    const fire = puffs(group, count(55), getTexture, { hot: true, color: 0xff9b38 });
    const combustion = puffs(group, count(10), getTexture, { sheet: 'explosion_fireball_8x8', color: 0xffffff });
    const seeds = Array.from({ length: smoke.n }, (_, i) => ({ a: i * 2.399, r: rand(2, 14), delay: rand(0, .4), spin: rand(-.4, .4) }));
    return new PowerEffect(world, group, 4, T => {
      for (let i = 0; i < smoke.n; i++) {
        const s = seeds[i], age = Math.max(0, T - s.delay), t = age / 4;
        // Rising central column and outward-rolling crown, with irregular
        // silhouette and smoke occlusion rather than a luminous mushroom mesh.
        const crown = i % 3 !== 0, r = crown ? s.r + age * 6 : s.r * .35;
        const a = s.a + age * s.spin, sz = (crown ? 9 : 5) + age * (crown ? 6 : 3);
        const y = crown ? 4 + age * 14 + Math.sin(a + age) * 5 : 2 + i / smoke.n * age * 35;
        smoke.set(i, Math.cos(a) * r + age * 1.5, y, Math.sin(a) * r, sz, sz * .9, s.a + age * .08,
          T < s.delay ? 0 : Math.min(1, age * 3) * clamp((4 - T) / 1.4) * .78, Math.min(62, 6 + t * 53));
      }
      for (let i = 0; i < fire.n; i++) {
        const a = i * 2.399, age = T, speed = randStable(i, 10, 38);
        fire.set(i, Math.cos(a) * speed * age, Math.max(.2, 3 + randStable(i, 12, 40) * age - 14 * age * age), Math.sin(a) * speed * age,
          .3, 1.6, a, clamp(1 - T / 1.3), 0);
      }
      for (let i = 0; i < combustion.n; i++) {
        const delay = i * .023, age = Math.max(0, T - delay), a = i * 2.399, r = 2 + age * 8;
        const size = 7 + age * 23;
        combustion.set(i, Math.cos(a) * r, 3 + age * 12, Math.sin(a) * r, size, size, a,
          T < delay ? 0 : clamp(1 - age / .9) * .95, Math.min(63, age * 72));
      }
      smoke.flush(); fire.flush(); combustion.flush();
    });
  }

  function missiles({ world, origin, radius = 60, count: requested = 8 }) {
    const group = new THREE.Group(), n = Math.min(requested, isMobile ? 10 : 18);
    const smoke = puffs(group, n * 7, getTexture, { color: 0xb9b5ae });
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
          m.landed = true; world.spawnExplosion?.(m.target.clone(), .55);
        }
        jets.set(i, p.x, p.y, p.z, .5, 1.7, i, m.body.visible ? .8 : 0);
        for (let j = 0; j < 7; j++) {
          const sample = Math.min(age, m.flight) - j * .028, old = Math.max(0, age - m.flight) + j * .028;
          point(m, sample, p);
          smoke.set(i * 7 + j, p.x, p.y + old * 2, p.z, 1.5 + old * 5.5, 1.5 + old * 5.5, i * 1.7,
            age < 0 || sample < 0 ? 0 : clamp(1 - old / .65) * .4, 7 + old * 55);
        }
      }
      smoke.flush(); jets.flush();
    });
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

  return {
    explosion, dustBurst, weaponTracer: tracer, ballisticImpact, kaijuCharge: charge,
    beam, shockwave: pressure, soundRings: sound, breathCone: breath,
    tailSweep: o => slash(o), wingSlash: o => slash(o, true),
    wingFlap: o => slash({ ...o, args: [(o.args?.[0] || 1) * 1.2] }, true),
    afterburner, windStreaks: wind, atomicDome: o => pressure({ ...o, args: [0, o.args?.[0] || 130] }, true),
    atomicDevastation: devastation, beamImpact: o=>ballisticImpact({...o,energy:true}), missileSwarm: missiles,
    atomicDetonation: o => devastation({ ...o, scale: .45 }),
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
