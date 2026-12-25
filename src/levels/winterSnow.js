// Snow on a city that was built for summer (Winter Chicago: game.js LEVELS chicago_winter): no new models, a term in the
// shared lit shader (look.js) that whitens whatever faces up. It is compiled only into materials that carry the LOOK_SNOW
// define, and only a winter city gives them that; the text itself goes into three's shaders the first time a winter city is
// built, so a session that never sees one links the very shaders it always did.
//
// Snow lies on what the building's own surface was when it was built: a piece that breaks off keeps its snow where it was,
// a ceiling seen from below, a room and a broken face have none. No uniforms (three keeps one set of them per material for
// all its programs: a new one would be missing when the material goes back to its summer program), no geometry, no draws.
import * as THREE from 'three';
import { DUST } from '../rubbleLook.js';

// LOOK_SNOW 1: roofs, cars, lamps, whatever stands there. 2: the ground family (chicagoMaterials.js; its chiKind says lawn,
// paving, asphalt and the paint on it, tree)
const SNOW_GLSL = `
#if defined( LOOK_SNOW ) && defined( STANDARD ) && defined( USE_FOG )
{
  #ifdef KAIJU_CARVE
    // (where it was built, and which way it faced there; toward the eye, so a ceiling from below faces down)
    vec3 snP = vCarveW;
    float snU = normalize( cross( dFdx( vCarveW ), dFdy( vCarveW ) ) ).y;
  #else
    vec3 snP = vLookW;
    float snU = inverseTransformDirection( nonPerturbedNormal, viewMatrix ).y;
  #endif
  float snA = lookNoise( snP.xz * 0.19 + 3.7 ), snB = 0.5, snF = 0.5, snX = length( fwidth( snP.xz ) );
  #if LOOK_Q > 0
    snB = mix( 0.5, lookNoise( snP.xz * 1.7 + 11.0 ), clamp( 1.5 - snX, 0.0, 1.0 ) );
  #endif
  float snN = snA * 0.62 + snB * 0.38, snC = 1.0, snD = 0.0, snE = 0.12; // cover, dirt, how soft its edge is
  #if LOOK_SNOW == 2
    // (paving: trodden, grey where it is thin. The kerb and the sea wall: a bank. Asphalt: ploughed, and a film of salt and
    // frost on what is bare)
    if ( chiKind > 0.5 && chiKind < 1.5 ) { float bank = step( 0.5, chiWear ); snC = mix( 0.62, 1.0, bank ); snD = 0.16 * ( 1.0 - bank ); snE = 0.09; }
    else if ( chiKind > 1.5 && chiKind < 2.5 ) { snC = 0.46; snD = 0.30; snE = 0.05; }
  #endif
  #if LOOK_SNOW > 1 && LOOK_Q > 0
    if ( snC < 0.99 ) {
      snF = mix( 0.5, lookNoise( snP.xz * 6.3 + 29.0 ), clamp( 1.4 - snX * 4.0, 0.0, 1.0 ) );
      snN = snA * 0.46 + snB * 0.30 + snF * 0.24;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.30, 0.33, 0.39 ), ( 0.20 + 0.34 * snB ) * step( 0.5, snU ) );
    }
  #endif
  float sn = smoothstep( 0.42, 0.72, snU + ( snB - 0.5 ) * 0.22 ) * smoothstep( 1.02 - snC - snE, 1.02 - snC + snE, snN );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.64, 0.69, 0.77 ), vec3( 0.80, 0.83, 0.87 ), 0.35 + 0.65 * snA ) * ( 1.0 - 0.7 * snD ), sn );
  roughnessFactor = mix( roughnessFactor, 0.93, sn );
  metalnessFactor *= 1.0 - sn;
  totalEmissiveRadiance *= 1.0 - sn;
  normal = normalize( mix( normal, nonPerturbedNormal, 0.8 * sn ) );
  #if LOOK_Q > 1
    // (drifts: the wind has been over it. The low light finds them)
    if ( sn > 0.05 && snX < 1.2 ) {
      vec2 snQ = vec2( snP.x * 0.83 - snP.z * 0.56, ( snP.x * 0.56 + snP.z * 0.83 ) * 2.1 ) * 0.42;
      float snH = lookNoise( snQ ) + 0.35 * snB, snHx = lookNoise( snQ + vec2( 0.16, 0.0 ) ) + 0.35 * snB, snHz = lookNoise( snQ + vec2( 0.0, 0.16 ) ) + 0.35 * snB;
      vec3 snT = vec3( ( snH - snHx ) * 0.83 + ( snH - snHz ) * 0.56, 0.0, ( snHx - snH ) * 0.56 + ( snH - snHz ) * 0.83 ) * ( 1.9 * sn * ( 1.0 - smoothstep( 0.3, 1.2, snX ) ) );
      normal = normalize( normal + ( viewMatrix * vec4( snT, 0.0 ) ).xyz );
    }
  #endif
  lkN = inverseTransformDirection( normal, viewMatrix );
}
#endif
`;

let _on = false, _installed = false;
const _snowed = new Set();              // the materials that carry the define now
const _dust = DUST.clone(), WINTER_DUST = new THREE.Color(0xb4bcc8);
// (the ring's mat, posts and screens are swept, a police car's lamps are hot; the water, the signals' lenses, the crowd and the rubble
// have shaders of their own)
const NOT_NAMED = /^(arena_(?!struct)|lightbar_)/, NOT_KEYED = /^(chi-water|chi-signal|fest|rubble)/;

export const snowOn = () => _on;
/** A winter city is about to be built, or another one: true when that is a change (city.js forgetPieceKeys then). */
export function setSnow(on) {
  on = !!on;
  if (on && !_installed) { _installed = true; THREE.ShaderChunk.emissivemap_fragment += SNOW_GLSL; }
  if (on === _on) return false;
  _on = on;
  DUST.copy(on ? WINTER_DUST : _dust);  // (what settles on wreckage: snow with the dust in it)
  if (!on) {
    for (const m of _snowed) { const { LOOK_SNOW, ...rest } = m.defines || {}; m.defines = rest; m.needsUpdate = true; }
    _snowed.clear();
  }
  return true;
}
/** Snow for one material (userData.snow: 0 never). Nothing where it is summer, or it has it already. */
export function snowMaterial(m) {
  if (!_on || !m || !m.isMeshStandardMaterial || m.transparent || m.fog === false || m.defines?.LOOK_SNOW !== undefined) return;
  const k = m.userData.snow ?? (m.userData.chicagoWeather ? 2 : 1);
  if (!k || NOT_NAMED.test(m.name || '') || NOT_KEYED.test(m.customProgramCacheKey())) return;
  m.defines = { ...m.defines, LOOK_SNOW: k };
  m.needsUpdate = true;
  _snowed.add(m);
}
/** ...for everything that stands under root. */
export function dressSnow(root) {
  if (!_on) return;
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.rubblePool || o.userData.vfxPool || o.userData.festivalPeople) return;
    for (const m of [].concat(o.material || [])) snowMaterial(m);
  });
}
/** (tests) how many materials have it */
export const snowCount = () => _snowed.size;
export { SNOW_GLSL };
