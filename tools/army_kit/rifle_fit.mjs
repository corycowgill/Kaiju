// How the soldier holds his rifle, in every clip: the rifle is carried by his right hand's joint, and both arms are set to
// hold it - across the chest as he runs, at the shoulder as he fires - in place of what the clips do with them (they were
// made for empty hands: the rifle swung about, over his head and behind it). Prints the rifle's vertices in the rest pose
// and each clip's arm pose (skins/rifle.json), which repaint.mjs puts in his model.
//   node tools/browser_look.mjs --gpu --menu --script tools/army_kit/rifle_fit.mjs --out <folder>
export default async ({ page, shot }) => {
  const r = await page.evaluate(async () => {
    const T = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/enemies/soldier/soldier.glb'), s = g.scene;
    s.updateMatrixWorld(true);
    let m = null; s.traverse((o) => { if (o.isSkinnedMesh) m = o; });
    const B = Object.fromEntries(m.skeleton.bones.map((b) => [b.name, b])), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), at = (b) => V().setFromMatrixPosition(b.matrixWorld);
    const rest = m.skeleton.bones.map((b) => [b, b.position.clone(), b.quaternion.clone()]), reset = () => { for (const [b, p, q] of rest) { b.position.copy(p); b.quaternion.copy(q); } s.updateMatrixWorld(true); };
    const body = m.geometry.getAttribute('position').count - 240; // (the rifle's own vertices are the last)
    // Where each palm is, in its hand's joint: the middle of what that joint carries
    m.skeleton.update();
    const palm = (name) => {
      const j = m.skeleton.bones.indexOf(B[name]), si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'), p = m.geometry.getAttribute('position'), c = V(), v = V(); let n = 0;
      for (let i = 0; i < body; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === j && sw.getComponent(i, k) > (p.normalized ? .5 : .5)) { v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[j]); c.add(v); n++; }
      return { c: n ? c.divideScalar(n) : V(), n };
    };
    // (his right hand's joint carries nothing and stands beyond his fingers: the forearm carries the hand. The joint is
    //  moved into the palm, for the rifle)
    const PL = palm('LeftHand'), PR = { c: V(), n: 0 };
    {
      const j = m.skeleton.bones.indexOf(B.RightForeArm), si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'), p = m.geometry.getAttribute('position'), all = [], v = V();
      for (let i = 0; i < body; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === j && sw.getComponent(i, k) > .6) all.push(v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[j]).clone());
      const far = Math.max(...all.map((a) => a.y)), hand = all.filter((a) => a.y > far - 17 && a.y < far - 5);
      const c = V(); for (const a of hand) c.add(a); c.divideScalar(hand.length); PR.n = hand.length;
      window.__rf = 'forearm runs to ' + far.toFixed(1) + ', palm at ' + c.toArray().map((x) => x.toFixed(1)).join(',');
      for (const x of rest) if (x[0] === B.RightHand) x[1].copy(c); reset();
    }
    const k = 1.79 / 1.8; // (metres of the scene on a man of 1.8)
    const wq = (b) => b.getWorldQuaternion(new T.Quaternion());
    /** Turn a bone so that its child-side point `from` (world) goes toward `to` (world). */
    const aim = (b, from, to) => {
      const o = at(b), q = new T.Quaternion().setFromUnitVectors(from.clone().sub(o).normalize(), to.clone().sub(o).normalize()), w = wq(b).premultiply(q);
      b.quaternion.copy(wq(b.parent).invert().multiply(w)); s.updateMatrixWorld(true);
    };
    const palmAt = (b, P) => P.c.clone().applyMatrix4(b.matrixWorld);
    /** Two bones and a hand reach for a point, the elbow toward `pole`. */
    const reach = (arm, fore, hand, P, to, pole) => {
      for (let it = 0; it < 14; it++) {
        const S = at(arm), a = at(fore).distanceTo(S), b = palmAt(hand, P).distanceTo(at(fore)), d = Math.min(a + b - .002, Math.max(Math.abs(a - b) + .002, S.distanceTo(to))), dir = to.clone().sub(S).normalize();
        const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), up = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
        aim(arm, at(fore), S.clone().addScaledVector(dir, x).addScaledVector(up, h));
        aim(fore, palmAt(hand, P), to);
      }
      return palmAt(hand, P).distanceTo(to);
    };
    // The rifle in the right hand's own frame: the grip in the palm, the barrel on along the forearm, its top away from the palm's inside
    const along = V(0, 1, 0), HOLD = {
      // grip and barrel, from the right shoulder joint (metres: right, up, ahead), as the chest stands on average in that clip
      carry: { grip: [.02, -.26, .2], dir: [-.6, .5, .48], left: .27 },
      aim:   { grip: [-.07, -.1, .2], dir: [-.05, .02, 1], left: .24 },
      ready: { grip: [-.02, -.2, .22], dir: [-.38, .1, .8], left: .27 },
    };
    const CLIP = { Running: 'carry', Walking: 'ready', Rifle_Charge: 'aim', Run_and_Shoot: 'aim' }, ARM = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
    const poses = {}, note = window.__rf, hand = rest.find(([b]) => b === B.RightHand)[1].toArray().map((v) => +v.toFixed(3)), info = [note], mix = new T.AnimationMixer(s);
    let local = null; // (the rifle's frame in the hand: where its top is)
    for (const c of g.animations) {
      const H = HOLD[CLIP[c.name]];
      reset(); mix.stopAllAction(); mix.clipAction(c).reset().play();
      // how the chest stands through the clip, on average
      const q = new T.Quaternion(0, 0, 0, 0), q0 = new T.Quaternion(); let first = null;
      for (let i = 0; i < 24; i++) { mix.setTime(c.duration * i / 24); s.updateMatrixWorld(true); const w = wq(B.Spine); if (!first) first = w.clone(); const g2 = w.dot(first) < 0 ? -1 : 1; q.x += w.x * g2; q.y += w.y * g2; q.z += w.z * g2; q.w += w.w * g2; }
      q.normalize();
      mix.setTime(0); for (const n of ARM) { const [, p0, r0] = rest.find(([b]) => b.name === n); B[n].position.copy(p0); B[n].quaternion.copy(r0); }
      B.Spine.quaternion.copy(wq(B.Spine.parent).invert().multiply(q)); s.updateMatrixWorld(true);
      // (his front, right and up: he faces +Z in his file)
      const ahead = V(0, 0, 1), right = V(-1, 0, 0), up = V(0, 1, 0), S = at(B.RightArm);
      const grip = S.clone().addScaledVector(right, H.grip[0] * k).addScaledVector(up, H.grip[1] * k).addScaledVector(ahead, H.grip[2] * k);
      const dir = V().addScaledVector(right, H.dir[0]).addScaledVector(up, H.dir[1]).addScaledVector(ahead, H.dir[2]).normalize();
      let off = 0;
      for (let it = 0; it < 6; it++) {
        off = reach(B.RightArm, B.RightForeArm, B.RightHand, PR, grip, V().addScaledVector(up, -1).addScaledVector(right, .55));
        // the hand: its own length along the barrel, the rifle's top up
        const top = up.clone().addScaledVector(dir, -up.dot(dir)).normalize(), side = V().crossVectors(top, dir).normalize();
        const want = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side, dir, V().crossVectors(side, dir)));
        B.RightHand.quaternion.copy(wq(B.RightHand.parent).invert().multiply(want)); s.updateMatrixWorld(true);
      }
      const fore = palmAt(B.RightHand, PR).addScaledVector(dir, H.left * k).addScaledVector(up, -.03 * k);
      const offL = reach(B.LeftArm, B.LeftForeArm, B.LeftHand, PL, fore, V().addScaledVector(up, -1).addScaledVector(right, -.35));
      poses[c.name] = Object.fromEntries(ARM.map((n) => [n, B[n].quaternion.toArray().map((v) => +v.toFixed(5))]));
      info.push(`${c.name}: right palm off ${off.toFixed(3)}, left ${offL.toFixed(3)}`);
    }
    // The rifle itself, from the hand's frame to the rest pose. x: along the barrel, y: up, z: sideways, in metres
    reset(); m.skeleton.update();
    const j = m.skeleton.bones.indexOf(B.RightHand), K = m.bindMatrix.clone().invert().multiply(m.skeleton.boneInverses[j].clone().invert()), hs = 1 / V().setFromMatrixScale(B.RightHand.matrixWorld).x * k;
    // (basis above: hand X = side = top x dir, hand Y = dir, hand Z = side x dir = -top)
    const put = (x, y, z) => PR.c.clone().add(V(z * hs, x * hs, -y * hs)).applyMatrix4(K), P = [], N = [], I = [];
    const box = (x0, x1, y0, y1, z0, z1, lean = 0) => {
      const c = [[x0, y0, z0], [x1, y0 + lean, z0], [x1, y1 + lean, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0 + lean, z1], [x1, y1 + lean, z1], [x0, y1, z1]].map((p) => put(...p));
      const mid = c.reduce((a, v) => a.add(v), V()).divideScalar(8);
      for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3]]) {
        const n = V().crossVectors(c[f[1]].clone().sub(c[f[0]]), c[f[2]].clone().sub(c[f[0]])).normalize(), o = P.length / 3, out = n.dot(c[f[0]].clone().sub(mid)) > 0 ? 1 : -1;
        for (const i of f) { P.push(...c[i].toArray()); N.push(n.x * out, n.y * out, n.z * out); }
        I.push(...(out > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
      }
    };
    const y = .07; // (the palm is on the grip, under the receiver)
    box(-.08, .24, y - .02, y + .07, -.025, .025); box(.24, .56, y - .005, y + .055, -.024, .024); box(.56, .76, y + .012, y + .036, -.011, .011); box(.74, .82, y + .002, y + .046, -.02, .02);
    box(-.3, -.08, y - .03, y + .05, -.02, .02, .012); box(-.32, -.29, y - .08, y + .055, -.022, .022); box(.1, .17, y - .19, y - .02, -.016, .016); box(-.03, .02, y - .12, y - .01, -.016, .016);
    box(0, .17, y + .085, y + .13, -.02, .02); box(.5, .53, y + .05, y + .1, -.008, .008);
    { const b = new T.Box3(); for (let i = 0; i < P.length; i += 3) b.expandByPoint(V(P[i], P[i + 1], P[i + 2])); info.push('rifle in the rest pose ' + b.min.toArray().map((x) => x.toFixed(2)) + ' .. ' + b.max.toArray().map((x) => x.toFixed(2)) + ' scale ' + hs.toFixed(2)); }
    // ---- a picture to look at: each clip at four moments, from its side and its front ----
    const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(1920, 1080); R.domElement.style.cssText = 'position:fixed;inset:0;z-index:99999'; document.body.innerHTML = ''; document.body.appendChild(R.domElement);
    const sc = new T.Scene(); sc.background = new T.Color(0x9aa4ad); sc.add(new T.HemisphereLight(0xffffff, 0x666666, 2.4)); const dl = new T.DirectionalLight(0xffffff, 2); dl.position.set(3, 5, 4); sc.add(dl);
    const { clone } = await import('three/addons/utils/SkeletonUtils.js'), pa = m.geometry.getAttribute('position');
    const geo = m.geometry.clone(), np = new Float32Array(pa.count * 3), v = V(); for (let i = 0; i < pa.count; i++) { if (i < body) v.fromBufferAttribute(pa, i); else v.fromArray(P, (i - body) * 3); v.toArray(np, i * 3); }
    geo.setAttribute('position', new T.BufferAttribute(np, 3)); geo.deleteAttribute('normal'); geo.computeVertexNormals();
    let row = 0; for (const c of g.animations) { for (let i = 0; i < 8; i++) { const w = clone(s); let sm = null; w.traverse((o) => { o.frustumCulled = false; if (o.isSkinnedMesh) sm = o; }); sm.geometry = geo; const mx = new T.AnimationMixer(w); mx.clipAction(c).play(); mx.setTime(c.duration * (i % 4) / 4); for (const [n, qa] of Object.entries(poses[c.name])) w.getObjectByName(n).quaternion.fromArray(qa); w.getObjectByName('RightHand').position.fromArray(hand); const hp = w.getObjectByName('Hips'); w.updateMatrixWorld(true); const hx = V().setFromMatrixPosition(hp.matrixWorld); const G = new T.Group(); w.position.set(-hx.x, 0, -hx.z); G.add(w); G.position.set(i * 2, -row * 2.05, 0); G.rotation.y = i < 4 ? Math.PI / 2 : .5; sc.add(G); } row++; }
    const cam = new T.OrthographicCamera(-7.6, 7.6, 4.275, -4.275, .1, 100); cam.position.set(7, -2.15, 20); R.render(sc, cam);
    return { info, palms: [PR.n, PL.n], json: { joint: 'RightHand', hand, P: P.map((x) => +x.toPrecision(6)), N: N.map((x) => +x.toFixed(4)), I, poses } };
  });
  console.log('RIFLE palms', r.palms.join('/')); for (const x of r.info) console.log('RIFLE', x);
  await page.waitForTimeout(200); await shot('rifle');
  (await import('node:fs')).writeFileSync(new URL('./skins/rifle.json', import.meta.url), JSON.stringify(r.json));
};
