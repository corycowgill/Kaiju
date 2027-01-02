// Water that stands in a crater, where a stomp has burst the main under the street (city.js breakMain): it comes up from the
// hole's floor, lies level, and after a while seeps away.
//
// A pool is a height and nothing else: the one mesh here lays a square at that height over every tile of broken ground the
// pool reaches, and each pixel asks the field (groundField.js) how deep the ground lies under it there. So the shore is the
// ground's own, a plate that sticks out stays dry, earth shows through where it is shallow, and there is no water where there is
// no hole. How high it stands is worked out from the clock alone (levelOf): a replay that sets the clock back lets it fall
// again. What it mirrors is the sky of the look (look.js), as the lake's does.
import * as THREE from 'three';
import { isMobile, Q_LOW } from './quality.js';
import { TILE, CELL, N, KIND, isBlocked, isHard } from './groundField.js';
import { U as GROUND, READ } from './groundView.js';
import { lookSunUp } from './look.js';

export const POOLS = !isMobile && !Q_LOW, LIVE = 3;   // (phones and LOW: the jet alone)
const KEPT = 8, CAP = 180;                            // pools remembered (a replay may go back to one that has dried up), and tiles drawn
const REACH = 17, TOP = -0.34;                        // u: how far a pool may spread from where it began; how high it may stand
const FILL = 13, STAYS = 62, SEEPS = 24;              // s
const LEVELS = [TOP, -0.5, -0.7, -0.9, -1.1, -1.35, -1.6, -1.9, -2.2], SHALLOW = 0.4;

/** How high a pool stands at time t; -Infinity: there is none (yet, or any more). */
export function levelOf(P, t) {
  if (!(t >= P.born) || t >= P.dry + SEEPS) return -Infinity;
  let s = P.steps[0]; for (const q of P.steps) if (q.t <= t) s = q;
  const k = Math.min(1, (t - s.t) / s.dur), y = s.from + (s.to - s.from) * (1 - (1 - k) * (1 - k)); // (the hole is narrow at the bottom: fast at first)
  const sink = Math.max(0, (t - P.dry) / SEEPS);
  return y + (s.low - y) * sink * sink * (3 - 2 * sink);
}
/** What of the ground round (x, z) fills when water comes up there: { to: how high it can stand, low: the floor, r, x, z: a circle
 *  round all of it }. Null: it would run out, or there is no hole to speak of. rest(x, z): how the ground lies; kind(x, z). */
export function basin(rest, kind, x, z) {
  const W = REACH * 2 + 1, H = new Float32Array(W * W), at = (i, j) => j * W + i, X = Math.round(x), Z = Math.round(z);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[at(i, j)] = isBlocked(kind(X + i - REACH, Z + j - REACH)) ? -99 : rest(X + i - REACH, Z + j - REACH);
  // (down to the lowest spot near)
  let i = REACH, j = REACH; if (H[at(i, j)] < -90) return null;
  for (let n = 0; n < 40; n++) { let a = i, b = j; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const u = i + p, v = j + q; if (u >= 0 && v >= 0 && u < W && v < W && H[at(u, v)] > -90 && H[at(u, v)] < H[at(a, b)]) { a = u; b = v; } } if (a === i && b === j) break; i = a; j = b; }
  const seen = new Int8Array(W * W), low0 = H[at(i, j)];
  for (let l = 0; l < LEVELS.length && LEVELS[l] > low0 + SHALLOW; l++) {
    const to = LEVELS[l], list = [at(i, j)]; seen.fill(0); seen[list[0]] = 1; let out = false, low = 0, x0 = W, x1 = 0, z0 = W, z1 = 0;
    for (let n = 0; n < list.length && !out; n++) {
      const o = list[n], u = o % W, v = (o - u) / W; low = Math.min(low, H[o]); x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v);
      if (!u || !v || u === W - 1 || v === W - 1) { out = true; break; }
      for (const w of [o - 1, o + 1, o - W, o + W]) { if (seen[w]) continue; if (H[w] < -90) { out = true; break; } if (H[w] < to) { seen[w] = 1; list.push(w); } }
    }
    if (out || list.length < 10) { if (out) continue; return null; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let r = 0; for (const o of list) r = Math.max(r, Math.hypot(o % W - cx, Math.floor(o / W) - cz));
    return { to, low, r: r + 1, x: X - REACH + cx, z: Z - REACH + cz };
  }
  return null;
}

// ------------------------------------------------------------------ the picture
const f = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aTile;  // its corner (x, z), its page, when the jet in it stopped
attribute vec4 aPool;  // how high the water stands, the circle round all of it (x, z, r)
attribute vec4 aJet;   // where the water comes up (x, z), when it began, how long
varying highp vec3 vP; varying vec2 vS; flat varying float vPage; flat varying vec4 vPool, vJet;
void main() {
  vS = position.xz + 1.0; vPage = aTile.z; vPool = aPool; vJet = aJet;
  vec3 transformed = vec3( aTile.x + position.x * ${f(CELL)}, aPool.x, aTile.y + position.z * ${f(CELL)} ); vP = transformed;
  vec4 mvPosition = viewMatrix * vec4( transformed, 1.0 ); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = (per) => /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float uIce, uSunUp;
varying highp vec3 vP; varying vec2 vS; flat varying float vPage; flat varying vec4 vPool, vJet;
${READ(per)}
float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float noise( vec2 p ) { vec2 i = floor( p ), a = fract( p ); a = a * a * ( 3.0 - 2.0 * a ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), a.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0 ) ), a.x ), a.y ); }
float gRun, gFine;  // how hard the jet still falls into it; 1 close by .. 0 where its small waves are no wider than a dot or two (they only flickered)
// how the surface stands at p: wind, the rings that go out from the jet, and a small one from every drop that comes down
float wave( vec2 p, float t ) {
  float a = noise( p * 2.3 + vec2( t * 0.6, t * 0.35 ) ), b = noise( p.yx * 5.1 - vec2( t * 0.9, - t * 0.7 ) );
  float h = ( 0.05 * noise( p * 0.9 + vec2( t * 0.4, t * 0.25 ) ) + 0.028 * ( 0.45 + 0.55 * gFine ) * ( 1.0 - abs( 2.0 * a - 1.0 ) ) + 0.011 * gFine * ( 1.0 - abs( 2.0 * b - 1.0 ) ) ) * ( 0.5 + 0.5 * gRun );
  if ( gRun > 0.01 ) {
    float d = distance( p, vJet.xy ); h += gRun * 0.055 * sin( d * 4.6 - t * 10.0 ) * exp( - d * 0.16 ) * smoothstep( 0.4, 1.6, d );
    vec2 c = floor( p / 1.3 );
    for ( int k = 0; k < 2; k++ ) { float q = float( k ), s = hash( c + 17.0 * q ), a = fract( t * ( 1.1 + 0.5 * s ) + s * 7.0 + q * 0.5 ), n = floor( t * ( 1.1 + 0.5 * s ) + s * 7.0 + q * 0.5 ); vec2 at = ( c + 0.3 + 0.4 * vec2( hash( c + n ), hash( c - n - 3.0 ) ) ) * 1.3; float e = ( distance( p, at ) - a * 0.42 ) / 0.09; h += gRun * 0.05 * ( 1.0 - a ) * exp( - e * e ); }
  }
  return h;
}
void main() {
  vec4 g = gSmooth( vPage, vS );
  // (past the circle that holds it, it thins out: another hole close by, with a ridge between, is none of its)
  float deep = vPool.x - g.x - 0.1 * noise( vP.xz * 1.7 ) - 0.06 * noise( vP.xz * 5.3 ) - 4.0 * smoothstep( 0.0, 2.5, distance( vP.xz, vPool.yz ) - vPool.w );
  if ( deep <= 0.0 || g.y < 0.5 ) discard;
  float t = mod( uNow, 600.0 ), run = uNow - vJet.z; gRun = smoothstep( 0.2, 1.2, run ) * smoothstep( vJet.w + 2.6, vJet.w - 0.6, run ) * ( 1.0 - uIce );
  vec3 V = normalize( cameraPosition - vP ); float far = length( cameraPosition - vP ), e = max( 0.05, far * 0.0016 ), still = ( 1.0 - 0.9 * uIce ) * smoothstep( 260.0, 60.0, far ); gFine = smoothstep( 62.0, 20.0, far );
  float h = wave( vP.xz, t ); vec2 slope = vec2( wave( vP.xz + vec2( e, 0.0 ), t ) - h, wave( vP.xz + vec2( 0.0, e ), t ) - h ) / e * still;
  vec3 Nr = normalize( vec3( - slope.x, 1.0, - slope.y ) ), R = reflect( - V, Nr ); R.y = abs( R.y ) + 0.01;
  #ifdef USE_FOG
    vec3 r = normalize( R ), over = lookSkyCol( r ), day = 0.35 * uLook[4].rgb + 0.65 * uLook[2].rgb, sun = uLook[18].rgb * uSunUp, to = uLook[0].xyz;
    // (and its clouds)
    vec2 deck = r.xz / ( r.y + 0.24 ) * 1.9 + t * 0.01; over = mix( over, 0.8 * uLook[21].rgb, 0.75 * smoothstep( 0.78 - 0.5 * uLook[19].w, 1.06 - 0.5 * uLook[19].w, 0.62 * noise( deck ) + 0.38 * noise( deck * 2.7 + 4.0 ) ) );
    over = mix( vec3( dot( over, vec3( 0.3, 0.59, 0.11 ) ) ), over, 0.72 );
    // (the houses round it stand in the lower part of the sky, here higher and there lower, their windows lit as the city's are at
    // this hour; and the kaiju before it: a pillar as wide and tall as he is. From afar, where no window of them can be told from the
    // next, the sky over them rather: all of their light in one tone was a disc of sand in a dark street)
    vec2 side = normalize( r.xz + 1e-5 ); float roof = 0.1 + 0.62 * pow( noise( side * 3.1 + 7.0 ), 1.6 ), front = smoothstep( roof + 0.03, roof - 0.03, r.y );
    vec3 rooms = uLook[9].rgb * ( uLook[9].w * min( 0.5, 0.04 + 0.9 * uLook[10].x ) * mix( 0.25, 0.3 + 1.5 * smoothstep( 0.45, 0.8, noise( vec2( noise( side * 19.0 ) * 23.0, r.y * 34.0 ) ) ), gFine ) );
    over = mix( over, over * mix( 0.75, 0.36, gFine ) + rooms, front );
    vec2 away = uLook[16].xy - vP.xz, way = normalize( R.xz + 1e-5 ); float along = dot( away, way ), by = length( away - way * along );
    if ( along > 0.0 ) over *= 1.0 - 0.75 * smoothstep( uLook[16].z, uLook[16].z * 0.6, by ) * smoothstep( uLook[16].w, uLook[16].w * 0.85, along * R.y / max( 0.02, length( R.xz ) ) );
  #else
    vec3 over = vec3( 0.5, 0.6, 0.75 ), day = vec3( 0.5 ), sun = vec3( 0.0 ), to = vec3( 0.0, 1.0, 0.0 );
  #endif
  vec2 sees = gSeen( vPage, vS ); float cosV = clamp( dot( V, Nr ), 0.0, 1.0 ), edge = smoothstep( 0.0, 0.16, deep );
  float mirror = edge * mix( 0.13, 0.9, pow( 1.0 - cosV, 2.2 ) ) * ( 1.0 - 0.45 * uIce );
  // (muddy: what lies deeper than a man stands is out of sight)
  float murk = 1.0 - exp( - deep * 1.9 ); vec3 body = mix( vec3( 0.12, 0.096, 0.066 ), vec3( 0.07, 0.075, 0.062 ), murk ) * day;
  // (white where the jet comes down, in rags that drift off)
  float d = distance( vP.xz, vJet.xy ), rag = 0.6 * noise( vP.xz * 2.1 + ( vP.xz - vJet.xy ) / ( d + 0.4 ) * - t * 0.9 ) + 0.4 * noise( vP.xz * 5.3 + t * 0.6 );
  float foam = gRun * smoothstep( 0.35, 0.75, rag + 0.55 * smoothstep( 4.6, 0.6, d ) - 0.32 * smoothstep( 3.5, 9.0, d ) - 0.12 ) * edge;
  vec3 frost = vec3( 0.0 ); if ( uIce > 0.0 ) { float c = noise( vP.xz * 0.6 ) * 0.6 + noise( vP.xz * 3.7 ) * 0.4; foam = max( foam, edge * ( 0.34 + 0.5 * smoothstep( 0.35, 0.75, c ) ) * uIce ); }
  float a = max( murk, foam * 0.85 ); vec3 col = mix( body, day * vec3( 0.8, 0.84, 0.86 ), foam * 0.85 );
  float s = max( dot( normalize( R ), to ), 0.0 ); vec3 glint = sun * ( pow( s, 420.0 ) * 7.0 + pow( s, 46.0 ) * 0.3 ) * sees.y * edge * ( 1.0 - foam );
  mirror *= 1.0 - foam * 0.8;
  float all = 1.0 - ( 1.0 - a ) * ( 1.0 - mirror );
  gl_FragColor = vec4( ( col * a * ( 1.0 - mirror ) + over * mirror * mix( 0.72, 1.0, sees.x ) + glint ) / max( all, 0.02 ), all );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const _own = { uIce: { value: 0 }, uSunUp: { value: 1 } };
let _mesh = null; // (kept from city to city)
function mesh(per) {
  if (_mesh) return _mesh;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, N, 0, 0, 0, 0, N, N, 0, N], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.userData.shared = true;
  for (const id of ['aTile', 'aPool', 'aJet']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(id, a); }
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ name: 'water in a crater', uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), uPage: GROUND.uPage, uNow: GROUND.uNow, ..._own }, vertexShader: VERT, fragmentShader: FRAG(per), transparent: true, depthWrite: false, fog: true });
  _mesh = new THREE.Mesh(g, m); _mesh.name = 'water in the craters'; _mesh.frustumCulled = false; _mesh.matrixAutoUpdate = false; _mesh.visible = false; _mesh.renderOrder = -0.6; // (over the prints and the scorch, under dust and spray)
  _mesh.userData.groundView = _mesh.userData.vfxPool = _mesh.userData.kcDerived = true;
  return _mesh;
}

export class GroundPools {
  constructor(scene, world, ground) {
    this.world = world; this.ground = ground; this.field = ground.field; this.mesh = POOLS ? mesh(Math.round(Math.sqrt(this.field.cap))) : null;
    if (this.mesh) { if (this.mesh.parent !== scene) scene.add(this.mesh); _own.uIce.value = world.winter ? 1 : 0; }
    this.clear();
  }
  clear() { this.list = []; this.newest = 0; if (this.mesh) { this.mesh.visible = false; this.mesh.geometry.instanceCount = 0; } }
  /** How many stand just now. */
  get live() { const t = this.world.time; let n = 0; for (const P of this.list) if (t >= P.born && t < P.dry + SEEPS) n++; return n; }
  _basin(x, z) { return basin((a, b) => this.field.restAt(a, b), (a, b) => this.ground.kindAt(a, b), x, z); }
  /** Water comes up at (x, z) for so many seconds. Null: none can stand there, or there are enough. */
  add(x, z, runs = 7) {
    if (!this.mesh || this.live >= LIVE) return null;
    const B = this._basin(x, z), t = this.world.time; if (!B) return null;
    const P = { x, z, born: t, runs, dry: t + FILL + STAYS, steps: [{ t, dur: FILL, from: B.low - 0.05, to: B.to, low: B.low - 0.05, r: B.r, x: B.x, z: B.z }], state: null };
    this.list.push(P); if (this.list.length > KEPT) this.list.shift();
    return P;
  }
  /** How deep the water stands at (x, z); 0: none. */
  depthAt(x, z) {
    if (!this.list.length) return 0;
    const t = this.world.time; let d = 0;
    for (const P of this.list) { const y = levelOf(P, t), s = this._step(P, t); if (y > -90 && Math.hypot(x - s.x, z - s.z) < s.r + 1) d = Math.max(d, y - this.ground.heightAt(x, z)); }
    return d;
  }
  _step(P, t) { let s = P.steps[0]; for (const q of P.steps) if (q.t <= t) s = q; return s; }
  /** The ground under it has changed: what fills now? (The water there is finds its new level in a few seconds.) */
  _again(P, t) {
    const s = this._step(P, t), q = this.ground.state(s.x, s.z, s.r + 2); if (q < 0 || q === P.state) return;
    const first = P.state === null; P.state = q; if (first) return;
    const B = this._basin(P.x, P.z), y = levelOf(P, t);
    if (!B) { if (P.dry > t) P.dry = t; return; } // (it runs out)
    if (Math.abs(B.to - s.to) < 0.02 && Math.abs(B.low - 0.05 - s.low) < 0.1 && Math.hypot(B.x - s.x, B.z - s.z) + Math.abs(B.r - s.r) < 1) return;
    P.steps.push({ t, dur: 5, from: Math.min(y, B.to), to: B.to, low: B.low - 0.05, r: B.r, x: B.x, z: B.z }); if (P.steps.length > 24) P.steps.splice(1, 1);
  }
  /** Just before a picture is drawn. */
  frame() {
    const M = this.mesh, t = this.world.time; if (!M) return;
    if (!this.list.length) { if (M.visible) M.visible = false; return; }
    const F = this.field, { aTile, aPool, aJet } = M.geometry.attributes; let n = 0;
    // (only while time goes on: in a replay the ground is as it was, and so is the water)
    const now = t >= this.newest; if (now) this.newest = t;
    for (const P of this.list) {
      if (now && t >= P.born && t < P.dry) this._again(P, t);
      const y = levelOf(P, t); if (y < -90) continue;
      const s = this._step(P, t), R = s.r + 2.5;
      for (let j = Math.floor((s.z - R) / TILE); j * TILE < s.z + R; j++) for (let i = Math.floor((s.x - R) / TILE); i * TILE < s.x + R; i++) {
        const p = F.page(i, j); if (p < 0 || n >= CAP || F.lo[p] >= y || (F.first && t < F.first[p])) continue;
        aTile.setXYZW(n, i * TILE, j * TILE, p, 0); aPool.setXYZW(n, y, s.x, s.z, s.r); aJet.setXYZW(n, P.x, P.z, P.born, P.runs); n++;
      }
    }
    M.geometry.instanceCount = n; M.visible = n > 0; _own.uSunUp.value = lookSunUp();
    if (n) for (const a of [aTile, aPool, aJet]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  /** Behind the loading screen: one square below everything, so that its shader is linked. Returns what takes it away again. */
  stage(x = 0, z = 0) {
    const M = this.mesh; if (!M) return () => {};
    const { aTile, aPool, aJet } = M.geometry.attributes; aTile.setXYZW(0, x, z, 0, 0); aPool.setXYZW(0, -9, x, z, 1); aJet.setXYZW(0, x, z, -99, 0); for (const a of [aTile, aPool, aJet]) a.needsUpdate = true;
    M.geometry.instanceCount = 1; M.visible = true; return () => this.clear();
  }
}

/** A street, or the pavement beside one: mains run there, not under a path in a park (asphalt as well, often: lawn on both sides of it). */
const _main = (ground, x, z, kind) => {
  let street = kind === KIND.ASPHALT, hard = 0;
  for (let k = 0; k < 16; k++) { const r = k < 8 ? 4 : 8, K = ground.kindAt(x + Math.cos(k * 0.7854) * r, z + Math.sin(k * 0.7854) * r); if (isHard(K)) hard++; if (K === KIND.ASPHALT) street = true; }
  return street && hard >= 8;
};
/** Where a main bursts round a stomp at (x, z): in the hole, beside the legs, where the camera (looking along (ax, az)) sees it.
 *  Null: no hole in a street there. feet: [{ x, z }], to keep clear of. */
export function burstAt(ground, x, z, ax, az, feet = []) {
  const F = ground.field; let best = null, most = -Infinity;
  for (let k = 0; k < 24; k++) for (let r = 3.5; r < 13; r += 1.5) {
    const a = k / 24 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), X = x + dx * r, Z = z + dz * r, kind = ground.kindAt(X, Z);
    if (kind !== KIND.ASPHALT && kind !== KIND.PAVING) continue;
    const h = F.restAt(X, Z); if (!(h < -0.45) || F.brokenAt(X, Z) < 0.5 || !_main(ground, X, Z, kind)) continue;
    let near = 9; for (const q of feet) near = Math.min(near, Math.hypot(q.x - X, q.z - Z)); if (near < 2.5) continue;
    const ahead = dx * ax + dz * az, side = Math.abs(dx * az - dz * ax), v = side * r * 0.3 + ahead * r * 0.07 + Math.min(near, 5) * 0.25 - h * 0.5;
    if (v > most) { most = v; best = [X, Z]; }
  }
  return best;
}
