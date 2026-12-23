// Wrestling VFX: the impact language (strike bursts, guard flash, parry ring,
// dizzy stars), slams (persistent ground cracks, dust rings, debris, ripples,
// water columns), throws (speed lines, drag dust, building punch-through, rope
// flash / snap), state and meter effects (momentum aura, exhaustion steam,
// grapple grind, telegraphs), the three finishers and the ceremony (entrance
// bursts, post pyro, confetti).
// OWNER: VFX engineer. Driven by bus events plus read-only fighter state; the
// combat core never calls in here.
//
// How it draws: EVERYTHING here is one instanced-sprite program on two meshes.
//  - burst: a ring buffer of sprites whose whole life (ballistics with drag,
//    size and alpha curves, erosion dissolve) is evaluated in the vertex shader
//    from attributes written once at spawn. No per-frame CPU work per particle;
//    the buffer is uploaded only on frames that spawn, and only the dirty range.
//    The first DECALS slots are a separate ring for long-lived ground cracks so
//    bursts never overwrite them.
//  - live: a small batch rewritten every frame for things that follow a bone
//    or a meter (stun stars, telegraph glints, guard, aura ring, reticles).
// Shapes come from one procedural 512x512 atlas (16 tiles: R = mask, G = hot
// core / shading, B = erosion map). Blending is premultiplied, so additive
// glows and normal-blended dust / debris / decals share the draw: 2 draw calls,
// 1 program, 1 texture for the whole mode, nothing allocated at spawn.
// Orientation modes: billboard, stretched along velocity (sparks, speed
// lines), flat on the ground (rings, cracks), beam between two points
// (columns, lightning, rope flashes), plane facing a normal (impact rings).
// The 'wrestlingFx' vfx builder stages the material so the START prewarm links
// it. The only real light is one pooled light (acquirePooledLight) on the
// biggest hits. Tiers scale counts and drop decorative layers; every read that
// matters to play (telegraphs, guard / parry, stun) exists on every tier.
import * as THREE from 'three';
import { EV } from './events.js';
import { registerBuilder, acquirePooledLight } from '../vfx.js';
import { fireAtomicBreath } from '../atomicBlast.js';
import { isMobile, Q_HIGH, Q_LOW } from '../quality.js';
import { setKaijuGlow, setLookFxDip } from '../look.js';
import { settleKaijuPowers } from '../kaijuPowers.js';
import { SIGNATURES } from './signatures.js';

const FULL = !isMobile && !Q_LOW;                 // desktop MED / HIGH: every layer
const PM = !isMobile ? (Q_HIGH ? 1 : Q_LOW ? 0.35 : 0.6) : (Q_LOW ? 0.2 : 0.35); // particle count multiplier
const CAP = !isMobile ? (Q_HIGH ? 2048 : 1280) : (Q_LOW ? 480 : 768);            // burst ring (incl. decals + long)
const DECALS = !isMobile ? 16 : 8;                // persistent ground cracks
const LONG = !isMobile ? (Q_HIGH ? 512 : 384) : (Q_LOW ? 96 : 160); // ceremony confetti: its own ring, so pyro churn never eats it
const LIVE_CAP = 96;
const STRIDE = 24;
const MAX_ANG = isMobile ? 0.75 : 1.5;            // sprite size cap as a fraction of view distance (overdraw)
const CRACK_LIFE = 70;                            // s a ground crack stays (fades over the last fifth)

// atlas tiles
const T_GLOW = 0, T_RING = 1, T_GLINT = 2, T_STREAK = 3, T_PUFF = 4, T_CRACK = 5, T_CHIP = 6, T_SHELL = 7,
  T_BURST = 8, T_ARC = 9, T_COL = 10, T_RIPPLE = 11, T_RETICLE = 12, T_BOLT = 13, T_STAR = 14, T_FLAME = 15;
// orientation modes
const M_BILL = 0, M_VEL = 1, M_FLAT = 2, M_BEAM = 3, M_PLANE = 4;

// ---- Atlas (painted once, lazily; no DOM) ----------------------------------

function _atlas() {
  const N = 512, TS = 128, data = new Uint8Array(N * N * 4);
  // deterministic value noise
  let seed = 1337;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const G = 64, lat = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) lat[i] = rand();
  const vn = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = lat[((yi & 63) << 6) | (xi & 63)], b = lat[((yi & 63) << 6) | ((xi + 1) & 63)];
    const c = lat[(((yi + 1) & 63) << 6) | (xi & 63)], d = lat[(((yi + 1) & 63) << 6) | ((xi + 1) & 63)];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 9.2, y * 2.1 + 3.7) * 0.3 + vn(x * 4.3 + 1.1, y * 4.3 + 7.9) * 0.15;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gs = (x, w) => Math.exp(-(x * x) / (w * w));
  const out = [0, 0, 1];
  const paint = (tile, fn) => {
    const ox = (tile % 4) * TS, oy = Math.floor(tile / 4) * TS;
    for (let py = 0; py < TS; py++) for (let px = 0; px < TS; px++) {
      const u = (px + 0.5) / TS * 2 - 1, v = (py + 0.5) / TS * 2 - 1;
      out[0] = 0; out[1] = 0; out[2] = 1;
      fn(u, v, Math.hypot(u, v), Math.atan2(v, u));
      // every tile fades out before its border so mips never bleed into a neighbour
      const edge = 1 - ss(0.9, 0.985, Math.max(Math.abs(u), Math.abs(v)));
      const i = ((oy + py) * N + ox + px) * 4;
      data[i] = Math.min(255, Math.max(0, out[0] * edge) * 255);
      data[i + 1] = Math.min(255, Math.max(0, out[1] * edge) * 255);
      data[i + 2] = Math.min(255, Math.max(0, out[2]) * 255);
      data[i + 3] = 255;
    }
  };
  // 0 soft glow
  paint(T_GLOW, (u, v, r) => { out[0] = gs(r, 0.47) * (1 - ss(0.8, 1, r)); out[1] = gs(r, 0.18); });
  // 1 shock ring: a sharp crest with a soft wake inside it
  paint(T_RING, (u, v, r) => {
    const d = r - 0.8;
    out[0] = gs(d, 0.035) + (d < 0 ? 0.4 * gs(d, 0.2) : 0);
    out[1] = gs(d, 0.02);
  });
  // 2 four-point glint
  paint(T_GLINT, (u, v, r) => {
    const au = Math.abs(u), av = Math.abs(v);
    const s = Math.exp(-au * 20 - av * 2.6) + Math.exp(-av * 20 - au * 2.6) + gs(r, 0.16);
    out[0] = s * (1 - ss(0.7, 0.95, r)); out[1] = gs(r, 0.1) + 0.5 * (Math.exp(-au * 34 - av * 4) + Math.exp(-av * 34 - au * 4));
  });
  // 3 streak: bright head (top), tapering tail
  paint(T_STREAK, (u, v) => {
    const s = (v + 1) / 2, head = 1 - ss(0.78, 0.95, s);
    out[0] = gs(u, 0.06 + 0.2 * s) * Math.pow(s, 1.4) * head; out[1] = gs(u, 0.07) * s * s * head;
  });
  // 4 dust / smoke puff: lumpy blob, top-lit, with an erosion map
  paint(T_PUFF, (u, v, r) => {
    const n = fbm(u * 2.4 + 5, v * 2.4 + 11), n2 = fbm(u * 3.6 + 21, v * 3.6 + 2);
    out[0] = 1 - ss(0.3, 0.9, r + (n - 0.5) * 0.55);
    out[1] = Math.min(1, Math.max(0, 0.45 + 0.4 * v + (n - 0.5) * 0.7));
    out[2] = Math.min(1, 0.2 + 0.8 * (n2 * 0.65 + (1 - r) * 0.5));
  });
  // 5 ground crack: jagged radial fractures with branches and two broken crater rings
  {
    const segs = []; // x0, y0, x1, y1, w0, w1
    const crack = (x, y, ang, len, w, steps, branch) => {
      for (let i = 0; i < steps; i++) {
        const a = ang + (rand() - 0.5) * 0.9, l = len / steps * (0.7 + rand() * 0.6);
        const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l, nw = w * (1 - (i + 1) / (steps + 0.6));
        if (Math.hypot(nx, ny) > 0.9) break;
        segs.push(x, y, nx, ny, w * (1 - i / (steps + 0.6)), nw);
        if (branch && rand() < 0.5) crack(nx, ny, a + (rand() < 0.5 ? 0.8 : -0.8), len * 0.4, nw, 2, false);
        x = nx; y = ny;
      }
    };
    for (let i = 0; i < 9; i++) crack(0, 0, i / 9 * Math.PI * 2 + rand() * 0.4, 0.62 + rand() * 0.3, 0.034, 5, true);
    for (const rr of [0.3, 0.56]) for (let i = 0; i < 14; i++) {
      if (rand() < 0.35) continue;
      const a0 = i / 14 * Math.PI * 2, a1 = a0 + Math.PI * 2 / 14, r0 = rr + (rand() - 0.5) * 0.07, r1 = rr + (rand() - 0.5) * 0.07;
      segs.push(Math.cos(a0) * r0, Math.sin(a0) * r0, Math.cos(a1) * r1, Math.sin(a1) * r1, 0.014, 0.014);
    }
    paint(T_CRACK, (u, v, r) => {
      let line = 0, core = 0;
      for (let i = 0; i < segs.length; i += 6) {
        const ax = segs[i], ay = segs[i + 1], bx = segs[i + 2] - ax, by = segs[i + 3] - ay;
        const h = Math.min(1, Math.max(0, ((u - ax) * bx + (v - ay) * by) / (bx * bx + by * by)));
        const d = Math.hypot(u - ax - bx * h, v - ay - by * h), w = segs[i + 4] + (segs[i + 5] - segs[i + 4]) * h + 0.004;
        line = Math.max(line, gs(d, w) + 0.35 * gs(d, w * 4));
        core = Math.max(core, gs(d, w * 0.7));
      }
      out[0] = Math.min(1, line + 0.55 * gs(r, 0.3)) * (1 - ss(0.8, 0.95, r));
      out[1] = core * (1 - ss(0.7, 0.95, r));
    });
  }
  // 6 chip: an angular shard with two facets (debris, confetti, turnbuckle bits)
  paint(T_CHIP, (u, v) => {
    const pl = [[1, 0.1, 0.55], [-0.8, 0.6, 0.6], [-0.5, -0.86, 0.62], [0.6, -0.8, 0.7], [0.3, 0.95, 0.72]];
    let m = 1;
    for (const p of pl) { const l = Math.hypot(p[0], p[1]); m = Math.min(m, (p[2] - (u * p[0] + v * p[1]) / l) / 0.05); }
    out[0] = Math.min(1, Math.max(0, m)); out[1] = u * 0.5 + v * 0.8 > 0.05 ? 0.95 : 0.3;
  });
  // 7 shell: a sphere seen as a disc (faint centre, bright limb)
  paint(T_SHELL, (u, v, r) => { const m = 1 - ss(0.86, 0.95, r); out[0] = (0.1 + 0.9 * Math.pow(r / 0.9, 5)) * m; out[1] = Math.pow(Math.min(1, r / 0.9), 12) * m; });
  // 8 starburst: uneven radial rays around a hot core
  paint(T_BURST, (u, v, r, a) => {
    const s1 = Math.pow(Math.abs(Math.sin(a * 3.5 + 1.3)), 16), s2 = Math.pow(Math.abs(Math.sin(a * 5.5 + 0.4)), 26) * 0.8;
    out[0] = gs(r, 0.3) + (s1 * (1 - ss(0.25, 0.92, r)) + s2 * (1 - ss(0.15, 0.7, r))) * Math.exp(-r * 1.1);
    out[1] = gs(r, 0.17) + 0.5 * s1 * Math.exp(-r * 5);
  });
  // 9 crescent: a thick arc opening downwards, tapered to points
  paint(T_ARC, (u, v, r) => {
    const da = Math.atan2(u, v), taper = Math.max(0, 1 - (da / 1.3) * (da / 1.3));
    out[0] = gs(r - 0.7, 0.03 + 0.1 * taper) * taper; out[1] = gs(r - 0.72, 0.045 * taper + 0.001) * taper;
  });
  // 10 column: core + halo across, streaky along, flared base, fading top
  paint(T_COL, (u, v) => {
    const s = (v + 1) / 2, n = fbm(u * 5 + 3, v * 1.3 + 8), end = ss(0, 0.06, s) * (1 - ss(0.5, 0.98, s));
    const w = 1 + 0.9 * (1 - ss(0, 0.2, s));
    out[0] = (0.5 * gs(u, 0.5 * w) + gs(u, 0.2 * w)) * end * (0.6 + 0.4 * n);
    out[1] = gs(u, 0.11 * w) * end;
    out[2] = Math.min(1, 0.25 + 0.75 * (n * 0.7 + (1 - s) * 0.45));
  });
  // 11 ripple: three thin concentric rings
  paint(T_RIPPLE, (u, v, r) => { out[0] = 0.9 * gs(r - 0.84, 0.022) + 0.55 * gs(r - 0.68, 0.028) + 0.3 * gs(r - 0.5, 0.034); out[1] = 0.6 * gs(r - 0.84, 0.012); });
  // 12 reticle: a segmented ring, a dashed inner ring and four ticks
  paint(T_RETICLE, (u, v, r, a) => {
    const gap = ss(0.1, 0.16, Math.abs(Math.sin(a * 2 + Math.PI / 2))), dash = ss(0.2, 0.3, Math.abs(Math.sin(a * 8)));
    const tick = Math.max(gs(u, 0.022) * ss(0.56, 0.6, Math.abs(v)), gs(v, 0.022) * ss(0.56, 0.6, Math.abs(u))) * (1 - ss(0.86, 0.9, r));
    out[0] = Math.max(gs(r - 0.76, 0.03) * gap, 0.7 * gs(r - 0.48, 0.018) * dash, tick);
    out[1] = 0.5 * out[0];
  });
  // 13 lightning segment: runs bottom to top, starts and ends on the axis, one fork
  paint(T_BOLT, (u, v) => {
    const s = (v + 1) / 2, env = Math.sin(Math.PI * Math.min(1, Math.max(0, s)));
    const x = ((vn(s * 7 + 3, 1.5) - 0.5) * 0.7 + (vn(s * 19 + 8, 4.5) - 0.5) * 0.25) * env;
    const fx = x + (s - 0.42) * 0.9, fork = s > 0.42 ? (1 - ss(0.42, 0.85, s)) : 0;
    out[0] = gs(u - x, 0.035) + 0.4 * gs(u - x, 0.15) + fork * (0.8 * gs(u - fx, 0.025) + 0.25 * gs(u - fx, 0.1));
    out[1] = gs(u - x, 0.02) + 0.6 * fork * gs(u - fx, 0.014);
  });
  // 14 five-point star (dizzy stars)
  paint(T_STAR, (u, v, r) => {
    const k1x = 0.809016994, k1y = -0.587785252;
    let px = Math.abs(u), py = v;
    let d = Math.max(k1x * px + k1y * py, 0); px -= 2 * d * k1x; py -= 2 * d * k1y;
    d = Math.max(-k1x * px + k1y * py, 0); px -= 2 * d * -k1x; py -= 2 * d * k1y;
    px = Math.abs(px); py -= 0.8;
    const bax = 0.45 * -k1y, bay = 0.45 * k1x - 1, h = Math.min(0.8, Math.max(0, (px * bax + py * bay) / (bax * bax + bay * bay)));
    const sd = Math.hypot(px - bax * h, py - bay * h) * Math.sign(py * bax - px * bay);
    out[0] = 1 - ss(-0.03, 0.03, sd); out[1] = Math.max(0, 1 - r * 1.5);
  });
  // 15 flame wisp: a wobbling teardrop that erodes from the tip down
  paint(T_FLAME, (u, v) => {
    const s = (v + 1) / 2, n = fbm(u * 3 + 14, v * 2 + 6);
    const w = 0.5 * Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, s)), 0.55)) * (1 - 0.6 * s) + 0.001;
    const x = (vn(s * 4 + 2, 9.5) - 0.5) * 0.5 * s;
    out[0] = (1 - ss(w * 0.35, w, Math.abs(u - x))) * ss(0, 0.08, s);
    out[1] = (1 - ss(0, w * 0.6, Math.abs(u - x))) * (1 - s);
    out[2] = Math.min(1, 0.2 + 0.8 * (n * 0.6 + (1 - s) * 0.55));
  });
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

// ---- The sprite program ------------------------------------------------------

const _VS = `
  uniform float uT; uniform float uMaxAng;
  attribute vec4 aP0;   // xyz spawn position, w spawn time
  attribute vec4 aVel;  // xyz velocity (beam: the full vector; plane: the normal), w life
  attribute vec4 aSz;   // size0, size1, aspect / stretch (negative: flutter), rotation
  attribute vec4 aPh;   // drag (beam: growth rate), gravity, spin, tile + hold
  attribute vec4 aCol;  // rgb, intensity
  attribute vec4 aFx;   // additive, mode, fade-in, erosion
  varying vec2 vUv; varying vec4 vCol; varying vec2 vK;
  void main() {
    float age = uT - aP0.w;
    float k = age / max(aVel.w, 0.0001);
    if (age < 0.0 || k >= 1.0 || aCol.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float mode = aFx.y;
    float tile = floor(aPh.w + 0.001), hold = fract(aPh.w + 0.001);
    vec2 c = position.xy;
    vec3 p = aP0.xyz, v = aVel.xyz;
    float size = mix(aSz.x, aSz.y, aSz.y >= aSz.x ? 1.0 - (1.0 - k) * (1.0 - k) : k);
    float asp = abs(aSz.z);
    float rot = aSz.w + aPh.z * age;
    float cs = cos(rot), sn = sin(rot);
    vec2 uv = c + 0.5;
    vec4 mv;
    if (mode < 2.5) {
      float dr = aPh.x;
      float td = dr > 0.001 ? (1.0 - exp(-dr * age)) / dr : age;
      p += v * td; p.y -= 0.5 * aPh.y * age * age;
      if (aPh.y > 0.0) p.y = max(p.y, 0.25);
      if (mode < 0.5) {
        mv = viewMatrix * vec4(p, 1.0);
        size = min(size, uMaxAng * -mv.z);
        if (aSz.z < 0.0) asp *= cos(age * 9.0 + aSz.w * 7.0);
        vec2 o = vec2(c.x * asp, c.y) * size;
        mv.xy += vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
      } else if (mode < 1.5) {
        vec3 vel = v * exp(-dr * age); vel.y -= aPh.y * age;
        mv = viewMatrix * vec4(p, 1.0);
        vec2 d = (viewMatrix * vec4(vel, 0.0)).xy;
        float l = length(d); d = l > 0.0001 ? d / l : vec2(0.0, 1.0);
        size = min(size, uMaxAng * -mv.z);
        mv.xy += d * (c.y * size * asp) + vec2(-d.y, d.x) * (c.x * size);
      } else {
        vec2 o = vec2(c.x * asp, c.y) * size;
        p.xz += vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
        mv = viewMatrix * vec4(p, 1.0);
      }
    } else if (mode < 3.5) {
      float grow = aPh.x > 0.0 ? min(1.0, k * aPh.x) : 1.0;
      vec3 q = p + v * (uv.y * grow);
      q += normalize(cross(v, cameraPosition - q)) * (c.x * size);
      mv = viewMatrix * vec4(q, 1.0);
    } else {
      vec3 n = normalize(v);
      vec3 t = abs(n.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n));
      vec3 b = cross(n, t);
      vec2 o = vec2(c.x * asp, c.y) * size;
      o = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
      mv = viewMatrix * vec4(p + t * o.x + b * o.y, 1.0);
    }
    float a = aCol.a * (aFx.z > 0.0 ? clamp(k / aFx.z, 0.0, 1.0) : 1.0) * (1.0 - smoothstep(hold, 1.0, k));
    a *= smoothstep(4.0, 12.0, -mv.z);   // never a screen-filling sprite when the camera is inside it
    vUv = (vec2(mod(tile, 4.0), floor(tile * 0.25)) + uv) * 0.25;
    vCol = vec4(aCol.rgb, a);
    vK = vec2(aFx.w * k * 1.05, aFx.x);
    gl_Position = projectionMatrix * mv;
  }`;
const _FS = `
  uniform sampler2D uAtlas;
  varying vec2 vUv; varying vec4 vCol; varying vec2 vK;
  const float OCC = 0.55;
  void main() {
    vec4 t = texture2D(uAtlas, vUv);
    float a = t.r * vCol.a * smoothstep(vK.x, vK.x + 0.18, t.b);
    vec3 hot = mix(vCol.rgb, vec3(max(vCol.r, max(vCol.g, vCol.b))), 0.6) * 1.5;
    vec3 col = mix(vCol.rgb * (0.7 + 0.6 * t.g), mix(vCol.rgb, hot, t.g), vK.y);
    // premultiplied. Glows are not purely additive: they also hold back OCC of what is behind them, so a
    // signature colour still reads as that colour over a bright hazy sky instead of clipping to white
    gl_FragColor = vec4(col * a, min(1.0, a) * (1.0 - vK.y * (1.0 - OCC)));
    #include <colorspace_fragment>
  }`;

let _S = null; // { mat, burst, live }: built once per page, reused across restarts
function _quad() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.userData.shared = g.userData.template = true; // a scene teardown must not dispose it
  return g;
}
function _batch(mat, cap, order) {
  const arr = new Float32Array(cap * STRIDE);
  const ib = new THREE.InstancedInterleavedBuffer(arr, STRIDE, 1);
  ib.setUsage(THREE.DynamicDrawUsage);
  const g = _quad();
  ['aP0', 'aVel', 'aSz', 'aPh', 'aCol', 'aFx'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false; mesh.renderOrder = order; mesh.visible = false;
  // pending: what the GPU copy still lacks (0 nothing, 1 the range, 2 everything); cleared when three uploads
  const Bt = { arr, ib, g, mesh, cap, lo: 1e9, hi: -1, until: 0, cur: 0, dcur: 0, lcur: 0, n: 0, pending: 2, range: { start: 0, count: 0 } };
  ib.onUpload(() => { Bt.pending = 0; });
  return Bt;
}
function _sys() {
  if (_S) return _S;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uMaxAng: { value: MAX_ANG }, uAtlas: { value: _atlas() } },
    vertexShader: _VS, fragmentShader: _FS,
    transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  _S = { mat, burst: _batch(mat, CAP, 5), live: _batch(mat, LIVE_CAP, 6) };
  return _S;
}

// Prewarm: game.js stages every builder behind the loading screen and links
// what it finds. One visible sprite on the real material is the whole set.
let _stage = null;
registerBuilder('wrestlingFx', (opts) => {
  if (!_stage) {
    _stage = _batch(_sys().mat, 1, 5);
    _stage.arr.set([0, 2, 0, 0, 0, 1, 0, 1, 4, 4, 1, 0, 0, 0, 0, T_GLOW + 0.9, 1, 1, 1, 0.5, 1, M_BILL, 0, 0]);
    _stage.mesh.visible = true;
  }
  opts.world.scene.add(_stage.mesh);
  return null;
});

// ---- Palette -------------------------------------------------------------------

// [main (the beam colour when the config has one), accent]
const SIG = { godzilla: [0x66ff66, 0xc8ff7a], ghidorah: [0x5fe3ff, 0x9ff3ff], mecha: [0xff3366, 0xff8800],
  cindervault: [0xff6627, 0xffb347], brineveil: [0x39dfd7, 0x5eafff], rimehorn: [0x73baff, 0xe7faff],
  vesperax: [0xbe62ff, 0xf4ccff], thornwake: [0xa4c653, 0xd8b45a], ferrumaw: [0xff6589, 0x8fb0ff] };
const C = (r, g, b) => new THREE.Color(r, g, b);
const WHITE = C(1, 1, 1), GOLD = C(1, 0.8, 0.28), GUARD = C(0.5, 0.78, 1), STARY = C(1, 0.88, 0.25), DANGER = C(1, 0.22, 0.1);
const DUST = C(0.52, 0.45, 0.37), EARTH = C(0.13, 0.105, 0.08), GRASS = C(0.12, 0.19, 0.07), CONCRETE = C(0.56, 0.54, 0.51);
const STEAM = C(0.82, 0.85, 0.9), WATER = C(0.62, 0.76, 0.9), CHAR = C(0.03, 0.026, 0.022), STEEL = C(0.5, 0.52, 0.58), SPARK = C(1, 0.62, 0.25);

const rnd = Math.random;
const rr = (a, b) => a + rnd() * (b - a);
const cnt = (n) => Math.max(1, Math.round(n * PM));
const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** @returns {{ start, update, updateIdle, dispose, stats }} */
export function createVfx(ctx, W) {
  const offs = [];
  let S = null, B = null, L = null;
  let T = 0;             // effect clock: simulation seconds (frozen by hit-stop, stretched by slow-mo)
  let spawned = 0;
  let _long = false;     // P() writes into the long-lived ring while set (confetti)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  const _col = new THREE.Color(), _col2 = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
  const _bz = { origin: new THREE.Vector3(), dir: new THREE.Vector3() };

  // ---- writers ----
  function _write(Bt, i, tile, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, add, drag, grav, rot, spin, asp, fin, hold, erode, t0) {
    const A = Bt.arr, o = i * STRIDE;
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t0;
    A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life;
    A[o + 8] = s0; A[o + 9] = s1; A[o + 10] = asp; A[o + 11] = rot;
    A[o + 12] = drag; A[o + 13] = grav; A[o + 14] = spin; A[o + 15] = tile + Math.min(0.98, hold);
    A[o + 16] = col.r; A[o + 17] = col.g; A[o + 18] = col.b; A[o + 19] = a;
    A[o + 20] = add; A[o + 21] = mode; A[o + 22] = fin; A[o + 23] = erode;
    if (i < Bt.lo) Bt.lo = i;
    if (i > Bt.hi) Bt.hi = i;
  }
  /** One burst sprite. a: intensity (additive may exceed 1). delay: seconds until it appears. */
  function P(tile, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, add, drag = 0, grav = 0, rot = 0, spin = 0, asp = 1, fin = 0, hold = 0, erode = 0, delay = 0) {
    if (!B) return;
    let i;
    if (_long) { i = DECALS + B.lcur; B.lcur = (B.lcur + 1) % LONG; }
    else { i = DECALS + LONG + B.cur; B.cur = (B.cur + 1) % (CAP - DECALS - LONG); }
    _write(B, i, tile, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, add, drag, grav, rot, spin, asp, fin, hold, erode, T + delay);
    if (T + delay + life > B.until) B.until = T + delay + life;
    spawned++;
  }
  /** A long-lived ground decal (its own ring: bursts never overwrite it). */
  function D(tile, x, z, size, col, a, life, rot) {
    if (!B) return;
    const i = B.dcur;
    B.dcur = (B.dcur + 1) % DECALS;
    _write(B, i, tile, M_FLAT, x, 0.14, z, 0, 0, 0, life, size, size, col, a, 0, 0, 0, rot, 0, 1, 0.004, 0.8, 0, T);
    if (T + life > B.until) B.until = T + life;
  }
  /** One live sprite, valid for this frame only. (ax, ay, az): beam vector / plane normal. */
  function LV(tile, mode, x, y, z, size, col, a, add, rot = 0, asp = 1, ax = 0, ay = 1, az = 0) {
    if (!L || L.n >= LIVE_CAP) return;
    _write(L, L.n++, tile, mode, x, y, z, ax, ay, az, 1, size, size, col, a, add, 0, 0, rot, 0, asp, 0, 0.97, 0, T);
  }
  /** Hand the rows written since the last flush to three (one reused range object: no allocation). */
  function _flush(Bt, whole) {
    const ib = Bt.ib, r = Bt.range;
    if (whole || Bt.pending === 2) {
      if (!whole && Bt.hi < 0) return;
      ib.updateRanges.length = 0; Bt.pending = 2; ib.needsUpdate = true;
    } else if (Bt.hi >= 0) {
      let lo = Bt.lo * STRIDE, hi = (Bt.hi + 1) * STRIDE;
      if (Bt.pending === 1) { lo = Math.min(lo, r.start); hi = Math.max(hi, r.start + r.count); } // not drawn since: widen
      r.start = lo; r.count = hi - lo;
      ib.updateRanges.length = 0; ib.updateRanges.push(r);
      Bt.pending = 1; ib.needsUpdate = true;
    }
    Bt.lo = 1e9; Bt.hi = -1;
  }

  // ---- building blocks ----
  /** Sparks in a cone around (dx, dy, dz). */
  function sparks(x, y, z, dx, dy, dz, n, sp0, sp1, spread, col, size, life, grav, a = 1.6) {
    for (let i = 0; i < n; i++) {
      let vx = dx + (rnd() - 0.5) * 2 * spread, vy = dy + (rnd() - 0.5) * 2 * spread, vz = dz + (rnd() - 0.5) * 2 * spread;
      const l = Math.hypot(vx, vy, vz) || 1, sp = rr(sp0, sp1) / l;
      vx *= sp; vy *= sp; vz *= sp;
      P(T_STREAK, M_VEL, x, y, z, vx, vy, vz, life * rr(0.6, 1.3), size * rr(0.7, 1.3), size * 0.3, col, a, 1, 1.6, grav, 0, 0, rr(4, 7));
    }
  }
  /** Debris chips thrown up and out (normal-blended, tumbling, they land and fade). */
  function chips(x, y, z, dx, dz, n, out0, out1, up0, up1, col, s0, s1, life = 1.5) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, o = rr(out0, out1);
      const vx = Math.cos(a) * o + dx * out1, vz = Math.sin(a) * o + dz * out1, sz = rr(s0, s1), k = rr(0.7, 1.15);
      _col.copy(col).multiplyScalar(k);
      P(T_CHIP, M_BILL, x + Math.cos(a) * 2, y, z + Math.sin(a) * 2, vx, rr(up0, up1), vz, life * rr(0.8, 1.2), sz, sz, _col, 1, 0, 0.5, 70, rnd() * TAU, rr(-9, 9), rr(0.6, 1.4), 0, 0.7);
    }
  }
  /** A ring of dust puffs rolling outward along the ground. */
  function dustRing(x, z, n, r0, sp0, sp1, s0, s1, life, col, a) {
    const ph = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const an = ph + i / n * TAU + rr(-0.15, 0.15), cs = Math.cos(an), sn = Math.sin(an), sp = rr(sp0, sp1);
      P(T_PUFF, M_BILL, x + cs * r0, rr(1.5, 3.5), z + sn * r0, cs * sp, rr(1, 5), sn * sp, life * rr(0.8, 1.25), s0 * rr(0.8, 1.2), s1 * rr(0.8, 1.25), col, a, 0, 2.6, -1.5, rnd() * TAU, rr(-0.6, 0.6), 1, 0.08, 0.25, 1);
    }
  }
  /** Flat expanding ground ring. */
  function gring(x, z, r0, r1, life, col, a, tile = T_RING, delay = 0, y = 0.35) {
    P(tile, M_FLAT, x, y, z, 0, 0, 0, life, r0 * 2.5, r1 * 2.5, col, a, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.2, 0, delay);
  }
  /** Jagged bolt from a to b: a chain of beam segments, with a re-strike. */
  function bolt(x0, y0, z0, x1, y1, z1, segs, jit, width, col, a, life, delay = 0) {
    let px = x0, py = y0, pz = z0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs, j = i < segs ? jit : 0;
      const nx = x0 + (x1 - x0) * t + rr(-j, j), ny = y0 + (y1 - y0) * t + rr(-j, j) * 0.4, nz = z0 + (z1 - z0) * t + rr(-j, j);
      const ex = (nx - px) * 1.06, ey = (ny - py) * 1.06, ez = (nz - pz) * 1.06;
      P(T_BOLT, M_BEAM, px, py, pz, ex, ey, ez, life, width, width * 0.5, col, a, 1, 0, 0, 0, 0, 1, 0, 0.3, 0, delay);
      if (FULL) P(T_BOLT, M_BEAM, px, py, pz, ex, ey, ez, life * 0.6, width * 1.5, width, WHITE, a * 0.7, 1, 0, 0, 0, 0, 1, 0, 0.2, 0, delay + life * 0.75);
      px = nx; py = ny; pz = nz;
    }
  }
  /** Column rising from the ground (water, pyro, sky beams). */
  function column(x, y, z, h, w0, w1, life, col, a, add, grow = 5, erode = 1, delay = 0) {
    P(T_COL, M_BEAM, x, y, z, 0, h, 0, life, w0, w1, col, a, add, grow, 0, 0, 0, 1, 0, 0.3, erode, delay);
  }
  // The one pooled light: a short pulse on the heaviest moments
  const light = { l: null, seq: 0, t: 0, dur: 0, I: 0 };
  function flashLight(x, y, z, col, intensity, dur) {
    if (!ctx.scene) return;
    const l = acquirePooledLight(ctx.scene);
    if (!l) return;
    light.l = l; light.seq = (l._seq = (l._seq || 0) + 1);
    light.t = 0; light.dur = dur; light.I = intensity;
    l.position.set(x, y, z); l.color.copy(col); l.intensity = intensity; l.distance = 150;
  }
  function tickLight(dt) {
    const l = light.l;
    if (!l) return;
    light.t += dt;
    const mine = l._seq === light.seq;
    if (light.t >= light.dur || !mine) { if (mine) { l.intensity = 0; l.distance = 60; l.color.setHex(0xffaa33); } light.l = null; return; }
    const k = 1 - light.t / light.dur;
    l.intensity = light.I * k * k;
  }

  // ---- fighters ----
  const pal = { player: { main: C(1, 1, 1), alt: C(1, 1, 1), hot: C(1, 1, 1), glow: C(1, 1, 1) }, rival: { main: C(1, 1, 1), alt: C(1, 1, 1), hot: C(1, 1, 1), glow: C(1, 1, 1) } };
  const mkSt = () => ({
    auraAcc: 0, full: false, exhausted: false, steamAcc: 0, blockK: 0, stunT: 0,
    trail: { on: false, type: '', dx: 0, dz: 1, t: 0, acc: 0, dacc: 0, by: 'player', px: 0, py: 0, pz: 0 },
    tele: { on: false, t: 0, dur: 0, heavy: false, both: false, hand: 'handR' },
    glow: 0, glowHex: -1, cbAcc: 0,
  });
  const st = { player: mkSt(), rival: mkSt() };
  const fighter = (id) => (id === 'player' || id === 'rival' ? W[id] : null);
  const colOf = (id) => (pal[id] || pal.player).main;
  function chest(f, out) {
    f.center(out);
    if (!(out.y > f.pos.y + 6)) out.y = f.pos.y + f.height * 0.55; // lying down / no hips bone: keep effects off the floor
    return out;
  }
  function headPos(f, out) {
    const h = (f.bones && f.bones.head) || f.head;
    if (h) return h.getWorldPosition(out);
    return out.copy(f.pos).setY(f.pos.y + f.height * 0.9);
  }
  /** anims.js anchors ('crown', 'hands', 'back', 'mouth', 'chest'...) where it offers them; bones until then. */
  function anchor(f, name, out) {
    const A = W.anims;
    if (A && typeof A.anchor === 'function') { const r = A.anchor(f, name, out); if (r !== false && r !== null) return out; }
    if (name === 'crown') { headPos(f, out); out.y += f.key === 'mecha' ? 2.5 : f.key === 'ghidorah' ? 6 : 5; return out; }
    if (name === 'hands') { bonePos(f, 'handL', out); bonePos(f, 'handR', _c); return out.add(_c).multiplyScalar(0.5); }
    if (name === 'handL' || name === 'handR') return bonePos(f, name, out);
    if (name === 'back') return bonePos(f, 'spine', out);
    return headPos(f, out);
  }
  function bonePos(f, name, out) {
    const b = f.bones && f.bones[name];
    if (b) return b.getWorldPosition(out);
    return chest(f, out);
  }
  /** Unit horizontal direction a -> b into (_dirX, _dirZ). */
  let _dx = 0, _dz = 1;
  function dir2(ax, az, bx, bz) {
    const x = bx - ax, z = bz - az, l = Math.hypot(x, z);
    if (l < 0.001) { _dx = 0; _dz = 1; } else { _dx = x / l; _dz = z / l; }
  }

  // ---- impact language ----
  function fxStrike(e, wMul = 1) {
    const A = fighter(e.who), V = fighter(e.target);
    const col = colOf(e.who), heavy = e.kind && e.kind !== 'light';
    const w = Math.min(1.3, Math.max(0.15, (e.impact || (heavy ? 0.7 : 0.3)) * wMul + (heavy ? 0.15 : 0)));
    if (A && V) dir2(A.pos.x, A.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
    const x = e.x, y = e.y, z = e.z, dx = _dx, dz = _dz;
    // starburst + a hot centre, held through the hit-stop
    P(T_BURST, M_BILL, x, y, z, 0, 0, 0, 0.13 + 0.12 * w, 9 + 10 * w, 16 + 24 * w, col, 1.0, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.1);
    P(T_GLOW, M_BILL, x, y, z, 0, 0, 0, 0.09 + 0.06 * w, 4 + 5 * w, 2, WHITE, 0.8, 1);
    // the shock arc: a ring in the plane the blow travels through
    P(T_RING, M_PLANE, x, y, z, dx, 0.12, dz, 0.2 + 0.14 * w, 5, 20 + 30 * w, col, 0.9, 1, 0, 0, 0, 0, 1, 0, 0.15);
    if (heavy) P(T_ARC, M_PLANE, x - dx * 2, y, z - dz * 2, dx, 0.1, dz, 0.3, 14, 36 + 20 * w, WHITE, 0.9, 1, 0, 0, rnd() * TAU, 3, 1, 0, 0.2);
    sparks(x, y, z, dx, 0.35, dz, cnt(7 + 22 * w), 40, 80 + 60 * w, 0.75, col, 1.1 + 0.5 * w, 0.4, 60);
    if (w > 0.5) {
      sparks(x, y, z, dx, 0.5, dz, cnt(8 * w), 30, 70, 1, WHITE, 0.9, 0.5, 70, 1.2);
      if (FULL) chips(x, y, z, dx * 0.6, dz * 0.6, cnt(6 * w), 6, 26, 10, 34, EARTH, 0.7, 1.5, 1.1);
      flashLight(x, y, z, col, 5 + 5 * w, 0.25);
    }
    if (e.counter) P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.28, 34, 10, WHITE, 1.4, 1, 0, 0, 0.4, 2, 1, 0, 0.2);
  }
  function fxBlock(e) {
    const A = fighter(e.who), V = fighter(e.target), x = e.x, y = e.y, z = e.z;
    if (A && V) dir2(V.pos.x, V.pos.z, A.pos.x, A.pos.z); else { _dx = 0; _dz = 1; } // out of the guard, at the attacker
    const dx = _dx, dz = _dz;
    _col.copy(GUARD).lerp(colOf(e.target), 0.25);
    // a flat cool disc on the guard: nothing like the warm starburst of a clean hit
    P(T_SHELL, M_PLANE, x, y, z, dx, 0, dz, 0.3, 15, 22, _col, 1.3, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_RING, M_PLANE, x, y, z, dx, 0, dz, 0.26, 8, 30, _col, 1.2, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_RETICLE, M_PLANE, x, y, z, dx, 0, dz, 0.3, 20, 24, WHITE, 0.6, 1, 0, 0, rnd() * TAU, 1.5, 1, 0, 0.3);
    // sparks skid sideways off it instead of going through
    sparks(x, y, z, dz, 0.2, -dx, cnt(6), 30, 60, 0.4, _col, 0.9, 0.3, 40, 1.3);
    sparks(x, y, z, -dz, 0.2, dx, cnt(6), 30, 60, 0.4, _col, 0.9, 0.3, 40, 1.3);
    if (V) st[V.id].blockK = 1;
  }
  function fxReversal(e) {
    const x = e.x, y = e.y, z = e.z, D0 = fighter(e.who), A = fighter(e.target);
    if (D0 && A) dir2(D0.pos.x, D0.pos.z, A.pos.x, A.pos.z); else { _dx = 0; _dz = 1; }
    const dx = _dx, dz = _dz;
    // gold parry rings + a big four-point flash: the loudest read in the set
    P(T_RING, M_PLANE, x, y, z, dx, 0.05, dz, 0.4, 6, 62, GOLD, 1.4, 1, 0, 0, 0, 0, 1, 0, 0.15);
    P(T_RING, M_PLANE, x, y, z, dx, 0.05, dz, 0.4, 4, 44, WHITE, 1.2, 1, 0, 0, 0, 0, 1, 0, 0.15, 0, 0.07);
    P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.38, 46, 12, GOLD, 1.1, 1, 0, 0, 0.6, -1.4, 1, 0, 0.25);
    P(T_GLOW, M_BILL, x, y, z, 0, 0, 0, 0.14, 9, 4, GOLD, 1.0, 1);
    for (let i = 0; i < cnt(18); i++) {
      const a = rnd() * TAU, el = rr(-0.4, 0.9), sp = rr(50, 110);
      P(T_STREAK, M_VEL, x, y, z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp, rr(0.3, 0.55), 1.3, 0.4, GOLD, 1.8, 1, 2.2, 50, 0, 0, 6);
    }
    flashLight(x, y, z, GOLD, 9, 0.3);
  }
  function fxStagger(e) {
    const f = fighter(e.who);
    if (!f) return;
    headPos(f, _a);
    for (let i = 0; i < 3; i++) {
      const a = rnd() * TAU;
      P(T_STAR, M_BILL, _a.x, _a.y + 3, _a.z, Math.cos(a) * rr(8, 16), rr(16, 28), Math.sin(a) * rr(8, 16), rr(0.5, 0.75), 3.4, 1.6, STARY, 1.3, 1, 0.6, 50, rnd() * TAU, rr(-8, 8));
    }
  }
  function fxStunStart(e) {
    const f = fighter(e.who);
    if (!f) return;
    headPos(f, _a);
    P(T_RING, M_FLAT, _a.x, _a.y + 5, _a.z, 0, 0, 0, 0.4, 4, 30, STARY, 1.2, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_BURST, M_BILL, _a.x, _a.y + 4, _a.z, 0, 0, 0, 0.22, 10, 26, STARY, 1.1, 1, 0, 0, rnd() * TAU);
    st[f.id].stunT = 0;
  }
  function fxGuardBreak(e) {
    const f = fighter(e.who);
    if (!f) return;
    chest(f, _a);
    P(T_RING, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.4, 10, 54, DANGER, 1.4, 1, 0, 0, 0, 0, 1, 0, 0.2);
    for (let i = 0; i < cnt(16); i++) {
      const a = rnd() * TAU, sp = rr(30, 70);
      P(T_CHIP, M_BILL, _a.x, _a.y, _a.z, Math.cos(a) * sp, rr(5, 45), Math.sin(a) * sp, rr(0.5, 0.9), rr(1.6, 3.2), 0.6, GUARD, 1.5, 1, 1.5, 60, rnd() * TAU, rr(-10, 10), rr(0.5, 1.3));
    }
  }

  // ---- slams and landings ----
  let lastSlamT = -9, lastSlamX = 0, lastSlamZ = 0;
  function waterBurst(x, z, w) {
    ctx.fx.waterImpact(x, z, Math.min(3, 1 + Math.round(w * 2)), 'stomp'); // the level's own splash, ripple and sound
    const n = FULL ? 5 : 3;
    column(x, 0.3, z, 42 + 46 * w, 9 + 6 * w, 20 + 12 * w, 1.5, WATER, 0.85, 0, 4, 1);
    column(x, 0.3, z, 30 + 30 * w, 4, 7, 0.8, WATER, 0.4, 1, 5, 1);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(), r = rr(9, 16) * (0.7 + w * 0.5);
      column(x + Math.cos(a) * r, 0.3, z + Math.sin(a) * r, rr(18, 34) * (0.7 + w * 0.6), 4, 11, rr(1, 1.4), WATER, 0.75, 0, 4, 1, rr(0.04, 0.16));
    }
    gring(x, z, 6, 40 + 40 * w, 0.9, WATER, 0.8, T_RIPPLE);
    gring(x, z, 4, 26 + 26 * w, 0.6, WHITE, 0.7, T_RING);
    for (let i = 0; i < cnt(26 + 20 * w); i++) {
      const a = rnd() * TAU, sp = rr(12, 44);
      P(T_GLOW, M_BILL, x, 1, z, Math.cos(a) * sp, rr(30, 75) * (0.7 + 0.4 * w), Math.sin(a) * sp, rr(1, 1.7), rr(1, 2.4), 0.5, WATER, 0.9, 0, 0.3, 75);
    }
    dustRing(x, z, cnt(10), 6, 16, 34, 6, 15, 1.4, STEAM, 0.4);
  }
  /** A body hits the ground at (x, z). w: 0.2 (stumble) .. 1 (press slam) .. 1.6 (finisher). */
  function fxSlam(x, z, w, col, opts = 0) {
    if (T - lastSlamT < 0.15 && Math.hypot(x - lastSlamX, z - lastSlamZ) < 16) return; // knockdown + throw:land of one fall
    lastSlamT = T; lastSlamX = x; lastSlamZ = z;
    if (ctx.isWater(x, z)) { waterBurst(x, z, Math.min(1.3, w)); return; }
    const R = 12 + 18 * w;
    // the crater: a crack decal that stays, with its fractures glowing for a moment
    if (w > 0.35) {
      const rot = rnd() * TAU;
      D(T_CRACK, x, z, R * 2.3, CHAR, 0.88, CRACK_LIFE, rot);
      P(T_CRACK, M_FLAT, x, 0.2, z, 0, 0, 0, 1.4 + w, R * 2.0, R * 2.3, col, 0.9, 1, 0, 0, rot, 0, 1, 0, 0.1);
    }
    gring(x, z, 4, R * 1.9, 0.38 + 0.12 * w, WHITE, 0.55 + 0.3 * w);
    gring(x, z, 3, R * 1.3, 0.3, col, 0.8);
    // the ripple through the lawn: thin rings racing out past the dust
    P(T_RIPPLE, M_FLAT, x, 0.3, z, 0, 0, 0, 0.75 + 0.3 * w, R, R * 6, DUST, 0.5, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.1, 0, 0.05);
    if (FULL && w > 0.7) P(T_RIPPLE, M_FLAT, x, 0.3, z, 0, 0, 0, 1.0, R, R * 8, DUST, 0.3, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.1, 0, 0.22);
    dustRing(x, z, cnt(9 + 16 * w), R * 0.5, 26 + 22 * w, 44 + 40 * w, 5 + 2 * w, 13 + 7 * w, 1.3 + 0.5 * w, DUST, 0.62);
    if (w > 0.6) dustRing(x, z, cnt(8 * w), 2, 6, 16, 7, 18 + 6 * w, 2 + 0.5 * w, DUST, 0.5);
    // seen from the low fight camera the ground rings are thin lines: the read is this crown of dirt thrown up around the body
    for (let i = 0, n = cnt(7 + 9 * w); i < n; i++) {
      const a = i / n * TAU + rr(-0.2, 0.2), r = R * rr(0.55, 0.95), lean = rr(4, 12);
      P(T_COL, M_BEAM, x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, Math.cos(a) * lean, rr(14, 26) * (0.6 + 0.6 * w), Math.sin(a) * lean, rr(0.7, 1.1), rr(3, 5), rr(7, 11), DUST, 0.7, 0, 3.5, 0, 0, 0, 1, 0, 0.25, 1, rr(0, 0.06));
    }
    chips(x, 0.6, z, 0, 0, cnt(8 + 20 * w), 8, 26 + 14 * w, 28, 54 + 30 * w, EARTH, 0.9, 2.2 + 0.6 * w);
    if (FULL) chips(x, 0.6, z, 0, 0, cnt(8 * w), 6, 22, 20, 60, GRASS, 0.7, 1.5);
    sparks(x, 1.5, z, 0, 1, 0, cnt(6 + 10 * w), 30, 70, 1.2, col, 1, 0.45, 60, 1.2);
    P(T_BURST, M_BILL, x, 3, z, 0, 0, 0, 0.14, 12, 24 + 26 * w, WHITE, 0.9, 1, 0, 0, rnd() * TAU);
    if (w > 0.6) flashLight(x, 8, z, col, 6 + 5 * w, 0.3);
    if (opts === 1) { // diving splash: a second, wider, lazier ring
      dustRing(x, z, cnt(18), R, 50, 70, 6, 16, 1.6, DUST, 0.5);
      gring(x, z, R, R * 3, 0.6, col, 0.6, T_RING, 0.08);
    }
  }

  // ---- throws, whips, buildings, ropes ----
  function fxLaunch(e) {
    const V = fighter(e.target);
    if (!V) return;
    const tr = st[V.id].trail;
    tr.on = true; tr.type = e.type; tr.dx = e.dirX; tr.dz = e.dirZ; tr.t = 0; tr.acc = 0; tr.dacc = 0; tr.by = e.who || 'player';
    tr.px = V.pos.x; tr.py = V.pos.y; tr.pz = V.pos.z;
    const col = colOf(e.who);
    if (Math.hypot(e.dirX, e.dirZ) > 0.1) P(T_RING, M_PLANE, e.x, e.y, e.z, e.dirX, 0.05, e.dirZ, 0.32, 8, 46, col, 1.1, 1, 0, 0, 0, 0, 1, 0, 0.15);
    else gring(e.x, e.z, 4, 22, 0.3, col, 0.9, T_RING, 0, Math.max(0.35, e.y));
    P(T_BURST, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.16, 10, 30, WHITE, 0.9, 1, 0, 0, rnd() * TAU);
    sparks(e.x, e.y, e.z, e.dirX, 0.2, e.dirZ, cnt(10), 40, 90, 0.5, col, 1, 0.35, 30);
  }
  function tickTrail(f, s, dt) {
    const tr = s.trail;
    if (!tr.on || dt <= 0) return;
    tr.t += dt;
    const p = f.pos;
    let vx = (p.x - tr.px) / dt, vy = (p.y - tr.py) / dt, vz = (p.z - tr.pz) / dt;
    tr.px = p.x; tr.py = p.y; tr.pz = p.z;
    const sp = Math.hypot(vx, vy, vz);
    if (tr.t > 6 || (tr.t > 0.25 && f.state !== 'airborne' && tr.type !== 'finisher')) { tr.on = false; return; } // a whip ends without throw:land
    if (sp < 12) return;
    const inv = 1 / sp, col = colOf(tr.by);
    vx *= inv; vy *= inv; vz *= inv;
    // speed lines shed from the silhouette, lying along the flight path
    tr.acc += dt * (FULL ? 70 : 34) * Math.min(1.5, sp / 60);
    while (tr.acc >= 1) {
      tr.acc -= 1;
      const a = rnd() * TAU, r = rr(4, f.radius), h = rr(4, f.height * 0.9);
      const white = rnd() < 0.5;
      P(T_STREAK, M_VEL, p.x + Math.cos(a) * r - vx * 6, p.y + h - vy * 6, p.z + Math.sin(a) * r - vz * 6, vx * sp * 0.3, vy * sp * 0.3, vz * sp * 0.3,
        rr(0.2, 0.34), white ? 0.9 : 1.5, 0.3, white ? WHITE : col, white ? 0.9 : 1.1, 1, 1, 0, 0, 0, rr(12, 22), 0.2);
    }
    // on the ground (an Irish whip, a skid): dust rooster-tail and grinding sparks at the feet
    if (p.y < 3) {
      tr.dacc += dt * (FULL ? 26 : 12);
      while (tr.dacc >= 1) {
        tr.dacc -= 1;
        const ox = rr(-6, 6), oz = rr(-6, 6);
        if (ctx.isWater(p.x, p.z)) P(T_GLOW, M_BILL, p.x + ox, 1, p.z + oz, -vx * 10 + rr(-8, 8), rr(14, 30), -vz * 10 + rr(-8, 8), 0.8, 1.6, 0.6, WATER, 0.8, 0, 0.4, 60);
        else {
          P(T_PUFF, M_BILL, p.x + ox, 2, p.z + oz, -vx * 8 + rr(-5, 5), rr(4, 10), -vz * 8 + rr(-5, 5), rr(0.8, 1.3), 4, rr(9, 14), DUST, 0.5, 0, 2, -2, rnd() * TAU, rr(-1, 1), 1, 0.1, 0.2, 1);
          sparks(p.x + ox, 0.8, p.z + oz, -vx, 0.5, -vz, 2, 20, 55, 0.6, SPARK, 0.8, 0.3, 60, 1.3);
        }
      }
    }
  }
  function fxBuilding(e) {
    const V = fighter(e.who);
    let dx = 0, dz = 0;
    if (V && st[V.id].trail.on) { dx = st[V.id].trail.dx; dz = st[V.id].trail.dz; }
    if (Math.hypot(dx, dz) < 0.1) { dx = 0; dz = 0; }
    const x = e.x, y = Math.max(6, e.y), z = e.z, col = colOf(e.by || e.who), big = e.destroyed ? 1 : 0.6;
    // the exit wound: a ring of pulverised concrete in the wall's plane, glass and rebar shot out ahead
    if (dx || dz) {
      P(T_RING, M_PLANE, x, y, z, dx, 0, dz, 0.45, 10, 60 * big, CONCRETE, 0.9, 1, 0, 0, 0, 0, 1, 0, 0.15);
      P(T_RING, M_PLANE, x + dx * 5, y, z + dz * 5, dx, 0, dz, 0.35, 6, 34 * big, col, 1, 1, 0, 0, 0, 0, 1, 0, 0.15, 0, 0.05);
    }
    P(T_BURST, M_BILL, x, y, z, 0, 0, 0, 0.16, 14, 40 * big, WHITE, 0.9, 1, 0, 0, rnd() * TAU);
    for (let i = 0; i < cnt(22 * big); i++) {
      const sp = rr(40, 110), sx = dx + rr(-0.6, 0.6), sz = dz + rr(-0.6, 0.6), sz0 = rr(1, 2.8);
      _col.copy(CONCRETE).multiplyScalar(rr(0.6, 1.1));
      P(T_CHIP, M_BILL, x + rr(-5, 5), y + rr(-5, 8), z + rr(-5, 5), sx * sp, rr(-5, 40), sz * sp, rr(1, 1.6), sz0, sz0, _col, 1, 0, 0.8, 60, rnd() * TAU, rr(-10, 10), rr(0.6, 1.4), 0, 0.7);
    }
    for (let i = 0; i < cnt(14 * big); i++) { // glass
      const sp = rr(50, 130);
      P(T_GLINT, M_BILL, x + rr(-6, 6), y + rr(-6, 10), z + rr(-6, 6), (dx + rr(-0.7, 0.7)) * sp, rr(0, 45), (dz + rr(-0.7, 0.7)) * sp, rr(0.5, 0.9), rr(1.5, 3), 0.5, GUARD, 1.4, 1, 1, 55, rnd() * TAU, rr(-12, 12));
    }
    for (let i = 0; i < cnt(8 * big); i++) {
      P(T_PUFF, M_BILL, x + rr(-6, 6), y + rr(-6, 6), z + rr(-6, 6), dx * rr(20, 50) + rr(-8, 8), rr(2, 10), dz * rr(20, 50) + rr(-8, 8), rr(1.1, 1.7), 6, rr(14, 22), CONCRETE, 0.55, 0, 2.2, -1, rnd() * TAU, rr(-0.8, 0.8), 1, 0.08, 0.2, 1);
    }
    sparks(x, y, z, dx, 0.2, dz, cnt(10), 50, 110, 0.6, SPARK, 1, 0.4, 50);
  }
  /** Rope side -> (x0, z0, x1, z1) along it. */
  let _rx0 = 0, _rz0 = 0, _rx1 = 0, _rz1 = 0;
  function ropeLine(side) {
    const A = W.arena && W.arena.info;
    if (!A) return false;
    const h = A.half;
    if (side === 'n') { _rx0 = A.cx - h; _rx1 = A.cx + h; _rz0 = _rz1 = A.cz - h; }
    else if (side === 's') { _rx0 = A.cx - h; _rx1 = A.cx + h; _rz0 = _rz1 = A.cz + h; }
    else if (side === 'w') { _rz0 = A.cz - h; _rz1 = A.cz + h; _rx0 = _rx1 = A.cx - h; }
    else { _rz0 = A.cz - h; _rz1 = A.cz + h; _rx0 = _rx1 = A.cx + h; }
    return true;
  }
  function fxRope(e) {
    const A = W.arena && W.arena.info;
    if (!A || !ropeLine(e.side)) return;
    dir2(_rx0, _rz0, _rx1, _rz1);
    const ax = _dx, az = _dz, k = Math.min(1, (e.speed || 60) / 90);
    // (the arena flashes and bends the cable itself: these are only the sparks it throws under load)
    for (let i = 0; i < A.ropeY.length; i++) {
      const y = A.ropeY[i];
      sparks(e.x, y, e.z, -az, 0.5, ax, cnt(5 + 6 * k), 20, 60, 0.9, SPARK, 0.9, 0.4, 50, 1.3);
      sparks(e.x + ax * rr(-14, 14), y, e.z + az * rr(-14, 14), 0, 0.6, 0, cnt(3), 15, 40, 1, WHITE, 0.7, 0.35, 50, 1.2);
    }
    P(T_RING, M_PLANE, e.x, A.ropeY[1], e.z, -az, 0, ax, 0.3, 6, 40, colOf(e.who), 0.8, 1, 0, 0, 0, 0, 1, 0, 0.2);
  }
  function fxRopeSnap(e) {
    const A = W.arena && W.arena.info;
    if (!A || !ropeLine(e.side)) return;
    const x0 = _rx0, z0 = _rz0, x1 = _rx1, z1 = _rz1;
    // (the arena whips the cable halves: mine is the crack at the break and what the turnbuckles throw)
    for (let i = 0; i < A.ropeY.length; i++) {
      const y = A.ropeY[i];
      P(T_GLINT, M_BILL, e.x, y, e.z, 0, 0, 0, 0.22, 22, 6, WHITE, 1.1, 1, 0, 0, rnd() * TAU, 3, 1, 0, 0.2, 0, i * 0.04);
      for (let k = -1; k <= 1; k += 2) for (let j = 0; j < cnt(6); j++) {
        const dx = (x1 - x0) * k, dz = (z1 - z0) * k, l = Math.hypot(dx, dz) || 1, sp = rr(90, 190);
        P(T_STREAK, M_VEL, e.x, y, e.z, dx / l * sp + rr(-12, 12), rr(-6, 26), dz / l * sp + rr(-12, 12), rr(0.25, 0.45), 1, 0.3, WHITE, 1.4, 1, 2.5, 30, 0, 0, rr(8, 14));
      }
    }
    P(T_RING, M_BILL, e.x, A.ropeY[1], e.z, 0, 0, 0, 0.3, 6, 44, WHITE, 0.7, 1, 0, 0, 0, 0, 1, 0, 0.2);
    // turnbuckles let go at both posts
    for (let k = 0; k < 2; k++) {
      const px = k ? x1 : x0, pz = k ? z1 : z0;
      dir2(px, pz, A.cx, A.cz);
      for (let i = 0; i < A.ropeY.length; i++) {
        const y = A.ropeY[i];
        P(T_BURST, M_BILL, px, y, pz, 0, 0, 0, 0.18, 8, 22, SPARK, 1.2, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0, 0, 0.12);
        sparks(px, y, pz, _dx, 0.5, _dz, cnt(8), 30, 80, 0.9, SPARK, 1, 0.5, 60);
        for (let j = 0; j < cnt(5); j++) {
          const sz = rr(1.2, 2.6);
          P(T_CHIP, M_BILL, px, y, pz, _dx * rr(10, 50) + rr(-20, 20), rr(10, 50), _dz * rr(10, 50) + rr(-20, 20), rr(1.2, 1.8), sz, sz, STEEL, 1, 0, 0.4, 65, rnd() * TAU, rr(-12, 12), rr(0.6, 1.5), 0, 0.7);
        }
      }
    }
    flashLight(e.x, A.ropeY[1], e.z, WHITE, 8, 0.25);
  }

  // ---- state and meter effects (per frame) ----
  function igniteAura(f) {
    const p = f.pos, col = colOf(f.id);
    const elec = f.key === 'ghidorah', alt = (pal[f.id] || pal.player).alt; // Tridon: storm energy (arcs, a glint), never flame
    gring(p.x, p.z, 6, 46, 0.5, col, 1.3);
    gring(p.x, p.z, 4, 30, 0.4, elec ? alt : WHITE, 0.8, T_RING, 0.06);
    column(p.x, 0.3, p.z, 70, 16, 30, 0.6, elec ? alt : col, elec ? 0.3 : 0.7, 1, 6, 1);
    if (elec) for (let i = 0; i < cnt(8); i++) {
      const a = rnd() * TAU, r = rr(6, 12), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      bolt(x, 0.6, z, x + rr(-4, 4), rr(10, 22), z + rr(-4, 4), 3, 2.5, 1.6, i % 2 ? alt : col, 1.2, 0.16, rr(0, 0.25));
    } else for (let i = 0; i < cnt(22); i++) {
      const a = rnd() * TAU, r = rr(6, 14);
      P(T_FLAME, M_BILL, p.x + Math.cos(a) * r, rr(1, 14), p.z + Math.sin(a) * r, 0, rr(20, 40), 0, rr(0.4, 0.7), rr(5, 8), 2, col, 1, 1, 1, 0, rr(-0.2, 0.2), 0, 0.7, 0.1, 0.1, 1);
    }
    chest(f, _a);
    if (elec) P(T_GLINT, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.3, 34, 8, alt, 1.1, 1, 0, 0, 0.4, 2);
    else P(T_BURST, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.25, 20, 60, col, 0.9, 1, 0, 0, rnd() * TAU);
    flashLight(_a.x, _a.y, _a.z, col, 8, 0.4);
  }
  function tickFighter(f, s, dt) {
    const p = f.pos, col = colOf(f.id);
    // -- momentum aura: a ground ring that fills in, wisps licking up the body, a blaze when full
    const m = Math.min(1, Math.max(0, f.momentum / 100));
    const full = m >= 0.995;
    if (full && !s.full && dt > 0) igniteAura(f);
    s.full = full;
    if ((m > 0.4 || full) && f.state !== 'ko') {
      const k = full ? 1 : (m - 0.4) / 0.6, pulse = full ? 0.75 + 0.25 * Math.sin(T * 9) : 1;
      LV(T_RING, M_FLAT, p.x, 0.4, p.z, (f.radius + 5) * 2.5, col, (full ? 1.1 : 0.2 + 0.5 * k) * pulse, 1, T * (full ? 1.5 : 0.5));
      if (full) {
        LV(T_GLOW, M_FLAT, p.x, 0.35, p.z, 62, col, 0.3 * pulse, 1);
        LV(T_RETICLE, M_FLAT, p.x, 0.45, p.z, (f.radius + 9) * 2.5, col, 0.7, 1, -T * 0.8);
      }
      const elec = f.key === 'ghidorah'; // Tridon: short arcs jumping off the body instead of flame wisps
      s.auraAcc += dt * (full ? 70 : 24 * k) * (FULL ? 1 : 0.4) * (elec ? 0.35 : 1);
      while (s.auraAcc >= 1) {
        s.auraAcc -= 1;
        const a = rnd() * TAU, r = rr(f.radius * 0.6, f.radius * 1.05);
        if (elec) {
          const x = p.x + Math.cos(a) * r, y = p.y + rr(1, full ? 22 : 12), z = p.z + Math.sin(a) * r, l = rr(3, 7);
          bolt(x, y, z, x + Math.cos(a) * l, y + rr(2, 8), z + Math.sin(a) * l, 2, 1.6, full ? 1.3 : 1, rnd() < 0.5 ? (pal[f.id] || pal.player).alt : col, full ? 1.2 : 0.8, 0.12);
        } else P(T_FLAME, M_BILL, p.x + Math.cos(a) * r, p.y + rr(0.5, full ? 20 : 10), p.z + Math.sin(a) * r, rr(-2, 2), rr(9, 16) * (full ? 1.3 : 1), rr(-2, 2), rr(0.45, 0.75),
          rr(3.2, 5.5) * (full ? 1.25 : 1), 1.5, col, full ? 1.0 : 0.6, 1, 0.5, 0, rr(-0.25, 0.25), 0, 0.7, 0.15, 0.1, 1);
      }
    }
    // -- exhaustion: steam off the head and shoulders, sweat falling
    if (f.stamina <= 0.5) s.exhausted = true; else if (f.stamina > f.maxStamina * 0.3) s.exhausted = false;
    if (s.exhausted && f.state !== 'ko') {
      s.steamAcc += dt * (FULL ? 9 : 4);
      while (s.steamAcc >= 1) {
        s.steamAcc -= 1;
        headPos(f, _a);
        P(T_PUFF, M_BILL, _a.x + rr(-5, 5), _a.y + rr(-4, 3), _a.z + rr(-5, 5), rr(-2, 2), rr(7, 13), rr(-2, 2), rr(1.1, 1.7), 3, rr(8, 12), STEAM, 0.36, 0, 0.4, -2, rnd() * TAU, rr(-0.8, 0.8), 1, 0.2, 0.2, 1);
        P(T_STREAK, M_VEL, _a.x + rr(-6, 6), _a.y - 1, _a.z + rr(-6, 6), rr(-3, 3), -4, rr(-3, 3), 0.7, 0.8, 0.4, GUARD, 0.8, 1, 0, 45, 0, 0, 5);
      }
    }
    // -- dizzy: stars circling the head for as long as the state lasts
    if (f.state === 'stunned') {
      s.stunT += dt;
      anchor(f, 'crown', _a);
      const cy = _a.y + 1.5, n = 5, sr = f.key === 'ghidorah' ? 9 : 7;
      LV(T_RIPPLE, M_FLAT, _a.x, cy, _a.z, sr * 2.7, STARY, 0.5, 1, -T * 2);
      for (let i = 0; i < n; i++) {
        const a = T * 3.6 + i / n * TAU;
        LV(T_STAR, M_BILL, _a.x + Math.cos(a) * sr, cy + Math.sin(a * 2 + i) * 0.9, _a.z + Math.sin(a) * sr, 4.4, STARY, 1.25, 1, a * 1.7);
      }
    }
    // -- guard up: a cool shell in front of the body, flaring when it soaks a hit
    s.blockK = Math.max(0, s.blockK - dt * 3.5);
    if (f.state === 'blocking') {
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      _col.copy(GUARD).lerp(col, 0.25);
      // (a billboard lens, not a plane across the facing: the fight camera is side-on and would see that edge-on)
      const gx = p.x + fx * f.radius * 0.95, gy = p.y + f.height * 0.55, gz = p.z + fz * f.radius * 0.95, ga = 0.55 + 0.1 * Math.sin(T * 12) + 0.9 * s.blockK;
      LV(T_SHELL, M_BILL, gx, gy, gz, 30, _col, ga, 1, 0, 0.5);
      LV(T_RETICLE, M_BILL, gx, gy, gz, 22, _col, ga * 0.7, 1, T * 1.5, 0.5);
    }
    // -- strike telegraph: a glint on the striking hand that tightens until contact
    const te = s.tele;
    if (te.on) {
      te.t += dt;
      const k = te.t / te.dur;
      if (k >= 1 || f.helpless) te.on = false;
      else {
        const late = k > 0.7, c1 = late ? WHITE : col, sz = te.heavy ? 1 : 0.5;
        for (let h = 0; h < (te.both ? 2 : 1); h++) {
          anchor(f, te.both ? (h ? 'handL' : 'handR') : te.hand, _a);
          LV(T_GLINT, M_BILL, _a.x, _a.y, _a.z, (9 + 16 * k) * sz, c1, 0.9 + 0.7 * k, 1, T * 5);
          LV(T_GLOW, M_BILL, _a.x, _a.y, _a.z, (7 + 6 * k) * sz, late ? DANGER : col, 0.8, 1);
          if (te.heavy) LV(T_RING, M_BILL, _a.x, _a.y, _a.z, 30 - 24 * k, late ? DANGER : col, 0.5 + 0.6 * k, 1);
        }
      }
    }
    tickTrail(f, s, dt);
    // -- the body itself: look.js's rim glow in the kaiju's colour (a uniform write)
    // look.js adds col * k * (0.05 + 2.2 * rim^4): kept low all the same, so the model's form is never lost in
    // one colour and the read lives on the silhouette edge
    let g = full ? 0.2 + 0.06 * Math.sin(T * 9) : m > 0.4 ? 0.14 * (m - 0.4) / 0.6 : 0;
    if (te.on && te.heavy) g = Math.max(g, 0.28 * te.t / te.dur);
    if (fin.on && !fin.hit && fin.who === f.id) g = Math.max(g, Math.min(0.36, 0.2 + fin.t * 0.1));
    // (drama) fired up: the whole silhouette burns gold, pulsing, and gold embers stream up off it
    const cb = f.comebackPhase;
    if (cb) {
      g = Math.max(g, (cb === 'fire' ? 0.46 : 0.32) + 0.1 * Math.sin(T * 14));
      const elec = f.key === 'ghidorah'; // (Tridon: storm energy, never flame)
      s.cbAcc += dt * (FULL ? 40 : 14) * (elec ? 0.35 : 1);
      while (s.cbAcc >= 1) {
        s.cbAcc -= 1;
        const a = rnd() * TAU, r = rr(f.radius * 0.5, f.radius * 1.1), x = p.x + Math.cos(a) * r, y = p.y + rr(0.5, 24), z = p.z + Math.sin(a) * r;
        if (elec) bolt(x, y, z, x + Math.cos(a) * rr(3, 7), y + rr(3, 9), z + Math.sin(a) * rr(3, 7), 2, 1.6, 1.3, GOLD, 1.2, 0.12);
        else P(T_FLAME, M_BILL, x, y, z, rr(-2, 2), rr(14, 26), rr(-2, 2), rr(0.4, 0.7), rr(3, 5), 1.2, GOLD, 0.9, 1, 0.5, 0, rr(-0.25, 0.25), 0, 0.7, 0.15, 0.1, 1);
      }
    }
    if (f.state === 'ko') g = 0;
    let hex = cb ? 0xffb030 : (pal[f.id] || pal.player).glow.getHex();
    // -- a hit: the edge of the body blinks pale for a fifth of a second. (It was a step in the material's own glow, which
    //    turned Gorrak, whose glow starts from nothing, to milky glass and could not be seen at all on the other eight)
    const blink = 0.75 * f._flinch * f._flinch;
    if (blink > g) { g = blink; hex = 0xffe2c0; }
    if (g !== s.glow || hex !== s.glowHex) { s.glow = g; s.glowHex = hex; setKaijuGlow(f.root, hex, g); }
  }
  // Lock-up: sparks grinding out from between the two bodies
  let lock = false, lockAcc = 0;
  function tickLock(dt) {
    const a = W.player, b = W.rival;
    if (!lock || !a || !b) return;
    const g = (f) => f.state === 'grappling' || f.state === 'grappled';
    if (!((W.grapple && W.grapple.active) || (g(a) && g(b)))) { lock = false; return; }
    chest(a, _a); chest(b, _b);
    const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2 + 3, z = (_a.z + _b.z) / 2;
    LV(T_GLINT, M_BILL, x, y, z, rr(6, 11), WHITE, rr(0.7, 1.3), 1, rnd() * TAU);
    LV(T_GLOW, M_BILL, x, y, z, rr(8, 11), SPARK, 0.7, 1);
    lockAcc += dt * (FULL ? 46 : 20);
    dir2(a.pos.x, a.pos.z, b.pos.x, b.pos.z);
    while (lockAcc >= 1) {
      lockAcc -= 1;
      const side = rnd() < 0.5 ? 1 : -1; // sprays out sideways from the clinch, never into either body
      sparks(x, y, z, -_dz * side, 0.5, _dx * side, 1, 25, 70, 0.7, rnd() < 0.3 ? WHITE : SPARK, 0.9, 0.4, 70, 1.5);
    }
  }
  // Power telegraphs: the threatened ground, drawn so the timing reads (an inner ring closes on the rim)
  const teles = [0, 1, 2].map(() => ({ on: false, t: 0, dur: 0, r: 0, x: 0, z: 0, who: 'rival', target: '' }));
  function tickTeles(dt) {
    for (let i = 0; i < teles.length; i++) {
      const t = teles[i];
      if (!t.on) continue;
      t.t += dt;
      const k = t.t / t.dur, f = fighter(t.who);
      if (k >= 1 || !f) { t.on = false; continue; }
      const col = colOf(t.who), urgent = k > 0.7 ? 0.6 + 0.4 * Math.sin(T * 40) : 1;
      _col.copy(col).lerp(DANGER, 0.45);
      if (t.r > 0) {
        LV(T_RING, M_FLAT, t.x, 0.5, t.z, t.r * 2.5, _col, 1.1 * urgent, 1);
        LV(T_RING, M_FLAT, t.x, 0.5, t.z, t.r * 2.5 * (0.15 + 0.85 * k), WHITE, 0.7, 1);
        LV(T_GLOW, M_FLAT, t.x, 0.45, t.z, t.r * 2.2, _col, 0.16 + 0.2 * k, 1);
        LV(T_RETICLE, M_FLAT, t.x, 0.55, t.z, t.r * 2.2, _col, 0.5, 1, T * 0.7);
        // pickets on the rim: from the low fight camera a ground ring is a line, these stand up out of it
        for (let j = 0; j < 12; j++) {
          const a = j / 12 * TAU + T * 0.6;
          LV(T_COL, M_BEAM, t.x + Math.cos(a) * t.r, 0.3, t.z + Math.sin(a) * t.r, 2.6, _col, (0.5 + 0.6 * k) * urgent, 1, 0, 1, 0, 7 + 12 * k, 0);
        }
        // a big radius puts the fight camera inside the disc, where the rim is behind it: waves keep running out
        // from the caster across the ground in view, quicker as the moment nears
        for (let j = 0; j < 3; j++) {
          const ph = (t.t * (1.2 + 1.6 * k) + j / 3) % 1;
          LV(T_RING, M_FLAT, t.x, 0.5, t.z, t.r * 2.5 * ph, _col, (1 - ph) * (0.9 + 0.6 * k), 1);
        }
        // and the one in the way is marked where it stands: a reticle, and pickets standing up round its feet
        const V = fighter(t.target);
        if (V && Math.hypot(V.pos.x - t.x, V.pos.z - t.z) < t.r + V.radius) {
          const q = V.pos, rr0 = (V.radius + 6) * (1.4 - 0.4 * k);
          LV(T_RETICLE, M_FLAT, q.x, 0.6, q.z, rr0 * 2.5, DANGER, (0.8 + 0.5 * k) * urgent, 1, -T * 2);
          for (let j = 0; j < 8; j++) {
            const a = j / 8 * TAU - T * 1.2;
            LV(T_COL, M_BEAM, q.x + Math.cos(a) * rr0, 0.3, q.z + Math.sin(a) * rr0, 2.8, DANGER, (0.6 + 0.6 * k) * urgent, 1, 0, 1, 0, 6 + 10 * k, 0);
          }
        }
      } else {
        // a line: from the attacker's head toward its target, thin, tightening
        const V = fighter(t.target) || f.opponent;
        headPos(f, _a);
        if (V) {
          chest(V, _b);
          LV(T_COL, M_BEAM, _a.x, _a.y, _a.z, (5 - 3.5 * k), _col, 0.5 + 0.5 * k * urgent, 1, 0, 1, (_b.x - _a.x) * 1.9, (_b.y - _a.y) * 1.9, (_b.z - _a.z) * 1.9);
        }
      }
      // and the tell on the attacker itself: a light over its head in its own colour
      anchor(f, 'crown', _a);
      LV(T_GLINT, M_BILL, _a.x, _a.y, _a.z, 12 + 22 * k, k > 0.7 ? WHITE : col, 1 + 0.6 * k, 1, T * 4);
      LV(T_GLOW, M_BILL, _a.x, _a.y, _a.z, 14 + 8 * k, col, 0.7, 1);
    }
  }

  // ---- emitters (pyro, confetti, aftermath) ----
  const E_PYRO = 1, E_CONFETTI = 2, E_EMBERS = 3, E_SMOLDER = 4, E_ARCS = 5, E_STORM = 6, E_RAIL = 7;
  const ems = [];
  for (let i = 0; i < 48; i++) ems.push({ on: false, kind: 0, t: 0, dur: 0, x: 0, y: 0, z: 0, r: 0, acc: 0, acc2: 0, col: C(1, 1, 1), col2: C(1, 1, 1), mix: false, started: false, who: '' });
  /** col2: a second colour the emitter mixes in instead of white (pyro: the championship burst). */
  function emitter(kind, x, y, z, dur, col, r = 0, delay = 0, col2 = null) {
    let e = null;
    for (let i = 0; i < ems.length; i++) if (!ems[i].on) { e = ems[i]; break; }
    if (!e) return;
    e.on = true; e.kind = kind; e.t = -delay; e.dur = dur; e.x = x; e.y = y; e.z = z; e.r = r; e.acc = 0; e.acc2 = 0; e.col.copy(col); e.started = false;
    e.mix = !!col2; e.col2.copy(col2 || col); e.who = '';
    return e;
  }
  function tickEmitters(dt) {
    for (let i = 0; i < ems.length; i++) {
      const e = ems[i];
      if (!e.on) continue;
      e.t += dt;
      if (e.t < 0) continue;
      if (e.t >= e.dur) { e.on = false; continue; }
      const k = e.t / e.dur;
      if (e.kind === E_PYRO) {
        const lift = e.r || 1; // pyro() passes a lift scale in r
        if (!e.started) {
          e.started = true;
          // the gerb lights: a flash, a flame column, a shock of smoke
          P(T_GLINT, M_BILL, e.x, e.y + 2, e.z, 0, 0, 0, 0.25, 30, 8, WHITE, 1.4, 1, 0, 0, 0.3, 2);
          column(e.x, e.y, e.z, 52 * lift, 5, 9, e.dur * 0.9, e.col, 0.9, 1, 7, 1);
          column(e.x, e.y, e.z, 34 * lift, 2.5, 4, e.dur * 0.8, e.mix ? e.col2 : WHITE, 0.8, 1, 8, 1);
          if (e.mix) P(T_BURST, M_BILL, e.x, e.y + 4, e.z, 0, 0, 0, 0.3, 10, 34, e.col2, 1.2, 1, 0, 0, rnd() * TAU);
        }
        e.acc += dt * (FULL ? 55 : 22) * (1 - k * 0.6);
        while (e.acc >= 1) {
          e.acc -= 1;
          // (mixed: two saturated colours and only a pinch of white, so it reads as colour against a bright sky)
          const white = rnd() < (e.mix ? 0.05 : 0.18);
          P(T_STREAK, M_VEL, e.x, e.y + 1, e.z, rr(-9, 9) * (e.mix ? 1.6 : 1), rr(55, 95) * lift, rr(-9, 9) * (e.mix ? 1.6 : 1), rr(0.7, 1.2) * (e.mix ? 1.3 : 1), white ? 0.9 : e.mix ? 2.1 : 1.3, 0.3, white ? WHITE : e.mix && rnd() < 0.5 ? e.col2 : e.col, e.mix ? 1.8 : 1.5, 1, 0.5, 60, 0, 0, rr(5, 8));
        }
        if (e.mix) {
          // crackle: glitter popping around the top of the arcs, and the column re-lit on a beat
          e.acc2 += dt * (FULL ? 16 : 6) * (1 - k * 0.5);
          while (e.acc2 >= 1) {
            e.acc2 -= 1;
            P(T_GLINT, M_BILL, e.x + rr(-12, 12), e.y + rr(14, 40) * lift, e.z + rr(-12, 12), 0, -4, 0, rr(0.2, 0.35), rr(10, 16), 1, rnd() < 0.5 ? e.col2 : e.col, 1.4, 1, 0, 0, rnd() * TAU, 3);
          }
          if (k < 0.7 && ((e.t - dt) * 1.25 | 0) !== (e.t * 1.25 | 0)) column(e.x, e.y, e.z, 46 * lift, 4, 8, 0.7, e.col2, 0.8, 1, 7, 1);
        }
        if (FULL && rnd() < dt * 8) P(T_PUFF, M_BILL, e.x + rr(-2, 2), e.y + rr(8, 30) * lift, e.z + rr(-2, 2), rr(-3, 3), rr(6, 12), rr(-3, 3), 1.8, 4, 12, STEAM, 0.25, 0, 0.5, 0, rnd() * TAU, 0, 1, 0.2, 0.2, 1);
      } else if (e.kind === E_CONFETTI) {
        e.acc += dt * (FULL ? 50 : 20) * (k < 0.75 ? 1 : (1 - k) * 4);
        _long = true;
        while (e.acc >= 1) {
          e.acc -= 1;
          const pick = rnd(), c = pick < 0.45 ? e.col : pick < 0.75 ? WHITE : GOLD;
          const sz = rr(1.8, 3);
          P(T_CHIP, M_BILL, e.x + rr(-e.r, e.r), e.y + rr(-8, 8), e.z + rr(-e.r, e.r), rr(-5, 5), rr(-13, -7), rr(-5, 5), rr(4.5, 6), sz, sz, c, 1, 0, 0, 0, rnd() * TAU, rr(-3, 3), -rr(0.5, 0.9), 0.05, 0.85);
        }
        _long = false;
      } else if (e.kind === E_EMBERS) {
        e.acc += dt * (FULL ? 46 : 16) * (1 - k);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r;
          P(T_GLOW, M_BILL, e.x + Math.cos(a) * r, rr(1, 6), e.z + Math.sin(a) * r, rr(-3, 3), rr(8, 24), rr(-3, 3), rr(1.4, 2.6), rr(1.2, 2.2), 0.4, e.col, 1.2, 1, 0.4, -3, 0, 0, 1, 0.1, 0.3);
        }
      } else if (e.kind === E_SMOLDER) {
        e.acc += dt * (FULL ? 9 : 4) * (1 - k * 0.7);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r;
          _col.copy(CHAR).lerp(DUST, rr(0.2, 0.6));
          P(T_PUFF, M_BILL, e.x + Math.cos(a) * r, 2, e.z + Math.sin(a) * r, rr(-2, 2), rr(7, 14), rr(-2, 2), rr(2.2, 3.4), 5, rr(14, 22), _col, 0.42, 0, 0.3, -1, rnd() * TAU, rr(-0.5, 0.5), 1, 0.15, 0.2, 1);
        }
      } else if (e.kind === E_ARCS) {
        // residual charge crawling over the crater
        e.acc += dt * (FULL ? 12 : 5) * (1 - k);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r, a2 = a + rr(-1.2, 1.2), l = rr(8, 20);
          const x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
          bolt(x, 0.8, z, x + Math.cos(a2) * l, rr(0.8, 5), z + Math.sin(a2) * l, 2, 2.5, 2.2, e.col, 1.2, 0.14);
        }
      } else if (e.kind === E_RAIL) {
        // the third rail: current crawling over the body that hit it, discharging into the ground
        const f = fighter(e.who);
        if (!f) { e.on = false; continue; }
        chest(f, _a);
        e.acc += dt * (FULL ? 22 : 10) * (1 - k * 0.6);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, a2 = a + rr(-1.4, 1.4), r0 = f.radius * rr(0.5, 0.9), r1 = f.radius * rr(0.5, 1);
          const y0 = f.pos.y + rr(0.15, 0.9) * f.height, y1 = Math.max(0.5, y0 + rr(-12, 8));
          bolt(_a.x + Math.cos(a) * r0, y0, _a.z + Math.sin(a) * r0, _a.x + Math.cos(a2) * r1, y1, _a.z + Math.sin(a2) * r1, 3, 2.5, 2.2, rnd() < 0.4 ? WHITE : e.col, 1.4, 0.1);
        }
        e.acc2 += dt * (FULL ? 5 : 2.5);
        while (e.acc2 >= 1) {
          e.acc2 -= 1;
          const a = rnd() * TAU;
          bolt(_a.x + Math.cos(a) * f.radius * 0.6, f.pos.y + f.height * rr(0.2, 0.5), _a.z + Math.sin(a) * f.radius * 0.6, f.pos.x + Math.cos(a) * rr(10, 22), 0.5, f.pos.z + Math.sin(a) * rr(10, 22), 4, 4, 3, e.col, 1.5, 0.14);
        }
        LV(T_GLOW, M_BILL, _a.x, _a.y, _a.z, f.radius * 2.6, e.col, 0.35 * (1 - k) * (0.7 + 0.3 * Math.sin(T * 40)), 1);
      } else if (e.kind === E_STORM) {
        // charge: the sky finds the ground around the caster
        e.acc += dt * (FULL ? 5 : 2.5);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = rr(18, e.r), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
          skyBolt(x, z, e.col, 0.8, 0);
        }
      }
    }
  }
  function skyBolt(x, z, col, k, delay) {
    bolt(x + rr(-30, 30), 190, z + rr(-30, 30), x, 0.5, z, FULL ? 6 : 4, 9, 4.5 * k + 1.5, col, 1.5, 0.2, delay);
    P(T_BURST, M_BILL, x, 3, z, 0, 0, 0, 0.2, 10, 34 * k, WHITE, 1.1, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0, 0, delay);
    gring(x, z, 2, 22 * k, 0.35, col, 1, T_RING, delay);
    if (FULL) for (let i = 0; i < 4; i++) {
      const a = rnd() * TAU;
      P(T_STREAK, M_VEL, x, 1.5, z, Math.cos(a) * rr(20, 50), rr(20, 50), Math.sin(a) * rr(20, 50), 0.4, 1, 0.3, col, 1.4, 1, 1.5, 60, 0, 0, 5, 0, 0, 0, delay);
    }
  }
  /** col2: mix a second colour in instead of white. ringOnly: the ring posts alone (a three-count, not the venue). */
  function pyro(col, delay = 0, dur = 1.5, big = false, col2 = null, ringOnly = false) {
    const A = W.arena && W.arena.info;
    if (!A) return;
    const pts = A.pyro || A.posts;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const post = !p.kind || p.kind === 'post';
      if (ringOnly ? !post : p.kind && p.kind !== 'post' && p.kind !== 'gate' && !(big && p.kind === 'stand')) continue;
      // Ring posts fire from the top turnbuckle and the entrance gate from its pillar feet, with lower arcs
      // (r: lift scale): from the floodlight / arch tops the gerbs burst above the fight and entrance framing
      // (gate: on the pylon plinth's ring-side lip, just clear of the pylon)
      // (post: on its ring-side corner, outside the lattice tower that would otherwise swallow the column)
      const gate = p.kind === 'gate';
      const gx = Math.sign(A.cx - p.x) * (gate ? 3.4 : post ? 4 : 0), gz = Math.sign(A.cz - p.z) * (gate ? 2 : post ? 4 : 0);
      emitter(E_PYRO, p.x + gx, post || p.y === undefined ? A.postH + 2.6 : gate ? 3.2 : p.y, p.z + gz, dur, col, post ? 0.62 : gate ? 0.85 : 1, delay + (i % 2) * 0.08, col2);
    }
  }

  // ---- finishers ----
  let dip = 0; // exposure dip asked of look.js around a finisher, so its glow has somewhere to go
  const fin = { on: false, who: 'player', target: 'rival', key: '', t: 0, hit: false, acc: 0, acc2: 0 };
  // deferred calls into the world's own spawners (staggered shockwaves): a tiny fixed queue on the effect clock
  const later = [];
  for (let i = 0; i < 8; i++) later.push({ t: -1, x: 0, z: 0, r: 0, col: 0 });
  function shockLater(delay, x, z, r, colHex) {
    for (let i = 0; i < later.length; i++) if (later[i].t < 0) { const q = later[i]; q.t = T + delay; q.x = x; q.z = z; q.r = r; q.col = colHex; return; }
  }
  function tickLater() {
    for (let i = 0; i < later.length; i++) {
      const q = later[i];
      if (q.t < 0 || T < q.t) continue;
      q.t = -1;
      if (ctx.world.spawnShockwave) ctx.world.spawnShockwave(new THREE.Vector3(q.x, 0.4, q.z), q.col, q.r);
    }
  }
  function fxFinStart(e) {
    const A = fighter(e.who);
    if (!A) return;
    fin.on = true; fin.who = e.who; fin.target = e.target; fin.key = A.key; fin.t = 0; fin.hit = false; fin.acc = 0; fin.acc2 = 0;
    igniteAura(A);
    if (A.key === 'ghidorah') emitter(E_STORM, A.pos.x, 0, A.pos.z, 2.2, pal[e.who].alt, 55);
  }
  function tickFinisher(dt) {
    if (!fin.on) return;
    const A = fighter(fin.who), V = fighter(fin.target);
    if (!A || !V) { fin.on = false; return; }
    fin.t += dt;
    if (fin.hit || fin.t > 12) return;
    dip = Math.min(0.45, dip + dt * 0.35);
    const col = pal[fin.who].main, alt = pal[fin.who].alt, p = A.pos;
    chest(A, _a);
    const elec = fin.key === 'ghidorah';
    // charge: power drawn in to the chest from all around, the ground ring spinning up
    // (Tridon: fewer, cooler streaks; they converge on the chest and stack into a blown patch at golden hour otherwise)
    fin.acc += dt * (FULL ? 60 : 22) * (elec ? 0.6 : 1);
    while (fin.acc >= 1) {
      fin.acc -= 1;
      const a = rnd() * TAU, el = rr(-0.2, 1.1), R = rr(26, 44), life = rr(0.35, 0.55);
      const ox = Math.cos(a) * Math.cos(el) * R, oy = Math.sin(el) * R, oz = Math.sin(a) * Math.cos(el) * R;
      const c = elec ? (rnd() < 0.5 ? alt : col) : rnd() < 0.3 ? WHITE : col;
      P(T_STREAK, M_VEL, _a.x + ox, _a.y + oy, _a.z + oz, -ox / life, -oy / life, -oz / life, life, elec ? 1 : 1.4, 0.5, c, elec ? 1.1 : 1.4, 1, 0, 0, 0, 0, 7, elec ? 0.45 : 0.3);
    }
    const pulse = 0.7 + 0.3 * Math.sin(T * 14);
    LV(T_RETICLE, M_FLAT, p.x, 0.5, p.z, 70, col, 0.9 * pulse, 1, T * 2.2);
    LV(T_RING, M_FLAT, p.x, 0.5, p.z, 82, alt, 0.8, 1, -T);
    if (elec) LV(T_GLINT, M_BILL, _a.x, _a.y, _a.z, 16 + 6 * pulse, alt, 0.55, 1, T * 3); // a crackling point, not a sphere of light
    else LV(T_GLOW, M_BILL, _a.x, _a.y, _a.z, 26 + 5 * pulse, pal[fin.who].glow, 0.4, 1); // saturated: a pale signature washes the close-up
    fin.acc2 += dt * (FULL ? 16 : 7);
    while (fin.acc2 >= 1) {
      fin.acc2 -= 1;
      const a = rnd() * TAU, r = rr(8, 34);
      if (ELEM[fin.key]) elemFinTick(ELEM[fin.key], A, p, col);
      else if (fin.key === 'mecha') {
        // thrusters: exhaust hammering down around the feet
        P(T_FLAME, M_BILL, p.x + Math.cos(a) * 8, p.y + rr(4, 10), p.z + Math.sin(a) * 8, Math.cos(a) * 14, -26, Math.sin(a) * 14, 0.4, rr(5, 8), 2, alt, 1.1, 1, 0, 0, Math.PI, 0, 0.6, 0, 0.2, 1);
        P(T_PUFF, M_BILL, p.x + Math.cos(a) * 12, 2, p.z + Math.sin(a) * 12, Math.cos(a) * 30, 4, Math.sin(a) * 30, 1, 4, 13, DUST, 0.45, 0, 2.5, -1, rnd() * TAU, 0, 1, 0.1, 0.2, 1);
      } else if (fin.key === 'ghidorah') {
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        bolt(x, 0.8, z, _a.x + rr(-6, 6), _a.y + rr(-4, 10), _a.z + rr(-6, 6), 3, 4, 2.4, alt, 1.3, 0.14);
      } else {
        // atomic: embers lifting off the ground into the glow
        P(T_GLOW, M_BILL, p.x + Math.cos(a) * r, 0.5, p.z + Math.sin(a) * r, 0, rr(18, 36), 0, rr(0.8, 1.4), rr(1.4, 2.6), 0.4, col, 1.3, 1, 0, -6, 0, 0, 1, 0.1, 0.3);
      }
    }
    // the victim is marked
    if (fin.key === 'mecha') { const q = V.pos; LV(T_RETICLE, M_FLAT, q.x, q.y + 0.6, q.z, 44 - 8 * pulse, DANGER, 1.1, 1, -T * 3); }
  }
  function fxFinBeat(e) {
    const A = fighter(e.who), V = fighter(e.target);
    if (!A || !V) return;
    const col = pal[e.who].main, alt = pal[e.who].alt, p = A.pos;
    chest(V, _b);
    if (e.beat === 'grab') {
      chest(A, _a);
      const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2, z = (_a.z + _b.z) / 2;
      // (Tridon: a smaller, cooler flash; its pale gold over a golden-hour sky blows out the middle of the close-up)
      const elec = A.key === 'ghidorah';
      P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.3, elec ? 28 : 44, 10, elec ? alt : col, elec ? 0.9 : 1.5, 1, 0, 0, 0.4, 2);
      P(T_RING, M_BILL, x, y, z, 0, 0, 0, 0.3, 6, 44, elec ? alt : col, elec ? 0.55 : 1, 1, 0, 0, 0, 0, 1, 0, 0.2);
      lock = false;
      return;
    }
    if (e.beat === 'drop' || e.beat === 'slam' || e.beat === 'dive') {
      const tr = st[V.id].trail;
      tr.on = true; tr.type = 'finisher'; tr.t = 0; tr.acc = 0; tr.dacc = 0; tr.by = e.who; tr.px = V.pos.x; tr.py = V.pos.y; tr.pz = V.pos.z; tr.dx = 0; tr.dz = 0;
      P(T_RING, M_FLAT, _b.x, _b.y, _b.z, 0, 0, 0, 0.3, 10, 50, WHITE, 0.9, 1, 0, 0, 0, 0, 1, 0, 0.2);
      return;
    }
    if (e.beat === 'lift') {
      // the hoist: the ground answers
      gring(p.x, p.z, 6, 40, 0.45, col, 1.1);
      dustRing(p.x, p.z, cnt(12), 10, 24, 40, 5, 13, 1.2, DUST, 0.5);
      return;
    }
    if (e.beat === 'rise') {
      // both leave the ground: a launch ring, a kick of dust, streaks torn upward
      gring(p.x, p.z, 8, 60, 0.5, WHITE, 0.9);
      gring(p.x, p.z, 6, 44, 0.45, col, 1.1, T_RING, 0.06);
      dustRing(p.x, p.z, cnt(18), 8, 30, 56, 6, 16, 1.5, DUST, 0.55);
      column(p.x, 0.3, p.z, 90, 14, 26, 0.6, col, 0.6, 1, 6, 1);
      for (let i = 0; i < cnt(24); i++) {
        const a = rnd() * TAU, r = rr(6, 18);
        P(T_STREAK, M_VEL, p.x + Math.cos(a) * r, rr(2, 14), p.z + Math.sin(a) * r, 0, rr(70, 130), 0, rr(0.3, 0.55), 1.2, 0.4, rnd() < 0.3 ? WHITE : col, 1.3, 1, 1, 0, 0, 0, 10);
      }
      const tr = st[A.id].trail;
      tr.on = true; tr.type = 'finisher'; tr.t = 0; tr.acc = 0; tr.dacc = 0; tr.by = e.who; tr.px = p.x; tr.py = p.y; tr.pz = p.z;
      return;
    }
    // apex (and any beat not named above): the pose at the top, in the kaiju's own element
    st[A.id].trail.on = false;
    if (ELEM[A.key]) elemFinApex(ELEM[A.key], A, p, col, alt);
    else if (A.key === 'ghidorah') {
      skyBolt(_b.x, _b.z, alt, 1.2, 0);
      bolt(_b.x + rr(-20, 20), 190, _b.z + rr(-20, 20), _b.x, _b.y, _b.z, 6, 8, 6, col, 1.6, 0.25, 0.05);
      P(T_BURST, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.22, 16, 50, alt, 1.1, 1, 0, 0, rnd() * TAU);
    } else if (A.key === 'mecha') {
      for (let i = 0; i < cnt(14); i++) {
        const a = rnd() * TAU;
        P(T_FLAME, M_BILL, p.x + Math.cos(a) * 7, p.y + 6, p.z + Math.sin(a) * 7, Math.cos(a) * 24, -34, Math.sin(a) * 24, 0.5, rr(8, 12), 3, alt, 1.2, 1, 0, 0, Math.PI, 0, 0.6, 0, 0.2, 1);
      }
      gring(p.x, p.z, 4, 52, 0.5, alt, 1.1, T_RING, 0.05);
      P(T_RETICLE, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.5, 60, 30, DANGER, 1.2, 1, 0, 0, 0, 3, 1, 0, 0.4);
    } else {
      column(p.x, 0.3, p.z, 120, 12, 22, 0.7, col, 0.75, 1, 6, 1);
      P(T_BURST, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.22, 16, 50, col, 1.0, 1, 0, 0, rnd() * TAU);
    }
    for (let i = 0; i < cnt(16); i++) {
      const a = rnd() * TAU, r = rr(8, 16);
      P(T_STREAK, M_VEL, p.x + Math.cos(a) * r, rr(2, 12), p.z + Math.sin(a) * r, 0, rr(60, 110), 0, rr(0.3, 0.5), 1.2, 0.4, col, 1.3, 1, 1, 0, 0, 0, 9);
    }
  }
  function fxFinImpact(e) {
    const A = fighter(e.who);
    const key = A ? A.key : fin.key, id = e.who || fin.who;
    const col = (pal[id] || pal.player).main, alt = (pal[id] || pal.player).alt;
    const x = e.x, z = e.z, R = e.radius > 10 ? e.radius : 75;
    fin.hit = true; dip = 0.6;
    const V = fighter(e.target);
    if (V) st[V.id].trail.on = false;
    lastSlamT = -9;
    fxSlam(x, z, 1.6, col);
    if (ctx.isWater(x, z)) return;
    // -- shared: a second, city-block crater; a dome in the kaiju's colour (never white: it must not eat the frame);
    //    three ground rings racing to the radius; the world's own shockwave underneath
    D(T_CRACK, x, z, R * 1.5, CHAR, 0.8, CRACK_LIFE, rnd() * TAU);
    P(T_CRACK, M_FLAT, x, 0.22, z, 0, 0, 0, 5, R * 1.3, R * 1.5, col, 1.0, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.1);
    P(T_SHELL, M_BILL, x, 2, z, 0, 0, 0, 0.75, R * 0.3, R * 1.5, col, 0.5, 1, 0, 0, 0, 0, 1, 0, 0.25);
    P(T_SHELL, M_BILL, x, 2, z, 0, 0, 0, 0.5, R * 0.2, R * 0.9, (pal[id] || pal.player).hot, 0.28, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_BURST, M_BILL, x, 6, z, 0, 0, 0, 0.2, 30, R * 1.2, WHITE, 0.8, 1, 0, 0, rnd() * TAU);
    for (let i = 0; i < 3; i++) gring(x, z, 6, R * (0.7 + 0.25 * i), 0.55 + 0.15 * i, i === 1 ? (pal[id] || pal.player).hot : col, 0.85 - 0.2 * i, T_RING, i * 0.11);
    P(T_RIPPLE, M_FLAT, x, 0.3, z, 0, 0, 0, 1.4, R * 0.6, R * 4.4, alt, 0.5, 1, 0, 0, 0, 0, 1, 0, 0.1, 0, 0.1);
    dustRing(x, z, cnt(26), R * 0.3, 60, 95, 8, 22, 2.2, DUST, 0.6);
    chips(x, 1, z, 0, 0, cnt(30), 14, 60, 50, 120, EARTH, 1.2, 3.4, 2.2);
    shockLater(0, x, z, R, col.getHex());
    shockLater(0.18, x, z, R * 0.6, alt.getHex());
    flashLight(x, 14, z, col, 16, 0.7);
    if (ELEM[key]) {
      // the six later kaiju: their element in the crater, then their own ultimate's burst (kaijuPowers.js)
      elemFinImpact(ELEM[key], x, z, R, col);
      if (A && ctx.world.spawnKaijuPower) ctx.world.spawnKaijuPower(A.cfg, 'ult', new THREE.Vector3(x, .3, z), { extent: R, match: true });
      return;
    }
    emitter(E_SMOLDER, x, 0, z, 9, col, R * 0.35, 0.6);
    emitter(E_EMBERS, x, 0, z, 6, col, R * 0.5, 0.2);
    if (key === 'ghidorah') {
      // STORM: the sky empties onto the crater, then the charge crawls around in it
      const n = FULL ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + rnd(), r = i === 0 ? 0 : rr(0.2, 0.75) * R;
        skyBolt(x + Math.cos(a) * r, z + Math.sin(a) * r, i % 2 ? alt : col, i === 0 ? 2 : 1, i === 0 ? 0 : rr(0.06, 0.7));
      }
      column(x, 0.3, z, 190, 10, 26, 0.5, alt, 0.6, 1, 9, 1);
      emitter(E_ARCS, x, 0, z, 3.2, alt, R * 0.5, 0.25);
      if (A && ctx.vfx && ctx.vfx.spawn) { // the Volt Beam's own arc from the heads into the crater
        headPos(A, _a);
        const fx = ctx.vfx.spawn('chainLightning', { world: ctx.world, a: _a.clone(), b: new THREE.Vector3(x, 3, z), color: col.getHex(), life: 0.5, segs: 14 });
        if (fx && fx.tick) ctx.fx.add(fx);
      }
    } else if (key === 'mecha') {
      // ORDNANCE: a rocket salvo walks in across the block, then the plasma core goes
      const n = FULL ? 12 : 6;
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * R * 0.8, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
        const d = 0.1 + i / n * 0.75, fall = 0.34, vx = rr(-40, 40), vz = rr(-40, 40), vy = -230;
        P(T_STREAK, M_VEL, tx - vx * fall, -vy * fall, tz - vz * fall, vx, vy, vz, fall, 3, 2.2, alt, 1.6, 1, 0, 0, 0, 0, 9, 0.1, 0.9, 0, d);
        P(T_BURST, M_BILL, tx, 3, tz, 0, 0, 0, 0.22, 10, 34, alt, 1.2, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0, 0, d + fall);
        gring(tx, tz, 2, 20, 0.35, alt, 1, T_RING, d + fall);
        P(T_PUFF, M_BILL, tx, 3, tz, 0, 10, 0, 1.4, 6, 18, CHAR, 0.5, 0, 0.5, -1, rnd() * TAU, 0, 1, 0.1, 0.2, 1, d + fall);
        for (let j = 0; j < (FULL ? 4 : 2); j++) {
          const b = rnd() * TAU;
          P(T_STREAK, M_VEL, tx, 2, tz, Math.cos(b) * rr(20, 60), rr(30, 70), Math.sin(b) * rr(20, 60), 0.5, 1.2, 0.3, alt, 1.4, 1, 1.5, 70, 0, 0, 5, 0, 0, 0, d + fall);
        }
      }
      P(T_RETICLE, M_FLAT, x, 0.5, z, 0, 0, 0, 0.9, R * 2.2, R * 0.8, col, 1.2, 1, 0, 0, 0, 2.5, 1, 0, 0.5);
      P(T_SHELL, M_BILL, x, 2, z, 0, 0, 0, 0.6, 10, R * 1.1, col, 0.7, 1, 0, 0, 0, 0, 1, 0, 0.3, 0, 0.9);
      column(x, 0.3, z, 110, 14, 34, 0.7, col, 0.7, 1, 8, 1, 0.9);
      gring(x, z, 6, R * 0.9, 0.5, alt, 1.1, T_RING, 0.9);
      if (A && ctx.world.spawnBeam) { // the Plasma Cannon itself, point blank
        chest(A, _a);
        _b.set(x - _a.x, 2 - _a.y, z - _a.z);
        const len = _b.length();
        if (len > 6) ctx.world.spawnBeam(_a.clone(), _b.clone().multiplyScalar(1 / len), len, col.getHex(), alt.getHex());
      }
    } else {
      // ATOMIC: a pillar of fire into the sky, a heat cap rolling up it, and then Gorrak breathes on what is left
      column(x, 0.3, z, 230, 16, 44, 1.1, col, 0.75, 1, 7, 1);
      column(x, 0.3, z, 170, 7, 16, 0.9, WHITE, 0.6, 1, 8, 1);
      for (let i = 0; i < cnt(16); i++) {
        const a = i / 16 * TAU + rnd() * 0.3;
        _col.copy(CHAR).lerp(DUST, 0.35).lerp(col, 0.05); // smoke: a whisper of the colour, never a neon cloud
        P(T_PUFF, M_BILL, x + Math.cos(a) * 14, 12, z + Math.sin(a) * 14, Math.cos(a) * 22, rr(34, 52), Math.sin(a) * 22, rr(2.2, 3), 12, rr(26, 36), _col, 0.55, 0, 0.9, 0, rnd() * TAU, rr(-0.4, 0.4), 1, 0.1, 0.3, 1, 0.15);
      }
      for (let i = 0; i < cnt(40); i++) {
        const a = rnd() * TAU, el = rr(0.1, 1.2), sp = rr(60, 130);
        P(T_STREAK, M_VEL, x, 4, z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp, rr(0.7, 1.3), 1.6, 0.4, rnd() < 0.3 ? WHITE : col, 1.5, 1, 1.2, 40, 0, 0, 6);
      }
      if (A && ctx.scene) {
        headPos(A, _a);
        _bz.origin.copy(_a);
        _bz.dir.set(x - _a.x, 3 - _a.y, z - _a.z);
        const dist = _bz.dir.length();
        if (dist > 8) fireAtomicBreath(ctx.scene, _bz.origin, _bz.dir, dist, col.getHex(), atomicAfter, { world: ctx.world });
      }
    }
  }
  // Gorrak's follow-up breath lands in the crater: one more ring and a longer burn
  const atomicAfter = (pos) => {
    if (!W.running || !B) return;
    const col = pal[fin.who].main;
    gring(pos.x, pos.z, 6, 70, 0.7, col, 1.1);
    emitter(E_EMBERS, pos.x, 0, pos.z, 5, col, 40);
  };

  // ---- ceremony ----
  function fxEntrance(e) {
    const f = fighter(e.who), col = colOf(e.who);
    const x = e.x || (f ? f.pos.x : 0), z = e.z || (f ? f.pos.z : 0);
    if (e.beat === 'rise') {
      lastSlamT = -9;
      if (ctx.isWater(x, z)) {
        waterBurst(x, z, 1.3);
        for (let i = 0; i < (FULL ? 6 : 3); i++) { const a = i / 6 * TAU; column(x + Math.cos(a) * 24, 0.3, z + Math.sin(a) * 24, rr(40, 70), 5, 13, 1.6, WATER, 0.7, 0, 4, 1, 0.1 + i * 0.05); }
        gring(x, z, 10, 110, 1.4, WATER, 0.7, T_RIPPLE, 0.1);
        gring(x, z, 8, 60, 0.7, col, 0.9, T_RING, 0.05);
      } else fxSlam(x, z, 1.2, col);
    } else if (e.beat === 'roar') {
      if (!f) return;
      headPos(f, _a);
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      for (let i = 0; i < 3; i++) P(T_RING, M_PLANE, _a.x + fx * 4, _a.y, _a.z + fz * 4, fx, 0.1, fz, 0.6, 6, 50 + 14 * i, i === 1 ? WHITE : col, 0.9 - 0.2 * i, 1, 0, 0, 0, 0, 1, 0, 0.2, 0, i * 0.13);
      igniteAura(f);
    } else if (e.beat === 'crash') {
      // the challenger comes through the Loop: the same exit wound as a thrown body, bigger
      const A = W.arena && W.arena.info;
      dir2(x, z, A ? A.cx : x + 1, A ? A.cz : z);
      const y = Math.max(8, e.y || 14), dx = _dx, dz = _dz;
      P(T_RING, M_PLANE, x, y, z, dx, 0, dz, 0.5, 12, 80, CONCRETE, 0.9, 1, 0, 0, 0, 0, 1, 0, 0.15);
      P(T_BURST, M_BILL, x, y, z, 0, 0, 0, 0.2, 16, 60, col, 1, 1, 0, 0, rnd() * TAU);
      for (let i = 0; i < cnt(30); i++) {
        const sp = rr(40, 120), sz0 = rr(1.2, 3.2);
        _col.copy(CONCRETE).multiplyScalar(rr(0.6, 1.1));
        P(T_CHIP, M_BILL, x + rr(-6, 6), y + rr(-6, 10), z + rr(-6, 6), (dx + rr(-0.6, 0.6)) * sp, rr(0, 50), (dz + rr(-0.6, 0.6)) * sp, rr(1.2, 1.8), sz0, sz0, _col, 1, 0, 0.7, 60, rnd() * TAU, rr(-10, 10), rr(0.6, 1.4), 0, 0.7);
      }
      for (let i = 0; i < cnt(12); i++) P(T_PUFF, M_BILL, x + rr(-8, 8), y + rr(-8, 8), z + rr(-8, 8), dx * rr(20, 60) + rr(-10, 10), rr(2, 12), dz * rr(20, 60) + rr(-10, 10), rr(1.4, 2.2), 8, rr(18, 28), CONCRETE, 0.55, 0, 2, -1, rnd() * TAU, 0, 1, 0.08, 0.2, 1);
      sparks(x, y, z, dx, 0.3, dz, cnt(16), 50, 120, 0.6, col, 1.2, 0.5, 50);
    } else if (e.beat === 'arrive') {
      lastSlamT = -9;
      fxSlam(x, z, 0.9, col);
      pyro((pal[e.who] || pal.player).glow, 0.1);
    } else if (e.beat === 'pose') {
      if (f) igniteAura(f);
      pyro((pal[e.who] || pal.player).glow, 0.1);
    }
  }
  function fxWin(winner) {
    const A = W.arena && W.arena.info, col = colOf(winner), sat = (pal[winner] || pal.player).glow, f = fighter(winner);
    // (the saturated hue: a pale signature over the golden-hour sky would go up as white steam)
    for (let i = 0; i < 3; i++) pyro(i === 1 ? GOLD : sat, 0.2 + i * 1.1, 1.8, true);
    if (A) {
      emitter(E_CONFETTI, A.cx, 62, A.cz, 11, col, A.half * 0.95, 0.6);
      // confetti cannons at every post: an arc that peaks inside the fight camera's frame within two seconds,
      // before the result screen dims the scene
      _long = true;
      for (let i = 0; i < A.posts.length; i++) {
        const q = A.posts[i];
        dir2(q.x, q.z, A.cx, A.cz);
        for (let j = 0, n = cnt(48); j < n; j++) {
          const pick = rnd(), c = pick < 0.45 ? col : pick < 0.75 ? WHITE : GOLD, sz = rr(2, 3.4), sp = rr(8, 34), d = 0.15 + (j % 3) * 0.12;
          P(T_CHIP, M_BILL, q.x, A.postH + 2, q.z, _dx * sp + rr(-10, 10), rr(45, 85), _dz * sp + rr(-10, 10), rr(4.5, 6), sz, sz, c, 1, 0, 1.2, 9, rnd() * TAU, rr(-4, 4), -rr(0.5, 0.9), 0.02, 0.85, 0, d);
        }
        P(T_GLINT, M_BILL, q.x, A.postH + 3, q.z, 0, 0, 0, 0.3, 26, 8, WHITE, 1.3, 1, 0, 0, 0.3, 2, 1, 0, 0, 0, 0.15);
      }
      // streamers: ribbons thrown from every post across the ring
      const pts = A.posts;
      for (let i = 0; i < pts.length; i++) {
        dir2(pts[i].x, pts[i].z, A.cx, A.cz);
        for (let j = 0; j < cnt(10); j++) {
          const c = j % 3 === 0 ? WHITE : j % 3 === 1 ? col : GOLD, sp = rr(26, 52), d = 0.3 + rnd() * 2.4;
          P(T_STREAK, M_VEL, pts[i].x, A.postH + 2, pts[i].z, _dx * sp + rr(-12, 12), rr(30, 52), _dz * sp + rr(-12, 12), rr(2.6, 3.4), 1.1, 0.9, c, 1, 0, 0.25, 22, 0, 0, rr(14, 22), 0.05, 0.8, 0, d);
        }
      }
      _long = false;
    }
    if (f) igniteAura(f);
  }
  function fxKo(e) {
    const col = colOf(e.by === 'player' || e.by === 'rival' ? e.by : (e.who === 'player' ? 'rival' : 'player'));
    P(T_GLINT, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.5, 80, 16, WHITE, 1.5, 1, 0, 0, 0.5, 1.2, 1, 0, 0.3);
    P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.5, 8, 90, col, 1.1, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_BURST, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.22, 20, 70, col, 1, 1, 0, 0, rnd() * TAU);
    flashLight(e.x, e.y, e.z, col, 10, 0.5);
  }
  function fxPinCount(e) {
    const V = fighter(e.target);
    if (!V) return;
    const p = V.pos, k = e.count, col = k >= 3 ? GOLD : WHITE;
    gring(p.x, p.z, 6, 30 + 14 * k, 0.4, col, 0.8 + 0.2 * k);
    dustRing(p.x, p.z, cnt(6 + 3 * k), 14, 16, 30, 4, 10, 0.9, DUST, 0.45);
    if (k >= 3) {
      // the three: a championship burst from the ring posts in the pinner's colour and gold (no white wash), ~2.6 s
      const sat = (pal[e.who] || pal.player).glow;
      P(T_GLINT, M_BILL, p.x, 16, p.z, 0, 0, 0, 0.4, 60, 14, GOLD, 1.5, 1, 0, 0, 0.4, 1.5);
      gring(p.x, p.z, 8, 70, 0.7, sat, 1, T_RING, 0.1);
      pyro(sat, 0, 2.6, false, GOLD, true);
      if (FULL) pyro(GOLD, 0.9, 1.6, false, sat, true); // a second wave (phones: the first alone)
    }
  }
  function fxPower(e) {
    const f = fighter(e.who);
    if (!f) return;
    // a clean hit of a signature power: the kaiju's colour, rings rather than the warm strike starburst
    const col = colOf(e.who), w = Math.min(1.2, e.impact || 0.6);
    if (e.blocked) { fxBlock(e); return; }
    P(T_BURST, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.2, 12, 30 + 30 * w, col, 1.3, 1, 0, 0, rnd() * TAU);
    P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.32, 6, 36 + 34 * w, col, 1.1, 1, 0, 0, 0, 0, 1, 0, 0.2);
    P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.3, 4, 24 + 20 * w, WHITE, 0.8, 1, 0, 0, 0, 0, 1, 0, 0.2, 0, 0.06);
    for (let i = 0; i < cnt(10 + 16 * w); i++) {
      const a = rnd() * TAU, el = rr(-0.5, 1), sp = rr(40, 100);
      P(T_STREAK, M_VEL, e.x, e.y, e.z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp, rr(0.3, 0.6), 1.3, 0.4, col, 1.5, 1, 1.8, 50, 0, 0, 6);
    }
    if (w > 0.8) flashLight(e.x, e.y, e.z, col, 8, 0.3);
  }


  // ---- the six later kaiju: their signature grapples and finishers in their own element ----
  // ELEM by key; sigFx[id] is the signature `id` started (grab:move, type 'signature') until its last throw:land.
  // tickSig runs the move's own continuous effect from the grapple's read-only hold clock; elemImpact is the landing.
  const ELEM = { cindervault: 'magma', brineveil: 'tide', rimehorn: 'frost', vesperax: 'prism', thornwake: 'root', ferrumaw: 'metal' };
  const MAGMA = C(1, 0.42, 0.1), LAVA = C(1, 0.72, 0.3), BASALT = C(0.09, 0.07, 0.065), SEA = C(0.25, 0.85, 0.85), DEEP = C(0.12, 0.38, 0.52),
    ICE = C(0.68, 0.86, 1), FROST = C(0.9, 0.97, 1), AMETH = C(0.74, 0.4, 1), PRISMW = C(0.96, 0.86, 1), BARK = C(0.3, 0.2, 0.11),
    LEAF = C(0.33, 0.55, 0.14), ROOT = C(0.42, 0.3, 0.14), MAGNET = C(0.45, 0.62, 1);
  const mkSig = () => ({ def: null, elem: '', t: 0, acc: 0, acc2: 0, last: -1 });
  const sigFx = { player: mkSig(), rival: mkSig() };
  function due(s, dt, rate) { s.acc += dt * rate * (FULL ? 1 : 0.45); const n = s.acc | 0; s.acc -= n; return n; }
  function sigStart(e) {
    const s = sigFx[e.who], A = fighter(e.who);
    if (!s || !A) return;
    const L = SIGNATURES[A.key], d = L ? L[(e.sig || 1) - 1] : null;
    s.def = d && d.elem ? d : null; s.elem = s.def ? s.def.elem : ''; s.t = 0; s.acc = 0; s.acc2 = 0; s.last = -1;
    if (!s.def) return;
    // the grip: a flash of the element where the hands close
    const V = fighter(e.target);
    if (!V) return;
    chest(A, _a); chest(V, _b);
    const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2, z = (_a.z + _b.z) / 2, col = colOf(e.who);
    if (s.elem === 'metal') for (let i = 0; i < 3; i++) bolt(_a.x, _a.y + rr(-4, 4), _a.z, _b.x, _b.y + rr(-4, 4), _b.z, 4, 2.5, 2, i ? MAGNET : col, 1.4, 0.18, i * 0.05);
    else if (s.elem === 'frost') { P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.35, 34, 8, FROST, 1.3, 1, 0, 0, 0.5, 2); chips(x, y, z, 0, 0, cnt(8), 6, 18, 6, 20, ICE, 0.6, 1.4, 0.9); }
    else if (s.elem === 'magma') sparks(x, y, z, 0, 0.5, 0, cnt(14), 20, 60, 1.2, LAVA, 1.2, 0.5, 50);
    else if (s.elem === 'prism') P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.3, 40, 8, AMETH, 1.4, 1, 0, 0, 0.8, 3);
  }
  /** The move's own effect while it runs. */
  function tickSig(id, dt) {
    const s = sigFx[id];
    if (!s.def) return;
    s.t += dt;
    const h = W.grapple && W.grapple.hold;
    if (s.t > 5) { s.def = null; return; }
    if (!h || h.phase !== 'sig' || h.who !== id) return;
    const A = h.A, V = h.V, t = h.t, T = s.def.T, col = colOf(id), alt = (pal[id] || pal.player).alt;
    switch (s.def.id) {
      case 'chokebomb': {   // molten drips off the throat-hand while it hangs there
        if (t < T.grip) break;
        headPos(V, _b);
        for (let n = due(s, dt, 40); n > 0; n--) P(T_GLOW, M_BILL, _b.x + rr(-3, 3), _b.y - rr(2, 6), _b.z + rr(-3, 3), rr(-4, 4), rr(-6, 4), rr(-4, 4), rr(0.5, 0.9), rr(1.2, 2.2), 0.4, rnd() < 0.4 ? LAVA : MAGMA, 1.3, 1, 0.2, 70);
        LV(T_GLOW, M_BILL, _b.x, _b.y - 3, _b.z, 18, MAGMA, 0.45, 1);
        break;
      }
      case 'backdrop': {    // a cinder trail off the body going over
        if (t < T.grip) break;
        chest(V, _b);
        for (let n = due(s, dt, 36); n > 0; n--) P(T_FLAME, M_BILL, _b.x + rr(-5, 5), _b.y + rr(-4, 4), _b.z + rr(-5, 5), rr(-3, 3), rr(4, 12), rr(-3, 3), rr(0.35, 0.6), rr(4, 7), 1.5, MAGMA, 1.0, 1, 0.5, -4, rnd() * TAU, 0, 0.7, 0, 0.2, 1);
        break;
      }
      case 'powerbomb': {   // sunk under the foe: the ground boils; then the surge
        const p = A.pos;
        if (t < T.grip) {
          for (let n = due(s, dt, 30); n > 0; n--) { const a = rnd() * TAU, r = rr(4, 18); P(T_GLOW, M_BILL, p.x + Math.cos(a) * r, 1, p.z + Math.sin(a) * r, 0, rr(10, 26), 0, rr(0.5, 0.9), rr(1.5, 3), 0.6, rnd() < 0.5 ? SEA : FROST, 0.9, 1, 0.3, -6); }
          if (s.last < 0) { s.last = 0; gring(p.x, p.z, 50, 8, T.grip, SEA, 0.9, T_RIPPLE); gring(p.x, p.z, 36, 6, T.grip * 0.8, alt, 0.7, T_RING, 0.1); }
        } else if (s.last < 1) {
          s.last = 1;
          column(p.x, 0.3, p.z, 70, 10, 24, 0.9, SEA, 0.75, 0, 4, 1);
          column(p.x, 0.3, p.z, 50, 5, 9, 0.6, FROST, 0.5, 1, 5, 1);
          dustRing(p.x, p.z, cnt(14), 6, 24, 44, 5, 13, 1.2, STEAM, 0.45);
        }
        break;
      }
      case 'riptide': {     // the whirlpool round its feet while it turns
        if (t < T.grip || t > T.peak) break;
        const p = A.pos;
        for (let n = due(s, dt, 50); n > 0; n--) {
          const a = rnd() * TAU, r = rr(10, 30), sp = rr(30, 60);
          P(T_GLOW, M_BILL, p.x + Math.cos(a) * r, rr(1, 6), p.z + Math.sin(a) * r, -Math.sin(a) * sp, rr(8, 20), Math.cos(a) * sp, rr(0.4, 0.7), rr(1.2, 2.4), 0.5, rnd() < 0.5 ? SEA : WATER, 1, 1, 1, 30);
        }
        if (s.last < 0) { s.last = 0; gring(p.x, p.z, 8, 46, T.peak - T.grip, SEA, 0.8, T_RIPPLE); gring(p.x, p.z, 6, 34, 0.5, alt, 0.6, T_RIPPLE, 0.25); }
        LV(T_RIPPLE, M_FLAT, p.x, 0.4, p.z, 70, SEA, 0.5, 1, -T * 6);
        break;
      }
      case 'frostdrop': {   // frozen stiff up there: ice grows over it, cold mist pours off
        if (t < T.peak || t > T.freeze + 0.05) break;
        chest(V, _b);
        const k = clamp01((t - T.peak) / (T.freeze - T.peak));
        LV(T_GLOW, M_BILL, _b.x, _b.y, _b.z, 26 + 10 * k, ICE, 0.35 + 0.35 * k, 1);
        for (let n = due(s, dt, 34); n > 0; n--) P(T_GLINT, M_BILL, _b.x + rr(-9, 9), _b.y + rr(-5, 5), _b.z + rr(-9, 9), 0, 0, 0, rr(0.3, 0.6), rr(4, 8), 2, FROST, 1.2, 1, 0, 0, rnd(), 2);
        s.acc2 += dt * (FULL ? 12 : 5);
        while (s.acc2 >= 1) { s.acc2 -= 1; P(T_PUFF, M_BILL, _b.x + rr(-8, 8), _b.y - 4, _b.z + rr(-8, 8), rr(-3, 3), rr(-14, -6), rr(-3, 3), 1.2, 4, 12, STEAM, 0.35, 0, 1, 3, rnd() * TAU, 0, 1, 0.1, 0.2, 1); }
        break;
      }
      case 'horntoss': {    // snow thrown up behind the charge
        if (t < T.scoop) break;
        const p = A.pos;
        for (let n = due(s, dt, 26); n > 0; n--) P(T_PUFF, M_BILL, p.x + rr(-8, 8), 2, p.z + rr(-8, 8), rr(-10, 10), rr(8, 20), rr(-10, 10), rr(0.8, 1.3), 5, 14, FROST, 0.55, 0, 2, 0, rnd() * TAU, 0, 1, 0.08, 0.2, 1);
        break;
      }
      case 'scissors': {    // blade-light crescents scything round the flip
        if (t < T.leap || t > T.flip) break;
        chest(A, _a);
        for (let n = due(s, dt, 14); n > 0; n--) P(T_ARC, M_PLANE, _a.x, _a.y, _a.z, Math.sin(A.root.rotation.y + HALF_PI), 0, Math.cos(A.root.rotation.y + HALF_PI), 0.25, 10, 34, rnd() < 0.5 ? AMETH : PRISMW, 1.1, 1, 0, 0, rnd() * TAU, 6, 1, 0, 0.2);
        break;
      }
      case 'prismdriver': { // the corkscrew throws prism light round it
        if (t < T.jump || t > T.spike) break;
        chest(V, _b);
        for (let n = due(s, dt, 40); n > 0; n--) { const a = rnd() * TAU; P(T_GLINT, M_BILL, _b.x + Math.cos(a) * 12, _b.y + rr(-6, 10), _b.z + Math.sin(a) * 12, -Math.sin(a) * 30, rr(-5, 5), Math.cos(a) * 30, rr(0.3, 0.5), rr(6, 11), 2, rnd() < 0.5 ? AMETH : PRISMW, 1.3, 1, 1, 0, rnd(), 3); }
        break;
      }
      case 'rootlock': {    // roots burst up round it and haul it into the air
        if (t > T.hit) break;
        const q = V.pos;
        s.acc2 += dt * (FULL ? 18 : 8);
        while (s.acc2 >= 1) {
          s.acc2 -= 1;
          const a = rnd() * TAU, r = rr(6, 14), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, h = Math.max(6, q.y + rr(-4, 4));
          P(T_COL, M_BEAM, x, 0.2, z, (q.x - x) * 0.6, h, (q.z - z) * 0.6, 0.45, rr(2.5, 4), rr(1, 2), rnd() < 0.3 ? LEAF : ROOT, 0.9, 0, 1.2, 0, 0, 0, 1, 0, 0.3, 1);
        }
        if (s.last < 0) { s.last = 0; chips(q.x, 1, q.z, 0, 0, cnt(16), 8, 26, 20, 46, EARTH, 0.9, 2.2); dustRing(q.x, q.z, cnt(10), 8, 16, 30, 5, 12, 1.2, DUST, 0.5); }
        for (let n = due(s, dt, 10); n > 0; n--) P(T_CHIP, M_BILL, q.x + rr(-8, 8), q.y + rr(-6, 6), q.z + rr(-8, 8), rr(-6, 6), rr(-4, 8), rr(-6, 6), rr(1.2, 1.8), 1.4, 1.4, LEAF, 1, 0, 0.6, 18, rnd() * TAU, rr(-6, 6), rr(0.6, 1.2), 0, 0.7);
        break;
      }
      case 'timber': {      // the felled trunk sheds bark and leaves on the way down
        if (t < T.peak || t > T.hit) break;
        headPos(A, _a);
        for (let n = due(s, dt, 30); n > 0; n--) P(T_CHIP, M_BILL, _a.x + rr(-6, 6), _a.y + rr(-4, 4), _a.z + rr(-6, 6), rr(-8, 8), rr(0, 10), rr(-8, 8), rr(1.2, 1.8), rr(1, 2), rr(1, 2), rnd() < 0.5 ? LEAF : BARK, 1, 0, 0.6, 30, rnd() * TAU, rr(-8, 8), rr(0.6, 1.3), 0, 0.7);
        break;
      }
      case 'coil': {        // the rolling ball throws sparks off its plates
        if (t < T.peak) break;
        chest(A, _a); chest(V, _b);
        for (let n = due(s, dt, 60); n > 0; n--) { const a = rnd() * TAU; P(T_STREAK, M_VEL, A.pos.x + Math.cos(a) * 6, 1.5, A.pos.z + Math.sin(a) * 6, Math.cos(a) * rr(30, 70), rr(20, 50), Math.sin(a) * rr(30, 70), rr(0.25, 0.45), 1, 0.3, SPARK, 1.5, 1, 1.5, 60, 0, 0, 6); }
        s.acc2 += dt * (FULL ? 10 : 5);
        while (s.acc2 >= 1) { s.acc2 -= 1; bolt(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 3, 3, 1.8, rnd() < 0.5 ? MAGNET : col, 1.3, 0.1); }
        break;
      }
      case 'clamp': {       // the magnetic field holding it
        if (t < T.grip || t > T.peak) break;
        chest(V, _b);
        LV(T_RING, M_BILL, _b.x, _b.y, _b.z, 30 + 4 * Math.sin(T * 30), MAGNET, 0.55, 1, T * 4);
        s.acc2 += dt * (FULL ? 9 : 4);
        while (s.acc2 >= 1) { s.acc2 -= 1; chest(A, _a); bolt(_a.x, _a.y + rr(-5, 5), _a.z, _b.x + rr(-5, 5), _b.y + rr(-5, 5), _b.z + rr(-5, 5), 3, 2.5, 1.6, MAGNET, 1.2, 0.1); }
        break;
      }
    }
  }
  /** A blow mid-move (jolt: the spike, the squeeze) from a move with an element. */
  function elemJolt(id, x, y, z) {
    const s = sigFx[id];
    if (!s || !s.def) return;
    const col = colOf(id);
    switch (s.elem) {
      case 'metal':
        P(T_RING, M_BILL, x, y, z, 0, 0, 0, 0.3, 6, 40, MAGNET, 1.2, 1, 0, 0, 0, 0, 1, 0, 0.2);
        for (let i = 0; i < 3; i++) { const a = rnd() * TAU; bolt(x, y, z, x + Math.cos(a) * 18, y + rr(-6, 10), z + Math.sin(a) * 18, 3, 3, 2, i ? MAGNET : col, 1.4, 0.14); }
        sparks(x, y, z, 0, 0.6, 0, cnt(14), 30, 90, 1.2, SPARK, 1, 0.4, 60);
        break;
      case 'prism':
        for (let i = 0; i < cnt(14); i++) { const a = rnd() * TAU, sp = rr(30, 80); P(T_GLINT, M_BILL, x, y + 2, z, Math.cos(a) * sp, rr(20, 60), Math.sin(a) * sp, rr(0.4, 0.7), rr(5, 9), 1, rnd() < 0.5 ? AMETH : PRISMW, 1.3, 1, 1.4, 60, rnd(), 3); }
        P(T_ARC, M_FLAT, x, 0.4, z, 0, 0, 0, 0.35, 20, 60, AMETH, 1.1, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.2);
        break;
      case 'root':
        elemImpact(id, x, z, 0.6);
        break;
    }
  }
  /** The landing of an element signature (the last throw:land), on top of the stock slam. */
  function elemImpact(id, x, z, w) {
    const s = sigFx[id];
    const elem = s && s.elem, col = colOf(id), alt = (pal[id] || pal.player).alt;
    if (!elem || ctx.isWater(x, z)) return;
    const R = 14 + 18 * w;
    switch (elem) {
      case 'magma': {       // the mat splits and the caldera shows through
        P(T_CRACK, M_FLAT, x, 0.24, z, 0, 0, 0, 2.6, R * 1.9, R * 2.2, MAGMA, 1.1, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.15);
        column(x, 0.3, z, 50 + 30 * w, 8, 18, 0.7, MAGMA, 0.7, 1, 6, 1);
        for (let i = 0; i < cnt(18 + 14 * w); i++) { const a = rnd() * TAU, sp = rr(14, 40); P(T_FLAME, M_BILL, x + Math.cos(a) * 4, 2, z + Math.sin(a) * 4, Math.cos(a) * sp, rr(30, 70), Math.sin(a) * sp, rr(0.4, 0.7), rr(5, 9), 2, rnd() < 0.3 ? LAVA : MAGMA, 1.2, 1, 1.2, 30, rnd() * TAU, 0, 0.7, 0, 0.2, 1); }
        chips(x, 1, z, 0, 0, cnt(16 + 10 * w), 10, 40, 30, 70, BASALT, 1.2, 2.8, 1.8);
        emitter(E_EMBERS, x, 0, z, 2.5, MAGMA, R * 0.6);
        break;
      }
      case 'tide': {        // the pressure lets go: a burst of the trench
        column(x, 0.3, z, 46 + 30 * w, 9, 22, 1.2, SEA, 0.8, 0, 4, 1);
        gring(x, z, 6, R * 2.6, 0.9, SEA, 0.9, T_RIPPLE);
        gring(x, z, R * 2, 4, 0.45, alt, 0.8, T_RING); // (the implosion ring, closing in)
        for (let i = 0; i < cnt(24 + 14 * w); i++) { const a = rnd() * TAU, sp = rr(14, 44); P(T_GLOW, M_BILL, x, 1.5, z, Math.cos(a) * sp, rr(28, 70), Math.sin(a) * sp, rr(1, 1.6), rr(1.2, 2.6), 0.5, rnd() < 0.5 ? SEA : WATER, 0.9, 0, 0.3, 75); }
        dustRing(x, z, cnt(12), 6, 18, 40, 6, 15, 1.4, STEAM, 0.45);
        break;
      }
      case 'frost': {       // it shatters: ice shards, a frost ring, a cold cloud
        for (let i = 0; i < cnt(26 + 14 * w); i++) {
          const a = rnd() * TAU, o = rr(10, 50), sz = rr(1.2, 3.2);
          P(T_CHIP, M_BILL, x + Math.cos(a) * 3, 2, z + Math.sin(a) * 3, Math.cos(a) * o, rr(30, 80), Math.sin(a) * o, rr(1.2, 1.8), sz, sz, rnd() < 0.5 ? ICE : FROST, 1, 0, 0.5, 70, rnd() * TAU, rr(-9, 9), rr(0.4, 0.9), 0, 0.7);
        }
        P(T_RING, M_FLAT, x, 0.3, z, 0, 0, 0, 1.6, R, R * 3.2, FROST, 0.9, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.3);
        D(T_CRACK, x, z, R * 2, ICE, 0.35, 20, rnd() * TAU);
        P(T_GLINT, M_BILL, x, 6, z, 0, 0, 0, 0.35, 50, 10, FROST, 1.4, 1, 0, 0, 0.5, 2);
        dustRing(x, z, cnt(16), R * 0.4, 30, 60, 6, 18, 1.8, FROST, 0.6);
        break;
      }
      case 'prism': {       // the amethyst splinters out of the ground
        for (let i = 0, n = cnt(8 + 6 * w); i < n; i++) {
          const a = i / n * TAU + rr(-0.2, 0.2), r = R * rr(0.4, 0.9);
          // a crystal spike: a streak standing still (M_VEL: length = size x aspect along its velocity)
          const h = rr(4, 7);
          P(T_STREAK, M_VEL, x + Math.cos(a) * r, h * 2.2, z + Math.sin(a) * r, Math.cos(a) * 0.08, 0.3, Math.sin(a) * 0.08, 1.4, h, h * 0.8, rnd() < 0.3 ? PRISMW : AMETH, 1.2, 1, 0, 0, 0, 0, 4.5, 0, 0.6);
        }
        P(T_ARC, M_FLAT, x, 0.4, z, 0, 0, 0, 0.4, 20, R * 3, PRISMW, 1.2, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.2);
        for (let i = 0; i < cnt(18); i++) { const a = rnd() * TAU, sp = rr(30, 90); P(T_GLINT, M_BILL, x, 3, z, Math.cos(a) * sp, rr(20, 60), Math.sin(a) * sp, rr(0.4, 0.8), rr(5, 10), 1, rnd() < 0.5 ? AMETH : PRISMW, 1.3, 1, 1.4, 60, rnd(), 3); }
        break;
      }
      case 'root': {        // the roots tear up the lawn around it
        for (let i = 0, n = cnt(9 + 7 * w); i < n; i++) {
          const a = i / n * TAU + rr(-0.25, 0.25), r = R * rr(0.5, 1.1), lean = rr(6, 14);
          P(T_COL, M_BEAM, x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, Math.cos(a) * lean, rr(16, 30), Math.sin(a) * lean, rr(1, 1.5), rr(3, 5), rr(1.5, 3), rnd() < 0.25 ? LEAF : ROOT, 0.95, 0, 2, 0, 0, 0, 1, 0, 0.4, 1, rr(0, 0.1));
        }
        chips(x, 1, z, 0, 0, cnt(18 + 10 * w), 10, 40, 24, 60, LEAF, 1, 2, 2);
        chips(x, 1, z, 0, 0, cnt(10), 8, 30, 20, 50, BARK, 1, 2.4, 1.6);
        break;
      }
      case 'metal': {       // steel on steel: a shower of sparks, the field discharging into the ground
        sparks(x, 2, z, 0, 1, 0, cnt(30 + 20 * w), 40, 120, 1.1, SPARK, 1.2, 0.6, 70);
        for (let i = 0; i < (FULL ? 6 : 3); i++) { const a = rnd() * TAU; bolt(x, 3, z, x + Math.cos(a) * R * 1.4, 0.5, z + Math.sin(a) * R * 1.4, 4, 4, 2.4, i % 2 ? MAGNET : col, 1.4, 0.16, i * 0.04); }
        gring(x, z, 4, R * 2.2, 0.4, MAGNET, 1, T_RING);
        chips(x, 1, z, 0, 0, cnt(12), 8, 30, 20, 50, STEEL, 0.8, 1.8, 1.4);
        break;
      }
    }
    flashLight(x, 8, z, col, 7 + 4 * w, 0.35);
  }
  // Finishers of the six: the charge drawn in, the pose at the top, and the crater, in the element
  function elemFinTick(elem, A, p, col) {
    const a = rnd() * TAU, r = rr(8, 34);
    if (elem === 'magma') P(T_FLAME, M_BILL, p.x + Math.cos(a) * r, 0.5, p.z + Math.sin(a) * r, 0, rr(20, 40), 0, rr(0.6, 1), rr(4, 7), 1.5, MAGMA, 1.1, 1, 0.4, -4, rnd() * TAU, 0, 0.7, 0, 0.2, 1);
    else if (elem === 'tide') P(T_GLOW, M_BILL, p.x + Math.cos(a) * r, 0.5, p.z + Math.sin(a) * r, -Math.cos(a) * 20, rr(14, 30), -Math.sin(a) * 20, rr(0.8, 1.3), rr(1.5, 3), 0.6, SEA, 1, 1, 0.3, -5);
    else if (elem === 'frost') P(T_GLINT, M_BILL, p.x + Math.cos(a) * r, rr(1, 20), p.z + Math.sin(a) * r, 0, rr(4, 12), 0, rr(0.4, 0.8), rr(4, 8), 2, FROST, 1.1, 1, 0, 0, rnd(), 2);
    else if (elem === 'prism') P(T_GLINT, M_BILL, p.x + Math.cos(a) * r, rr(1, 24), p.z + Math.sin(a) * r, -Math.sin(a) * 30, 0, Math.cos(a) * 30, rr(0.4, 0.7), rr(5, 9), 2, rnd() < 0.5 ? AMETH : PRISMW, 1.2, 1, 0, 0, rnd(), 3);
    else if (elem === 'root') P(T_COL, M_BEAM, p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r, 0, rr(12, 26), 0, 0.6, rr(2, 3.5), 1, rnd() < 0.3 ? LEAF : ROOT, 0.9, 0, 1.5, 0, 0, 0, 1, 0, 0.3, 1);
    else if (elem === 'metal') { chest(A, _a); bolt(p.x + Math.cos(a) * r, 0.8, p.z + Math.sin(a) * r, _a.x, _a.y, _a.z, 3, 3, 1.8, rnd() < 0.5 ? MAGNET : col, 1.2, 0.12); }
  }
  function elemFinApex(elem, A, p, col, alt) {
    chest(fighter(fin.target) || A, _b);
    if (elem === 'magma') { column(p.x, 0.3, p.z, 140, 14, 30, 0.8, MAGMA, 0.75, 1, 6, 1); P(T_BURST, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.22, 16, 50, LAVA, 1.0, 1, 0, 0, rnd() * TAU); }
    else if (elem === 'tide') { column(p.x, 0.3, p.z, 120, 18, 36, 1.0, SEA, 0.7, 0, 4, 1); gring(p.x, p.z, 70, 8, 0.45, alt, 0.9, T_RIPPLE); }
    else if (elem === 'frost') { P(T_GLINT, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.4, 70, 12, FROST, 1.3, 1, 0, 0, 0.5, 2); gring(p.x, p.z, 6, 60, 0.6, FROST, 0.9); }
    else if (elem === 'prism') { for (let i = 0; i < 6; i++) P(T_ARC, M_PLANE, _b.x, _b.y, _b.z, Math.cos(i), 0.2, Math.sin(i), 0.35, 16, 70, i % 2 ? AMETH : PRISMW, 1.1, 1, 0, 0, i, 4, 1, 0, 0.2); }
    else if (elem === 'root') { for (let i = 0; i < cnt(10); i++) { const a = rnd() * TAU, r = rr(6, 20); P(T_COL, M_BEAM, p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r, (_b.x - p.x) * 0.2, _b.y * 0.9, (_b.z - p.z) * 0.2, 0.6, rr(3, 5), 1.5, rnd() < 0.3 ? LEAF : ROOT, 0.9, 0, 1, 0, 0, 0, 1, 0, 0.3, 1); } }
    else if (elem === 'metal') { for (let i = 0; i < 5; i++) { const a = rnd() * TAU; bolt(_b.x, _b.y, _b.z, p.x + Math.cos(a) * 30, 0.5, p.z + Math.sin(a) * 30, 5, 4, 2.4, i % 2 ? MAGNET : col, 1.4, 0.2); } P(T_RETICLE, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.5, 60, 30, MAGNET, 1.1, 1, 0, 0, 0, 3, 1, 0, 0.4); }
  }
  function elemFinImpact(elem, x, z, R, col) {
    if (elem === 'magma') {
      P(T_CRACK, M_FLAT, x, 0.26, z, 0, 0, 0, 4, R * 1.4, R * 1.6, MAGMA, 1.1, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.1);
      column(x, 0.3, z, 200, 18, 44, 1.1, MAGMA, 0.75, 1, 7, 1);
      chips(x, 1, z, 0, 0, cnt(30), 20, 80, 50, 130, BASALT, 1.6, 3.6, 2.4);
      emitter(E_EMBERS, x, 0, z, 6, MAGMA, R * 0.5, 0.2);
    } else if (elem === 'tide') {
      column(x, 0.3, z, 160, 20, 50, 1.6, SEA, 0.85, 0, 4, 1);
      gring(x, z, R * 1.6, 8, 0.6, FROST, 0.9, T_RING);
      for (let i = 0; i < cnt(40); i++) { const a = rnd() * TAU, sp = rr(20, 70); P(T_GLOW, M_BILL, x, 2, z, Math.cos(a) * sp, rr(40, 110), Math.sin(a) * sp, rr(1.2, 2), rr(1.5, 3.5), 0.6, rnd() < 0.5 ? SEA : WATER, 0.9, 0, 0.3, 75); }
    } else if (elem === 'frost') {
      for (let i = 0; i < cnt(44); i++) { const a = rnd() * TAU, o = rr(20, 90), sz = rr(1.6, 4); P(T_CHIP, M_BILL, x, 2, z, Math.cos(a) * o, rr(40, 110), Math.sin(a) * o, rr(1.4, 2.2), sz, sz, rnd() < 0.5 ? ICE : FROST, 1, 0, 0.5, 70, rnd() * TAU, rr(-9, 9), rr(0.4, 0.9), 0, 0.7); }
      P(T_RING, M_FLAT, x, 0.3, z, 0, 0, 0, 2.2, R * 0.6, R * 2.4, FROST, 0.9, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.3);
      dustRing(x, z, cnt(24), R * 0.3, 50, 90, 10, 26, 2.4, FROST, 0.6);
    } else if (elem === 'prism') {
      for (let i = 0, n = cnt(14); i < n; i++) { const a = i / n * TAU, r = R * rr(0.3, 0.9), h = rr(7, 12); P(T_STREAK, M_VEL, x + Math.cos(a) * r, h * 2.2, z + Math.sin(a) * r, Math.cos(a) * 0.1, 0.3, Math.sin(a) * 0.1, 2, h, h * 0.8, rnd() < 0.3 ? PRISMW : AMETH, 1.3, 1, 0, 0, 0, 0, 4.5, 0, 0.6); }
      for (let i = 0; i < 4; i++) P(T_ARC, M_FLAT, x, 0.5, z, 0, 0, 0, 0.5, 30, R * 2.6, i % 2 ? AMETH : PRISMW, 1.1, 1, 0, 0, rnd() * TAU, 2, 1, 0, 0.2, 0, i * 0.08);
    } else if (elem === 'root') {
      for (let i = 0, n = cnt(18); i < n; i++) { const a = i / n * TAU + rr(-0.2, 0.2), r = R * rr(0.4, 1.0), lean = rr(8, 20); P(T_COL, M_BEAM, x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, Math.cos(a) * lean, rr(30, 60), Math.sin(a) * lean, rr(1.6, 2.4), rr(4, 7), rr(2, 4), rnd() < 0.25 ? LEAF : ROOT, 0.95, 0, 2, 0, 0, 0, 1, 0, 0.4, 1, rr(0, 0.25)); }
      chips(x, 1, z, 0, 0, cnt(30), 14, 60, 40, 100, LEAF, 1.2, 2.4, 2.6);
    } else if (elem === 'metal') {
      sparks(x, 3, z, 0, 1, 0, cnt(60), 60, 180, 1.1, SPARK, 1.4, 0.8, 70);
      for (let i = 0; i < (FULL ? 10 : 5); i++) { const a = rnd() * TAU, r = rr(0.4, 1) * R; bolt(x, 4, z, x + Math.cos(a) * r, 0.5, z + Math.sin(a) * r, 5, 5, 3, i % 2 ? MAGNET : col, 1.5, 0.2, i * 0.05); }
      emitter(E_ARCS, x, 0, z, 3, MAGNET, R * 0.5, 0.2);
    }
  }

  // ---- landmark set pieces (spots.js) and foreign objects ----
  const ELEC = C(0.55, 0.8, 1), GRANITE = C(0.78, 0.52, 0.5), GLASS = C(0.7, 0.88, 1);
  function fxSpot(e) {
    const x = e.x, y = Math.max(1, e.y || 0), z = e.z, w = Math.min(1.2, 0.6 + 0.6 * (e.impact || 0.5));
    if (e.spot === 'fountain') {
      // the body lands in the basin: the fountain goes off as a geyser, spray ringing out, pink granite flying
      const near = Math.hypot(x - 29.5, z - 4.4) < 30, cx = near ? 29.5 : x, cz = near ? 4.4 : z;
      column(cx, 0.3, cz, 60 + 14 * w, 10, 22, 1.6, WATER, 0.85, 0, 3, 1);
      column(cx, 0.3, cz, 48 + 10 * w, 4, 8, 1.2, WHITE, 0.55, 1, 4, 1);
      for (let i = 0, n = FULL ? 8 : 5; i < n; i++) {
        const a = i / n * TAU + rnd() * 0.3;
        column(cx + Math.cos(a) * 9, 0.3, cz + Math.sin(a) * 9, rr(22, 36), 3, 8, rr(1, 1.4), WATER, 0.7, 0, 4, 1, rr(0.05, 0.25));
      }
      gring(cx, cz, 4, 46, 0.8, WATER, 0.8, T_RIPPLE);
      for (let i = 0; i < cnt(40); i++) {
        const a = rnd() * TAU, sp = rr(10, 36);
        P(T_GLOW, M_BILL, cx, rr(20, 55), cz, Math.cos(a) * sp, rr(10, 40), Math.sin(a) * sp, rr(1.4, 2.2), rr(1.2, 2.4), 0.5, WATER, 0.9, 0, 0.3, 60);
      }
      dustRing(cx, cz, cnt(12), 8, 16, 30, 6, 15, 1.5, STEAM, 0.45);
      chips(x, 1, z, 0, 0, cnt(18), 10, 34, 24, 60, GRANITE, 1, 2.6, 1.6);
    } else if (e.spot === 'lake') {
      // the wave: a curtain of water thrown up in a ring, a wide ripple, foam rolling out
      for (let i = 0, n = FULL ? 12 : 7; i < n; i++) {
        const a = i / n * TAU + rnd() * 0.2, r = rr(14, 22);
        column(x + Math.cos(a) * r, 0.3, z + Math.sin(a) * r, rr(40, 70) * w, 7, 15, rr(1.3, 1.8), WATER, 0.62, 0, 3.5, 1, rr(0, 0.15));
      }
      gring(x, z, 10, 120, 1.8, WATER, 0.8, T_RIPPLE, 0.05);
      gring(x, z, 8, 85, 1.2, WHITE, 0.6, T_RING, 0.1);
      dustRing(x, z, cnt(22), 20, 30, 60, 8, 20, 2, STEAM, 0.5);
    } else if (e.spot === 'ltracks') {
      // the third rail: a white flash at contact, current over the body, sparks racing both ways along the track
      P(T_GLINT, M_BILL, x, y + 4, z, 0, 0, 0, 0.3, 60, 14, WHITE, 1.6, 1, 0, 0, 0.4, 2);
      P(T_BURST, M_BILL, x, y + 4, z, 0, 0, 0, 0.2, 14, 46, ELEC, 1.3, 1, 0, 0, rnd() * TAU);
      flashLight(x, y + 6, z, ELEC, 12, 0.5);
      for (let k = -1; k <= 1; k += 2) {
        for (let i = 0; i < cnt(18); i++) P(T_STREAK, M_VEL, x + rr(-3, 3), rr(1, 6), z, rr(-8, 8), rr(5, 30), k * rr(60, 160), rr(0.3, 0.6), 1.1, 0.3, rnd() < 0.5 ? WHITE : ELEC, 1.6, 1, 1.4, 50, 0, 0, rr(6, 10));
        bolt(x, 1, z, x + rr(-2, 2), 1, z + k * rr(30, 50), FULL ? 6 : 4, 3, 2.4, ELEC, 1.4, 0.25);
      }
      const em = emitter(E_RAIL, x, 0, z, 1.2, ELEC);
      if (em) em.who = e.who;
    } else if (e.spot === 'michigan') {
      // a glass shower from the height of the impact, and the dust it knocks out
      for (let i = 0; i < cnt(40); i++) {
        const sp = rr(6, 30), a = rnd() * TAU;
        P(T_GLINT, M_BILL, x + rr(-8, 8), y + rr(-4, 14), z + rr(-8, 8), Math.cos(a) * sp, rr(-4, 18), Math.sin(a) * sp, rr(1.2, 2), rr(1.4, 3), 0.8, GLASS, 1.4, 1, 0.6, 50, rnd() * TAU, rr(-10, 10));
      }
      for (let i = 0; i < cnt(22); i++) {
        const sz = rr(1, 2.4);
        P(T_CHIP, M_BILL, x + rr(-8, 8), y + rr(-4, 10), z + rr(-8, 8), rr(-20, 20), rr(0, 20), rr(-20, 20), rr(1.4, 2), sz, sz, GLASS, 1, 0, 0.5, 55, rnd() * TAU, rr(-12, 12), rr(0.5, 1.2), 0, 0.7);
      }
      for (let i = 0; i < cnt(8); i++) P(T_PUFF, M_BILL, x + rr(-6, 6), y + rr(-6, 6), z + rr(-6, 6), rr(-8, 8), rr(-4, 6), rr(-8, 8), rr(1.4, 2.2), 6, rr(14, 24), CONCRETE, 0.5, 0, 1.5, -1, rnd() * TAU, 0, 1, 0.08, 0.2, 1);
    } else if (e.spot === 'bean') {
      // Cloud Gate throws it back: a mirror flash, rings off the steel, a glint burst
      P(T_GLINT, M_BILL, x, y + 6, z, 0, 0, 0, 0.4, 80, 16, WHITE, 1.6, 1, 0, 0, 0.5, 1.5);
      P(T_RING, M_BILL, x, y + 6, z, 0, 0, 0, 0.45, 8, 80, WHITE, 1.3, 1, 0, 0, 0, 0, 1, 0, 0.2);
      P(T_RING, M_BILL, x, y + 6, z, 0, 0, 0, 0.4, 6, 54, GLASS, 1, 1, 0, 0, 0, 0, 1, 0, 0.2, 0, 0.08);
      P(T_SHELL, M_BILL, x, y + 6, z, 0, 0, 0, 0.35, 20, 50, WHITE, 0.5, 1, 0, 0, 0, 0, 1, 0, 0.2);
      for (let i = 0; i < cnt(16); i++) {
        const a = rnd() * TAU, el = rr(-0.3, 1), sp = rr(30, 70);
        P(T_GLINT, M_BILL, x, y + 6, z, Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp, Math.sin(a) * Math.cos(el) * sp, rr(0.4, 0.7), rr(6, 12), 1, WHITE, 1.4, 1, 1.8, 0, rnd() * TAU, 3);
      }
      flashLight(x, y + 6, z, WHITE, 10, 0.35);
    }
  }
  /** Steel on kaiju: an orange spray, steel chips and a hard burst, bigger than a heavy. */
  function fxSteel(x, y, z, dx, dz, w) {
    P(T_BURST, M_BILL, x, y, z, 0, 0, 0, 0.18, 12, 34 + 26 * w, SPARK, 1.4, 1, 0, 0, rnd() * TAU);
    sparks(x, y, z, dx, 0.5, dz, cnt(16 + 18 * w), 40, 120, 0.9, SPARK, 1.2, 0.5, 60);
    sparks(x, y, z, 0, 1, 0, cnt(8), 20, 60, 1.2, WHITE, 0.9, 0.5, 50, 1.3);
    for (let j = 0; j < cnt(6 + 8 * w); j++) {
      const sz = rr(1.2, 2.8);
      P(T_CHIP, M_BILL, x, y, z, dx * rr(10, 50) + rr(-20, 20), rr(10, 50), dz * rr(10, 50) + rr(-20, 20), rr(1.2, 1.8), sz, sz, STEEL, 1, 0, 0.4, 65, rnd() * TAU, rr(-12, 12), rr(0.6, 1.5), 0, 0.7);
    }
  }
  function fxWeaponHit(e, blocked) {
    const A = fighter(e.who), V = fighter(e.target);
    if (A && V) dir2(A.pos.x, A.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
    if (blocked) { _dx = -_dx; _dz = -_dz; } // off the guard, back at the swinger
    fxSteel(e.x, e.y, e.z, _dx, _dz, blocked ? 0.6 : 1);
    if (!blocked) flashLight(e.x, e.y, e.z, SPARK, 9, 0.3);
  }

  // ---- lifecycle ----
  const on = (name, fn) => offs.push(W.bus.on(name, fn));
  function setPal(id, f) {
    const sig = SIG[f.key] || SIG.godzilla, cfg = f.cfg || {};
    pal[id].main.setHex(cfg.beam && cfg.beam.color !== undefined ? cfg.beam.color : sig[0]);
    pal[id].alt.setHex(sig[1]);
    pal[id].hot.copy(pal[id].main).lerp(WHITE, 0.6);
    // the body glow: the same hue at full saturation (a pale signature like Tridon's 0xffee66 would bleach the model)
    pal[id].main.getHSL(_hsl); pal[id].glow.setHSL(_hsl.h, 1, 0.5);
  }
  function resetState() {
    for (const id of ['player', 'rival']) {
      const s = st[id];
      s.auraAcc = 0; s.full = false; s.exhausted = false; s.steamAcc = 0; s.blockK = 0; s.stunT = 0; s.trail.on = false; s.tele.on = false;
    }
    for (const t of teles) t.on = false;
    for (const e of ems) e.on = false;
    for (const q of later) q.t = -1;
    fin.on = false; lock = false; lockAcc = 0; lastSlamT = -9; dip = 0; setLookFxDip(0);
    sigFx.player.def = null; sigFx.rival.def = null;
    for (const id of ['player', 'rival']) { st[id].glow = 0; if (W[id]) setKaijuGlow(W[id].root, 0, 0); }
    if (light.l && light.l._seq === light.seq) { light.l.intensity = 0; light.l.distance = 60; light.l.color.setHex(0xffaa33); }
    light.l = null;
  }
  function frame(dt) {
    L.n = 0;
    T += dt;
    const a = W.player, b = W.rival;
    if (a && b) {
      if (dt > 0) {
        tickEmitters(dt); tickLater();
      }
      tickFighter(a, st.player, dt); tickFighter(b, st.rival, dt);
      tickLock(dt); tickTeles(dt); tickFinisher(dt);
      if (dt > 0) { tickSig('player', dt); tickSig('rival', dt); }
    }
    tickLight(dt);
    if (dip > 0) { if (!fin.on || fin.hit) dip = Math.max(0, dip - dt * 0.3); setLookFxDip(dip); }
    S.mat.uniforms.uT.value = T;
    _flush(B, false);
    B.mesh.visible = T < B.until;
    L.g.instanceCount = L.n;
    L.mesh.visible = L.n > 0;
    if (L.n > 0) { L.lo = 0; L.hi = L.n - 1; _flush(L, false); } else { L.lo = 1e9; L.hi = -1; }
  }

  return {
    start() {
      S = _sys(); B = S.burst; L = S.live;
      T = 0; spawned = 0;
      B.arr.fill(0); B.cur = 0; B.dcur = 0; B.lcur = 0; B.until = 0; B.lo = 1e9; B.hi = -1; _flush(B, true);
      L.n = 0; L.g.instanceCount = 0;
      S.mat.uniforms.uT.value = 0;
      B.mesh.visible = false; L.mesh.visible = false;
      if (ctx.scene) { ctx.scene.add(B.mesh); ctx.scene.add(L.mesh); }
      resetState();
      setPal('player', W.player); setPal('rival', W.rival);

      on(EV.MATCH_START, () => { if (W.player && W.rival) { setPal('player', W.player); setPal('rival', W.rival); } }); // a title defense swaps the rival
      on(EV.STRIKE_START, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        const te = st[f.id].tele;
        te.on = true; te.t = 0; te.dur = Math.max(0.12, e.windup || 0.3);
        te.heavy = e.kind !== 'light';
        te.both = e.kind === 'splash' || (e.kind === 'light' && e.combo === 3); // strike_3 is the double hammer
        te.hand = e.kind === 'light' && e.combo === 1 ? 'handL' : 'handR';       // the jab is the lead hand
      });
      on(EV.STRIKE_LANDED, (e) => {
        const f = fighter(e.who);
        if (f) st[f.id].tele.on = false;
        if (sigFx[e.who] && sigFx[e.who].def) elemJolt(e.who, e.x, e.y, e.z); // a blow inside a signature (the spike, the squeeze)
        if (e.kind === 'splash' || e.kind === 'stomp') { fxSlam(e.x, e.z, 0.7 + 0.5 * e.impact, colOf(e.who), e.kind === 'splash' ? 1 : 0); return; }
        fxStrike(e, e.kind === 'weapon' ? 1.3 : 1);
        if (e.kind === 'weapon') fxWeaponHit(e, false);
      });
      on(EV.STRIKE_BLOCKED, (e) => { fxBlock(e); if (e.kind === 'weapon') fxWeaponHit(e, true); });
      on(EV.SPOT_HIT, fxSpot);
      on(EV.WEAPON_PICKUP, (e) => {
        P(T_GLINT, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.3, 26, 6, WHITE, 1.3, 1, 0, 0, 0.4, 2);
        P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.3, 4, 26, colOf(e.who), 0.9, 1, 0, 0, 0, 0, 1, 0, 0.2);
        sparks(e.x, e.y, e.z, 0, 1, 0, cnt(8), 20, 50, 1.2, SPARK, 0.9, 0.35, 60, 1.3);
      });
      on(EV.WEAPON_BREAK, (e) => {
        fxSteel(e.x, e.y, e.z, 0, 0, 1.2);
        P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.3, 6, 44, WHITE, 1, 1, 0, 0, 0, 0, 1, 0, 0.2);
        flashLight(e.x, e.y, e.z, SPARK, 8, 0.3);
      });
      on(EV.STRIKE_REVERSED, fxReversal);
      on(EV.STRIKE_WHIFFED, (e) => { const f = fighter(e.who); if (f) st[f.id].tele.on = false; });
      on(EV.POWER_TELEGRAPH, (e) => {
        let t = teles[0];
        for (let i = 0; i < teles.length; i++) if (!teles[i].on) { t = teles[i]; break; }
        t.on = true; t.t = 0; t.dur = Math.max(0.15, e.dur); t.r = e.radius; t.x = e.x; t.z = e.z; t.who = e.who; t.target = e.target;
      });
      on(EV.POWER_FIRED, (e) => {
        // Player powers are already rendered by the city combat path.
        if (e.who !== 'rival' || e.power === 'stomp') return;
        const f = fighter(e.who);
        if (!f || !ctx.world.spawnKaijuPower) return;
        const radial = e.power === 'roar' || e.power === 'ult';
        // (roar / ult / charge: from its feet, on whatever it stands on; the beam: from its mouth)
        const pos = new THREE.Vector3(e.x, e.power === 'beam' ? e.y : f.pos.y, e.z);
        const direction = radial ? undefined : new THREE.Vector3(e.dirX, 0, e.dirZ);
        if (!ctx.world.spawnKaijuPower(f.cfg, e.power, pos, { extent: radial ? e.radius : e.range, direction })) return;
        // the beam's far end: where a building stopped it, or where it ran out
        if (e.power === 'beam') ctx.world.spawnKaijuPower(f.cfg, 'impact', pos.set(e.x + e.dirX * e.range, Math.max(1, e.y * 0.5), e.z + e.dirZ * e.range), { extent: 16 });
      });
      on(EV.POWER_HIT, fxPower);
      on(EV.STAGGER, fxStagger);
      on(EV.STUN, fxStunStart);
      on(EV.BLOCK_START, (e) => { const f = fighter(e.who); if (f) st[f.id].blockK = 0.6; });
      on(EV.BLOCK_BROKEN, fxGuardBreak);
      for (const n of [EV.PIN_START, EV.GRAB_START, EV.PICKUP, EV.FINISHER_START]) on(n, settleKaijuPowers); // (rock, ice and crystal out of the picture)
      on(EV.GRAB_START, (e) => {
        lock = true;
        P(T_GLINT, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.25, 30, 8, WHITE, 1.3, 1, 0, 0, 0.4, 2);
        P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.28, 5, 34, colOf(e.who), 0.9, 1, 0, 0, 0, 0, 1, 0, 0.2);
        sparks(e.x, e.y, e.z, 0, 1, 0, cnt(12), 30, 80, 1.3, SPARK, 1, 0.4, 70);
      });
      on(EV.PICKUP, () => { lock = true; });
      on(EV.GRAB_REVERSED, (e) => {
        lock = true;
        const a = fighter(e.who), b = fighter(e.target);
        if (!a || !b) return;
        chest(a, _a); chest(b, _b);
        const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2, z = (_a.z + _b.z) / 2;
        P(T_RING, M_BILL, x, y, z, 0, 0, 0, 0.4, 6, 56, GOLD, 1.6, 1, 0, 0, 0, 0, 1, 0, 0.15);
        P(T_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.36, 54, 12, GOLD, 1.7, 1, 0, 0, 0.6, -1.4, 1, 0, 0.25);
        sparks(x, y, z, 0, 1, 0, cnt(14), 40, 100, 1.4, GOLD, 1.2, 0.45, 50, 1.7);
      });
      on(EV.GRAB_ESCAPED, (e) => {
        lock = false;
        const a = fighter(e.who);
        if (!a) return;
        chest(a, _a);
        P(T_RING, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.3, 8, 46, colOf(e.who), 1, 1, 0, 0, 0, 0, 1, 0, 0.2);
        sparks(_a.x, _a.y, _a.z, 0, 0.6, 0, cnt(10), 40, 90, 1.3, colOf(e.who), 1, 0.4, 50);
      });
      on(EV.LIFT_START, (e) => {
        lock = false;
        const a = fighter(e.who);
        if (!a) return;
        gring(a.pos.x, a.pos.z, 6, 30, 0.4, colOf(e.who), 0.9);
        dustRing(a.pos.x, a.pos.z, cnt(8), 10, 14, 26, 4, 10, 1, DUST, 0.45);
      });
      on(EV.SWING_SPIN, (e) => {
        const a = fighter(e.who);
        if (!a) return;
        gring(a.pos.x, a.pos.z, 10, 36 + 6 * e.turns, 0.4, colOf(e.who), 0.6 + 0.12 * e.turns, T_RIPPLE, 0, 3);
        dustRing(a.pos.x, a.pos.z, cnt(6 + 2 * e.turns), 14, 20, 40, 4, 11, 0.9, DUST, 0.4);
      });
      on(EV.THROW_LAUNCH, (e) => { lock = false; fxLaunch(e); });
      on(EV.THROW_LAND, (e) => {
        const V = fighter(e.target);
        if (V) st[V.id].trail.on = false;
        const sf = sigFx[e.who], hd = W.grapple && W.grapple.hold;
        if (sf && sf.def && !(hd && hd.phase === 'sig' && hd.who === e.who)) {
          // the signature is down: its element on top of the slam
          if (e.surface !== 'water') elemImpact(e.who, e.x, e.z, Math.min(1.25, 0.45 + (e.impact || 0.5) * 0.8));
          sf.def = null;
        }
        if (e.surface === 'building' || e.surface === 'ropes') return; // building:impact / rope:rebound draw those
        const w = Math.min(1.25, 0.45 + (e.impact || 0.5) * 0.8);
        if (e.surface === 'water') { lastSlamT = T; lastSlamX = e.x; lastSlamZ = e.z; waterBurst(e.x, e.z, w); }
        else fxSlam(e.x, e.z, w, colOf(e.who));
      });
      on(EV.BUILDING_IMPACT, fxBuilding);
      on(EV.ROPE_REBOUND, fxRope);
      on(EV.ROPE_SNAP, fxRopeSnap);
      on(EV.POST_IMPACT, (e) => {
        const A = W.arena && W.arena.info, V = fighter(e.who);
        if (!A) return;
        const w = Math.min(1.2, (e.impact || 0.5) + (e.toppled ? 0.4 : 0)), y = A.postH * 0.6;
        if (V) dir2(V.pos.x, V.pos.z, e.x, e.z); else { _dx = 0; _dz = 1; }
        // steel on kaiju: a hard white-orange burst, the floodlight head throwing sparks
        P(T_BURST, M_BILL, e.x, y, e.z, 0, 0, 0, 0.18, 12, 30 + 26 * w, SPARK, 1.4, 1, 0, 0, rnd() * TAU);
        P(T_RING, M_PLANE, e.x, y, e.z, _dx, 0.1, _dz, 0.3, 6, 30 + 26 * w, WHITE, 1, 1, 0, 0, 0, 0, 1, 0, 0.2);
        sparks(e.x, y, e.z, _dx, 0.6, _dz, cnt(14 + 16 * w), 40, 110, 0.9, SPARK, 1.1, 0.5, 60);
        sparks(e.x, A.postH + 2, e.z, 0, 1, 0, cnt(10), 20, 60, 1.2, WHITE, 0.9, 0.6, 50, 1.3);
        for (let j = 0; j < cnt(6 + 10 * w); j++) {
          const sz = rr(1.2, 2.8);
          P(T_CHIP, M_BILL, e.x, rr(4, A.postH), e.z, _dx * rr(10, 50) + rr(-20, 20), rr(10, 50), _dz * rr(10, 50) + rr(-20, 20), rr(1.2, 1.8), sz, sz, STEEL, 1, 0, 0.4, 65, rnd() * TAU, rr(-12, 12), rr(0.6, 1.5), 0, 0.7);
        }
        if (e.toppled) { dustRing(e.x, e.z, cnt(12), 4, 16, 34, 5, 13, 1.3, DUST, 0.55); flashLight(e.x, y, e.z, SPARK, 8, 0.3); }
      });
      on(EV.GRAB_MOVE, (e) => {
        // the holder commits: a quick tightening ring so the move out of the lock-up has a beat to read
        const a = fighter(e.who);
        if (!a) return;
        if (e.type === 'signature') sigStart(e);
        chest(a, _a);
        P(T_RING, M_BILL, _a.x, _a.y + 4, _a.z, 0, 0, 0, Math.max(0.15, Math.min(0.5, e.dur || 0.3)), 34, 6, colOf(e.who), 0.9, 1, 0, 0, 0, 0, 1, 0.3, 0.6);
      });
      on(EV.WATER_IMPACT, (e) => {
        if (T - lastSlamT < 0.15 && Math.hypot(e.x - lastSlamX, e.z - lastSlamZ) < 16) return;
        lastSlamT = T; lastSlamX = e.x; lastSlamZ = e.z;
        waterBurst(e.x, e.z, Math.min(1.3, 0.3 + 0.33 * e.size));
      });
      on(EV.KNOCKDOWN, (e) => {
        if (e.cause === 'finisher') return;
        fxSlam(e.x, e.z, Math.min(1.1, 0.35 + (e.impact || 0.4) * 0.7), colOf(e.by === 'player' || e.by === 'rival' ? e.by : e.who));
      });
      on(EV.GETUP, (e) => { dustRing(e.x, e.z, cnt(6), 8, 10, 20, 4, 9, 0.9, DUST, 0.4); });
      on(EV.PIN_COUNT, fxPinCount);
      on(EV.PIN_KICKOUT, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        chest(f, _a);
        P(T_BURST, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.22, 14, e.near ? 70 : 44, colOf(e.who), 1.2, 1, 0, 0, rnd() * TAU);
        P(T_RING, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.35, 8, e.near ? 80 : 50, e.near ? GOLD : colOf(e.who), 1.1, 1, 0, 0, 0, 0, 1, 0, 0.2);
        if (e.finisher) { igniteAura(f); flashLight(_a.x, _a.y, _a.z, GOLD, 10, 0.5); } // (drama) out of a finisher's cover
      });
      // (drama) the player's reversal window: a gold glint where the blow (or the grab) is coming from, closing in
      on(EV.REVERSAL_CUE, (e) => {
        if (e.who !== 'player') return;
        const a = fighter(e.target);
        if (!a) return;
        if (e.kind === 'grab') chest(a, _a); else anchor(a, 'handR', _a);
        const d = Math.max(0.12, e.opens + e.dur);
        P(T_GLINT, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, d, 40, 10, GOLD, 1.6, 1, 0, 0, 0.4, 3);
        P(T_RING, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, d, 42, 8, GOLD, 1.2, 1, 0, 0, 0, 0, 1, 0, 0.3);
      });
      // (drama) firing up: a gold blaze from the mat up, then the body glows gold (tickFighter) while it lasts
      on(EV.COMEBACK_START, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        igniteAura(f);
        gring(f.pos.x, f.pos.z, 8, 70, 0.7, GOLD, 1.4);
        column(f.pos.x, 0.3, f.pos.z, 90, 18, 34, 0.8, GOLD, 0.6, 1, 6, 1);
      });
      on(EV.COMEBACK_NOSELL, (e) => {
        P(T_RING, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.25, 6, 30, GOLD, 1.1, 1, 0, 0, 0, 0, 1, 0, 0.2);
        sparks(e.x, e.y, e.z, 0, 0.8, 0, cnt(8), 30, 70, 1.2, GOLD, 1, 0.35, 50, 1.4);
      });
      on(EV.MOMENTUM_SPENT, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        st[f.id].full = false;
        gring(f.pos.x, f.pos.z, 40, 6, 0.35, colOf(e.who), 1);
      });
      on(EV.STAMINA_EMPTY, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        st[f.id].exhausted = true;
        headPos(f, _a);
        for (let i = 0; i < cnt(8); i++) P(T_PUFF, M_BILL, _a.x + rr(-4, 4), _a.y, _a.z + rr(-4, 4), rr(-6, 6), rr(8, 18), rr(-6, 6), 1.3, 4, 12, STEAM, 0.45, 0, 1, -2, rnd() * TAU, 0, 1, 0.1, 0.2, 1);
      });
      on(EV.STAMINA_RECOVERED, (e) => { const f = fighter(e.who); if (f) st[f.id].exhausted = false; });
      on(EV.TAUNT_COMPLETE, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        gring(f.pos.x, f.pos.z, 6, 44, 0.5, colOf(e.who), 1);
        for (let i = 0; i < cnt(14); i++) {
          const a = rnd() * TAU, r = rr(6, 14);
          P(T_STREAK, M_VEL, f.pos.x + Math.cos(a) * r, rr(2, 10), f.pos.z + Math.sin(a) * r, 0, rr(40, 80), 0, rr(0.35, 0.6), 1.1, 0.4, colOf(e.who), 1.2, 1, 1, 0, 0, 0, 8);
        }
      });
      on(EV.FINISHER_START, fxFinStart);
      on(EV.FINISHER_BEAT, fxFinBeat);
      on(EV.FINISHER_IMPACT, fxFinImpact);
      on(EV.FINISHER_END, () => { fin.on = false; });
      on(EV.KO, fxKo);
      on(EV.ENTRANCE_BEAT, fxEntrance);
      on(EV.BELL, (e) => {
        const A = W.arena && W.arena.info;
        if (!A || e.kind !== 'start') return;
        for (const p of A.posts) P(T_GLINT, M_BILL, p.x, A.postH + 3, p.z, 0, 0, 0, 0.45, 34, 8, WHITE, 1.3, 1, 0, 0, 0.3, 2);
      });
      on(EV.MATCH_OVER, (e) => {
        if (e.winner === 'player') fxWin('player');
        else if (e.winner === 'rival') pyro(colOf('rival'), 0.4, 1.4);
      });
    },
    update(dt, dtReal) { if (B) frame(dt); },
    // The simulation is stopped: only the result screen keeps the show running (confetti over the champion)
    updateIdle(dtReal) { if (B) frame(W.match && W.match.state && W.match.state.phase === 'over' ? dtReal : 0); },
    dispose() {
      for (const off of offs) off();
      offs.length = 0;
      resetState();
      if (B) {
        // every pooled sprite back (decals included) and both meshes out of the scene
        B.arr.fill(0); B.until = 0; B.cur = 0; B.dcur = 0; B.lcur = 0; _flush(B, true);
        L.n = 0; L.g.instanceCount = 0;
        B.mesh.visible = false; L.mesh.visible = false;
        if (B.mesh.parent) B.mesh.parent.remove(B.mesh);
        if (L.mesh.parent) L.mesh.parent.remove(L.mesh);
      }
      B = null; L = null; S = null;
    },
    /** QA: { spawned, cap, liveNow, clock }. */
    get stats() { return { spawned, cap: CAP, decals: DECALS, long: LONG, liveNow: L ? L.n : 0, clock: T, pm: PM }; },
  };
}
