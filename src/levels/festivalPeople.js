import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cachedFetch } from '../assetCache.js';
import { Q_LOW, isMobile } from '../quality.js';

const BASE = './assets/enemies/festival/';
let templates, atlas, clips, loading, personHeight = 1.8;
const FPS = 30;

async function loadGLB(file) {
  const bytes = await cachedFetch(BASE + file);
  return new Promise((resolve, reject) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(bytes, BASE, resolve, reject));
}

/** Bake once, not once per person: all variants use the same canonical rig. */
export function bakeCrowdAnimations(gltf) {
  let mesh;
  gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  if (!mesh) throw new Error('Festival animation library has no skeleton');
  const skeleton = mesh.skeleton, mixer = new THREE.AnimationMixer(gltf.scene);
  const metadata = {};
  let rows = 0;
  for (const clip of gltf.animations) {
    const frames = Math.max(2, Math.ceil(clip.duration * FPS) + 1);
    metadata[clip.name] = { start: rows, frames, duration: clip.duration };
    rows += frames;
  }
  const data = new Float32Array(rows * skeleton.bones.length * 16);
  const root = skeleton.bones.find(b => /Hips$/.test(b.name));
  // Bind-space hip position. Strip planar root motion; navigation owns travel.
  const rootIndex = skeleton.bones.indexOf(root);
  const rest = skeleton.boneInverses[rootIndex].clone().invert();
  const restPosition = new THREE.Vector3().setFromMatrixPosition(rest);
  for (const clip of gltf.animations) {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1).play();
    action.clampWhenFinished = true;
    const info = metadata[clip.name];
    for (let frame = 0; frame < info.frames; frame++) {
      mixer.setTime(frame / (info.frames - 1) * clip.duration);
      root.position.x = restPosition.x; root.position.z = restPosition.z;
      gltf.scene.updateMatrixWorld(true); skeleton.update();
      data.set(skeleton.boneMatrices, (info.start + frame) * skeleton.bones.length * 16);
    }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(gltf.scene);
  const texture = new THREE.DataTexture(data, skeleton.bones.length * 4, rows,
    THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  return { texture, clips: metadata, bones: skeleton.bones.length };
}

export async function loadFestivalPeople() {
  if (templates) return;
  if (!loading) loading = (async () => {
    const library = await loadGLB('animations.glb');
    const baked = bakeCrowdAnimations(library);
    atlas = baked.texture; clips = baked.clips;
    const loaded = await Promise.all(Array.from({ length: 9 }, async (_, i) => {
      const id = `person_${String(i + 1).padStart(2, '0')}`;
      const pair = await Promise.all(['near', 'far', 'distant'].map(lod => loadGLB(`${id}_${lod}.glb`)));
      const result = pair.map(gltf => {
        let mesh; gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
        if (!mesh || mesh.skeleton.bones.length !== baked.bones) throw new Error(`Invalid festival rig: ${id}`);
        mesh.geometry.userData.shared = true;
        if (mesh.material.map) mesh.material.map.anisotropy = 4; // (a texture that failed to load leaves no map: the person draws untextured)
        mesh.skeleton.dispose();
        return { geometry: mesh.geometry, material: mesh.material };
      });
      for (let lod = 1; lod < result.length; lod++) {
        result[lod].material.map?.dispose();
        result[lod].material.map = result[0].material.map;
      }
      return result;
    }));
    templates = loaded;
    // (how tall a person stands, as modelled: whoever places them sizes them by it)
    { const g = loaded[0][0].geometry; if (!g.boundingBox) g.computeBoundingBox(); const h = g.boundingBox.max.y - g.boundingBox.min.y; if (h > 0.2 && Number.isFinite(h)) personHeight = h; }
    library.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.skeleton) o.skeleton.dispose(); });
  })().catch(error => { loading = null; throw error; });
  return loading;
}

/** The people are loaded and can be placed. */
export function festivalPeopleReady() { return !!templates; }
/** How tall a person stands, in the models' own units. */
export function festivalPersonHeight() { return personHeight; }

/** arena: the ringside audience's uniforms (chicago_fest.js _crowdUniforms: uBounce, uWave, uShock, uFear, uRing),
 *  or null: the festival at rest. With them the people are an audience: on top of their own dancing they jump to
 *  the match's heat, come off the ground together on a pop, rise with the wave as it passes, duck from an impact
 *  and back away from a kaiju's feet, and the side of them toward the ring is lit by its floodlights. All of it
 *  is done after the skinning, to the whole person. */
function animatedMaterial(source, time, arena = null) {
  const material = source.clone();
  material.name = arena ? 'festival_shared_rig_arena' : 'festival_shared_rig';
  material.onBeforeCompile = shader => {
    if (arena) Object.assign(shader.uniforms, { uBounce: arena.uBounce, uWave: arena.uWave, uShock: arena.uShock, uRing: arena.uRing, uFear: arena.uFear });
    shader.uniforms.crowdTime = time;
    shader.uniforms.crowdBones = { value: atlas };
    shader.uniforms.crowdAtlasSize = { value: new THREE.Vector2(atlas.image.width, atlas.image.height) };
    const clipUniform = (uniform, name) => {
      const c = clips[name]; shader.uniforms[uniform] = { value: new THREE.Vector3(c.start, c.frames, c.duration) };
    };
    clipUniform('danceA', 'All_Night_Dance'); clipUniform('danceB', 'You_Groove');
    clipUniform('walkClip', 'Walking'); clipUniform('runClip', 'Running');
    clipUniform('sprintClip', 'RunFast'); clipUniform('deathClip', 'Dead'); clipUniform('standClip', 'Agree_Gesture');
    shader.vertexShader = `
      uniform float crowdTime;
      uniform highp sampler2D crowdBones;
      uniform vec2 crowdAtlasSize;
      uniform vec3 danceA, danceB, walkClip, runClip, sprintClip, deathClip, standClip;
      attribute vec4 skinIndex, skinWeight;
      attribute vec3 crowdMotion;
      attribute float crowdDeath;
      ${arena ? 'uniform vec4 uBounce, uWave, uShock, uRing, uFear[3];\n      varying float vCrowdGlow;' : ''}
      mat4 boneAt(float bone, float row) {
        float x = bone * 4.0;
        vec2 p = vec2(x+.5,row+.5);
        return mat4(texture2D(crowdBones,p/crowdAtlasSize),texture2D(crowdBones,(p+vec2(1,0))/crowdAtlasSize),
          texture2D(crowdBones,(p+vec2(2,0))/crowdAtlasSize),texture2D(crowdBones,(p+vec2(3,0))/crowdAtlasSize));
      }
      mat4 skinAt(float row) {
        return boneAt(skinIndex.x,row)*skinWeight.x + boneAt(skinIndex.y,row)*skinWeight.y +
          boneAt(skinIndex.z,row)*skinWeight.z + boneAt(skinIndex.w,row)*skinWeight.w;
      }
      mat4 clipPose(vec3 clip, float t, bool looped) {
        float progress = looped ? fract(t/clip.z) : clamp(t/clip.z,0.0,1.0);
        float frame = progress*(clip.y-1.0);
        return skinAt(clip.x+floor(frame))*(1.0-fract(frame)) + skinAt(clip.x+min(ceil(frame),clip.y-1.0))*fract(frame);
      }
      // Only the clips that weigh in are looked up (a pose is 32 texel reads a vertex, and the crowd a
      // million vertices a frame, nearly all of them just dancing)
      mat4 personPose() {
        mat4 pose = mat4(0.0);
        if(crowdDeath >= 0.0) pose = clipPose(deathClip,max(0.0,crowdTime-crowdDeath),false);
        else if(crowdMotion.y < -.5) pose = clipPose(standClip,(crowdTime+crowdMotion.x)*(.35+.4*fract(crowdMotion.x*.61)),true); // (standing about: nycPeople.js)
        else {
          float t = crowdTime + crowdMotion.x;
          float runBlend = smoothstep(.2,1.0,crowdMotion.y), blend = smoothstep(0.0,.2,crowdMotion.y);
          if(blend < 1.0) pose += clipPose(fract(crowdMotion.x*.73)>.5 ? danceA : danceB,t,true)*(1.0-blend);
          if(blend > 0.0) {
            mat4 travel = mat4(0.0);
            if(runBlend < 1.0) travel += clipPose(walkClip,t,true)*(1.0-runBlend);
            if(runBlend > 0.0) travel += clipPose(fract(crowdMotion.x*.47)>.6 ? sprintClip : runClip,t,true)*runBlend;
            pose += travel*blend;
          }
        }
        return pose;
      }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 festivalPose = personPose();
        vec3 skinnedNormal = mat3(festivalPose)*objectNormal;
        float normalLength2 = dot(skinnedNormal,skinnedNormal);
        objectNormal = normalLength2 > 1e-8 ? skinnedNormal*inversesqrt(max(normalLength2,1e-8)) : vec3(0.0,1.0,0.0);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (festivalPose * vec4(position,1.0)).xyz;' + (arena ? `
        vCrowdGlow = 0.0;
        #ifdef USE_INSTANCING
        {
          // (each person their own: the phase they were given, which no batch or cull changes)
          float ph = crowdMotion.x * 3.7, h1 = fract(ph * 0.37), h2 = fract(ph * 0.731 + 0.19);
          vec3 ip = instanceMatrix[3].xyz;
          float sc2 = dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
          float up = crowdDeath >= 0.0 ? 0.0 : 1.0;   // (someone down stays down)
          // jumping to the match: a share of them, each on their own beat; and on a pop, everybody
          float jumper = step(uBounce.x, h1);
          float hop = jumper * max(0.0, sin(crowdTime * uBounce.z + ph * 6.2831)) * uBounce.y;
          hop += uBounce.w * (0.35 + 0.65 * h2) * abs(sin(crowdTime * (8.0 + 3.0 * h1) + ph * 6.2831)) * 0.75;
          // the wave: a crest running round the ring lifts people as it passes
          vec2 wv = ip.xz - uWave.xy;
          float wd = atan(wv.y, wv.x) - uWave.z;
          wd = abs(mod(wd + 3.14159265, 6.2831853) - 3.14159265);
          float crest = (1.0 - smoothstep(0.0, 0.55, wd)) * uWave.w;
          float tall = 1.0 + 0.1 * crest;
          hop += 0.4 * crest;
          // the flinch: a ring spreading from an impact, people duck as it passes
          vec2 sv = ip.xz - uShock.xy;
          float sd = length(sv), st = crowdTime - uShock.z - sd / 70.0;
          float flinch = uShock.w * exp(-sd / 110.0) * smoothstep(0.0, 0.07, st) * (1.0 - smoothstep(0.12, 0.85, st));
          tall *= 1.0 - 0.3 * flinch;
          vec2 push = sv / max(sd, 0.001) * flinch * 0.9;
          // fear: back away from a kaiju's feet (and from where one just landed), leaning as they go
          float lean = 0.0;
          for (int i = 0; i < 3; i++) {
            vec2 fv = ip.xz - uFear[i].xy;
            float fd = length(fv);
            float f = (1.0 - smoothstep(uFear[i].z * 0.35, uFear[i].z, fd)) * uFear[i].w;
            push += fv / max(fd, 0.001) * f * (2.2 + 1.6 * h2);
            lean += f;
            hop *= 1.0 - 0.8 * f;
          }
          float tallness = max(transformed.y, 0.0);
          transformed.y = transformed.y * mix(1.0, tall, up) + hop * up;
          vec3 shove = vec3(push.x, 0.0, push.y) * (1.0 + min(lean, 1.0) * 0.45 * tallness) * up;
          transformed += (shove * mat3(instanceMatrix)) / max(sc2, 1e-4);
          // the floodlit side of the audience: falls off with distance from the ring
          vec2 rv = uRing.xy - ip.xz;
          float rd = length(rv);
          vec3 wn = normalize(mat3(instanceMatrix) * objectNormal);
          float facing = 0.45 + 0.55 * clamp(dot(wn.xz, rv / max(rd, 0.001)) + 0.35 * wn.y, 0.0, 1.0);
          vCrowdGlow = uRing.w * facing * (1.0 - smoothstep(uRing.z * 0.45, uRing.z, rd)) * up;
        }
        #endif` : ''));
    // Zero/interpolated opposing normals must not introduce NaNs into the HDR
    // buffer: bloom spreads one invalid lighting pixel over the entire screen.
    const normalChunk = THREE.ShaderChunk.normal_fragment_begin.replace('vec3 normal = normalize( vNormal );',
      'vec3 normal = dot(vNormal,vNormal)>1e-8 ? vNormal*inversesqrt(max(dot(vNormal,vNormal),1e-8)) : vec3(0.0,0.0,1.0);');
    if (arena) shader.fragmentShader = 'varying float vCrowdGlow;\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n        totalEmissiveRadiance += diffuseColor.rgb * vCrowdGlow * 0.6;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', normalChunk)
      .replace('#include <opaque_fragment>', `
        #if __VERSION__ >= 300
          if(any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight = diffuseColor.rgb*.5;
        #else
          outgoingLight.r = outgoingLight.r>=0.0 && outgoingLight.r<65504.0 ? outgoingLight.r : 0.0;
          outgoingLight.g = outgoingLight.g>=0.0 && outgoingLight.g<65504.0 ? outgoingLight.g : 0.0;
          outgoingLight.b = outgoingLight.b>=0.0 && outgoingLight.b<65504.0 ? outgoingLight.b : 0.0;
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (arena ? 'festival-shared-skeleton-arena-v2' : 'festival-shared-skeleton-safe-normals-v4');
  return material;
}

const VIEW_TURN = 0.15, VIEW_MOVE = 6; // rad, u: how far the camera may go before what is drawn is chosen again
let live = null;
/** game.js, right before each frame is drawn: the festival crowd's batches hold what the camera can see. */
export function cullFestivalCrowd(camera) { if (live && live.parent) live.cull(camera); }
/** Kaiju Cam: the live crowd's logical arrays and clock, or null */
export function festivalTapeTargets() { return live && live.parent ? live.userData.tape || null : null; }

/** Logical instances retain stable IDs for steering/hits. Visible instances are
 * compacted into 27 model/LOD batches, with no per-attendee Object3D or mixer. */
/** opts.arena: the ringside audience's uniforms (see animatedMaterial): the people of a title match. */
export function createFestivalPeople(count, time, opts = {}) {
  if (!templates) return null;
  const group = new THREE.Group(); group.name = opts.arena ? 'Title match audience' : 'Chicago rigged festival crowd';
  const transforms = new Float32Array(count * 16);
  group.geometry = new THREE.BufferGeometry();
  group.instanceMatrix = new THREE.InstancedBufferAttribute(transforms, 16);
  group.setMatrixAt = (i, matrix) => matrix.toArray(transforms, i * 16);
  group.getMatrixAt = (i, matrix) => matrix.fromArray(transforms, i * 16);
  group.setColorAt = () => {}; // Authored clothing/skin textures keep their colors.
  group.computeBoundingSphere = () => {};
  const deaths = new Float32Array(count).fill(-1);
  const lodState = new Uint8Array(count).fill(2);
  group.kill = i => { deaths[i] = time.value; };
  group.revive = () => { deaths.fill(-1); };
  group.reviveOne = i => { deaths[i] = -1; };
  const capacity = Math.ceil(count / templates.length), buckets = [];
  for (const pair of templates) {
    buckets.push(pair.map(template => {
      const geometry = template.geometry.clone();
      geometry.userData = {}; // Per-run clone: teardown must free its instance attributes.
      const motion = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      const death = new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(-1), 1);
      motion.setUsage(THREE.DynamicDrawUsage); death.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('crowdMotion', motion); geometry.setAttribute('crowdDeath', death);
      const mesh = new THREE.InstancedMesh(geometry, animatedMaterial(template.material, time, opts.arena || null), capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; mesh.count = 0; mesh.name = 'festival_GLB';
      mesh.userData.kcDerived = true; // (redrawn from the logical arrays every frame: Kaiju Cam tapes those)
      mesh.receiveShadow=true;
      group.add(mesh); return mesh;
    }));
  }
  // Nearby attendees get one batched soft contact patch beneath their feet.
  // It anchors them without adding thousands of shadow casters or a normal
  // override pass that would bypass the shared GPU skinning shader.
  const contactGeometry=new THREE.PlaneGeometry(.68,.46);contactGeometry.rotateX(-Math.PI/2);
  const contactMaterial=new THREE.ShaderMaterial({
    uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader:`varying vec2 vUv;
      #include <fog_pars_vertex>
      void main(){vUv=uv;vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader:`varying vec2 vUv;
      #include <fog_pars_fragment>
      void main(){vec2 p=vUv*2.0-1.0;float alpha=(1.0-smoothstep(.04,1.0,dot(p,p)))*.24;gl_FragColor=vec4(.025,.032,.03,alpha);
      #include <fog_fragment>
      }`,
    transparent:true,depthWrite:false,fog:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  });
  const contactLimit=isMobile?(Q_LOW?0:96):256;
  const contacts=new THREE.InstancedMesh(contactGeometry,contactMaterial,Math.max(1,contactLimit));contacts.name='festival_contacts';contacts.count=0;contacts.frustumCulled=false;contacts.userData.kcDerived=true;
  contacts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(contacts);
  const matrix = new THREE.Matrix4(),contactPose=new THREE.Object3D();
  // What sync decided for each person (its batch, or none) and their death times then; the batches
  // are filled from these by fill(), which leaves out who is outside the camera's view (cullCrowd)
  const lodOf = new Uint8Array(count).fill(255), deathsThen = new Float32Array(count).fill(-1);
  group.sync = viewpoint => {
    const motion = group.geometry.getAttribute('crowdMotion');
    if (!motion) return;
    // Reserve the detail budget for the nearest people, independent of spawn order.
    const close = [];
    for (let i=0;i<count;i++) {
      const at=i*16;
      if (transforms[at]===0 && transforms[at+5]===0) continue;
      const dx=transforms[at+12]-(viewpoint?.x||0),dz=transforms[at+14]-(viewpoint?.z||0);
      const distance=dx*dx+dz*dz,radius=lodState[i]===0?27:22;
      if(distance<radius*radius) close.push([i,distance]);
    }
    close.sort((a,b)=>a[1]-b[1]);
    const detailed=new Set(close.slice(0,count>2000?144:64).map(entry=>entry[0]));
    contacts.count=0;
    for (let i = 0; i < count; i++) {
      const at = i * 16;
      if (transforms[at] === 0 && transforms[at+5] === 0) continue; // escaped
      const dx = transforms[at+12] - (viewpoint?.x || 0), dz = transforms[at+14] - (viewpoint?.z || 0);
      const d2 = dx*dx + dz*dz;
      if (viewpoint && d2 > 230*230) continue;
      if(d2<55*55 && contacts.count<contactLimit) {
        contactPose.position.set(transforms[at+12],transforms[at+13]+.035,transforms[at+14]);
        contactPose.updateMatrix();contacts.setMatrixAt(contacts.count++,contactPose.matrix);
      }
      // Hysteresis prevents detail/texture popping as camera bob crosses a boundary.
      const near = detailed.has(i);
      const midRadius = lodState[i] === 1 ? 72 : 60;
      const lod = isMobile&&Q_LOW ? (d2<30*30?1:2) : near ? 0 : d2 < midRadius*midRadius ? 1 : 2;
      lodState[i] = lod;
    }
    for (let i = 0; i < count; i++) {
      const at = i * 16;
      lodOf[i] = (transforms[at] === 0 && transforms[at+5] === 0) || (viewpoint && (transforms[at+12]-viewpoint.x)**2 + (transforms[at+14]-viewpoint.z)**2 > 230*230) ? 255 : lodState[i];
    }
    deathsThen.set(deaths);
    contacts.visible=contacts.count>0;contacts.instanceMatrix.needsUpdate=true;
    if (view.camera) view.dirty = true; else fill(null);
  };
  // Who is drawn, from what sync decided: everyone it kept, or (frustum) those of them a camera within
  // VIEW_TURN of the given view and VIEW_MOVE of its position can see. Most of the festival lies
  // behind or beside the camera: each person is ~250 vertices skinned from a texture, and the
  // whole crowd was 2.3 ms of GPU a frame at 1080p on an RTX 4060 wherever the camera looked.
  const view = { camera: null, dirty: true, q: new THREE.Quaternion(), p: new THREE.Vector3(), proj: new Float32Array(16), frustum: new THREE.Frustum() };
  const _sphere = new THREE.Sphere(), _wide = new THREE.Matrix4(), _vp = new THREE.Matrix4();
  function fill(frustum) {
    const motion = group.geometry.getAttribute('crowdMotion');
    if (!motion) return;
    for (const pair of buckets) for (const mesh of pair) mesh.count = 0;
    for (let i = 0; i < count; i++) {
      const lod = lodOf[i];
      if (lod === 255) continue;
      const at = i * 16;
      if (frustum) {
        _sphere.center.set(transforms[at+12], transforms[at+13] + 1, transforms[at+14]);
        _sphere.radius = 3 + VIEW_MOVE;   // (a person lying down reaches 2 u from their feet)
        if (!frustum.intersectsSphere(_sphere)) continue;
      }
      const mesh = buckets[i % buckets.length][lod], slot = mesh.count++;
      matrix.fromArray(transforms, at); mesh.setMatrixAt(slot,matrix);
      mesh.geometry.attributes.crowdMotion.setXYZ(slot,motion.getX(i),motion.getY(i),motion.getZ(i));
      mesh.geometry.attributes.crowdDeath.setX(slot,deathsThen[i]);
    }
    for (const pair of buckets) for (const mesh of pair) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      // (what is in use goes up: the rest of each buffer is never drawn)
      for (const [a, n] of [[mesh.instanceMatrix, 16], [mesh.geometry.attributes.crowdMotion, 3], [mesh.geometry.attributes.crowdDeath, 1]]) {
        a.clearUpdateRanges(); a.addUpdateRange(0, mesh.count * n); a.needsUpdate = true;
      }
    }
  }
  /** Before a frame of camera is drawn: the batches for what it can see. */
  group.cull = camera => {
    view.camera = camera;
    const e = camera.projectionMatrix.elements;
    let same = !view.dirty && view.p.distanceToSquared(camera.position) <= VIEW_MOVE * VIEW_MOVE && 2 * Math.acos(Math.min(1, Math.abs(view.q.dot(camera.quaternion)))) <= VIEW_TURN;
    for (let k = 0; same && k < 16; k++) same = view.proj[k] === e[k];
    if (same) return;
    view.dirty = false; view.q.copy(camera.quaternion); view.p.copy(camera.position); view.proj.set(e);
    // The frustum with each side turned twice VIEW_TURN outward (a symmetric perspective: tan of the
    // half angles; twice: a turn moves a direction near a corner across a side by more than its angle)
    const ax = Math.atan(1 / e[0]) + 2 * VIEW_TURN, ay = Math.atan(1 / e[5]) + 2 * VIEW_TURN;
    if (ax > 1.45 || ay > 1.45 || e[8] !== 0 || e[9] !== 0 || !camera.isPerspectiveCamera) { fill(null); return; }
    const tx = Math.tan(ax), ty = Math.tan(ay);
    _wide.copy(camera.projectionMatrix); _wide.elements[0] = 1 / tx; _wide.elements[5] = 1 / ty;
    camera.updateMatrixWorld();
    view.frustum.setFromProjectionMatrix(_vp.multiplyMatrices(_wide, camera.matrixWorldInverse));
    // (no near or far plane: the camera's spot is covered by the margin, and sync's 230 u reach is the limit)
    for (const k of [4, 5]) view.frustum.planes[k].set(view.frustum.planes[k].normal.set(0, 0, 0), 1);
    fill(view.frustum);
  };
  live = group;
  group.userData.tape = { transforms, deaths, time }; // (Kaiju Cam: what the crowd's batches are drawn from)
  group.userData.festivalPeople = true;
  group.addEventListener('removed', () => {
    if (live === group) live = null;
    contactMaterial.dispose();contactGeometry.dispose();
    for (const pair of buckets) for (const mesh of pair) mesh.material.dispose();
  });
  return group;
}

export function festivalPeopleStats() {
  return { variants: templates?.length || 0, clips: Object.keys(clips || {}),
    atlasBytes: atlas?.image.data.byteLength || 0 };
}
