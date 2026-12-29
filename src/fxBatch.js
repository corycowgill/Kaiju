// Every camera-facing effect card (powerVfx.js puff layers, vfx.js flipbook sprites) drawn in
// a few instanced calls, in exactly the order three would have drawn them one by one.
//
// A layer used to be a mesh with a material and three instance buffers of its own: a fight's
// ~190 layers and ~40 sprites were 230 of the frame's ~930 draws, each a full uniform and
// texture re-bind, plus ~570 buffer uploads (a fifth of the CPU frame). Most of them are
// normal-blended, so their order is part of the picture and they can't just be thrown in one
// heap. Instead the renderer sorts them as it always has (each layer is still a Mesh in the
// scene, so depth, renderOrder, visibility and parents all work), and once the transparent
// list is sorted every RUN of neighbouring cards in it is replaced by one instanced draw that
// holds their instances in that same order: instances are drawn in order, so the blending
// comes out the same. What used to differ per material is per instance: the sheet (a layer
// of one array texture), the look (kind below), and the blending, through premultiplied
// alpha (additive = the same colour with an alpha of 0).
import * as THREE from 'three';
import { QUALITY_PROFILE, Q_HIGH, isMobile } from './quality.js';
import { MINI, miniOf } from './miniKaiju.js';

// What a card is: atlas matter (normal or additive blending), a hot ember, a flipbook sprite
export const FX_MATTER = 0, FX_FIRE = 1, FX_HOT = 2, FX_FLIP = 3;
// ...and, by its texture weight: a fire card of FX_ENERGY is light of the card's own colour, shaded by how strong its (grey) sheet
// is there: deep at its edge, the colour through its body, white in its heart. A hot card is a spark (0: a point drawn out along the
// way it flies), a soft ball of light (1) or a glint (FX_STAR: a star with four long points and four short)
export const FX_ENERGY = -1, FX_STAR = 2;

// vfx.js flipbook sprites' screen-fill guards (see there)
export const FLIP_MAX_SIZE = 30;    // world units
export const FLIP_MAX_ANG = 0.85;   // max size / view distance
export const FLIP_FADE_NEAR = 6;    // fully faded at this camera distance
export const FLIP_FADE_FAR = 22;    // fully visible beyond this

export const FX_NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
 vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
float fbm(vec2 p) { return noise(p)*.57 + noise(p*2.07+3.1)*.28 + noise(p*4.13)*.15; }
`;
/** The colour of light t where it is I strong (0..1): every power's energy goes through this one. */
export const FX_RAMP = `
vec3 fxRamp(vec3 t, float I) {
 float L=max(t.r,max(t.g,t.b)); vec3 deep=t*t/max(L,.001)*.50;
 return mix(mix(deep,t*1.22,smoothstep(.06,.46,I)),mix(t,vec3(L),.70)*1.95,smoothstep(.68,1.0,I));
}
`;

/** The player's kaiju, for the cards: the middle of its body and how wide it is (w 0: nobody there), and the lens.
 *  look.js writes them every frame. */
/** How near the lens a card fades out, x what it was set to (game.js: a small kaiju's camera stands closer to everything). */
export const fxNear = { value: 1 };
export const fxStar = new THREE.Vector4(0, 0, 0, 0), fxEye = new THREE.Vector3();

/** The lamps the effects light (vfx.js: its pooled point lights): smoke and dust take their light too, on the side that faces
 *  them. (A cloud beside a blast stayed the grey of the day.) */
const FX_LAMPS = isMobile ? 2 : 5;
const fxLampAt = Array.from({ length: FX_LAMPS }, () => new THREE.Vector4()), fxLampCol = Array.from({ length: FX_LAMPS }, () => new THREE.Vector3());
let _lamps = null;
export function setFxLamps(list) { _lamps = list; }
/** For a card batch of its own (the title match, wrestling/vfx.js): the same lamps (feed() reads them) and the sheets' array texture. */
export const fxShared = { lamps: FX_LAMPS, lampAt: fxLampAt, lampCol: fxLampCol, feed: () => feedLamps(), get sheets() { return _array; } };
function feedLamps() {
  for (let i = 0; i < FX_LAMPS; i++) {
    const l = _lamps && _lamps[i], on = l && l.intensity > 0.05 && l.parent;
    if (!on) { fxLampAt[i].w = 0; continue; }
    fxLampAt[i].set(l.position.x, l.position.y, l.position.z, (l.distance || 60) * 1.15);
    fxLampCol[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity);
  }
}

// inst: [0] world centre, sheet frame | [1] width, height (world), rotation, opacity
//       [2] tint, seed (puffs) or glow (sprites) | [3] size before the group's scale, kind, sheet, texture weight
// (texture weight: a hot card's is 0 for an ember, a bright speck in a faint halo, and 1 for a soft ball of light;
//  2 more on matter says its sheet is fire, which no daylight shades. A spark's frame, rotation and sheet are its velocity instead)
const VS = `
attribute mat4 inst; uniform float uNear; uniform vec4 uStar; uniform vec4 uLampAt[${FX_LAMPS}]; uniform vec3 uLampCol[${FX_LAMPS}];
varying vec2 vUv; varying vec4 vState; varying vec4 vTint; varying vec3 vMore; varying vec3 vLamp; varying vec4 vSide; // (vSide: where that light comes from, how long a spark is, how near a big card)
#include <fog_pars_vertex>
// How much a card at c (view space) hangs between the lens and the kaiju's body: its own dust used to cover it from
// head to foot for a second at every roar and stomp
float veil(vec3 c, float size) {
 if(uStar.w<=0.0) return 0.0;
 vec3 s=(viewMatrix*vec4(uStar.xyz,1.0)).xyz; float d=length(s);
 if(d<uStar.w*1.6) return 0.0; // (its own eyes)
 s/=d; float along=dot(c,s);
 return (1.0-smoothstep(uStar.w*.6,uStar.w+size*.45,length(c-s*along)))*(1.0-smoothstep(d-uStar.w,d,along))*step(0.0,along);
}
void main() {
 float vFoot=0.0;
 vUv=uv; vTint=inst[2]; vLamp=vec3(0.0); vSide=vec4(0.0);
 bool spark=inst[3].y>1.5&&inst[3].y<2.5&&inst[3].w<.5;
 vMore=spark?vec3(0.0,-1.0,0.0):vec3(inst[1].z,inst[3].z,inst[3].w);
 vec4 mvPosition=viewMatrix*vec4(inst[0].xyz,1.0);
 if(inst[3].y<.5||inst[3].y>2.5) for(int i=0;i<${FX_LAMPS};i++) {
  float R=uLampAt[i].w; if(R<=0.0) continue;
  vec3 to=uLampAt[i].xyz-inst[0].xyz; float d2=dot(to,to), k=max(0.0,1.0-d2/(R*R));
  vec3 c=uLampCol[i]*(k*k/(d2+70.0)); vLamp+=c; vSide.xy+=(viewMatrix*vec4(to,0.0)).xy*inversesqrt(d2+16.0)*max(c.r,max(c.g,c.b));
 }
 vSide.xy/=max(.0001,max(vLamp.r,max(vLamp.g,vLamp.b)));
 float c=cos(inst[1].z), s=sin(inst[1].z);
 float near;
 if(inst[3].y>2.5) {
  // (a sprite: capped in size and by view distance, faded out near the camera)
  float dist=max(0.001,-mvPosition.z);
  float sc=min(inst[1].x,min(${FLIP_MAX_SIZE.toFixed(1)},dist*${FLIP_MAX_ANG.toFixed(2)}));
  vec4 mid=mvPosition;
  mvPosition.xy+=mat2(c,s,-s,c)*(position.xy*sc);
  near=smoothstep(${FLIP_FADE_NEAR.toFixed(1)}*uNear,${FLIP_FADE_FAR.toFixed(1)}*uNear,dist);
  if(vTint.a<=0.0) near*=1.0-0.4*veil(mid.xyz,sc);
  vFoot=vTint.a>0.0?clamp(sc*.13,.25,1.5):clamp(sc*.17,.4,3.5);
  vSide.w=smoothstep(.10,.30,sc/dist);
 } else {
  // (a puff: faded near the chase camera, its angular size capped)
  // (an ember is a speck of something burning: close to the lens it was a ball of light half as tall as the kaiju)
  float ember=step(1.5,inst[3].y)*step(inst[3].w,.5);
  float size=max(inst[1].x,inst[1].y), lim=min(1.0,max(0.0,-mvPosition.z)*mix(.65,.03,ember)/inst[3].x);
  vec4 mid=mvPosition;
  if(spark) {
   // (drawn out behind it as far as it flies in a thirtieth of a second: a spark was a round dot, whatever it did)
   vec2 v=(viewMatrix*vec4(inst[0].w,inst[1].z,inst[3].z,0.0)).xy; float sp=length(v), sz=inst[1].x*lim, len=min(sp*.034,sz*6.5);
   v=sp>.5?v/sp:vec2(0.0,1.0); vSide.z=len/(len+sz);
   mvPosition.xy+=v*(position.y*(len+sz)-len*.5)+vec2(v.y,-v.x)*(position.x*sz*(1.0-.3*vSide.z)); // (x to the RIGHT of v: to its left the card is seen from behind, and is not drawn)
  } else mvPosition.xy+=mat2(c,s,-s,c)*(position.xy*inst[1].xy)*lim;
  vSide.w=inst[3].y<.5?smoothstep(.10,.30,size*lim/max(1.0,-mvPosition.z)):0.0;
  near=smoothstep(2.0*uNear,mix(9.0,20.0,ember)*uNear,-mvPosition.z);
  if(inst[3].y<1.5) near*=1.0-(inst[3].y>.5?.35:.62)*veil(mid.xyz,size);
  // (flames too: their sheet is cut flat along its foot)
  vFoot=inst[3].y<1.5?clamp(size*.17,.3,3.5):.2;
 }
 vState=vec4(spark?0.0:inst[0].w,near*inst[1].w,inst[3].y,vFoot);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const FS = `
uniform sampler2DArray sheets; uniform float ldr;
varying vec2 vUv; varying vec4 vState; varying vec4 vTint; varying vec3 vMore; varying vec3 vLamp; varying vec4 vSide;
#include <fog_pars_fragment>
${FX_NOISE}${FX_RAMP}
// The light of the effects' own lamps on smoke of colour a, at q (this pixel off the card's middle, unturned)
vec3 lamps(vec3 a, vec2 q) { return a*vLamp*(.30+1.25*clamp(dot(q,vSide.xy)*1.9+.42,0.0,1.0)); }
// (a sheet is 8x8 frames, loaded with flipY=false: v=0 is the top image row)
vec4 frame(float f) {
 return texture(sheets,vec3((vec2(mod(f,8.0),floor(f/8.0))+vec2(vUv.x,1.0-vUv.y))/8.0,max(0.0,floor(vMore.y+.5))));
}
void main() {
 float kind=vState.z, f=kind>2.5?vState.x:min(62.9,vState.x), f0=floor(f);
 vec4 tex=mix(frame(f0),frame(min(63.0,f0+1.0)),f-f0);
 vec2 p=vUv*2.0-1.0;
 vec3 rgb; float alpha;
 #ifdef FX_DETAIL
 // (a frame is 128 pixels: a cloud that fills a third of the picture was a blur. Up close its edge is torn finer than that)
 if(vSide.w>.01&&tex.a>.004) {
  float e=noise(vUv*13.0+vTint.a*2.7+vMore.x)*.62+noise(vUv*29.0+vec2(vState.x*.05,3.0))*.38-.5;
  tex.a=clamp(tex.a+e*3.2*vSide.w*tex.a*(1.0-tex.a),0.0,1.0); tex.rgb*=1.0+e*.42*vSide.w;
 }
 #endif
 if(kind>2.5) {
  // A sprite: straight-alpha fire or smoke; glow pushes only its hottest texels past 1 for the bloom
  float glow=vTint.a, rot=vMore.x;
  rgb=tex.rgb*vTint.rgb; vec3 own=rgb;
  float hot=max(rgb.r,max(rgb.g,rgb.b));
  rgb*=1.0+glow*smoothstep(0.55,1.0,hot);
  #ifdef USE_FOG
  if(uLook[0].w>0.5) {
   // Look layer on (look.js): the sheets' smoke was lit for flat daylight.
   // It takes the scene's ambient instead and catches the low sun on the
   // side that faces it; flame texels stay as they are.
   // (only the fire sheets carry glow; smoke and dust sheets are all smoke)
   float smoke=glow>0.0?1.0-smoothstep(0.3,0.75,hot):1.0;
   float cr=cos(rot), sr=sin(rot);
   vec2 q=vUv-0.5;
   q=vec2(cr*q.x-sr*q.y,sr*q.x+cr*q.y);
   float lit=clamp(dot(q,(viewMatrix*vec4(uLook[0].xyz,0.0)).xy)*1.8+0.45,0.0,1.0);
   rgb=mix(rgb,rgb*uLook[19].rgb*1.5+uLook[3].rgb*(0.05+0.2*lit*lit)+lamps(own,q),smoke);
  }
  #endif
  // Soft quad border (5%) so a card edge never reads as a hard line.
  vec2 eb=smoothstep(vec2(0.0),vec2(0.05),vUv)*smoothstep(vec2(0.0),vec2(0.05),1.0-vUv);
  alpha=tex.a*eb.x*eb.y;
 } else if(kind>1.5) {
  // Something hot: an ember, a bright speck in a faint halo, or (weight 1) a soft ball of light.
  // (Every ember was the ball: a sky full of round blurred discs)
  if(vMore.z>1.5) {
   vec2 a=abs(p), d=abs(vec2(p.x+p.y,p.x-p.y))*.7071; float r=length(p);
   float ray=max(exp(-a.y*30.0)*pow(max(0.0,1.0-a.x),1.6),exp(-a.x*30.0)*pow(max(0.0,1.0-a.y),2.2)*.85);
   ray=max(ray,.6*max(exp(-d.y*34.0)*pow(max(0.0,1.0-d.x*1.7),2.0),exp(-d.x*34.0)*pow(max(0.0,1.0-d.y*1.7),2.0)));
   float I=clamp(ray+1.15*exp(-r*r*34.0)+.20*exp(-r*r*6.0),0.0,1.0)*(1.0-smoothstep(.86,1.0,r));
   rgb=fxRamp(vTint.rgb,I); alpha=smoothstep(0.0,.45,I);
  } else if(vMore.z>.5) {
   float q=max(0.0,1.0-dot(p,p)), ball=q*q;
   alpha=ball; rgb=mix(vTint.rgb,vec3(1.7,1.5,1.1),pow(ball,4.0));
  } else {
   // (y: from its head back, in its own widths; behind the middle of its head it thins and cools to the end of its tail)
   float k=vSide.z, tail=k/max(.02,1.0-k), y=(1.0-vUv.y)*(1.0+tail)-.5, t=clamp(y/max(.5,tail+.5),0.0,1.0), drawn=smoothstep(.05,.4,k);
   float x=p.x/mix(1.0,1.0-.72*t,drawn), up=y<0.0?y*2.0:y*2.0*(1.0-drawn), q=max(0.0,1.0-x*x-up*up), core=pow(q,mix(11.0,6.5,drawn));
   float fade=mix(1.0,pow(1.0-t,1.4),drawn);
   alpha=(core+.13*q*q*q)*fade;
   rgb=vTint.rgb*(1.0+1.5*core*fade)+.6*core*core*fade*fade;
  }
 } else if(kind>.5&&vMore.z<-.5) {
  // Light of its own colour, its strength read off the sheet; as it goes out it is eaten away from its edge
  // (what a sheet holds where it is clear is the packer's squares: never read there)
  float I=vMore.y>-.5?dot(tex.rgb,vec3(.34,.42,.24))*smoothstep(.04,.30,tex.a):(1.0-smoothstep(.1,.95,length(p)))*(.3+.7*fbm(p*2.6+vTint.a)), out0=(1.0-clamp(vState.y,0.0,1.0))*.42;
  I=max(0.0,I-out0)/(1.0-out0);
  rgb=fxRamp(vTint.rgb,I); alpha=smoothstep(.015,.26,I);
 } else {
  // Matter: its sheet's frame under a wispy mask (the mask alone while the sheet loads)
  float n=fbm(p*3.2+vec2(vTint.a,vState.x*.025)), burns=step(1.5,vMore.z), weight=vMore.z-2.0*burns;
  float soft=1.0-smoothstep(.24,.98,length(p)+(.5-n)*.55);
  rgb=vTint.rgb*(.62+.55*n+.22*vUv.y);
  alpha=soft*(.45+.55*n);
  float fire=0.0;
  if(vMore.y>-.5) {
   rgb=mix(rgb,tex.rgb*vTint.rgb,weight);
   alpha=mix(alpha*.65,tex.a*soft,weight);
   // (a fireball is cut out by its own sheet; what burns in it is told from its smoke by its colour, and shines)
   if(burns>.5) {
    fire=smoothstep(.10,.42,tex.r-tex.b); rgb=tex.rgb*vTint.rgb*(1.0+1.15*fire*tex.r); alpha=tex.a;
    // (thrown water, the one blue sheet: threads run up it and tear it, thin at its foot. It was a plate of one tone, cut paper)
    float wet=smoothstep(.08,.20,(tex.b-tex.r)/max(.02,tex.b));
    if(wet>.0) {
     float th=noise(vec2(vUv.x*17.0+vTint.a,vUv.y*2.6-vState.x*.075))*.65+noise(vec2(vUv.x*39.0-vTint.a,vUv.y*5.0-vState.x*.11))*.35;
     rgb*=mix(1.0,.34+1.32*th,wet); alpha*=mix(1.0,smoothstep(.02,.15,vUv.y)*(1.0-.75*smoothstep(.56,.26,th)*smoothstep(1.0,.55,alpha)),wet);
    }
   }
  }
  #ifdef USE_FOG
  // (dust and smoke in the light there is, like the sprites above: they kept their noon colours into the night)
  if(kind<.5&&uLook[0].w>.5) {
   float cr=cos(vMore.x), sr=sin(vMore.x), hot=fire;
   vec2 q=vUv-.5; q=vec2(cr*q.x-sr*q.y,sr*q.x+cr*q.y);
   float lit=clamp(dot(q,(viewMatrix*vec4(uLook[0].xyz,0.0)).xy)*1.8+.45,0.0,1.0);
   rgb=mix(rgb*uLook[19].rgb*1.5+uLook[3].rgb*(.04+.16*lit*lit)+lamps(rgb,q),rgb,hot);
  }
  #endif
 }
 #ifdef USE_FOG
 // Where a card stands in the ground it thins out: cut off by it, a cloud ended in a dead straight line
 alpha*=smoothstep(0.0,vState.w,vLookW.y-.05);
 #endif
 gl_FragColor=vec4(rgb,alpha*vState.y);
 if(gl_FragColor.a<.004) discard;
 #include <fog_fragment>
 // Premultiplied, as the blending wants it. (Straight alpha into a canvas clamps the colour
 // before it blends; here the product would clamp, so a tier drawn without the post chain
 // clamps it first: the same result.)
 if(ldr>.5) gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.0,1.0);
 gl_FragColor.rgb*=gl_FragColor.a;
 // (light adds to what is behind it; a flame also stands in front of it. Only added, fire against a blue sky was pink)
 if(kind>.5&&kind<2.5) gl_FragColor.a*=kind<1.5?(vMore.z<-.5?.86:.62):vMore.z>1.5?.5:.45*(1.0-vMore.z);
}`;

let _quad = null, _mat = null, _used = false;
function fxGeometry() {
  if (_quad) return _quad;
  _quad = new THREE.PlaneGeometry(1, 1);
  _quad.userData.shared = true;
  _quad.computeBoundingSphere();
  return _quad;
}
/** The one material of every card (made on first use: look.js has patched three's fog by then). */
function fxMaterial() {
  if (_mat) return _mat;
  _mat = new THREE.ShaderMaterial({
    name: 'fx_batch', defines: Q_HIGH && !isMobile ? { FX_DETAIL: '' } : {},
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { sheets: { value: null }, ldr: { value: 0 } }]),
    vertexShader: VS, fragmentShader: FS,
    transparent: true, depthWrite: false, fog: true, premultipliedAlpha: true,
  });
  _mat.uniforms.sheets.value = _array;
  _mat.uniforms.uNear = fxNear; _mat.uniforms.uStar = { value: fxStar }; _mat.uniforms.uLampAt = { value: fxLampAt }; _mat.uniforms.uLampCol = { value: fxLampCol };
  _mat.userData.shared = true;
  return _mat;
}

/** A layer of cards in the scene: a Mesh only so that three places, culls and sorts it. What is
 *  drawn is `fx`: for puffs { kind, n, d, t, sheet, weight } (d: x y z w h rotation (or laid()) opacity frame
 *  per card, in the mesh's space, or for a spark x y z size vx vy opacity vz; t: its tint), for a sprite { kind, frame, rot, r, g, b,
 *  opacity, glow, sheet } (at the mesh's position, the size of its scale). */
export class FxMesh extends THREE.Mesh {
  constructor(fx = null) {
    super(fxGeometry(), fxMaterial());
    this.fx = fx;
    _used = true;
  }
}
FxMesh.prototype.isFxMesh = true;

// ---------------------------------------------------------------- the sheets
// One array texture, a layer per 8x8 flipbook sheet (they share a size: 1024, or 512 on
// phones), in place of the sheets' own textures: the same texels, mips and memory.
// (never uploaded by three, version 0: only the handle the uniform binds; an array texture to
// three too, so the loading screen's texture pre-upload binds it to the right target)
const _array = new THREE.DataArrayTexture();
const _sheets = [];
let _made = 0, _dirty = false, _size = 0;
const SHEETS = 7; // layers made at once: the sheets vfx.js loads
/** The layer a loaded sheet is (-1: none, not loaded or not the size of the others). */
export function sheetLayer(tex) {
  if (!tex) return -1;
  let i = tex._fxLayer;
  if (i === undefined) {
    const w = tex.image && tex.image.width, ok = w > 0 && w === tex.image.height && (!_size || w === _size);
    if (ok) { _size = w; i = _sheets.length; _sheets.push(tex); _dirty = true; } else i = -1;
    tex._fxLayer = i;
  }
  return i;
}
function uploadSheets(r) {
  _dirty = false;
  const gl = r.getContext(), T = gl.TEXTURE_2D_ARRAY, props = r.properties.get(_array);
  if (_sheets.length > _made) {
    if (props.__webglTexture) gl.deleteTexture(props.__webglTexture);
    _made = Math.max(SHEETS, _sheets.length);
    props.__webglInit = true; props.__webglTexture = gl.createTexture();
    r.state.bindTexture(T, props.__webglTexture);
    gl.texStorage3D(T, Math.floor(Math.log2(_size)) + 1, gl.SRGB8_ALPHA8, _size, _size, _made);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const e = r.extensions.get('EXT_texture_filter_anisotropic');
    if (e) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(QUALITY_PROFILE.anisotropy, r.capabilities.getMaxAnisotropy()));
    for (const t of _sheets) t._fxUp = false;
  } else r.state.bindTexture(T, props.__webglTexture);
  // (as three uploads an sRGB image with straight alpha)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  _sheets.forEach((t, i) => {
    if (t._fxUp) return;
    gl.texSubImage3D(T, 0, 0, 0, i, _size, _size, 1, gl.RGBA, gl.UNSIGNED_BYTE, t.image);
    t._fxUp = true;
  });
  gl.generateMipmap(T);
}
/** Upload the given sheets now (behind the loading screen) instead of on the first card drawn. */
export function warmSheets(textures) {
  for (const t of textures) sheetLayer(t);
  if (_renderer && _dirty) uploadSheets(_renderer);
}

// ---------------------------------------------------------------- the runs
const STRIDE = 16;       // floats per card
const RUNS = 32;         // draws a frame: one per run of cards between other transparent things (~10 in a fight)
let _renderer = null, _buf = new Float32Array(STRIDE * 2048), _n = 0; // (_n: floats written)
const _pools = []; // per nesting depth of render(): its run draws
export const fxBatchStats = { runs: 0, cards: 0 }; // (the last render's: QA)

function makeRuns(gl) {
  const q = fxGeometry(), hide = new THREE.MeshBasicMaterial({ visible: false });
  const P = { group: new THREE.Group(), runs: [], ready: false };
  for (let i = 0; i < RUNS; i++) {
    const g = new THREE.InstancedBufferGeometry(), buffer = gl.createBuffer();
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.boundingSphere = q.boundingSphere;
    // (a buffer of our own: three uploads its attributes before it sorts, and the cards are only known after)
    const inst = new THREE.GLBufferAttribute(buffer, gl.FLOAT, 16, 4, 65536);
    inst.isInstancedBufferAttribute = true; inst.meshPerAttribute = 1;
    g.setAttribute('inst', inst);
    g.userData.shared = true;
    const mesh = new THREE.Mesh(g, hide);
    mesh.frustumCulled = false; mesh.layers.mask = -1; mesh.name = 'fx_batch';
    P.group.add(mesh);
    P.runs.push({ buffer, geometry: g, item: { id: mesh.id, object: mesh, geometry: g, material: fxMaterial(), groupOrder: 0, renderOrder: 0, z: 0, group: null } });
  }
  return P;
}

// ---- Cards that lie along something: sheets of thrown water, tongues of flame. Such a card keeps, in the place of its turn, the way it
// runs from its foot to its top (in its layer's space) and how it is seen from the end, as one whole number under -1000: the turn itself
// is worked out here, as it is drawn, for the lens there is then. (Worked out where the card was placed, it was right for the game's
// own camera only: in a replay seen from the side the melt lay across its own stream.)
const LAY_N = 1600, LAY_0 = 1024; // (five times LAY_N squared still fits a 32-bit float to the last digit)
/** How such a card is seen as it turns its end to the lens: HURL grows short and thin and goes; HURL_FADE goes sooner; ACROSS lies along
 *  it with its width, every card a little askew; JET and BLAZE only grow short (to a third; to six tenths). */
export const LAY = { HURL: 0, HURL_FADE: 1, ACROSS: 2, JET: 3, BLAZE: 4 };
/** The turn of a card that runs along (dx, dy, dz): hand it on as its rotation. */
export function laid(dx, dy, dz, how = LAY.HURL) {
  const l = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) || 1;
  let u = dx / l, v = dz / l;
  if (dy < 0) { const w = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(w)) * (v < 0 ? -1 : 1); }
  return -(LAY_0 + Math.round((u + 1) * .5 * (LAY_N - 1)) + LAY_N * (Math.round((v + 1) * .5 * (LAY_N - 1)) + LAY_N * how));
}
const _lay = { r: 0, w: 1, h: 1, o: 1 };
const ramp01 = (x) => { const k = x < 0 ? 0 : x > 1 ? 1 : x; return k * k * (3 - 2 * k); };
/** _lay (handed back) = its turn, and what is left of its width, height and opacity, for the card at (x, y, z) (world), the i-th of a layer whose matrix is m. */
export function layOut(code, m, x, y, z, i = 0) {
  let c = -code - LAY_0; const a = c % LAY_N; c = (c - a) / LAY_N; const b = c % LAY_N, how = (c - b) / LAY_N;
  let u = a * 2 / (LAY_N - 1) - 1, v = b * 2 / (LAY_N - 1) - 1; const up = 1 - Math.abs(u) - Math.abs(v);
  if (up < 0) { const w = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(w)) * (v < 0 ? -1 : 1); }
  const ex = m[0] * u + m[4] * up + m[8] * v, ey = m[1] * u + m[5] * up + m[9] * v, ez = m[2] * u + m[6] * up + m[10] * v;
  const fx = x - fxEye.x, fy = y - fxEye.y, fz = z - fxEye.z, l = Math.hypot(fx, fy, fz) || 1, h = Math.hypot(fx, fz);
  let r = 0, k = 1;
  if (h > 1e-3) {
    const rx = -fz / h, rz = fx / h, vy = fy / l, ax = ex * rx + ez * rz, ay = -rz * vy * ex + (h / l) * ey + rx * vy * ez;
    r = Math.atan2(-ax, ay); k = Math.min(1, Math.hypot(ax, ay) / (Math.hypot(ex, ey, ez) || 1));
  }
  _lay.r = r; _lay.w = _lay.h = _lay.o = 1;
  if (how === LAY.ACROSS) { _lay.r = r + Math.PI / 2 + .35 * Math.sin(i * 1.7); _lay.w = .36 + .64 * k; return _lay; }
  if (how === LAY.JET) { _lay.h = Math.max(.34, k); return _lay; }
  if (how === LAY.BLAZE) { _lay.h = Math.max(.6, k); return _lay; }
  // (one that flies at the lens is seen end on, a dab with a blunt foot: so it goes)
  _lay.w = .5 + .5 * k; _lay.h = Math.max(.34, k); _lay.o = ramp01((k - .1) / .22) * (how === LAY.HURL_FADE ? ramp01((k - .28) / .3) : 1);
  return _lay;
}

/** Append a layer's cards to the run being gathered, in world space. */
function gather(mesh) {
  const f = mesh.fx;
  if (!f) return;
  const own = MINI.k < 1 ? miniOf(mesh) : 1; // (the cap on what a card may cover goes by its size in the scene)
  const m = mesh.matrixWorld.elements, scale = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]);
  const need = _n + (f.n || 1) * STRIDE;
  if (need > _buf.length) { const b = new Float32Array(Math.max(_buf.length * 2, need)); b.set(_buf); _buf = b; }
  const B = _buf;
  let o = _n;
  if (f.kind === FX_FLIP) {
    if (!(f.opacity >= .004)) return; // (the shader discards it)
    B[o] = m[12]; B[o + 1] = m[13]; B[o + 2] = m[14]; B[o + 3] = f.frame;
    B[o + 4] = B[o + 5] = scale; B[o + 6] = f.rot; B[o + 7] = f.opacity;
    B[o + 8] = f.r; B[o + 9] = f.g; B[o + 10] = f.b; B[o + 11] = f.glow;
    B[o + 12] = scale; B[o + 13] = FX_FLIP; B[o + 14] = f.sheet; B[o + 15] = 1;
    _n = o + STRIDE;
    return;
  }
  const d = f.d, t = f.t, kind = f.kind, sheet = f.sheet, weight = f.weight;
  const m0 = m[0], m1 = m[1], m2 = m[2], m4 = m[4], m5 = m[5], m6 = m[6], m8 = m[8], m9 = m[9], m10 = m[10], m12 = m[12], m13 = m[13], m14 = m[14];
  if (kind === FX_HOT && weight === 0) {
    for (let i = 0, k = 0, j = 0; i < f.n; i++, k += 8, j += 3) {
      const op = d[k + 6], w = d[k + 3];
      if (!(op >= .004) || !(w > 0)) continue;
      const x = d[k], y = d[k + 1], z = d[k + 2], vx = d[k + 4], vy = d[k + 5], vz = d[k + 7];
      B[o] = m0 * x + m4 * y + m8 * z + m12; B[o + 1] = m1 * x + m5 * y + m9 * z + m13; B[o + 2] = m2 * x + m6 * y + m10 * z + m14;
      B[o + 3] = m0 * vx + m4 * vy + m8 * vz; B[o + 6] = m1 * vx + m5 * vy + m9 * vz; B[o + 14] = m2 * vx + m6 * vy + m10 * vz;
      B[o + 4] = B[o + 5] = w * scale; B[o + 7] = op;
      B[o + 8] = t[j]; B[o + 9] = t[j + 1]; B[o + 10] = t[j + 2]; B[o + 11] = i * 2.31;
      B[o + 12] = w * own; B[o + 13] = kind; B[o + 15] = 0;
      o += STRIDE;
    }
    _n = o;
    return;
  }
  for (let i = 0, k = 0, j = 0; i < f.n; i++, k += 8, j += 3) {
    let op = d[k + 6], w = d[k + 3], h = d[k + 4], r = d[k + 5];
    if (!(op >= .004) || !(w > 0 || h > 0)) continue; // (the shader discards every pixel of it)
    const x = d[k], y = d[k + 1], z = d[k + 2];
    B[o] = m0 * x + m4 * y + m8 * z + m12;
    B[o + 1] = m1 * x + m5 * y + m9 * z + m13;
    B[o + 2] = m2 * x + m6 * y + m10 * z + m14;
    if (r < -1000) { layOut(r, m, B[o], B[o + 1], B[o + 2], i); r = _lay.r; w *= _lay.w; h *= _lay.h; op *= _lay.o; if (!(op >= .004)) continue; }
    const size = w > h ? w : h;
    B[o + 3] = d[k + 7];
    B[o + 4] = w * scale; B[o + 5] = h * scale; B[o + 6] = r; B[o + 7] = op;
    B[o + 8] = t[j]; B[o + 9] = t[j + 1]; B[o + 10] = t[j + 2]; B[o + 11] = i * 2.31;
    B[o + 12] = size * own; B[o + 13] = kind; B[o + 14] = sheet; B[o + 15] = weight;
    o += STRIDE;
  }
  _n = o;
}

/** The sorted transparent list, with every run of cards in it made one draw. */
function merge(r, list, P) {
  const T = list.transparent, n = T.length;
  let i = 0;
  while (i < n && T[i].object.isFxMesh !== true) i++;
  if (i === n) return;
  if (_dirty) uploadSheets(r);
  feedLamps();
  const gl = r.getContext(), target = r.getRenderTarget();
  fxMaterial().uniforms.ldr.value = target && target.texture.type !== THREE.UnsignedByteType ? 0 : 1;
  let out = i, used = 0, cards = 0;
  const flush = () => {
    const run = P.runs[used++], g = run.geometry;
    gl.bindBuffer(gl.ARRAY_BUFFER, run.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, _buf, gl.STREAM_DRAW, 0, _n);
    g.instanceCount = _n / STRIDE; cards += g.instanceCount;
    T[out++] = run.item;
    _n = 0;
  };
  _n = 0;
  for (; i < n; i++) {
    const it = T[i];
    if (it.object.isFxMesh === true) { gather(it.object); continue; }
    // (the last run draw, were there ever so many, waits and takes all the cards that are left)
    if (_n && used < RUNS - 1) flush();
    T[out++] = it;
  }
  if (_n) flush();
  T.length = out;
  fxBatchStats.runs = used; fxBatchStats.cards = cards;
}

/** Hook the renderer's render lists (three r160: render() sorts a list right before drawing it). */
export function installFxBatch(renderer) {
  if (_renderer || !renderer || !renderer.renderLists || !renderer.capabilities.isWebGL2) return;
  _renderer = renderer;
  const lists = renderer.renderLists, get = lists.get;
  lists.get = (scene, depth) => {
    const list = get(scene, depth);
    if (!_used) return list;
    const P = _pools[depth] || (_pools[depth] = makeRuns(renderer.getContext()));
    // Once: the run draws in the scene for the length of this one projectObject, where three
    // makes the buffers of what it meets (their material is hidden: they aren't listed)
    const first = !P.ready && scene.isScene === true;
    if (first) scene.children.push(P.group);
    if (!list._fxSort) {
      const sort = list._fxSort = list.sort;
      list.sort = (a, b) => {
        sort(a, b);
        if (list._fxFirst) { const c = list._fxFirst.children, at = c.indexOf(P.group); if (at >= 0) c.splice(at, 1); list._fxFirst = null; P.ready = true; }
        if (P.ready) merge(renderer, list, P);
      };
    }
    if (first) list._fxFirst = scene;
    return list;
  };
}
