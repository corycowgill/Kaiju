// How wreckage looks once it lies still: one picture of broken masonry for the heaps, and the dust that settles on
// everything. Pieces used to lie on the street as clean as they left the wall (red and white, brick by brick), and the
// heaps were bare facets: a razed city read as coloured paper on snow.
import * as THREE from 'three';
import { isMobile } from './quality.js';

/** The dust of a fallen city: concrete, plaster and brick ground together (linear). */
export const DUST = new THREE.Color(0x978d80);

let _tex = null;
/** Broken concrete, plaster and brick seen from above, a tile that repeats (made here: no download). */
export function rubbleTexture() {
  if (_tex) return _tex;
  const W = isMobile ? 256 : 512, px = new Uint8Array(W * W * 4), k = W / 512;
  let seed = 23;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  // the bed: grit, in soft patches
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, p = 0.5 + 0.25 * Math.sin(x / W * 12.566 + 2 * Math.sin(y / W * 6.283)) + 0.25 * Math.sin(y / W * 18.85 + x / W * 6.283), v = 62 + 26 * p + rnd(-14, 14);
    px[o] = v * 1.04; px[o + 1] = v * 0.98; px[o + 2] = v * 0.9; px[o + 3] = 255;
  }
  // stones on it, the small ones last of all in the gaps: each a broken convex piece, lit from the top left, dark at its lower edge
  const stone = (cx, cy, r, tone) => {
    const n = 4 + Math.floor(rnd(0, 3)), a0 = rnd(0, 6.283), long = rnd(0.55, 1), turn = rnd(0, 3.1416), cs = Math.cos(turn), sn = Math.sin(turn), side = [];
    for (let i = 0; i < n; i++) { const a = a0 + (i + rnd(-0.25, 0.25)) / n * 6.283; side.push([Math.cos(a), Math.sin(a), rnd(0.72, 1) * r]); }
    const slope = rnd(0, 6.283), sx = Math.cos(slope), sy = Math.sin(slope), R = Math.ceil(r * 1.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = x * cs + y * sn, v = (-x * sn + y * cs) / long;
      let d = 1e9;
      for (const [a, b, c] of side) d = Math.min(d, c - (a * u + b * v));
      const o = ((((cy + y) % W + W) % W | 0) * W + (((cx + x) % W + W) % W | 0)) * 4;
      if (d < 0) { if (d > -2.5 * k && x + y > 0) for (let c = 0; c < 3; c++) px[o + c] *= 0.72; continue; } // (its shadow on what lies under it)
      const edge = d < 1.6 * k ? (x + y < 0 ? 1.22 : 0.66) : 1, l = (0.9 + 0.16 * (sx * x + sy * y) / r + rnd(-0.05, 0.05)) * edge;
      px[o] = Math.min(255, tone[0] * l); px[o + 1] = Math.min(255, tone[1] * l); px[o + 2] = Math.min(255, tone[2] * l);
    }
  };
  const tone = () => {
    const p = rnd();
    if (p < 0.075) { const v = rnd(0.7, 1); return [128 * v, 86 * v, 70 * v]; }     // brick
    if (p < 0.24) { const v = rnd(0.8, 1.05); return [176 * v, 164 * v, 142 * v]; } // plaster, limestone
    if (p < 0.32) { const v = rnd(0.7, 1); return [70 * v, 66 * v, 62 * v]; }       // tar, burnt
    const v = rnd(96, 158); return [v * 1.02, v * 0.985, v * 0.93];                 // concrete
  };
  for (const [n, a, b] of [[90, 20, 34], [340, 9, 18], [1100, 4, 8.5], [1500, 2, 4]]) for (let i = 0; i < n; i++) stone(Math.floor(rnd(0, W)), Math.floor(rnd(0, W)), rnd(a, b) * k, tone());
  _tex = new THREE.DataTexture(px, W, W, THREE.RGBAFormat);
  _tex.colorSpace = THREE.SRGBColorSpace; _tex.wrapS = _tex.wrapT = THREE.RepeatWrapping;
  _tex.magFilter = THREE.LinearFilter; _tex.minFilter = THREE.LinearMipmapLinearFilter; _tex.generateMipmaps = true; _tex.anisotropy = 4; _tex.needsUpdate = true;
  return _tex;
}

const NOISE = /* glsl */`
float rubHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rubNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rubHash(i), rubHash(i + vec2(1., 0.)), f.x), mix(rubHash(i + vec2(0., 1.)), rubHash(i + vec2(1., 1.)), f.x), f.y); }
`;
const WORLD = /* glsl */`
  vec4 rubW = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    rubW = instanceMatrix * rubW;
  #endif
  vRubP = ( modelMatrix * rubW ).xyz;
`;
// Darker where it meets the ground, and dust on what faces up
const SETTLED = /* glsl */`
  { vec3 rubN = inverseTransformDirection( normal, viewMatrix );
    float rubG = rubNoise( vRubP.xz * 1.7 + vRubP.y * 1.3 ) * 0.6 + rubNoise( vRubP.xz * 6.1 - vRubP.y * 4.3 ) * 0.4;
    diffuseColor.rgb = mix( diffuseColor.rgb, uDust * ( 0.72 + 0.5 * rubG ), clamp( uDustK * ( 0.42 + 0.58 * smoothstep( -0.25, 0.8, rubN.y ) ) * ( 0.7 + 0.6 * rubG ), 0.0, 0.9 ) );
    diffuseColor.rgb *= mix( 0.5, 1.0, smoothstep( 0.0, 1.1, vRubP.y ) ); }
`;

/** Pieces of buildings lying still: dusty, dark underneath. tile: how often a repeating wall picture (brick, stone) goes
 *  into the size it was made for: a piece is drawn several times life size, and its bricks must not be. */
export function dustyMaterial(m, { tile = 1, dust = 0.75 } = {}) {
  const u = { uTile: { value: tile }, uDust: { value: DUST }, uDustK: { value: dust } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTile;\nvarying vec3 vRubP;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv *= uTile;\n#endif\n#ifdef USE_NORMALMAP\n vNormalMapUv *= uTile;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + WORLD);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDust;\nuniform float uDustK;\nvarying vec3 vRubP;' + NOISE)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SETTLED);
  };
  m.customProgramCacheKey = () => 'rubble-dusty';
  return m;
}

/** The heaps: broken masonry laid over the mound from above, plain broken concrete on the slabs lying in it
 *  (attribute aMound: 1 on the mound, 0 on a slab, a chunk or a beam). */
export function heapMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map: rubbleTexture() });
  const u = { uDust: { value: DUST }, uDustK: { value: 0.42 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMound;\nvarying float vMound;\nvarying vec3 vRubP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + WORLD + '\n vMound = aMound;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDust;\nuniform float uDustK;\nvarying float vMound;\nvarying vec3 vRubP;' + NOISE)
      // (laid on from above, or from the side where the face is steep: from above alone it ran down the sides in streaks)
      .replace('#include <map_fragment>', `vec3 rubFace = abs( normalize( cross( dFdx( vRubP ), dFdy( vRubP ) ) ) );
        vec2 rubUv = rubFace.y > 0.62 ? vRubP.xz : rubFace.x > rubFace.z ? vRubP.zy : vRubP.xy;
        vec3 rubT = textureGrad( map, rubUv * 0.13, dFdx( vRubP.xz + vRubP.y ) * 0.13, dFdy( vRubP.xz + vRubP.y ) * 0.13 ).rgb;
        diffuseColor.rgb *= mix( vec3( 0.85 + 0.9 * rubT.g ), rubT * 2.7, vMound );`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + SETTLED);
  };
  m.customProgramCacheKey = () => 'rubble-heap';
  return m;
}
