// The mechs', the soldier's and the Dreadnought's pictures, painted over again (repaint.py) and put back in their models.
//   node tools/army_kit/repaint.mjs [mech boss soldier dreadnought]
// Then: tools/optimize_assets.mjs, make_mobile_assets.mjs and make_ktx2_assets.mjs with the filter (enemies/(mech|soldier)|military)/
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..');
const FILES = { mech: 'assets/enemies/mech/mech.glb', soldier: 'assets/enemies/soldier/soldier.glb', dreadnought: 'assets/military/dreadnought.glb' };
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['mech', 'boss', 'soldier', 'dreadnought'];
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'army-'));
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const [n, f] of Object.entries(FILES)) {
  const d = await io.read(path.join(ROOT, f));
  for (const t of d.getRoot().listTextures()) t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).png().toBuffer())).setMimeType('image/png');
  for (const e of d.getRoot().listExtensionsUsed()) if (/meshopt|quant|webp/i.test(e.extensionName)) e.dispose();
  await io.write(path.join(work, n + '.glb'), d);
}
const r = spawnSync(process.env.BLENDER || path.join(os.homedir(), 'Tools', 'Blender', 'blender'), ['-b', '-P', path.join(HERE, 'repaint.py'), '--', work, ...want], { encoding: 'utf8', maxBuffer: 1 << 28 });
console.log((r.stdout || '').split('\n').filter((l) => /PAINTED|Error|Traceback/.test(l)).join('\n'), r.stderr ? r.stderr.split('\n').filter((l) => /Error|line \d/.test(l)).join('\n') : '');
if (r.status) process.exit(1);
for (const n of want) {
  if (n === 'boss') { await sharp(path.join(work, 'boss_color.png')).webp({ quality: 88 }).toFile(path.join(ROOT, 'assets/enemies/mech/boss_livery.webp')); continue; }
  const file = path.join(ROOT, FILES[n]), d = await io.read(file), m = d.getRoot().listMaterials()[0];
  for (const t of d.getRoot().listTextures()) t.dispose();
  const put = (mode) => { const p = path.join(work, `${n}_${mode}.png`); return fs.existsSync(p) ? d.createTexture(n + '_' + mode).setImage(new Uint8Array(fs.readFileSync(p))).setMimeType('image/png') : null; };
  m.setBaseColorTexture(put('color')).setBaseColorFactor([1, 1, 1, 1]).setNormalTexture(put('normal')).setMetallicRoughnessTexture(put('orm')).setMetallicFactor(1).setRoughnessFactor(1);
  const e = put('emit');
  if (e) m.setEmissiveTexture(e).setEmissiveFactor([1, 1, 1]);
  if (n === 'soldier') await giveRifle(d, path.join(work, 'soldier_color.png'));
  for (const x of d.getRoot().listExtensionsUsed()) if (/meshopt/i.test(x.extensionName)) x.dispose(); // (optimize_assets.mjs packs it again)
  await io.write(file, d);
  console.log(n, (fs.statSync(file).size / 1048576).toFixed(1) + ' MB before compression');
}
fs.rmSync(work, { recursive: true, force: true });

/** The rifle (skins/rifle.json, from rifle_fit.mjs) joined to his mesh: held by one hand's joint, coloured by the darkest even
 *  spot of his picture. Once: a mesh that has one says so (and takes its colour from the same spot of the new picture). */
async function giveRifle(d, picture) {
  const skin = d.getRoot().listSkins()[0], p = d.getRoot().listMeshes()[0].listPrimitives()[0], g = JSON.parse(fs.readFileSync(path.join(HERE, 'skins', 'rifle.json')));
  if (d.getRoot().listMeshes()[0].getExtras().rifle) { console.log('soldier has his rifle'); return; }
  const old = p.getAttribute('POSITION').getCount(), more = g.P.length / 3;
  const { data, info } = await sharp(picture).greyscale().raw().toBuffer({ resolveWithObject: true }), S = info.width, k = 10;
  let best = [1e9, 0, 0];
  for (let y = 0; y + k < S; y += 4) for (let x = 0; x + k < S; x += 4) {
    let a = 255, b = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const v = data[((y + j) * S + x + i) * info.channels]; if (v < a) a = v; if (v > b) b = v; }
    const w = Math.abs((a + b) / 2 - 34) + (b - a) * 2;
    if (w < best[0]) best = [w, x + k / 2, y + k / 2];
  }
  const joint = skin.listJoints().findIndex((j) => j.getName() === g.joint);
  const of = { POSITION: (i) => g.P.slice(i * 3, i * 3 + 3), NORMAL: (i) => g.N.slice(i * 3, i * 3 + 3), TEXCOORD_0: () => [best[1] / S, best[2] / S], JOINTS_0: () => [joint, 0, 0, 0], WEIGHTS_0: () => [1, 0, 0, 0] };
  for (const s of p.listSemantics()) {
    const a = p.getAttribute(s), size = a.getElementSize(), out = new (s.startsWith('JOINTS') ? Uint16Array : Float32Array)((old + more) * size), e = [];
    for (let i = 0; i < old; i++) out.set(a.getElement(i, e), i * size);
    for (let i = 0; i < more; i++) out.set(of[s] ? of[s](i) : new Array(size).fill(0), (old + i) * size);
    a.setNormalized(false).setArray(out);
  }
  const I = p.getIndices(), n = I.getCount(), ix = new Uint32Array(n + g.I.length);
  for (let i = 0; i < n; i++) ix[i] = I.getScalar(i);
  g.I.forEach((v, i) => { ix[n + i] = v + old; });
  I.setArray(ix);
  d.getRoot().listMeshes()[0].setExtras({ rifle: true });
  console.log('soldier given a rifle: joint', joint, 'colour at', best.slice(1).join(','), 'spread', best[0].toFixed(0));
}
