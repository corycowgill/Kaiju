// The street round a crater, cracked.
//
// A hole in a street does not end where the last plate has gone: thin cracks run on from it, straight for a length, then
// with a kink, forking, thinner and thinner, and dirt lies thrown out along them. They are drawn on the whole street as one
// square a crater, which only makes what it lies on darker (the crack) or paler (dust on asphalt): no light of its own. They stop
// where the street does (a picture of what the ground is made of, a dot a unit: groundSurface.js), and where a hole is open
// (the stencil). They run out as the blow's front does: a clock set back takes them in again.
// The same square can hold a whole star, cracked from its middle: where something struck that the street withstood
// (addGroundCracks: round a fallen building, under a piece too light to break through, at the foot of a wall).
import * as THREE from 'three';
import { isMobile } from './quality.js';
import { outsideHoles } from './groundSurface.js';
import { KIND, isHard, isBlocked } from './groundField.js';

const CAP = isMobile ? 44 : 180, OWN = isMobile ? 16 : 60, REACH = 2.5; // (OWN: so many of them are kept for the craters' own, the first ones; REACH: how far out the square goes, in the crater's radius)
const SIZE = isMobile ? 512 : 1024;

/** Two stars of cracks (r, g) and thrown dirt (b): in the left half from a crater's edge outward, in the right half from the middle. */
function picture() {
  const c = document.createElement('canvas'), px = SIZE / 1024; let M = SIZE / 2, ox = M; c.width = SIZE * 2; c.height = SIZE;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, SIZE * 2, SIZE); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const line = (ink, a, r, way, left, wide, forks) => {
    let x = Math.cos(a) * r, y = Math.sin(a) * r; const all = left;
    while (left > 0) {
      const long = Math.min(left, 0.018 + 0.05 * rnd() ** 2), w = way + (rnd() - 0.5) * 1.25, nx = x + Math.cos(w) * long, ny = y + Math.sin(w) * long;
      // (each length bends back toward the way out, or it ran round in a ring)
      way += (rnd() - 0.5) * 0.3; const out = Math.atan2(ny, nx); way += Math.atan2(Math.sin(out - way), Math.cos(out - way)) * 0.12;
      if (Math.hypot(nx, ny) > 0.97) return;
      const k = left / all; g.strokeStyle = ink; g.globalAlpha = 0.45 + 0.5 * k; g.lineWidth = Math.max(0.9, wide * (0.25 + 0.75 * k)) * px;
      g.beginPath(); g.moveTo(ox + x * M, M + y * M); g.lineTo(ox + nx * M, M + ny * M); g.stroke();
      x = nx; y = ny; left -= long;
      if (forks > 0 && rnd() < 0.22) line(ink, Math.atan2(y, x), Math.hypot(x, y), way + (rnd() < 0.5 ? -1 : 1) * (0.55 + 0.6 * rnd()), left * (0.3 + 0.5 * rnd()), wide * (0.3 + 0.5 * k) , forks - 1);
    }
  };
  for (const ink of ['#f00', '#0f0']) {
    const n = 15;
    for (let k = 0; k < n; k++) { const a = (k + 0.9 * rnd()) / n * Math.PI * 2; line(ink, a, 0.47, a + (rnd() - 0.5) * 0.5, 0.16 + 0.4 * rnd() ** 1.3, 3.6 + 1.8 * rnd(), 2); }
    // (and some across, from one to the next: a plate that has not come loose yet)
    for (let k = 0; k < 13; k++) { const a = rnd() * 6.283, r = 0.62 + 0.17 * rnd(); line(ink, a, r, a + (rnd() < 0.5 ? 1.45 : -1.45), 0.06 + 0.12 * rnd(), 1.7, 0); }
  }
  g.fillStyle = '#00f';
  for (let k = 0; k < 5200; k++) {
    // (thrown out in streaks)
    const ray = Math.floor(rnd() * 23), a = ray * 2.39996 + (rnd() + rnd() - 1) * (0.1 + 0.28 * rnd()), r = 0.46 + 0.52 * rnd() ** (1.5 + (ray % 4) * 0.7), s = (0.5 + 2.4 * rnd() ** 5) * px;
    g.globalAlpha = 0.25 + 0.6 * rnd(); g.beginPath(); g.ellipse(ox + Math.cos(a) * r * M, M + Math.sin(a) * r * M, s * (1 + rnd()), s, a, 0, 6.3); g.fill();
  }
  // (the whole ones: paving cracked into plates, small ones in the middle, as far out as it goes each way. Arms that only
  // branch looked like the shadow of a bare tree)
  ox = M * 3; seed = 29;
  for (const ink of ['#f00', '#0f0']) {
    const n = 9, far = Array.from({ length: n }, () => 0.42 + 0.5 * rnd()), C = new Map(), q = 0.2;
    const at = (i, j) => { const k = i * 99 + j; let c = C.get(k); if (!c) C.set(k, c = [(i + j / 2 + (rnd() - 0.5) * 0.75) * q, (j * 0.866 + (rnd() - 0.5) * 0.75) * q]); return c; };
    // (the corner three plates share)
    const corner = (i, j, up) => { const a = up ? at(i, j) : at(i + 1, j + 1), b = at(i + 1, j), c = at(i, j + 1); return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]; };
    const bend = ([x, y]) => { const k = Math.hypot(x, y) ** 0.45; return [x * k, y * k]; };
    const reach = (a) => { const f = (a / 6.28318 + 1) % 1 * n, k = Math.floor(f), t = f - k; return far[k] * (1 - t) + far[(k + 1) % n] * t; };
    for (let j = -8; j <= 8; j++) for (let i = -12; i <= 12; i++) for (const [di, dj] of [[0, 0], [-1, 0], [0, -1]]) {
      const a = bend(corner(i, j, true)), b = bend(corner(i + di, j + dj, false)), ra = Math.hypot(a[0], a[1]), rb = Math.hypot(b[0], b[1]), r = Math.min(ra, rb), e = ra < rb ? a : b, end = reach(Math.atan2(e[1], e[0]));
      if (r > end || Math.max(ra, rb) > 0.97) continue;
      const k = 1 - r / end, mx = (a[0] + b[0]) / 2 + (rnd() - 0.5) * 0.035, my = (a[1] + b[1]) / 2 + (rnd() - 0.5) * 0.035;
      g.strokeStyle = ink; g.globalAlpha = Math.min(1, 0.3 + 1.1 * k); g.lineWidth = (2 + 5.5 * k * (0.6 + 0.7 * rnd())) * px;
      g.beginPath(); g.moveTo(ox + a[0] * M, M + a[1] * M); g.lineTo(ox + mx * M, M + my * M); g.lineTo(ox + b[0] * M, M + b[1] * M); g.stroke();
    }
  }
  g.fillStyle = '#00f';
  for (let k = 0; k < 900; k++) { const a = rnd() * 6.283, r = 0.6 * rnd() ** 1.4, s = (0.5 + 2 * rnd() ** 5) * px; g.globalAlpha = 0.2 + 0.5 * rnd(); g.beginPath(); g.ellipse(ox + Math.cos(a) * r * M, M + Math.sin(a) * r * M, s * (1 + rnd()), s, a, 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = isMobile ? 2 : 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const U = { uStar: { value: null }, uHard: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uNow: { value: 0 } };
let _mesh = null; // (kept from city to city)
function mesh() {
  if (_mesh) return _mesh;
  U.uStar.value = picture();
  const g = new THREE.InstancedBufferGeometry(), put = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
  g.setAttribute('aAt', put(4)); g.setAttribute('aHow', put(4)); g.instanceCount = 0; g.userData.shared = true;
  const m = outsideHoles(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    // (what is there, times twice what comes out of here: a half leaves it as it is)
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
      attribute vec4 aAt, aHow; // x, z, the square's half width, its turn; when it began, how strong, which star (2, 3: a whole one), how much dust of its own it may lay
      uniform vec4 uBox; varying vec2 vP, vK; varying vec4 vHow; varying float vFar;
      void main() {
        float c = cos( aAt.w ), s = sin( aAt.w ); vP = position.xz; vec2 at = aAt.xy + vec2( c * vP.x - s * vP.y, s * vP.x + c * vP.y ) * aAt.z;
        vK = ( at - uBox.xy ) / uBox.zw; vHow = aHow;
        vec4 p = viewMatrix * vec4( at.x, 0.14, at.y, 1.0 ); vFar = - p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStar, uHard; uniform highp float uNow; varying vec2 vP, vK; varying vec4 vHow; varying float vFar;
      void main() {
        float d = length( vP ); if ( d > 1.0 ) discard;
        float whole = step( 1.5, vHow.z ), two = step( 0.5, vHow.z - 2.0 * whole ); vec2 uv = vec2( vP.x * 0.25 + 0.25 + 0.5 * whole, vP.y * 0.5 + 0.5 );
        vec3 t = texture2D( uStar, uv ).rgb, blur = texture2D( uStar, uv, 3.0 ).rgb; float hard = texture2D( uHard, vK ).r, star = mix( t.r, t.g, two ), round = mix( blur.r, blur.g, two );
        // (the front: a fifth of a second from the edge outward)
        float run = smoothstep( 0.0, 0.12, uNow - vHow.x - d * 0.28 ), near = 1.0 - smoothstep( 110.0, 240.0, vFar );
        float tar = smoothstep( 0.78, 0.94, hard ), on = smoothstep( 0.42, 0.56, hard ) * smoothstep( 1.0, 0.75, d ), crack = star * on, dirt = max( t.b, blur.b * 0.8 ) * smoothstep( 0.12, 0.3, hard );
        // (on dark asphalt the dirt and the crack's chipped edge are the paler, on stone the darker)
        vec3 left = mix( vec3( 1.0 ), mix( vec3( 0.5, 0.45, 0.39 ), vec3( 1.9, 1.8, 1.62 ), tar ), vHow.w * clamp( dirt * 0.75 + tar * round * on * 2.4, 0.0, 1.0 ) ) * ( 1.0 - 0.88 * crack );
        gl_FragColor = vec4( mix( vec3( 1.0 ), left, run * near * vHow.y ) * 0.5, 1.0 );
      }`,
  }));
  _mesh = new THREE.Mesh(g, m); _mesh.name = 'cracks in the street'; _mesh.frustumCulled = false; _mesh.matrixAutoUpdate = false; _mesh.renderOrder = -0.75;
  _mesh.userData.groundView = _mesh.userData.vfxPool = _mesh.userData.kcDerived = true;
  return _mesh;
}

let _live = null; // (this city's)
/** A star of cracks about r in radius at (x, z). */
export function addGroundCracks(scene, x, z, r) {
  if (r > 0 && _live && _live.mesh.parent === scene) _live.star(x, z, Math.min(11, r * 0.85)); // (wider, one star lay across the whole block)
}
export class GroundCracks {
  constructor(scene, surface, isWater = null) {
    const M = this.mesh = mesh(), S = surface, px = new Uint8Array(S.w * S.d);
    // (255 asphalt, 175 stone and decks as low as the street, 64 soft ground: dirt lies there, no crack runs; 0 what is no ground)
    for (let i = 0; i < px.length; i++) { const k = S.kind[i], h = S.high ? S.high[i] : 0; px[i] = k === KIND.ASPHALT ? 255 : isHard(k) || (k === KIND.DECK && h > 0 && h < 13 && !isWater?.(S.x0 + i % S.w + 0.5, S.z0 + Math.floor(i / S.w) + 0.5)) ? 175 : isBlocked(k) ? 0 : 64; }
    U.uHard.value?.dispose();
    const t = U.uHard.value = new THREE.DataTexture(px, S.w, S.d, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    U.uBox.value.set(S.x0, S.z0, S.w, S.d);
    if (M.parent !== scene) scene.add(M);
    _live = this; this.clear();
  }
  clear() { this.next = [0, 0]; this.n = 0; const g = this.mesh.geometry, A = g.attributes; A.aAt.array.fill(0); A.aHow.array.fill(0); A.aAt.needsUpdate = A.aHow.needsUpdate = true; g.instanceCount = 0; this.mesh.visible = false; }
  /** Round a crater of radius r (to its rim's crest) at (x, z), struck at time t. strong: 0..1. */
  add(x, z, r, t, strong = 1, seed = 1) { const i = this.next[0]; this.next[0] = (i + 1) % OWN; this._put(i, x, z, r * REACH, t, strong, seed * 2.399, seed % 2); }
  /** A whole star, r wide, where nothing broke through. One to a place: a second net over the first was no street any more, black
   *  lines on white, and after twenty stomps they had taken every square there is. The wider of the two stays. */
  star(x, z, r, strong = 0.9) {
    const A = this.mesh.geometry.attributes.aAt.array; let i = -1;
    for (let k = OWN; k < this.n; k++) { const R = A[k * 4 + 2]; if (!R || Math.hypot(A[k * 4] - x, A[k * 4 + 1] - z) > Math.max(r, R) * 0.55) continue; if (R > r * 0.8) return; if (i < 0) i = k; else this._put(k, 0, 0, 0, 0, 0, 0, 0); }
    if (i < 0) { i = OWN + this.next[1]; this.next[1] = (this.next[1] + 1) % (CAP - OWN); }
    this._put(i, x, z, r, U.uNow.value, strong, Math.random() * 6.283, 2 + (i & 1));
  }
  /** How much of its dust a square may still lay where others lie already: they multiply, and asphalt under three of them was white. */
  _pale(x, z, r, but) {
    const A = this.mesh.geometry.attributes.aAt.array; let over = 0;
    for (let k = 0; k < this.n; k++) { const R = A[k * 4 + 2]; if (R && k !== but) over += Math.max(0, 1 - Math.hypot(A[k * 4] - x, A[k * 4 + 1] - z) / ((r + R) * 0.7)); }
    return Math.max(0, 1 - over);
  }
  _put(i, x, z, r, t, strong, turn, which) {
    const g = this.mesh.geometry, A = g.attributes.aAt, H = g.attributes.aHow;
    A.setXYZW(i, x, z, r, turn); H.setXYZW(i, t, strong, which, r ? this._pale(x, z, r, i) : 0); this.n = Math.max(this.n, i + 1);
    A.needsUpdate = H.needsUpdate = true; g.instanceCount = this.n; this.mesh.visible = true;
  }
  frame(now) { U.uNow.value = now; }
}
