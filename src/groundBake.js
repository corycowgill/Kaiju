// The street's own picture on its broken pieces.
//
// A plate of street torn up still has the lane line on it that it had. The sheets the plates come from are never changed,
// so what they look like from straight above can be drawn whenever it is wanted: blocks of BLOCK units, each a square of one
// picture, made when the ground in them is first broken near the camera, and thrown away for another when it is not seen.
// The colours only (no light, no shadow: groundView.js lights the plates), with a small shader of its own.
import * as THREE from 'three';
import { isMobile } from './quality.js';
import { TILE } from './groundField.js';

export const BLOCK = 32, SPAN = 36;                   // u: a block, and the square drawn for it (plates at its edge reach over)
export const ACROSS = isMobile ? 4 : 8, DOWN = 4;     // the squares in the picture
const PX = isMobile ? 256 : 512, REACH = isMobile ? 70 : 150; // (beyond it a plate is a few pixels: its ground's plain tone does)

const VS = /* glsl */`
varying vec2 vU; varying vec3 vC;
uniform vec4 way; // tile, turn (cos, sin), and 1: laid by where it is in the world, 0: by its own corners
#ifdef USE_COLOR
#endif
void main() {
  vec4 w = modelMatrix * vec4( position, 1.0 );
  vU = way.w > 0.5 ? vec2( w.x * way.y - w.z * way.z, w.x * way.z + w.z * way.y ) / way.x : uv;
  #ifdef USE_COLOR
    vC = color.rgb;
  #else
    vC = vec3( 1.0 );
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */`
varying vec2 vU; varying vec3 vC;
uniform sampler2D map; uniform vec3 tint; uniform float mapped; uniform float alpha;
void main() {
  vec4 t = mapped > 0.5 ? texture2D( map, vU ) : vec4( 1.0 );
  // (kept as its square root: eight bits are enough for asphalt then)
  gl_FragColor = vec4( sqrt( clamp( t.rgb * tint * vC, 0.0, 1.0 ) ), alpha > 0.0 ? t.a * alpha : 1.0 );
}`;

export class GroundBake {
  /** sheets: the meshes of the ground (groundSurface.js), as they lie. */
  constructor(sheets) {
    this.target = _target || (_target = new THREE.WebGLRenderTarget(ACROSS * PX, DOWN * PX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false }));
    this.target.texture.anisotropy = isMobile ? 2 : 4; this.target.scissorTest = true;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 6);
    this.cam.rotation.set(-Math.PI / 2, 0, 0);
    for (const { mesh, order } of sheets) {
      const m = mesh.material, g = mesh.geometry, cs = m.userData.chicagoSurface, turn = m.userData.chicagoTurn, world = !!cs && cs.kind <= 2, colours = !!(m.vertexColors && g.attributes.color);
      const b = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, vertexColors: colours, side: THREE.DoubleSide, transparent: !!m.transparent, depthWrite: !m.transparent,
        uniforms: { map: { value: m.map }, mapped: { value: m.map ? 1 : 0 }, tint: { value: m.color || GREY }, alpha: { value: m.transparent ? m.opacity : 0 }, way: { value: new THREE.Vector4(world ? cs.tile : 1, turn ? turn.x : 1, turn ? turn.y : 0, world ? 1 : 0) } } });
      if (!g.attributes.uv && !world) b.uniforms.mapped.value = 0;
      const o = new THREE.Mesh(g, b); o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrix.copy(mesh.matrix); o.matrixWorld.copy(mesh.matrix); o.renderOrder = order; o.source = mesh;
      this.scene.add(o);
    }
    this.at = new Map(); this.slots = new Array(ACROSS * DOWN).fill(null); this.beat = 0; this.made = 0;
  }
  static key(x, z) { return (Math.floor(x / BLOCK) + 4096) * 8192 + Math.floor(z / BLOCK) + 4096; }
  /** The square of the block a tile lies in, or -1. */
  slotOf(x, z, d) {
    if (d > REACH) return -1;
    const s = this.at.get(GroundBake.key(x + 1, z + 1));
    if (!s) return -1;
    s.seen = this.beat; return s.i;
  }
  /** Draw the blocks that are broken near the camera and not drawn yet, the nearest first, a few a frame. */
  keep(renderer, F, eye) {
    this.beat++;
    const want = new Map();
    for (let p = 0; p < F.top; p++) {
      if (!F.used[p]) continue;
      const x = F.tx[p] * TILE + 1, z = F.tz[p] * TILE + 1, d = Math.hypot(x - eye.x, z - eye.z);
      if (d > REACH) continue;
      const k = GroundBake.key(x, z), s = this.at.get(k);
      if (s) { s.seen = this.beat; continue; }
      const w = want.get(k);
      if (!w || w.d > d) want.set(k, { k, d, x: Math.floor(x / BLOCK) * BLOCK, z: Math.floor(z / BLOCK) * BLOCK });
    }
    if (!want.size) return;
    const list = [...want.values()].sort((a, b) => a.d - b.d).slice(0, isMobile ? 1 : 4);
    const was = renderer.getRenderTarget(), clear = renderer.autoClear, shadow = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate;
    renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    const T = this.target, mips = T.texture;
    list.forEach((w, n) => {
      let i = this.slots.indexOf(null);
      if (i < 0) { let old = this.beat; this.slots.forEach((s, j) => { if (s.seen < old) { old = s.seen; i = j; } }); if (i < 0) return; this.at.delete(this.slots[i].k); }
      const s = this.slots[i] = { k: w.k, i, seen: this.beat };
      this.at.set(w.k, s);
      T.viewport.set(i % ACROSS * PX, Math.floor(i / ACROSS) * PX, PX, PX); T.scissor.copy(T.viewport);
      // (z of the world grows upward in the picture)
      this.cam.position.set(w.x + BLOCK / 2, 3, w.z + BLOCK / 2); this.cam.scale.set(1, -1, 1); this.cam.updateMatrixWorld(true);
      for (const o of this.scene.children) o.visible = !!o.source.parent;
      mips.generateMipmaps = n === list.length - 1;
      renderer.setRenderTarget(T); renderer.render(this.scene, this.cam);
      this.made++;
    });
    mips.generateMipmaps = true;
    renderer.setRenderTarget(was); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadow; renderer.shadowMap.needsUpdate = need;
  }
  /** Behind the loading screen: its programs linked, one block drawn (the first crater did that in play). */
  warm(renderer, x, z) { this.keep(renderer, { top: 1, used: [1], tx: [Math.floor(x / TILE)], tz: [Math.floor(z / TILE)] }, { x, z }); this.at.clear(); this.slots.fill(null); }
  dispose() { for (const o of this.scene.children) o.material.dispose(); this.scene.clear(); this.at.clear(); }
}
let _target = null;
const GREY = new THREE.Color(0.12, 0.12, 0.12); // (a sheet with a shader of its own says no colour)
