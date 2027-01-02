// Torn buildings: a kaiju rips a piece out of a building too big to lift, and
// the building keeps the wound.
//   snap   a tower (taller than PROP_TUNE.maxH): a section about the kaiju's
//          own height comes out above a short stump, and everything above it
//          drops onto the stump, leaning a little more each time. The tower
//          gets shorter with every tear; the last section brings it down.
//   bite   a wide building (a stadium, a museum): a kaiju-sized block comes
//          out of the wall nearest the kaiju, all the way up. The third bite
//          brings the rest down.
// How it is drawn: no new models. The lit and depth shaders of three itself
// carry a small addition (installed below, when this module loads, before
// anything compiles) that can discard what lies inside / outside up to three
// boxes given in a building's ORIGINAL world space; it is compiled only into
// materials that carry the KAIJU_CARVE define. A torn building leaves the
// city's shared instanced meshes and is drawn as a few one-instance copies of
// its own meshes with cloned materials (the define, and their own boxes):
// the standing parts and the chunk are the same model seen
// through complementary boxes, each with its own rigid transform, so the piece
// in the kaiju's hands is exactly the piece missing from the building. The box
// edges jog by blocks (broken storeys) and the surface chars toward them.
// Driven by props.js (tear) and spots.js (update / onDestroyed / dispose).
// OWNER: spots.
import * as THREE from 'three';
import { buildingKey } from '../online/protocol.js';
import { originalMatrix } from '../online/buildings.js';

export const CARVE_TUNE = {
  stump: 6,          // u of a snapped tower left under the break
  seg: 30,           // length of the section snapped out (about a kaiju's height)
  minTop: 12,        // less than this left above the section: it is the last one, the tower falls
  bite: 11,          // half-size (x, z) of the block bitten out of a wide building
  bites: 3,          // the wide building falls with this bite
  minBiteH: 4,       // a wide building lower than this is not worth a bite
  dropDelay: 0.34, dropT: 0.62,   // the top hangs, then falls onto the stump
  lean: 0.085, maxLean: 0.2,      // rad more lean per tear / in all
  sink: 1.2,         // u the top settles into the stump each time
  maxWounded: 8,     // more torn buildings than this standing: the oldest gives way
  smoke: 16,         // s a fresh wound smokes
};

const BIG = 1e5;
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _ax = new THREE.Vector3();
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// ------------------------------------------------------------------ the shader addition
// (the boxes: nine numbers as the shader takes them, and a Vector3's ways of writing them. As three Vector3 each, three
// laid them out anew for every broken building on every change of material: half a millisecond a frame in New York)
class CarveBox {
  constructor(a, o) { this.a = a; this.o = o; }
  get x() { return this.a[this.o]; }
  get y() { return this.a[this.o + 1]; }
  get z() { return this.a[this.o + 2]; }
  set(x, y, z) { const a = this.a, o = this.o; a[o] = x; a[o + 1] = y; a[o + 2] = z; return this; }
  setScalar(s) { return this.set(s, s, s); }
  copy(v) { return this.set(v.x, v.y, v.z); }
  toArray() { return [this.x, this.y, this.z]; }
  fromArray(v) { return this.set(v[0], v[1], v[2]); }
}
/** A uniform vec3[3]. value: what three uploads; at[i]: the i-th corner, to read and write. */
const corners = (s) => { const value = new Float32Array(9).fill(s); return { value, at: [0, 3, 6].map((o) => new CarveBox(value, o)) }; };
const mkU = () => ({
  uCarveGlow: { value: 0 }, // embers along the break, 0..1
  uCarveMode: { value: 0 }, // 0 off | 1 discard inside the boxes | 2 keep inside box 0 (and still discard inside boxes 1, 2) (2.25: as 2, a low foot, little soot) | 3 nothing cut: sooted wreckage | 4 keep the cells of the mask that carry this piece's id (city.js, a building's structure)
  // mode 4: the building's grid of structural cells as a texture (a level a row, x + nx * z along it; r: the id of the piece
  // the cell belongs to, 0 gone; g: how near a break it is), and where the grid sits
  uCarveMask: { value: null },
  uCarveG0: { value: new THREE.Vector4() },   // the grid's middle at its foot (x, y, z), and this piece's id
  uCarveG1: { value: new THREE.Vector4(1, 0, 1, 1) },   // cos and sin of the lot's turn, cells along x and z
  uCarveG2: { value: new THREE.Vector4(1, 1, 1, 1) },   // 1 / a cell's size (x, y, z), levels
  // what stands of a tower whose steel is giving is drawn through the bend of it (steelFrame.js bendOf): how far each corner
  // of a coarse lattice over the building is from where it was built, a texel a corner; and the lattice's cells, and whether it is on
  uCarveBend: { value: null },
  uCarveBN: { value: new THREE.Vector4(1, 1, 1, 0) },
  uCarveMin: corners(BIG),
  uCarveMax: corners(-BIG),
});
// (aPiece: a loose piece of a building's own number, plus a thousand, and its glow; or, once it has come down, when that was,
// plus LANDED. All the pieces of one building share one material: with one each, everything the lights and the fog are was sent
// again for every piece, every frame)
/** What is added to the time a piece came down at, to tell it from a glow (0..1). */
export const LANDED = 10;
const _clock = { value: 0 };
/** The colour of the dust on them (city.js gives it the one all its rubble has). */
export const carveDust = { value: new THREE.Color(0x978d80) };
/** Game time, for the dust that settles on what has come down: a replay that turns it back finds the pieces clean again. */
export function carveTick(now) { _clock.value = now; }
const VERT_HEAD = `#ifdef KAIJU_CARVE
attribute vec2 aPiece;
varying vec3 vPiece; // its number, its glow, and how much dust lies on it (0..1)
uniform float uCarveT;
varying vec3 vCarveW;
uniform highp sampler2D uCarveBend;
uniform vec4 uCarveBN;
uniform vec4 uCarveG0;
uniform vec4 uCarveG1;
uniform vec4 uCarveG2;
vec3 carveBendAt( ivec3 g, ivec3 n ) { return texelFetch( uCarveBend, ivec2( g.x + ( n.x + 1 ) * g.z, g.y ), 0 ).xyz; }
vec3 carveBend( vec3 w ) {
	vec3 r = w - uCarveG0.xyz, n = uCarveBN.xyz;
	vec3 u = clamp( vec3( uCarveG1.x * r.x - uCarveG1.y * r.z, r.y, uCarveG1.y * r.x + uCarveG1.x * r.z ) * uCarveG2.xyz / vec3( uCarveG1.z, uCarveG2.w, uCarveG1.w ) + vec3( 0.5, 0.0, 0.5 ), 0.0, 1.0 ) * n;
	ivec3 m = ivec3( n + 0.5 ), g = min( ivec3( u ), m - 1 );
	vec3 f = u - vec3( g );
	vec3 d = mix( mix( mix( carveBendAt( g, m ), carveBendAt( g + ivec3( 1, 0, 0 ), m ), f.x ), mix( carveBendAt( g + ivec3( 0, 0, 1 ), m ), carveBendAt( g + ivec3( 1, 0, 1 ), m ), f.x ), f.z ),
		mix( mix( carveBendAt( g + ivec3( 0, 1, 0 ), m ), carveBendAt( g + ivec3( 1, 1, 0 ), m ), f.x ), mix( carveBendAt( g + ivec3( 0, 1, 1 ), m ), carveBendAt( g + ivec3( 1, 1, 1 ), m ), f.x ), f.z ), f.y );
	return vec3( uCarveG1.x * d.x + uCarveG1.y * d.z, d.y, uCarveG1.x * d.z - uCarveG1.y * d.x );
}
#endif
`;
const VERT_MAIN = `
#ifdef KAIJU_CARVE
	vPiece = vec3( aPiece, 0.0 );
	if ( aPiece.y > 5.0 ) { vPiece.z = smoothstep( 0.0, 2.2, uCarveT + ${LANDED.toFixed(1)} - aPiece.y ); vPiece.y = mix( 0.8, 0.2, vPiece.z ); }
	#ifdef USE_INSTANCING
		vCarveW = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
	#else
		vCarveW = position;
	#endif
#endif
`;
// (the walls go where the steel carries them; which cell a fragment is in is still told by where it was built. Loose pieces have
// a body of their own, and are as stiff as ever)
const VERT_BEND = `
#ifdef KAIJU_CARVE
	if ( uCarveBN.w > 0.5 && aPiece.x < 500.0 ) {
		vec3 carveB = carveBend( vCarveW );
		#ifdef KAIJU_CARVE_ROOMS
			// (a wall is a few great triangles and stays flat between its corners; the rooms behind it are fine enough to follow
			// every kink, and their floors came out through it. They draw in a little, the more it is bent)
			carveB.xz -= ( vCarveW.xz - uCarveG0.xz ) * min( 0.14, 0.1 * length( carveB ) );
		#endif
		#ifdef USE_INSTANCING
			transformed += inverse( mat3( instanceMatrix ) ) * carveB;
		#else
			transformed += carveB;
		#endif
	}
#endif
`;
const FRAG_HEAD = `
#ifdef KAIJU_CARVE
uniform float uCarveMode;
uniform float uCarveGlow;
uniform vec3 uCarveMin[ 3 ];
uniform vec3 uCarveMax[ 3 ];
uniform sampler2D uCarveMask;
uniform vec4 uCarveG0;
uniform vec4 uCarveG1;
uniform vec4 uCarveG2;
uniform vec3 uCarveDust;
uniform float uCarveT;
varying vec3 vPiece;
varying vec3 vCarveW;
float carveH( vec2 p ) { return fract( sin( dot( floor( p ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float carveN( vec2 p ) { vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( carveH( p ), carveH( p + vec2( 1.0, 0.0 ) ), f.x ), mix( carveH( p + vec2( 0.0, 1.0 ) ), carveH( p + 1.0 ), f.x ), f.y ); }
float carveD( vec3 p, vec3 a, vec3 b ) { vec3 d = max( a - p, p - b ); return max( d.x, max( d.y, d.z ) ); }
#endif
`;
const FRAG_MAIN = `
#ifdef KAIJU_CARVE
	float carveShade = 1.0;
	float carveEmber = 0.0;
	float carveGrey = 0.0;
	float carveDust = 0.0;
	// (no power: a piece that has come loose, the foot of a building that is down, and what else of it is left: box 0, which
	// the cells have no use for, tells since when. A torn building that stands keeps its lights)
	float carveDown = uCarveMode > 3.5 ? uCarveT - uCarveMin[ 0 ].x : - 1.0;
	bool carveDead = uCarveG0.w > 1.5 || vPiece.x > 1001.5 || carveDown > 0.0;
	#ifdef KAIJU_CARVE_ROOMS
	// (rooms are laid out by whole cells, and drawn where there is building: the mask's a, by where they are, not by the jog of a break)
	if ( uCarveMode > 1.5 ) {
		vec3 ar = vCarveW - uCarveG0.xyz, ad = vec3( uCarveG1.z, uCarveG2.w, uCarveG1.w );
		vec3 ac = clamp( floor( vec3( uCarveG1.x * ar.x - uCarveG1.y * ar.z, ar.y, uCarveG1.y * ar.x + uCarveG1.x * ar.z ) * uCarveG2.xyz + vec3( ad.x * 0.5, 0.0, ad.z * 0.5 ) ), vec3( 0.0 ), ad - 1.0 );
		if ( texture2D( uCarveMask, ( vec2( ac.x + ac.z * ad.x, ac.y ) + 0.5 ) / vec2( ad.x * ad.z, ad.y ) ).a < 0.5 ) discard;
	}
	#endif
	if ( uCarveMode > 3.5 ) {
		// a piece of a building's structure: the cells of the grid that carry its id. The break between two cells jogs by
		// blocks (the same on both sides of it: both pieces look the same cell up), and the wall chars toward it
		// (two sizes of block: bays and groups of storeys, then single storeys and mullions; a floor breaks along its own line,
		// so the jog up and down goes by whole storeys)
		// (as much as the cells are big: a third of a cell at most, or a fine grid's pieces would dissolve into each other)
		float cj = clamp( 0.36 / max( uCarveG2.x, uCarveG2.z ), 0.22, 1.0 );
		// (in the lot's own frame: blocks laid along the walls. In the world's, a turned building broke in diamonds)
		vec3 cr = vCarveW - uCarveG0.xyz;
		vec3 cl = vec3( uCarveG1.x * cr.x - uCarveG1.y * cr.z, cr.y, uCarveG1.y * cr.x + uCarveG1.x * cr.z ) + 200.0;
		// (and smaller blocks on a finer grid; over them a slow slant, so that no edge runs dead level or plumb for long)
		vec3 cw = cl * clamp( max( uCarveG2.x, uCarveG2.z ), 1.0, 1.9 );
		vec3 cq = cl - 200.0 + cj * ( ( vec3( carveH( cw.yz * 0.42 + 3.0 ), carveH( cw.xz * 0.5 ), carveH( cw.xy * 0.42 + 9.0 ) ) - 0.5 ) * vec3( 1.9, 1.5, 1.9 )
			+ ( vec3( carveH( cw.yz * 1.7 + 11.0 ), carveH( cw.xz * 1.9 + 5.0 ), carveH( cw.xy * 1.7 + 2.0 ) ) - 0.5 ) * vec3( 0.7, 0.5, 0.7 )
			+ 0.75 * vec3( sin( cw.y * 1.31 + cw.z * 0.83 ), 0.7 * sin( cw.x * 0.97 + cw.z * 1.19 ), sin( cw.y * 1.13 + cw.x * 0.71 + 2.0 ) ) );
		vec3 cdim = vec3( uCarveG1.z, uCarveG2.w, uCarveG1.w );
		#ifndef KAIJU_CARVE_ROOMS
		// (in a great hall, 64 in b, the model has nothing of its own, but the roof close over it: buildingInteriors.js hallClear)
		if ( uCarveMode > 4.2 ) {
			vec3 ch = clamp( floor( ( cl - vec3( 200.0, 199.9, 200.0 ) ) * uCarveG2.xyz + vec3( cdim.x * 0.5, 0.0, cdim.z * 0.5 ) ), vec3( 0.0 ), cdim - 1.0 );
			if ( texture2D( uCarveMask, ( vec2( ch.x + ch.z * cdim.x, ch.y ) + 0.5 ) / vec2( cdim.x * cdim.z, cdim.y ) ).b > 0.24 ) discard;
		}
		#endif
		vec3 cg = cq * uCarveG2.xyz + vec3( cdim.x * 0.5, 0.0, cdim.z * 0.5 );
		vec3 cc = clamp( floor( cg ), vec3( 0.0 ), cdim - 1.0 );
		vec4 cm = texture2D( uCarveMask, ( vec2( cc.x + cc.z * cdim.x, cc.y ) + 0.5 ) / vec2( cdim.x * cdim.z, cdim.y ) );
		bool pcOwn = vPiece.x > 500.0;
		if ( abs( cm.r * 255.0 - ( pcOwn ? vPiece.x - 1000.0 : uCarveG0.w ) ) > 0.5 ) discard;
		carveDust = pcOwn ? vPiece.z : 0.7 * smoothstep( 0.0, 2.2, carveDown );
		carveGrey = 0.3 * carveDust;
		// (b: which of the cell's six faces are breaks, a bit each: how far this fragment is from the nearest of them)
		float cbits = floor( cm.b * 255.0 + 0.5 );
		vec3 cf = clamp( cg - cc, 0.0, 1.0 );
		vec3 cs = 1.0 / uCarveG2.xyz;
		float ce = 1e3;
		// (which way this face looks: a floor cut level lies all along the break above it, and glowed from wall to wall
		// in orange checks. Only the rim of a face does: the breaks that meet it, not the one it lies in)
		vec3 cn3 = abs( normalize( cross( dFdx( cl ), dFdy( cl ) ) ) );
		float cey = 1e3, cex = 1e3;
		if ( mod( cbits, 2.0 ) >= 1.0 ) ce = min( ce, cf.x * cs.x );
		if ( mod( floor( cbits / 2.0 ), 2.0 ) >= 1.0 ) ce = min( ce, ( 1.0 - cf.x ) * cs.x );
		cex = cn3.x < 0.7 ? ce : 1e3;
		if ( mod( floor( cbits / 4.0 ), 2.0 ) >= 1.0 ) cey = min( cey, cf.y * cs.y );
		if ( mod( floor( cbits / 8.0 ), 2.0 ) >= 1.0 ) cey = min( cey, ( 1.0 - cf.y ) * cs.y );
		ce = min( ce, cey );
		if ( cn3.y < 0.7 ) cex = min( cex, cey );
		cey = 1e3;
		if ( mod( floor( cbits / 16.0 ), 2.0 ) >= 1.0 ) cey = min( cey, cf.z * cs.z );
		if ( mod( floor( cbits / 32.0 ), 2.0 ) >= 1.0 ) cey = min( cey, ( 1.0 - cf.z ) * cs.z );
		ce = min( ce, cey );
		if ( cn3.z < 0.7 ) cex = min( cex, cey );
		#ifdef KAIJU_CARVE_ROOMS
		// (what a break shows and nothing else does: bars, cables, hanging panels: buildingInteriors.js)
		if ( vRoomK > 1.5 && vRoomK < 2.5 && ce > 0.8 ) discard;
		#endif
		// soot toward the break, in flecks of three sizes, and embers in the very edge of it, here and there
		vec2 cn = vec2( cl.x + cl.z * 1.31, cl.y );
		float cs2 = ( carveH( cn * 1.3 ) - 0.5 ) * 0.5 + ( carveH( cn * 4.3 + 3.0 ) - 0.5 ) * 0.4 + ( carveH( cn * 11.0 + 7.0 ) - 0.5 ) * 0.3;
		#ifdef KAIJU_CARVE_ROOMS
		carveShade = 0.72 + 0.28 * smoothstep( 0.0, 0.5, ce + cs2 );
		#else
		carveShade = ( 0.38 + 0.62 * smoothstep( 0.0, 0.4 + 0.9 * cj, ce + cs2 ) ) * ( 1.0 - 0.08 * cm.g );
		#endif
		// (a shell's wall seen from inside is the dark of the building; the rooms themselves, city.js, are drawn from both sides as they are)
		#ifndef KAIJU_CARVE_ROOMS
		if ( ! gl_FrontFacing ) carveShade *= 0.34;
		#endif
		#ifndef KAIJU_CARVE_ROOMS
		carveEmber = ( pcOwn ? vPiece.y : uCarveGlow ) * smoothstep( 0.09, 0.01, cex + ( carveH( cn * 11.0 ) - 0.5 ) * 0.1 ) * step( 0.84, carveH( cn * 0.9 + 5.0 ) ) * ( 0.2 + 0.8 * carveH( cn * 11.0 + 2.0 ) );
		#endif
	} else if ( uCarveMode > 2.5 ) {
		// wreckage that lies in the street (city.js): dust over it, some of the colour gone out of it, soot in patches, a spark
		// here and there (it was painted nearly black, whatever the building had been, and hung with orange squares)
		float cs = carveH( vCarveW.xz * 0.8 + vCarveW.y * 0.6 ) * 0.5 + carveH( vCarveW.xz * 2.6 + vCarveW.y * 2.1 + 5.0 ) * 0.3 + carveH( vCarveW.xy * 5.5 + vCarveW.z * 4.7 ) * 0.2;
		float cu = normalize( cross( dFdx( vCarveW ), dFdy( vCarveW ) ) ).y;
		carveShade = ( 0.5 + 0.42 * smoothstep( 0.2, 0.75, cs ) ) * ( 0.86 + 0.2 * abs( cu ) );
		carveGrey = 0.45;
		carveEmber = 0.5 * uCarveGlow * step( 0.9965, carveH( vCarveW.xz * 9.3 + vCarveW.y * 8.1 ) );
	} else if ( uCarveMode > 0.5 ) {
		#ifdef KAIJU_CARVE_ROOMS
		if ( vRoomK > 1.5 && vRoomK < 2.5 ) discard;
		#endif
		// the broken edge: each face of a box jogs by blocks (storeys, bays), the same on both sides of the break
		vec3 cp = vCarveW + ( vec3( carveH( vCarveW.yz * 0.5 + 3.0 ), carveH( vCarveW.xz * 0.45 ), carveH( vCarveW.xy * 0.5 + 9.0 ) ) - 0.5 ) * vec3( 2.2, 2.6, 2.2 );
		float c0 = carveD( cp, uCarveMin[ 0 ], uCarveMax[ 0 ] );
		float c1 = min( carveD( cp, uCarveMin[ 1 ], uCarveMax[ 1 ] ), carveD( cp, uCarveMin[ 2 ], uCarveMax[ 2 ] ) );
		float ce;
		if ( uCarveMode > 1.5 ) { if ( c0 > 0.0 || c1 < 0.0 ) discard; ce = min( - c0, c1 ); }
		else { ce = min( c0, c1 ); if ( ce < 0.0 ) discard; }
		// (2.25: the foot a fallen building leaves, a unit or two high. Under soot meant for a tower's torn edge, five units
		// deep, all of it was black, walls, floors and all: its own soot is a thin line, and dust lies on it)
		float cfoot = step( 2.1, uCarveMode );
		carveShade = mix( 0.16, 0.5, cfoot ) + mix( 0.84, 0.5, cfoot ) * smoothstep( 0.0, mix( 5.5, 1.0, cfoot ), ce + ( carveH( vCarveW.xz * 1.7 + vCarveW.y * 1.3 ) - 0.5 ) * mix( 2.0, 0.7, cfoot ) );
		carveGrey = 0.3 * cfoot;
		// (a wall seen from inside, where a material draws both sides: the dark of the building's interior. Not the rooms: they are drawn from both sides as they are)
		#ifndef KAIJU_CARVE_ROOMS
		if ( ! gl_FrontFacing ) carveShade *= mix( 0.22, 0.45, cfoot );
		#endif
		// embers in the very edge of an upright break, here and there (they lay a unit and a half deep and on the flat too:
		// the foot of a wall, two units high, was orange checks all over)
		vec3 cn1 = normalize( cross( dFdx( vCarveW ), dFdy( vCarveW ) ) );
		carveEmber = uCarveGlow * smoothstep( 0.2, 0.02, ce + ( carveH( vCarveW.xz * 5.1 + vCarveW.y * 7.3 ) - 0.5 ) * 0.16 ) * step( 0.7, carveH( vCarveW.xz * 1.3 + vCarveW.y * 2.1 ) ) * step( abs( cn1.y ), 0.7 );
	}
#endif
`;
// (before a material's own light is worked out: none without power)
const FRAG_POWER = `
#ifdef KAIJU_CARVE
	if ( carveDead ) totalEmissiveRadiance *= 0.06;
#endif
`;
// (after it, and after the look layer's: dust on a piece that lies in the street, a film on its walls and a coat on what faces up
// now. Nothing under it shines)
const FRAG_DUST = `
#ifdef KAIJU_CARVE
	if ( carveDust > 0.0 ) {
		float cdN = carveN( vCarveW.xz * 0.5 + vCarveW.y * vec2( 0.41, - 0.37 ) ) * 0.45 + carveN( vCarveW.xz * 2.3 + vCarveW.y * vec2( - 1.9, 2.1 ) ) * 0.35 + carveN( vCarveW.xz * 9.1 + vCarveW.y * vec2( 7.7, 6.9 ) ) * 0.2;
		vec3 cdK = vec3( 0.2, 0.36, 0.66 ); // on a wall, on top of that on what lies flat, at most: the windows still show
		#ifdef KAIJU_CARVE_ROOMS
			cdK = vec3( 0.42, 0.55, 0.88 ); // (broken plaster and concrete all through it)
		#endif
		float cdA = carveDust * clamp( ( cdK.x + cdK.y * smoothstep( - 0.1, 0.75, dot( normal, viewMatrix[ 1 ].xyz ) ) ) * ( 0.5 + cdN ), 0.0, cdK.z );
		diffuseColor.rgb = mix( diffuseColor.rgb, uCarveDust * ( 0.72 + 0.5 * cdN ), cdA );
		totalEmissiveRadiance *= 1.0 - cdA;
		#ifdef STANDARD
			roughnessFactor = mix( roughnessFactor, 0.96, cdA );
			metalnessFactor *= 1.0 - cdA;
		#endif
	}
#endif
`;
const FRAG_END = `
#ifdef KAIJU_CARVE
	gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( dot( gl_FragColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * vec3( 1.0, 0.95, 0.88 ), carveGrey ) * carveShade + vec3( 1.0, 0.32, 0.05 ) * carveEmber;
#endif`;
// Into three's own lit and depth shaders, once, at module load (game.js imports the wrestling modules before the
// renderer links anything), under a define only the piece materials below carry. It used to be in every lit and
// depth program behind a uniform, to save the pieces a program of their own; but a shader that may discard cannot
// fill the depth buffer early, so nothing the city draws hid what is behind it until after that was shaded:
// 4K Tokyo, RTX 4060: GPU 9.9 -> 8.0 ms. (The pieces' programs are linked behind the loading screen, city.js
// stageDestruction.)
const CARVE_DEFINE = 'KAIJU_CARVE';
const CARVE_LIBS = ['standard', 'physical', 'lambert', 'phong', 'depth'];
let _installed = false;
function installCarveShader() {
  if (_installed) return;
  _installed = true;
  for (const id of CARVE_LIBS) {
    const L = THREE.ShaderLib[id];
    if (!L || L.fragmentShader.includes(CARVE_DEFINE) || !L.vertexShader.includes('void main() {') || !L.fragmentShader.includes('void main() {')) continue;
    L.vertexShader = VERT_HEAD + L.vertexShader.replace('void main() {', 'void main() {' + VERT_MAIN).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BEND);
    L.fragmentShader = FRAG_HEAD + L.fragmentShader.replace('void main() {', 'void main() {' + FRAG_MAIN)
      .replace('#include <emissivemap_fragment>', FRAG_POWER + '#include <emissivemap_fragment>' + FRAG_DUST)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FRAG_END);
  }
}
installCarveShader();
const _defaultKey = THREE.Material.prototype.customProgramCacheKey;
/** A copy of a building material with its own carve uniforms U. The source's program plus the define: one program for all its pieces. */
function cloneMat(src, U) {
  const c = src.clone();
  c.defines = Object.assign({}, src.defines, { [CARVE_DEFINE]: '' }); // (three's clone() drops a standard material's defines)
  const hook = src.onBeforeCompile;
  c.onBeforeCompile = function (sh, r) { hook.call(src, sh, r); sh.uniforms.uCarveT = _clock; sh.uniforms.uCarveDust = carveDust; sh.uniforms.uCarveMode = U.uCarveMode; sh.uniforms.uCarveGlow = U.uCarveGlow; sh.uniforms.uCarveMin = U.uCarveMin; sh.uniforms.uCarveMax = U.uCarveMax; sh.uniforms.uCarveMask = U.uCarveMask; sh.uniforms.uCarveG0 = U.uCarveG0; sh.uniforms.uCarveG1 = U.uCarveG1; sh.uniforms.uCarveG2 = U.uCarveG2; sh.uniforms.uCarveBend = U.uCarveBend; sh.uniforms.uCarveBN = U.uCarveBN; };
  c.customProgramCacheKey = () => src.customProgramCacheKey();
  return c;
}
/** The shadow pass of a piece (three's own depth program plus the define, with the piece's boxes). */
function depthMat(U) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.defines = { [CARVE_DEFINE]: '' };
  d.onBeforeCompile = (sh) => { sh.uniforms.uCarveMode = U.uCarveMode; sh.uniforms.uCarveGlow = U.uCarveGlow; sh.uniforms.uCarveMin = U.uCarveMin; sh.uniforms.uCarveMax = U.uCarveMax; sh.uniforms.uCarveMask = U.uCarveMask; sh.uniforms.uCarveG0 = U.uCarveG0; sh.uniforms.uCarveG1 = U.uCarveG1; sh.uniforms.uCarveG2 = U.uCarveG2; sh.uniforms.uCarveBend = U.uCarveBend; sh.uniforms.uCarveBN = U.uCarveBN; };
  d.customProgramCacheKey = () => _defaultKey.call(_plain);
  return d;
}
const _plain = new THREE.Material(); // (what an unhooked material's program key says)
// (city.js draws a collapsing building as sections of its own model the same way)
export { mkU as carveUniforms, cloneMat as carveCloneMat, depthMat as carveDepthMat };

// ------------------------------------------------------------------ the carver
/** @param ctx game ctx (scene, world, fx, collapseBuilding, landmarkName, quality) @param W wrestling state */
export function createCarver(ctx, W) {
  const T = CARVE_TUNE, scene = ctx.scene;
  const wounded = [];        // wounds, oldest first
  const remoteWounds = new Map(), remoteChunks = new Map(); let nextChunk=0;
  const chunks = new Set();  // chunks in hands / in the air
  const vaos = new Map();    // a building mesh's geometry -> our copy of it (its own vertex array object, the same GPU buffers)
  const shadows = !!(ctx.quality && ctx.quality.shadows && ctx.quality.full);
  let capGeo = null, capMat = null;
  // The grab marker: a ring round the foot of the building a grab would take and an arrow over it
  const mark = { ring: null, arrow: null, mat: null, on: 0, t: 0, x: 0, z: 0, r: 10, y: 20, hot: false };
  function mkMark() {
    // (painted over what is behind it, its sides in two tones. Its light was added to the sky's: by day the arrow was a
    //  flat white wedge as wide as a house)
    mark.mat = new THREE.MeshBasicMaterial({ color: 0xffa51f, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
    mark.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), mark.mat);
    mark.arrow = new THREE.Mesh(new THREE.ConeGeometry(1, 1.9, 4).rotateX(Math.PI).toNonIndexed(), mark.mat);
    for (const m of [mark.ring, mark.arrow]) {
      const g = m.geometry, n = g.attributes.position, c = new Float32Array(n.count * 3);
      for (let i = 0; i < n.count; i += 3) {
        // (by the way a triangle faces: the lid lightest, the four sides light and dark by turns)
        const j = i / 3, k = m === mark.ring ? 1 : n.getY(i) > 0.9 && n.getY(i + 1) > 0.9 && n.getY(i + 2) > 0.9 ? 1.25 : (j >> 1) % 2 ? 0.62 : 1;
        for (let v = i * 3; v < Math.min(c.length, i * 3 + 9); v++) c[v] = k;
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    for (const m of [mark.ring, mark.arrow]) { m.frustumCulled = false; m.renderOrder = 5; scene.add(m); }
    mark.ring.position.y = -50; mark.arrow.position.y = -50; // (drawn once out of sight: its program links at the bell, not at the first building)
  }

  function vaoOf(geom) {
    let g = vaos.get(geom);
    if (!g) {
      g = new THREE.BufferGeometry();
      g.index = geom.index;
      for (const k in geom.attributes) g.attributes[k] = geom.attributes[k];
      g.groups = geom.groups; g.drawRange = geom.drawRange;
      if (!geom.boundingSphere) geom.computeBoundingSphere();
      if (!geom.boundingBox) geom.computeBoundingBox();
      g.boundingSphere = geom.boundingSphere; g.boundingBox = geom.boundingBox;
      vaos.set(geom, g);
    }
    return g;
  }
  function capMesh() {
    if (!capGeo) { capGeo = new THREE.BoxGeometry(1, 1, 1); capMat = new THREE.MeshStandardMaterial({ color: 0x191715, roughness: 1, metalness: 0 }); }
    const m = new THREE.Mesh(capGeo, capMat);
    m.matrixAutoUpdate = false; m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // ---- a building's own meshes, read once when it is first torn ----
  /** The near-LOD instance slots of b: [{ im, m0 (its instance matrix), wp (world positions, lazily) }]. */
  function readSlots(b) {
    const out = [];
    for (const s of b._glbSlots) {
      if (s.im.userData.lodFar) continue; // the far twin of a slot already taken
      const m0 = new THREE.Matrix4(); originalMatrix(b,s.im,s.idx,m0);
      out.push({ im: s.im, m0, wp: null });
    }
    return out;
  }
  function worldPos(s) {
    if (s.wp) return s.wp;
    const p = s.im.geometry.attributes.position, n = p.count, wp = new Float32Array(n * 3), e = s.m0.elements;
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      wp[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      wp[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      wp[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    return (s.wp = wp);
  }
  /** Walk the building's section at height y: fn(x0, z0, x1, z1) for every triangle edge pair crossing it. */
  function slice(wd, y, fn) {
    for (const s of wd.slots) {
      const wp = worldPos(s), idx = s.im.geometry.index, n = idx ? idx.count : wp.length / 3;
      for (let t = 0; t + 2 < n; t += 3) {
        const a = (idx ? idx.getX(t) : t) * 3, b = (idx ? idx.getX(t + 1) : t + 1) * 3, c = (idx ? idx.getX(t + 2) : t + 2) * 3;
        const ya = wp[a + 1] - y, yb = wp[b + 1] - y, yc = wp[c + 1] - y;
        if ((ya > 0) === (yb > 0) && (yb > 0) === (yc > 0)) continue;
        // the two edges that cross
        let px = 0, pz = 0, got = 0;
        for (let k = 0; k < 3; k++) {
          const i = k === 0 ? a : k === 1 ? b : c, j = k === 0 ? b : k === 1 ? c : a;
          const yi = wp[i + 1] - y, yj = wp[j + 1] - y;
          if ((yi > 0) === (yj > 0)) continue;
          const u = yi / (yi - yj), x = wp[i] + (wp[j] - wp[i]) * u, z = wp[i + 2] + (wp[j + 2] - wp[i + 2]) * u;
          if (got++) fn(px, pz, x, z); else { px = x; pz = z; }
        }
      }
    }
  }
  const rect = { x0: 0, x1: 0, z0: 0, z1: 0, ok: false };
  function rectVisit(x0, z0, x1, z1) {
    rect.ok = true;
    rect.x0 = Math.min(rect.x0, x0, x1); rect.x1 = Math.max(rect.x1, x0, x1);
    rect.z0 = Math.min(rect.z0, z0, z1); rect.z1 = Math.max(rect.z1, z0, z1);
  }
  /** The plan bounds of the building's section at height y (the footprint when nothing crosses there). */
  function sectionRect(wd, y) {
    rect.ok = false; rect.x0 = rect.z0 = BIG; rect.x1 = rect.z1 = -BIG;
    slice(wd, y, rectVisit);
    if (!rect.ok) { const b = wd.b; rect.x0 = b.x - b.w / 2; rect.x1 = b.x + b.w / 2; rect.z0 = b.z - b.d / 2; rect.z1 = b.z + b.d / 2; }
    return rect;
  }

  // ---- pieces: one-instance copies of the building's meshes seen through carve boxes ----
  function mkPiece(wd, mode, cast) {
    const U = mkU();
    U.uCarveMode.value = mode; U.uCarveGlow.value = 0.8;
    const P = { U, meshes: [], caps: [], M: new THREE.Matrix4(), depth: null };
    for (const s of wd.slots) {
      const im = new THREE.InstancedMesh(vaoOf(s.im.geometry), cloneMat(s.im.material, U), 1);
      im.setMatrixAt(0, s.m0);
      im.matrixAutoUpdate = false;
      im.receiveShadow = s.im.receiveShadow;
      im.castShadow = !!(cast && shadows && s.im.castShadow);
      if (im.castShadow) im.customDepthMaterial = P.depth || (P.depth = depthMat(U));
      im.frustumCulled = false; // (a handful of draws; its sphere is the whole building's, not the piece's)
      scene.add(im);
      P.meshes.push(im);
    }
    return P;
  }
  /** A dark slab closing a piece's open end: centre (x, y, z) and size in the building's original space. */
  function addCap(P, x, y, z, w, h, d) {
    const c = capMesh();
    c.userData.local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(Math.max(0.5, w), h, Math.max(0.5, d)));
    P.caps.push(c);
    c.matrix.multiplyMatrices(P.M, c.userData.local); c.matrixWorld.copy(c.matrix);
    return c;
  }
  function setCap(c, x, y, z, w, h, d) { c.userData.local.compose(_v.set(x, y, z), _q.identity(), _s.set(Math.max(0.5, w), h, Math.max(0.5, d))); }
  function capAt(wd, P, y, slot) {
    const r = sectionRect(wd, y), w = (r.x1 - r.x0) * 0.9, d = (r.z1 - r.z0) * 0.9, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
    if (P.caps[slot]) setCap(P.caps[slot], x, y, z, w, 0.5, d); else addCap(P, x, y, z, w, 0.5, d);
  }
  function setPiece(P, M) {
    if (M !== P.M) P.M.copy(M);
    for (const im of P.meshes) { im.matrix.copy(P.M); im.matrixWorld.copy(P.M); }
    for (const c of P.caps) { c.matrix.multiplyMatrices(P.M, c.userData.local); c.matrixWorld.copy(c.matrix); }
  }
  function freePiece(P) {
    if (!P) return;
    for (const im of P.meshes) { scene.remove(im); im.material.dispose(); im.dispose(); }
    for (const c of P.caps) scene.remove(c);
    if (P.depth) P.depth.dispose();
    P.meshes.length = 0; P.caps.length = 0;
  }
  const setBox = (U, i, x0, y0, z0, x1, y1, z1) => { U.uCarveMin.at[i].set(x0, y0, z0); U.uCarveMax.at[i].set(x1, y1, z1); };

  // ---- wounds ----
  function open(b, kind, by) {
    const wd = { b, kind, by, slots: readSlots(b), H: b.h, removed: 0, tears: 0,
      stump: null, upper: null, rest: null,
      ax: 0, az: 1, lean: 0, lean0: 0, lean1: 0, drop: 0, drop0: 0, drop1: 0, offX: 0, offZ: 0, dropU: 1, landed: true,
      smoke: 0, smokeT: 0, sx: b.x, sy: T.stump, sz: b.z, bitesAt: [], biteHalf: T.bite };
    if (!wd.slots.length) return null;
    b._dmg?.drop();   // (city.js: holes broken into it by damage; the tear takes over how it is drawn)
    b._st?.drop();    // (and its structure, with what had been broken out of it: it stands whole for the tear)
    // out of the city's shared instanced meshes (near and far twins): from here on it is drawn as its own pieces
    for (const s of b._glbSlots) { s.im.setMatrixAt(s.idx, _zero); s.im.instanceMatrix.needsUpdate = true; }
    b._wound = wd;
    wounded.push(wd);
    return wd;
  }
  function close(wd) {
    freePiece(wd.stump); freePiece(wd.upper); freePiece(wd.rest);
    wd.stump = wd.upper = wd.rest = null;
    for (const s of wd.slots) s.wp = null;
    if (wd.b._wound === wd) wd.b._wound = null;
    const i = wounded.indexOf(wd);
    if (i >= 0) wounded.splice(i, 1);
  }
  /** The top of a snapped tower: where it sits on the stump (drop u, lean rad about the break). */
  function upperMatrix(wd, out) {
    const b = wd.b;
    _q.setFromAxisAngle(_ax.set(wd.ax, 0, wd.az), wd.lean);
    out.makeTranslation(b.x, T.stump, b.z);
    out.multiply(_m2.makeRotationFromQuaternion(_q));
    out.multiply(_m2.makeTranslation(-b.x + wd.offX, -T.stump - wd.drop, -b.z + wd.offZ));
    return out;
  }
  function mkChunk(wd, P, x, y, z, w, d, h, home) {
    const b = wd.b;
    const ch = { isChunk: true, kind: wd.kind, b, name: ctx.landmarkName ? ctx.landmarkName(b) : '', landmark: !!b.landmarkId,
      x, y, z, w, d, h, home: home.clone(), piece: P,
      /** C: the frame of the chunk's base centre in the world. */
      set(C) { _m.multiplyMatrices(C, _m2.makeTranslation(-x, -y, -z)); setPiece(P, _m); },
      remove() { freePiece(P); chunks.delete(ch); } };
    chunks.add(ch);
    setPiece(P, home);
    return ch;
  }
  function wreckFx(x, y, z, r) {
    const w = ctx.world, lite = !!(ctx.quality && !ctx.quality.full);
    if (ctx.fx && ctx.fx.dustBurst) ctx.fx.dustBurst(_v.set(x, Math.max(0, y - 2), z).clone(), r, lite ? 6 : 12);
    if (w && w.spawnSparks) w.spawnSparks(new THREE.Vector3(x, y, z), lite ? 8 : 16);
    if (w && w.spawnSmoke) w.spawnSmoke(new THREE.Vector3(x, y + 2, z), 1.6);
  }

  function snap(b, f) {
    let wd = b._wound;
    const first = !wd;
    if (first && !(wd = open(b, 'snap', f.id))) return null;
    const from = T.stump + wd.removed, room = wd.H - from;
    let seg = Math.min(T.seg, room);
    const last = room - seg < T.minTop;
    if (last) seg = Math.min(room, T.seg * 1.3);
    const home = first ? _m.identity().clone() : upperMatrix(wd, new THREE.Matrix4());
    // the section in the hands
    const C = mkPiece(wd, 2, false);
    setBox(C.U, 0, -BIG, from, -BIG, BIG, from + seg, BIG);
    capAt(wd, C, from + 1.7, 0); capAt(wd, C, from + seg - 1.7, 1);
    const r = sectionRect(wd, from + seg / 2);
    const w = Math.max(4, r.x1 - r.x0), d = Math.max(4, r.z1 - r.z0), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const ch = mkChunk(wd, C, cx, from, cz, w, d, seg, home);
    if (first) {
      wd.stump = mkPiece(wd, 2, true);
      setBox(wd.stump.U, 0, -BIG, -BIG, -BIG, BIG, T.stump, BIG);
      capAt(wd, wd.stump, T.stump - 1.7, 0);
      setPiece(wd.stump, _m.identity());
      // it leans away from whoever tore it
      const dx = b.x - f.pos.x, dz = b.z - f.pos.z, l = Math.hypot(dx, dz) || 1;
      const a = Math.atan2(dx, dz) + (Math.random() - 0.5) * 1.2;
      wd.ax = Math.cos(a); wd.az = -Math.sin(a); // axis across the lean direction (sin a, cos a)
      void l;
    }
    wd.removed += seg; wd.tears++;
    if (!last) {
      if (!wd.upper) { wd.upper = mkPiece(wd, 2, true); setPiece(wd.upper, home); }
      setBox(wd.upper.U, 0, -BIG, from + seg, -BIG, BIG, BIG, BIG);
      capAt(wd, wd.upper, from + seg + 1.7, 0);
      setPiece(wd.upper, wd.upper.M);
      wd.drop0 = wd.drop; wd.drop1 = wd.removed + T.sink * wd.tears;
      wd.lean0 = wd.lean; wd.lean1 = Math.min(T.maxLean, wd.lean + T.lean * (0.7 + Math.random() * 0.6));
      wd.dropU = -T.dropDelay / T.dropT; wd.landed = false;
      wd.offX += (Math.random() - 0.5) * 1.2; wd.offZ += (Math.random() - 0.5) * 1.2;
      b.h = Math.max(T.stump + 4, wd.H - wd.removed);
      b.hp = Math.max(1, b.maxHp * (1 - wd.removed / Math.max(1, wd.H - T.stump)));
    }
    wd.smoke = T.smoke; wd.smokeT = 0; wd.sx = b.x; wd.sy = T.stump + 1; wd.sz = b.z;
    wreckFx(b.x, from + 2, b.z, Math.max(b.w, b.d) * 0.8 + 8);
    ch.last = last;
    if (last) fell(wd, f.id); // (the chunk stays in the hands)
    else evict(wd);
    return ch;
  }

  let np = { x: 0, z: 0, d: 0, fx: 0, fz: 0, wd: null };
  function inBites(wd, x, z) { for (const q of wd.bitesAt) if (Math.abs(x - q.x) < T.bite * 0.9 && Math.abs(z - q.z) < T.bite * 0.9) return true; return false; }
  function nearVisit(x0, z0, x1, z1) {
    for (let k = 0; k < 3; k++) {
      const u = k / 2, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, d = Math.hypot(x - np.fx, z - np.fz);
      if (d < np.d && !inBites(np.wd, x, z)) { np.d = d; np.x = x; np.z = z; }
    }
  }
  function bite(b, f) {
    let wd = b._wound;
    const first = !wd;
    if (first && !(wd = open(b, 'bite', f.id))) return null;
    // where: the wall nearest the kaiju (the model's own outline a little above the ground, not its bounding box)
    np.fx = f.pos.x; np.fz = f.pos.z; np.d = BIG; np.wd = wd;
    slice(wd, Math.min(Math.max(2, b.h * 0.45), 8), nearVisit);
    if (np.d >= BIG) { np.x = THREE.MathUtils.clamp(f.pos.x, b.x - b.w / 2, b.x + b.w / 2); np.z = THREE.MathUtils.clamp(f.pos.z, b.z - b.d / 2, b.z + b.d / 2); }
    // the block: centred a little inside that wall
    const dx = b.x - np.x, dz = b.z - np.z, l = Math.hypot(dx, dz) || 1;
    const cx = np.x + dx / l * T.bite * 0.4, cz = np.z + dz / l * T.bite * 0.4, hs = T.bite;
    // what the block actually holds (its vertices): the size and centre of the piece in the hands
    let x0 = BIG, x1 = -BIG, z0 = BIG, z1 = -BIG, y1 = 0, n = 0;
    for (const s of wd.slots) {
      const wp = worldPos(s);
      for (let i = 0; i < wp.length; i += 3) {
        const x = wp[i], z = wp[i + 2];
        if (Math.abs(x - cx) > hs || Math.abs(z - cz) > hs) continue;
        n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y1 = Math.max(y1, wp[i + 1]);
      }
    }
    if (n < 3) { x0 = cx - hs; x1 = cx + hs; z0 = cz - hs; z1 = cz + hs; y1 = b.h; }
    const idx = wd.bitesAt.length;
    wd.bitesAt.push({ x: cx, z: cz });
    const C = mkPiece(wd, 2, false);
    setBox(C.U, 0, cx - hs, -BIG, cz - hs, cx + hs, 46, cz + hs); // (what stood above that is lost)
    for (let i = 0; i < idx && i < 2; i++) { const q = wd.bitesAt[i]; setBox(C.U, i + 1, q.x - hs, -BIG, q.z - hs, q.x + hs, BIG, q.z + hs); }
    const ch = mkChunk(wd, C, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.max(6, x1 - x0), Math.max(6, z1 - z0), Math.max(4, Math.min(y1, 44)), _m.identity());
    ch.flat = ch.h < Math.max(ch.w, ch.d) * 0.9;
    const last = idx + 1 >= T.bites;
    if (!last) {
      if (!wd.rest) { wd.rest = mkPiece(wd, 1, true); setPiece(wd.rest, _m.identity()); }
      setBox(wd.rest.U, idx, cx - hs, -BIG, cz - hs, cx + hs, BIG, cz + hs);
      b.hp = Math.max(1, b.maxHp * (1 - (idx + 1) / T.bites));
    }
    wd.tears++;
    wd.smoke = T.smoke; wd.smokeT = 0; wd.sx = cx; wd.sy = Math.min(b.h, 8); wd.sz = cz;
    wreckFx(cx, 3, cz, hs + 8);
    ch.last = last;
    if (last) fell(wd, f.id);
    else evict(wd);
    return ch;
  }
  /** Too many torn buildings standing: the oldest one (not `keep`) finally gives way. */
  function evict(keep) {
    while (wounded.length > T.maxWounded) {
      const wd = wounded[0] === keep ? wounded[1] : wounded[0];
      if (!wd) break;
      fell(wd, wd.by);
    }
  }
  /** The torn building comes down the city's own way (rubble, dust, the crash); its pieces go with it. */
  function fell(wd, by) {
    ctx.collapseBuilding(wd.b, by);
    if (wd.b._wound === wd) close(wd); // (no building:destroyed reached onDestroyed: do it here)
  }

  return {
    TUNE: T,
    networkState() {
      const piece=P=>P?{matrix:P.M.toArray(),mode:P.U.uCarveMode.value,glow:P.U.uCarveGlow.value,min:P.U.uCarveMin.at.map(v=>v.toArray()),max:P.U.uCarveMax.at.map(v=>v.toArray()),caps:P.caps.map(c=>c.userData.local.toArray())}:null;
      return {wounds:wounded.map(w=>({key:buildingKey(w.b),kind:w.kind,by:w.by,removed:w.removed,tears:w.tears,bites:w.bitesAt,half:w.biteHalf,stump:piece(w.stump),upper:piece(w.upper),rest:piece(w.rest)})),chunks:[...chunks].map(ch=>({id:ch.networkId||=(++nextChunk),key:buildingKey(ch.b),piece:piece(ch.piece)}))};
    },
    applyNetworkState(state,find) {
      const sync=(wd,old,data)=>{
        if(!data){freePiece(old);return null;}const P=old||mkPiece(wd,data.mode,false);
        P.U.uCarveMode.value=data.mode;P.U.uCarveGlow.value=data.glow;
        data.min.forEach((v,i)=>P.U.uCarveMin.at[i].fromArray(v));data.max.forEach((v,i)=>P.U.uCarveMax.at[i].fromArray(v));
        while(P.caps.length<data.caps.length){const c=capMesh();c.userData.local=new THREE.Matrix4();P.caps.push(c);}
        data.caps.forEach((m,i)=>P.caps[i].userData.local.fromArray(m));setPiece(P,_m.fromArray(data.matrix));return P;
      };
      const liveW=new Set(),liveC=new Set();
      for(const value of state?.wounds||[]){liveW.add(value.key);let wd=remoteWounds.get(value.key);if(!wd){const b=find(value.key);if(!b?._glbSlots?.length)continue;wd=open(b,value.kind,value.by);if(!wd)continue;remoteWounds.set(value.key,wd);}
        wd.removed=value.removed;wd.tears=value.tears;wd.bitesAt=value.bites;wd.biteHalf=value.half;
        for(const k of ['stump','upper','rest'])wd[k]=sync(wd,wd[k],value[k]);
      }
      for(const [key,wd]of remoteWounds)if(!liveW.has(key)){close(wd);remoteWounds.delete(key);}
      for(const value of state?.chunks||[]){liveC.add(value.id);let r=remoteChunks.get(value.id);if(!r){const b=find(value.key);if(!b?._glbSlots?.length)continue;r={slots:readSlots(b),piece:null};remoteChunks.set(value.id,r);}r.piece=sync(r,r.piece,value.piece);}
      for(const [id,r]of remoteChunks)if(!liveC.has(id)){freePiece(r.piece);remoteChunks.delete(id);}
    },

    /** How b would come away for a kaiju: '' (it would not), 'snap' or 'bite'. limits: props' { maxH, maxSide }. */
    kind(b, limits) {
      if (!b || b.destroyed || !b._glbSlots || !b._glbSlots.length) return '';
      if (b._wound) return b._wound.kind;
      if (Math.max(b.w, b.d) > limits.maxSide) return b.h >= T.minBiteH ? 'bite' : '';
      return b.h > limits.maxH ? 'snap' : '';
    },
    /** f tears a piece out of b (limits: props' { maxH, maxSide }): the chunk { w, d, h, x, y, z, home, set(C), remove(), name, landmark, kind, last, flat } or null. */
    tear(b, f, limits) {
      const k = this.kind(b, limits);
      return k === 'bite' ? bite(b, f) : k === 'snap' ? snap(b, f) : null;
    },
    /** Point the grab marker at a building footprint (x, z, w, d, h); hot: in reach. Call every frame it applies; it fades when the calls stop. */
    mark(x, z, w, d, h, hot) {
      mark.x = x; mark.z = z; mark.r = Math.max(w, d) * 0.5 + 4; mark.y = Math.min(h + 7, 50); mark.hot = !!hot; mark.want = 1;
    },
    /** dtReal: the marker's fade and pulse. */
    updateMark(dt) {
      if (!mark.ring) { if (!scene || !scene.isScene) return; mkMark(); } // (made again after a dispose: the match before this one)
      mark.on += ((mark.want ? 1 : 0) - mark.on) * Math.min(1, dt * 8);
      mark.want = 0; mark.t += dt;
      const vis = mark.on > 0.02;
      if (!vis) { if (mark.mat.opacity !== 0) { mark.mat.opacity = 0; mark.ring.position.y = mark.arrow.position.y = -50; } return; }
      const beat = 0.5 + 0.5 * Math.sin(mark.t * (mark.hot ? 9 : 4));
      mark.mat.opacity = mark.on * (mark.hot ? 0.75 + 0.2 * beat : 0.4 + 0.12 * beat);
      const r = mark.r * (1 + 0.05 * beat);
      mark.ring.position.set(mark.x, 0.6, mark.z); mark.ring.scale.set(r, 1, r);
      const a = mark.hot ? 2.3 : 1.7;
      mark.arrow.position.set(mark.x, mark.y + 2.5 * beat, mark.z); mark.arrow.scale.set(a, a, a); mark.arrow.rotation.y = mark.t * 1.5;
    },
    /** The building came down (any cause): its standing pieces go with it. */
    onDestroyed(b) { if (b && b._wound) close(b._wound); },
    update(dt) {
      if (dt <= 0) return;
      for (let i = 0; i < wounded.length; i++) {
        const wd = wounded[i];
        if (wd.upper && wd.dropU < 1) {
          wd.dropU = Math.min(1, wd.dropU + dt / T.dropT);
          const u = Math.max(0, wd.dropU), g = u * u; // falling: it gathers speed
          wd.drop = wd.drop0 + (wd.drop1 - wd.drop0) * g;
          wd.lean = wd.lean0 + (wd.lean1 - wd.lean0) * smooth(u);
          setPiece(wd.upper, upperMatrix(wd, _m));
          if (wd.dropU >= 1 && !wd.landed) {
            wd.landed = true;
            const b = wd.b;
            wreckFx(b.x, T.stump, b.z, Math.max(b.w, b.d) + 10);
            if (ctx.shake) ctx.shake(0.9, 0.45);
            const w = ctx.world;
            if (w && w.spawnSmokeColumn) w.spawnSmokeColumn(new THREE.Vector3(b.x, T.stump, b.z), 22);
          }
        }
        // the break glows while it is fresh, then smoulders
        const glow = 0.22 + 0.78 * Math.max(0, wd.smoke / T.smoke) + 0.08 * Math.sin((wd.smoke + i) * 9);
        if (wd.stump) wd.stump.U.uCarveGlow.value = glow;
        if (wd.upper) wd.upper.U.uCarveGlow.value = glow;
        if (wd.rest) wd.rest.U.uCarveGlow.value = glow;
        if (wd.smoke > 0) {
          wd.smoke -= dt; wd.smokeT -= dt;
          if (wd.smokeT <= 0) {
            wd.smokeT = 0.55 + Math.random() * 0.5;
            const w = ctx.world;
            if (w && w.spawnSmoke) w.spawnSmoke(new THREE.Vector3(wd.sx + (Math.random() - 0.5) * 6, wd.sy + Math.random() * 3, wd.sz + (Math.random() - 0.5) * 6), 1.1 + Math.random() * 0.7);
          }
        }
      }
    },
    /** Torn buildings standing: [{ b, kind, tears }] (QA / AI). */
    wounds() { return wounded.map((wd) => ({ b: wd.b, kind: wd.kind, tears: wd.tears, removed: wd.removed })); },
    dispose() {
      for(const r of remoteChunks.values())freePiece(r.piece);remoteChunks.clear();remoteWounds.clear();
      for (const ch of [...chunks]) ch.remove();
      for (const wd of [...wounded]) close(wd);
      // our geometry copies share the city's GPU buffers: drop the references first, so disposing frees only the vertex array objects
      for (const g of vaos.values()) { g.index = null; g.attributes = {}; g.dispose(); }
      vaos.clear();
      if (capGeo) { capGeo.dispose(); capMat.dispose(); capGeo = capMat = null; }
      if (mark.ring) { scene.remove(mark.ring); scene.remove(mark.arrow); mark.ring.geometry.dispose(); mark.arrow.geometry.dispose(); mark.mat.dispose(); mark.ring = mark.arrow = null; }
    },
  };
}
