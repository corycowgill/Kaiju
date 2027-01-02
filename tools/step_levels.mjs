// How loud the ground under a footstep is against the step's own sample (src/audio.js STEPS), rendered by the browser without a loudspeaker:
//   node tools/browser_look.mjs --menu --script tools/step_levels.mjs
// For each ground the loudest 50 ms of 12 steps, in dB against the loudest 50 ms of the sample: plain, and weighted as the ear hears
// quiet sounds (A). Neither may come nearer than -8 dB.
export default async ({ page }) => {
  const rows = await page.evaluate(async () => {
    const audio = (await import('./src/audio.js')).default, keep = { ctx: audio.ctx, out: audio.sfxOut, buf: audio._noiseBuf, sfx: audio.sfx.footstep, muted: audio.muted }, RATE = 48000, N = 32768;
    const loud = (x) => { // the loudest 50 ms: plain, and A-weighted
      const fft = (re, im) => { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
        for (let l = 2; l <= N; l <<= 1) { const a = -2 * Math.PI / l; for (let i = 0; i < N; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + l / 2, r = re[q] * c - im[q] * s, t = re[q] * s + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - t; re[p] += r; im[p] += t; } } };
      const peak = (y) => { const w = RATE / 20; let s = 0, m = 0; for (let i = 0; i < N; i++) { s += y[i] * y[i] - (i >= w ? y[i - w] * y[i - w] : 0); m = Math.max(m, s / w); } return 10 * Math.log10(m + 1e-20); };
      const re = Float64Array.from({ length: N }, (_, i) => x[i] || 0), im = new Float64Array(N), plain = peak(re); fft(re, im);
      for (let i = 0; i < N; i++) { const f = Math.min(i, N - i) * RATE / N, f2 = f * f, a = 1.2589 * 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)); re[i] *= a; im[i] *= -a; } // (conjugate: the way back is the same walk)
      fft(re, im); return [plain, peak(re.map((v) => v / N))];
    };
    const render = async (fn) => { const ctx = new OfflineAudioContext(1, N, RATE); audio.ctx = ctx; audio.sfxOut = ctx.destination; audio._noiseBuf = null; audio._stepEnds = []; audio._lastPlay = {}; audio._voices = {}; audio.muted = false; fn(); return loud((await ctx.startRendering()).getChannelData(0)); };
    const out = [];
    try {
      const bufs = []; for (let i = 1; i < 5; i++) bufs.push(await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await (await fetch(`assets/sfx/footstep_${i}.ogg`)).arrayBuffer()));
      const S = []; for (const b of bufs) { audio.sfx.footstep = [b]; S.push(await render(() => audio._play('footstep'))); }
      const mean = [0, 1].map((k) => S.reduce((a, s) => a + s[k], 0) / S.length); out.push(['sample', ...S.flat()]);
      for (const on of ['hard', 'soft', 'sand', 'gravel', 'deck', 'snow']) { const L = []; for (let i = 0; i < 12; i++) L.push(await render(() => audio._stepOn(on, 1, 1))); out.push([on, Math.max(...L.map((l) => l[0])) - mean[0], Math.max(...L.map((l) => l[1])) - mean[1], Math.min(...L.map((l) => l[1])) - mean[1]]); }
      // (and both together, as they are heard: no louder than the sample by more than half a dB)
      audio.sfx.footstep = [bufs[0]]; const both = await render(() => audio.footstep(false, 'gravel')); out.push(['gravel step whole', both[0] - S[0][0], both[1] - S[0][1]]);
    } finally { audio.ctx = keep.ctx; audio.sfxOut = keep.out; audio._noiseBuf = keep.buf; audio.sfx.footstep = keep.sfx; audio.muted = keep.muted; audio._stepEnds = []; audio._lastPlay = {}; audio._voices = {}; }
    return out;
  });
  for (const [name, ...v] of rows) console.log(name.padEnd(18), v.map((x) => x.toFixed(1)).join('  '));
};
