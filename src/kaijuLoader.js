import * as THREE from 'three';
import { prepareMeleeAnimations } from './kaijuMelee.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cachedFetch, normalizeGLTFMaterials, withParseSlot, reportLoadError } from './assetCache.js';
import { MONSTERS } from './monsters.js';
import { ensurePowerArt } from './kaijuPowers.js';
import { makeTailLayer } from './kaijuTail.js';
import { gaitClips } from './kaijuActs.js';
import { readSoles } from './kaijuFeet.js';

/** Fetch a GLB via the asset cache, then parse it with GLTFLoader. */
function _cachedGLB(loader, url) {
  return cachedFetch(url).then((buf) => withParseSlot(() =>
    new Promise((resolve, reject) => loader.parse(buf, '', resolve, reject))
  )).then((gltf) => { normalizeGLTFMaterials(gltf.scene); return gltf; });
}

// ---- Gorrak (reptile kaiju) ----
const GORRAK_ANIMS = {
  idle:       'Animation_Alert_withSkin.glb',
  idle2:      'Animation_Idle_10_withSkin.glb',
  walk:       'Animation_Walking_withSkin.glb',
  run:        'Animation_Running_withSkin.glb',
  sprint:     'Animation_Run_02_withSkin.glb',
  sprintFast: 'Animation_RunFast_withSkin.glb',
  turnLeft:   'Animation_Run_Turn_Left_withSkin.glb',
  turnRight:  'Animation_Run_Turn_Right_withSkin.glb',
  walkTurnL:  'Animation_Run_Turn_Left_withSkin.glb',   // reuse run turn (no walk-turn in this model)
  walkTurnR:  'Animation_Run_Turn_Right_withSkin.glb',   // reuse run turn (no walk-turn in this model)
  turnSharp:  'Animation_Run_Sharp_Turn_Right_withSkin.glb',
  backRight:  'Animation_BackRight_Run_withSkin.glb',
  skill1:     'Animation_Charged_Slash_withSkin.glb',
  skill2:     'Animation_Charged_Spell_Cast_withSkin.glb',
  stomp:      'Animation_Angry_Ground_Stomp_2_withSkin.glb',
  jump:       'Animation_Basic_Jump_withSkin.glb',
  death:      'Animation_Shot_and_Slow_Fall_Backward_withSkin.glb',
  dead:       'Animation_Dead_withSkin.glb',
  punch:      'Animation_Punch_Combo_withSkin.glb',
  dance:      'Animation_Idle_10_withSkin.glb',           // no dance anim, use idle2 for victory
  cast1:      'Animation_mage_soell_cast_1_withSkin.glb',
  cast2:      'Animation_mage_soell_cast_2_withSkin.glb',
  cast3:      'Animation_mage_soell_cast_withSkin.glb',
};

// ---- Tridon (three-headed storm brute) ----
const TRIDON_ANIMS = {
  idle:       'Animation_Alert_withSkin.glb',
  idle2:      'Animation_Idle_3_withSkin.glb',
  walk:       'Animation_Walking_withSkin.glb',
  run:        'Animation_Running_withSkin.glb',
  sprint:     'Animation_Run_02_withSkin.glb',
  turnLeft:   'Animation_Run_Turn_Left_withSkin.glb',
  turnRight:  'Animation_Run_Turn_Right_withSkin.glb',
  walkTurnL:  'Animation_Walk_Turn_Left_withSkin.glb',
  walkTurnR:  'Animation_Walk_Turn_Right_withSkin.glb',
  skill1:     'Animation_Skill_01_withSkin.glb',
  skill2:     'Animation_Skill_02_withSkin.glb',
  skill3:     'Animation_Skill_03_withSkin.glb',
  stomp:      'Animation_Angry_Stomp_withSkin.glb',
  jump:       'Animation_Regular_Jump_withSkin.glb',
  punch:      'Animation_Punch_Combo_1_withSkin.glb',
  dance:      'Animation_Victory_Cheer_withSkin.glb',
  cheer:      'Animation_Cheer_with_Both_Hands_withSkin.glb',
  cast1:      'Animation_mage_soell_cast_1_withSkin.glb',
  cast2:      'Animation_mage_soell_cast_2_withSkin.glb',
  cast3:      'Animation_mage_soell_cast_3_withSkin.glb',
  death:      'Animation_Shot_and_Slow_Fall_Backward_withSkin.glb',
};

// ---- Mecha (robot kaiju) ----
const MECHA_ANIMS = {
  idle:       'Animation_Alert_withSkin.glb',
  idle2:      'Animation_Idle_4_withSkin.glb',
  walk:       'Animation_Walking_withSkin.glb',
  run:        'Animation_Running_withSkin.glb',
  sprint:     'Animation_Run_02_withSkin.glb',
  walkTurnL:  'Animation_Walk_Turn_Left_withSkin.glb',
  walkTurnR:  'Animation_Walk_Turn_Right_withSkin.glb',
  skill1:     'Animation_Skill_01_withSkin.glb',
  skill2:     'Animation_Skill_02_withSkin.glb',
  skill3:     'Animation_Skill_03_withSkin.glb',
  stomp:      'Animation_Angry_Stomp_withSkin.glb',
  punch:      'Animation_Punch_Combo_withSkin.glb',
  death:      'Animation_Dead_withSkin.glb',
  dance:      'Animation_victory_withSkin.glb',
  shrug:      'Animation_Shrug_withSkin.glb',
  cast1:      'Animation_mage_soell_cast_1_withSkin.glb',
  cast2:      'Animation_mage_soell_cast_withSkin.glb',
  cast3:      'Animation_mage_soell_cast_3_withSkin.glb',
  walkBack:   'Animation_Walk_Backward_withSkin.glb',
  walkBackIP: 'Animation_Walk_Backward_inplace_withSkin.glb',
};

// One-shot animations (play once then return to previous)
const ONE_SHOT_KEYS = new Set([
  'skill1', 'skill2', 'skill3', 'stomp', 'stomp2', 'jump',
  'meleeStomp', 'meleePunch', 'death', 'dead', 'punch', 'tantrum', 'flex', 'agree', 'cheer',
  'cast1', 'cast2', 'cast3', 'shrug', 'turnSharp', 'backRight',
]);

// What an act leaves to the gait while the kaiju walks (playLayer), and how long an act takes to let go (s)
const LOWER_BODY = /^(Hips|Tail\d*|(Left|Right)(UpLeg|Leg|Foot|ToeBase))\./, LAYER_OUT = 0.28;

// The original exports name clips after their Meshy files. New exports use game keys.
const LEGACY_CLIPS = {
  gorrak: GORRAK_ANIMS,
  tridon: TRIDON_ANIMS,
  mecha: MECHA_ANIMS,
};

/**
 * @callback ProgressCallback
 * @param {number} loaded - files loaded so far
 * @param {number} total - total files to load
 * @param {string} label - human-readable description of current step
 */

/**
 * Loads a Kaiju GLB model and all animation clips.
 * @param {string} monsterKey - key in the monster roster
 * @param {ProgressCallback} [onProgress] - optional progress callback
 * @returns {Promise<Object>} { root, mixer, animations, head, tail, play, playOnce }
 */
export async function loadKaijuModel(monsterKey, onProgress) {
  const legacy = LEGACY_CLIPS[monsterKey];
  const model = MONSTERS[monsterKey]?.model;
  if (!model) throw new Error(`No GLB model config for "${monsterKey}"`);
  const file = `./assets/${model}`;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs are meshopt-compressed (tools/optimize_assets.mjs)
  const totalSteps = 1;

  if (onProgress) onProgress(0, totalSteps, 'Loading model');
  // (the sheets its powers draw with come with the model: vfx.js no longer loads every kaiju's at boot)
  const art = ensurePowerArt(MONSTERS[monsterKey].variant);
  const gltf = await _cachedGLB(loader, file);
  await art; // (never rejects: a failed sheet is reported and its effects take the plain look)
  const root = gltf.scene;
  root.name = 'kaiju';
  if (onProgress) onProgress(1, totalSteps, 'Model loaded');

  // Scale to match the game (the kaiju stand 29-39 u tall)
  root.scale.setScalar(KAIJU_SCALE);
  // The GLB is in its bind pose here (nothing has animated it yet): put the
  // hips over the root origin, then record the pose for the procedural
  // animation layer (src/wrestling/animRig.js)
  _recentre(root);
  const rest = _captureRest(root);
  _cleanClips(gltf.animations);
  _groundClips(root, gltf.animations, rest);

  // Enable shadows + disable frustum culling so animated parts never vanish
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });

  // Animation mixer
  const mixer = new THREE.AnimationMixer(root);
  const animations = {};
  const actions = {};

  // Map game keys -> clips by clip name (shared clips reuse one action set per key,
  // exactly like the old one-file-per-animation loader)
  const clipsByName = new Map(gltf.animations.map((c) => [c.name, c]));
  const clipNames = legacy ?? Object.fromEntries(gltf.animations.map(({ name }) => [name, name]));
  for (const [name, animFile] of Object.entries(clipNames)) {
    const clip = clipsByName.get(animFile.replace(/\.glb$/, ''));
    if (!clip) { reportLoadError('KaijuLoader', file, new Error(`missing clip "${animFile}" for "${name}"`)); continue; }
    animations[name] = clip;
    actions[name] = mixer.clipAction(clip);
  }
  // (the walk and the run are made in code: the models' own slid their feet over the street)
  const gaits = gaitClips(monsterKey, rest) || {};
  _groundClips(root, Object.values(gaits), rest);
  for (const name in gaits) { animations[name] = gaits[name]; actions[name] = mixer.clipAction(gaits[name]); }
  const soles = readSoles(monsterKey, root, rest, animations.walk); // (what its feet leave on the ground)
  // 'run' always came from the base Running file
  if (!animations.run) {
    const clip = clipsByName.get('Animation_Running_withSkin');
    if (clip) { animations.run = clip; actions.run = mixer.clipAction(clip); }
  }

  const melee=prepareMeleeAnimations(animations,monsterKey);
  for(const motion of Object.values(melee)){animations[motion.name]=motion.clip;actions[motion.name]=mixer.clipAction(motion.clip);}

  // Configure one-shot vs looping
  const ONE_SHOT = new Set(ONE_SHOT_KEYS);   // per instance: addClip() registers more
  for (const [name, action] of Object.entries(actions)) {
    if (ONE_SHOT.has(name)) {
      action.setLoop(THREE.LoopOnce);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat);
    }
  }

  // Find head/tail bones for beam origin + camera
  let head = null;
  let tail = null;
  root.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (!head && (n.includes('head') || n.includes('skull'))) head = o;
    if (!tail && (n.includes('tail') || (legacy && n.includes('hips')))) tail = o;
  });
  if (!head) {
    head = new THREE.Object3D();
    head.name = 'head';
    head.position.set(0, 1.8, 0.3);
    root.add(head);
  }
  tail ??= root.getObjectByName('Hips');
  if (!tail) {
    tail = new THREE.Object3D();
    tail.name = 'tail';
    tail.position.set(0, 0.8, -0.5);
    root.add(tail);
  }

  // Where its breath leaves it: a point on the head bone, looking the way the face looks (monsters.js mouth)
  const mouth = new THREE.Object3D();
  mouth.name = 'mouth';
  if (rest && rest.index[head.name] !== undefined) {
    const i = rest.index[head.name], m = MONSTERS[monsterKey].mouth || [0, 0, 4];
    mouth.quaternion.copy(rest.wq[i]).invert();
    mouth.position.fromArray(m).applyQuaternion(mouth.quaternion).divideScalar(rest.unit);
    mouth.scale.setScalar(1 / rest.unit);
  }
  head.add(mouth);

  // Animation state
  let currentAction = null;
  let currentName = '';
  // Active one-shot lock. While set, locomotion play() calls are deferred
  // (remembered in `wanted`) so attacks aren't cut off by the per-frame
  // walk/idle request. After `commit` seconds a *moving* clip may
  // interrupt (so the kaiju doesn't skate while finishing a long combo);
  // 'idle' never interrupts, it just waits for the clip to finish.
  let oneShot = null;   // { action, name, start, commit, onFinished }
  let wanted = 'idle';  // last locomotion clip requested during a one-shot
  // Wrestling mode: the animation layer (src/wrestling/anims.js) picks every
  // looping clip itself. While locked, play() from anyone else is ignored and
  // a finished one-shot stays on its last frame until the layer moves on.
  let locoLocked = false;

  function _clearOneShot() {
    if (!oneShot) return;
    mixer.removeEventListener('finished', oneShot.onFinished);
    oneShot = null;
  }

  // A looping clip mixed over the current one at a part weight (overlay()), e.g. the
  // shuffle of the feet under a turn on the spot. Any clip that starts ends it.
  let overlayAction = null;
  function _endOverlay(keep) {
    if (overlayAction && overlayAction !== keep && overlayAction !== currentAction) overlayAction.stop();
    overlayAction = null;
  }
  /** Mix a looping clip over whatever is playing at weight (0..1; 0 = take it off). The
   *  mixer normalises, so 0.5 over an idle at 1 is a third of the pose. Does nothing during
   *  a one-shot, under the locomotion lock, or for the clip that is already the current one. */
  function overlay(name, weight, timeScale = 1) {
    const action = actions[name];
    if (!action || !(weight > 0) || oneShot || locoLocked || action === currentAction) { _endOverlay(); return false; }
    if (overlayAction !== action) {
      if (action.isRunning()) return false; // (still fading out of its own turn as the current clip)
      _endOverlay();
      action.reset().play();
      overlayAction = action;
    }
    action.setEffectiveWeight(weight).setEffectiveTimeScale(timeScale);
    return true;
  }

  // ---- Acts over the gait (playLayer): a swing, a breath, a throw ----
  // The clip is laid over whatever the legs are doing, in two halves. The body from the waist up has it whole; the hips
  // and legs have it only as far as the kaiju stands still. (A one-shot took the legs too: a kaiju that walked on while
  // it struck slid down the street with its feet braced.)
  const layers = [];   // oldest first: { name, up, low, e: how much of the pose it has (0..1), t, dur, rate, fade, commit, out }
  const halves = {};
  let legs = 0;        // 0 standing .. 1 walking: the legs' share
  function _halvesOf(name) {
    if (halves[name]) return halves[name];
    const clip = animations[name], half = (suffix, keep) => {
      const a = mixer.clipAction(new THREE.AnimationClip(name + suffix, clip.duration, clip.tracks.filter((t) => LOWER_BODY.test(t.name) === keep)));
      a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true;
      return a;
    };
    return (halves[name] = { up: half('.up', false), low: half('.low', true) });
  }
  /** Play a one-shot over the gait. opts: rate, commit (s before walking may end it early), full (s: until then the legs have it too, walking or not), stay (s: how long its last pose is held
   *  before it lets go; without it, it lets go while it comes to its end). */
  function playLayer(name, fadeTime = 0.1, rate = 1, opts = {}) {
    if (!actions[name] || (oneShot && oneShot.commit === Infinity)) return false;
    if (locoLocked) return playOnce(name, fadeTime, rate, opts);
    if (oneShot) { const back = wanted || 'idle'; _clearOneShot(); if (actions[back]) _start(actions[back], back, Math.max(fadeTime, 0.1), 1); }
    const { up, low } = _halvesOf(name), dur = animations[name].duration / rate;
    const again = layers.findIndex((l) => l.name === name);
    if (again >= 0) layers.splice(again, 1);   // (struck again before it had faded: it starts over)
    else if (layers.length > 2) { const l = layers.shift(); l.up.stop(); l.low.stop(); }
    for (const a of [up, low]) { a.reset().setEffectiveTimeScale(rate).setEffectiveWeight(0); a.play(); }
    layers.push({ name, up, low, e: 0, t: 0, dur, fade: Math.max(1e-3, fadeTime), commit: Math.min(dur, opts.commit ?? dur), full: opts.full || 0, end: opts.stay === undefined ? dur - LAYER_OUT : dur + opts.stay, out: false });
    return true;
  }
  /** Once a frame, before the mixer: moving = the legs are walking. */
  function stepLayers(dt, moving) {
    legs += ((moving ? 1 : 0) - legs) * (1 - Math.exp(-dt / 0.07));
    if (!layers.length) return;
    let over = 1;   // what the newer ones leave of the pose
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      l.t += dt;
      if (!l.out && (l.t >= l.end || (moving && l.t >= l.commit))) l.out = true;
      l.e = l.out ? Math.max(0, l.e - dt / LAYER_OUT) : Math.min(1, l.e + dt / l.fade);
      if ((l.out && l.e <= 0) || over < 0.02) { l.up.stop(); l.low.stop(); layers.splice(i, 1); continue; }
      over *= 1 - _ease(l.e);
    }
    // The mixer adds up weights and divides: a clip that is to have the share s over what lies under it (which weighs w)
    // weighs w s / (1 - s)
    let wu = 1, wl = 1;
    for (const l of layers) {
      const s = Math.min(0.985, _ease(l.e)), k = Math.min(0.985, s * Math.max(l.full ? 1 - _ease(Math.min(1, Math.max(0, (l.t - l.full) / 0.2))) : 0, 1 - legs));
      const a = wu * s / (1 - s), b = wl * k / (1 - k);
      l.up.setEffectiveWeight(a); l.low.setEffectiveWeight(b);
      wu += a; wl += b;
    }
  }
  const _ease = (e) => e * e * (3 - 2 * e);
  /** A clip that takes the whole body starts: it comes in over the pose as it stands. (The gait is one clip with one
   *  weight, and on the move the act has all of the arms and nothing of the legs: no weights that add up to one keep
   *  both where they are. A charge or a death out of a breath threw both hands up to 10 u in one frame.) */
  function _dropLayers(fadeTime) {
    if (!layers.length) return;
    if (fadeTime > 0) _holdPose();
    for (const key in actions) if (actions[key].isScheduled()) actions[key].stop();
    for (const l of layers) { l.up.stop(); l.low.stop(); }
    layers.length = 0; currentAction = null;
  }
  let held = null;     // one key of every track: the pose the mixer last made, for _start to fade out
  function _holdPose() {
    if (!held) {
      const tracks = new Map();
      for (const key in animations) for (const t of animations[key].tracks) if (!tracks.has(t.name)) tracks.set(t.name, new t.constructor(t.name, [0], Array.from(t.values.slice(0, t.getValueSize()))));
      held = mixer.clipAction(new THREE.AnimationClip('held', 1, [...tracks.values()]));
    }
    // (out of the mixer's own buffers and not off the bones: those have the turned waist, the aimed head and the tail's swing on them)
    held.getClip().tracks.forEach((t, i) => {
      const p = held._propertyBindings[i], n = p.valueSize, from = (mixer._accuIndex + 1) * n;
      if (p.useCount > 0) for (let j = 0; j < n; j++) t.values[j] = p.buffer[from + j]; else p.binding.getValue(t.values, 0);
    });
    held.reset().setEffectiveWeight(1).play();
  }

  function _start(action, name, fadeTime, timeScale) {
    _endOverlay(action);
    if (ONE_SHOT.has(name)) _dropLayers(fadeTime);
    if (currentAction === action) {
      // Restarting the clip that is already up: it cannot crossfade with itself
      action.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).play();
      currentName = name;
      return;
    }
    // Every clip still in the pose goes out from the weight it has now, and a gait that is still fading comes back
    // from where it is, in step. (fadeOut starts at 1 whatever the clip's weight: one cut off half way in - the
    // victory pose by the walk, the walk by a tap of the stick - stood there whole for a frame.)
    const w0 = action.enabled && action.isScheduled() ? action.getEffectiveWeight() : 0;
    for (const key in actions) {
      const a = actions[key];
      if (a === action || !a.enabled || !a.isScheduled()) continue;
      const w = a.getEffectiveWeight();
      if (w > 1e-3 && fadeTime > 0) _fade(a, fadeTime, w, 0); else a.stop();
    }
    if (held && held.enabled && held.isScheduled()) { const w = held.getEffectiveWeight(); if (w > 1e-3 && fadeTime > 0) _fade(held, fadeTime, w, 0); else held.stop(); }
    if (!(w0 > 0) || ONE_SHOT.has(name)) action.reset();
    action.setEffectiveTimeScale(timeScale);
    action.weight = 1;
    if (fadeTime > 0) _fade(action, fadeTime, w0, 1); else { action.stopFading(); action.setEffectiveWeight(1); }
    action.play();
    currentAction = action;
    currentName = name;
  }

  /** Take a clip's weight from w0 to w1 (three's own fades only run between 0 and 1). */
  function _fade(a, sec, w0, w1) {
    a.weight = 1;
    a._scheduleFading(sec, w0, w1);
    a._effectiveWeight = w0; // (what it weighs until the mixer next runs)
  }

  function play(name, fadeTime = 0.25, timeScale = 1) {
    const action = actions[name];
    if (!action) return false;
    if (locoLocked) return false;
    if (oneShot) {
      const elapsed = mixer.time - oneShot.start;
      if (name === 'idle' || elapsed < oneShot.commit) { wanted = name; return false; }
      _clearOneShot();
    }
    // Already the active target: never restart it (restarting every frame
    // was the source of the walk-turn stutter).
    if (currentName === name && currentAction === action) {
      if (action.getEffectiveTimeScale() !== timeScale) action.setEffectiveTimeScale(timeScale);
      return true;
    }
    _start(action, name, fadeTime, timeScale);
    return true;
  }

  // opts.duration: stretch/squash the clip to last this many seconds
  //   (overrides timeScale) so e.g. a 5.9 s jump matches 0.55 s of airtime.
  // opts.commit: seconds during which locomotion can't interrupt
  //   (default: the whole clip).
  // opts.hold: stay on the final frame afterwards (death).
  // opts.restart: start over even if this clip is already playing.
  function playOnce(name, fadeTime = 0.15, timeScale = 1, opts = {}) {
    const action = actions[name];
    if (!action) return false;
    if (oneShot && oneShot.name === name && action.isRunning() && !opts.restart) return true;
    const clipDur = action.getClip().duration || 1;
    const hold = !!opts.hold;   // (callers reuse one opts object: read it now, not when the clip ends)
    if (opts.duration) timeScale = clipDur / opts.duration;
    const realDur = clipDur / Math.max(1e-3, timeScale);

    if (!oneShot) wanted = (currentName && !ONE_SHOT.has(currentName)) ? currentName : 'idle';
    _clearOneShot();
    _start(action, name, fadeTime, timeScale);

    const onFinished = (e) => {
      if (e.action !== action) return;
      if (locoLocked && !hold) { _clearOneShot(); return; }
      if (hold) {
        // Stay on the clamped last frame (death pose) and keep blocking
        // locomotion until something explicitly plays a new one-shot.
        mixer.removeEventListener('finished', onFinished);
        if (oneShot) oneShot.commit = Infinity;
        return;
      }
      _clearOneShot();
      play(wanted || 'idle', 0.3);
    };
    oneShot = {
      action, name, start: mixer.time,
      commit: Math.min(realDur, opts.commit !== undefined ? opts.commit : realDur),
      onFinished,
    };
    mixer.addEventListener('finished', onFinished);
    return true;
  }

  /** Start a looping clip now, whatever is playing (one-shot locks and the
   *  locomotion lock included). For the wrestling animation layer.
   *  phase (0..1): where in the cycle to start; omit to start at 0. */
  function loop(name, fadeTime = 0.25, timeScale = 1, phase) {
    const action = actions[name];
    if (!action) return false;
    _clearOneShot();
    if (currentName === name && currentAction === action && action.isRunning()) {
      if (action.getEffectiveTimeScale() !== timeScale) action.setEffectiveTimeScale(timeScale);
      return true;
    }
    _start(action, name, fadeTime, timeScale);
    if (phase !== undefined) action.time = phase * action.getClip().duration;
    return true;
  }

  /** Register a clip built in code under a game key (same rules as the
   *  tables above: oneShot keys play once and clamp). Returns its action. */
  function addClip(name, clip, isOneShot) {
    const action = mixer.clipAction(clip);
    animations[name] = clip;
    actions[name] = action;
    if (isOneShot) {
      ONE_SHOT.add(name);
      action.setLoop(THREE.LoopOnce);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat);
    }
    return action;
  }

  // Return to a clean idle state: used when game.js reuses a cached kaiju
  // for a new run (clears a held death pose / pending one-shot lock).
  function resetAnim() {
    _clearOneShot();
    locoLocked = false;
    wanted = 'idle';
    mixer.stopAllAction();
    overlayAction = null;
    layers.length = 0; legs = 0;
    mixer.timeScale = 1; // a death topple freezes the mixer
    tailLayer?.reset();
    currentAction = null;
    currentName = '';
    if (actions.idle) {
      actions.idle.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
      currentAction = actions.idle;
      currentName = 'idle';
    }
  }

  // Start idle
  if (actions.idle) {
    actions.idle.play();
    currentAction = actions.idle;
    currentName = 'idle';
  }

  // Tail follow-through (Tridon, Mechra, Ferrumaw: the rigs with a tail chain)
  const tailLayer = makeTailLayer(root, actions, animations);
  /** Call after mixer.update(dt): bends the tail on top of the clip pose */
  function tailMotion(dt) {
    if (!tailLayer) return;
    let target = 1;
    if (locoLocked || mixer.timeScale === 0) target = 0;
    else if (oneShot) target = oneShot.commit === Infinity || oneShot.name === 'death' || oneShot.name === 'dead' ? 0 : 0.55;
    else if (layers.length) target = 0.55 + 0.45 * legs;
    tailLayer.update(dt * mixer.timeScale, target);
  }

  return {
    root, mixer, animations, actions, head, mouth, tail, melee,
    play, playOnce, playLayer, stepLayers, resetAnim, tailMotion, tailLayer,
    key: monsterKey, rest, soles, loop, addClip, overlay,
    lockLoco(on) { locoLocked = !!on; },
    get currentName() { return currentName; },
    get currentAction() { return currentAction; },
    get oneShotActive() { return !!oneShot; },
    /** An act is being played over the gait, and has not begun to let go. */
    get acting() { const l = layers[layers.length - 1]; return !!l && !l.out; },
    /** Its name, or ''. */
    get actName() { return layers.length ? layers[layers.length - 1].name : ''; },
    /** Make an act's two halves now (behind the loading screen). */
    readyLayer(name) { if (animations[name]) _halvesOf(name); },
  };
}

export const KAIJU_SCALE = 18;

// The Meshy rigs put the scene origin at the mesh's bounding-box centre. For
// Tridon and Mechra that is 8-10 u behind the feet (their tails are long), so
// they turned around a point in their tail and stood off-centre in every
// distance test. Shift the armature so the hips sit over the root origin.
function _recentre(root) {
  const arm = root.getObjectByName('Armature'), hips = root.getObjectByName('Hips');
  if (!arm || !hips) return;
  root.updateMatrixWorld(true);
  const p = hips.getWorldPosition(new THREE.Vector3());
  root.worldToLocal(p);
  arm.position.x -= p.x;
  arm.position.z -= p.z;
  root.updateMatrixWorld(true);
}

/** The bind pose, per skeleton bone, in "rig space" (root-local x KAIJU_SCALE:
 *  world units with the root at the origin facing +Z):
 *  { mesh, bones, names, parent (index, -1 = armature), lp / lq (local rest
 *    position / quaternion), wp / wq (rig-space position / orientation),
 *    index: { name -> i }, unit (rig units per bone-local unit), origin
 *    (rig-space position of the armature origin) }. */
function _captureRest(root) {
  let mesh = null;
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) return null;
  root.updateMatrixWorld(true);
  const bones = mesh.skeleton.bones;
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), s = new THREE.Vector3();
  const rest = { mesh, bones, names: [], parent: [], lp: [], lq: [], wp: [], wq: [], index: {}, unit: 1, origin: new THREE.Vector3() };
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    rest.names.push(b.name);
    rest.index[b.name] = i;
    rest.parent.push(bones.indexOf(b.parent));
    rest.lp.push(b.position.clone());
    rest.lq.push(b.quaternion.clone());
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    m.multiplyMatrices(inv, b.matrixWorld).decompose(wp, wq, s);
    rest.wp.push(wp.multiplyScalar(KAIJU_SCALE));
    rest.wq.push(wq);
  }
  const arm = bones[0].parent;
  if (arm) {
    m.multiplyMatrices(inv, arm.matrixWorld).decompose(rest.origin, new THREE.Quaternion(), s);
    rest.origin.multiplyScalar(KAIJU_SCALE);
    rest.unit = s.y * KAIJU_SCALE;
  }
  return rest;
}

// Every clip ships 24 position and 24 scale tracks next to the rotations. All
// the scales are 1 and every position but the hips' is the bind value
// (measured on the three rigs), so two thirds of each action's interpolants
// did nothing. Keep the rotations and the hips translation.
function _cleanClips(clips) {
  for (const clip of clips) {
    clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'Hips.position');
  }
}

// The retargeted clips push the feet through the ground on Tridon and Mechra
// (up to 0.15 body heights in the runs). Sample each clip once and raise the
// hips, key by key, by however far the lower foot is under the ground.
// Lowers a clip only when its feet never reach the ground in any key: jumps and
// runs land somewhere and keep their air.
const DYING = /death|dead|fall/i;
/** The outermost skin of every bone (fourteen ways), in the bone's own space: what a lying body can rest on. */
function _bodyProbes(rest) {
  const g = rest.mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight, v = new THREE.Vector3(), out = [];
  const ways = [];
  for (const [x, y, z] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) ways.push(new THREE.Vector3(x, y, z), new THREE.Vector3(-x, -y, -z));
  const best = rest.bones.map(() => ways.map(() => ({ d: -Infinity, i: -1 })));
  for (let i = 0; i < P.count; i += 2) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (Wt.getComponent(i, c) > Wt.getComponent(i, k)) k = c;
    if (Wt.getComponent(i, k) < 0.6) continue;
    v.fromBufferAttribute(P, i);
    const B = best[J.getComponent(i, k)];
    for (let w = 0; w < ways.length; w++) { const d = v.dot(ways[w]); if (d > B[w].d) { B[w].d = d; B[w].i = i; } }
  }
  best.forEach((B, b) => { for (const i of new Set(B.map((e) => e.i))) if (i >= 0) { rest.mesh.getVertexPosition(i, v).applyMatrix4(rest.mesh.matrixWorld); out.push({ bone: rest.bones[b], p: rest.bones[b].worldToLocal(v.clone()) }); } });
  return out;
}
const SOLE_BONES = ['LeftFoot', 'LeftToeBase', 'LeftLeg', 'RightFoot', 'RightToeBase', 'RightLeg'];
function _groundClips(root, clips, rest) {
  if (!rest) return;
  // Probes: the sole vertices of each foot (the lowest 0.6 u of whichever leg
  // bones reach the ground), in the local space of the bone that carries them
  const probes = [];
  {
    const g = rest.mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight;
    const per = new Map();
    for (let i = 0; i < P.count; i++) {
      let k = 0;
      for (let c = 1; c < 4; c++) if (Wt.getComponent(i, c) > Wt.getComponent(i, k)) k = c;
      const bi = J.getComponent(i, k);
      if (!SOLE_BONES.includes(rest.names[bi])) continue;
      if (!per.has(bi)) per.set(bi, { min: Infinity, list: [] });
      const e = per.get(bi), y = P.getY(i) * KAIJU_SCALE;
      e.min = Math.min(e.min, y);
      e.list.push(i);
    }
    const v = new THREE.Vector3();
    for (const [bi, e] of per) {
      if (e.min > 3) continue;
      const low = e.list.filter((i) => P.getY(i) * KAIJU_SCALE < e.min + 0.6);
      const step = Math.max(1, Math.floor(low.length / 24));
      for (let n = 0; n < low.length; n += step) {
        rest.mesh.getVertexPosition(low[n], v).applyMatrix4(rest.mesh.matrixWorld);   // skinned (bind) world position
        probes.push({ bone: rest.bones[bi], p: rest.bones[bi].worldToLocal(v.clone()), i: low[n] });
      }
    }
  }
  const hips = rest.bones[rest.index.Hips];
  if (!probes.length || !hips) return;
  const body = clips.some((c) => DYING.test(c.name)) ? _bodyProbes(rest) : null;
  // The ground is the root's floor. The bind soles used to be the reference, but a Meshy
  // T-pose bind can stand its soles above the root (the tail hangs lowest), and the clips
  // then hover by that much.
  const ground = root.position.y;
  const mixer = new THREE.AnimationMixer(root);
  const v = new THREE.Vector3();
  for (const clip of clips) {
    const track = clip.tracks.find((t) => t.name === 'Hips.position');
    if (!track) continue;
    const action = mixer.clipAction(clip);
    action.play();
    const n = track.times.length, lift = new Float32Array(n);
    // (walking or standing, a foot is always on the ground: it is put there in every key, up or down. Ferrumaw, whose
    // feet hang on his shins, walked a metre over the street for half of each step)
    // (one that falls lies on the street with whatever part of it is lowest: the feet alone let a back sink in 7 u, or
    // left knees and shoulders hanging 3 u over it)
    const falls = DYING.test(clip.name), stands = falls || /walk|idle|alert/i.test(clip.name), feel = falls ? body : probes;
    let any = false, floor = Infinity;
    for (let k = 0; k < n; k++) {
      mixer.setTime(Math.min(track.times[k], clip.duration - 1e-4));
      hips.updateWorldMatrix(true, true);
      let sole = Infinity;
      // (standing: the skin as it is bent, not carried stiffly by one bone, which left two of them 0.6 u over the street)
      if (stands && !falls) { rest.mesh.skeleton.update(); for (const p of feel) sole = Math.min(sole, rest.mesh.getVertexPosition(p.i, v).applyMatrix4(rest.mesh.matrixWorld).y - ground); }
      else for (const p of feel) sole = Math.min(sole, v.copy(p.p).applyMatrix4(p.bone.matrixWorld).y - ground);
      const low = Math.min(0, sole);
      lift[k] = stands ? -sole : -low;
      floor = Math.min(floor, sole);
      if (low < -0.05) any = true;
    }
    action.stop();
    mixer.uncacheAction(clip);
    if (stands) { for (let k = 0; k < n; k++) track.values[k * 3 + 1] += lift[k] / rest.unit; continue; }
    if (!any) {
      if (floor > 0.3) for (let k = 0; k < n; k++) track.values[k * 3 + 1] -= floor / rest.unit;
      continue;
    }
    // Soften the correction (a per-key clamp alone makes the hips judder)
    const out = track.values;
    for (let k = 0; k < n; k++) {
      const a = lift[Math.max(0, k - 1)], b = lift[k], c = lift[Math.min(n - 1, k + 1)];
      out[k * 3 + 1] += Math.max(b, (a + 2 * b + c) / 4) / rest.unit;
    }
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  // Back to the bind pose the caller captured
  for (let i = 0; i < rest.bones.length; i++) { rest.bones[i].position.copy(rest.lp[i]); rest.bones[i].quaternion.copy(rest.lq[i]); }
  root.updateMatrixWorld(true);
}
