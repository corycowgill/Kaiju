import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PERSONAS } from '../src/wrestling/rivalAI.js';
import { resolveStructureContact } from '../src/buildingCollision.js';
import { crowdGeometry, crowdMaterial, animateCrowd } from '../src/levels/festivalCrowd.js';
import { followSoldierShadow, applyEnvironmentStrength, structureClearance, soldierSunExposure } from '../src/firstPersonLighting.js';
import { buildChicagoWear } from '../src/levels/chicagoWear.js';
import { chooseSoldierSpawn } from '../src/soldierSpawn.js';
import { BuildingGrid } from '../src/buildingGrid.js';
import { StructureRayQuery, cameraFollowAlpha } from '../src/structureRayQuery.js';

globalThis.window = { innerWidth: 1440, innerHeight: 900 };
globalThis.location = { search: '?q=high' };
globalThis.localStorage = { getItem: () => null };
const effects = await import('../src/effects.js');
const vfx = await import('../src/vfx.js');
const { KAIJU_POWERS, spawnKaijuPower, spawnPowerStomp, liveKaijuPowers, updateKaijuPowers, resetKaijuPowers } = await import('../src/kaijuPowers.js');
const { MONSTERS } = await import('../src/monsters.js');
const { SIGNATURES, createSignatures } = await import('../src/wrestling/signatures.js');
const { createBus, EV } = await import('../src/wrestling/events.js');
vfx.registerAllBuilders(effects);
const {planParkGroves,festivalCrowdWeight}=await import('../src/levels/chicagoLandscape.js');

test('grid cover queries retain wide resized buildings, destroyed cover and inside-origin rules',()=>{
  const grid=new BuildingGrid(60),small={x:30,z:0,w:8,d:8,h:12},wide={x:80,z:100,w:20,d:20,h:30};
  grid.add(small);grid.add(wide);
  const world={buildings:[small,wide],buildingGrid:grid},query=new StructureRayQuery(),ray=new THREE.Ray(new THREE.Vector3(-20,5,0),new THREE.Vector3(1,0,0));
  assert.equal(query.nearest(world,ray,200).building,small);
  small.destroyed=true;assert.equal(query.nearest(world,ray,200),null);
  wide.d=220;grid.expandBounds(wide);
  assert.equal(query.nearest(world,ray,200).building,wide,'off-ray centre is retained after bounds change');
  ray.origin.set(80,5,0);
  assert.equal(query.nearest(world,ray,30).distance,10,'shots exit cover containing the origin');
  assert.equal(query.nearest(world,ray,30,true),null,'camera ignores containing cover');
  grid.remove(wide);assert.equal(query.nearest(world,ray,200),null);
});

test('grid ray queries match exhaustive hits for diagonal, parallel and vertical rays',()=>{
  const grid=new BuildingGrid(40),buildings=[];
  for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++) {
    const b={x:x*25,z:z*25,w:5+(x+8)%7,d:8+(z+8)%9,h:6+(x*z+64)%24};grid.add(b);buildings.push(b);
  }
  const indexed=new StructureRayQuery(),reference=new StructureRayQuery();
  for(let i=0;i<180;i++) {
    const origin=new THREE.Vector3(Math.sin(i*3.17)*180,2+i%40,Math.cos(i*1.73)*180);
    const direction=i%9===0?new THREE.Vector3(0,-1,0):i%9===1?new THREE.Vector3(-1,0,0):new THREE.Vector3(Math.sin(i*.37),Math.sin(i*.11)*.3,Math.cos(i*.37)).normalize();
    const ray=new THREE.Ray(origin,direction),a=indexed.nearest({buildings,buildingGrid:grid},ray,250,i%2===0),b=reference.nearest({buildings},ray,250,i%2===0);
    assert.equal(a?.building,b?.building,`ray ${i}`);
    if(a)assert.ok(Math.abs(a.distance-b.distance)<1e-8);
  }
});

test('short camera rays test a local subset of a ten-thousand-building city',()=>{
  const grid=new BuildingGrid(60),buildings=[];
  for(let x=-50;x<50;x++)for(let z=-50;z<50;z++) {
    const b={x:x*20,z:z*20,w:8,d:8,h:20};grid.add(b);buildings.push(b);
  }
  const query=new StructureRayQuery();query.nearest({buildings,buildingGrid:grid},new THREE.Ray(new THREE.Vector3(0,5,0),new THREE.Vector3(.3,0,.95).normalize()),51,true);
  assert.ok(query.candidates>0&&query.candidates<100,`${query.candidates} candidates of ${buildings.length}`);
});

test('camera follow has the same response at 30, 60 and 144 Hz',()=>{
  assert.ok(Math.abs(cameraFollowAlpha(1/60)-.18)<1e-12);
  const positions=[30,60,144].map(fps=>{let p=0;for(let i=0;i<fps;i++)p+=(1-p)*cameraFollowAlpha(1/fps);return p;});
  assert.ok(Math.abs(positions[0]-positions[1])<1e-12&&Math.abs(positions[1]-positions[2])<1e-12);
  assert.equal(cameraFollowAlpha(0),0);
});

test('Chicago groves are deterministic, bounded and respect exclusion areas',()=>{
  const parks=[{name:'Grant Park',kind:'lawn',polygon:[[0,0],[100,0],[100,100],[0,100]]}];
  const allowed=(x,z)=>x>0&&x<100&&z>0&&z<100&&!(x>40&&x<60);
  const trees=planParkGroves(parks,allowed);
  assert.ok(trees.length>10&&trees.length<=150);
  assert.deepEqual(planParkGroves(parks,allowed),trees);
  for(const p of trees){assert.ok(allowed(p.x,p.z));assert.ok(Math.min(p.x,100-p.x,p.z,100-p.z)<8);}
  assert.ok(planParkGroves(parks,allowed,true).length<=64);
  assert.deepEqual(planParkGroves(parks,()=>false),[]);
});

test('festival crowd density favors stages and retains aisles under rotation',()=>{
  const stage={x:0,z:0,rot:0,w:10};
  assert.ok(festivalCrowdWeight(4,8,stage,100)>festivalCrowdWeight(4,80,stage,100)*4);
  assert.equal(festivalCrowdWeight(0,20,stage,100),0,'central access aisle');
  assert.equal(festivalCrowdWeight(4,-8,stage,100),0,'backstage stays clear');
  assert.ok(Math.abs(festivalCrowdWeight(8,-4,{...stage,rot:Math.PI/2},100)-festivalCrowdWeight(4,8,stage,100))<1e-6);
});

test('soldier deployment avoids water, building footprints and blocked sightlines',()=>{
  const target=new THREE.Vector3(),wall={x:0,z:40,w:80,d:8,h:30};
  const world={scene:new THREE.Scene(),bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},buildings:[wall],isWater:(x,z)=>x>0};
  const spawn=chooseSoldierSpawn(world,target,1.8);
  assert.ok(spawn.x<=0&&!world.isWater(spawn.x,spawn.z));
  const ray=new THREE.Ray(spawn,new THREE.Vector3(0,12,0).sub(spawn).normalize());
  const box=new THREE.Box3(new THREE.Vector3(-40,0,36),new THREE.Vector3(40,30,44));
  assert.equal(ray.intersectBox(box,new THREE.Vector3()),null,'opening target is not behind the wall');
});

test('soldier deployment rejects a clear-ground position hidden behind a tree canopy',()=>{
  const world={scene:new THREE.Scene(),bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},buildings:[]};
  const target=new THREE.Vector3(),before=chooseSoldierSpawn(world,target,1.8);
  assert.equal(before.x,85);assert.equal(before.z,0);
  const geometry=new THREE.SphereGeometry(4,8,6);geometry.userData.soldierOccluder=true;
  const trees=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial(),1);
  trees.setMatrixAt(0,new THREE.Matrix4().makeTranslation(70,5,0));world.scene.add(trees);
  const after=chooseSoldierSpawn(world,target,1.8);
  assert.ok(Math.abs(after.z)>3,'chooses another sightline instead of spawning behind foliage');
  assert.ok(Math.abs(after.length()-before.length())<.001,'keeps engagement distance');
  geometry.dispose();trees.material.dispose();trees.dispose();
});

const structure = (h, extra = {}) => ({ x: 0, z: 0, w: 4, d: 4, h, hp: 50,
  damage(n) { this.hp -= n; if (this.hp <= 0) this.destroyed = true; }, ...extra });
test('low structures and fences collapse without stealing movement; bridges stay solid', () => {
  for (const b of [structure(.7), structure(6), structure(10, { isFence: true })]) {
    const p = new THREE.Vector3(7, 0, 0);
    resolveStructureContact(p, 8.1, b, 1 / 60, {}, new THREE.Vector3());
    assert.equal(b.destroyed, true); assert.equal(p.x, 7);
  }
  const bridge = structure(1, { isBridge: true }), p = new THREE.Vector3(7, 0, 0);
  resolveStructureContact(p, 8.1, bridge, 1 / 60, {}, new THREE.Vector3());
  assert.ok(p.x > 10); assert.ok(!bridge.destroyed);
});
test('tall buildings block at corners and release on the lethal frame', () => {
  const p = new THREE.Vector3(7, 0, 7), b = structure(30);
  resolveStructureContact(p, 8.1, b, .01, {}, new THREE.Vector3());
  assert.ok(Math.hypot(p.x - 2, p.z - 2) >= 8.1 - 1e-6);
  const dying = structure(30, { hp: .01 }), q = new THREE.Vector3(7, 0, 0);
  resolveStructureContact(q, 8.1, dying, .1, {}, new THREE.Vector3());
  assert.equal(q.x, 7); assert.equal(dying.destroyed, true);
});

test('multi-mesh powers clean up on natural expiry AND budget retirement', () => {
  for (const legacy of [false, true]) for (const retire of [false, true]) {
    for (const maker of ['makeBeam', 'makeChainLightning', 'makeAtomicDome', 'makeAtomicDevastation',
      'makeSoundWaveRings', 'makeBreathCone', 'makeWindStreaks', 'makeDustBurst', 'makeAfterburnerTrail',
      'makeWingSlash', 'makeTailSweep', 'makeWingFlap', 'makeMissileLaunchFlash', 'makeMissileSwarm']) {
      const scene = new THREE.Scene(), world = { scene, effects: [] };
      const a = new THREE.Vector3(0, 10, 0), b = new THREE.Vector3(20, 2, 0);
      const fn = legacy ? effects['_' + maker + 'Legacy'] || effects[maker] : effects[maker];
      const args = {
        makeBeam: [world, a, b.clone().normalize(), 30, 0x44aaff, 0xffffff],
        makeChainLightning: [world, a, b], makeBreathCone: [world, a, b.clone().normalize()],
        makeWindStreaks: [world, a, b.clone().normalize()], makeAfterburnerTrail: [world, a, b],
        makeWingSlash: [world, a, 0], makeTailSweep: [world, a, 0], makeWingFlap: [world, a, 1],
      }[maker] || [world, a];
      const fx = fn(...args);
      const spawned = fx ? [fx] : world.effects;
      assert.ok(spawned.length, `${maker} spawned no effects`);
      for (const e of spawned) {
        e.tick(.01);
        if (retire) effects.finishEffect(e); else e.tick(100);
      }
      const remaining = scene.children.filter(o => !o.isLight);
      assert.equal(remaining.length, 0, `${maker} legacy=${legacy} retire=${retire}: ${remaining.map(o => o.type)}`);
      for (const e of spawned) effects.finishEffect(e); // idempotent
    }
  }
});

test('festival crowd reacts, moves away, stays on land, and stops animating after a hit', () => {
  const geom = crowdGeometry(), mat = crowdMaterial({ value: 0 });
  const im = new THREE.InstancedMesh(geom, mat, 1), pose = new THREE.Object3D();
  pose.position.set(3, .04, 0); pose.updateMatrix(); im.setMatrixAt(0, pose.matrix);
  const c = { im, pts: [3, 0], alive: new Uint8Array([1]) };
  const animator = animateCrowd(c, { world: { kaijuPos: new THREE.Vector3() }, buildings: [], gates: [],
    isWater: (x) => x > 7, bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 } });
  for (let i = 0; i < 120; i++) animator.update(1 / 30);
  assert.ok(Math.hypot(...c.pts) > 3); assert.ok(c.pts[0] <= 7);
  c.alive[0] = 0; const before = [...c.pts]; animator.update(1 / 30);
  assert.deepEqual(c.pts, before); assert.equal(geom.getAttribute('crowdMotion').getZ(0), 0);
});

test('power missile volleys launch above ground, impact once and retire without detonating', () => {
  for (const cancel of [false, true]) {
    const scene = new THREE.Scene(), hits = [];
    const world = { scene, effects: [], spawnExplosion: p => hits.push(p) };
    effects.makeMissileSwarm(world, new THREE.Vector3(), 60, 8);
    assert.equal(world.effects.length, 1, 'one managed volley, not an emitter per rocket');
    const volley = world.effects[0];
    const bodies = [];
    scene.traverse(o => { if (o.name === 'power_missile') bodies.push(o); });
    assert.equal(bodies.length, 8);
    assert.ok(bodies.every(o => o.position.y >= 12));
    if (cancel) effects.finishEffect(volley);
    for (let i = 0; i < 180; i++) volley.tick(1 / 60);
    assert.equal(hits.length, cancel ? 0 : 8);
    assert.ok(hits.every(p => Math.abs(p.y - .4) < .001));
    assert.equal(scene.children.length, 0);
  }
});

test('textured power layers stay batched and all instance values stay finite', () => {
  for (const name of ['beam', 'shockwave', 'soundRings', 'tailSweep', 'afterburner', 'atomicDevastation']) {
    const scene = new THREE.Scene(), world = { scene, effects: [], time: 0 };
    const fx = vfx.spawn(name, { world, origin: new THREE.Vector3(0, 20, 0), dir: new THREE.Vector3(0, 0, -1),
      pos: new THREE.Vector3(), args: [0, 60, 60, 1.4], length: 90,
      fromPos: new THREE.Vector3(), toPos: new THREE.Vector3(20, 0, 0) });
    // (card layers are drawn together, whoever they belong to: fxBatch.js. What is left is a draw each)
    let meshes = 0, layers = 0;
    fx.mesh.traverse(o => { if (o.isFxMesh) layers++; else if (o.isMesh) meshes++; });
    assert.ok(meshes <= 4 && layers <= 8, `${name}: ${meshes} draw calls, ${layers} card layers`);
    for (let f = 0; f < 20; f++) {
      fx.tick(1 / 60);
      fx.mesh.traverse(o => {
        for (const a of Object.values(o.geometry?.attributes || {})) assert.ok(a.array.every(Number.isFinite), `${name} non-finite vertex/instance data`);
      });
    }
    effects.finishEffect(fx); assert.equal(scene.children.filter(o => !o.isLight).length, 0); // (the lamps are the pool's)
  }
});

test('combat VFX remain bounded and clean up their geometry on expiry or retirement',()=>{
  for(const name of ['explosion','dustBurst','ballisticImpact','weaponTracer','kaijuCharge']) {
    for(const retire of [false,true]) {
      const scene=new THREE.Scene(),source=new THREE.Object3D();source.position.set(3,20,0);scene.add(source);
      const world={scene,effects:[],time:0};
      const fx=vfx.spawn(name,{world,pos:new THREE.Vector3(),origin:new THREE.Vector3(0,2,0),
        dir:new THREE.Vector3(0,0,-1),normal:new THREE.Vector3(0,0,1),length:300,source,args:[2,8]});
      assert.ok(fx,`${name} exists`);let draws=0,disposed=0,layers=0;
      // (a pooled part, powerVfx.js poolKey, is kept for the next effect instead of disposed: it counts as released when it left the scene)
      const pooled=[];
      fx.mesh.traverse(o=>{if(o.isMesh){draws++;if(o.isFxMesh)layers++;if(o.userData.poolKey||o.geometry.userData.shared)pooled.push(o);else o.geometry.addEventListener('dispose',()=>disposed++);}});
      // (card layers are drawn together, whoever they belong to: fxBatch.js. What is left is a draw each)
      assert.ok(draws-layers<=3&&layers<=7,`${name}: ${draws-layers} draws, ${layers} card layers`);
      for(let i=0;i<12;i++) {
        source.position.x+=.1;fx.tick(1/60);
        fx.mesh.traverse(o=>{for(const a of Object.values(o.geometry?.attributes||{}))assert.ok(a.array.every(Number.isFinite),name);});
      }
      if(name==='kaijuCharge')assert.ok(Math.abs(fx.mesh.position.x-source.position.x)<.001,'charge follows animated source');
      if(retire)effects.finishEffect(fx);else fx.tick(20);
      const released=()=>disposed+pooled.filter(o=>!o.parent||o.parent===fx.mesh&&!fx.mesh.parent).length;
      assert.equal(fx.dead,true);assert.equal(fx.mesh.parent,null);assert.equal(released(),draws,`${name}: geometry released`);
      effects.finishEffect(fx);assert.equal(released(),draws,'retirement is idempotent');
      assert.equal(scene.children.filter(o=>o!==source&&!o.isLight).length,0);
    }
  }
});

test('a newer Kaiju power outlives a flood of other effects and is cleared by a reset', () => {
  const world = { scene: new THREE.Scene(), effects: [], spawnExplosion() {}, spawnShockwave() {}, shake() {} };
  assert.equal(spawnKaijuPower(world, MONSTERS.cindervault, 'ult', new THREE.Vector3(), { extent: 110 }), true);
  const fx = liveKaijuPowers().at(-1);
  for (let i = 0; i < 400; i++) world.effects.push({ dead: false, tick() {} });
  world.effects.splice(0, world.effects.length - 180).forEach((e) => effects.finishEffect(e)); // (game.js's cap)
  updateKaijuPowers(0.5);
  assert.equal(fx.dead, false);
  resetKaijuPowers();
  assert.equal(fx.dead, true); assert.equal(fx.mesh.parent, null); assert.equal(liveKaijuPowers().length, 0);
});

test('the stomp of every kaiju stays in its budget, on land and on water, and gives everything back', () => {
  for (const cfg of Object.values(MONSTERS)) for (const sea of [false, true]) {
    const world = { scene: new THREE.Scene(), effects: [], spawnExplosion() {}, spawnShockwave() {}, shake() {}, bend() {}, isWater: () => sea };
    assert.equal(spawnPowerStomp(world, cfg.variant, new THREE.Vector3(4, 0, -7), 27), true, `${cfg.variant} has a stomp`);
    const fx = liveKaijuPowers().at(-1), name = `${cfg.variant} ${sea ? 'on water' : 'on land'}`;
    let draws = 0, layers = 0, most = 0;
    fx.mesh.traverse((o) => { if (!o.isMesh) return; draws++; if (o.isFxMesh) layers++; });
    assert.ok(draws - layers <= 10 && layers <= 14, `${name}: ${draws - layers} draws, ${layers} card layers`);
    for (let t = 0; t < 2.2; t += 1 / 30) {
      updateKaijuPowers(1 / 30);
      let cards = 0;
      fx.mesh.traverse((o) => {
        if (o.isInstancedMesh) assert.ok(o.instanceMatrix.array.every(Number.isFinite), `${name}: finite matter`);
        else if (o.isFxMesh) { assert.ok(o.fx.d.every(Number.isFinite), `${name}: finite cards`); for (let i = 0; i < o.fx.n; i++) if (o.fx.d[i * 8 + 6] >= 0.004) cards++; }
        else if (o.isMesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite), `${name}: finite ribbons`);
      });
      most = Math.max(most, cards);
    }
    assert.ok(most <= 260, `${name}: ${most} cards at once`);
    updateKaijuPowers(6); updateKaijuPowers(0);
    assert.equal(fx.dead, true); assert.equal(fx.mesh.parent, null);
    for (const other of world.effects) { other.tick(6); other.tick(1); }
    assert.equal(world.scene.children.filter((o) => !o.isLight && !/decal/.test(o.name)).length, 0, `${name}: everything it spawned is gone`);
    resetKaijuPowers();
  }
});

test('all six new Kaiju powers initialize, animate, and release their resources', () => {
  const extents = { beam: 200, roar: 85, charge: 30, ult: 130, impact: 35 };
  for (const key of Object.keys(KAIJU_POWERS)) {
    const cfg = MONSTERS[key];
    for (const move of ['beam', 'roar', 'charge', 'ult', 'impact']) {
      const spawned = [];
      const world = { scene: new THREE.Scene(), effects: [], spawnExplosion: () => spawned.push('explosion'), spawnShockwave: () => spawned.push('shockwave'), shake() {} };
      const direction = move === 'beam' || move === 'charge' ? new THREE.Vector3(1, .2, 1) : undefined;
      assert.equal(spawnKaijuPower(world, cfg, move, new THREE.Vector3(5, move === 'beam' ? 30 : 0, -5), { direction, extent: extents[move] }), true);
      const fx = liveKaijuPowers().at(-1);
      assert.ok(fx && !fx.dead && !world.effects.includes(fx), `${key} ${move}: a live power, outside world.effects (never trimmed by its cap)`);
      let draws = 0, layers = 0, owned = 0, geometries = 0, materials = 0, instanced = 0, instances = 0;
      const pooled = [];
      fx.mesh.traverse(object => {
        if (!object.isMesh) return;
        draws++; if (object.isFxMesh) layers++;
        // (puff layers and ribbons go back to powerVfx's pool instead of being disposed)
        if (object.userData.poolKey) pooled.push(object);
        else {
          if (!object.geometry.userData.keep) { owned++; object.geometry.addEventListener('dispose', () => geometries++); }
          object.material.addEventListener('dispose', () => materials++);
          if (object.isInstancedMesh) { instanced++; object.addEventListener('dispose', () => instances++); }
        }
        // only the shared effect programs: the puff / ribbon shaders, the fragments' standard material
        // and the one additive basic material of the glow at their feet (all staged by the START prewarm)
        const heat = object.name === 'kaiju_power_matter_heat' && object.material.isMeshBasicMaterial && object.isInstancedMesh && !object.instanceColor;
        assert.ok(object.material.isShaderMaterial || heat || (object.material.isMeshStandardMaterial && object.isInstancedMesh && !object.material.transparent && !object.instanceColor),
          `${key} ${move}: ${object.material.type} would need a program of its own`);
      });
      // (card layers of every live effect are drawn together: fxBatch.js. Ribbons and solid pieces are a draw each)
      assert.ok(draws >= 3 && draws - layers <= 10 && layers <= 14, `${key} ${move}: ${draws - layers} draws, ${layers} card layers`);
      for (let t = 0; t < 1.2; t += 1 / 30) {
        updateKaijuPowers(1 / 30);
        fx.mesh.traverse(object => {
          if (object.isInstancedMesh) assert.ok(object.instanceMatrix.array.every(Number.isFinite), `${key} ${move}: finite matter`);
          if (object.isMesh) assert.ok(object.geometry.attributes.position.array.every(Number.isFinite));
        });
      }
      if (move === 'beam') effects.finishEffect(fx);
      else updateKaijuPowers(6);
      assert.equal(fx.dead, true);
      updateKaijuPowers(0);
      assert.equal(liveKaijuPowers().length, 0, 'dead powers leave the live list');
      assert.equal(fx.mesh.parent, null);
      for (const other of world.effects) if (other !== fx) { other.tick(6); other.tick(1); }
      assert.equal(world.scene.children.filter((o) => !o.isLight).length, 0, `${key} ${move}: everything it spawned is gone`);
      assert.equal(geometries, owned);
      assert.equal(materials + pooled.length, draws);
      assert.ok(pooled.every((o) => !o.parent), `${key} ${move}: pooled parts left the scene`);
      assert.equal(instances, instanced);
      effects.finishEffect(fx);
      assert.equal(materials + pooled.length, draws, 'retirement is idempotent');
    }
  }
});

test('both wrestling signatures of each new Kaiju play through, deal their damage, release and leave the foe lying', () => {
  for (const key of Object.keys(KAIJU_POWERS)) {
    for (const slot of [1, 2]) {
      const def = SIGNATURES[key][slot - 1];
      const bus = createBus();
      let impacts = 0, releases = 0, launches = 0, fx = 0, dealt = 0;
      bus.on(EV.THROW_LAUNCH, () => launches++);
      const finite = (...v) => assert.ok(v.every(Number.isFinite), `${key} ${def.id}: non-finite pose`);
      const root = { position: new THREE.Vector3(), rotation: { set(x, y, z) { finite(x, y, z); } } };
      root.position.set = function (x, y, z) { finite(x, y, z); this.x = x; this.y = y; this.z = z; return this; };
      const attacker = {
        id: 'player', key, cfg: MONSTERS[key], pos: root.position, root, stamina: 100, hc: 13.5, height: 30, radius: 12, lieY: 5, dmgMult: 1,
        intent: { moveX: 0, moveZ: 0 },
        spend(value) { this.stamina -= value; }, gainMomentum() {},
        setPose(x, y, z, yaw, pitch, roll) { finite(x, y, z, yaw, pitch, roll); },
      };
      const target = {
        id: 'rival', hc: 13, lieY: 5, collideRadius: 10, pos: new THREE.Vector3(0, 13, 16),
        setPose(x, y, z, yaw, pitch, roll) { finite(x, y, z, yaw, pitch, roll); this.pos.set(x, y, z); },
        applyDamage(amount) { dealt += amount; return amount; },
      };
      const hold = { A: attacker, V: target, yaw: 0, d0: 16, t: 0 };
      const ctx = { clampToBounds() {}, shake() {}, world: { spawnKaijuPower() { fx++; } } };
      const wrestling = { bus, anims: { play() { return true; } }, slowMo() {}, hitStop() {} };
      const grapple = {
        hold, stand(f, x, z, yaw, lean = 0) { finite(x, z, yaw, lean); }, groundY() { return 0; }, carryH() { return 38; },
        endHold() { hold.phase = ''; },
        impact(v, a, type, damage) {
          assert.equal(v, target);
          assert.equal(a, attacker);
          dealt += damage;
          impacts++;
        },
        releaseThrower() { releases++; },
        flightOf() { return {}; }, smash() {},
        emit2(event, a, v) { const e = bus.ev(event); e.who = a.id; e.target = v.id; return e; },
      };
      const signature = createSignatures(ctx, wrestling, grapple);
      assert.equal(signature.begin(slot), true);
      assert.equal(hold.phase, 'sig');
      for (let i = 0; i < 150 && hold.phase === 'sig'; i++) {
        hold.t = i / 60;
        signature.update(1 / 60);
      }
      assert.deepEqual([impacts, releases, fx], [1, 1, 1], `${key} ${def.id}`);
      assert.ok(launches >= 1, `${key} ${def.id}: no throw:launch`);
      assert.ok(Math.abs(dealt - def.dmg) < 1e-6, `${key} ${def.id}: dealt ${dealt} of ${def.dmg}`);
      assert.equal(hold.phase, '');
      assert.equal(target.pos.y, target.lieY, `${key} ${def.id}: not lying at the end`);
    }
  }
});

// The new mode is independent of the normal kaiju wave loop.
import { LoneSoldier, UNITS } from '../src/loneSoldier.js';
test('Lone Soldier roles move, fire at the AI Kaiju, and respect cover', () => {
  const oldDocument=globalThis.document;
  const labels=new Map();
  globalThis.document={body:{append(){}},createElement:()=>({style:{},remove(){},innerHTML:''}),
    getElementById:id=>{if(!labels.has(id))labels.set(id,{textContent:'',innerHTML:''});return labels.get(id);}};
  try {
    for(const role of Object.keys(UNITS)) {
      const scene=new THREE.Scene(),root=new THREE.Mesh(new THREE.BoxGeometry(10,30,10),new THREE.MeshBasicMaterial());root.position.y=15;scene.add(root);
      const camera=new THREE.PerspectiveCamera();
      const state={kaiju:{root,head:root},yaw:0,pitch:0,score:0};
      const world={scene,bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},buildings:[],
        buildingGrid:{forEachNear(){}},isWater:()=>false,spawnBeam(){},spawnHitPulse(){},spawnSparks(){},spawnExplosion(){}};
      let result;const shots=[];
      world.spawnWeaponTracer=(origin,dir,length,unit)=>shots.push({origin,dir,length,unit});
      world.spawnBallisticImpact=(pos,normal,unit,kind)=>{world.lastImpact={pos,normal,unit,kind};};
      const mode=new LoneSoldier({world,state,camera,role,sound(){},finish:v=>result=v});
      state.pitch=Math.atan2(15-mode.pos.y,85);
      mode.shoot();assert.equal(mode.kaijuHP,2400-UNITS[role].damage,role+' should hit');
      assert.equal(shots.length,1);assert.equal(shots[0].unit,role);
      assert.ok(shots[0].length>0);assert.ok(Math.abs(shots[0].dir.length()-1)<1e-6);
      assert.equal(world.lastImpact.kind,'kaiju');
      mode.cooldown=0;world.buildings=[{x:40,z:0,w:10,d:10,h:100}];
      mode.shoot();assert.equal(mode.kaijuHP,2400-UNITS[role].damage,role+' cover blocks shot');
      assert.equal(world.lastImpact.kind,'concrete');
      const before=mode.pos.clone();
      mode.update(.1,{x:1,z:0,lookX:0,lookY:0,vertical:1,fire:false,sprint:false});
      assert.ok(mode.pos.distanceTo(before)>0);
      if(role==='helicopter')assert.ok(mode.pos.y>UNITS[role].eye);
      assert.ok(root.position.x>0,'AI pursues the player');
      world.buildings=[];
      const idle={x:0,z:0,lookX:0,lookY:0,vertical:0};
      const hp=mode.hp;let warned=false;
      for(let frame=0;frame<(role==='helicopter'?300:900);frame++){mode.update(1/60,idle);warned ||= mode.warning>0;}
      assert.ok(warned,'attack is telegraphed');
      assert.ok(mode.hp<hp,'stationary unit takes attack damage');
      mode.kaijuHP=0;mode.update(.01,{x:0,z:0,lookX:0,lookY:0,vertical:0});assert.equal(result,true);
      mode.dispose();assert.equal(camera.children.length,0);
    }
  } finally {globalThis.document=oldDocument;}
});

test('soldier target bounds follow translated and rotated kaiju between shots',()=>{
  const previous=globalThis.document,nodes=new Map();
  globalThis.document={body:{append(){}},createElement:()=>({remove(){},innerHTML:''}),
    getElementById:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}};
  try {
    const root=new THREE.Mesh(new THREE.BoxGeometry(4,20,12),new THREE.MeshBasicMaterial());root.position.y=10;
    const scene=new THREE.Scene();scene.add(root);
    const state={kaiju:{root,head:root},yaw:0,pitch:0,score:0},lengths=[];
    const world={scene,bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},buildings:[],spawnWeaponTracer:(o,d,length)=>lengths.push(length)};
    const c=new LoneSoldier({world,state,camera:new THREE.PerspectiveCamera(),role:'infantry',sound(){},finish(){}});
    state.pitch=0;c.shoot();assert.equal(c.kaijuHP,2382);assert.ok(Math.abs(lengths[0]-82)<1e-6);
    root.position.x=10;root.rotation.y=Math.PI/2;c.cooldown=0;c.shoot();
    assert.equal(c.kaijuHP,2364);assert.ok(Math.abs(lengths[1]-68)<1e-6,'rotated and moved cover distance is current');
    c.dispose();root.geometry.dispose();root.material.dispose();
  } finally {globalThis.document=previous;}
});

test('infantry jumps consistently, lands, and requires a new press for another jump',()=>{
  const previous=globalThis.document,labels=new Map();
  globalThis.document={body:{append(){}},createElement:()=>({remove(){},innerHTML:''}),
    getElementById:id=>{if(!labels.has(id))labels.set(id,{});return labels.get(id);}};
  try {
    for(const fps of [30,60,144]) {
      const root=new THREE.Group(),camera=new THREE.PerspectiveCamera();
      const state={kaiju:{root,head:root},yaw:0,pitch:0,score:0};
      const world={scene:new THREE.Scene(),bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},buildings:[]};
      const c=new LoneSoldier({world,state,camera,role:'infantry',sound(){},finish(){}});c.ai.update=()=>{};
      const idle={x:0,z:0,lookX:0,lookY:0,vertical:0};
      c.update(1/fps,{...idle,jump:true,z:1,sprint:true});
      assert.ok(c.pos.y>c.unit.eye);assert.equal(c.grounded,false);
      assert.equal(camera.position.y,c.pos.y,'camera follows jump height');
      let apex=c.pos.y;
      for(let i=0;i<fps*2;i++){c.update(1/fps,{...idle,jump:true});apex=Math.max(apex,c.pos.y);}
      assert.ok(Math.abs(apex-c.unit.eye-1.171875)<.015,`${fps} FPS jump apex`);
      assert.equal(c.pos.y,c.unit.eye,'held jump stays landed');assert.equal(c.verticalSpeed,0);
      c.update(1/fps,idle);c.update(1/fps,{...idle,jump:true});assert.ok(c.verticalSpeed>0);
      c.update(1/fps,idle);const velocity=c.verticalSpeed;
      c.update(1/fps,{...idle,jump:true});assert.ok(c.verticalSpeed<velocity,'airborne press cannot double jump');
      c.dispose();
    }
  } finally {globalThis.document=previous;}
});

test('infantry slides along walls, clears low obstacles and falls from destroyed platforms',()=>{
  const previous=globalThis.document;
  globalThis.document={body:{append(){}},createElement:()=>({remove(){},innerHTML:''})};
  try {
    const root=new THREE.Group(),state={kaiju:{root,head:root},yaw:0,pitch:0,score:0};
    const world={scene:new THREE.Scene(),bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},buildings:[]};
    const c=new LoneSoldier({world,state,camera:new THREE.PerspectiveCamera(),role:'infantry',sound(){},finish(){}});
    const wall={x:2,z:0,w:1,d:20,h:10};world.buildings=[wall];c.pos.set(0,c.unit.eye,0);
    c.moveInfantry(.3,{},9,9);
    assert.ok(c.pos.x<1.11,'solid wall blocks horizontal movement');assert.ok(c.pos.z>2,'movement slides along wall');
    const platform={x:2,z:0,w:1,d:4,h:.6};world.buildings=[platform];c.pos.set(0,c.unit.eye,0);
    c.grounded=true;c.verticalSpeed=0;c.jumpHeld=false;
    c.moveInfantry(.1,{},9,0);assert.ok(c.pos.x<1.11);
    c.pos.set(0,c.unit.eye,0);
    for(let i=0;i<30;i++)c.moveInfantry(1/60,{jump:true},i<14?9:0,0);
    assert.ok(c.pos.x>1.5,'jump clears obstacle edge');
    for(let i=0;i<60;i++)c.moveInfantry(1/60,{},0,0);
    assert.ok(Math.abs(c.pos.y-c.unit.eye-platform.h)<1e-6,'lands on platform');
    platform.destroyed=true;
    for(let i=0;i<60;i++)c.moveInfantry(1/60,{},0,0);
    assert.equal(c.pos.y,c.unit.eye,'destroyed support releases the soldier');
    world.buildings=[];world.isWater=()=>true;
    const x=c.pos.x;c.moveInfantry(.2,{jump:true},9,0);assert.equal(c.pos.x,x,'jump does not bypass water boundary');
    c.dispose();
  } finally {globalThis.document=previous;}
});

test('infantry magazines, reload lock, aim transition, recoil and camera restoration',()=>{
  const previous=globalThis.document,labels=new Map();
  globalThis.document={body:{append(){}},createElement:()=>({remove(){},innerHTML:''}),
    getElementById:id=>{if(!labels.has(id))labels.set(id,{});return labels.get(id);}};
  try {
    const root=new THREE.Group(),camera=new THREE.PerspectiveCamera(60,1,.5,1000);
    const state={kaiju:{root,head:root},yaw:0,pitch:0,score:0};
    const world={scene:new THREE.Scene(),bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},buildings:[],spawnBeam(){}};
    const phases=[];
    const c=new LoneSoldier({world,state,camera,role:'infantry',sound(){},handlingSound:p=>phases.push(p),finish(){}});c.ai.update=()=>{};
    const idle={x:0,z:0,lookX:0,lookY:0,vertical:0};
    for(let i=0;i<30;i++){c.cooldown=0;c.shoot();}
    assert.equal(c.ammo,0);c.cooldown=0;c.shoot();assert.ok(c.reloadTime>2);
    const score=state.score;c.shoot();assert.equal(state.score,score,'reload blocks fire');
    c.update(1,idle);assert.equal(c.ammo,0,'ammo is not restored before seating magazine');
    c.update(1.8,{...idle,aim:true});assert.equal(c.ammo,30);assert.ok(camera.fov<50);
    assert.deepEqual(phases,['release','seat','bolt']);phases.length=0;
    c.cooldown=0;c.shoot();assert.equal(c.ammo,29);c.reload();assert.equal(c.reloadDuration,2.2,'partial magazine skips bolt release');
    c.update(2.3,idle);assert.equal(c.ammo,30);
    assert.deepEqual(phases,['release','seat'],'partial reload does not release the bolt');
    const p=c.pos.clone();c.update(.5,{...idle,x:1,aim:true});
    assert.ok(c.pos.distanceTo(p)<3,'aiming reduces movement speed');
    assert.ok(Number.isFinite(c.weaponKick));
    world.isWater=()=>true;
    for(let i=0;i<60;i++)c.update(1/60,{...idle,x:1,sprint:true});
    const gait=c.gait;c.update(.5,{...idle,x:1,sprint:true});
    assert.equal(c.gait,gait,'blocked movement cannot advance footsteps');assert.ok(c.sprintBlend<.001);
    c.dispose();assert.equal(camera.fov,60);assert.equal(camera.children.length,0);
  } finally {globalThis.document=previous;}
});

test('weapon cover probes ignore destroyed structures and distinguish sunlight from shade',()=>{
  const pos=new THREE.Vector3(0,1.8,0),forward=new THREE.Vector3(0,0,1);
  const wall={x:0,z:1.5,w:8,d:1,h:8,destroyed:false},world={buildings:[wall]};
  assert.equal(structureClearance(world,pos,forward),1);
  assert.equal(soldierSunExposure(world,pos,new THREE.Vector3(0,2,1)),0);
  wall.destroyed=true;assert.equal(structureClearance(world,pos,forward),1.6);
  assert.equal(soldierSunExposure(world,pos,new THREE.Vector3(0,2,1)),1);
});

test('soldier shadow tracking keeps sun direction fixed and environment strength reaches materials',()=>{
  const sun=new THREE.DirectionalLight(),anchor=new THREE.Object3D(),offset=new THREE.Vector3(6,140,50);
  followSoldierShadow(sun,anchor,new THREE.Vector3(50,2,-40),offset);
  assert.ok(sun.position.clone().sub(anchor.position).distanceTo(offset)<1e-8);
  assert.equal(sun.target,anchor);
  const before=anchor.position.clone();followSoldierShadow(sun,anchor,new THREE.Vector3(50.000001,2,-40),offset);
  assert.ok(before.distanceTo(anchor.position)<.00001,'sub-texel motion does not shift the map');
  const scene=new THREE.Scene(),material=new THREE.MeshStandardMaterial(),explicit=material.clone();
  explicit.envMap=new THREE.Texture();explicit.envMapIntensity=.22;
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(),material),new THREE.Mesh(new THREE.BoxGeometry(),explicit));
  applyEnvironmentStrength(scene,.85);assert.equal(material.envMapIntensity,.85);assert.equal(explicit.envMapIntensity,.22);
});

test('festival ground wear follows entrances and paths, stays deterministic and clears when disabled',()=>{
  const festival={fence:[[-10,-10],[10,-10],[10,10],[-10,10]],items:[{kind:'gate',x:0,z:0,w:4,d:1,rot:0}]};
  const a=buildChicagoWear(festival,[],128),b=buildChicagoWear(festival,[],128);
  assert.deepEqual(a.data,b.data);assert.ok(a.sources>0);assert.equal(a.data.length,128*128*4);
  const sample=(field,x,z)=>{
    const {bounds:b,size}=field,i=Math.floor((x-b.x0)/(b.x1-b.x0)*size),j=Math.floor((z-b.z0)/(b.z1-b.z0)*size);
    return field.data[(j*size+i)*4];
  };
  assert.ok(sample(a,0,2)>180,'entrance is worn');assert.equal(sample(a,8,8),0,'distant lawn stays intact');
  const path=buildChicagoWear({...festival,items:[]},[{points:[[-8,5],[8,5]],width:1}],128);
  assert.ok(sample(path,0,5)>90);assert.equal(sample(path,0,-5),0);
  const off=buildChicagoWear(null,[],128);assert.equal(off.sources,0);
  assert.ok(off.data.every((v,i)=>i%4===3?v===255:v===0));
});

test('melee camera feedback fades without moving the soldier or changing aim',()=>{
  const previous=globalThis.document,nodes=new Map();
  globalThis.document={body:{append(){}},createElement:()=>({remove(){},innerHTML:''}),getElementById:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}};
  try {
    const root=new THREE.Group(),camera=new THREE.PerspectiveCamera(),state={kaiju:{root,head:root},yaw:0,pitch:0,score:0};
    const world={scene:new THREE.Scene(),bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},buildings:[]},sounds=[];
    const c=new LoneSoldier({world,state,camera,role:'infantry',sound(){},finish(){},impactSound:(...args)=>sounds.push(args)});
    c.ai.update=()=>{};c.time=.1;const pos=c.pos.clone(),direction=new THREE.Vector3();
    c.cameraUpdate();camera.getWorldDirection(direction);c.meleeImpact('stomp',1);c.cameraUpdate();
    assert.ok(camera.position.distanceTo(pos)>.01);assert.deepEqual(c.pos,pos);
    assert.ok(camera.getWorldDirection(new THREE.Vector3()).distanceTo(direction)<1e-6);assert.equal(sounds.length,1);
    const idle={x:0,z:0,lookX:0,lookY:0,vertical:0};
    for(let i=0;i<30;i++)c.update(1/60,idle);
    assert.equal(c.impactShake,0);assert.ok(camera.position.distanceTo(c.pos)<1e-8);c.dispose();
  } finally {globalThis.document=previous;}
});

test('atomic breath resolves once at the released bolt endpoint and resets pending hits', async () => {
  const {fireAtomicBreath, updateAtomicBlasts, resetAtomicBlasts} = await import('../src/atomicBlast.js');
  const scene = new THREE.Scene();
  const origin = new THREE.Vector3(0, 8, 0);
  const direction = new THREE.Vector3(0, 0, 1);
  const hits = [];
  let releases = 0;
  const fire = () => fireAtomicBreath(scene, origin, direction, 190, 0x66ff66,
    point => hits.push(point.clone()), {
      world: {scene, isWater: () => true, effects: []},
      onRelease() {
        releases++;
        return {origin: origin.clone().setX(7), dir: direction, distance: 55};
      },
    });

  try {
    fire();
    updateAtomicBlasts(.3);
    assert.equal(releases, 0);
    assert.equal(hits.length, 0);
    updateAtomicBlasts(.2);
    assert.equal(releases, 1);
    assert.equal(hits.length, 0);
    updateAtomicBlasts(.21);
    assert.deepEqual(hits.map(point => point.toArray()), [[7, 8, 55]]);
    updateAtomicBlasts(.6);
    assert.equal(hits.length, 1);
    fire();
    resetAtomicBlasts();
    updateAtomicBlasts(1);
    assert.equal(releases, 1);
    assert.equal(hits.length, 1);
  } finally {
    resetAtomicBlasts();
  }
});

test("Gorrak's moves stay within their budget, on land and on water, and leave the scene", async () => {
  const {fireAtomicBreath, updateAtomicBlasts, resetAtomicBlasts} = await import('../src/atomicBlast.js');
  const {spawnPowerAccent, spawnPowerAftermath} = await import('../src/kaijuPowers.js');
  for (const wet of [false, true]) {
    const scene = new THREE.Scene(), world = {scene, effects: [], isWater: () => wet, spawnExplosion() {}, spawnShockwave() {}, shake() {}};
    const count = () => { let draws = 0, layers = 0; scene.traverse(o => { if (o.isFxMesh) layers++; else if (o.isMesh) draws++; for (const a of o.isMesh && !o.isFxMesh ? Object.values(o.geometry.attributes) : []) assert.ok(a.array.every(Number.isFinite), 'finite'); }); return [draws, layers]; };
    const tick = dt => { updateAtomicBlasts(dt); updateKaijuPowers(dt); for (let i = world.effects.length - 1; i >= 0; i--) { world.effects[i].tick(dt); if (world.effects[i].dead) world.effects.splice(i, 1); } };
    assert.equal(spawnPowerAccent(world, 'gorrak', 'charge', new THREE.Vector3(), 19, new THREE.Vector3(0, 0, -1)), true);
    let [draws, layers] = count(); assert.ok(draws <= 10 && layers <= 14, `sweep: ${draws} draws, ${layers} card layers`);
    for (let i = 0; i < 100; i++) tick(1 / 30);
    // (straight down his own z: the way setFromUnitVectors turned over)
    fireAtomicBreath(scene, new THREE.Vector3(0, 23, 0), new THREE.Vector3(0, -.2, -1).normalize(), 110, 0x66ff66, null, {world});
    for (let i = 0; i < 15; i++) tick(1 / 30);
    [draws, layers] = count(); assert.ok(draws <= 10 && layers <= 14, `breath: ${draws} draws, ${layers} card layers`);
    for (let i = 0; i < 240; i++) tick(1 / 30);
    assert.equal(spawnPowerAftermath(world, 'gorrak', new THREE.Vector3(), 97), true);
    [draws, layers] = count(); assert.ok(draws <= 10 && layers <= 14, `ultimate: ${draws} draws, ${layers} card layers`);
    for (let i = 0; i < 300; i++) tick(1 / 30);
    resetAtomicBlasts(); resetKaijuPowers();
    assert.equal(scene.children.filter(o => !o.isLight).length, 0, 'all of it is gone');
  }
});

test('a card that lies along something is turned for the lens there is when it is drawn', async () => {
  const { laid, layOut, LAY, fxEye } = await import('../src/fxBatch.js');
  const m = new THREE.Matrix4().makeRotationY(0.7).elements, tape = new Float32Array(1), at = [3, 10, -4], was = fxEye.clone();
  const seen = (dir, how, eye) => { tape[0] = laid(...dir, how); assert.ok(tape[0] < -1000 && tape[0] === laid(...dir, how), 'kept to the last digit as a 32-bit number'); fxEye.set(...eye); return { ...layOut(tape[0], m, ...at) }; };
  // what the lens sees: the direction itself, put through a camera that looks at the card
  const through = (dir, eye) => {
    const cam = new THREE.PerspectiveCamera(); cam.position.set(...eye); cam.lookAt(...at); cam.updateMatrixWorld(true);
    const d = new THREE.Vector3(...dir).normalize().transformDirection(new THREE.Matrix4().fromArray(m)).transformDirection(cam.matrixWorldInverse); return { r: Math.atan2(-d.x, d.y), k: Math.hypot(d.x, d.y) };
  };
  for (const eye of [[60, 24, 10], [-50, 8, 40], [5, 30, -80], [3, 60, 30]]) for (const dir of [[0, 1, 0], [0, 0, 1], [0.6, 0.2, -0.7], [-0.4, -0.9, 0.3], [1, 0, 0]]) for (const how of Object.values(LAY)) {
    const s = seen(dir, how, eye), t = through(dir, eye), off = s.r - (how === LAY.ACROSS ? Math.PI / 2 : 0) - t.r;
    if (t.k > 0.15) assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.02, `turned ${off} off for ${dir} from ${eye}`);
    assert.ok(s.w > 0 && s.w <= 1 && s.h > 0 && s.h <= 1 && s.o >= 0 && s.o <= 1);
  }
  // one that flies straight at the lens is not a dab in the picture
  fxEye.set(3, 10, 60); assert.equal(layOut(laid(...new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.7).toArray()), m, ...at).o, 0);
  fxEye.copy(was);
});

test('VS rival telegraphs a beam and only applies damage on release', async () => {
  const {KaijuDuelRival, duelHealth} = await import('../src/kaijuDuel.js');
  const {MONSTERS} = await import('../src/monsters.js');
  const root = new THREE.Group(), head = new THREE.Object3D();
  head.position.y = 12;
  root.add(head);
  const warnings = [], hits = [];
  let beams = 0, results = 0;
  const config = MONSTERS.mecha;
  const rival = new KaijuDuelRival({
    root, head, actions: {}, mixer: {update() {}}, play() {}, playOnce() { return true; },
  }, config, new THREE.Vector3(), {
    hurtPlayer: amount => hits.push(amount),
    onWarning: label => warnings.push(label),
    onDefeat: () => results++,
  });


  const player = new THREE.Vector3(0, 0, 60);
  const world = {buildings: [], spawnBeam() { beams++; }};
  rival.windup(world, 'beam', player.clone().setY(12));
  rival.update(.6, world, player);
  assert.equal(beams, 0);
  assert.deepEqual(hits, []);
  assert.match(warnings[0], /PLASMA CANNON/);
  rival.update(.56, world, player);
  assert.equal(beams, 1);
  assert.deepEqual(hits, [config.beam.damage * .45]);
  assert.equal(warnings.at(-1), '');
  rival.damage(duelHealth(config));
  rival.damage(500);
  rival.update(5, world, player);
  assert.equal(results, 1);
  assert.equal(rival.hp, 0);
  assert.equal(beams, 1);
});

test('VS spawns use opposite Grant Park lawns and separated Tokyo openings', async () => {
  const {findDuelSpawns} = await import('../src/kaijuDuel.js');
  const world = {
    level: 'chicago',
    bounds: {minX: -330, maxX: 330, minZ: -330, maxZ: 330},
    isWater: x => x > 60,
    buildings: [{x: -31, z: -169, w: 6, d: 6, h: 7}],
  };
  const chicago = findDuelSpawns(world);
  assert.ok(chicago.player.z < -146 && chicago.rival.z > 150);
  assert.ok(chicago.player.distanceTo(chicago.rival) > 300);
  assert.ok(chicago.player.distanceTo(new THREE.Vector3(-31, 0, -169)) >= 9);
  assert.ok(!world.isWater(chicago.player.x, chicago.player.z));
  assert.ok(!world.isWater(chicago.rival.x, chicago.rival.z));
  const tokyo = findDuelSpawns({...world, level: 'tokyo', isWater: () => false});
  assert.ok(tokyo.player.distanceTo(tokyo.rival) > 250);
});

test('VS rival demolishes near and ranged blockers before attacking the player', async () => {
  const {KaijuDuelRival} = await import('../src/kaijuDuel.js');
  const {MONSTERS} = await import('../src/monsters.js');
  for (const [x, z, h, attack] of [[9, 17, 7, 'punch'], [0, 57, 25, 'beam']]) {
    const root = new THREE.Group(), head = new THREE.Object3D();
    head.position.y = 12;
    root.add(head);
    let playerHits = 0, structureHits = 0;
    const rival = new KaijuDuelRival({
      root, head, actions: {}, mixer: {update() {}}, play() {}, playOnce() { return true; },
    }, MONSTERS.mecha, new THREE.Vector3(), {
      hurtPlayer() { playerHits++; }, onWarning() {}, onDefeat() {},
    });
    const grid = new BuildingGrid(20);
    const building = {x, z, h, w: 8, d: 10, maxHp: 100, damage() {
      structureHits++;
      this.destroyed = true;
      grid.remove(this);
    }};
    grid.add(building);
    const world = {buildings: [building], buildingGrid: grid, spawnBeam() {}};
    const player = new THREE.Vector3(0, 0, 100);
    rival.timer = 0;
    rival.update(1 / 60, world, player);
    assert.equal(rival.kind, attack);
    assert.equal(rival.attackBuilding, building);
    assert.equal(structureHits, 0);
    rival.update(1.2, world, player);
    assert.equal(structureHits, 1);
    assert.equal(playerHits, 0);
    assert.ok(building.destroyed);
    rival.update(3, world, player);
    rival.beamCooldown = 0;
    rival.update(1 / 60, world, player);
    assert.equal(rival.kind, 'beam');
    assert.equal(rival.attackBuilding, null);
    rival.update(1.2, world, player);
    assert.equal(playerHits, 1);
  }
});

async function wrestlingFixture(buildings = []) {
  const {KaijuWrestling} = await import('../src/kaijuWrestling.js');
  const {MONSTERS} = await import('../src/monsters.js');
  const actor = config => ({
    root: new THREE.Group(), config,
    glb: { resetAnim() {}, mixer: {update() {}}, playOnce() {}, play() {},
      melee: {punch: {name:'punch', duration:1, contact:.4}} },
  });
  const player = actor(MONSTERS.gorrak), rival = actor(MONSTERS.mecha);
  rival.root.position.z = 19;
  rival.root.rotation.y = Math.PI;
  rival.onWarning = () => {};
  const result = { rivalHits: [], playerHits: [], effects: [] };
  rival.damage = amount => result.rivalHits.push(amount);
  const world = {buildings, bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100}};
  const wrestling = new KaijuWrestling(world, player, rival, {
    hurtPlayer: amount => result.playerHits.push(amount),
    feedback: kind => result.effects.push(kind), prompt() {},
  });
  const step = seconds => { for (let i = 0; i < Math.ceil(seconds * 60); i++) wrestling.step(1/60); };
  return {player, rival, result, wrestling, step};
}

test('VS slam lifts the rival and collapses the first building at contact once', async () => {
  const building = z => ({x:0,z,w:16,d:8,h:35,hp:500,hits:0,
    damage(amount) {this.hits++;this.hp-=amount;this.destroyed=this.hp<=0;}});
  const first = building(43), second = building(63);
  const {wrestling:w,rival,result,step} = await wrestlingFixture([first,second]);
  w.punch(0);step(.25);assert.equal(result.rivalHits.length,0);assert.ok(w.planted(w.player)&&!w.planted(w.rival),'a punch is thrown from where it stands');
  step(1);assert.equal(result.rivalHits.length,1);
  w.grabInput(0);step(.3);
  assert.equal(w.action.phase,'hold');
  assert.ok(w.locked(w.player)&&w.locked(w.rival)&&!w.planted(w.player)&&!w.planted(w.rival));
  w.grabInput(0);step(.2);
  assert.ok(rival.root.position.y>0);assert.equal(first.hits,0);
  step(1.1);assert.equal(first.hits,1);assert.ok(first.destroyed);assert.equal(second.hits,0);
  assert.deepEqual(result.effects,['punch','slam']);
  assert.equal(result.rivalHits.length,2);
  step(1);assert.equal(w.action,null);assert.equal(first.hits,1);
});

test('VS grapples can be broken and cover prevents grabbing through a wall', async () => {
  const {wrestling:w,result,step} = await wrestlingFixture();
  w.grab(w.rival,w.player);step(.52);
  assert.equal(w.action.phase,'hold');
  w.grabInput(0);step(.7);
  assert.equal(w.action,null);assert.deepEqual(result.playerHits,[]);
  const blocked = await wrestlingFixture([{x:0,z:9,w:11,d:4,h:20}]);
  blocked.wrestling.grabInput(0);
  assert.equal(blocked.wrestling.action.phase,'recover');
  assert.equal(blocked.wrestling.locked(blocked.wrestling.rival),false);assert.ok(blocked.wrestling.planted(blocked.wrestling.player));
});

test('VS dropkick hits once and a miss commits the attacker to recovery', async () => {
  const hit = await wrestlingFixture();
  hit.rival.root.position.z=31;hit.wrestling.kick(0);hit.step(.25);
  assert.equal(hit.result.rivalHits.length,0);
  hit.step(1);assert.equal(hit.result.rivalHits.length,1);
  const miss = await wrestlingFixture();
  miss.rival.root.position.x=40;miss.wrestling.kick(0);miss.step(1);
  assert.equal(miss.wrestling.action.phase,'recover');
  assert.ok(miss.wrestling.locked(miss.wrestling.player)&&!miss.wrestling.planted(miss.wrestling.player));
  assert.equal(miss.result.rivalHits.length,0);
});

// ---- Washington DC (src/levels/dc.js) ----
const fs = await import('node:fs');
const DC_LAYOUT = (() => {
  // The file dc.js loads (the cartographer's, or the placeholder until it lands)
  const src = fs.readFileSync(new URL('../src/levels/dc.js', import.meta.url), 'utf8');
  const url = src.match(/const LAYOUT_URL = '\.\/(assets\/levels\/[\w.]+\.json)'/)[1];
  return JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'));
})();
const inPoly = (x, z, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const dcWet = (x, z) => (DC_LAYOUT.water || []).some((w) => inPoly(x, z, w.polygon) && !(w.holes || []).some((h) => inPoly(x, z, h)));

test('DC layout: kaiju, duel pair, ring site and enemy spawns are dry and inside the play area', () => {
  const B = DC_LAYOUT.bounds, inB = (p, m = 0) => p.x >= B.minX - m && p.x <= B.maxX + m && p.z >= B.minZ - m && p.z <= B.maxZ + m;
  assert.equal(DC_LAYOUT.meta.scale, 0.2);
  const sp = DC_LAYOUT.spawn.player;
  // the kaiju wades in from open water (the Tidal Basin) or starts on dry land
  assert.ok(inB(sp), 'kaiju spawn inside the bounds');
  if (dcWet(sp.x, sp.z)) for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) assert.ok(dcWet(sp.x + dx, sp.z + dz), 'kaiju spawn in open water');
  const { a, b } = DC_LAYOUT.duel;
  assert.ok(inB(a) && inB(b) && !dcWet(a.x, a.z) && !dcWet(b.x, b.z), 'duel pair dry and inside');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 245, 'duel pair far enough apart');
  const R = DC_LAYOUT.ring;
  assert.ok(inB(R) && !dcWet(R.x, R.z), 'ring site dry and inside');
  // The mat (45.5u half) is clear of water and of every landmark's centre
  for (const [dx, dz] of [[-45, -45], [45, -45], [45, 45], [-45, 45], [0, 0]]) assert.ok(!dcWet(R.x + dx, R.z + dz), 'ring mat on dry ground');
  for (const lm of DC_LAYOUT.landmarks) assert.ok(Math.abs(lm.x - R.x) > 46 || Math.abs(lm.z - R.z) > 46, `landmark ${lm.id} under the ring`);
  for (const e of DC_LAYOUT.spawn.enemies || []) assert.ok(inB(e, 40), `enemy spawn ${e.x},${e.z} near the bounds`);
});

test('VS spawns on DC use the layout pair', async () => {
  const { findDuelSpawns } = await import('../src/kaijuDuel.js');
  const { a, b } = DC_LAYOUT.duel;
  const world = { level: 'dc', bounds: DC_LAYOUT.bounds, isWater: dcWet, buildings: [], duelSpawns: { a, b } };
  const s = findDuelSpawns(world);
  assert.ok(s.player.distanceTo(new THREE.Vector3(a.x, 0, a.z)) < 21 && s.rival.distanceTo(new THREE.Vector3(b.x, 0, b.z)) < 21);
  assert.ok(!dcWet(s.player.x, s.player.z) && !dcWet(s.rival.x, s.rival.z));
});

test('Title Match off Chicago: booth rows naming Chicago are skipped, on-screen place names swapped', async () => {
  const { placeText, chicagoLine, offChicago, venueHome } = await import('../src/wrestling/venue.js');
  const { VO_LINES } = await import('../src/wrestling/commentaryLines.js');
  const dc = { world: { level: 'dc' } }, chi = { world: { level: 'chicago' } };
  assert.ok(offChicago(dc) && !offChicago(chi));
  const gated = VO_LINES.filter(chicagoLine);
  assert.ok(gated.length > 150 && gated.length < VO_LINES.length / 4, `${gated.length} gated rows`);
  // every topic the booth needs still has a line on DC (the bell, the intro, the result, the falls)
  for (const t of ['intro', 'bell', 'match.over', 'fall.end', 'entrance', 'water']) assert.ok(VO_LINES.some((r) => r[0] === t && !chicagoLine(r)), `topic ${t} left empty on DC`);
  assert.equal(placeText(dc, 'Gorrak · CHICAGO HEAVYWEIGHT CHAMPION'), 'Gorrak · NATIONAL MALL HEAVYWEIGHT CHAMPION');
  assert.equal(placeText(dc, 'INTO LAKE MICHIGAN!'), 'INTO THE POTOMAC!');
  assert.equal(placeText(chi, 'INTO LAKE MICHIGAN!'), 'INTO LAKE MICHIGAN!');
  assert.match(venueHome(dc, 'player', 'x'), /POTOMAC/);
  assert.equal(venueHome(chi, 'player', 'FROM THE DEPTHS OF LAKE MICHIGAN'), 'FROM THE DEPTHS OF LAKE MICHIGAN');
});

// ---- New York City (src/levels/nyc.js) ----
const NYC_LAYOUT = (() => {
  // The file nyc.js loads (the cartographer's, or the placeholder until it lands)
  const src = fs.readFileSync(new URL('../src/levels/nyc.js', import.meta.url), 'utf8');
  const url = src.match(/const LAYOUT_URL = '\.\/(assets\/levels\/[\w.]+\.json)'/)[1];
  return JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'));
})();
const nycWet = (x, z) => (NYC_LAYOUT.water || []).some((w) => inPoly(x, z, w.polygon) && !(w.holes || []).some((h) => inPoly(x, z, h)));

test('NYC layout: kaiju, duel pair, ring site and enemy spawns are dry and inside the play area', () => {
  const B = NYC_LAYOUT.bounds, inB = (p, m = 0) => p.x >= B.minX - m && p.x <= B.maxX + m && p.z >= B.minZ - m && p.z <= B.maxZ + m;
  assert.equal(NYC_LAYOUT.meta.scale, 0.2);
  const sp = NYC_LAYOUT.spawn.player;
  assert.ok(inB(sp), 'kaiju spawn inside the bounds');
  if (nycWet(sp.x, sp.z)) for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) assert.ok(nycWet(sp.x + dx, sp.z + dz), 'kaiju spawn in open water');
  const { a, b } = NYC_LAYOUT.duel;
  assert.ok(inB(a) && inB(b) && !nycWet(a.x, a.z) && !nycWet(b.x, b.z), 'duel pair dry and inside');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 245, 'duel pair far enough apart');
  const R = NYC_LAYOUT.ring;
  assert.ok(inB(R) && !nycWet(R.x, R.z), 'ring site dry and inside');
  for (const [dx, dz] of [[-45, -45], [45, -45], [45, 45], [-45, 45], [0, 0]]) assert.ok(!nycWet(R.x + dx, R.z + dz), 'ring mat on dry ground');
  for (const lm of NYC_LAYOUT.landmarks) assert.ok(Math.abs(lm.x - R.x) > 46 || Math.abs(lm.z - R.z) > 46, `landmark ${lm.id} under the ring`);
  for (const e of NYC_LAYOUT.spawn.enemies || []) assert.ok(inB(e, 40), `enemy spawn ${e.x},${e.z} near the bounds`);
});

test('A turned lot (the Manhattan grid) holds a body out in its own frame and leaves the street beside it open', () => {
  const r = 29 * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  // a 16 x 44 block turned 29 deg: its axis box is ~35 x 46
  const b = { x: 0, z: 0, w: 16 * c + 44 * s, d: 16 * s + 44 * c, h: 30, hp: 1e9, destroyed: false, obb: { hw: 8, hd: 22, c, s }, damage() {} };
  const hit = new THREE.Vector3();
  // inside the axis box, but 3u off the lot's long face (local +X): untouched by a 2u body
  const lx = 11, lz = 0, p = new THREE.Vector3(lx * c, 0, -lx * s);
  assert.ok(Math.abs(p.x) < b.w / 2 && Math.abs(p.z) < b.d / 2, 'the point is inside the axis box');
  resolveStructureContact(p, 2, b, 1 / 60, {}, hit);
  assert.ok(Math.abs(p.x - lx * c) < 1e-9 && Math.abs(p.z + lx * s) < 1e-9, 'the street beside the lot stays open');
  // 1u off the face: pushed out along the face's normal to the body radius
  const q = new THREE.Vector3(9 * c, 0, -9 * s);
  resolveStructureContact(q, 2, b, 1 / 60, {}, hit);
  assert.ok(Math.abs(Math.hypot(q.x, q.z) - 10) < 1e-6, 'pushed out to the radius along the lot normal');
  // camera rays: a ray down the street misses, one into the face hits it at the face
  const grid = new BuildingGrid(60); grid.add(b);
  const qy = new StructureRayQuery();
  const along = new THREE.Ray(new THREE.Vector3(11 * c - 40 * s, 5, -11 * s - 40 * c), new THREE.Vector3(s, 0, c));
  assert.equal(qy.nearest({ buildingGrid: grid, buildings: [b] }, along, 80), null, 'a ray down the street misses');
  const into = new THREE.Ray(new THREE.Vector3(30 * c, 5, -30 * s), new THREE.Vector3(-c, 0, s));
  const h = qy.nearest({ buildingGrid: grid, buildings: [b] }, into, 80);
  assert.ok(h && Math.abs(h.distance - 22) < 1e-6, 'a ray into the face hits it');
});

test('VS spawns on NYC use the layout pair', async () => {
  const { findDuelSpawns } = await import('../src/kaijuDuel.js');
  const { a, b } = NYC_LAYOUT.duel;
  const world = { level: 'nyc', bounds: NYC_LAYOUT.bounds, isWater: nycWet, buildings: [], duelSpawns: { a, b } };
  const s = findDuelSpawns(world);
  assert.ok(s.player.distanceTo(new THREE.Vector3(a.x, 0, a.z)) < 21 && s.rival.distanceTo(new THREE.Vector3(b.x, 0, b.z)) < 21);
});

test('Title Match on NYC: New York place names on screen, the booth gate as off Chicago', async () => {
  const { placeText, offChicago, venueHome } = await import('../src/wrestling/venue.js');
  const ny = { world: { level: 'nyc' } };
  assert.ok(offChicago(ny));
  assert.equal(placeText(ny, 'Gorrak · CHICAGO HEAVYWEIGHT CHAMPION'), 'Gorrak · NEW YORK HEAVYWEIGHT CHAMPION');
  assert.equal(placeText(ny, 'Into Lake Michigan! That wave will reach Indiana!'), 'Into the Pond! That wave will reach New Jersey!');
  assert.match(venueHome(ny, 'player', 'x'), /HUDSON/);
});

// ---- Seattle (src/levels/seattle.js) ----
const SEATTLE_LAYOUT = (() => {
  // The file seattle.js loads (the cartographer's, or the placeholder until it lands)
  const src = fs.readFileSync(new URL('../src/levels/seattle.js', import.meta.url), 'utf8');
  const url = src.match(/const LAYOUT_URL = '\.\/(assets\/levels\/[\w.]+\.json)'/)[1];
  return JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'));
})();
const seaWet = (x, z) => (SEATTLE_LAYOUT.water || []).some((w) => inPoly(x, z, w.polygon) && !(w.holes || []).some((h) => inPoly(x, z, h)));

test('Seattle layout: kaiju, duel pair, ring site and enemy spawns are dry and inside the play area', () => {
  const B = SEATTLE_LAYOUT.bounds, inB = (p, m = 0) => p.x >= B.minX - m && p.x <= B.maxX + m && p.z >= B.minZ - m && p.z <= B.maxZ + m;
  assert.equal(SEATTLE_LAYOUT.meta.scale, 0.2);
  const sp = SEATTLE_LAYOUT.spawn.player;
  assert.ok(inB(sp), 'kaiju spawn inside the bounds');
  if (seaWet(sp.x, sp.z)) for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) assert.ok(seaWet(sp.x + dx, sp.z + dz), 'kaiju spawn in open water');
  const { a, b } = SEATTLE_LAYOUT.duel;
  assert.ok(inB(a) && inB(b) && !seaWet(a.x, a.z) && !seaWet(b.x, b.z), 'duel pair dry and inside');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 245, 'duel pair far enough apart');
  const R = SEATTLE_LAYOUT.ring;
  assert.ok(inB(R) && !seaWet(R.x, R.z), 'ring site dry and inside');
  for (const [dx, dz] of [[-45, -45], [45, -45], [45, 45], [-45, 45], [0, 0]]) assert.ok(!seaWet(R.x + dx, R.z + dz), 'ring mat on dry ground');
  for (const lm of SEATTLE_LAYOUT.landmarks) assert.ok(Math.abs(lm.x - R.x) > 46 || Math.abs(lm.z - R.z) > 46, `landmark ${lm.id} under the ring`);
  for (const e of SEATTLE_LAYOUT.spawn.enemies || []) assert.ok(inB(e, 40), `enemy spawn ${e.x},${e.z} near the bounds`);
  // the Space Needle is on the map and stands (liftable / tearable like any tower)
  assert.ok(SEATTLE_LAYOUT.landmarks.some((l) => l.id === 'space_needle'), 'the Space Needle is a landmark');
});

test('VS spawns on Seattle use the layout pair', async () => {
  const { findDuelSpawns } = await import('../src/kaijuDuel.js');
  const { a, b } = SEATTLE_LAYOUT.duel;
  const world = { level: 'seattle', bounds: SEATTLE_LAYOUT.bounds, isWater: seaWet, buildings: [], duelSpawns: { a, b } };
  const s = findDuelSpawns(world);
  assert.ok(s.player.distanceTo(new THREE.Vector3(a.x, 0, a.z)) < 21 && s.rival.distanceTo(new THREE.Vector3(b.x, 0, b.z)) < 21);
});

test('Title Match on Seattle: Seattle place names on screen, no booth line naming Chicago, DC or New York places', async () => {
  const { placeText, offChicago, venueHome, chicagoLine } = await import('../src/wrestling/venue.js');
  const sea = { world: { level: 'seattle' } };
  assert.ok(offChicago(sea));
  assert.equal(placeText(sea, 'Gorrak · CHICAGO HEAVYWEIGHT CHAMPION'), 'Gorrak · SEATTLE HEAVYWEIGHT CHAMPION');
  assert.equal(placeText(sea, 'Into Lake Michigan! That wave will reach Indiana!'), 'Into Elliott Bay! That wave will reach Bainbridge Island!');
  assert.match(venueHome(sea, 'player', 'x'), /ELLIOTT BAY/);
  // the gate covers DC and New York place names too
  for (const t of ['Into the Potomac!', 'Right through Times Square!', 'Off the Empire State!']) assert.ok(chicagoLine(['x', {}, [['M', t, 'id', 1]]]), t);
  assert.ok(!chicagoLine(['x', {}, [['M', 'What a slam!', 'id', 1]]]));
});

// ---- San Francisco (src/levels/sf.js) ----
const SF_LAYOUT = (() => {
  const src = fs.readFileSync(new URL('../src/levels/sf.js', import.meta.url), 'utf8');
  const url = src.match(/const LAYOUT_URL = '\.\/(assets\/levels\/[\w.]+\.json)'/)[1];
  return JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'));
})();
const sfWet = (x, z) => (SF_LAYOUT.water || []).some((w) => inPoly(x, z, w.polygon) && !(w.holes || []).some((h) => inPoly(x, z, h)));

test('San Francisco layout: kaiju, duel pair, ring site and enemy spawns are placed on the right ground inside the play area', () => {
  const B = SF_LAYOUT.bounds, inB = (p, m = 0) => p.x >= B.minX - m && p.x <= B.maxX + m && p.z >= B.minZ - m && p.z <= B.maxZ + m;
  assert.equal(SF_LAYOUT.meta.scale, 0.2);
  const sp = SF_LAYOUT.spawn.player;
  assert.ok(inB(sp), 'kaiju spawn inside the bounds');
  assert.ok(sfWet(sp.x, sp.z), 'the kaiju rises from the Bay');
  for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) assert.ok(sfWet(sp.x + dx, sp.z + dz), 'kaiju spawn in open water');
  const { a, b } = SF_LAYOUT.duel;
  assert.ok(inB(a) && inB(b) && !sfWet(a.x, a.z) && !sfWet(b.x, b.z), 'duel pair dry and inside');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 245, 'duel pair far enough apart');
  const R = SF_LAYOUT.ring;
  assert.ok(inB(R) && !sfWet(R.x, R.z), 'ring site dry and inside');
  for (const [dx, dz] of [[-45, -45], [45, -45], [45, 45], [-45, 45], [0, 0]]) assert.ok(!sfWet(R.x + dx, R.z + dz), 'ring mat on dry ground');
  for (const lm of SF_LAYOUT.landmarks) assert.ok(Math.abs(lm.x - R.x) > 46 || Math.abs(lm.z - R.z) > 46, `landmark ${lm.id} under the ring`);
  for (const e of SF_LAYOUT.spawn.enemies || []) assert.ok(inB(e, 40), `enemy spawn ${e.x},${e.z} near the bounds`);
  const sd = SF_LAYOUT.soldier;
  assert.ok(inB(sd) && !sfWet(sd.x, sd.z), 'the Lone Soldier starts on dry ground inside the bounds');
  // the signature landmarks are on the map and stand (liftable / tearable like any tower)
  for (const id of ['transamerica_pyramid', 'salesforce_tower', 'ferry_building', 'coit_tower', 'sf_city_hall', 'oracle_park', 'pier_39']) {
    assert.ok(SF_LAYOUT.landmarks.some((l) => l.id === id), `${id} is a landmark`);
  }
});

test('San Francisco assets: every manifest model marked ready is on disk with its LOD1 twin, and every layout landmark has a model or a procedural builder', async () => {
  const M = await import('../src/levels/sfManifest.js');
  const dir = new URL('../assets/buildings/sf/', import.meta.url);
  const need = (file, lod1 = true) => {
    assert.ok(fs.existsSync(new URL(file, dir)), `${file} is missing`);
    if (lod1) assert.ok(fs.existsSync(new URL(file.replace(/\.glb$/, '_lod1.glb'), dir)), `${file} has no LOD1 twin`);
  };
  for (const g of [...M.SF_LANDMARK_GLBS, ...M.SF_GENERIC_GLBS, ...M.SF_PROP_GLBS, ...Object.values(M.SF_KIT_GLBS)]) if (g.ready) need(g.file, g.lod1 !== false);
  for (const v of M.SF_VEHICLE_GLBS) if (v.ready) need(v.url.replace(M.SF_BASE, ''), v.lod1 !== false);
  for (const u of M.SF_DEBRIS_GLBS) need(u.replace(M.SF_BASE, ''), false);
  const ids = new Set(M.SF_LANDMARK_GLBS.filter((g) => g.ready).flatMap((g) => g.ids || [g.id]));
  const built = SF_LAYOUT.landmarks.filter((l) => l.kind !== 'district' && l.kind !== 'line');
  const modelled = built.filter((l) => ids.has(l.id));
  assert.ok(modelled.length >= built.length * 0.9, `only ${modelled.length} of ${built.length} landmarks have a model: ${built.filter((l) => !ids.has(l.id)).map((l) => l.id).join(', ')}`);
  // a manifest id that is not on the map is a typo
  const onMap = new Set(SF_LAYOUT.landmarks.map((l) => l.id));
  for (const g of M.SF_LANDMARK_GLBS) for (const id of g.ids || [g.id]) assert.ok(onMap.has(id), `manifest landmark ${id} is not in the layout`);
});

test('VS spawns on San Francisco use the layout pair', async () => {
  const { findDuelSpawns } = await import('../src/kaijuDuel.js');
  const { a, b } = SF_LAYOUT.duel;
  const world = { level: 'sf', bounds: SF_LAYOUT.bounds, isWater: sfWet, buildings: [], duelSpawns: { a, b } };
  const s = findDuelSpawns(world);
  assert.ok(s.player.distanceTo(new THREE.Vector3(a.x, 0, a.z)) < 21 && s.rival.distanceTo(new THREE.Vector3(b.x, 0, b.z)) < 21);
});

test('Title Match on San Francisco: San Francisco place names on screen, no booth line naming another city', async () => {
  const { placeText, offChicago, venueHome, chicagoLine } = await import('../src/wrestling/venue.js');
  const sf = { world: { level: 'sf' } };
  assert.ok(offChicago(sf));
  assert.equal(placeText(sf, 'Gorrak · CHICAGO HEAVYWEIGHT CHAMPION'), 'Gorrak · SAN FRANCISCO HEAVYWEIGHT CHAMPION');
  assert.equal(placeText(sf, 'Into Lake Michigan! That wave will reach Indiana!'), 'Into the Bay! That wave will reach Oakland!');
  assert.equal(placeText(sf, 'Welcome to Grant Park'), 'Welcome to South of Market');
  assert.match(venueHome(sf, 'player', 'x'), /THE BAY/);
  assert.ok(chicagoLine(['x', {}, [['M', 'Clear to Navy Pier!', 'id', 1]]]));
});

// ---- Tokyo (src/levels/tokyo.js) ----
const TOKYO_LAYOUT = (() => {
  const src = fs.readFileSync(new URL('../src/levels/tokyo.js', import.meta.url), 'utf8');
  const url = src.match(/const LAYOUT_URL = '\.\/(assets\/levels\/[\w.]+\.json)'/)[1];
  return JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'));
})();
const tokyoWet = (x, z) => (TOKYO_LAYOUT.water || []).some((w) => inPoly(x, z, w.polygon) && !(w.holes || []).some((h) => inPoly(x, z, h)));

test('Tokyo layout: kaiju, duel pair, ring site and enemy spawns are placed on the right ground inside the play area', () => {
  const B = TOKYO_LAYOUT.bounds, inB = (p, m = 0) => p.x >= B.minX - m && p.x <= B.maxX + m && p.z >= B.minZ - m && p.z <= B.maxZ + m;
  assert.equal(TOKYO_LAYOUT.meta.scale, 0.2);
  const sp = TOKYO_LAYOUT.spawn.player;
  assert.ok(inB(sp), 'kaiju spawn inside the bounds');
  assert.ok(tokyoWet(sp.x, sp.z), 'the kaiju rises from the Bay');
  for (const [dx, dz] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) assert.ok(tokyoWet(sp.x + dx, sp.z + dz), 'kaiju spawn in open water');
  const { a, b } = TOKYO_LAYOUT.duel;
  assert.ok(inB(a) && inB(b) && !tokyoWet(a.x, a.z) && !tokyoWet(b.x, b.z), 'duel pair dry and inside');
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 245, 'duel pair far enough apart');
  const R = TOKYO_LAYOUT.ring;
  assert.ok(inB(R) && !tokyoWet(R.x, R.z), 'ring site dry and inside');
  for (const [dx, dz] of [[-45, -45], [45, -45], [45, 45], [-45, 45], [0, 0]]) assert.ok(!tokyoWet(R.x + dx, R.z + dz), 'ring mat on dry ground');
  for (const lm of TOKYO_LAYOUT.landmarks) assert.ok(Math.abs(lm.x - R.x) > 46 || Math.abs(lm.z - R.z) > 46, `landmark ${lm.id} under the ring`);
  for (const e of TOKYO_LAYOUT.spawn.enemies || []) assert.ok(inB(e, 40), `enemy spawn ${e.x},${e.z} near the bounds`);
  const sd = TOKYO_LAYOUT.soldier;
  assert.ok(inB(sd) && !tokyoWet(sd.x, sd.z), 'the Lone Soldier starts on dry ground inside the bounds');
  // the signature landmarks are on the map and stand (liftable / tearable like any tower)
  for (const id of ['tokyo_tower', 'tokyo_skytree', 'tokyo_station', 'national_diet_building', 'rainbow_bridge', 'zojoji', 'kabukiza']) {
    assert.ok(TOKYO_LAYOUT.landmarks.some((l) => l.id === id), `${id} is a landmark`);
  }
});

test('Tokyo assets: every manifest model marked ready is on disk with its LOD1 twin, and every layout landmark has a model or a procedural builder', async () => {
  const M = await import('../src/levels/tokyoManifest.js');
  const dir = new URL('../assets/buildings/tokyo/', import.meta.url);
  const need = (file, lod1 = true) => {
    assert.ok(fs.existsSync(new URL(file, dir)), `${file} is missing`);
    if (lod1) assert.ok(fs.existsSync(new URL(file.replace(/\.glb$/, '_lod1.glb'), dir)), `${file} has no LOD1 twin`);
  };
  for (const g of [...M.TOKYO_LANDMARK_GLBS, ...M.TOKYO_GENERIC_GLBS, ...M.TOKYO_PROP_GLBS, ...Object.values(M.TOKYO_KIT_GLBS)]) if (g.ready) need(g.file, g.lod1 !== false);
  for (const v of M.TOKYO_VEHICLE_GLBS) if (v.ready) need(v.url.replace(M.TOKYO_BASE, ''), v.lod1 !== false);
  for (const u of M.TOKYO_DEBRIS_GLBS) need(u.replace(M.TOKYO_BASE, ''), false);
  const ids = new Set(M.TOKYO_LANDMARK_GLBS.filter((g) => g.ready).flatMap((g) => g.ids || [g.id]));
  const built = TOKYO_LAYOUT.landmarks.filter((l) => l.kind !== 'district' && l.kind !== 'line');
  const modelled = built.filter((l) => ids.has(l.id));
  assert.ok(modelled.length >= built.length * 0.9, `only ${modelled.length} of ${built.length} landmarks have a model: ${built.filter((l) => !ids.has(l.id)).map((l) => l.id).join(', ')}`);
  // a manifest id that is not on the map is a typo
  const onMap = new Set(TOKYO_LAYOUT.landmarks.map((l) => l.id));
  for (const g of M.TOKYO_LANDMARK_GLBS) for (const id of g.ids || [g.id]) assert.ok(onMap.has(id), `manifest landmark ${id} is not in the layout`);
});

test('VS spawns on Tokyo use the layout pair', async () => {
  const { findDuelSpawns } = await import('../src/kaijuDuel.js');
  const { a, b } = TOKYO_LAYOUT.duel;
  const world = { level: 'tokyo', bounds: TOKYO_LAYOUT.bounds, isWater: tokyoWet, buildings: [], duelSpawns: { a, b } };
  const s = findDuelSpawns(world);
  assert.ok(s.player.distanceTo(new THREE.Vector3(a.x, 0, a.z)) < 21 && s.rival.distanceTo(new THREE.Vector3(b.x, 0, b.z)) < 21);
});

test('Title Match on Tokyo: Tokyo place names on screen', async () => {
  const { placeText, offChicago, venueHome } = await import('../src/wrestling/venue.js');
  const tk = { world: { level: 'tokyo' } };
  assert.ok(offChicago(tk));
  assert.equal(placeText(tk, 'Gorrak · CHICAGO HEAVYWEIGHT CHAMPION'), 'Gorrak · TOKYO HEAVYWEIGHT CHAMPION');
  assert.equal(placeText(tk, 'Into Lake Michigan! That wave will reach Indiana!'), 'Into Tokyo Bay! That wave will reach Chiba!');
  assert.match(venueHome(tk, 'player', 'x'), /TOKYO BAY/);
});

test('the old procedural Tokyo is gone: no Tokyo builder in city.js, none of its models on disk', () => {
  const city = fs.readFileSync(new URL('../src/city.js', import.meta.url), 'utf8');
  assert.ok(!/function buildTokyo\b/.test(city), 'city.js still has the procedural Tokyo builder');
  for (const f of ['buildings/tokyo_tower.glb', 'buildings/skyscraper_large_1.glb', 'vehicles/kei_van.glb', 'props/koban.glb']) {
    assert.ok(!fs.existsSync(new URL('../assets/' + f, import.meta.url)), `${f} is still on disk`);
  }
});


// ---- Up-front loading: the booth's lines are all fetched behind the loading screen ----
test('every booth line a match can speak is in its preloaded voice set (matchVoiceIds), every pair and arena level', async () => {
  const { matchVoiceIds } = await import('../src/wrestling/commentary.js');
  const { VO_LINES } = await import('../src/wrestling/commentaryLines.js');
  const { chicagoLine } = await import('../src/wrestling/venue.js');
  const { alignOf, matchup } = await import('../src/wrestling/roster.js');
  const { MONSTERS } = await import('../src/monsters.js');
  const lmKey = (id) => (id || '').replace(/_(rear|twin|\d)$/, ''); // (commentary.js)
  const keys = Object.keys(MONSTERS);
  for (const level of ['tokyo', 'chicago', 'dc', 'nyc', 'seattle', 'sf']) {
    const layout = level === 'seattle' ? SEATTLE_LAYOUT : level === 'sf' ? SF_LAYOUT : level === 'tokyo' ? TOKYO_LAYOUT : JSON.parse(fs.readFileSync(new URL(`../assets/levels/${level}_layout.json`, import.meta.url), 'utf8'));
    const lmIds = layout.landmarks.map((l) => l.id), lms = new Set(lmIds.map(lmKey));
    for (const pk of keys) for (const rk of keys) {
      if (pk === rk) continue;
      const set = new Set(matchVoiceIds(pk, rk, level, lmIds).all);
      // every fact the booth can build (commentary.js facts(): a / v any of the two or none,
      // their alignments, the matchup and pair; m any move or signature; lm any standing landmark)
      const F = [];
      for (const a of ['', pk, rk]) for (const v of ['', pk, rk]) {
        if (a && a === v) continue;
        F.push({ a, v, aa: a ? alignOf(a) : '', va: v ? alignOf(v) : '', mu: matchup(pk, rk), pair: [pk, rk].sort().join('+') });
      }
      const fits = (c) => F.some((f) => Object.keys(c).every((k) => (k === 'm' ? true : k === 'lm' ? lms.has(c.lm) : c[k] === f[k])));
      for (const row of VO_LINES) {
        if (level !== 'chicago' && chicagoLine(row)) continue; // (the venue gate: never said off Chicago)
        if (!fits(row[1])) continue;
        for (const u of row[2]) if (u[3] > 0) assert.ok(set.has(u[2]), `${level} ${pk} v ${rk}: line ${u[2]} (${row[0]} ${JSON.stringify(row[1])}) can be spoken but is not preloaded`);
      }
    }
  }
});

test('mover batches release their buffers on replay and expire unused debris without freeing live source geometry', async () => {
  const {batchMovers,resetMoverBatches}=await import('../src/carBatch.js');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,100);
  camera.position.z=20;
  const material=new THREE.MeshBasicMaterial();let freed=0;
  resetMoverBatches();
  for(let replay=0;replay<20;replay++){
    const geometry=new THREE.BoxGeometry(),part=new THREE.Mesh(geometry,material),actor={root:new THREE.Group()};
    let sourceFreed=0;geometry.addEventListener('dispose',()=>sourceFreed++);
    actor.root.add(part);scene.add(actor.root);
    batchMovers([[[actor],a=>a.root]],scene,camera,false);
    const batches=scene.children.filter(o=>o.userData.carBatch);assert.equal(batches.length,1);
    batches[0].addEventListener('dispose',()=>freed++);
    resetMoverBatches();assert.equal(scene.children.filter(o=>o.userData.carBatch).length,0);
    assert.equal(sourceFreed,0,'a batch does not own a live actor’s geometry');
    batchMovers([[[actor],a=>a.root]],scene,camera,false);
    for(let frame=0;frame<60;frame++)batchMovers([],scene,camera);
    assert.equal(scene.children.filter(o=>o.userData.carBatch).length,0,'unused batches must expire');
    assert.equal(sourceFreed,0);
    actor.root.removeFromParent();geometry.dispose();
  }
  assert.equal(freed,20);assert.equal(scene.children.length,0);material.dispose();resetMoverBatches();
});

test('title match: every rival has the whole set of habits', () => {
  // (a comment once swallowed the end of a line, and three kaiju lost how they punish a miss)
  const want = Object.keys(PERSONAS.gorrak);
  for (const [k, p] of Object.entries(PERSONAS)) for (const w of want) assert.notEqual(p[w], undefined, `${k}: ${w}`);
});

test('a low house that has been hit before is crushed like any other; a tower cut down is not', () => {
  const st = (H) => ({ fade: -1, H, touch: () => ({ x: 2, z: 0, d2: 25 }) });
  const low = structure(5, { _st: st(5) }), p = new THREE.Vector3(7, 0, 0);
  resolveStructureContact(p, 8.1, low, 1 / 60, {}, new THREE.Vector3());
  assert.equal(low.destroyed, true); assert.equal(p.x, 7);
  const stump = structure(5, { _st: st(60) }), q = new THREE.Vector3(7, 0, 0);
  resolveStructureContact(q, 8.1, stump, 1 / 60, {}, new THREE.Vector3());
  assert.ok(!stump.destroyed); assert.ok(q.x > 9);
});
test('flying debris that is a single mesh is drawn on every frame, not the first alone', async () => {
  const { batchMovers, resetMoverBatches } = await import('../src/carBatch.js');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 500); cam.position.set(0, 0, 50);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial()); scene.add(box);
  const drawn = () => { batchMovers([[[{ root: box, dead: false }], (d) => d.root, 12]], scene, cam); let n = 0; for (const o of scene.children) if (o.isInstancedMesh && o.visible) n += o.count; return n; };
  for (let i = 0; i < 4; i++) assert.equal(drawn(), 1, 'frame ' + i);
  resetMoverBatches();
});

test('memorials that are never called out are real places in the cities, and the famous targets still are',async()=>{
  const fs=await import('node:fs');
  const {QUIET_PLACES,isQuietPlace}=await import('../src/quietPlaces.js');
  const places=new Map();
  for(const city of ['chicago','dc','nyc','sf','seattle','tokyo']){
    for(const l of JSON.parse(fs.readFileSync(new URL(`../assets/levels/${city}_layout.json`,import.meta.url))).landmarks)places.set(l.id,l.name);
    const heroes=new URL(`../src/levels/${city}_heroes.js`,import.meta.url);
    if(fs.existsSync(heroes))for(const m of fs.readFileSync(heroes,'utf8').matchAll(/"id": "([^"]+)", "name": "([^"]+)"/g))places.set(m[1],m[2]);
  }
  for(const b of (await import('../src/levels/dcBuildings.js')).BUILT)places.set(b.id,b.name||places.get(b.id)||''); // (Washington's, made in code)
  { // (and its monuments and squares)
    const read=(f)=>JSON.parse(fs.readFileSync(new URL(`../assets/levels/${f}.json`,import.meta.url)));
    for(const s of await (await import('./lib/dc_dry.mjs')).drySites({...read('dc_layout'),survey:read('dc_parks')})){const id=s[8]?.as||s[0];places.set(id,s[9]||places.get(id)||'');}
  }
  for(const id of QUIET_PLACES)assert.ok(places.has(id),`${id} is not a building in any city`);
  for(const [id,name] of places)if(/holocaust|world trade center|war memorial|veterans memorial|world war/i.test(name))assert.ok(QUIET_PLACES.has(id),`${name} would get a banner`);
  for(const id of ['lincoln_memorial','jefferson_memorial','washington_monument','willis_tower'])assert.equal(isQuietPlace({landmarkId:id}),false);
  assert.equal(isQuietPlace(null),false);
});

test('banners show clean place names: no map codes, garages, second names or schools',async()=>{
  const {placeTitle}=await import('../src/placeNames.js');
  for(const [raw,shown] of [['Willis Tower (233 S Wacker)','Willis Tower'],['UPS M43NY 1009',''],['1320',''],['Pier 39 Garage',''],['Building Q',''],['P.S. 267 - East Side Elementary School',''],['Perlmutter Cancer Center',''],
    ['One57','One57'],['Tower 49','Tower 49'],['1000M','1000M'],['Midtown21','Midtown21'],['520 5th Avenue','520 5th Avenue'],['Michigan Avenue (DuSable) Bridge','Michigan Avenue Bridge'],['Union Manor;Union Arms','Union Manor'],
    ['The Blackstone, Autograph Collection','The Blackstone'],['Library of Congress, James Madison Building','James Madison Building'],['Optimizely, Inc.',''],['53W53 (MoMA Tower)','MoMA Tower'],['30 Hudson Yards (Edge)','30 Hudson Yards'],['400 Virgnia Ave SW','400 Virginia Ave SW'],['News Corp. Building','News Corp. Building'],
    ['Saint James Church',''],['Temple Emanu-El',''],['Metropolitan Correctional Center',''],['Ronald McDonald House',''],['Central Union Mission',''],['555 Mission Street','555 Mission Street'],["St. Patrick's Cathedral","St. Patrick's Cathedral"],['',''],[null,'']])assert.equal(placeTitle(raw),shown,String(raw));
  assert.equal(placeTitle('歌舞伎座'),'');assert.equal(placeTitle('歌舞伎座',{foreign:true}),'歌舞伎座');
  // the curated landmarks (not the raw map's) all keep a name, but for the schools, hospitals and houses of worship among them
  const fs=await import('node:fs');
  for(const city of ['chicago','dc','nyc','sf','seattle','tokyo'])for(const l of JSON.parse(fs.readFileSync(new URL(`../assets/levels/${city}_layout.json`,import.meta.url))).landmarks)if(l.tier&&!/holocaust|synagogue|hospital|church|shrine|jewish|old st\. mary/i.test(l.name))assert.ok(placeTitle(l.name),`${city}: ${l.name} lost its name`);
});

test('a building stands more plain blows the taller it is, and working on one pays more each time',async()=>{
  const {blowsFor,createBashes}=await import('../src/buildingBash.js');
  let last=0;for(const h of [2.5,6,10,20,45,66,90]){const n=blowsFor(h);assert.ok(n>last,`${h} u: ${n}`);last=n;}
  assert.ok(blowsFor(6)>=2.9&&blowsFor(20)>=4.5&&blowsFor(200)===blowsFor(90)&&blowsFor(90)<=10);
  assert.ok(blowsFor(20,1500)>blowsFor(20)&&blowsFor(20,1e6)<=blowsFor(20)*1.25+1e-9);
  const bashes=createBashes(),b={maxHp:120,hp:120,destroyed:false},paid=[];
  let crossed=0;
  for(let i=0;i<5;i++){const before=b.hp;b.hp-=24;if(b.hp<=0)b.destroyed=true;const r=bashes.land(b,before,i);paid.push(r.pts);crossed+=r.crossed;assert.equal(r.n,i+1);assert.equal(r.fell,i===4);}
  assert.ok(paid[1]>paid[0]&&paid[2]>paid[1]&&paid[3]>paid[2]&&paid[4]>0,paid.join());
  assert.equal(crossed,3); // cracked, breaking up, about to go
  assert.equal(bashes.land(b,0,5),null,'nothing for beating rubble');
  const c={maxHp:120,hp:60};assert.equal(bashes.land(c,120,0).n,1);c.hp=50;assert.equal(bashes.land(c,60,0.02).n,1,'one blow in two parts is one');c.hp=40;assert.equal(bashes.land(c,50,60).n,1,'left alone, it starts again');
  // (felled by this blow, and standing until its pieces are worked out: paid as one that is down, and nothing for the next)
  const e={maxHp:120,hp:1.2,destroyed:false,_felled:true};assert.deepEqual([bashes.land(e,120,0)].map(r=>[r.fell,r.pts])[0],[true,0]);assert.equal(bashes.land(e,1.2,1),null);
  assert.equal(bashes.land({maxHp:120,hp:1.2,destroyed:false,_felled:false},120,0).fell,false);
});

test('every module of src is in the import map under the build number, and nothing in the map is gone',async()=>{
  const fs=await import('node:fs'),path=await import('node:path'),root=new URL('../',import.meta.url);
  const page=fs.readFileSync(new URL('index.html',root),'utf8'),map=JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const build=fs.readFileSync(new URL('src/game.js',root),'utf8').match(/\[KAIJU HAVOC\] build', '([\d.]+)'/)[1];
  const files=[];(function walk(d){for(const e of fs.readdirSync(new URL(d,root),{withFileTypes:true}))if(e.isDirectory())walk(d+e.name+'/');else if(e.name.endsWith('.js'))files.push('./'+d+e.name);})('src/');
  const tags=[...page.matchAll(/<script type="module"[^>]* src="([^"?]+)\?v=([\d.]+)"/g)].map(m=>{assert.equal(m[2],build,m[1]);return m[1];});
  // (one that is missing keeps its address for ever: a browser that has it runs the old file beside the new ones)
  for(const f of files)if(!tags.includes(f))assert.equal(map[f],`${f}?v=${build}`,`${f} in the import map of index.html`);
  for(const k of Object.keys(map))if(k.startsWith('./src/'))assert.ok(files.includes(k),`${k} is in the import map but not in src`);
  assert.deepEqual([...new Set([...page.matchAll(/\?v=([\d.]+)(?=["'])/g)].map(m=>m[1]))],[build],'one build number in the page');
  assert.ok(fs.readFileSync(new URL('README.md',root),'utf8').includes(`Current build: **v${build}**`),'README.md names the build');
});

test('the tear shader takes its boxes as nine plain numbers, written corner by corner',async()=>{
  const {carveUniforms:createCarveUniforms}=await import('../src/wrestling/carve.js');
  const U=createCarveUniforms();
  assert.ok(U.uCarveMin.value instanceof Float32Array&&U.uCarveMin.value.length===9);assert.ok(U.uCarveMin.at[1].x>=1e5&&U.uCarveMax.at[1].x<=-1e5,'nothing cut to begin with');
  U.uCarveMin.at[1].set(1,2,3);U.uCarveMax.at[2].copy(new THREE.Vector3(4,5,6));U.uCarveMax.at[0].setScalar(7);U.uCarveMin.at[2].fromArray([8,9,10]);
  assert.deepEqual([...U.uCarveMin.value.slice(3)],[1,2,3,8,9,10]);assert.deepEqual([...U.uCarveMax.value.slice(0,3),...U.uCarveMax.value.slice(6)],[7,7,7,4,5,6]);
  assert.deepEqual(U.uCarveMin.at[2].toArray(),[8,9,10]);assert.notEqual(createCarveUniforms().uCarveMin.value,U.uCarveMin.value);
});

// What three does with an instance attribute as it draws: all of it the first time, then the ranges, or all where there are none
function card(){const at=new Map();return{sent:0,draw(im){for(const a of[im.instanceMatrix,im.instanceColor]){const g=at.get(a);
  if(!g){at.set(a,{d:a.array.slice(),v:a.version});this.sent+=a.array.length;a.onUploadCallback();continue;}
  if(g.v===a.version)continue;
  for(const r of a.updateRanges.length?a.updateRanges:[{start:0,count:a.array.length}]){g.d.set(a.array.subarray(r.start,r.start+r.count),r.start);this.sent+=r.count;}
  g.v=a.version;a.clearUpdateRanges();a.onUploadCallback();}},
  has(im,why){for(const a of[im.instanceMatrix,im.instanceColor])assert.deepEqual(at.get(a).d.subarray(0,im.count*a.itemSize),a.array.subarray(0,im.count*a.itemSize),why);}};}

test('grit sends only what it wrote, and all of that when it is drawn again after a while out of sight',async()=>{
  const {emitGrit,tickGrit,gritCount,resetGrit}=await import('../src/grit.js'),scene=new THREE.Scene(),gpu=card(),random=Math.random;let now=1,seed=5;
  Math.random=()=>(seed=seed*16807%2147483647)/2147483647;   // (no two of one colour)
  try{
  const step=(draw=true)=>{tickGrit(now+=1/60);if(draw)for(const im of scene.children){gpu.draw(im);gpu.has(im,`at ${now.toFixed(2)}`);}};
  resetGrit();emitGrit(scene,{x:0,y:0.1,z:0},300,{up:[0,0],size:[.1,.3],life:4});step();
  for(let i=0;i<120;i++)step();
  // (all of them lie now: nothing to send, and each keeps its own matrix, told by its colour, wherever the ones that go put it)
  const im=scene.children[0],own=(k)=>im.instanceColor.array.subarray(k*3,k*3+3).join(),mat=(k)=>im.instanceMatrix.array.slice(k*16,k*16+16).join(),lay=new Map();
  assert.equal(gritCount(),300);for(let k=0;k<300;k++)lay.set(own(k),mat(k));
  gpu.sent=0;step();assert.equal(gpu.sent,0,'nothing moves, nothing is sent');
  let moved=0;const place=new Map([...lay.keys()].map((c,k)=>[c,k]));
  while(gritCount()>40){step(now%0.4<0.1);for(let k=0;k<im.count;k++){assert.ok(lay.has(own(k)));const c=own(k),full=Math.abs(Math.hypot(...im.instanceMatrix.array.subarray(k*16,k*16+3))-Math.hypot(...lay.get(c).split(',').slice(0,3).map(Number)))<1e-9;if(full)assert.equal(mat(k),lay.get(c));if(place.get(c)!==k)moved++;}}
  assert.ok(moved>0,'some were moved into the places of those that went');
  // out of sight while more is thrown, in both kinds; then drawn
  for(let i=0;i<200;i++){if(i%9===0){emitGrit(scene,{x:i,y:6,z:0},60,{spread:1});emitGrit(scene,{x:0,y:3,z:i},20,{bits:true});}step(i%50===49);}
  // a new city, the count going down and up again
  resetGrit();step();emitGrit(scene,{x:0,y:4,z:0},30);step();assert.equal(gritCount(),30);
  }finally{Math.random=random;}
});

test('rubble heaps send their own places, and everything once the replay has written over them',async()=>{
  const H=await import('../src/rubbleHeap.js'),scene=new THREE.Scene(),gpu=card();let now=0;
  const draw=()=>{for(const im of scene.children){gpu.draw(im);gpu.has(im);}};
  for(let i=0;i<40;i++){H.addRubbleHeap(scene,i*20,0,10,10,30,0x887766,now,0);H.addRuinCap(scene,new THREE.Matrix4().makeTranslation(i,0,0));}
  draw();gpu.sent=0;H.addRubbleHeap(scene,0,50,10,10,30,null,now,1);draw();assert.equal(gpu.sent,16+3,'one more: one matrix and one colour');
  gpu.sent=0;for(let i=0;i<30;i++)H.updateRubbleHeaps(now+=.02);draw();assert.equal(gpu.sent,16,'risen some way out of sight: its matrix, once');
  // the replay writes over them and marks them whole (kaijuCam/tape.js); one more heap before they are drawn must not cut that down to its own place
  for(const im of scene.children)for(const a of[im.instanceMatrix,im.instanceColor]){a.array.fill(3,0,300);a.clearUpdateRanges();a.needsUpdate=true;}
  H.addRubbleHeap(scene,0,90,10,10,30,null,now,0);H.addRuinCap(scene,new THREE.Matrix4());draw();
});

test('a sound makes no noise of its own in the frame it starts, and takes nothing from the game\'s random numbers',async()=>{
  const {default:audio,soundRandom}=await import('../src/audio.js'),nodes=[],keep={AC:window.AudioContext,si:globalThis.setInterval,r:Math.random};let made=0,drawn=0,now=5;
  const P=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
  const N=(k)=>()=>{const n={k,gain:P(),frequency:P(),Q:P(),threshold:P(),knee:P(),ratio:P(),attack:P(),release:P(),connect(){},disconnect(){},start(...a){n.at=a;},stop(t){n.end=t;}};nodes.push(n);return n;};
  window.AudioContext=class{constructor(){this.sampleRate=48000;this.state='running';this.destination={};}get currentTime(){return now;}
    createBuffer(c,n){made++;const d=new Float32Array(n);return{length:n,duration:n/48000,getChannelData:()=>d};}};
  for(const k of['Gain','Oscillator','BiquadFilter','BufferSource','DynamicsCompressor'])window.AudioContext.prototype['create'+k]=N(k);
  globalThis.setInterval=()=>0;audio.loadSfx=()=>{};
  try{
    audio.init();assert.equal(made,1,'made as START is pressed');
    const d=audio._noise().getChannelData(0);let q=0,m=0;for(const v of d){q+=v*v;m+=v;assert.ok(v>=-1&&v<1);}
    assert.ok(Math.abs(Math.sqrt(q/d.length)-Math.sqrt(1/3))<.005&&Math.abs(m/d.length)<.01,'even white noise, as loud as before');
    nodes.length=0;Math.random=()=>{drawn++;return keep.r();};
    audio.collapseLayer('crack',1,1);audio.collapseLayer('rumble',1,1);audio.collapseLayer('land',1,1);audio.creak(1,1);audio.glassBreak();audio.ult();audio.meleeHit('structure');
    assert.equal(made,1,'no other buffer');assert.equal(drawn,0,'the fight goes on as it would have in silence');
    const src=nodes.filter(n=>n.k==='BufferSource'),where=src.map(n=>((n.at[1]-n.at[0])%5+5)%5);assert.ok(src.length>=8);
    for(const n of src)assert.ok(n.loop&&n.end>n.at[0]&&n.at[1]>=0&&n.at[1]<5&&Math.abs(n.at[1]*48000-Math.round(n.at[1]*48000))<1e-6,'round and round until its envelope is out, from a whole sample');
    where.forEach((a,i)=>where.forEach((b,j)=>{if(i<j)assert.ok(Math.min(Math.abs(a-b),5-Math.abs(a-b))>.1,'no two layers on the same stretch');}));
    for(let i=0;i<200;i++){const v=soundRandom();assert.ok(v>=0&&v<1);}
  }finally{Math.random=keep.r;globalThis.setInterval=keep.si;window.AudioContext=keep.AC;audio.ctx=null;delete audio.loadSfx;}
});

test('more rubble caps than the ring holds: the first ruin no longer lays down the cap that took its place', async () => {
  const { addRuinCap, getRuinCap, setRuinCap, ruinCapCount } = await import('../src/rubbleHeap.js');
  const scene = new THREE.Scene(), at = (x) => new THREE.Matrix4().makeTranslation(x, 0, 0), M = new THREE.Matrix4(), first = addRuinCap(scene, at(0)); let last = first, n = 1;
  while (ruinCapCount() === n) { last = addRuinCap(scene, at(n)); n++; }
  const taken = getRuinCap(last, M).elements[12]; assert.equal(taken, n - 1);
  setRuinCap(first, at(-500)); assert.equal(getRuinCap(last, M).elements[12], taken);
  setRuinCap(last, at(7)); assert.equal(getRuinCap(last, M).elements[12], 7);
});
