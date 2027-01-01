// The broken ground, drawn from the field (groundField.js).
//
// The field's pages lie in one picture of floating-point numbers on the graphics card. Two things are drawn from it, each in
// one call for all the damaged tiles in sight:
//   the holes   a square a tile, seen by nobody: it marks the stencil where the ground is broken, and the street's sheets
//               (groundSurface.js cuttable) leave those pixels open. Drawn before everything else.
//   the ground  a patch a tile: the torn bed (gravel, then earth, the deeper the browner), moved up and down to the field's
//               heights, and on it the broken plates of the street itself, each a slab with a thickness, tipped the way the
//               ground under it goes. The plates are the squares of the field's own dice, so they fit the hole's edge.
// Nothing is built when a blow lands: its tiles' numbers are sent, and the vertex shader does the rest, with the time the
// blow's front came by each spot. So the crater opens from the middle outward, and Kaiju Cam's replay, which only turns the
// clock back, closes it again.
import * as THREE from 'three';
import { isMobile, Q_LOW, Q_HIGH } from './quality.js';
import { TILE, CELL, N, PAGE, AREA, PLATE, JITTER, RISE, LIP, hash2 } from './groundField.js';
import { rubbleTexture, DUST } from './rubbleLook.js';
import { HOLE } from './groundSurface.js';
import { GroundBake, BLOCK, SPAN, ACROSS, DOWN } from './groundBake.js';

const NEAR = isMobile ? 70 : Q_LOW ? 110 : 170; // u from the camera: the fine patch to here, the coarse one beyond
const FAR = isMobile ? 260 : 620;
const THICK = 0.2;                               // u: a plate of street (a car is 0.3 high)
const SHADE = !isMobile && Q_HIGH;                // (the shadow map shades it: elsewhere the field's own sun does)

/** Colours of the ground by KIND (linear; 0..7), and what lies under it. Levels may change them (setGroundTones). */
const TONES = [
  [0.115, 0.108, 0.098], [0.062, 0.062, 0.065], [0.205, 0.195, 0.178], [0.17, 0.085, 0.06],
  [0.07, 0.1, 0.035], [0.105, 0.075, 0.05], [0.33, 0.27, 0.18], [0.17, 0.155, 0.135],
];
const U = {
  uPage: { value: null }, uNow: { value: 0 }, uTone: { value: TONES.map((t) => new THREE.Vector3(...t)) }, uRub: { value: null }, uDet: { value: null }, uBake: { value: null }, uDustC: { value: DUST },
};

/** What broken ground looks like close up, a tile that repeats (made here: no download). r: stones, each its own tone, dark
 *  in the joints; g: grit; b: hairline cracks (1 on the line); a: soft clods. */
let _det = null;
function detailTexture() {
  if (_det) return _det;
  const W = isMobile ? 256 : 512, px = new Uint8Array(W * W * 4);
  const noise = (x, y, n, s) => { // (tiles every n squares)
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (p, q) => hash2(((p % n) + n) % n, ((q % n) + n) % n, s);
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  };
  const cells = (x, y, n, s, out) => {
    const i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = ((i + a) % n + n) % n, q = ((j + b) % n + n) % n, d = Math.hypot(i + a + 0.1 + 0.8 * hash2(p, q, s) - x, j + b + 0.1 + 0.8 * hash2(p, q, s + 1) - y);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(p, q, s + 2); } else if (d < d2) d2 = d;
    }
    out[0] = d1; out[1] = d2 - d1; out[2] = id;
  };
  const c = [0, 0, 0];
  for (let y = 0, o = 0; y < W; y++) for (let x = 0; x < W; x++, o += 4) {
    const u = x / W, v = y / W, wx = noise(u * 9, v * 9, 9, 31) - 0.5, wy = noise(u * 9, v * 9, 9, 32) - 0.5;
    cells(u * 11 + wx * 0.5, v * 11 + wy * 0.5, 11, 40, c);
    let stone = Math.min(1, c[1] * 3.4) * (0.5 + 0.5 * c[2]) * (1.06 - 0.5 * c[0]);
    cells(u * 31 + wx, v * 31 + wy, 31, 50, c);
    stone = Math.max(stone * 0.95, c[2] > 0.62 ? Math.min(1, c[1] * 3) * 0.62 * (0.6 + 0.4 * c[2]) : 0);
    const grit = 0.45 * noise(u * 64, v * 64, 64, 60) + 0.35 * noise(u * 128, v * 128, 128, 61) + 0.2 * hash2(x, y, 62);
    cells(u * 5 + wx * 0.9, v * 5 + wy * 0.9, 5, 70, c);
    const e1 = c[1]; cells(u * 13 + wx * 1.4, v * 13 + wy * 1.4, 13, 80, c);
    const crack = Math.max(1 - Math.min(1, e1 / 0.035), (1 - Math.min(1, c[1] / 0.05)) * (noise(u * 6, v * 6, 6, 90) > 0.55 ? 0.8 : 0));
    const clod = 0.5 * noise(u * 7, v * 7, 7, 91) + 0.3 * noise(u * 17, v * 17, 17, 92) + 0.2 * noise(u * 37, v * 37, 37, 93);
    px[o] = Math.min(255, stone * 255); px[o + 1] = grit * 255; px[o + 2] = crack * 255; px[o + 3] = clod * 255;
  }
  _det = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  _det.wrapS = _det.wrapT = THREE.RepeatWrapping; _det.magFilter = THREE.LinearFilter; _det.minFilter = THREE.LinearMipmapLinearFilter; _det.generateMipmaps = true; _det.anisotropy = 4; _det.needsUpdate = true;
  return _det;
}

// ------------------------------------------------------------------ GLSL
const f = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
const READ = (per) => /* glsl */`
uniform highp sampler2D uPage;
uniform highp float uNow;
ivec2 gAt( float page, ivec2 s ) { int p = int( page + 0.5 ); return ivec2( p % ${per}, p / ${per} ) * ${PAGE} + clamp( s, ivec2( 0 ), ivec2( ${PAGE - 1} ) ); }
// height, broken (0..2), burnt, kind: as it is now
highp vec4 gSample( float page, ivec2 s ) {
  highp vec4 t = texelFetch( uPage, gAt( page, s ), 0 );
  int q = int( t.w + 0.5 ); float h0 = float( int( t.y + 0.5 ) >> 12 ) / 256.0 - 8.0;
  float k = clamp( ( uNow - t.z ) / ${f(RISE)}, 0.0, 1.0 ), b1 = float( q >> 16 ) / 63.5, b0 = float( ( q >> 9 ) & 127 ) / 63.5;
  return vec4( mix( h0, t.x, k ), uNow < t.z ? b0 : mix( b0, b1, min( 1.0, k * 2.5 ) ), float( ( q >> 4 ) & 31 ) / 31.0 * step( t.z, uNow ), float( q & 15 ) );
}
// how much of the sky and of the sun it sees
vec2 gSees( float page, ivec2 s ) { int q = int( texelFetch( uPage, gAt( page, s ), 0 ).y + 0.5 ); return vec2( float( ( q >> 6 ) & 63 ), float( q & 63 ) ) / 63.0; }
vec2 gSeen( float page, vec2 s ) {
  ivec2 i = ivec2( floor( s ) ); vec2 a = s - vec2( i );
  return mix( mix( gSees( page, i ), gSees( page, i + ivec2( 1, 0 ) ), a.x ), mix( gSees( page, i + ivec2( 0, 1 ) ), gSees( page, i + ivec2( 1, 1 ) ), a.x ), a.y );
}
highp vec4 gSmooth( float page, vec2 s ) {
  ivec2 i = ivec2( floor( s ) ); vec2 a = s - vec2( i );
  return mix( mix( gSample( page, i ), gSample( page, i + ivec2( 1, 0 ) ), a.x ), mix( gSample( page, i + ivec2( 0, 1 ) ), gSample( page, i + ivec2( 1, 1 ) ), a.x ), a.y );
}
`;
const DICE = /* glsl */`
float gHash( ivec2 c, int s ) {
  uint n = uint( c.x ) * 374761393u + uint( c.y ) * 668265263u + uint( s ) * 1274126177u;
  n = ( n ^ ( n >> 13u ) ) * 1274126177u;
  return float( n ^ ( n >> 16u ) ) / 4294967296.0;
}
// (the field's plates, and the shards they break into, half as large)
vec2 gSite( ivec2 c, float shard ) { int s = shard > 0.5 ? 20 : 0; return ( vec2( c ) + 0.5 + ( vec2( gHash( c, 1 + s ), gHash( c, 2 + s ) ) - 0.5 ) * ${f(JITTER)} ) * ( shard > 0.5 ? ${f(PLATE / 2)} : ${f(PLATE)} ); }
`;
// aTile: the tile's corner (x, z), its page, and the place of its block in the street's picture (-1: none).
// aPart: the bed: (-1, x, z, 0), x and z 1 on a sample of the edge that the coarse patch does not have;
// a plate: its square in the tile (i, j; + 100: a shard's), the way round (0..1, 2: the middle), and 0 its top or 1 its underside (+ 2: the coarse patch's)
const VERT = (per) => /* glsl */`
attribute vec4 aTile;
attribute vec4 aPart;
varying highp vec3 vGP;   // where it is in the world
varying vec4 vGS;         // the sample it stands on (page coordinates), 1 a plate, its dice
varying highp vec3 vGO;   // where it was in the street (x, z, from its block's corner), and its place in the picture
flat varying float vGPage;
${READ(per)}${DICE}
float gBed( ivec2 s ) {
  vec4 g = gSample( aTile.z, s );
  // At the hole's edge the bed comes up to the plane the hole is marked in (y 0), and runs on level under the sheets beyond
  // it: whatever way one looks past the edge, there is ground behind it
  float e = smoothstep( 0.5, 0.8, g.y );
  if ( g.y < 0.5 ) return -0.02;
  // (under whole plates the bed lies a plate's thickness deeper)
  return mix( 0.01, g.x, e ) - ( g.w < 3.5 ? ${f(THICK * 0.9)} * ( 1.0 - smoothstep( 0.45, 0.85, g.y - 1.0 ) ) * smoothstep( 0.62, 1.0, g.y ) : 0.0 );
}
void gPlace( out vec3 P, out vec3 Nr ) {
  vGPage = aTile.z;
  vec2 block = floor( ( aTile.xy + 1.0 ) / ${f(BLOCK)} ) * ${f(BLOCK)};
  Nr = vec3( 0.0, 1.0, 0.0 );
  if ( aPart.x < -0.5 ) {
    ivec2 s = ivec2( position.xz + 0.5 ) + 1, e = ivec2( aPart.yz + 0.5 );
    P = vec3( aTile.x + position.x * ${f(CELL)}, e.x + e.y > 0 ? 0.5 * ( gBed( s - e ) + gBed( s + e ) ) : gBed( s ), aTile.y + position.z * ${f(CELL)} );
    float a = gSample( aTile.z, s - ivec2( 1, 0 ) ).x, b = gSample( aTile.z, s + ivec2( 1, 0 ) ).x, c = gSample( aTile.z, s - ivec2( 0, 1 ) ).x, d = gSample( aTile.z, s + ivec2( 0, 1 ) ).x;
    Nr = normalize( vec3( a - b, ${f(CELL * 2)}, c - d ) );
    vGS = vec4( position.xz + 1.0, 0.0, 0.0 ); vGO = vec3( P.xz - block, aTile.w );
  } else {
    float shard = step( 50.0, aPart.x ), size = shard > 0.5 ? 0.5 : 1.0, coarse = step( 1.5, aPart.w ), under = aPart.w - 2.0 * coarse;
    ivec2 c = ivec2( floor( aTile.xy / ( ${f(PLATE)} * size ) + 0.5 ) ) + ivec2( aPart.xy - 100.0 * vec2( shard, 0.0 ) + 0.5 );
    vec2 site = gSite( c, shard ), at = ( site - aTile.xy ) / ${f(CELL)} + 1.0;
    vec4 g = gSmooth( aTile.z, at );
    ivec2 s = ivec2( floor( at + 0.5 ) );
    int q = shard > 0.5 ? 40 : 0;
    float kind = gSample( aTile.z, s ).w, mill = clamp( g.y - 1.0, 0.0, 1.0 ), die = gHash( c, 9 + q ), rare = gHash( c, 12 + q );
    vGS = vec4( at, 1.0, die );
    vec2 slope = vec2( gSample( aTile.z, s + ivec2( 2, 0 ) ).x - gSample( aTile.z, s - ivec2( 2, 0 ) ).x, gSample( aTile.z, s + ivec2( 0, 2 ) ).x - gSample( aTile.z, s - ivec2( 0, 2 ) ).x ) / ${f(CELL * 4)};
    float stir = clamp( abs( g.x ) * 1.3 + length( slope ), 0.0, 1.0 );
    // whole plates outside, shards where the street is bent or struck, and here and there a chunk in what was ground up
    float broken = mill + 0.35 * stir, fine = step( 0.52 + 0.3 * gHash( ( c - ( shard > 0.5 ? ( c & 1 ) : ivec2( 0 ) ) ) / ( shard > 0.5 ? 2 : 1 ), 9 ), broken ) * ( 1.0 - coarse ), chunk = smoothstep( 0.5, 0.62, mill - 0.2 * die );
    bool none = g.y < 0.86 || abs( fine - shard ) > 0.5 || ( chunk > 0.5 && rare > ( shard > 0.5 ? 0.42 : 0.6 ) );
    if ( kind > 3.5 ) { none = g.y < 1.3 || rare > ( shard > 0.5 ? 0.14 : 0.05 ); chunk = 1.3; }
    if ( none ) { P = vec3( aTile.x, -40.0, aTile.y ); vGO = vec3( 0.0, 0.0, -1.0 ); return; }
    // (at the rim one in eight stands right up)
    float hero = step( 0.875, rare ) * step( 0.2, g.x ) * ( 1.0 - shard );
    vec2 lean = vec2( gHash( c, 5 + q ), gHash( c, 6 + q ) ) - 0.5;
    slope = clamp( slope, -0.75, 0.75 ) * 0.92 + lean * ( 0.05 + 0.5 * stir + 1.1 * chunk ) + normalize( lean + 1e-4 ) * hero * 0.55;
    vec2 off = vec2( 0.0 );
    if ( aPart.z < 1.5 ) {
      // how far out the plate goes this way: to the line half way to each plate round it
      int turn = int( aPart.z * 32.0 + 0.5 ); float an = ( aPart.z + gHash( c, 8 ) + ( gHash( c * 5 + turn, 4 ) - 0.5 ) * 0.045 ) * 6.2831853, r = 1.8 * size, bite = gHash( c * 7 + turn, 3 );
      vec2 way = vec2( cos( an ), sin( an ) );
      for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
        if ( i == 0 && j == 0 ) continue;
        vec2 to = gSite( c + ivec2( i, j ), shard ) - site; float along = dot( to, way );
        if ( along > 0.01 ) r = min( r, dot( to, to ) * 0.5 / along );
      }
      r *= ( 0.982 - 0.12 * stir * die - ( 0.04 + 0.26 * stir ) * bite * bite * bite ) * ( 1.0 - min( 1.0, chunk ) * ( 0.2 + 0.4 * die ) );
      off = way * r;
    }
    vGO = vec3( site + off - block, aTile.w );
    off *= 1.0 - 0.08 * under;
    // it jumps as the front comes by, falls back slowly, as large things do, and rocks until it lies still
    float since = uNow - texelFetch( uPage, gAt( aTile.z, s ), 0 ).z, v = ( 0.5 + 2.6 * die ) * ( 0.25 + stir ), hop = since > 0.0 ? max( 0.0, v * since - 4.5 * since * since ) : 0.0;
    if ( since > 0.0 && since < 1.6 ) slope += lean * ( hop * 1.6 + stir * 0.5 * exp( - since * 4.5 ) * sin( since * 17.0 + die * 6.0 ) );
    P = vec3( site.x + off.x, g.x + 0.015 + 0.1 * stir * gHash( c, 7 + q ) + 0.14 * chunk * die + 0.3 * hero + dot( slope, off ) + hop - under * ${f(THICK)} * ( 1.0 + 1.1 * chunk ), site.y + off.y );
  }
}
`;
const geometryOf = (step, round, shards) => {
  // the bed, every `step` samples; then the plates, `round` corners each, and the shards, `shards` corners each (0: none)
  const pos = [], part = [], idx = [], M = N / step;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { pos.push(i * step, 0, j * step); part.push(-1, step === 1 && i % 2 && (j === 0 || j === M) ? 1 : 0, step === 1 && j % 2 && (i === 0 || i === M) ? 1 : 0, 0); }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1; if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  for (const [per, n, id] of [[TILE / PLATE, round, 0], [TILE / PLATE * 2, shards, 100]]) for (let j = 0; n && j < per; j++) for (let i = 0; i < per; i++) {
    const v = pos.length / 3, far = step > 1 ? 2 : 0;
    pos.push(0, 0, 0); part.push(i + id, j, 2, far);
    for (let w = 0; w < 2; w++) for (let k = 0; k < n; k++) { pos.push(0, 0, 0); part.push(i + id, j, k / n, w + far); }
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n, a = v + 1 + k, b = v + 1 + q, c = a + n, d = b + n;
      idx.push(v, b, a, a, b, c, b, d, c);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 4));
  g.setIndex(idx); g.userData.shared = true; // (kept from city to city)
  return g;
};

function groundMaterial(per) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  m.name = 'broken ground'; m.userData.snow = 0;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT(per))
      .replace('#include <beginnormal_vertex>', 'vec3 gP, objectNormal; gPlace( gP, objectNormal );')
      .replace('#include <begin_vertex>', 'vec3 transformed = gP; vGP = gP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying highp vec3 vGP; varying vec4 vGS; varying highp vec3 vGO; flat varying float vGPage;
      uniform sampler2D uBake; uniform vec3 uTone[8]; uniform sampler2D uRub; uniform sampler2D uDet; uniform vec3 uDustC;
      ${READ(per)}
      vec3 gFace, gDent = vec3( 0.0 );`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec4 gG = gSmooth( vGPage, vGS.xy );
        bool gPlate = vGS.z > 0.5;
        if ( ! gPlate && gG.y < 0.03 ) discard;`)
      .replace('#include <map_fragment>', `{
        gFace = normalize( cross( dFdx( vGP ), dFdy( vGP ) ) ); if ( gFace.y < 0.0 ) gFace = -gFace;
        vec3 w = abs( gFace );
        float kindF = gSample( vGPage, ivec2( floor( vGS.xy + 0.5 ) ) ).w; int kind = int( min( kindF, 7.0 ) + 0.5 );
        vec2 dx = dFdx( vGP.xz + vGP.y ), dy = dFdy( vGP.xz + vGP.y ), uv = w.y > 0.6 ? vGP.xz : w.x > w.z ? vGP.zy : vGP.xy;
        vec3 big = textureGrad( uRub, uv * 0.085, dx * 0.085, dy * 0.085 ).rgb;
        vec4 det = textureGrad( uDet, uv * 0.16, dx * 0.16, dy * 0.16 ), wide = textureGrad( uDet, uv.yx * 0.053 + 0.31, dx.yx * 0.053, dy.yx * 0.053 );
        float grit = det.g, mill = clamp( gG.y - 1.0, 0.0, 1.0 ), y = vGP.y;
        vec3 tone = uTone[ kind ]; vec4 gRough; vec2 sees = gSeen( vGPage, vGS.xy );
        // the street as it was here, paint and joints and all
        float own = 0.0;
        if ( vGO.z > -0.5 ) {
          float slot = floor( vGO.z + 0.5 ); vec2 cell = vec2( mod( slot, ${f(ACROSS)} ), floor( slot / ${f(ACROSS)} ) );
          vec2 at = ( cell + ( vGO.xy + ${f((SPAN - BLOCK) / 2)} ) / ${f(SPAN)} ) / vec2( ${f(ACROSS)}, ${f(DOWN)} );
          vec4 pic = textureGrad( uBake, at, dFdx( vGO.xy ) / ( ${f(SPAN)} * vec2( ${f(ACROSS)}, ${f(DOWN)} ) ), dFdy( vGO.xy ) / ( ${f(SPAN)} * vec2( ${f(ACROSS)}, ${f(DOWN)} ) ) );
          own = pic.a; tone = mix( tone, pic.rgb * pic.rgb, own );
        }
        if ( gPlate ) {
          // the street's own top, hairline cracks in it; its broken edge shows what it was laid on
          float top = smoothstep( 0.4, 0.7, w.y ), under = kindF > 3.5 ? 1.0 : 0.0;
          vec3 side = mix( vec3( 0.15, 0.14, 0.125 ), tone, 0.25 ) * ( 0.45 + 0.9 * det.r + 0.3 * grit );
          vec3 face = tone * mix( 0.66 + 0.36 * grit + 0.42 * wide.a, 0.84 + 0.16 * grit + 0.16 * wide.a, own ) * ( 1.0 - 0.6 * max( det.b * 0.8, wide.b * 0.7 ) );
          face = mix( face, uDustC * ( 0.35 + 0.5 * grit ), ( 0.03 + 0.3 * smoothstep( 0.35, 0.75, wide.a ) * vGS.w + 0.4 * mill ) * smoothstep( 0.0, 0.5, abs( y ) + mill ) );
          diffuseColor.rgb = mix( mix( side, face, top ), uTone[ 5 ] * ( 0.6 + 0.8 * det.r ), under );
          gRough = mix( vec4( 0.1, 0.02, 0.0, 0.0 ), vec4( 0.0, 0.03, -0.045, 0.02 ), top );
        } else {
          // hardcore under the street, then the earth it stands on; under grass the earth at once
          float soft = step( 3.5, kindF ), deep = smoothstep( -0.3, -1.5, y + ( wide.a - 0.5 ) * 1.6 );
          // (stones of two sizes, in drifts, finer stuff between)
          vec4 small = textureGrad( uDet, uv * 0.47 + 0.19, dx * 0.47, dy * 0.47 );
          float drift = smoothstep( 0.35, 0.65, wide.a ), stone = mix( small.r, det.r, drift * 0.8 );
          vec3 stones = mix( vec3( 0.085, 0.075, 0.064 ), vec3( 0.26, 0.24, 0.21 ), stone ) * ( 0.62 + 0.3 * grit + 0.5 * big.g ) + ( big - 0.2 ) * 0.16;
          vec3 earth = mix( uTone[ 5 ], tone, kindF > 5.5 ? 0.85 : 0.0 ), soil = earth * ( 0.42 + 0.7 * det.a + 0.4 * grit + 0.5 * small.a + 0.28 * stone );
          diffuseColor.rgb = mix( stones, soil, max( deep * 0.9, soft * ( kindF > 6.5 ? 0.0 : 0.96 ) ) );
          // (the sod still on the lip)
          diffuseColor.rgb = mix( diffuseColor.rgb, tone * mix( 0.55 + 0.9 * grit, 0.9, own ), soft * smoothstep( 1.02, 0.62, gG.y + ( det.a - 0.5 ) * 0.5 ) );
          // (between plates it is dark)
          diffuseColor.rgb *= mix( 0.34, 1.0, max( soft, smoothstep( 0.02, 0.5, mill ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, uDustC * ( 0.3 + 0.7 * wide.a ), 0.2 * ( 1.0 - soft ) * ( 1.0 - deep ) );
          gRough = mix( vec4( 0.05, 0.05, 0.0, 0.4 ), vec4( 0.13, 0.04, 0.0, 0.3 ), drift * ( 1.0 - 0.6 * soft ) );
        }
        diffuseColor.rgb *= mix( 0.3, 1.0, sees.x )${SHADE ? '' : ' * mix( 0.52, 1.0, sees.y )'};
        // its bumps: how high the picture stands a little further along each way
        vec2 e = vec2( 0.09 + 0.5 * ( abs( dx.x ) + abs( dy.y ) ), 0.0 );
        float h0 = dot( det, gRough ), hu = ( dot( textureGrad( uDet, ( uv + e ) * 0.16, dx * 0.16, dy * 0.16 ), gRough ) - h0 ) / e.x, hv = ( dot( textureGrad( uDet, ( uv + e.yx ) * 0.16, dx * 0.16, dy * 0.16 ), gRough ) - h0 ) / e.x;
        gDent = w.y > 0.6 ? vec3( hu, 0.0, hv ) : w.x > w.z ? vec3( 0.0, hv, hu ) : vec3( hu, hv, 0.0 );
        float char = gG.z * ( 0.55 + 0.7 * wide.a );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.018, 0.016, 0.014 ) * ( 0.6 + grit ), clamp( char, 0.0, 0.88 ) );
      }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if ( gPlate ) normal = normalize( ( viewMatrix * vec4( gFace, 0.0 ) ).xyz );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize( normal - ( viewMatrix * vec4( gDent, 0.0 ) ).xyz * 1.25 );`);
  };
  m.customProgramCacheKey = () => 'rubble-ground-' + per;
  return m;
}
/** What it casts: the same shape in the shadow map. */
function shadowMaterial(per) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT(per)).replace('#include <begin_vertex>', 'vec3 gP, gN; gPlace( gP, gN ); vGP = gP; vec3 transformed = gP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGS; flat varying float vGPage;\n' + READ(per))
      .replace('#include <clipping_planes_fragment>', 'if ( vGS.z < 0.5 && gSmooth( vGPage, vGS.xy ).y < 0.5 ) discard;');
  };
  m.customProgramCacheKey = () => 'rubble-ground-depth-' + per;
  return m;
}
// (uUnder: the eye is down in a hole, and sees the lid from below. All that it looks down on is then in the hole: one square over
//  the whole picture, up to the horizon)
U.uUnder = { value: 0 };
function holeMaterial(per) {
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec4 aTile; uniform float uUnder; varying vec2 vS; flat varying float vP; void main() { vS = position.xz + 1.0; vP = aTile.z; gl_Position = projectionMatrix * modelViewMatrix * vec4( aTile.x + position.x * ${f(CELL)}, 0.0, aTile.y + position.z * ${f(CELL)}, 1.0 );
      if ( uUnder > 0.5 ) { vec2 q = vec2( 1.0 - position.x * ${f(2 / N)}, position.z * ${f(2 / N)} - 1.0 ); gl_Position = gl_InstanceID == 0 ? vec4( q, 0.0, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
        vS.y = dot( viewMatrix[1].xyz, vec3( ( q.x + projectionMatrix[2][0] ) / projectionMatrix[0][0], ( q.y + projectionMatrix[2][1] ) / projectionMatrix[1][1], -1.0 ) ); } }`,
    fragmentShader: `uniform float uUnder; varying vec2 vS; flat varying float vP; ${READ(per)} void main() { if ( uUnder > 0.5 ? vS.y > 0.0 : gSmooth( vP, vS ).y < 0.5 ) discard; gl_FragColor = vec4( 1.0 ); }`,
  });
  m.colorWrite = false; m.depthWrite = false; m.depthTest = false;
  m.stencilWrite = true; m.stencilRef = HOLE; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp; m.stencilZFail = THREE.ReplaceStencilOp;
  return m;
}

// ------------------------------------------------------------------ the meshes
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _ball = new THREE.Sphere(), _at = new THREE.Vector3(), _pos = new THREE.Vector2();
const _put = (A, n, x, z, p, s) => { A[n *= 4] = x; A[n + 1] = z; A[n + 2] = p; A[n + 3] = s; };
export class GroundView {
  constructor(field) {
    this.field = field; this.world = null;
    const per = this.per = Math.round(Math.sqrt(field.cap)); // (the field holds a square number of tiles)
    // (the field's own numbers, as they lie, for the first sending: as many as the picture has, and every page is sent again before it is read)
    this.tex = new THREE.DataTexture(field.d, per * PAGE, per * PAGE, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this._page = new THREE.DataTexture(field.d.subarray(0, AREA * 4), PAGE, PAGE, THREE.RGBAFormat, THREE.FloatType);
    U.uPage.value = this.tex; U.uRub.value = rubbleTexture(); U.uDet.value = detailTexture();
    const tiles = (g, cap) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTile', a); g.instanceCount = 0; return g; };
    const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = false; o.receiveShadow = true; o.userData.groundView = o.userData.vfxPool = o.userData.kcDerived = true; return o; };
    const mat = groundMaterial(per);
    this.near = mesh(tiles(geometryOf(1, isMobile ? 8 : 13, isMobile ? 5 : 8), field.cap), mat, 'broken ground');
    this.far = mesh(tiles(geometryOf(2, 5, 0), field.cap), mat, 'broken ground, far');
    if (Q_HIGH && !isMobile) { this.near.castShadow = true; this.near.customDepthMaterial = shadowMaterial(per); }
    const q = new THREE.InstancedBufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, N, 0, 0, 0, 0, N, N, 0, N], 3)); q.setIndex([0, 2, 1, 1, 2, 3]); q.userData.shared = true;
    this.holes = mesh(tiles(q, field.cap), holeMaterial(per), 'holes in the ground'); this.holes.renderOrder = -50; this.holes.receiveShadow = false;
    this.all = [this.holes, this.near, this.far];
    this.bake = null;
  }
  /** On the scene, before its first frame. */
  attach(scene) {
    for (const o of this.all) if (o.parent !== scene) scene.add(o);
    if (scene.userData.groundView) { scene.userData.groundView = this; return; }
    scene.userData.groundView = this;
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = (r, s, camera, target) => { prev.call(scene, r, s, camera, target); scene.userData.groundView.frame(r, camera); };
  }
  /** The colours of this city's ground, by KIND. */
  tones(list) { TONES.forEach((t, i) => U.uTone.value[i].fromArray((list && list[i]) || t)); }
  /** Before a picture is drawn (outside any drawing): the blows are written, and the street's picture made where it is broken. */
  prepare(renderer, camera) {
    const F = this.field;
    F.now = this.world ? this.world.time : 0; F.rewind(F.now);
    if (F.jobs.length || F.dim.length) F.run(isMobile ? 3 : 2);
    if (this.bake && F.count) { U.uBake.value = this.bake.target.texture; camera.getWorldPosition(_at); this.bake.keep(renderer, F, _at); }
  }
  frame(renderer, camera) {
    const F = this.field;
    // (the clock the blows are timed by: a replay sets it back)
    U.uNow.value = F.now = this.world ? this.world.time : 0;
    if (this.version !== F.version) { this.version = F.version; this.fresh = true; }
    camera.getWorldPosition(_at); U.uUnder.value = F.count && _at.y < (camera.near || 0) * 1.3 && F.heightAt(_at.x, _at.z) < -0.05 ? 1 : 0;
    if (F.dirty.size && renderer.capabilities.isWebGL2) {
      for (const p of F.dirty) {
        this._page.image.data = F.d.subarray(p * AREA * 4, (p + 1) * AREA * 4);
        renderer.copyTextureToTexture(_pos.set((p % this.per) * PAGE, Math.floor(p / this.per) * PAGE), this._page, this.tex);
      }
      F.dirty.clear();
    }
    let a = 0, b = 0, h = 0;
    if (F.count) {
      _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      camera.getWorldPosition(_at);
      const A = this.near.geometry.attributes.aTile.array, B = this.far.geometry.attributes.aTile.array, H = this.holes.geometry.attributes.aTile.array;
      for (let p = 0; p < F.top; p++) {
        if (!F.used[p] || F.now < F.first[p]) continue;
        const x = F.tx[p] * TILE, z = F.tz[p] * TILE, d = Math.hypot(x + TILE / 2 - _at.x, z + TILE / 2 - _at.z);
        if (d > FAR) continue;
        _ball.center.set(x + TILE / 2, (F.lo[p] + F.hi[p]) / 2, z + TILE / 2); _ball.radius = TILE * 0.75 + (F.hi[p] - F.lo[p]) / 2 + 1;
        const seen = _frustum.intersectsSphere(_ball);
        if (seen) _put(H, h++, x, z, p, -1);
        // (near, out of the picture: its shadow may be in it)
        if (d < NEAR) { if (seen || (this.near.castShadow && d < 60)) _put(A, a++, x, z, p, this.bake ? this.bake.slotOf(x, z, d) : -1); } else if (seen) _put(B, b++, x, z, p, this.bake ? this.bake.slotOf(x, z, d) : -1);
      }
    }
    for (const [o, n] of [[this.near, a], [this.far, b], [this.holes, h]]) {
      const g = o.geometry, at = g.attributes.aTile;
      g.instanceCount = n; o.visible = n > 0;
      if (n) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
    }
  }
  /** The card lost its memory: everything again. */
  lost() { for (let p = 0; p < this.field.top; p++) if (this.field.used[p]) this.field.dirty.add(p); this.tex.needsUpdate = true; }
  counts() { return { near: this.near.geometry.instanceCount, far: this.far.geometry.instanceCount, tiles: this.field.count }; }
}
export { LIP };
