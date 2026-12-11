// What the renderer pays per pixel, without changing the picture.
//
//  cutLightCost()     point lights that add nothing to a pixel are not shaded for it
//
// three comes from a CDN and is pinned (index.html's import map), so it is patched at run
// time, and left as it was when what the patch expects is not there.
import * as THREE from 'three';

// ---------------------------------------------------------------- point lights
/** Every lit pixel ran the whole surface shader for each of the 8 point lights (the 5 pooled effect
 *  lights, nearly always dark, and the 3 neons with a 46 u reach), though a dark or out-of-reach
 *  light adds exactly nothing. Skipped, they cost the distance test alone: 4K Tokyo, RTX 4060: GPU
 *  12.5 -> 10.8 ms on the heavy headings. As a loop rather than the eight copies three unrolls: with
 *  the test in each, eight copies were a third faster again to run and 10% slower to link (each link
 *  is a wait behind the loading screen, or a freeze); the loop links 18% faster than stock.
 *  Before anything compiles, and before look.js patches the same chunk. */
export function cutLightCost() {
  const C = THREE.ShaderChunk, src = C.lights_fragment_begin;
  const a = src.indexOf('#pragma unroll_loop_start'), end = '#pragma unroll_loop_end', b = src.indexOf(end);
  const unrolled = src.slice(a, b + end.length);
  const call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  if (a < 0 || b < a || !unrolled.includes('NUM_POINT_LIGHTS') || !unrolled.includes('getPointLightInfo( pointLight, geometryPosition, directLight );') || !unrolled.includes(call)) {
    console.warn('[renderPerf] lights_fragment_begin has changed: point lights as three shades them');
    return;
  }
  C.lights_fragment_begin = src.slice(0, a) + `#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	${unrolled}
	#else
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		if ( directLight.visible ) {
			${call}
		}
	}
	#endif` + src.slice(b + end.length);
}
