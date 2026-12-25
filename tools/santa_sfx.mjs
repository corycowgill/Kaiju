// Santa's own sounds -> assets/sfx/{charge,beam,roar}_santa_1/2 (.ogg + .mp3) and assets/music/wr_theme_santa (.ogg + .m4a).
// The laughs in the game: --ho e_12.wav@0.34-2.42,e_2.wav@0.04-0.72+0.84-1.40+1.46-2.0 (takes: tools/vo/out/takes/santa, not in git)
//   node tools/santa_sfx.mjs [--only charge,beam,roar,theme] [--ho take1.wav[@from-to[+from-to]],take2.wav...] [--out dir]
//        [--pitch .84] [--tempo .95] [--deep .25: how much of the laugh an octave under]
// Everything but the laugh is synthesized here, the same on every run. The laugh is a recorded take (Qwen3-TTS VoiceDesign:
// a voice made from a written description, nobody real), cut from..to (s) and made enormous.
// Played by src/audio.js: KAIJU_VOICES.santa.own, and the theme by KAIJU_SFX.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  SR, N, TAU, rng, buf, noise, mixInto, gainBuf, env, fade, hp, hp4, lp, lp4, peakEq, shelfLo, shelfHi, normalize, svf, envelope, space, saw, sat, clamp, levelTo, limit, loudness, peak, db, lin, decode, writeWav, ffmpeg,
} from './wrestling_sfx/dsp.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = opt('out', '') && path.resolve(opt('out', ''));
const ONLY = opt('only', 'charge,beam,roar,theme').split(',');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'santa'));

// ---- bells ----
/** Struck metal: decaying partials [Hz, amp, tau s] */
function ring(sec, partials, r) {
  const o = buf(sec);
  for (const [f, a, tau] of partials) {
    const p = r() * TAU, w = TAU * f / SR, d = Math.exp(-1 / (tau * SR));
    for (let i = 0, e = a; i < o.length && e > 1e-5; i++, e *= d) o[i] += Math.sin(p + w * i) * e;
  }
  return fade(o, 0.0008, 0.01);
}
/** One shake of a strap of sleigh bells: two dozen small bells, each struck a few ms apart */
function shake(r, amp) {
  const o = buf(0.34);
  for (let k = 0; k < 24; k++) {
    const f = r.range(3300, 7600);
    mixInto(o, ring(0.28, [[f, 1, r.range(0.03, 0.07)], [f * 1.52, 0.5, 0.03], [f * 2.31, 0.25, 0.018]], r), Math.abs(r.gauss()) * 0.016, r.range(0.3, 1));
  }
  mixInto(o, env(hp(noise(0.05, r), 6000), (t) => Math.exp(-t / 0.01)), 0, 1.2);
  return gainBuf(o, amp);
}

/** SLEIGH RUSH: seven shakes gathering speed over a gust of wind */
function sleigh(r) {
  const o = buf(1.2);
  let t = 0.02;
  for (let k = 0; k < 7; k++) { mixInto(o, shake(r, k % 2 ? 0.6 : 1), t); t += 0.17 - k * 0.009; }
  const w = env(svf(noise(1.2, r), (u) => 260 + 900 * Math.sin(Math.PI * Math.min(1, u / 1.1)), 1.2, 'bp'), (u) => Math.sin(Math.PI * Math.min(1, u / 1.2)) ** 2);
  mixInto(o, w, 0, 9);
  return space(o, { wet: 0.12, tail: 0.5, slap: 0.09, bright: 9000, seed: 11 });
}

/** CANDY CANE BEAM: a glittering run up a major chord over a held shimmer, and the weight of a beam under it */
function chime(r, v) {
  const sec = 1.6, o = buf(sec), root = v ? 587.33 : 523.25, steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6];
  steps.forEach((m, i) => mixInto(o, ring(1.1, [[root * m, 1, 0.34], [root * m * 2.756, 0.42, 0.13], [root * m * 5.404, 0.16, 0.05]], r), i * 0.045, 1 - i * 0.05));
  for (let k = 0; k < 46; k++) { const f = root * 4 * r.pick(steps); if (f < 12000) mixInto(o, ring(0.22, [[f, 1, 0.05]], r), 0.1 + r() * 1.2, 0.16); }
  const pad = buf(sec);
  for (const m of [0.5, 1, 1.5, 2]) for (const c of [-1.5, 1.5]) { const w = TAU * (root * m + c) / SR; for (let i = 0; i < pad.length; i++) pad[i] += Math.sin(w * i) / (1 + m); }
  mixInto(o, env(pad, (t) => Math.min(1, t / 0.05) * Math.max(0, 1 - t / 1.45) * (0.8 + 0.2 * Math.sin(TAU * 9 * t))), 0, 0.5);
  const low = saw(sec, root / 8);
  mixInto(low, saw(sec, root / 4 * 1.004), 0, 0.8); mixInto(low, saw(sec, root / 4 * 0.995), 0, 0.8); mixInto(low, noise(sec, r), 0, 0.5);
  mixInto(o, env(svf(sat(low, 1.6), (t) => 180 + 620 * Math.exp(-(((t - 0.35) / 0.3) ** 2)), 0.8, 'lp'), (t) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 1.4)), 0, 0.9);
  mixInto(o, env(svf(noise(sec, r), (t) => 2500 + 3500 * t, 1.5, 'bp'), (t) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 1.3)), 0, 0.8);
  return space(o, { wet: 0.2, tail: 0.9, slap: 0.1, bright: 9000, seed: 23 });
}

// ---- the laugh ----
const PITCH = +opt('pitch', 0.84), TEMPO = +opt('tempo', 0.95), DEEP = +opt('deep', 0.25), BREATH = 0.07;
/** How much more there is over 2 kHz than under it (dB) */
const tilt = (x) => { const e = (y) => { let p = 0; for (const v of y) p += v * v; return p; }; return 10 * Math.log10(e(hp4(x, 2000)) / e(lp4(x, 2000))); };
/** How much more there is of 60-400 Hz than of 400-2000 Hz (dB) */
const weight = (x) => { const e = (a, b) => { const y = lp4(hp4(x, a), b); let p = 0; for (const v of y) p += v * v; return p; }; return 10 * Math.log10(e(60, 400) / e(400, 2000)); };
/** A spoken take made colossal: lower, its formants with it (a bigger throat, not a slower tape), the same laugh an octave under it,
 *  grit, the city's echo, and every take brought to the same weight.
 *  spec: file@from-to, the cut in s; file@from-to+from-to+...: its HOs one by one, a breath between them */
function giant(spec) {
  const [file, cuts] = spec.split('@'), w = path.join(TMP, 'g.wav'), src = decode(file);
  const parts = (cuts || `0-${src.length / SR}`).split('+').map((c) => { const [a, b] = c.split('-').map(Number); return fade(src.slice(N(a), N(b)), 0.01, 0.09); });
  const dry = buf(parts.reduce((t, p) => t + p.length / SR + BREATH, 0.02));
  const lv = parts.map((p) => Math.max(...envelope(p, 60))), top = Math.max(...lv);
  let at = 0;
  for (const [i, p] of parts.entries()) {
    mixInto(dry, p, at, lin((top - lv[i]) / 2)); // (a weak one brought half way up)
    at += p.length / SR + BREATH;
  }
  writeWav(path.join(TMP, 'dry.wav'), normalize(dry, 0.9));
  const layer = (pitch) => {
    ffmpeg(['-i', path.join(TMP, 'dry.wav'), '-af', `acompressor=threshold=-14dB:ratio=1.7:attack=20:release=250,rubberband=pitch=${pitch}:tempo=${TEMPO}:transients=smooth:formant=shifted,aresample=44100`, '-ac', '1', w]);
    return normalize(decode(w), 0.9);
  };
  let x = layer(PITCH);
  mixInto(x, hp(sat(x, 4), 250), 0, 0.3);
  mixInto(x, lp4(layer(PITCH / 2), 420), 0, DEEP);
  for (let i = 0; i < 3; i++) x = shelfLo(x, 400, clamp(0.5 - weight(x), -9, 9));
  x = shelfHi(x, 3000, clamp(-14 - tilt(x), -6, 9));
  return space(x, { wet: 0.17, tail: 1.1, slap: 0.13, bright: 4500, seed: 31 });
}

/** To the bank: level (momentary LUFS), a soft knee under -1.5 dBFS, at most max s, ogg + mp3 */
function save(name, x, lufs, max) {
  x = hp(fade(x.slice(0, N(max)), 0.003, 0.12), 30);
  const T = lin(-7.5), C = lin(-1.5);
  for (let i = 0; i < 3; i++) {
    levelTo(x, lufs);
    for (let k = 0; k < x.length; k++) { const a = Math.abs(x[k]); if (a > T) x[k] = Math.sign(x[k]) * (T + (C - T) * Math.tanh((a - T) / (C - T))); }
  }
  x = limit(x, -1.5);
  const w = path.join(TMP, name + '.wav'), out = path.join(OUT || path.join(REPO, 'assets/sfx'), name);
  writeWav(w, x);
  ffmpeg(['-i', w, '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '3', '-ac', '1', out + '.ogg']);
  ffmpeg(['-i', w, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '5', '-ac', '1', out + '.mp3']);
  console.log(name.padEnd(18), (x.length / SR).toFixed(2) + ' s', loudness(x).mmax.toFixed(1) + ' LUFS M', db(peak(x)).toFixed(1) + ' dBFS');
}

// ---- the walk-out: "Jingle Bells" (J. Pierpont, 1857, public domain), the chorus as an arena march ----
const BEAT = 60 / 184;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
/** The tune in scale degrees: [degree, beats] */
const TUNE = [[3, 1], [3, 1], [3, 2], [3, 1], [3, 1], [3, 2], [3, 1], [5, 1], [1, 1.5], [2, .5], [3, 4],
  [4, 1], [4, 1], [4, 1.5], [4, .5], [4, 1], [3, 1], [3, 1], [3, .5], [3, .5], [5, 1], [5, 1], [4, 1], [2, 1], [1, 4]];
const DEG = [0, 0, 2, 4, 5, 7, 9, 11];                 // degree -> semitones over G
const CHORDS = [[0, 4], [0, 4], [0, 4], [0, 4], [5, 4], [0, 4], [7, 4], [0, 4]]; // [root over G, beats]
/** Brass: three saws a little apart, the filter opening with the breath */
function brass(f, sec, r, bright = 1) {
  const n = N(sec + 0.09), o = new Float64Array(n);
  for (const c of [-0.0035, 0, 0.004]) {
    let p = r(); const d = f * (1 + c) / SR;
    for (let i = 0; i < n; i++) {
      const t = i / SR, vib = 1 + 0.004 * Math.min(1, Math.max(0, t - 0.18) * 5) * Math.sin(TAU * 5.4 * t);
      p += d * vib; p -= Math.floor(p);
      const u = p / d, q = (p - 1) / d; // (polyBLEP: the saw's corner rounded over two samples)
      o[i] += 2 * p - 1 - (u < 1 ? 2 * u - u * u - 1 : q > -1 ? q * q + 2 * q + 1 : 0);
    }
  }
  const x = svf(o, (t) => (f * 1.5 + 2600 * bright * Math.min(1, t / 0.045) * (0.55 + 0.45 * Math.exp(-t / 0.25))), 0.8, 'lp');
  return env(x, (t) => Math.min(1, t / 0.022) * (0.75 + 0.25 * Math.exp(-t / 0.12)) * (t < sec ? 1 : Math.max(0, 1 - (t - sec) / 0.09)));
}
/** A palm-muted or ringing power chord through a small overdriven cabinet */
function guitar(root, sec, mute, r) {
  const o = buf(sec + 0.05);
  for (const m of [1, 1.5, 2]) for (const c of [-0.002, 0.003]) {
    let p = r(); const d = root * m * (1 + c + r.range(-0.001, 0.001)) / SR;
    for (let i = 0; i < o.length; i++) { p += d; p -= Math.floor(p); o[i] += (2 * p - 1) * 0.25; }
  }
  env(o, (t) => Math.min(1, t / 0.004) * (mute ? Math.exp(-t / 0.075) : 1) * (t < sec ? 1 : Math.max(0, 1 - (t - sec) / 0.05)));
  return peakEq(hp(lp4(sat(hp(o, 90), 5), 3600), 85), 1500, 0.9, 3);
}
const kick = (r) => { const o = buf(0.32); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; p += (46 + 120 * Math.exp(-t / 0.022)) / SR; o[i] = Math.sin(TAU * p) * Math.exp(-t / 0.11); } mixInto(o, env(lp(noise(0.02, r), 3500), (t) => Math.exp(-t / 0.004)), 0, 0.5); return o; };
const snare = (r) => { const o = env(svf(noise(0.3, r), () => 2300, 0.6, 'bp'), (t) => Math.exp(-t / 0.075)); mixInto(o, env(buf(0.2).map((_, i) => Math.sin(TAU * 188 * i / SR)), (t) => Math.exp(-t / 0.05)), 0, 0.7); return o; };
const timp = (f, r) => ring(1.4, [[f, 1, 0.42], [f * 1.5, 0.5, 0.26], [f * 1.99, 0.32, 0.2], [f * 2.44, 0.18, 0.12]], r);

/** @returns [left, right], 12 s */
function theme() {
  const r = rng(1857), S = 12, L = buf(S), R = buf(S), T0 = 0.02, G2 = 43;
  /** pan -1 .. 1, equal power */
  const put = (x, t, g, pan = 0) => { const a = (pan + 1) * Math.PI / 4; mixInto(L, x, T0 + t, g * Math.cos(a) * Math.SQRT2); mixInto(R, x, T0 + t, g * Math.sin(a) * Math.SQRT2); };
  let b = 0;
  for (const [deg, beats] of TUNE) {
    const last = b === 28, t = b * BEAT, sec = last ? 2.3 : beats * BEAT * (beats < 1 ? 0.8 : 0.88), n = G2 + 24 + DEG[deg];
    put(brass(midi(n), sec, r), t, 0.15, -0.15);
    put(brass(midi(n - 12), sec, r, 0.8), t, 0.14, 0.2);
    // under the tune, the chord tone below it
    const under = deg === 3 ? -4 : deg === 5 || deg === 2 || b === 26 ? -3 : -5;
    put(brass(midi(n + under), sec, r, 0.8), t, 0.085, 0.45);
    // tubular bells on the tune, an octave over it
    const f = midi(n + 12);
    put(ring(last ? 2.6 : 1.1, [[f, 1, last ? 1.1 : 0.4], [f * 2.01, 0.45, 0.2], [f * 2.756, 0.35, 0.14], [f * 5.4, 0.12, 0.05]], r), t, 0.17, -0.4);
    b += beats;
  }
  b = 0;
  for (const [root, beats] of CHORDS) {
    const f = midi(G2 + (root === 7 ? -5 : root)), last = b === 28;
    if (last) { for (const p of [-0.8, 0.8]) put(guitar(f, 2.6, false, r), b * BEAT, 0.15, p); } else {
      for (let k = 0; k < beats * 2; k++) for (const p of [-0.8, 0.8]) put(guitar(f, BEAT * (k === 0 ? 0.9 : 0.46), k !== 0 && k !== 4, r), (b + k / 2) * BEAT, k % 4 === 0 ? 0.16 : 0.12, p);
    }
    put(timp(f > 80 ? f : f * 2, r), b * BEAT, 0.3, 0.1);
    for (let k = 0; k < beats; k++) {
      const t = (b + k) * BEAT;
      if (last && k) break;
      put(kick(r), t, k % 2 ? 0.28 : 0.42);
      if (k % 2) put(snare(r), t, 0.3, 0.05);
      put(shake(r, 1), t, 0.085, 0.55); put(shake(r, 1), t + BEAT / 2, 0.045, 0.55);
    }
    b += beats;
  }
  // the last chord rings while the sleigh drives off
  for (let k = 0; k < 7; k++) put(shake(r, 1), (29 + k) * BEAT, 0.075 * (1 - k / 9), 0.55 - k * 0.15);
  put(snare(r), 27.5 * BEAT, 0.26); put(kick(r), 28 * BEAT, 0.3);
  return [[L, 41], [R, 43]].map(([x, seed]) => space(x, { wet: 0.16, tail: 1.3, slap: 0.09, bright: 6500, seed }).slice(0, N(S)));
}
function saveTheme([l, r]) {
  const mix = l.map((v, i) => (v + r[i]) / 2);
  let g = lin(-15 - loudness(mix).mmax);                       // (the sum of two channels reads about 3 LU under the pair)
  const T = lin(-9), C = lin(-1.8);
  for (const x of [l, r]) for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a > T ? Math.sign(v) * (T + (C - T) * Math.tanh((a - T) / (C - T))) : v; }
  const w = path.join(TMP, 'theme.wav'), out = path.join(OUT || path.join(REPO, 'assets/music'), 'wr_theme_santa');
  writeWav(w, [l, r]);
  const af = 'highpass=f=30,afade=t=in:st=0:d=0.01,afade=t=out:st=10:d=2';
  ffmpeg(['-i', w, '-af', af, '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '4', out + '.ogg']);
  ffmpeg(['-i', w, '-af', af, '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out + '.m4a']);
  console.log('wr_theme_santa     12.00 s');
}

for (const v of [0, 1]) {
  if (ONLY.includes('charge')) save(`charge_santa_${v + 1}`, sleigh(rng(2512 + v)), -16.5, 1.45);
  if (ONLY.includes('beam')) save(`beam_santa_${v + 1}`, chime(rng(1224 + v), v), -12.5, 1.9);
}
if (ONLY.includes('roar')) opt('ho', '').split(',').filter(Boolean).forEach((f, i) => save(`roar_santa_${i + 1}`, giant(f), -13.2, 2.8));
if (ONLY.includes('theme')) saveTheme(theme());
fs.rmSync(TMP, { recursive: true, force: true });
