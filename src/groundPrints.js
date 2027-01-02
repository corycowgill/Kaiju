// Footprints: what every step of a kaiju leaves on the ground.
//
// On a street (asphalt, paving, brick) the sole is pressed some 0.25 u into it. That is too shallow and there are too many to
// cut the street open for: each print is one flat card on it, and its shader works out for every pixel where the eye would
// have met a real hollow of the sole's own shape (kaijuFeet.js reads it off the model), lights that from where the sun stands,
// and darkens or lightens the street that is drawn there already. So a print is as bright as its street is: in the shade,
// under a lamp, by night and in the snow. A few small slabs lie tipped up ahead of the toes.
// On soft ground (grass, earth, sand, gravel) the ground itself gives way (groundDamage.js press), and the same card, drawn in
// that hollow, adds the toes and claws the ground's own half unit cells are too coarse for. A foot that has been on a lawn or in
// earth carries some of it along: its next five prints on a street are brown, each less than the last.
//
// All prints are two instanced draws and one shader; the slabs are one more.
import * as THREE from 'three';
import { isMobile, Q_HIGH } from './quality.js';
import { KIND, isHard, hash2 } from './groundField.js';
import { HOLE, outsideHoles } from './groundSurface.js';
import { toneOf, detailTexture } from './groundView.js';
import { lookSunDir, lookSunUp } from './look.js';
import { snowOn } from './levels/winterSnow.js';
import { heapTopAt } from './rubbleHeap.js';
import { feetOf, soleMask, solePicture, soleEdge, FAINT, SOLE_PX, SOLE_REACH } from './kaijuFeet.js';

export const PRINTS = isMobile ? 96 : 256;    // of each sort; the oldest goes
const FADE = isMobile ? 10 : 24;              // the last of them, fading out
const SLABS = isMobile ? 80 : 360, KINDS = 4; // slabs in all; kaiju whose soles are in the picture at once
const SEEN = isMobile ? 160 : 330;            // u: beyond this a print is lost in the distance
const MUD = [0, 0.1, 0.25, 0.45, 0.7, 1], MUDDY = 0.45; // by how many such prints are still to come; and the most of it, as a fraction on top of a print's kind (aHow.x)
const DEEP = [0.25, 0.25, 0.3, 0.28, 0.5, 0.6, 0.45, 0.35, 0.07]; // u, by KIND: how deep a sole goes in
const LAND = { stomp: 1.3, duel: 1, lone: 0.5 }; // u: how deep a stomp goes under each sole

const f = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
const U = { uSole: { value: null }, uDet: { value: null }, uNow: { value: 0 }, uSun: { value: new THREE.Vector4(0, 1, 0, 1) }, uFlat: { value: 0 }, uSnow: { value: 0 } };
// aAt: x, z, and the way the toes point (sin, cos); aSole: its place in the picture, half the picture's width (u), size, born;
// aHow: kind (a deck's: and a tenth of how high it lies), dice, depth (u), number
const VERT = /* glsl */`
attribute vec4 aAt; attribute vec4 aSole; attribute vec4 aHow;
uniform highp float uNow;
varying highp vec3 vAt;  // on the card, u of a full-sized kaiju: across, along; and how far off it is
varying highp vec3 vEye; // from there to the eye: across, along, up
flat varying vec4 vSole; flat varying vec4 vHow; flat varying vec2 vWay;
void main() {
  vSole = aSole; vHow = aHow; vWay = aAt.zw;
  float s = aAt.z, c = aAt.w;
  vec2 q = position.xz * aSole.y;
  vec3 P = vec3( aAt.x + ( q.x * c + q.y * s ) * aSole.z, aHow.x > 3.5 && aHow.x < 7.5 ? 0.26 * aSole.z : 0.1 + max( 0.0, aHow.x - 8.0 ) * 10.0, aAt.y + ( q.y * c - q.x * s ) * aSole.z ), E = ( cameraPosition - P ) / aSole.z;
  vAt = vec3( q, length( cameraPosition - P ) ); vEye = vec3( E.x * c - E.z * s, E.x * s + E.z * c, E.y );
  gl_Position = uNow < aSole.w || vAt.z > ${f(SEEN + 30)} ? vec4( 0.0, 0.0, -9.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( P, 1.0 );
}`;
const STEPS = isMobile ? 5 : 10;
const FRAG = /* glsl */`
varying highp vec3 vAt; varying highp vec3 vEye;
flat varying vec4 vSole; flat varying vec4 vHow; flat varying vec2 vWay;
uniform sampler2D uSole; uniform sampler2D uDet; uniform vec4 uSun; uniform highp float uLast; uniform float uFlat; uniform float uSnow;
float gLod, gDLod;
vec4 pic( vec2 p, float lod ) {
  vec2 a = clamp( p / vSole.y * 0.5 + 0.5, 0.004, 0.996 );
  return textureLod( uSole, ( vec2( mod( vSole.x, 4.0 ), floor( vSole.x / 4.0 ) ) + a ) / vec2( 4.0, ${f(KINDS / 2)} ), lod );
}
float away( vec4 t ) { return ( t.g - 0.5 ) * ${f(SOLE_REACH * 2)}; }
vec4 grain( vec2 p ) { return textureLod( uDet, p * 0.46 + vHow.y * 7.0, gDLod + 1.13 ); } // (small stones)
vec4 plates( vec2 p ) { return textureLod( uDet, p.yx * 0.15 + vHow.y * 3.0, max( 0.0, gDLod - 0.49 ) ); } // (b: the cracks between pieces of street an ell across, a: drifts)
// where the street is ground up under the sole: along its edge, and in drifts; elsewhere it lies in pressed down pieces
float crushed( float d, vec4 c ) { return clamp( smoothstep( -0.6, 0.0, d + ( c.a - 0.5 ) * 0.9 ) + smoothstep( 0.5, 0.64, c.a ), 0.0, 1.0 ); }
// Hard ground: the floor of the print, its broken lip, the street sagging toward it, the cracks. u
float hard( vec2 p ) {
  vec4 t = pic( p, gLod ), g = grain( p ), c = plates( p );
  float d = away( t ), D = vHow.z, crack = vHow.y > 0.5 ? t.b : t.a, mill = crushed( d, c );
  float in1 = smoothstep( 0.08, 0.72, t.r + ( ( g.r - 0.4 ) * 0.22 + ( c.a - 0.5 ) * 0.5 ) * smoothstep( 0.3, 0.0, d ) ), lip = smoothstep( -0.05, 0.1, d ) * smoothstep( 0.62, 0.14, d ) * smoothstep( 0.4, 0.6, c.a );
  return - D * in1 * ( 0.55 + 0.45 * t.r - mix( - 0.3 * c.b + 0.1 * ( c.r - 0.4 ), 0.26 * ( g.r - 0.3 ), mill ) ) + D * 0.26 * lip * ( 1.0 - in1 ) - D * 0.22 * smoothstep( 1.1, 0.0, d ) * ( 1.0 - in1 ) - D * 0.3 * crack * ( 1.0 - in1 ) * step( 0.2, D );
}
// Soft ground is pressed in already, as far as its own cells go: here only what they leave out
float soft( vec2 p ) {
  float far = pic( p, gLod + ${isMobile ? '2.0' : '3.0'} ).r, here = pic( p, gLod ).r; vec4 g = grain( p );
  return - vHow.z * max( - 0.12, here - far ) * 1.1 + 0.16 * ( g.a - 0.5 ) * smoothstep( 0.05, 0.5, here ); // (and lumps in it)
}
void main() {
  bool isSoft = vHow.x > 3.5 && vHow.x < 7.5;
  vec2 p = vAt.xy, dx = dFdx( p ), dy = dFdy( p );
  float a1 = length( dx ), a2 = length( dy ), w = ${f(SOLE_PX / 2)} / vSole.y; gLod = max( 0.0, 0.5 * ( log2( max( a1, a2 ) * w + 1e-4 ) + log2( min( a1, a2 ) * w + 1e-4 ) ) - 0.3 );
  gDLod = max( 0.0, log2( max( a1, a2 ) * 0.21 * ${isMobile ? '256.0' : '512.0'} + 1e-4 ) - 0.7 );
  vec3 E = normalize( vEye ); E.z = max( E.z, 0.12 );
  float D = vHow.z, H, sunUp = uSun.w;
  // where the eye meets it
  if ( isSoft ) {
    // (from the card down to the floor of the hollow)
    float fall = 0.26;
    for ( int i = 0; i < 3; i ++ ) { vec2 q = vAt.xy - E.xy / E.z * fall; fall = mix( fall, 0.26 + D * pic( q, gLod + 1.0 ).r, 0.8 ); }
    p -= E.xy / E.z * fall; H = soft( p );
  } else {
    float top = D * 0.36, low = - D * 1.15, y = top, was = 0.0, ys = ( top - low ) / ${f(STEPS)};
    vec2 q = p + E.xy / E.z * top, step1 = E.xy / E.z * ys; float h = hard( q ), gap = y - h;
    for ( int i = 0; i < ${STEPS}; i ++ ) {
      if ( gap <= 0.0 ) break;
      was = gap; q -= step1; y -= ys; h = hard( q ); gap = y - h;
    }
    float back = gap < 0.0 && was > 0.0 ? gap / ( gap - was ) : 0.0; // (between the last two)
    p = q + step1 * back; H = hard( p );
  }
  vec4 t = pic( p, gLod ), g = grain( p ), c = plates( p );
  float d = away( t ), inside = smoothstep( 0.06, -0.06, d ), crack = ( vHow.y > 0.5 ? t.b : t.a ) * ( 1.0 - inside );
  // its slope, a little wider the further off it is seen from
  float e = 0.07 + 0.6 * max( a1, a2 );
  float hx = isSoft ? soft( p + vec2( e, 0.0 ) ) : hard( p + vec2( e, 0.0 ) ), hy = isSoft ? soft( p + vec2( 0.0, e ) ) : hard( p + vec2( 0.0, e ) );
  vec3 N = normalize( vec3( H - hx, H - hy, e ) );
  // the sun in the print's own axes, and whether the edge keeps it off
  vec3 L = normalize( vec3( uSun.x * vWay.y - uSun.z * vWay.x, uSun.x * vWay.x + uSun.z * vWay.y, max( uSun.y, 0.3 ) ) );
  float lit = 1.0;
  if ( ! isSoft ) for ( int i = 1; i <= ${isMobile ? 2 : 4}; i ++ ) { float s = float( i ) * ${isMobile ? '0.5' : '0.25'} * D * 1.3; lit = min( lit, 1.0 - ( hard( p + L.xy / L.z * s ) - H - s ) / ( 0.25 * D + 0.02 ) ); }
  lit = clamp( lit, 0.0, 1.0 );
  float share = mix( 0.34, 0.66, sunUp ), sun = clamp( dot( N, L ) / L.z, 0.0, 1.7 ) * lit;
  // how much of the sky it sees
  float sky = 1.0;
  if ( ! isSoft ) { float r = 0.3; sky = ( hard( p + vec2( r, r ) ) + hard( p - vec2( r, r ) ) + hard( p + vec2( r, - r ) ) + hard( p + vec2( - r, r ) ) ) * 0.25 - H; sky = 1.0 / ( 1.0 + max( 0.0, sky ) * 5.5 ); }
  float shade = mix( 1.0, sun, share ) * mix( sky, 1.0, 0.15 ) * ( 0.82 + 0.18 * N.z );
  // what the ground is there: crushed in the print (dark joints, paler stone and its dust), dust round it, cracks
  float seen = smoothstep( ${f(SEEN)}, ${f(SEEN * 0.55)}, vAt.z ), age = smoothstep( ${f(PRINTS)}, ${f(PRINTS - FADE)}, uLast - vHow.w );
  vec3 F;
  if ( isSoft ) {
    float low = smoothstep( 0.1, 0.8, t.r );
    F = vec3( mix( 1.0, shade, 0.85 ) ) * mix( 1.0, 0.72 + 0.5 * g.a + 0.16 * ( g.r - 0.4 ), low * 0.9 ) * mix( vec3( 1.0 ), vec3( 0.76, 0.72, 0.66 ) * ( 0.8 + 0.4 * c.a ), low * ( vHow.x > 5.5 ? 0.45 : 0.8 ) );
    F *= 1.0 - 0.45 * clamp( ( t.r - pic( p, gLod + ${isMobile ? '2.0' : '3.0'} ).r ) * 1.6, 0.0, 1.0 );
  } else {
    bool deck = vHow.x > 7.5; float pale = vHow.x < 1.5 ? 1.0 : 0.0; // (asphalt is darker than the stone it is made of, paving paler)
    float mill = crushed( d, c );
    vec3 stones = mix( vec3( 0.72, 0.68, 0.62 ), vec3( 1.9, 1.78, 1.56 ), pale ) * ( 0.42 + 1.05 * g.r + 0.3 * ( g.g - 0.5 ) ), lain = mix( vec3( 0.82, 0.8, 0.77 ), vec3( 1.22, 1.17, 1.08 ), pale ) * ( 0.86 + 0.28 * g.g ) * ( 1.0 - 0.62 * c.b );
    vec3 bed = mix( lain, stones, mill );
    float halo = smoothstep( 2.0, 0.1, d ) * ( 1.0 - inside ) * smoothstep( 0.35, 0.7, c.a + 0.2 * ( g.g - 0.5 ) );
    F = mix( vec3( 1.0 ) * ( 1.0 + halo * mix( 0.05, 0.6, pale ) ) * ( 1.0 - 0.66 * crack ), deck ? vec3( 0.74, 0.72, 0.7 ) * ( 0.8 + 0.4 * g.g ) : bed, inside ) * shade;
    // (the joint along the edge)
    F *= 1.0 - 0.3 * smoothstep( 0.1, 0.0, abs( d + 0.03 ) ) * smoothstep( 4.0, 1.0, gLod );
    // (earth that came along under the sole: pressed flat in patches, and squeezed out round its edge in crumbs)
    float mud = deck ? 0.0 : ( vHow.x - floor( vHow.x + 0.02 ) ) / ${MUDDY};
    if ( mud > 0.02 ) {
      float lump = 0.55 * c.a + 0.45 * g.a, on = inside * smoothstep( 0.72 - 0.5 * mud, 0.9 - 0.5 * mud, lump + 0.2 * t.r ) + ( 1.0 - inside ) * smoothstep( 1.5, 0.0, d ) * smoothstep( 0.78 - 0.2 * mud, 0.84 - 0.2 * mud, 0.5 * g.a + 0.5 * g.r + 0.14 - 0.1 * d );
      F = mix( F, mix( vec3( 0.52, 0.4, 0.29 ), vec3( 1.5, 1.1, 0.72 ), pale ) * ( 0.5 + 0.75 * g.a + 0.25 * g.g ) * mix( shade, 1.0, 0.3 ), clamp( on, 0.0, 1.0 ) * 0.92 );
    }
  }
  if ( ! isSoft ) F *= mix( 1.0, 0.5, uSnow * inside );
  F = mix( vec3( 1.0 ), clamp( F, 0.05, 1.9 ), seen * age * smoothstep( 1.0, 0.94, max( abs( vAt.x ), abs( vAt.y ) ) / vSole.y ) );
  if ( uFlat > 0.5 ) F = pow( F, vec3( 0.4545 ) ); // (straight onto the screen: what is there is in the screen's own scale)
  // what is there, times F (the blending adds the two halves: F may be more than one)
  float a = min( F.r, min( F.g, F.b ) ) * 0.5;
  gl_FragColor = vec4( F - a, a );
}`;

function markMaterial(soft) {
  const m = new THREE.ShaderMaterial({ name: soft ? 'footprints in the earth' : 'footprints', uniforms: { ...U, uLast: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstColorFactor; m.blendDst = THREE.SrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
  outsideHoles(m); m.stencilRef = HOLE;
  if (soft) m.stencilFunc = THREE.EqualStencilFunc; // (only in the hollow)
  return m;
}
/** The outlines slabs break in, each about one unit across. (Turned over, each is another one.) */
const BROKEN = [[[-0.46, -0.3], [0.1, -0.5], [0.52, -0.12], [0.3, 0.44], [-0.34, 0.38]], [[-0.5, -0.16], [-0.1, -0.36], [0.56, -0.3], [0.42, 0.1], [0.46, 0.3], [-0.28, 0.34]], [[-0.34, -0.5], [0.5, -0.2], [0.12, 0.5], [-0.3, 0.16]]].slice(0, isMobile ? 1 : 3); // (a draw each)
/** A broken slab: a top, its edges, an underside for those that were turned over; its middle in the ground. */
function slabGeometry(P) {
  const pos = [], nor = [], n = P.length, k = 0.93;
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0], l = Math.hypot(x, y, z);
    for (const q of [a, b, c]) { pos.push(...q); nor.push(x / l, y / l, z / l); }
  };
  const top = (i) => [P[i % n][0] * k, 0.5, P[i % n][1] * k], low = (i) => [P[i % n][0], -0.5, P[i % n][1]];
  for (let i = 0; i < n; i++) { if (i > 0 && i < n - 1) { tri(top(0), top(i + 1), top(i)); tri(low(0), low(i), low(i + 1)); } tri(top(i), top(i + 1), low(i + 1)); tri(top(i), low(i + 1), low(i)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

// ------------------------------------------------------------------ the pools, kept from city to city
const ATTRS = ['aAt', 'aSole', 'aHow'];
const _own = (o, name) => { o.name = name; o.frustumCulled = false; o.matrixAutoUpdate = false; o.userData.vfxPool = o.userData.kcDerived = o.userData.groundView = true; return o; }; // (groundView: no part of the city's ground; see groundSurface.js, kaijuCam.js)
class Cards {
  constructor(soft) {
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
    for (const id of ATTRS) { const a = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(id, a); }
    g.instanceCount = 0; g.userData.shared = true;
    const m = markMaterial(soft), o = this.mesh = _own(new THREE.Mesh(g, m), m.name);
    o.renderOrder = -0.75; o.castShadow = o.receiveShadow = false; // (over the dust of a collapse, under the cracks, the scorch and the effects' cards)
    this.clear();
  }
  clear() { this.next = this.n = this.serial = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
  put(slot, half, x, z, yaw, k, t, kind, die, deep) {
    const i = this.next, { aAt, aSole, aHow } = this.geo.attributes;
    this.next = (i + 1) % PRINTS; this.n = Math.min(PRINTS, this.n + 1);
    aAt.setXYZW(i, x, z, Math.sin(yaw), Math.cos(yaw)); aSole.setXYZW(i, slot, half, k, t); aHow.setXYZW(i, kind, die, deep, ++this.serial);
    this.mesh.material.uniforms.uLast.value = this.serial;
    this._send(i); this.geo.instanceCount = this.n; this.mesh.visible = true;
  }
  hide(i) { this.geo.attributes.aSole.setW(i, 1e9); this._send(i); }
  _send(i) { for (const id of ATTRS) { const a = this.geo.attributes[id]; a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } }
  /** Those whose middle lies within r of (x, z) go. */
  wipe(x, z, r) { const A = this.geo.attributes.aAt.array, S = this.geo.attributes.aSole.array; for (let i = 0; i < this.n; i++) if (S[i * 4 + 3] < 1e8 && Math.hypot(A[i * 4] - x, A[i * 4 + 1] - z) < r) this.hide(i); }
}
let _pool = null;
const _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _o = {}, _none = new THREE.Matrix4().makeScale(0, 0, 0);
const AROUND = [[0, 0], [0, 0.36], [0, -0.36], [0.32, 0.2], [-0.32, 0.2], [0.45, -0.15], [-0.45, -0.15]]; // (a sole's middle, its toes, its heel, its sides)
const TIPS = [[0, 0.5], [0.36, 0.46], [-0.36, 0.46], [0.5, 0.2], [-0.5, 0.2], [0.5, -0.25], [-0.5, -0.25], [0, -0.5]], PAST = 0.4; // (and as far as it goes, with PAST u for its cracks: asked for water only)
function pools() {
  if (_pool) return _pool;
  const w = SOLE_PX * 4, h = SOLE_PX * KINDS / 2, tex = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h, THREE.RGBAFormat);
  for (let i = 1; i < tex.image.data.length; i += 4) tex.image.data[i] = 255;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
  U.uSole.value = tex; U.uDet.value = detailTexture();
  // (the plain lit material every box of rubble is drawn with: no shader of its own)
  const each = Math.ceil(SLABS / BROKEN.length), stone = new THREE.MeshStandardMaterial({ roughness: 1 }), slabs = BROKEN.map((P) => {
    const o = _own(new THREE.InstancedMesh(slabGeometry(P), stone, each), 'slabs at the footprints');
    o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(each * 3).fill(1), 3);
    o.geometry.userData.shared = true; o.count = 0; o.castShadow = Q_HIGH && !isMobile; o.receiveShadow = true;
    return o;
  });
  return _pool = { tex, kinds: [], hard: new Cards(false), soft: new Cards(true), slabs, at: new Float32Array(SLABS * 4), M: Array.from({ length: SLABS }, () => new THREE.Matrix4()), next: 0, laid: 0 }; // (laid: so many of them are in use)
}

export class GroundPrints {
  constructor(scene, world) {
    this.world = world; this.pool = pools();
    for (const o of [this.pool.hard.mesh, this.pool.soft.mesh, ...this.pool.slabs]) if (o.parent !== scene) scene.add(o);
    this.clear();
  }
  /** A street no one has walked on. */
  clear() {
    const P = this.pool;
    P.hard.clear(); P.soft.clear(); P.next = P.laid = 0; for (const S of P.slabs) { S.count = 0; S.visible = false; } P.at.fill(0);
    this.struck = -1; this.time = null; this.die = 1; this.newest = -1; this.hidden = false;
  }
  /** Where the soles of this kaiju are in the picture (the left one's place; the right one is the next). */
  _place(soles) {
    const P = this.pool, key = soles[0].key, N = SOLE_PX;
    let k = P.kinds.findIndex((q) => q.key === key);
    if (k >= 0) { P.kinds[k].used = this.world.time; return k * 2; }
    if (P.kinds.length < KINDS) k = P.kinds.push(null) - 1;
    else {
      k = 0; for (let i = 1; i < KINDS; i++) if (P.kinds[i].used < P.kinds[k].used) k = i;
      for (const C of [P.hard, P.soft]) for (let i = 0; i < C.n; i++) if (C.geo.attributes.aSole.getX(i) >> 1 === k) C.hide(i);
    }
    P.kinds[k] = { key, used: this.world.time };
    for (let s = 0; s < 2; s++) {
      const d = solePicture(soles[s]), c = (k * 2 + s) % 4, r = (k * 2 + s) >> 2;
      for (let j = 0; j < N; j++) P.tex.image.data.set(d.subarray(j * N * 4, (j + 1) * N * 4), ((r * N + j) * N * 4 + c * N) * 4);
    }
    P.tex.needsUpdate = true;
    return k * 2;
  }
  /** Behind the loading screen: the soles of those who will walk here, clean (the same kaiju may have come off a lawn in the run before). */
  ready(...glbs) { for (const g of glbs) { const F = feetOf(g); if (F) { this._place(F.soles); for (const f of F.foot) f.mud = 0; } } }
  /** For the warm frame: one of each. Returns how to take them off. */
  stage(x = 0, z = 0) {
    const P = this.pool;
    P.hard.put(0, 4, x, z, 0, 1, -1, 1, 0, 0.25); P.soft.put(0, 4, x, z, 0, 1, -1, 4, 0, 0.25);
    for (const S of P.slabs) { S.count = 1; S.visible = true; S.setMatrixAt(0, _M.makeTranslation(x, 0, z)); S.instanceMatrix.needsUpdate = true; }
    return () => this.clear();
  }

  // ---------------------------------------------------------------- the steps
  /** Once a frame, when everything has moved. bodies: each { glb, free: it goes on its own feet (not climbing, held or lying),
   *  air: it is off the ground, still: not free, but it stays as deep in the ground as it stands, fast: it runs, step(at, kind, feet): told of each footfall (kind null: no print there),
   *  drop(feet, from): it has come down on both feet from that high, sets: its root is put at the height it stands at here,
   *  fells: what stands under its soles goes down }. */
  step(bodies) {
    const W = this.world, dt = this.time === null ? 0 : W.time - this.time;
    this.time = W.time;
    const on = dt > 0 && dt < 0.3;
    for (const b of bodies) {
      const F = feetOf(b.glb);
      if (!F) continue;
      if (!on) { if (dt) F.seen = false; else { F.read(0); F.plant(0, true, F.at); } continue; } // (the fight stands still for a moment: the legs as they stood)
      if (b.free) F.step(dt, (s) => this._lands(F, s, b), b.drop ? (from) => b.drop(F, from) : null);
      else { F.read(dt); F.hush(); }
      F.at = F.y; if (!b.still || b.air) F.stand(W.ground, dt, !b.free || b.air);
      if (b.sets) { const p = F.root.position; if (Math.abs(p.y - (F.set || 0)) < 0.02) p.y = F.set = F.at = F.y; else F.set = 0; }
      F.plant(dt, b.free && !b.air, F.at); // (last: prints and heights are read off the clip's own feet)
    }
  }
  /** How far the ground has given way under a kaiju's feet (u, minus: down). */
  sunk(glb) { const F = glb && feetOf(glb); return F ? F.y : 0; }
  /** What a sole comes down on: its KIND, or null: no print there. */
  _under(x, z) {
    const W = this.world, G = W.ground, kind = G.kindAt(x, z), A = W.arena;
    if (kind > KIND.DECK || this._wet(x, z)) return null;
    if (A && Math.abs(x - A.cx) < (A.matHalf || A.half) + 1 && Math.abs(z - A.cz) < (A.matHalf || A.half) + 1) return null; // (the ring's mat)
    if (heapTopAt(x, z) > 0.25) return null;
    if (kind === KIND.DECK) return kind;
    const h = G.heightAt(x, z), b = G.field.brokenAt(x, z);
    if (isHard(kind)) return b > 0 && (h < -0.3 || b > 1.25) ? null : kind;
    return h < -0.3 && this._crater(x, z) ? null : kind;
  }
  /** What a step sounds like there (audio.js footstep). kind: as told with it (null: no print). A foot whose middle stands in a hole or
   *  on a heap treads on rubble, though its toes reach a whole slab. */
  sound(at, kind) {
    const G = this.world.ground, loose = heapTopAt(at.x, at.z) > 0.25 || !!(G && G.field && G.field.brokenAt(at.x, at.z) > 0);
    if (kind === null || loose && isHard(kind) && this._under(at.x, at.z) === null) return loose ? 'gravel' : '';
    return isHard(kind) ? 'hard' : kind === KIND.DECK ? 'deck' : kind === KIND.SAND ? 'sand' : kind === KIND.GRAVEL ? 'gravel' : snowOn() ? 'snow' : 'soft';
  }
  _wet(x, z) { const W = this.world, K = W.ground.kindAt(x, z); return K === KIND.WATER || (K !== KIND.DECK && !!(W.isWater && W.isWater(x, z))); } // (a pier has water under it)
  /** Has something worse than a foot been there? */
  _crater(x, z) { const F = this.world.ground.field, p = F.page(Math.floor(x / 8), Math.floor(z / 8)); return p >= 0 && F.worth[p] > 0.01; }
  _lands(F, s, b) {
    const W = this.world, G = W.ground, P = this.pool, k = F.k, o = F.soleOf(s, _o), sole = F.soles[s];
    let kind = null;
    if (b.fells) this._treads(o, sole, k);
    if (G) {
      const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), x = o.x, z = o.z;
      let hard = 0, soft = 0, wet = 0, kH = -1, kS = -1;
      for (const [u, v] of AROUND) {
        const px = x + u * o.W * cs + v * o.L * sn, pz = z + v * o.L * cs - u * o.W * sn, K = this._under(px, pz);
        if (K === null) { if (this._wet(px, pz)) wet++; continue; }
        if (kind === null) kind = K;
        if (K <= 3 || K === KIND.DECK) { hard++; if (kH < 0) kH = K; } else { soft++; if (kS < 0) kS = K; }
      }
      if (wet) F.foot[s].mud = 0; // (washed off, also where the water is too deep for a print)
      if (hard + soft > 2) {
        if (hard) for (const [u, v] of TIPS) { const a = u * (o.W + PAST * 2 * k), c = v * (o.L + PAST * 2 * k); if (this._wet(x + a * cs + c * sn, z + c * cs - a * sn)) wet++; }
        const t = W.time, slot = this._place(F.soles) + s, n = this.die++, die = hash2(n, 3, 71), yaw = o.yaw + (die - 0.5) * 0.1;
        const deep = (K) => DEEP[K] * (b.fast ? 1.25 : 1) * (0.9 + 0.2 * hash2(n, 5, 72));
        // (one that is trodden on is gone)
        P.hard.wipe(x, z, o.L * 0.42); P.soft.wipe(x, z, o.L * 0.42);
        this.newest = t;
        if (soft && k > 0.5) { const d = deep(kS) * k; G.press({ x, z, yaw, L: o.L, W: o.W, depth: d / FAINT, lip: d * 0.42, mask: soleMask(sole), push: 1.7 }); P.soft.put(slot, sole.half, x, z, yaw, k, t, kS, die, d / k); }
        else if (soft) P.hard.put(slot, sole.half, x, z, yaw, k, t, 2, die, 0.24); // (a small kaiju's foot: too small for the ground's cells)
        const f = F.foot[s]; if (wet || W.winter || k < 0.5) f.mud = 0; else if (kS === KIND.GRASS || kS === KIND.SOIL) f.mud = MUD.length - 1;
        // (a mark is a picture laid flat: with water beside the foot it would lie on that too)
        if (hard && !wet) { P.hard.put(slot, sole.half, x, z, yaw, k, t, kH === KIND.DECK ? kH + (G.surface?.deckTop?.(x, z) || 0) / 10 : kH + MUDDY * MUD[f.mud], die, deep(kH)); if (f.mud) f.mud--; if (kH <= 3 && k > 0.5) this._slabs(sole, x, z, yaw, kH, t, k, n); }
      }
    }
    b.step?.(o, kind, F);
  }
  /** The trees, lamps and parked cars a sole comes down on. The circle round the body (game.js damageInRadius) does not reach as far
   *  as the feet do: a car stood whole in the print of a foot. No points and no damage, as with all that only falls. */
  _treads(o, sole, k) {
    // (circles as wide as the sole, along the longer way of it, and one at each of the toes, that spread past them; EDGE: a car whose
    // middle lies so far off is under it too)
    const W = this.world, EDGE = 0.4, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), r = Math.min(o.L, o.W) / 2, far = Math.abs(o.L - o.W) / 2, a = o.yaw + (o.L < o.W ? Math.PI / 2 : 0), n = far < r * 0.25 ? 1 : far < r ? 2 : 3;
    for (let i = 0; i < n; i++) { const t = n < 2 ? 0 : (i / (n - 1) * 2 - 1) * far; W.fellProps?.(o.x + Math.sin(a) * t, o.z + Math.cos(a) * t, r + EDGE); }
    for (const q of [-0.62, 0, 0.62]) { const c = Math.sin(q), d = Math.cos(q), e = (soleEdge(sole, c, d) - 0.5) * k; W.fellProps?.(o.x + (c * cs + d * sn) * e, o.z + (d * cs - c * sn) * e, 0.6 * k + EDGE); }
  }
  /** Small slabs, tipped up by the toes. */
  _slabs(sole, x, z, yaw, kind, t, k, n0) {
    const P = this.pool, G = this.world.ground, n = 2 + Math.floor(hash2(n0, 1, 73) * (isMobile ? 2 : 3.6)), sn = Math.sin(yaw), cs = Math.cos(yaw);
    for (let q = 0; q < n; q++) {
      const h = (s) => hash2(n0 * 31 + q, 2, 74 + s), a = ((q + 0.2 + 0.6 * h(0)) / n - 0.5) * 1.9, c = Math.sin(a), d = Math.cos(a), size = 0.55 + 0.6 * h(1), r = soleEdge(sole, c, d) + 0.12 + size * 0.4;
      const wx = x + (c * r * cs + d * r * sn) * k, wz = z + (d * r * cs - c * r * sn) * k;
      if (!isHard(G.kindAt(wx, wz)) || G.field.brokenAt(wx, wz)) continue;
      const i = P.next; P.next = (i + 1) % SLABS;
      // (its near edge up, leaning away from the foot; here and there the far one, where it was pushed along)
      const tilt = (h(2) < 0.7 ? 1 : -0.8) * (0.28 + 0.34 * h(3)), T = toneOf(kind), g = 0.8 + 0.35 * h(6);
      _q.setFromEuler(_e.set(tilt, yaw + a, (h(4) - 0.5) * 0.35 + (h(7) < 0.5 ? Math.PI : 0), 'YXZ')); _p.set(wx, (Math.sin(Math.abs(tilt)) * size * 0.3 + 0.05) * k, wz); _s.set(size * (0.8 + 0.7 * h(5)) * k, 0.16 * k, size * k);
      P.M[i].compose(_p, _q, _s); P.at[i * 4] = wx; P.at[i * 4 + 1] = wz; P.at[i * 4 + 2] = t; P.at[i * 4 + 3] = 1;
      this._slab(i, P.M[i]);
      const S = P.slabs[i % P.slabs.length], j = Math.floor(i / P.slabs.length);
      S.setColorAt(j, _c.setRGB(T.x * g + 0.012, T.y * g + 0.011, T.z * g + 0.009)); S.instanceColor.addUpdateRange(j * 3, 3); S.instanceColor.needsUpdate = true;
      S.count = Math.max(S.count, j + 1); S.visible = true; P.laid = Math.max(P.laid, i + 1);
    }
  }
  _slab(i, M) { const A = this.pool.slabs, S = A[i % A.length], j = Math.floor(i / A.length); S.setMatrixAt(j, M); S.instanceMatrix.addUpdateRange(j * 16, 16); S.instanceMatrix.needsUpdate = true; }

  // ---------------------------------------------------------------- the blows
  /** A kaiju stomps, its feet on the ground at this moment: a hole for each sole, of its size, turned as it is. how: 'stomp', 'duel',
   *  'lone' (how deep); at: { x, z }, where the blow fell if that may be away from its feet (then the one foot near it, or a hole
   *  with no foot to it); m: the size of a small kaiju; k: how hard, 0..1. True if the ground gave way. */
  stomp(glb, how = 'stomp', at = null, m = 1, k = 1) {
    const G = this.world.ground, F = feetOf(glb), deep = LAND[how] * m * k;
    if (!G || !(deep > 0.03)) return false;
    let feet = [];
    if (F) {
      // (one landing told twice, by the power and by the fall of the body: one hole)
      const since = this.world.time - F.struck; if (since >= 0 && since < 0.3) return F.gave;
      F.struck = this.world.time; F.gave = true;
      F.read(0); F.hush();
      feet = [0, 1].map((s) => { const o = F.soleOf(s, {}); o.r = how === 'lone' ? 4 : Math.min(8, Math.max(4.5, 0.95 * o.L / F.k)) * F.k; return o; });
      if (at) { const d = feet.map((o) => Math.hypot(o.x - at.x, o.z - at.z)), i = d[0] < d[1] ? 0 : 1; feet = d[i] < 6.5 ? [feet[i]] : []; }
    }
    if (!feet.length) { if (!at || !G.solid(at.x, at.z, 0.5)) { if (F) F.gave = false; return false; } G.crater(at.x, at.z, 5 * m, deep); return true; }
    const on = feet.filter((o) => G.solid(o.x, o.z, 0.5));
    // (a small kaiju's soles are smaller than the plates a street breaks into: one hole round both)
    if (on.length && m < 0.5) G.crater((feet[0].x + feet[1].x) / 2, (feet[0].z + feet[1].z) / 2, 15 * m, deep * 1.7, { mill: 1.05, reach: 1.35 });
    else if (on.length) G.landing(on, deep); // (the saddle between them goes down with the soles, blow by blow: a kaiju that lands astride stands on it after)
    if (F) F.gave = on.length > 0;
    return on.length > 0;
  }

  // ---------------------------------------------------------------- the picture
  /** Just before a picture is drawn. flat: it is drawn straight onto the screen (phones on LOW). */
  prepare(flat = false) {
    const W = this.world, G = W.ground, now = W.time, S = lookSunDir();
    U.uNow.value = now; U.uSun.value.set(S.x, Math.max(0.1, S.y), S.z, lookSunUp()); U.uSnow.value = snowOn() ? 1 : 0; U.uFlat.value = flat ? 1 : 0;
    if (G && G.field.stamped !== this.struck) { this.struck = G.field.stamped; this._broken(); }
    // (a replay turns the clock back: slabs that were not there yet are taken away, and come again)
    if (this.hidden || now < this.newest) {
      const P = this.pool; this.hidden = false;
      for (let i = 0; i < P.laid; i++) if (P.at[i * 4 + 3]) { const on = P.at[i * 4 + 2] <= now; if (!on) this.hidden = true; this._slab(i, on ? P.M[i] : _none); }
    }
  }
  /** The ground has been struck: what lay on it goes. */
  _broken() {
    const F = this.world.ground.field, P = this.pool, A = P.soft.geo.attributes.aAt.array, S = P.soft.geo.attributes.aSole.array, H = P.soft.geo.attributes.aHow.array;
    for (let i = 0; i < P.soft.n; i++) if (S[i * 4 + 3] < 1e8 && this._crater(A[i * 4], A[i * 4 + 1]) && Math.abs(F.restAt(A[i * 4], A[i * 4 + 1]) + H[i * 4 + 2]) > 0.3) P.soft.hide(i);
    for (let i = 0; i < P.laid; i++) if (P.at[i * 4 + 3] && F.brokenAt(P.at[i * 4], P.at[i * 4 + 1])) { P.at[i * 4 + 3] = 0; this._slab(i, _none); }
  }
  counts() { const P = this.pool; return { hard: P.hard.n, soft: P.soft.n, slabs: P.laid }; }
}
