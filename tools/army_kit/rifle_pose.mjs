// The soldier's rifle and how he holds it (skins/rifle.json, from rifle_fit.mjs), put in his model:
//   - the rifle's vertices, in the grip of his right hand, whose joint is moved into the palm
//   - in every clip his arms hold it: their own movement was for empty hands
//   - the clips run on the spot (two of them carried him forward, and threw him back each time round)
//   - Stand_Aim: he stands and aims, breathing. It takes the place of Rifle_Charge, which he ran in while standing still
//   node tools/army_kit/rifle_pose.mjs
// Then: tools/optimize_assets.mjs, make_mobile_assets.mjs and make_ktx2_assets.mjs with the filter 'enemies/soldier/'
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), FILE = path.join(HERE, '..', '..', 'assets/enemies/soldier/soldier.glb');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(FILE), g = JSON.parse(fs.readFileSync(path.join(HERE, 'skins', 'rifle.json'))), root = d.getRoot(), buffer = root.listBuffers()[0];
for (const x of root.listExtensionsUsed()) if (/meshopt|quant/i.test(x.extensionName)) x.dispose();
const p = root.listMeshes()[0].listPrimitives()[0], more = g.P.length / 3;
for (const s of ['POSITION', 'NORMAL']) {
  const a = p.getAttribute(s), n = a.getCount(), out = new Float32Array(n * 3), e = [];
  for (let i = 0; i < n; i++) out.set(a.getElement(i, e), i * 3);
  out.set(s === 'POSITION' ? g.P : g.N, (n - more) * 3);
  a.setNormalized(false).setArray(out);
}
const node = Object.fromEntries(root.listNodes().map((n) => [n.getName(), n]));
node.RightHand.setTranslation(g.hand);
const acc = (type, array) => d.createAccessor().setType(type).setArray(new Float32Array(array)).setBuffer(buffer);
/** A clip's value for one joint at a time (nlerp between keys), or the joint's own. */
function at(clip, name, what, t) {
  const c = clip.listChannels().find((x) => x.getTargetNode()?.getName() === name && x.getTargetPath() === what);
  if (!c) return what === 'rotation' ? node[name].getRotation() : node[name].getTranslation();
  const T = c.getSampler().getInput().getArray(), o = c.getSampler().getOutput();
  let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++;
  const a = o.getElement(i, []), b = o.getElement(Math.min(T.length - 1, i + 1), []), k = Math.max(0, Math.min(1, (t - T[i]) / ((T[i + 1] ?? T[i] + 1) - T[i])));
  const flip = what === 'rotation' && a.reduce((s, v, j) => s + v * b[j], 0) < 0 ? -1 : 1, r = a.map((v, j) => v * (1 - k) + b[j] * flip * k);
  if (what === 'rotation') { const l = Math.hypot(...r); return r.map((v) => v / l); }
  return r;
}
const set = (clip, name, what, times, values) => {
  let c = clip.listChannels().find((x) => x.getTargetNode()?.getName() === name && x.getTargetPath() === what);
  const s = d.createAnimationSampler().setInput(acc('SCALAR', times)).setOutput(acc(what === 'rotation' ? 'VEC4' : 'VEC3', values)).setInterpolation('LINEAR');
  if (!c) { c = d.createAnimationChannel().setTargetNode(node[name]).setTargetPath(what); clip.addChannel(c); }
  clip.addSampler(s); c.setSampler(s);
};
const clips = Object.fromEntries(root.listAnimations().map((a) => [a.getName(), a])), long = (a) => Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0]));
for (const [name, clip] of Object.entries(clips)) {
  const pose = g.poses[name]; if (!pose) continue;
  const T = long(clip);
  for (const [bone, q] of Object.entries(pose)) {
    for (const c of clip.listChannels()) if (c.getTargetNode()?.getName() === bone && c.getTargetPath() !== 'rotation') c.dispose();
    set(clip, bone, 'rotation', [0, T], [...q, ...q]);
  }
  // on the spot: what the hips travel over the clip is taken out, evenly
  const h = clip.listChannels().find((c) => c.getTargetNode()?.getName() === 'Hips' && c.getTargetPath() === 'translation');
  if (h) {
    const t = h.getSampler().getInput().getArray(), o = h.getSampler().getOutput(), a = o.getElement(0, []), b = o.getElement(t.length - 1, []), v = [], e = [];
    const go = [b[0] - a[0], 0, b[2] - a[2]], far = Math.hypot(go[0], go[2]), mid = [node.Hips.getTranslation()[0], 0, node.Hips.getTranslation()[2]];
    for (let i = 0; i < t.length; i++) { o.getElement(i, e); const k = (t[i] - t[0]) / (t[t.length - 1] - t[0]); v.push(...(far > 5 ? [e[0] - go[0] * k - a[0] + mid[0], e[1], e[2] - go[2] * k - a[2] + mid[2]] : e)); }
    set(clip, 'Hips', 'translation', [...t], v); console.log(name, 'travelled', far.toFixed(0) + ' cm', far > 5 ? '(taken out)' : '');
  }
}
// Standing: the legs of a walk with both feet down, the chest and arms of the aim, and a slow breath
if (clips.Rifle_Charge && !clips.Stand_Aim) {
  const clip = d.createAnimation('Stand_Aim'), T = 3.2, W = clips.Walking, A = clips.Run_and_Shoot, tw = long(W) * 0.625, ta = long(A) * 0.5;
  const LEGS = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'], UP = ['Spine02', 'Spine01', 'Spine', 'neck', 'Head'];
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  for (const b of LEGS) { const q = at(W, b, 'rotation', tw); set(clip, b, 'rotation', [0, T], [...q, ...q]); }
  const h = at(W, 'Hips', 'translation', tw); set(clip, 'Hips', 'translation', [0, T / 2, T], [...h, h[0], h[1] - 1.1, h[2], ...h]);
  for (const b of UP) { const q = at(A, b, 'rotation', ta), r = b === 'Spine' ? 0.012 : 0, q2 = mul(q, [Math.sin(r), 0, 0, Math.cos(r)]); set(clip, b, 'rotation', [0, T / 2, T], [...q, ...q2, ...q]); }
  for (const [b, q] of Object.entries(g.poses.Run_and_Shoot)) set(clip, b, 'rotation', [0, T], [...q, ...q]);
  clips.Rifle_Charge.dispose();
  console.log('Stand_Aim made');
}
await io.write(FILE, d);
console.log((fs.statSync(FILE).size / 1048576).toFixed(2) + ' MB before compression');
