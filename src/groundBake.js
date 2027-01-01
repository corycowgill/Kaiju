// The street's own picture on its broken pieces.
//
// A plate of street torn up still has the lane line on it that it had. The sheets the plates come from are never changed,
// so what they look like from straight above can be drawn whenever it is wanted: blocks of BLOCK units, each a square of one
// picture, made when the ground in them is first broken near the camera, and thrown away for another when it is not seen.
// The colours only (no light, no shadow: groundView.js lights the plates), with a small shader of its own.
import * as THREE from 'three';
import { isMobile, Q_LOW } from './quality.js';
import { TILE } from './groundField.js';

export const BLOCK = 32, SPAN = 36;                   // u: a block, and the square drawn for it (plates at its edge reach over)
export const ACROSS = isMobile ? 4 : 8, DOWN = 4;     // the squares in the picture
const PX = isMobile || Q_LOW ? 256 : 512, REACH = isMobile ? 70 : 150; // (beyond it a plate is a few pixels: its ground's plain tone does)

const VS = /* glsl */`
varying vec2 vU; varying vec3 vC;
uniform vec4 way; // tile, turn (cos, sin), and 1: laid by where it is in the world, 0: by its own corners
uniform mat3 lay;  // (the map's own turn and repeat)
uniform float dyed; attribute vec3 color; // (1: its corners have colours. Not three's own switch: that would be a program more)
void main() {
  vec4 w = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  w = modelMatrix * w;
  vU = way.w > 0.5 ? vec2( w.x * way.y - w.z * way.z, w.x * way.z + w.z * way.y ) / way.x : ( lay * vec3( uv, 1.0 ) ).xy;
  vC = mix( vec3( 1.0 ), color, dyed );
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
    this.target = _target || (_target = new THREE.WebGLRenderTarget(ACROSS * PX, DOWN * PX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }));
    // (each square is drawn by itself with smooth edges first, then laid in its place: a lane line was a row of beads)
    this.one = _one || (_one = new THREE.WebGLRenderTarget(PX, PX, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: 4 }));
    if (!_lay) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      _lay = new THREE.Scene(); _lay.matrixWorldAutoUpdate = false;
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { one: { value: this.one.texture } }, vertexShader: 'varying vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'varying vec2 vU; uniform sampler2D one; void main() { gl_FragColor = texture2D( one, vU ); }' }));
      o.frustumCulled = false; _lay.add(o);
    }
    this.target.texture.anisotropy = isMobile ? 2 : 4; this.target.scissorTest = true;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 6);
    this.cam.rotation.set(-Math.PI / 2, 0, 0);
    for (const { mesh, order } of sheets) {
      if (mesh.userData.backdrop || !mesh.material.color) continue; // (the far city's picture, and what has a shader all its own)
      const m = mesh.material, g = mesh.geometry, cs = m.userData.chicagoSurface, turn = m.userData.chicagoTurn, world = !!cs && cs.kind <= 2, colours = !!(m.vertexColors && g.attributes.color);
      const b = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: !m.transparent,
        uniforms: { dyed: { value: colours ? 1 : 0 }, map: { value: m.map }, mapped: { value: m.map ? 1 : 0 }, tint: { value: m.color }, alpha: { value: m.transparent ? m.opacity : 0 }, way: { value: new THREE.Vector4(world ? cs.tile : 1, turn ? turn.x : 1, turn ? turn.y : 0, world ? 1 : 0) } } });
      if (!g.attributes.uv && !world) b.uniforms.mapped.value = 0;
      if (m.map && m.map.matrixAutoUpdate) m.map.updateMatrix();
      b.uniforms.lay = { value: m.map ? m.map.matrix : new THREE.Matrix3() };
      const o = mesh.isInstancedMesh ? new THREE.InstancedMesh(g, b, mesh.count) : new THREE.Mesh(g, b);
      if (mesh.isInstancedMesh) o.instanceMatrix = mesh.instanceMatrix;
      o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrix.copy(mesh.matrix); o.matrixWorld.copy(mesh.matrix); o.renderOrder = order + (m.transparent ? 1000 : 0); o.source = mesh; // (all of them go the see-through way, for one program; the solid ones first)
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
    // (nothing has been broken since, and the camera is in the same block: nothing to look for)
    const near = GroundBake.key(eye.x, eye.z), some = isMobile ? 1 : 2;
    if (this.done === F.stamped && this.near === near && this.ver === F.version) return;
    this.done = -1; this.near = near; this.ver = F.version;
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
    if (want.size <= some) this.done = F.stamped;
    if (!want.size) return;
    const list = [...want.values()].sort((a, b) => a.d - b.d).slice(0, some);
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
      renderer.setRenderTarget(this.one); renderer.render(this.scene, this.cam);
      renderer.setRenderTarget(T); renderer.render(_lay, this.cam);
      this.made++;
    });
    mips.generateMipmaps = true;
    renderer.setRenderTarget(was); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadow; renderer.shadowMap.needsUpdate = need;
  }
  /** The mean colour of each kind of ground in this city (linear, by KIND; null where there is next to none): the whole of it from
   *  above, a dot every few units, read back once. */
  means(renderer, S) {
    const W = Math.ceil(S.w / 3), H = Math.ceil(S.d / 3), T = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true }), px = new Uint8Array(W * H * 4), was = renderer.getRenderTarget(), shadow = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate;
    const cam = new THREE.OrthographicCamera(-S.w / 2, S.w / 2, S.d / 2, -S.d / 2, 0.1, 6), sum = [], out = [];
    cam.rotation.set(-Math.PI / 2, 0, 0); cam.position.set(S.x0 + S.w / 2, 3, S.z0 + S.d / 2); cam.scale.set(1, -1, 1); cam.updateMatrixWorld(true);
    for (const o of this.scene.children) o.visible = true;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(T); renderer.clear(); renderer.render(this.scene, cam); renderer.readRenderTargetPixels(T, 0, 0, W, H, px);
    renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = shadow; renderer.shadowMap.needsUpdate = need; T.dispose();
    for (let j = 1, n = 0; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const o = (j * W + i) * 4, at = Math.min(S.d - 3, Math.floor((j + 0.5) / H * S.d)) * S.w + Math.min(S.w - 3, Math.floor((i + 0.5) / W * S.w)), k = S.kind[at];
      if (k > 7 || px[o + 3] < 200 || S.kind[at + 2] !== k || S.kind[at - 2] !== k || S.kind[at + S.w * 2] !== k || S.kind[at - S.w * 2] !== k) continue;
      const s = sum[k] || (sum[k] = [0, 0, 0, 0]); for (let c = 0; c < 3; c++) s[c] += (px[o + c] / 255) ** 2; s[3]++;
    }
    for (let k = 0; k < 8; k++) out.push(sum[k] && sum[k][3] > 30 ? sum[k].slice(0, 3).map((v) => v / sum[k][3]) : null);
    return out;
  }
  /** Behind the loading screen: its programs linked, one block drawn (the first crater did that in play). */
  warm(renderer, x, z) { this.keep(renderer, { top: 1, used: [1], tx: [Math.floor(x / TILE)], tz: [Math.floor(z / TILE)] }, { x, z }); this.forget(); }
  /** Nothing is drawn yet. */
  forget() { this.done = -1; this.at.clear(); this.slots.fill(null); }
  dispose() { for (const o of this.scene.children) o.material.dispose(); this.scene.clear(); this.at.clear(); }
}
let _target = null, _one = null, _lay = null;
