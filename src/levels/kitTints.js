// The Loop's towers come from a small kit, and a street of them showed one stone and one window pattern again and again. Each
// building of the kit gets a stone of its own here: limestone, buff, brick, grey granite, dark bronze. It is worked out in the
// shader from how the model was stretched to its lot (the lengths of its matrix's columns), so it needs no draw, no material and
// no program more, it is the same on the far twin, on a carved shell and on a piece that leans or falls, and a landmark, which is
// only ever scaled evenly, keeps its own colours. Only on instanced models with lit windows (an emissive map).
import * as THREE from 'three';

let plain = null;
const ON = '#ifdef USE_EMISSIVEMAP\n', OFF = '\n#endif\n';
/** Call before a level's materials compile: true for Chicago, false for any other. */
export function kitTints(on) {
  const C = THREE.ShaderChunk, keys = ['color_pars_vertex', 'color_vertex', 'color_pars_fragment', 'color_fragment'];
  if (!plain) { if (!on) return; plain = Object.fromEntries(keys.map((k) => [k, C[k]])); }
  for (const k of keys) C[k] = plain[k];
  if (!on) return;
  C.color_pars_vertex += OFF.slice(0, 1) + ON + 'varying vec3 vKit;' + OFF;
  C.color_vertex += '\n' + ON + `vKit = vec3( 1.0 );
#ifdef USE_INSTANCING
{
  vec3 kS = vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
  float kA = kS.x / max( kS.y, 1e-5 ), kB = kS.z / max( kS.y, 1e-5 );
  float kOn = smoothstep( 0.004, 0.02, abs( kA - 1.0 ) + abs( kB - 1.0 ) );
  float kR = fract( kA * 7.31 + kB * 11.17 ), kQ = fract( kA * 17.3 - kB * 5.9 );
  vec3 kT = kR < 0.2 ? vec3( 1.12, 1.05, 0.93 ) : kR < 0.38 ? vec3( 1.06, 0.93, 0.76 ) : kR < 0.54 ? vec3( 0.98, 0.72, 0.6 ) : kR < 0.72 ? vec3( 0.82, 0.88, 0.95 ) : kR < 0.86 ? vec3( 0.66, 0.64, 0.64 ) : vec3( 1.0 );
  vKit = mix( vec3( 1.0 ), kT * ( 0.9 + 0.2 * kQ ), kOn );
}
#endif` + OFF;
  C.color_pars_fragment += '\n' + ON + 'varying vec3 vKit;' + OFF;
  C.color_fragment += '\n' + ON + 'diffuseColor.rgb *= vKit;' + OFF;
}
