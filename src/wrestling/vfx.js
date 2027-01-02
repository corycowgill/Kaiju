// Wrestling VFX: the impact language (hit stars, guard, parry, dizzy stars), slams (the canvas ripples, dust, dirt and
// splinters, ground cracks, water), throws (streaks drawn out behind head, hands and feet; drag dust, building punch-through,
// rope snap), state and meter effects (momentum blaze, exhaustion steam, grapple grind, telegraphs), the signatures and
// finishers in their kaiju's own element, and the ceremony (entrance bursts, post pyro, confetti, cameras in the crowd).
// OWNER: VFX engineer. Driven by bus events plus read-only fighter state; the
// combat core never calls in here.
//
// A blow is told in beats, as every power is (powerVfx.js): a glint and a hit star with hard points for a frame or two, at the
// place itself; spikes, streaking sparks and what the blow knocks off the body; then dust, and what stays, cooling. Light is
// shaded by its heat (fxBatch.js: FX_RAMP): deep at its edge, its own colour through its body, white in its heart.
//
// How it draws: EVERYTHING here is one instanced-sprite program on two meshes.
//  - burst: a ring buffer of sprites whose whole life (ballistics with drag,
//    size and alpha curves, erosion) is evaluated in the vertex shader
//    from attributes written once at spawn. No per-frame CPU work per particle;
//    the buffer is uploaded only on frames that spawn, and only the dirty range.
//    The first DECALS slots are a separate ring for long-lived ground cracks so
//    bursts never overwrite them.
//  - live: a small batch rewritten every frame for things that follow a bone
//    or a meter (stun stars, telegraph glints, guard, aura ring, reticles).
// What a sprite is (its LOOK, see below): a tile of one procedural atlas (solid pieces are cut out by a distance field, so their
// edges stay hard at any size), a flipbook of the powers' own sheets (fxBatch.js), or drawn by the shader itself where it must
// be sharp or never the same twice: the hit star, sparks, glints, streams of light, fronts and ripples along the ground.
// Blending is premultiplied, so light, dust, debris and decals share the draw: 2 draw calls,
// 1 program, 2 textures for the whole mode, nothing allocated at spawn.
// Orientation modes: billboard, stretched along velocity (sparks, drops), flat on the ground (rings, cracks), beam between two
// points (streams, lightning), plane facing a normal (crescents).
// The 'wrestlingFx' vfx builder stages the material so the START prewarm links
// it. The only real light is one pooled light (acquirePooledLight) on the
// biggest hits; dust and stones take the light of every effect's lamp. Tiers scale counts and drop decorative layers; every
// read that matters to play (telegraphs, guard / parry, stun) exists on every tier.
import * as THREE from 'three';
import { EV } from './events.js';
import { registerBuilder, acquirePooledLight, flipTexture } from '../vfx.js';
import { FX_NOISE, FX_RAMP, fxEye, fxShared, sheetLayer } from '../fxBatch.js';
import { fireAtomicBreath } from '../atomicBlast.js';
import { isMobile, Q_HIGH, Q_LOW } from '../quality.js';
import { lookData, setKaijuGlow, setLookFxDip } from '../look.js';
import { settleKaijuPowers, spawnPowerAccent } from '../kaijuPowers.js';
import { SIGNATURES } from './signatures.js';
import { bodyFalls } from '../groundFall.js';

const FULL = !isMobile && !Q_LOW;                 // desktop MED / HIGH: every layer
const PM = !isMobile ? (Q_HIGH ? 1 : Q_LOW ? 0.35 : 0.6) : (Q_LOW ? 0.2 : 0.35); // particle count multiplier
const CAP = !isMobile ? (Q_HIGH ? 2304 : 1408) : (Q_LOW ? 480 : 768);            // burst ring (incl. decals + long)
const DECALS = !isMobile ? 16 : 8;                // persistent ground cracks
const LONG = !isMobile ? (Q_HIGH ? 512 : 384) : (Q_LOW ? 96 : 160); // ceremony confetti: its own ring, so pyro churn never eats it
const LIVE_CAP = isMobile ? 128 : 192;
const STRIDE = 28;
const MAX_ANG = isMobile ? 0.75 : 1.3;            // sprite size cap as a fraction of view distance (overdraw)
const CRACK_LIFE = 40;                            // s a ground crack stays (fades over the last fifth)

// atlas tiles
const T_GLOW = 0, T_ROCK = 1, T_ROCK2 = 2, T_PLANK = 3, T_PUFF = 4, T_SHARD = 5, T_SCALE = 6, T_GUARD = 7,
  T_LEAF = 8, T_ARC = 9, T_SLIP = 10, T_CURL = 11, T_RETICLE = 12, T_BOLT = 13, T_STAR = 14, T_DROP = 15, T_CRACK = 16;
// looks: how the shader draws it
const L_SOFT = 0, L_LIGHT = 1, L_CUT = 2, L_CUTLIGHT = 3, L_ENERGY = 4, L_MATTER = 5, L_FIRE = 6, L_STREAM = 7, L_FRONT = 8,
  L_RIPPLE = 9, L_HIT = 10, L_SPARK = 11, L_GLINT = 12;
// a sprite's kind: its look and its tile (or its sheet) in one number
const kind = (look, tile = 0) => look * 32 + tile;
const K_GLOW = kind(L_LIGHT, T_GLOW), K_ARC = kind(L_LIGHT, T_ARC), K_BOLT = kind(L_LIGHT, T_BOLT), K_RETICLE = kind(L_LIGHT, T_RETICLE), K_GUARD = kind(L_LIGHT, T_GUARD),
  K_ROCK = kind(L_CUT, T_ROCK), K_ROCK2 = kind(L_CUT, T_ROCK2), K_PLANK = kind(L_CUT, T_PLANK), K_SHARD = kind(L_CUT, T_SHARD), K_SCALE = kind(L_CUT, T_SCALE),
  K_LEAF = kind(L_CUT, T_LEAF), K_SLIP = kind(L_CUT, T_SLIP), K_CURL = kind(L_CUT, T_CURL), K_DROP = kind(L_CUT, T_DROP), K_CRACK = kind(L_CUT, T_CRACK),
  KL_SHARD = kind(L_CUTLIGHT, T_SHARD), KL_STAR = kind(L_CUTLIGHT, T_STAR), KL_DROP = kind(L_CUTLIGHT, T_DROP), KL_CRACK = kind(L_CUTLIGHT, T_CRACK),
  K_STREAM = kind(L_STREAM), K_FRONT = kind(L_FRONT), K_RIPPLE = kind(L_RIPPLE), K_HIT = kind(L_HIT), K_SPARK = kind(L_SPARK), K_GLINT = kind(L_GLINT);
// the powers' flipbook sheets (vfx.js loads them, fxBatch.js holds them in one array texture)
const SHEETS = ['energy_burst_8x8', 'energy_wisp_8x8', 'fire_loop_8x8', 'dust_burst_8x8', 'smoke_plume_8x8', 'water_splash_8x8'];
const E_BURST = kind(L_ENERGY, 0), E_WISP = kind(L_ENERGY, 1), E_FLARE = kind(L_ENERGY, 2), M_DUST = kind(L_MATTER, 3), M_SMOKE = kind(L_MATTER, 4), M_SPLASH = kind(L_MATTER, 5), F_FIRE = kind(L_FIRE, 2);
// what a sheet that is not there (?vfx=legacy, a failed download) is drawn as instead
const STAND_IN = [K_HIT, K_GLOW, K_GLOW, kind(L_SOFT, T_PUFF), kind(L_SOFT, T_PUFF), kind(L_SOFT, T_PUFF)];
// orientation modes
const M_BILL = 0, M_VEL = 1, M_FLAT = 2, M_BEAM = 3, M_PLANE = 4;

// ---- Atlas (painted once, lazily; no DOM) ----------------------------------
// 1024 x 512: sixteen tiles of 128 on the left, the ground crack (512) on the right. R: a soft mask, or for what is cut out the
// distance to its edge (0.5 = the edge, more inside). G: how light a facet is / the hot core. B: the order it breaks up in.

function _atlas() {
  const W = 1024, N = 512, TS = 128, data = new Uint8Array(W * N * 4);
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
  const cut = (d) => 0.5 + d * 2; // (a distance, inside positive, as the shader reads it)
  const out = [0, 0, 1];
  const paint = (tile, fn) => {
    const ox = (tile % 4) * TS, oy = Math.floor(tile / 4) * TS;
    for (let py = 0; py < TS; py++) for (let px = 0; px < TS; px++) {
      const u = (px + 0.5) / TS * 2 - 1, v = (py + 0.5) / TS * 2 - 1;
      out[0] = 0; out[1] = 0; out[2] = 1;
      fn(u, v, Math.hypot(u, v), Math.atan2(v, u));
      // every tile fades out before its border so mips never bleed into a neighbour
      const edge = 1 - ss(0.88, 0.98, Math.max(Math.abs(u), Math.abs(v)));
      const i = ((oy + py) * W + ox + px) * 4;
      data[i] = Math.min(255, Math.max(0, out[0] * edge) * 255);
      data[i + 1] = Math.min(255, Math.max(0, out[1]) * 255);
      data[i + 2] = Math.min(255, Math.max(0, out[2]) * 255);
      data[i + 3] = 255;
    }
  };
  // 0 soft glow
  paint(T_GLOW, (u, v, r) => { out[0] = gs(r, 0.47) * (1 - ss(0.8, 1, r)); out[1] = gs(r, 0.18); });
  // 1, 2: two broken stones: a crooked outline and the flat faces inside it, each with its own light, a dark line where two meet
  const stone = (tile, n, F) => {
    const P = [];
    for (let i = 0; i < n; i++) { const a = (i + (rand() - 0.5) * 0.7) / n * Math.PI * 2; P.push([Math.cos(a), Math.sin(a), 0.5 + rand() * 0.32]); }
    paint(tile, (u, v) => {
      let d = 1;
      for (const p of P) d = Math.min(d, p[2] - u * p[0] - v * p[1]);
      let a = -9, b = -9, g = 0;
      for (const f of F) { const k = u * f[0] + v * f[1] + f[2]; if (k > a) { b = a; a = k; g = f[3]; } else if (k > b) b = k; }
      out[0] = cut(d); out[1] = (g + (vn(u * 9 + 40, v * 9 + 3) - 0.5) * 0.22) * (0.55 + 0.45 * ss(0.0, 0.07, a - b));
    });
  };
  stone(T_ROCK, 7, [[0.3, 1, 0.0, 0.95], [-1, 0.2, -0.12, 0.62], [0.9, -0.5, -0.1, 0.42], [-0.4, -1, -0.16, 0.24]]);
  stone(T_ROCK2, 6, [[-0.5, 0.9, 0.05, 0.88], [1, 0.4, -0.05, 0.7], [0.1, -1, 0.0, 0.3]]);
  // 3 a splinter: long, broken off ragged at both ends, its grain along it (a board of the ring, a bar of steel, bark)
  paint(T_PLANK, (u, v) => {
    const top = 0.72 + 0.34 * (vn(u * 6 + 3, 2.5) - 0.5), bot = -0.7 - 0.3 * (vn(u * 7 + 20, 8.5) - 0.5), w = 0.42 - 0.1 * v;
    out[0] = cut(Math.min(w - Math.abs(u), top - v, v - bot) * 0.9);
    out[1] = 0.5 + 0.5 * (vn(u * 13 + 7, v * 1.5 + 4) - 0.35) + (u > 0.2 ? -0.24 : 0.12);
  });
  // 4 dust / smoke puff: lumpy blob, top-lit, with an erosion map (only where the sheets are missing)
  paint(T_PUFF, (u, v, r) => {
    const n = fbm(u * 2.4 + 5, v * 2.4 + 11), n2 = fbm(u * 3.6 + 21, v * 3.6 + 2);
    out[0] = 1 - ss(0.3, 0.9, r + (n - 0.5) * 0.55);
    out[1] = Math.min(1, Math.max(0, 0.45 + 0.4 * v + (n - 0.5) * 0.7));
    out[2] = Math.min(1, 0.2 + 0.8 * (n2 * 0.65 + (1 - r) * 0.5));
  });
  // 5 a shard of ice, glass or crystal: a long kite, one face light, one dark, one line of light where they meet
  paint(T_SHARD, (u, v) => {
    const t = v > -0.3 ? (v + 0.3) / 1.12 : (-0.3 - v) / 0.5, w = 0.34 * (1 - t), x = u - 0.05 * v;
    out[0] = cut(Math.min((w - Math.abs(x)) * 0.92, 0.84 - Math.abs(v)));
    out[1] = Math.max(x < -0.02 ? 0.92 - 0.3 * t : x < 0.12 - 0.1 * t ? 0.5 : 0.24, gs(x + 0.02, 0.022), 0.9 * gs(w - Math.abs(x), 0.03));
  });
  // 6 a scale off the hide: round above, a point below, ridges following its edge
  paint(T_SCALE, (u, v, r) => {
    const w = v > 0 ? Math.sqrt(Math.max(0, 1 - v * v / 0.6)) * 0.62 : 0.62 * (1 + v / 0.85);
    out[0] = cut((w - Math.abs(u)) * 0.8); out[1] = 0.45 + 0.35 * v + 0.22 * Math.sin((w - Math.abs(u)) * 30) - (u > 0 ? 0.18 : 0);
  });
  // 7 the guard: a pane of force, broken into flat pieces whose edges burn
  {
    const C0 = [];
    for (let i = 0; i < 15; i++) C0.push([rand() * 1.8 - 0.9, rand() * 1.8 - 0.9, rand()]);
    paint(T_GUARD, (u, v, r, a) => {
      let d1 = 9, d2 = 9, id = 0;
      for (const c of C0) { const d = Math.hypot(u - c[0], v - c[1]); if (d < d1) { d2 = d1; d1 = d; id = c[2]; } else if (d < d2) d2 = d; }
      const b = ((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5, rim = 0.76 / Math.cos(b * Math.PI / 4), m = 1 - ss(rim - 0.02, rim + 0.02, r), line = gs(d2 - d1, 0.022);
      out[0] = m * (0.12 + 0.26 * id * r + 0.5 * line * (0.25 + 0.75 * r) + 0.5 * gs(r - rim, 0.045));
      out[1] = m * (0.3 * line * r * r + 0.55 * gs(r - rim, 0.02)); out[2] = 0.15 + 0.8 * id;
    });
  }
  // 8 a leaf: two halves, veins
  paint(T_LEAF, (u, v) => {
    const w = 0.42 * Math.sin(Math.PI * Math.min(1, Math.max(0, (v + 0.85) / 1.7))) ** 0.8, x = u - 0.12 * Math.sin(v * 2.2);
    out[0] = cut((w - Math.abs(x)) * 0.9); out[1] = (x > 0 ? 0.85 : 0.5) - 0.3 * gs(((v * 4 + Math.abs(x) * 3) % 1 + 1) % 1 - 0.5, 0.12) - 0.3 * gs(x, 0.03);
  });
  // 9 a crescent torn off the swing: three strands, tapered to points, one side ragged
  paint(T_ARC, (u, v, r) => {
    const da = Math.atan2(u, v), taper = Math.max(0, 1 - (da / 1.35) * (da / 1.35)), n = vn(da * 5 + 9, r * 9 + 2), k = taper * taper;
    const t = gs(r - 0.78, 0.02 + 0.045 * taper) + 0.75 * gs(r - 0.66 - 0.04 * n, 0.012 + 0.03 * taper) + 0.5 * gs(r - 0.53 - 0.08 * n, 0.01 + 0.025 * taper);
    out[0] = (t * (0.55 + 0.6 * n) + 0.32 * ss(0.35, 0.78, r) * (1 - ss(0.78, 0.84, r)) * n) * k; out[1] = gs(r - 0.79, 0.022 * taper + 0.002) * k;
  });
  // 10 a slip of paper, folded once
  paint(T_SLIP, (u, v) => { out[0] = cut(Math.min(0.5 - Math.abs(u + 0.12 * v), 0.78 - Math.abs(v)) * 1.1); out[1] = v + 0.35 * u > 0.05 ? 0.95 : 0.6; });
  // 11 a paper streamer, curling
  paint(T_CURL, (u, v) => { const x = u - 0.42 * Math.sin(v * 7.5), s = Math.cos(v * 7.5); out[0] = cut(Math.min(0.17 - Math.abs(x) * 0.42, 0.84 - Math.abs(v))); out[1] = 0.6 + 0.38 * s; });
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
    const fx = x + (s - 0.42) * 0.9 + (vn(s * 23, 6.5) - 0.5) * 0.14, fork = s > 0.42 ? (1 - ss(0.42, 0.85, s)) : 0;
    out[0] = 0.72 * gs(u - x, 0.085) + 0.16 * gs(u - x, 0.3) + fork * (0.5 * gs(u - fx, 0.055) + 0.1 * gs(u - fx, 0.2));
    out[1] = gs(u - x, 0.05) + 0.35 * fork * gs(u - fx, 0.03);
  });
  // 14 five-point star (dizzy stars), its points bevelled
  paint(T_STAR, (u, v, r, a) => {
    const k1x = 0.809016994, k1y = -0.587785252;
    let px = Math.abs(u), py = v;
    let d = Math.max(k1x * px + k1y * py, 0); px -= 2 * d * k1x; py -= 2 * d * k1y;
    d = Math.max(-k1x * px + k1y * py, 0); px -= 2 * d * -k1x; py -= 2 * d * k1y;
    px = Math.abs(px); py -= 0.8;
    const bax = 0.45 * -k1y, bay = 0.45 * k1x - 1, h = Math.min(0.8, Math.max(0, (px * bax + py * bay) / (bax * bax + bay * bay)));
    const sd = Math.hypot(px - bax * h, py - bay * h) * Math.sign(py * bax - px * bay);
    const f = ((a - Math.PI / 2) / (Math.PI * 2) * 10 % 1 + 1) % 1, side = Math.floor(((a - Math.PI / 2) / (Math.PI * 2) * 10 % 10 + 10) % 10) % 2;
    out[0] = cut(-sd); out[1] = (side ? 0.95 : 0.55) * (1 - 0.35 * gs(f > 0.5 ? 1 - f : f, 0.05)) + 0.2 * (1 - r);
  });
  // 15 a drop, its head up (it flies that way), a point of light on it
  paint(T_DROP, (u, v) => {
    const s = (v + 0.86) / 1.62, w = s < 0 || s > 1 ? 0 : 0.36 * Math.pow(s, 1.1) * Math.sqrt(Math.max(0, 1 - Math.pow(s, 7)));
    out[0] = cut((w - Math.abs(u)) * 1.1 - (s < 0 || s > 1 ? 0.3 : 0)); out[1] = 0.36 + 0.75 * gs(Math.hypot(u + 0.1, v - 0.4), 0.13) + 0.3 * ss(0.1, 0.34, Math.abs(u));
  });
  // 16 ground crack: jagged fractures running out from the middle, branching, and two rings where the floor broke. Written segment
  // by segment into its own 512 (each only touches the texels near it)
  {
    const segs = [], M = 512, D = new Float32Array(M * M).fill(-1); // x0, y0, x1, y1, w0, w1
    const crack = (x, y, ang, len, w, steps, branch) => {
      for (let i = 0; i < steps; i++) {
        const a = ang + (rand() - 0.5) * 1.1, l = len / steps * (0.7 + rand() * 0.6);
        const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l, nw = w * (1 - (i + 1) / (steps + 0.4));
        if (Math.hypot(nx, ny) > 0.94) break;
        segs.push(x, y, nx, ny, w * (1 - i / (steps + 0.4)), nw);
        if (branch && rand() < 0.62) crack(nx, ny, a + (rand() < 0.5 ? 0.85 : -0.85) + (rand() - 0.5) * 0.4, len * (0.25 + rand() * 0.25), nw * 0.75, 3, false);
        x = nx; y = ny;
      }
    };
    for (let i = 0; i < 11; i++) crack(0, 0, i / 11 * Math.PI * 2 + rand() * 0.4, i % 3 ? 0.5 + rand() * 0.2 : 0.8 + rand() * 0.16, i % 3 ? 0.015 : 0.024, 8, true);
    for (const rr of [0.24, 0.5]) for (let i = 0; i < 17; i++) {
      if (rand() < 0.34) continue;
      const a0 = i / 17 * Math.PI * 2, a1 = a0 + Math.PI * 2 / 17, r0 = rr + (rand() - 0.5) * 0.09, r1 = rr + (rand() - 0.5) * 0.09;
      segs.push(Math.cos(a0) * r0, Math.sin(a0) * r0, Math.cos(a1) * r1, Math.sin(a1) * r1, 0.011, 0.006);
    }
    const reach = 0.1, px = (x) => (x + 1) / 2 * M;
    for (let i = 0; i < segs.length; i += 6) {
      const x0 = segs[i], y0 = segs[i + 1], bx = segs[i + 2] - x0, by = segs[i + 3] - y0, l2 = bx * bx + by * by || 1e-6, r = reach + segs[i + 4];
      const u0 = Math.max(0, Math.floor(px(Math.min(x0, segs[i + 2]) - r))), u1 = Math.min(M - 1, Math.ceil(px(Math.max(x0, segs[i + 2]) + r)));
      const v0 = Math.max(0, Math.floor(px(Math.min(y0, segs[i + 3]) - r))), v1 = Math.min(M - 1, Math.ceil(px(Math.max(y0, segs[i + 3]) + r)));
      for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
        const u = (x + 0.5) / M * 2 - 1 - x0, v = (y + 0.5) / M * 2 - 1 - y0, h = Math.min(1, Math.max(0, (u * bx + v * by) / l2));
        const d = segs[i + 4] + (segs[i + 5] - segs[i + 4]) * h - Math.hypot(u - bx * h, v - by * h), o = y * M + x;
        if (d > D[o]) D[o] = d;
      }
    }
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const u = (x + 0.5) / M * 2 - 1, v = (y + 0.5) / M * 2 - 1, r = Math.hypot(u, v), i = (y * W + 512 + x) * 4, n = vn(u * 5 + 30, v * 5 + 12);
      data[i] = Math.min(255, Math.max(0, 0.5 + D[y * M + x] * 5) * 255 * (1 - ss(0.93, 0.99, r)));
      data[i + 1] = 255 * Math.max(0, (1 - ss(0.12, 0.62, r + (n - 0.5) * 0.35)));  // (the floor bruised round the middle)
      data[i + 2] = 255 * Math.min(1, Math.max(0, 1.05 - r + (n - 0.5) * 0.3)); data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = FULL ? 4 : 1; tex.needsUpdate = true;
  return tex;
}

// ---- The sprite program ------------------------------------------------------

const _N = (n) => (n + 0.5).toFixed(1); // (a look is compared by the number below the next one)
const _VS = `
  uniform float uT; uniform float uMaxAng; uniform vec4 uBody[2];
  uniform vec4 uLampAt[${fxShared.lamps}]; uniform vec3 uLampCol[${fxShared.lamps}];
  attribute vec4 aP0;   // xyz spawn position, w spawn time
  attribute vec4 aVel;  // xyz velocity (beam: the full vector; plane: the normal), w life
  attribute vec4 aSz;   // size0, size1, aspect / stretch (negative: flutter), rotation
  attribute vec4 aPh;   // drag (beam: growth rate), gravity, spin, tile (a sheet: its layer) + hold
  attribute vec4 aCol;  // rgb, intensity
  attribute vec4 aFx;   // look, mode, fade-in, erosion
  attribute vec4 aMo;   // three numbers of the look's own, seed
  varying vec2 vUv; varying vec2 vQ; varying vec4 vCol; varying vec4 vK; varying vec4 vM; varying vec3 vLamp; varying vec4 vSide; varying vec3 vP; varying vec4 vBodyA; varying vec4 vBodyB;
  // How much a cloud of this size at c (view space) hangs between the lens and a fighter: neither is ever hidden by its own dust
  float veil(vec3 c, float size) {
    float v = 0.0;
    for (int i = 0; i < 2; i++) {
      if (uBody[i].w <= 0.0) continue;
      vec3 s = (viewMatrix * vec4(uBody[i].xyz, 1.0)).xyz; float d = length(s); if (d < uBody[i].w * 1.6) continue;
      s /= d; float along = dot(c, s);
      v = max(v, (1.0 - smoothstep(uBody[i].w * 0.6, uBody[i].w + size * 0.4, length(c - s * along))) * (1.0 - smoothstep(d - uBody[i].w, d + 2.0, along)) * step(0.0, along));
    }
    return v;
  }
  void main() {
    float age = uT - aP0.w;
    float k = age / max(aVel.w, 0.0001);
    if (age < 0.0 || k >= 1.0 || aCol.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float look = aFx.x, mode = aFx.y;
    float tile = floor(aPh.w + 0.001), hold = fract(aPh.w + 0.001);
    vec2 c = position.xy, uv = c + 0.5;
    vec3 p = aP0.xyz, v = aVel.xyz;
    // (a stream drawn piece by piece behind something that moves: this piece's far end is older by aMo.y seconds)
    if (look > ${_N(L_STREAM - 1)} && look < ${_N(L_STREAM)} && aMo.y > 0.0) k = clamp((age + aMo.y * (1.0 - uv.y)) / aVel.w, 0.0, 1.0);
    float size = mix(aSz.x, aSz.y, aSz.y >= aSz.x ? 1.0 - (1.0 - k) * (1.0 - k) : k);
    float asp = abs(aSz.z);
    float rot = aSz.w + aPh.z * age;
    vec2 off = vec2(0.0);
    vec4 mv; vec3 mid; float wy = 99.0, foot = 0.2; vSide = vec4(0.0, 0.0, 0.0, 99.0);
    if (mode < 2.5) {
      float dr = aPh.x;
      float td = dr > 0.001 ? (1.0 - exp(-dr * age)) / dr : age;
      if (aPh.y > 20.0 && look > ${_N(L_LIGHT)} && look < ${_N(L_CUT)}) {
        // a solid piece: it comes down, jumps once, and lies there (paper and leaves, that fall slowly, have the air under them: as stones they flew off over the stands)
        float tl = (v.y + sqrt(max(0.0, v.y * v.y + 2.0 * aPh.y * max(0.0, p.y - 0.3)))) / aPh.y, on = max(0.0, age - tl), vb = 0.24 * aPh.y * tl;
        float ag = min(age, tl); p.xz += v.xz * ((dr > 0.001 ? (1.0 - exp(-dr * ag)) / dr : ag) + 0.25 * (1.0 - exp(-4.0 * on)));
        p.y = age < tl ? p.y + v.y * age - 0.5 * aPh.y * age * age : 0.3 + max(0.0, vb * on - 0.5 * aPh.y * on * on);
        rot = aSz.w + aPh.z * (ag + 0.2 * (1.0 - exp(-4.0 * on)));
      } else {
        p += v * td; p.y -= 0.5 * aPh.y * age * age;
        if (aPh.y > 0.0) p.y = max(p.y, 0.25);
      }
      float cs = cos(rot), sn = sin(rot);
      if (mode < 0.5) {
        mv = viewMatrix * vec4(p, 1.0); mid = mv.xyz;
        size = min(size, (look > ${_N(L_LIGHT)} && look < ${_N(L_CUTLIGHT)} ? 0.11 : uMaxAng) * -mv.z); // (a stone or a shard never fills the picture as it flies past the lens)
        if (aSz.z < 0.0) asp *= cos(age * 9.0 + aSz.w * 7.0);
        vec2 o = vec2(c.x * asp, c.y) * size;
        off = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
        mv.xy += off; wy = p.y + dot(viewMatrix[1].xy, off); foot = clamp(size * 0.17, 0.3, 3.5);
      } else if (mode < 1.5) {
        vec3 vel = v * exp(-dr * age); vel.y -= aPh.y * age;
        mv = viewMatrix * vec4(p, 1.0); mid = mv.xyz;
        vec2 d = (viewMatrix * vec4(vel, 0.0)).xy;
        float l = length(d); d = l > 0.0001 ? d / l : vec2(0.0, 1.0);
        size = min(size, (look > ${_N(L_HIT)} ? 0.026 : uMaxAng) * -mv.z);
        // (a spark is as long as it is fast, and hangs behind its own head)
        float len = size * asp; if (look > ${_N(L_HIT)}) len = max(size * 1.2, len * clamp(length(vel) * 0.014, 0.0, 1.35) * mix(0.35, 1.0, clamp(l / max(1.0, length(vel)), 0.0, 1.0)));
        off = d * ((c.y - (look > ${_N(L_HIT)} ? 0.45 : 0.0)) * len) + vec2(-d.y, d.x) * (c.x * size);
        mv.xy += off; wy = p.y + dot(viewMatrix[1].xy, off); foot = clamp(size * 0.3, 0.3, 3.5);
      } else {
        vec2 o = vec2(c.x * asp, c.y) * size;
        p.xz += vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
        mv = viewMatrix * vec4(p, 1.0); mid = mv.xyz;
      }
    } else if (mode < 3.5) {
      float grow = aPh.x > 0.0 ? min(1.0, k * aPh.x) : 1.0;
      // (what stands up out of the ground stays low where it would stand between the lens and a fighter, and close by the lens)
      if (look > ${_N(L_LIGHT)} && look < ${_N(L_CUTLIGHT)}) { vec3 at = (viewMatrix * vec4(p + v * 0.6, 1.0)).xyz; grow *= (1.0 - 0.62 * veil(at, 26.0)) * (0.35 + 0.65 * smoothstep(14.0, 52.0, -at.z)); }
      vec3 q = p + v * (uv.y * grow);
      if (look > ${_N(L_STREAM - 1)} && look < ${_N(L_STREAM)} && aMo.y > 0.0) size *= smoothstep(-0.04, 0.24, k); // (a streak is drawn to a point at what draws it)
      if (aMo.z > 1.5) size *= 1.0 + 0.9 * (1.0 - smoothstep(0.0, 0.22, uv.y)); // (a column stands on a spread foot)
      q += normalize(cross(v, cameraPosition - q)) * (c.x * size);
      mv = viewMatrix * vec4(q, 1.0); mid = mv.xyz;
      vSide.z = length(v) * grow; vSide.w = q.y;
    } else {
      float cs = cos(rot), sn = sin(rot);
      vec3 n = normalize(v);
      vec3 t = abs(n.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n));
      vec3 b = cross(n, t);
      vec2 o = vec2(c.x * asp, c.y) * size;
      o = vec2(o.x * cs - o.y * sn, o.x * sn + o.y * cs);
      mv = viewMatrix * vec4(p + t * o.x + b * o.y, 1.0); mid = mv.xyz;
    }
    float a = aCol.a * (aFx.z > 0.0 ? clamp(k / aFx.z, 0.0, 1.0) : 1.0) * (1.0 - smoothstep(hold, 1.0, k));
    bool matter = look < 0.5 || (look > ${_N(L_ENERGY)} && look < ${_N(L_FIRE)});
    // never a screen-filling sprite when the camera is inside it, and big clouds thin out well before the lens
    a *= matter ? smoothstep(4.0, 9.0 + size, -mv.z) : mode < 1.5 ? smoothstep(4.0, 10.0 + size * 0.7, -mv.z) : smoothstep(4.0, 12.0, -mv.z);
    // (matter and streams are thinned pixel by pixel, below: a sheet of water has its middle high over the two of them)
    if (matter) a *= 1.0; else if (look > ${_N(L_CUTLIGHT)} && look < ${_N(L_ENERGY)}) a *= 1.0 - 0.55 * veil(mid, size);
    else if (look > ${_N(L_ENERGY)} && look < ${_N(L_STREAM)} && aMo.z > 1.5) a *= smoothstep(10.0, 34.0, -mv.z);
    vLamp = vec3(0.0); vec2 side = vec2(0.0);
    if (matter || look < ${_N(L_CUT)} && look > 1.5) for (int i = 0; i < ${fxShared.lamps}; i++) {
      float R = uLampAt[i].w; if (R <= 0.0) continue;
      vec3 to = uLampAt[i].xyz - p; float d2 = dot(to, to), kk = max(0.0, 1.0 - d2 / (R * R));
      vec3 l = uLampCol[i] * (kk * kk / (d2 + 70.0)); vLamp += l; side += (viewMatrix * vec4(to, 0.0)).xy * inversesqrt(d2 + 16.0) * max(l.r, max(l.g, l.b));
    }
    vSide.xy = side / max(0.0001, max(vLamp.r, max(vLamp.g, vLamp.b)));
    vP = mv.xyz; vBodyA = vec4((viewMatrix * vec4(uBody[0].xyz, 1.0)).xyz, uBody[0].w); vBodyB = vec4((viewMatrix * vec4(uBody[1].xyz, 1.0)).xyz, uBody[1].w);
    vQ = uv; if (matter && aMo.z > 0.5) vQ.x = 1.0 - uv.x;
    vUv = tile > 15.5 ? vec2(0.5 + uv.x * 0.5, uv.y) : (vec2(mod(tile, 4.0), floor(tile * 0.25)) + uv) * vec2(0.125, 0.25);
    vCol = vec4(aCol.rgb, a);
    // (the pieces of one streak share one grain, or it came out as a row of bamboo)
    vK = vec4(look, k, aFx.w > 1.5 ? 1.0 : aFx.w * k * 1.05, look > ${_N(L_STREAM - 1)} && look < ${_N(L_STREAM)} && aMo.y > 0.0 ? 0.31 : aMo.w);
    vM = vec4(aMo.xyz, size);
    if (matter || look > 0.5 && look < ${_N(L_LIGHT)}) vM.w = wy / foot;
    if (look > ${_N(L_CUTLIGHT)} && look < ${_N(L_FIRE)}) vM = vec4(aMo.y < 0.0 ? mod(aMo.x - aMo.y * age, 63.0) : mix(aMo.x, aMo.y, k), tile, rot, wy / foot); // (frame, layer)
    gl_Position = projectionMatrix * mv;
    // (the star of a blow stands between two bodies: it is drawn over what is up to aMo.z nearer the lens, or half of it was inside them)
    if (aMo.z > 2.0 && look > 0.5 && !matter) { vec4 n = projectionMatrix * vec4(mv.xy, min(mv.z + aMo.z, -1.0), 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }
  }`;
const _FS = `
  uniform sampler2D uAtlas; uniform sampler2DArray uSheets; uniform float uT; uniform float uCell; uniform float uSplash; uniform vec4 uLook[${lookData.length / 4}];
  varying vec2 vUv; varying vec2 vQ; varying vec4 vCol; varying vec4 vK; varying vec4 vM; varying vec3 vLamp; varying vec4 vSide; varying vec3 vP; varying vec4 vBodyA; varying vec4 vBodyB;
  ${FX_NOISE}${FX_RAMP}
  // Whether this pixel hangs between the lens and a fighter: neither is ever hidden, whatever comes up round them
  // (two calls, not a loop over an array of varyings: Direct3D gives up on that and draws it unoptimised)
  float before(vec4 b) {
    float w = b.w, d = length(b.xyz); if (w <= 0.0 || d < w * 1.6) return 0.0;
    vec3 s = b.xyz / d; float along = dot(vP, s);
    return (1.0 - smoothstep(w * 0.75, w * 1.6, length(vP - s * along))) * step(0.0, along) * (1.0 - smoothstep(d - w, d + 2.0, along));
  }
  // The day (look.js) and the effects' own lamps on matter of colour m; q: this pixel off the card's middle, unturned
  vec3 day(vec3 m, vec2 q, float haze) {
    vec3 o = m;
    if (uLook[0].w > 0.5) { float lit = clamp(dot(q, (viewMatrix * vec4(uLook[0].xyz, 0.0)).xy) * 1.8 + 0.45, 0.0, 1.0); o = m * uLook[19].rgb * 1.5 + uLook[3].rgb * (0.04 + 0.16 * lit * lit) * mix(m, vec3(1.0), haze); }
    return o + m * vLamp * (0.30 + 1.25 * clamp(dot(q, vSide.xy) * 1.9 + 0.42, 0.0, 1.0));
  }
  vec4 cell(float f, float lod) { return textureLod(uSheets, vec3((vec2(mod(f, 8.0), floor(f / 8.0)) + vec2(vQ.x, 1.0 - vQ.y)) / 8.0, vM.y), lod); }
  void main() {
    float look = vK.x, k = vK.y, seed = vK.w * 61.7, A = vCol.a, I = -1.0, a = 0.0, solid = 0.74, torn = 0.42;
    vec2 q = vQ, p = q * 2.0 - 1.0; vec3 c = vCol.rgb, rgb = c;
    vec4 t = texture2D(uAtlas, vUv);
    vec2 px = vec2(length(dFdx(q)), length(dFdy(q)));
    float fw = max(fwidth(t.r), 0.004), aa = max(px.x, px.y); { vec2 b = min(q, 1.0 - q); t.rg *= smoothstep(0.0, 0.04, min(b.x, b.y)); }
    if (look < ${_N(L_SOFT)}) {
      a = 0.8 * t.r * smoothstep(vK.z, vK.z + 0.18, t.b) * smoothstep(0.0, 1.0, vM.w); rgb = day(c * (0.42 + 0.5 * t.g), p * 0.5, 0.8); solid = 1.0;
    } else if (look < ${_N(L_LIGHT)}) {
      I = clamp(t.r * 0.74 + t.g * 0.5, 0.0, 1.0) * smoothstep(0.0, 0.8, vM.w);
    } else if (look < ${_N(L_CUT)}) {
      // a solid piece: a hard edge, broken finer than its tile is drawn
      float e = vM.x > 0.0 ? (noise(q * 9.0 + seed) * 0.65 + noise(q * 23.0 + seed) * 0.35 - 0.5) * vM.x : 0.0, d = t.r - 0.035 * vM.z + e * smoothstep(0.02, 0.3, t.r);
      a = smoothstep(0.5 - fw, 0.5 + fw, d); solid = 1.0;
      if (vM.z > 0.5) { // (the ground crack: black in its depth, its lips broken up pale, the floor bruised dark round the middle)
        float lip = smoothstep(0.38, 0.48, d) * (1.0 - a), stain = t.g * (0.25 + 0.75 * noise(q * 31.0 + 3.0)) + 0.35 * smoothstep(0.1, 0.45, d);
        rgb = mix(mix(c, vec3(0.36, 0.33, 0.29) * uLook[19].rgb, lip / max(0.01, lip + stain)), c * 0.4, a); a = max(a * 0.86, max(lip * 0.26, min(0.5, stain * 0.44)));
      } else { float g = (0.30 + 1.05 * t.g) * (0.35 + 0.65 * smoothstep(-0.5, 5.0, vSide.w)); rgb = day(c * g, p * 0.5, 0.25 * t.g); }
    } else if (look < ${_N(L_CUTLIGHT)}) {
      float e = vM.x > 0.0 ? (noise(q * 26.0 + seed) - 0.5) * vM.x : 0.0;
      I = vM.z > 0.5 ? clamp(0.92 * smoothstep(0.44, 0.70, t.r + e) + 0.24 * smoothstep(0.02, 0.5, t.r) - vK.z * (1.0 - t.b), 0.0, 1.0)
        : smoothstep(0.44, 0.44 + max(0.08, fw * 1.6), t.r) * clamp(0.12 + 0.5 * t.g + 0.42 * smoothstep(0.86, 1.0, t.g) * smoothstep(0.55, 0.8, t.r), 0.0, 1.0) * smoothstep(-0.8, 3.0, vSide.w);
    } else if (look < ${_N(L_FIRE)}) {
      float f = min(62.9, vM.x), f0 = floor(f), lod = log2(max(1.0, aa * uCell));
      vec4 s = mix(cell(f0, lod), cell(min(63.0, f0 + 1.0), lod), f - f0);
      float big = smoothstep(0.012, 0.003, aa), cr = cos(vM.z), sr = sin(vM.z); vec2 up = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y) * 0.5;
      ${FULL ? `// (a frame is 128 pixels: filling a third of the picture it was a blur. Up close its edge is torn finer than that)
      if (big > 0.01 && s.a > 0.004 && look > ${_N(L_ENERGY)}) { float e = noise(q * 13.0 + seed) * 0.62 + noise(q * 29.0 + vec2(f * 0.05, 3.0)) * 0.38 - 0.5; s.a = clamp(s.a + e * 3.2 * big * s.a * (1.0 - s.a), 0.0, 1.0); s.rgb *= 1.0 + e * 0.42 * big; }` : ''}
      if (look < ${_N(L_ENERGY)}) { I = dot(s.rgb, vec3(0.34, 0.42, 0.24)); I *= I * 1.12; } // (more between its deep and its bright: a flame of one green was cut paper)
      else if (look < ${_N(L_MATTER)}) {
        float n = fbm(p * 3.2 + vec2(seed, f * 0.025)), w = abs(vM.y - uSplash) < 0.5 ? 1.0 : 0.72;
        float soft = 1.0 - smoothstep(0.24, 0.98, length(p) + (0.5 - n) * 0.55);
        rgb = w > 0.9 ? c * dot(s.rgb, vec3(0.45)) : mix(c * (0.62 + 0.55 * n + 0.22 * q.y), s.rgb * c, w); a = w > 0.9 ? min(1.0, s.a * 1.35) * smoothstep(0.0, 0.06, min(q.x, 1.0 - q.x)) : min(1.0, 1.3 * mix(soft * (0.45 + 0.55 * n) * 0.65, s.a * soft, w));
        rgb = day(rgb, up, w > 0.9 ? 0.22 : 0.8); solid = 1.0;
      } else {
        float hot = smoothstep(0.10, 0.42, s.r - s.b); rgb = s.rgb * c * (1.0 + 1.15 * hot * s.r); a = s.a; solid = 0.8;
      }
      a *= smoothstep(0.0, 1.0, vM.w); if (I > 0.0) { I *= smoothstep(0.0, 0.7, vM.w); I *= 1.0 - smoothstep(0.25, 0.75, vK.z) * (1.0 - smoothstep(0.08, 0.42, length(p))); } // (a burst opens from its middle)
    } else if (look < ${_N(L_STREAM)}) {
      // a stream of light: an outline that swells and necks, threads wound through it (powerVfx.js: the ribbons)
      float s = vM.x + q.y * vSide.z, v = abs(p.x), T = vM.z > 0.5 ? uT : 0.0, ends = 1.0;
      if (vM.z > 1.5) ends = (1.0 - smoothstep(0.25, 1.0, q.y)) * smoothstep(-0.02, 0.05, q.y - 0.05 * p.x * p.x); else if (vM.z > 0.5) ends = smoothstep(0.0, 0.4, q.y) * smoothstep(0.0, 0.14, 1.0 - q.y);
      float wind = 2.6 * noise(vec2(s * 0.05 - T * 6.0, 9.1 + seed)), th = 1.0 - abs(2.0 * noise(vec2(s * 0.05 - T * 11.0, q.x * 5.0 + wind + seed)) - 1.0), tl = 1.0 - abs(2.0 * noise(vec2(s * 0.10 - T * 19.0, q.x * 12.0 + wind * 1.7 + seed + 20.0)) - 1.0);
      th *= th; th *= th; tl *= tl; tl *= tl;
      float rim = (0.42 + 0.34 * noise(vec2(s * 0.07 - T * 7.0, 3.7 + seed)) + 0.30 * noise(vec2(s * 0.25 - T * 20.0, q.x * 2.2 + 7.0 + seed)) + 0.30 * (noise(vec2(s * 0.85 - T * 40.0, q.x * 4.0 + seed)) - 0.35)) * (0.03 + 0.97 * ends), b = max(0.0, 1.0 - v / max(0.02, rim));
      float fine = noise(vec2(s * 0.55 - T * 30.0, q.x * 9.0 + seed)); // (frayed: strands of it part from the rest)
      // (its body stays deep; what is bright in it is its threads and its heart)
      I = clamp((smoothstep(0.0, 0.22, b) * (0.10 + 0.14 * b) * (0.35 + 1.3 * noise(vec2(s * 0.32 - T * 23.0, q.x * 5.0 + wind + seed))) + 0.60 * b * b * b * (0.30 + 0.85 * tl + 0.35 * fine) + (0.42 * th + 0.40 * tl) * sqrt(b) + (fine - 0.5) * 0.42 * (1.0 - b) * step(0.001, b)) * (0.5 + 0.5 * ends), 0.0, 1.0); torn = 0.8;
    } else if (look < ${_N(L_RIPPLE)}) {
      // what runs out along the ground; d: world units from the front, outside positive
      float r = length(p), R = vM.w * 0.4, d = r * vM.w * 0.5 - R, w = vM.x; vec2 n2 = p / max(0.001, r) * vM.y;
      if (d > w * 3.2 || d < -w * 7.0) discard;
      if (look < ${_N(L_FRONT)}) {
        // a front of light: torn into tongues that lick outward, breaking up as it spreads
        float n = noise(n2 + seed), m = noise(n2 * 2.7 + seed + 9.0 + uT * 1.3), fine = noise(n2 * 7.0 + seed + d * 0.3), out1 = w * (0.12 + 2.3 * m * m * n * 1.6), in1 = w * (0.3 + 2.4 * n * m), ray = noise(vec2(dot(n2, vec2(5.0, 3.1)), dot(n2, vec2(-3.7, 5.3))) + seed);
        float body = d > 0.0 ? 1.0 - d / max(0.05, out1) : 1.0 + d / max(0.05, in1); body = max(0.0, body);
        I = clamp(pow(body, d > 0.0 ? 0.9 : 2.2) * (0.24 + 0.62 * fine + 0.62 * ray * ray), 0.0, 1.0) * smoothstep(0.10 + 0.5 * k, 0.42 + 0.5 * k, n * 0.6 + m * 0.5 + 0.12) * 0.86; solid = 0.95;
      } else {
        // the floor itself in a wave: one side of each fold in the light, the other in its own shade
        float n = noise(n2 * 1.1 + seed), m = noise(n2 * 3.1 + seed + 5.0); d += (n - 0.5) * w * 1.3 + (m - 0.5) * w * 0.22;
        float ph = d / w * 6.2831, fall = (d > 0.0 ? exp(-d / w * 4.0) : exp(d / w * 0.95)), s = sin(ph + 0.8) * fall * smoothstep(0.18, 0.62, 0.55 * n + 0.45 * m + 0.12);
        a = smoothstep(0.02, 0.9, abs(s)) * (1.0 - smoothstep(0.85, 1.0, r)); rgb = s > 0.0 ? c : c * 0.02; a *= s > 0.0 ? 0.25 : 0.62; solid = 1.0;
      }
    } else if (look < ${_N(L_HIT)}) {
      // the hit star: hard points of uneven length, a torn edge, deep colour outside and white within; then it opens from the middle
      float r = length(p), n = vM.x, w = (atan(p.y, p.x) / 6.28318 + 0.5) * n, id = floor(w), f = abs(fract(w) * 2.0 - 1.0), h = hash(vec2(mod(id, n), floor(seed * 9.0) + 1.0)), h2 = hash(vec2(mod(id, n) + 31.0, floor(seed * 7.0) + 5.0));
      float L = mod(id, 3.0) < 0.5 ? 0.80 + 0.2 * h : 0.46 + 0.34 * h; f = abs(fract(w + (h2 - 0.5) * 0.5 * (1.0 - f)) * 2.0 - 1.0);
      float R = 0.25 + (L - 0.25) * pow(1.0 - f, 1.8); R *= 1.0 - 0.30 * noise(p * 8.0 + seed) * smoothstep(0.2, 0.6, r);
      float hole = smoothstep(0.30, 1.0, k); hole = hole * (0.95 + 0.25 * noise(p * 6.0 + seed + 4.0)) * (0.55 + 0.6 * R);
      float e = min(R - r, r - hole + 0.02) ; float edge = smoothstep(0.0, max(0.012, aa * 3.0), e);
      float in1 = 1.0 - r / R; I = edge * clamp(0.13 + 0.62 * smoothstep(0.10, 0.34, in1) * (0.75 + 0.25 * R) + 0.65 * smoothstep(0.52, 0.86, in1), 0.0, 0.93); solid = 0.94;
      I *= 0.70 + 0.5 * mix(noise(vec2(w * 2.7 + seed, r * 1.7)), 1.0, smoothstep(0.35, 0.1, r)); // (its rays streaked along their length)
    } else if (look < ${_N(L_SPARK)}) {
      // a spark: a hard bright head, a body drawn to a point behind it
      float y = q.y, w = 1.42 * pow(y, 0.95) * pow(max(0.0, 1.0 - y), 0.34), b = max(0.0, 1.0 - abs(p.x) / max(0.02, w * 0.8));
      I = clamp(pow(b, 0.75) * (0.25 + 0.95 * y * y + 0.2 * b) * (1.0 - 0.45 * k), 0.0, 1.0); solid = 0.6;
    } else {
      // a glint: four long points and four short (fxBatch.js)
      vec2 e = abs(p), d = abs(vec2(p.x + p.y, p.x - p.y)) * 0.7071; float r = length(p);
      float ray = max(exp(-e.y * 30.0) * pow(max(0.0, 1.0 - e.x), 1.6), exp(-e.x * 30.0) * pow(max(0.0, 1.0 - e.y), 2.2) * 0.85);
      ray = max(ray, 0.6 * max(exp(-d.y * 34.0) * pow(max(0.0, 1.0 - d.x * 1.7), 2.0), exp(-d.x * 34.0) * pow(max(0.0, 1.0 - d.y * 1.7), 2.0)));
      I = clamp(ray * 0.9 + 0.9 * exp(-r * r * 60.0) + 0.14 * exp(-r * r * 6.0), 0.0, 1.0) * (1.0 - smoothstep(0.86, 1.0, r)); solid = 0.5;
    }
    // (the foot of what stands in the ground is round, and broken: cut off by the floor it was a sawn plank)
    if (look > ${_N(L_LIGHT)} && look < ${_N(L_CUTLIGHT)} && vSide.w < 90.0) { float f = vSide.w - vM.w * (0.62 * p.x * p.x + 0.05 * noise(vec2(q.x * 24.0, seed))); if (f < 0.0) discard; }
    if (I > -0.5) {
      // light: as it goes out it is eaten away from its edge
      float gone = (1.0 - clamp(A, 0.0, 1.0)) * torn; I = max(0.0, I - gone) / (1.0 - gone);
      rgb = fxRamp(c * 0.84, I) * max(1.0, A); a = smoothstep(0.015, 0.26, I);
    }
    a *= min(1.0, A);
    if (a < 0.004) discard;
    if (look < ${_N(L_SOFT)} || look > ${_N(L_ENERGY)} && look < ${_N(L_STREAM)} && (look < ${_N(L_FIRE)} || vM.z > 0.5)) a *= 1.0 - 0.8 * max(before(vBodyA), before(vBodyB));
    // premultiplied. Light is not purely additive: it also holds back some of what is behind it, so a
    // signature colour still reads as that colour over a bright hazy sky instead of clipping to white
    gl_FragColor = vec4(rgb * a, a * solid);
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
  ['aP0', 'aVel', 'aSz', 'aPh', 'aCol', 'aFx', 'aMo'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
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
    name: 'wrestling_fx',
    uniforms: { uT: { value: 0 }, uMaxAng: { value: MAX_ANG }, uAtlas: { value: _atlas() }, uSheets: { value: fxShared.sheets }, uSplash: { value: -2 }, uCell: { value: 128 },
      uLook: { value: lookData }, uLampAt: { value: fxShared.lampAt }, uLampCol: { value: fxShared.lampCol }, uBody: { value: [new THREE.Vector4(), new THREE.Vector4()] } },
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
// The layer of the array texture each sheet is in (-1 until it has loaded)
const _layer = SHEETS.map(() => -1);
function _findSheets() {
  for (let i = 0; i < SHEETS.length; i++) if (_layer[i] < 0) {
    const tex = flipTexture(SHEETS[i], false);
    if (!tex) continue;
    _layer[i] = sheetLayer(tex);
    if (_S) { _S.mat.uniforms.uCell.value = (tex.image && tex.image.width || 1024) / 8; if (i === 5) _S.mat.uniforms.uSplash.value = _layer[i]; }
  }
}

// Prewarm: game.js stages every builder behind the loading screen and links
// what it finds. One visible sprite on the real material is the whole set.
let _stage = null;
registerBuilder('wrestlingFx', (opts) => {
  if (!_stage) {
    _stage = _batch(_sys().mat, 1, 5);
    _stage.arr.set([0, 2, 0, 0, 0, 1, 0, 1, 4, 4, 1, 0, 0, 0, 0, T_GLOW + 0.9, 1, 1, 1, 0.5, L_LIGHT, M_BILL, 0, 0, 0, 0, 0, 0]);
    _stage.mesh.visible = true;
  }
  opts.world.scene.add(_stage.mesh);
  return null;
});

// ---- Palette -------------------------------------------------------------------

// [main (the beam colour when the config has one), accent]
const SIG = { gorrak: [0x66ff66, 0x7dffb0], tridon: [0x5fe3ff, 0x9ff3ff], mecha: [0xff5a24, 0xffb030],
  cindervault: [0xff6627, 0xffb347], brineveil: [0x39dfd7, 0x5eafff], rimehorn: [0x73baff, 0xe7faff],
  vesperax: [0xbe62ff, 0xf4ccff], thornwake: [0xa4c653, 0xd8b45a], ferrumaw: [0xff6589, 0x8fb0ff], santa: [0xff3b30, 0xffd76a] };
const C = (r, g, b) => new THREE.Color(r, g, b);
const WHITE = C(1, 1, 1), GOLD = C(1, 0.5, 0.04), GUARD = C(0.14, 0.46, 1), STARY = C(1, 0.66, 0.06), DANGER = C(1, 0.16, 0.05), PALE = C(0.86, 0.93, 1);
const DUST = C(0.78, 0.7, 0.58), EARTH = C(0.14, 0.1, 0.068), CONCRETE = C(0.33, 0.315, 0.29), BOARD = C(0.5, 0.34, 0.19);
const STEAM = C(0.9, 0.93, 0.97), WATER = C(0.66, 0.82, 0.92), CHAR = C(0.05, 0.043, 0.036), STEEL = C(0.42, 0.45, 0.5), SPARK = C(1, 0.5, 0.12);
const EMBER = C(1, 0.8, 0.62), MAGMA = C(1, 0.3, 0.05), LAVA = C(1, 0.55, 0.12), BASALT = C(0.1, 0.078, 0.07), SEA = C(0.1, 0.72, 0.74), ICE = C(0.45, 0.74, 1), FROST = C(0.8, 0.93, 1),
  AMETH = C(0.62, 0.22, 1), PRISMW = C(0.95, 0.62, 1), BARK = C(0.135, 0.078, 0.04), LEAF = C(0.13, 0.3, 0.045), SAP = C(0.62, 0.86, 0.2), MAGNET = C(0.32, 0.5, 1),
  ELEC = C(0.3, 0.68, 1), GRANITE = C(0.62, 0.42, 0.4), GLASS = C(0.6, 0.82, 0.95);

// What each kaiju's blows, signatures and finisher are made of, and what a blow knocks off its own body: [kind, colour, tinted
// up to, size, how many of ten are light (a spark, a drop of lava)]
const ELEM = { gorrak: 'atom', tridon: 'storm', mecha: 'core', cindervault: 'magma', brineveil: 'tide', rimehorn: 'frost', vesperax: 'prism', thornwake: 'root', ferrumaw: 'metal', santa: 'frost' };
const HIDE = { gorrak: [K_SCALE, C(0.1, 0.13, 0.11), 1.9], tridon: [K_SCALE, C(0.12, 0.3, 0.42), 1.8], mecha: [K_PLANK, STEEL, 1.6], cindervault: [K_ROCK, BASALT, 1.9], brineveil: [K_DROP, WATER, 1.5],
  rimehorn: [K_SHARD, ICE, 2.6], vesperax: [K_SHARD, C(0.4, 0.2, 0.6), 2.2], thornwake: [K_PLANK, BARK, 2.0], ferrumaw: [K_PLANK, C(0.34, 0.3, 0.33), 1.8], santa: [K_SHARD, FROST, 1.6] };

const rnd = Math.random;
const rr = (a, b) => a + rnd() * (b - a);
const cnt = (n) => Math.max(1, Math.round(n * PM));
const TAU = Math.PI * 2;
/** Nobody asked for less flashing. (index.html's body class: game.js keeps it with the setting) */
const flashy = () => !(typeof document !== 'undefined' && document.body && document.body.classList.contains('reduce-flash'));

/** @returns {{ start, update, updateIdle, dispose, stats }} */
export function createVfx(ctx, W) {
  const offs = [];
  let S = null, B = null, L = null;
  let T = 0;             // effect clock: simulation seconds (all but frozen by hit-stop, stretched by slow-mo)
  let dT = 0;            // ...and its last step
  let spawned = 0;
  let _long = false;     // P() writes into the long-lived ring while set (confetti)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
  const _col = new THREE.Color(), _col2 = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
  const _bz = { origin: new THREE.Vector3(), dir: new THREE.Vector3() };

  // ---- writers ----
  function _write(Bt, i, K, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, drag, grav, rot, spin, asp, fin, hold, erode, t0, m0, m1, m2, seed) {
    const A = Bt.arr, o = i * STRIDE;
    let look = Math.floor(K / 32), tile = K - look * 32;
    if (look >= L_ENERGY && look <= L_FIRE) {
      const n = _layer[tile];
      if (n < 0) { K = STAND_IN[tile]; look = Math.floor(K / 32); tile = K - look * 32; m0 = look === L_HIT ? 11 : 0; m1 = m2 = 0; } else tile = n;
    }
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t0;
    A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life;
    A[o + 8] = s0; A[o + 9] = s1; A[o + 10] = asp; A[o + 11] = rot;
    A[o + 12] = drag; A[o + 13] = grav; A[o + 14] = spin; A[o + 15] = tile + Math.min(0.98, hold);
    A[o + 16] = col.r; A[o + 17] = col.g; A[o + 18] = col.b; A[o + 19] = a;
    A[o + 20] = look; A[o + 21] = mode; A[o + 22] = fin; A[o + 23] = erode;
    A[o + 24] = m0; A[o + 25] = m1; A[o + 26] = m2; A[o + 27] = seed;
    if (i < Bt.lo) Bt.lo = i;
    if (i > Bt.hi) Bt.hi = i;
  }
  /** One burst sprite of kind K. a: intensity (light may exceed 1). delay: seconds until it appears. m0..m2: what its look reads
   *  (a sheet: first frame, last frame or minus its frames a second; the look's own numbers: see the shader). */
  function P(K, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, drag = 0, grav = 0, rot = 0, spin = 0, asp = 1, fin = 0, hold = 0, erode = 0, delay = 0, m0 = 0, m1 = 0, m2 = 0) {
    if (!B) return;
    let i;
    if (_long) { i = DECALS + B.lcur; B.lcur = (B.lcur + 1) % LONG; }
    else { i = DECALS + LONG + B.cur; B.cur = (B.cur + 1) % (CAP - DECALS - LONG); }
    _write(B, i, K, mode, x, y, z, vx, vy, vz, life, s0, s1, col, a, drag, grav, rot, spin, asp, fin, hold, erode, T + delay, m0, m1, m2, rnd());
    if (T + delay + life > B.until) B.until = T + delay + life;
    spawned++;
  }
  /** A long-lived ground crack (its own ring: bursts never overwrite it). */
  function D(x, z, size, col, a, life, rot) {
    if (!B) return;
    const i = B.dcur;
    B.dcur = (B.dcur + 1) % DECALS;
    _write(B, i, K_CRACK, M_FLAT, x, 0.14, z, 0, 0, 0, life, size, size, col, a, 0, 0, rot, 0, 1, 0.002, 0.8, 0, T, 0.22, 0, 1, rnd());
    if (T + life > B.until) B.until = T + life;
  }
  /** One live sprite, valid for this frame only. (ax, ay, az): beam vector / plane normal. */
  function LV(K, mode, x, y, z, size, col, a, rot = 0, asp = 1, ax = 0, ay = 1, az = 0, m0 = 0, m1 = 0, m2 = 0, seed = 0.37) {
    if (!L || L.n >= LIVE_CAP) return;
    _write(L, L.n++, K, mode, x, y, z, ax, ay, az, 1, size, size, col, a, 0, 0, rot, 0, asp, 0, 0.97, 0, T, m0, m1, m2, seed);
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
  /** The crack of a blow, s across: a dark-edged star in one colour behind, a smaller one in the other before it, a glint, spikes. */
  function crack(x, y, z, s, col, col2 = col, n = 11, delay = 0) {
    const r = rnd() * TAU;
    _col.copy(col).lerp(col2, 0.35).multiplyScalar(0.5); // (the darker star behind: what makes the bright one stand out on a pale sky)
    P(K_HIT, M_BILL, x, y, z, 0, 0, 0, 0.09 + s * 0.003, s * 1.4, s * 1.7, _col, /* (gone before the bright one: alone it was a brown paper star) */ 1, 0, 0, r, 0, 1, 0, 0.7, 0, delay, n + 4, 0, 11);
    P(E_BURST, M_BILL, x, y, z, 0, 0, 0, 0.22 + s * 0.004, s * 1.7, s * 2.5, col, 0.95, 0, 0, r + 1, 0, 1, 0, 0.45, 2, delay + 0.04, 24, 46, 12);
    P(K_HIT, M_BILL, x, y, z, 0, 0, 0, 0.12 + s * 0.004, s, s * 1.2, col, 1.1, 0, 0, r + 2, 0, 1, 0, 0.7, 0, delay, n, 0, 13);
    if (flashy()) P(K_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.05 + s * 0.0013, s * 2.4, s * 1.4, col, 0.85, 0, 0, 0.12 + rr(-0.1, 0.1), 0, 1, 0, 0.3, 0, delay, 0, 0, 14);
  }
  /** Sparks in a cone around (dx, dy, dz): each as long as it is fast. */
  function sparks(x, y, z, dx, dy, dz, n, sp0, sp1, spread, col, size, life, grav, a = 1.2, delay = 0) {
    for (let i = 0; i < n; i++) {
      let vx = dx + (rnd() - 0.5) * 2 * spread, vy = dy + (rnd() - 0.5) * 2 * spread, vz = dz + (rnd() - 0.5) * 2 * spread;
      const l = Math.hypot(vx, vy, vz) || 1, sp = rr(sp0, sp1) / l;
      vx *= sp; vy *= sp; vz *= sp;
      P(K_SPARK, M_VEL, x, y, z, vx, vy, vz, life * rr(0.6, 1.3), size * rr(0.6, 1.3), size * 0.3, col, a, 1.7, grav, 0, 0, rr(6, 9), 0, 0.3, 0, delay ? delay * rnd() : 0);
    }
  }
  /** The hard lines a blow drives through the air along (dx, dy, dz). */
  function blades(x, y, z, dx, dy, dz, n, sp, spread, col, size, life) {
    for (let i = 0; i < n; i++) {
      let vx = dx + (rnd() - 0.5) * 2 * spread, vy = dy + (rnd() - 0.5) * 2 * spread, vz = dz + (rnd() - 0.5) * 2 * spread;
      const l = Math.hypot(vx, vy, vz) || 1, k = sp * rr(0.6, 1.15) / l;
      vx *= k; vy *= k; vz *= k;
      P(K_SPARK, M_VEL, x + vx * 0.05, y + vy * 0.05, z + vz * 0.05, vx, vy, vz, life * rr(0.7, 1.2), size * rr(0.6, 1.3), size * 0.4, col, 1.3, 5, 0, 0, 0, rr(9, 14), 0, 0.4);
    }
  }
  /** Solid pieces of kind K thrown up and out: they tumble, land, jump once and lie. */
  function bits(K, x, y, z, dx, dz, n, out0, out1, up0, up1, col, s0, s1, life = 1.5, asp0 = 0.8, asp1 = 1.2) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, o = rr(out0, out1), vx = Math.cos(a) * o + dx * out1, vz = Math.sin(a) * o + dz * out1, k = rnd();
      // (many small ones, a few big)
      const sz = s0 + (s1 - s0) * k * k;
      _col.copy(col).multiplyScalar(rr(0.7, 1.25));
      P(K === K_ROCK && rnd() < 0.5 ? K_ROCK2 : K, M_BILL, x + Math.cos(a) * 1.5, y, z + Math.sin(a) * 1.5, vx, rr(up0, up1), vz, life * rr(0.85, 1.25), sz, sz, _col, 1, 0.4, 72, rnd() * TAU, rr(-11, 11) * (1.3 - k), rr(asp0, asp1), 0, 0.82, 0, 0, K === K_LEAF || K === K_DROP ? 0 : 0.3);
    }
  }
  const rocks = (x, y, z, n, out, up, col, s0, s1, life = 1.7) => bits(K_ROCK, x, y, z, 0, 0, n, out * 0.25, out, up * 0.45, up, col, s0, s1, life);
  const splinters = (x, y, z, n, out, up, col, s0, s1, life = 1.6) => bits(K_PLANK, x, y, z, 0, 0, n, out * 0.25, out, up * 0.4, up, col, s0, s1, life, 0.3, 0.62);
  /** Big stones that draw their own dust behind them. */
  function bombs(x, y, z, n, out, up, col, size, trail, life = 1.8) {
    for (let i = 0; i < n; i++) {
      const a = (i + rnd()) / n * TAU, o = out * rr(0.5, 1), vx = Math.cos(a) * o, vz = Math.sin(a) * o, vy = up * rr(0.65, 1), sz = size * rr(0.7, 1.3);
      for (let j = 1; j <= 5; j++) { const t = j * 0.075; P(M_DUST, M_BILL, x + vx * t, y + vy * t - 36 * t * t, z + vz * t, vx * 0.12, 1, vz * 0.12, rr(0.6, 0.9), 2 + sz * 0.5, 5 + sz, trail, 0.55, 1.5, 0, rnd() * TAU, rr(-1, 1), 1, 0, 0.1, 0, t, 6, 50); }
      _col.copy(col).multiplyScalar(rr(0.8, 1.2));
      P(i & 1 ? K_ROCK : K_ROCK2, M_BILL, x, y, z, vx, vy, vz, life * rr(0.9, 1.2), sz, sz, _col, 1, 0, 72, rnd() * TAU, rr(-7, 7), rr(0.85, 1.2), 0, 0.85, 0, 0, 0.3);
    }
  }
  /** One cloud of dust (spray and snow: off the smoke's sheet, the dust's is tan), or smoke, softer, that climbs. */
  const dust = (x, y, z, vx, vy, vz, life, s0, s1, col, a, delay = 0) => P(col === STEAM || col === FROST ? M_SMOKE : M_DUST, M_BILL, x, y, z, vx, vy, vz, life, s0, s1, col, a, 2.6, -1.5, rnd() * TAU, rr(-0.5, 0.5), rr(1, 1.35), 0.05, 0.25, 0, delay, 3, 58, rnd() < 0.5 ? 1 : 0);
  const smoke = (x, y, z, vx, vy, vz, life, s0, s1, col, a, delay = 0) => P(M_SMOKE, M_BILL, x, y, z, vx, vy, vz, life, s0, s1, col, a, 1.1, -1, rnd() * TAU, rr(-0.4, 0.4), 1, 0.1, 0.25, 0, delay, 5, 60);
  /** A ring of dust rolling outward along the ground. */
  function dustRing(x, z, n, r0, sp0, sp1, s0, s1, life, col, a) {
    const ph = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const an = ph + i / n * TAU + rr(-0.2, 0.2), cs = Math.cos(an), sn = Math.sin(an), sp = rr(sp0, sp1), s = rr(0.7, 1.3);
      dust(x + cs * r0, s0 * s * 0.4, z + sn * r0, cs * sp, rr(1, 6), sn * sp, life * rr(0.7, 1.25), s0 * s, s1 * s, col, a * rr(0.75, 1.1), rnd() * 0.04);
    }
  }
  /** A spout thrown up from the ground at (x, z), h tall, falling back in drops: water, or dirt of the colour it is given. */
  const spout = (x, z, h, asp, life, col, a = 1, delay = 0) => P(M_SPLASH, M_BILL, x, h * 0.43, z, 0, 0, 0, life, h * 0.94, h, col, a, 0, 0, 0, 0, asp, 0, 0.8, 0, delay, 3, 62, rnd() < 0.5 ? 1 : 0);
  /** The dirt under the floor thrown up in a jet at (x, z), leaning out along (ux, uz): v fast, clots of it s big, drawn out the way they fly. */
  function dirt(x, z, ux, uz, v, s, delay = 0) {
    for (let j = 0; j < (FULL ? 4 : 2); j++) {
      const k = 0.4 + 0.22 * j + rr(-0.06, 0.06), o = v * rr(0.12, 0.3);
      _col.copy(EARTH).lerp(DUST, 0.12 + 0.16 * (3 - j)).multiplyScalar(1.5);
      P(M_DUST, M_VEL, x, 0.5, z, ux * o + rr(-3, 3), v * k, uz * o + rr(-3, 3), 0.45 + v * k * 0.013, s * (1 - 0.15 * j), s * (3 - 0.5 * j), _col, 0.85, 0.5, 48, 0, 0, 1.6, 0, 0.3, 0, delay + j * 0.012, 15 + rnd() * 12, 50, rnd() < 0.5 ? 1 : 0);
    }
  }
  /** A tongue of flame of colour col standing up from (x, y, z). */
  const flare = (x, y, z, vx, vy, vz, life, h, col, a = 1, delay = 0) => burning(x, y, z, vx, vy, vz, life, h, col, a, delay, (col === MAGMA || col === LAVA || col === SPARK) && rnd() < 0.6); // (what is orange is mostly fire itself)
  const burning = (x, y, z, vx, vy, vz, life, h, col, a, delay, real) => P(real ? F_FIRE : E_FLARE, M_BILL, x, y + h * 0.4, z, vx, vy, vz, life, h, h * 0.55, real ? EMBER : col, a, 0.6, 0, rr(-0.16, 0.16), 0, rr(0.6, 0.85), 0.12, 0.2, 0, delay, rr(0, 62), -rr(34, 50));
  /** Curling strands of light. */
  const wisp = (x, y, z, vx, vy, vz, life, s0, s1, col, a = 1, delay = 0) => P(E_WISP, M_BILL, x, y, z, vx, vy, vz, life, s0, s1, col, a, 0.8, 0, rnd() * TAU, rr(-2.2, 2.2), rr(0.8, 1.2), 0.15, 0.25, 0, delay, rr(0, 62), -rr(30, 44));
  /** A front of light along the ground from r0 out to r1 (or in): w how thick, feat how many tongues. */
  const front = (x, z, r0, r1, life, col, a, w = 2, delay = 0, y = 0.4, feat = 7) => P(K_FRONT, M_FLAT, x, y, z, 0, 0, 0, life, r0 * 2.5, r1 * 2.5, col, a, 0, 0, rnd() * TAU, 0, 1, 0, 0.35, 0, delay, w, feat);
  /** ...and tongues of it that stand up out of the ground and run with it: seen from the ring's own height a front is a thin line. */
  function licks(x, z, r0, r1, life, n, h, col, delay = 0) {
    const sp = (r1 - r0) / life * 1.5, ph = rnd() * TAU;
    for (let i = 0; i < n; i++) { const a = ph + (i + rr(-0.3, 0.3)) / n * TAU, k = rr(0.7, 1.15); flare(x + Math.cos(a) * r0, 0, z + Math.sin(a) * r0, Math.cos(a) * sp * k, 0, Math.sin(a) * sp * k, life * rr(0.9, 1.4), h * rr(0.6, 1.25), col, 1, delay); }
  }
  /** The ring's floor thrown into a wave, folds w apart. */
  const ripple = (x, z, r0, r1, life, w, a, col = WHITE, delay = 0) => P(K_RIPPLE, M_FLAT, x, 0.32, z, 0, 0, 0, life, r0 * 2.5, r1 * 2.5, col, a, 0, 0, 0, 0, 1, 0, 0.1, 0, delay, w, 5);
  /** A stream of light standing on the ground, h tall, torn at its head. */
  const column = (x, y, z, h, w0, w1, life, col, a = 1, grow = 5, delay = 0, lx = 0, lz = 0) => P(K_STREAM, M_BEAM, x, y, z, lx, h, lz, life, w0 * 0.85, w1 * 0.8, col, a, grow, 0, 0, 0, 1, 0, 0.35, 0, delay, rr(0, 90), 0, 2);
  /** Cracks in the floor that glow in col and cool from their ends in. */
  const embered = (x, z, size, life, col, a, rot = rnd() * TAU, y = 0.2) => P(KL_CRACK, M_FLAT, x, y, z, 0, 0, 0, life, size, size, col, a, 0, 0, rot, 0, 1, 0, 0.35, 0.95, 0, 0.1, 0, 1);
  /** Jagged bolt from a to b: a chain of beam segments that forks, with a re-strike. */
  function bolt(x0, y0, z0, x1, y1, z1, segs, jit, width, col, a, life, delay = 0, forks = true) {
    let px = x0, py = y0, pz = z0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs, j = i < segs ? jit : 0;
      const nx = x0 + (x1 - x0) * t + rr(-j, j), ny = y0 + (y1 - y0) * t + rr(-j, j) * 0.4, nz = z0 + (z1 - z0) * t + rr(-j, j);
      const ex = (nx - px) * 1.06, ey = (ny - py) * 1.06, ez = (nz - pz) * 1.06, l = Math.hypot(ex, ey, ez);
      P(K_BOLT, M_BEAM, px, py, pz, ex, ey, ez, life, Math.max(width, l * 0.3), Math.max(width, l * 0.3) * 0.7, col, a, 0, 0, 0, 0, 1, 0, 0.4, 0, delay);
      if (FULL) P(K_BOLT, M_BEAM, px, py, pz, ex, ey, ez, life * 0.5, Math.max(width, l * 0.3) * 1.2, width, col, a, 0, 0, 0, 0, -1, 0, 0.3, 0, delay + life * 0.8);
      if (FULL && forks && i < segs && rnd() < 0.5) bolt(nx, ny, nz, nx + rr(-1, 1) * l * 0.8, ny + (y1 - y0) / segs * rr(0.4, 1), nz + rr(-1, 1) * l * 0.8, 2, jit * 0.5, width * 0.6, col, a * 0.8, life * 0.7, delay, false);
      px = nx; py = ny; pz = nz;
    }
  }
  /** The crowd's cameras: glints over the stands, n of them within dur seconds. */
  function cameras(n, dur) {
    if (!flashy()) n *= 0.25;
    emitter(E_CAMERAS, 0, 0, 0, dur, WHITE, n / dur);
  }
  // The one pooled light: a short pulse on the heaviest moments (intensity in the game's units: see kaijuPowers.js flash)
  const light = { l: null, seq: 0, t: 0, dur: 0, I: 0 };
  function flashLight(x, y, z, col, intensity, dur, dist = 110) {
    if (!ctx.scene) return;
    const l = acquirePooledLight(ctx.scene);
    if (!l) return;
    if (light.l && light.l !== l && light.l._seq === light.seq) { light.l.intensity = 0; light.l.distance = 60; light.l.color.setHex(0xffaa33); }
    light.l = l; light.seq = (l._seq = (l._seq || 0) + 1);
    light.t = 0; light.dur = dur; light.I = intensity * 14;
    l.position.set(x, y, z); l.color.copy(col); l.intensity = light.I; l.distance = dist;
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
  const pal = { player: { main: C(1, 1, 1), alt: C(1, 1, 1), glow: C(1, 1, 1) }, rival: { main: C(1, 1, 1), alt: C(1, 1, 1), glow: C(1, 1, 1) } };
  const mkPath = () => ({ on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, l: 0, s: 0, t: 0 });
  const mkSt = () => ({
    auraAcc: 0, full: false, exhausted: false, steamAcc: 0, blockK: 0, stunT: 0,
    trail: { on: false, type: '', dx: 0, dz: 1, t: 0, acc: 0, dacc: 0, by: 'player', px: 0, py: 0, pz: 0, paths: [mkPath(), mkPath(), mkPath(), mkPath(), mkPath()] },
    tele: { on: false, t: 0, dur: 0, after: 0, heavy: false, both: false, hand: 'handR', paths: [mkPath(), mkPath()] },
    glow: 0, glowHex: -1, cbAcc: 0,
    bed: null, // the last hollow it has made (hollow, plough)
  });
  const st = { player: mkSt(), rival: mkSt() };
  const fighter = (id) => (id === 'player' || id === 'rival' ? W[id] : null);
  const palOf = (id) => pal[id] || pal.player;
  const colOf = (id) => palOf(id).main;
  const elemOf = (f) => (f && ELEM[f.key]) || 'atom';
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
    if (name === 'crown') { headPos(f, out); out.y += f.key === 'mecha' ? 2.5 : f.key === 'tridon' ? 6 : 5; return out; }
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
  /** Unit horizontal direction a -> b into (_dx, _dz). */
  let _dx = 0, _dz = 1;
  function dir2(ax, az, bx, bz) {
    const x = bx - ax, z = bz - az, l = Math.hypot(x, z);
    if (l < 0.001) { _dx = 0; _dz = 1; } else { _dx = x / l; _dz = z / l; }
  }
  /** Draw a streak behind a point that moves: one more piece of it, from where the point was to (x, y, z). */
  function streak(q, x, y, z, dt, w, life, col, a = 1, min = 0.9) {
    if (!q.on) { q.on = true; q.x = x; q.y = y; q.z = z; q.l = 0; q.s = rr(0, 60); q.t = 0; return; }
    q.t += dt;
    const dx = x - q.x, dy = y - q.y, dz = z - q.z, l = Math.hypot(dx, dy, dz);
    if (l < min) return;
    if (l < 24 && l > q.t * 14) { // (a body set down somewhere else leaves no streak, nor does one that hardly moves)
      // (a hand crosses half the picture in three frames: the way between is rounded off by where it was going before, in short pieces)
      const n = Math.min(6, Math.ceil(l / 2.2)), k = q.l > 0.01 ? 0.5 : 0, r = k ? Math.min(3, l / q.l) : 0, ax = (q.dx * r - dx) * k, ay = (q.dy * r - dy) * k, az = (q.dz * r - dz) * k;
      let px = q.x, py = q.y, pz = q.z;
      for (let i = 1; i <= n; i++) {
        const u = i / n, h = u * (1 - u) * (1 - u) * 2, nx = q.x + dx * u + ax * h, ny = q.y + dy * u + ay * h, nz = q.z + dz * u + az * h;
        P(K_STREAM, M_BEAM, px, py, pz, (nx - px) * 1.01, (ny - py) * 1.01, (nz - pz) * 1.01, life, w, w * 0.1, col, a, 0, 0, 0, 0, 1, 0, 0, 0, -q.t * (1 - u), q.s + l * (i - 1) / n, q.t / n, 0);
        px = nx; py = ny; pz = nz;
      }
      q.s += l; q.dx = dx; q.dy = dy; q.dz = dz; q.l = l;
    } else q.l = 0;
    q.x = x; q.y = y; q.z = z; q.t = 0;
  }
  /** What a blow knocks off a body: its own scales, ice, bark, steel, stone. */
  function hide(f, x, y, z, dx, dz, n, k = 1) {
    const H = HIDE[f && f.key];
    if (!H) return;
    bits(H[0], x, y, z, dx * 0.8, dz * 0.8, n, 6, 26 * k, 10, 44 * k, H[1], H[2] * 0.35, H[2], 1.3, H[0] === K_PLANK ? 0.3 : 0.7, H[0] === K_PLANK ? 0.7 : 1.1);
  }
  /** n throws of an element's own matter up and out of (x, y, z), sp fast, size s. */
  function spray(elem, x, y, z, n, sp, s, col) {
    if (elem === 'atom') { sparks(x, y, z, 0, 0.9, 0, n, sp * 0.4, sp, 1.1, col, s, 0.8, 55, 1.3); for (let i = 0; i < n * 0.25; i++) flare(x + rr(-3, 3), y, z + rr(-3, 3), rr(-0.4, 0.4) * sp, rr(0.2, 0.5) * sp, rr(-0.4, 0.4) * sp, rr(0.35, 0.6), s * rr(4, 7), col); }
    else if (elem === 'storm') { sparks(x, y, z, 0, 0.7, 0, n, sp * 0.5, sp * 1.2, 1.3, ELEC, s * 0.8, 0.5, 40, 1.4); for (let i = 0; i < Math.max(2, n * 0.14); i++) { const a = rnd() * TAU, l = sp * rr(0.2, 0.4); bolt(x, y, z, x + Math.cos(a) * l, Math.max(0.5, y + rr(-0.6, 0.7) * l), z + Math.sin(a) * l, 3, l * 0.14, 2.2, i & 1 ? col : ELEC, 1.2, 0.16, rnd() * 0.12); } }
    else if (elem === 'core') { sparks(x, y, z, 0, 0.8, 0, n, sp * 0.4, sp * 1.2, 1.2, rnd() < 0.5 ? SPARK : col, s, 0.6, 65, 1.4); bits(K_PLANK, x, y, z, 0, 0, Math.ceil(n * 0.3), sp * 0.1, sp * 0.5, sp * 0.2, sp * 0.8, STEEL, s * 0.6, s * 1.6, 1.4, 0.3, 0.8); }
    else if (elem === 'magma') {
      for (let i = 0; i < n; i++) { const a = rnd() * TAU, o = rr(0.12, 0.55) * sp, sz = s * rr(0.7, 1.7); P(KL_DROP, M_VEL, x, y, z, Math.cos(a) * o, rr(0.35, 0.95) * sp, Math.sin(a) * o, rr(0.8, 1.4), sz, sz * 0.6, rnd() < 0.35 ? LAVA : MAGMA, 1.25, 0.2, 75, 0, 0, rr(1.1, 1.8), 0, 0.7); }
      rocks(x, y, z, Math.ceil(n * 0.5), sp * 0.5, sp * 0.8, BASALT, s * 0.6, s * 2.1);
    } else if (elem === 'tide') for (let i = 0; i < n * 1.4; i++) { const a = rnd() * TAU, o = rr(0.12, 0.6) * sp, sz = s * rr(0.5, 1.3); P(K_DROP, M_VEL, x, y, z, Math.cos(a) * o, rr(0.3, 1) * sp, Math.sin(a) * o, rr(0.8, 1.3), sz, sz * 0.7, rnd() < 0.4 ? SEA : WATER, 1, 0.2, 75, 0, 0, rr(1.2, 2.2), 0, 0.8); }
    else if (elem === 'frost') { bits(K_SHARD, x, y, z, 0, 0, n, sp * 0.12, sp * 0.55, sp * 0.3, sp * 0.95, rnd() < 0.5 ? ICE : FROST, s * 0.8, s * 3, 1.6, 0.7, 1.1); sparks(x, y, z, 0, 0.8, 0, n * 0.4, sp * 0.3, sp, 1.2, ICE, s * 0.6, 0.5, 40); }
    else if (elem === 'prism') { for (let i = 0; i < n * 0.7; i++) { const a = rnd() * TAU, o = rr(0.2, 0.8) * sp, sz = s * rr(1.4, 3.4); P(KL_SHARD, M_BILL, x, y, z, Math.cos(a) * o, rr(0.2, 0.8) * sp, Math.sin(a) * o, rr(0.5, 0.9), sz, sz * 0.6, rnd() < 0.3 ? PRISMW : AMETH, 1.2, 1, 55, rnd() * TAU, rr(-9, 9), rr(0.6, 1), 0, 0.4); } bits(K_SHARD, x, y, z, 0, 0, Math.ceil(n * 0.4), sp * 0.12, sp * 0.5, sp * 0.3, sp * 0.8, AMETH, s * 0.8, s * 2.4, 1.5); }
    else if (elem === 'root') { splinters(x, y, z, n, sp * 0.5, sp * 0.85, BARK, s * 0.8, s * 2.6); for (let i = 0; i < n * 1.2; i++) { const a = rnd() * TAU, o = rr(0.15, 0.55) * sp, sz = s * rr(0.9, 1.7); _col.copy(LEAF).multiplyScalar(rr(0.7, 1.5)); P(K_LEAF, M_BILL, x, y, z, Math.cos(a) * o, rr(0.3, 0.8) * sp, Math.sin(a) * o, rr(1.6, 2.6), sz, sz, _col, 1, 1.6, 9, rnd() * TAU, rr(-6, 6), -rr(0.7, 1.1), 0, 0.8); } }
    else { sparks(x, y, z, 0, 0.8, 0, n * 1.3, sp * 0.5, sp * 1.4, 1.2, SPARK, s, 0.6, 70, 1.4); bits(K_PLANK, x, y, z, 0, 0, Math.ceil(n * 0.4), sp * 0.12, sp * 0.55, sp * 0.3, sp * 0.85, STEEL, s * 0.7, s * 2, 1.5, 0.3, 0.9); }
  }
  /** An element's own light licking round a body or a place for a moment: n strands, s big, over radius r. */
  function burnUp(elem, x, y, z, n, s, r, col, alt) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, q = r * rr(0.5, 1), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, py = y + rr(-0.4, 0.4) * r, c = rnd() < 0.3 ? alt : col, d = rnd() * 0.12;
      if (elem === 'atom' || elem === 'magma') flare(px, py - s * 0.4, pz, 0, rr(6, 16), 0, rr(0.35, 0.6), s * rr(0.7, 1.3), elem === 'magma' ? (rnd() < 0.4 ? LAVA : MAGMA) : c, 1, d);
      else if (elem === 'storm' || elem === 'metal') { const l = s * rr(0.5, 1), b = a + rr(-1, 1); bolt(px, py, pz, px + Math.cos(b) * l, py + rr(-0.6, 0.6) * l, pz + Math.sin(b) * l, 3, l * 0.15, 1.8, elem === 'metal' ? (rnd() < 0.6 ? MAGNET : col) : c, 1.1, 0.14, d); }
      else if (elem === 'frost') { smoke(px, py, pz, rr(-4, 4), rr(-6, 2), rr(-4, 4), rr(0.8, 1.3), s * 0.5, s, FROST, 0.4, d); if (i & 1) P(K_GLINT, M_BILL, px, py, pz, 0, 0, 0, rr(0.15, 0.3), s * rr(0.4, 0.8), s * 0.2, ICE, 1, 0, 0, 0, 0, 1, 0, 0.2, 0, d); }
      else if (elem === 'tide') { wisp(px, py, pz, -Math.sin(a) * 20, 6, Math.cos(a) * 20, rr(0.4, 0.7), s * 0.7, s * 1.2, SEA, 0.9, d); }
      else if (elem === 'root') { wisp(px, py, pz, 0, 9, 0, rr(0.4, 0.7), s * 0.6, s, SAP, 0.75, d); }
      else wisp(px, py, pz, -Math.sin(a) * 12, rr(4, 14), Math.cos(a) * 12, rr(0.35, 0.6), s * 0.8, s * 1.25, c, 1, d);
    }
  }

  // ---- impact language ----
  function fxStrike(e, wMul = 1) {
    const A = fighter(e.who), V = fighter(e.target);
    const col = colOf(e.who), alt = palOf(e.who).alt, heavy = e.kind && e.kind !== 'light';
    const w = Math.min(1.3, Math.max(0.15, (e.impact || (heavy ? 0.7 : 0.3)) * wMul + (heavy ? 0.15 : 0)));
    if (A && V) dir2(A.pos.x, A.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
    const x = e.x, y = e.y, z = e.z, dx = _dx, dz = _dz;
    // what comes off the body, and the breath knocked out of it: matter first, the light lies over it
    if (V) hide(V, x, y, z, dx, dz, cnt(3 + 8 * w), 0.8 + 0.4 * w);
    if (w > 0.5) for (let i = 0; i < cnt(3); i++) dust(x, y + rr(-3, 3), z, dx * rr(10, 34) + rr(-8, 8), rr(-2, 8), dz * rr(10, 34) + rr(-8, 8), rr(0.4, 0.7), 3, rr(7, 11), STEAM, 0.42);
    // the hard lines of the blow, going on through the body and out behind it
    blades(x, y, z, dx, heavy ? 0.1 : 0.2, dz, cnt(4 + 8 * w), 70 + 90 * w, 0.5, col, 0.9 + 0.8 * w, 0.16 + 0.08 * w);
    sparks(x, y, z, dx * 0.7, 0.45, dz * 0.7, cnt(7 + 20 * w), 30, 80 + 60 * w, 0.95, col, 0.75 + 0.4 * w, 0.5, 70, 1.3);
    if (heavy) P(K_ARC, M_BILL, x, y, z, 0, 0, 0, 0.22, 20 + 6 * w, 34 + 18 * w, col, 1.1, 0, 0, rnd() * TAU, 3, 1, 0, 0.3, 0, 0, 0, 0, 9);
    crack(x, y, z, 8 + 15 * w, col, alt, heavy ? 11 : 9);
    if (w > 0.5) flashLight(x, y, z, col, 5 + 5 * w, 0.25);
    if (e.counter) { P(K_ARC, M_BILL, x, y, z, 0, 0, 0, 0.3, 24, 46, GOLD, 1.2, 0, 0, 1, -7, 1, 0, 0.3, 0, 0, 0, 0, 9); sparks(x, y, z, 0, 0.6, 0, cnt(10), 50, 120, 1.3, GOLD, 1, 0.45, 50, 1.4); }
  }
  function fxBlock(e) {
    const A = fighter(e.who), V = fighter(e.target), x = e.x, y = e.y, z = e.z;
    if (A && V) dir2(V.pos.x, V.pos.z, A.pos.x, A.pos.z); else { _dx = 0; _dz = 1; } // out of the guard, at the attacker
    const dx = _dx, dz = _dz;
    // the guard takes it: the pane of force shows, whole, and throws off splinters of itself. Nothing like the star of a clean hit
    P(K_GUARD, M_BILL, x, y, z, 0, 0, 0, 0.34, 25, 29, GUARD, 1.5, 0, 0, rr(-0.3, 0.3), 0, 0.62, 0, 0.35, 0, 0, 0, 0, 6);
    for (let i = 0, n = cnt(12); i < n; i++) {
      const s = i & 1 ? 1 : -1, sp = rr(20, 60), sz = rr(2, 4.6);
      P(KL_SHARD, M_BILL, x + rr(-2, 2), y + rr(-7, 7), z + rr(-2, 2), dx * sp * 0.6 + dz * s * sp * 0.6, rr(-10, 34), dz * sp * 0.6 - dx * s * sp * 0.6, rr(0.3, 0.6), sz, sz * 0.5, GUARD, 1.3, 1.5, 60, rnd() * TAU, rr(-10, 10), rr(0.7, 1), 0, 0.4);
    }
    // sparks skid sideways off it instead of going through
    sparks(x, y, z, dz + dx * 0.4, 0.2, -dx + dz * 0.4, cnt(9), 40, 90, 0.35, GUARD, 0.9, 0.35, 40, 1.3);
    sparks(x, y, z, -dz + dx * 0.4, 0.2, dx + dz * 0.4, cnt(9), 40, 90, 0.35, GUARD, 0.9, 0.35, 40, 1.3);
    if (flashy()) P(K_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.09, 24, 12, GUARD, 1, 0, 0, 0.78, 0, 1, 0, 0.3, 0, 0, 0, 0, 12);
    if (V) st[V.id].blockK = 1;
  }
  /** Turned round: two crescents of gold sweep past each other, and the star. The loudest read in the set. */
  function goldTurn(x, y, z, s) {
    for (let k = 0; k < 2; k++) for (let j = 0; j < (FULL ? 2 : 1); j++) P(K_ARC, M_BILL, x, y, z, 0, 0, 0, 0.3 + 0.08 * j, s * (1.3 - 0.4 * j), s * (2.2 - 0.5 * j), j ? STARY : GOLD, 1.25, 0, 0, 0.7 + k * Math.PI + j * 0.5, 9 - 3 * j, 1, 0, 0.35, 0, j * 0.03, 0, 0, 9);
    sparks(x, y, z, 0, 0.35, 0, cnt(26), 50, 130, 1.4, GOLD, 1.1, 0.5, 50, 1.4);
    crack(x, y, z, s, GOLD, DANGER, 13);
    if (flashy()) P(K_GLINT, M_BILL, x, y, z, 0, 0, 0, 0.16, s * 3, s * 1.2, GOLD, 1.2, 0, 0, 0.5, -1.4, 1, 0, 0.3, 0, 0, 0, 0, 12);
    flashLight(x, y, z, GOLD, 9, 0.3);
  }
  function fxReversal(e) {
    const D0 = fighter(e.who), A = fighter(e.target);
    if (D0 && A) dir2(D0.pos.x, D0.pos.z, A.pos.x, A.pos.z); else { _dx = 0; _dz = 1; }
    blades(e.x, e.y, e.z, _dx, 0.2, _dz, cnt(9), 130, 0.6, GOLD, 1.3, 0.24); // back where it came from
    goldTurn(e.x, e.y, e.z, 20);
  }
  function fxStagger(e) {
    const f = fighter(e.who);
    if (!f) return;
    headPos(f, _a);
    for (let i = 0; i < 3; i++) {
      const a = rnd() * TAU, o = rr(8, 16);
      P(KL_STAR, M_BILL, _a.x, _a.y + 3, _a.z, Math.cos(a) * o, rr(16, 28), Math.sin(a) * o, rr(0.5, 0.75), 3.6, 1.8, STARY, 1.2, 0.6, 50, rnd() * TAU, rr(-8, 8));
    }
    for (let i = 0; i < cnt(5); i++) P(K_DROP, M_VEL, _a.x, _a.y, _a.z, rr(-22, 22), rr(6, 26), rr(-22, 22), rr(0.5, 0.8), 0.9, 0.6, WATER, 0.9, 0.3, 70, 0, 0, 1.8); // (spit and sweat)
  }
  function fxStunStart(e) {
    const f = fighter(e.who);
    if (!f) return;
    headPos(f, _a);
    crack(_a.x, _a.y + 3, _a.z, 11, STARY, GOLD, 9);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P(KL_STAR, M_BILL, _a.x, _a.y + 4, _a.z, Math.cos(a) * 26, 14, Math.sin(a) * 26, 0.5, 3, 1.4, STARY, 1.2, 1, 40, a, rr(-9, 9)); }
    st[f.id].stunT = 0;
  }
  function fxGuardBreak(e) {
    const f = fighter(e.who);
    if (!f) return;
    chest(f, _a);
    // the pane goes: every piece of it thrown out, and red behind it
    for (let i = 0, n = cnt(26); i < n; i++) {
      const a = i / n * TAU, sp = rr(24, 74), sz = rr(2, 6);
      P(i % 3 ? KL_SHARD : K_SHARD, M_BILL, _a.x + Math.cos(a) * 5, _a.y + rr(-8, 8), _a.z + Math.sin(a) * 5, Math.cos(a) * sp, rr(0, 48), Math.sin(a) * sp, rr(0.6, 1.1), sz, sz * 0.6, i % 3 ? GUARD : GLASS, 1.2, 1.2, 62, rnd() * TAU, rr(-10, 10), rr(0.7, 1.1), 0, 0.5);
    }
    sparks(_a.x, _a.y, _a.z, 0, 0.4, 0, cnt(16), 40, 100, 1.4, DANGER, 1, 0.45, 50, 1.4);
    crack(_a.x, _a.y, _a.z, 24, DANGER, GUARD, 13);
    flashLight(_a.x, _a.y, _a.z, DANGER, 7, 0.3);
  }

  // ---- slams and landings ----
  let lastSlamT = -9, lastSlamX = 0, lastSlamZ = 0;
  function waterBurst(x, z, w) {
    ctx.fx.waterImpact(x, z, Math.min(3, 1 + Math.round(w * 2)), 'stomp'); // the level's own splash, ripple and sound
    // sheets of water thrown up, the tall one last to go, others leaning away round it; spray, drops, foam running out
    ripple(x, z, 8, 60 + 50 * w, 1.6, 7 + 3 * w, 0.75, WATER);
    dustRing(x, z, cnt(14), 7, 18, 44, 6, 17, 1.5, STEAM, 0.5);
    const n = FULL ? 7 : 4;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(), r = rr(8, 17) * (0.7 + w * 0.5); spout(x + Math.cos(a) * r, z + Math.sin(a) * r, rr(16, 30) * (0.7 + w * 0.6), rr(0.7, 1), rr(1, 1.4), WATER, 0.9, rr(0.02, 0.18)); }
    spout(x, z, 40 + 40 * w, 0.62, 1.7, WATER, 1);
    spout(x + rr(-3, 3), z + rr(-3, 3), 28 + 28 * w, 0.95, 1.35, FROST, 0.9, 0.05);
    spray('tide', x, 1.5, z, cnt(24 + 20 * w), 60 + 26 * w, 1.6, SEA);
    P(E_BURST, M_BILL, x, 5, z, 0, 0, 0, 0.35, 20 + 12 * w, 34 + 20 * w, PALE, 0.9, 0, 0, rnd() * TAU, 0, 1, 0, 0.4, 0, 0, 14, 50);
  }
  /** The street gives under f, as long as f is, from its feet to its head: (x, z) is its middle; w, late as below. Not in the ring, nor
   *  on water or a deck (groundFall.js). True: there is a hollow. */
  function hollow(f, x, z, w, late) {
    const y = f.root.rotation.y, sn = Math.sin(y) * f.hc, cs = Math.cos(y) * f.hc;
    if (late) { x -= sn; z -= cs; } // (it still stands on its feet there)
    st[f.id].bed = late ? null : { x: x - sn, z: z - cs, px: x - sn, pz: z - cs, t: T, w };
    return bodyFalls(ctx.world, x + sn, z + cs, x - sn, z - cs, f.hc * 2, late ? ctx.world.time + late : undefined, Math.min(1.45, w * 0.95));
  }
  /** Thrown down, it slides on over its back: it takes the hollow along, to where it comes to rest. (Measured at its head: it slews round.) */
  function plough(f, s, dt) {
    const L = s.bed, p = f.root.position, r = f.root.rotation;
    if (!L || dt <= 0) return;
    if (T - L.t > 2.5 || r.x > -1 || p.y > f.lieY + 9) { s.bed = null; return; } // (at rest, on its feet, or in someone's arms)
    const hx = p.x - Math.sin(r.y) * f.hc * 2, hz = p.z - Math.cos(r.y) * f.hc * 2, far = Math.hypot(hx - L.x, hz - L.z), v = Math.hypot(hx - L.px, hz - L.pz) / dt;
    L.px = hx; L.pz = hz;
    if (p.y < f.lieY + 0.6 && (far > 6 || (far > 1.5 && v < 6))) hollow(f, p.x - Math.sin(r.y) * f.hc, p.z - Math.cos(r.y) * f.hc, Math.max(0.55, L.w * 0.75)); // (shallower as it slows)
  }
  /** A body hits the ground at (x, z). w: 0.2 (stumble) .. 1 (press slam) .. 1.6 (finisher). f: whose, if the ground is to take its
   *  shape; late: s until its back is down. */
  function fxSlam(x, z, w, col, opts = 0, f = null, late = 0) {
    if (T - lastSlamT < 0.15 && Math.hypot(x - lastSlamX, z - lastSlamZ) < 16) return; // knockdown + throw:land of one fall
    lastSlamT = T; lastSlamX = x; lastSlamZ = z;
    if (ctx.isWater(x, z)) { waterBurst(x, z, Math.min(1.3, w)); return; }
    const R = 12 + 18 * w, w1 = Math.min(1.25, w);
    // the floor: broken where the body came down, glowing in its cracks for a moment, and thrown into a wave right across the ring
    if (w > 0.35) {
      const rot = rnd() * TAU;
      if (!f || !hollow(f, x, z, w, late)) D(x, z, R * 2.3, CHAR, 0.95, CRACK_LIFE, rot); // (painted, where nothing can give)
      embered(x, z, R * 2.3, 1.1 + w, col, 1.1, rot);
    }
    ripple(x, z, Math.min(16, R * 0.5), Math.min(52, R * (1.7 + 0.8 * w1)), 0.6 + 0.3 * w1, 5 + 2.5 * w1, 0.55 + 0.35 * w1);
    if (FULL && w > 0.7) ripple(x, z, 12, 48, 0.9, 6, 0.45, WHITE, 0.24);
    // dust: a skirt that rolls out flat, and a slower cloud that stays round the body
    dustRing(x, z, cnt(9 + 13 * w), R * 0.55, 26 + 24 * w, 48 + 42 * w, 4 + 2 * w, 11 + 7 * w, 1.1 + 0.5 * w, DUST, 0.72);
    if (w > 0.6) dustRing(x, z, cnt(7 * w), R * 0.7, 5, 14, 6, 15 + 5 * w, 1.9 + 0.5 * w, DUST, 0.5);
    // the dirt under the mat comes up in spouts round the body, boards and stones with it
    for (let i = 0, n = cnt(5 + 7 * w); i < n; i++) {
      const a = i / n * TAU + rr(-0.25, 0.25), r = R * rr(0.55, 1);
      dirt(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a), Math.sin(a), 22 + 22 * w, 2.4 + 1.4 * w, rr(0, 0.06));
    }
    rocks(x, 0.8, z, cnt(9 + 18 * w), 22 + 16 * w, 42 + 28 * w, EARTH, 0.7, 2.6 + 0.9 * w);
    splinters(x, 0.8, z, cnt(4 + 9 * w), 24 + 14 * w, 46 + 24 * w, BOARD, 1.8, 4.8 + 1.2 * w);
    if (FULL && w > 0.7) bombs(x, 1, z, Math.round(2 + 2 * w), 26 + 14 * w, 44 + 18 * w, EARTH, 2.2 + 0.5 * w, DUST);
    // light: a flat star under the body, sparks skimming away along the floor, a front that runs ahead of the dust
    P(K_HIT, M_FLAT, x, 0.45, z, 0, 0, 0, 0.26, R * 2.3, R * 3, col, 1.1, 0, 0, rnd() * TAU, 0, 1, 0, 0.7, 0, 0, 15);
    front(x, z, R * 0.35, R * 1.7, 0.36 + 0.1 * w1, col, 1.1, 2 + 1.2 * w1, 0.02);
    for (let i = 0, n = cnt(10 + 14 * w); i < n; i++) { const a = rnd() * TAU, sp = rr(50, 90 + 60 * w); P(K_SPARK, M_VEL, x + Math.cos(a) * 4, 1.2, z + Math.sin(a) * 4, Math.cos(a) * sp, rr(4, 26), Math.sin(a) * sp, rr(0.25, 0.55), rr(0.7, 1.3), 0.4, col, 1.3, 1.8, 50, 0, 0, rr(7, 11), 0, 0.3); }
    crack(x, 4 + 3 * w1, z, 12 + 14 * w1, col, col, 13);
    if (w > 0.6) { flashLight(x, 7, z, col, 7 + 6 * w1, 0.35); if (w > 0.8 && ctx.world && ctx.world.bend) ctx.world.bend(_a.set(x, 1, z), R * 2.4, 0.007 + 0.006 * w1, 0.5); }
    if (opts === 1) { // diving splash: a second, wider, lazier ring
      dustRing(x, z, cnt(18), R, 50, 70, 6, 16, 1.6, DUST, 0.6);
      front(x, z, R, R * 2.8, 0.6, col, 0.9, 3, 0.08);
    }
  }

  // ---- throws, whips, buildings, ropes ----
  function startTrail(f, type, by, dx = 0, dz = 0) {
    const tr = st[f.id].trail;
    tr.on = true; tr.type = type; tr.dx = dx; tr.dz = dz; tr.t = 0; tr.acc = 0; tr.dacc = 0; tr.by = by || 'player';
    tr.px = f.pos.x; tr.py = f.pos.y; tr.pz = f.pos.z;
    for (const q of tr.paths) q.on = false;
  }
  function fxLaunch(e) {
    const V = fighter(e.target);
    if (!V) return;
    const col = colOf(e.who), own = st[V.id].trail.on && st[V.id].trail.type === 'sig';
    startTrail(V, own ? 'sig' : e.type, e.who, e.dirX, e.dirZ);
    // thrown: hard lines off it both ways, dust kicked up where its feet leave
    if (Math.hypot(e.dirX, e.dirZ) > 0.1) { blades(e.x, e.y, e.z, e.dirX, 0.25, e.dirZ, cnt(10), 120, 0.45, col, 1.5, 0.26); blades(e.x, e.y, e.z, -e.dirX, 0.1, -e.dirZ, cnt(6), 70, 0.7, WHITE, 1, 0.2); }
    else blades(e.x, e.y, e.z, 0, -1, 0, cnt(10), 90, 0.6, col, 1.4, 0.26);
    sparks(e.x, e.y, e.z, e.dirX, 0.2, e.dirZ, cnt(10), 40, 90, 0.8, col, 0.9, 0.4, 40);
    if (e.y < 30) dustRing(V.pos.x, V.pos.z, cnt(7), 6, 14, 30, 4, 11, 0.9, DUST, 0.55);
    crack(e.x, e.y, e.z, 13, col, palOf(e.who).alt, 9);
  }
  const BONES = ['head', 'handL', 'handR', 'footL', 'footR'];
  function tickTrail(f, s, dt) {
    const tr = s.trail;
    if (!tr.on || dt <= 0) return;
    tr.t += dt;
    const p = f.pos, big = tr.type === 'finisher', held = big || tr.type === 'sig';
    let vx = (p.x - tr.px) / dt, vy = (p.y - tr.py) / dt, vz = (p.z - tr.pz) / dt;
    tr.px = p.x; tr.py = p.y; tr.pz = p.z;
    const sp = Math.hypot(vx, vy, vz);
    if (tr.t > 6 || (tr.t > 0.25 && f.state !== 'airborne' && !held)) { tr.on = false; return; } // a whip ends without throw:land
    // the streaks: drawn out behind its head, hands and feet, so the whole arc of the throw can be read off the picture
    const col = colOf(tr.by), alt = palOf(tr.by).alt;
    for (let i = 0; i < (FULL ? 5 : 3); i++) {
      const b = f.bones && f.bones[BONES[i]];
      if (!b) continue;
      b.getWorldPosition(_d);
      streak(tr.paths[i], _d.x, _d.y, _d.z, dT, (big ? 5.2 : 3.6) * (i ? 0.85 : 1.2), big ? 0.42 : 0.3, i & 1 ? alt : col, 1.1);
    }
    if (sp < 12) return;
    const inv = 1 / sp;
    vx *= inv; vy *= inv; vz *= inv;
    // and a few hard lines of air shed off it
    tr.acc += dt * (FULL ? 26 : 12) * Math.min(1.5, sp / 60);
    while (tr.acc >= 1) {
      tr.acc -= 1;
      const a = rnd() * TAU, r = rr(4, f.radius), h = rr(4, f.height * 0.9);
      P(K_SPARK, M_VEL, p.x + Math.cos(a) * r, p.y + h, p.z + Math.sin(a) * r, vx * sp * 0.75, vy * sp * 0.75, vz * sp * 0.75, rr(0.16, 0.28), rr(0.5, 1), 0.3, rnd() < 0.5 ? PALE : col, 1, 2, 0, 0, 0, rr(12, 20), 0.2, 0.4);
    }
    if (big && FULL) { // a falling star: its own light burns off behind it
      chest(f, _a);
      tr.dacc += dt * 26;
      while (tr.dacc >= 1) { tr.dacc -= 1; wisp(_a.x + rr(-6, 6), _a.y + rr(-5, 5), _a.z + rr(-6, 6), -vx * 14, -vy * 14, -vz * 14, rr(0.28, 0.45), rr(9, 14), 5, rnd() < 0.3 ? alt : col, 0.85); }
    } else if (p.y < 3) { // on the ground (an Irish whip, a skid): dust thrown up behind the feet and a grind of sparks
      tr.dacc += dt * (FULL ? 22 : 10);
      while (tr.dacc >= 1) {
        tr.dacc -= 1;
        const ox = rr(-6, 6), oz = rr(-6, 6);
        if (ctx.isWater(p.x, p.z)) spout(p.x + ox, p.z + oz, rr(8, 15), 0.9, 0.7, WATER, 0.9);
        else {
          dust(p.x + ox, 2.4, p.z + oz, -vx * 12 + rr(-5, 5), rr(5, 13), -vz * 12 + rr(-5, 5), rr(0.7, 1.2), 4, rr(9, 14), DUST, 0.66);
          sparks(p.x + ox, 0.8, p.z + oz, -vx, 0.5, -vz, 2, 24, 64, 0.6, SPARK, 0.8, 0.32, 60, 1.3);
        }
      }
    }
  }
  function fxBuilding(e) {
    const V = fighter(e.who);
    let dx = 0, dz = 0;
    if (V && st[V.id].trail.on) { dx = st[V.id].trail.dx; dz = st[V.id].trail.dz; }
    if (Math.hypot(dx, dz) < 0.1) { dx = 0; dz = 0; }
    wallBurst(e.x, Math.max(6, e.y), e.z, dx, dz, colOf(e.by || e.who), e.destroyed ? 1 : 0.6);
  }
  /** A wall gives way at (x, y, z) and comes out along (dx, dz): dust blown through ahead of it, blocks, bars and glass, sparks. */
  function wallBurst(x, y, z, dx, dz, col, big) {
    const nx = -dz, nz = dx;
    for (let i = 0; i < cnt(15 * big); i++) {
      const a = rnd() * TAU, r = rr(3, 13) * big, ox = nx * Math.cos(a) * r, oz = nz * Math.cos(a) * r, oy = Math.sin(a) * r, sp = rr(12, 60);
      dust(x + ox * 0.5, y + oy * 0.5, z + oz * 0.5, dx * sp + ox * 2, oy * 1.4 + rr(-2, 8), dz * sp + oz * 2, rr(1, 1.8), 6, rr(14, 24), CONCRETE, 0.75);
    }
    bits(K_ROCK, x, y, z, dx * 0.9, dz * 0.9, cnt(26 * big), 8, 60, 0, 42, CONCRETE, 0.8, 4.2, 1.9);
    bits(K_PLANK, x, y, z, dx, dz, cnt(9 * big), 6, 56, 4, 40, STEEL, 1.6, 4.4, 1.7, 0.16, 0.34); // (bars, window frames)
    bits(K_SHARD, x, y + 3, z, dx, dz, cnt(20 * big), 10, 70, 0, 46, GLASS, 0.9, 3, 1.4);
    for (let i = 0; i < cnt(7 * big); i++) P(K_GLINT, M_BILL, x + rr(-9, 9), y + rr(-8, 12), z + rr(-9, 9), dx * rr(20, 60), rr(-6, 14), dz * rr(20, 60), rr(0.12, 0.26), rr(5, 10), 2, GLASS, 1, 0, 0, rnd(), 2, 1, 0, 0.2, 0, rnd() * 0.35); // (panes catching the sun as they turn)
    sparks(x, y, z, dx, 0.2, dz, cnt(14), 50, 120, 0.7, SPARK, 1, 0.5, 50, 1.4);
    crack(x, y, z, 20 * big + 6, col, col, 13);
    flashLight(x, y, z, col, 7, 0.3);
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
    // (the arena flashes and bends the cable itself: these are the sparks it throws under load, and the thrum running out along it)
    for (let i = 0; i < A.ropeY.length; i++) {
      const y = A.ropeY[i];
      sparks(e.x, y, e.z, -az, 0.5, ax, cnt(6 + 7 * k), 24, 74, 0.9, SPARK, 0.9, 0.45, 50, 1.4);
      for (let s = -1; s <= 1; s += 2) P(K_SPARK, M_VEL, e.x + ax * s * 4, y, e.z + az * s * 4, ax * s * 150, 0, az * s * 150, rr(0.16, 0.24), 1.5, 0.5, PALE, 1.1, 1, 0, 0, 0, 9, 0, 0.4);
      P(E_BURST, M_BILL, e.x, y, e.z, 0, 0, 0, 0.28, 9 + 5 * k, 13 + 7 * k, SPARK, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.5, 0, i * 0.02, 18, 48);
    }
    P(K_ARC, M_BILL, e.x, A.ropeY[1], e.z, 0, 0, 0, 0.24, 20, 36, colOf(e.who), 0.9, 0, 0, rnd() * TAU, 2, 1, 0, 0.3);
  }
  function fxRopeSnap(e) {
    const A = W.arena && W.arena.info;
    if (!A || !ropeLine(e.side)) return;
    const x0 = _rx0, z0 = _rz0, x1 = _rx1, z1 = _rz1;
    // (the arena whips the cable halves: mine is the crack at the break, light running off along each half, and the turnbuckles)
    for (let i = 0; i < A.ropeY.length; i++) {
      const y = A.ropeY[i];
      crack(e.x, y, e.z, 11, PALE, SPARK, 9, i * 0.04);
      for (let k = -1; k <= 1; k += 2) for (let j = 0; j < cnt(6); j++) {
        const dx = (x1 - x0) * k, dz = (z1 - z0) * k, l = Math.hypot(dx, dz) || 1, sp = rr(90, 200);
        P(K_SPARK, M_VEL, e.x, y, e.z, dx / l * sp + rr(-16, 16), rr(-6, 30), dz / l * sp + rr(-16, 16), rr(0.3, 0.55), rr(0.8, 1.6), 0.3, rnd() < 0.5 ? PALE : SPARK, 1.4, 1.8, 40, 0, 0, rr(8, 13));
      }
    }
    // turnbuckles let go at both posts
    for (let k = 0; k < 2; k++) {
      const px = k ? x1 : x0, pz = k ? z1 : z0;
      dir2(px, pz, A.cx, A.cz);
      for (let i = 0; i < A.ropeY.length; i++) {
        const y = A.ropeY[i];
        bits(K_PLANK, px, y, pz, _dx, _dz, cnt(4), 6, 34, 10, 46, STEEL, 1.1, 2.8, 1.6, 0.4, 1);
        sparks(px, y, pz, _dx, 0.5, _dz, cnt(9), 30, 90, 0.9, SPARK, 1, 0.5, 60, 1.4, 0.05);
        P(E_BURST, M_BILL, px, y, pz, 0, 0, 0, 0.3, 11, 17, SPARK, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.5, 0, 0.12, 16, 50);
      }
    }
    flashLight(e.x, A.ropeY[1], e.z, WHITE, 6, 0.25);
  }

  // ---- state and meter effects (per frame) ----
  /** It catches light: a crack at its chest, tongues of its own colour up round its feet, streams torn upward, the dust blown flat. */
  function igniteAura(f, colour = null) {
    const p = f.pos, col = colour || colOf(f.id), alt = colour ? STARY : palOf(f.id).alt, elem = colour && elemOf(f) !== 'storm' ? 'atom' : elemOf(f), dry = elem === 'storm' || elem === 'metal';
    const R = f.radius + 4;
    dustRing(p.x, p.z, cnt(14), R * 0.6, 30, 56, 4, 12, 1, DUST, 0.6);
    embered(p.x, p.z, R * 3, 1, col, 0.9);
    ripple(p.x, p.z, R * 0.6, 44, 0.6, 5, 0.5);
    front(p.x, p.z, R * 0.7, 46, 0.42, col, 1.1, 3);
    // (each kaiju's own: fire on some, arcs on Tridon and Ferrumaw, frost, water, crystal light, green shoots)
    if (dry) for (let i = 0; i < cnt(9); i++) { const a = rnd() * TAU, r = rr(6, 13), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; bolt(x, 0.6, z, x + rr(-5, 5), rr(10, 28), z + rr(-5, 5), 3, 2.5, 2.2, i % 2 ? alt : col, 1.2, 0.18, rr(0, 0.3)); }
    else if (elem === 'atom' || elem === 'magma') licks(p.x, p.z, R * 0.6, R * 1.5, 0.6, cnt(13), 13, col);
    else { burnUp(elem, p.x, 8, p.z, cnt(9), 12, R, col, alt); spray(elem, p.x, 2, p.z, cnt(12), 50, 1.2, col); }
    for (let i = 0; i < (FULL ? 4 : 2); i++) { const a = i / 4 * TAU + rnd(), r = R * 1.15; column(p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r, rr(24, 42), 3, 5, rr(0.45, 0.7), i & 1 ? alt : col, 1, 6, rnd() * 0.1, Math.cos(a) * 7, Math.sin(a) * 7); }
    for (let i = 0; i < cnt(22); i++) { const a = rnd() * TAU, r = rr(5, R * 1.2); P(K_SPARK, M_VEL, p.x + Math.cos(a) * r, rr(1, 14), p.z + Math.sin(a) * r, Math.cos(a) * rr(2, 14), rr(40, 100), Math.sin(a) * rr(2, 14), rr(0.4, 0.8), rr(0.7, 1.3), 0.3, rnd() < 0.35 ? alt : col, 1.3, 1.4, 20, 0, 0, 8, 0, 0.3); }
    chest(f, _a);
    if (flashy()) P(K_GLINT, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.12, 52, 26, col, 1, 0, 0, 0.1, 0, 1, 0, 0.3, 0, 0, 0, 0, 12);
    P(E_BURST, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.32, 34, 56, col, 0.9, 0, 0, rnd() * TAU, 0, 1, 0, 0.4, 1, 0, 20, 46);
    burnUp(elem, _a.x, _a.y - 2, _a.z, cnt(5), 13, R, col, alt);
    flashLight(_a.x, _a.y + 8, _a.z, col, 8, 0.45);
  }
  function tickFighter(f, s, dt) {
    const p = f.pos, col = colOf(f.id), alt = palOf(f.id).alt, elem = elemOf(f);
    // -- momentum: light smouldering round its feet that grows with the meter, and a blaze when it is full
    const m = Math.min(1, Math.max(0, f.momentum / 100));
    const full = m >= 0.995;
    if (full && !s.full && dt > 0) igniteAura(f);
    s.full = full;
    if ((m > 0.4 || full) && f.state !== 'ko') {
      const k = full ? 1 : (m - 0.4) / 0.6, pulse = full ? 0.8 + 0.2 * Math.sin(T * 9) : 1, R = f.radius + 5;
      LV(K_FRONT, M_FLAT, p.x, 0.4, p.z, R * 2.5, col, (full ? 1.05 : 0.45 + 0.4 * k) * pulse, T * (full ? 1.2 : 0.4), 1, 0, 1, 0, full ? 3.2 : 1.2 + k, 8);
      if (full) LV(KL_CRACK, M_FLAT, p.x, 0.35, p.z, R * 2.7, col, 0.72 * pulse, 0.6, 1, 0, 1, 0, 0.1, 0, 1);
      const dry = elem === 'storm' || elem === 'metal';
      s.auraAcc += dt * (full ? 26 : 9 * k) * (FULL ? 1 : 0.45);
      while (s.auraAcc >= 1) {
        s.auraAcc -= 1;
        // (round its feet and behind its outline, low: the body itself stays clear)
        const a = rnd() * TAU, r = R * rr(0.72, 1.02), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, c = rnd() < 0.3 ? alt : col, big = full ? 1 : 0.6;
        if (rnd() < 0.45) { P(K_SPARK, M_VEL, x, p.y + rr(0.5, 10), z, rr(-3, 3), rr(12, 34) * big, rr(-3, 3), rr(0.5, 1), rr(0.6, 1.2) * big, 0.3, c, 1.2, 0.4, -4, 0, 0, 8, 0.1, 0.3); continue; }
        if (dry) { const y = p.y + rr(0.5, full ? 18 : 8), l = rr(4, 9) * big; bolt(x, y, z, x - Math.sin(a) * l * 0.6, y + rr(2, 8), z + Math.cos(a) * l * 0.6, 2, 1.6, 1.6, c, 1.1, 0.12); }
        else if (elem === 'atom' || elem === 'magma') flare(x, p.y, z, 0, rr(2, 6), 0, rr(0.4, 0.7), rr(6, 10) * big * (full ? 1.2 : 1), c, 1);
        else burnUp(elem, x, p.y + rr(2, 7), z, 1, rr(6, 9) * big, 2, col, alt);
      }
    }
    // -- exhaustion: steam off the head and shoulders, sweat falling
    if (f.stamina <= 0.5) s.exhausted = true; else if (f.stamina > f.maxStamina * 0.3) s.exhausted = false;
    if (s.exhausted && f.state !== 'ko') {
      s.steamAcc += dt * (FULL ? 9 : 4);
      while (s.steamAcc >= 1) {
        s.steamAcc -= 1;
        headPos(f, _a);
        smoke(_a.x + rr(-5, 5), _a.y + rr(-3, 4), _a.z + rr(-5, 5), rr(-2, 2), rr(7, 13), rr(-2, 2), rr(1, 1.5), 3, rr(7, 11), STEAM, 0.42);
        P(K_DROP, M_VEL, _a.x + rr(-6, 6), _a.y - 1, _a.z + rr(-6, 6), rr(-5, 5), rr(-4, 5), rr(-5, 5), 0.8, 0.9, 0.7, WATER, 0.9, 0, 55, 0, 0, 1.9);
      }
    }
    // -- dizzy: stars circling the head for as long as the state lasts, each with its own short tail
    if (f.state === 'stunned') {
      s.stunT += dt;
      anchor(f, 'crown', _a);
      const cy = _a.y + 1.5, n = 5, sr = f.key === 'tridon' ? 9 : 7.5;
      for (let i = 0; i < n; i++) {
        const a = T * 3.6 + i / n * TAU, y = cy + Math.sin(a * 2 + i) * 0.9;
        for (let j = 1; j < 4; j++) { const b = a - j * 0.13; LV(K_SPARK, M_VEL, _a.x + Math.cos(b) * sr, y, _a.z + Math.sin(b) * sr, 1.6 - 0.35 * j, STARY, 0.9 - 0.2 * j, 0, 3.4, -Math.sin(b) * 60, 0, Math.cos(b) * 60); }
        LV(KL_STAR, M_BILL, _a.x + Math.cos(a) * sr, y, _a.z + Math.sin(a) * sr, 5, STARY, 1.2, a * 1.7);
      }
    }
    // -- guard up: a pane of force in front of the body, flaring when it soaks a hit
    s.blockK = Math.max(0, s.blockK - dt * 3.5);
    if (f.state === 'blocking') {
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      // (a billboard, not a plane across the facing: the fight camera is side-on and would see that edge-on)
      const gx = p.x + fx * f.radius * 0.95, gy = p.y + f.height * 0.55, gz = p.z + fz * f.radius * 0.95;
      LV(K_GUARD, M_BILL, gx, gy, gz, 27, GUARD, 0.62 + 0.07 * Math.sin(T * 12) + 0.8 * s.blockK, 0.12 * Math.sin(T * 1.3), 0.52);
    }
    // -- strike telegraph: light gathers on the striking hand until contact, and the hand draws its swing through the air
    const te = s.tele;
    if (te.on || te.after > 0) {
      if (te.on) te.t += dt; else te.after -= dt;
      const k = te.on ? te.t / te.dur : 1;
      if (te.on && (k >= 1 || f.helpless)) { te.on = false; te.after = f.helpless ? 0 : 0.12; }
      const late = k > 0.7, sz = te.heavy ? 1 : 0.55;
      for (let h = 0; h < (te.both ? 2 : 1); h++) {
        anchor(f, te.both ? (h ? 'handL' : 'handR') : te.hand, _a);
        if (dt > 0 && k > 0.45) streak(te.paths[h], _a.x, _a.y, _a.z, dT, te.heavy ? 5.5 : 3.2, te.heavy ? 0.24 : 0.17, col, 1.15); else te.paths[h].on = false;
        if (!te.on) continue;
        LV(K_GLINT, M_BILL, _a.x, _a.y, _a.z, (9 + 13 * k) * sz, late ? alt : col, 0.7 + 0.3 * k, 0.25 * Math.sin(T * 9), 1, 0, 1, 0, 0, 0, 5);
        if (!te.heavy) continue;
        LV(E_WISP, M_BILL, _a.x, _a.y, _a.z, 13 + 5 * k, late ? DANGER : col, 0.6 + 0.4 * k, -T * 5, 1, 0, 1, 0, (T * 40) % 63, (T * 40) % 63);
        // (drawn in from round the fist, closer and closer)
        for (let j = 0; j < 4; j++) { const q = (te.t * 3.2 + j / 4) % 1, a = j * 2.4 + Math.floor(te.t * 3.2 + j / 4) * 1.9, r = 15 * (1 - q); LV(K_SPARK, M_VEL, _a.x + Math.cos(a) * r, _a.y + Math.sin(a * 1.7) * r, _a.z + Math.sin(a) * r, 1.3, late ? DANGER : col, 1.1 * q, 0, 5, -Math.cos(a) * 60, -Math.sin(a * 1.7) * 60, -Math.sin(a) * 60); }
      }
    }
    tickTrail(f, s, dt);
    // -- the body itself: look.js's rim glow in the kaiju's colour (a uniform write)
    // look.js adds col * k * (0.05 + 2.2 * rim^4): kept low all the same, so the model's form is never lost in
    // one colour and the read lives on the silhouette edge
    let g = full ? 0.2 + 0.06 * Math.sin(T * 9) : m > 0.4 ? 0.14 * (m - 0.4) / 0.6 : 0;
    if (te.on && te.heavy) g = Math.max(g, 0.28 * te.t / te.dur);
    if (fin.on && !fin.hit && fin.who === f.id) g = Math.max(g, Math.min(0.36, 0.2 + fin.t * 0.1));
    // (drama) fired up: the whole silhouette burns gold, pulsing, and gold fire streams up off it
    const cb = f.comebackPhase;
    if (cb) {
      g = Math.max(g, (cb === 'fire' ? 0.46 : 0.32) + 0.1 * Math.sin(T * 14));
      const elec = f.key === 'tridon'; // (Tridon: storm energy, never flame)
      s.cbAcc += dt * (FULL ? 30 : 11) * (elec ? 0.45 : 1);
      while (s.cbAcc >= 1) {
        s.cbAcc -= 1;
        const a = rnd() * TAU, r = f.radius * rr(0.8, 1.15), x = p.x + Math.cos(a) * r, y = p.y + rr(0, 20), z = p.z + Math.sin(a) * r;
        if (elec) bolt(x, y, z, x + Math.cos(a) * rr(3, 7), y + rr(3, 9), z + Math.sin(a) * rr(3, 7), 2, 1.6, 1.8, GOLD, 1.2, 0.12);
        else if (rnd() < 0.5) flare(x, y * 0.6, z, 0, rr(6, 14), 0, rr(0.35, 0.6), rr(6, 10), GOLD, 1);
        else P(K_SPARK, M_VEL, x, y, z, rr(-4, 4), rr(24, 60), rr(-4, 4), rr(0.4, 0.8), rr(0.7, 1.3), 0.3, rnd() < 0.4 ? STARY : GOLD, 1.3, 0.8, 0, 0, 0, 8, 0, 0.3);
      }
    }
    if (f.state === 'ko') g = 0;
    let hex = cb ? 0xffb030 : palOf(f.id).glow.getHex();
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
    LV(K_GLINT, M_BILL, x, y, z, rr(9, 17), SPARK, rr(0.7, 1.1), rr(-0.3, 0.3), 1, 0, 1, 0, 0, 0, 8);
    lockAcc += dt * (FULL ? 46 : 20);
    dir2(a.pos.x, a.pos.z, b.pos.x, b.pos.z);
    while (lockAcc >= 1) {
      lockAcc -= 1;
      const side = rnd() < 0.5 ? 1 : -1; // sprays out sideways from the clinch, never into either body
      sparks(x, y, z, -_dz * side, 0.5, _dx * side, 1, 30, 84, 0.7, rnd() < 0.3 ? STARY : SPARK, 0.95, 0.45, 70, 1.4);
      if (rnd() < 0.09) P(E_BURST, M_BILL, x + rr(-3, 3), y + rr(-4, 4), z + rr(-3, 3), 0, 0, 0, 0.24, rr(8, 13), 16, SPARK, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.5, 0, 0, 18, 48, 6);
      if (rnd() < 0.12) { const f = rnd() < 0.5 ? a : b; hide(f, x, y, z, -_dz * side, _dx * side, 1, 0.8); }
    }
  }
  // Power telegraphs: the threatened ground, drawn so the timing reads (an inner front closes on the rim)
  const teles = [0, 1, 2].map(() => ({ on: false, t: 0, dur: 0, r: 0, x: 0, z: 0, who: 'rival', target: '' }));
  function tickTeles(dt) {
    for (let i = 0; i < teles.length; i++) {
      const t = teles[i];
      if (!t.on) continue;
      t.t += dt;
      const k = t.t / t.dur, f = fighter(t.who);
      if (k >= 1 || !f) { t.on = false; continue; }
      const col = colOf(t.who), urgent = k > 0.7 ? 0.7 + 0.3 * Math.sin(T * 40) : 1;
      _col.copy(col).lerp(DANGER, 0.9);
      if (t.r > 0) {
        LV(K_FRONT, M_FLAT, t.x, 0.5, t.z, t.r * 2.5, _col, 1.1 * urgent, T * 0.12, 1, 0, 1, 0, 3.4, 16);
        LV(K_FRONT, M_FLAT, t.x, 0.52, t.z, t.r * 2.5 * (0.15 + 0.85 * k), DANGER, 1, -T * 0.2, 1, 0, 1, 0, 2.4, 11, 0, 0.7);
        LV(KL_CRACK, M_FLAT, t.x, 0.45, t.z, t.r * 2.1, _col, 0.5 + 0.5 * k, i, 1, 0, 1, 0, 0.1, 0, 1);
        // flames on the rim: from the low fight camera a ring on the ground is a line, these stand up out of it
        for (let j = 0; j < 12; j++) {
          const a = j / 12 * TAU + T * 0.35, h = (8 + 13 * k) * (0.8 + 0.2 * Math.sin(T * 13 + j * 2.1));
          LV(E_FLARE, M_BILL, t.x + Math.cos(a) * t.r, h * 0.4, t.z + Math.sin(a) * t.r, h, _col, (0.75 + 0.35 * k) * urgent, 0, 0.7, 0, 1, 0, (T * 42 + j * 11) % 63, (T * 42 + j * 11) % 63);
        }
        // a big radius puts the fight camera inside the disc, where the rim is behind it: waves keep running out
        // from the caster across the ground in view, quicker as the moment nears
        for (let j = 0; j < 3; j++) {
          const ph = (t.t * (1.2 + 1.6 * k) + j / 3) % 1;
          LV(K_FRONT, M_FLAT, t.x, 0.5, t.z, t.r * 2.5 * ph, _col, (1 - ph) * (0.9 + 0.4 * k), j, 1, 0, 1, 0, 2.6, 7, 0, 0.2 + j * 0.3);
        }
        // and the one in the way is marked where it stands: a reticle, and flames standing up round its feet
        const V = fighter(t.target);
        if (V && Math.hypot(V.pos.x - t.x, V.pos.z - t.z) < t.r + V.radius) {
          const q = V.pos, rr0 = (V.radius + 6) * (1.4 - 0.4 * k);
          LV(K_RETICLE, M_FLAT, q.x, 0.6, q.z, rr0 * 2.5, DANGER, (0.9 + 0.3 * k) * urgent, -T * 2);
          for (let j = 0; j < 8; j++) {
            const a = j / 8 * TAU - T * 1.2, h = (6 + 9 * k) * (0.8 + 0.2 * Math.sin(T * 15 + j * 1.7));
            LV(E_FLARE, M_BILL, q.x + Math.cos(a) * rr0, h * 0.4, q.z + Math.sin(a) * rr0, h, DANGER, (0.7 + 0.4 * k) * urgent, 0, 0.7, 0, 1, 0, (T * 45 + j * 9) % 63, (T * 45 + j * 9) % 63);
          }
        }
      } else {
        // a line: from the attacker's head toward its target, tightening
        const V = fighter(t.target) || f.opponent;
        headPos(f, _a);
        if (V) {
          chest(V, _b);
          LV(K_STREAM, M_BEAM, _a.x, _a.y, _a.z, (5 - 3 * k), _col, 0.6 + 0.4 * k * urgent, 0, 1, (_b.x - _a.x) * 1.9, (_b.y - _a.y) * 1.9, (_b.z - _a.z) * 1.9, 0, 0, 1);
        }
      }
      // and the tell on the attacker itself: its light gathering over its head
      anchor(f, 'crown', _a);
      LV(E_WISP, M_BILL, _a.x, _a.y, _a.z, 13 + 8 * k, col, 0.8, T * 3, 1, 0, 1, 0, (T * 36) % 63, (T * 36) % 63);
      LV(K_GLINT, M_BILL, _a.x, _a.y, _a.z, 16 + 20 * k, k > 0.7 ? DANGER : col, 0.8 + 0.3 * k, 0.3 * Math.sin(T * 5), 1, 0, 1, 0, 0, 0, 8);
    }
  }

  // ---- emitters (pyro, confetti, aftermath) ----
  const E_PYRO = 1, E_CONFETTI = 2, E_EMBERS = 3, E_SMOLDER = 4, E_ARCS = 5, E_STORM = 6, E_RAIL = 7, E_CAMERAS = 8;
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
        const c2 = e.mix ? e.col2 : STARY;
        if (!e.started) {
          e.started = true;
          // the gerb lights: a crack at its mouth, three jets of fire leaning apart, smoke rolling off
          crack(e.x, e.y + 2, e.z, 13, e.col, c2, 11);
          for (let j = -1; j <= 1; j++) column(e.x, e.y, e.z, (j ? 34 : 50) * lift, j ? 3 : 5, j ? 5 : 9, e.dur * (j ? 0.75 : 0.95), j ? c2 : e.col, 1.1, 7, Math.abs(j) * 0.06, j * 11 * lift, j * (i & 1 ? 9 : -9) * lift);
          for (let j = 0; j < cnt(4); j++) smoke(e.x + rr(-3, 3), e.y + rr(0, 4), e.z + rr(-3, 3), rr(-9, 9), rr(2, 9), rr(-9, 9), rr(1.2, 1.9), 4, rr(10, 15), STEAM, 0.45);
        }
        e.acc += dt * (FULL ? 62 : 24) * (1 - k * 0.6);
        while (e.acc >= 1) {
          e.acc -= 1;
          // (two saturated colours: it reads as colour against a bright sky)
          P(K_SPARK, M_VEL, e.x, e.y + 1, e.z, rr(-13, 13) * (e.mix ? 1.4 : 1), rr(50, 95) * lift, rr(-13, 13) * (e.mix ? 1.4 : 1), rr(0.7, 1.2) * (e.mix ? 1.3 : 1), rr(0.9, e.mix ? 2 : 1.6), 0.4, rnd() < 0.45 ? c2 : e.col, 1.4, 0.5, 60, 0, 0, rr(7, 11), 0, 0.4);
        }
        // crackle: glitter popping round the top of the arcs
        e.acc2 += dt * (FULL ? (e.mix ? 20 : 9) : 5) * (1 - k * 0.5);
        while (e.acc2 >= 1) {
          e.acc2 -= 1;
          const x = e.x + rr(-13, 13), y = e.y + rr(14, 42) * lift, z = e.z + rr(-13, 13);
          if (rnd() < 0.5) P(E_BURST, M_BILL, x, y, z, 0, -5, 0, rr(0.25, 0.4), rr(6, 11), rr(9, 14), rnd() < 0.5 ? c2 : e.col, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.4, 0, 0, 16, 54);
          else P(K_GLINT, M_BILL, x, y, z, 0, -4, 0, rr(0.1, 0.2), rr(8, 14), 3, rnd() < 0.5 ? c2 : e.col, 1, 0, 0, rnd(), 0, 1, 0, 0.2);
        }
        if (e.mix && k < 0.7 && ((e.t - dt) * 1.25 | 0) !== (e.t * 1.25 | 0)) column(e.x, e.y, e.z, 46 * lift, 4, 8, 0.7, c2, 1.1, 7, 0, rr(-6, 6), rr(-6, 6));
        if (FULL && rnd() < dt * 7) smoke(e.x + rr(-3, 3), e.y + rr(6, 26) * lift, e.z + rr(-3, 3), rr(-4, 4), rr(6, 12), rr(-4, 4), 1.9, 5, 13, STEAM, 0.34);
      } else if (e.kind === E_CONFETTI) {
        e.acc += dt * (FULL ? 50 : 20) * (k < 0.75 ? 1 : (1 - k) * 4);
        _long = true;
        while (e.acc >= 1) { e.acc -= 1; paper(e.x + rr(-e.r, e.r), e.y + rr(-8, 8), e.z + rr(-e.r, e.r), rr(-5, 5), rr(-13, -7), rr(-5, 5), 0, 0, e.col, 0); }
        _long = false;
      } else if (e.kind === E_EMBERS) {
        e.acc += dt * (FULL ? 34 : 13) * (1 - k);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r;
          P(K_SPARK, M_VEL, e.x + Math.cos(a) * r, rr(0.5, 4), e.z + Math.sin(a) * r, rr(-7, 7), rr(10, 30), rr(-7, 7), rr(1.1, 2.2), rr(0.7, 1.3), 0.3, e.col, 1.3, 0.5, -3, 0, 0, 7, 0.08, 0.3);
          if (rnd() < 0.16) flare(e.x + Math.cos(a) * r, 0, e.z + Math.sin(a) * r, 0, 2, 0, rr(0.6, 1.1), rr(3.5, 7) * (1 - 0.5 * k), e.col, 1);
        }
      } else if (e.kind === E_SMOLDER) {
        e.acc += dt * (FULL ? 9 : 4) * (1 - k * 0.7);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r;
          _col.copy(DUST).multiplyScalar(rr(0.25, 0.6));
          smoke(e.x + Math.cos(a) * r, 2.5, e.z + Math.sin(a) * r, rr(-2, 2), rr(8, 15), rr(-2, 2), rr(2, 3.2), 4, rr(12, 20), _col, 0.5);
        }
      } else if (e.kind === E_ARCS) {
        // residual charge crawling over the crater
        e.acc += dt * (FULL ? 12 : 5) * (1 - k);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r, a2 = a + rr(-1.2, 1.2), l = rr(8, 20);
          const x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
          bolt(x, 0.8, z, x + Math.cos(a2) * l, rr(0.8, 5), z + Math.sin(a2) * l, 3, 2.5, 2.6, e.col, 1.2, 0.14);
          if (rnd() < 0.4) sparks(x, 0.8, z, 0, 1, 0, cnt(4), 16, 44, 1, e.col, 0.7, 0.4, 60);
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
          bolt(_a.x + Math.cos(a) * r0, y0, _a.z + Math.sin(a) * r0, _a.x + Math.cos(a2) * r1, y1, _a.z + Math.sin(a2) * r1, 3, 2.5, 2.2, rnd() < 0.4 ? PALE : e.col, 1.3, 0.1);
        }
        e.acc2 += dt * (FULL ? 5 : 2.5);
        while (e.acc2 >= 1) {
          e.acc2 -= 1;
          const a = rnd() * TAU, x = f.pos.x + Math.cos(a) * rr(10, 22), z = f.pos.z + Math.sin(a) * rr(10, 22);
          bolt(_a.x + Math.cos(a) * f.radius * 0.6, f.pos.y + f.height * rr(0.2, 0.5), _a.z + Math.sin(a) * f.radius * 0.6, x, 0.5, z, 4, 4, 3, e.col, 1.4, 0.14);
          sparks(x, 0.8, z, 0, 1, 0, cnt(5), 20, 60, 1, PALE, 0.8, 0.4, 60);
        }
        LV(E_WISP, M_BILL, _a.x, _a.y, _a.z, f.radius * 2, e.col, 0.5 * (1 - k), T * 6, 1, 0, 1, 0, (T * 50) % 63, (T * 50) % 63);
      } else if (e.kind === E_STORM) {
        // charge: the sky finds the ground around the caster
        e.acc += dt * (FULL ? 5 : 2.5);
        while (e.acc >= 1) {
          e.acc -= 1;
          const a = rnd() * TAU, r = rr(18, e.r), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
          skyBolt(x, z, e.col, 0.8, 0);
        }
      } else if (e.kind === E_CAMERAS) {
        const A = W.arena && W.arena.info, L0 = A && A.stands;
        if (!L0 || !L0.length) { e.on = false; continue; }
        e.acc += dt * e.r * (1 - 0.6 * k);
        while (e.acc >= 1) {
          e.acc -= 1;
          // (its rows rise away from the ring)
          const q = L0[(rnd() * L0.length) | 0], u = rnd(), away = (q.z0 + q.z1) / 2 < A.cz ? 1 - u : u, y = 2.6 + (q.h || 10) * u, x = rr(q.x0, q.x1), z = q.z0 + (q.z1 - q.z0) * away;
          P(K_GLINT, M_BILL, x, y, z, 0, 0, 0, rr(0.09, 0.15), rr(9, 17), 4, PALE, 1.2, 0, 0, rr(-0.2, 0.2), 0, 1, 0, 0.35);
          P(K_GLOW, M_BILL, x, y, z, 0, 0, 0, 0.1, 5, 7, PALE, 0.7);
        }
      }
    }
  }
  /** A slip of paper, or a streamer: tumbling, in the winner's colour, white and gold. */
  function paper(x, y, z, vx, vy, vz, drag, grav, col, delay) {
    const pick = rnd(), c = pick < 0.4 ? col : pick < 0.6 ? WHITE : pick < 0.85 ? GOLD : DANGER, curl = rnd() < 0.08, sz = curl ? rr(3.4, 5) : rr(1.9, 3.2);
    P(curl ? K_CURL : K_SLIP, M_BILL, x, y, z, vx, vy, vz, rr(4.5, 6), sz, sz, c, 1, drag, grav, rnd() * TAU, rr(-3, 3), curl ? rr(0.4, 0.6) : -rr(0.5, 0.95), 0.02, 0.85, 0, delay);
  }
  function skyBolt(x, z, col, k, delay) {
    bolt(x + rr(-30, 30), 150, z + rr(-30, 30), x, 0.5, z, FULL ? 6 : 4, 9, 5 * k + 2, col, 1.4, 0.22, delay);
    crack(x, 3, z, 9 + 9 * k, col, ELEC, 11, delay);
    front(x, z, 3, 20 * k, 0.32, col, 1, 2, delay);
    sparks(x, 1.5, z, 0, 1, 0, cnt(8), 24, 74, 1.1, col, 0.9, 0.45, 60, 1.4);
    for (let i = 0; i < cnt(3); i++) dust(x, 2, z, rr(-24, 24), rr(4, 12), rr(-24, 24), rr(0.7, 1.1), 4, 11, DUST, 0.6, delay);
  }
  /** col2: mix a second colour in instead of gold. ringOnly: the ring posts alone (a three-count, not the venue). */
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
  // deferred calls into the world's own spawners (shockwaves, explosions): a tiny fixed queue on the effect clock
  const later = [];
  for (let i = 0; i < 12; i++) later.push({ t: -1, x: 0, z: 0, r: 0, col: 0, boom: false });
  function callLater(delay, x, z, r, colHex, boom = false) {
    for (let i = 0; i < later.length; i++) if (later[i].t < 0) { const q = later[i]; q.t = T + delay; q.x = x; q.z = z; q.r = r; q.col = colHex; q.boom = boom; return; }
  }
  function tickLater() {
    for (let i = 0; i < later.length; i++) {
      const q = later[i];
      if (q.t < 0 || T < q.t) continue;
      q.t = -1;
      if (q.boom) { if (ctx.world.spawnExplosion) ctx.world.spawnExplosion(new THREE.Vector3(q.x, 1, q.z), q.r); }
      else if (ctx.world.spawnShockwave) ctx.world.spawnShockwave(new THREE.Vector3(q.x, 0.4, q.z), q.col, q.r);
    }
  }
  /** The three first kaiju's powers are built elsewhere: their own mark on the ground, motes and lamp (kaijuPowers.js). */
  function ownAccent(A, x, z, extent) {
    if (A && ctx.world && ctx.scene) spawnPowerAccent(ctx.world, A.cfg && A.cfg.variant, 'impact', new THREE.Vector3(x, 0.3, z), extent);
  }
  function fxFinStart(e) {
    const A = fighter(e.who);
    if (!A) return;
    fin.on = true; fin.who = e.who; fin.target = e.target; fin.key = A.key; fin.t = 0; fin.hit = false; fin.acc = 0; fin.acc2 = 0;
    igniteAura(A);
    cameras(24, 1.4);
    if (A.key === 'tridon') emitter(E_STORM, A.pos.x, 0, A.pos.z, 2.2, pal[e.who].alt, 55);
  }
  function tickFinisher(dt) {
    if (!fin.on) return;
    const A = fighter(fin.who), V = fighter(fin.target);
    if (!A || !V) { fin.on = false; return; }
    fin.t += dt;
    if (fin.hit || fin.t > 12) return;
    dip = Math.min(0.45, dip + dt * 0.35);
    const col = pal[fin.who].main, alt = pal[fin.who].alt, p = A.pos, elem = ELEM[fin.key] || 'atom';
    chest(A, _a);
    // charge: light drawn in to the chest from all around
    fin.acc += dt * (FULL ? 54 : 20);
    while (fin.acc >= 1) {
      fin.acc -= 1;
      const a = rnd() * TAU, el = rr(-0.2, 1.1), R = rr(28, 46), life = rr(0.32, 0.5);
      const ox = Math.cos(a) * Math.cos(el) * R, oy = Math.sin(el) * R, oz = Math.sin(a) * Math.cos(el) * R;
      P(K_SPARK, M_VEL, _a.x + ox, _a.y + oy, _a.z + oz, -ox / life, -oy / life, -oz / life, life, rr(1.1, 2), 0.7, rnd() < 0.35 ? alt : col, 1.2, 0, 0, 0, 0, 8, 0.3, 0.6);
    }
    const pulse = 0.8 + 0.2 * Math.sin(T * 14);
    // the floor under it burns in its colour; strands of light turn about it, low on the body
    LV(K_FRONT, M_FLAT, p.x, 0.5, p.z, 74, col, 1.05 * pulse, T * 1.6, 1, 0, 1, 0, 4.5, 11);
    LV(K_FRONT, M_FLAT, p.x, 0.5, p.z, 46, alt, 0.8, -T * 2.4, 1, 0, 1, 0, 2.6, 7, 0, 0.8);
    LV(KL_CRACK, M_FLAT, p.x, 0.42, p.z, 88, col, 0.75 * pulse, 0.4, 1, 0, 1, 0, 0.1, 0, 1);
    for (let i = 0; i < 3; i++) { const a = T * 4 + i / 3 * TAU, f = (T * 40 + i * 21) % 63; LV(E_WISP, M_BILL, _a.x + Math.cos(a) * 11, _a.y - 6 + i * 3, _a.z + Math.sin(a) * 11, 15, i & 1 ? alt : col, 0.7 * pulse, a, 1, 0, 1, 0, f, f); }
    fin.acc2 += dt * (FULL ? 16 : 7);
    while (fin.acc2 >= 1) {
      fin.acc2 -= 1;
      const a = rnd() * TAU, r = rr(8, 34), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (elem === 'core') { thruster(p, a, 24); dust(p.x + Math.cos(a) * 12, 3, p.z + Math.sin(a) * 12, Math.cos(a) * 34, 4, Math.sin(a) * 34, 1, 5, 14, DUST, 0.6); }
      else if (elem === 'storm') bolt(x, 0.8, z, _a.x + rr(-6, 6), _a.y + rr(-4, 10), _a.z + rr(-6, 6), 4, 4, 2.8, alt, 1.2, 0.15);
      else if (elem === 'metal') bolt(x, 0.8, z, _a.x, _a.y, _a.z, 3, 3, 2.2, rnd() < 0.5 ? MAGNET : col, 1.2, 0.13);
      else if (elem === 'root') { spike(x, z, (p.x - x) * 0.25, rr(12, 24), (p.z - z) * 0.25, 0.7, rr(3, 4.6)); rocks(x, 0.5, z, 2, 10, 26, EARTH, 0.5, 1.2); }
      else if (elem === 'atom' || elem === 'magma') flare(x, 0, z, 0, rr(3, 9), 0, rr(0.5, 0.9), rr(8, 14), elem === 'magma' ? MAGMA : col, 1);
      else burnUp(elem, x, rr(2, 14), z, 1, rr(9, 14), 2, col, alt);
    }
    // the victim is marked
    // (on the floor round its feet; round its body once it is up in the air: the ring hung about Mechra's own neck)
    if (fin.key === 'mecha') { const q = V.pos, up = q.y > 4; if (up) chest(V, _b); LV(K_RETICLE, up ? M_BILL : M_FLAT, up ? _b.x : q.x, up ? _b.y : q.y + 0.6, up ? _b.z : q.z, 44 - 8 * pulse, DANGER, up ? 0.8 : 1.2, -T * 3); }
  }
  /** Mechra's exhaust, hammering down round its feet. */
  function thruster(p, a, sp) { P(E_FLARE, M_BILL, p.x + Math.cos(a) * 6, p.y + rr(-1, 4), p.z + Math.sin(a) * 6, Math.cos(a) * 13, -sp, Math.sin(a) * 13, 0.32, rr(9, 14), 5, SPARK, 1.1, 0, 0, Math.PI, 0, 0.6, 0, 0.3, 0, 0, rr(0, 62), -50); }
  /** A root (or a crystal, K) driven up out of the floor at (x, z), leaning. */
  function spike(x, z, lx, h, lz, life, w, delay = 0, K = K_SHARD, col = null) { // (its widest part stands in the ground)
    if (FULL) { const w0 = w * 0.3; dust(x, w0 * 0.6, z, lx * 0.3, rr(4, 9), lz * 0.3, rr(0.6, 1), w0 * 1.6, w0 * 4, DUST, 0.6, delay); rocks(x, 0.5, z, 2, 12, 24, EARTH, 0.6, 1.8); }
    P(K, M_BEAM, x - lx * 0.45, -h * 0.45, z - lz * 0.45, lx * 1.45, h * 1.45, lz * 1.45, life, w, w * 0.85, col || (rnd() < 0.22 ? LEAF : BARK), 1.1, 6, 0, 0, 0, 1, 0, 0.72, 0, delay, K === K_SHARD ? 0.35 : 0);
  }
  function fxFinBeat(e) {
    const A = fighter(e.who), V = fighter(e.target);
    if (!A || !V) return;
    const col = pal[e.who].main, alt = pal[e.who].alt, p = A.pos;
    chest(V, _b);
    if (e.beat === 'grab') {
      chest(A, _a);
      const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2, z = (_a.z + _b.z) / 2;
      crack(x, y, z, 18, col, alt, 13);
      spray(elemOf(A), x, y, z, cnt(10), 54, 1, col);
      lock = false;
      return;
    }
    if (e.beat === 'drop' || e.beat === 'slam' || e.beat === 'dive') {
      startTrail(V, 'finisher', e.who); startTrail(A, 'finisher', e.who);
      crack(_b.x, _b.y, _b.z, 16, alt, col, 11);
      return;
    }
    if (e.beat === 'lift') {
      // the hoist: the ground answers
      front(p.x, p.z, 8, 42, 0.45, col, 1.1, 3);
      ripple(p.x, p.z, 6, 44, 0.7, 5, 0.6);
      dustRing(p.x, p.z, cnt(12), 10, 24, 40, 5, 13, 1.2, DUST, 0.6);
      rocks(p.x, 0.6, p.z, cnt(10), 22, 34, EARTH, 0.5, 1.5);
      return;
    }
    if (e.beat === 'rise') {
      // both leave the ground: the floor breaks away under them, dust blown flat, streams torn up after them
      D(p.x, p.z, 52, CHAR, 0.9, CRACK_LIFE, rnd() * TAU);
      front(p.x, p.z, 10, 62, 0.5, col, 1.1, 4); front(p.x, p.z, 6, 44, 0.45, alt, 1, 3, 0.06);
      ripple(p.x, p.z, 10, 66, 0.9, 7, 0.75);
      dustRing(p.x, p.z, cnt(20), 8, 34, 64, 6, 17, 1.5, DUST, 0.7);
      dirtRing(p.x, p.z, cnt(8), 8, 15, 14, 26, 0.06);
      rocks(p.x, 0.8, p.z, cnt(18), 30, 58, EARTH, 0.6, 2.4); splinters(p.x, 0.8, p.z, cnt(8), 30, 56, BOARD, 1.4, 3.8);
      jets(p.x, p.z, FULL ? 5 : 2, 7, 86, 5, col, alt);
      for (let i = 0; i < cnt(26); i++) { const a = rnd() * TAU, r = rr(5, 18); P(K_SPARK, M_VEL, p.x + Math.cos(a) * r, rr(2, 14), p.z + Math.sin(a) * r, Math.cos(a) * 6, rr(70, 140), Math.sin(a) * 6, rr(0.35, 0.65), rr(0.9, 1.7), 0.4, rnd() < 0.3 ? alt : col, 1.3, 1, 0, 0, 0, 10, 0, 0.3); }
      startTrail(A, 'finisher', e.who); startTrail(V, 'finisher', e.who);
      return;
    }
    // apex (and any beat not named above): the pose at the top, in the kaiju's own element
    st[A.id].trail.on = false;
    const elem = elemOf(A);
    crack(_b.x, _b.y, _b.z, 24, col, alt, 15);
    burnUp(elem, (_b.x + p.x) / 2, (_b.y + p.y + 14) / 2, (_b.z + p.z) / 2, cnt(9), 17, 17, col, alt);
    if (elem === 'storm') { skyBolt(_b.x, _b.z, alt, 1.2, 0); bolt(_b.x + rr(-20, 20), 170, _b.z + rr(-20, 20), _b.x, _b.y, _b.z, 6, 8, 7, col, 1.5, 0.25, 0.05); }
    else if (elem === 'core') { for (let i = 0; i < cnt(14); i++) thruster(p, rnd() * TAU, 34); P(K_RETICLE, M_BILL, _b.x, _b.y, _b.z, 0, 0, 0, 0.5, 60, 30, DANGER, 1.2, 0, 0, 0, 3, 1, 0, 0.4); }
    else if (elem === 'metal') for (let i = 0; i < 5; i++) { const a = rnd() * TAU; bolt(_b.x, _b.y, _b.z, p.x + Math.cos(a) * 30, 0.5, p.z + Math.sin(a) * 30, 6, 5, 3, i % 2 ? MAGNET : col, 1.3, 0.22); }
    else if (elem === 'prism') for (let i = 0; i < 5; i++) P(K_ARC, M_PLANE, _b.x, _b.y, _b.z, Math.cos(i * 1.3), 0.3, Math.sin(i * 1.3), 0.34, 24, 66, i % 2 ? AMETH : PRISMW, 1.2, 0, 0, i, 6, 1, 0, 0.3, 0, i * 0.03);
    else if (elem === 'root') for (let i = 0; i < cnt(12); i++) { const a = rnd() * TAU, r = rr(6, 20); spike(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, -Math.cos(a) * r * 0.4, _b.y * rr(0.4, 0.85), -Math.sin(a) * r * 0.4, 0.8, rr(5, 8), rnd() * 0.1); }
    else spray(elem, _b.x, _b.y, _b.z, cnt(14), 60, 1.4, col);
    for (let i = 0; i < cnt(14); i++) { const a = rnd() * TAU; blades(_b.x, _b.y, _b.z, Math.cos(a), Math.sin(a * 1.7), Math.sin(a), 1, 130, 0.2, rnd() < 0.3 ? alt : col, 1.4, 0.26); }
  }
  /** Jets of the dirt under the floor round (x, z), between r0 and r1 out, h0 to h1 tall. */
  function dirtRing(x, z, n, r0, r1, h0, h1, late) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(-0.25, 0.25), r = rr(r0, r1), h = rr(h0, h1); dirt(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a), Math.sin(a), 10 * Math.sqrt(h), 1.6 + h * 0.09, rnd() * late); }
  }
  /** n streams of light torn up out of the ground within r of (x, z), leaning apart, the tallest h. */
  function jets(x, z, n, r, h, w, col, alt, delay = 0) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * 0.6, q = r * rr(0.4, 1), lean = h * rr(0.08, 0.24); column(x + Math.cos(a) * q, 0.3, z + Math.sin(a) * q, h * rr(0.5, 1), w * rr(0.8, 1.2), w * 1.7, rr(0.55, 0.95) + h * 0.002, i & 1 ? alt : col, 1.15, 6, delay + i * 0.025, Math.cos(a) * lean, Math.sin(a) * lean); }
  }
  function fxFinImpact(e) {
    const A = fighter(e.who);
    const key = A ? A.key : fin.key, id = e.who || fin.who, elem = ELEM[key] || 'atom';
    const col = palOf(id).main, alt = palOf(id).alt;
    const x = e.x, z = e.z, R = e.radius > 10 ? e.radius : 75;
    fin.hit = true; dip = 0.6;
    const V = fighter(e.target);
    if (V) st[V.id].trail.on = false;
    if (A) st[A.id].trail.on = false;
    lastSlamT = -9;
    fxSlam(x, z, 1.6, col, 0, V);
    cameras(70, 1.8);
    if (ctx.isWater(x, z)) return;
    // -- shared. The ground first: a second crater as wide as a city block, glowing for seconds; the floor in a wave; earth, stones
    //    and boards thrown out over all of it, and dust rolling to the rim
    D(x, z, R * 1.5, CHAR, 0.95, CRACK_LIFE, rnd() * TAU);
    embered(x, z, R * 1.5, 5, col, 1.25, rnd() * TAU, 0.22);
    ripple(x, z, 14, 58, 1.1, 9, 0.7);
    dustRing(x, z, cnt(26), R * 0.3, 60, 100, 8, 22, 2.2, DUST, 0.72);
    dirtRing(x, z, cnt(12), R * 0.22, R * 0.5, 20, 44, 0.16);
    bombs(x, 1.5, z, FULL ? 8 : 3, 62, 78, EARTH, 3.6, DUST, 2.4);
    rocks(x, 1, z, cnt(26), 60, 100, EARTH, 0.9, 3.6, 2.3); splinters(x, 1, z, cnt(14), 56, 90, BOARD, 1.8, 5, 2.2);
    //    then the light: a star across the floor, tongues of it racing out along the ground with the front behind them
    P(K_HIT, M_FLAT, x, 0.6, z, 0, 0, 0, 0.26, R * 1.6, R * 2.2, col, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.7, 0, 0, 21);
    // (from its open frames on: its first ones are a white ball, and the hit-stop held it over the two of them)
    P(E_BURST, M_BILL, x, 12, z, 0, 0, 0, 0.42, R * 0.8, R * 1.3, col, 0.9, 0, 0, rnd() * TAU, 0, 1, 0, 0.45, 2, 0.03, 26, 52);
    for (let i = 0, n = cnt(13); i < n; i++) { const a = i / n * TAU + rr(-0.2, 0.2), l = R * rr(0.55, 1); P(K_STREAM, M_BEAM, x, 1.2, z, Math.cos(a) * l, rr(0, 5), Math.sin(a) * l, rr(0.4, 0.7), rr(5, 8), 2.5, i % 3 ? col : alt, 1.2, 3.5, 0, 0, 0, 1, 0, 0.35, 0, rnd() * 0.05, rr(0, 90), 0, 1); }
    front(x, z, R * 0.15, R * 1.02, 0.7, col, 1.15, 6, 0, 0.5, 11);
    callLater(0, x, z, R, col.getHex());
    flashLight(x, 14, z, col, 26, 0.8, 150);
    if (elem === 'atom') {
      // ATOMIC: the ground gives way to a fire of his own colour: a crown of flame, torn streams climbing out of it, smoke
      // rolling up over them lit from below, and then Gorrak breathes on what is left
      licks(x, z, 14, R * 0.7, 0.8, cnt(20), 20, col);
      blaze(x, z, cnt(16), 20, 30, col, alt);
      jets(x, z, FULL ? 6 : 3, 17, 100, 8, col, alt);
      for (let i = 0, n = cnt(18); i < n; i++) { const a = i / n * TAU + rnd() * 0.3; _col.copy(DUST).multiplyScalar(rr(0.3, 0.55)); smoke(x + Math.cos(a) * 12, 10, z + Math.sin(a) * 12, Math.cos(a) * 20, rr(40, 66), Math.sin(a) * 20, rr(2.2, 3), 11, rr(24, 34), _col, 0.6, rr(0.12, 0.4)); }
      spray('atom', x, 4, z, cnt(38), 130, 1.5, col);
      emitter(E_SMOLDER, x, 0, z, 9, col, R * 0.35, 0.6); emitter(E_EMBERS, x, 0, z, 6, col, R * 0.5, 0.2);
      ownAccent(A, x, z, 34);
      if (A && ctx.scene) {
        headPos(A, _a);
        _bz.origin.copy(_a);
        _bz.dir.set(x - _a.x, 3 - _a.y, z - _a.z);
        const dist = _bz.dir.length();
        if (dist > 8) fireAtomicBreath(ctx.scene, _bz.origin, _bz.dir, dist, col.getHex(), atomicAfter, { world: ctx.world });
      }
    } else if (elem === 'storm') {
      // STORM: the sky empties onto the crater, then the charge crawls around in it
      const n = FULL ? 8 : 4;
      for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(), r = i === 0 ? 0 : rr(0.2, 0.75) * R; skyBolt(x + Math.cos(a) * r, z + Math.sin(a) * r, i % 2 ? alt : col, i === 0 ? 2 : 1, i === 0 ? 0 : rr(0.06, 0.8)); }
      crawl(x, z, FULL ? 7 : 3, R * 0.7, 3.4, col, alt, 0.3);
      spray('storm', x, 3, z, cnt(34), 130, 1.5, col);
      emitter(E_ARCS, x, 0, z, 3.6, alt, R * 0.5, 0.25); emitter(E_SMOLDER, x, 0, z, 6, col, R * 0.3, 0.6);
      ownAccent(A, x, z, 34);
      if (A && ctx.vfx && ctx.vfx.spawn) { // the Volt Beam's own arc from the heads into the crater
        headPos(A, _a);
        const fx = ctx.vfx.spawn('chainLightning', { world: ctx.world, a: _a.clone(), b: new THREE.Vector3(x, 3, z), color: col.getHex(), life: 0.5, segs: 14 });
        if (fx && fx.tick) ctx.fx.add(fx);
      }
    } else if (elem === 'core') {
      // ORDNANCE: a rocket salvo walks in across the block, each with its smoke behind it, then the plasma core goes
      const n = FULL ? 12 : 6;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + rr(-0.4, 0.4), r = (0.25 + 0.55 * Math.sqrt((i + 0.5) / n)) * R, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
        const d = 0.1 + i / n * 0.75, fall = 0.34, vx = rr(-40, 40), vz = rr(-40, 40), vy = -230;
        P(K_SPARK, M_VEL, tx - vx * fall, -vy * fall, tz - vz * fall, vx, vy, vz, fall, 3.4, 3.4, SPARK, 1.5, 0, 0, 0, 0, 6, 0.1, 0.9, 0, d);
        for (let j = 0; j < (FULL ? 4 : 1); j++) { const u = 0.35 + j * 0.17; smoke(tx - vx * fall * (1 - u), -vy * fall * (1 - u), tz - vz * fall * (1 - u), 0, 3, 0, 0.8, 2.6, 6, STEAM, 0.5, d + fall * u); }
        crack(tx, 4, tz, 13, SPARK, col, 11, d + fall);
        dirt(tx, tz, Math.cos(a), Math.sin(a), 46, 3.4, d + fall); dirt(tx, tz, -Math.sin(a), Math.cos(a), 40, 3, d + fall);
        for (let j = 0; j < 3; j++) flare(tx + rr(-4, 4), 0, tz + rr(-4, 4), 0, 4, 0, rr(0.5, 0.9), rr(9, 15), SPARK, 1.1, d + fall + rnd() * 0.1);
        for (let j = 0; j < cnt(7); j++) P(K_SPARK, M_VEL, tx, 2, tz, rr(-50, 50), rr(24, 80), rr(-50, 50), rr(0.4, 0.8), rr(0.8, 1.5), 0.3, SPARK, 1.4, 1.5, 70, 0, 0, 8, 0, 0.3, 0, d + fall);
        if (i % 3 === 0) callLater(d + fall, tx, tz, 1.2, 0, true);
      }
      jets(x, z, FULL ? 5 : 2, 9, 84, 10, col, alt, 0.9);
      crack(x, 9, z, 40, col, alt, 17, 0.9); front(x, z, 6, R * 0.95, 0.55, alt, 1.1, 6, 0.9, 0.6, 11);
      emitter(E_SMOLDER, x, 0, z, 9, col, R * 0.4, 0.8); emitter(E_EMBERS, x, 0, z, 6, SPARK, R * 0.5, 0.4);
      ownAccent(A, x, z, 34);
      if (A && ctx.world.spawnBeam) { // the Plasma Cannon itself, point blank
        chest(A, _a);
        _b.set(x - _a.x, 2 - _a.y, z - _a.z);
        const len = _b.length();
        if (len > 6) ctx.world.spawnBeam(_a.clone(), _b.clone().multiplyScalar(1 / len), len, col.getHex(), alt.getHex());
      }
    } else {
      // the six later kaiju: their element in the crater, then their own ultimate's burst (kaijuPowers.js)
      elemFinImpact(elem, x, z, R, col, alt);
      if (A && ctx.world.spawnKaijuPower) ctx.world.spawnKaijuPower(A.cfg, elem === 'metal' ? 'roar' : 'ult', new THREE.Vector3(x, .3, z), { extent: R, match: true }); // (Ferrumaw's ultimate lets go a second time after 2.7 s: the match was on again by then)
    }
  }
  /** A bed of flame within r of (x, z), the tongues in its middle h tall. */
  function blaze(x, z, n, r, h, col, alt) {
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r; flare(x + Math.cos(a) * q, 0, z + Math.sin(a) * q, 0, rr(3, 10), 0, rr(0.55, 1) + h * 0.01, h * rr(0.6, 1.1) * (1.15 - 0.5 * q / r), rnd() < 0.3 ? alt : col, 1.05, rnd() * 0.3); }
  }
  /** Lightning running out over the floor from (x, z), n arms r long. */
  function crawl(x, z, n, r, w, col, alt, late) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * 0.7, l = r * rr(0.6, 1.1); bolt(x, 2.5, z, x + Math.cos(a) * l, 0.7, z + Math.sin(a) * l, 6, l * 0.09, w, i & 1 ? alt : col, 1.35, 0.22, rnd() * late); }
  }
  // Gorrak's follow-up breath lands in the crater: one more front and a longer burn
  const atomicAfter = (pos) => {
    if (!W.running || !B) return;
    const col = pal[fin.who].main;
    front(pos.x, pos.z, 6, 58, 0.6, col, 1.1, 5);
    crack(pos.x, 5, pos.z, 26, col, pal[fin.who].alt, 13);
    licks(pos.x, pos.z, 8, 34, 0.7, cnt(12), 15, col);
    emitter(E_EMBERS, pos.x, 0, pos.z, 5, col, 40);
  };

  // ---- ceremony ----
  function fxEntrance(e) {
    const f = fighter(e.who), col = colOf(e.who);
    const x = e.x || (f ? f.pos.x : 0), z = e.z || (f ? f.pos.z : 0);
    if (e.beat === 'rise') {
      lastSlamT = -9;
      if (ctx.isWater(x, z)) {
        // up out of the water: it is dragged up with the body in sheets, and falls back off it
        waterBurst(x, z, 1.3);
        for (let i = 0, n = FULL ? 9 : 4; i < n; i++) { const a = i / n * TAU; spout(x + Math.cos(a) * 25, z + Math.sin(a) * 25, rr(30, 56), rr(0.6, 0.9), 1.7, WATER, 0.95, 0.1 + i * 0.05); }
        for (let i = 0, n = cnt(26); i < n; i++) { const a = rnd() * TAU, r = rr(4, 12); P(K_DROP, M_VEL, x + Math.cos(a) * r, rr(14, 34), z + Math.sin(a) * r, Math.cos(a) * rr(2, 14), rr(-4, 12), Math.sin(a) * rr(2, 14), rr(0.9, 1.4), rr(0.9, 1.8), 0.8, WATER, 1, 0.1, 60, 0, 0, rr(1.6, 2.6), 0.05, 0.8, 0, rnd() * 0.9); }
        ripple(x, z, 12, 120, 1.8, 11, 0.8, WATER, 0.1);
      } else fxSlam(x, z, 1.2, col);
    } else if (e.beat === 'roar') {
      if (!f) return;
      anchor(f, 'mouth', _a);
      // the roar seen in the air before the jaws: breath, spit, and crescents of it going out
      const mx = _a.x, my = _a.y, mz = _a.z, fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      for (let i = 0; i < cnt(16); i++) smoke(mx + fx * 2, my, mz + fz * 2, fx * rr(18, 60) + rr(-9, 9), rr(-6, 12), fz * rr(18, 60) + rr(-9, 9), rr(0.7, 1.2), 2.5, rr(8, 14), STEAM, 0.4, rnd() * 0.4);
      for (let i = 0; i < 4; i++) P(K_ARC, M_PLANE, mx + fx * (3 + i * 4), my, mz + fz * (3 + i * 4), fx, 0.1, fz, 0.42, 10, 34 + 10 * i, i & 1 ? palOf(e.who).alt : col, 0.9 - 0.12 * i, 0, 0, i * 1.9 + rnd(), 2.5, 1, 0, 0.25, 0, i * 0.12);
      for (let i = 0; i < cnt(14); i++) P(K_DROP, M_VEL, mx, my, mz, fx * rr(30, 90) + rr(-14, 14), rr(-4, 26), fz * rr(30, 90) + rr(-14, 14), rr(0.5, 0.9), rr(0.6, 1.2), 0.5, WATER, 0.9, 0.6, 50, 0, 0, 2, 0, 0.6, 0, rnd() * 0.3);
      igniteAura(f);
    } else if (e.beat === 'crash') {
      // the challenger comes through the Loop: the same exit wound as a thrown body, bigger
      const A = W.arena && W.arena.info;
      dir2(x, z, A ? A.cx : x + 1, A ? A.cz : z);
      wallBurst(x, Math.max(8, e.y || 14), z, _dx, _dz, col, 1.35);
    } else if (e.beat === 'arrive') {
      lastSlamT = -9;
      fxSlam(x, z, 0.9, col);
      cameras(30, 1.4);
      pyro(palOf(e.who).glow, 0.1);
    } else if (e.beat === 'pose') {
      if (f) igniteAura(f);
      cameras(30, 1.4);
      pyro(palOf(e.who).glow, 0.1);
    }
  }
  function fxWin(winner) {
    const A = W.arena && W.arena.info, col = colOf(winner), sat = palOf(winner).glow, f = fighter(winner);
    // (the saturated hue: a pale signature over the golden-hour sky would go up as white steam)
    for (let i = 0; i < 3; i++) pyro(i === 1 ? GOLD : sat, 0.2 + i * 1.1, 1.8, true, i === 1 ? sat : GOLD);
    cameras(260, 9);
    if (A) {
      emitter(E_CONFETTI, A.cx, 62, A.cz, 11, col, A.half * 0.95, 0.6);
      // confetti cannons at every post: an arc that peaks inside the fight camera's frame within two seconds,
      // before the result screen dims the scene; and streamers thrown across the ring
      for (let i = 0; i < A.posts.length; i++) {
        const q = A.posts[i];
        dir2(q.x, q.z, A.cx, A.cz);
        const ux = _dx, uz = _dz;
        _long = true;
        for (let j = 0, n = cnt(54); j < n; j++) { const sp = rr(8, 36); paper(q.x, A.postH + 2, q.z, ux * sp + rr(-11, 11), rr(45, 88), uz * sp + rr(-11, 11), 1.2, 9, col, 0.15 + (j % 3) * 0.12); }
        for (let j = 0; j < cnt(8); j++) { const c = j % 3 === 0 ? WHITE : j % 3 === 1 ? col : GOLD, sp = rr(26, 52); P(K_CURL, M_VEL, q.x, A.postH + 2, q.z, ux * sp + rr(-12, 12), rr(30, 52), uz * sp + rr(-12, 12), rr(2.8, 3.6), 2.6, 2.6, c, 1, 0.3, 20, 0, 0, rr(4, 6), 0.05, 0.85, 0, 0.3 + rnd() * 2.4); }
        _long = false;
        crack(q.x, A.postH + 3, q.z, 11, GOLD, sat, 11, 0.15);
      }
    }
    if (f) igniteAura(f);
  }
  function fxKo(e) {
    const id = e.by === 'player' || e.by === 'rival' ? e.by : (e.who === 'player' ? 'rival' : 'player'), col = colOf(id), alt = palOf(id).alt, A = fighter(id), V = fighter(e.who);
    if (A && V) dir2(A.pos.x, A.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
    if (V) hide(V, e.x, e.y, e.z, _dx, _dz, cnt(18), 1.6);
    spray(elemOf(A), e.x, e.y, e.z, cnt(18), 90, 1.4, col);
    blades(e.x, e.y, e.z, _dx, 0.2, _dz, cnt(18), 190, 0.7, col, 2, 0.32);
    P(K_ARC, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.42, 34, 82, col, 1.2, 0, 0, rnd() * TAU, 3, 1, 0, 0.3, 0, 0, 0, 0, 9);
    crack(e.x, e.y, e.z, 28, col, alt, 17);
    if (flashy()) P(K_GLINT, M_BILL, e.x, e.y, e.z, 0, 0, 0, 0.13, 84, 30, STARY, 0.8, 0, 0, 0.5, 1.2, 1, 0, 0.2, 0, 0, 0, 0, 12);
    flashLight(e.x, e.y, e.z, col, 12, 0.5);
    cameras(46, 1.6);
  }
  function fxPinCount(e) {
    const V = fighter(e.target);
    if (!V) return;
    const p = V.mid ? V.mid(_d) : V.pos, k = e.count, col = k >= 3 ? GOLD : STARY; // (the middle of it, lying: V.pos is its feet, and the dust stood over its legs)
    // the slap: the floor jumps, harder each time
    ripple(p.x, p.z, 8, 34 + 14 * k, 0.55 + 0.1 * k, 4 + k, 0.45 + 0.14 * k);
    dustRing(p.x, p.z, cnt(7 + 3 * k), 20, 22, 42, 3.5, 8 + k, 0.7, DUST, 0.5);
    front(p.x, p.z, 12, 26 + 11 * k, 0.32, col, 0.8 + 0.12 * k, 1.6 + 0.5 * k);
    P(K_HIT, M_FLAT, p.x, 0.5, p.z, 0, 0, 0, 0.24, 34 + 10 * k, 44 + 13 * k, col, 0.95, 0, 0, rnd() * TAU, 0, 1, 0, 0.7, 0, 0, 13);
    cameras(8 * k, 0.6);
    if (k >= 3) {
      // the three: a championship burst from the ring posts in the pinner's colour and gold (no white wash), ~2.6 s
      const sat = palOf(e.who).glow;
      for (let i = 0; i < cnt(16); i++) { const a = rnd() * TAU, r = rr(14, 22); P(K_SPARK, M_VEL, p.x + Math.cos(a) * r, 1, p.z + Math.sin(a) * r, Math.cos(a) * rr(10, 40), rr(40, 90), Math.sin(a) * rr(10, 40), rr(0.5, 0.9), rr(0.9, 1.6), 0.3, rnd() < 0.5 ? GOLD : sat, 1.3, 1, 50, 0, 0, 8); }
      front(p.x, p.z, 10, 66, 0.6, sat, 1.1, 4, 0.1);
      cameras(110, 3);
      pyro(sat, 0, 2.6, false, GOLD, true);
      if (FULL) pyro(GOLD, 0.9, 1.6, false, sat, true); // a second wave (phones: the first alone)
    }
  }
  function fxPower(e) {
    const f = fighter(e.who), V = fighter(e.target);
    if (!f) return;
    if (e.blocked) { fxBlock(e); return; }
    // a clean hit of a signature power: its element bursts on the body
    const col = colOf(e.who), alt = palOf(e.who).alt, w = Math.min(1.2, e.impact || 0.6), elem = elemOf(f);
    if (V) dir2(f.pos.x, f.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
    if (V) hide(V, e.x, e.y, e.z, _dx, _dz, cnt(5 + 6 * w), 1.1);
    spray(elem, e.x, e.y, e.z, cnt(8 + 10 * w), 56 + 24 * w, 1.1, col);
    burnUp(elem, e.x, e.y, e.z, cnt(5 + 4 * w), 10 + 5 * w, 9, col, alt);
    blades(e.x, e.y, e.z, _dx, 0.15, _dz, cnt(6 + 6 * w), 130, 0.7, col, 1.4, 0.22);
    crack(e.x, e.y, e.z, 13 + 12 * w, col, alt, 13);
    if (w > 0.8) flashLight(e.x, e.y, e.z, col, 8, 0.3);
  }

  // ---- signature grapples and finishers in their kaiju's own element ----
  // sigFx[id] is the signature `id` started (grab:move, type 'signature') until its last throw:land.
  // tickSig runs the move's own continuous effect from the grapple's read-only hold clock; elemImpact is the landing.
  const mkSig = () => ({ def: null, elem: '', t: 0, acc: 0, acc2: 0, last: -1 });
  const sigFx = { player: mkSig(), rival: mkSig() };
  function due(s, dt, rate) { s.acc += dt * rate * (FULL ? 1 : 0.45); const n = s.acc | 0; s.acc -= n; return n; }
  function due2(s, dt, rate) { s.acc2 += dt * rate * (FULL ? 1 : 0.45); const n = s.acc2 | 0; s.acc2 -= n; return n; }
  function sigStart(e) {
    const s = sigFx[e.who], A = fighter(e.who);
    if (!s || !A) return;
    const L0 = SIGNATURES[A.key], d = L0 ? L0[(e.sig || 1) - 1] : null;
    s.def = d || null; s.elem = elemOf(A); s.t = 0; s.acc = 0; s.acc2 = 0; s.last = -1;
    const V = fighter(e.target);
    if (!s.def || !V) return;
    // the grip: its element bursts out between them where the hands close; from here on its arc is drawn in the air
    chest(A, _a); chest(V, _b);
    const x = (_a.x + _b.x) / 2, y = (_a.y + _b.y) / 2, z = (_a.z + _b.z) / 2, col = colOf(e.who), alt = palOf(e.who).alt;
    startTrail(V, 'sig', e.who);
    burnUp(s.elem, x, y, z, cnt(6), 12, 10, col, alt);
    spray(s.elem, x, y, z, cnt(9), 46, 0.9, col);
    front(A.pos.x, A.pos.z, 8, 34, 0.4, col, 1, 2.6);
    dustRing(A.pos.x, A.pos.z, cnt(8), 8, 18, 34, 4, 10, 0.9, DUST, 0.55);
    crack(x, y, z, 15, col, alt, 13);
  }
  /** One leaf off (x, y, z), spinning down. */
  function leaf(x, y, z, sp, up) { const sz = rr(1.1, 2.1); _col.copy(LEAF).multiplyScalar(rr(0.7, 1.5)); P(K_LEAF, M_BILL, x + rr(-9, 9), y + rr(-4, 10), z + rr(-9, 9), rr(-sp, sp), rr(-3, up), rr(-sp, sp), rr(1.2, 2), sz, sz, _col, 1, 0.8, 14, rnd() * TAU, rr(-6, 6), -rr(0.7, 1.1), 0, 0.75); }
  /** The move's own effect while it runs. */
  function tickSig(id, dt) {
    const s = sigFx[id];
    if (!s.def) return;
    s.t += dt;
    const h = W.grapple && W.grapple.hold;
    if (s.t > 5) { s.def = null; return; }
    if (!h || h.phase !== 'sig' || h.who !== id) return;
    const A = h.A, V = h.V, t = h.t, Q = s.def.T, col = colOf(id), alt = palOf(id).alt, p = A.pos;
    switch (s.def.id) {
      case 'chokeslam': {   // his own fire runs down the arm and off the throat he has it by
        if (t < Q.grip) break;
        headPos(V, _b);
        for (let n = due(s, dt, 26); n > 0; n--) flare(_b.x + rr(-4, 4), _b.y - rr(5, 10), _b.z + rr(-4, 4), rr(-3, 3), rr(6, 16), rr(-3, 3), rr(0.35, 0.55), rr(8, 14), rnd() < 0.3 ? alt : col, 1);
        for (let n = due2(s, dt, 30); n > 0; n--) sparks(_b.x, _b.y - 4, _b.z, 0, 0.2, 0, 1, 14, 46, 1.4, col, 1, 0.6, 40, 1.3);
        if (t > Q.hang && s.last < 0) { s.last = 0; crack(_b.x, _b.y - 3, _b.z, 16, col, alt, 13); }
        break;
      }
      case 'bulldozer': {   // the charge: the street comes up behind him, his fire streaming off the pair
        if (t < Q.scoop) break;
        for (let n = due(s, dt, 26); n > 0; n--) { dust(p.x + rr(-9, 9), 3, p.z + rr(-9, 9), rr(-14, 14), rr(8, 20), rr(-14, 14), rr(0.8, 1.3), 5, 14, DUST, 0.68); rocks(p.x, 0.6, p.z, 1, 18, 34, EARTH, 0.6, 1.8); }
        chest(V, _b);
        for (let n = due2(s, dt, 18); n > 0; n--) flare(_b.x + rr(-8, 8), _b.y - rr(6, 14), _b.z + rr(-8, 8), 0, rr(2, 8), 0, rr(0.35, 0.55), rr(6, 11), rnd() < 0.3 ? alt : col, 1);
        break;
      }
      case 'rana':          // the leap crackles, and the flip throws crescents of it
        chest(A, _a);
        if (t > Q.crouch) for (let n = due(s, dt, 16); n > 0; n--) { const a = rnd() * TAU; bolt(_a.x, _a.y, _a.z, _a.x + Math.cos(a) * rr(8, 16), _a.y + rr(-14, 8), _a.z + Math.sin(a) * rr(8, 16), 3, 2.6, 2.2, rnd() < 0.5 ? alt : col, 1.2, 0.13); }
        if (t > Q.leap && t < Q.flip) for (let n = due2(s, dt, 13); n > 0; n--) P(K_ARC, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.26, 16, 42, rnd() < 0.5 ? alt : col, 1.1, 0, 0, rnd() * TAU, 9, 1, 0, 0.25);
        break;
      case 'ddt': {         // up on a storm of its own, and down like the bolt
        if (t < Q.lock) break;
        chest(A, _a);
        if (s.last < 0) { s.last = 0; front(p.x, p.z, 8, 46, 0.45, col, 1.1, 3); dustRing(p.x, p.z, cnt(14), 8, 26, 52, 5, 14, 1.2, DUST, 0.62); }
        for (let n = due(s, dt, t < Q.apex ? 15 : 7); n > 0; n--) { const a = rnd() * TAU, r = rr(8, 22); bolt(p.x + Math.cos(a) * r, 0.6, p.z + Math.sin(a) * r, _a.x + rr(-5, 5), _a.y - 6, _a.z + rr(-5, 5), 5, 4, 2.8, rnd() < 0.5 ? alt : col, 1.2, 0.14); }
        if (t > Q.apex && s.last < 1) { s.last = 1; skyBolt(p.x, p.z, alt, 0.9, 0); }
        break;
      }
      case 'breaker': {     // plasma gathers at the knee that waits for the spine
        chest(V, _b);
        for (let n = due(s, dt, 30); n > 0; n--) { const a = rnd() * TAU, el = rr(-0.8, 0.8), r = rr(14, 24), l = 0.28; P(K_SPARK, M_VEL, _b.x + Math.cos(a) * r, _b.y + el * r, _b.z + Math.sin(a) * r, -Math.cos(a) * r / l, -el * r / l, -Math.sin(a) * r / l, l, 1.4, 0.6, rnd() < 0.4 ? alt : col, 1.2, 0, 0, 0, 0, 7, 0.3, 0.6); }
        for (let n = due2(s, dt, 14); n > 0; n--) wisp(_b.x + rr(-7, 7), _b.y - rr(2, 8), _b.z + rr(-7, 7), 0, 6, 0, 0.3, 8, 12, col, 0.9);
        break;
      }
      case 'piledriver': {  // his thrusters take them up, and drive them down
        if (t < Q.hold) break;
        for (let n = due(s, dt, 40); n > 0; n--) thruster(p, rnd() * TAU, 26);
        for (let n = due2(s, dt, 14); n > 0; n--) { const a = rnd() * TAU; dust(p.x + Math.cos(a) * 9, 3, p.z + Math.sin(a) * 9, Math.cos(a) * 34, 4, Math.sin(a) * 34, 0.9, 5, 13, DUST, 0.62); }
        break;
      }
      case 'chokebomb': {   // molten rock drips off the throat-hand while it hangs there
        if (t < Q.grip) break;
        headPos(V, _b);
        for (let n = due(s, dt, 34); n > 0; n--) { const sz = rr(1.1, 2.4); P(KL_DROP, M_VEL, _b.x + rr(-3, 3), _b.y - rr(2, 6), _b.z + rr(-3, 3), rr(-7, 7), rr(-6, 8), rr(-7, 7), rr(0.6, 1), sz, sz * 0.6, rnd() < 0.4 ? LAVA : MAGMA, 1.2, 0.2, 70, 0, 0, 1.6, 0, 0.7); }
        for (let n = due2(s, dt, 14); n > 0; n--) flare(_b.x + rr(-4, 4), _b.y - rr(5, 9), _b.z + rr(-4, 4), 0, rr(6, 14), 0, rr(0.3, 0.5), rr(5, 9), MAGMA, 1);
        break;
      }
      case 'backdrop': {    // fire and cinders off the body going over
        if (t < Q.grip) break;
        chest(V, _b);
        for (let n = due(s, dt, 30); n > 0; n--) flare(_b.x + rr(-7, 7), _b.y - rr(2, 8), _b.z + rr(-7, 7), rr(-3, 3), rr(4, 12), rr(-3, 3), rr(0.35, 0.6), rr(6, 11), rnd() < 0.3 ? LAVA : MAGMA, 1);
        for (let n = due2(s, dt, 16); n > 0; n--) rocks(_b.x, _b.y, _b.z, 1, 10, 14, BASALT, 0.6, 1.7);
        break;
      }
      case 'powerbomb': {   // sunk under the foe: the ground boils; then the surge
        if (t < Q.grip) {
          for (let n = due(s, dt, 22); n > 0; n--) { const a = rnd() * TAU, r = rr(4, 20); spout(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rr(5, 11), 1, rr(0.5, 0.8), rnd() < 0.5 ? SEA : WATER, 0.95); }
          if (s.last < 0) { s.last = 0; ripple(p.x, p.z, 44, 8, Q.grip, 6, 0.7, SEA); front(p.x, p.z, 40, 6, Q.grip * 0.9, SEA, 1, 3); }
        } else if (s.last < 1) {
          s.last = 1;
          spout(p.x, p.z, 58, 0.6, 1.2, SEA, 1); waterRing(p.x, p.z, FULL ? 6 : 3, 12, 18, 32, 0.08);
          dustRing(p.x, p.z, cnt(14), 6, 24, 46, 5, 13, 1.2, STEAM, 0.5); spray('tide', p.x, 2, p.z, cnt(16), 60, 1.3, SEA);
        } else { chest(V, _b); for (let n = due(s, dt, 24); n > 0; n--) P(K_DROP, M_VEL, _b.x + rr(-8, 8), _b.y + rr(-6, 4), _b.z + rr(-8, 8), rr(-8, 8), rr(-4, 6), rr(-8, 8), rr(0.6, 0.9), rr(0.8, 1.6), 0.7, WATER, 1, 0.1, 60, 0, 0, 2, 0, 0.8); }
        break;
      }
      case 'riptide': {     // the whirlpool round its feet while it turns
        if (t < Q.grip || t > Q.peak) break;
        for (let n = due(s, dt, 26); n > 0; n--) { const a = rnd() * TAU, r = rr(12, 28), sp = rr(30, 60); wisp(p.x + Math.cos(a) * r, rr(2, 7), p.z + Math.sin(a) * r, -Math.sin(a) * sp, rr(2, 10), Math.cos(a) * sp, rr(0.3, 0.5), rr(7, 11), 12, SEA, 0.9); }
        for (let n = due2(s, dt, 30); n > 0; n--) { const a = rnd() * TAU, r = rr(10, 26), sp = rr(30, 60); P(K_DROP, M_VEL, p.x + Math.cos(a) * r, rr(1, 5), p.z + Math.sin(a) * r, -Math.sin(a) * sp, rr(12, 30), Math.cos(a) * sp, rr(0.5, 0.8), rr(0.9, 1.7), 0.7, rnd() < 0.5 ? SEA : WATER, 1, 0.6, 50, 0, 0, 2, 0, 0.8); }
        if (s.last < 0) { s.last = 0; ripple(p.x, p.z, 10, 46, Q.peak - Q.grip, 6, 0.75, SEA); }
        LV(K_FRONT, M_FLAT, p.x, 0.4, p.z, 66, SEA, 1, -T * 6, 1, 0, 1, 0, 4, 6);
        break;
      }
      case 'frostdrop': {   // frozen stiff up there: ice grows over it, cold mist pours off
        if (t < Q.peak || t > Q.freeze + 0.05) break;
        chest(V, _b);
        for (let n = due(s, dt, 40); n > 0; n--) { const sz = rr(2.5, 6), a = rnd() * TAU; P(K_SHARD, M_BILL, _b.x + Math.cos(a) * rr(4, 10), _b.y + rr(-6, 6), _b.z + Math.sin(a) * rr(4, 10), 0, 0, 0, Q.freeze - t + 0.35, sz * 0.4, sz, rnd() < 0.5 ? ICE : FROST, 1, 0, 0, rnd() * TAU, 0, rr(0.7, 1), 0.1, 0.9, 0, 0, 0.2); }
        for (let n = due2(s, dt, 18); n > 0; n--) { smoke(_b.x + rr(-9, 9), _b.y - 5, _b.z + rr(-9, 9), rr(-3, 3), rr(-18, -8), rr(-3, 3), 1.1, 4, 11, FROST, 0.45); twinkle(_b.x, _b.y, _b.z, 1, 9, ICE, 0); }
        if (t > Q.freeze - 0.05 && s.last < 0) { s.last = 0; crack(_b.x, _b.y, _b.z, 19, ICE, FROST, 13); }
        break;
      }
      case 'chimney': {     // a chimneyful of snow comes down with the foe
        if (t < Q.peak || t > Q.hit) break;
        chest(V, _b);
        for (let n = due2(s, dt, 18); n > 0; n--) { smoke(_b.x + rr(-9, 9), _b.y, _b.z + rr(-9, 9), rr(-3, 3), rr(4, 14), rr(-3, 3), 1.1, 4, 11, FROST, 0.45); twinkle(_b.x, _b.y, _b.z, 1, 9, ICE, 0); }
        break;
      }
      case 'delivery':      // Santa's sack run
      case 'horntoss': {    // snow and ice thrown up behind the charge
        if (t < Q.scoop) break;
        for (let n = due(s, dt, 24); n > 0; n--) smoke(p.x + rr(-9, 9), 3, p.z + rr(-9, 9), rr(-12, 12), rr(10, 24), rr(-12, 12), rr(0.7, 1.2), 5, 14, FROST, 0.55);
        for (let n = due2(s, dt, 20); n > 0; n--) bits(K_SHARD, p.x, 1, p.z, 0, 0, 1, 6, 26, 16, 42, ICE, 1, 3.6, 1.3, 0.7, 1.1);
        break;
      }
      case 'scissors': {    // blades of light scything round the flip
        if (t < Q.leap || t > Q.flip) break;
        chest(A, _a);
        for (let n = due(s, dt, 17); n > 0; n--) P(K_ARC, M_BILL, _a.x, _a.y, _a.z, 0, 0, 0, 0.24, 18, 46, rnd() < 0.5 ? AMETH : PRISMW, 1.15, 0, 0, rnd() * TAU, 10, 1, 0, 0.25);
        for (let n = due2(s, dt, 26); n > 0; n--) { const a = rnd() * TAU, sz = rr(2, 4.5); P(KL_SHARD, M_BILL, _a.x + Math.cos(a) * 9, _a.y + rr(-6, 6), _a.z + Math.sin(a) * 9, Math.cos(a) * 26, rr(-6, 18), Math.sin(a) * 26, rr(0.35, 0.6), sz, 1, AMETH, 1.2, 0.8, 30, rnd() * TAU, rr(-8, 8), 0.8); }
        break;
      }
      case 'prismdriver': { // the corkscrew throws cut light round it
        if (t < Q.jump || t > Q.spike) break;
        chest(V, _b);
        for (let n = due(s, dt, 34); n > 0; n--) { const a = rnd() * TAU, sz = rr(2.4, 5.4); P(KL_SHARD, M_BILL, _b.x + Math.cos(a) * 12, _b.y + rr(-8, 12), _b.z + Math.sin(a) * 12, -Math.sin(a) * 46, rr(-5, 8), Math.cos(a) * 46, rr(0.3, 0.55), sz, sz * 0.5, rnd() < 0.35 ? PRISMW : AMETH, 1.2, 1, 0, rnd() * TAU, rr(-8, 8), 0.8, 0, 0.4); }
        for (let n = due2(s, dt, 10); n > 0; n--) P(K_ARC, M_FLAT, _b.x, _b.y - 6 + rr(-6, 6), _b.z, 0, 0, 0, 0.26, 24, 40, rnd() < 0.5 ? AMETH : PRISMW, 1.1, 0, 0, rnd() * TAU, 11, 1, 0, 0.25);
        break;
      }
      case 'rootlock': {    // roots burst up round it and haul it into the air
        if (t > Q.hit) break;
        const q = V.pos;
        for (let n = due2(s, dt, 20); n > 0; n--) { const a = rnd() * TAU, r = rr(7, 16), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; spike(x, z, (q.x - x) * 0.55, Math.max(9, q.y + rr(2, 14)), (q.z - z) * 0.55, rr(0.5, 0.8), rr(3.6, 6)); }
        if (s.last < 0) { s.last = 0; rocks(q.x, 1, q.z, cnt(14), 26, 46, EARTH, 0.6, 2.2); dustRing(q.x, q.z, cnt(12), 8, 18, 36, 5, 12, 1.2, DUST, 0.62); }
        for (let n = due(s, dt, 16); n > 0; n--) leaf(q.x, q.y + 6, q.z, 9, 10);
        break;
      }
      case 'timber': {      // the felled trunk sheds bark and leaves on the way down
        if (t < Q.peak || t > Q.hit) break;
        chest(A, _a);
        for (let n = due(s, dt, 26); n > 0; n--) leaf(_a.x, _a.y, _a.z, 9, 12);
        for (let n = due2(s, dt, 18); n > 0; n--) bits(K_PLANK, _a.x + rr(-6, 6), _a.y + rr(-4, 8), _a.z + rr(-6, 6), 0, 0, 1, 2, 12, 2, 16, BARK, 1.2, 3.4, 1.4, 0.3, 0.6);
        break;
      }
      case 'coil': {        // the rolling ball throws sparks off its plates
        if (t < Q.peak) break;
        chest(A, _a); chest(V, _b);
        for (let n = due(s, dt, 60); n > 0; n--) { const a = rnd() * TAU; P(K_SPARK, M_VEL, p.x + Math.cos(a) * 6, 1.5, p.z + Math.sin(a) * 6, Math.cos(a) * rr(30, 90), rr(20, 60), Math.sin(a) * rr(30, 90), rr(0.3, 0.55), rr(0.8, 1.4), 0.3, SPARK, 1.4, 1.5, 60, 0, 0, 8, 0, 0.3); }
        for (let n = due2(s, dt, 12); n > 0; n--) bolt(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, 3, 3, 2.2, rnd() < 0.5 ? MAGNET : col, 1.2, 0.11);
        break;
      }
      case 'clamp': {       // the field that holds it: arcs from one body to the other, scrap and sparks dragged in
        if (t < Q.grip || t > Q.peak) break;
        chest(V, _b); chest(A, _a);
        LV(E_WISP, M_BILL, _b.x, _b.y, _b.z, 22 + 3 * Math.sin(T * 30), MAGNET, 0.6, T * 4, 1, 0, 1, 0, (T * 46) % 63, (T * 46) % 63);
        for (let n = due2(s, dt, 13); n > 0; n--) bolt(_a.x, _a.y + rr(-6, 6), _a.z, _b.x + rr(-6, 6), _b.y + rr(-6, 6), _b.z + rr(-6, 6), 4, 4, 2, rnd() < 0.7 ? MAGNET : col, 1.2, 0.12);
        for (let n = due(s, dt, 26); n > 0; n--) { const a = rnd() * TAU, r = rr(14, 24), l = 0.3, y = rr(-8, 8); for (let j = 0; j < 2; j++) P(j ? K_PLANK : K_SPARK, j ? M_BILL : M_VEL, _b.x + Math.cos(a + j) * r, _b.y + y, _b.z + Math.sin(a + j) * r, -Math.cos(a + j) * r / l, -y / l, -Math.sin(a + j) * r / l, l, j ? rr(1, 2.4) : 1, 0.7, j ? STEEL : MAGNET, 1.2, 0, 0, rnd() * TAU, j ? 9 : 0, j ? 0.6 : 7, 0.2, 0.6); }
        break;
      }
    }
  }
  /** Glints here and there within r of (x, y, z), over `late` seconds. */
  function twinkle(x, y, z, n, r, col, late) {
    for (let i = 0; i < n; i++) P(K_GLINT, M_BILL, x + rr(-r, r), Math.max(1.5, y + rr(-r, r) * 0.6), z + rr(-r, r), 0, 0, 0, rr(0.13, 0.26), rr(7, 14), 3, col, 1, 0, 0, rr(-0.3, 0.3), 0, 1, 0, 0.2, 0, rnd() * late, 0, 0, 5);
  }
  /** n spouts of water round (x, z), r out, h0 to h1 tall. */
  function waterRing(x, z, n, r, h0, h1, late) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * 0.4, q = r * rr(0.75, 1.15); spout(x + Math.cos(a) * q, z + Math.sin(a) * q, rr(h0, h1), rr(0.72, 1), rr(1, 1.5), WATER, 0.95, rnd() * late); }
  }
  /** A blow mid-move (jolt: the spike, the squeeze, the knee): its element is driven out through the body. */
  function elemJolt(id, x, y, z) {
    const s = sigFx[id];
    if (!s || !s.def) return;
    const col = colOf(id), alt = palOf(id).alt;
    spray(s.elem, x, y, z, cnt(15), 76, 1.2, col);
    burnUp(s.elem, x, y, z, cnt(6), 13, 10, col, alt);
    front(x, z, 8, 34, 0.34, col, 1, 2.6);
    if (s.elem === 'metal' || s.elem === 'storm') for (let i = 0; i < 4; i++) { const a = rnd() * TAU; bolt(x, y, z, x + Math.cos(a) * 22, Math.max(0.6, y + rr(-10, 8)), z + Math.sin(a) * 22, 4, 3, 2.6, s.elem === 'metal' ? MAGNET : alt, 1.3, 0.16); }
  }
  /** The landing of a signature (the last throw:land), on top of the stock slam. */
  function elemImpact(id, x, z, w) {
    const s = sigFx[id], A = fighter(id);
    const elem = s && s.elem, col = colOf(id), alt = palOf(id).alt;
    if (!elem || ctx.isWater(x, z)) return;
    const R = 14 + 18 * w;
    if (elem === 'atom' || elem === 'storm' || elem === 'core') ownAccent(A, x, z, 18 + 12 * w);
    switch (elem) {
      case 'atom':
        licks(x, z, 9, R * 1.3, 0.6, cnt(14), 14 + 5 * w, col);
        blaze(x, z, cnt(9), R * 0.8, 17, col, alt);
        jets(x, z, FULL ? 4 : 2, 13, 54, 6, col, alt);
        emitter(E_EMBERS, x, 0, z, 2.6, col, R * 0.6);
        break;
      case 'storm':
        skyBolt(x, z, alt, 1.2, 0);
        crawl(x, z, FULL ? 7 : 3, R * 1.25, 2.8, col, alt, 0.2);
        emitter(E_ARCS, x, 0, z, 1.8, alt, R * 0.7, 0.1);
        break;
      case 'core':
        blaze(x, z, cnt(10), R * 0.7, 15, SPARK, col);
        for (let i = 0; i < cnt(8); i++) smoke(x + rr(-9, 9), 4, z + rr(-9, 9), rr(-9, 9), rr(10, 22), rr(-9, 9), rr(1.2, 2), 5, 14, STEAM, 0.45, rnd() * 0.2);
        burnUp('prism', x, 6, z, cnt(6), 15, 14, col, alt); // (plasma: strands of it)
        jets(x, z, FULL ? 3 : 1, 9, 46, 6, col, alt);
        break;
      case 'magma':         // the mat splits and the caldera shows through
        embered(x, z, R * 2.2, 3.4, MAGMA, 1.25, rnd() * TAU, 0.24);
        licks(x, z, 8, R * 1.2, 0.6, cnt(12), 14 + 4 * w, MAGMA);
        jets(x, z, FULL ? 4 : 2, 11, 50, 6, MAGMA, LAVA);
        emitter(E_EMBERS, x, 0, z, 2.8, MAGMA, R * 0.6); emitter(E_SMOLDER, x, 0, z, 3, col, R * 0.5, 0.2);
        break;
      case 'tide':          // the pressure lets go: a burst of the trench
        spout(x, z, 44 + 26 * w, 0.75, 1.5, SEA, 1); waterRing(x, z, FULL ? 7 : 4, R * 0.65, 16, 30, 0.14);
        ripple(x, z, 8, R * 2.4, 1, 7, 0.8, SEA); front(x, z, R * 1.7, 5, 0.42, SEA, 1.1, 3); // (the implosion, closing in)
        dustRing(x, z, cnt(12), 6, 18, 42, 6, 15, 1.4, STEAM, 0.5);
        break;
      case 'frost':         // it shatters: ice out in all directions, cold rolling off low along the floor
        P(K_HIT, M_FLAT, x, 0.4, z, 0, 0, 0, 0.9, R * 2.6, R * 3, ICE, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.6, 0, 0, 23);
        embered(x, z, R * 2, 2.6, ICE, 1, rnd() * TAU, 0.24);
        dustRing(x, z, cnt(18), R * 0.4, 26, 62, 6, 17, 1.8, FROST, 0.62);
        twinkle(x, 12, z, cnt(12), R, ICE, 0.7);
        break;
      case 'prism':         // light cut in blades, standing out of the ground
        for (let i = 0, n = cnt(9 + 6 * w); i < n; i++) { const a = i / n * TAU + rr(-0.2, 0.2), r = R * rr(0.45, 0.95), h = rr(12, 26); spike(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a) * h * 0.35, h, Math.sin(a) * h * 0.35, rr(0.8, 1.3), h * 0.42, rnd() * 0.08, KL_SHARD, rnd() < 0.3 ? PRISMW : AMETH); }
        for (let i = 0; i < 3; i++) P(K_ARC, M_FLAT, x, 0.5 + i * 0.4, z, 0, 0, 0, 0.3, 24, R * 2, i & 1 ? PRISMW : AMETH, 0.95, 0, 0, rnd() * TAU, 5, 1, 0, 0.25, 0, i * 0.05);
        break;
      case 'root':          // the roots tear up the floor round it
        for (let i = 0, n = cnt(10 + 7 * w); i < n; i++) { const a = i / n * TAU + rr(-0.25, 0.25), r = R * rr(0.5, 1.05), h = rr(12, 25); spike(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a) * h * 0.5, h, Math.sin(a) * h * 0.5, rr(1, 1.6), h * 0.3, rr(0, 0.12)); }
        for (let i = 0; i < cnt(5); i++) wisp(x + rr(-R, R) * 0.7, rr(4, 12), z + rr(-R, R) * 0.7, 0, 8, 0, rr(0.6, 1), 9, 15, SAP, 0.6, rnd() * 0.3); // (spores)
        break;
      case 'metal':         // steel on steel: the field lets go into the ground
        crawl(x, z, FULL ? 7 : 3, R * 1.3, 2.8, MAGNET, col, 0.2);
        front(x, z, 5, R * 2, 0.4, MAGNET, 1.1, 3.4, 0.03);
        emitter(E_ARCS, x, 0, z, 1.4, MAGNET, R * 0.6, 0.1);
        break;
    }
    spray(elem, x, 1.5, z, cnt(16 + 14 * w), 66 + 22 * w, 1.35, col);
    flashLight(x, 8, z, col, 9 + 5 * w, 0.45);
  }
  function elemFinImpact(elem, x, z, R, col, alt) {
    spray(elem, x, 3, z, cnt(40), 118, 2, col);
    if (elem === 'magma') {
      embered(x, z, R * 1.6, 5.5, MAGMA, 1.3, rnd() * TAU, 0.26);
      licks(x, z, 14, R * 0.7, 0.8, cnt(18), 20, MAGMA);
      jets(x, z, FULL ? 6 : 3, 18, 92, 8, MAGMA, LAVA);
      bombs(x, 2, z, FULL ? 7 : 3, 66, 92, BASALT, 3.4, EARTH, 2.4);
      emitter(E_EMBERS, x, 0, z, 6, MAGMA, R * 0.5, 0.2);
    } else if (elem === 'tide') {
      { const ex = x - fxEye.x, ez = z - fxEye.z, l = Math.hypot(ex, ez) || 1; spout(x + ex / l * 24, z + ez / l * 24, 92, 0.5, 1.8, SEA, 1); } // (behind the one lying there)
      waterRing(x, z, FULL ? 9 : 5, R * 0.46, 24, 44, 0.24);
      front(x, z, R * 1.2, 8, 0.55, SEA, 1.1, 5); ripple(x, z, 12, R * 1.5, 1.7, 12, 0.9, SEA);
      dustRing(x, z, cnt(20), 12, 50, 90, 9, 22, 2, STEAM, 0.55);
    } else if (elem === 'frost') {
      P(K_HIT, M_FLAT, x, 0.65, z, 0, 0, 0, 1.4, R * 2.1, R * 2.4, ICE, 1.1, 0, 0, rnd() * TAU, 0, 1, 0, 0.6, 0, 0, 29);
      dustRing(x, z, cnt(24), R * 0.3, 50, 92, 9, 24, 2.4, FROST, 0.62);
      twinkle(x, 22, z, cnt(22), R * 0.7, ICE, 1.4);
    } else if (elem === 'prism') {
      for (let i = 0; i < 5; i++) P(K_ARC, M_FLAT, x, 0.6 + i * 0.5, z, 0, 0, 0, 0.42, 34, R * 1.7, i % 2 ? AMETH : PRISMW, 0.95, 0, 0, rnd() * TAU, 5, 1, 0, 0.25, 0, i * 0.07);
    } else if (elem === 'root') {
      for (let i = 0; i < cnt(9); i++) wisp(x + rr(-R, R) * 0.5, rr(5, 20), z + rr(-R, R) * 0.5, 0, 9, 0, rr(0.8, 1.4), 12, 20, SAP, 0.6, rnd() * 0.6);
    } else if (elem === 'metal') {
      crawl(x, z, FULL ? 11 : 5, R * 0.8, 3.4, MAGNET, col, 0.5);
      emitter(E_ARCS, x, 0, z, 3, MAGNET, R * 0.5, 0.2);
    }
  }

  // ---- landmark set pieces (spots.js), foreign objects, thrown buildings (props.js) ----
  function fxSpot(e) {
    const x = e.x, y = Math.max(1, e.y || 0), z = e.z, w = Math.min(1.2, 0.6 + 0.6 * (e.impact || 0.5));
    if (e.spot === 'fountain') {
      // the body lands in the basin: the fountain goes off as a geyser, spray ringing out, pink granite flying
      const near = Math.hypot(x - 29.5, z - 4.4) < 30, cx = near ? 29.5 : x, cz = near ? 4.4 : z;
      spout(cx, cz, 60 + 14 * w, 0.55, 1.9, WATER, 1); spout(cx, cz, 42 + 10 * w, 0.85, 1.5, FROST, 0.9, 0.08);
      waterRing(cx, cz, FULL ? 9 : 5, 11, 20, 34, 0.3);
      ripple(cx, cz, 6, 48, 1, 6, 0.8, WATER);
      spray('tide', cx, 8, cz, cnt(34), 74, 1.7, WATER);
      dustRing(cx, cz, cnt(12), 8, 16, 32, 6, 15, 1.5, STEAM, 0.5);
      bits(K_ROCK, x, 1, z, 0, 0, cnt(18), 10, 34, 24, 60, GRANITE, 1, 3, 1.8);
    } else if (e.spot === 'lake') {
      // the wave: a curtain of water thrown up in a ring, a wide ripple, foam rolling out
      waterRing(x, z, FULL ? 13 : 7, 20, 36 * w, 62 * w, 0.2);
      ripple(x, z, 12, 124, 2, 12, 0.85, WATER, 0.05); ripple(x, z, 8, 84, 1.6, 8, 0.6, WATER, 0.3);
      dustRing(x, z, cnt(22), 20, 30, 62, 8, 20, 2, STEAM, 0.55);
    } else if (e.spot === 'ltracks') {
      // the third rail: a blue crack at contact, current over the body, sparks racing both ways along the track
      crack(x, y + 4, z, 28, ELEC, PALE, 15);
      flashLight(x, y + 6, z, ELEC, 12, 0.5);
      for (let k = -1; k <= 1; k += 2) {
        for (let i = 0; i < cnt(20); i++) P(K_SPARK, M_VEL, x + rr(-3, 3), rr(1, 6), z, rr(-10, 10), rr(5, 34), k * rr(60, 170), rr(0.35, 0.7), rr(0.8, 1.6), 0.3, rnd() < 0.5 ? PALE : ELEC, 1.4, 1.4, 50, 0, 0, rr(8, 12), 0, 0.3);
        bolt(x, 1, z, x + rr(-2, 2), 1, z + k * rr(30, 50), FULL ? 6 : 4, 3, 3, ELEC, 1.4, 0.25);
      }
      const em = emitter(E_RAIL, x, 0, z, 1.2, ELEC);
      if (em) em.who = e.who;
    } else if (e.spot === 'michigan') {
      // a glass shower from the height of the impact, and the dust it knocks out
      for (let i = 0; i < cnt(8); i++) dust(x + rr(-6, 6), y + rr(-6, 6), z + rr(-6, 6), rr(-10, 10), rr(-4, 6), rr(-10, 10), rr(1.4, 2.2), 6, rr(14, 24), CONCRETE, 0.65);
      for (let i = 0; i < cnt(56); i++) { const a = rnd() * TAU, sp = rr(4, 30), sz = rr(1, 3.6); P(K_SHARD, M_BILL, x + rr(-8, 8), y + rr(-4, 14), z + rr(-8, 8), Math.cos(a) * sp, rr(-4, 18), Math.sin(a) * sp, rr(1.6, 2.4), sz, sz, GLASS, 1, 0.5, 52, rnd() * TAU, rr(-12, 12), rr(0.7, 1.2), 0, 0.8); }
      twinkle(x, y - 4, z, cnt(20), 14, GLASS, 1.1);
    } else if (e.spot === 'bean') {
      // Cloud Gate throws it back: the mirror flashes, crescents of light come off the steel
      crack(x, y + 6, z, 26, PALE, GLASS, 17);
      for (let i = 0; i < 4; i++) P(K_ARC, M_BILL, x, y + 6, z, 0, 0, 0, 0.36, 24, 60 + 10 * i, i & 1 ? GLASS : PALE, 1.1, 0, 0, i * 1.57 + rnd(), 3, 1, 0, 0.25, 0, i * 0.04, 0, 0, 8);
      sparks(x, y + 6, z, 0, 0.4, 0, cnt(22), 50, 120, 1.4, PALE, 1.1, 0.5, 40, 1.4);
      flashLight(x, y + 6, z, WHITE, 8, 0.35);
    }
  }
  /** Steel on kaiju: an orange spray, steel chips and a hard burst, bigger than a heavy. */
  function fxSteel(x, y, z, dx, dz, w) {
    bits(K_PLANK, x, y, z, dx, dz, cnt(7 + 8 * w), 6, 36, 10, 50, STEEL, 1.1, 3.2, 1.6, 0.35, 0.9);
    sparks(x, y, z, dx, 0.5, dz, cnt(20 + 20 * w), 40, 130, 0.9, SPARK, 1.1, 0.55, 60, 1.4);
    sparks(x, y, z, 0, 1, 0, cnt(10), 20, 70, 1.2, STARY, 0.8, 0.5, 50, 1.4);
    crack(x, y, z, 13 + 11 * w, SPARK, STARY, 13);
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
    const sig = SIG[f.key] || SIG.gorrak, cfg = f.cfg || {};
    // (as saturated as it goes: the sprites make their own dark edge and white heart out of it)
    pal[id].main.setHex(cfg.beam && cfg.beam.color !== undefined && f.key !== 'mecha' ? cfg.beam.color : sig[0]); pal[id].main.getHSL(_hsl); pal[id].main.setHSL(_hsl.h, 1, Math.min(0.56, _hsl.l)); // (Mechra: the orange she fires, game.js PLASMA; her card is crimson, and so is Ferrumaw)
    pal[id].alt.setHex(sig[1]); pal[id].alt.getHSL(_hsl); pal[id].alt.setHSL(_hsl.h, Math.max(0.85, _hsl.s), Math.min(0.5, _hsl.l));

    // the body glow: the same hue at full saturation (a pale signature like Tridon's 0xffee66 would bleach the model)
    pal[id].main.getHSL(_hsl); pal[id].glow.setHSL(_hsl.h, 1, 0.5);
  }
  function resetState() {
    for (const id of ['player', 'rival']) {
      const s = st[id];
      s.auraAcc = 0; s.full = false; s.exhausted = false; s.steamAcc = 0; s.blockK = 0; s.stunT = 0; s.trail.on = false; s.tele.on = false; s.tele.after = 0; s.bed = null;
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
  function frame(dt, dtReal = dt) {
    L.n = 0;
    // (light has a clock of its own: it goes on crackling, slower, while the blow holds the two of them still)
    dT = Math.max(dt, dt + (dtReal - dt) * 0.35);
    T += dT;
    const a = W.player, b = W.rival, U = S.mat.uniforms;
    if (a && b) {
      if (dt > 0) tickEmitters(dt);
      tickLater();
      tickFighter(a, st.player, dt); tickFighter(b, st.rival, dt);
      plough(a, st.player, dt); plough(b, st.rival, dt);
      tickLock(dt); tickTeles(dt); tickFinisher(dt);
      if (dt > 0) { tickSig('player', dt); tickSig('rival', dt); }
      // (where the two of them are, for the dust that would come between them and the lens)
      // (one that lies there is as wide as it was tall)
      for (let i = 0; i < 2; i++) { const f = i ? b : a, flat = f.state === 'downed' || f.state === 'pinned' || f.state === 'ko' || (fin.on && fin.hit && fin.target === f.id); chest(f, _a); U.uBody.value[i].set(_a.x, _a.y, _a.z, (f.radius || 12) * (flat ? 1.6 : 1)); }
    } else U.uBody.value[0].w = U.uBody.value[1].w = 0;
    tickLight(dT);
    if (dip > 0) { if (!fin.on || fin.hit) dip = Math.max(0, dip - dt * 0.3); setLookFxDip(dip); }
    U.uT.value = T;
    fxShared.feed();
    _flush(B, false);
    B.mesh.visible = T < B.until;
    L.g.instanceCount = L.n;
    L.mesh.visible = L.n > 0;
    if (L.n > 0) { L.lo = 0; L.hi = L.n - 1; _flush(L, false); } else { L.lo = 1e9; L.hi = -1; }
  }

  return {
    start() {
      S = _sys(); B = S.burst; L = S.live;
      _findSheets();
      T = 0; spawned = 0;
      B.arr.fill(0); B.cur = 0; B.dcur = 0; B.lcur = 0; B.until = 0; B.lo = 1e9; B.hi = -1; _flush(B, true);
      L.n = 0; L.g.instanceCount = 0;
      S.mat.uniforms.uT.value = 0;
      B.mesh.visible = false; L.mesh.visible = false;
      if (ctx.scene) { ctx.scene.add(B.mesh); ctx.scene.add(L.mesh); }
      resetState();
      setPal('player', W.player); setPal('rival', W.rival);

      on(EV.MATCH_START, () => { _findSheets(); if (W.player && W.rival) { setPal('player', W.player); setPal('rival', W.rival); } }); // a title defense swaps the rival
      on(EV.STRIKE_START, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        const te = st[f.id].tele;
        te.on = true; te.t = 0; te.after = 0; te.dur = Math.max(0.12, e.windup || 0.3);
        te.heavy = e.kind !== 'light';
        te.both = e.kind === 'splash' || (e.kind === 'light' && e.combo === 3); // strike_3 is the double hammer
        te.hand = e.kind === 'light' && e.combo === 1 ? 'handL' : 'handR';       // the jab is the lead hand
        te.paths[0].on = te.paths[1].on = false;
      });
      on(EV.STRIKE_LANDED, (e) => {
        const f = fighter(e.who);
        if (f && st[f.id].tele.on) { st[f.id].tele.on = false; st[f.id].tele.after = 0.12; }
        if (sigFx[e.who] && sigFx[e.who].def) elemJolt(e.who, e.x, e.y, e.z); // a blow inside a signature (the spike, the squeeze)
        if (e.kind === 'splash' || e.kind === 'stomp') { fxSlam(e.x, e.z, 0.7 + 0.5 * e.impact, colOf(e.who), e.kind === 'splash' ? 1 : 0); return; }
        fxStrike(e, e.kind === 'weapon' ? 1.3 : 1);
        if (e.kind === 'weapon') fxWeaponHit(e, false);
      });
      on(EV.STRIKE_BLOCKED, (e) => { fxBlock(e); if (e.kind === 'weapon') fxWeaponHit(e, true); });
      on(EV.SPOT_HIT, fxSpot);
      on(EV.WEAPON_PICKUP, (e) => {
        crack(e.x, e.y, e.z, 11, SPARK, colOf(e.who), 9);
        sparks(e.x, e.y, e.z, 0, 1, 0, cnt(12), 24, 66, 1.2, SPARK, 0.9, 0.45, 60, 1.4);
        dustRing(e.x, e.z, cnt(6), 5, 12, 24, 4, 9, 0.8, DUST, 0.5);
      });
      on(EV.WEAPON_BREAK, (e) => {
        fxSteel(e.x, e.y, e.z, 0, 0, 1.4);
        bits(K_PLANK, e.x, e.y, e.z, 0, 0, cnt(6), 8, 34, 16, 50, GOLD, 3, 6, 1.9, 0.2, 0.34); // (the girder's own yellow)
        flashLight(e.x, e.y, e.z, SPARK, 8, 0.3);
      });
      // a building torn up out of the ground, and brought down on somebody
      on(EV.PROP_LIFT, (e) => {
        dustRing(e.x, e.z, cnt(14), 9, 20, 44, 6, 16, 1.4, DUST, 0.66); dirtRing(e.x, e.z, cnt(8), 8, 14, 12, 24, 0.1);
        rocks(e.x, 1, e.z, cnt(16), 26, 46, CONCRETE, 0.7, 3); sparks(e.x, 3, e.z, 0, 1, 0, cnt(12), 24, 70, 1.1, SPARK, 0.9, 0.5, 60, 1.4, 0.3);
      });
      on(EV.PROP_HIT, (e) => {
        const A = fighter(e.who), V = fighter(e.target);
        if (e.blocked) { fxBlock(e); return; }
        if (A && V) dir2(A.pos.x, A.pos.z, V.pos.x, V.pos.z); else { _dx = 0; _dz = 1; }
        wallBurst(e.x, Math.max(5, e.y), e.z, _dx * 0.6, _dz * 0.6, colOf(e.who), 1);
      });
      on(EV.PROP_CRASH, (e) => { if (e.cause === 'miss' || e.cause === 'drop') wallBurst(e.x, Math.max(4, e.y), e.z, 0, 0, SPARK, 0.6); });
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
        const a = fighter(e.who), b = fighter(e.target);
        if (b) hide(b, e.x, e.y, e.z, 0, 0, cnt(5), 0.8);
        sparks(e.x, e.y, e.z, 0, 0.6, 0, cnt(16), 36, 96, 1.3, SPARK, 1, 0.45, 70, 1.4);
        crack(e.x, e.y, e.z, 13, SPARK, colOf(e.who), 11);
        if (a && b) dustRing((a.pos.x + b.pos.x) / 2, (a.pos.z + b.pos.z) / 2, cnt(8), 12, 12, 24, 4, 9, 0.9, DUST, 0.5); // (both dig their feet in)
      });
      on(EV.PICKUP, () => { lock = true; });
      on(EV.GRAB_REVERSED, (e) => {
        lock = true;
        const a = fighter(e.who), b = fighter(e.target);
        if (!a || !b) return;
        chest(a, _a); chest(b, _b);
        goldTurn((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2, 19);
      });
      on(EV.GRAB_ESCAPED, (e) => {
        lock = false;
        const a = fighter(e.who);
        if (!a) return;
        st[a.id].trail.on = false; // (out of a giant swing: the thrown body's streaks went on with it for seconds)
        chest(a, _a);
        for (let i = 0; i < cnt(10); i++) { const q = rnd() * TAU; blades(_a.x, _a.y, _a.z, Math.cos(q), Math.sin(q * 2.3) * 0.6, Math.sin(q), 1, 110, 0.1, colOf(e.who), 1.4, 0.24); }
        sparks(_a.x, _a.y, _a.z, 0, 0.6, 0, cnt(14), 40, 100, 1.3, colOf(e.who), 1, 0.45, 50, 1.3);
        dustRing(a.pos.x, a.pos.z, cnt(8), 8, 18, 34, 4, 10, 0.9, DUST, 0.5);
        crack(_a.x, _a.y, _a.z, 16, colOf(e.who), palOf(e.who).alt, 13);
      });
      on(EV.LIFT_START, (e) => {
        lock = false;
        const a = fighter(e.who);
        if (!a) return;
        front(a.pos.x, a.pos.z, 7, 30, 0.36, colOf(e.who), 1, 2.2);
        dustRing(a.pos.x, a.pos.z, cnt(9), 10, 14, 28, 4, 10, 1, DUST, 0.55);
        ripple(a.pos.x, a.pos.z, 6, 30, 0.6, 4, 0.5);
      });
      on(EV.SWING_SPIN, (e) => {
        const a = fighter(e.who), V = fighter(e.target);
        if (!a) return;
        // each turn winds the air up further: crescents of it flat round the pair, dust drawn round after them
        const col = colOf(e.who), k = Math.min(5, e.turns);
        for (let i = 0; i < 2; i++) P(K_ARC, M_FLAT, a.pos.x, 5 + i * 7, a.pos.z, 0, 0, 0, 0.4, 46 + 5 * k, 62 + 6 * k, i ? palOf(e.who).alt : col, 0.75 + 0.1 * k, 0, 0, rnd() * TAU, 9, 1, 0, 0.25);
        for (let i = 0, n = cnt(8 + 2 * k); i < n; i++) { const q = i / n * TAU, r = rr(20, 28), sp = 22 + 6 * k; dust(a.pos.x + Math.cos(q) * r, 3, a.pos.z + Math.sin(q) * r, -Math.sin(q) * sp + Math.cos(q) * 10, rr(3, 9), Math.cos(q) * sp + Math.sin(q) * 10, rr(0.7, 1.1), 5, rr(9, 13), DUST, 0.55); }
        if (V && !st[V.id].trail.on) startTrail(V, 'sig', e.who);
      });
      on(EV.THROW_LAUNCH, (e) => { lock = false; fxLaunch(e); });
      on(EV.THROW_LAND, (e) => {
        const V = fighter(e.target);
        if (V) st[V.id].trail.on = false;
        const sf = sigFx[e.who], hd = W.grapple && W.grapple.hold, w = Math.min(1.25, 0.45 + (e.impact || 0.5) * 0.8);
        const last = sf && sf.def && !(hd && hd.phase === 'sig' && hd.who === e.who); // the signature is down
        if (e.surface === 'water') { lastSlamT = T; lastSlamX = e.x; lastSlamZ = e.z; waterBurst(e.x, e.z, w); }
        else if (e.surface !== 'building' && e.surface !== 'ropes') fxSlam(e.x, e.z, w, colOf(e.who), 0, V); // (building:impact / rope:rebound draw those)
        if (last) { if (e.surface !== 'water') elemImpact(e.who, e.x, e.z, w); sf.def = null; } // its element on top of the slam
      });
      on(EV.BUILDING_IMPACT, fxBuilding);
      on(EV.ROPE_REBOUND, fxRope);
      on(EV.ROPE_SNAP, fxRopeSnap);
      on(EV.POST_IMPACT, (e) => {
        const A = W.arena && W.arena.info, V = fighter(e.who);
        if (!A) return;
        const w = Math.min(1.2, (e.impact || 0.5) + (e.toppled ? 0.4 : 0)), y = A.postH * 0.6;
        if (V) dir2(V.pos.x, V.pos.z, e.x, e.z); else { _dx = 0; _dz = 1; }
        // steel on kaiju, and the floodlight head throwing sparks and glass
        fxSteel(e.x, y, e.z, _dx, _dz, w);
        sparks(e.x, A.postH + 2, e.z, 0, 0.2, 0, cnt(18), 20, 70, 1.2, SPARK, 0.9, 0.8, 60, 1.4, 0.3);
        bits(K_SHARD, e.x, A.postH + 2, e.z, 0, 0, cnt(12), 4, 26, 0, 20, GLASS, 0.7, 2, 1.6);
        P(E_BURST, M_BILL, e.x, A.postH + 3, e.z, 0, 0, 0, 0.35, 12, 18, STARY, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.5, 0, 0.05, 16, 52);
        if (e.toppled) { dustRing(e.x, e.z, cnt(14), 4, 18, 38, 5, 14, 1.3, DUST, 0.66); rocks(e.x, 1, e.z, cnt(10), 24, 36, CONCRETE, 0.7, 2.6); flashLight(e.x, y, e.z, SPARK, 8, 0.3); }
      });
      on(EV.GRAB_MOVE, (e) => {
        // the holder commits: light drawn in to its chest, so the move out of the lock-up has a beat to read
        const a = fighter(e.who);
        if (!a) return;
        if (e.type === 'signature') sigStart(e);
        chest(a, _a);
        const d = Math.max(0.15, Math.min(0.5, e.dur || 0.3)), col = colOf(e.who);
        for (let i = 0, n = cnt(16); i < n; i++) { const q = rnd() * TAU, el = rr(-0.6, 0.9), r = rr(16, 26), ox = Math.cos(q) * Math.cos(el) * r, oy = Math.sin(el) * r, oz = Math.sin(q) * Math.cos(el) * r, l = d * rr(0.55, 1); P(K_SPARK, M_VEL, _a.x + ox, _a.y + 3 + oy, _a.z + oz, -ox / l, -oy / l, -oz / l, l, 1.5, 0.8, col, 1.2, 0, 0, 0, 0, 7, 0.4, 0.6); }
      });
      on(EV.WATER_IMPACT, (e) => {
        if (T - lastSlamT < 0.15 && Math.hypot(e.x - lastSlamX, e.z - lastSlamZ) < 16) return;
        lastSlamT = T; lastSlamX = e.x; lastSlamZ = e.z;
        waterBurst(e.x, e.z, Math.min(1.3, 0.3 + 0.33 * e.size));
      });
      on(EV.KNOCKDOWN, (e) => {
        if (e.cause === 'finisher') return;
        fxSlam(e.x, e.z, Math.min(1.1, 0.35 + (e.impact || 0.4) * 0.7), colOf(e.by === 'player' || e.by === 'rival' ? e.by : e.who), 0, fighter(e.who), e.cause === 'ko' ? 0.42 : 0); // (a knockout is told as it begins to go over)
      });
      on(EV.GETUP, (e) => { dustRing(e.x, e.z, cnt(7), 8, 10, 22, 4, 9, 0.9, DUST, 0.5); const f = fighter(e.who); if (f) hide(f, e.x, 6, e.z, 0, 0, cnt(4), 0.5); });
      on(EV.PIN_COUNT, fxPinCount);
      on(EV.PIN_KICKOUT, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        chest(f, _a);
        const x = _a.x, y = _a.y, z = _a.z, col = e.near ? GOLD : colOf(e.who), s = e.near ? 24 : 16;
        for (let i = 0; i < cnt(12); i++) { const q = rnd() * TAU; blades(x, y, z, Math.cos(q), rr(0.1, 1), Math.sin(q), 1, e.near ? 150 : 100, 0.1, col, 1.5, 0.28); }
        P(K_ARC, M_BILL, x, y, z, 0, 0, 0, 0.3, s * 1.3, s * 2.4, col, 1.1, 0, 0, rnd() * TAU, 5, 1, 0, 0.3, 0, 0, 0, 0, 8);
        dustRing(x, z, cnt(10), 10, 20, 40, 4, 11, 1, DUST, 0.55); ripple(x, z, 8, 40, 0.7, 5, 0.6);
        crack(x, y, z, s, col, colOf(e.who), 13);
        if (e.near) cameras(30, 1);
        if (e.finisher) { igniteAura(f); flashLight(x, y, z, GOLD, 10, 0.5); } // (drama) out of a finisher's cover
      });
      // (drama) the player's reversal window: gold closing in on where the blow (or the grab) is coming from
      on(EV.REVERSAL_CUE, (e) => {
        if (e.who !== 'player') return;
        const a = fighter(e.target);
        if (!a) return;
        if (e.kind === 'grab') chest(a, _a); else anchor(a, 'handR', _a);
        const d = Math.max(0.12, e.opens + e.dur), x = _a.x, y = _a.y, z = _a.z;
        P(K_GLINT, M_BILL, x, y, z, 0, 0, 0, d, 58, 20, GOLD, 1.3, 0, 0, 0.4, 3, 1, 0, 0.5, 0, 0, 0, 0, 12);
        for (let i = 0; i < 3; i++) P(K_ARC, M_BILL, x, y, z, 0, 0, 0, d, 46, 12, i ? GOLD : STARY, 1.2, 0, 0, i * 2.09, 5, 1, 0, 0.6, 0, 0, 0, 0, 10);
        for (let i = 0; i < 10; i++) { const q = i / 10 * TAU, l = d * rr(0.6, 1), r = 24; P(K_SPARK, M_VEL, x + Math.cos(q) * r, y + Math.sin(q) * r, z + Math.sin(q * 3) * 5, -Math.cos(q) * r / l, -Math.sin(q) * r / l, 0, l, 1.6, 0.9, GOLD, 1.2, 0, 0, 0, 0, 7, 0.2, 0.6); }
      });
      // (drama) firing up: a gold blaze from the mat up, then the body glows gold (tickFighter) while it lasts
      on(EV.COMEBACK_START, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        igniteAura(f, GOLD);
        front(f.pos.x, f.pos.z, 8, 66, 0.6, GOLD, 1.25, 4.5);
        jets(f.pos.x, f.pos.z, FULL ? 5 : 2, f.radius * 1.7, 62, 4.5, GOLD, STARY);
        cameras(20, 1);
      });
      on(EV.COMEBACK_NOSELL, (e) => {
        crack(e.x, e.y, e.z, 11, GOLD, STARY, 9);
        sparks(e.x, e.y, e.z, 0, 0.8, 0, cnt(10), 30, 80, 1.2, GOLD, 1, 0.4, 50, 1.4);
      });
      on(EV.MOMENTUM_SPENT, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        st[f.id].full = false;
        front(f.pos.x, f.pos.z, 40, 6, 0.35, colOf(e.who), 1.1, 3);
      });
      on(EV.STAMINA_EMPTY, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        st[f.id].exhausted = true;
        headPos(f, _a);
        for (let i = 0; i < cnt(9); i++) smoke(_a.x + rr(-4, 4), _a.y, _a.z + rr(-4, 4), rr(-7, 7), rr(8, 18), rr(-7, 7), 1.3, 4, 12, STEAM, 0.5);
      });
      on(EV.STAMINA_RECOVERED, (e) => { const f = fighter(e.who); if (f) st[f.id].exhausted = false; });
      on(EV.TAUNT_COMPLETE, (e) => {
        const f = fighter(e.who);
        if (!f) return;
        const col = colOf(e.who), alt = palOf(e.who).alt;
        front(f.pos.x, f.pos.z, 8, 44, 0.45, col, 1.1, 3);
        if (elemOf(f) !== 'storm' && elemOf(f) !== 'metal') licks(f.pos.x, f.pos.z, 9, 18, 0.5, cnt(9), 9, col); else crawl(f.pos.x, f.pos.z, 4, 20, 2.2, col, alt, 0.15);
        for (let i = 0; i < cnt(16); i++) { const a = rnd() * TAU, r = rr(6, 14); P(K_SPARK, M_VEL, f.pos.x + Math.cos(a) * r, rr(2, 10), f.pos.z + Math.sin(a) * r, 0, rr(40, 90), 0, rr(0.4, 0.7), rr(0.8, 1.4), 0.4, rnd() < 0.3 ? alt : col, 1.2, 1, 0, 0, 0, 8, 0, 0.3); }
        cameras(10, 0.8);
      });
      on(EV.FINISHER_START, fxFinStart);
      on(EV.FINISHER_BEAT, fxFinBeat);
      on(EV.FINISHER_IMPACT, fxFinImpact);
      on(EV.FINISHER_END, () => { fin.on = false; });
      on(EV.KO, fxKo);
      on(EV.CROWD_POP, (e) => { if (e.kind !== 'boo' && e.impact > 0.45) cameras(5 + 12 * e.impact, 0.9); });
      on(EV.ENTRANCE_BEAT, fxEntrance);
      on(EV.BELL, (e) => {
        const A = W.arena && W.arena.info;
        if (!A || e.kind !== 'start') return;
        for (const p of A.posts) { P(E_BURST, M_BILL, p.x, A.postH + 3, p.z, 0, 0, 0, 0.4, 13, 20, STARY, 1, 0, 0, rnd() * TAU, 0, 1, 0, 0.5, 0, 0, 16, 54); if (flashy()) P(K_GLINT, M_BILL, p.x, A.postH + 3, p.z, 0, 0, 0, 0.22, 34, 12, STARY, 1.1, 0, 0, 0.1, 0, 1, 0, 0.3); }
        cameras(24, 1);
      });
      on(EV.MATCH_OVER, (e) => {
        if (e.winner === 'player') fxWin('player');
        else if (e.winner === 'rival') { pyro(palOf('rival').glow, 0.4, 1.4); cameras(90, 5); }
      });
    },
    update(dt, dtReal) { if (B) frame(dt, dtReal); },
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
