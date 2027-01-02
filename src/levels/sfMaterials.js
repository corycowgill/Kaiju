// San Francisco surfaces and facades (called by src/levels/sf.js).
// Chicago's shared terrain shader family with the West Coast ground maps Seattle introduced
// (assets/textures/seattle_*: asphalt, sidewalk, lawn, plaza, park path, rock, timber pier deck, beach)
// and San Francisco's trees (sfLandscape.js). No per-material onBeforeCompile variants on building
// materials (they split shader programs past the smoke test's budget).
import * as THREE from 'three';
import { assetURL, reportLoadError, PictureLoader } from '../assetCache.js';
import { chicagoGround, tickChicagoMaterials } from './chicagoMaterials.js';
import { createSfTrees as createTrees } from './sfLandscape.js';

const textures = new Map(), loader = new PictureLoader();
function texture(file, color = false) {
  const key = file + color; if (textures.has(key)) return textures.get(key);
  const t = loader.load(assetURL('./assets/textures/' + file), undefined, undefined,
    () => reportLoadError('SfSurface', file, new Error('texture load failed')));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, t); return t;
}
// Map set per kind (assets/textures/seattle_<name>_color.jpg / _normal.png / _roughness.png, shared with Seattle;
// sf-design), on Chicago's shared terrain program (same shader, world-space tiling).
// 'pier' = the timber pier deck, 'beach' = the pebble shore (Alki / the sculpture park beach).
const SF_MAPS = { asphalt: 'asphalt', pavement: 'sidewalk', lawn: 'lawn', grass: 'lawn', plaza: 'plaza', gravel: 'park_path', rock: 'rock', pier: 'pierdeck', beach: 'beach' };
const TINT = { lawn: 0xffffff, grass: 0xe4ecd6, gravel: 0xffffff, pavement: 0xffffff, plaza: 0xffffff, rock: 0xffffff, asphalt: 0xffffff, pier: 0xffffff, beach: 0xffffff };

/** Ground surface: kind 'grass' | 'lawn' | 'pavement' | 'plaza' | 'asphalt' | 'gravel' (park paths) | 'rock' | 'pier' | 'beach'. */
export function sfGround(material, kind, wear = 0) {
  const k = kind === 'lawn' ? 'grass' : ['gravel', 'marble', 'plaza', 'rock', 'pier', 'beach'].includes(kind) ? 'pavement' : kind;
  chicagoGround(material, k, wear);
  const own = SF_MAPS[kind];
  if (own) {
    material.map = texture(`seattle_${own}_color.jpg`, true);
    material.normalMap = texture(`seattle_${own}_normal.png`);
    material.roughnessMap = texture(`seattle_${own}_roughness.png`);
    if (material.normalScale) material.normalScale.set(0.3, 0.3);
  }
  if (TINT[kind] !== undefined) material.color.setHex(TINT[kind]);
  material.name = 'SF ' + kind + (wear ? ' worn' : '');
  return material;
}

/** What a wall is made of, close to: the pictures of the named houses are 128 by 256 for a whole front, which is a blur at two
 *  units. Courses of brick on what is red, of stone or siding on the rest, and a grain over both, worked out from where the wall
 *  stands; the panes are left alone. It fades out a few houses off, where the picture is enough. One function for all of them: one program. */
function wallGrain(sh) {
  sh.vertexShader = 'varying vec3 vWallP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vWallP = (modelMatrix * wp).xyz; }`);
  sh.fragmentShader = `varying vec3 vWallP;
    float wgH(vec2 p){p=mod(p,vec2(251.0,239.0));p=fract(p*vec2(0.12334,0.45621)+0.137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float wgN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(wgH(i),wgH(i+vec2(1,0)),f.x),mix(wgH(i+vec2(0,1)),wgH(i+vec2(1,1)),f.x),f.y);}
    ` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 wdx = dFdx(vWallP), wdy = dFdy(vWallP); float wd = length(vViewPosition);
      vec3 wc = cross(wdx, wdy); float wl = length(wc);
      if (wd < 15.0 && wl > 1e-14) { // (a sliver of a triangle has no direction: a number that is none is a black screen once the glow has spread it)
        vec3 wn = wc / wl; float px = max(length(wdx), length(wdy)) + 1e-6, near = 1.0 - smoothstep(6.0, 15.0, wd);
        vec2 q = abs(wn.y) > 0.6 ? vWallP.xz : vec2(dot(vWallP.xz, vec2(-wn.z, wn.x) / max(length(wn.xz), 1e-4)), vWallP.y);
        float wall = smoothstep(0.025, 0.09, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * near;
        float g = wgN(q * 9.0) * 0.4 + wgN(q * 41.0) * 0.32 * (1.0 - smoothstep(0.3, 0.8, px * 41.0)) + wgN(q * 170.0) * 0.28 * (1.0 - smoothstep(0.3, 0.8, px * 170.0));
        diffuseColor.rgb *= 1.0 + (g - 0.42) * 0.36 * wall;
        if (abs(wn.y) < 0.6) {
          float red = step(1.45, diffuseColor.r / max(diffuseColor.g, 0.004)); vec2 b = mix(vec2(0.19, 0.062), vec2(0.056, 0.021), red), c = vec2(q.x / b.x, q.y / b.y); c.x += 0.5 * mod(floor(c.y), 2.0);
          vec2 u = fract(c), e = px / b, k = min(u, 1.0 - u); float s = 1.0 - smoothstep(0.22, 0.6, e.y);
          float j = max(1.0 - smoothstep(0.05, 0.05 + e.y, k.y), 1.0 - smoothstep(0.05 * b.y / b.x, 0.05 * b.y / b.x + e.x, k.x));
          diffuseColor.rgb *= 1.0 + ((wgH(floor(c)) - 0.5) * mix(0.08, 0.3, red) - j * mix(0.16, 0.3, red)) * wall * s;
        }
      }
    }`);
}
const _grainKey = () => 'sf-wall-grain';

/** Generic-kit / landmark building material (file: the GLB's file name): PBR response only; grain: and what the wall is made of, close to. */
export function sfFacade(material, file, grain = false) {
  if (!material.isMeshStandardMaterial || material.userData.sfFacade) return;
  material.userData.sfFacade = true;
  if (grain && /^heroes\//.test(file)) { material.onBeforeCompile = wallGrain; material.customProgramCacheKey = _grainKey; material.needsUpdate = true; }
  const glass = /glass|curtain|window/i.test(material.name);
  material.roughness = glass ? 0.35 : Math.max(material.roughness, /roof/i.test(material.name) ? 0.8 : 0.7);
  material.metalness = 0;
  material.emissiveIntensity = Math.min(material.emissiveIntensity, 0.25);
}
/** Per frame (world time). */
export function tickSfMaterials(time) { tickChicagoMaterials(time); }
/** Park / street tree factory: (x, z, scale, kind) => Object3D (sfLandscape.js: scale 0.8 = true size). */
export function createSfTrees(K, lite = false, glb = true) { return createTrees(K, lite, glb); }
/** San Francisco water colours on the shared water material's uniforms: the Bay: grey-green tidal water, paler and siltier toward the shore. */
export function sfWater(WU) {
  WU.uDeep.value.setHex(0x23424a); WU.uMid.value.setHex(0x30545a);
  WU.uShallow.value.setHex(0x44686c); WU.uShore.value.setHex(0x5c7a78);
  WU.uRiver.value.setHex(0x1a2c34); WU.uRiverEdge.value.setHex(0x26383e);
  WU.uSky.value.setHex(0xc4d6ea);
  WU.uWaveAmp.value = 0.24;
}
