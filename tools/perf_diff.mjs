// Compare two sets of screenshots from tools/perf_bench.mjs --shots, frame by frame: did a speed-up change the picture?
//
//   node tools/perf_bench.mjs --root <before> --shots .look/a ...
//   node tools/perf_bench.mjs --root <after>  --shots .look/b ...   (same level / scenario / frames)
//   node tools/perf_diff.mjs .look/a .look/b [--out .look/diff]
//
// Prints, per frame: mean absolute difference (0-255), % of pixels differing by more than 8 and by more than 32, PSNR.
// --out writes a before | after | difference (x4) strip for every frame whose big-difference share is over 0.05%.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const argv = process.argv.slice(2), [A, B] = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] || '').startsWith('--'));
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : '';
if (out) fs.mkdirSync(out, { recursive: true });
const names = fs.readdirSync(A).filter((f) => f.endsWith('.png') && fs.existsSync(path.join(B, f)));
let worst = 0;
for (const f of names) {
  const [a, b] = await Promise.all([A, B].map((d) => sharp(path.join(d, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const x = a.data, y = b.data, n = x.length, px = n / 3, { width, height } = a.info;
  if (n !== y.length) { console.log(`${f}: sizes differ`); continue; }
  let sum = 0, sq = 0, n8 = 0, n32 = 0;
  for (let i = 0; i < n; i += 3) {
    let m = 0; for (let c = 0; c < 3; c++) { const d = Math.abs(x[i + c] - y[i + c]); sum += d; sq += d * d; if (d > m) m = d; }
    if (m > 8) n8++; if (m > 32) n32++;
  }
  const share = n32 / px * 100; worst = Math.max(worst, share);
  console.log(`${f.padEnd(32)} mean ${(sum / n).toFixed(3)}  >8 ${(n8 / px * 100).toFixed(3)}%  >32 ${share.toFixed(3)}%  psnr ${(sq ? 10 * Math.log10(255 * 255 * n / sq) : Infinity).toFixed(1)} dB`);
  if (out && share > 0.05) {
    const d = Buffer.alloc(n); for (let i = 0; i < n; i++) d[i] = Math.min(255, Math.abs(x[i] - y[i]) * 4);
    const raw = { width, height, channels: 3 };
    const tiles = await Promise.all([x, y, d].map((buf) => sharp(buf, { raw }).resize(Math.round(width / 2)).png().toBuffer()));
    const w = Math.round(width / 2), h = Math.round(height / 2);
    await sharp({ create: { width: w * 3, height: h, channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: i * w, top: 0 }))).png().toFile(path.join(out, f));
  }
}
console.log(`${names.length} frames, worst big-difference share ${worst.toFixed(3)}%`);
