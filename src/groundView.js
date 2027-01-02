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
import { DUST } from './rubbleLook.js';
import { HOLE } from './groundSurface.js';
import { BLOCK, SPAN, ACROSS, DOWN } from './groundBake.js';

const CLOSE = isMobile ? 0 : Q_HIGH ? 80 : 60;   // u from the camera: loose pieces and every corner to here, and the shadow map's shade
const NEAR = isMobile ? 70 : Q_LOW ? 110 : 170; // the fine patch to here, the coarse one beyond
const FAR = isMobile ? 260 : 620;
const THICK = 0.2;                               // u: a plate of street (a car is 0.3 high)
const CRUMBS = isMobile ? 0 : 1;                 // (loose pieces, one to a square of a unit)
const SHADE = !isMobile && Q_HIGH;                // (the shadow map shades it: elsewhere the field's own sun does)

/** Colours of the ground by KIND (linear; 0..7), and what lies under it. Levels may change them (setGroundTones). */
const TONES = [
  [0.115, 0.108, 0.098], [0.062, 0.062, 0.065], [0.205, 0.195, 0.178], [0.17, 0.085, 0.06],
  [0.07, 0.1, 0.035], [0.1, 0.078, 0.057], [0.33, 0.27, 0.18], [0.17, 0.155, 0.135],
];
const U = {
  uPage: { value: null }, uNow: { value: 0 }, uTone: { value: TONES.map((t) => new THREE.Vector3(...t)) }, uEarth: { value: null }, uBake: { value: null }, uDustC: { value: DUST }, uSnow: { value: 0 },
};

/** What broken ground looks like close up, a tile that repeats, drawn once on the graphics card (no download, and in no time).
 *  r: stones of two sizes, 0 where there is none; g: grit; b: the cracks across a slab; a: clods, dark in the creases. */
const EARTH = isMobile ? 512 : 1024;
let _earth = null, _drawn = false;
function earthTexture() {
  if (!_earth) {
    _earth = new THREE.WebGLRenderTarget(EARTH, EARTH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
    _earth.texture.anisotropy = isMobile ? 2 : 8;
  }
  return _earth.texture;
}
let _bed = null; // (what it is drawn with, until it is drawn)
function earthScene() {
  if (_bed) return _bed;
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: /* glsl */`
    float h( ivec2 c, int n, int s ) { c = ( c % n + n ) % n; uint k = uint( c.x ) * 374761393u + uint( c.y ) * 668265263u + uint( s ) * 1274126177u; k = ( k ^ ( k >> 13u ) ) * 1274126177u; return float( ( k ^ ( k >> 16u ) ) >> 8u ) / 16777216.0; }
    float noise( vec2 p, int n, int s ) { ivec2 i = ivec2( floor( p ) ); vec2 a = p - vec2( i ); a = a * a * ( 3.0 - 2.0 * a ); return mix( mix( h( i, n, s ), h( i + ivec2( 1, 0 ), n, s ), a.x ), mix( h( i + ivec2( 0, 1 ), n, s ), h( i + ivec2( 1, 1 ), n, s ), a.x ), a.y ); }
    // the nearest middle, how much farther the next one is, and the dice of the nearest
    vec3 cells( vec2 p, int n, int s ) {
      ivec2 i = ivec2( floor( p ) ); float d1 = 9.0, d2 = 9.0, id = 0.0;
      for ( int b = -1; b <= 1; b++ ) for ( int a = -1; a <= 1; a++ ) {
        ivec2 c = i + ivec2( a, b ); float d = distance( vec2( c ) + 0.08 + 0.84 * vec2( h( c, n, s ), h( c, n, s + 1 ) ), p );
        if ( d < d1 ) { d2 = d1; d1 = d; id = h( c, n, s + 2 ); } else d2 = min( d2, d );
      }
      return vec3( d1, d2 - d1, id );
    }
    float billow( vec2 u, int n, int s ) { return abs( noise( u * float( n ), n, s ) * 2.0 - 1.0 ); }
    void main() {
      vec2 u = gl_FragCoord.xy / ${EARTH}.0, w = vec2( noise( u * 9.0, 9, 31 ), noise( u * 9.0, 9, 32 ) ) - 0.5;
      vec3 a = cells( u * 15.0 + w * 0.5, 15, 40 ), b = cells( u * 43.0 + w, 43, 50 ), c = cells( u * 97.0, 97, 55 );
      float stone = a.z > 0.58 ? smoothstep( 0.03, 0.2, a.y ) * ( 1.05 - 0.75 * a.x ) * ( 0.6 + 0.4 * fract( a.z * 9.0 ) ) : 0.0;
      stone = max( stone, b.z > 0.45 ? smoothstep( 0.03, 0.25, b.y ) * ( 1.0 - 0.7 * b.x ) * ( 0.4 + 0.4 * fract( b.z * 9.0 ) ) : 0.0 );
      stone = max( stone, c.z > 0.5 ? smoothstep( 0.03, 0.3, c.y ) * ( 0.25 + 0.3 * fract( c.z * 9.0 ) ) : 0.0 );
      float grit = 0.3 * noise( u * 90.0, 90, 60 ) + 0.35 * noise( u * 210.0, 210, 61 ) + 0.35 * noise( u * ${EARTH / 2}.0, ${EARTH / 2}, 62 );
      vec3 k = cells( u * 5.0 + w * 0.35, 5, 70 ), l = cells( u * 17.0 + w * 0.8, 17, 80 );
      float crack = max( ( 1.0 - smoothstep( 0.004, 0.022, k.y ) ) * smoothstep( 0.34, 0.5, noise( u * 7.0, 7, 90 ) ), 0.75 * ( 1.0 - smoothstep( 0.01, 0.06, l.y ) ) * smoothstep( 0.56, 0.72, noise( u * 5.0, 5, 91 ) ) );
      float clod = 0.42 * billow( u + w * 0.02, 7, 92 ) + 0.28 * billow( u + w * 0.01, 17, 93 ) + 0.18 * billow( u, 37, 94 ) + 0.12 * billow( u, 83, 95 );
      gl_FragColor = vec4( stone, grit, crack, clamp( clod * 1.5, 0.0, 1.0 ) );
    }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const o = new THREE.Mesh(g, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); s.matrixWorldAutoUpdate = false; earthTexture();
  return _bed = { s, m, g, camera: new THREE.Camera() };
}
/** Its shader handed to the driver with the first of the city's: 200 ms of waiting where it is drawn, otherwise. */
function linkEarth(renderer) {
  if (_drawn || _bed) return;
  const B = earthScene(), was = renderer.getRenderTarget();
  renderer.setRenderTarget(_earth); try { renderer.compile(B.s, B.camera); } catch { /* linked when it is drawn */ } renderer.setRenderTarget(was);
}
function drawEarth(renderer) {
  _drawn = true;
  const B = earthScene(), was = renderer.getRenderTarget();
  renderer.setRenderTarget(_earth); renderer.render(B.s, B.camera); renderer.setRenderTarget(was);
  B.m.dispose(); B.g.dispose(); _bed = null;
}

/** The same made without a card, for the prints of feet (groundPrints.js). r: stones, each its own tone, dark in the joints;
 *  g: grit; b: hairline cracks (1 on the line); a: soft clods. */
let _det = null;
function detailTexture() {
  if (_det) return _det;
  const W = isMobile ? 256 : 512, px = new Uint8Array(W * W * 4);
  // (the dice of each grid are thrown once, with three squares more on every side, so that nothing has to wrap round in the loop)
  const M = 3, grids = new Map(), grid = (n, s) => {
    let g = grids.get(n * 1000 + s);
    if (!g) { const w = n + 2 * M; grids.set(n * 1000 + s, g = new Float64Array(w * w)); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) g[j * w + i] = hash2((i - M + n * 2) % n, (j - M + n * 2) % n, s); }
    return g;
  };
  const noise = (x, y, n, s) => { // (tiles every n squares)
    const g = grid(n, s), w = n + 2 * M, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), o = (j + M) * w + i + M;
    return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + w] * (1 - u) + g[o + w + 1] * u) * v;
  };
  const cells = (x, y, n, s, out) => {
    const X = grid(n, s), Y = grid(n, s + 1), w = n + 2 * M, i = Math.floor(x), j = Math.floor(y); let d1 = 81, d2 = 81, at = 0; // (squares of distances)
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const o = (j + b + M) * w + i + a + M, dx = i + a + 0.1 + 0.8 * X[o] - x, dy = j + b + 0.1 + 0.8 * Y[o] - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; at = o; } else if (d < d2) d2 = d;
    }
    out[0] = Math.sqrt(d1); out[1] = Math.sqrt(d2) - out[0]; out[2] = grid(n, s + 2)[at];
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
varying vec4 vGS;         // the sample it stands on (page coordinates), what it is (0 the bed, 1 a plate, 2 a sod, 3 a loose piece), its dice
varying vec2 vGE;         // on a piece: 0 its middle .. 1 its edge, and 0 its top .. 1 its underside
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
  vGPage = aTile.z; vGE = vec2( 0.0 );
  vec2 block = floor( ( aTile.xy + 1.0 ) / ${f(BLOCK)} ) * ${f(BLOCK)};
  Nr = vec3( 0.0, 1.0, 0.0 );
  if ( aPart.x < -0.5 ) {
    ivec2 s = ivec2( position.xz + 0.5 ) + 1, e = ivec2( aPart.yz + 0.5 );
    P = vec3( aTile.x + position.x * ${f(CELL)}, e.x + e.y > 0 ? 0.5 * ( gBed( s - e ) + gBed( s + e ) ) : gBed( s ), aTile.y + position.z * ${f(CELL)} );
    float a = gSample( aTile.z, s - ivec2( 1, 0 ) ).x, b = gSample( aTile.z, s + ivec2( 1, 0 ) ).x, c = gSample( aTile.z, s - ivec2( 0, 1 ) ).x, d = gSample( aTile.z, s + ivec2( 0, 1 ) ).x;
    Nr = normalize( vec3( a - b, ${f(CELL * 2)}, c - d ) );
    vGS = vec4( position.xz + 1.0, 0.0, 0.0 ); vGO = vec3( P.xz - block, aTile.w );
  } else if ( aPart.x > 150.0 ) {
    // a loose piece, somewhere in its square: thrown out as far as the street is torn, and thick where the ground was milled
    ivec2 c = ivec2( floor( aTile.xy + 0.5 ) ) + ivec2( aPart.xy - vec2( 200.0, 0.0 ) + 0.5 );
    float die = gHash( c, 60 ), turn = gHash( c, 61 ) * 6.2831853; vec2 site = vec2( c ) + vec2( gHash( c, 62 ), gHash( c, 63 ) ), at = ( site - aTile.xy ) / ${f(CELL)} + 1.0;
    vec4 g = gSmooth( aTile.z, at ); ivec2 s = ivec2( floor( at + 0.5 ) ); float kind = gSample( aTile.z, s ).w, mill = clamp( g.y - 1.0, 0.0, 1.0 );
    vGS = vec4( at, 3.0, die );
    if ( gHash( c, 64 ) > 0.42 * smoothstep( 0.04, 0.3, g.y ) + 0.45 * mill ) { P = vec3( aTile.x, -40.0, aTile.y ); vGO = vec3( 0.0, 0.0, -1.0 ); return; }
    float size = mix( 0.05, 0.27, die * die * die ) * ( 0.8 + 0.5 * mill ), under = aPart.w; vec2 off = vec2( 0.0 ), slope = vec2( gHash( c, 65 ), gHash( c, 66 ) ) * 1.1 - 0.55;
    slope += clamp( vec2( gSample( aTile.z, s + ivec2( 1, 0 ) ).x - gSample( aTile.z, s - ivec2( 1, 0 ) ).x, gSample( aTile.z, s + ivec2( 0, 1 ) ).x - gSample( aTile.z, s - ivec2( 0, 1 ) ).x ) / ${f(CELL * 2)}, -0.8, 0.8 );
    if ( aPart.z < 1.5 ) { float an = turn + aPart.z * 6.2831853 + ( gHash( c * 3 + int( aPart.z * 16.0 + 0.5 ), 67 ) - 0.5 ) * 0.8; off = vec2( cos( an ), sin( an ) ) * size * mix( 0.62, 1.0, under ) * ( 0.75 + 0.5 * gHash( c * 5 + int( aPart.z * 16.0 + 0.5 ), 68 ) ); }
    float since = uNow - texelFetch( uPage, gAt( aTile.z, s ), 0 ).z, up = since > 0.0 ? max( 0.0, ( 1.5 + 4.5 * gHash( c, 69 ) ) * since - 5.5 * since * since ) : 0.0;
    vGE = vec2( aPart.z < 1.5 ? 1.0 : 0.0, under ); vGO = vec3( site + off - block, aTile.w );
    P = vec3( site.x + off.x, ( g.y < 0.5 ? max( g.x, 0.02 ) : g.x ) + dot( slope, off ) + size * ( under > 0.5 ? -0.35 : aPart.z > 1.5 ? 0.78 : 0.45 + 0.4 * gHash( c * 7 + int( aPart.z * 16.0 + 0.5 ), 70 ) ) + up, site.y + off.y );
    if ( since < 0.0 && g.y < 0.5 ) P.y = -40.0;
  } else {
    float shard = step( 50.0, aPart.x ), what = 1.0, size = shard > 0.5 ? 0.5 : 1.0, coarse = step( 1.5, aPart.w ), under = aPart.w - 2.0 * coarse;
    ivec2 c = ivec2( floor( aTile.xy / ( ${f(PLATE)} * size ) + 0.5 ) ) + ivec2( aPart.xy - 100.0 * vec2( shard, 0.0 ) + 0.5 );
    vec2 site = gSite( c, shard ), at = ( site - aTile.xy ) / ${f(CELL)} + 1.0;
    vec4 g = gSmooth( aTile.z, at );
    ivec2 s = ivec2( floor( at + 0.5 ) );
    int q = shard > 0.5 ? 40 : 0;
    float kind = gSample( aTile.z, s ).w, mill = clamp( g.y - 1.0, 0.0, 1.0 ), die = gHash( c, 9 + q ), rare = gHash( c, 12 + q );
    vec2 slope = vec2( gSample( aTile.z, s + ivec2( 2, 0 ) ).x - gSample( aTile.z, s - ivec2( 2, 0 ) ).x, gSample( aTile.z, s + ivec2( 0, 2 ) ).x - gSample( aTile.z, s - ivec2( 0, 2 ) ).x ) / ${f(CELL * 4)};
    float stir = clamp( abs( g.x ) * 1.3 + length( slope ), 0.0, 1.0 );
    // whole plates outside, shards where the street is bent or struck, and here and there a chunk in what was ground up
    float broken = mill + 0.35 * stir, fine = step( 0.2 + 0.5 * gHash( ( c - ( shard > 0.5 ? ( c & 1 ) : ivec2( 0 ) ) ) / ( shard > 0.5 ? 2 : 1 ), 9 ), broken ) * ( 1.0 - coarse ), chunk = smoothstep( 0.5, 0.62, mill - 0.2 * die );
    bool none = g.y < 0.86 || abs( fine - shard ) > 0.5 || ( chunk > 0.5 && rare > ( shard > 0.5 ? 0.46 : 0.6 ) );
    float thick = ${f(THICK)} * ( 1.0 + 1.1 * chunk );
    // soft ground has no plates. Turf is torn off in sods, that lie on the rim and slide down the wall, most of them green side up
    if ( kind > 3.5 ) { none = shard < 0.5 || abs( kind - 4.0 ) > 0.5 || g.y < 0.8 || rare > ( g.x > 0.02 ? 0.52 : g.x > -0.7 ? 0.34 : 0.1 ); chunk = 0.35; thick = 0.1 + 0.1 * die; what = 2.0; }
    if ( none ) { P = vec3( aTile.x, -40.0, aTile.y ); vGO = vec3( 0.0, 0.0, -1.0 ); return; }
    // (at the rim one in eight stands right up)
    float hero = step( 0.875, rare ) * step( 0.2, g.x ) * ( 1.0 - shard );
    vec2 lean = vec2( gHash( c, 5 + q ), gHash( c, 6 + q ) ) - 0.5;
    // (here and there four hang together still, one slab: the plane of their common middle)
    float flag = 0.0;
    if ( shard < 0.5 && what < 1.5 && coarse < 0.5 ) { ivec2 G = ( c + 65536 ) / 2 - 32768; if ( gHash( G, 15 ) < 0.42 && chunk < 0.3 ) { vec2 mid = ( vec2( G ) + 0.5 ) * ${f(PLATE * 2)}; ivec2 t = ivec2( floor( ( mid - aTile.xy ) / ${f(CELL)} + 1.5 ) );
      flag = 1.0; lean = vec2( gHash( G, 16 ), gHash( G, 17 ) ) - 0.5; slope = vec2( gSample( aTile.z, t + ivec2( 3, 0 ) ).x - gSample( aTile.z, t - ivec2( 3, 0 ) ).x, gSample( aTile.z, t + ivec2( 0, 3 ) ).x - gSample( aTile.z, t - ivec2( 0, 3 ) ).x ) / ${f(CELL * 6)};
      slope = clamp( slope, -0.75, 0.75 ); float ly = gSample( aTile.z, t ).x + dot( slope + lean * 0.12, site - mid ); g.x = max( g.x - 0.05, mix( g.x, ly, 0.85 ) ); hero = 0.0; } }
    slope = clamp( slope, -0.75, 0.75 ) * 0.92 + lean * ( 1.0 - 0.6 * flag ) * ( 0.05 + 0.5 * stir + 1.1 * chunk ) + normalize( lean + 1e-4 ) * hero * 0.55;
    vec2 off = vec2( 0.0 );
    if ( aPart.z < 1.5 ) {
      // how far out the plate goes this way: to the line half way to each plate round it
      // (a shard, and a plate that was struck, has few corners and sharp ones: its points go together, four to nine are left)
      float few = shard > 0.5 ? 4.0 + floor( gHash( c, 21 ) * 3.6 ) : stir > 0.3 && flag < 0.5 && coarse < 0.5 ? 6.0 + floor( gHash( c, 21 ) * 4.0 ) : 0.0, way01 = few > 0.5 ? floor( aPart.z * few + 0.01 ) / few : aPart.z;
      int turn = int( way01 * 32.0 + 0.5 ); float an = ( way01 + gHash( c, 8 ) + ( gHash( c * 5 + turn, 4 ) - 0.5 ) * ( few > 0.5 ? 0.6 / few : 0.045 ) ) * 6.2831853, r = 1.8 * size, bite = gHash( c * 7 + turn, 3 );
      vec2 way = vec2( cos( an ), sin( an ) );
      for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
        if ( i == 0 && j == 0 ) continue;
        vec2 to = gSite( c + ivec2( i, j ), shard ) - site; float along = dot( to, way );
        if ( along > 0.01 ) r = min( r, dot( to, to ) * 0.5 / along );
      }
      // (two in five have broken across, and the smaller part is gone: no two of them are of a size)
      float snap = gHash( c, 18 + q ); if ( snap < 0.4 && flag < 0.5 && stir > 0.12 ) { float sa = snap * 15.7; r = min( r, size * ( 0.16 + 1.1 * gHash( c, 19 + q ) ) / max( 0.001, dot( way, vec2( cos( sa ), sin( sa ) ) ) ) ); }
      stir *= 1.0 - 0.85 * flag;
      r *= ( 0.982 - 0.12 * stir * die - ( 0.04 + 0.26 * stir ) * bite * bite * bite ) * ( 1.0 - min( 1.0, chunk ) * ( 0.05 + 0.6 * die ) );
      off = way * r;
    }
    vGS = vec4( at, what, die ); vGE = vec2( aPart.z < 1.5 ? 1.0 : 0.0, under );
    vGO = vec3( site + off - block, aTile.w );
    off *= 1.0 - ( what > 1.5 ? 0.3 : 0.08 ) * under;
    // it jumps as the front comes by, falls back slowly, as large things do, and rocks until it lies still
    float since = uNow - texelFetch( uPage, gAt( aTile.z, s ), 0 ).z, v = ( 0.5 + 2.6 * die ) * ( 0.25 + stir ), hop = since > 0.0 ? max( 0.0, v * since - 4.5 * since * since ) : 0.0;
    if ( since > 0.0 && since < 1.6 ) slope += lean * ( hop * 1.6 + stir * 0.5 * exp( - since * 4.5 ) * sin( since * 17.0 + die * 6.0 ) );
    P = vec3( site.x + off.x, g.x + 0.015 + 0.1 * stir * gHash( c, 7 + q ) + 0.14 * chunk * die + 0.3 * hero + dot( slope, off ) + hop - under * thick, site.y + off.y );
  }
}
`;
const geometryOf = (step, round, shards, crumbs = 0) => {
  // the bed, every `step` samples; then the plates, `round` corners each, and the shards, `shards` corners each (0: none)
  const pos = [], part = [], idx = [], M = N / step;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { pos.push(i * step, 0, j * step); part.push(-1, step === 1 && i % 2 && (j === 0 || j === M) ? 1 : 0, step === 1 && j % 2 && (i === 0 || i === M) ? 1 : 0, 0); }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1; if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  for (const [per, n, id] of [[TILE / PLATE, round, 0], [TILE / PLATE * 2, shards, 100], [TILE, crumbs, 200]]) for (let j = 0; n && j < per; j++) for (let i = 0; i < per; i++) {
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
      varying highp vec3 vGP; varying vec4 vGS; varying vec2 vGE; varying highp vec3 vGO; flat varying float vGPage;
      uniform sampler2D uBake; uniform vec3 uTone[8]; uniform sampler2D uEarth; uniform vec3 uDustC; uniform float uSnow;
      ${READ(per)}
      float gHashF( float v ) { return fract( v * 37.17 ); }
      vec3 gFace, gDent = vec3( 0.0 );`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec4 gG = gSmooth( vGPage, vGS.xy );
        float gPiece = floor( vGS.z + 0.5 );
        if ( gPiece < 0.5 && gG.y < 0.03 ) discard;`)
      .replace('#include <map_fragment>', `{
        gFace = normalize( cross( dFdx( vGP ), dFdy( vGP ) ) ); if ( gFace.y < 0.0 ) gFace = -gFace;
        vec3 w = abs( gFace );
        float kindF = gSample( vGPage, ivec2( floor( vGS.xy + 0.5 ) ) ).w; int kind = int( min( kindF, 7.0 ) + 0.5 );
        vec2 uv = w.y > 0.72 ? vGP.xz : w.x > w.z ? vGP.zy : vGP.xy, dx = dFdx( vGP.xz + vGP.y ), dy = dFdy( vGP.xz + vGP.y );
        vec4 fine = textureGrad( uEarth, uv * 0.23, dx * 0.23, dy * 0.23 ), wide = textureGrad( uEarth, uv.yx * 0.061 + 0.31, dx.yx * 0.061, dy.yx * 0.061 );
        float mill = clamp( gG.y - 1.0, 0.0, 1.0 ), y = vGP.y, soft = step( 3.5, kindF ), turf = 1.0 - step( 0.5, abs( kindF - 4.0 ) ), chip = gHashF( vGS.w );
        vec3 tone = uTone[ kind ]; vec4 gRough; vec2 sees = gSeen( vGPage, vGS.xy );
        // the street as it was here, paint and joints and all
        float own = 0.0;
        if ( vGO.z > -0.5 ) {
          float slot = floor( vGO.z + 0.5 ); vec2 cell = vec2( mod( slot, ${f(ACROSS)} ), floor( slot / ${f(ACROSS)} ) );
          vec2 at = ( cell + ( vGO.xy + ${f((SPAN - BLOCK) / 2)} ) / ${f(SPAN)} ) / vec2( ${f(ACROSS)}, ${f(DOWN)} );
          vec4 pic = textureGrad( uBake, at, dFdx( vGO.xy ) / ( ${f(SPAN)} * vec2( ${f(ACROSS)}, ${f(DOWN)} ) ), dFdy( vGO.xy ) / ( ${f(SPAN)} * vec2( ${f(ACROSS)}, ${f(DOWN)} ) ) );
          own = pic.a; tone = mix( tone, pic.rgb * pic.rgb, own );
        }
        // the earth, by how deep it lies: dark where things grew in it, then clay, then grey with stones. What was thrown out is dry, and pale
        float lie = y + ( wide.a - 0.45 ) * 0.9 + ( fine.a - 0.5 ) * 0.12;
        vec3 earth = mix( uTone[ 5 ] * vec3( 0.5, 0.48, 0.45 ), uTone[ 5 ], smoothstep( -0.12, -0.55, lie ) );
        earth = mix( earth, uTone[ 5 ] * vec3( 1.28, 1.2, 1.05 ), smoothstep( -0.7, -1.0, lie ) );
        earth = mix( earth, vec3( 0.115, 0.108, 0.098 ), smoothstep( -1.45, -1.9, lie ) * 0.75 );
        earth = mix( earth, uTone[ 5 ] * vec3( 1.1, 1.08, 1.0 ), smoothstep( 0.02, 0.3, y ) * 0.8 );
        if ( kindF > 5.5 ) earth = mix( tone, earth, smoothstep( -0.5, -1.4, lie ) * 0.7 );
        vec3 stones = mix( vec3( 0.13, 0.122, 0.11 ), vec3( 0.3, 0.285, 0.26 ), fine.r ) * ( 0.7 + 0.5 * wide.g );
        if ( gPiece > 0.5 ) {
          float top = smoothstep( 0.35, 0.65, w.y ) * ( 1.0 - step( 0.02, vGE.y ) ), rag = ( fine.g - 0.5 ) * 0.1;
          vec3 face = tone * mix( 0.74 + 0.36 * fine.g + 0.24 * wide.a, 0.82 + 0.36 * fine.g, own );
          if ( gPiece > 2.5 ) {
            // a loose piece: of the street, or what lay under it
            face = mix( soft > 0.5 ? earth * ( 0.5 + 0.7 * fine.g ) : mix( tone * 1.15 + 0.012, stones, step( 0.55, chip ) ), uDustC * 0.5, ( 1.0 - soft ) * 0.22 );
            diffuseColor.rgb = face * ( 0.6 + 0.55 * chip ) * mix( 0.72, 1.0, top ); gRough = vec4( 0.0, 0.05, 0.0, 0.03 );
          } else if ( gPiece > 1.5 ) {
            // a sod: the grass on it, and the roots' black earth
            float green = top * step( 0.24, chip ) * smoothstep( 0.98, 0.86, vGE.x + rag * 1.5 );
            diffuseColor.rgb = mix( uTone[ 5 ] * vec3( 0.42, 0.4, 0.37 ) * ( 0.5 + 0.9 * fine.a ), face, green ); gRough = vec4( 0.03, 0.05, 0.0, 0.1 * ( 1.0 - green ) );
          } else {
            // a plate: the street's own top, a few cracks across it, chipped pale along its edge, and dust that has settled on it;
            // its broken side shows what it is made of, and under asphalt the bed it was laid on
            face *= 1.0 - 0.42 * fine.b * smoothstep( 0.15, 0.5, wide.g );
            face = mix( face, uDustC * ( 0.32 + 0.4 * fine.g ), clamp( ( 0.04 + 0.34 * smoothstep( 0.3, 0.75, wide.a ) * chip + 0.3 * mill ) * smoothstep( 0.0, 0.45, abs( y ) + mill ), 0.0, 0.5 ) );
            face = mix( face, face * 1.3 + 0.025, smoothstep( 0.9, 0.97, vGE.x + rag ) );
            vec3 cut = kind == 1 ? mix( vec3( 0.05, 0.049, 0.048 ) * ( 0.7 + 0.8 * fine.r ), stones * 0.8, smoothstep( 0.45, 0.6, vGE.y + rag ) ) : mix( tone * 0.9 + 0.02, stones, 0.45 ) * ( 0.65 + 0.5 * fine.g );
            diffuseColor.rgb = mix( cut, face, top );
            gRough = mix( vec4( 0.06, 0.03, 0.0, 0.03 ), vec4( 0.0, 0.03, -0.03, 0.0 ), top );
          }
        } else {
          // under the street its bed: broken stone and crushed street, and deeper the earth it was laid on. Under grass the earth at once
          float deep = max( soft * step( kindF, 6.5 ), smoothstep( -0.5, -0.95, lie ) );
          vec3 bed = mix( mix( stones * vec3( 0.78, 0.76, 0.74 ), tone * 0.9 + 0.02, 0.45 * ( 1.0 - wide.a ) ), stones, fine.r * 0.5 ) * ( 0.42 + 0.5 * fine.a + 0.3 * fine.g );
          bed = mix( bed, uDustC * ( 0.25 + 0.5 * fine.g ), 0.28 * wide.a );
          float some = smoothstep( 0.42, 0.62, wide.g ) * 0.75 + 0.1; // (stones in the earth, in drifts)
          vec3 soil = earth * ( 0.3 + 0.95 * fine.a + 0.3 * fine.g ) * ( 0.8 + 0.4 * wide.a );
          soil = mix( soil, stones * 0.72, smoothstep( 0.12, 0.3, fine.r ) * some * smoothstep( 0.05, 0.45, fine.r ) );
          diffuseColor.rgb = mix( bed, soil, deep );
          // (the turf on the lip, torn ragged, and the black earth it hung on)
          float lip = gG.y + ( fine.a - 0.45 ) * 0.34 + ( fine.g - 0.5 ) * 0.3;
          diffuseColor.rgb = mix( diffuseColor.rgb, uTone[ 5 ] * vec3( 0.3, 0.28, 0.26 ) * ( 0.5 + fine.a ), turf * smoothstep( 1.35, 0.95, lip ) * 0.85 );
          diffuseColor.rgb = mix( diffuseColor.rgb, tone * mix( 0.55 + 0.9 * fine.g, 0.78 + 0.44 * fine.g, own ), soft * smoothstep( 0.86, 0.72, lip ) );
          // (between plates it is dark)
          diffuseColor.rgb *= mix( 0.3, 1.0, max( soft, smoothstep( 0.02, 0.5, mill ) ) );
          gRough = mix( vec4( 0.1, 0.03, 0.0, 0.05 ), vec4( 0.05 * some, 0.03, 0.0, 0.17 ), deep );
        }
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.58, 0.63 ) * ( 0.8 + 0.3 * fine.g ), uSnow * ( gPiece > 0.5 && gPiece < 2.5 ? step( vGE.y, 0.02 ) * smoothstep( 0.5, 0.8, w.y ) * ( 0.3 + 0.7 * smoothstep( 0.35, 0.55, wide.a + 0.3 * fine.g ) ) * ( 1.0 - 0.6 * mill ) : gPiece < 0.5 ? soft * smoothstep( 0.9, 0.7, gG.y + ( fine.a - 0.45 ) * 0.34 ) : 0.0 ) );
        diffuseColor.rgb *= mix( 0.36, 1.0, sees.x ) * mix( ${SHADE ? `mix( 1.0, 0.56, smoothstep( ${f(CLOSE * 0.65)}, ${f(CLOSE * 0.95)}, length( vViewPosition ) ) )` : '0.56'}, 1.0, sees.y );
        // its bumps: how high the picture stands a little further along each way
        vec2 e = vec2( 0.035 + 0.5 * ( abs( dx.x ) + abs( dy.y ) ), 0.0 );
        float h0 = dot( fine, gRough ), hu = ( dot( textureGrad( uEarth, ( uv + e ) * 0.23, dx * 0.23, dy * 0.23 ), gRough ) - h0 ) / e.x, hv = ( dot( textureGrad( uEarth, ( uv + e.yx ) * 0.23, dx * 0.23, dy * 0.23 ), gRough ) - h0 ) / e.x;
        gDent = w.y > 0.72 ? vec3( hu, 0.0, hv ) : w.x > w.z ? vec3( 0.0, hv, hu ) : vec3( hu, hv, 0.0 );
        float char = gG.z * ( 0.55 + 0.7 * wide.a );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.018, 0.016, 0.014 ) * ( 0.6 + fine.g ), clamp( char, 0.0, 0.88 ) );
      }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if ( gPiece > 0.5 ) normal = normalize( ( viewMatrix * vec4( gFace, 0.0 ) ).xyz );`)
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
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT(per)).replace('#include <begin_vertex>', 'vec3 gP = vec3( 0.0, -999.0, 0.0 ), gN; if ( fract( aTile.w ) < 0.1 ) gPlace( gP, gN ); vGP = gP; vec3 transformed = gP;');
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
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _ball = new THREE.Sphere(), _at = new THREE.Vector3(), _pos = new THREE.Vector2(), _late = [];
const _put = (A, n, x, z, p, s) => { A[n *= 4] = x; A[n + 1] = z; A[n + 2] = p; A[n + 3] = s; };
export class GroundView {
  constructor(field) {
    this.field = field; this.world = null;
    const per = this.per = Math.round(Math.sqrt(field.cap)); // (the field holds a square number of tiles)
    // (the field's own numbers, as they lie, for the first sending: as many as the picture has, and every page is sent again before it is read)
    this.tex = new THREE.DataTexture(field.d, per * PAGE, per * PAGE, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this._page = new THREE.DataTexture(field.d.subarray(0, AREA * 4), PAGE, PAGE, THREE.RGBAFormat, THREE.FloatType);
    U.uPage.value = this.tex; U.uEarth.value = earthTexture();
    const tiles = (g, cap) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTile', a); g.instanceCount = 0; return g; };
    const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = false; o.receiveShadow = true; o.userData.groundView = o.userData.vfxPool = o.userData.kcDerived = true; return o; };
    const mat = groundMaterial(per);
    this.near = mesh(tiles(geometryOf(1, isMobile ? 8 : 13, isMobile ? 5 : 8, CRUMBS * 5), field.cap), mat, 'broken ground');
    this.mid = isMobile ? null : mesh(tiles(geometryOf(1, 13, 6), field.cap), mat, 'broken ground, a street off');
    this.far = mesh(tiles(geometryOf(2, 5, 0), field.cap), mat, 'broken ground, far');
    if (Q_HIGH && !isMobile) {
      // (into the shadow map: the tiles near the eye, and not their crumbs, which are as small as its dots)
      const o = this.near, g = o.geometry, all = g.index.count, big = all - (TILE * TILE * CRUMBS * 5) * 9;
      o.castShadow = true; o.customDepthMaterial = shadowMaterial(per);
      o.onBeforeShadow = () => { g.instanceCount = this.casting; g.setDrawRange(0, big); };
      o.onAfterShadow = () => { g.instanceCount = this.nears; g.setDrawRange(0, Infinity); };
    }
    const q = new THREE.InstancedBufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, N, 0, 0, 0, 0, N, N, 0, N], 3)); q.setIndex([0, 2, 1, 1, 2, 3]); q.userData.shared = true;
    this.holes = mesh(tiles(q, field.cap), holeMaterial(per), 'holes in the ground'); this.holes.renderOrder = -50; this.holes.receiveShadow = false;
    this.all = [this.holes, this.near, this.mid, this.far].filter(Boolean);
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
  /** The colours of this city's ground, by KIND (the earth under it is the same everywhere). */
  tones(list, snow = false) { U.uSnow.value = snow ? 1 : 0; TONES.forEach((t, i) => U.uTone.value[i].fromArray((list && i !== 5 && list[i]) || t)); }
  /** Behind the loading screen. */
  warm(renderer) {
    if (!_drawn) drawEarth(renderer);
    if (this.told !== renderer) { this.told = renderer; renderer.domElement.addEventListener('webglcontextrestored', () => this.lost()); }
  }
  /** Before a picture is drawn (outside any drawing): the blows are written, and the street's picture made where it is broken. */
  prepare(renderer, camera) {
    const F = this.field;
    if (!_drawn) drawEarth(renderer);
    F.now = this.world ? this.world.time : 0; if (F.rewind) F.rewind(F.now);
    if (F.jobs.length || F.dim.length) F.run(isMobile ? 3 : 2);
    if (this.bake && F.count) { U.uBake.value = this.bake.target.texture; camera.getWorldPosition(_at); this.bake.keep(renderer, F, _at); }
  }
  frame(renderer, camera) {
    const F = this.field;
    // (the clock the blows are timed by: a replay sets it back)
    U.uNow.value = F.now = this.world ? this.world.time : 0;
    camera.getWorldPosition(_at); U.uUnder.value = F.count && _at.y < (camera.near || 0) * 1.3 && F.heightAt(_at.x, _at.z) < -0.05 ? 1 : 0;
    if (F.dirty.size && renderer.capabilities.isWebGL2) {
      for (const p of F.dirty) {
        this._page.image.data = F.d.subarray(p * AREA * 4, (p + 1) * AREA * 4);
        renderer.copyTextureToTexture(_pos.set((p % this.per) * PAGE, Math.floor(p / this.per) * PAGE), this._page, this.tex);
      }
      F.dirty.clear();
    }
    let a = 0, b = 0, c = 0, h = 0, cast = 0;
    if (F.count) {
      _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      camera.getWorldPosition(_at);
      const A = this.near.geometry.attributes.aTile.array, B = this.far.geometry.attributes.aTile.array, C = this.mid && this.mid.geometry.attributes.aTile.array, H = this.holes.geometry.attributes.aTile.array;
      for (let p = 0; p < F.top; p++) {
        if (!F.used[p] || (F.first && F.now < F.first[p])) continue;
        const x = F.tx[p] * TILE, z = F.tz[p] * TILE, d = Math.hypot(x + TILE / 2 - _at.x, z + TILE / 2 - _at.z);
        if (d > FAR) continue;
        _ball.center.set(x + TILE / 2, (F.lo[p] + F.hi[p]) / 2, z + TILE / 2); _ball.radius = TILE * 0.75 + (F.hi[p] - F.lo[p]) / 2 + 1;
        const seen = _frustum.intersectsSphere(_ball);
        if (seen) _put(H, h++, x, z, p, -1);
        // (near, out of the picture: its shadow may be in it)
        if (C && d > CLOSE && d < NEAR) { if (seen) _put(C, c++, x, z, p, this.bake ? this.bake.slotOf(x, z, d) : -1); } else if (d < NEAR) {
          const casts = this.near.castShadow && d < 60; if (!seen && !casts) continue;
          const slot = this.bake ? this.bake.slotOf(x, z, d) : -1; // (asked for the unseen too: that keeps its block's picture from being given away)
          // (behind those that are seen: only the shadow map draws them, and only what stands up far enough to throw one into the picture.
          //  A quarter more in the last number: seen, but too far off to cast)
          if (seen) _put(A, a++, x, z, p, casts ? slot : slot + 0.25); else if (F.hi[p] - F.lo[p] > 0.3) _late.push(x, z, p, slot);
        } else if (seen) _put(B, b++, x, z, p, this.bake ? this.bake.slotOf(x, z, d) : -1);
      }
    }
    cast = a;
    for (let k = 0; k < _late.length; k += 4) _put(this.near.geometry.attributes.aTile.array, cast++, _late[k], _late[k + 1], _late[k + 2], _late[k + 3]);
    _late.length = 0; this.nears = a; this.casting = cast;
    for (const o of this.all) {
      const n = o === this.near ? a : o === this.far ? b : o === this.mid ? c : h, g = o.geometry, at = g.attributes.aTile;
      const all = o === this.near && o.castShadow ? cast : n;
      g.instanceCount = n; o.visible = all > 0;
      if (all) { at.clearUpdateRanges(); at.addUpdateRange(0, all * 4); at.needsUpdate = true; }
    }
  }
  /** The card lost its memory: everything again. */
  lost() { _drawn = false; if (this.bake) this.bake.forget(); for (let p = 0; p < this.field.top; p++) if (this.field.used[p]) this.field.dirty.add(p); this.tex.needsUpdate = true; }
  counts() { return { near: this.near.geometry.instanceCount, mid: this.mid ? this.mid.geometry.instanceCount : 0, far: this.far.geometry.instanceCount, tiles: this.field.count }; }
}
/** The colour of this city's ground of a KIND, as tones() was last told (a Vector3, linear). */
export const toneOf = (kind) => U.uTone.value[kind];
export { LIP, TONES, detailTexture, linkEarth, READ, U };
