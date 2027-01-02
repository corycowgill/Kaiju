// Build stamp for the on-page console (visible via ?debug in the URL).
console.info('[KAIJU HAVOC] build', '1.42.0', new Date().toISOString());
window.__dbg && window.__dbg('DBG · game.js module starting');
import * as THREE from 'three';
import { LoneSoldier, loadLoneView } from './loneSoldier.js';
import { firstPersonEnvironment, lightFirstPerson, followSoldierShadow, applyEnvironmentStrength, soldierSunExposure } from './firstPersonLighting.js';
import { resolveStructureContact, obbTouch, obbPush } from './buildingCollision.js';
import { StructureRayQuery, cameraFollowAlpha } from './structureRayQuery.js';
import { createChaseCamera } from './chaseCamera.js';
window.__dbg && window.__dbg('DBG · three imported OK');
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { MONSTERS, buildKaiju, renderMonsterPreviews, rosterKeys, isHidden } from './monsters.js';
import { unlockFighter, wordWatch } from './secretFighters.js';
import { loadKaijuModel } from './kaijuLoader.js';
import { KaijuDuelRival, duelHealth, findDuelSpawns } from './kaijuDuel.js';
import { KaijuWrestling } from './kaijuWrestling.js';
import { breakMain, buildingParts, partGone, tearFacade, nearestStatue, stInnerView, Building, buildCity, setCityWater, spawnCars, keepTrafficNear, spawnCivilians, flushBodiesIM, loadBuildingTemplates, missingModels, readBuildingsAhead, loadDebrisTemplates, loadTreeTemplates, loadPedestrianTemplates, loadCarTemplates, loadLevelData, releaseLevels, flushPendingGLBBuildings, enableKTX2, cullRubble, stageDestruction, makeRubbleChunk, nearestPiece, forEachPieceNear, rubbleTouched, markRubbleDirty, forgetPieceKeys, forEachCarMaterial, streetPoints, standCar } from './city.js';
import { setSnow, dressSnow, snowMaterial } from './levels/winterSnow.js';
import { WINTER_LOOK } from './levels/chicagoWinter.js';
import { createKaijuCam } from './kaijuCam/kaijuCam.js';
import { createFpArms } from './firstPerson.js';
import { Tank, Helicopter, Mech, Jet, Artillery, Soldier, BossMech, Dreadnought, BOSS_GLOW_COLOR, hasSoldiers, loadEnemyTemplates, cullMilitary, wakeUnit } from './enemies.js';
import { createFlight, pickFlingYaw } from './flungWreck.js';
import { nearestParked } from './propFall.js';
import { createGrabThrow, GRAB } from './grabThrow.js';
import { createFirstStreet } from './firstStreet.js';
import { nearestRubbleHeap } from './rubbleHeap.js';
import { prepareMilitaryNavigation, roofAt, updateStreetFlow } from './militaryMotion.js';
import { updateContactShadows, stageContactShadow } from './contactShadow.js';
import * as legacyEffects from './effects.js';
import {
  Effect, finishEffect, makeExplosion, makeSparks, makeShockwave,
  makeMuzzleFlash, makeSmokePuff, makeBeam, makeHitPulse, makeSmokeColumn,
  makeChainLightning, makeMissileSwarm,
  makeTailSweep, makeAfterburnerTrail, makeDustBurst,
  makeSoundWaveRings, makeBreathCone, makeWindStreaks,
  makeMissileLaunchFlash,
} from './effects.js';
import { Pickup, rollDrop } from './pickups.js';
import audio from './audio.js';
import { matterShape, matterShapes } from './powerMatter.js';
import { initAssetCache, getCacheStats, disposeInstance, markShared, reportLoadError, warnOnce, onGLBParsed, canonMaterialMaps, unpackTexture, prefetch, freshPatience, busyFor, serverBusy } from './assetCache.js';
import { QUALITY, Q_HIGH, Q_MED, Q_LOW, isMobile, QUALITY_PROFILE, GLB_CONTENT, LEGACY_VFX, setQualityAndReload } from './quality.js';
import { batchCars, batchMovers, resetMoverBatches } from './carBatch.js';
import { cutLightCost, installFastDraw, keepDrawList, quickStill } from './renderPerf.js';
import { createResolutionState, resolutionForFrame, stepOnlineFrame, frameSeconds } from './framePerformance.js';
import { fireAtomicBreath, updateAtomicBlasts, resetAtomicBlasts } from './atomicBlast.js';
import { addGroundCracks } from './groundCracks.js';
import { groundBlow, sameBlow, groundSkid, bodyFalls, lumpFalls } from './groundFall.js';
import { thrownAt, clodsAt } from './groundClods.js';
import { GroundDamage } from './groundDamage.js';
import { burstAt, LIVE } from './groundPools.js';
import { carWrecks, tickCarGround, clearWrecks } from './groundCars.js';
import { unitsOnGround } from './groundUnits.js';
import { standOn, tickStand, groundY, broken } from './groundStand.js';
import { GroundPrints } from './groundPrints.js';
import { feetOf } from './kaijuFeet.js';
import { createClimb, shapeFrom, boxShape } from './miniClimb.js';
import { MINI, MINI_SIZE, MINI_DAMAGE, MINI_PACE, MINI_REACH, miniWorld, miniOf } from './miniKaiju.js';
import { KAIJU_POWERS, bigLens, spawnKaijuPower, spawnPowerAftermath, spawnPowerAccent, spawnPowerStomp, stompFront, updateKaijuPowers, resetKaijuPowers, liveKaijuPowers, stagePowerDecals, ensurePowerArt } from './kaijuPowers.js';
import { puffs, releasePowerPart, warmPowerPool } from './powerVfx.js';
import { bindWater, wadeSpeedMult, wadeSink, updateWading, footfall as waterFootfall, impact as waterImpact, boatSunk, waterDepth, riverDrop } from './waterPlay.js';
import { fxNear } from './fxBatch.js';
import vfx, { listBuilders, resetPooledLights, flipbookWarmMeshes, effectTextures, flipbooksReady, askFlipbooks, emitParticles as _vfxEmit, tickParticles as _vfxTick, resetParticles, setParticleRecorder, warnMark, landingMark, landingClock, landingDone, shellCore } from './vfx.js';
import { emitGrit, tickGrit, resetGrit, setGritRecorder } from './grit.js';
import { createLocalMatch } from './localMultiplayer.js';
import { createOnlineUI } from './online/ui.js';
import { createOnlineHost } from './online/host.js';
import { createOnlinePresentation } from './online/presentation.js';
import { frameLocalPlayers, constrainLocalPosition } from './localCamera.js';
import { createWrestling } from './wrestling/index.js';
import { POWERS } from './wrestling/fighter.js';
import { createAchievementTracker } from './achievements.js';
import { createAchievementUI } from './achievementUI.js';
import { createChampionshipTour } from './championshipTour.js';
import { createChampionshipTourUI } from './championshipTourUI.js';
import { playerProfiles, playerStorage } from './playerStorage.js';
import { i18n } from './i18n.js';
import { installLocalizationDOM } from './i18nDOM.js';
import { createPlayerHistory } from './playerHistory.js';
import { createPlayerProfilesUI } from './playerProfilesUI.js';
import { createControls, keyLabel, TOUCH_SCALE } from './controls.js';
import { createControlsUI, renderDeviceCard, renderMenuPanel } from './controlsUI.js';
import { createSettings } from './settings.js';
import { createSettingsUI } from './settingsUI.js';
import { createHavocChallenges, CHALLENGE_NAMES } from './havocChallenges.js';
import { wavePlan, placeGroup, pickAxis, AIR_KINDS } from './waveDirector.js';
import { VARIANT_CLASSES } from './enemyVariants.js';
import { createHavocMeta, PERKS, FINAL_WAVE, threatStage, stageStarts, eliteCount, dnaForRun, HAVOC_LEVELS, havocLevel, POWER_WAVES, powerAwake, powersWaking, createWreckRage, ARMY_RAGE, ORB_RAGE } from './havocRun.js';
import { createHavocChallengesUI } from './havocChallengesUI.js';
import { createHavocChallengeMode, missionClock } from './havocChallengeMode.js';
import { prebakeAnims } from './wrestling/anims.js';
import { COMBO, createCombo, createHitStopBudget, createHitReact, attackKind, targetClass, impactMaterial, isArmored } from './meleeCombo.js';
import { prebakeMeleeClips, playMeleeSwing, applyHitTilt } from './meleeAnims.js';
import { loopAct, prebakeActs, playAct, breathMouth, aimHead, twistSpine, unpose, sweepTurn, diesOnItsFace, LEAP, DASH, SWEEP } from './kaijuActs.js';
import { createScorePops } from './hitFeedback.js';
import { createBashes } from './buildingBash.js';
import { BURN, BURN_SHARE, wrapAngle, turnBeam, createContacts } from './beamSweep.js';
import { matchVoiceIds } from './wrestling/commentary.js';
import { isQuietPlace } from './quietPlaces.js';
import { placeTitle } from './placeNames.js';
import { lightShaftMaterial } from './lightShaft.js';
import { DC_LOOK } from './levels/dcLook.js';
import { NYC_LOOK } from './levels/nycLook.js';
import { SEATTLE_LOOK } from './levels/seattleLook.js';
import { SF_LOOK } from './levels/sfLook.js';
import { TOKYO_LOOK } from './levels/tokyoLook.js';
import { padFamily, setPadFamily, onPadFamily, padName, PAD_KEY } from './padGlyphs.js';
import { cullFestivalCrowd, loadFestivalPeople, festivalTapeTargets } from './levels/festivalPeople.js';
/** The audience of a title match is the festival's people (chicago_arena.js): fetched before the ring is built.
 *  A failed fetch is not the end of the match: the box people stand in. */
async function _loadRingAudience(level) {
  if (!GLB_CONTENT || _runModeId(level) !== 'wrestling') return;
  try { await loadFestivalPeople(); } catch (e) { console.info('[arena] the audience models did not load; the box people stand in:', e && e.message ? e.message : e); }
}
import { lookData, initLook, bindLook, setLookLevel, updateLook, buildLookMap, tagLookScene, styleKaiju, makeLookSky, resetLookClock, lookSunDir, lookSunUp, withLookEnvSky, setLookDip, setKaijuGlow } from './look.js';
i18n.bindStorage(playerStorage);
// The player's key / button bindings (controls.js; remapped on the CONTROLS screen)
const controls = createControls(playerStorage);
// Game settings (settings.js; edited on the SETTINGS screen). Commentary defaults to the
// old kh_vo switch for players who had turned it off before settings existed.
const settings = createSettings(playerStorage, { commentary: (() => { try { return localStorage.getItem('kh_vo') !== '0'; } catch { return true; } })() });
installLocalizationDOM(i18n);
let localMatch = null;
let tutorialRun = false; // a Title Match training session (PLAYERS: Training): wrestling/tutorial.js
let onlineSession = null;
let _onlineInputBlocked = false;
const localSeatPoint = new THREE.Vector3();
window.__dbg && window.__dbg('DBG · all imports OK');

const galleryDialog = document.getElementById('model-gallery');
let openModelGallery;
document.getElementById('galleryBtn').addEventListener('click', async () => {
  galleryDialog.showModal();
  try {
    if (!openModelGallery) {
      const { createModelGallery } = await import('./modelGallery.js');
      openModelGallery ??= createModelGallery(galleryDialog);
    }
    if (galleryDialog.open) openModelGallery();
  } catch (error) {
    galleryDialog.querySelector('#gallery-status').textContent = 'The 3D gallery could not open.';
    console.warn('Gallery unavailable', error);
  }
});


// ------------------------- High score (localStorage) -------------------------
const HIGH_SCORE_KEY = 'kaiju_highscore';
function getHighScore() {
  try { return parseInt(playerStorage.getItem(HIGH_SCORE_KEY) || '0', 10) || 0; } catch { return 0; }
}
function trySetHighScore(s) {
  try {
    const cur = getHighScore();
    if (s > cur) { playerStorage.setItem(HIGH_SCORE_KEY, String(s)); return true; }
  } catch {}
  return false;
}

// ------------------------- Level select -------------------------
// ?level= wins (testing), then the saved menu pick, then the first city here. The menu lists
// the cities in this object's order.
const LEVELS = {
  chicago: { name: 'CHICAGO', short: 'CHICAGO', jp: 'シカゴ', tag: 'GOLDEN HOUR · THE LOOP', h2: 'CHICAGO DESTRUCTION', h2jp: 'シカゴ破壊', arena: true, data: true, title: 'CHICAGO HEAVYWEIGHT TITLE' },
  nyc: { name: 'NEW YORK CITY', short: 'NYC', jp: 'ニューヨーク', tag: 'AFTERNOON · MIDTOWN MANHATTAN', h2: 'NEW YORK CITY DESTRUCTION', h2jp: 'ニューヨーク破壊', arena: true, data: true, title: 'NEW YORK HEAVYWEIGHT TITLE' },
  tokyo: { name: 'TOKYO', short: 'TOKYO', jp: '東京', tag: 'NEON DUSK · TOKYO BAY', h2: 'TOKYO DESTRUCTION', h2jp: '東京破壊', arena: true, data: true, title: 'TOKYO HEAVYWEIGHT TITLE' },
  seattle: { name: 'SEATTLE', short: 'SEATTLE', jp: 'シアトル', tag: 'LATE AFTERNOON · ELLIOTT BAY', h2: 'SEATTLE DESTRUCTION', h2jp: 'シアトル破壊', arena: true, data: true, title: 'SEATTLE HEAVYWEIGHT TITLE' },
  sf: { name: 'SAN FRANCISCO', short: 'SF', jp: 'サンフランシスコ', tag: 'MORNING · SAN FRANCISCO BAY', h2: 'SAN FRANCISCO DESTRUCTION', h2jp: 'サンフランシスコ破壊', arena: true, data: true, title: 'SAN FRANCISCO HEAVYWEIGHT TITLE' },
  dc: { name: 'WASHINGTON DC', short: 'DC', jp: 'ワシントン', tag: 'LATE MORNING · THE NATIONAL MALL', h2: 'WASHINGTON DC DESTRUCTION', h2jp: 'ワシントン破壊', arena: true, data: true, title: 'NATIONAL MALL HEAVYWEIGHT TITLE' },
  // A stage of its own on the menu over a city that is there already (base): everything but the menu, the light and the snow
  // knows it as 'chicago' (world.level; world.stage is this key). On show with Santa: in the season, or once he is found
  chicago_winter: { base: 'chicago', winter: true, name: 'WINTER CHICAGO', short: 'WINTER', jp: '冬のシカゴ', tag: 'SNOWY DUSK · THE LOOP', h2: 'WINTER CHICAGO DESTRUCTION', h2jp: '冬のシカゴ破壊', arena: true, data: true, title: 'CHICAGO HEAVYWEIGHT TITLE' },
  // The first visit's stage (firstStreet.js): a few blocks of the real Loop (tools/build_first_map.mjs), the first of every
  // address nobody has been to. Not on the menu: index.html decides (window.__taste), and it ends in a reload of the page
  // The test range (levels/range.js): twenty of Chicago's towers on bare ground, no army, nothing to win. Not on the menu
  // unless it was asked for: ?range=1, or RANGE typed there
  first: { base: 'chicago', first: true, name: 'CHICAGO', short: 'CHICAGO', jp: 'シカゴ', tag: 'THE FIRST STREET', h2: 'CHICAGO DESTRUCTION', h2jp: 'シカゴ破壊', arena: false, data: true, title: '' },
  range: { base: 'chicago', range: true, name: 'TEST RANGE', short: 'RANGE', jp: 'テスト', tag: 'TWENTY TOWERS · NO ARMY', h2: 'TEST RANGE', h2jp: 'テスト', arena: false, data: true, title: '' },
};
/** The city under a stage: its models, layout, traffic, place names, records. */
const _base = (lv) => LEVELS[lv]?.base || lv;
const _RANGE_ASKED = /[?&]range=1\b/.test(location.search);
const _onRange = () => !!LEVELS[world.stage]?.range;
const _FIRST = !!window.__taste?.on; if (_FIRST) window.__taste.wake?.(); // (this page is the first visit's street, from its start to its end)
const _onFirst = () => !!LEVELS[world.stage]?.first;
/** The name a stage's map and models go by in city.js: the city's, or the piece of it that a first visit plays. */
const _mapOf = (lv) => (LEVELS[lv]?.first ? 'first' : _base(lv));
const _stageOpen = (lv) => !LEVELS[lv].winter || !isHidden('santa');
// data: built from a map layout (src/levels/<level>.js): GLB buildings on
// every tier, the look layer, open water, explicit bounds and spawns
const _dataLevel = (lv) => !!(LEVELS[lv] && LEVELS[lv].data);
// The game mode a run on `level` plays: 'waves', the city-destruction loop
// (Kaiju Havoc, and the classic city that VS and Lone Soldier play on), or
// 'wrestling', the Title Match, picked from the menu's MODE list
// (?mode=wrestling preselects it) and staged only on a level with an arena.
function _runModeId(level) {
  const pick = document.getElementById('game-mode');
  const title = pick ? pick.value === 'title' : /[?&]mode=wrestling\b/.test(location.search);
  return (title || (pick?.value === 'vs' && (onlineSession || document.getElementById('match-players')?.value === 'local'))) && LEVELS[level] && LEVELS[level].arena ? 'wrestling' : 'waves';
}
const LEVEL_KEY = 'kaijuLevel';
function _detectLevel() {
  if (_FIRST) return 'first';
  if (_RANGE_ASKED) return 'range';
  const m = location.search.match(/[?&]level=(\w+)/);
  if (m && LEVELS[m[1]]) return m[1];
  try {
    const saved = playerStorage.getItem(LEVEL_KEY);
    if (saved && LEVELS[saved]) return saved;
  } catch (e) { /* storage blocked: default */ }
  return Object.keys(LEVELS)[0];
}
let selectedLevel = _detectLevel();
function _setLevel(level) {
  if (!LEVELS[level]) return;
  selectedLevel = level;
  try { playerStorage.setItem(LEVEL_KEY, _base(level)); } catch (e) { /* not persisted */ }
  _syncDeployment();
}

// Mobile + quality flags now live in src/quality.js so the VFX manager and
// any future module can read the same source of truth.
if (isMobile) document.body.classList.add('mobile');
// Touch controls / touch HUD layout: phones, plus any coarse-pointer device
// that isMobile leaves on the desktop quality path (iPadOS reports a Mac UA).
const touchUI = isMobile || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
if (touchUI) document.body.classList.add('touch');
console.info('[KAIJU HAVOC] quality tier =', QUALITY);
// Highlight the active quality pick on the title screen.
{
  const pick = document.querySelector(`#quality-picker a[href="?q=${QUALITY}"]`);
  if (pick) { pick.classList.add('on'); pick.setAttribute('aria-current', 'true'); }
}
// Persist the choice (localStorage) so it sticks across visits. The picker
// is also cloned into the pause sheet so phones (no title screen mid-run)
// can switch tiers; tick() shows the sheet only while paused.
const _pauseMenu = document.getElementById('pause-menu');
(() => {
  const src = document.getElementById('quality-picker');
  const slot = document.getElementById('pause-quality-slot');
  if (!src || !slot) return;
  const el = src.cloneNode(true);
  el.id = 'quality-picker-pause';
  slot.appendChild(el);
})();
let _qualityArmed = null, _qualityArmT = 0;
document.querySelectorAll('#quality-picker a, #quality-picker-pause a').forEach((a) => {
  const pick = (e) => {
    e.preventDefault();
    const tier = a.getAttribute('href').replace('?q=', '');
    if (tier === QUALITY) return; // (the one it runs at: pressing it in the pause sheet threw the run away for nothing, unasked)
    // In the pause sheet the run would be thrown away by the reload: the first press only warns
    // (the sheet's hint line says what will happen), a second press of the same tier within 4 s goes
    if (a.closest('#quality-picker-pause') && state.kaiju && !state.gameOver && tier !== QUALITY) {
      const now = performance.now();
      if (_qualityArmed !== tier || now - _qualityArmT > 4000) {
        _qualityArmed = tier; _qualityArmT = now;
        document.querySelectorAll('#quality-picker-pause a').forEach((x) => x.classList.toggle('armed', x === a));
        const hint = document.querySelector('#pause-menu .sheet-hint');
        if (hint) { hint.dataset.idle ??= hint.textContent; hint.textContent = `PRESS ${tier.toUpperCase()} AGAIN TO RELOAD · THIS RUN ENDS`; hint.classList.add('warn'); }
        return;
      }
    }
    _reloadAt(tier);
  };
  a.addEventListener('click', pick);
  a.addEventListener('touchend', pick);
});
// The upgrade picker also sets state.paused; the sheet stays out of its way.
let _pauseMenuShown = false;
function _syncPauseMenu() {
  const show = !!(state.paused && state.kaiju && !state.gameOver && !state.upgradePending);
  if (!_pauseMenu || show === _pauseMenuShown) return;
  _pauseMenuShown = show;
  _qualityArmed = null;
  document.querySelectorAll('#quality-picker-pause a.armed').forEach((x) => x.classList.remove('armed'));
  { const hint = document.querySelector('#pause-menu .sheet-hint'); if (hint && hint.dataset.idle) { hint.textContent = hint.dataset.idle; hint.classList.remove('warn'); } }
  // (keys / pad: the cursor starts on RESUME)
  _menuPad.focused = show ? 0 : -1;
  // (after this frame: the sheet is shown below, and only a shown button is a target)
  if (show) requestAnimationFrame(() => _setFocus(_sheetTargets(), _menuPad.focused)); else _setFocus(_sheetTargets(true), -1);
  _pauseMenu.classList.toggle('hidden', !show);
}
/** Pause / resume from Esc, the HUD menu button, the sheet or a gamepad's Start. */
function togglePause(on = !state.paused) {
  if (state.upgradePending || state.gameOver) return;
  if (!on && localMatch?.missing.length) { toast('RECONNECT THE MISSING CONTROLLER TO RESUME', 'bad'); return; }
  localMatch?.suppress();
  clearRunInput();
  // (slow motion and the freeze of a blow run on the wall clock: they wait through the pause)
  const now = performance.now();
  if (on && !state.paused) _pausedAt = now;
  else if (!on && state.paused && _pausedAt && !onlineSession) { // (an online match runs on under the menu)
    const away = now - _pausedAt;
    if (state.slowMoUntil > _pausedAt) state.slowMoUntil += away;
    if (_hitStopUntil > _pausedAt) _hitStopUntil += away;
  }
  state.paused = on;
  if (on) document.exitPointerLock?.();
}
let _pausedAt = 0, _lockLostAt = -1e9;
// The browser takes the pointer back on Esc (and when the window loses it) and may not pass the key
// on: the run went on with a free cursor until Esc was pressed again. Losing the pointer pauses.
document.addEventListener('pointerlockchange', () => {
  // (a request still under way when a hand of cards or the menu came up: the cards could not be clicked)
  if (document.pointerLockElement && state.kaiju && (state.paused || state.gameOver || state.upgradePending)) { document.exitPointerLock?.(); return; }
  if (document.pointerLockElement || !state.kaiju || state.paused || state.gameOver || state.upgradePending || _startingGame) return;
  _lockLostAt = performance.now();
  togglePause(true);
});

function updateOrientationClass() {
  if (!isMobile) return;
  document.body.classList.toggle('portrait', window.innerHeight > window.innerWidth);
}
updateOrientationClass();
window.addEventListener('orientationchange', updateOrientationClass);
window.addEventListener('resize', updateOrientationClass);

// ------------------------- Setup -------------------------
const game = document.getElementById('game');
// Phase 8: pixel ratio + shadow toggle keyed off the QUALITY tier.
//
// Render profile per platform x tier. Desktop values are unchanged from
// before; mobile MED/HIGH now get post (bloom + vignette/grade, no CA /
// grain / god rays), a single tight kaiju shadow map and a dynamic pixel
// ratio instead of the old "no post, no shadows, PR 0.75" path.
const RP = isMobile ? {
  pr:        Q_HIGH ? 1.5  : (Q_MED ? 1.25 : 0.75),
  prMin:     Q_HIGH ? 1.0  : (Q_MED ? 0.85 : 0.6),   // dynamic-res floor
  post:      !Q_LOW,
  bloomScale: Q_HIGH ? 1.0 : 0.5,                    // of CSS size
  cine:      !Q_LOW,
  cineCA: false, cineGrain: false, godRays: false,
  shadows:   !Q_LOW,
  shadowMap: Q_HIGH ? 1024 : 512,
  shadowHalf: 48,                                    // tight frustum (u)
  shadowType: THREE.PCFShadowMap,
  shadowEvery: 2,                                   // shadow map refresh interval (frames)
  // Phones: only the kaiju and the big enemies (Mech, BossMech) cast: they're
  // marked with this layer and restrictShadowCasters() turns castShadow off
  // on the rest (the shadow pass drew ~88 building tiles per update for
  // shadows inside a +-48u window). Buildings still receive.
  shadowCasterLayer: 5,
  carFar: 180, civFar: 90,                           // movers not drawn past this camera distance (u)
  bloomMips: 3,                                      // UnrealBloomPass levels (desktop: three's 5)
  neon:      Q_HIGH ? 3 : 2,
  dynRes:    true,
} : {
  pr:        Q_HIGH ? 1.5 : (Q_MED ? 1.25 : 1.0),
  prMin:     1.0,                                 // dynamic-res floor
  post:      true,
  bloomScale: 0.5,
  cine:      !Q_LOW,
  cineCA: true, cineGrain: true, godRays: true,
  shadows:   Q_HIGH,
  shadowMap: Q_HIGH ? 2048 : 1024,
  shadowHalf: 112,
  shadowType: THREE.PCFSoftShadowMap,
  shadowEvery: 2,
  neon:      Q_HIGH ? 3 : (Q_MED ? 3 : 4),   // MED was 5 (+3 pool = 10 lights > HIGH's 8)
  msaa:      Q_HIGH ? 4 : 0,                 // samples a pixel in the scene's target
  dynRes:    true,
};
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    // (the first visit: made by the page while this file was still on its way)
    ...(window.__taste?.gl ? { canvas: window.__taste.canvas, context: window.__taste.gl } : {}),
    // Off on every tier: every tier that could afford MSAA renders through
    // the post composer, whose render targets are not multisampled, so
    // the default-framebuffer MSAA only antialiased the final full-screen
    // blit (no visual gain) while costing ~100-150 MB + a resolve/frame.
    antialias: false,
    // Mobile keeps 'default': on iOS 'high-performance' only matters on
    // dual-GPU Macs, and on Android it can pin the big cores / heat up.
    powerPreference: isMobile ? 'default' : 'high-performance',
    preserveDrawingBuffer: false,
  });
} catch (e) {
  document.body.innerHTML = '<div style="color:#fff;text-align:center;padding:20%;font-family:sans-serif;">' +
    '<h2>WebGL Not Available</h2><p>This game requires WebGL support.</p></div>';
  throw e;
}
const _fastDraw = installFastDraw(renderer, lookData, !isMobile);
const QUALITY_PR = RP.pr;
// Current (possibly dynamically lowered) pixel ratio; see _dynResTick.
let _curPR = Math.min(window.devicePixelRatio, QUALITY_PR);
renderer.setPixelRatio(_curPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = RP.shadows;
renderer.shadowMap.type = RP.shadowType;
// The shadow pass (~100 instanced-building depth draws on desktop HIGH, and
// a full scene traversal) re-renders every RP.shadowEvery frames instead of
// every frame (see tick). Its casters are static buildings plus the kaiju;
// the light matrix only changes when the map re-renders, so the map and
// its lookup stay consistent and a moving kaiju's shadow trails by at most
// one frame.
if (RP.shadowEvery > 1) renderer.shadowMap.autoUpdate = false;
let _shadowFrame = 0;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
game.appendChild(renderer.domElement);
// The shared look layer (look.js) patches three's shader chunks: before any
// material compiles. Phone LOW runs it without the city map; tiers without a
// shadow map get the kaiju's shadows analytically.
cutLightCost();
initLook({
  q: isMobile ? (Q_LOW ? 0 : 1) : (Q_HIGH ? 2 : 1),
  blob: !RP.shadows,
  mapSize: isMobile ? 512 : 1024,
  mapBudget: isMobile ? 16000 : 60000, // map texels re-swept per frame while it updates
});

// Every parsed GLB's textures are queued for upload: drained while START
// loads (behind the loading bar) and, in play, by tick() on a ~4 ms
// per-frame budget; _preuploadTextures flushes what is left before the
// first gameplay frame.
const _TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'envMap'];
const _texQueue = new Set();
const _ANISO = isMobile ? 1 : Math.min(Q_HIGH ? 8 : Q_MED ? 4 : 1, renderer.capabilities.getMaxAnisotropy());
onGLBParsed((root) => {
  root.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      for (const k of _TEX_KEYS) {
        const t = m[k];
        if (!t || !t.isTexture) continue;
        _texQueue.add(t);
        // (no model's texture ever moves: its matrix is worked out here, not at every change of material. One that is to
        // move sets matrixAutoUpdate again; a clone takes the flag with it)
        if (t.matrixAutoUpdate) { t.updateMatrix(); t.matrixAutoUpdate = false; }
      }
      // (a street of facades is seen at a slant: without this they smear a few houses on)
      if (_ANISO > 1) for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k] && m[k].isTexture && m[k].anisotropy < _ANISO) m[k].anisotropy = _ANISO;
    }
  });
});

// Any material built after load gets the shared texture slots (see
// canonMaterialMaps) on its first draw: Mesh.onBeforeRender runs before three
// picks the program.
// Also: three draws a transparent DoubleSide material in two passes (back
// faces, then front), flipping material.side with needsUpdate each time, so
// its program is re-resolved twice every frame (the fest beams, the shock
// rings and most effects). Where the passes' order can't change the result
// they draw in one: additive blending without depth writes (the sum
// commutes), or a flat geometry (each pixel sees only one side of it).
const _FLAT = new Set(['PlaneGeometry', 'RingGeometry', 'CircleGeometry']);
function _prepMaterial(m, geometry) {
  canonMaterialMaps(m);
  if (!m || !m.transparent || m.side !== THREE.DoubleSide) return;
  const u = m.userData;
  if (u.onePass === undefined) {
    u.onePass = m.forceSinglePass ? 'own' : (m.blending === THREE.AdditiveBlending && !m.depthWrite) ? 'add'
      : (geometry && _FLAT.has(geometry.type)) ? 'flat' : 'no';
    if (u.onePass === 'add' || u.onePass === 'flat') m.forceSinglePass = true;
  } else if (u.onePass === 'flat' && geometry && !_FLAT.has(geometry.type)) {
    u.onePass = 'no'; m.forceSinglePass = false; // also drawn on a solid shape: back to two passes
  }
}
THREE.Mesh.prototype.onBeforeRender = function (r, s, c, geometry, material) { _prepMaterial(material, geometry); };
function _drainTexQueue(budgetMs) {
  const t0 = performance.now();
  for (const t of _texQueue) {
    _texQueue.delete(t);
    try { renderer.initTexture(t); } catch (e) { /* uploads on first use instead */ }
    if (performance.now() - t0 > budgetMs) break;
  }
}

// iPhone Safari drops the WebGL context under memory pressure (unified
// memory, ~1-1.5 GB per tab). Instead of a frozen black canvas: tell the
// player, then reload -- on phones one tier lower (MED -> LOW = procedural
// city), on desktop at the same tier (a GPU reset, not a budget problem).
// A per-session counter stops a reload loop if it keeps happening.
// Desktop: GPU-compressed (KTX2/Basis) building textures, ~1/4 the VRAM of
// the JPEG copies. Phones keep their 512px JPEG copies (assets/m/).
if (!isMobile) enableKTX2(renderer);

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  let losses = 0;
  try {
    losses = (+sessionStorage.getItem('kaijuCtxLost') || 0) + 1;
    sessionStorage.setItem('kaijuCtxLost', String(losses));
  } catch (err) { /* storage blocked */ }
  if (losses > 2) { toast('GRAPHICS CRASHED · TRY GRAPHICS: LOW', 'bad'); return; }
  const next = isMobile ? (Q_HIGH ? 'med' : 'low') : QUALITY;
  toast(isMobile ? `OUT OF GRAPHICS MEMORY · RELOADING ON ${next.toUpperCase()}` : 'GRAPHICS RESET · RELOADING', 'bad');
  setTimeout(() => _reloadAt(next), 1800);
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x281a30);
// Initialize the VFX manager and populate its named-effect registry.
// All current upgrades are pure THREE.ShaderMaterial builders; init/tick
// are no-ops today but the integration is wired up for future per-frame
// VFX state (particle systems, etc).
vfx.init(scene, renderer);
vfx.registerAllBuilders(legacyEffects);
// Phase 6: exponential fog matched to the sunset palette. Distance buildings
// fade smoothly into haze instead of popping at a linear cut. Density tuned
// so things ~150u away stay readable but the city horizon dissolves.
// Desaturated dusk purple-blue (was saturated magenta 0x4a1a3a @ 0.0042,
// which tinted every surface pink and flattened the city).
scene.fog = new THREE.FogExp2(0x3a3048, 0.0032);

const camera = new THREE.PerspectiveCamera(settings.get('fov'), window.innerWidth / window.innerHeight, 0.5, 2000);

// Opaque draw order (desktop). three sorts the opaque list by material id
// first and depth second, so the city's ~75 materials drew in effectively
// random depth order: every pixel ran the full PBR shader 2.3-3.5 times in
// the opaque pass (measured headless, 4 headings). Desktop GPUs reject
// fragments behind what is already in the depth buffer before shading them
// (early-z), so the near objects now go first, front to back: ~18% fewer
// shaded fragments in Tokyo (13-25% by heading), ~7% in Chicago, same image
// (the depth test decides what is visible either way; 0-3 of 518k pixels
// differed, on faces that coincide). The rest keeps three's material order,
// so material switches go ~75 -> ~140 instead of ~4.5x for a full depth sort.
// City-spanning meshes (merged street strips, global window/body IMs) stay
// in material order (their depth is meaningless), and so do flat ones (see
// _isFlat). renderOrder groups (ground, sky, VFX) are untouched. Phones keep
// three's order: tile-based mobile GPUs remove hidden fragments in hardware,
// so there it would only add CPU work (~0.5 ms/frame of sort + switches).
const _NEAR_DRAW = 120;    // u: camera distance of the front-to-back band
const _NEAR_MAX_R = 150;   // u: bounding radius above which a mesh is city-spanning
// NDC depth of _NEAR_DRAW (render items carry NDC z): perspective z_ndc(d)
const _nearZ = (camera.far + camera.near) / (camera.far - camera.near)
  - 2 * camera.far * camera.near / ((camera.far - camera.near) * _NEAR_DRAW);
// Flat meshes (ground layers: paths, pads, lot and festival floors) stay in
// material order too: stacked a few cm apart, their pixel ties must resolve
// in a fixed order, or they could shimmer as the camera moves. Measured once
// per object (world-space bounding box height).
const _flatCache = new WeakMap();
const _flatBox = new THREE.Box3();
function _isFlat(o, g) {
  let f = _flatCache.get(o);
  if (f === undefined) {
    if (o.isSkinnedMesh) f = false;
    else {
      if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); _flatBox.copy(o.boundingBox); }
      else { if (!g.boundingBox) g.computeBoundingBox(); _flatBox.copy(g.boundingBox); }
      _flatBox.applyMatrix4(o.matrixWorld);
      f = !(_flatBox.max.y - _flatBox.min.y >= 0.5); // (an empty box counts as flat)
    }
    _flatCache.set(o, f);
  }
  return f;
}
// Only instanced tiles (buildings, trees, props, traffic) and skinned meshes
// (kaiju, mechs, pedestrians) are depth-sorted: that is where the overdraw
// was. Plain merged meshes (festival stages, signs) can carry faces that
// coincide with another mesh's; they keep the fixed material order.
function _nearItem(it) {
  if (!(it.z < _nearZ)) return false;
  if (!it.object.isInstancedMesh && !it.object.isSkinnedMesh) return false;
  if (it.object.userData.stShared && it.object.userData.structId > 1) return false; // (loose pieces: by material, hundreds of them share a few)
  const bs = it.object.boundingSphere || it.geometry.boundingSphere;
  return !!bs && bs.radius < _NEAR_MAX_R && !_isFlat(it.object, it.geometry);
}
function _sortKeys(it, f) {
  it.sortFrame = f; it.near = _nearItem(it);
  it.band = it.near ? Math.floor(Math.log2(1 / Math.max(1e-6, 1 - it.z)) * 1.7) : 0;
  const p = renderer.properties.get(it.material).currentProgram;
  it.prog = p ? p.id : -1;
}
function _opaqueSort(a, b) {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
  if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  // (asked once per item and frame: a sort of 700 compares some 6,000 pairs)
  const f = renderer.info.render.frame; // (renderer.info: three makes a new one when a lost context comes back)
  if (a.sortFrame !== f) _sortKeys(a, f);
  if (b.sortFrame !== f) _sortKeys(b, f);
  const an = a.near, bn = b.near;
  if (an !== bn) return an ? -1 : 1;
  // (front to back by bands, each half as far again as the last: near enough to hide what is behind. Within a band by
  // shader: a change of shader sends everything the lights are, and strictly by distance it changed at every other tile)
  if (an && a.band !== b.band) return a.band - b.band;
  if (a.prog !== b.prog) return a.prog - b.prog;
  if (an && a.z !== b.z) return a.z - b.z;
  if (a.material.id !== b.material.id) return a.material.id - b.material.id;
  if (a.z !== b.z) return a.z - b.z;
  return a.id - b.id;
}
if (!isMobile) renderer.setOpaqueSort(_opaqueSort);

// Postprocessing pipeline:
//   RenderPass -> UnrealBloomPass -> OutputPass (tone-map + sRGB at the end).
// Bloom runs at half-res to keep mobile-class GPUs in the budget.
// Phase 1 of graphics plan: explicit OutputPass + sRGBColorSpace audit so the
// composer chain matches the colour pipeline regardless of pass order.
let composer = null;
let bloomPass = null;
let _bloomBase = 0, _bloomOut = -1; // (reduce flashing: the look's bloom strength and what was written)

// God rays at reduced resolution: the 12-tap radial blur toward the sun
// used to run per full-res pixel inside the cine pass. This pass renders
// it into a half-res target (it is a soft blur, so the upsample is not
// visible); the cine pass adds it back with one bilinear tap. No swap:
// the colour buffer passes through untouched.
class GodRayPass extends Pass {
  constructor(samples, scale) {
    super();
    this.needsSwap = false;
    this.scale = scale;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.uniforms = {
      tDiffuse: { value: null },
      sunPos:   { value: new THREE.Vector2(0.85, 0.62) },
      godStr:   { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 sunPos;
        uniform float godStr;
        varying vec2 vUv;
        void main() {
          if (godStr <= 0.0) { gl_FragColor = vec4(0.0); return; }
          vec2 toSun = sunPos - vUv;
          vec3 ray = vec3(0.0);
          float decay = 1.0;
          for (int i = 0; i < ${samples}; i++) {
            float t = float(i) / float(${samples});
            vec2 sampleUv = vUv + toSun * (t * 0.45);
            vec3 s = texture2D(tDiffuse, sampleUv).rgb;
            float lum = dot(s, vec3(0.299, 0.587, 0.114));
            // Shafts belong to the sun, not every explosion or beam pixel.
            // Bound HDR energy so a near-camera flash cannot wash out the city.
            float sunMask = 1.0 - smoothstep(.08, .32, distance(sampleUv, sunPos));
            ray += min(s, vec3(2.0)) * smoothstep(1.1, 2.0, lum) * decay * sunMask;
            decay *= 0.92;
          }
          ray /= float(${samples});
          gl_FragColor = vec4(ray * vec3(1.10, 0.85, 0.55) * godStr, 1.0);
        }
      `,
      depthTest: false, depthWrite: false,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  setSize(w, h) {
    this.dark = false;
    this.rt.setSize(Math.max(1, Math.round(w * this.scale)), Math.max(1, Math.round(h * this.scale)));
  }
  render(renderer, writeBuffer, readBuffer) {
    // No sun on screen: the target is black, and stays so until there is one
    const off = this.uniforms.godStr.value <= 0;
    if (off && this.dark) return;
    this.dark = off;
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.rt);
    this.fsQuad.render(renderer);
  }
  dispose() { this.rt.dispose(); this.material.dispose(); this.fsQuad.dispose(); }
}
// Post on desktop and on mobile MED/HIGH (mobile LOW renders direct).
if (RP.post) {
  composer = new EffectComposer(renderer);
  // Edges: the scene is drawn into a multisampled target (the canvas's own antialiasing never sees it: it only gets
  // the last full-screen pass). Taken off again on a machine that stays slow at its lowest resolution (_dynResTick).
  composer.renderTarget1.samples = composer.renderTarget2.samples = Math.min(RP.msaa || 0, renderer.capabilities.maxSamples || 0);
  composer.renderTarget1.stencilBuffer = composer.renderTarget2.stencilBuffer = true; // (the holes in the ground: groundView.js)
  // (three resolves depth and stencil along with the colour of a multisampled target; nothing reads them afterwards, and a
  // stencil resolve is known to go through the processor on Windows)
  { const gl = renderer.getContext(), blit = gl.blitFramebuffer; if (blit) gl.blitFramebuffer = function (a, b, c, d, e, f, g, h, mask, filter) { blit.call(gl, a, b, c, d, e, f, g, h, mask & gl.COLOR_BUFFER_BIT || mask, filter); }; }
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth * RP.bloomScale, window.innerHeight * RP.bloomScale),
    Q_HIGH ? 0.45 : (Q_MED ? 0.35 : 0.25), // restrained energy highlights
    Q_HIGH ? 0.25 : 0.22,                    // narrow halo preserves texture detail
    1.10                                     // ordinary smoke/white surfaces stay out of bloom
  );
  // Composer supplies drawing-buffer dimensions. Keep bloom at its existing
  // CSS-sized budget here, rather than allocating a full-sized target first
  // and immediately resizing it again in fitRenderer().
  // A pixel that is not a number (an effect's bad edge, a model's bad corner) is spread by the blur over the whole picture:
  // black. None of them goes into it
  {
    const m = bloomPass.materialHighPassFilter, a = 'vec4 texel = texture2D( tDiffuse, vUv );';
    if (m && m.fragmentShader.includes(a)) { m.fragmentShader = m.fragmentShader.replace(a, a + '\n\t\t\tif ( ! ( dot( abs( texel ), vec4( 1.0 ) ) < 1e6 ) ) texel = vec4( 0.0 );'); m.needsUpdate = true; }
    else console.warn('[bloom] its threshold shader has changed: no guard');
  }
  const resizeBloom=bloomPass.setSize.bind(bloomPass);
  bloomPass.setSize=(w,h)=>resizeBloom(w/_curPR*RP.bloomScale,h/_curPR*RP.bloomScale);
  composer.addPass(bloomPass);
  if (RP.bloomMips && RP.bloomMips < bloomPass.nMips) {
    // Phones: fewer blur levels (-2 levels x 2 draws). The composite still
    // reads all five targets, so the dropped levels' weights go to 0
    const bf = bloomPass.compositeMaterial.uniforms.bloomFactors.value;
    for (let i = RP.bloomMips; i < bloomPass.nMips; i++) bf[i] = 0;
    bloomPass.nMips = RP.bloomMips;
  }

  // Cinematic post pass: chromatic aberration, vignette, film grain,
  // god-ray sun shafts, and a synthwave-dusk colour grade. Runs in
  // linear-light space (before OutputPass) so grain blends with bloom
  // rather than being clamped post-tonemap. Strength tuned per quality
  // tier; LOW skips the pass entirely to keep the mobile budget.
  if (RP.cine) {
    const cineUniforms = {
      tDiffuse: { value: null },
      time:     { value: 0 },
      // Toned down from 0.55 / 0.045 / 0.0026: the old values made every
      // frame muddy and noisy and smeared thin geometry with colour fringes.
      vignette: { value: Q_HIGH ? 0.35 : 0.28 },
      grain:    { value: Q_HIGH ? 0.018 : 0.012 },
      ca:       { value: Q_HIGH ? 0.0005 : 0.0003 }, // (at 0.001 every road marking and wire had a red and a green edge)
      // Sun screen position is fed each frame from a world-space sun dir.
      sunPos:   { value: new THREE.Vector2(0.85, 0.62) },
      // God-ray strength + sample density. HIGH does 12 samples; MED 6.
      godStr:   { value: RP.godRays ? (Q_HIGH ? 0.55 : 0.30) : 0.0 },
      gradeMix: { value: Q_HIGH ? 0.35 : 0.25 },
      // Grade tints (Tokyo values; applyLevelLook swaps them per level)
      shadowTint: { value: new THREE.Vector3(0.70, 0.60, 0.92) },
      highTint:   { value: new THREE.Vector3(1.05, 0.92, 0.74) },
      tGod:     { value: null },
      // Fronts of pressure crossing the picture (world.bend): middle on the screen, radius in screen heights, how hard it bends
      bend:     { value: [new THREE.Vector4(), new THREE.Vector4()] },
      bendA:    { value: 1.78 },
    };
    const SAMPLES = Q_HIGH ? 12 : 6;
    // Mobile variant compiles CA, god rays and grain out entirely (one
    // texture tap per pixel instead of 3 + SAMPLES).
    const CA_GLSL = RP.cineCA ? `
          col.r = texture2D(tDiffuse, uv + dir * ca).r;
          col.g = texture2D(tDiffuse, uv).g;
          col.b = texture2D(tDiffuse, uv - dir * ca).b;` : `
          col = texture2D(tDiffuse, vUv).rgb;`;
    const GOD_DEFINE = (RP.godRays ? '#define USE_GODRAYS' : '') + (RP.cineCA ? '\n#define USE_BEND' : '');
    const GRAIN_DEFINE = RP.cineGrain ? '#define USE_GRAIN' : '';
    const cinePass = new ShaderPass({
      uniforms: cineUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        ${GOD_DEFINE}
        ${GRAIN_DEFINE}
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform float vignette;
        uniform float grain;
        uniform float ca;
        uniform vec2  sunPos;
        uniform float godStr;
        uniform sampler2D tGod;
        uniform float gradeMix;
        uniform vec3 shadowTint, highTint;
        uniform vec4 bend[2]; uniform float bendA;
        varying vec2 vUv;
        // (no sine: at a screen's coordinates its precision ran out, and the grain was a weave)
        float hash(vec2 p, float t) {
          vec3 q = fract(vec3(p.xyx) * 0.1031 + fract(t * 0.713) * 7.31);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        // Synthwave-dusk grade: lift shadows toward magenta, warm
        // highlights toward gold, slight contrast push.
        vec3 grade(vec3 c) {
          // Filmic contrast curve
          c = c * (c * (c * 0.305 + 0.476) + 0.012) /
              (c * (c * 0.295 + 0.477) + 0.0666);
          // Tint shadows + highlights
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          float sMix = 1.0 - smoothstep(0.0, 0.45, lum);
          float hMix = smoothstep(0.55, 1.0, lum);
          c = mix(c, c * shadowTint, sMix * 0.25);
          c = mix(c, c * highTint,   hMix * 0.40);
          return c;
        }
        void main() {
          // Chromatic aberration
          vec2 c = vUv - 0.5;
          float r2 = dot(c, c);
          vec2 dir = c * (1.0 + r2 * 1.4), uv = vUv;
          #ifdef USE_BEND
          // A blast's front bends what is seen through it, as hot air does: it runs out over the picture and is gone
          float crest = 0.0;
          for (int i = 0; i < 2; i++) if (bend[i].w > 0.0) {
            vec2 d = (vUv - bend[i].xy) * vec2(bendA, 1.0); float r = length(d), w = 0.018 + bend[i].z * 0.16, b = (r - bend[i].z) / w;
            float k = exp(-b * b) * bend[i].w; uv -= d / max(r, 1e-4) / vec2(bendA, 1.0) * k * (b < 0.0 ? 1.0 : 0.8); crest += k;
            dir += d / max(r, 1e-4) * k * 26.0;
          }
          #endif
          vec3 col;${CA_GLSL}
          #ifdef USE_BEND
          col *= 1.0 + crest * 3.0;
          #endif

          // God rays: radial blur from the sun's screen position. Each
          // sample steps toward the sun and we take a small contribution.
          // Cheap: only the bright pixels (luminance threshold) contribute.
          #ifdef USE_GODRAYS
          col += texture2D(tGod, vUv).rgb; // half-res GodRayPass (pre-scaled by godStr)
          #endif

          // Colour grade
          col = mix(col, grade(col), gradeMix);

          // Vignette
          float vig = smoothstep(0.85, 0.30, length(c) * 1.4);
          col *= mix(1.0, vig, vignette);

          // Film grain
          #ifdef USE_GRAIN
          float n = hash(gl_FragCoord.xy, time) - 0.5;
          col += n * grain * (0.12 + 1.1 * sqrt(max(dot(col, vec3(0.3333)), 0.0))); // (film's: least in the shadows, which it used to cover)
          #endif

          gl_FragColor = vec4(col, 1.0);
          // Output transform folded in (was a separate OutputPass: one
          // fewer full-screen pass). three injects the tone-mapping +
          // sRGB functions for a ShaderMaterial drawn to the screen, which
          // the cine pass is as the composer's last pass; exposure comes
          // from renderer.toneMappingExposure, as with OutputPass.
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    if (RP.godRays) {
      const godPass = new GodRayPass(SAMPLES, 0.5);
      // Share the uniform objects the per-frame sun update writes into.
      godPass.uniforms.sunPos = cinePass.uniforms.sunPos;
      godPass.uniforms.godStr = cinePass.uniforms.godStr;
      godPass.material.uniforms = godPass.uniforms;
      cinePass.uniforms.tGod.value = godPass.rt.texture;
      composer.addPass(godPass);
    }
    // (the last pass: it draws to the screen. Swapping after it drew every other frame into the other target, so both,
    // and a depth buffer each, were kept on the card for nothing)
    cinePass.needsSwap = false;
    composer.addPass(cinePass);
    window.__cinePass = cinePass;
  } else {
    composer.addPass(new OutputPass());
  }
} // end if (RP.post) post-processing

// Lighting: dramatic dusk
// Phase 4 lighting: low-angle synthwave-dusk sun + reduced ambient (IBL
// from Phase 3 handles fill on desktop), plus 6 neon point lights as set
// dressing. Hemisphere kept as a cheap colour fill on mobile (no IBL there).
// Sky colour pulled from hot pink toward warm peach and the ground bounce
// lifted from near-black violet, so shadowed facades keep their colour.
const hemi = new THREE.HemisphereLight(0xffb0a0, 0x2a2440, Q_HIGH ? 0.50 : (Q_MED ? 0.60 : 0.65));
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffa070, 2.0);
sun.position.set(-90, 60, 40); // low-angle sunset rake from the side
if (RP.shadows) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(RP.shadowMap, RP.shadowMap);
  // Tight frustum around the kaiju, retargeted per frame (see
  // updateCamera) so distant buildings never enter the shadow camera.
  // Desktop: +-112 u. Mobile: +-48 u, i.e. essentially the kaiju and
  // its own cast shadow, so the shadow pass draws only a handful of meshes.
  const H = RP.shadowHalf;
  sun.shadow.camera.left = -H; sun.shadow.camera.right = H;
  sun.shadow.camera.top = H;   sun.shadow.camera.bottom = -H;
  sun.shadow.camera.near = 1;   sun.shadow.camera.far = 290;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = .045;
  // The shadow pass draws near buildings by their light twins
  // (scene.userData.shadowTwins, city.js). three builds the main pass's draw
  // list before the shadow pass and asks the light for its matrices as that
  // pass starts, so visibility flipped here changes the shadow pass alone;
  // it is put back when the render ends.
  const updateMatrices = sun.shadow.updateMatrices;
  sun.shadow.updateMatrices = function (light) {
    scene.rest?.shade(); // (the pass goes through the scene right after this)
    for (const t of scene.userData.shadowTwins || []) {
      if (!t.near.visible || t.far.visible || !t.near.castShadow) continue;
      t.near.visible = false; t.far.visible = true; t.on = true;
    }
    updateMatrices.call(this, light);
  };
  const afterRender = scene.onAfterRender;
  scene.onAfterRender = function (...args) {
    scene.rest?.sift(false);
    for (const t of scene.userData.shadowTwins || []) if (t.on) { t.near.visible = true; t.far.visible = false; t.on = false; }
    afterRender.apply(this, args);
  };
}
scene.add(sun);
const soldierShadowAnchor=new THREE.Object3D();scene.add(soldierShadowAnchor);
/** Phones: mark root as a shadow caster (RP.shadowCasterLayer on every mesh
 *  under it). The layer is only a marker: three r160's shadow pass tests
 *  object layers against the MAIN camera, not the shadow camera, so the
 *  casters are enforced by restrictShadowCasters() below. No-op on desktop. */
function markShadowCaster(root) {
  if (RP.shadowCasterLayer && root) root.traverse((o) => { if (o.isMesh) o.layers.enable(RP.shadowCasterLayer); });
}
/** Phones: castShadow off for every mesh under root that isn't a marked
 *  caster (the city's building / prop tiles drew ~88 depth draws per
 *  shadow update for shadows inside the +-48u window; they still receive).
 *  Run on the scene at game start and on each wave's spawns. */
function restrictShadowCasters(root) {
  if (!RP.shadowCasterLayer || !root) return;
  const bit = 1 << RP.shadowCasterLayer;
  root.traverse((o) => { if (o.isMesh && o.castShadow && !(o.layers.mask & bit)) { o.castShadow = false; o.userData.phoneNoCast = true; } });
}
// Cool back/rim light opposite the sunset key. No shadows (cheap); it
// separates kaiju and vehicle silhouettes from the warm background.
const rimLight = new THREE.DirectionalLight(0x6fa8ff, Q_LOW ? 0.45 : 0.65);
rimLight.position.set(80, 70, -60);
scene.add(rimLight);
const ambient = new THREE.AmbientLight(0x445566, Q_HIGH ? 0.15 : (Q_MED ? 0.30 : 0.45));
scene.add(ambient);

// Neon point lights scattered through the city as set dressing: 3 (high,
// was 6) / 5 (med) / 4 (low). Every point light costs every lit fragment
// even at intensity 0, and HIGH also carries the 5-light VFX pool, so HIGH
// keeps the three strongest colours, spaced evenly around the ring, with a
// slightly longer reach to cover the gaps. Short distance + decay so they
// only colour the immediate street level.
const NEON_PALETTE = [0xff3388, 0x33ddff, 0xffaa44, 0xff66ff, 0x66ff99, 0xffee44];
const NEON_COUNT = RP.neon; // desktop 3/3/4, mobile 3 (HIGH) / 2
const _neonLights = [];
const _neonPhase = Math.random() * Math.PI * 2;
for (let i = 0; i < NEON_COUNT; i++) {
  const c = NEON_PALETTE[i % NEON_PALETTE.length];
  const a = _neonPhase + (i / NEON_COUNT) * Math.PI * 2; // evenly spread (was i/6 for every tier)
  const r = 110 + Math.random() * 80;
  const pl = new THREE.PointLight(c, 4.5, Q_HIGH ? 46 : 38, 2);
  pl.position.set(Math.cos(a) * r, 6, Math.sin(a) * r);
  scene.add(pl);
  _neonLights.push(pl);
}

// Sky dome with stars
const skyGeom = new THREE.SphereGeometry(1500, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  // Palette uniforms default to the Tokyo dusk; applyLevelLook() swaps them.
  uniforms: {
    time: { value: 0 },
    horizon: { value: new THREE.Vector3(0.95, 0.32, 0.22) },
    midCol:  { value: new THREE.Vector3(0.32, 0.10, 0.32) },
    zenith:  { value: new THREE.Vector3(0.04, 0.02, 0.14) },
    nebula:  { value: 1.0 },   // nebula tint, stars and moon (night sky)
    sunRim:  { value: new THREE.Vector3(1.0, 0.5, 0.25) },
    sunDir:  { value: new THREE.Vector3(-0.55, 0.12, 0.25).normalize() },
  },
  vertexShader: `varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
    varying vec3 vP;
    uniform float time;
    uniform vec3 horizon, midCol, zenith, sunRim, sunDir;
    uniform float nebula;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec3 d = normalize(vP);
      float h = d.y;
      // Three-tier gradient
      vec3 col = mix(horizon, midCol, smoothstep(-0.05, 0.35, h));
      col = mix(col, zenith, smoothstep(0.25, 0.85, h));
      // Cheap nebula tint -- single sin wave instead of fbm
      col += nebula * vec3(0.12, 0.04, 0.22) * sin(d.x * 3.0 + d.z * 2.5 + time * 0.05) * smoothstep(0.1, 0.6, h) * 0.5;
      // Stars
      // (as look.js draws them: a point a pixel or two wide somewhere in its cell, none where the dusk is still bright.
      // Whole cells were lit: it rained white dashes over a pink sky)
      if (h > 0.2) {
        vec2 g = d.xz / (h + 0.5) * 150.0, c = floor(g), o = vec2(hash(c + 3.1), hash(c + 9.7)) * 0.7 + 0.15;
        float s = hash(c), b = hash(c + 21.3);
        vec2 gx = dFdx(g), gy = dFdy(g), e = fract(g) - o; float dt = gx.x * gy.y - gx.y * gy.x;
        vec2 q = vec2(e.x * gy.y - e.y * gy.x, e.y * gx.x - e.x * gx.y) / (abs(dt) < 1e-7 ? 1e-7 : dt);
        float dot1 = 1.0 - smoothstep(0.35 + 0.5 * b, 0.95 + 0.7 * b, length(q));
        col += nebula * mix(vec3(1.0, 0.86, 0.7), vec3(0.74, 0.84, 1.0), b) * (step(0.95, s) * dot1 * (0.08 + 0.9 * b * b * b * b) * 1.4 * smoothstep(0.34, 0.8, h));
      }
      // Moon halo
      vec3 moonDir = normalize(vec3(0.4, 0.6, -0.5));
      float md = dot(d, moonDir);
      if (nebula > 0.0 && md > 0.9) {
        // (a disc with its seas and a thin glow round it: it was a white blur)
        vec3 mu = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir)), mv = cross(moonDir, mu);
        vec2 m = vec2(dot(d, mu), dot(d, mv)) / 0.036; float r = length(m), px = fwidth(r);
        vec2 q = m * 2.1 + 7.0, qi = floor(q), qf = fract(q); qf = qf * qf * (3.0 - 2.0 * qf);
        float sea = mix(mix(hash(qi), hash(qi + vec2(1.0, 0.0)), qf.x), mix(hash(qi + vec2(0.0, 1.0)), hash(qi + vec2(1.0, 1.0)), qf.x), qf.y);
        q = m * 5.3 + 3.0; qi = floor(q); qf = fract(q); qf = qf * qf * (3.0 - 2.0 * qf);
        sea = sea * 0.7 + 0.3 * mix(mix(hash(qi), hash(qi + vec2(1.0, 0.0)), qf.x), mix(hash(qi + vec2(0.0, 1.0)), hash(qi + vec2(1.0, 1.0)), qf.x), qf.y);
        vec3 face = vec3(1.0, 0.95, 0.84) * mix(0.62, 1.12, smoothstep(0.32, 0.62, sea)) * (0.86 + 0.14 * sqrt(max(0.0, 1.0 - r * r)));
        col = mix(col, face, nebula * (1.0 - smoothstep(1.0 - px, 1.0 + px, r)));
        col += nebula * vec3(0.55, 0.46, 0.5) * (0.34 * exp(-max(0.0, r - 1.0) * 1.5) + 0.12 * exp(-max(0.0, r - 1.0) * 0.4)) * step(1.0, r);
      }
      col = max(col, nebula * vec3(0.016, 0.013, 0.055)); // (never quite black overhead)
      // Off-screen sun rim
      float sd = max(0.0, dot(d, sunDir));
      col += sunRim * pow(sd, 16.0) * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }`
});
const sky = new THREE.Mesh(skyGeom, skyMat);
// Chicago's dome: look.js's sky model (the fog and the reflections share it)
// plus a sun disc and cloud decks; fewer cloud octaves on phones
const _chiSkyMat = makeLookSky(isMobile ? (Q_LOW ? 2 : 3) : 4);
// Sky dome last among opaques: it is behind everything (r=1500), so drawn
// after the city the depth test skips it wherever buildings/ground cover it.
sky.renderOrder = 2;
scene.add(sky);

// Phase 3 of graphics plan: image-based lighting via PMREMGenerator. Render
// the procedural sky shader once into a CubeRenderTarget, prefilter through
// PMREM, and feed it as scene.environment. All MeshStandardMaterials get
// reflections/ambient automatically. Skipped on mobile to keep the GPU
// budget for bloom + emissive windows.
scene.userData.envStrength=.55;
function _captureEnv() {
  try {
    if (scene.environment) scene.environment.dispose();
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    // Render the sky into a small cube render target by temporarily replacing
    // scene.background with a copy of the sky and using fromScene.
    // Cheaper alternative: use a CubeCamera to capture the sky dome.
    // Chicago's sky is HDR around the sun: a float target keeps that range
    const chi = sky.material === _chiSkyMat;
    const cubeTarget = new THREE.WebGLCubeRenderTarget(256, chi ? { generateMipmaps: false, type: THREE.HalfFloatType } : { generateMipmaps: false });
    const cubeCam = new THREE.CubeCamera(1, 2000, cubeTarget);
    // Update the sky shader once before capture
    skyMat.uniforms.time.value = 0;
    cubeCam.position.set(0, 50, 0);
    if (chi) { sky.position.copy(cubeCam.position); _chiSkyMat.uniforms.uEnv.value = 1; }
    // Sky (and lights) only: a recapture after a level switch must not bake
    // the city into the environment map
    const hidden = scene.children.filter((o) => o.visible && o !== sky && !o.isLight);
    for (const o of hidden) o.visible = false;
    // (Chicago: under a fixed mid-slide sky; the look layer tints it as dusk comes on)
    // (the camera hooks would show, and link, half the city again: two seconds and more at every change of city)
    const hook = scene.onBeforeRender; scene.onBeforeRender = () => {};
    try { withLookEnvSky(() => cubeCam.update(renderer, scene)); } finally { scene.onBeforeRender = hook; }
    for (const o of hidden) o.visible = true;
    _chiSkyMat.uniforms.uEnv.value = 0;
    const env = pmrem.fromCubemap(cubeTarget.texture).texture;
    scene.environment = env;
    // Strength: scene.environmentIntensity does not exist in three r160 (it
    // was a silent no-op here); the look layer scales the IBL in the shader
    // instead (look.js ENV: 1 in Tokyo, which was tuned at full strength)
    cubeTarget.dispose();
    pmrem.dispose();
  } catch (e) { console.warn('PMREM env failed:', e); }
}

// A stand-in play-limit barrier until the first city is built (every level brings its own: buildWorldCity
// swaps it in); never added to the scene
{
  // ---- Soft barrier ring at the play limit ----
  // Faint cyan vertical band at radius 330 to give the player a visible
  // edge they're not meant to push against. Low opacity, no z-write so
  // it doesn't compete with foreground bloom.
  const barrierMat = new THREE.MeshBasicMaterial({
    color: 0x66ddff, transparent: true, opacity: 0.06,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const barrierGeom = new THREE.CylinderGeometry(338, 338, 22, 64, 1, true);
  const barrier = new THREE.Mesh(barrierGeom, barrierMat);
  barrier.position.y = 11;
  // Animate barrier opacity each frame so it pulses faintly when the
  // kaiju gets close. Stash refs for the main update loop to read.
  window.__barrier = { mesh: barrier, mat: barrierMat };
}

// ------------------------- World object -------------------------
// Shared shell geometry + per-type materials so each shot doesn't
// allocate a fresh BufferGeometry / MeshBasicMaterial pair.
// Enemy fire is drawn as a tracer: a bright stretched core with a glowing streak behind it,
// pointed along its flight (it was a 0.35 u sphere: a dot at any distance). One shared core
// and one shared streak geometry; per weapon a core colour, a streak colour and the lengths.
const SHELL_CORE = shellCore(), SHARED_SHELL_GEOM = SHELL_CORE.geometry; // (radius 1)
// (two crossed quads, 1 u wide, running from z = 0 back to z = -1; v = 0 at the head)
const SHARED_TRAIL_GEOM = (() => {
  const g = new THREE.BufferGeometry();
  const P = [], U = [], I = [];
  for (const [ax, ay] of [[1, 0], [0, 1]]) {
    const o = P.length / 3;
    P.push(-.5 * ax, -.5 * ay, 0, .5 * ax, .5 * ay, 0, .5 * ax, .5 * ay, -1, -.5 * ax, -.5 * ay, -1);
    U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  return g;
})();
markShared(SHARED_SHELL_GEOM, SHARED_TRAIL_GEOM);
// The streak's falloff: bright down the centre line and at the head, fading to nothing at the tail
const TRAIL_TEX = (() => {
  const W = 32, H = 128, d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // (its head is round, inside the core: it began with a straight edge across the sky. It narrows like a comet's, with a bright
    //  thread down its middle and rags torn off its sides)
    const v = (y + .5) / H, u = (x + .5) / W * 2 - 1, round = Math.sqrt(1 - Math.pow(Math.max(0, 1 - v / .1), 2)) * (1 - .62 * v), across = Math.max(0, 1 - Math.abs(u) / round), along = (1 - v) * Math.min(1, .4 + v / .08);
    const rag = 1 - .5 * v * (.5 + .5 * Math.sin(v * 41 + u * 5) * Math.sin(v * 17 - u * 9 + 2)), thread = Math.pow(across, 5);
    const a = Math.min(1, (Math.pow(across, 1.25) * .8 + thread * .6) * Math.pow(along, 1.15) * rag), k = (y * W + x) * 4;
    d[k] = 255; d[k + 1] = 200 + 55 * thread * (1 - v); d[k + 2] = 170 + 85 * thread * (1 - v); d[k + 3] = a * 255;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();
// (laid over what is behind it, not added to it: added, an orange streak was a pale pink one on a day sky)
const _trailMat = (color) => new THREE.MeshBasicMaterial({ color, map: TRAIL_TEX, transparent: true, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
// size: core radius; len: how far the core is stretched along its flight; trail / wide: the
// streak's length and width (u); smoke: seconds between smoke puffs left behind (rockets)
const SHELL_PROFILES = {
  tank:   { speed: 80,  damage: 9,  size: 0.36, len: 3.2, trail: 17, wide: 1.5, star: 5, mat: new THREE.MeshBasicMaterial({ color: 0xffc070 }), glow: _trailMat(0xff8a30) },
  heli:   { speed: 90,  damage: 6,  size: 0.23, len: 3.6, trail: 13, wide: 0.95, star: 2.6, mat: new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), glow: _trailMat(0xffc850) },
  mech:   { speed: 70,  damage: 20, size: 0.46, len: 2.8, trail: 15, wide: 1.9, star: 6, smoke: .07, mat: new THREE.MeshBasicMaterial({ color: 0xffa060 }), glow: _trailMat(0xff6a28) },
  jet:    { speed: 110, damage: 7,  size: 0.27, len: 4.0, trail: 17, wide: 1.1, star: 3, mat: new THREE.MeshBasicMaterial({ color: 0xff9070 }), glow: _trailMat(0xff4a2a) }, // was 11 @ 0.4 s strafe cadence
  rifle:  { speed: 140, damage: 2,  size: 0.1, len: 3.6, trail: 8,  wide: 0.38, mat: new THREE.MeshBasicMaterial({ color: 0xfff4d8 }), glow: _trailMat(0xffd890) },
  boss:   { speed: 75,  damage: 14, size: 0.78, len: 2.2, trail: 18, wide: 3.0, star: 9, smoke: .08, mat: new THREE.MeshBasicMaterial({ color: 0xff6050 }), glow: _trailMat(0xff2a1a) }, // was 32 / 0.55: telegraphed now, bigger + readable
  // a helicopter's rocket (later waves): slower than its gun, hits like two tank shells
  rocket: { speed: 62,  damage: 13, size: 0.32, len: 2.4, trail: 11, wide: 1.5, star: 5, smoke: .06, mat: new THREE.MeshBasicMaterial({ color: 0xffb070 }), glow: _trailMat(0xff7030) },
  // artillery (its own ballistic loop, state.artyShells): drawn the same way
  arty:   { speed: 0,   damage: 25, size: 0.5, len: 2.4, trail: 18, wide: 2.1, star: 7, smoke: .1, mat: new THREE.MeshBasicMaterial({ color: 0xffb060 }), glow: _trailMat(0xff7a2a) },
};
// Push the colours into HDR (>1) so they cross the bloom threshold and read as glowing tracers
for (const p of Object.values(SHELL_PROFILES)) { p.mat.color.multiplyScalar(2.6); p.glow.color.multiplyScalar(1.9); }
const _tracerAim = new THREE.Vector3();
const _losV = new THREE.Vector3();
/** A tracer for `profile` at `origin`, flying along `dir` (shared geometry and materials: nothing to dispose). */
function makeTracer(profile, origin, dir) {
  // (a bare transform: every tracer is drawn by the two instanced meshes below, _flushTracers)
  const g = new THREE.Object3D();
  g.userData.profile = profile;
  g.position.copy(origin); g.lookAt(_tracerAim.copy(origin).add(dir));
  return g;
}
// All tracers in two draw calls (cores, streaks) whatever the volume of fire: a tracer was
// two meshes, so a late wave's 60 shots in the air were 120 draws. Colour is per instance.
const TRACER_MAX = 320;
let _tracerCores = null, _tracerTrails = null, _tracerStars = null; // (stars: the light at the head of each big shot, one layer of cards)
const _tracerSky = new THREE.Group(), TRACER_STARS = isMobile ? 16 : 48;
const _trM = new THREE.Matrix4(), _trS = new THREE.Vector3(), _trT = new THREE.Matrix4();
function _makeTracers() {
  if (!_tracerCores) {
    _tracerCores = new THREE.InstancedMesh(SHARED_SHELL_GEOM, SHELL_CORE.material, TRACER_MAX);
    _tracerTrails = new THREE.InstancedMesh(SHARED_TRAIL_GEOM, _trailMat(0xffffff), TRACER_MAX);
    _tracerTrails.renderOrder = 3; _tracerCores.renderOrder = 4;
    for (const im of [_tracerCores, _tracerTrails]) {
      im.userData.vfxPool = true; // (kept across restarts: _teardownScene must not free their buffers)
      im.frustumCulled = false; im.castShadow = im.receiveShadow = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, _tracerWhite); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
    }
  }
  if (!_tracerStars) { _tracerStars = puffs(_tracerSky, TRACER_STARS, () => null, { star: true }); _tracerStars.mesh.userData.vfxPool = true; }
  return [_tracerCores, _tracerTrails];
}
function _flushTracers() {
  const n = world.shells.length + state.artyShells.length + state.airstrikes.length;
  if (!_tracerCores) {
    if (!n) return;
    _makeTracers();
  }
  // (a restart tears the scene down: back in on the next shot)
  if (n && !_tracerCores.parent) scene.add(_tracerCores, _tracerTrails);
  if (n && _tracerSky.parent !== scene) scene.add(_tracerSky);
  let k = 0, lit = 0;
  for (const list of [world.shells, state.artyShells, state.airstrikes]) {
    for (const s of list) {
      if (k >= TRACER_MAX) break;
      const g = s.mesh, p = g && g.userData.profile; // (an air strike's bomb is there for its last second only)
      if (!p) continue;
      g.updateMatrix();
      // (never thicker than 3 % of its distance: a boss's shell passing the lens was a disc as big as a car)
      // (nor thinner than can be seen at the other end of a street)
      const far = g.position.distanceTo(camera.position), c = Math.min(Math.max(p.size, Math.min(p.size * 1.8, 0.0026 * far)), 0.016 * far), wide = p.wide * c / p.size;
      // (no longer than it has flown: the streak of a shell just fired ran back through the gun and out behind it)
      if (s._x0 === undefined) { s._x0 = g.position.x; s._y0 = g.position.y; s._z0 = g.position.z; }
      const trail = Math.min(p.trail, 0.05 + Math.hypot(g.position.x - s._x0, g.position.y - s._y0, g.position.z - s._z0));
      _tracerCores.setMatrixAt(k, _trM.copy(g.matrix).scale(_trS.set(c, c, c * p.len)));
      _tracerCores.setColorAt(k, p.mat.color);
      _trT.makeTranslation(0, 0, c * p.len * .75);
      _tracerTrails.setMatrixAt(k, _trM.copy(g.matrix).multiply(_trT).scale(_trS.set(wide, wide, trail)));
      _tracerTrails.setColorAt(k, p.glow.color);
      if (p.star && lit < TRACER_STARS) {
        const w = Math.min(p.star * c / p.size, far * 0.09) * (0.8 + 0.35 * Math.sin(world.time * 61 + k * 2.4));
        p.hex ??= new THREE.Color(p.mat.color).multiplyScalar(1 / 2.6).getHex();
        _tracerStars.tint(lit, p.hex); _tracerStars.set(lit++, g.position.x, g.position.y, g.position.z, w * 1.25, w * 0.8, 0, 0.85);
      }
      k++;
    }
  }
  if (!k && !_tracerCores.count) return;
  for (let i = lit; i < TRACER_STARS; i++) _tracerStars.set(i, 0, 0, 0, 0, 0, 0, 0);
  for (const im of [_tracerCores, _tracerTrails]) { im.count = k; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}
const _tracerWhite = new THREE.Color(1, 1, 1);

// ----- Incoming damage tuning -----
// Early waves were lethal: wave 1 (4 tanks + 1 heli, no line-of-sight
// check) dealt ~14.6 DPS to a stationary kaiju, i.e. death in 12-18 s.
// All damage TO the kaiju now goes through hurtKaiju(), which scales it
// by wave (x0.42 on wave 1, +0.2 per wave, full strength from wave 4; was x0.30 / +0.175 / wave 5)
// and stamps the time for out-of-combat regen. Shells are also stopped
// by buildings (see _shellHitsBuilding), so cover matters.
// The run's difficulty (havocRun.js HAVOC_LEVELS); anything that is not a Havoc run plays unscaled
const _HV_FULL = HAVOC_LEVELS.hard;
const _hv = () => state.run?.diff || _HV_FULL;
function incomingDamageMult() {
  if (duel) return 1;
  return Math.min(1, 0.42 + 0.2 * Math.max(0, (state.wave || 1) - 1)) * _hv().dmg;
}
const OOC_REGEN_DELAY = 6.5; // seconds without taking damage
const OOC_REGEN_RATE  = 2.0; // HP per second once out of combat
// Burst cap: damage over a ~3 s leaky window is limited to
// DPS_CAP_FRAC(wave) x maxHp per second; anything above it is cut to 5%
// (was 15%, which let a boss volley stream through: ~12 HP/s sustained).
// Stops stacked jets + helis + artillery (wave 2 "AIR DOMINANCE" took 42%
// HP in 5 s) from deleting the player before they can react.
const DPS_WINDOW = 3.0;
function dpsCapFrac() {
  if (duel) return .10;
  const w = state.wave || 1;
  // (raised with the army's better gunnery: was 0.025 + 0.005 per wave, then 0.035 + 0.008 up to 0.10)
  // (and again with the harder army: x1.2 on the line above it)
  const base = w <= 3 ? 0.038 + 0.008 * (w - 1) : Math.min(0.145, 0.056 + 0.011 * (w - 3));
  // Boss waves (every 4th) get 20% headroom off: the boss fight should be
  // a 60-120 s duel, not an escort-fire race (wave 4 killed in 18-33 s).
  return state.boss && !state.boss.dead ? base * 0.8 : base;
}
function hurtKaiju(amount) {
  let dmg = amount * incomingDamageMult() * _pctl.damageMult;
  const limit = dpsCapFrac() * state.maxHp * DPS_WINDOW;
  const room = Math.max(0, limit - (state._dmgWindow || 0));
  if (dmg > room) dmg = room + (dmg - room) * 0.05;
  state._dmgWindow = (state._dmgWindow || 0) + dmg;
  if (state.run) state.run.waveHurt = (state.run.waveHurt || 0) + dmg;
  state.hp -= dmg;
  _reactDmg += dmg; // (the kaiju flinches, or staggers: _reactTick)
  if (dmg >= state.maxHp * 0.03) rumble(0.45, 0.75, 120); // (a real hit, not chip fire)
  state._lastHurtT = world.time;
  if (state.hp <= 0 && !state.gameOver) {
    // A mode that scores knockouts itself (wrestling: a KO is a fall) ends the run when it decides to
    // (military fire goes through here, not the match's own rules: it leaves a fighter on its last
    // legs, as every stray shell does. It could knock the winner out while it walked over to cover,
    // and with both kaiju down the match never ended)
    if (_mode.ownsKO) state.hp = 1;
    else if (state.run && state.upgrades.secondWind > 0) {
      state.upgrades.secondWind--;
      state.hp = state.maxHp * 0.6; state.rage = state.maxRage; state._dmgWindow = 0;
      const at = state.kaiju.root.position.clone();
      world.spawnShockwave(at, 0x66ff99, 70); world.shake(1.2, 0.6);
      damageInRadius(at, 70, 200, true, false, 'aoe');
      havocCallout('SECOND WIND', 'NOT YET');
      slowMo(0.3, 0.8);
    } else gameOver(false);
  }
  return dmg;
}
// Boss ground-pound warning: a red disc that grows to the blast radius over
// `delay` seconds (pulsing faster near the end) plus a bright rim ring,
// so the player can read where the slam lands and step out in time.
function _spawnBossTelegraph(pos, radius, delay) {
  const g = warnMark(pos.x, pos.z, radius, 0xff3a2c, true); // (over rubble too: see warnMark)
  scene.add(g);
  let t = 0;
  return {
    mesh: g, dead: false,
    tick(dt) {
      t += dt;
      const k = Math.min(1, t / delay);
      const pulse = 0.5 + 0.5 * Math.sin(t * (8 + 14 * k));
      g.warn.uT.value = k; g.warn.opacity.value = 0.6 + 0.4 * pulse;
      if (t >= delay) this.cancel();
    },
    cancel() {
      if (this.dead) return;
      this.dead = true;
      scene.remove(g);
      g.material.dispose();
    },
  };
}

// True if p is inside an intact building's footprint below its roof.
const _shellHitB = { b: null };
function _shellHitsBuilding(p) {
  const grid = world.buildingGrid;
  if (!grid || p.y < 0.5) return null;
  _shellHitB.b = null;
  // (the grid files a building under its middle: a wide one reaches 34 u beyond its own cell)
  grid.forEachNear(p.x, p.z, 34, (b) => {
    if (_shellHitB.b || b.destroyed || p.y > b.h) return;
    const dx = p.x - b.x, dz = p.z - b.z;
    if (Math.abs(dx) >= b.w / 2 || Math.abs(dz) >= b.d / 2) return;
    // (a turned one: its own walls, not the upright box round it. One shell in eight burst in clear air beside a house)
    if (b.obb && (Math.abs(dx * b.obb.c - dz * b.obb.s) >= b.obb.hw || Math.abs(dx * b.obb.s + dz * b.obb.c) >= b.obb.hd)) return;
    _shellHitB.b = b;
  });
  return _shellHitB.b;
}

// Reusable temp vectors so hot loops don't allocate a Vector3 per call.
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _tmpSun = new THREE.Vector3();
const _beamOrigin = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
// Per-frame movement scratch (updatePlayer + fireMelee). These are populated
// at the top of the function and consumed before it returns; no consumer
// retains a reference, so reusing the same vector each frame is safe.
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _impact = new THREE.Vector3();
const _beamRay = new THREE.Raycaster();
const _beamImpact = new THREE.Vector3();
const _beamBox = new THREE.Box3();
const _beamBoxHit = new THREE.Vector3();
// GLB buildings (b.customMesh) are not instances in world.bodiesIM, so
// bodiesIM raycasts miss them. Returns the nearest intact GLB building
// whose footprint AABB the ray enters within maxDist as { b, d }, writing
// the entry point into outPoint, or null. Boxes containing the ray origin
// are skipped (kaiju standing in a tower's footprint).
/** Where a ray enters a building's walls (out), or null (from inside it too). A turned one is met in its own frame: the
 *  upright box round it is half again its size, and beams burst in the open air beside it. */
const _lotRay = new THREE.Ray();
function _rayLot(ray, b, out) {
  const ob = b.obb, hw = ob ? ob.hw : b.w / 2, hd = ob ? ob.hd : b.d / 2, c = ob ? ob.c : 1, s = ob ? ob.s : 0;
  const ox = ray.origin.x - b.x, oz = ray.origin.z - b.z, dx = ray.direction.x, dz = ray.direction.z;
  _lotRay.origin.set(ox * c - oz * s, ray.origin.y, ox * s + oz * c); _lotRay.direction.set(dx * c - dz * s, ray.direction.y, dx * s + dz * c);
  _beamBox.min.set(-hw, 0, -hd); _beamBox.max.set(hw, b.h, hd);
  if (_beamBox.containsPoint(_lotRay.origin) || !_lotRay.intersectBox(_beamBox, out)) return null;
  const x = out.x, z = out.z;
  return out.set(b.x + x * c + z * s, out.y, b.z - x * s + z * c);
}
function _rayNearestGLBBuilding(ray, maxDist, outPoint) {
  const grid = world.buildingGrid;
  if (!grid) return null;
  let best = null;
  const mx = ray.origin.x + ray.direction.x * maxDist * 0.5;
  const mz = ray.origin.z + ray.direction.z * maxDist * 0.5;
  grid.forEachNear(mx, mz, maxDist * 0.5 + 30, (b) => {
    if (b.destroyed || !b.customMesh) return;
    if (_rayLot(ray, b, _tmpV3)) {
      const d = _tmpV3.distanceTo(ray.origin);
      if (d < maxDist && (!best || d < best.d)) { best = { b, d }; outPoint.copy(_tmpV3); }
    }
  });
  return best;
}
// All intact GLB buildings the ray enters within maxDist, nearest first,
// as [{ b, d, point }]. Used by the piercing ultimate beam.
function _rayGLBBuildingsAll(ray, maxDist) {
  const grid = world.buildingGrid;
  const out = [];
  if (!grid) return out;
  const mx = ray.origin.x + ray.direction.x * maxDist * 0.5;
  const mz = ray.origin.z + ray.direction.z * maxDist * 0.5;
  grid.forEachNear(mx, mz, maxDist * 0.5 + 30, (b) => {
    if (b.destroyed || !b.customMesh) return;
    const p = new THREE.Vector3();
    if (_rayLot(ray, b, p)) {
      const d = p.distanceTo(ray.origin);
      if (d < maxDist) out.push({ b, d, point: p });
    }
  });
  out.sort((a, c) => a.d - c.d);
  return out;
}

const world = {
  crowdViewPosition: camera.position,
  scene,
  time: 0,
  effects: [],
  shells: [],   // enemy projectiles
  debris: [],   // physics chunks from collapsed buildings
  buildings: [], // populated below
  enemies: [],
  // A building hit, breaking or coming down is felt in the pad and never moves the camera: with dozens of pieces
  // landing it did nothing but tremble
  tremble: function (mag, dur) {
    if (mag >= 0.3) rumble(Math.min(1, mag * 0.45), Math.min(1, mag * 0.6), Math.max(80, Math.min(400, dur * 400)));
  },
  shake: function (mag, dur) {
    // (the camera shakes, and so does the pad in the player's hands)
    this.tremble(mag, dur);
    mag *= settings.get('shake') * (wrestling ? 1 : 0.4); // (SETTINGS · camera shake; 0 = off. A run is full of blasts: each only a nudge)
    if (mag <= 0) return;
    this._shakeMag = Math.max(this._shakeMag || 0, mag);
    this._shakeTime = Math.max(this._shakeTime || 0, dur);
  },
  // The generic spawners build at most MAX_EFFECTS per frame: updateWorld
  // keeps only the newest MAX_EFFECTS anyway, and an ult collapsing ~100
  // buildings in one frame built ~1,700 effects only to drop ~1,500 the next
  // (90-180 ms frames on desktop, 0.4-0.7 s at 4x CPU). Power visuals push
  // directly.
  _fxSpawned: 0,
  _fxRoom: function () { return this._fxSpawned++ < MAX_EFFECTS; },
  // Flying debris likewise: Building.collapse asks for its chunk count and
  // gets what's left of this frame's MAX_DEBRIS (an ult cloned ~1,870 chunks
  // to keep 140; a lone collapse still gets all of its own).
  _dbSpawned: 0,
  debrisRoom: function (n) { const k = Math.max(0, Math.min(n, MAX_DEBRIS - this._dbSpawned)); this._dbSpawned += k; return k; },
  spawnExplosion: function (pos, scale = 1) {
    // Missile / shell impacts that land on water also splash
    if (pos.y < 3) waterImpact(this, pos.x, pos.z, 0.4 + 0.5 * scale, 'missile');
    if (this._fxRoom()) this.effects.push(makeExplosion(this, pos, scale));
    audio.explosion(scale);
  },
  spawnSparks: function (pos, n) { if (this._fxRoom()) this.effects.push(makeSparks(this, pos, n)); },
  spawnShockwave: function (pos, color, r) { this.effects.push(makeShockwave(this, pos, color, r)); if (r >= 36) this.bend(pos, r, 0.010 + Math.min(0.016, r * 0.0001), 0.55 + r * 0.004); },
  /** A front of pressure from pos out to radius r (world units) over `life` seconds, bending the picture by `k` (0.02 is a lot).
   *  Two at once; nothing on phones, or for a player who asked for less motion. */
  bend: function (pos, r, k = 0.014, life = 0.8) {
    if (reducedCombatMotion || !RP.cineCA || settings.get('reduceFlash')) return;
    if (_bends.length > 1) _bends.sort((a, b) => a.k * (1 - a.t / a.life) - b.k * (1 - b.t / b.life)).shift();
    _bends.push({ x: pos.x, y: pos.y + 4, z: pos.z, r, k, life, t: 0 });
  },
  /** A stomp of `variant` lands at pos and strikes out to r: the front it drives out along the ground as far as it hits, the street
   *  split under the foot, and the kaiju's own element with it (kaijuPowers.js). by: { glb, whose feet they are; away: the blow may
   *  have fallen away from them, at pos; how, k: groundPrints.js stomp; roof: not on the ground }. */
  spawnStomp: function (pos, variant, r = 36 * POWER_RADIUS, by = null) {
    const at = new THREE.Vector3(pos.x, 0, pos.z), wet = waterImpact(this, at.x, at.z, 2.6, 'stomp');
    if (LEGACY_VFX) { this.spawnShockwave(at, 0xffcc44, r * 1.5); if (!wet) this.effects.push(makeDustBurst(this, at, r * 0.6, 14)); return; }
    const m = this.mini || 1, front = vfx.spawn('shockwave', { world: this, pos: at, args: [0xffcc44, r, stompFront(variant), by?.roof ? null : (x, z) => thrownAt(this, x * m, z * m)?.dust] });
    if (front) this.effects.push(front);
    const here = !by || !by.glb || by.away ? { x: at.x * m, z: at.z * m } : null;
    const dug = !(wet && here) && !by?.roof && !!this.prints?.stomp(by?.glb, by?.how, here, m, by?.k);
    // (a deck cannot give: it cracks. One star of cracks to a place: stamping on one spot laid them on each other until it was black)
    if (!wet && !dug && !by?.roof && !this.arena && Math.hypot(at.x - _lastCrack.x, at.z - _lastCrack.z) > 9) { _lastCrack.copy(at); addGroundCracks(scene, at.x * m, at.z * m, 11.5 * m); }
    spawnPowerStomp(this, variant, at, r, dug);
    if (dug && m === 1 && !isMobile && !this.arena && !onlineSession && !_onFirst()) _mayBurst(at, by?.glb);
  },
  spawnMuzzleFlash: function (pos, s, dir = null) { if (!dir && this.time === _howitzer.t && _howitzer.at.distanceToSquared(pos) < 4) dir = _howitzer.way; if (this._fxRoom()) this.effects.push(makeMuzzleFlash(this, pos, s, dir)); }, // (dir: the way the shot goes)
  spawnSmoke: function (pos, s, trail = false) { if (this._fxRoom()) this.effects.push(makeSmokePuff(this, pos, s, trail)); },
  spawnHitPulse: function (pos, color) { if (this._fxRoom()) this.effects.push(makeHitPulse(this, pos, color)); },
  spawnDustBurst: function (pos, r, n = 8) { if (this._fxRoom()) this.effects.push(makeDustBurst(this, pos, r, n)); },
  // Glass glinting off a breaking facade (the shared glowing particles: one draw for all of them)
  spawnGlass: function (pos, n = 5) { vfx.emitParticles(this, pos, Math.max(1, Math.round(n * (QUALITY_PROFILE.particleMul || 1))), { speed: [2, 8], up: [-1, 5], gravity: 24, life: [0.6, 1.3], size: 0.09, color: 0xd6f0ff, hdr: 1.6 }); },
  // A burst water main's spray (city.js set pieces): the shared particles, pale and soft (and, where it has no jet of its own, a little mist)
  spawnWater: function (pos, n = 16) { vfx.emitParticles(this, pos, Math.max(2, Math.round(n * (QUALITY_PROFILE.particleMul || 1))), { speed: [0.5, 2.6], up: [11, 20], gravity: 22, life: [0.7, 1.4], size: 0.085, color: 0xcfe6f2, hdr: 0.55 }); if ((isMobile || LEGACY_VFX) && Math.random() < 0.5) this.spawnTrackDust?.(pos, 2.2, 0xe4f1f6); },
  // The pale haze a big collapse leaves over the street (vfx.js dustHaze: nothing when over its cap)
  // (from under a vehicle's tracks, or smoke off a gun: one card each, with a cap of their own)
  spawnTrackDust: function (pos, size, tint) { if (this._fxRoom()) { const e = vfx.spawn('trackDust', { world: this, pos, args: [size, tint] }); if (e) this.effects.push(e); } },
  spawnWreckFire: function (pos, life, size) { if (this._fxRoom()) { const e = vfx.spawn('wreckFire', { world: this, pos, args: [life, size] }); if (e) { e.wreck = true; this.effects.push(e); } } }, // (burns as long as its wreck lies there, whatever the cap)
  spawnDustHaze: function (pos, r, life = 8) { if (this._fxRoom()) { const e = vfx.spawn('dustHaze', { world: this, pos, args: [r, life] }); if (e) this.effects.push(e); } },
  spawnSmokeColumn: function (pos, height) { if (this._fxRoom()) this.effects.push(makeSmokeColumn(this, pos, height)); },
  spawnBeam: function (origin, dir, len, color, glow) {
    this.effects.push(makeBeam(this, origin, dir, len, color, glow));
  },
  spawnKaijuPower: function (cfg, move, pos, options) {
    return spawnKaijuPower(this, cfg, move, pos, options);
  },
  spawnWeaponTracer: function (origin, dir, length, role) {
    if(!this._fxRoom())return;
    const e=vfx.spawn('weaponTracer',{world:this,origin,dir,length,role});if(e)this.effects.push(e);
  },
  prepareFirstPerson: function (model) {
    lightFirstPerson(model,firstPersonEnvironment(renderer));
  },
  soldierExposure: function (pos) { return soldierSunExposure(this,pos,_sunOffset); },
  spawnBallisticImpact: function (pos, normal, role, kind) {
    if(!this._fxRoom())return;
    const e=vfx.spawn('ballisticImpact',{world:this,pos,normal,role,kind});if(e)this.effects.push(e);
  },
  spawnKaijuCharge: function (source, life, color, quiet) {
    if(!quiet)audio.charge();
    if(!this._fxRoom())return;
    const e=vfx.spawn('kaijuCharge',color==null?{world:this,source,life}:{world:this,source,life,color});if(e)this.effects.push(e);
    return e;
  },
  spawnEnergyImpact: function (pos, normal) {
    audio.energyImpact();
    if(!this._fxRoom())return;
    const e=vfx.spawn('beamImpact',{world:this,pos,normal});if(e)this.effects.push(e);
  },
  spawnBossTelegraph: function (pos, radius, delay) {
    const effect = _spawnBossTelegraph(pos, radius, delay);
    this.effects.push(effect);
    return effect;
  },
  // How good the army's gunnery is, 0..1: trained crews from the start, veterans by wave six (enemies.js muzzleShot)
  militarySkill: function () { return duel ? .6 : Math.min(1, .15 + Math.max(0, (state.wave || 1) - 1) * .17) * _hv().skill; },
  // Does a building stand on the line from `from` to `to`? (a gunner checks before firing)
  fireBlocked: function (from, to) {
    const n = Math.max(3, Math.min(18, Math.ceil(from.distanceTo(to) / 6)));
    for (let i = 1; i < n; i++) { _losV.lerpVectors(from, to, i / n); if (_shellHitsBuilding(_losV)) return true; }
    return false;
  },
  spawnShell: function (origin, dir, type) {
    const profile = SHELL_PROFILES[type] || SHELL_PROFILES.tank;
    const m = makeTracer(profile, origin, dir);
    this.shells.push({ mesh: m, vel: dir.clone().multiplyScalar(profile.speed), life: 4.0, damage: profile.damage, type, smoke: profile.smoke || 0, smokeT: 0 });
    audio.shoot(type, origin.distanceTo(camera.position));
  },
  showMessage,
};

/** The trees, people and vehicles a city is built with (what is already here is not loaded again; what fails has its procedural
 *  stand-in). Phones on LOW take the vehicles only: one mesh a car, where the procedural one is ~6 draws, the biggest draw cost there. */
async function _cityModels(map, tell = null /* (0..1) */) {
  let n = 0; const car = (_, of) => tell?.(Math.min(1, ++n / of)); // (in whatever order they come)
  try {
    if (!GLB_CONTENT && !_dataLevel(selectedLevel)) return;
    await initAssetCache();
    await Promise.all(GLB_CONTENT ? [loadTreeTemplates(undefined, map), _FIRST ? null : loadPedestrianTemplates(), loadCarTemplates(car, map)] : [loadCarTemplates(car, map)]);
  } catch (e) {
    reportLoadError('PreLoad', 'tree/pedestrian/car templates', e);
  }
}
// No city stands behind the menu. It is opaque: one was built, lit and drawn there unseen, twelve of the eighteen seconds
// before the menu came up, and thrown away whenever another was picked. START builds the one that is played (_switchLevel),
// and what that takes is fetched and read while the player chooses (_getAhead). Only the first visit's street is put up here.
let _firstLoad = null;
if (_FIRST) {
  try { await loadLevelData(_mapOf(selectedLevel)); }
  catch (e) { reportLoadError('PreLoad', 'level ' + selectedLevel, e); selectedLevel = 'tokyo'; }
  await _cityModels(_mapOf(selectedLevel));
  // All else it needs is asked for once these are in (they share one line), and comes while the city is put up
  if (GLB_CONTENT) { _firstLoad = { buildings: loadBuildingTemplates(() => {}, 'first'), kaiju: loadKaijuModel('cindervault', () => {}) }; await new Promise((r) => setTimeout(r, 20)); }
}

// Everything in the scene before the city is built (lights, sky, barrier)
// survives an in-place restart; everything added after is torn down.
const _sceneBaseline = new Set(scene.children);

// Per-level light / sky / fog. Tokyo's values are whatever boot set up above
// (captured here); other levels override them. All uniform/colour swaps, so
// no new lights or passes on any tier.
const _tokyoBarrier = window.__barrier;
const _TOKYO_LOOK = {
  bg: scene.background.getHex(), fog: scene.fog.color.getHex(), fogDensity: scene.fog.density,
  hemiSky: hemi.color.getHex(), hemiGround: hemi.groundColor.getHex(), hemiI: hemi.intensity,
  sun: sun.color.getHex(), sunI: sun.intensity, rim: rimLight.color.getHex(), rimI: rimLight.intensity,
  amb: ambient.color.getHex(), ambI: ambient.intensity, neonI: _neonLights.map((l) => l.intensity),
  sky: Object.fromEntries(['horizon', 'midCol', 'zenith', 'sunRim'].map((k) => [k, skyMat.uniforms[k].value.toArray()])),
  nebula: skyMat.uniforms.nebula.value, env: scene.userData.envStrength,
  bloom: bloomPass && { threshold: bloomPass.threshold, strength: bloomPass.strength },
  grade: window.__cinePass && {
    mix: window.__cinePass.uniforms.gradeMix.value,
    shadow: window.__cinePass.uniforms.shadowTint.value.toArray(), high: window.__cinePass.uniforms.highTint.value.toArray(),
  },
};
// Chicago: golden hour sliding into dusk, lit like a main event. The light,
// sky, fog, exposure, bloom and grade are written every frame by the look
// layer (look.js: its time-of-day keys are the place to tune them); the
// values here only stand until its first write. What this table still
// decides: no neon, no Tokyo night-sky dressing.
const _CHICAGO_LOOK = {
  bg: 0xcdb9ac, fog: 0xcdb9ac, fogDensity: 0.00095, // look.js's golden-hour haze
  hemiSky: 0xdcecff, hemiGround: 0x6b6355, hemiI: Q_HIGH ? 0.55 : (Q_MED ? 0.68 : 0.75),
  sun: 0xfff3e2, sunI: 2.35, rim: 0xb4cdf5, rimI: Q_LOW ? 0.30 : 0.40,
  amb: 0x8a9bb0, ambI: Q_HIGH ? 0.18 : (Q_MED ? 0.30 : 0.42), neonI: _neonLights.map(() => 0),
  sky: { horizon: [0.68, 0.80, 0.91], midCol: [0.39, 0.61, 0.88], zenith: [0.17, 0.37, 0.73], sunRim: [1.0, 0.97, 0.88] },
  // Direction to the sun: elevation ~70 deg, azimuth just south of overhead
  sunOffset: [6, 140, 50],
  nebula: 0.0, env: 0.85,
  grade: { mix: Q_HIGH ? 0.25 : 0.2, shadow: [0.96, 0.98, 1.02], high: [1.04, 1.0, 0.95] },
  // Sunlit white roofs (buses, the Modern Wing) sit near 1.0 at noon: raise
  // the threshold so only real light sources bloom
  bloom: bloomPass && { threshold: 1.05, strength: bloomPass.strength * 0.7 },
};
// Washington DC: clear late morning held all match (look.js DC_KEY writes
// the light every frame; these stand until its first write)
const _DC_LOOK = {
  ..._CHICAGO_LOOK, ...DC_LOOK.statics, // (src/levels/dcLook.js: dc-design's values)
  bloom: bloomPass && { threshold: DC_LOOK.statics.bloomThreshold, strength: bloomPass.strength * DC_LOOK.statics.bloomK }, // sunlit marble must not bloom
};
// New York City: one afternoon key held all match (src/levels/nycLook.js: nyc-design's values)
const _NYC_LOOK = {
  ..._CHICAGO_LOOK, ...NYC_LOOK.statics,
  bloom: bloomPass && { threshold: NYC_LOOK.statics.bloomThreshold, strength: bloomPass.strength * NYC_LOOK.statics.bloomK },
};
// Seattle: one late-afternoon key held all match (src/levels/seattleLook.js: seattle-design's values)
const _SEATTLE_LOOK = {
  ..._CHICAGO_LOOK, ...SEATTLE_LOOK.statics,
  bloom: bloomPass && { threshold: SEATTLE_LOOK.statics.bloomThreshold, strength: bloomPass.strength * SEATTLE_LOOK.statics.bloomK },
};
// San Francisco: one morning key held all match (src/levels/sfLook.js)
const _SF_LOOK = {
  ..._CHICAGO_LOOK, ...SF_LOOK.statics,
  bloom: bloomPass && { threshold: SF_LOOK.statics.bloomThreshold, strength: bloomPass.strength * SF_LOOK.statics.bloomK },
};
// Tokyo: one blue-hour dusk key held all match (src/levels/tokyoLook.js)
const _TOKYO_MAP_LOOK = {
  ..._CHICAGO_LOOK, ...TOKYO_LOOK.statics,
  bloom: bloomPass && { threshold: TOKYO_LOOK.statics.bloomThreshold, strength: bloomPass.strength * TOKYO_LOOK.statics.bloomK },
};
// Winter Chicago: a snowy dusk held all match (src/levels/chicagoWinter.js)
const _WINTER_LOOK = {
  ..._CHICAGO_LOOK, ...WINTER_LOOK.statics,
  bloom: bloomPass && { threshold: WINTER_LOOK.statics.bloomThreshold, strength: bloomPass.strength * WINTER_LOOK.statics.bloomK },
};
const _LAYER_LOOKS = { tokyo: _TOKYO_MAP_LOOK, chicago: _CHICAGO_LOOK, chicago_winter: _WINTER_LOOK, dc: _DC_LOOK, nyc: _NYC_LOOK, seattle: _SEATTLE_LOOK, sf: _SF_LOOK };
// Sun position relative to the kaiju (shadow camera follows it). Tokyo's
// low west rake; levels may override (see sunOffset in the looks above)
const _TOKYO_SUN = [-100, 100, 45];
const _sunOffset = new THREE.Vector3(..._TOKYO_SUN);
bindLook({
  renderer, scene, sun, sunOffset: _sunOffset, hemi, ambient, fill: rimLight, sky, hasEnv: Q_HIGH,
  bloom: () => bloomPass, bloomK: bloomPass ? bloomPass.strength / 0.85 : 1, cine: () => window.__cinePass,
});
let _lookLevel = null, _looked = false; // (null: no city's yet)
function applyLevelLook(level) {
  const changed = level !== _lookLevel;
  if (changed) _applyLevelStatics(level);
  _looked = true;
  // Every (re)built city: the slide toward dusk starts over, and the look
  // layer gets its top-down map of the new buildings (shadows, contact
  // darkening). The world fades into the horizon inside the ground plane
  // (1600u square centred 200u west of the map; the end of Navy Pier, 625u from the middle of this, stands clear of it)
  resetLookClock();
  setLookLevel(level);
  // (DC, NYC, Seattle, San Francisco: centred on the map, a long fade from its corners out over the surround)
  buildLookMap(world, _onRange() ? { x: 0, z: 0, r0: 620, r1: 1250 } : _onFirst() ? { x: world.center.x, z: world.center.z, r0: 120, r1: 330 } : _base(level) === 'chicago' ? { x: world.center.x - 150, z: world.center.z, r0: 610, r1: 790 }
    : level === 'dc' || level === 'nyc' || level === 'seattle' || level === 'sf' || level === 'tokyo' ? { x: world.center.x, z: world.center.z, r0: _dcEdge(world.bounds, 0), r1: _dcEdge(world.bounds, 650) } : null);
  if (_LAYER_LOOKS[level]) sun.position.copy(_sunOffset); // until a kaiju exists to follow
  if (changed && Q_HIGH) _captureEnv();
}
/** Radius from the map centre to its corner plus `pad` (DC's and NYC's world-edge fade). */
function _dcEdge(b, pad) { return Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + pad; }
function _applyLevelStatics(level) {
  _lookLevel = level;
  const L = _LAYER_LOOKS[level] || _TOKYO_LOOK;
  scene.background.setHex(L.bg);
  scene.fog.color.setHex(L.fog); scene.fog.density = L.fogDensity;
  hemi.color.setHex(L.hemiSky); hemi.groundColor.setHex(L.hemiGround); hemi.intensity = L.hemiI;
  sun.color.setHex(L.sun); sun.intensity = L.sunI;
  rimLight.color.setHex(L.rim); rimLight.intensity = L.rimI;
  ambient.color.setHex(L.amb); ambient.intensity = L.ambI;
  _neonLights.forEach((l, i) => { l.intensity = L.neonI[i]; });
  // Phones: Chicago's neon is off (intensity 0) but a visible point light
  // still sits in every lit shader (NUM_POINT_LIGHTS) and in per-program
  // light-uniform uploads. Hide them outside Tokyo; the lit programs relink
  // once on a level switch (accepted on phones). A/B, emulated phone MED at
  // 4x CPU: composer CPU p50 17.7 -> 16.9 ms, frame p50 22.5 -> 21.9 ms.
  // (the old Tokyo's neon: off on every level. Desktop: only where the page opens in this city, before a program is linked
  // with eight lights: a change of city would link them all again to save a twentieth of a millisecond)
  if (isMobile || !_looked) _neonLights.forEach((l) => { l.visible = false; });
  for (const k of Object.keys(L.sky)) skyMat.uniforms[k].value.fromArray(L.sky[k]);
  skyMat.uniforms.nebula.value = L.nebula;
  _sunOffset.fromArray(L.sunOffset || _TOKYO_SUN);
  // The sky's sun rim sits where the light comes from (Tokyo: its old fixed direction)
  if (L.sunOffset) skyMat.uniforms.sunDir.value.fromArray(L.sunOffset).normalize();
  else skyMat.uniforms.sunDir.value.set(-0.55, 0.12, 0.25).normalize();
  // Until a kaiju exists to follow; Tokyo's boot position otherwise
  sun.position.copy(_sunOffset);
  if (bloomPass && L.bloom) { bloomPass.threshold = L.bloom.threshold; bloomPass.strength = L.bloom.strength; }
  const cine = window.__cinePass;
  if (cine && L.grade) {
    cine.uniforms.gradeMix.value = L.grade.mix;
    cine.uniforms.shadowTint.value.fromArray(L.grade.shadow);
    cine.uniforms.highTint.value.fromArray(L.grade.high);
  }
  // The Tokyo backdrop ring/mountains/barrier would stand in Lake Michigan
  // Chicago's dome follows the camera (look.js); Tokyo's stays at the origin
  sky.material = _LAYER_LOOKS[level] ? _chiSkyMat : skyMat;
  sky.position.set(0, 0, 0);
  rimLight.position.set(80, 70, -60); // Tokyo's; Chicago's fill sits opposite its sun
  renderer.toneMappingExposure = 1.15; // Tokyo's; Chicago's is written per frame
  // IBL strength lives on the materials (three r160 has no scene-level
  // control). Tokyo: the level's own value. Chicago: 1, the look layer scales
  // its IBL in the shader (look.js ENV) and was tuned against full strength.
  scene.userData.envStrength = _LAYER_LOOKS[level] ? 1 : L.env;
  applyEnvironmentStrength(scene, scene.userData.envStrength);
}

function buildWorldCity() {
  world.pedShare = 1; // (a level with people of its own wants fewer of the walkers)
  world.people = world.dcTrains = world.rails = world.metra = world.trafficSignals = null; // (people, trains and signals of the city before: each held all its houses)
  world.crowdHit = null; // a level with festival crowds sets it (Chicago)
  world.festStages = null; // ...and its stages (chicago_fest.js: id, name, x, z, rot, h, group, destroyed)
  world.water = null; // ...and its water surface API (chicago_water.js waterFX)
  world.drop = world.cut = world.cutDepth = world.cutWide = null; // ...and what lies open below the streets (sunken.js, nycCuts.js, seattleFreeway.js)
  world.arena = null; // ...and, built for the wrestling mode, its ring (chicago_arena.js)
  world.stage = selectedLevel; world.winter = !!LEVELS[selectedLevel].winter;
  if (setSnow(world.winter)) forgetPieceKeys(); // (off again: every model the winter city shares with the others is as it was)
  const res = buildCity(scene, world, { lite: isMobile, glb: GLB_CONTENT, level: _base(selectedLevel), winter: world.winter, range: _onRange(), first: _onFirst(), mode: (world.builtMode = _runModeId(selectedLevel)) });
  const { buildings, grid, bodiesIM, cityAnimators, cityRadius } = res;
  world.buildings = buildings;
  world.buildingGrid = grid; world._militaryNavigation = null;
  world.bodiesIM = bodiesIM;
  world.cityAnimators = cityAnimators || [];
  world.cityRadius = cityRadius;
  world.level = res.level;
  // Play-area rectangle (Tokyo: the old +-330 square clamp) and, for levels
  // with open water, a test ground units must not spawn on.
  world.bounds = res.bounds || { minX: -330, maxX: 330, minZ: -330, maxZ: 330 };
  world.center = res.center || { x: 0, z: 0 };
  world.spawn = res.spawn || { x: 0, z: 0 };
  world.isWater = res.isWater || null; setCityWater(world.isWater);
  bindWater(world);
  world.landPoint = res.landPoint || null;
  world.mapWater = res.mapWater || null;
  // Layout spawns beyond the player's (DC: VS pair, Lone Soldier start, the ring site)
  world.duelSpawns = res.duelSpawns || null;
  world.soldierSpawn = res.soldierSpawn || null;
  world.enemySpawns = res.enemySpawns || null;
  // The title belt's plate names the level's championship (the arc fits ~19 letters at 14 px)
  const beltName = document.getElementById('wr-belt-name');
  if (beltName) {
    const t = (LEVELS[res.level] && LEVELS[res.level].title || 'CHICAGO HEAVYWEIGHT TITLE').replace(/ TITLE$/, '');
    beltName.textContent = t;
    beltName.parentNode.setAttribute('font-size', String(Math.min(14, Math.round(14 * 19 / t.length * 10) / 10)));
  }
  window.__barrier = res.barrier || _tokyoBarrier;
  applyLevelLook(_onRange() || _onFirst() ? 'chicago' : world.stage);
  world.ground = new GroundDamage(scene, world, _sceneBaseline); // (what the streets are made of, and how they break)
  standOn(world.ground); clearWrecks();
  world.prints = new GroundPrints(scene, world); // (what the kaiju's feet leave on them)
  _dressStage();
}
/** Winter: snow for all that stands in the city (after a build, and again once its models are placed, before anything links). */
function _dressStage() {
  if (!world.winter) return;
  for (const o of scene.children) if (!_sceneBaseline.has(o) && !o.isLight) dressSnow(o);
  forEachCarMaterial(snowMaterial);
}
if (_FIRST) buildWorldCity();

/** Building groups with nothing under them once the GLB buildings are placed
 *  (their visuals are per-tile InstancedMeshes; the group only carries the
 *  position gameplay reads) still cost every frame's matrix update and
 *  render traversal: ~4,000 of Chicago's ~9,000 scene objects. Taken out of
 *  the scene graph after each flush; Building.collapse only ever removes its
 *  group from its parent, and nothing adds to one after the flush.
 *  (handle: not drawn either, only the house's hold on its stretch of a shared mesh, levels/nycHang.js: 2,000 houses
 *  of New York had one, 4,000 objects walked every frame.) */
function _detachEmptyBuildingGroups() {
  const gone = new Set();
  for (const b of world.buildings || []) {
    const g = b.group;
    if (g && g.parent && g.children.every((c) => c.userData.handle)) gone.add(g);
  }
  // One pass per parent (Object3D.remove one by one splices ~4,000 times)
  for (const parent of new Set([...gone].map((g) => g.parent))) {
    parent.children = parent.children.filter((c) => !gone.has(c));
  }
  for (const g of gone) { g.parent = null; g.dispatchEvent({ type: 'removed' }); }
}
// The first visit: the two programs its first explosion draws with, linked while the street is loading
if (_FIRST) {
  const _flipWarm = new THREE.Group();
  for (const m of flipbookWarmMeshes()) _flipWarm.add(m);
  _linkAsync(_flipWarm).then(() => _flipWarm.children.forEach((m) => {
    const pr = renderer.properties.get(m.material).currentProgram;
    if (pr) { pr.getUniforms(); pr.getAttributes(); }
  }));
}

// ------------------------- Game state -------------------------
const state = {
  monsterKey: null,
  monsterCfg: null,
  kaiju: null,        // { root, head, tail }
  hp: 100,
  maxHp: 100,
  rage: 0,
  maxRage: 100,
  score: 0,
  wave: 0,
  buildingsDestroyed: 0,
  tanksKilled: 0,
  helisKilled: 0,
  mechsKilled: 0,
  jetsKilled: 0,
  artilleryKilled: 0,
  soldiersKilled: 0,
  dronesKilled: 0,
  bossesKilled: 0,
  carsCrushed: 0,
  elapsedTime: 0,
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.15,
  walkPhase: 0,
  cooldowns: { beam: 0, roar: 0, charge: 0, stomp: 0, melee: 0, ult: 0 },
  mouseDown: false,
  paused: false,
  gameOver: false,
  inWave: false,
  // New mechanics
  combo: 0,
  comboTimer: 0,
  comboMaxTimer: 3.0,
  pickups: [],
  cars: [],
  airstrikes: [],
  artyShells: [],
  boss: null,
  // Improvements
  damageFlash: 0,    // 0..1 fade, > 0 means recently hit
  upgrades: { hpBonus: 0, dmgMult: 1, speedMult: 1, regenRate: 0, comboTimerBonus: 0, rageGainMult: 1,
    // power modifiers and evolutions (Havoc runs)
    cdMult: 1, aftershock: false, stunRoar: false, vampiric: 0, chain: false, aura: false, bloodRage: false, secondWind: 0 },
  run: null,           // the Havoc run in progress (bounty, evolutions, finale): _havocRunStart
  upgradePending: false,
  slowMoUntil: 0,      // performance.now() ms until slow-mo ends
  slowMoScale: 1,
  civilians: [],       // tiny pedestrians fleeing the kaiju
  civiliansStomped: 0,
  // Per-wave destruction objective: smash N buildings during the wave for
  // a bonus. Resets each startWave().
  waveObjective: { goal: 0, current: 0, complete: false },
};
// Pristine copy of the per-run state, used by restartInPlace(). Vector3s
// are reset in place; underscore-prefixed scratch fields that get added
// lazily during play are deleted.
const _STATE_INIT = {};
for (const k of Object.keys(state)) {
  const v = state[k];
  _STATE_INIT[k] = (v && v.isVector3) ? v.clone() : (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
}

// The career ledger lives outside per-run state, so restart and title defenses
// retain earned trophies. Storage can be disabled without breaking gameplay.
let trophyUI;
const trophyStorage = playerStorage;
const playerHistory = createPlayerHistory({ storage: playerStorage });
const havocMeta = createHavocMeta(playerStorage); // DNA bank, starting perks, landmark checklists
const achievements = createAchievementTracker({ storage: trophyStorage,
  onUnlock: (a) => trophyUI?.enqueue(a), onChange: () => trophyUI?.refresh(),
});
let _trophyWasPaused = false;
trophyUI = createAchievementUI(achievements, {
  onOpen() {
    _trophyWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _trophyWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
  },
  chime: (tier) => audio.achievement(tier),
});
trophyUI.refresh();
let tourUI, tourRun = null, _tourWasPaused = false;
const championshipTour = createChampionshipTour({ storage: trophyStorage, onChange: () => tourUI?.refresh() });
tourUI = createChampionshipTourUI(championshipTour, MONSTERS, {
  canLaunch: () => !_startingGame && (!state.kaiju || state.gameOver),
  onOpen() {
    _tourWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = state.aimDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _tourWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
  },
  async onLaunch() {
    const planned = championshipTour.prepare();
    if (!planned) return;
    if (state.kaiju) restartInPlace();
    playersPicker.value = 'solo';
    modePicker.value = 'title'; modePicker.dispatchEvent(new Event('change'));
    document.querySelector(`#levelCards .level-card[data-level="${planned.encounter.level}"]`).click();
    _cardEls[planned.encounter.fighter].click();
    const run = tourRun = { ...planned.encounter, ticket: planned.ticket, result: null,
      onStart() { championshipTour.start(planned.ticket); },
      onResult(result) { run.result = championshipTour.finish(planned.ticket, result); },
    };
    if (!await startGame(run.fighter)) {
      championshipTour.cancel(run.ticket);
      if (state.kaiju) restartInPlace();
      tourRun = null;
      throw new Error('Tour match did not start');
    }
  },
});
tourUI.refresh();
let challengeUI, challengeRun = null, challengeMode = null, _challengeWasPaused = false;
const cityChallenges = createHavocChallenges({ storage: trophyStorage, onChange() {
  challengeUI?.refresh(); achievements.challenges(cityChallenges.summary());
} });
challengeUI = createHavocChallengesUI(cityChallenges, MONSTERS, {
  canLaunch: () => !_startingGame && (!state.kaiju || state.gameOver),
  onOpen() {
    _challengeWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = state.aimDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _challengeWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
  },
  async onLaunch(id) {
    const planned = cityChallenges.prepare(id); if (!planned) return;
    if (state.kaiju) restartInPlace();
    playersPicker.value = 'solo';
    modePicker.value = 'havoc'; modePicker.dispatchEvent(new Event('change'));
    document.querySelector(`#levelCards .level-card[data-level="${planned.mission.city}"]`).click();
    _cardEls[planned.fighter].click();
    challengeRun = { ...planned, result: null };
    if (!await startGame(planned.fighter)) {
      cityChallenges.cancel(planned.ticket);
      if (state.kaiju) restartInPlace();
      challengeRun = null; throw Error('Mission did not start');
    }
  },
});
challengeUI.refresh(); achievements.challenges(cityChallenges.summary());
let _profileWasPaused = false;
function flushPlayer() { achievements.flush(); championshipTour.flush(); cityChallenges.flush(); playerHistory.flush(); }
const profileUI = createPlayerProfilesUI(playerProfiles, playerHistory, MONSTERS, {
  canSwitch: () => !_startingGame && (!state.kaiju || state.gameOver),
  onOpen() {
    _profileWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = state.aimDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.(); flushPlayer();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _profileWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
  },
  onBackup: flushPlayer,
  onSwitch(id) {
    flushPlayer();
    if (!playerProfiles.persistent) throw Error('Progress could not be saved. Free browser storage before switching players.');
    playerProfiles.switchTo(id); location.reload();
  },
});
profileUI.refresh();
window.addEventListener('pagehide', () => playerHistory.flush());
// The CONTROLS screen (controlsUI.js): remap keys / mouse / pad, opened from the
// setup menu's CONTROLS panel and the pause sheet. It pauses a run while open.
let _controlsWasPaused = false;
const controlsUI = createControlsUI(controls, {
  onOpen() {
    _controlsWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = state.aimDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _controlsWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (let i = 0; i < pad.buttons.length; i++) { _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed; padInput.prevDown[i] = !!pad.buttons[i]?.pressed; }
    _refreshControlsPanels();
  },
  sound: (k) => audio.ui?.(k),
});
/** The setup menu's CONTROLS panel and (while up) the loading screen's device card, from the bindings and the device in hand. */
function _refreshControlsPanels() {
  renderMenuPanel(document.getElementById('fs-controls-panel'), controls);
  const ls = document.getElementById('loading-screen');
  if (ls?.classList.contains('visible')) renderDeviceCard(document.getElementById('ld-controls'), controls);
}
controls.onChange(_refreshControlsPanels);
i18n.subscribe(_refreshControlsPanels); // (the picture's own words kept the old language)
for (const el of document.querySelectorAll('[data-open-controls]')) el.addEventListener('click', () => controlsUI.open());
// THE END CREDITS (creditsUI.js): fetched when they are first asked for
let creditsUI = null, _creditsComing = null, _creditsTries = 0;
document.getElementById('creditsBtn')?.addEventListener('click', () => { // (?.: a page still cached from before there was one)
  audio.ui?.('select');
  // (a module whose download failed stays failed under its address: the next press asks under another)
  _creditsComing ??= (_creditsTries++ ? import('./creditsUI.js?try=' + _creditsTries) : import('./creditsUI.js')).then(({ createCreditsUI }) => createCreditsUI({
    sound: (kind) => audio.ui?.(kind),
    mayOpen: () => _menuVisible() && !_startingGame && _menuStepNow() === 'mode' && !document.querySelector('dialog[open]'), // (on a slow line the player may have gone on)
    onClose() {
      const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
      if (pad) for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
    },
  }));
  _creditsComing.then((ui) => { creditsUI = ui; return ui.open(); }).catch((e) => {
    if (!creditsUI) _creditsComing = null;
    console.warn('Credits unavailable', e); toast('The credits could not be loaded. Try again.', 'bad');
  });
});

// The SETTINGS screen (settingsUI.js) and what each setting changes in the running game
let _settingsWasPaused = false;
const settingsUI = createSettingsUI(settings, {
  onOpen() {
    _settingsWasPaused = state.paused;
    if (state.kaiju && !state.gameOver) state.paused = true;
    state.mouseDown = state.aimDown = false;
    for (const code of Object.keys(keys)) _setKey(code, false);
    document.exitPointerLock?.();
  },
  onClose() {
    if (state.kaiju && !state.gameOver && !state.upgradePending) state.paused = _settingsWasPaused;
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) for (let i = 0; i < pad.buttons.length; i++) { _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed; padInput.prevDown[i] = !!pad.buttons[i]?.pressed; }
  },
  sound: (k) => audio.ui?.(k),
  blocked: () => controlsUI.isOpen,
  openControls: () => controlsUI.open(),
  testRange(confirmed) {
    if (!confirmed && state.kaiju && !state.gameOver && !_onRange()) return 'confirm';
    if (!_onRange()) { _payRun(); if (state.kaiju && !state.gameOver) playerHistory.finish('left', { score: state.score, wave: state.wave }); flushPlayer(); }
    const q = new URLSearchParams(location.search); if (_RANGE_ASKED) q.delete('range'); else q.set('range', '1');
    location.search = q.toString();
  },
  quality: {
    get: () => QUALITY,
    // (a run in progress is thrown away by the reload: the first press only warns)
    set(tier, confirmed) { if (!confirmed) return state.kaiju && !state.gameOver ? 'confirm' : 'confirm-menu'; _reloadAt(tier); return 'reload'; },
  },
  language: { get: () => i18n.getLanguage(), set: (code) => { try { i18n.setLanguage(code); } catch (e) { /* unsupported */ } profileUI.refresh?.(); } },
});
for (const el of document.querySelectorAll('[data-open-settings]')) el.addEventListener('click', () => settingsUI.open());
function _applySettings(id) {
  const v = settings.all();
  if (!id || ['master', 'music', 'sfx', 'voice'].includes(id)) audio.setVolumes({ master: v.master / 100, music: v.music / 100, sfx: v.sfx / 100, voice: v.voice / 100 });
  if (id === 'fov') { // (live changes only: the camera and CAM_FOV start from the setting)
    CAM_FOV = v.fov;
    if (!_camOverridden && !lone && camera.fov !== CAM_FOV) { camera.fov = CAM_FOV; camera.updateProjectionMatrix(); }
  }
  if (id === 'camDist' && CAM_RIGS[v.camDist]) _camRigKey = v.camDist; // (live changes only, like the field of view)
  if (id === 'kaijuCam' && !v.kaijuCam && kcam.recording) { kcam.giveUp(); _kcForget(); } // (off in the middle of a run: at once)
  if (id === 'miniKaiju') _miniApply();
  if (id === 'camView') _camView = v.camView === 'first' ? 'first' : 'third';
  if (!id || id === 'hud') document.documentElement.style.setProperty('--hud-scale', String(v.hud));
  if (!id || id === 'reduceFlash') document.body.classList.toggle('reduce-flash', !!v.reduceFlash);
}
settings.onChange(_applySettings);
_applySettings();
_refreshControlsPanels();
// The loading screen's device card is drawn whenever the screen comes up
let _loadGoneAt = -1e9; // when the loading screen last went away
new MutationObserver(() => { const ls = document.getElementById('loading-screen'); if (!ls.classList.contains('visible')) _loadGoneAt = performance.now(); else renderDeviceCard(document.getElementById('ld-controls'), controls); })
  .observe(document.getElementById('loading-screen'), { attributes: true, attributeFilter: ['class'] });
window.addEventListener('pagehide', () => cityChallenges.flush());
window.addEventListener('pagehide', () => championshipTour.flush());
window.addEventListener('pagehide', () => achievements.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) { achievements.flush(); playerHistory.flush(); if (localMatch && state.kaiju && !state.gameOver) togglePause(true); } });

// requestPointerLock() returns a Promise in modern browsers and rejects
// (WrongDocumentError, or "user exited lock too recently") when called
// from a non-focused/transitioning document. Swallow those so they don't
// surface as unhandled rejections; older browsers return undefined.
function _requestPointerLock() {
  if (localMatch) return;
  try {
    const p = renderer.domElement.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (e) { /* not lockable right now */ }
}

// Player control gate: what updatePlayer and the look handlers may do with
// the kaiju. The defaults are the classic game; a mode that needs the body
// (wrestling: grapples, knockdowns, lock-on, cinematics) writes it through
// ctx.player.control, and _resetSeams() puts the defaults back.
//   external   an outside system owns the root: no input motion, collision,
//              yaw copy, y write, locomotion clips or attacks from here
//   move       input speed multiplier (0 = rooted)
//   melee / powers / ult   input may fire fireMelee / the powers / the ultimate
//   look       mouse, touch and stick look may turn yaw and pitch
//   loco       the per-frame idle / walk / run clip pick runs
//   faceYaw    rad or null: state.yaw eases to it at faceRate (1/s) and look
//              input no longer turns yaw (lock-on)
//   moveYaw    rad or null: basis for the movement input instead of state.yaw
//   damageMult scales wave-scaled damage taken (shells, artillery, air strikes)
const _PCTL_DEFAULTS = { external: false, move: 1, melee: true, powers: true, ult: true, look: true, loco: true, faceYaw: null, faceRate: 10, moveYaw: null, damageMult: 1 };
const _pctl = { ..._PCTL_DEFAULTS };

const keys = {};
// Press / release edges for the frame in progress (cleared at the end of
// tick): keyboard codes, 'Mouse0'..'Mouse2' and codes bound to touch buttons.
const _keyHit = {}, _keyUp = {}, _edgeCodes = [];
function _setKey(code, down) {
  if (down === !!keys[code]) return; // key repeat
  keys[code] = down;
  (down ? _keyHit : _keyUp)[code] = true;
  _edgeCodes.push(code);
}
// Is a remappable action held on the keyboard / mouse (controls.js bindings).
// The mouse buttons read the run's own latches (cleared on menus and blur).
const _codeDown = (c) => c === 'Mouse0' ? state.mouseDown : c === 'Mouse2' ? state.aimDown : !!keys[c];
const actDown = (id) => controls.kbDown(id, _codeDown);
function clearFrameEdges() {
  for (const code of _edgeCodes) { _keyHit[code] = false; _keyUp[code] = false; }
  _edgeCodes.length = 0;
  _in.wheel = 0;
}
window.addEventListener('keydown', (e) => {
  if (_startingGame && !state.kaiju) return;
  if (galleryDialog.open || _labDialog?.open) return;
  if (wrestling && !state.paused && !state.gameOver && !e.repeat) {
    const [g0, g1] = controls.kb('grab'), [k0, k1] = controls.kb('kick');
    if (e.code === g0 || e.code === g1) wrestleInput.grab = true;
    if (e.code === k0 || e.code === k1) wrestleInput.kick = true;
  }
  if(e.code==='Space' && lone && !state.paused && !state.gameOver){
    e.preventDefault();if(!e.repeat&&lone.role==='infantry')lone.jumpRequested=true;
  }
  _setKey(e.code, true);
  if (localMatch && state.kaiju && !state.gameOver && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' && !e.repeat && performance.now() - _lockLostAt > 250) togglePause(); // (not the same Esc twice)
  // Tab is a gameplay key in a run (free for a mode to bind), not focus traversal
  if (e.code === 'Tab' && !localMatch && state.kaiju && !state.gameOver && !state.paused) e.preventDefault();
});
window.addEventListener('keyup', (e) => { _setKey(e.code, false); });

window.addEventListener('mousedown', (e) => {
  if (e.button === 0) state.mouseDown = true;
  if (e.button === 2) state.aimDown = true;
  if (e.button < 3) _setKey('Mouse' + e.button, true);
  // (middle button: a gameplay button outside the classic mode, not autoscroll)
  if (e.button === 1 && state.kaiju && !state.gameOver && _mode !== MODES.waves) e.preventDefault();
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) state.mouseDown = false; if (e.button === 2) state.aimDown = false; if (e.button < 3) _setKey('Mouse' + e.button, false); });
// The right button is a gameplay button outside the classic mode: no browser menu mid-match
window.addEventListener('contextmenu', (e) => { if (state.kaiju && !state.gameOver && _mode !== MODES.waves) e.preventDefault(); });
renderer.domElement.addEventListener('contextmenu',e=>{if(lone)e.preventDefault();});

window.addEventListener('wheel', (e) => {
  _in.wheel += e.deltaY;
  // Havoc: the wheel steps the chase cam through its distances (SETTINGS · camera distance)
  if (_mode !== MODES.waves || lone || duel || wrestling || !state.kaiju || state.paused || state.gameOver) return;
  if (document.pointerLockElement !== renderer.domElement && !e.target?.closest?.('canvas')) return; // (not while a panel scrolls)
  const now = performance.now();
  if (now - _camWheelAt > 600) _camWheelAcc = 0;
  _camWheelAcc += e.deltaY;
  if (Math.abs(_camWheelAcc) < 60 || now - _camWheelStep < 220) { _camWheelAt = now; return; }
  // (first person is one step nearer than NEAR: the wheel goes in through the eyes and back out)
  if (_camView === 'first') { if (_camWheelAcc > 0) _setCamView('third'); }
  else if (_camWheelAcc < 0 && _camRigKey === 'near') _setCamView('first');
  else settings.step('camDist', Math.sign(_camWheelAcc)); // wheel back: further out
  _camWheelAcc = 0; _camWheelAt = _camWheelStep = now;
}, { passive: true });
let _camWheelAcc = 0, _camWheelAt = 0, _camWheelStep = 0;

renderer.domElement.addEventListener('click', () => {
  if (!state.gameOver && state.kaiju) _requestPointerLock();
});
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement && _pctl.look) {
    const aimSensitivity=1-(lone?.aimBlend||0)*.45;
    if(lone)lone.lookSway.add(new THREE.Vector2(e.movementX*.00025,e.movementY*.00025)).clampLength(0,.035);
    const ms = settings.get('mouseSens'), inv = settings.get('invertY') ? -1 : 1; // (SETTINGS · controls)
    if (_pctl.faceYaw === null) state.yaw -= e.movementX * 0.0024*aimSensitivity*ms;
    state.pitch -= e.movementY * 0.0018*aimSensitivity*ms*inv;
    state.pitch = THREE.MathUtils.clamp(state.pitch, lone ? -1.35 : _fpOn ? -1.2 : -0.6, lone ? 1.35 : _fpOn ? 1.15 : 0.4);
  }
});

let _fitWidth=0,_fitHeight=0,_fitPR=-1,_fitQueued=false,_fitCount=0;
function fitRenderer() {
  // Prefer visualViewport on iOS Safari -- it tracks the actually-visible area
  // (excludes the dynamic URL bar / keyboard) and updates after rotation.
  const vv = window.visualViewport;
  const w = Math.max(1,Math.round(vv ? vv.width  : window.innerWidth));
  const h = Math.max(1,Math.round(vv ? vv.height : window.innerHeight));
  const sizeChanged=w!==_fitWidth||h!==_fitHeight,prChanged=_curPR!==_fitPR;
  if(!sizeChanged&&!prChanged)return;
  _fitWidth=w;_fitHeight=h;_fitPR=_curPR;_fitCount++;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if(prChanged)renderer.setPixelRatio(_curPR);
  if(sizeChanged)renderer.setSize(w, h, true); // pixel-ratio-only changes keep the CSS size
  if (composer) {
    if(prChanged)composer.setPixelRatio(_curPR);
    if(sizeChanged)composer.setSize(w, h);
  }
  updateOrientationClass();
}
function queueFitRenderer(){
  if(_fitQueued)return;_fitQueued=true;
  requestAnimationFrame(()=>{_fitQueued=false;fitRenderer();});
}
fitRenderer();
window.addEventListener('resize', queueFitRenderer);
window.addEventListener('orientationchange', () => {
  // iOS Safari fires orientationchange before layout settles; re-fit a few times.
  queueFitRenderer();
  setTimeout(queueFitRenderer, 120);
  setTimeout(queueFitRenderer, 400);
  setTimeout(queueFitRenderer, 900);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', queueFitRenderer);
  window.visualViewport.addEventListener('scroll', queueFitRenderer);
}
// iOS sometimes leaves the page scrolled after rotation -- snap back to top
window.addEventListener('scroll', () => window.scrollTo(0, 0), { passive: true });

// ------------------------- Gamepad (Xbox controller) -------------------------
const padInput = {
  moveX: 0, moveZ: 0,
  lookX: 0, lookY: 0,
  attack: false, sprint: false, soldierFire:false, soldierAim:false, soldierSprint:false,
  // edge-trigger latches: button-X-pressed-this-frame
  pressed: { beam: false, roar: false, charge: false, stomp: false, ult: false, pause: false, grab: false, kick: false, view: false },
  prevDown: {},
  // Raw state of every button for modes with their own bindings (ctx.input.pad):
  // held, pressed-this-frame, and the analog triggers
  connected: false, down: [], hit: [], axes: [0, 0, 0, 0], lt: 0, rt: 0,
};
// Buttons a mode has taken over from their classic job (6 = LT sprint, 8 = Back pause)
const _padReserved = new Set();

// What the player is driving with right now (body[data-input]): 'pad' once a pad button or stick
// moves, 'key' on a key. The powers bar and help name that device's buttons.
let _inputNow = '';
function _setInput(kind) {
  if (kind === _inputNow) return;
  _inputNow = kind;
  document.body.dataset.input = kind;
  _refreshControlsPanels();
}
window.addEventListener('keydown', () => _setInput('key'), true);
/** Every [data-pad-btn] prompt in the page renamed for the pad in hand (✕ on a PlayStation pad, ...). */
function _padPrompts() {
  for (const el of document.querySelectorAll('[data-pad-btn]')) el.textContent = padName(el.dataset.padBtn);
  const go = document.getElementById('startBtn');
  if (go) go.dataset.pad = padName('START');
}
_padPrompts();
onPadFamily(() => { _padPrompts(); _refreshControlsPanels(); if (typeof _menuLegend === 'function' && document.getElementById('mn-legend')) _menuLegend(); });
function _padSeen(pad) {
  setPadFamily(padFamily(pad.id));
  if (_inputNow !== 'pad' && (pad.buttons.some((b) => b && b.pressed) || pad.axes.some((v) => Math.abs(v) > 0.5))) _setInput('pad');
}
// ---- rumble: a short kick in the hands on the big moments, only while a pad is what is being played with
const _rumbleAt = { t: 0, end: 0 };
function rumble(strong = 0.6, weak = 0.4, ms = 140, step = false) {
  if (_inputNow !== 'pad' || !navigator.getGamepads || !settings.get('vibration')) return;
  const now = performance.now();
  if (now - _rumbleAt.t < 70) return; // (a burst of hits is one kick, not a buzz)
  if (!step) { _rumbleAt.t = now; _rumbleAt.end = now + ms; } else if (now < _rumbleAt.end) return; // (a step neither cuts a blow short nor stands in the way of one)
  for (const p of navigator.getGamepads()) {
    const a = p && p.connected && p.vibrationActuator;
    if (a && a.playEffect) { a.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => {}); break; }
  }
}
function readGamepad() {
  if (!navigator.getGamepads) return false;
  const pads = navigator.getGamepads();
  let pad = null;
  for (const p of pads) { if (p?.connected && (!localMatch || (p.index === localMatch.seats[0].padIndex && p.id === localMatch.seats[0].padId))) { pad = p; break; } }
  if (!pad) {
    padInput.moveX = padInput.moveZ = padInput.lookX = padInput.lookY = 0;
    padInput.attack = padInput.sprint = false;
    padInput.soldierFire=padInput.soldierAim=padInput.soldierSprint=false;
    for (const k of Object.keys(padInput.pressed)) padInput.pressed[k] = false;
    if (padInput.connected) {
      padInput.connected = false; padInput.lt = padInput.rt = 0;
      padInput.down.length = 0; padInput.hit.length = 0; padInput.axes.fill(0);
    }
    return false;
  }
  _padSeen(pad);
  // Standard mapping (Xbox / PS layout):
  //  axes 0,1 = left stick; axes 2,3 = right stick
  //  buttons 0=A,1=B,2=X,3=Y, 4=LB,5=RB, 6=LT,7=RT, 8=Back,9=Start
  const dz = (v) => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / (1 - 0.18);
  padInput.moveX =  dz(pad.axes[0] || 0);
  padInput.moveZ = -dz(pad.axes[1] || 0); // up on stick = forward
  padInput.lookX =  dz(pad.axes[2] || 0);
  padInput.lookY =  dz(pad.axes[3] || 0);

  const isDown = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
  const press = (i) => isDown(i) && !padInput.prevDown[i];
  // The player's pad bindings (controls.js; defaults A smash, X / B / Y powers,
  // RB stomp, RT ult, LB / LT sprint, d-pad up / down grab / kick). A button a
  // mode has reserved (ctx.input.pad.reserve) skips its job here. A trigger
  // counts as down past 40% travel.
  const btnDown = (i) => isDown(i) || ((i === 6 || i === 7) && (pad.buttons[i]?.value || 0) > 0.4);
  const held = (id) => { const s = controls.pad(id); return !!s && s.some((i) => i !== null && !_padReserved.has(i) && btnDown(i)); };
  const hit = (id) => { const s = controls.pad(id); return !!s && s.some((i) => i !== null && !_padReserved.has(i) && (press(i) || ((i === 6 || i === 7) && (pad.buttons[i]?.value || 0) > 0.6 && !padInput.prevDown[i]))); };
  // Continuous
  padInput.attack = held('melee');
  padInput.soldierFire=(pad.buttons[7]?.value||0)>.4;
  padInput.soldierAim=(pad.buttons[6]?.value||0)>.4;
  padInput.soldierSprint=isDown(10)||isDown(4);
  padInput.sprint = held('sprint');
  // Edge-triggered: only fire once per press
  padInput.pressed.beam   = hit('beam');
  padInput.pressed.roar   = hit('roar');
  padInput.pressed.charge = hit('charge');
  padInput.pressed.stomp  = hit('stomp');
  padInput.pressed.ult    = hit('ult');
  padInput.pressed.grab = hit('grab');
  padInput.pressed.kick = hit('kick');
  padInput.pressed.view = hit('view');
  padInput.pressed.pause  = press(9) || (!_padReserved.has(8) && press(8)); // Start / Back

  padInput.connected = true;
  padInput.lt = pad.buttons[6]?.value || 0;
  padInput.rt = pad.buttons[7]?.value || 0;
  for (let i = 0; i < 4; i++) padInput.axes[i] = dz(pad.axes[i] || 0);
  // Cache button-down state for edge-detection next frame
  for (let i = 0; i < pad.buttons.length; i++) {
    const d = isDown(i);
    padInput.hit[i] = d && !padInput.prevDown[i];
    padInput.down[i] = d;
    padInput.prevDown[i] = d;
  }
  return true;
}

window.addEventListener('gamepadconnected', (e) => {
  toastMini('GAMEPAD CONNECTED · ' + (e.gamepad?.id?.slice(0, 24) || ''), 'good');
  if (e.gamepad) setPadFamily(padFamily(e.gamepad.id));
  _refreshControlsPanels(); if (controlsUI.isOpen) controlsUI.render();
});
window.addEventListener('gamepaddisconnected', () => {
  toastMini('GAMEPAD DISCONNECTED', 'bad');
  _refreshControlsPanels();
});

// ------------------------- Menu navigation (gamepad + keyboard) -------------------------
// pollMenuGamepad() fires whenever the title menu OR the upgrade modal is
// visible. It tracks a focused index (cards + START on the menu, cards
// only on the upgrade modal), navigates with D-pad / left-stick, confirms
// with A, and launches with Start.
const _menuPad = { focused: -1, cool: 0, prevDown: {}, prevAxis: 0 };
/** What the pad holds down now is not a new press for the menu. */
function _padHeld() {
  for (const p of navigator.getGamepads?.() || []) if (p?.connected) { for (let i = 0; i < p.buttons.length; i++) _menuPad.prevDown[i] = !!p.buttons[i]?.pressed; return; }
}
function _menuVisible() {
  return !document.getElementById('menu').classList.contains('hidden');
}
function _upgradeVisible() {
  return state.upgradePending === true;
}
function _setFocus(items, idx) {
  for (let i = 0; i < items.length; i++) {
    items[i].classList.toggle('pad-focus', i === idx);
  }
}
// Title menu rows for the step on screen (see _setMenuStep), top to bottom.
// Mode select: the four mode cards, then the extras (trailer, gallery).
// Fighter select: rows of fighters, the cities this mode offers, its option list
// (VS rival / soldier role) and START. The attract step has none.
function _menuRows() {
  const step = document.getElementById('menu').dataset.step;
  const shown = (el) => el.getClientRects().length > 0;
  const rows = step === 'mode' ? [
    Array.from(document.querySelectorAll('#modeCards .mode-card')).filter(shown),
    Array.from(document.querySelectorAll('.tour-entry button, .menu-extras button')).filter(shown),
  ] : step === 'fighter' ? [
    ..._rosterRows(),
    Array.from(document.querySelectorAll('#levelCards .level-card')).filter(shown),
    Array.from(document.querySelectorAll('#menu .deployment-options select, #online-fighter-btn, #lab-btn')).filter(shown),
    [document.getElementById('fs-controls-btn')].filter((el) => el && shown(el)),
    [document.getElementById('startBtn')],
  ] : [];
  // Profiles live on the mode screen; on fighter select the badge would cover the mode chip.
  if (step === 'mode') rows.push([document.querySelector('#menu [data-open-profiles]')]);
  return rows.filter((r) => r.length && r[0]);
}
function _menuTargets() {
  if (_upgradeVisible()) return Array.from(document.querySelectorAll('#upgrade-cards .ucard'));
  if (_menuVisible()) return _menuRows().flat();
  return _sheetTargets();
}
/** The buttons of the sheet on screen over a run: the pause menu, or the result screen (any: every
 *  button in both, for clearing the cursor). Top to bottom; the keys and the pad step through them. */
function _sheetTargets(any = false) {
  const shown = (el) => el.getClientRects().length > 0 && !el.disabled;
  const go = document.getElementById('gameover');
  const out = [];
  if (any || (state.gameOver && !go.classList.contains('hidden'))) out.push(...[...go.querySelectorAll('button')].filter((b) => any || shown(b)));
  if (any || (_pauseMenuShown && !state.gameOver)) out.push(...[...document.querySelectorAll('#pause-menu .sheet > button, #quality-picker-pause a')].filter((b) => any || shown(b)));
  return out;
}
let _sheetWasUp = false;
/** Title menu cursor: dx steps along the focused row (or through an option
 *  list), dy jumps rows, landing on the row's selected card when it has one.
 *  With nothing focused yet, the first press shows the cursor where it starts. */
function _menuNav(dx, dy) {
  const rows = _menuRows();
  if (!rows.length) return;
  const cur = rows.flat()[_menuPad.focused];
  let r = cur ? rows.findIndex((row) => row.includes(cur)) : -1;
  if (r < 0) { _menuFocus(_menuDefaultFocus(rows)); return; }
  let c = rows[r].indexOf(cur);
  if (dx && cur.tagName === 'SELECT') {
    const n = cur.options.length;
    cur.selectedIndex = (cur.selectedIndex + dx + n) % n;
    cur.dispatchEvent(new Event('change'));
    audio.ui?.('move');
    return;
  }
  if (dx) c = Math.max(0, Math.min(rows[r].length - 1, c + dx));
  if (dy) {
    r = Math.max(0, Math.min(rows.length - 1, r + dy));
    const sel = rows[r].findIndex((el) => el.classList.contains('selected'));
    c = sel >= 0 ? sel : Math.min(c, rows[r].length - 1);
  }
  _menuFocus(rows[r][c]);
}
function navigateMenu(dir) {
  const items = _menuTargets();
  if (!items.length) return;
  let f = _menuPad.focused;
  if (f < 0) f = 0;
  else f = Math.max(0, Math.min(items.length - 1, f + dir));
  _menuPad.focused = f;
  _setFocus(items, f);
}
function confirmMenu() {
  const items = _menuTargets();
  if (!items.length) return;
  const f = _menuPad.focused < 0 ? 0 : _menuPad.focused;
  const target = items[f];
  if (!target) return;
  // The startBtn is disabled until a monster is picked; calling click()
  // on a disabled button does nothing, which is the right behaviour.
  if (target.disabled) return;
  if (target.tagName === 'SELECT') { _menuNav(1, 0); return; } // A / Enter on a list steps through it
  target.click();
  // Fighter picked from the keys / pad: the cursor goes on to GO
  if (target.classList.contains('monster-card') && _menuVisible()) _menuFocus(document.getElementById('startBtn'));
}
function pollMenuGamepad(dt) {
  if (_startingGame) return;
  if (trophyUI.isOpen || tourUI.isOpen || challengeUI.isOpen || profileUI.isOpen || controlsUI.isOpen || settingsUI.isOpen || creditsUI?.isOpen || document.getElementById('online-lobby')?.open) return;
  const sheet = !_menuVisible() && !_upgradeVisible() && _sheetTargets().length > 0;
  if (!sheet) _sheetWasUp = false;
  if (!_menuVisible() && !_upgradeVisible() && !sheet) return;
  if (window.__boot && !window.__boot.done && !_upgradeVisible()) return; // (not under the boot screen)
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads();
  let pad = null;
  for (const p of pads) { if (p && p.connected) { pad = p; break; } }
  if (pad) _padSeen(pad);
  if (!pad) {
    // Still keep visible focus from keyboard navigation
    if (_menuPad.focused >= 0) _setFocus(_menuTargets(), _menuPad.focused);
    return;
  }
  _menuPad.cool = Math.max(0, _menuPad.cool - dt);
  const ax = pad.axes[0] || 0;
  const reel = document.getElementById('trailer-modal');
  if (reel && !reel.classList.contains('hidden')) { // (the trailer: B or START closes it; the pad drove the menu behind it)
    if ([1, 9].some((i) => pad.buttons[i]?.pressed && !_menuPad.prevDown[i])) reel.querySelector('.tm-close').click();
    for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!pad.buttons[i]?.pressed;
    return;
  }
  if (galleryDialog.open) {
    const pressed = index => pad.buttons[index]?.pressed && !_menuPad.prevDown[index];
    if (pressed(1)) galleryDialog.close();
    if (pressed(14)) galleryDialog.querySelector('[data-gallery-step="-1"]').click();
    if (pressed(15)) galleryDialog.querySelector('[data-gallery-step="1"]').click();
    for (const index of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[index] = !!pad.buttons[index]?.pressed;
    return;
  }
  if (_labDialog?.open) {
    // Evolution Lab: up / down through the perks and CLOSE, A buys or closes, B closes
    const pressed = index => pad.buttons[index]?.pressed && !_menuPad.prevDown[index];
    const ay = pad.axes[1] || 0;
    const d = (pad.buttons[12]?.pressed || ay < -0.6) ? -1 : (pad.buttons[13]?.pressed || ay > 0.6) ? 1 : 0;
    if (d && _menuPad.cool === 0) { _labFocus(_labAt + d); _menuPad.cool = 0.2; audio.ui?.('move'); }
    if (pressed(1)) _labDialog.close();
    else if (pressed(0)) {
      const b = _labButtons()[_labAt];
      if (b && !b.disabled) b.click(); // (a purchase rebuilds the rows: _labRefresh puts the cursor back)
    }
    for (const index of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[index] = !!pad.buttons[index]?.pressed;
    return;
  }
  const dpadL = !!(pad.buttons[14] && pad.buttons[14].pressed);
  const dpadR = !!(pad.buttons[15] && pad.buttons[15].pressed);
  const dpadU = !!(pad.buttons[12] && pad.buttons[12].pressed);
  const dpadD = !!(pad.buttons[13] && pad.buttons[13].pressed);
  const aPressed = !!(pad.buttons[0] && pad.buttons[0].pressed) && !_menuPad.prevDown[0];
  const bPressed = !!(pad.buttons[1] && pad.buttons[1].pressed) && !_menuPad.prevDown[1];
  const startPressed = !!(pad.buttons[9] && pad.buttons[9].pressed) && !_menuPad.prevDown[9];
  const titleMenu = _menuVisible() && !_upgradeVisible();
  const step = titleMenu ? _menuStepNow() : '';
  if (titleMenu && (aPressed || bPressed || startPressed || dpadL || dpadR || dpadU || dpadD)) _menuInputFrom('pad');

  // Horizontal nav (left-stick + D-pad). Cooldown so a held direction
  // doesn't sprint through items.
  const wantLeft  = (ax < -0.55 || dpadL);
  const wantRight = (ax > 0.55 || dpadR);
  if (step === 'title') {
    // Attract screen: any face button or Start moves on to the mode select
    if (aPressed || bPressed || startPressed) _menuAdvance();
  } else if (titleMenu) {
    const ay = pad.axes[1] || 0;
    // A held direction repeats like a console menu: one step, a pause, then a quicker run
    const dx = wantLeft ? -1 : wantRight ? 1 : 0;
    const dy = (dpadD || ay > 0.6) ? 1 : (dpadU || ay < -0.6) ? -1 : 0;
    const dir = dx || dy ? `${dx},${dy}` : '';
    if (dir !== _menuPad.dir) { _menuPad.dir = dir; _menuPad.cool = 0; _menuPad.reps = 0; }
    if (dir && _menuPad.cool === 0) { _menuNav(dx, dx ? 0 : dy); _menuPad.cool = _menuPad.reps++ ? 0.11 : 0.34; }
    // Shoulders on the fighter screen: LB / RB change the city, LT / RT the difficulty, without moving the cursor
    const edge = (i) => !!pad.buttons[i]?.pressed && !_menuPad.prevDown[i];
    if (step === 'fighter') {
      if (edge(4) || edge(5)) _menuCycleStage(edge(4) ? -1 : 1);
      if (edge(6) || edge(7)) _menuCycleLevel(edge(6) ? -1 : 1);
    }
    if (bPressed) _menuBack();
    else if (aPressed) confirmMenu();
    else if (startPressed) {
      // Start: on the mode select, takes the focused mode; on the fighter
      // select, jumps straight in once a monster is picked.
      if (step === 'mode') confirmMenu();
      else { const start = document.getElementById('startBtn'); if (start && !start.disabled) start.click(); }
    }
  } else if (sheet) {
    // Pause / result sheet: up and down (or left and right) through its buttons, A presses. A button
    // still held from play when the sheet comes up (the punch that ended the fight) is not a press.
    if (!_sheetWasUp) {
      _sheetWasUp = true;
      _menuPad.cool = 0.5;
      for (const i of [0, 1, 9, 12, 13, 14, 15]) _menuPad.prevDown[i] = !!(pad.buttons[i] && pad.buttons[i].pressed);
      return;
    }
    const ay = pad.axes[1] || 0;
    if (_menuPad.cool === 0) {
      const d = (wantLeft || dpadU || ay < -0.6) ? -1 : (wantRight || dpadD || ay > 0.6) ? 1 : 0;
      if (d) { navigateMenu(d); _menuPad.cool = 0.2; audio.ui?.('move'); }
    }
    if (aPressed) confirmMenu();
    else if (bPressed && _pauseMenuShown && !state.gameOver) togglePause(false); // (B backs out of the pause menu, as on a console)
  } else {
    if (_menuPad.cool === 0) {
      if (wantLeft)  { navigateMenu(-1); _menuPad.cool = 0.20; }
      else if (wantRight) { navigateMenu(+1); _menuPad.cool = 0.20; }
    }
    if (aPressed) confirmMenu();
  }
  // Cache button state for next frame's edge detection
  for (const i of [0, 1, 4, 5, 6, 7, 9, 12, 13, 14, 15]) {
    _menuPad.prevDown[i] = !!(pad.buttons[i] && pad.buttons[i].pressed);
  }
}
/** Fighter screen: the next / previous city this mode offers (LB / RB). */
function _menuCycleStage(d) {
  const cards = [...document.querySelectorAll('#levelCards .level-card')].filter((el) => el.getClientRects().length && !el.disabled && !el.classList.contains('locked'));
  if (cards.length < 2) return;
  const i = Math.max(0, cards.findIndex((el) => el.classList.contains('selected')));
  cards[(i + d + cards.length) % cards.length].click();
  audio.ui?.('move');
}
/** Fighter screen: the difficulty list on show (Havoc's DIFFICULTY or the title match's AI LEVEL) one step along (LT / RT). */
function _menuCycleLevel(d) {
  const sel = [...document.querySelectorAll('#havoc-level, #ai-level')].find((el) => el.getClientRects().length);
  if (!sel) return;
  const n = sel.options.length, i = Math.max(0, Math.min(n - 1, sel.selectedIndex + d));
  if (i === sel.selectedIndex) return;
  sel.selectedIndex = i;
  sel.dispatchEvent(new Event('change'));
  audio.ui?.('move');
}

// Keyboard fallback: arrow keys + Enter while the menu / upgrade modal are open.
window.addEventListener('keydown', (e) => {
  // Pause / result sheet: arrows step through its buttons, Enter / Space presses (Esc stays the pause key)
  if (_startingGame || document.getElementById('online-lobby')?.open || _labDialog?.open) return;
  if (!galleryDialog.open && !_menuVisible() && !_upgradeVisible() && _sheetTargets().length) {
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); navigateMenu(d); audio.ui?.('move'); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); confirmMenu(); return; }
  }
  if (galleryDialog.open || (!_menuVisible() && !_upgradeVisible())) return;
  if (e.target?.closest?.('.menu-extras, .tour-entry, [data-open-profiles]') && (e.key === 'Enter' || e.key === ' ')) return;
  if (_menuVisible() && !_upgradeVisible()) {
    // Title menu: steps (attract -> mode -> fighter), rows, Esc / Backspace back
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key) || e.key === 'Tab') return;
    if (e.target?.tagName === 'SELECT' && e.key !== 'Escape') return; // an open native list keeps its keys
    _menuInputFrom('key');
    const step = _menuStepNow();
    if (step === 'title') {
      if (e.key !== 'Escape' && !e.repeat) { e.preventDefault(); _menuAdvance(); }
      return;
    }
    const nav = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (nav) { e.preventDefault(); _menuNav(nav[0], nav[1]); }
    else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); _menuBack(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); confirmMenu(); }
    return;
  }
  if (e.key === 'ArrowLeft')  { e.preventDefault(); navigateMenu(-1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); navigateMenu(+1); }
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    if (!e.repeat) confirmMenu(); // (SPACE is STOMP: one held as the wave ends took the first card, and the next hand's too)
  }
});

// ------------------------- Touch / mobile input -------------------------
const touchInput = {
  moveX: 0, moveZ: 0,    // -1..1 from joystick
  attackHeld: false,
  sprint: false,
  // active pointer ids for joystick / camera
  joyId: null, joyStartX: 0, joyStartY: 0, joyCx: 0, joyCy: 0,
  lookId: null, lookLastX: 0, lookLastY: 0,
};

// The player's touch layout (controls.js touch settings, set on the CONTROLS screen):
// mirrored for the left hand (not in Lone Soldier, which has its own HUD), button
// scale, fixed or floating stick, RUN toggle or hold, look sensitivity.
let _touchCfg = controls.touch();
function _applyTouchSettings() {
  _touchCfg = controls.touch();
  document.body.classList.toggle('touch-left', _touchCfg.hand === 'left');
  document.documentElement.style.setProperty('--touch-scale', String(TOUCH_SCALE[_touchCfg.size] || 1));
}
const _touchLeft = () => _touchCfg.hand === 'left' && !document.body.classList.contains('lone-mode');
_applyTouchSettings();
controls.onChange(_applyTouchSettings);

const joystickEl = document.getElementById('joystick');
const joyZone = document.getElementById('joy-zone');
const knobEl = joystickEl ? joystickEl.querySelector('.knob') : null;
const attackBtn = document.getElementById('attack-btn');
const sprintBtn = document.getElementById('sprint-btn');
const pauseBtn = document.getElementById('pause-btn');

function setKnob(dx, dy) {
  if (!knobEl) return;
  knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
function resetJoystick() {
  touchInput.moveX = 0; touchInput.moveZ = 0;
  touchInput.joyId = null;
  setKnob(0, 0);
  if (joystickEl) { joystickEl.style.transform = ''; joystickEl.classList.remove('active'); }
}

// Reset held controls at focus/menu/match boundaries; a lost key-up must not
// carry a held attack, joystick or keyboard direction into the next match.
// SMASH held, from mouse / keys, the touch button or the pad. SETTINGS · SMASH 'toggle':
// a press starts attacking and the next press stops (edges, so two reads a frame agree).
let _atkLatch = false, _atkPrev = false;
function _attackHeld() {
  const raw = !!(actDown('melee') || touchInput.attackHeld || padInput.attack);
  if (settings.get('holdAttack') !== 'toggle') { _atkPrev = raw; _atkLatch = false; return raw; }
  if (raw && !_atkPrev) _atkLatch = !_atkLatch;
  _atkPrev = raw;
  return _atkLatch;
}
function clearRunInput() {
  _atkLatch = false;
  state.mouseDown = state.aimDown = false;
  for (const code of Object.keys(keys)) keys[code] = false;
  for (const code of Object.keys(_keyHit)) delete _keyHit[code];
  for (const code of Object.keys(_keyUp)) delete _keyUp[code];
  _edgeCodes.length = 0;
  resetJoystick();
  touchInput.attackHeld = touchInput.sprint = false;
  touchInput.lookId = null;
  _in.moveX = _in.moveZ = _in.wheel = 0; _in.attack = _in.sprint = false;
  onlineSession?.releaseInput();
}
window.addEventListener('blur', clearRunInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearRunInput(); });

// Floating joystick: a touch anywhere in the lower-left zone moves the base
// under the thumb (kept fully on screen); it returns to its rest spot on release.
if (joystickEl && joyZone) {
  let joyMax = 50;
  const handleJoyStart = (id, cx, cy) => {
    joystickEl.style.transform = '';
    const r = joystickEl.getBoundingClientRect();
    const rad = r.width / 2;
    joyMax = rad * 0.6;
    // Fixed stick: the base stays at its rest spot and the knob follows the thumb from there
    const fixed = _touchCfg.stick === 'fixed';
    const x = fixed ? r.left + rad : _touchLeft() ? Math.min(window.innerWidth - rad - 8, Math.max(window.innerWidth / 2, cx)) : Math.max(rad + 8, Math.min(window.innerWidth / 2, cx));
    const y = fixed ? r.top + rad : Math.max(rad + 8, Math.min(window.innerHeight - rad - 8, cy));
    joystickEl.style.transform = `translate(${x - (r.left + rad)}px, ${y - (r.top + rad)}px)`;
    joystickEl.classList.add('active');
    touchInput.joyCx = x;
    touchInput.joyCy = y;
    touchInput.joyId = id;
    handleJoyMove(cx, cy);
  };
  const handleJoyMove = (cx, cy) => {
    const dx = cx - touchInput.joyCx;
    const dy = cy - touchInput.joyCy;
    const max = joyMax;
    const len = Math.hypot(dx, dy);
    const nx = len > max ? dx * max / len : dx;
    const ny = len > max ? dy * max / len : dy;
    setKnob(nx, ny);
    touchInput.moveX = nx / max;
    touchInput.moveZ = -ny / max; // up on screen = forward
  };
  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (touchInput.joyId !== null) return;
    const t = e.changedTouches[0];
    handleJoyStart(t.identifier, t.clientX, t.clientY);
  }, { passive: false });
  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === touchInput.joyId) {
        handleJoyMove(t.clientX, t.clientY);
      }
    }
  }, { passive: false });
  const endJoy = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchInput.joyId) resetJoystick();
    }
  };
  joyZone.addEventListener('touchend', endJoy);
  joyZone.addEventListener('touchcancel', endJoy);
}

if (attackBtn) {
  attackBtn.addEventListener('touchstart', (e) => {
    e.preventDefault(); touchInput.attackHeld = true; _setKey('TouchAttack', true);
    if (wrestling && !state.gameOver && !state.paused) wrestleInput.punch = true;
  }, { passive: false });
  const endAtk = (e) => { e.preventDefault(); touchInput.attackHeld = false; _setKey('TouchAttack', false); };
  attackBtn.addEventListener('touchend', endAtk);
  attackBtn.addEventListener('touchcancel', endAtk);
}

if (sprintBtn) {
  // RUN: a toggle, or (touch setting run: 'hold') only while the thumb is on it
  sprintBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    touchInput.sprint = _touchCfg.run === 'hold' ? true : !touchInput.sprint;
    sprintBtn.classList.toggle('on', touchInput.sprint);
  }, { passive: false });
  const endRun = (e) => {
    if (_touchCfg.run !== 'hold') return;
    e.preventDefault(); touchInput.sprint = false; sprintBtn.classList.remove('on');
  };
  sprintBtn.addEventListener('touchend', endRun);
  sprintBtn.addEventListener('touchcancel', endRun);
}

// HUD menu button (touch and mouse) + the pause sheet's buttons
if (pauseBtn) {
  pauseBtn.addEventListener('touchstart', (e) => { e.preventDefault(); togglePause(); }, { passive: false });
  pauseBtn.addEventListener('click', () => togglePause());
}
document.getElementById('resume-btn')?.addEventListener('click', () => {
  togglePause(false);
  if (!touchUI && state.kaiju) _requestPointerLock();
});
// STOMP, SMASH and the mouse are still being pressed as the kaiju falls: for a moment the result screen takes
// no press (it went straight into a new run, past the score and the highlights)
let _goShownAt = -1e9;
document.getElementById('gameover')?.addEventListener('click', (e) => {
  if (performance.now() - _goShownAt < 1000) { e.stopPropagation(); e.preventDefault(); }
}, true);
document.getElementById('goRetryBtn')?.addEventListener('click', _playAgain);
/** A run walked away from (quit, or a reload for another graphics quality) has still earned what it earned: its DNA and
 *  its score are paid out. Returns what _havocRunFinish does, null outside a Havoc run. */
function _payRun() {
  const end = state.run && !state.gameOver ? _havocRunFinish(false) : null;
  if (end) trySetHighScore(state.score);
  return end;
}
/** Changes the graphics quality: the page reloads, so a run in progress is paid out and entered in the history first. */
function _reloadAt(tier) {
  _payRun();
  if (state.kaiju && !state.gameOver) playerHistory.finish('left', { score: state.score, wave: state.wave });
  flushPlayer();
  setQualityAndReload(tier);
}
document.getElementById('quit-btn')?.addEventListener('click', () => {
  if (!state.kaiju || state.gameOver) return;
  if (_FIRST) { window.__taste.leave('skipped'); return; }
  state.paused = false;
  audio.stopMusic();
  const end = _payRun();
  _hideRunHUD();
  restartInPlace();
  if (end) { _labRefresh(); if (end.dna > 0) toast(`+${end.dna.toLocaleString()} DNA`, 'good'); }
});

// Camera drag: any touch outside the controls (and the joystick zone) looks
const _touchControls = []; // extra control elements a mode registered (ctx.input.registerTouchControl)
function isOnControl(target) {
  if (!target || !target.closest) return false;
  for (let i = 0; i < _touchControls.length; i++) if (_touchControls[i].contains(target)) return true;
  return !!target.closest('#joy-zone, #attack-btn, #sprint-btn, #grab-btn, #view-btn, #pause-btn, #vs-moves, #lone-hud button, #powers, #menu, #gameover, #pause-menu, #upgrade-modal, #trophy-room, #championship-tour, #havoc-challenges, #player-profiles, #local-controls');
}
window.addEventListener('touchstart', (e) => {
  if (!touchUI || state.gameOver || !state.kaiju) return;
  for (const t of e.changedTouches) {
    if (t.identifier === touchInput.joyId) continue;
    if (isOnControl(t.target)) continue;
    if (touchInput.lookId !== null) continue;
    touchInput.lookId = t.identifier;
    touchInput.lookLastX = t.clientX;
    touchInput.lookLastY = t.clientY;
  }
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (!touchUI) return;
  for (const t of e.changedTouches) {
    if (t.identifier !== touchInput.lookId) continue;
    const dx = t.clientX - touchInput.lookLastX;
    const dy = t.clientY - touchInput.lookLastY;
    touchInput.lookLastX = t.clientX;
    touchInput.lookLastY = t.clientY;
    if (!_pctl.look) continue;
    const sens = _touchCfg.look || 1;
    if (_pctl.faceYaw === null) state.yaw -= dx * 0.005 * sens;
    state.pitch -= dy * 0.004 * sens * (settings.get('invertY') ? -1 : 1);
    state.pitch = THREE.MathUtils.clamp(state.pitch, lone ? -1.35 : _fpOn ? -1.2 : -0.6, lone ? 1.35 : _fpOn ? 1.15 : 0.4);
  }
}, { passive: true });
const endLook = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchInput.lookId) touchInput.lookId = null;
  }
};
window.addEventListener('touchend', endLook);
window.addEventListener('touchcancel', endLook);

// ------------------------- Level select UI -------------------------
let _showLevel = () => {}; // highlights a level card (set by the block below)
// Two cards above the monsters. Picking one only records the choice; the
// city is swapped when the run starts (_startGameInner -> _switchLevel),
// behind the loading screen.
{
  const levelDiv = document.getElementById('levelCards');
  const title = document.getElementById('levelTitle');
  const showLevel = (lv) => {
    if (levelDiv) levelDiv.querySelectorAll('.level-card').forEach((c) => c.classList.toggle('selected', c.dataset.level === lv));
    if (title) title.innerHTML = `<span class="jp-line">${LEVELS[lv].h2jp}</span>${LEVELS[lv].h2}`;
  };
  if (levelDiv) {
    for (const lv of Object.keys(LEVELS)) {
      const L = LEVELS[lv];
      if (L.range || L.first) continue; // (no card: it is opened in SETTINGS, DISPLAY)
      const card = document.createElement('div');
      card.className = 'level-card';
      card.dataset.level = lv;
      card.innerHTML = `<b><span class="jp">${L.jp}</span><span class="nm">${L.name}</span><span class="sn">${L.short || L.name}</span></b><span>${L.tag.replace(/^(.*?·)\s*/, '<i>$1</i> ')}</span>`; // (<i>: "TIME ·" stays whole, so a tag that wraps breaks after the dot)
      card.title = L.name;
      card.hidden = !_stageOpen(lv);
      card.addEventListener('click', () => {
        // The Title Match needs an arena: another city goes back to Kaiju Havoc
        if (modePicker.value === 'title' && !L.arena) modePicker.value = 'havoc';
        _setLevel(lv); showLevel(lv);
      });
      levelDiv.appendChild(card);
    }
  }
  showLevel(selectedLevel);
  _showLevel = showLevel;
  _refreshStageCards();
}
/** The stages on show (the holiday one comes with Santa: _findSanta). */
function _refreshStageCards() {
  const div = document.getElementById('levelCards');
  for (const c of div.children) c.hidden = !_stageOpen(c.dataset.level);
  div.classList.toggle('seven', [...div.children].filter((c) => !c.hidden).length > 6);
}

// Slot icons: 32x32 filled glyphs, drawn for a distinct silhouette at
// ~40 px. Names differ per monster, the slot meaning doesn't: snout blast,
// fanged roar, horned charge, clawed stomp, atomic ultimate. Shapes fill
// with the slot's accent (currentColor) and a thin dark outline; .d = dark
// detail, .t = teeth, .s = bold accent stroke, .z / .o = dark strokes over the fill.
const POWER_ICONS = {
  beam: '<path d="M19.5 14.4 L31.5 8.6 L31.5 23.4 L19.5 17.6 Z"/>'
    + '<path class="z" d="M20.4 16 L22.6 14.4 L24.4 17.6 L26.6 13.8 L28.6 17.4 L31 14.8"/>'
    + '<path d="M0.6 12.5 L3.6 7.8 L8.5 5.4 L10.5 3.6 L13 5.6 L20.5 7.8 L23 10.2 L9.5 15.3 L21 21.2 L19.8 23.6 L9 23.6 L3.5 22.6 L0.6 19 Z"/>'
    + '<path class="t" d="M11.2 14.3 L12.2 12.2 L13.4 13.4 Z M14.2 12.9 L15.2 10.8 L16.4 12 Z M17.2 11.6 L18.2 9.7 L19.2 10.8 Z M19.9 10.6 L20.8 8.9 L21.7 9.8 Z M11.4 16.2 L12.6 18.3 L13.4 16.9 Z M14.4 17.8 L15.6 19.8 L16.4 18.5 Z M17.4 19.3 L18.6 21.3 L19.4 20 Z"/>'
    + '<path class="d" d="M8.6 7.4 L12.6 7.2 L11 8.8 Z"/><circle class="d" cx="20.4" cy="8.8" r="0.7"/>'
    + '<path d="M2.6 7.4 L2.2 3.6 L5 5.6 Z M5.8 5.6 L6.2 1.6 L8.4 4.6 Z"/>',
  roar: '<path class="s" d="M4.5 10 Q1.2 16 4.5 22 M27.5 10 Q30.8 16 27.5 22"/>'
    + '<path d="M7.5 9.5 Q16 2.5 24.5 9.5 Q27 16 24.5 22.5 Q16 29.5 7.5 22.5 Q5 16 7.5 9.5 Z"/>'
    + '<path class="d" d="M10 11.5 Q16 7.5 22 11.5 Q23.6 16 22 20.5 Q16 24.5 10 20.5 Q8.4 16 10 11.5 Z"/>'
    + '<path d="M10.6 11.2 L12.4 16.4 L14.2 10.2 Z M17.8 10.2 L19.6 16.4 L21.4 11.2 Z M11 20.8 L13 16.8 L14.8 21.6 Z M17.2 21.6 L19 16.8 L21 20.8 Z"/>',
  charge: '<path class="s" d="M1.5 13.5 H7.5 M1 18 H7 M2.5 22.5 H8.5"/>'
    + '<path d="M10 13 Q16 9.5 23 12 Q28.5 14 29.5 19.5 Q26 23.5 19 23.5 Q12 23.5 10 19.5 Z"/>'
    + '<path d="M24 13.8 Q27.5 6 31.2 3.5 Q31 10.5 27.6 16 Z"/>'
    + '<path d="M18.5 11.6 Q20 7 23 5.8 Q22.8 9.5 21.8 12.2 Z"/>'
    + '<path d="M11.6 12 L12.4 7.6 L15.4 10.6 Z"/>'
    + '<circle class="d" cx="18.8" cy="16" r="1.6"/><circle class="d" cx="27.2" cy="20" r="0.9"/>',
  stomp: '<ellipse class="s" cx="16" cy="26.5" rx="13.5" ry="3.2"/>'
    + '<path class="s" d="M3.5 22.5 L6 24 L5 26 M28.5 22.5 L26 24 L27 26"/>'
    + '<path d="M9.5 18.5 Q16 13.5 22.5 18.5 Q24 24.5 16 25.5 Q8 24.5 9.5 18.5 Z"/>'
    + '<ellipse cx="9" cy="12.8" rx="2.6" ry="3.2"/><ellipse cx="16" cy="10.2" rx="2.7" ry="3.4"/><ellipse cx="23" cy="12.8" rx="2.6" ry="3.2"/>'
    + '<path d="M7.4 10 L8.6 5.6 L10.4 9.8 Z M14.4 7.2 L16 2.4 L17.6 7.2 Z M21.6 9.8 L23.4 5.6 L24.6 10 Z"/>',
  ult: '<path d="M16 0.8 L18.6 9 L25.8 4.4 L22.4 12.2 L31 13.2 L23.8 17.6 L29.6 24.4 L21.4 22.6 L21 31 L16 24.4 L11 31 L10.6 22.6 L2.4 24.4 L8.2 17.6 L1 13.2 L9.6 12.2 L6.2 4.4 L13.4 9 Z"/>'
    + '<ellipse class="o" cx="16" cy="16" rx="9" ry="3.3"/><ellipse class="o" cx="16" cy="16" rx="9" ry="3.3" transform="rotate(60 16 16)"/><ellipse class="o" cx="16" cy="16" rx="9" ry="3.3" transform="rotate(-60 16 16)"/>'
    + '<circle class="d" cx="16" cy="16" r="2.6"/>',
};

let lone = null;
let duel = null;
let wrestling = null;
const wrestleInput = { grab: false, kick: false, punch: false };
const grapplePrompt = document.getElementById('grapple-prompt');
const grappleControls = document.getElementById('vs-moves');
const grappleButton = document.getElementById('vs-grab');
for (const [id, key] of [['vs-grab', 'grab'], ['vs-kick', 'kick']]) {
  document.getElementById(id).addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (wrestling && !state.gameOver && !state.paused) wrestleInput[key] = true;
  });
}
const modePicker = document.getElementById('game-mode');
const playersPicker = document.getElementById('match-players');
const devicesPicker = document.getElementById('local-devices');
const rivalPicker = document.getElementById('vs-rival');
const havocLevelPicker = document.getElementById('havoc-level'); // (how hard a Havoc run is: havocRun.js HAVOC_LEVELS)
const aiLevelPicker = document.getElementById('ai-level'); // (the Title Match rival's skill: easy / medium / hard)
for (const key of rosterKeys()) rivalPicker.add(new Option(MONSTERS[key].name, key));
const vsWarning = document.getElementById('vs-warning');
const bossName = document.getElementById('boss-name');
const militaryBossName = bossName.textContent;

function rivalKey(playerKey) {
  return rivalPicker.value || Object.keys(MONSTERS).find(key => key !== playerKey);
}

/** A stage's name for a narrow label: the full name and the short one, CSS shows the one that fits (.lv-nm / .lv-sn). */
const _lvName = (lv) => `<span class="lv-nm">${LEVELS[lv].name}</span><span class="lv-sn">${LEVELS[lv].short || LEVELS[lv].name}</span>`;
function _syncDeployment() {
  const active = modePicker.value === 'lone';
  const vs = modePicker.value === 'vs';
  const title = modePicker.value === 'title';
  // (training is the Title Match's: any other mode falls back to solo)
  const trainOpt = playersPicker.querySelector('option[value="tutorial"]');
  if (trainOpt) trainOpt.hidden = trainOpt.disabled = !title;
  if (!title && playersPicker.value === 'tutorial') playersPicker.value = 'solo';
  const training = title && playersPicker.value === 'tutorial';
  const local = (vs || title) && playersPicker.value === 'local';
  document.getElementById('menu').classList.toggle('local-setup', local);
  document.getElementById('match-players-label').hidden = !(vs || title);
  document.getElementById('ai-level-label').hidden = !(title && !local && !training);
  document.getElementById('havoc-level-label').hidden = modePicker.value !== 'havoc';
  document.getElementById('local-devices-label').hidden = !local;
  document.getElementById('local-menu-help').hidden = !local;
  document.getElementById('vs-rival-name').textContent = local ? 'PLAYER 2' : 'AI RIVAL';
  // The Title Match is staged in Chicago's arena: picking it moves the menu there
  if (title && !LEVELS[selectedLevel].arena) {
    const lv = Object.keys(LEVELS).find((k) => LEVELS[k].arena);
    _setLevel(lv); _showLevel(lv);
    return; // _setLevel synced again
  }
  document.getElementById('vs-rival-label').hidden = !(vs || local);
  document.getElementById('vs-menu-help').hidden = !vs;
  document.getElementById('title-menu-help').hidden = !title;
  if (title) document.getElementById('title-menu-help').textContent = `Best of three falls in a ring raised in the middle of ${LEVELS[selectedLevel].name === 'WASHINGTON DC' ? 'Washington DC' : LEVELS[selectedLevel].name.replace(/\B\w+/g, (w) => w.toLowerCase())}. Strike, grapple, whip your rival through the streets and pin for the three-count.`;
  if (training) document.getElementById('title-menu-help').textContent = 'A training session with a partner who will not fight back. Seventeen short lessons: strikes, blocks, reversals, grapples, powers, the finisher and the pin. Nothing is recorded.';
  document.getElementById('lone-role-label').hidden = !active;
  document.getElementById('lone-menu-help').hidden = !active;
  document.getElementById('startBtn').textContent = active ? 'DEPLOY · LONE SOLDIER' : vs ? 'FIGHT · VS' : title ? 'RING THE BELL' : 'UNLEASH HAVOC'; // (the mode stands beside the button: with it on the button too, Spanish ran off the screen)
  document.getElementById('menu').classList.toggle('soldier-deployment',active);
  document.querySelector('#menu .starring').textContent=active?'CHOOSE YOUR OPPONENT':vs||title?'CHOOSE YOUR FIGHTER':'CHOOSE YOUR KAIJU';
  document.querySelector('#rotate-hint .rh-sub').textContent=active?'Move with your left thumb · Look and fire with your right':'Kaiju Havoc plays sideways: one thumb moves, the other smashes';
  const hints={infantry:'SPACE / A JUMP · RMB / LT AIM · R / X RELOAD',tank:'MOUSE AIM · LMB / RT CANNON · SHIFT MOVE FASTER',helicopter:'E / SPACE ASCEND · Q / C DESCEND · LMB / RT FIRE'};
  // (Lone Soldier keeps its own fixed controls: a hint in place of the kaiju's CONTROLS panel)
  const loneHint = document.querySelector('#menu .menu-hint.lone-hint');
  const fixedHint = active ? `WASD MOVE · MOUSE LOOK · LMB / RT FIRE<br>${hints[document.getElementById('lone-role').value]}`
    : local ? 'P1: WASD · V STRIKE · F HEAVY · E GRAB · C BLOCK<br>P2: ARROWS · J STRIKE · K HEAVY · L GRAB · O BLOCK<br>CONTROLLERS: STICK MOVE · A STRIKE · B GRAB · LT BLOCK · START PAUSE' : '';
  if (loneHint) loneHint.innerHTML = fixedHint;
  document.getElementById('menu').classList.toggle('fixed-controls', !!fixedHint);
  const monster=MONSTERS[state.monsterKey],role=document.getElementById('lone-role').selectedOptions[0]?.textContent.split(' · ')[0];
  if (local) {
    document.getElementById('startBtn').textContent = 'FIGHT';
    if (vs) document.getElementById('vs-menu-help').textContent = 'Local brawl: one fall decides it. Fight in the city ring, grapple and pin, or knock your opponent out.';
  } else document.getElementById('vs-menu-help').textContent = 'Two Kaiju Enter, One Kaiju Leaves. Punch, grapple, and throw your rival through the city.';
  const matchup = (vs || local) && monster ? `${monster.name} vs ${MONSTERS[rivalKey(state.monsterKey)].name}` : null;
  document.getElementById('deployment-selection').innerHTML=monster
    ? `${matchup || `${active?`${role} vs `:''}${monster.name}`} · ${_lvName(selectedLevel)}${local ? title ? ' · LOCAL WRESTLING' : ' · LOCAL BRAWL' : title ? ' · TITLE MATCH' : ''}`
    : active?'CHOOSE YOUR OPPONENT':'CHOOSE YOUR KAIJU';
  _menuSyncMode();
}
if (/[?&]mode=wrestling\b/.test(location.search)) modePicker.value = 'title';
modePicker.addEventListener('change',_syncDeployment);
playersPicker.addEventListener('change', _syncDeployment);
devicesPicker.addEventListener('change', _syncDeployment);
rivalPicker.addEventListener('change', _syncDeployment);
aiLevelPicker.addEventListener('change', _saveMenuPick);
havocLevelPicker.addEventListener('change', _saveMenuPick);
document.getElementById('lone-role').addEventListener('change',_syncDeployment);
_syncDeployment();
function updateLoneSoldier(dt) {
  readGamepad();
  if(padInput.pressed.pause){togglePause();return;}
  tickStand(); tickCarGround(dt, world); unitsOnGround(world.enemies, dt); // (as updateWorldEffects does for the kaiju's own modes)
  lone.update(dt, {
    x: (+!!keys.KeyD)-(+!!keys.KeyA)+touchInput.moveX+padInput.moveX,
    z: (+!!keys.KeyW)-(+!!keys.KeyS)+touchInput.moveZ+padInput.moveZ,
    vertical: (+!!(keys.KeyE || keys.Space || lone.touchAscend))-(+!!(keys.KeyQ || keys.KeyC || lone.touchDescend)),
    jump: keys.Space || padInput.attack || lone.touchJump || lone.jumpRequested,
    sprint: keys.ShiftLeft || padInput.soldierSprint || touchInput.sprint,
    fire: state.mouseDown || touchInput.attackHeld || padInput.soldierFire,
    aim: state.aimDown || padInput.soldierAim || lone.touchAim,
    reload: keys.KeyR || padInput.pressed.beam || lone.touchReload,
    lookX: padInput.lookX, lookY: padInput.lookY,
  });
  lone.touchReload=false;
  lone.jumpRequested=false;
  followSoldierShadow(sun,soldierShadowAnchor,lone.pos,_sunOffset);
  world._fxSpawned = world._dbSpawned = 0;
  vfx.tickParticles(dt); updateAtomicBlasts(dt); updateKaijuPowers(dt);
  for (let i=world.effects.length-1;i>=0;i--) { const e=world.effects[i];e.tick(dt);if(e.dead)world.effects.splice(i,1); }
  while(world.effects.length>MAX_EFFECTS) finishEffect(world.effects.shift());
  for(let i=world.debris.length-1;i>=0;i--) {
    const d=world.debris[i];d.userData.life-=dt;
    if(d.userData.life<=0){d.removeFromParent();_disposeDebris(d);world.debris.splice(i,1);continue;}
    d.userData.vel.y-=25*dt;d.position.addScaledVector(d.userData.vel,dt);
    const floor=.2+groundY(d.position.x,d.position.z);if(d.position.y<floor){d.position.y=floor;d.userData.vel.multiplyScalar(.2);}
  }
  while(world.debris.length>MAX_DEBRIS){const d=world.debris.shift();d.removeFromParent();_disposeDebris(d);}
  flushBodiesIM(world.bodiesIM);
  for(const a of world.cityAnimators || [])a.update(dt,world.time);
}

// ------------------------- Monster select UI -------------------------
// Build cards immediately with the emoji visible, THEN swap in rendered 3D
// portraits async so the title screen never appears blank if the preview
// renderer is slow (e.g. iPhone) or fails.
window.__boot?.set('city', 1); // (the boot screen's first part: the top-level build above is done)
const cardsDiv = document.getElementById('monsterCards');
const _cardEls = {};
function _rosterRows() {
  const columns = Number(getComputedStyle(cardsDiv).getPropertyValue('--roster-columns')) || 3;
  const cards = Array.from(cardsDiv.children);
  const rows = [];
  for (let i = 0; i < cards.length; i += columns) rows.push(cards.slice(i, i + columns));
  return rows;
}
function _addCard(key) {
  const m = MONSTERS[key];
  const card = document.createElement('div');
  card.className = m.holiday ? 'monster-card holiday' : 'monster-card';
  card.dataset.key = key;
  if (m.previewVideo) card.dataset.previewVideo = m.previewVideo;
  card.innerHTML = `
    <div class="preview" style="background:${m.bg}"><span class="preview-emoji">${m.emoji}</span></div>
    <h3>${m.name}</h3>
    <p>${m.description}</p>
    <div class="stat">HP ${m.stats.hp} · SPD ${m.stats.speed} · MELEE ${m.stats.melee}</div>
    <div class="stat pw-stat beam"><svg viewBox="0 0 32 32" aria-hidden="true">${POWER_ICONS.beam}</svg>${m.beam.name}</div>
    <div class="stat pw-stat roar"><svg viewBox="0 0 32 32" aria-hidden="true">${POWER_ICONS.roar}</svg>${m.roar.name}</div>
    <div class="stat pw-stat charge"><svg viewBox="0 0 32 32" aria-hidden="true">${POWER_ICONS.charge}</svg>${m.charge.name}</div>
  `;
  card.addEventListener('click', () => {
    document.querySelectorAll('.monster-card').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    state.monsterKey = key;
    document.getElementById('startBtn').disabled = false;
    _syncDeployment();
  });
  cardsDiv.appendChild(card);
  _cardEls[key] = card;
  cardsDiv.classList.toggle('ten', cardsDiv.children.length > 9);
}
for (const key of rosterKeys()) _addCard(key);
console.info('[KAIJU HAVOC] menu cards built:', cardsDiv.children.length, 'isMobile:', isMobile);
// The last run's choices come back (mode, fighter, VS rival, soldier role; the stage has its own key,
// LEVEL_KEY), and a fighter is always picked, so GO works the moment the fighter step opens: the one
// played last, else the first in the roster (the one the showcase opens on)
const MENU_PICK_KEY = 'kaijuMenuPick';
function _saveMenuPick() {
  try {
    playerStorage.setItem(MENU_PICK_KEY, JSON.stringify({ mode: modePicker.value, monster: state.monsterKey,
      rival: rivalPicker.value, aiLevel: aiLevelPicker.value, havocLevel: havocLevelPicker.value, players: playersPicker.value === 'tutorial' ? 'solo' : playersPicker.value, devices: devicesPicker.value, role: document.getElementById('lone-role').value }));
  } catch (e) { /* not persisted */ }
}
{
  let saved = null;
  try { saved = JSON.parse(playerStorage.getItem(MENU_PICK_KEY) || 'null'); } catch (e) { /* none */ }
  const has = (sel, v) => v != null && [...sel.options].some((o) => o.value === v);
  if (saved && !/[?&]mode=/.test(location.search) && has(modePicker, saved.mode)) modePicker.value = saved.mode;
  if (saved && has(playersPicker, saved.players)) playersPicker.value = saved.players;
  if (saved && has(devicesPicker, saved.devices)) devicesPicker.value = saved.devices;
  if (saved && has(rivalPicker, saved.rival)) rivalPicker.value = saved.rival;
  if (saved && has(aiLevelPicker, saved.aiLevel)) aiLevelPicker.value = saved.aiLevel;
  if (saved && has(havocLevelPicker, saved.havocLevel)) havocLevelPicker.value = saved.havocLevel;
  const role = document.getElementById('lone-role');
  if (saved && has(role, saved.role)) role.value = saved.role;
  const key = saved && _cardEls[saved.monster] ? saved.monster : Object.keys(MONSTERS)[0]; // (a holiday guest picked last may be off the menu again)
  _cardEls[key]?.click();
  _syncDeployment();
}
window.__dbg && window.__dbg('DBG · cards built: ' + cardsDiv.children.length + ' · isMobile=' + isMobile, '#9f9');
// Portrait priority chain:
//   1. Static image at assets/<key>.{png,jpg,jpeg,webp}  (artist-supplied; wins)
//   2. 3D-rendered preview from buildKaiju()             (procedural fallback)
//   3. Emoji shown in the .preview slot                  (always present)
const _staticCovered = new Set();
function _setCardImage(key, url) {
  const card = _cardEls[key];
  if (!card) return;
  const m = MONSTERS[key];
  const prev = card.querySelector('.preview');
  if (!prev) return;
  prev.style.background = `url(${url}) center/contain no-repeat, ${m.bg}`;
  const emo = prev.querySelector('.preview-emoji');
  if (emo) emo.style.display = 'none';
  if (key === _shownFighter) _showFighter(key, true);
}
function _tryStaticImage(key) {
  return new Promise((resolve) => {
    // One file per monster, one format (rendered by tools/portraits.html): a
    // single request, no probing of other extensions (each miss was a 404)
    const url = `assets/${MONSTERS[key].portrait}`;
    const img = new Image();
    img.src = url;
    // decoded before it is shown (the boot screen waits on _portraitsReady)
    img.decode().then(() => { _staticCovered.add(key); _setCardImage(key, url); resolve(true); }, () => resolve(false));
  });
}
const _renderPreviewsLazy = () => {
  try {
    const missing = rosterKeys().filter(key => !_staticCovered.has(key));
    if (!missing.length) return;
    const previews = renderMonsterPreviews(isMobile ? 160 : 220, missing);
    for (const key of Object.keys(previews)) {
      if (_staticCovered.has(key)) continue; // artist asset already loaded
      if (previews[key]) _setCardImage(key, previews[key]);
    }
  } catch (e) { console.warn('preview render failed; keeping emoji fallback', e); }
};
// Static images are probed in parallel; the 3D fallback renders right after,
// only for a monster whose image failed (every monster ships one, so normally
// never). Both happen under the boot screen: "Boot prewarm" waits on this.
const _portraitsReady = _FIRST ? Promise.resolve() : Promise.all(rosterKeys().map(_tryStaticImage)).then((results) => {
  // If every monster got a static image, skip the 3D render entirely.
  if (results.every(Boolean)) return;
  _renderPreviewsLazy();
});
document.getElementById('startBtn').addEventListener('click', () => {
  if (!state.monsterKey) return;
  _saveMenuPick();
  audio.init();
  audio.resume();
  startGame(state.monsterKey);
});

// Render existing high score on the menu
function _showBest() {
  const hs = getHighScore();
  const el = document.getElementById('highscore-display');
  if (el) el.textContent = hs > 0 ? `BEST · ${hs.toLocaleString()}` : 'NEW CITY · NO RECORDS YET';
}
_showBest();

// ------------------------- Title screen flow -------------------------
// #menu[data-step]: 'title' (attract: logo, PRESS ANY BUTTON) -> 'mode' (four
// mode cards; picking one sets #game-mode, which stays the source of truth)
// -> 'fighter' (roster + showcase, stage, mode options, GO). Esc / B / BACK
// steps back. QA scripts and the capture tool still drive the hidden
// controls directly (.monster-card / #startBtn clicks, #game-mode change),
// which works on any step. _menuSyncMode and _menuStepNow run from
// _syncDeployment at load, so they only touch the DOM.
function _modeName(id) {
  return { havoc: 'KAIJU HAVOC', title: 'TITLE MATCH', vs: 'VS DUEL', lone: 'LONE SOLDIER' }[id] || 'KAIJU HAVOC';
}
function _menuStepNow() { return document.getElementById('menu').dataset.step; }
function _menuSyncMode() {
  const mode = document.getElementById('game-mode').value;
  document.getElementById('menu').dataset.mode = mode;
  for (const c of document.querySelectorAll('#modeCards .mode-card')) c.classList.toggle('current', c.dataset.mode === mode);
  document.getElementById('mn-modechip').innerHTML = `${_modeName(mode)} · ${_lvName(selectedLevel)}`;
  document.getElementById('fs-role').textContent = mode === 'lone' ? 'YOUR OPPONENT' : 'PLAYER 1';
}
const menuEl = document.getElementById('menu');
let _menuInput = touchUI ? 'touch' : 'mouse'; // what drives the cursor: mouse | touch | key | pad
function _menuInputFrom(kind) {
  if (_menuInput === kind) return;
  _menuInput = kind;
  _menuLegend();
}
/** Button legend in the command bar, for the input in use. */
function _menuLegend() {
  const pad = _menuInput === 'pad', step = _menuStepNow();
  const g = (t, cls = '') => `<span class="g${cls}">${t}</span>`;
  const back = document.querySelector('#mn-back .g');
  back.textContent = pad ? padName('B') : 'ESC';
  back.hidden = _menuInput === 'touch';
  document.getElementById('mn-legend').innerHTML = _menuInput === 'touch'
    ? `<span>${step === 'mode' ? 'TAP A MODE' : 'TAP TO PICK'}</span>`
    // On the fighter screen the pad legend drops SELECT (the stick is obvious) and FIGHT
    // (the GO button wears the START glyph itself) to make room for the shoulder shortcuts.
    : (pad && step === 'fighter' ? '' : `<span>${pad ? g('✥', ' pad') : g('←') + g('→')} SELECT</span>`)
      + `<span>${pad ? g(padName('A'), ' pad') : g('ENTER')} CONFIRM</span>`
      + (step === 'fighter' ? (pad
        ? `<span>${g(padName('LB'))}${g(padName('RB'))} CITY</span>${document.querySelector('#havoc-level-label:not([hidden]), #ai-level-label:not([hidden])') ? `<span>${g(padName('LT'))}${g(padName('RT'))} LEVEL</span>` : ''}`
        : `<span>${g('↑') + g('↓')} ROWS</span>`) : '');
}
function _menuDefaultFocus(rows) {
  const items = rows.flat();
  return items.find((el) => el.matches('.monster-card.selected, .mode-card.current')) || items[0];
}
/** Put the keys / pad cursor on `el` (a title-menu item of the step on screen). */
function _menuFocus(el, quiet = false) {
  const flat = _menuRows().flat();
  const i = el ? flat.indexOf(el) : -1;
  if (i < 0) return;
  const moved = i !== _menuPad.focused;
  _menuPad.focused = i;
  _setFocus(flat, i);
  // (the button last clicked keeps the browser's own focus: ENTER pressed that one, not the one the cursor is on)
  const was = document.activeElement;
  if (was && was !== el && was.tagName === 'BUTTON' && was.closest('#menu')) was.blur();
  const panel = el.closest('.fs-side');
  if (panel) {
    const bounds = el.getBoundingClientRect();
    const viewport = panel.getBoundingClientRect();
    if (bounds.top < viewport.top) panel.scrollTop -= viewport.top - bounds.top;
    else if (bounds.bottom > viewport.bottom) panel.scrollTop += bounds.bottom - viewport.bottom;
  }
  if (moved && !quiet) audio.ui?.('move');
  if (el.classList.contains('monster-card')) _showFighter(el.dataset.key);
}
function _setMenuStep(step, back = false) {
  if (menuEl.dataset.step === step) return;
  menuEl.classList.remove('mn-warm'); // (the boot prewarm ends here at the latest)
  menuEl.dataset.dir = back ? 'back' : 'fwd';
  menuEl.dataset.step = step;
  for (const el of menuEl.querySelectorAll('.pad-focus')) el.classList.remove('pad-focus');
  _menuPad.focused = -1;
  const wipe = menuEl.querySelector('.mn-wipe');
  wipe.classList.remove('go');
  void wipe.offsetWidth; // restart the sweep
  wipe.classList.add('go');
  if (step === 'fighter') _showFighter(state.monsterKey || _shownFighter || Object.keys(MONSTERS)[0], true);
  if (_menuInput === 'key' || _menuInput === 'pad') _menuFocus(_menuDefaultFocus(_menuRows()), true);
  _menuLegend();
}
function _menuAdvance() {
  if (_menuStepNow() !== 'title') return;
  audio.ui?.('press');
  _setMenuStep('mode');
}
function _menuBack() {
  const step = _menuStepNow();
  if (step === 'title') return;
  audio.ui?.('back');
  _setMenuStep(step === 'fighter' ? 'mode' : 'title', true);
}

// Fighter showcase: the fighter under the cursor (or picked), big
const _statMax = { hp: 0, speed: 0, melee: 0 };
for (const m of Object.values(MONSTERS)) if (!m.holiday) for (const k in _statMax) _statMax[k] = Math.max(_statMax[k], m.stats[k]);
const _fsShow = document.getElementById('fs-show');
const _fsStats = document.getElementById('fs-stats');
_fsStats.innerHTML = ['HEALTH', 'SPEED', 'POWER'].map((label) => `<span>${label}</span><div class="fs-bar"><i></i></div><b></b>`).join('');
let _shownFighter = null;
function _showFighter(key, quiet = false) {
  const m = MONSTERS[key];
  if (!m) return;
  // (the portrait can arrive after the first showing: static image, then the 3D fallback)
  const pic = _fsShow.querySelector('.fs-pic');
  const url = _staticCovered.has(key) ? `url("assets/${m.portrait}")` : (_cardEls[key]?.querySelector('.preview')?.style.backgroundImage || '');
  if (url !== pic.style.backgroundImage) pic.style.backgroundImage = url;
  if (key === _shownFighter) return;
  _shownFighter = key;
  _fsShow.dataset.kanji = m.kanji;
  _fsShow.classList.toggle('holiday', !!m.holiday);
  document.getElementById('fs-name').textContent = m.name;
  document.getElementById('fs-jp').textContent = m.kanji;
  document.getElementById('fs-epi').textContent = m.epithet;
  document.getElementById('fs-description').textContent = m.description;
  const bars = _fsStats.querySelectorAll('i'), nums = _fsStats.querySelectorAll('b');
  [['hp', m.stats.hp], ['speed', m.stats.speed], ['melee', m.stats.melee]].forEach(([k, v], i) => {
    bars[i].style.setProperty('--v', (v / _statMax[k]).toFixed(3));
    nums[i].textContent = v;
  });
  const powers = [['beam', m.beam.name], ['roar', m.roar.name], ['charge', m.charge.name]];
  if (m.ultimateName) powers.push(['ult', m.ultimateName]);
  document.getElementById('fs-powers').innerHTML = powers
    .map(([p, name]) => `<span class="${p}"><svg viewBox="0 0 32 32" aria-hidden="true">${POWER_ICONS[p]}</svg>${name}</span>`).join('');
  if (quiet) return;
  _fsShow.classList.remove('swap');
  void _fsShow.offsetWidth; // restart the slide-in
  _fsShow.classList.add('swap');
}

// Mode cards set the MODE list (game.js reads #game-mode), then on to the fighters
for (const card of document.querySelectorAll('#modeCards .mode-card')) {
  card.addEventListener('click', () => {
    if (modePicker.value !== card.dataset.mode) {
      modePicker.value = card.dataset.mode;
      modePicker.dispatchEvent(new Event('change'));
    }
    audio.ui?.('select');
    audio.ui?.('step');
    _setMenuStep('fighter');
  });
}
document.getElementById('local-play-btn').addEventListener('click', () => {
  playersPicker.value = 'local'; modePicker.value = 'title'; _syncDeployment();
  _setMenuStep('fighter'); audio.ui?.('step');
});
const onlineUI = createOnlineUI({ monsters: MONSTERS, profile: () => playerProfiles.current.name, i18n,
  async onLoad(client, room) {
    if (state.kaiju) restartInPlace(true);
    _onlineMenu ||= { mode: modePicker.value, players: playersPicker.value };
    _onlineAbort = '';
    onlineSession = client;
    const own = room.seats[client.seat], other = room.seats[1 - client.seat];
    modePicker.value = room.mode; playersPicker.value = 'solo'; _setLevel(room.city); _showLevel(room.city); _syncDeployment();
    _cardEls[own.fighter].click(); rivalPicker.value = other.fighter;
    localMatch = null;
    document.body.classList.add('online-play');
    audio.init(); audio.resume();
    if (!await startGame(own.fighter)) { const left = _onlineAbort; _onlineAbort = ''; _hideRunHUD(); restartInPlace(); throw Object.assign(Error('Match load failed'), { told: left }); }
    if (_onlineAbort) _onlineInterrupted(); // (the other one left while this one was loading)
  },
  onLeave() { if (onlineSession) { _hideRunHUD(); restartInPlace(); } },
});
/** The menu's own MODE and PLAYERS, as they stood before the online match set them (its VS is a match of its own). */
let _onlineMenu = null, _onlineAbort = '';
function _onlineMenuBack() {
  if (!_onlineMenu) return;
  modePicker.value = _onlineMenu.mode; playersPicker.value = _onlineMenu.players; _onlineMenu = null;
  _syncDeployment();
}
function _onlineInterrupted() {
  _onlineAbort = '';
  playerHistory.finish('interrupted');
  gameOver(false, {keepPose:true, title:'MATCH INTERRUPTED', subtitle:'Match interrupted. No result recorded.', waveLabel:'Falls', waveValue:'—'});
}
// The result screen's button says where a rematch stands
onlineUI.client.addEventListener('room', ({detail:r}) => {
  if (!onlineSession || !state.gameOver || r.phase !== 'over') return;
  const me = r.seats[onlineSession.seat], them = r.seats[1 - onlineSession.seat];
  document.getElementById('goRetryBtn').textContent = !them?.connected ? 'OPPONENT LEFT · FIND A MATCH' : me?.rematch ? 'WAITING FOR REMATCH' : them.rematch ? 'ACCEPT REMATCH' : 'REQUEST REMATCH';
});
const onlinePauseNote = document.createElement('p'); onlinePauseNote.className = 'on-pause-note'; onlinePauseNote.textContent = 'Online match continues while the menu is open.'; document.getElementById('pause-menu').append(onlinePauseNote);
onlineUI.client.addEventListener('error', ({detail}) => {
  if (onlineSession && ['This room is no longer available.', 'The reconnect window has ended.', 'Loading timed out. Create a new room.', 'Match interrupted. No result recorded.', 'Game versions differ. Reload both games.'].includes(detail)) {
    if (_startingGame) _onlineAbort = detail; else _onlineInterrupted();
  }
});
onlineUI.client.addEventListener('snapshot', ({detail:s}) => {
  if (onlineSession?.seat === 0 && s.result && !state.gameOver) {
    const won=s.result.winner==='player';playerHistory.finish(won?'won':'lost',{seconds:s.match.time,playerFalls:s.match.playerFalls,rivalFalls:s.match.rivalFalls});
    gameOver(won,{keepPose:true,title:won?'YOU WIN':'OPPONENT WINS',subtitle:won?'Opponent disconnected. Match ended by forfeit.':'Connection lost. Match ended by forfeit.',waveLabel:'Falls',waveValue:`${s.match.playerFalls} – ${s.match.rivalFalls}`});
  }
});
document.getElementById('online-play-btn').addEventListener('click', () => onlineUI.open(modePicker.value, _base(selectedLevel), state.monsterKey));
document.getElementById('online-fighter-btn').addEventListener('click', () => onlineUI.open(modePicker.value, _base(selectedLevel), state.monsterKey));
document.getElementById('mn-back').addEventListener('click', _menuBack);
menuEl.addEventListener('pointerdown', (e) => _menuInputFrom(e.pointerType === 'touch' ? 'touch' : 'mouse'));
// Attract screen: a click or tap anywhere (but the quality links) starts
menuEl.addEventListener('click', (e) => {
  if (_menuStepNow() === 'title' && !e.target.closest('#quality-picker, [data-open-profiles]')) _menuAdvance();
});
// Hover ticks, and the showcase follows the mouse over the roster
menuEl.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const t = e.target.closest('.mode-card, .monster-card, .level-card, .trailer-btn, .mn-back, #startBtn');
  if (!t || t.contains(e.relatedTarget)) return;
  if (!t.disabled) audio.ui?.('move');
  if (t.classList.contains('monster-card')) _showFighter(t.dataset.key);
});
cardsDiv.addEventListener('pointerleave', () => { if (state.monsterKey) _showFighter(state.monsterKey); });
cardsDiv.addEventListener('click', (e) => {
  const card = e.target.closest('.monster-card');
  if (!card) return;
  audio.ui?.('select');
  _showFighter(card.dataset.key);
});
document.getElementById('levelCards').addEventListener('click', (e) => { if (e.target.closest('.level-card')) audio.ui?.('select'); });
// The holiday guest out of season: SANTA typed anywhere on the menu, or five quick taps on the big portrait of the
// fighter screen, puts him on the grid for good (in December he is there already)
function _findSanta() {
  const known = !isHidden('santa') && !!_cardEls.santa;
  unlockFighter('santa');
  if (!_cardEls.santa) {
    _addCard('santa');
    rivalPicker.add(new Option(MONSTERS.santa.name, 'santa'));
    _tryStaticImage('santa').then((ok) => { if (!ok) _renderPreviewsLazy(); });
  }
  _refreshStageCards();
  _syncDeployment();
  _setMenuStep('fighter');
  _cardEls.santa.click();
  _cardEls.santa.scrollIntoView({ block: 'nearest' });
  if (_menuInput === 'key' || _menuInput === 'pad') _menuFocus(_cardEls.santa, true);
  audio.init(); audio.ui?.('confirm');
  if (!known) toast('SANTA IS COMING TO TOWN', 'good');
}
const _santaTyped = wordWatch('santa');
window.addEventListener('keydown', (e) => {
  if (!_menuVisible() || _startingGame || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[a-z]$/i.test(e.key)) return;
  if (document.querySelector('dialog[open]') || e.target?.closest?.('input, select, textarea')) return;
  if (_santaTyped(e.key)) _findSanta();
});
let _portraitTaps = [];
_fsShow.addEventListener('pointerdown', () => {
  const now = performance.now();
  _portraitTaps = [..._portraitTaps.filter((t) => now - t < 3000), now];
  if (_portraitTaps.length >= 5 && !_startingGame) { _portraitTaps = []; _findSanta(); }
});
document.getElementById('startBtn').addEventListener('click', () => { if (state.monsterKey) audio.ui?.('confirm'); });
/** The loading screen shows who and where, however the run was started (the FIGHT button alone filled it in: a tour
 *  match, a mission or an online match showed the last run's, or no name at all). */
function _fillLoading(key) {
  const mode = modePicker.value;
  document.getElementById('loading-art').style.backgroundImage = _staticCovered.has(key) ? `url(assets/${MONSTERS[key].portrait})` : '';
  document.getElementById('loading-title').textContent = mode === 'lone' ? 'DEPLOYING' : `SUMMONING ${MONSTERS[key].name.toUpperCase()}`;
  document.getElementById('loading-mode').textContent = `${tourRun ? 'CHAMPIONSHIP TOUR' : challengeRun ? 'CITY CHALLENGES' : _modeName(mode)} · ${LEVELS[selectedLevel].name}${mode === 'lone' ? ` · VS ${MONSTERS[key].name.toUpperCase()}` : ''}`;
}

// Backdrop reel (desktop): plays only while the menu is up; leaving the
// menu stops it and drops its decoder. Phones keep the still.
const _reelOk = !isMobile && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
let _reel = null;
const _REEL_URL = 'assets/video/menu_loop.mp4';
const _REEL_V = '?v=3';  // keep in step with intro.js VIDEO_V
let _reelWait = false; // waiting for the file (intro.js menuVideos), the still standing in for it
function _menuReel(on) {
  if (_FIRST) return;
  if (!_reelOk) return;
  // The session's intro trailer plays over the menu first: wait for it
  if (on && document.getElementById('intro-video')) { setTimeout(() => _menuReel(_menuVisible()), 700); return; }
  // It plays from the blob: URL intro.js fetched whole once the menu was up (window.__bootMedia), never streaming
  if (on && window.__boot && !window.__bootMedia?.has(_REEL_URL)) {
    if (!_reelWait) { _reelWait = true; window.addEventListener('kh-reel', () => _menuReel(_menuVisible() && !menuEl.classList.contains('mn-loading')), { once: true }); }
    return;
  }
  if (on) {
    if (!_reel) {
      _reel = document.createElement('video');
      _reel.muted = true; _reel.loop = true; _reel.playsInline = true; _reel.preload = 'auto';
      _reel.setAttribute('muted', ''); _reel.setAttribute('playsinline', '');
      _reel.addEventListener('playing', () => _reel.classList.add('on'));
      _reel.addEventListener('loadedmetadata', () => { _reel.currentTime = 2.2; }); // open on the first big beam, not the dark fade-in
      _reel.addEventListener('error', () => { if (_reel.getAttribute('src')) _reel.classList.remove('on'); });
      menuEl.querySelector('.mn-sun').before(_reel);
    }
    if (!_reel.getAttribute('src')) _reel.src = window.__bootMedia?.get(_REEL_URL) || _REEL_URL + _REEL_V;
    _reel.play().catch(() => {});
  } else if (_reel) {
    _reel.pause();
    _reel.classList.remove('on');
    _reel.removeAttribute('src');
    _reel.load();
  }
}
// Back from a run (restartInPlace): straight to the fighter select with the
// last picks (the run reset state.monsterKey, the card is still marked)
let _menuWasShown = _menuVisible();
new MutationObserver(() => {
  const shown = _menuVisible();
  if (shown === _menuWasShown) return;
  _menuWasShown = shown;
  _menuReel(shown);
  if (!shown) return;
  const sel = cardsDiv.querySelector('.monster-card.selected');
  if (sel && !state.monsterKey) state.monsterKey = sel.dataset.key;
  document.getElementById('startBtn').disabled = !state.monsterKey;
  _setMenuStep('fighter', true);
  _syncDeployment();
}).observe(menuEl, { attributes: true, attributeFilter: ['class'] });
_menuReel(_menuWasShown);
_menuLegend();
// (perf) Nothing of the menu may run under the loading screen: the reel's
// decoder and the CSS loops would compete with the START prewarm. The menu
// goes display:none while it is up and comes back if the load fails.
const _menuLoadingEl = document.getElementById('loading-screen');
new MutationObserver(() => {
  const loading = _menuLoadingEl.classList.contains('visible');
  if (loading === menuEl.classList.contains('mn-loading')) return;
  menuEl.classList.toggle('mn-loading', loading);
  _menuReel(!loading && _menuVisible());
}).observe(_menuLoadingEl, { attributes: true, attributeFilter: ['class'] });
// Boot prewarm (see .mn-warm in index.html) behind the boot screen (window.__boot,
// index.html): the menu is drawn under it with every step showing until the
// webfonts, the menu's images (intro.js bootFonts / bootMedia) and the
// portraits are in memory, then until its first raster has settled (12 frames
// in a row under 50 ms). Only then
// is the menu revealed. A step change (a run started under it) ends the warm early.
_showFighter(Object.keys(MONSTERS)[0], true);
if (!_FIRST) menuEl.classList.add('mn-warm');
if (!_FIRST) {
  const boot = window.__boot;
  const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  (async () => {
    // (a face or file that never arrives fails open: the menu still shows, that asset loads on use)
    await wait(Promise.all([boot?.until('fonts'), boot?.until('media'), _portraitsReady]), 60000);
    let calm = 0, last = performance.now();
    const warmStarted = last;
    // Font/layout cost varies by language and device; a low frame rate must
    // never leave a translated menu behind the loading screen indefinitely.
    while (calm < 12 && menuEl.classList.contains('mn-warm') && performance.now() - warmStarted < 6000) {
      await frame();
      const now = performance.now();
      calm = now - last < 50 ? calm + 1 : 0;
      last = now;
      boot?.set('warm', calm / 12);
    }
    menuEl.classList.remove('mn-warm');
    await frame(); await frame(); // (the steps back to hidden, under the boot screen)
    boot?.finish();
    _getAhead();
  })();
}
/** What START is going to need, fetched and read while the player chooses: the city's map, streets and traffic as soon as the
 *  menu is up, and once they have gone past the title, its fighter, army and buildings. A few at a time (the menu goes on
 *  moving), and START takes over where this stops. Not on phones: what they fetch is asked about first (_showMobileDataWarning). */
let _army = null, _armyTell = null; // (asked for once, and again for what did not come; whoever asks last is told how far it is)
function _loadArmy(tell) { _armyTell = tell; return (_army ??= loadEnemyTemplates((...a) => _armyTell?.(...a)).then((whole) => { if (!whole) _army = null; })); }
async function _getAhead() {
  if (isMobile || navigator.connection?.saveData) return;
  const later = (ms) => new Promise((r) => setTimeout(r, ms)), free = () => !_startingGame && !state.kaiju && !_worldTemplatesLoaded;
  await initAssetCache();
  let had = '';
  while (free()) {
    const map = _mapOf(selectedLevel), same = () => free() && _mapOf(selectedLevel) === map, past = _menuStepNow() !== 'title';
    const chosen = state.monsterKey && MONSTERS[state.monsterKey]?.model, now = `${map}|${past}|${chosen}`;
    if (now === had || serverBusy()) { await later(300); continue; } // (a server that is refusing: what it still gives is START's)
    try {
      await loadLevelData(map); if (!same()) continue;
      await _cityModels(map); if (!same()) continue;
      askFlipbooks();
      if (past) {
        if (chosen) await prefetch(`./assets/${chosen}`);
        _preloadUpgradeArt();
        await _loadArmy(null); if (!same()) continue;
        await loadDebrisTemplates(map); if (!same()) continue;
        await readBuildingsAhead(map, () => same() && !serverBusy() && (state.monsterKey && MONSTERS[state.monsterKey]?.model) === chosen);
      }
    } catch (e) { console.info('[menu] not all of the city came ahead; START asks again:', e?.message || e); }
    had = serverBusy() ? '' : now;
  }
}
if (/[?&]debug\b/.test(location.search)) window.__menuQA = { pad: _menuPad, rows: () => _menuRows().map((r) => r.length), step: (s) => _setMenuStep(s) };

// Resume audio after iOS suspends it on tab background
window.addEventListener('touchstart', () => audio.resume(), { passive: true, once: false });
window.addEventListener('mousedown', () => audio.resume());

// ------------------------- Mobile data warning -------------------------
let _mobileDataAccepted = false;
function _showMobileDataWarning() {
  return new Promise((resolve) => {
    const warn = document.getElementById('mobile-data-warn');
    if (!warn) { resolve(true); return; }
    // Check if cache is already warm (assets previously downloaded)
    const cs = getCacheStats();
    if (cs.enabled && cs.hits > 0) { resolve(true); return; }
    // Show the download size for this device/tier
    const sizeEl = document.getElementById('data-warn-size');
    // Measured first-run downloads per tier, cold cache in Chrome (everything
    // the page fetches up to the first minute of play, served uncompressed; the
    // trailer video only streams if played). Re-measure when assets change.
    // 2026-11, after tools/optimize_assets.mjs: desktop Chicago 64.7 / Tokyo 73.9,
    // phone MED 37.0 / 28.5, phone LOW 31.7 / 10.3 MB.
    // Washington DC (2026-11-15, after dc-design's detail passes; every response
    // counted incl. code and audio, 30 s of play): desktop 58.6, phone MED 35.4, phone LOW 30.1 MB.
    // New York City, Seattle, San Francisco: DC's figures until measured
    const chi = _base(selectedLevel) === 'chicago', dc = selectedLevel === 'dc' || selectedLevel === 'nyc' || selectedLevel === 'seattle' || selectedLevel === 'sf' || selectedLevel === 'tokyo';
    if (sizeEl) sizeEl.textContent = isMobile ? (GLB_CONTENT ? (chi ? '~37 MB' : dc ? '~35 MB' : '~29 MB') : (chi ? '~32 MB' : dc ? '~30 MB' : '~10 MB')) : (chi ? '~65 MB' : dc ? '~59 MB' : '~74 MB');
    warn.classList.remove('hidden');
    warn.style.display = 'flex';
    const okBtn = document.getElementById('data-warn-ok');
    const cancelBtn = document.getElementById('data-warn-cancel');
    function cleanup() {
      warn.classList.add('hidden');
      warn.style.display = 'none';
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
    }
    function onOk() { cleanup(); _mobileDataAccepted = true; resolve(true); }
    function onCancel() { cleanup(); resolve(false); }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
  });
}

// ------------------------- Start game -------------------------
let _startingGame = false; // guard against double-start during async load
let _worldTemplatesLoaded = false; // building/debris/enemy GLBs parsed (desktop)
const _bldgSet = () => (_onRange() ? 'range' : _onFirst() ? 'first' : world.level); // (the test range loads its own twenty towers, not the city)
const _bldgLevelsLoaded = new Set(); // levels whose building GLB templates are parsed

// The parsed kaiju GLB for the current/last run, keyed by monster. Picking
// the same kaiju again after "UNLEASH AGAIN" reuses it (no re-parse, no
// re-upload); picking a different one disposes this one first. Each
// loadKaijuModel() call parses its own copy, so this run is the sole
// owner of these resources: nothing else shares them, which is why it's
// correct to dispose them here even though normalizeGLTFMaterials tags
// the geometry userData.template.
let _kaijuCache = null; // { key, glb }
// The rival kaiju of a mode that fields one (wrestling), under the same
// policy: its own parsed copy (never the player's instance), kept across
// restarts while the same rival is drawn, disposed when another is.
let _rivalCache = null; // { key, cfg, glb }
function _disposeKaijuGLB(glb) {
  if (!glb) return;
  glb.mixer.stopAllAction();
  glb.mixer.uncacheRoot(glb.root);
  if (glb.root.parent) glb.root.parent.remove(glb.root);
  const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap'];
  const seen = new Set();
  glb.root.traverse((n) => {
    if (n.geometry && !seen.has(n.geometry)) { seen.add(n.geometry); n.geometry.dispose(); }
    if (n.skeleton && !seen.has(n.skeleton)) { seen.add(n.skeleton); n.skeleton.dispose(); }
    const mats = Array.isArray(n.material) ? n.material : (n.material ? [n.material] : []);
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const k of texKeys) if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); }
      m.dispose();
    }
  });
}

// Shader prewarm. A program links on its first draw (~110-200 ms each on
// ANGLE/D3D11, effectively serial in the GPU process even with
// KHR_parallel_shader_compile), and while compileAsync batches are pending,
// any synchronous first-use link (and every readiness poll) waits behind
// them. So the links happen where a wait is acceptable, against the target
// they're really drawn into:
//  - START, behind the loading screen: the kaiju, one of each enemy and the
//    whole scene (GLB buildings just flushed in), awaited in full, then one
//    warm frame links the shadow-depth variants with nothing else queued;
//  - the effects: with them, at START. (Only a run that skipped that, the
//    procedural kaiju's: phones all at once from the first gameplay frame,
//    never waited on (_queueVfxLinks), desktop one builder at a time after
//    the first frames (_linkVfxInSlices).)
// Staged throwaways are dropped without disposing their materials, which
// would release the programs again.

/** renderer.compileAsync(root) against the live scene's lights, with the
 *  render target the scene is drawn into bound (with the post composer: its
 *  linear, untonemapped read buffer; tone mapping and output colour space are
 *  part of a program's key). Resolves when every program is linked. */
function _linkAsync(root, target = composer ? composer.readBuffer : null, wait = true) {
  const lightsFrom = root === scene ? null : scene;
  GroundDamage.link(renderer); // (once)
  // The programs these will draw with (compile() skips Mesh.onBeforeRender)
  root.traverse((o) => { for (const m of [].concat(o.material || [])) _prepMaterial(m, o.geometry); });
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  let p;
  try {
    // wait=false: compile() only; the links finish in the GPU process, unpolled
    p = wait && renderer.compileAsync ? renderer.compileAsync(root, camera, lightsFrom)
      : Promise.resolve(renderer.compile(root, camera, lightsFrom));
  } catch (e) {
    p = Promise.reject(e);
  } finally {
    renderer.setRenderTarget(prev);
  }
  return p.catch((e) => warnOnce('prewarm|link', '[prewarm] shader compile failed:', e && e.message));
}

/** The passes the picture goes through (bloom, grade), each linked as it will be drawn: the last one to the screen. */
function _linkPasses() {
  if (!composer) return;
  const on = composer.passes.filter((p) => p.enabled), quad = new THREE.PlaneGeometry(2, 2);
  on.forEach((pass, i) => {
    const mats = new Set(), g = new THREE.Group();
    for (const v of Object.values(pass)) for (const m of Array.isArray(v) ? v : [v, v?.material, v?._mesh?.material]) if (m?.isShaderMaterial) mats.add(m);
    for (const m of mats) g.add(new THREE.Mesh(quad, m));
    // (on their own, as they are drawn: the scene's lights and fog are in a program's key)
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(i === on.length - 1 ? null : composer.readBuffer);
    try { renderer.compile(g, camera); } catch { /* linked when first drawn */ } finally { renderer.setRenderTarget(was); }
  });
}

/** Shadow-depth stand-ins: the shadow pass draws every caster with a shared
 *  MeshDepthMaterial carrying the caster's side (flipped), map/alphaTest and
 *  its instancing/skinning, and compile() never builds those programs. One
 *  proxy per distinct combination under roots, so _linkAsync (with a render
 *  target bound, as the shadow map is) links them ahead of the shadow pass. */
const _SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
function _depthStandIns(roots) {
  const g = new THREE.Group(), seen = new Set();
  for (const r of roots) {
    r.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || !o.castShadow || !m || Array.isArray(m)) return;
      const side = m.shadowSide != null ? m.shadowSide : _SHADOW_SIDE[m.side], own = o.customDepthMaterial;
      const key = [o.isInstancedMesh, o.isSkinnedMesh, !!o.morphTargetInfluences, side, !!m.map, m.alphaTest > 0, !!m.alphaMap,
        !!(m.displacementMap && m.displacementScale), o.receiveShadow, o.geometry.attributes.uv ? 1 : 0, own ? own.customProgramCacheKey() + JSON.stringify(own.defines || 0) : ''].join('|');
      if (seen.has(key)) return;
      seen.add(key);
      const d = own || new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // (own: a torn building's; three sets the same on it, as it is drawn)
      d.side = side; d.map = m.map; d.alphaTest = m.alphaTest; d.alphaMap = m.alphaMap;
      d.displacementMap = m.displacementMap; d.displacementScale = m.displacementScale; d.displacementBias = m.displacementBias;
      let px;
      if (o.isInstancedMesh) px = new THREE.InstancedMesh(o.geometry, d, 1);
      else if (o.isSkinnedMesh) { px = new THREE.SkinnedMesh(o.geometry, d); px.bind(o.skeleton, o.bindMatrix); }
      else px = new THREE.Mesh(o.geometry, d);
      px.morphTargetInfluences = o.morphTargetInfluences;
      px.receiveShadow = o.receiveShadow;
      px.frustumCulled = false;
      g.add(px);
    });
  }
  return g;
}

// Effects the powers and smashing fire first, linked first
const _VFX_FIRST = ['explosion', 'sparks', 'dustBurst', 'smokePuff', 'hitPulse', 'beam', 'beamImpact', 'soundRings',
  'shockwave', 'atomicDome', 'breathCone', 'smokeColumn', 'muzzleFlash', 'tailSweep', 'wingSlash', 'chainLightning'];
/** One Group per VFX builder (most used first), staged with a stub world. */
function _stageVfx() { return [..._stageEach()]; }
function* _stageEach(skip = '') {
  const P = new THREE.Vector3(0, 2, 0), D = new THREE.Vector3(0, 0, 1), B = new THREE.Vector3(0, 2, 10);
  const all = listBuilders().filter((n) => n !== skip);
  for (const name of [..._VFX_FIRST.filter((n) => all.includes(n)), ...all.filter((n) => !_VFX_FIRST.includes(n))]) {
    const stage = new THREE.Group();
    const stubWorld = Object.create(world);
    stubWorld.scene = stage; stubWorld.effects = []; stubWorld.shells = []; stubWorld.debris = [];
    try {
      vfx.spawn(name, { world: stubWorld, pos: P.clone(), origin: P.clone(), dir: D.clone(), length: 20,
        color: 0xffaa33, glowColor: 0xffffff, a: P.clone(), b: B.clone(), life: 0.5, segs: 6, radius: 10,
        count: 2, fromPos: P.clone(), toPos: B.clone(), args: [], source: stage, normal: D.clone() });
    } catch (e) {
      // Builder needs a fuller world: its shaders compile on first use instead
      warnOnce('prewarm|' + name, `[prewarm] vfx '${name}' not prewarmed (compiles on first use):`, e.message);
    }
    resetPooledLights();
    yield stage;
  }
}
let _vfxLinked = null, _vfxStaged = null;
let _vfxWarmLevel = null; // level whose START prewarm linked and drew the whole effect set (_prewarmShaders)
/** Every effect program in one compile() call, not waited on or polled (a
 *  readiness poll is a sync round trip to the busy GPU process): the links
 *  run on the GPU process's workers while the menu or the game goes on. The
 *  staged effects are kept, so their programs stay acquired. */
function _queueVfxLinks() {
  if (_vfxLinked) return;
  const t0 = performance.now();
  _vfxStaged = new THREE.Group();
  for (const g of _stageVfx()) _vfxStaged.add(g);
  _vfxLinked = _linkAsync(_vfxStaged, undefined, false);
  console.log(`[prewarm:vfx] effect set queued in ${(performance.now() - t0).toFixed(0)} ms (${renderer.info.programs.length} programs)`);
}
function _linkVfxInSlices() {
  if (_vfxLinked) return _vfxLinked;
  const t0 = performance.now();
  const groups = _stageVfx();
  _vfxLinked = groups.reduce((p, g) => p.then(() => _linkAsync(g)).then(() => {
    g.traverse((n) => { if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose(); });
  }), Promise.resolve()).then(() => {
    console.log(`[prewarm:vfx] ${groups.length} sets linked in ${(performance.now() - t0).toFixed(0)} ms (${renderer.info.programs.length} programs)`);
  });
  return _vfxLinked;
}

/** The first visit, once its street is on the screen: what the powers, a throw and the tanks are drawn with, linked and then
 *  drawn once out of sight, a piece at a time between the frames (a run from the menu does all of it behind the loading screen). */
async function _firstRest() {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r())), t0 = performance.now(), under = new THREE.Group();
  under.position.y = -700; under.updateMatrixWorld(true);
  const warm = async (roots, label) => {
    const items = [], seen = new Set(), links = [];
    for (const r of roots) r.traverse((o) => { if (o.material && !Array.isArray(o.material) && !seen.has(o.material)) { seen.add(o.material); items.push(o); } });
    for (const o of items) { const one = o.isSkinnedMesh ? o : o.clone(false); links.push(_linkAsync(one)); await frame(); }
    const fog = scene.fog, depth = _depthStandIns(roots); scene.fog = null; try { links.push(_linkAsync(depth)); } finally { scene.fog = fog; }
    await Promise.all(links); await ready([...items, depth]);
    for (const r of roots) {
      const was = [];
      r.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
      const undo = _drawableCounts(r);
      under.add(r); scene.add(under); renderer.shadowMap.needsUpdate = true; await frame(); await frame(); under.remove(r); under.removeFromParent(); undo();
      for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; }
    }
    console.log(`[first visit] ${label}: ${items.length} linked and drawn at ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  };
  /** Their pictures sent and their programs looked up, a few a frame: the first draw has neither to wait for. */
  const ready = async (roots) => {
    const mats = new Set(), texs = new Set();
    for (const r of roots) r.traverse((o) => { for (const m of [].concat(o.material || [])) mats.add(m); });
    for (const m of mats) { for (const k of _TEX_KEYS) if (m[k]?.isTexture) texs.add(m[k]); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) texs.add(u.value); }
    await Promise.all([...texs].filter((t) => !renderer.properties.get(t).__webglInit).map(unpackTexture)); for (const t of texs) _texQueue.add(t);
    for (let i = 0; _texQueue.size && i < 240; i++) await frame(); // (sent by the frame loop, a few milliseconds' worth in each)
    const seen = new Set();
    for (const m of mats) for (const pr of renderer.properties.get(m).programs?.values() || []) { if (seen.has(pr)) continue; seen.add(pr); pr.getUniforms(); pr.getAttributes(); await frame(); }
  };
  const stub = () => { const w = Object.create(world); w.scene = new THREE.Group(); w.effects = []; w.shells = []; w.debris = []; return w; };
  const pool = (g) => { const parts = []; g.traverse((o) => { if (o.userData.poolKey) parts.push(o); }); for (const o of parts) releasePowerPart(o); };
  try {
    // what a building breaks into, and the dust of it, then the player's own powers, then the rest
    await _firstLoad.debris; await frame();
    {
      const stage = new THREE.Group(), destr = stageDestruction(stage, scene, world.buildings);
      // (a flying piece is drawn batched with the cars: carBatch.js)
      for (const d of destr.debris) d.traverse((o) => { if (o.isMesh) { const im = new THREE.InstancedMesh(o.geometry, o.material, 1); im.setMatrixAt(0, im.matrix); im.castShadow = o.castShadow; im.receiveShadow = o.receiveShadow; stage.add(im); } });
      stage.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); await frame();
      const all = [...stage.children], links = [];
      for (let i = 0; i < all.length; i += 12) { const g = new THREE.Group(); g.children = all.slice(i, i + 12); links.push(_linkAsync(g)); await frame(); }
      const fog = scene.fog, depth = _depthStandIns([stage]); scene.fog = null; try { links.push(_linkAsync(depth)); } finally { scene.fog = fog; }
      await Promise.all(links); await ready([...all, depth]);
      scene.add(under);
      for (let i = 0; i < all.length; i += 4) {
        const part = all.slice(i, i + 4); for (const o of part) under.add(o);
        const undo = _drawableCounts(under); renderer.shadowMap.needsUpdate = true; await frame(); await frame(); undo(); for (const o of part) stage.add(o);
      }
      under.removeFromParent(); destr.release();
      console.log(`[first visit] what falls: ${all.length} pieces linked and drawn at ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    }
    await flipbooksReady();
    for (const name of matterShapes()) { matterShape(name); await frame(); } // (made inside the first effect that has them they held a frame up for 75 ms)
    const sets = []; for (const g of _stageEach('wrestlingFx')) { sets.push(g); await frame(); } // (no bout is fought here)
    await warm(sets, 'effects');
    sets.forEach(pool); _vfxWarmLevel = world.level; _vfxLinked = Promise.resolve();
    for (const t of effectTextures()) _texQueue.add(t);
    const P = new THREE.Vector3(0, 2, 0), D = new THREE.Vector3(0, 0, 1), cfg = state.monsterCfg, w = stub();
    await ensurePowerArt(cfg.variant);
    for (const move of ['beam', 'impact', 'roar', 'charge', 'ult']) { spawnKaijuPower(w, cfg, move, P, { direction: D, extent: 20 }); await frame(); }
    spawnPowerStomp(w, cfg.variant, P, 20); stagePowerDecals(w.scene, [cfg]);
    await warm([w.scene], 'powers');
    for (const e of w.effects) finishEffect(e);
    pool(w.scene);
    await loadEnemyTemplates(() => {}, ['tank']);
    const tank = new Tank(0, 0).root, lent = _makeTracers(), rock = makeRubbleChunk(1, true), g = new THREE.Group(), held = spawnCars(g, 1, 380, 40)[0];
    for (const o of [tank, rock, held?.root]) o?.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    await warm([tank, ...lent, rock, held?.root].filter(Boolean), 'tank and throw');
    if (_fpArms && !_fpOn) await warm([_fpArms.mesh], 'first person'); // (its lesson: the arms' first drawing held the change of view up)
    if (held) held.dead = true; disposeInstance(tank);
  } catch (e) { console.warn('[first visit] not all of it is warm:', e); }
}

async function _prewarmShaders(kaijuRoot, onProgress, rivalRoot = null) {
  // The fighters' power sheets, in before anything is staged: each kaiju's come with its model
  // (kaijuLoader), but a VS duel's rival is loaded after this, and a move staged without its
  // sheet links the plain variant, not the one it plays with (the `fighters` below).
  if (!_FIRST) await Promise.race([ensurePowerArt(state.monsterCfg && state.monsterCfg.variant, _rivalCache && _rivalCache.cfg.variant,
    modePicker.value === 'vs' && !localMatch && !onlineSession ? MONSTERS[rivalKey(state.monsterKey)].variant : null), new Promise((r) => setTimeout(r, 4000))]);
  const t0 = performance.now();
  // Look layer: tag the level's facade / backdrop materials and the two
  // kaiju for their shader variants before anything links (look.js)
  tagLookScene(scene, world);
  _dressStage();
  styleKaiju(kaijuRoot, 0, state.monsterKey);
  styleKaiju(rivalRoot, 1, _rivalCache ? _rivalCache.key : null);
  const stage = new THREE.Group();
  if (kaijuRoot) stage.add(kaijuRoot);
  if (rivalRoot) stage.add(rivalRoot); // a second kaiju staged like the first
  const stagedEnemies = [];
  for (const C of _FIRST ? [] : [Tank, Helicopter, Mech, Jet, Artillery, Soldier, BossMech, Dreadnought, ...Object.values(VARIANT_CLASSES)]) {
    try { const r = new C(0, 0).root; stagedEnemies.push(r); stage.add(r); } catch (e) {
      warnOnce('prewarm|' + C.name, `[prewarm] ${C.name} not prewarmed (template missing?):`, e.message);
    }
  }
  // Traffic and pedestrians spawn right after this, in the first frames
  // (drawn batched: the batches' instanced programs are what links)
  // ...and one of everything a collapse builds lazily: a flying chunk of each
  // debris template (batched with the cars, in one call: each call rebuilds
  // every batch) and the rubble pools (city.js stageDestruction). The first
  // collapse of a run linked their instanced variants and made their buffers.
  let destr = null;
  const unshade = stageContactShadow(stage);
  if (!_FIRST) try { destr = stageDestruction(stage, scene, world.buildings); } catch (e) { warnOnce('prewarm|debris', '[prewarm] debris not prewarmed:', e); }
  for (const t of ['hp', 'rage', 'score']) stage.add(new Pickup(t, 0, 0, 0).root); // the first building's drop
  // ...the artillery shell, its ground marker and the air-strike ring (made when the first one is
  // fired: their unlit transparent double-sided variant linked mid-run, measured by the up-front
  // loading audit on Tokyo and DC)
  { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffaa44 })); stagedEnemies.push(m); stage.add(m); }
  { const m = warnMark(0, 0, 18, 0xff3344); stagedEnemies.push(m); stage.add(m); }
  { const m = new THREE.Mesh(new THREE.RingGeometry(18, 22, 32), new THREE.MeshBasicMaterial({ color: 0xff5544, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })); stagedEnemies.push(m); stage.add(m); }
  // ...and every element power of the run's kaiju (player and rival): drawn in the warm frame,
  // then their puff layers and ribbons go to powerVfx's pool, so a power in play reuses them
  // instead of making buffers (resetKaijuPowers after the warm frame). A VS duel's rival is
  // loaded after this (startDuel), but who it is is known now: its beam and impact (another
  // element's programs and mark) were first built in play, the first time it fired from range.
  // (the first visit's street comes up on what walks, falls and drives in it: the rest while its title is up, _firstRest)
  const fighters = _FIRST ? [] : [state.monsterCfg, _rivalCache && _rivalCache.cfg,
    modePicker.value === 'vs' && !localMatch && !onlineSession ? MONSTERS[rivalKey(state.monsterKey)] : null];
  {
    const stub = Object.create(world);
    stub.scene = stage; stub.effects = []; stub.shells = []; stub.debris = [];
    const P = new THREE.Vector3(0, 2, 0), D = new THREE.Vector3(0, 0, 1);
    for (const cfg of fighters) {
      if (!cfg) continue;
      for (const move of ['beam', 'impact', 'roar', 'charge', 'ult']) {
        try { spawnKaijuPower(stub, cfg, move, P, { direction: D, extent: 20 }); } catch (e) { warnOnce('prewarm|kp|' + move, '[prewarm] kaiju power not staged:', e && e.message); }
      }
      try { spawnPowerStomp(stub, cfg.variant, P, 20); } catch (e) { warnOnce('prewarm|kp|stomp', '[prewarm] stomp not staged:', e && e.message); }
    }
  }
  // ...and what a Havoc run makes when it first needs it: every tracer in the air (two instanced
  // draws), the elites' and command tanks' markers, the gold lines and rings of their orders, the
  // bounty's beam. Their unlit variants were linked on the frame of the first shot / wave 3 / bounty.
  const lent = _FIRST ? [] : [..._makeTracers(), _cmdLinkMesh(), _bountyBeamMesh()];
  for (const o of lent) { o.visible = true; stage.add(o); }
  if (!_FIRST) for (const m of [ELITE_MAT, CMD_MAT]) stage.add(new THREE.Mesh(ELITE_GEOM, m));
  if (!_FIRST) stage.add(new THREE.Mesh(CMD_RING_GEOM, _cmdRimMat())); stage.add(new THREE.Mesh(CMD_PULSE_GEOM, _cmdRingMat()));
  try { batchMovers([[spawnCars(stage, 16, 10, 40).concat(destr ? destr.cars : []), (c) => c.root], [destr ? destr.debris : null, (d) => d]], stage, camera, false); } catch (e) { warnOnce('prewarm|cars', '[prewarm] car spawn failed:', e); }
  if (!_FIRST) try { spawnCivilians(stage, 2, 10); } catch (e) { warnOnce('prewarm|civs', '[prewarm] civilian spawn failed:', e); }
  // Gameplay set first: kaiju + enemies, and the whole scene (the GLB
  // buildings were just flushed in; after a level switch nothing of the new
  // city is linked yet). Awaited in full, with linked/total on the bar.
  const run = _linkAsync(stage);
  if (kaijuRoot) stage.remove(kaijuRoot); // compile() already ran synchronously
  if (rivalRoot) stage.remove(rivalRoot);
  const city = _linkAsync(scene);
  // The effect set too, on every platform, once per level (the level's light
  // count is in every program's key). On phones, queued at the first frame, it
  // hadn't drained when the first powers fired (0.4-1 s blocks at +4 s); on
  // desktop a START before the menu had linked it left the rest to link
  // during the first seconds of play, and each effect's first draw then
  // waited on those links (70 ms alone, 0.4-1.5 s with the GPU shared).
  // Staged after the flipbook sheets are in: a builder staged without its
  // sheet takes the procedural fallback, not the variant it plays with.
  let fxLink = null; const bolts = [];
  if (_vfxWarmLevel !== world.level && !_FIRST) {
    await Promise.race([flipbooksReady(), new Promise((r) => setTimeout(r, 4000))]);
    _vfxStaged = new THREE.Group();
    for (const g of _stageVfx()) _vfxStaged.add(g);
    // (a storm's worth of bolts, let go again after the warm frame: their strips are kept, and Tridon's first beam made twenty of them)
    { const g = new THREE.Group(), w = Object.create(world), a = new THREE.Vector3(0, 2, 0), b = new THREE.Vector3(0, 2, 10); w.scene = g; w.effects = []; for (let i = 0; i < (isMobile ? 8 : 20); i++) { const e = vfx.spawn('chainLightning', { world: w, a, b, color: 0xffaa33, life: 0.5, segs: 6 }); if (e) bolts.push(e); } _vfxStaged.add(g); }
    _vfxLinked = fxLink = _linkAsync(_vfxStaged);
  }
  // ...the marks the powers leave on the street (after the sheets: each needs its pattern)
  const marks = new THREE.Group();
  stagePowerDecals(marks, fighters);
  const unprint = world.prints?.stage(camera.position.x, camera.position.z), unpool = world.ground?.pools?.stage(camera.position.x, camera.position.z); // (the footprints, and the water in a crater: in the city already)
  const marksLink = _linkAsync(marks);
  stage.add(marks);
  // ...and the shadow pass's depth variants of all of it. That pass draws
  // with the scene's lights but a null scene, so no fog in their keys.
  const fog = scene.fog;
  scene.fog = null;
  const depth = _linkAsync(_depthStandIns([scene, stage, kaijuRoot, rivalRoot].filter(Boolean)));
  scene.fog = fog;
  let finished = false;
  const all = Promise.all([run, city, fxLink, marksLink, depth]).then(() => { finished = true; });
  while (!finished && performance.now() - t0 < 60000) {
    if (onProgress) {
      const progs = renderer.info.programs;
      onProgress(progs.filter((p) => p.isReady()).length, progs.length);
    }
    _drainTexQueue(8);
    await Promise.race([all, new Promise((r) => setTimeout(r, 50))]);
  }
  // Their first-use lookups too (a sync round trip each), while nothing waits
  if (fxLink) _vfxStaged.traverse((o) => {
    const pr = o.material && !Array.isArray(o.material) && renderer.properties.get(o.material).currentProgram;
    if (pr && pr.isReady()) { pr.getUniforms(); pr.getAttributes(); }
  });
  // The effect sheets aren't in the scene: their first upload (and mipmaps)
  // stalled the GPU 0.9-3.8 s when the first powers fired
  for (const t of effectTextures()) _texQueue.add(t);
  await _preuploadTextures([scene, stage, kaijuRoot, rivalRoot]);
  _miniWarm(); // (the minimap layer's first paints, behind the loading screen)
  try { world.ground?.warm?.(renderer); } catch (e) { warnOnce('prewarm|ground', '[prewarm] ground not warmed:', e && e.message); }
  // One warm frame behind the opaque loading screen, shadow pass back on and
  // the staged kaiju/enemies in the scene unculled: links the shadow-depth
  // variants (compile() can't build them) with nothing else queued.
  if (kaijuRoot) stage.add(kaijuRoot);
  if (rivalRoot) stage.add(rivalRoot);
  stage.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  // The staged effects are drawn in it too (and the collapse pieces, already
  // on the stage): linking is not the whole first-use cost. A program's first
  // draw with its real vertex layout into this target is where the driver
  // builds the pipeline it will use, and the effect's buffers are created.
  // Their hidden parts are shown for this one frame, then put back.
  const fxShown = [], fxCulled = [];
  if (fxLink) {
    _vfxStaged.traverse((o) => {
      if (!o.visible) { o.visible = true; fxShown.push(o); }
      if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; fxCulled.push(o); }
    });
    stage.add(_vfxStaged);
  }
  // ...and the whole level, in view or not, shown or not (far tiles, the LOD
  // twins the camera hooks keep hidden, batched parts): what first came into
  // view during play paid its first draw there. With the quantized GLBs that
  // is a real cost: ANGLE/D3D11 builds a vertex shader per program x attribute
  // format set on the first draw that uses the pair (0.4-0.7 s stalls walking
  // into the Loop on a cold shader cache). Lights are left alone: their count
  // is in every program's key.
  const wasHidden = [], wasCulled = [];
  scene.traverse((o) => {
    if (o.isLight) return;
    if (!o.visible) { o.visible = true; wasHidden.push(o); }
    if ((o.isMesh || o.isPoints || o.isLine) && o.frustumCulled) { o.frustumCulled = false; wasCulled.push(o); }
  });
  scene.add(stage); // (after the sweep: the stage's hidden parts are the batched ones, drawn through their batches)
  const undoCounts = _drawableCounts(scene);
  const camHook = scene.onBeforeRender;
  scene.onBeforeRender = () => {}; // the LOD and band switches would hide half of it again
  // The shadow pass too: with RP.shadowEvery > 1 it only runs when asked, so
  // the warm frame skipped it and every caster's depth program met the driver
  // in play (one tank's first depth draw held the GPU process 6.7 s)
  renderer.shadowMap.needsUpdate = true;
  try { if (composer) composer.render(); else renderer.render(scene, camera); } catch (e) {
    warnOnce('prewarm|frame', '[prewarm] warm frame failed:', e && e.message);
  }
  scene.onBeforeRender = camHook;
  undoCounts();
  for (const o of wasHidden) o.visible = false;
  for (const o of wasCulled) o.frustumCulled = true;
  scene.remove(stage);
  if (fxLink) {
    stage.remove(_vfxStaged);
    for (const e of bolts) finishEffect(e);
    // (their pooled parts, warm now, wait for the effects in play: powerVfx.js)
    const parts = [];
    _vfxStaged.traverse((o) => { if (o.userData.poolKey) parts.push(o); });
    for (const o of parts) releasePowerPart(o);
    for (const o of fxShown) o.visible = false;
    for (const o of fxCulled) o.frustumCulled = true;
    _vfxWarmLevel = world.level;
  }
  unshade(); unprint?.(); unpool?.();
  if (destr) destr.release();
  for (const o of lent) o.removeFromParent(); // (each goes into the scene when it is first used)
  resetKaijuPowers(); resetPooledLights(); // (the staged powers: their parts into the pool; the marks away; and the lamps of their blasts, never ticked, that stayed lit at the level's middle)
  // ...topped up to a run's worth of simultaneous effects and drawn once (no buffers made in play)
  if (!_FIRST) try { warmPowerPool(renderer, camera, scene.fog, isMobile ? 4 : 8, isMobile ? 24 : 80); } catch (e) { warnOnce('prewarm|pool', '[prewarm] power pool not warmed:', e && e.message); }
  if (kaijuRoot) stage.remove(kaijuRoot);
  if (rivalRoot) stage.remove(rivalRoot);
  stage.traverse((n) => { if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose(); });
  // (their own procedural parts too, e.g. the jet's burner cone: one per START was left on the GPU)
  for (const r of stagedEnemies) disposeInstance(r);
  if (onProgress) onProgress(renderer.info.programs.length, renderer.info.programs.length);
  console.log(`[prewarm:start] gameplay set linked + uploaded in ${(performance.now() - t0).toFixed(0)} ms (${renderer.info.programs.length} programs)`);
}

/** For the warm frame: every instanced draw under root with nothing to draw
 *  yet (count / instanceCount / drawRange 0: crowds, rubble and particle
 *  pools, effect batches) drawn with one instance, a zero instance matrix
 *  made identity. An empty draw is skipped by ANGLE, so the D3D shaders
 *  for its vertex layout were first built when it filled up in play (the
 *  festival crowd's: a 1.9 s freeze 0.4 s in). Returns the undo. */
function _drawableCounts(root) {
  const undo = [];
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine) return;
    const g = o.geometry;
    if (o.isInstancedMesh && o.count === 0 && o.instanceMatrix.count > 0) {
      const a = o.instanceMatrix.array, m0 = Array.from(a.subarray(0, 16));
      if (m0.every((v) => v === 0)) { a[0] = a[5] = a[10] = a[15] = 1; o.instanceMatrix.needsUpdate = true; }
      o.count = 1;
      undo.push(() => { o.count = 0; a.set(m0, 0); o.instanceMatrix.needsUpdate = true; });
    }
    if (g && g.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; undo.push(() => { g.instanceCount = 0; }); }
    if (g && g.drawRange && g.drawRange.count === 0) { g.drawRange.count = Infinity; undo.push(() => { g.drawRange.count = 0; }); }
  });
  return () => { for (const f of undo) f(); };
}

/** The last step behind the loading screen: the run's first frames play
 *  under it (the tick runs as in play while _settling, 4 frames; then the
 *  view is drawn without advancing the game), with the loading
 *  screen 99.2% opaque so the compositor rasters and draws the page under it
 *  exactly as play starts it (HUD and its first updates, the help card, the
 *  mode's own overlays, the 3D view; extraRoots, added after _prewarmShaders,
 *  drawn unculled in the first one). Then wait, without blocking, until the
 *  GPU has executed them and frames come back at a steady rate. Each first
 *  use is a raster program or D3D shader build, and this machine's driver
 *  took 0.2-4.5 s for some: as the loading screen went, Kaiju Havoc's powers
 *  bar and Lone Soldier's HUD froze the first frame for that long. */
let _settling = false;
// ?debug only: a shader program first built in play is a freeze the prewarm missed (100-300 ms each on
// ANGLE/D3D11). Named once each, with what drew it; programs built behind the loading screen are expected.
let _lateLinkId = -1;
function _watchLateLinks() {
  const last = () => { const ps = renderer.info.programs; return ps.length ? ps[ps.length - 1].id : -1; };
  if (!window.__qa) return;
  if (_lateLinkId < 0) {
    const draw = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, group) {
      draw.call(this, cam, sc, geo, mat, obj, group);
      if (last() <= _lateLinkId) return;
      _lateLinkId = last();
      if (_loadingScreenEl.classList.contains('visible') || _startingGame || _settling || !state.kaiju || state.gameOver) return;
      const path = [];
      for (let o = obj; o && o.parent; o = o.parent) path.push((o.name || o.type) + (Object.keys(o.userData).length ? `{${Object.keys(o.userData).slice(0, 3)}}` : ''));
      const p = renderer.info.programs[renderer.info.programs.length - 1];
      (window.__missed ||= []).push({ key: p.cacheKey, obj, mat }); // (?debug: for a script to look at)
      console.warn(`[prewarm:miss] shader program built in play: ${p.name || p.cacheKey.slice(0, 60)} for ${mat.type}${mat.name ? ':' + mat.name : ''} (side ${mat.side}, map ${!!mat.map}, transparent ${mat.transparent}, instanced ${!!obj.isInstancedMesh}, geometry ${geo.name || "?"}, picture ${mat.map?.name || "?"}, shadow ${obj.castShadow} ${obj.receiveShadow}) drawing ${path.slice(0, 4).join(' < ')}`);
    };
  }
  _lateLinkId = last();
}
let _bellWarm = false; // (the page as a match's bell leaves it has been drawn once)
async function _settleGpu(extraRoots = [], timeoutMs = 8000) {
  const t0 = performance.now();
  const ls = document.getElementById('loading-screen');
  if (ls) ls.style.opacity = '0.992';
  const culled = [], shown = [];
  for (const root of extraRoots) {
    if (!root) continue;
    root.traverse((o) => {
      if ((o.isMesh || o.isSprite) && o.frustumCulled) { o.frustumCulled = false; culled.push(o); }
      // (and what they show only now and then: Lone Soldier's view model has a sprite whose program was
      // built on the first shot, 5 frames into play. Drawn once here, before any of the game's own frames)
      if (!o.visible && (o.isMesh || o.isSprite || o.isPoints || o.isLine)) { o.visible = true; shown.push(o); }
    });
  }
  if (shown.length) {
    try { if (composer) composer.render(); else renderer.render(scene, camera); } catch (e) { /* drawn when first shown instead */ }
    for (const o of shown) o.visible = false;
  }
  _settling = true;
  try {
    await _settleFrames(t0, timeoutMs, culled);
  } finally {
    _settling = false;
    for (const o of culled) o.frustumCulled = true;
  }
  _watchLateLinks();
  // A match opens on its entrance (letterboxed, HUD away): the page as the
  // bell leaves it is drawn here too, then put back (letterbox included) while
  // still covered. Its first raster at the bell cost 0.2-2.5 s.
  const wrRoot = _mode && _mode.id === 'wrestling' ? document.getElementById('wr-hud') : null;
  if (wrRoot) {
    const body = document.body, had = [wrRoot.classList.contains('lbox'), wrRoot.classList.contains('cine'), body.classList.contains('wr-cine')];
    // (the top band straight to its place, no slide: it is rastered at rest,
    // at full image quality, which is the program the bell was missing)
    const top = document.getElementById('wr-top');
    if (top) top.style.transition = 'none';
    wrRoot.classList.remove('lbox', 'cine'); body.classList.remove('wr-cine');
    // ...with what the bell itself brings up: the commentary ticker and the
    // FIGHT! call (either one, first drawn at the bell, built a 0.2-0.8 s
    // raster program there, with the hud's prewarm drawn or not)
    const ticker = document.getElementById('wr-ticker'), call = wrRoot.querySelector('.wr-call');
    const was = { tk: ticker && ticker.className, call: call && [call.className, call.style.opacity, ...[...call.children].map((c) => c.textContent)] };
    // (in the booth's own dress: the speaker's tag, and a line long enough to be clamped to its two rows)
    const tkLine = ticker && ticker.querySelector('.line'), wasLine = tkLine && tkLine.textContent;
    if (ticker) ticker.className = 'on mike hype';
    if (tkLine) tkLine.textContent = 'There is the bell! We are under way in Chicago, a hundred thousand strong in Grant Park, and what a night it is going to be for the heavyweight title!';
    if (call && call.children.length >= 3) {
      call.className = 'wr-call t-result'; call.style.opacity = '1';
      call.children[1].textContent = 'FIGHT!'; call.children[2].textContent = (LEVELS[world.level] && LEVELS[world.level].title) || 'CHICAGO HEAVYWEIGHT TITLE';
    }
    if (await _steadyFrames(_bellWarm ? 0 : 1500, 3500, true)) _bellWarm = true;
    if (ticker) ticker.className = was.tk;
    if (tkLine) tkLine.textContent = wasLine;
    if (call && was.call) { call.className = was.call[0]; call.style.opacity = was.call[1]; [...call.children].forEach((c, i) => { c.textContent = was.call[2 + i]; }); }
    wrRoot.classList.toggle('lbox', had[0]); wrRoot.classList.toggle('cine', had[1]); body.classList.toggle('wr-cine', had[2]);
    await _steadyFrames(600, 3000, true); // (the letterbox's 0.4 s slide back)
    if (top) top.style.transition = '';
  }
  if (ls) ls.style.opacity = '';
  console.log(`[prewarm:gpu] first frames played behind the loading screen in ${(performance.now() - t0).toFixed(0)} ms`);
}
async function _settleFrames(t0, timeoutMs, culled) {
  // (rAF callbacks queued now run after this frame's tick)
  await new Promise((r) => requestAnimationFrame(() => r()));
  for (const o of culled) o.frustumCulled = true;
  culled.length = 0;
  // Four ticks of play (~70 ms of game time: the HUD's and the mode's first
  // updates), then the view is only drawn (_steadyFrames below), so the
  // player doesn't miss the start of an entrance or a wave
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => r()));
  _settling = false;
  const gl = renderer.getContext();
  if (gl.fenceSync) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    await new Promise((resolve) => {
      const poll = () => {
        if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - t0 > timeoutMs) { gl.deleteSync(sync); resolve(); }
        else setTimeout(poll, 25);
      };
      poll();
    });
  }
  // Raster is asynchronous: 6 frames in a row under 50 ms (as _hudPrewarmEnd)
  await _steadyFrames(0, Math.max(0, timeoutMs - (performance.now() - t0)), true);
}
/** Resolves (true) after minMs and 6 frames in a row under 50 ms (raster and the
 *  GPU process caught up), or (false) after maxMs. draw: the 3D view is drawn every
 *  frame meanwhile (without it the GPU idled down to its lowest clocks, and
 *  play's first frames took 40-200 ms each while it clocked back up). */
function _steadyFrames(minMs, maxMs, draw = false) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let last = t0, ok = 0;
    const step = () => {
      const now = performance.now();
      if (draw) { try { if (composer) composer.render(); else renderer.render(scene, camera); } catch (e) { draw = false; } }
      ok = now - last < 50 ? ok + 1 : 0; last = now;
      if ((ok >= 6 && now - t0 >= minMs) || now - t0 > maxMs) resolve(ok >= 6); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// Upload every texture the run samples (city, kaiju, staged enemies, and
// ShaderMaterial uniforms) during the loading screen; otherwise the first
// gameplay frame uploads them all at once (a 200-600 ms stall). Chunked with
// yields so the loading screen keeps painting; idempotent across restarts
// (initTexture skips textures that are already on the GPU).
async function _preuploadTextures(roots) {
  const t0 = performance.now();
  const texs = new Set(_texQueue);
  _texQueue.clear();
  const add = (t) => { if (t && t.isTexture) texs.add(t); };
  for (const r of roots) {
    if (!r) continue;
    r.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        for (const k of _TEX_KEYS) add(m[k]);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) add(u && u.value);
      }
    });
  }
  // (it used to let the page have its turn after every six, whether there had been anything to upload or not: at PLAY AGAIN
  // in New York that was three seconds of waiting for four thousand textures already on the card)
  let sent = 0, turn = performance.now();
  for (const t of texs) {
    if (t.version > 0 && renderer.properties.get(t).__version === t.version) continue;
    try { renderer.initTexture(t); sent++; } catch (e) { /* uploads on first use instead */ }
    if (performance.now() - turn > 12) { await new Promise((r) => setTimeout(r, 0)); turn = performance.now(); }
  }
  console.log(`[prewarm:textures] ${sent} of ${texs.size} textures uploaded in ${(performance.now() - t0).toFixed(0)} ms`);
}

// "UNLEASH AGAIN": reset the run without reloading the page, so the parsed
// GLB templates (15-20 s of parsing) are reused. Tears down every object
// added since boot (kaiju, enemies, effects, debris, cars, civilians and
// the city itself), rebuilds a fresh city from the cached templates,
// resets per-run state and returns to the monster-select menu.
/** The result screen's PLAY AGAIN: the same fighter, mode, stage (and rival / unit) straight into loading. */
function _playAgain() {
  if (onlineSession) {
    if (!onlineSession.room?.seats[1-onlineSession.seat]?.connected) { onlineUI.open(modePicker.value, _base(selectedLevel), state.monsterKey); return; }
    onlineSession.send({type:'rematch'}); document.getElementById('goRetryBtn').textContent = 'WAITING FOR REMATCH'; return;
  }
  if (challengeRun) { challengeUI.open('missions'); return; }
  if (tourRun) { tourUI.open('route'); return; }
  const key = state.monsterKey;
  if (!key || _startingGame) return;
  restartInPlace();
  startGame(key);
}
function restartInPlace(preserveOnline = false) {
  clearRunInput();
  if (onlineSession) document.getElementById('goRetryBtn').innerHTML = 'PLAY AGAIN<small></small>';
  localMatch?.dispose?.();
  if (!preserveOnline && onlineSession) { onlineSession.leave(); onlineSession = null; _onlineMenuBack(); }
  document.body.classList.remove('online-play');
  combatHitUntil = combatKillUntil = 0; lastCombatImpact = -Infinity; combatMarker.hidden = true;
  playerHistory.finish('left', { score: state.score, wave: state.wave });
  challengeMode?.dispose(); challengeMode = null;
  if (challengeRun) cityChallenges.cancel(challengeRun.ticket);
  challengeRun = null;
  document.getElementById('gameover').classList.remove('hc-result');
  document.getElementById('hc-result').hidden = document.getElementById('hc-next-btn').hidden = true;
  if (tourRun) championshipTour.cancel(tourRun.ticket);
  tourRun = null; tutorialRun = false;
  document.getElementById('gameover').classList.remove('tour-result', 'tour-champion');
  document.getElementById('tour-next-btn').hidden = true;
  achievements.endRun();
  _havocRunReset();
  _mode.dispose(); // the mode's own objects, DOM and listeners (before the scene goes)
  localMatch = null; document.body.classList.remove('local-play');
  document.getElementById('local-connection').textContent = '';
  document.getElementById('local-controls').hidden = true;
  document.getElementById('local-markers').hidden = true;
  _resetSeams();
  clearDuel();
  lone?.dispose(); lone = null;
  _teardownScene();
  resetAtomicBlasts(); resetKaijuPowers();
  if (state.kaiju && state.kaiju.mixer && !state.kaiju.glb) state.kaiju.mixer.stopAllAction();
  world.effects.length = 0;
  world.shells.length = 0;
  world.debris.length = 0;
  world.enemies.length = 0;
  _grabReset();
  world._shakeMag = 0; world._shakeTime = 0;
  for (const k of Object.keys(state)) {
    if (!(k in _STATE_INIT)) { if (k[0] === '_') delete state[k]; continue; }
    const v = _STATE_INIT[k];
    if (v && v.isVector3) state[k].copy(v);
    else state[k] = (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;
  }
  state.kaiju = null;
  _hudLastScore = -1;
  _hudKey = {};
  buildWorldCity();
  if (_bldgLevelsLoaded.has(_bldgSet())) { flushPendingGLBBuildings(scene); _detachEmptyBuildingGroups(); _dressStage(); }
  document.getElementById('gameover').classList.add('hidden');
  document.getElementById('minimap').classList.add('hidden');
  document.getElementById('boss-bar').style.display = 'none';
  document.getElementById('menu').classList.remove('hidden');
  _showBest();
}

/** Remove (and dispose) everything added to the scene since boot: the
 *  city, and after a run the kaiju, enemies, effects, debris and traffic. */
function _teardownScene() {
  _soon.length = 0;
  kcam.reset(); _kcForget();
  _fpDrop();
  resetMoverBatches();
  for (const e of world.effects) finishEffect(e);
  world.effects.length = 0;
  // The kaiju GLB stays alive in _kaijuCache: reused if the same monster
  // is picked again, disposed by _startGameInner if a different one is.
  const keepRoot = state.kaiju && state.kaiju.glb ? state.kaiju.root : null;
  if (keepRoot) state.kaiju.glb.mixer.stopAllAction();
  const keepRival = _rivalCache ? _rivalCache.glb.root : null; // likewise cached
  const cityTex = new Set();
  for (const o of [...scene.children]) {
    // Pooled point lights (effects.js / vfx.js) are added lazily and are
    // reused forever, so they stay.
    if (_sceneBaseline.has(o) || o.isLight) continue;
    scene.remove(o);
    if (o === keepRoot || o === keepRival) continue; // cached kaiju: detach only
    o.traverse((n) => {
      // Template-owned GLB geometry (userData.template, set in assetCache.js)
      // is shared by every clone and reused by the next city, and markShared
      // module geometry is reused by every later spawn; keep both.
      if (n.geometry && !n.geometry.userData.template && !n.geometry.userData.shared) n.geometry.dispose();
      // (not the pooled spark mesh, which vfx.js puts back in the scene as it
      // is: its kept geometry's vertex-array state still points at these
      // buffers, and freeing them left every spark after a restart undrawn
      // behind a WebGL INVALID_OPERATION)
      if (n.isInstancedMesh && !n.userData.vfxPool) n.dispose();
      // Each skinned clone (civilians, soldiers, mechs) owns a GPU bone texture.
      if (n.isSkinnedMesh && n.skeleton) n.skeleton.dispose();
      // (perf) Textures a city build makes itself (data and canvas: the
      // shore field, wave and wear maps, festival screens, splash sprites)
      // were left on the GPU: ~8 per restart. Freed with the city; a cached
      // one that the next build reuses is simply uploaded again. Image
      // textures (GLB, effect sheets) belong to their caches and stay.
      if (!n.userData.vfxPool) for (const m of [].concat(n.material || [])) {
        for (const v of Object.values(m)) if (v && (v.isDataTexture || v.isCanvasTexture)) cityTex.add(v);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && (u.value.isDataTexture || u.value.isCanvasTexture)) cityTex.add(u.value);
      }
    });
  }
  for (const t of cityTex) t.dispose();
}

/** The menu picked a different level than the one built: swap the city
 *  (its boot-time props/vehicles and layout load first, only what's missing). */
let _keptLevels = []; // (cities whose models are in memory)
async function _switchLevel(loadingStatus, tell = () => {} /* how far it is, 0..1 */) {
  if (loadingStatus) loadingStatus.textContent = 'TRAVELLING TO ' + LEVELS[selectedLevel].name;
  const city = _base(selectedLevel); // (between a stage and its base: the models are all here)
  await loadLevelData(city); tell(.2);
  await _loadRingAudience(selectedLevel);
  await _cityModels(city, (f) => tell(.2 + .5 * f)); tell(.7);
  if (loadingStatus) await new Promise((r) => setTimeout(r, 40)); // (drawn before the page is busy with the city)
  _teardownScene();
  // The models of this city and the one just left stay (a rematch elsewhere and back is quick); a phone
  // keeps only this one
  _keptLevels = [city, ...(isMobile ? [] : _keptLevels.filter((l) => l !== city))].slice(0, 2);
  releaseLevels(_keptLevels);
  for (const l of _bldgLevelsLoaded) if (!_keptLevels.includes(l)) _bldgLevelsLoaded.delete(l);
  buildWorldCity();
}
window.__restartInPlace = restartInPlace;
// ?debug test hooks (QA scripts): inspect state and trigger abilities
if (/[?&]debug\b/.test(location.search)) {
  // composer(): the post chain (bloom, grade) for in-game-look screenshots
  window.__qa = { state, world, camera, renderer, settings, locale: i18n, get climb() { return _climb; },
    online: () => onlineSession, onlineUI: () => onlineUI, onlineView: () => _wr?.W,
    challenge: () => challengeMode,
    history: playerHistory,
    graphics:()=>({width:_fitWidth,height:_fitHeight,pixelRatio:_fitPR,resizeCount:_fitCount,cameraCandidates:_cameraQuery.candidates||0}),
    soldier:()=>lone,
    duel:()=>duel,
    wrestling:()=>wrestling,
    power: (name) => {
      const action = { beam: fireBeam, roar: fireRoar, charge: fireCharge, stomp: fireStomp, ult: fireUltimate }[name];
      if (state.run) state.run.awake = true; // (a test asks for any power in any wave)
      if (action && state.kaiju) { state.rage = 100; state.cooldowns[name] = 0; action(); }
    }, composer: () => composer, fastDraw: _fastDraw, opaqueSort: isMobile ? null : _opaqueSort, ult: () => { if (state.run) state.run.awake = true; state.rage = 100; state.cooldowns.ult = 0; fireUltimate(); }, wave: (n) => startWave(n), objective: (kind) => progressObjective(kind), pause: (on) => togglePause(on), gameOver: (v) => gameOver(!!v), upgrades: () => offerUpgrades() };
}
async function startGame(key) {
  if (_startingGame) return false;
  _startingGame = true;
  let busyTell = 0;
  try {
    // Reserve the launch while the download prompt is open as well as while
    // loading, so a controller cannot start a second campaign underneath it.
    if (isMobile && !_mobileDataAccepted) {
      const proceed = await _showMobileDataWarning();
      if (!proceed) return false;
    }
    if (!onlineSession && !tourRun && !challengeRun && playersPicker.value === 'local' && ['title', 'vs'].includes(modePicker.value)) {
      try { localMatch = createLocalMatch({ pads: navigator.getGamepads?.() || [], scheme: devicesPicker.value, versus: modePicker.value === 'vs' }); }
      catch (e) { toast(e.message, 'bad'); return false; }
      localMatch.constrain = constrainLocalPosition;
      document.body.classList.add('local-play');
      const strip = document.getElementById('local-controls'); strip.hidden = false;
      document.getElementById('local-markers').hidden = false;
      strip.querySelector('[data-seat="0"]').textContent = localMatch.label(0);
      strip.querySelector('[data-seat="1"]').textContent = localMatch.label(1);
      document.getElementById('local-connection').textContent = '';
    }
    tutorialRun = !onlineSession && !tourRun && !challengeRun && modePicker.value === 'title' && playersPicker.value === 'tutorial';
    _fillLoading(key);
    freshPatience(); busyTell = setInterval(_tellBusy, 300);
    await _startGameInner(key);
    if (modePicker.value !== 'title' && !localMatch && !onlineSession && !_onRange() && !_onFirst()) beginPlayerHistory();
    return true;
  } catch (e) {
    reportLoadError('startGame', key, e);
    playerHistory.cancel();
    achievements.endRun();
    if (localMatch) { _hideRunHUD(); restartInPlace(); }
    else if (modePicker.value === 'vs') {
      clearDuel();
      state.kaiju?.root.removeFromParent();
      state.kaiju = null;
    }
    document.getElementById('loading-screen')?.classList.remove('visible');
    if (_hudPrewarm) { _hudPrewarm.restore(); _hudPrewarm = null; }
    localMatch = null; document.body.classList.remove('local-play'); document.getElementById('local-controls').hidden = true; document.getElementById('local-markers').hidden = true;
    toast(_onlineAbort ? 'OPPONENT LEFT' : 'LOADING FAILED · TAP START TO RETRY', 'bad');
    return false;
  } finally {
    _startingGame = false; clearInterval(busyTell);
  }
}
/** The loading screen says so while the files wait for a busy server. */
let _busyTold = false;
function _tellBusy() {
  const s = busyFor();
  if (s || _busyTold) document.getElementById('loading-status').textContent = s ? `THE SERVER IS BUSY \u00b7 GOING ON IN ${s} S` : 'DOWNLOADING ASSETS';
  _busyTold = s > 0;
}

function clearDuel() {
  wrestling?.reset();
  wrestling = null;
  wrestleInput.grab = wrestleInput.kick = wrestleInput.punch = false;
  grappleControls.hidden = true;
  document.getElementById('vs-controls-hint').hidden = true;
  if (!duel) return;
  const index = world.enemies.indexOf(duel);
  if (index >= 0) world.enemies.splice(index, 1);
  _disposeKaijuGLB(duel.glb);
  if (state.boss === duel) state.boss = null;
  duel = null;
  vsWarning.hidden = true;
  bossName.textContent = militaryBossName;
  document.getElementById('wave-label').hidden = false;
  document.getElementById('waveText').hidden = false;
  document.getElementById('vs-hud-tag').hidden = true;
}

async function startDuel(playerKey, loadingStatus) {
  const key = rivalKey(playerKey);
  const config = MONSTERS[key];
  loadingStatus.textContent = `LOADING RIVAL · ${config.name.toUpperCase()}`;
  const spawns = findDuelSpawns(world);
  const glb = await loadKaijuModel(key);
  const player = state.kaiju.root;
  player.position.copy(spawns.player);
  const spawn = spawns.rival;
  state.yaw = Math.atan2(spawn.x - player.position.x, spawn.z - player.position.z);
  player.rotation.y = state.yaw;
  glb.root.rotation.y = state.yaw + Math.PI;
  duel = new KaijuDuelRival(glb, config, spawn, {
    hurtPlayer(amount, source) {
      if (state.gameOver) return;
      if (duel.kind === 'punch' && !wrestling?.action) wrestling?.markPlayerStagger();
      const dealt = hurtKaiju(amount);
      state.damageFlash = Math.min(1, state.damageFlash + dealt / 85);
      world.shake(.35, .22);
      addDamageIndicator(source.x, source.z);
    },
    onWarning(text) {
      vsWarning.textContent = text;
      vsWarning.hidden = !text;
    },
    onDefeat() {
      if (!state.gameOver) gameOver(true);
    },
  });
  const rivalSize = new THREE.Box3().setFromObject(glb.root).getSize(new THREE.Vector3());
  glb.root.userData.wrestleHeight = rivalSize.y;
  player.userData.wrestleHeight = state.kaiju._camH;
  wrestling = new KaijuWrestling(world, {...state.kaiju, config: state.monsterCfg}, duel, {
    hurtPlayer: (amount, source) => duel.hurtPlayer(amount, source),
    feedback(kind) {
      world.shake(kind === 'slam' ? 1.7 : .42, kind === 'slam' ? .55 : .22);
      audio.meleeImpact(kind);
    },
    prompt(label) {
      grapplePrompt.textContent = label;
      grapplePrompt.hidden = !label;
      grappleButton.textContent = label.startsWith('HOLDING') ? 'SLAM' : label.startsWith('HELD') ? 'BREAK' : 'GRAB';
    },
  });
  duel.cancelTelegraph = () => {
    if (duel.telegraph?.cancel) duel.telegraph.cancel();
    else finishEffect(duel.telegraph);
    duel.telegraph = null;
    duel.onWarning('');
    if (_warnInd?.src === duel) {
      _warnInd.t = 0;
      _warnInd.el.style.opacity = '0';
    }
  };
  duel.tryWrestle = () => wrestling?.tryRival();
  duel.wantsGrab = () => wrestling?.rivalWantsGrab();
  grappleControls.hidden = !touchUI;
  document.getElementById('vs-controls-hint').hidden = touchUI;
  styleKaiju(glb.root, 1, key);
  markShadowCaster(glb.root);
  scene.add(glb.root);
  world.enemies.push(duel);
  state.boss = duel;
  state.rage = 55;
  bossName.textContent = config.name.toUpperCase() + ' · RIVAL';
  document.getElementById('wave-label').hidden = true;
  document.getElementById('waveText').hidden = true;
  document.getElementById('vs-hud-tag').hidden = false;
  hudRefs.bossHp.style.transform = 'scaleX(1)';
  document.getElementById('boss-bar').style.display = 'block';
  loadingStatus.textContent = 'WARMING UP RIVAL';
  await _linkAsync(glb.root);
}

async function _startGameInner(key) {
  state.paused = false; state.upgradePending = false; _soon.length = 0;
  { const m = document.getElementById('upgrade-modal'); if (m) m.style.display = 'none'; }
  clearDuel();
  const gameMode = modePicker.value;
  // Clean up any previous kaiju from scene (restart / retry)
  if (state.kaiju && state.kaiju.root) {
    scene.remove(state.kaiju.root);
    if (state.kaiju.mixer) state.kaiju.mixer.stopAllAction();
    state.kaiju = null;
  }

  state.monsterKey = key;
  state.monsterCfg = MONSTERS[key];
  audio.setMonster(state.monsterCfg.variant);
  state.maxHp = gameMode === 'vs' ? duelHealth(state.monsterCfg) : state.monsterCfg.stats.hp;
  state.hp = state.maxHp;
  state.shockT = 0; state._waveAxis = NaN;
  state.score = 0;
  state.rage = 0;
  state.wave = 0;
  state.run = null; // (a Havoc run sets its own in _havocRunStart; no other mode inherits the last one)
  if (_cmdLinks) _cmdLinks.visible = false;
  state.elapsedTime = 0;

  // Loading screen elements
  const loadingScreen = document.getElementById('loading-screen');
  const loadingBar    = document.getElementById('loading-bar');
  const loadingPct    = document.getElementById('loading-percent');
  const loadingStatus = document.getElementById('loading-status');

  let k, whole = true; // (whole: most of the city arrived, and its people)
  const hasGLB = Boolean(state.monsterCfg.model);
  // (also when the same level was built for another mode: Chicago with / without the ring)
  const needSwitch = world.stage !== selectedLevel || world.builtMode !== _runModeId(selectedLevel);
  if (!hasGLB && needSwitch) await _switchLevel(null);
  if (hasGLB) {
    // Show loading screen
    loadingScreen.classList.add('visible');
    loadingBar.style.width = '0%';
    loadingPct.textContent = '0%';
    loadingStatus.textContent = 'INITIALIZING';
    if (!_FIRST) _hudPrewarmBegin(); // drawn under the downloads; settled by _hudPrewarmEnd

    // Initialize asset cache (IndexedDB) before any loads
    const cacheWarm = await initAssetCache();
    loadingStatus.textContent = cacheWarm ? 'LOADING FROM CACHE' : 'DOWNLOADING ASSETS';
    // (a city built with something of its streets missing: asked for again, and if any of it came it is built anew)
    let build = needSwitch;
    if (!build && !_onRange() && !_onFirst()) { const map = _mapOf(selectedLevel), short = missingModels(map).street; if (short) { await _cityModels(map); build = missingModels(map).street < short; } }
    const streets = build ? 15 : 0, bar = (pct) => { loadingBar.style.width = pct + '%'; loadingPct.textContent = pct + '%'; }; // (the city's streets and traffic: the bar's first part)
    if (build) await _switchLevel(loadingStatus, (f) => bar(Math.round(streets * f)));

    // The mode this level plays and, for one that fields a rival kaiju
    // (wrestling), which opponent it is. A cached rival that isn't
    // wanted is freed first (phones also drop it for a run without one).
    _mode = MODES[world.builtMode];
    const rivalKey = _mode.needsRival ? _pickRivalKey(key) : null;
    if (_rivalCache && _rivalCache.key !== rivalKey && (rivalKey || isMobile)) {
      _disposeKaijuGLB(_rivalCache.glb);
      _rivalCache = null;
    }

    // Track combined progress
    const progress = { kaijuLoaded: 0, kaijuTotal: 1, bldgLoaded: 0, bldgTotal: 1,
                       enemyLoaded: 0, enemyTotal: 1, rivalLoaded: 0, rivalTotal: 0 };
    const onBldgProgress = (loaded, total, label) => {
      progress.bldgLoaded = loaded;
      progress.bldgTotal = total;
      loadingStatus.textContent = 'BUILDING: ' + label.toUpperCase();
      updateLoadingUI();
    };
    function updateLoadingUI() {
      const totalItems = progress.kaijuTotal + progress.bldgTotal + progress.enemyTotal + progress.rivalTotal;
      const loadedItems = progress.kaijuLoaded + progress.bldgLoaded + progress.enemyLoaded + progress.rivalLoaded;
      bar(Math.round(streets + (100 - streets) * loadedItems / totalItems));
    }
    // The rival's model loads alongside the player's and the world templates
    // (awaited once those are in; a failure surfaces there, not as an
    // unhandled rejection meanwhile).
    let rivalLoad = null;
    if (rivalKey && !_rivalCache) {
      progress.rivalTotal = 1;
      rivalLoad = loadKaijuModel(rivalKey, (loaded, total) => {
        progress.rivalLoaded = loaded;
        progress.rivalTotal = total;
        updateLoadingUI();
      });
      rivalLoad.catch(() => {});
    }

    // On mobile: only load the kaiju model to stay under iOS memory limits (~1.5GB).
    // Buildings, enemies, debris, trees all use procedural fallbacks.
    // On desktop: load everything in parallel.
    let glb, asked = false; // (asked: for the city's buildings and the army, in this START)
    const armyTell = (loaded, total, label) => {
      progress.enemyLoaded = loaded;
      progress.enemyTotal = total;
      loadingStatus.textContent = 'ENEMY: ' + label.toUpperCase();
      updateLoadingUI();
    };
    if (_kaijuCache && _kaijuCache.key !== key) {
      _disposeKaijuGLB(_kaijuCache.glb);
      _kaijuCache = null;
    }
    if (_kaijuCache) {
      // Same kaiju as last run: reuse the parsed model, reset its anims.
      glb = _kaijuCache.glb;
      glb.resetAnim();
      progress.kaijuLoaded = progress.kaijuTotal = 1;
      progress.bldgTotal = 0; progress.enemyTotal = 0;
      updateLoadingUI();
    } else if (!GLB_CONTENT || _worldTemplatesLoaded) {
      // The procedural-only path never loads world templates; on restarts the
      // building / debris / enemy templates are already parsed and only
      // the (possibly different) kaiju has to load.
      glb = await loadKaijuModel(key, (loaded, total, label) => {
        progress.kaijuLoaded = loaded;
        progress.kaijuTotal = total;
        progress.bldgTotal = 0; progress.enemyTotal = 0;
        loadingStatus.textContent = label.toUpperCase();
        updateLoadingUI();
      });
    } else if (_FIRST) {
      // (what is there already is linked while the rest is on its way: the city, then the kaiju. What things break into comes last, _firstRest)
      _linkPasses(); await _firstLoad.buildings;
      _worldTemplatesLoaded = true; _bldgLevelsLoaded.add(_bldgSet());
      flushPendingGLBBuildings(scene); _detachEmptyBuildingGroups();
      tagLookScene(scene, world); _linkAsync(scene);
      { const fog = scene.fog; scene.fog = null; try { _linkAsync(_depthStandIns([scene])); } finally { scene.fog = fog; } }
      glb = await _firstLoad.kaiju; styleKaiju(glb.root, 0, key);
      _firstLoad.debris = loadDebrisTemplates('chicago');
    } else {
      [glb] = await Promise.all([
        loadKaijuModel(key, (loaded, total, label) => {
          progress.kaijuLoaded = loaded;
          progress.kaijuTotal = total;
          loadingStatus.textContent = label.toUpperCase();
          updateLoadingUI();
        }),
        loadBuildingTemplates(onBldgProgress, _bldgSet()).then((gone) => { if (!gone) _bldgLevelsLoaded.add(_bldgSet()); }),
        loadDebrisTemplates(world.level),
        _loadArmy(armyTell),
      ]);
      _worldTemplatesLoaded = asked = true;
    }
    // Chicago's buildings are GLB on every tier (phone LOW included)
    const bldgGLB = GLB_CONTENT || _dataLevel(world.level);
    if (bldgGLB && !_FIRST) {
      // First run on this level (another level's templates are already parsed), and whatever did not come last time: what is here costs nothing
      const set = _bldgSet(), rest = async () => {
        if (!_bldgLevelsLoaded.has(set) && !await loadBuildingTemplates(onBldgProgress, set)) _bldgLevelsLoaded.add(set);
        if (GLB_CONTENT) await Promise.all([loadDebrisTemplates(world.level), _loadArmy(armyTell), loadPedestrianTemplates()]);
      };
      if (!asked) await rest();
      // (a bad minute: people or more than one building in fifty are missing. Once more, then the city goes up with what there is)
      const short = () => { const m = missingModels(_mapOf(selectedLevel), set); return m.buildings > 0.02 || m.walkers || (GLB_CONTENT && !hasSoldiers()); };
      if (short()) { loadingStatus.textContent = 'SOME OF THE CITY HAS NOT ARRIVED \u00b7 ASKING AGAIN'; await rest(); whole = !short(); }
    }
    _kaijuCache = { key, glb };
    if (rivalLoad) _rivalCache = { key: rivalKey, cfg: MONSTERS[rivalKey], glb: await rivalLoad };
    else if (rivalKey) _rivalCache.glb.resetAnim(); // same rival as last run: reused like the player's

    // Clone + place every queued building now that templates are loaded
    if (bldgGLB && !_FIRST) {
      loadingStatus.textContent = 'BUILDING ' + LEVELS[world.stage].name;
      flushPendingGLBBuildings(scene);
      _detachEmptyBuildingGroups();
    }

    // Brief pause at 100% so it feels complete
    loadingBar.style.width = '100%';
    loadingPct.textContent = '100%';
    const cs = getCacheStats();
    loadingStatus.textContent = cs.hits > 0
      ? `KAIJU READY \u2022 ${cs.hits} cached / ${cs.misses} downloaded`
      : 'KAIJU READY';
    if (!_hudWarm.size && !_FIRST) await new Promise(r => setTimeout(r, cs.hits > 0 ? 600 : 400)); // (PLAY AGAIN has nothing to announce)
    loadingStatus.textContent = 'WARMING UP SHADERS';
    world.prints?.ready(glb, rivalKey ? _rivalCache?.glb : null); // (their soles drawn for the footprints: 40 ms at the first step otherwise)
    await _prewarmShaders(glb.root, (ready, total) => {
      const pct = total ? Math.round((ready / total) * 100) : 100;
      loadingBar.style.width = pct + '%';
      loadingPct.textContent = pct + '%';
      loadingStatus.textContent = `WARMING UP SHADERS \u2022 ${ready}/${total}`;
    }, rivalKey ? _rivalCache.glb.root : null);
    // Havoc's SMASH swings (meleeAnims.js), baked here so the first blow of a run does not hitch
    if (_mode.id !== 'wrestling') { try { await prebakeMeleeClips(glb); await prebakeActs(glb); } catch (e) { warnOnce('prewarm|melee', '[prewarm] melee clip bake failed (bakes on the first swing instead):', e && e.message); } }
    // The match's procedural clips, both kaiju (once per model: see prebakeAnims)
    if (_mode.id === 'wrestling') {
      loadingStatus.textContent = 'REHEARSING THE MATCH';
      try { await prebakeAnims(glb); if (rivalKey) await prebakeAnims(_rivalCache.glb); } catch (e) { warnOnce('prewarm|anims', '[prewarm] anim bake failed (bakes at the bell instead):', e && e.message); }
      // The booth: every line this match can speak, fetched now (the opening's decoded too), so
      // the commentary never fetches in play (audio.voPreload). Off with the booth's voice off.
      let vo = true;
      vo = !/[?&]vo=0\b/.test(location.search) && settings.get('commentary'); // (SETTINGS · commentary)
      const voKey = `${key}|${rivalKey}|${world.level}`;
      if (vo && rivalKey && _voKey !== voKey) {
        audio.voRelease();
        const { all, first } = matchVoiceIds(key, rivalKey, world.level, world.buildings.filter((b) => b.landmarkId).map((b) => b.landmarkId));
        loadingStatus.textContent = 'THE BOOTH TAKES ITS SEATS';
        freshPatience(20); // (a match can do without a line: no long wait for them)
        await audio.voPreload(all, first, (n, total) => {
          const pct = Math.round(n / total * 100);
          loadingBar.style.width = pct + '%'; loadingPct.textContent = pct + '%';
          loadingStatus.textContent = `THE BOOTH TAKES ITS SEATS • ${n}/${total} LINES`;
        });
        _voKey = voKey;
      }
    }
    if (!_FIRST) await _hudPrewarmEnd();

    k = { root: glb.root, head: glb.head, tail: glb.tail, mixer: glb.mixer, glb };
  } else {
    k = buildKaiju(state.monsterCfg);
  }
  k.root.position.set(world.spawn.x, 0, world.spawn.z); // Tokyo: the open plaza at the origin
  if (world.spawn.rot !== undefined) state.yaw = world.spawn.rot; // face the level's skyline
  k.root.rotation.set(0, 0, 0); // clear a previous run's death topple (cached GLB)
  _miniApply(k);
  // Yaw-invariant body bounds for the camera: a vertical cylinder of radius
  // camR (max horizontal half-extent, wings included) and height camH.
  {
    k.root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(k.root);
    const sz = bb.getSize(new THREE.Vector3());
    k._camR = Math.max(sz.x, sz.z) * 0.5;
    k._camH = sz.y;
  }
  // Phase 4: kaiju is the only object that casts shadows. Traverse its mesh
  // tree once and flip the flags so the shadow pass picks up every limb.
  k.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  markShadowCaster(k.root);
  restrictShadowCasters(scene); // the city is placed by now (GLB flush above)
  // Cache named limb refs so per-frame animation skips getObjectByName tree
  // walks. GLB rigs may not expose these names; nulls are fine, the call
  // sites already null-check.
  k.bones = {
    legL: k.root.getObjectByName('legL') || null,
    legR: k.root.getObjectByName('legR') || null,
    tail: k.tail || k.root.getObjectByName('tail') || null,
    armL: k.root.getObjectByName('armL') || null,
    armR: k.root.getObjectByName('armR') || null,
  };
  // Sun targets the kaiju so the tight 180u shadow camera frustum follows it.
  sun.target = k.root;
  scene.add(sun.target);
  scene.add(k.root);
  state.kaiju = k;
  if (gameMode !== 'vs' && !lone && _mode === MODES.waves) _fpBuild(k);
  if (gameMode === 'vs' && !localMatch && !onlineSession) await startDuel(key, loadingStatus);
  // _startingGame reset is handled by the outer try/finally in startGame().

  document.getElementById('menu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('powers').classList.remove('hidden');
  document.getElementById('minimap').classList.remove('hidden');
  if (touchUI) {
    // Reveal touch controls
    document.getElementById('joy-zone').classList.remove('hidden');
    document.getElementById('joystick').classList.remove('hidden');
    document.getElementById('attack-btn').classList.remove('hidden');
    document.getElementById('sprint-btn').classList.remove('hidden');
  }
  buildPowersBar();
  if (!whole) later(6, () => toast('PART OF THE CITY DID NOT ARRIVE \u00b7 THE NEXT START ASKS FOR IT AGAIN', 'bad'));

  // Spawn initial cars driving around the city. Desktop runs ~200 cars
  // and ~100 civilians for a properly populated Tokyo. Mobile gets a
  // smaller cap (60 cars, 50 civilians) so the per-frame AI loop stays
  // under budget on weaker GPUs.
  prepareMilitaryNavigation(world);
  state.cars = _onRange() ? [] : spawnCars(scene, _onFirst() ? FIRST_TRAFFIC : isMobile ? 84 : 560, 380, isMobile ? 48 : 40);
  // Spawn ambient pedestrians who panic + flee when the kaiju approaches
  state.civilians = _onRange() || _onFirst() ? [] : spawnCivilians(scene, Math.round((isMobile ? 36 : 175) * (world.pedShare ?? 1)), 350);

  // Kick off looping background music. Tries assets/music.{mp3,ogg,wav};
  // falls back to a procedural ambient drone if no asset is present.
  audio.startMusic();

  achievements.beginRun({ mode: (_onRange() || _onFirst() || localMatch || onlineSession || tutorialRun) ? null : gameMode === 'title' ? 'wrestling' : gameMode === 'havoc' ? 'havoc' : null,
    monster: key, level: world.level || selectedLevel });
  if (gameMode === 'lone') {
    const role = document.getElementById('lone-role').value;
    const viewModel = await loadLoneView(role);
    lone = new LoneSoldier({world, state, camera, role, viewModel,
      pause:()=>togglePause(),
      sound: () => audio.shoot(role==='infantry'?'rifle':role==='helicopter'?'heli':'tank'),
      impactSound: (kind,strength)=>audio.meleeImpact(kind,strength),
      handlingSound: phase=>audio.reloadPhase(phase), finish: won => {
        gameOver(won); lone.hud.style.display = 'none';
        document.getElementById('goTitle').textContent = won ? 'KAIJU NEUTRALIZED' : 'SOLDIER DOWN';
        document.getElementById('goSubtitle').textContent = won ? 'The city survives. You held the line.' : 'The Kaiju prevailed. Redeploy and try again.';
      }});
    document.getElementById('powers').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('minimap').classList.add('hidden');
  } else if (duel) {
    showWaveBanner('VS', `${state.monsterCfg.name} vs ${duel.config.name}`);
  } else _mode.start(); // waves: startWave(1); wrestling: the title match
  applyEnvironmentStrength(scene,scene.userData.envStrength);
  if(lone){
    loadingStatus.textContent=`DEPLOYING ${lone.unit.name.toUpperCase()}`;
    if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
    else renderer.compile(scene,camera);
  }
  if (!_FIRST) await _preloadUpgradeArt(); // (the upgrade screen's art, decoded before play)
  // Kaijupalooza!'s stage PAs (Chicago): their music fetched (desktop: decoded) before play
  if (world.level === 'chicago' && !world.winter && !_onRange() && !_onFirst()) { loadingStatus.textContent = 'SOUNDCHECK'; await audio.stagePreload(); }
  // (a car in the kaiju's hand is a mesh of its own, not one of the traffic's batches: its shader was built as it was picked up)
  let handCar = null;
  if (!_FIRST) try {
    handCar = spawnCars(scene, 1, 380, 40)[0];
    if (handCar && state.kaiju) { handCar.root.position.copy(state.kaiju.root.position).add(_tmpV1.set(3, 1, 3)); handCar.root.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  } catch (e) { warnOnce('prewarm|hand', '[prewarm] no car for the hand:', e && e.message); }
  // (and a hunk of the city's rubble, which it throws the same way)
  let handRock = null;
  if (!_FIRST) try { handRock = makeRubbleChunk(1, true); if (handRock && state.kaiju) { handRock.position.copy(state.kaiju.root.position).add(_tmpV1.set(-3, 1, 3)); handRock.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      // (thrown and fallen, its pieces are drawn as a batch: the shadow of a one-sided batch was a shader of its own too)
      let one = null; handRock.traverse((o) => { if (o.isMesh && !one && o.material.side === THREE.FrontSide) one = o; });
      if (one) { const im = new THREE.InstancedMesh(one.geometry, one.material, 1); im.setMatrixAt(0, new THREE.Matrix4().makeScale(0.2, 0.2, 0.2)); im.castShadow = true; handRock.add(im); }
      scene.add(handRock); } } catch (e) { warnOnce('prewarm|rock', '[prewarm] no rubble for the hand:', e && e.message); }
  await _settleGpu([duel && duel.glb && duel.glb.root, lone && camera, handCar && handCar.root, handRock]);
  if (handCar) { handCar.dead = true; handCar.root.removeFromParent(); }
  handRock?.removeFromParent();

  // (perf) the first frame's GPU work, behind the loading screen
  loadingScreen.classList.remove('visible');
  // Effects not linked behind the menu: phones queue them all now, desktop
  // links them one at a time after the first frames
  // (only a run that skipped the START prewarm: the procedural kaiju)
  if (_FIRST || _vfxWarmLevel === world.level) { /* linked and drawn behind the loading screen */ }
  else if (isMobile) _queueVfxLinks();
  else setTimeout(_linkVfxInSlices, 500);
  if (!touchUI) _requestPointerLock();
}
let _voKey = ''; // the match whose voice lines are loaded (audio.voPreload)
/** Hide the in-run HUD (game over, quit to menu). */
function _hideRunHUD() {
  if (_range.tip) { _range.tip.remove(); _range.tip = null; }
  document.getElementById('local-controls').hidden = true;
  document.getElementById('local-markers').hidden = true;
  document.exitPointerLock?.();
  // (where the last blow came from: its red arrow stayed on the screen through the highlights)
  for (const d of _dmgInd) { d.t = 0; d.el.style.opacity = '0'; }
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('powers').classList.add('hidden');
  document.getElementById('boss-bar').style.display = 'none';
  grappleControls.hidden = true;
  document.getElementById('vs-controls-hint').hidden = true;
  const oo = document.getElementById('wave-objective');
  if (oo) oo.style.display = 'none';
  const ce = document.getElementById('combo');
  if (ce) ce.style.opacity = '0';
  _hudComboOn = false;
  for (const id of ['joy-zone', 'joystick', 'attack-btn', 'sprint-btn', 'grab-btn', 'view-btn']) document.getElementById(id)?.classList.add('hidden');
  resetJoystick();
  touchInput.attackHeld = false;
}

// ------------------------- HUD -------------------------
// Cached HUD element refs. getElementById() inside the HUD update path
// (10 Hz, plus the per-frame fast pass) cost real time on weak devices,
// so resolve once and reuse. pw/cd are repopulated each time the powers
// bar is rebuilt (per monster pick).
const hudRefs = {
  damageFlash: null,
  lowHp: null,
  hud: null,
  vitals: null,
  hpInner: null,
  ragInner: null,
  hpNum: null,
  ragNum: null,
  score: null,
  waveText: null,
  bldText: null,
  combo: null,
  comboMult: null,
  comboBar: null,
  bossHp: null,
  hudToasts: null,
  pw: {},
  cd: {},
};
function _initStaticHUDRefs() {
  hudRefs.damageFlash = document.getElementById('damage-flash');
  hudRefs.lowHp = document.getElementById('lowhp-warning');
  hudRefs.hud = document.getElementById('hud');
  hudRefs.vitals = document.getElementById('vitals');
  const hp = document.getElementById('hpBar'); if (hp) hudRefs.hpInner = hp.firstElementChild;
  const rag = document.getElementById('ragBar'); if (rag) hudRefs.ragInner = rag.firstElementChild;
  hudRefs.hpNum = document.getElementById('hpNum');
  hudRefs.ragNum = document.getElementById('ragNum');
  hudRefs.score = document.getElementById('score');
  hudRefs.waveText = document.getElementById('waveText');
  hudRefs.bldText = document.getElementById('bldText');
  hudRefs.combo = document.getElementById('combo');
  hudRefs.comboMult = document.getElementById('combo-mult');
  hudRefs.comboBar = document.getElementById('combo-bar');
  hudRefs.bossHp = document.getElementById('boss-hp');
  hudRefs.hudToasts = document.getElementById('hud-toasts');
}
_initStaticHUDRefs();

// The powers bar's key / button caps, from the player's bindings
/** A power was asked for (a fresh press: a key held down does not nag): when it cannot answer,
 *  its tile says why - what it costs, or that it is still cooling - with a dull knock. It used
 *  to do nothing at all, and a new player took the key for broken. */
function _powerAsked(id, tap = false) {
  if (_climb.on && (id === 'stomp' || id === 'charge')) return; // (up there they are leaps, and cost nothing)
  if (!tap) {
    const [a, b] = controls.kb(id);
    if (!((a !== null && _keyHit[a]) || (b !== null && _keyHit[b]) || padInput.pressed[id])) return;
  }
  const w = hudRefs.pw?.[id], cfg = state.monsterCfg;
  if (!w || !cfg || state.gameOver || state.paused || lone || onlineSession || _mode !== MODES.waves || !challengePowerAllowed(id)) return;
  const cost = _powerCost(id), asleep = _powerAsleep(id), cooling = !asleep && state.cooldowns[id] > 0;
  if (!asleep && !cooling && state.rage >= cost) return;
  w.dataset.why = asleep ? i18n.t('WAKES IN WAVE {count}', { count: POWER_WAVES[id] }) : cooling ? i18n.t('COOLING') : i18n.t('NEED {count} RAGE', { count: cost });
  w.classList.remove('denied'); void w.offsetWidth; w.classList.add('denied');
  clearTimeout(w._deny); w._deny = setTimeout(() => w.classList.remove('denied'), 900);
  if (!cooling && !asleep) { const r = document.getElementById('ragBar'); if (r) { r.classList.remove('short'); void r.offsetWidth; r.classList.add('short'); } }
  audio.ui('deny');
}
/** A run that is held back so that its city lasts: powers that wake wave by wave, less rage for rubble, walls that stand more.
 *  (Not a mini kaiju's: it does a sixth of the damage as it is.) */
const _paced = () => !!state.run && MINI.k === 1;
/** A Havoc run starts with the fists, the stomp and the beam: the others wake wave by wave (havocRun.js POWER_WAVES). */
function _powerAsleep(id) { return _paced() && !state.run.awake && !powerAwake(id, state.wave); }
function _powerKey(id) { const [a, b] = controls.kb(id); const l = keyLabel(a ?? b); return l === 'SPACE' ? 'SPC' : l || '—'; }
function _powerPad(id) { const i = controls.padFirst(id); return i >= 0 ? (PAD_KEY[i] ?? String(i)) : ''; }
function _refreshPowerKeys() {
  for (const id of ['beam', 'roar', 'charge', 'stomp', 'ult']) {
    const el = document.getElementById('pw-' + id); if (!el) continue;
    const kk = el.querySelector('.kk'), pk = el.querySelector('.pk');
    if (kk) kk.textContent = _powerKey(id);
    if (pk) { pk.dataset.padBtn = _powerPad(id); pk.textContent = pk.dataset.padBtn ? padName(pk.dataset.padBtn) : '—'; }
  }
}
controls.onChange(_refreshPowerKeys);
// Names that must always show whole (a power's on its button, a stage's on its card): the type is
// shrunk until the text fits its box, so a long name, a longer translation or a wide fallback font
// is never cut off. `together`: the group shares the smallest size. Runs when the text, the
// language, the fonts or the window change, never per frame.
function _fitText(sel, minPx, together, boxSel) { // boxSel: the ancestor that must not overflow (default: the element itself)
  const els = [...document.querySelectorAll(sel)].filter((el) => el.clientWidth > 0);
  for (const el of els) el.style.fontSize = '';
  for (let pass = 0; pass < 4; pass++) { // (letter-spacing and neighbours do not shrink with the type, so one step can fall short)
    let worst = 1;
    const ks = els.map((el) => { const box = boxSel ? el.closest(boxSel) : el, k = box.clientWidth / Math.max(1, box.scrollWidth); worst = Math.min(worst, k); return k; });
    if (worst >= 1) return;
    els.forEach((el, i) => {
      const k = together ? worst : ks[i];
      if (k < 1) el.style.fontSize = Math.max(minPx, Math.floor(parseFloat(getComputedStyle(el).fontSize) * k * 9.7) / 10) + 'px';
    });
  }
}
// The fighter screen's side panel fades out at its foot while there is more of it below
const _fsSide = document.querySelector('#menu .fs-side');
function _sideMore() { _fsSide.classList.toggle('more', _fsSide.scrollHeight - _fsSide.clientHeight - _fsSide.scrollTop > 12); }
_fsSide.addEventListener('scroll', _sideMore, { passive: true });
let _fitTextQueued = false;
function _fitTextSoon() {
  if (_fitTextQueued) return;
  _fitTextQueued = true;
  requestAnimationFrame(() => {
    _fitTextQueued = false;
    _fitText('#levelCards .level-card b', 9, true);
    _fitText('#powers .power .name', 7.5, false);
    _fitText('#menu .mn-head b', 16, false, '.mn-head'); // the step's title gives way before the mode chip runs off the screen
    _sideMore();
  });
}
for (const head of document.querySelectorAll('#menu .mn-head')) new MutationObserver(_fitTextSoon).observe(head, { childList: true, subtree: true, characterData: true });
window.addEventListener('resize', _fitTextSoon);
document.fonts?.addEventListener?.('loadingdone', _fitTextSoon);
i18n.subscribe(() => setTimeout(_fitTextSoon, 0)); // (after the page's text has been swapped)
new MutationObserver(_fitTextSoon).observe(document.getElementById('levelCards'), { childList: true, subtree: true, characterData: true });
new MutationObserver(_fitTextSoon).observe(document.getElementById('powers'), { childList: true }); // (the bar rebuilt; not its cooldown ticks)
new MutationObserver(_fitTextSoon).observe(document.getElementById('menu'), { attributes: true, attributeFilter: ['data-step', 'data-mode', 'class'] });
/** The word under a power's button on a phone: the last of its name in English; in another language what kind of power it is (half a name cannot be translated). */
function _powerShort(id, name) {
  return id === 'ult' ? 'ULT' : i18n.getLanguage() === 'en' ? name.trim().split(/\s+/).pop() : id.toUpperCase();
}
i18n.subscribe(() => { for (const id of ['beam', 'roar', 'charge']) { const w = hudRefs.pw[id], m = state.monsterCfg?.[id]; if (w && m) w.querySelector('.lbl').textContent = _powerShort(id, m.name); } });
function buildPowersBar() {
  const cfg = state.monsterCfg;
  const bar = document.getElementById('powers');
  bar.innerHTML = '';
  hudRefs.pw = {};
  hudRefs.cd = {};
  _pwState = {};
  delete _hudKey.ultR;
  const items = [
    { id: 'beam', name: cfg.beam.name, cost: cfg.beam.cost },
    { id: 'roar', name: cfg.roar.name, cost: cfg.roar.cost },
    { id: 'charge', name: cfg.charge.name, cost: cfg.charge.cost },
    { id: 'stomp', name: 'STOMP', cost: 15 },
    { id: 'ult', name: cfg.ultimateName || 'ULTIMATE', cost: 100 },
  ];
  for (const it of items) {
    it.key = _powerKey(it.id); it.pad = _powerPad(it.id);
    it.short = _powerShort(it.id, it.name);
    const w = document.createElement('div');
    w.className = 'power-wrap ' + it.id;
    w.innerHTML = `${it.id === 'ult' ? '<div class="u-ring"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/></svg></div>' : ''}
      <div class="power" id="pw-${it.id}" role="button" aria-label="${it.name}${touchUI ? '' : ' (' + it.key + ')'}">
        <svg viewBox="0 0 32 32" aria-hidden="true">${POWER_ICONS[it.id]}</svg>
        <span class="name">${it.name}</span>
        <span class="key"><span class="kk">${it.key}</span><span class="pk" data-pad-btn="${it.pad}">${it.pad ? padName(it.pad) : '—'}</span></span>
        <svg class="cooldown" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/></svg>
      </div>
      <span class="cd-num" id="cd-${it.id}"></span>${POWER_WAVES[it.id] > 1 ? `
      <span class="asleep">WAVE ${POWER_WAVES[it.id]}</span>` : ''}
      <span class="lbl">${it.short}</span>`;
    bar.appendChild(w);
    const pwEl = w.querySelector('.power');
    if (!challengePowerAllowed(it.id)) {
      w.classList.add('challenge-blocked'); pwEl.setAttribute('aria-disabled', 'true');
      pwEl.title = 'Unavailable in this Power Trial';
    }
    hudRefs.pw[it.id] = w;
    hudRefs.cd[it.id] = w.querySelector('.cd-num');
    const fire = (e) => {
      e.preventDefault();
      _setKey('Power_' + it.id, true); // also a raw button for a mode's own bindings (ctx.input)
      if (_pctl.external || !_pctl.powers || (it.id === 'ult' && !_pctl.ult)) return; // the body is spoken for
      _powerAsked(it.id, true);
      if (it.id === 'beam') fireBeam();
      else if (it.id === 'roar') fireRoar();
      else if (it.id === 'charge') fireCharge();
      else if (it.id === 'stomp') fireStomp();
      else if (it.id === 'ult') fireUltimate();
    };
    pwEl.addEventListener('touchstart', fire, { passive: false });
    pwEl.addEventListener('mousedown', fire);
    const fireEnd = () => _setKey('Power_' + it.id, false);
    for (const t of ['touchend', 'touchcancel', 'mouseup', 'mouseleave']) pwEl.addEventListener(t, fireEnd);
  }
}

// Pie of fraction f (0..1) clockwise from 12 o'clock, radius 71 so it
// reaches the corners of the 100x100 box (the cooldown sweep, the ult ring)
function _piePath(f) {
  if (f <= 0) return '';
  if (f >= 0.999) return 'M50 -21A71 71 0 1 1 49.99 -21Z';
  const a = f * Math.PI * 2;
  return `M50 50L50 -21A71 71 0 ${f > 0.5 ? 1 : 0} 1 ${(50 + 71 * Math.sin(a)).toFixed(2)} ${(50 - 71 * Math.cos(a)).toFixed(2)}Z`;
}
function _sweep(wrap, f) { const p = wrap && wrap.querySelector('.cooldown path'); if (p) p.setAttribute('d', _piePath(f)); }
function _ring(wrap, f) { const p = wrap && wrap.querySelector('.u-ring path'); if (p) p.setAttribute('d', _piePath(f)); }

// HUD DOM writes are heavy enough that smashing them at 60Hz causes frame
// hitches in dense fights. Throttle the slow stuff to ~10Hz and write a
// node only when its value changed; bars move with transform (no layout).
// Only the damage flash / low-HP overlay (cheap single-element styles)
// refresh every frame for visual smoothness.
let _hudLast = 0;
let _hudLastScore = -1;
let _hudKey = {};      // last written value per HUD field
let _pwState = {};     // per power: { s: 'ready'|'low'|'cd', max, txt, q }
let _hudComboOn = false;
let _hudLowHp = false;
function _hudSet(k, v, write) {
  if (_hudKey[k] === v) return;
  _hudKey[k] = v;
  write(v);
}
/** What power id costs. (An online guest fights by the rules both title-match bodies share, fighter.js POWERS: its
 *  bar showed the solo prices, and powers it could use as out of reach.) */
function _powerCost(id) {
  if (onlineSession?.seat === 1) return POWERS[id].cost;
  return id === 'stomp' ? 15 : id === 'ult' ? 100 : state.monsterCfg[id].cost;
}
function updateHUDFast() {
  if (hudRefs.damageFlash) hudRefs.damageFlash.style.opacity = String(state.damageFlash * (settings.get('reduceFlash') ? 0.3 : 0.85));
  if (hudRefs.lowHp) {
    const low = state.hp / state.maxHp < 0.3 && !state.gameOver;
    if (low !== _hudLowHp) {
      _hudLowHp = low;
      hudRefs.lowHp.classList.toggle('active', low);
      if (hudRefs.vitals) hudRefs.vitals.classList.toggle('low', low);
    }
  }
}
function updateHUD() {
  updateHUDFast();
  const now = performance.now();
  if (now - _hudLast < 100) return; // 10 Hz
  _hudLast = now;
  const hpF = Math.max(0, state.hp / state.maxHp);
  _hudSet('hp', Math.round(hpF * 200), (v) => { if (hudRefs.hpInner) hudRefs.hpInner.style.transform = `scaleX(${v / 200})`; });
  _hudSet('hpN', Math.max(0, Math.ceil(state.hp)), (v) => { if (hudRefs.hpNum) hudRefs.hpNum.textContent = v; });
  _hudSet('rag', Math.round(state.rage / state.maxRage * 200), (v) => { if (hudRefs.ragInner) hudRefs.ragInner.style.transform = `scaleX(${v / 200})`; });
  _hudSet('ragN', Math.floor(state.rage), (v) => { if (hudRefs.ragNum) hudRefs.ragNum.textContent = v; });
  if (hudRefs.score && state.score !== _hudLastScore) {
    hudRefs.score.textContent = state.score.toLocaleString();
    _hudLastScore = state.score;
  }
  _hudSet('wave', state.run && !state.run.endless ? `${state.wave}/${FINAL_WAVE}` : state.wave, (v) => { if (hudRefs.waveText) hudRefs.waveText.textContent = v; });
  _hudSet('bld', state.buildingsDestroyed, (v) => { if (hudRefs.bldText) hudRefs.bldText.textContent = v; });

  const cfg = state.monsterCfg;
  if (!cfg) return;
  // Power states: cooling (dark sweep + seconds), short of rage (dashed,
  // dimmed), ready (gold ring). Class flips only on a state change.
  const updateP = (id, cost) => {
    const w = hudRefs.pw[id];
    const cd = hudRefs.cd[id];
    if (!w) return;
    const ps = _pwState[id] || (_pwState[id] = { s: '', max: 0, txt: '', q: -1 });
    const t = state.cooldowns[id];
    const s = _powerAsleep(id) ? 'asleep' : t > 0 ? 'cd' : state.rage < cost ? 'low' : 'ready';
    if (s !== ps.s) {
      if (s === 'asleep' || ps.s === 'asleep') {
        w.classList.toggle('woken', s !== 'asleep');
        const p = w.querySelector('.power'); if (s === 'asleep') p.setAttribute('aria-disabled', 'true'); else p.removeAttribute('aria-disabled');
      }
      if (ps.s) w.classList.remove('is-' + ps.s);
      w.classList.add('is-' + s);
      if (s === 'cd') ps.max = t;
      ps.s = s;
    }
    if (s === 'cd') {
      if (t > ps.max) ps.max = t;
      const txt = t.toFixed(1);
      if (txt !== ps.txt) { ps.txt = txt; cd.textContent = txt; }
      const q = Math.ceil(t / ps.max * 40) / 40;
      if (q !== ps.q) { ps.q = q; _sweep(w, q); }
    }
  };
  updateP('beam', _powerCost('beam'));
  updateP('roar', _powerCost('roar'));
  updateP('charge', _powerCost('charge'));
  updateP('stomp', 15);
  updateP('ult', 100);
  // Ultimate charge ring fills with rage
  _hudSet('ultR', _powerAsleep('ult') ? 0 : Math.round(Math.min(1, state.rage / 100) * 40), (v) => _ring(hudRefs.pw.ult, v / 40));

  // Combo HUD (stats column)
  if (hudRefs.combo) {
    const on = state.combo > 0;
    if (on !== _hudComboOn) { _hudComboOn = on; hudRefs.combo.style.opacity = on ? '1' : '0'; }
    if (on) {
      _hudSet('cm', comboMult().toFixed(1), (v) => { if (hudRefs.comboMult) hudRefs.comboMult.textContent = 'x' + v; });
      _hudSet('cb', Math.round(Math.max(0, state.comboTimer / state.comboMaxTimer) * 50), (v) => { if (hudRefs.comboBar) hudRefs.comboBar.style.transform = `scaleX(${v / 50})`; });
    }
  }

  // Boss bar
  if (state.boss && !state.boss.dead && hudRefs.bossHp) {
    _hudSet('boss', Math.round(Math.max(0, state.boss.hp / state.boss.maxHp) * 200), (v) => { hudRefs.bossHp.style.transform = `scaleX(${v / 200})`; });
  }
}

// ------------------------- Messages / waves -------------------------
// The middle of the screen holds one title at a time. A wave's banner and an ultimate's name take it at once and
// put away what stands there; a landmark's fall waits its turn; a run of buildings is only called when it is free.
const _centre = { until: 0, hide: null, small: false };
function _centreTake(seconds, hide, small = false) {
  const h = _centre.hide;
  _centre.hide = null;
  if (h && performance.now() < _centre.until) h();
  _centre.until = performance.now() + seconds * 1000;
  _centre.hide = hide; _centre.small = small;
}
const _centreBusy = () => !_centre.small && performance.now() < _centre.until; // (a run of buildings' call holds nobody up)
/** The width a centred title may take: clear of the map, the cards under it and the feed. */
function _titleRoom() {
  const w = window.innerWidth;
  if (document.body.classList.contains('touch')) return w - 2 * 158; // (a phone's arc of buttons comes in from the right: a long name went on under them)
  return w > 950 ? Math.min(w * 0.86, w - 2 * 372) : w * 0.86;
}
/** Shrinks a one-line title that is wider than its room. set(px) applies the size (null: the style's own). */
function _fitTitle(node, set) {
  set(null);
  const wide = node.offsetWidth, room = _titleRoom();
  if (wide > room) set(parseFloat(getComputedStyle(node).fontSize) * room / wide);
}
let messageTimeout = null;
function showMessage(text, duration = 1.8) {
  const el = document.getElementById('message');
  if (!text) { el.classList.remove('show'); el.textContent = ''; return; }
  _centreTake(duration > 0 ? duration + 0.2 : 60, () => { clearTimeout(messageTimeout); el.classList.add('cut'); el.classList.remove('show'); });
  el.classList.remove('cut');
  el.textContent = i18n.t(text); // (translated before it is measured: the page's own translator comes after, and Spanish ran off the sides)
  _fitTitle(el, (px) => { el.style.fontSize = px ? px.toFixed(1) + 'px' : ''; });
  el.classList.add('show');
  if (messageTimeout) clearTimeout(messageTimeout);
  if (duration > 0) {
    messageTimeout = setTimeout(() => el.classList.remove('show'), duration * 1000);
  }
}

// In a run toasts stack under the objective chip (HUD centre column, so
// they can't overlap it or the boss bar); on the menus they use #toasts.
function toast(text, kind = '') {
  const inRun = hudRefs.hudToasts && hudRefs.hud && !hudRefs.hud.classList.contains('hidden');
  const wrap = inRun ? hudRefs.hudToasts : document.getElementById('toasts');
  if (!wrap) return;
  for (const c of wrap.children) if (c._said === text) return; // (it is up already: two strikes at once were two pills)
  const el = document.createElement('div');
  el._said = text;
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
// Smaller left-rail toast for high-frequency / low-priority events
// (combo milestones, destruction tier feedback, jet kills, gamepad
// connect/disconnect). Same kind suffix ('good' / 'bad') applies.
// Reserve toast() for big game events that genuinely warrant a center
// banner.
// The same news again (another landmark for the list, another gas main) goes into the line that is already up,
// counted; the feed never holds more than MINI_MAX lines, the oldest giving way.
// kind 'hint': how to fight what has just turned up. It wraps instead of being cut, stays long enough to be read
// and is not pushed out by the score lines under it.
const MINI_MAX = 5, MINI_MS = 2200, HINT_MS = 6000, _feed = [];
function _miniDrop(m) {
  const i = _feed.indexOf(m);
  if (i >= 0) _feed.splice(i, 1);
  clearTimeout(m.timer);
  m.el.classList.add('out');
  setTimeout(() => m.el.remove(), 320);
}
function toastMini(text, kind = '', group = '') {
  const wrap = document.getElementById('mini-toasts');
  if (!wrap) return;
  const key = group || String(text).replace(/[\d.,+×]+/g, '#');
  let m = _feed.find((x) => x.key === key && x.el.isConnected);
  if (m) {
    m.n++;
    // (a line that counts by itself, "12 / 577", shows its newest count; any other says how many times)
    m.el.textContent = group || / \/ /.test(text) ? text : `${text} ×${m.n}`;
    clearTimeout(m.timer);
  } else {
    while (_feed.length >= (touchUI ? 3 : MINI_MAX)) { const at = Math.max(0, _feed.findIndex((x) => !x.hint)), old = _feed.splice(at, 1)[0]; clearTimeout(old.timer); old.el.remove(); } // (at once: a dozen fading out together were a list again. A phone's GRAB button is under the third line)
    const el = document.createElement('div');
    el.className = 'mini-toast' + (kind ? ' ' + kind : '');
    el.textContent = /\bhint\b/.test(kind) ? text.replace(/ · /g, '\u00a0· ') : text; // (a hint of two lines breaks after the dot, not before it)
    wrap.appendChild(el);
    _feed.push(m = { key, el, n: 1, timer: 0, hint: /\bhint\b/.test(kind) });
  }
  m.timer = setTimeout(() => _miniDrop(m), m.hint ? HINT_MS : MINI_MS);
}
// Havoc callouts: the title match's callout (index.html .wr-call, src/wrestling/hud.js) for wave mode.
// tier 'move' | 'news' | 'landmark'; pre: the small line above ("DOWN GOES"); sub: the small line below.
const HV_CALL_DUR = { move: 1.25, news: 1.7, landmark: 1.9 };
let _hvCalls = null;
function havocCallout(text, sub = '', tier = 'move', pre = '') {
  if (!_hvCalls) { const w = document.getElementById('hv-calls'); _hvCalls = w && w.children ? Array.from(w.children) : []; }
  if (!_hvCalls.length || !text) return;
  const now = performance.now();
  // a landmark owns the screen while it is up
  if (tier !== 'landmark' && (_centreBusy() || _hvCalls.some((c) => c._tier === 'landmark' && c._until > now + 250))) return;
  const node = _hvCalls[tier === 'landmark' ? 1 : 0] || _hvCalls[0];
  const ms = (HV_CALL_DUR[tier] || HV_CALL_DUR.move) * 1000;
  node._tier = tier; node._until = now + ms;
  node.className = 'wr-call' + (tier === 'landmark' ? ' t-landmark' : '');
  node.children[0].textContent = i18n.t(pre); node.children[1].textContent = i18n.t(text); node.children[2].textContent = i18n.t(sub);
  if (node._anim) node._anim.cancel();
  if (tier === 'landmark') { const m = _hvCalls[0]; if (m !== node && m._anim) { m._anim.cancel(); m._until = 0; } }
  // (a long name - TAKESHIBA PASSENGER SHIP TERMINAL! - ran off both sides, and under the map)
  _fitTitle(node.children[1], (px) => { if (px) node.style.setProperty('--fs', px.toFixed(1) + 'px'); else node.style.removeProperty('--fs'); });
  _centreTake(ms / 1000, () => { node._anim?.cancel(); node._until = 0; }, tier === 'move');
  if (!node.animate) return;
  node._anim = node.animate(_reducedMotion() ? [{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }] : [
    { opacity: 0, transform: 'scale(1.8)' },
    { opacity: 1, transform: 'scale(0.95)', offset: 110 / ms },
    { opacity: 1, transform: 'scale(1.03)', offset: 190 / ms },
    { opacity: 1, transform: 'scale(1)', offset: 260 / ms },
    { opacity: 1, transform: 'scale(1.02)', offset: 1 - 220 / ms },
    { opacity: 0, transform: 'translateY(-10px) scale(1.02)' },
  ], { duration: ms, easing: 'linear', fill: 'none' });
}
// News that must not be missed (a new unit, a bounty, an evolution) holds the middle of the screen while it is up, and
// waits for it: NEW THREAT fell due while the wave's own banner still stood there, and was dropped in every wave.
const _hvNews = { queue: [], timer: 0 };
function havocNews(text, sub = '', pre = '', still = null) {
  _hvNews.queue.push({ text, sub, pre, still, by: performance.now() + 9000 });
  if (!_hvNews.timer) _newsNext();
}
function _newsNext() {
  const N = _hvNews, now = performance.now();
  N.timer = 0;
  if (state.gameOver || !state.kaiju) { N.queue.length = 0; return; }
  if (state.paused) { for (const q of N.queue) q.by += 300; N.timer = setTimeout(_newsNext, 300); return; }
  while (N.queue.length && (N.queue[0].by < now || (N.queue[0].still && !N.queue[0].still()))) N.queue.shift(); // (no longer news)
  if (!N.queue.length) return;
  if (!_centreBusy()) { const q = N.queue.shift(); havocCallout(q.text, q.sub, 'news', q.pre); if (!N.queue.length) return; }
  N.timer = setTimeout(_newsNext, Math.max(100, _centre.until - now + 120));
}
/** Every title and call down, and none left waiting: a hand of cards comes up, or the run is over. */
function _callsDown() {
  clearTimeout(_hvLandmarks.timer); _hvLandmarks.timer = 0; _hvLandmarks.busyUntil = 0; _hvLandmarks.queue.length = 0;
  clearTimeout(_hvNews.timer); _hvNews.timer = 0; _hvNews.queue.length = 0;
  for (const c of _hvCalls || []) { c._anim?.cancel(); c._until = 0; }
  const h = _centre.hide; _centre.hide = null;
  if (h && performance.now() < _centre.until) h();
  _centre.until = 0;
}
const _reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
// What the kaiju brings down in wave mode: a landmark by name, a tower, and a run of buildings one after another
const HV_RUN = { gap: 1.7, steps: [3, 5, 8, 12, 18, 25, 40], words: ['', '', 'RAMPAGE', 'DEMOLITION', 'CITY BLOCK GONE', 'UNSTOPPABLE', 'TOTAL HAVOC'] };
const _hvRun = { n: 0, t: -99 };
// Landmark callouts take turns: one is shown in full, then a pause, then the next. Several
// falling within a second or two (a beam down a street of named buildings) wait in line, and
// when more than one is waiting they are announced together as a count, not one after another.
const HV_LANDMARK_GAP = 2.4; // seconds between one landmark callout ending and the next starting
const _hvLandmarks = { queue: [], busyUntil: 0, timer: 0 };
function landmarkCallout(name, h = 0, prize = '') { // prize: this one was the bounty, and what it paid (it goes first, and does not wait out the pause)
  const L = _hvLandmarks;
  L.queue.push([name, h, prize]);
  if (prize) { clearTimeout(L.timer); L.timer = 0; L.busyUntil = 0; }
  if (L.timer) return;
  const next = () => {
    L.timer = 0;
    if (!L.queue.length) return;
    // (a wave's banner or an ultimate's name is up: after it)
    if (_centreBusy()) { L.timer = setTimeout(next, _centre.until - performance.now() + 250); return; }
    const won = L.queue.findIndex((q) => q[2]);
    if (won >= 0) L.queue = [L.queue[won]]; // (what else came down with it is in the count at the top)
    const paid = won >= 0 ? L.queue[0][2] : '';
    const names = [...new Set(L.queue.splice(0).sort((a, b) => b[1] - a[1]).map((q) => q[0]))];   // (the tallest are named)
    if (paid) havocCallout(names[0].toUpperCase() + '!', paid, 'landmark', 'BOUNTY CLAIMED');
    else if (names.length === 1) havocCallout(names[0].toUpperCase() + '!', 'LANDMARK DESTROYED', 'landmark', 'DOWN GOES');
    // (an ultimate in Seattle brought down 44 named places at once: a few are landmarks, dozens are buildings)
    else havocCallout(names.length > 4 ? `${names.length} BUILDINGS!` : `${names.length} LANDMARKS!`, names.slice(0, 2).join(' · ').toUpperCase() + (names.length > 2 ? ` +${names.length - 2}` : ''), 'landmark', 'DOWN GO');
    L.busyUntil = performance.now() + ((HV_CALL_DUR.landmark || HV_CALL_DUR.move) + HV_LANDMARK_GAP) * 1000;
    L.timer = setTimeout(next, L.busyUntil - performance.now());
  };
  const wait = L.busyUntil - performance.now();
  if (wait > 0) L.timer = setTimeout(next, wait); else next();
}
/** A landmark to shout about, to hunt and to count: one of the city's own (its layout names them), or a tower with a name of
 *  its own. (San Francisco and Seattle know nearly every building by name: DOWN GOES DAN'S BELLTOWN GROCERY! So does Chicago,
 *  whose map buildings are marked fromMap: 559 landmarks, HERO COFFEE BAR and CHICAGO HOUSING AUTH among them.) */
const KNOWN_LOW = /^(Chicago City Hall|(Monadnock|Auditorium|Marquette|Fine Arts) Building|Symphony Center|Old Chicago Post Office|Sullivan Center|Macy's)$/;
function isLandmark(b) {
  if (!b || !b.landmarkId || /^block_/.test(b.landmarkId) || !b.landmarkName) return false; // (no name: a landmark's rear wing, a playground's climbing wall)
  if (!b.fromMap && !/heroes\//.test(b.glbUrl || '')) return true;
  if (b.fromMap && KNOWN_LOW.test(b.landmarkName || '')) return true;
  const h = b._h0 || b.h || 0;
  return h >= 45 || (h >= 24 && !/^\d/.test(b.landmarkName || ''));
}
function havocBuildingCall(b, bounty = false) { // bounty: _bountyClaimed calls it out
  if (_onRange()) return;
  // (an unnamed block that has its own model is a tower, not a landmark to announce)
  const name = /^block_/.test(b.landmarkId || '') ? '' : landmarkName(b);
  const t = world.time || 0;
  _hvRun.n = t - _hvRun.t <= HV_RUN.gap && t >= _hvRun.t ? _hvRun.n + 1 : 1;
  _hvRun.t = t;
  if (isQuietPlace(b)) return; // (a memorial falls without a banner, not even TOWER DOWN)
  const by = Math.max(6, (b._h0 || b.h || 0) * 0.5), bsize = ((b._h0 || b.h || 0) + Math.max(b.w, b.d)) / 110;
  // (the cities know hundreds of places by name: one of the skyline's own, or a tall one, gets the middle of the
  //  screen; the rest go by in the feed)
  if (name && !isLandmark(b)) { if (!bounty) _nameFeed(name); kcam.moment('building', b.x, by, b.z, bsize); return; }
  if (name) { if (!bounty) landmarkCallout(name, b._h0 || b.h || 0); kcam.moment('landmark', b.x, by, b.z, Math.max(0.8, bsize), name.toUpperCase() + '!'); return; }
  const i = HV_RUN.steps.indexOf(_hvRun.n);
  if (bounty) { /* its own call */ } else if (i >= 0) havocCallout(`${_hvRun.n} BUILDINGS!`, HV_RUN.words[i]);
  else if (_hvRun.n === 1 && b.h >= 40 && !b.fest) havocCallout('TOWER DOWN!');
  // (Kaiju Cam: a tall one is its own moment, every fall counts towards a busy clip)
  if ((b._h0 || b.h || 0) >= 40 && !b.fest) kcam.moment('tower', b.x, by, b.z, bsize);
  else kcam.moment('building', b.x, by, b.z, bsize);
  if (i >= 2) kcam.moment('rampage', b.x, by, b.z, Math.min(2, _hvRun.n / 12), `${_hvRun.n} BUILDINGS!`);
}
// A named place that is not one of the skyline's: one line of the feed, the newest name (and how many more)
let _nameFeedN = 0, _nameFeedAt = -9;
function _nameFeed(name) {
  const t = performance.now() / 1000;
  _nameFeedN = t - _nameFeedAt < 2 ? _nameFeedN + 1 : 1; _nameFeedAt = t;
  toastMini('DOWN · ' + name.toUpperCase() + (_nameFeedN > 1 ? ` +${_nameFeedN - 1}` : ''), '', 'place');
}
let _bannerTimer = 0;
function showWaveBanner(text, sub) {
  const el = document.getElementById('wave-banner');
  _centreTake(2.7, () => { clearTimeout(_bannerTimer); el.classList.add('cut'); el.classList.remove('show'); });
  el.classList.remove('cut');
  el.innerHTML = i18n.t(text) + (sub ? `<small>${i18n.t(sub)}</small>` : '');
  _fitTitle(el, (px) => { el.style.fontSize = px ? px.toFixed(1) + 'px' : ''; });
  el.classList.add('show');
  clearTimeout(_bannerTimer);
  _bannerTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// reinforce: a second drop into the wave already running (no new objective, banner or boss).
function startWave(n, reinforce = false) {
  state.wave = n;
  state.inWave = true;
  const run = state.run, stage = threatStage(n);
  const spawn0 = world.enemies.length;
  if (run && !reinforce) { run.waveT = 0; run.waveHurt = 0; run.stragT = -1; run.reinforced = n > 0 && n % 4 === 0; /* (a boss is the wave: its fall is not answered with half of it again) */ run.retreated = false; if (!run.bounty) run.bountyTried = false; }
  if (!reinforce) {

  // Wave objective: pick a random kind so each wave gives the player a
  // different stretch goal. Each kind has its own goal scaling tuned to
  // be tough-but-achievable if the kaiju plays aggressively.
  const OBJ_KINDS = [
    { kind: 'buildings', label: 'SMASH',   noun: 'BUILDINGS', goal: 4 + Math.min(8, Math.floor(n * 1.2)) },
    { kind: 'civilians', label: 'STOMP',   noun: 'CIVILIANS', goal: 8 + Math.min(20, n * 3) },
    { kind: 'tanks',     label: 'DESTROY', noun: 'TANKS',     goal: Math.max(2, Math.min(8, 2 + Math.floor(n * 0.8))) },
    { kind: 'cars',      label: 'CRUSH',   noun: 'CARS',      goal: 3 + Math.min(6, Math.floor(n * 0.7)) },
  ];
  // (only what is still there to be had, three times over: SMASH 12 BUILDINGS stood at 0 / 12 through a wave in a city already flat)
  const there = { buildings: 0, civilians: 0, cars: 0, tanks: wavePlan(n, { count: _hv().count }).totals.tank || 0 };
  { const kp = state.kaiju.root.position;
    for (const b of world.buildings) if (!b.destroyed && !b.isBridge && !b.isFence && !b.indestructible && (b.x - kp.x) ** 2 + (b.z - kp.z) ** 2 < 300 * 300) there.buildings++;
    for (const c of state.civilians) if (!c.dead) there.civilians++;
    for (const c of state.cars) if (!c.dead) there.cars++; }
  const enough = (o) => there[o.kind] / (o.kind === 'tanks' ? Math.min(2, o.goal) : 3 * o.goal);
  const fair = OBJ_KINDS.filter((o) => enough(o) >= 1);
  const oc = fair.length ? fair[Math.floor(Math.random() * fair.length)] : OBJ_KINDS.reduce((a, o) => (enough(o) > enough(a) ? o : a));
  state.waveObjective.kind = oc.kind;
  state.waveObjective.label = oc.label;
  state.waveObjective.noun  = oc.noun;
  state.waveObjective.goal  = oc.goal;
  state.waveObjective.current = 0;
  state.waveObjective.complete = false;
  const objEl = document.getElementById('wave-objective');
  if (objEl) {
    clearTimeout(_objHideTimer);
    objEl.classList.remove('complete', 'fade');
    objEl.style.display = 'flex';
  }
  updateWaveObjectiveText();
  }

  const isBossWave = n > 0 && n % 4 === 0;
  // What this wave sends, from where and in what formation: the scripted escalation (waveDirector.js).
  // Every two or three waves bring a unit or a way of fighting the run has not shown yet.
  const plan = wavePlan(n, { count: _hv().count, reinforce });
  const theme = isBossWave ? null : plan;
  const waveName = run && !run.endless ? (n === FINAL_WAVE ? 'FINAL WAVE' : `WAVE ${n} / ${FINAL_WAVE}`) : `WAVE ${n}`;
  if (reinforce) {
    toast('⚠\uFE0E REINFORCEMENTS INBOUND ⚠\uFE0E', 'bad');
    audio.waveStart();
  } else if (isBossWave) {
    showWaveBanner(waveName, run && n === FINAL_WAVE ? 'THE DREADNOUGHT · BREAK IT AND THE CITY IS YOURS' : 'BOSS APPROACHING');
    if (run && n === FINAL_WAVE) later(5, () => { toastMini('ITS TURRET CANNOT TURN ALL THE WAY ROUND · GET BEHIND IT', 'good hint'); });
    if (!run) toast('⚠\uFE0E BOSS WAVE ⚠\uFE0E', 'bad'); // (the banner says it: under a boss bar, two chips and a reward's line this one lay behind FINAL WAVE)
    if (run && stageStarts(n)) later(2.6, () => toast(`${stage.tag} · ${stage.name}${n - _hv().late === 4 ? ' · ELITES DEPLOYED · THEY WILL REINFORCE' : ''}`, 'bad'));
    else if (run && n - _hv().late === 4) later(2.6, () => toast('ELITES DEPLOYED · THEY WILL REINFORCE', 'bad'));
    audio.bossSpawn();
  } else {
    showWaveBanner(waveName, run ? `${stage.tag} · ${theme.name}` : theme.name);
    if (run && stageStarts(n)) toast(`${stage.tag} · ${stage.name}${n - _hv().late === 4 ? ' · ELITES DEPLOYED · THEY WILL REINFORCE' : ''}`, 'bad');
    else if (run && n - _hv().late === 4) toast('ELITES DEPLOYED · THEY WILL REINFORCE', 'bad');
    audio.waveStart();
    // Something the run has not shown yet: named as the banner clears, and how to fight it a moment later
    if (plan.intro) later(2.5, () => { if (state.wave === n) havocNews(plan.intro, '', 'NEW THREAT', () => state.wave === n && state.inWave); });
    if (plan.hint) later(4.6, () => { if (state.wave === n) toastMini(plan.hint, 'bad hint'); });
  }

  // (after the pill of a new stage of the army, which comes at 2.6 s, stays as long, and hangs where this would be written)
  if (_paced() && !reinforce && !run.awake) for (const id of powersWaking(n)) later(stageStarts(n) ? 5.4 : 2.2, () => {
    if (state.wave !== n || state.gameOver) return;
    const cfg = state.monsterCfg, name = id === 'ult' ? cfg.ultimateName || 'ULTIMATE' : cfg[id].name;
    havocNews(name.toUpperCase(), touchUI ? '' : padInput.connected && document.body.dataset.input === 'pad' ? padName(_powerPad(id)) : _powerKey(id), 'NEW POWER', () => state.wave === n);
    audio.tone(520, 0.12); audio.tone(780, 0.18);
  });

  const enemies = world.enemies;
  const kpos = state.kaiju.root.position;
  // Keep all spawns inside the city. The naive ring-spawn around the
  // kaiju used to fling artillery 320u "outward" from a kaiju already
  // near the edge, dropping enemies in the void beyond CITY_RADIUS
  // where the player can see nothing and can't reach them.
  const cityRadius = world.cityRadius || 320;
  const spawnMargin = 25;
  const maxSpawnR = cityRadius - spawnMargin;
  // Levels with explicit bounds (Chicago) spawn inside the play rectangle and
  // off the water; ground units retry until both hold.
  const bd = world.bounds || null;
  const spawnOK = (x, z, air) => (bd
    ? x > bd.minX + spawnMargin && x < bd.maxX - spawnMargin && z > bd.minZ + spawnMargin && z < bd.maxZ - spawnMargin
      && (air || !world.isWater || !world.isWater(x, z))
    : x * x + z * z <= maxSpawnR * maxSpawnR);
  function spawnPos(radius, air) {
    let dry = null;
    for (let attempt = 0; attempt < (bd ? 40 : 12); attempt++) {
      const a = Math.random() * Math.PI * 2;
      const far = bd && attempt >= 8 ? 0.5 + Math.random() * 0.75 : 1, x = kpos.x + Math.cos(a) * radius * far, z = kpos.z + Math.sin(a) * radius * far;
      if (!spawnOK(x, z, air)) continue;
      if (air || openAt(x, z)) return [x, z];
      if (!dry) dry = [x, z]; // (dry, but in a building: only if nothing better turns up)
    }
    if (dry) return dry;
    if (bd) {
      // Kaiju out on the lake or hugging an edge: drop it at a random land
      // spawn point of the level instead
      const p = world.landPoint ? world.landPoint() : [world.center.x, world.center.z];
      return p;
    }
    // Every angle landed outside (kaiju is hugging the edge). Drop the
    // enemy on a ring of radius `radius` biased back toward the city
    // center so it stays inside and the player can still close on it.
    const toCenter = Math.atan2(-kpos.z, -kpos.x);
    const jitter = (Math.random() - 0.5) * Math.PI * 0.6;
    const a = toCenter + jitter;
    const r = Math.min(radius, Math.max(40, maxSpawnR - Math.hypot(kpos.x, kpos.z) * 0.3));
    let x = kpos.x + Math.cos(a) * r;
    let z = kpos.z + Math.sin(a) * r;
    const d = Math.hypot(x, z);
    if (d > maxSpawnR) { const k = maxSpawnR / d; x *= k; z *= k; }
    return [x, z];
  }

  // The side this wave's main force arrives from (a reinforcement keeps its wave's axis: the plan turns it about),
  // and where a formation may stand: inside the city, on land, and clear of buildings
  const openAt = (x, z) => {
    for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (_shellHitsBuilding(_tmpV1.set(x + ox, 1, z + oz))) return false;
    return true;
  };
  const place = { kx: kpos.x, kz: kpos.z, ok: spawnOK, free: openAt,
    axis: reinforce && Number.isFinite(state._waveAxis) ? state._waveAxis : pickAxis(kpos.x, kpos.z, (x, z) => spawnOK(x, z, false)) };
  state._waveAxis = place.axis;

  // Boss replaces big mech spawn on boss waves
  if (isBossWave && !reinforce) {
    // (it arrives at the head of its escort)
    const bossAt = placeGroup({ kind: 'mech', n: 1, form: 'line', bearing: 0, range: 186 }, place)[0];
    const [bx, bz] = bossAt.placed ? [bossAt.x, bossAt.z] : spawnPos(170);
    // Havoc runs: the wave-8 boss is the Mk II mech (tougher, and it shells you from range);
    // the finale (and every other boss of an endless run after it) is the Dreadnought
    const fortress = run && n >= FINAL_WAVE && n % 8 === 4;
    const boss = fortress ? new Dreadnought(bx, bz) : new BossMech(bx, bz);
    if (run && !fortress && n >= 8) { boss.mk2 = true; boss.setGlow(BOSS_GLOW_COLOR.mk2); boss.maxHp = Math.round(boss.maxHp * 1.3); boss.hp = boss.maxHp; }
    bossName.textContent = fortress ? '⚠\uFE0E DREADNOUGHT · LAND FORTRESS ⚠\uFE0E' : boss.mk2 ? '⚠\uFE0E MEGA-MECH ZX · MK II ⚠\uFE0E' : militaryBossName;
    markShadowCaster(boss.root);
    scene.add(boss.root);
    enemies.push(boss);
    state.boss = boss;
    document.getElementById('boss-bar').style.display = 'block';
  }

  // The drop: each group of the plan in its formation, on its bearing from the wave's axis (waveDirector.js).
  // A formation is slid onto open ground (a column finds the street); a unit with nowhere to stand in it is dropped as before.
  const diff = _hv(), late = diff.late;
  const KIND = { tank: Tank, mech: Mech, arty: Artillery, heli: Helicopter, jet: Jet, ...VARIANT_CLASSES };
  const put = (e) => { scene.add(e.root); enemies.push(e); return e; };
  for (const grp of plan.groups) {
    const air = AIR_KINDS.includes(grp.kind);
    let lead = null;
    for (const s of placeGroup(grp, place)) {
      const [x, z] = s.placed ? [s.x, s.z] : spawnPos(grp.range * (0.8 + Math.random() * 0.4), air);
      if (grp.kind === 'soldier') {
        if (GLB_CONTENT && !hasSoldiers()) break; // (their model did not arrive: nobody, not people of boxes. The wave is what was sent)
        // (a place in the line is a squad of five; an ambush squad brings a rocket man)
        for (let i = 0; i < 5; i++) {
          // (each on dry, open ground: a squad by the shore had men standing in the river)
          let sx = x, sz = z;
          for (let a = 0; a < 8; a++) { const tx = x + (Math.random() - 0.5) * 5, tz = z + (Math.random() - 0.5) * 5; if (spawnOK(tx, tz, false) && openAt(tx, tz)) { sx = tx; sz = tz; break; } }
          const sol = put(new Soldier(sx + i * 0.02, sz));
          if (grp.rpg && i === 0) { sol.rpg = true; sol.root.scale.multiplyScalar(1.12); }
        }
        continue;
      }
      const e = put(new KIND[grp.kind](x, z));
      if (grp.kind === 'mech') markShadowCaster(e.root);
      e.root.rotation.y = Math.atan2(kpos.x - x, kpos.z - z); // (they arrive facing the kaiju)
      if (air) { const roof = roofAt(world, x, z, 6); if (roof + 6 > e.root.position.y) e.root.position.y = roof + 6; } // (over the towers, not in one)
      if (e.passDir) e.passDir.set(kpos.x - x, 0, kpos.z - z).normalize();
      if (!lead) lead = e;
      else if (grp.form === 'wing' || grp.form === 'pair') {
        // Wingmen: a slot off the leader's tail, its circle and its gun run (enemies.js Helicopter / Jet)
        e._lead = lead; e._slotX = s.slot.x; e._slotZ = s.slot.z; e._slotI = s.index; e._side = lead._side;
        e.altitude = lead.altitude + s.index * 1.2; e.root.position.y = Math.max(e.altitude, roofAt(world, x, z, 6) + 6);
      } else if (grp.form === 'swarm') { e._side = lead._side; e._armT = lead._armT + s.index * 0.75; } // (one circle, and they peel off into their dives one by one)
    }
  }
  // (a tank objective never asks for more tanks than the wave brings)
  if (!reinforce && state.waveObjective.kind === 'tanks') {
    let tanks = 0;
    for (let i = spawn0; i < enemies.length; i++) if (enemies[i].type === 'tank') tanks++;
    if (tanks < state.waveObjective.goal) { state.waveObjective.goal = Math.max(1, tanks); updateWaveObjectiveText(); }
  }
  // Armour thickens as the run goes on: +7% health a wave on everything in this drop (up to double),
  // and the bosses carry a quarter more on top
  const tough = Math.min(2, 1 + 0.07 * (n - 1)) * diff.hp;
  for (let i = spawn0; i < enemies.length; i++) {
    const e = enemies[i], k = e === state.boss ? tough * 1.25 : tough;
    if (k !== 1 && e.maxHp) { e.maxHp = Math.max(1, Math.round(e.maxHp * k)); e.hp = e.maxHp; }
  }
  // Elites (Havoc runs, wave 4 on): a few of the wave's tanks, helicopters and mechs
  if (run) {
    let left = 6;
    for (const type of ['tank', 'heli', 'mech']) {
      const fresh = enemies.filter((e, i) => i >= spawn0 && e.type === type && !e.variant);
      for (const e of fresh.slice(0, Math.min(left, eliteCount(n - late, fresh.length)))) { _makeElite(e); left--; }
    }
    // Specialists: from wave 5 each infantry squad (the first six of a drop) has a rocket man, and from wave 6 every other jet carries a bomb
    let sq = 0, jt = 0;
    for (let i = spawn0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.type === 'soldier' && n - late >= 5 && sq++ % 5 === 0 && sq <= 30 && !e.rpg) { e.rpg = true; e.root.scale.multiplyScalar(1.12); }
      if (e.type === 'jet' && n - late >= 6 && jt++ % 2 === 0) e.bomber = true;
    }
    if (!reinforce && (n - late === 5 || n - late === 6)) later(5.2, () => { toastMini(n - late === 5 ? 'ROCKET TEAMS IN THE INFANTRY' : 'STRIKE JETS · WATCH THE GROUND RINGS', 'bad hint'); });
    // A command tank (wave 3 on, two from wave 9): units near it reload faster until it is destroyed
    if (!reinforce && n - late >= 3) {
      const tanks = enemies.filter((e, i) => i >= spawn0 && e.type === 'tank' && !e.elite && !e.variant);
      for (const e of tanks.slice(0, n - late >= 9 ? 2 : 1)) _makeCommander(e);
      if (n - late === 3 && tanks.length) later(3.5, () => { toastMini('COMMAND TANK ON THE FIELD · GOLD MARKER · KILL IT FIRST', 'bad hint'); });
    }
    run.spawned = reinforce ? run.spawned : enemies.length;
  }
  // Phones: of this wave's spawns only the marked big enemies cast
  for (const e of enemies) restrictShadowCasters(e.root);
}

// ---- Slow-motion on big moments ----
// prio: a request below the priority of the slow-mo still running is dropped;
// equal or higher replaces it (the classic callers are all 0: last one wins).
function slowMo(scale, durSec, prio = 0) {
  const now = performance.now();
  if (_onRange() && prio < 9) return; // (nothing slows the test range but its own key)
  if (now < state.slowMoUntil && prio < _slowPrio) return;
  _slowPrio = prio;
  state.slowMoScale = scale;
  state.slowMoUntil = now + durSec * 1000;
}

// ---- Combo + scoring helpers ----
// (_dmgSrc is set while damage dealt by someone other than the player is
// being applied, e.g. the rival kaiju: none of that scores for the player)
function comboMult() { return Math.min(5, 1 + state.combo * 0.1); }
function bumpCombo() {
  if (_dmgSrc) return;
  state.combo += 1;
  achievements.havoc('combo', state.combo);
  state.comboTimer = state.comboMaxTimer;
  if (state.combo === 10) toastMini('COMBO x2!', 'good');
  if (state.combo === 25) toastMini('UNSTOPPABLE!', 'good');
  if (state.combo === 50) toastMini('CITY WRECKER!', 'good');
}
// Multikill detection: each registered kill within MULTIKILL_WINDOW of the
// last one increments the streak. Crossing 2/3/4/5/6+ triggers escalating
// callouts plus a tiny freeze-frame so the player feels each tier.
const MULTIKILL_WINDOW = 1.4;
const MULTIKILL_TIERS = [
  null, null,
  { label: 'DOUBLE KILL',   color: 'good', score: 200,  slow: 0.55, slowDur: 0.18 },
  { label: 'TRIPLE KILL',   color: 'good', score: 500,  slow: 0.45, slowDur: 0.22 },
  { label: 'MEGA KILL',     color: 'good', score: 1000, slow: 0.35, slowDur: 0.28 },
  { label: 'ULTRA KILL',    color: 'good', score: 2000, slow: 0.30, slowDur: 0.32 },
  { label: 'KAIJU CARNAGE', color: 'good', score: 4000, slow: 0.25, slowDur: 0.40 },
];
function registerKill() {
  if (_dmgSrc) return;
  const now = world.time;
  if (now - (state._lastKillT || 0) <= MULTIKILL_WINDOW) {
    state._multikill = (state._multikill || 1) + 1;
  } else {
    state._multikill = 1;
  }
  state._lastKillT = now;
  achievements.havoc('multikill', state._multikill);
  // (each step of a streak pays once. The last one paid 4,000 again for every kill past the sixth, a
  // squad of soldiers included: one ultimate was worth more than the rest of the run)
  const tier = MULTIKILL_TIERS[state._multikill];
  if (tier) {
    if (state.kaiju && state._multikill >= 3) { const p = state.kaiju.root.position; kcam.moment('multikill', p.x, 12, p.z, Math.min(2, state._multikill / 4), tier.label); }
    toastMini(`${tier.label} +${tier.score}`, tier.color);
    state.score += tier.score;
    if (tier.slow && typeof slowMo === 'function') slowMo(tier.slow, tier.slowDur);
  }
}
function addScore(base) {
  if (_dmgSrc) return;
  state.score += Math.floor(base * comboMult());
}
/** for: 'wreck' (the default: what is broken or trodden on), 'army' (a unit), 'orb' (picked up). A Havoc run pays each its own way. */
function addRage(amount, from = 'wreck') {
  if (_dmgSrc) return;
  // (a Havoc run pays out a fifth less: the ultimate is earned, not waited for. And what the ultimate itself brings down in the
  // seconds after it pays for no other: the bar stood at 100 again before its dust had settled)
  if (_paced()) { if (from === 'army') amount *= ARMY_RAGE; else if (from === 'wreck') amount = state.run.wreck.take(amount, world.time); }
  if (state.run && state.cooldowns.ult > (_paced() ? ULT_REST.run - 12 : 11)) amount *= 0.12;
  state.rage = Math.min(state.maxRage, state.rage + amount * (state.run ? 0.8 * state.run.diff.rage : 1) * (state.upgrades?.rageGainMult || 1));
  if (state.rage >= state.maxRage && !state._announcedUlt && !_powerAsleep('ult')) {
    state._announcedUlt = true;
    toastMini(touchUI ? 'ULTIMATE READY' : `ULTIMATE READY · ${padInput.connected && document.body.dataset.input === 'pad' ? padName(_powerPad('ult')) : _powerKey('ult')}`, 'good');
  }
  if (state.rage < state.maxRage) state._announcedUlt = false;
}

// ---- Drop helper: spawn a pickup at world pos ----
// A burst (an ultimate, a finisher, a body through a block) rolled a drop per
// building: ~130 pickups in one frame, 4-6 draws each for 14 s (two thirds of
// the frame's draw calls). At most MAX_PICKUPS lie around and two drop per
// frame. A heart the player needs (under half health) still drops: one more
// that frame, and over the cap it takes the place of the oldest non-heart.
const MAX_PICKUPS = isMobile ? 10 : 24;
let _dropT = -1, _dropN = 0;
function maybeDropPickup(pos, source = 'building') {
  if (_mode.id === 'wrestling' || _onRange() || _onFirst()) return; // (owner: no power-ups in the title match, whatever falls)
  const t = rollDrop(source, _paced());
  if (!t) return;
  const heart = t === 'hp' && state.hp < state.maxHp * 0.5;
  if (_dropT !== world.time) { _dropT = world.time; _dropN = 0; }
  if (_dropN >= (heart ? 3 : 2)) return;
  let live = 0;
  for (const q of state.pickups) if (!q.dead) live++;
  if (live >= MAX_PICKUPS) {
    const old = heart && state.pickups.find((q) => !q.dead && q.type !== 'hp');
    if (!old) return;
    old.destroy(); // spliced by updateWorld's pickup loop
  }
  _dropN++;
  const p = new Pickup(t, pos.x, 2.5, pos.z);
  scene.add(p.root);
  state.pickups.push(p);
}

world.onTankKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'tank');
  if (!_dmgSrc) state.tanksKilled++;
  audio.vehicleDestroyed('tank');
  addScore(250); addRage(8, 'army'); bumpCombo(); registerKill();
  progressObjective('tanks');
};
world.onHeliKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'heli');
  if (!_dmgSrc) state.helisKilled++;
  audio.vehicleDestroyed('heli');
  addScore(350); addRage(10, 'army'); bumpCombo(); registerKill();
};
world.onMechKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'mech');
  if (!_dmgSrc) state.mechsKilled++;
  addScore(700); addRage(18, 'army'); bumpCombo(); registerKill();
};
world.onJetKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'jet');
  if (!_dmgSrc) state.jetsKilled++;
  audio.vehicleDestroyed('jet');
  addScore(450); addRage(12, 'army'); bumpCombo(); registerKill();
  toastMini('JET DOWN!', 'good');
};
world.onArtilleryKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'artillery');
  if (!_dmgSrc) state.artilleryKilled++;
  addScore(400); addRage(10, 'army'); bumpCombo(); registerKill();
};
world.onSoldierKilled = () => {
  if (!_dmgSrc) achievements.havoc('kill', 'soldier');
  if (!_dmgSrc) state.soldiersKilled++;
  addScore(50); addRage(2, 'army'); registerKill();
};
world.onBossKilled = () => {
  challengeMode?.kill('boss', _dmgSrc || 'player');
  if (!_dmgSrc) achievements.havoc('kill', 'boss');
  state.bossesKilled++;
  addScore(5000); addRage(40, 'army');
  toast('BOSS DESTROYED · +5000', 'good');
  if (state.boss?.root) { const p = state.boss.root.position; kcam.moment('boss', p.x, p.y + 10, p.z, 1.5); }
  document.getElementById('boss-bar').style.display = 'none';
  state.boss = null;
  slowMo(0.25, 0.7);
  world.shake(2.0, 1.0);
  // Flex after boss kill
  if (state.kaiju && state.kaiju.glb) {
    // (Mechra shrugged, and those without a flex cast a spell)
    const anim = { tridon: 'cheer', gorrak: 'none' }[state.monsterCfg.variant] || 'flex';
    if (!kaijuOneShot([anim], 0.2, 1, { commit: 0.5 })) _cheer(0.2, { commit: 0.5 });
  }
};
world.onBossSlam = () => {
  // Damage to player if too close
  hurtKaiju(22);
  world.shake(1.0, 0.5);
};
// ---- the escalation units (enemyVariants.js) ----
const VARIANT_BOUNTY = { juggernaut: ['JUGGERNAUT', 400], carrier: ['MISSILE CARRIER', 400], shock: ['SHOCK TRUCK', 300] };
world.onVariantKilled = (e) => {
  const b = VARIANT_BOUNTY[e.variant];
  if (!b || _dmgSrc) return;
  addScore(b[1]); addRage(8, 'army');
  toastMini(`${b[0]} DOWN · +${b[1]}`, 'good');
};
world.onDroneKilled = () => {
  audio.vehicleDestroyed('heli');
  if (!_dmgSrc) achievements.havoc('kill', 'drone');
  if (!_dmgSrc) state.dronesKilled = (state.dronesKilled || 0) + 1;
  addScore(80); addRage(3, 'army'); bumpCombo(); registerKill();
};
// A drone that reaches the kaiju goes off on its hide
world.onDroneStrike = (e) => {
  const dealt = hurtKaiju(9);
  world.shake(0.35, 0.25);
  state.damageFlash = Math.min(1, state.damageFlash + dealt / 60);
  addDamageIndicator(e.root.position.x, e.root.position.z);
  audio.shellHit();
};
// A shock truck's arc: no damage, but the kaiju is slowed while it lasts (_shockSlow, read by the movement code)
world.onShockStrike = (e, seconds) => {
  if (!state.kaiju || state.gameOver) return;
  const fresh = !(state.shockT > 0);
  state.shockT = Math.max(state.shockT || 0, seconds);
  const kp = state.kaiju.root.position;
  world.spawnShockwave(kp.clone().setY(0.4), 0x58d8ff, 26);
  world.shake(0.3, 0.3);
  addDamageIndicator(e.root.position.x, e.root.position.z);
  if (fresh) toastMini('SHOCKED · SLOWED', 'bad');
};
/** The kaiju's speed while a shock truck's arc is on it (1 otherwise). Arcs crawl over it until it wears off. */
const SHOCK_SLOW = 0.5;
function _shockSlow() { return state.shockT > 0 ? SHOCK_SLOW : 1; }
function _shockTick(dt) {
  if (!(state.shockT > 0)) return;
  state.shockT -= dt;
  if (!state.kaiju || (state._shockFx = (state._shockFx || 0) - dt) > 0) return;
  state._shockFx = 0.14;
  const kp = state.kaiju.root.position;
  _tmpV1.set(kp.x + (Math.random() - 0.5) * 12, kp.y + 3 + Math.random() * 20, kp.z + (Math.random() - 0.5) * 12);
  world.spawnHitPulse(_tmpV1, 0x9fe8ff); world.spawnSparks(_tmpV1.clone(), 3);
}
world.onBoatSunk = (x, z) => boatSunk(world, x, z);
world.onCarDestroyed = () => {
  audio.carCrush();
  if (_dmgSrc) return; // not the player's doing
  state.carsCrushed++;
  achievements.havoc('cars');
  addScore(80); addRage(2);
  progressObjective('cars');
};
world.onCivilianStomped = () => {
  audio.scream();
  if (_dmgSrc) return; // not the player's doing
  state.civiliansStomped++;
  addScore(35); addRage(1);
  progressObjective('civilians');
};
world.onPickup = (type, pos) => {
  achievements.havoc('pickups');
  audio.pickup(type);
  if (pos) world.spawnSparks(pos.clone().setY(2.5), 12);
  if (type === 'hp') {
    state.hp = Math.min(state.maxHp, state.hp + 25);
  } else if (type === 'rage') {
    addRage(_paced() ? ORB_RAGE : 30, 'orb');
  } else if (type === 'score') {
    addScore(500);
  }
};
// One objective channel: the chip at the top of the HUD. Completion turns
// it green with a check and the bonus for a few seconds, then it fades and
// collapses until the next wave (no second centre toast).
let _objHideTimer = 0;
function updateWaveObjectiveText(bonus) {
  const text = document.getElementById('wave-objective-text');
  const count = document.getElementById('wave-objective-count');
  const bar = document.getElementById('wave-objective-bar');
  if (!text) return;
  const o = state.waveObjective;
  if (o.complete) {
    text.textContent = 'OBJECTIVE COMPLETE';
    if (count) count.textContent = bonus ? `+${bonus.toLocaleString()}` : `${o.goal} / ${o.goal}`;
    if (bar) bar.style.transform = 'scaleX(1)';
  } else {
    const lbl = o.label || 'SMASH';
    const noun = o.noun || 'BUILDINGS';
    text.textContent = `${lbl} ${o.goal} ${noun}`;
    if (count) count.textContent = `${o.current} / ${o.goal}`;
    if (bar) bar.style.transform = `scaleX(${o.goal ? Math.min(1, o.current / o.goal) : 0})`;
  }
}
function progressObjective(kind) {
  const obj = state.waveObjective;
  if (!obj || obj.complete || obj.kind !== kind || _dmgSrc) return;
  obj.current++;
  let shown = 0;
  if (obj.current >= obj.goal) {
    obj.complete = true;
    achievements.havoc('objectives');
    const bonus = 1500 + state.wave * 250;
    addScore(bonus);
    shown = Math.floor(bonus * comboMult());
    const el = document.getElementById('wave-objective');
    if (el) {
      el.classList.add('complete');
      clearTimeout(_objHideTimer);
      _objHideTimer = setTimeout(() => {
        el.classList.add('fade');
        _objHideTimer = setTimeout(() => { if (state.waveObjective.complete) el.style.display = 'none'; }, 600);
      }, 3200);
    }
  }
  updateWaveObjectiveText(shown);
}

/** Winter: what lay on its roof comes off as it goes: a white cloud over the edge of it, and lumps down its walls. (Outside the
 *  walls: made inside them, nobody saw it.) */
const _ROOF_SNOW = new THREE.Color(0xbcd4ff).multiplyScalar(1.9); // (the dust sheet is tan: turned to snow, as Rimehorn's)
function _roofSnow(b) {
  const h = Math.max(1, b.h), wide = Math.max(b.w, b.d), n = Math.min(4, 1 + Math.round(wide / 6)), size = 1.8 + Math.min(4.2, wide * 0.24), turn = Math.floor(Math.random() * 4), at = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const side = (turn + i) % 4, along = (Math.random() - 0.5) * 0.9, out = 0.5 + 0.08;
    at.set(b.x + b.w * (side === 0 ? out : side === 2 ? -out : along), Math.max(0.4, h - size * 0.55), b.z + b.d * (side === 1 ? out : side === 3 ? -out : along));
    world.spawnTrackDust(at, size * (0.8 + Math.random() * 0.5), _ROOF_SNOW);
    emitGrit(scene, at, isMobile ? 6 : 16, { spread: wide * 0.22, speed: [0.5, 3.5], up: [-0.5, 2], size: [0.14, 0.5], color: 0xdfe8f4, life: 3 });
  }
}
world.onBuildingDestroyed = (b) => {
  const past = world.fallAs?.past === true; // (an online guest's: it was down before he came)
  if (world.winter && !b.isFence && !past) _roofSnow(b);
  b.__kcFell = kcam.clock;
  b._fellBy = _dmgSrc || 'player'; // (whoever felled it is credited with what its fall lands on: _fallCrush)
  challengeMode?.building(b, _dmgSrc || 'player');
  _miniErase(b); // its minimap dot goes
  if (_mode.onBuildingDestroyed) _mode.onBuildingDestroyed(b, _dmgSrc || 'player');
  // Brought down by someone else (the rival kaiju): no score, rage, combo, objective or pickup
  if (_dmgSrc) { if (!past) audio.collapse(); return; }
  const petty = !!(b.fest || b.isFence) || b.h < 1.1; // (a festival's tent, a fence, a kiosk: broken, but no building)
  if (!petty) state.buildingsDestroyed++;
  _firstStreet?.fell(b);
  achievements.havoc('building', b);
  const bounty = !!state.run?.bounty && !state.gameOver && (state.run.bounty.target === b || _checklistName(b) === state.run.bounty.name);
  if (_mode.id !== 'wrestling') havocBuildingCall(b, bounty); // (the title match calls its own: spots.js, match.js)
  audio.collapse();
  if (!petty) progressObjective('buildings');
  const base = Math.floor(b.maxHp * 1.5);
  addScore(base);
  addRage(petty ? 1 : state.run ? Math.min(6, 2 + b.maxHp / 45) : 6);
  bumpCombo();
  // Drop a pickup at the rubble
  maybeDropPickup(b.group.position.clone(), 'building');
  const run = state.run;
  if (run && !state.gameOver) {
    const name = _checklistName(b);
    if (name && !run.guest && havocMeta.markLandmark(run.city, name)) {
      run.newLandmarks++;
      const pr = havocMeta.progress(run.city);
      if (!isQuietPlace(b)) toastMini(`NEW LANDMARK · ${pr.done} / ${pr.total}`, 'good'); // (counted, not cheered)
    }
    if (bounty) _bountyClaimed();
    // Chain Reaction: the collapse is a bomb (its own blast does not chain on)
    // (queued: this runs inside the hit that felled the building. _havocRunUpdate sets it off)
    // Only what the player's own blow brought down goes off. (What a blast sets alight, tips over or crushes comes down
    // seconds later: each of those went off too, and one card levelled Chicago in twenty seconds, 3,600 buildings.)
    if (state.upgrades.chain && !_chainBlast && world.time - (b._ownBlow ?? -99) < 3 && run.blasts.length < 3) run.blasts.push(b.group.position.clone());
  }
};
let _chainBlast = false;
const OWN_BLOWS = new Set(['melee', 'stomp', 'charge', 'roar', 'ult', 'atomic']); // (damageInRadius kinds that are the player's own blow, not a consequence)
// A building's fall (city.js _startFall): a big one the player brought down holds the moment as
// it starts to go, and lands with a second boom. size 0..1: a shop .. a skyscraper.
let _bigFallAt = -10;
// How loud a building's fall is where the kaiju stands (city.js falls: audio.collapseLayer)
function _fallVol(b) { const kp = state.kaiju && state.kaiju.root.position; return kp ? THREE.MathUtils.clamp(1.15 - Math.hypot(b.x - kp.x, b.z - kp.z) / 320, 0.08, 1) : 0.5; }
world.onBuildingFalling = (b, size) => {
  if (size >= 0.15) { const v = _fallVol(b); audio.collapseLayer('crack', size, v); audio.collapseLayer('rumble', size, v); }
  if (_dmgSrc || state.gameOver || !(size >= 0.6 || b.landmarkId) || world.time - _bigFallAt < 2.5 && world.time >= _bigFallAt) return;
  _bigFallAt = world.time;
  slowMo(0.5, 0.4);
};
// A tower's crown broke off (city.js _crownSnap): the player's, a share of its score, a beat of slow
// motion for a big one. (Not online: which crowns snap would be each client's own.)
Object.defineProperty(world, 'noCrownSnap', { get: () => !!onlineSession, configurable: true });
world.onCrownSnap = (b, size) => {
  audio.collapse();
  if (_dmgSrc || state.gameOver) return;
  const base = Math.floor(b.maxHp * 0.6);
  addScore(base); addRage(4); bumpCombo();
  toastMini(`TOPPED · +${Math.floor(base * comboMult())}`, 'good');
  if (size >= 0.45 && world.time - _bigFallAt > 2.5) { _bigFallAt = world.time; slowMo(0.5, 0.35); }
};
// What a fall breaks under the street (city.js set pieces): a plant's or a gas main's blast hurts what is
// round it, to the credit of whoever felled the building; a water main just sprays
world.onSetPiece = (kind, b, x, z, r) => {
  if (state.gameOver || onlineSession || !state.kaiju) return;
  if (kind === 'water') {
    audio.waterSplash?.(1.2, 'collapse');
    if (isMobile || LEGACY_VFX) return;
    const e = vfx.spawn('waterJet', { world, pos: _footAt.set(x, groundY(x, z), z), args: [r] }); if (e) world.effects.push(e);
    if (!b) { world.ground?.pools?.add(x, z, r); toastMini('WATER MAIN', 'good'); }
    return;
  }
  kcam.moment('setpiece', x, 8, z, Math.min(2, (r || 20) / 25), kind === 'gas' ? 'GAS MAIN' : kind === 'plant' ? 'PLANT GOES UP' : 'KABOOM');
  const other = b && b._fellBy && b._fellBy !== 'player' ? b._fellBy : null;
  audio.explosion(kind === 'plant' ? 3 : 1.6);
  damageInRadius(new THREE.Vector3(x, 0, z), r, kind === 'plant' ? 160 : 60, false, false, 'aoe', other);
  if (!other) toastMini(kind === 'plant' ? 'PLANT GOES UP' : 'GAS MAIN', 'good');
};
// A building about to go creaks (city.js _setCritical), quieter the farther it is from the kaiju
world.onBuildingCritical = (b, size) => {
  const kp = state.kaiju && state.kaiju.root.position;
  const d = kp ? Math.hypot(b.x - kp.x, b.z - kp.z) : 100;
  audio.creak(size, THREE.MathUtils.clamp(1.1 - d / 260, 0, 1));
};
// A piece of a collapsing building has landed hard (city.js, the structure's pieces): its thud, a few a second at most
let _chunkThudT = -1;
world.onChunkLanded = (b, x, z, size) => {
  if (world.time - _chunkThudT < 0.22 && world.time >= _chunkThudT) return;
  _chunkThudT = world.time;
  if (size >= 0.05) audio.collapseLayer('land', Math.min(1, 0.25 + size), _fallVol(b) * 0.7);
};
// ...or in the water (a bridge's deck, a tower on the river): its splash
// A tower's glass has gone round a blow: its crash, a few a second at most
let _glassT = -1;
world.onGlassBreak = (b, size) => {
  if (world.time - _glassT < 0.18 && world.time >= _glassT) return;
  _glassT = world.time;
  audio.glassBreak(_fallVol(b) * (0.45 + 0.4 * size));
};
// A piece of a building in the air (knocked out of a wall, coming down with a tower, thrown) meets a unit: it is
// hit as hard as the piece is heavy and fast, to the credit of whoever felled the building. An aircraft swatted
// out of the sky this way is worth saying so.
let _swatAt = -10;
world.onChunkFly = (b, x, y, z, r, speed, mass) => {
  if (state.gameOver || onlineSession || !state.kaiju) return;
  const other = b._fellBy && b._fellBy !== 'player' ? b._fellBy : null, srcWas = _dmgSrc;
  _dmgSrc = other;
  try {
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      if (e.dead || e === duel || !e.root) continue;
      const p = e.root.position, reach = r + (e.type === 'heli' || e.type === 'jet' ? 3.5 : 2.2);
      const dx = p.x - x, dy = p.y - y, dz = p.z - z;
      if (dx * dx + dy * dy + dz * dz >= reach * reach || (e._chunkT !== undefined && world.time - e._chunkT < 0.6 && world.time >= e._chunkT)) continue;
      e._chunkT = world.time;
      const air = e.type === 'heli' || e.type === 'jet';
      e.damage(Math.min(600, 18 + mass * speed * 1.6) * (e.armored ? 0.6 : 1), world);
      world.spawnSparks?.(p.clone(), 8);
      if (e.dead && !other && world.time - _swatAt > 0.8) {
        _swatAt = world.time;
        if (air) { addScore(250); bumpCombo(); toastMini(`SWATTED · +${Math.floor(250 * comboMult())}`, 'good'); }
        else toastMini('FLATTENED BY DEBRIS', 'good');
      }
    }
  } finally { _dmgSrc = srcWas; }
};
// How a building came down (city.js, a building with a structure), where it was the player's doing:
//   undermined  it fell with a good share of its health left, because its foot was cut (share: 0..1)
//   timber      a great length of it went over and landed on its side
//   pancake     its top came down through its own floors
//   domino      a piece of it brought down another building (other: that building)
// Each is said, and is worth something: the reward for breaking a building well rather than grinding it down.
const _styleAt = { undermined: -10, timber: -10, pancake: -10, domino: -10 };
world.onStructStyle = (kind, b, v) => {
  if (state.gameOver || onlineSession || !state.kaiju || (b._fellBy && b._fellBy !== 'player') || _dmgSrc) return;
  if (!(kind in _styleAt) || (world.time - _styleAt[kind] < 1.2 && world.time >= _styleAt[kind])) return;
  _styleAt[kind] = world.time;
  const size = Math.min(1, ((b._h0 || b.h || 0) + Math.max(b.w, b.d)) / 110);
  let base = 0, label = '';
  if (kind === 'undermined') { base = Math.floor(b.maxHp * 0.6 * Math.max(0.3, Math.min(1, v || 0))); label = 'UNDERMINED'; }
  else if (kind === 'timber') { base = Math.floor(120 + 380 * size); label = 'TIMBER!'; }
  else if (kind === 'pancake') { base = Math.floor(80 + 220 * size); label = 'PANCAKED'; }
  else if (kind === 'domino') { base = Math.floor(150 + ((v && v.maxHp) || 0) * 0.4); label = 'DOMINO'; }
  if (!base) return;
  addScore(base); addRage(kind === 'timber' ? 4 : 2); bumpCombo();
  toastMini(`${label} · +${Math.floor(base * comboMult())}`, 'good');
  kcam.moment(kind === 'pancake' ? 'pancake' : kind, b.x, Math.max(6, (b._h0 || b.h || 0) * 0.5), b.z, size * 1.6);
};
world.onChunkSplash = (x, z, r) => { waterImpact(world, x, z, Math.max(0.6, Math.min(3, r * 0.45)), 'debris'); };
world.groundBlow = (kind, x, z, k) => groundBlow(world, kind, x, z, k); // (a shell, a bomb, a wreck out of the sky: its hole in the street)
world.onBuildingFell = (b, size) => { if (size >= 0.2) audio.collapseLayer('land', size, _fallVol(b)); _fallCrush(b, size); };
// A fallen building lands on what stood at its feet: the ground units, cars and people in its
// footprint and in the spill of its rubble are crushed, to the credit of whoever felled it.
// (A tower that went over also flattens what it fell across: onTowerCrush.) Not buildings: a
// pancaking block must not set off its whole street. Not the rival kaiju. Not online, where
// each client runs its own falls.
let _buriedAt = -10;
function _fallCrush(b, size) {
  if (state.gameOver || onlineSession || !state.kaiju || !b.group) return;
  const r = Math.hypot(b.w, b.d) * 0.5 + Math.min(10, 1.5 + b.h * 0.2);
  // (a 2 u house: 42, a soldier or a light vehicle; a 30 u block: 210; a tower: a tank)
  return _crushAt(b, b.group.position.x, b.group.position.z, r, 30 + b.h * 6);
}
// A block of a falling building landed (city.js _blockLands): what is under it is crushed too
world.onBlockLanded = (b, x, z, r, rest) => {
  if (state.gameOver || onlineSession || !state.kaiju) return;
  _crushAt(b, x, z, r, 25 + rest * 30);
};
function _crushAt(b, x, z, r, amount) {
  const r2 = r * r;
  const other = b._fellBy && b._fellBy !== 'player' ? b._fellBy : null;
  const srcWas = _dmgSrc;
  _dmgSrc = other;
  let killed = 0;
  try {
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      if (e.dead || e === duel || e.type === 'heli' || e.type === 'jet') continue;
      const dx = e.root.position.x - x, dz = e.root.position.z - z;
      if (dx * dx + dz * dz >= r2) continue;
      e.damage(amount * (e.armored ? 0.6 : 1), world);
      if (e.dead) killed++;
    }
    for (const c of state.cars || []) {
      if (c.dead || c._held) continue;
      const dx = c.root.position.x - x, dz = c.root.position.z - z;
      if (dx * dx + dz * dz < r2) c.explode(world);
    }
    for (const cv of state.civilians || []) {
      if (cv.dead) continue;
      const dx = cv.root.position.x - x, dz = cv.root.position.z - z;
      if (dx * dx + dz * dz < r2) cv.die(world);
    }
    if (world.crowdHit) {
      const n = world.crowdHit(x, z, r2);
      if (!other) for (let i = 0; i < Math.min(n, 3); i++) world.onCivilianStomped();
    }
  } finally { _dmgSrc = srcWas; }
  // (the player's, and not every frame of an ultimate's worth of them)
  if (killed >= 2 && !other && world.time - _buriedAt > 1.5) { _buriedAt = world.time; toastMini(`BURIED · ${killed} UNITS`, 'good'); }
  return killed;
}
// A tower that went over sideways has landed (city.js): it flattens what it fell on, to the
// player's credit. (Not online: which towers topple is each client's own dice.)
world.onTowerCrush = (b, pts, radius, amount) => {
  if (state.gameOver || onlineSession) return;
  const other = b._fellBy && b._fellBy !== 'player' ? b._fellBy : null; // (felled by a shell: not the player's kills)
  for (const p of pts) damageInRadius(p, radius, amount, false, false, 'aoe', other);
};

// Confirm contacts without amplifying continuous beam ticks or rival/environment damage.
const combatMarker = document.getElementById('combat-hit-confirm');
const reducedCombatMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let combatHitUntil = 0, combatKillUntil = 0, lastCombatImpact = -Infinity;
world.onMilitaryHit = (enemy, damage, killed) => {
  if (_dmgSrc) return;
  if (_fpOn) _fpMark(killed);
  const now = performance.now();
  if (killed && state.run) {
    if (state.upgrades.vampiric) state.hp = Math.min(state.maxHp, state.hp + state.upgrades.vampiric);
    if (enemy.elite) { addScore(500); maybeDropPickup(enemy.root.position.clone(), 'building'); toastMini(`${ELITE_NAMES[enemy.type] || 'ELITE'} DOWN · +500`, 'good'); }
  }
  if (achievements.mode === 'havoc') {
    combatHitUntil = Math.max(combatHitUntil, now + (killed ? 190 : 120));
    if (killed) combatKillUntil = now + 190;
    combatMarker.classList.toggle('kill', now < combatKillUntil);
    combatMarker.hidden = state.paused || state.gameOver;
  }
  if (now - (enemy._lastImpactAt ?? -Infinity) < 100 && !killed) return;
  enemy._lastImpactAt = now;
  _tmpV1.copy(enemy.root.position); _tmpV1.y += enemy.type === 'boss' ? 9 : enemy.type === 'mech' ? 3.7 : enemy.type === 'soldier' ? 0.45 : 1;
  world.spawnHitPulse(_tmpV1, killed ? 0xffcc66 : enemy.armored ? 0x99dfff : 0xffffff);
  world.spawnSparks(_tmpV1, enemy.armored ? 6 : 3);
};
function militaryContactFeedback(kind, armored) {
  if (kind === 'melee') return; // (a SMASH answers for its own blow: _swingLand)
  const now = performance.now();
  if (now - lastCombatImpact < 180 || achievements.mode !== 'havoc') return;
  lastCombatImpact = now;
  audio.meleeImpact(kind === 'stomp' ? 'stomp' : 'punch', armored ? .85 : .55);
  if (!reducedCombatMotion) {
    feelStop(kind === 'stomp' ? .055 : armored ? .045 : .03);
    world.shake(kind === 'stomp' ? .22 : .12, .12);
  }
}

// ---- Artillery shell support (parabolic) ----
const _howitzer = { t: -1, at: new THREE.Vector3(), way: new THREE.Vector3() }; // (the way the last round left its barrel, for the flash that follows it)
world.spawnArtilleryShell = (origin, target) => {
  // Compute initial velocity to hit target after T seconds
  const T = 2.4;
  const g = 30;
  // Ground marker at predicted impact (a shared one may lie a few u off: the shell comes down where the mark is)
  const ring = landingMark(scene, target.x, target.z, 18, 0xff3344);
  target = new THREE.Vector3(ring.position.x, target.y, ring.position.z);
  const vx = (target.x - origin.x) / T;
  const vz = (target.z - origin.z) / T;
  const vy = (target.y - origin.y) / T + 0.5 * g * T;
  _howitzer.t = world.time; _howitzer.at.copy(origin); _howitzer.way.set(vx, vy, vz).normalize();
  const m = makeTracer(SHELL_PROFILES.arty, origin, _tmpV3.set(vx, vy, vz));

  state.artyShells.push({
    mesh: m, ring, vel: new THREE.Vector3(vx, vy, vz),
    target, life: T + 1.0, damage: 25, gravity: g,
  });
};

// text (optional; else the mode's own, else the classic strings):
// { title, subtitle, waveLabel, waveValue (the "Waves Survived" row),
//   keepPose (the mode has posed the kaiju: no death / dance clip from here) }
function gameOver(victory, text) {
  if (state.gameOver) return;
  _callsDown();
  if (challengeRun && !challengeRun.result) challengeMode?.finishFromGameOver();
  const won = victory || !!state.run?.won; // (the city fell at wave 12: a kaiju that dies in the endless rampage after it is still its conqueror)
  playerHistory.finish(won ? 'won' : 'lost', { score: state.score, wave: state.wave,
    ...(challengeRun?.result ? { seconds: challengeRun.result.time, medal: challengeRun.result.medal } : {}) });
  achievements.havoc('score', state.score);
  achievements.flush();
  if (achievements.mode === 'havoc') achievements.endRun();
  state.gameOver = true;
  state._afterT = _mode === MODES.waves && !onlineSession && !lone && !duel ? AFTERMATH : 0;
  state._deadLies = null;
  if (_fpOn) _fpLeave();
  if (_grabReady && _grab.held) { // (it falls from a dead hand: it used to hang where the hand had been)
    const { root, own } = _grab.held;
    _grab.reset(true); _grabShow('');
    if (!own && root) { root.position.y = 0; root.rotation.set(0, root.rotation.y, 0); }
  }
  if (_climb.on) { _climb.off(); state._deadFall = 0; }
  if ((state._stompJumpT || 0) > 0) { state._stompJumpT = state._stompJumpD = 0; state._deadFall = 0; } // (in the air: it comes down, _deadFallTick)
  _castEnd();
  if (kcam.recording) kcam.end(victory ? 'VICTORY' : 'FINAL STAND');
  if (onlineSession?.seat === 0) _wr?.finish?.(victory);
  wrestling?.reset();
  text = text || _mode.gameOverText(victory) || null;
  // Play death or dance animation on GLB model
  if (state.kaiju && state.kaiju.glb && !(text && text.keepPose)) {
    const glb = state.kaiju.glb;
    if (lone ? !victory : victory) {
      // As a one-shot so per-frame locomotion 'idle' can't override it.
      _cheer(0.3);
    } else {
      state._deadLies = { h: 0, was: 0, done: false }; // (_deadLands)
      // Every bundled kaiju has a death anim (hold: stay on the final frame).
      // A rig without one gets a procedural topple instead of
      // standing upright on a stomp end-frame.
      if (!(diesOnItsFace(glb) && playAct(glb, 'h_death', 0.2, { hold: true })) && !kaijuOneShot(['death', 'dead'], 0.2, 1, { hold: true })) {
        kaijuOneShot(['stomp'], 0.2, 1.6, { hold: true });
        state._topple = { t: 0, side: Math.random() < 0.5 ? 1 : -1, landed: false };
      }
    }
  }
  const runEnd = _havocRunFinish(victory);
  _hideRunHUD();
  _mode.onGameOver(victory);
  const goEl = document.getElementById('gameover');
  if (challengeRun?.result) {
    const r = challengeRun.result, m = challengeRun.mission;
    const medal = ['NO MEDAL', 'BRONZE', 'SILVER', 'GOLD'][r.medal];
    text = { title: r.won ? `${medal} MEDAL` : 'MISSION FAILED',
      subtitle: `${m.name.toUpperCase()} · ${LEVELS[m.city].name} · ${r.reason}`,
      waveLabel: 'Mission Time', waveValue: missionClock(Math.floor(r.time)) };
    goEl.classList.add('hc-result');
    const detail = document.getElementById('hc-result'); detail.hidden = false;
    detail.textContent = `${r.personalBest ? '★ NEW PERSONAL BEST · ' : ''}${r.best.bestTime === null ? 'NO RECORD YET' : 'BEST ' + missionClock(Math.floor(r.best.bestTime))}${!cityChallenges.persistent ? ' · SESSION PROGRESS ONLY' : r.medal ? ' · MEDALS SAVED' : ''}`;
    document.getElementById('hc-next-btn').hidden = false;
    if (r.won) audio.achievement(r.medal === 3 ? 'gold' : r.medal === 2 ? 'silver' : 'bronze');
  }
  if (tourRun) {
    const result = tourRun.result;
    text = { ...(text || {}), keepPose: true, waveLabel: 'Falls Won',
      waveValue: `${_wr.W.match.state.playerFalls} - ${_wr.W.match.state.rivalFalls}`,
      title: result?.won ? tourRun.final ? 'WORLD CHAMPION' : 'CITY BELT WON' : 'THE TOUR CONTINUES',
      subtitle: result?.won ? tourRun.final
        ? `${state.monsterCfg.name} · UNDISPUTED WORLD HEAVYWEIGHT CHAMPION · ALL SIX CITY BELTS`
        : `${tourRun.name.toUpperCase()} CONQUERED · ${result.belts} OF 6 CITY BELTS · ${championshipTour.persistent ? 'PROGRESS SAVED' : 'SESSION PROGRESS ONLY'}`
        : `${tourRun.name.toUpperCase()} · RETRY THIS MATCH · YOUR EARNED BELTS ARE SAFE`,
    };
    goEl.classList.add('tour-result');
    document.getElementById('goAgainBtn').textContent = 'EXIT TOUR';
    goEl.classList.toggle('tour-champion', !!(result?.won && tourRun.final));
    document.getElementById('wr-belt-name').textContent = tourRun.final ? 'WORLD HEAVYWEIGHT' : `${tourRun.name.toUpperCase()} HEAVYWEIGHT`;
    const next = document.getElementById('tour-next-btn');
    next.hidden = false;
    next.textContent = !result?.won ? 'RETRY TOUR MATCH' : result.complete ? 'VIEW CHAMPION’S TROPHY' : result.belts === 6 ? 'WORLD TITLE SHOT' : 'NEXT CITY';
    if (result?.won && tourRun.final) audio.achievement('platinum');
  }
  if (localMatch && !onlineSession && _wr) {
    const m = _wr.W.match.state;
    text = { keepPose: true, title: `PLAYER ${victory ? 1 : 2} WINS`,
      subtitle: `${state.monsterCfg.name} vs ${MONSTERS[_rivalCache.key].name} · ${LEVELS[world.stage].name} · LOCAL ${localMatch.versus ? 'BRAWL' : 'WRESTLING'}`,
      waveLabel: 'Falls · P1 – P2', waveValue: `${m.playerFalls} – ${m.rivalFalls}` };
  }
  document.getElementById('goTitle').textContent = (text && text.title)
    || (victory ? `${LEVELS[world.stage || 'tokyo'].name} FALLS` : won ? 'CITY CONQUERED' : 'DEFEATED');
  document.getElementById('goSubtitle').textContent = (text && text.subtitle) || (victory
    ? 'The kaiju reigns supreme.'
    : won ? `Fell on wave ${state.wave} of the endless rampage.` : 'The military has prevailed...');
  if (duel) {
    if (!victory) duel.glb.playOnce('dance', .3);
    const winner = victory ? state.monsterCfg.name : duel.config.name;
    const loser = victory ? duel.config.name : state.monsterCfg.name;
    document.getElementById('goTitle').textContent = `${winner.toUpperCase()} WINS`;
    document.getElementById('goSubtitle').textContent = `${loser} went down in ${LEVELS[world.stage || 'tokyo'].name}.`;
  }
  goEl.classList.toggle('victory', won);
  audio.gameOver();
  audio.stopMusic();
  const isNewHigh = !duel && !localMatch && !onlineSession && !tutorialRun && trySetHighScore(state.score);
  const newHighEl = document.getElementById('newHighScore');
  if (newHighEl) newHighEl.style.display = isNewHigh ? 'block' : 'none';
  const highScore = document.getElementById('goHighScore');
  highScore.textContent = getHighScore().toLocaleString();
  highScore.closest('.stats-row').hidden = !!duel || !!localMatch || !!onlineSession;
  document.getElementById('finalScore').textContent = state.score.toLocaleString();
  document.getElementById('finalWaveLabel').textContent = duel ? 'Duel Result' : (text && text.waveLabel) || 'Waves Survived';
  document.getElementById('finalWave').textContent = duel ? (victory ? 'Won' : 'Lost') : text && text.waveValue !== undefined ? text.waveValue : Math.max(0, state.wave - (state.inWave && !victory ? 1 : 0)); // (survived: not the one it fell in)
  document.getElementById('finalTanks').closest('.stats-row').hidden = !!duel;
  document.getElementById('finalBuildings').textContent = state.buildingsDestroyed;
  const totalKills = state.tanksKilled + state.helisKilled + state.mechsKilled +
                     state.jetsKilled + state.artilleryKilled + state.soldiersKilled +
                     state.bossesKilled + state.dronesKilled;
  document.getElementById('finalTanks').textContent = totalKills;
  document.getElementById('finalCivs').textContent = state.civiliansStomped || 0;
  const mins = Math.floor(state.elapsedTime / 60);
  const secs = Math.floor(state.elapsedTime % 60);
  document.getElementById('finalTime').textContent = mins + ':' + String(secs).padStart(2, '0');
  document.getElementById('goTimeRow').hidden = !!challengeRun; // (a mission's own time is there already)
  { const row = document.getElementById('goDnaRow'), lm = document.getElementById('goLandmarkRow');
    if (row) row.hidden = !runEnd;
    if (lm) lm.hidden = !runEnd || !runEnd.total;
    if (runEnd) {
      document.getElementById('goDna').textContent = `+${runEnd.dna.toLocaleString()} · BANK ${runEnd.bank.toLocaleString()}`;
      document.getElementById('goLandmarks').textContent = `${runEnd.done} / ${runEnd.total}${runEnd.fresh ? ` · ${runEnd.fresh} NEW` : ''}`;
    }
    _labRefresh(); }
  // PLAY AGAIN says what it replays; the cursor (keys / pad) starts on it, or on the Title Match's own first button
  { const rs = document.querySelector('#goRetryBtn small'), m = MONSTERS[state.monsterKey];
    if (rs) rs.textContent = m ? `${m.name.toUpperCase()} · ${LEVELS[world.stage || selectedLevel]?.name || ''}` : ''; }
  goEl.classList.remove('hidden');
  _goShownAt = performance.now();
  _menuPad.focused = 0; _sheetWasUp = false;
  requestAnimationFrame(() => _setFocus(_sheetTargets(), 0));
}

// ------------------------- Mini kaiju (SETTINGS > GAMEPLAY; miniKaiju.js) -------------------------
// A run of Havoc on one's own only: a challenge has its marks to meet, and a match, a duel and online play two bodies.
let _miniW = null, _miniRoot = null;
const _miniWanted = () => settings.get('miniKaiju') === true && !_FIRST && _mode === MODES.waves && modePicker.value === 'havoc' && !lone && !duel && !wrestling && !localMatch && !onlineSession && !challengeRun && !tourRun && !tutorialRun;
/** Bring the player's body to the size it should have now: as a run begins (k: not in the scene yet), and at once when the setting changes in the middle of one. */
function _miniApply(k = state.kaiju, on = _miniWanted()) {
  const live = !!k && k === state.kaiju, root = k ? k.root : _miniRoot;
  if (!root) return;
  if (_climb.on && root) root.position.y = 0; _climb.off(); _climbShapes.clear();
  MINI.k = on ? MINI_SIZE : 1; world.tread = MINI.k; fxNear.value = on ? 0.3 : 1;
  // (the model is kept from run to run: what it is scaled by now is written on it)
  const f = MINI.k / (root.userData.miniK || 1);
  root.userData.miniK = MINI.k; _miniRoot = root;
  if (f === 1) return;
  root.scale.multiplyScalar(f);
  if (_apexGrown && _apexGrown.root === root) _apexGrown.scale.multiplyScalar(f);
  camera.near = _camNear(); camera.updateProjectionMatrix();
  if (!live) return;
  k._camH *= f; k._camR *= f;
  _fpInit = false; _chase.reset(); _camRigNow = null;
}
const _camNear = () => (_fpOn ? FP_NEAR : 0.5) * (MINI.k < 1 ? 0.25 : 1);
/** The world the player's own effects are made in, and a place in its measure (themselves, unless it is a small kaiju's). */
const _fxW = () => (MINI.k < 1 ? (_miniW ||= miniWorld(world, bigLens)) : world);
const _fxP = (v) => (MINI.k < 1 ? v.clone().divideScalar(MINI_SIZE) : v);
const _fxDo = (fn) => (MINI.k < 1 ? bigLens(fn) : fn());
/** How far a beam of that range carries. */
const _beamReach = (range) => (MINI.k < 1 ? Math.min(range, MINI_REACH) : range);
// Up the walls (miniClimb.js): only as a small kaiju
const _climbShapes = new Map(); // (the last few buildings it has been at, read once each)
const _climb = createClimb({
  near: (x, z, r, fn) => world.buildingGrid.forEachNear(x, z, r + Math.max(world.buildingGrid.maxHalfX || 0, world.buildingGrid.maxHalfZ || 0), (b) => { if (Math.abs(x - b.x) <= b.w / 2 + r + 1 && Math.abs(z - b.z) <= b.d / 2 + r + 1) fn(b); }),
  shapeOf(b) {
    let s = _climbShapes.get(b);
    if (s === undefined) { const parts = buildingParts(b); s = (parts && shapeFrom(parts)) || boxShape(b); if (_climbShapes.size >= 24) _climbShapes.delete(_climbShapes.keys().next().value); _climbShapes.set(b, s); }
    return s;
  },
  gone: partGone,
  reach: () => 0.95 * (state.monsterCfg.stats.scale || 1),
  tall: () => (state.kaiju._camH || 22 * MINI.k),
  tear(S, x, y, z) {
    if (y < 0.4 || y > S.shape.h - 0.2) y = Math.max(0.4, S.shape.h - 0.5);
    if (tearFacade(world, S.b, x, y, z, S.nx, S.nz)) { addScore(10); addRage(0.25); }
    audio.meleeHit?.('structure', 0.3, false); world.shake(0.05, 0.08);
  },
  grab(S) { _climbYaw = Math.atan2(-S.nx, -S.nz); if (!_climbTold) { _climbTold = true; toastMini('STOMP: LEAP OFF', 'good'); } },
  catch() { world.shake(0.25, 0.18); audio.meleeHit?.('structure', 0.7, true); },
  land(drop, S) {
    if (drop < 3) return;
    const at = _impact.set(S.x, S.y, S.z), k = Math.min(1, drop / 30);
    _fxW().spawnStomp(_fxP(at), state.monsterCfg.variant, undefined, { glb: state.kaiju.glb, k, roof: S.y > 0.5 }); world.shake(0.4 + 0.8 * k, 0.4); audio.stomp();
    damageInRadius(at, 36 * POWER_RADIUS * MINI.k * (0.6 + 0.6 * k), 90 + 200 * k, true, false, 'stomp');
  },
});
let _climbYaw = null, _climbTold = false;
/** The small kaiju on a wall, on a roof or in the air between: this frame's step, from what the player asks for. */
function _climbTick(k, dt, mx, mz, move, speed, fast) {
  const p = k.root.position, S = _climb.S, l = Math.hypot(mx, mz) || 1, s = l > 1 ? 1 / l : 1;
  S.x = p.x; S.z = p.z;
  _climb.step(Math.min(dt, 0.05), { up: mz * s, side: mx * s, mx: move.x, mz: move.z, speed, fast, pace: state.monsterCfg.stats.speed * state.upgrades.speedMult * _shockSlow() * _react.moveScale });
  const bd = world.bounds; p.x = S.x = THREE.MathUtils.clamp(S.x, bd.minX, bd.maxX); p.z = S.z = THREE.MathUtils.clamp(S.z, bd.minZ, bd.maxZ); p.y = S.y;
  // (the view comes round behind it as it takes hold, and with it round a corner; after that it is the player's)
  if (_climb.wall && _climbYaw !== null) { const d = Math.atan2(Math.sin(_climbYaw - state.yaw), Math.cos(_climbYaw - state.yaw)); state.yaw += d * (1 - Math.exp(-dt * 9)); if (Math.abs(d) < 0.03) _climbYaw = null; } else if (!_climb.wall) _climbYaw = null;
  if (S.turn) { if (_climbYaw !== null) _climbYaw += S.turn; else if (Math.abs(S.turn) > 0.5) _climbYaw = Math.atan2(-S.nx, -S.nz); else state.yaw += S.turn; }
}
/** STOMP and the charge, up there, are leaps. */
function _climbLeap(long) {
  if (!_climb.on) return false;
  if (_climb.S.mode === 'air' || _climb.S.over || _climb.S.since < 0.25) return true;
  const f = _fwd.set(Math.sin(state.yaw), 0, Math.cos(state.yaw)), v = state._climbMove, go = v && v.lengthSq() > 0.05 && !_climb.wall ? v : long || _climb.wall && f.x * _climb.S.nx + f.z * _climb.S.nz > 0 ? f : _tmpV3.set(0, 0, 0);
  _climb.leap(go.x, go.z, long); audio.charge?.(); return true;
}
const _bodyR = () => KAIJU_BODY_RADIUS * (state.monsterCfg.stats.scale || 1) * MINI.k;
const _splashK = () => (MINI.k < 1 ? 0.35 : 1);

// ------------------------- Powers / damage -------------------------
// isTrample = true means the damage source is a footstep stomp. Armoured
// enemies (mech, boss) shrug most of it off - the player has to commit
// to a real attack to kill them rather than just jogging through.
// kind names the attack for whoever is hit ('melee' | 'roar' | 'charge' |
// 'stomp' | 'ult' | 'atomic' | 'military' | 'aoe'). src: who dealt it - null
// or 'player' = the player (upgrade bonus, score, rage, combo); anything else
// ('rival', 'env') gets no bonus and credits nobody, and 'rival' cannot hit
// the rival itself. The player is never damaged here.
// rivalScale: share of the damage main's VS rival (duel) takes from this hit.
/** Which way a charge or a roar pushes a building at (x, z): a dash the way it went, a tail's sweep or a roar straight away from the kaiju. */
function _shoveOf(kind, x, z) {
  const k = state.kaiju && state.kaiju.root.position, dx = k ? x - k.x : 0, dz = k ? z - k.z : 0, l = Math.hypot(dx, dz);
  return l < 0.5 || (kind === 'charge' && state.monsterCfg.variant !== 'gorrak') ? { x: Math.sin(state.yaw), z: Math.cos(state.yaw) } : { x: dx / l, z: dz / l };
}
let _treadT = 0;
// A run's blows on buildings: a city has to last past the sixth wave (at 0.7 for all of them, and powers without end, all of
// Chicago lay flat in the third). The fists, which cost nothing and have to feel like it, keep most of theirs; a mini kaiju all of it.
const HAVOC_MASONRY = 0.42, HAVOC_FISTS = 0.55, MINI_MASONRY = 0.7;
function damageInRadius(center, radius, amount, isAerialAlso = true, isTrample = false, kind = 'aoe', src = null, rivalScale = 1) {
  const other = src && src !== 'player' ? src : null;
  if (!other) amount *= playerMight();
  const srcWas = _dmgSrc;
  _dmgSrc = other;
  const m = !other && kind !== 'military' ? MINI.k : 1, small = m < 1; // (a small kaiju's blow: what it does beyond its circle is small too)
  const radiusSq = radius * radius;
  // (the player's own blows on buildings are counted and paid for: _bashLand. The ultimate is made for them: it
  // still levels all but the towers)
  const bash = !other && !isTrample && BASH_KINDS.has(kind), held = !other && _paced(), masonry = kind === 'ult' ? amount * (held ? 1.1 : 1.8) : kind === 'stomp' && held ? amount * 0.5 : amount,
    wall = other || !state.run ? 1 : !held ? MINI_MASONRY : kind === 'melee' ? HAVOC_FISTS : HAVOC_MASONRY;
  // Spatial-grid query so we only touch buildings in nearby cells
  const grid = world.buildingGrid;
  if (grid) {
    grid.forEachNear(center.x, center.z, radius + 30, (b) => {
      if (b.destroyed) return;
      const dx = b.group.position.x - center.x;
      const dz = b.group.position.z - center.z;
      const r = Math.max(b.w, b.d) * 0.5;
      const reach = radius + r;
      if (dx * dx + dz * dz < reach * reach) {
        // Where the blow lands on it: the point of its footprint nearest the blow, at the blow's height (a stomp
        // at its foot, a fist where the fist is). The building breaks there, and falls as that leaves it.
        const bx = b.group.position.x, bz = b.group.position.z;
        // (a fist lands to one side of the body and at its own height: _fistAim)
        const fist = kind === 'melee' && !other && _fistAim.on, ax = fist ? center.x + _fistAim.x : center.x, az = fist ? center.z + _fistAim.z : center.z;
        _tmpV1.set(Math.max(bx - b.w / 2, Math.min(bx + b.w / 2, ax)), Math.max(1, fist ? Math.min(b.h * 0.72, _fistAim.y) : Math.min(b.h, center.y)), Math.max(bz - b.d / 2, Math.min(bz + b.d / 2, az)));
        const before = b.hp;
        if (!other && !_chainBlast && OWN_BLOWS.has(kind)) b._ownBlow = world.time;
        else if (_chainBlast && held) b._ownBlow = undefined; // (CHAIN REACTION: what a blast fells sets off no other. One roar and the first fall took seven hundred buildings)
        // (shove: a charge or a roar pushes a tower over, away from the kaiju; a fist cuts it, and it falls over the cut: steelFrame.js)
        b.damage(masonry * wall, _tmpV1, world, { r: Math.max(small ? 1.3 : 3, Math.min(10, radius * 0.35)), shove: !other && (kind === 'charge' || kind === 'roar') ? _shoveOf(kind, bx, bz) : null });
        if (bash) _bashLand(b, before);
      }
    });
    if (bash) _bashFeel();
    // (and what lies or still stands of buildings already down: strikeWreck, city.js. A footstep treads it flat)
    if (!other && kind !== 'military' && world.strikeWreck && state.kaiju) {
      const fist = kind === 'melee' && _fistAim.on, x = center.x + (fist ? _fistAim.x : 0), z = center.z + (fist ? _fistAim.z : 0), kp = state.kaiju.root.position, dx = x - kp.x, dz = z - kp.z, l = Math.hypot(dx, dz);
      const to = l > 1 ? [dx / l, dz / l] : [Math.sin(state.yaw), Math.cos(state.yaw)];
      if (!isTrample) {
        // (a blow comes from the body: what lies between it and where it lands is under the arm)
        const near = kind === 'melee' || kind === 'charge' ? [kp.x + to[0] * 5 * m, kp.z + to[1] * 5 * m] : null, r = kind === 'melee' ? (small ? 1.7 : 7) : Math.max(small ? 1.5 : 6, Math.min(kind === 'ult' ? 80 : 28, radius * (kind === 'stomp' ? 0.95 : 0.65)));
        world.strikeWreck(x, fist ? Math.min(12, _fistAim.y) : Math.min(12, Math.max(small ? 1 : 3, center.y)), z, r, Math.max(small ? 0.3 : 0.8, Math.min(2, amount / 60)), to[0], to[1], false, near);
      } else if (_treadT > world.time || world.time - _treadT > 0.2) { _treadT = world.time; world.strikeWreck(center.x, small ? 1 : 3, center.z, small ? 1.4 : 6.5, small ? 0.3 : 0.8, Math.sin(state.yaw), Math.cos(state.yaw), true); }
    }
  }
  // (and what stands in the street: trees, lamps, parked cars. Not the festival's in a title match)
  if (kind !== 'military' && _mode.id !== 'wrestling' && center.y < 24) world.fellProps?.(center.x, center.z, isTrample ? (small ? 1.2 : 5) : radius * (kind === 'melee' ? 0.62 : kind === 'roar' ? 0.5 : 0.8));
  // Damage enemies
  let militaryContacts = 0, armoredContact = false;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.dead) continue;
    if (!isAerialAlso && (e.type === 'heli' || e.type === 'jet')) continue;
    const ep = e.root.position;
    const dx = ep.x - center.x;
    const dz = ep.z - center.z;
    if (dx * dx + dz * dz < radiusSq) {
      const dealt = (isTrample && e.armored) ? amount * 0.15 : amount;
      if (e !== duel && dealt > 0) { militaryContacts++; armoredContact ||= !!e.armored; }
      e.damage(e === duel ? dealt * rivalScale : dealt, world);
      if (e === duel) { _tmpV1.set(ep.x, ep.y + 4, ep.z); world.spawnHitPulse(_tmpV1, 0xffffff); }
    }
  }
  // The rival kaiju (wrestling): a body-sized target, so its radius counts.
  // Footstep trample is not an attack on it.
  if (_rival && _rival.targetable && !isTrample && other !== 'rival') {
    const rp = _rival.root.position;
    const dx = rp.x - center.x, dz = rp.z - center.z, reach = radius + _rival.radius;
    if (dx * dx + dz * dz < reach * reach) _rival.takeHit(amount, kind, center.x, center.z);
  }
  // Catch cars + civilians too -- any attack in their radius should
  // wreck them outright, not just stomping. Both are 1-shot squishy.
  if (state.cars) {
    for (let i = 0; i < state.cars.length; i++) {
      const c = state.cars[i];
      if (c.dead || c._held) continue; // (the one in its hand: every footstep blew it up)
      const cp = c.root.position;
      const dx = cp.x - center.x;
      const dz = cp.z - center.z;
      if (dx * dx + dz * dz < radiusSq) c.explode(world);
    }
  }
  if (state.civilians) {
    for (let i = 0; i < state.civilians.length; i++) {
      const cv = state.civilians[i];
      if (cv.dead) continue;
      const cp = cv.root.position;
      const dx = cp.x - center.x;
      const dz = cp.z - center.z;
      if (dx * dx + dz * dz < radiusSq) cv.die(world);
    }
  }
  // Festival crowds (Chicago's Kaijupalooza!): flattened in the radius;
  // the first few each hit count as stomped civilians
  if (world.crowdHit) {
    const n = world.crowdHit(center.x, center.z, radiusSq);
    for (let i = 0; i < Math.min(n, 3); i++) world.onCivilianStomped();
  }
  _dmgSrc = srcWas;
  if (militaryContacts && !other && !isTrample && ['melee', 'stomp', 'charge'].includes(kind)) militaryContactFeedback(kind, armoredContact);
  return militaryContacts;
}

// Aim assist: the live enemy closest to the ray (origin, dir) within
// maxAngle radians (horizontal) and maxDist, weighted toward nearer ones.
// Military units are ~4-7 u next to a 32 u kaiju, so unassisted beams and
// punches almost never connected ("military destroyed 0").
// Angles are horizontal (yaw) only, so pitch never shrinks the cone.
// maxAngleGround (optional) widens the cone for ground units.
function _assistTarget(origin, dir, maxAngle, maxDist, groundOnly, maxAngleGround = maxAngle) {
  let best = null, bestScore = Infinity;
  const fl = Math.hypot(dir.x, dir.z) || 1;
  const fx = dir.x / fl, fz = dir.z / fl;
  const cosAir = Math.cos(maxAngle), cosGround = Math.cos(maxAngleGround);
  // (the rival kaiju, when there is one, is a ground candidate like any other)
  const list = world.enemies, n = list.length;
  for (let i = 0; i <= n; i++) {
    const e = i < n ? list[i] : (_rival ? _rivalView : null);
    if (!e || e.dead) continue;
    const air = e.type === 'heli' || e.type === 'jet';
    if (groundOnly && air) continue;
    const cosMax = air ? cosAir : cosGround;
    const p = e.root.position;
    const dx = p.x - origin.x, dz = p.z - origin.z;
    const d = Math.hypot(dx, dz);
    if (d < 1 || d > maxDist) continue;
    const c = (dx * fx + dz * fz) / d;
    if (c < cosMax) continue;
    const score = (1 - c) * 400 + d; // angle dominates, distance breaks ties
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}
// Kaiju vs large walkers (BossMech, Mech): cylinder-cylinder push-out of
// the kaiju so it can't stand inside them. Enemy radius comes from its
// bounds once (lazily cached; 0.35x the max horizontal extent so arms and
// cannons don't hold the kaiju off), kaiju radius matches the building
// collision. Small units are crushed instead (crushUnderfoot).
const _SOLID_TYPES = new Set(['boss', 'mech', 'rival']);
const _solidBox = new THREE.Box3();
const _solidSize = new THREE.Vector3();
function resolveBigEnemyCollisions(pos) {
  const kr = _bodyR();
  for (const e of world.enemies) {
    if (e.dead || !(_SOLID_TYPES.has(e.type) || MINI.k < 1 && e.type !== 'soldier' && _CRUSH_TYPES.has(e.type))) continue; // (a tank stops a small one)
    if (e._bodyR === undefined) {
      _solidBox.setFromObject(e.root).getSize(_solidSize);
      e._bodyR = Math.max(2, Math.max(_solidSize.x, _solidSize.z) * 0.35);
    }
    const ep = e.root.position;
    let dx = pos.x - ep.x, dz = pos.z - ep.z;
    const minD = kr + e._bodyR;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minD * minD) continue;
    let d = Math.sqrt(d2);
    if (d < 1e-3) { dx = Math.sin(state.yaw); dz = Math.cos(state.yaw); d = 1; dx = -dx; dz = -dz; }
    pos.x = ep.x + (dx / d) * minD;
    pos.z = ep.z + (dz / d) * minD;
  }
}

// Ground units the kaiju walks into are crushed outright (tanks only died
// inside 4.5 u of the kaiju's centre, which its 8 u body rarely reached).
const _CRUSH_TYPES = new Set(['tank', 'artillery', 'soldier']);
function crushUnderfoot() {
  const k = state.kaiju;
  if (!k) return;
  const r = _bodyR() + 2.5 * MINI.k;
  const p = k.root.position;
  for (const e of world.enemies) {
    if (e.dead || !_CRUSH_TYPES.has(e.type) || MINI.k < 1 && e.type !== 'soldier') continue;
    const ep = e.root.position;
    const dx = ep.x - p.x, dz = ep.z - p.z;
    if (dx * dx + dz * dz < r * r) {
      e.damage(999, world);
    }
  }
}

// Procedural death topple for rigs with no death clip: tip the root over
// sideways about its feet with a gravity ease (~1.1 s), then a dust burst
// and camera shake on impact, and freeze the mixer so it lies still.
// rotation.z is applied in the root's local frame (Euler XYZ, after the
// yaw), so it always falls to the kaiju's own left or right.
function _updateTopple(dt) {
  const tp = state._topple, k = state.kaiju;
  if (!tp || !k) return;
  // The world tick is stopped on game over, so the impact dust is ticked here.
  if (tp.fx && !tp.fx.dead) tp.fx.tick(dt);
  tp.t = Math.min(1, tp.t + dt / 1.1);
  const e = tp.t * tp.t; // accelerate like a falling body
  k.root.rotation.z = tp.side * e * Math.PI * 0.47;
  k.root.position.y = (tp.y0 ??= k.root.position.y) - e * 1.5 * MINI.k; // (from where it stands: in the water, in a hole)
  if (tp.t >= 1 && !tp.landed) {
    tp.landed = true;
    world.shake(1.2, 0.5);
    _tmpV1.copy(k.root.position).setY(0);
    tp.fx = makeDustBurst(_fxW(), _fxP(_tmpV1), 26, 10);
    { const a = k.root.rotation.y, h = _kaijuHeadH(); bodyFalls(world, _tmpV1.x, _tmpV1.z, _tmpV1.x - Math.cos(a) * tp.side * h, _tmpV1.z + Math.sin(a) * tp.side * h, h, world.time - (state._afterT > 0.4 ? 0 : 2)); }
    audio.collapse && audio.collapse();
    if (k.glb) k.glb.mixer.timeScale = 0;
  }
}

/** The dead kaiju's head has come down (its clip, whichever its model has): the street takes the length of it. Once a game. */
function _deadLands() {
  const k = state.kaiju, D = state._deadLies;
  if (!D || D.done || !k.glb) return;
  const y = _mouthAt(_tmpV1).y, still = Math.abs(D.was - y) < 0.01; D.h = Math.max(D.h, y); D.was = y;
  if (y > D.h * (still ? 0.42 : 0.26)) return;
  D.done = true; _tmpV1.y = 0;
  const p = k.root.position; if (p.y < 1) bodyFalls(world, p.x, p.z, _tmpV1.x, _tmpV1.z, D.h, world.time - (state._afterT > 0.4 ? 0 : 2));
}

// Play the first one-shot clip this kaiju actually has (rigs differ: e.g.
// Gorrak has no 'tantrum'/'flex'/'stomp2', Mechra has no 'jump').
function kaijuOneShot(names, fade = 0.15, timeScale = 1, opts) {
  const glb = state.kaiju && state.kaiju.glb;
  if (!glb) return false;
  for (const n of names) if (glb.playOnce(n, fade, timeScale, opts)) return true;
  return false;
}

/** The victory pose. (Gorrak's model has none, only a second idle under that name: his is the title match's.) */
function _cheer(fade, opts) {
  if (state.monsterCfg?.variant === 'gorrak' && playAct(state.kaiju?.glb, 'h_win', fade, opts)) return true;
  return kaijuOneShot(['dance'], fade, 1, opts);
}

// Gorrak's atomic breath detonation (atomicBlast.js calls this at the
// detonation instant, when the bolt arrives). Radial damage with
// falloff: the core flattens what it touches, the outer ring softens.
const ATOMIC_RANGE = 190;
// The special moves' blast radii, and the rings and effects that show them, are this share of what they were
// (v1.29.92: they read too large). The per-kaiju numbers (monsters.js roar radius, kaijuPowers.js impact and
// ult) were cut by the same quarter where they are defined.
const POWER_RADIUS = 0.75;
const ATOMIC_CORE_R = 30 * POWER_RADIUS, ATOMIC_OUTER_R = 60 * POWER_RADIUS;
function _atomicDetonate(pos, core = 2.2, outer = 0.5) {
  if (state.gameOver || !state.kaiju) return;
  const cfg = state.monsterCfg.beam;
  const ground = _tmpV2.set(pos.x, 0.3, pos.z);
  // (the crack, the fireball, the front and the cloud are atomicBlast.js's: here the street's dust, and the smoke that is
  //  left standing when the cloud thins. A plain orange explosion went off in the middle of it)
  const at = ground.clone();
  _fxW().spawnShockwave(_fxP(at), cfg.color, ATOMIC_OUTER_R);
  later(2.3, () => _fxW().spawnSmokeColumn(_fxP(at.setY(0)), isMobile ? 28 : 55));
  if (!isMobile) audio.explosion(3);
  world.shake(1.5, 0.9);
  if (pos.y < 7) world.groundBlow('atomic', pos.x, pos.z, MINI.k * (core < 2 ? 0.7 : 1));
  damageInRadius(pos, ATOMIC_CORE_R * MINI.k, cfg.damage * core, true, false, 'atomic', null, .3);
  damageInRadius(pos, ATOMIC_OUTER_R * MINI.k, cfg.damage * outer, true, false, 'atomic', null, .3);
  waterImpact(world, pos.x, pos.z, 3 * _splashK(), 'ult');
  if (typeof audio.atomicBlast === 'function') audio.atomicBlast(isMobile ? 0.8 : 1);
  else audio.explosion(3);
}

const atomicCoverQuery = new StructureRayQuery();

// ---- the mouth, and what comes out of it ----
/** Where the player's mouth is now. */
function _mouthAt(out) {
  const k = state.kaiju;
  if (k.glb?.mouth) return k.glb.mouth.getWorldPosition(out);
  k.head.getWorldPosition(out); out.y += MINI.k;
  return out.addScaledVector(_fwd.set(Math.sin(state.yaw), 0, Math.cos(state.yaw)), 5.5 * MINI.k);
}
/** Where it will be in a tenth of a second, when the head is out over the aim: a beam starts there. */
function _breathFrom(out) {
  const k = state.kaiju, m = k.glb && breathMouth(k.glb);
  if (!m) return _mouthAt(out);
  const s = k.root.scale.x, sy = Math.sin(state.yaw), cy = Math.cos(state.yaw), p = k.root.position;
  return out.set(p.x + (m.x * cy + m.z * sy) * s, p.y + m.y * s, p.z + (m.z * cy - m.x * sy) * s);
}
// The head is held on dir for sec seconds, and what was just let go from the mouth (ride) goes along with it: the
// kaiju walks on and turns while the beam burns, and the beam used to stay behind in the air
const _breath = { t: 0, sec: 0, dir: new THREE.Vector3(0, 0, 1), ride: [], from: new THREE.Vector3(), moved: new THREE.Vector3(), eye: null, swept: false };
function _breathAim(dir, sec) { _breath.t = 0; _breath.sec = sec; _breath.dir.copy(dir).normalize(); _breath.ride.length = 0; _breath.swept = false; }
/** Everything spawned since the marks (_live powers, world.effects) hangs on the mouth. */
function _breathRide(origin, powers, effects) {
  _breath.from.copy(origin); _breath.moved.set(0, 0, 0); _breath.eye = _fpOn ? _fpEye.clone() : null;
  const L = liveKaijuPowers();
  for (let i = Math.max(0, powers); i < L.length; i++) _breath.ride.push(L[i]);
  for (let i = effects; i < world.effects.length; i++) _breath.ride.push(world.effects[i]);
}
/** The run is over: the turned waist, the head on its aim and the arm that held something up go back into the clip (they went in one frame). */
function _easeOff(k, dt) {
  state._twist = (state._twist || 0) * Math.exp(-dt * 9);
  twistSpine(k.glb, state._twist);
  if (_breath.sec > 0) { _breath.t = Math.max(_breath.t, _breath.sec); _breathTick(k, dt); }
  if (_grabReady) _grab.lower(dt);
}
function _breathTick(k, dt) {
  const B = _breath;
  if (!(B.sec > 0)) return;
  B.t += dt;
  if (B.t >= B.sec + 0.3 || !k.glb) { B.sec = 0; B.ride.length = 0; return; }
  aimHead(k.glb, B.dir, THREE.MathUtils.smoothstep(B.t, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(B.t, B.sec, B.sec + 0.3)));
  if (!B.ride.length || B.eye) return;
  const u = THREE.MathUtils.smoothstep(B.t, 0.06, 0.2);
  _breathCarry(_tmpV1.copy(_mouthAt(_tmpV2)).sub(B.from).multiplyScalar(u));
  if (B.swept) _breathTurn();
}
/** What rides on the mouth stands this far from where it was let go. (First person: as far as the eyes have gone, _firstPersonCam.) */
function _breathCarry(by) {
  const B = _breath;
  _tmpV2.copy(by).sub(B.moved); B.moved.copy(by);
  for (const e of B.ride) if (!e.dead && e.mesh?.parent) { const o = e.rides || e.mesh; o.position.addScaledVector(_tmpV2, 1 / miniOf(o)); }
}

// ---- the burn: a beam or a breath follows the aim until it goes out, and bites into what it is drawn across (beamSweep.js:
// which way it points and what each thing takes). In a title match, a duel and online it stays on the line it left along, as
// both sides know it. ----
const _burn = { left: 0, gather: false, landed: false, first: false, atomic: null, share: BURN_SHARE.beam.run, contacts: null, way: { yaw: 0, pitch: 0 }, off: { yaw: 0, pitch: 0 }, want: { yaw: 0, pitch: 0 },
  dmg: 0, reach: 0, tube: 0, len0: 1, len: 1, cutT: 0, burstT: 0, markT: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), at: new THREE.Vector3(), burstAt: new THREE.Vector3(), dir0: new THREE.Vector3(0, 0, 1) };
const _burnRay = new THREE.Ray(), _burnAim = new THREE.Vector3(), _burnV = new THREE.Vector3(), _burnTurn = new THREE.Quaternion(), _burnE = new THREE.Euler(0, 0, 0, 'YXZ');
const _sweeps = () => _mode === MODES.waves && !onlineSession && !duel && !lone && !_rival && !!state.kaiju?.glb;
const _burnShare = (kind) => BURN_SHARE[kind][_paced() ? 'run' : 'else'];
const _wayOf = (d, out) => { out.yaw = Math.atan2(d.x, d.z); out.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)); return out; };
const _wayDir = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
function _burnStop() { _burn.left = 0; _burn.gather = false; _burn.atomic = _burn.contacts = null; }
/** It has left the mouth along dir and first lands len u away. opened: what the shot itself has hit. shot: Gorrak's breath (atomicBlast.js), which has yet to land. */
function _burnStart(dir, len, reach, tube, dmg, opened, shot = null) {
  const B = _burn, m = MINI.k;
  B.gather = false; B.atomic = shot; B.landed = !shot; B.left = shot ? 9 : BURN.short[state.monsterCfg.variant] || BURN.sec; B.first = _fpOn; B.share = _burnShare(shot ? 'breath' : 'beam'); B.contacts = createContacts(B.share);
  B.dir.copy(dir); B.dir0.copy(dir); _wayOf(dir, B.way); _breath.swept = true;
  // (it left for what the aim had found, a little beside the aim itself: it stays that far beside it)
  if (_fpOn) B.off.yaw = B.off.pitch = 0;
  else { _wayOf(_aimDir(_burnAim), B.want); B.off.yaw = wrapAngle(B.way.yaw - B.want.yaw); B.off.pitch = B.way.pitch - B.want.pitch; }
  B.dmg = dmg; B.tube = tube; B.len0 = B.len = Math.max(1, len); B.reach = Math.min(reach, Math.max(BURN.least * m, len * BURN.longer));
  B.cutT = 0.2; B.burstT = B.markT = 0; B.burstAt.copy(B.at.copy(_breath.from).addScaledVector(dir, len));
  for (const t of opened) B.contacts.opened(t);
  if (state.run && !state.run.sweepTold) { state.run.sweepTold = true; toastMini('KEEP TURNING · THE BEAM FOLLOWS YOUR AIM', 'good hint'); }
}
/** Once a frame, before the head is set on the aim (_breathTick). */
function _burnTick(dt) {
  const B = _burn;
  if (state.gameOver) { _burnStop(); return; }
  if (B.gather && !_fpOn) _aimDir(_breath.dir); // (he draws breath: his head goes where he looks)
  if (!(B.left > 0) || !(dt > 0)) return;
  const yaw = B.way.yaw, pitch = B.way.pitch;
  let went = 0;
  if (B.first !== _fpOn) { /* (the eyes went in or out while it burns: it goes out the way it points) */ }
  else if (B.first) { _fpMouth(B.from, _burnAim); went = turnBeam(B.way, _wayOf(_burnAim, B.want), dt, BURN.turn * 2); }
  else {
    _wayOf(_aimDir(_burnAim), B.want); B.want.yaw += B.off.yaw; B.want.pitch = THREE.MathUtils.clamp(B.want.pitch + B.off.pitch, -1.2, 0.9);
    went = turnBeam(B.way, B.want, dt);
  }
  if (!B.first) _mouthAt(B.from);
  const turned = wrapAngle(B.way.yaw - yaw), raised = B.way.pitch - pitch, n = Math.max(1, Math.min(6, Math.ceil(went / BURN.arc)));
  for (let i = 1; i <= n; i++) { _wayDir(yaw + turned * i / n, pitch + raised * i / n, B.dir); _burnAlong(dt / n); }
  _breath.dir.copy(B.dir);
  B.left -= dt;
  const s = B.atomic;
  if (s) s.pos.copy(B.at).divideScalar(MINI.k); // (the breath runs from his jaws to there, wherever they are)
  if (B.landed && (B.cutT -= dt) <= 0 && went > 0.01) { B.cutT = 0.2; _breathCuts(B.from, B.dir, B.len, 5 * MINI.k); }
  if (B.left <= 0) _burnStop();
}
/** What lies along B.dir now, dt s of it. */
function _burnAlong(dt) {
  const B = _burn, m = MINI.k, dir = B.dir;
  _burnRay.origin.copy(B.from); _burnRay.direction.copy(dir);
  let far = B.reach;
  if (dir.y < -1e-3) far = Math.min(far, B.from.y / -dir.y);
  const hit = atomicCoverQuery.nearest(world, _burnRay, far, true, 0.5), b = hit ? hit.building : null;
  if (hit) far = hit.distance;
  B.len = Math.max(1, far); B.at.copy(B.from).addScaledVector(dir, B.len);
  if (!B.landed) return;
  B.contacts.pass(dt); B.markT -= dt; B.burstT -= dt;
  if (b) {
    const fresh = B.contacts.first(b), share = B.contacts.under(b, dt);
    if (share > 0) {
      const before = b.hp, at = B.at.clone();
      b._ownBlow = world.time;
      b.damage(B.dmg * share, at, world);
      if (!B.atomic) { _bashLand(b, before); _bashFeel(); }
      if (fresh) _burnMark(at);
    }
  }
  for (const e of world.enemies) {
    if (e.dead) continue;
    const air = e.type === 'heli' || e.type === 'jet';
    _burnV.copy(e.root.position).sub(B.from); _burnV.y += e.aimY || (air ? 0 : 3);
    const along = _burnV.dot(dir);
    if (along < 0 || along > far + B.tube) continue;
    // (on the ground it is enough to stand under it: it hangs a few storeys over the street all the way to where it lands)
    _burnV.addScaledVector(dir, -along);
    if (!air && _burnV.y < 0) _burnV.y = Math.min(0, _burnV.y + 10 * m);
    if (_burnV.lengthSq() > B.tube * B.tube) continue;
    const fresh = B.contacts.first(e), share = B.contacts.under(e, dt, true);
    if (!(share > 0)) continue;
    e.damage(B.dmg * 0.7 * share, world);
    if (fresh) { _tmpV1.copy(e.root.position); _tmpV1.y += e.aimY || 3; world.spawnHitPulse(_tmpV1, state.monsterCfg.beam.color); }
  }
  // Gorrak's sets off lesser blasts along the way its end is drawn
  if (B.atomic && B.burstT <= 0 && B.at.distanceToSquared(B.burstAt) > (18 * m) ** 2) {
    B.burstT = 0.11; B.burstAt.copy(B.at);
    const at = B.at.clone(), W = _fxW();
    _fxDo(() => spawnPowerAccent(W, 'gorrak', 'impact', _fxP(at), 18)); // (in his own green: no plain orange explosions in the middle of it)
    const fx = vfx.spawn('beamImpact', { world: W, pos: _fxP(at), color: state.monsterCfg.beam.color });
    if (fx) world.effects.push(fx);
    if (!isMobile) audio.explosion(1);
    damageInRadius(at, 18 * m, state.monsterCfg.beam.damage * B.share.burst, true, false, 'atomic');
    waterImpact(world, at.x, at.z, 1.5 * _splashK(), 'beam');
  }
}
/** Where it bites into another building. */
function _burnMark(at) {
  const B = _burn;
  if (!B.atomic) world.spawnExplosion(at, 0.6 * _splashK()); else world.spawnHitPulse(at, state.monsterCfg.beam.color);
  if (B.atomic || B.markT > 0) return;
  B.markT = 0.12;
  const fx = vfx.spawn('beamImpact', { world: _fxW(), pos: _fxP(at), color: state.monsterCfg.variant === 'mecha' ? PLASMA : state.monsterCfg.beam.color });
  if (fx) world.effects.push(fx);
}
/** What was let go is swung round the mouth onto B.dir, and drawn out or in to where it lands. */
function _breathTurn() {
  const B = _breath, dir = _burn.dir, stretch = THREE.MathUtils.clamp(_burn.len / _burn.len0, 0.12, 5);
  for (const e of B.ride) {
    const o = !e.dead && e.mesh?.parent ? e.rides || e.mesh : null;
    if (!o) continue;
    if (e.rides) { // (a power's own frame: it stands at the mouth, +z along the beam)
      o.quaternion.setFromEuler(_burnE.set(-Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)), Math.atan2(dir.x, dir.z), 0, 'YXZ'));
      // (what runs along it, not the frame: arcs are struck from his shoulders by that, behind the mouth, and they went off backwards.
      // Mechra's is all at the muzzle)
      if (state.monsterCfg.variant !== 'mecha') for (const c of o.children) if (!c.isLight) c.scale.z = stretch;
      continue;
    }
    // (anything else: turned about the mouth by as much as the beam since it was last seen to)
    const was = e._sweptDir || (e._sweptDir = _burn.dir0.clone());
    _burnTurn.setFromUnitVectors(was, dir); was.copy(dir);
    _tmpV1.copy(B.from).add(B.moved).multiplyScalar(1 / miniOf(o));
    o.position.sub(_tmpV1).applyQuaternion(_burnTurn);
    if (e._beamLen) { // Mechra's plasma: laid along its own +z (powerVfx.js beam), or, without its pictures, a rod about its middle (vfx.js)
      if (o.isMesh) { o.position.setLength(e._beamLen * stretch / 2); o.scale.y = e._beamLen * stretch; } else o.scale.z = stretch;
    }
    o.position.add(_tmpV1); o.quaternion.premultiply(_burnTurn);
  }
}

function beginAtomicBreath(cfg) {
  const kaiju = state.kaiju;
  const origin = new THREE.Vector3();
  const aim = _aimDir(new THREE.Vector3());
  const dir = aim.clone();
  const ray = new THREE.Ray(origin, dir);
  let building, enemy;
  const damage = cfg.damage * playerMight();
  const sweeps = _sweeps(), share = sweeps ? _burnShare('breath') : null, along = new THREE.Vector3(); // (along: the way from the mouth to the reticle, which only the burn follows)
  let sent = null, shot = null; // (first person: where the eyes were as it left)
  const getMouth = (point) => {
    if (_fpOn && sent && sweeps) { _fpMouth(point, along); return; }
    if (_fpOn && sent) { point.copy(origin).add(_fpEye).sub(sent); return; }
    if (_fpOn) { _fpMouth(point, aim); dir.copy(aim); return; } // (the eyes may still move while it gathers)
    _mouthAt(point);
  };
  _burnStop();
  _breathAim(aim, 1.1);
  _burn.gather = sweeps;
  getMouth(origin);
  const m = MINI.k, range = _beamReach(ATOMIC_RANGE), mouthFx = m < 1 ? (point) => { getMouth(point); point.divideScalar(m); } : getMouth;

  shot = fireAtomicBreath(scene, _fxP(origin), dir, range / m, cfg.color, at => {
    if (state.gameOver || state.kaiju !== kaiju) return;
    const pos = at.clone().multiplyScalar(m), swung = share && _burn.atomic === shot, open = share ? share.open : 1;
    if (swung) { // (it has been drawn along since it left: what it lands on is what is there now)
      _burn.landed = true; _burn.left = BURN.hold; _burn.burstAt.copy(pos); _burn.burstT = 0.15;
      origin.copy(_burn.from); dir.copy(_burn.dir);
      const met = atomicCoverQuery.nearest(world, ray, origin.distanceTo(pos) + 2, true, .5);
      building = met ? met.building : null;
      _burn.contacts.opened(building); _burn.contacts.opened(enemy);
    }
    _breathCuts(origin, dir, origin.distanceTo(pos), 6 * m);
    if (building && !building.destroyed) { building._ownBlow = world.time; building.damage(damage * open, pos, world); }
    if (enemy && !enemy.dead) {
      _tmpV1.copy(enemy.root.position);
      _tmpV1.y += enemy.aimY || 3;
      if (_tmpV1.distanceToSquared(pos) <= (m < 1 ? 16 : 100)) enemy.damage(damage * open * (enemy === duel ? .55 : .7), world);
    }
    if (share) _atomicDetonate(pos, share.core, share.outer); else _atomicDetonate(pos);
  }, {
    kaijuRoot: kaiju.root, world: _fxW(), getMouth: mouthFx, follow: !!kaiju.glb, first: _fpOn, hold: sweeps ? BURN.hold : undefined, // (seen from behind its own teeth: thinner, or it is all there is to see)
    onRelease() {
      if (sweeps && !_fpOn) { _aimDir(aim); dir.copy(aim); } // (he may have turned while it gathered)
      getMouth(origin);
      if (!reducedCombatMotion) { _cast.punch = Math.max(_cast.punch, 0.6); _cast.punchT = 0; } // (the lens kicks as it leaves him)
      sent = _fpOn ? _fpEye.clone() : null;
      const target = _fpOn ? _fpTarget(range).enemy : _assistTarget(origin, aim, .25, range, false, .35);
      if (target) {
        dir.copy(target.root.position);
        dir.y += target.aimY || 3;
        dir.sub(origin).normalize();
        _breathAim(dir, 1.1);
      }
      if (sweeps) _breathAim(dir, 0.45 + BURN.hold);

      let distance = range;
      if (dir.y < -1e-3) distance = Math.min(distance, -origin.y / dir.y);
      const cover = atomicCoverQuery.nearest(world, ray, distance, true, .5);
      if (cover) {
        distance = cover.distance;
        building = cover.building;
      }
      for (const candidate of world.enemies) {
        if (candidate.dead) continue;
        _tmpV1.copy(candidate.root.position).sub(origin);
        _tmpV1.y += 3;
        const along = _tmpV1.dot(dir);
        if (along <= 0 || along >= distance) continue;
        const lateralSq = Math.max(0, _tmpV1.lengthSq() - along * along);
        if (lateralSq > (m < 1 ? 5 : 36)) continue;
        distance = along;
        enemy = candidate;
        building = null;
      }
      // The title match's rival: the same test around its chest, grown by its body
      if (_rival && !_rivalView.dead) {
        _tmpV1.copy(_rival.root.position).sub(origin);
        _tmpV1.y += _rivalView.aimY;
        const along = _tmpV1.dot(dir), tube = 6 + _rival.radius;
        if (along > 0 && along < distance && Math.max(0, _tmpV1.lengthSq() - along * along) <= tube * tube) {
          distance = along; enemy = _rivalView; building = null;
        }
      }
      world.shake(.3, .4);
      audio.beam();
      if (sweeps) { _breath.from.copy(origin); _burn.from.copy(origin); _burnStart(dir, distance, range, 6 * (m < 1 ? 0.3 : 1), damage, [], shot); }
      return { origin: _fxP(origin), dir, distance: distance / m };
    },
  });
  audio.atomicCharge?.();
}

/** Gorrak's ultimate, what leaves his jaws: his breath twice as wide, down into the street ATOMIC_AHEAD in front of him, and
 *  the atomic cloud where it lands. For the eye only: the damage was dealt round him and along his aim as he let go (fireUltimate). */
const ATOMIC_AHEAD = 78;
function _ultimateBreath(center, aim, color) {
  const m = MINI.k, kaiju = state.kaiju, first = _fpOn, from = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(aim.x, 0, aim.z).normalize().multiplyScalar(ATOMIC_AHEAD * m).add(center).setY(0.5 * m).divideScalar(m); // (in the measure of its effects)
  const getMouth = (p) => { if (first) _fpMouth(p, way); else _mouthAt(p); p.divideScalar(m); };
  const shot = () => { getMouth(from); const distance = way.subVectors(to, from).length(); way.divideScalar(distance); return { origin: from, dir: way, distance }; };
  const { distance } = shot();
  _breathAim(way, 1.25);
  fireAtomicBreath(scene, from, way, distance, color, (p) => {
    if (state.gameOver || state.kaiju !== kaiju) return;
    world.bend(p.clone().multiplyScalar(m), 80 * m, 0.022, 1.0);
    world.shake(2.0, 0.9);
    waterImpact(world, p.x * m, p.z * m, 3 * _splashK(), 'ult');
  }, { kaijuRoot: kaiju.root, world: _fxW(), getMouth, follow: !first && !!kaiju.glb, first, onRelease: shot, charge: 0.16, quick: 0.13, hold: 0.95, girth: 1.9, blast: 1.9, tall: 0.74, reach: 24 }); // (its front ends where the blast does, 97 u from his feet)
}

// ---- A power as the kaiju's own act, not only what leaves its mouth: its body glows in the
// power's colour as it casts (look.js setKaijuGlow, the rim-weighted emissive the title
// matches use), energy gathers at its head, and the lens kicks on the release (the film
// pass's fringe and vignette, back to rest within a third of a second). With a full rage
// bar the body keeps a slow pulse of the ultimate's colour: the power is ready.
// (glows toned down a third: the body flashed white under the bloom)
const _CAST = {
  beam: { glow: 0.4, hold: 0.35, fade: 0.7, gather: 0.35, punch: 0.5 },
  roar: { glow: 0.36, hold: 0.45, fade: 0.8, gather: 0, punch: 0.6 },
  charge: { glow: 0.46, hold: 0.3, fade: 0.6, gather: 0, punch: 0.8 },
  ult: { glow: 0.66, hold: 1.0, fade: 1.6, gather: 0.55, punch: 1.6 },
  atomic: { glow: 0.5, rise: 0.38, hold: 0.95, fade: 0.6, gather: 0.4, punch: 0 }, // (Gorrak's breath: he heats up with his spikes, atomicBlast.js, and glows while it burns)
};
const _cast = { hex: 0, peak: 0, t: 0, rise: 0.1, hold: 0, fade: 0, shown: 0, shownHex: -1, punch: 0, punchT: 0, ca0: null, vig0: null, clock: 0 };
function castPresence(kind, colorHex) {
  const his = state.monsterCfg?.variant === 'gorrak', c = his && kind === 'beam' ? _CAST.atomic : _CAST[kind];
  if (!c || !state.kaiju) return;
  if (his) colorHex = state.monsterCfg.beam.color; // (one fire in him: his roar lit him red and his tail yellow, over green effects)
  _cast.hex = colorHex; _cast.peak = c.glow; _cast.t = 0; _cast.rise = c.rise || 0.1; _cast.hold = c.hold; _cast.fade = c.fade;
  if (c.gather && state.kaiju.head) {
    const src = _fpOn ? _fpMouthObj : state.kaiju.glb?.mouth || state.kaiju.head;
    _fxW().spawnKaijuCharge(MINI.k < 1 ? { getWorldPosition: (v) => src.getWorldPosition(v).divideScalar(MINI_SIZE) } : src, c.gather, colorHex, true);
  }
  // (a still frame for those who ask for less motion: the glow stays, the lens does not kick)
  if (!reducedCombatMotion && c.punch > _cast.punch) { _cast.punch = c.punch; _cast.punchT = 0; }
}
/** The run is over: nothing ticks the glow and the lens any more, so they are put back now. */
function _castEnd() {
  const U = window.__cinePass && window.__cinePass.uniforms;
  if (_cast.punch > 0 && U && U.ca && U.vignette && _cast.ca0 !== null) { U.ca.value = _cast.ca0; U.vignette.value = _cast.vig0; }
  _cast.punch = _cast.peak = 0;
  if (_cast.shown && state.kaiju && !wrestling) { _cast.shown = 0; setKaijuGlow(state.kaiju.root, _cast.hex, 0); }
}
function updateCastPresence(dt) {
  const k = state.kaiju;
  _cast.clock += dt;
  if (k && k.root && !wrestling) { // (a title match drives the glow itself: wrestling/vfx.js)
    let g = 0, hex = _cast.hex;
    if (_cast.peak > 0) {
      _cast.t += dt;
      const r = _cast.rise, u = _cast.t < r ? _cast.t / r : _cast.t < r + _cast.hold ? 1 : 1 - (_cast.t - r - _cast.hold) / _cast.fade;
      if (u <= 0) _cast.peak = 0; else g = _cast.peak * u;
    }
    if (!lone && state.rage >= 100 && !(state.cooldowns.ult > 0) && state.monsterCfg && !_powerAsleep('ult')) {
      const ready = 0.13 + 0.07 * Math.sin(_cast.clock * 3.2);
      if (ready > g) { g = ready; hex = state.monsterCfg.beam.glow ?? state.monsterCfg.beam.color; }
    }
    g = Math.round(g * 50) / 50;
    if (g !== _cast.shown || (g > 0 && hex !== _cast.shownHex)) { _cast.shown = g; _cast.shownHex = hex; setKaijuGlow(k.root, hex, _fpOn ? g * 0.3 : g); } // (its own arms, close to the eye, are mostly edge)
  }
  const U = window.__cinePass && window.__cinePass.uniforms;
  if (U && U.ca && U.vignette) {
    if (_cast.ca0 === null) { _cast.ca0 = U.ca.value; _cast.vig0 = U.vignette.value; }
    if (_cast.punch > 0) {
      _cast.punchT += dt;
      const u = Math.max(0, 1 - _cast.punchT / 0.32), e = u * u * _cast.punch;
      U.ca.value = _cast.ca0 * (1 + 3.5 * e); U.vignette.value = _cast.vig0 + 0.1 * e;
      if (u <= 0) { _cast.punch = 0; U.ca.value = _cast.ca0; U.vignette.value = _cast.vig0; }
    }
  } else _cast.punch = 0;
}

const PLASMA = 0xff4c16; // Mechra's cannon: red-orange (its card's pink on a blue sky was a stripe of chalk)
/** What lies in the way of a breath is cut through: the last of its way, where it is low enough to meet a heap. */
function _breathCuts(origin, dir, dist, r = 5) {
  if (!world.strikeWreck || onlineSession) return;
  const y = Math.max(0, origin.y + dir.y * dist), low = 11;
  if (y > low) return;
  const back = Math.min(dist, 45, dir.y < -1e-3 ? (low - y) / -dir.y : 45), l = Math.hypot(dir.x, dir.z) || 1, x = origin.x + dir.x * dist, z = origin.z + dir.z * dist;
  world.strikeWreck(x, y, z, r, 1, dir.x / l, dir.z / l, false, [x - dir.x * back, z - dir.z * back]);
}
function fireBeam() {
  if (onlineSession?.seat === 1) return onlineSession.queuePower('beam');
  if (!challengePowerAllowed('beam') || _powerAsleep('beam')) return;
  if (lone || (wrestling && wrestling.locked(wrestling.player))) return;
  const cfg = state.monsterCfg.beam;
  if (state.rage < cfg.cost || state.cooldowns.beam > 0) return;
  state.rage -= cfg.cost;
  achievements.havoc('power', 'beam');
  const variant = state.monsterCfg.variant;
  const profile = KAIJU_POWERS[variant];
  // Gorrak's breath ends in an atomic detonation: a longer recharge
  const atomic = variant === 'gorrak';
  state.cooldowns.beam = atomic ? 6.0 : 4.0;
  castPresence('beam', variant === 'mecha' ? PLASMA : cfg.glow ?? cfg.color);

  state._beamStanceT = 0.6; // pose: head leans forward, jaw opens
  _beamView.left = atomic ? _sweeps() ? 0.8 + BURN.hold : 1.5 : 0.85;
  // The head goes out over the aim and stays on it while the beam burns (kaijuActs.js; the models' own casts swung it
  // away, and the beam hung in the air beside it)
  if (state.kaiju.glb && !playAct(state.kaiju.glb, atomic ? 'h_breath' : 'h_beam', 0.08, { commit: atomic ? 1.25 : 0.95 })) {
    const v = state.monsterCfg.variant;
    const anim = v === 'tridon' ? 'cast1' : v === 'mecha' ? 'cast1' : 'skill1';
    kaijuOneShot([anim, 'skill1'], 0.15, 1.3, { commit: 0.6 });
  }
  if (atomic) {
    beginAtomicBreath(cfg);
    return;
  }
  // direction = camera forward, biased horizontally toward enemies; from where the mouth is in that pose
  if (_fpOn) _fpMouth(_beamOrigin, _beamDir);
  else { _aimDir(_beamDir); _breathFrom(_beamOrigin); }

  const m = MINI.k, W = _fxW(), length = _beamReach(profile?.range ?? 260), tubeR = m < 1 ? 1.8 : profile?.width ?? 6; // (the tube that hits: a small beam still finds what it is aimed at)
  // Snap onto an enemy near the aim (horizontal angle only): ground units
  // within ~20 deg (they sit far below the beam's pitch and are small),
  // air units within ~14 deg. The snapped target is hit directly below,
  // not via the tube test, so a snap can't visually connect yet miss.
  // (first person aims for itself: only what the reticle is on)
  const tgt = _fpOn ? _fpTarget(length).enemy : _assistTarget(_beamOrigin, _beamDir, 0.25, length, false, 0.35);
  if (tgt) {
    _tmpV1.copy(tgt.root.position); _tmpV1.y += tgt.aimY || 3; // (a kaiju-sized target: its chest)
    _beamDir.subVectors(_tmpV1, _beamOrigin).normalize();
  }
  _burnStop();
  _breathAim(_beamDir, 0.85);

  world.shake(0.3, 0.4);
  audio.beam();

  // Hit detection along ray -- single raycast against the global body IM
  _beamRay.set(_beamOrigin, _beamDir);
  _beamRay.near = 0.5; _beamRay.far = length;
  const might = cfg.damage * playerMight(), sweeps = _sweeps(), beamDmg = sweeps ? might * _burnShare('beam').open : might, opened = []; // (the rest of it as it burns: _burnTick)
  // The beam stops at the NEAREST building, whether it's an instance in
  // bodiesIM (procedural) or a GLB tower (customMesh, not in bodiesIM, so
  // tested via its footprint AABB). Exactly one building takes the hit,
  // so nothing can be damaged twice by one shot.
  let impactDist = length;
  let hitB = null;
  const groundDist = _beamDir.y < -1e-3 ? -_beamOrigin.y / _beamDir.y : Infinity;
  if (world.bodiesIM) {
    const hits = _beamRay.intersectObject(world.bodiesIM, false);
    for (let hi = 0; hi < hits.length; hi++) {
      const h = hits[hi];
      const b = world.buildings[h.instanceId];
      if (!b || b.destroyed) continue;
      impactDist = h.distance; hitB = b; _beamImpact.copy(h.point);
      break;
    }
  }
  const nearestGLB = _rayNearestGLBBuilding(_beamRay.ray, impactDist, _beamBoxHit);
  if (nearestGLB) { hitB = nearestGLB.b; impactDist = nearestGLB.d; _beamImpact.copy(_beamBoxHit); }
  if (profile && groundDist > 0 && groundDist < impactDist) {
    hitB = null;
    impactDist = groundDist;
    _beamImpact.copy(_beamOrigin).addScaledVector(_beamDir, groundDist).setY(0);
  }
  if (hitB) {
    const hp = _beamImpact.clone();
    const before = hitB.hp;
    hitB.damage(beamDmg, hp, world);
    _bashLand(hitB, before); _bashFeel();
    opened.push(hitB);
    world.spawnExplosion(hp, 0.8 * _splashK());
    if (!profile) _fxDo(() => spawnPowerAccent(W, variant, 'impact', _fxP(hp), 16));
    // Variant-specific impact signature at the hit point
    if (variant === 'mecha') {
      // Plasma cannon: secondary explosion ring for double-impact
      W.spawnShockwave(_fxP(hp.clone().setY(0.3)), PLASMA, 14);
    } else if (variant === 'tridon') {
      // Final lightning crack from origin to hit point
      world.effects.push(makeChainLightning(W, _fxP(_beamOrigin), _fxP(hp), cfg.color, 0.3));
    }
  }
  if (groundDist > 0 && groundDist < impactDist) {
    impactDist = groundDist;
    _beamImpact.copy(_beamOrigin).addScaledVector(_beamDir, groundDist).setY(0);
  }
  const visualLength = Math.max(1, impactDist);
  _breathCuts(_beamOrigin, _beamDir, impactDist, Math.max(5, profile?.width ?? 5) * m);
  const ridePowers = liveKaijuPowers().length, rideEffects = world.effects.length;
  if (profile) {
    W.spawnKaijuPower(state.monsterCfg, 'beam', _fxP(_beamOrigin), { direction: _beamDir, extent: visualLength / m });
  }
  if (variant === 'mecha') { W.spawnBeam(_fxP(_beamOrigin), _beamDir, visualLength / m, PLASMA, 0xffb060); world.effects[world.effects.length - 1]._beamLen = visualLength / m; }
  if (!profile) _fxDo(() => spawnPowerAccent(W, variant, 'beam', _fxP(_beamOrigin), visualLength / m, _beamDir)); // (the original's own extra layers)
  // Per-variant beam signature: a few extras spawned alongside the beam.
  if (variant === 'tridon') {
    // (the braid, and the forks it throws at the street: ORIGINALS.tridon.beam. Here: two arcs in from the shoulders, which
    //  keep it readable from the chase camera)
    const right = _tmpV1.crossVectors(_beamDir, THREE.Object3D.DEFAULT_UP).normalize().clone();
    const up2 = new THREE.Vector3().crossVectors(right, _beamDir).normalize();
    for (const side of [-1, 1]) {
      const wing = _beamOrigin.clone()
        .addScaledVector(right, side * 11 * m).addScaledVector(up2, 4 * m).addScaledVector(_beamDir, -2 * m);
      const meet = _beamOrigin.clone().addScaledVector(_beamDir, Math.min(visualLength, (32 + Math.random() * 15) * m));
      world.effects.push(makeChainLightning(W, _fxP(wing), _fxP(meet), cfg.color, 0.7, 10));
    }
  }
  _breathRide(_beamOrigin, ridePowers, rideEffects);

  if (impactDist < length) {
    if (_beamImpact.y < 1.5) waterImpact(world, _beamImpact.x, _beamImpact.z, 2 * _splashK(), 'beam');
    if (profile) W.spawnKaijuPower(state.monsterCfg, 'impact', _fxP(_beamImpact), { extent: profile.width * 2 });
    else if (!hitB || impactDist === groundDist) _fxDo(() => spawnPowerAccent(W, variant, 'impact', _fxP(_beamImpact), 16));
    const fx = vfx.spawn('beamImpact', { world: W, pos: _fxP(_beamImpact.clone()), color: variant === 'mecha' ? PLASMA : cfg.color });
    if (fx) world.effects.push(fx);
    else world.spawnHitPulse(_beamImpact.clone(), cfg.color);
  }
  if (tgt && !tgt.dead) {
    _tmpV1.copy(tgt.root.position); _tmpV1.y += tgt.aimY || 4;
    if (_tmpV1.distanceTo(_beamOrigin) <= impactDist) { // (what stands behind the building that stopped it is not hit)
      tgt.damage(beamDmg * 0.7, world);
      opened.push(tgt);
      world.spawnExplosion(_tmpV1, 0.7 * _splashK());
    }
  }
  // Enemy hits along beam (sphere check; uses module-level scratch vectors)
  for (const e of world.enemies) {
    if (e.dead || e === tgt) continue;
    _tmpV1.copy(e.root.position); _tmpV1.y += 4;
    _tmpV2.copy(_tmpV1).sub(_beamOrigin);
    const along = _tmpV2.dot(_beamDir);
    if (along < 0 || along > impactDist) continue;
    _tmpV3.copy(_beamOrigin).addScaledVector(_beamDir, along);
    const distSq = _tmpV3.distanceToSquared(_tmpV1);
    if (distSq < tubeR ** 2) {
      opened.push(e);
      e.damage(beamDmg * 0.7, world);
      world.spawnExplosion(_tmpV1, 0.7 * _splashK());
    }
  }
  // The rival kaiju, when the aim didn't snap to it: the same tube around its chest, grown by its body
  if (_rival && tgt !== _rivalView && !_rivalView.dead) {
    _tmpV1.copy(_rival.root.position); _tmpV1.y += _rivalView.aimY;
    const along = _tmpV2.copy(_tmpV1).sub(_beamOrigin).dot(_beamDir);
    const tube = (profile?.width ?? 6) + _rival.radius;
    if (along > 0 && along < impactDist && _tmpV3.copy(_beamOrigin).addScaledVector(_beamDir, along).distanceToSquared(_tmpV1) < tube * tube) {
      _rivalView.damage(beamDmg * 0.7, world);
      world.spawnExplosion(_tmpV1, 0.7 * _splashK());
    }
  }
  if (sweeps) _burnStart(_beamDir, visualLength, length, tubeR, might, opened);
}

function fireRoar() {
  if (onlineSession?.seat === 1) return onlineSession.queuePower('roar');
  if (!challengePowerAllowed('roar') || _powerAsleep('roar')) return;
  if (lone || (wrestling && wrestling.locked(wrestling.player))) return;
  const cfg = state.monsterCfg.roar;
  const variant = state.monsterCfg.variant;
  const profile = KAIJU_POWERS[variant];
  if (state.rage < cfg.cost || state.cooldowns.roar > 0) return;
  state.rage -= cfg.cost;
  achievements.havoc('power', 'roar');
  state.cooldowns.roar = 5.0;
  castPresence('roar', cfg.color);
  state._roarStanceT = 0.7; // pose: head tilts BACK, jaw wide open
  if (state.kaiju.glb && !playAct(state.kaiju.glb, state.monsterKey === 'santa' ? 'h_hoho' : 'h_roar', 0.08, { commit: 0.8 })) {
    const v = state.monsterCfg.variant;
    const anim = profile ? 'skill2' : v === 'tridon' || v === 'mecha' ? 'cast2' : 'tantrum';
    kaijuOneShot([anim, 'skill2'], 0.15, 1.2, { commit: 0.7 });
  }

  const center = state.kaiju.root.position.clone(), m = MINI.k, W = _fxW();
  if (state._stompJumpT > 0) center.y = 0; // (in the middle of a stomp's leap: it is the street that answers, not the air under it)
  if (!W.spawnKaijuPower(state.monsterCfg, 'roar', _fxP(center), { extent: cfg.radius })) {
    W.spawnShockwave(_fxP(center), cfg.color, cfg.radius);
    _fxDo(() => spawnPowerAccent(W, variant, 'roar', _fxP(center), cfg.radius));
  }
  world.shake(0.8, 0.5);
  const roarR = cfg.radius * m * (state.upgrades.stunRoar ? 1.4 : 1);
  damageInRadius(center, roarR, cfg.damage, true, false, 'roar');
  if (state.upgrades.stunRoar) {
    W.spawnShockwave(_fxP(center), 0xc9a2ff, roarR / m);
    for (const e of world.enemies) {
      if (e.dead || e.type === 'boss' || e === duel) continue;
      if (Math.hypot(e.root.position.x - center.x, e.root.position.z - center.z) <= roarR) e._stunT = 3;
    }
  }
  audio.roar();

  // Universal "this is literally a roar" visuals: head-locked breath cone
  // pointing where the camera looks, plus 3 expanding pressure rings so it
  // reads as a sonic blast even from a distance.
  const roarHeadPos = new THREE.Vector3();
  if (_fpOn || !state.kaiju.glb) state.kaiju.head.getWorldPosition(roarHeadPos); else _breathFrom(roarHeadPos);
  const roarDir = new THREE.Vector3(Math.sin(state.yaw), 0.05, Math.cos(state.yaw));
  if (!profile && variant !== 'mecha') {
    world.effects.push(makeSoundWaveRings(W, _fxP(roarHeadPos), cfg.color, 3, cfg.radius * 0.95, 1.4));
    world.effects.push(makeBreathCone(W, _fxP(roarHeadPos), roarDir, 45, cfg.color, 0.8));
  }

  // Per-variant signature VFX layered on top of the shared shockwave.
  if (variant === 'gorrak') {
    // PRIMAL ROAR: thick brown dust burst kicked up around the kaiju
    world.effects.push(makeDustBurst(W, _fxP(center), cfg.radius * 0.4, 14));
  } else if (variant === 'tridon') {
    // STORM CRY: chain lightning to every enemy in the radius, one after the other.
    // (what strikes the ground round it comes out of the storm: ORIGINALS.tridon.storm)
    let arcs = 0;
    for (const e of world.enemies) {
      if (e.dead || arcs > 10) continue;
      const ep = e.root.position.clone();
      const dx = ep.x - center.x, dz = ep.z - center.z;
      if (dx * dx + dz * dz > (cfg.radius * m) ** 2) continue;
      ep.y += 4;
      later(arcs * 0.04, () => world.effects.push(makeChainLightning(W, _fxP(roarHeadPos), _fxP(ep), cfg.color, 0.4)));
      arcs++;
    }
  } else if (variant === 'mecha') {
    // MISSILE BARRAGE: 8 missiles arcing outward, each exploding on impact.
    makeMissileSwarm(W, _fxP(roarHeadPos.clone().setY(Math.max(12 * m, roarHeadPos.y * .7))), cfg.radius, 8);
    // Visible launch flash at the kaiju so the player sees the source
    world.effects.push(makeMissileLaunchFlash(W, _fxP(roarHeadPos)));
  }
}

function fireCharge() {
  if (onlineSession?.seat === 1) return onlineSession.queuePower('charge');
  if (!challengePowerAllowed('charge') || _powerAsleep('charge')) return;
  if (lone || (wrestling && wrestling.locked(wrestling.player))) return;
  if (_climbLeap(true)) return;
  const cfg = state.monsterCfg.charge;
  const variant = state.monsterCfg.variant;
  const profile = KAIJU_POWERS[variant];
  if (state.rage < cfg.cost || state.cooldowns.charge > 0) return;
  state.rage -= cfg.cost;
  achievements.havoc('power', 'charge');
  state.cooldowns.charge = 6.0;
  castPresence('charge', state.monsterCfg.charge.color);
  state._chargeStanceT = 0.45; // pose: deep forward lean, head down
  if (state.kaiju.glb && !playAct(state.kaiju.glb, variant === 'gorrak' ? 'h_sweep' : 'h_dash', 0.07, { commit: 0.8 })) {
    const v = state.monsterCfg.variant;
    const anim = profile || v === 'tridon' || v === 'mecha' ? 'skill3' : 'stomp';
    kaijuOneShot([anim, 'stomp'], 0.15, 1.2, { commit: 0.45 });
  }

  const startPos = state.kaiju.root.position.clone(), m = MINI.k, W = _fxW();
  const forward = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));

  // GORRAK TAIL SWEEP -- doesn't dash. Plants and whips tail in a 180 arc,
  // damaging everything the tail tip passes through. Animation is driven
  // by _tailSwingT in updateKaijuAnim; that function also samples the tail
  // tip's world position each frame and applies damage along its path.
  if (variant === 'gorrak') {
    if (state.kaiju.glb) {
      // GLB model: he plants his feet and turns his whole body through the lash (updatePlayer: sweepTurn), and what is
      // behind him is hit as the tail comes round (it all went off on the press, round a tail that hung still)
      state._sweep = { t: 0, yaw: state.yaw, hit: false };
      later(SWEEP.wind, () => {
        const S = state._sweep, k = state.kaiju;
        if (!S || !k) return;
        const at = k.root.position, f = _fwd.set(Math.sin(S.yaw), 0, Math.cos(S.yaw));
        _fxDo(() => spawnPowerAccent(W, variant, 'charge', _fxP(at), 25 * POWER_RADIUS, f));
      });
      later(SWEEP.wind + SWEEP.whip * 0.5, () => {
        const S = state._sweep, k = state.kaiju;
        if (!S || !k) return;
        const sweepCenter = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw)).multiplyScalar(-11 * m).add(k.root.position);
        damageInRadius(sweepCenter, 25 * POWER_RADIUS * m, cfg.damage, false, false, 'charge');
        W.spawnShockwave(_fxP(sweepCenter), cfg.color, 28 * POWER_RADIUS);
        world.shake(0.8, 0.4);
      });
    } else {
      state._tailSwingT     = 0.75;
      state._tailSwingD     = 0.75;
      state._tailSwingDir   = Math.random() < 0.5 ? 1 : -1;
      state._tailSwingArcSpawned = false;
    }
    audio.charge();
    return;
  }

  // Other variants DASH forward.
  const dash = (profile?.dash ?? 32) * m;
  const rootPos = state.kaiju.root.position;
  if (profile) {
    const steps = Math.ceil(dash / (6 * m));
    const bounds = world.bounds;
    for (let i = 0; i < steps; i++) {
      rootPos.addScaledVector(forward, dash / steps);
      if (bounds) {
        rootPos.x = THREE.MathUtils.clamp(rootPos.x, bounds.minX, bounds.maxX);
        rootPos.z = THREE.MathUtils.clamp(rootPos.z, bounds.minZ, bounds.maxZ);
      }
      // (as walking does it: what a step flattens it runs down, and the holes it has made are open to it)
      const hit = resolveBuildingCollisions(rootPos, .5 / steps);
      if (hit && !hit.destroyed) break;
    }
  } else {
    rootPos.addScaledVector(forward, dash);
    resolveBuildingCollisions(rootPos, 0.5);
    const bd = world.bounds;
    if (bd) { rootPos.x = THREE.MathUtils.clamp(rootPos.x, bd.minX, bd.maxX); rootPos.z = THREE.MathUtils.clamp(rootPos.z, bd.minZ, bd.maxZ); }
  }
  const endPos = state.kaiju.root.position.clone();
  if (state._stompJumpT > 0) startPos.y = endPos.y = 0; // (its trail and its blow lie on the street)
  // The way is clear and its end known: the body now covers it on its feet (_dashTick; it used to be there on the next
  // frame, and then ran on the spot). What it runs into is hit as it gets there.
  const cone = profile ? startPos.clone().lerp(endPos, .53) : startPos.clone().addScaledVector(forward, 17 * m);
  _dashStart(startPos, endPos, {
    mid: () => damageInRadius(cone, (profile ? profile.impact : 28 * POWER_RADIUS) * m, cfg.damage, false, false, 'charge'),
    end: () => {
      W.spawnShockwave(_fxP(endPos), cfg.color, profile?.impact ?? 32 * POWER_RADIUS);
      world.shake(0.7, 0.4);
      damageInRadius(endPos, (profile ? profile.impact * .9 : 25 * POWER_RADIUS) * m, cfg.damage * 0.5, false, false, 'charge');
      if (profile) W.spawnKaijuPower(state.monsterCfg, 'impact', _fxP(endPos), { extent: profile.impact });
      // (THUNDER SLAM: what comes down on him where he stops is kaijuPowers.js ORIGINALS.tridon.charge. Three wing beats on top of it
      //  lay round his feet as rings)
    },
  });
  audio.charge();

  // Universal motion read: 10 wind streaks fanning forward from the dash
  // start so the player sees the impact direction even from behind.
  const streakOrigin = startPos.clone(); streakOrigin.y += 11 * m;
  if (profile) {
    const path = endPos.clone().sub(startPos);
    W.spawnKaijuPower(state.monsterCfg, 'charge', _fxP(startPos), { direction: path, extent: Math.max(8, path.length() / m) });
  } else {
    world.effects.push(makeWindStreaks(W, _fxP(streakOrigin), forward, 0xffffff, 10));
    const path = endPos.clone().sub(startPos);
    if (path.length() > 4 * m) _fxDo(() => spawnPowerAccent(W, variant, 'charge', _fxP(startPos), path.length() / m, path));
  }

  // Per-variant signature trail
  if (variant === 'mecha') {
    // ROCKET DASH: blue afterburner cone behind the dash path
    const trail = makeAfterburnerTrail(W, _fxP(startPos), _fxP(endPos), cfg.color);
    if (trail) world.effects.push(trail);
  }
}

// ---- the charge's run ----
/** Run the player from a to b (the ground between is already clear); on.mid() on the way, on.end() there. */
function _dashStart(a, b, on) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  state._dash = { x: a.x, z: a.z, dx: len > .01 ? dx / len : Math.sin(state.yaw), dz: len > .01 ? dz / len : Math.cos(state.yaw), len, s: 0, on, end: b, skid: false };
  state.kaiju.root.position.x = a.x; state.kaiju.root.position.z = a.z;
  state.vel.set(0, 0, 0);
}
function _dashTick(k, dt) {
  const D = state._dash, left = D.len - D.s, m = MINI.k;
  if (left < DASH.brake * m && !D.skid) { D.skid = true; if (!(state._stompJumpT > 0)) playAct(k.glb, 'h_skid', 0.09, { commit: 0.34 }); } // (in the air of a stomp there is nothing to skid on)
  D.s = Math.min(D.len, D.s + (DASH.stop + (DASH.speed - DASH.stop) * Math.min(1, left / (DASH.brake * m))) * m * dt);
  const p = k.root.position, x = p.x = D.x + D.dx * D.s, z = p.z = D.z + D.dz * D.s;
  resolveBigEnemyCollisions(p);
  resolveRivalCollision(p);
  if (p.x !== x || p.z !== z) { D.len = D.s; D.end.x = p.x; D.end.z = p.z; } // (a war mech, the boss: it ends against them)
  if (D.on.mid && D.s >= D.len * .4) { const f = D.on.mid; D.on.mid = null; f(); }
  if (D.s < D.len) return;
  state._dash = null;
  state.vel.set(D.dx * DASH.stop * m, 0, D.dz * DASH.stop * m); // (what is left of it runs out over the skid)
  D.on.end();
  if (p.y < 1 && D.len > 6 * m) groundSkid(world, p.x - D.dx * D.len, p.z - D.dz * D.len, p.x, p.z, m);
  if (!waterImpact(world, p.x, p.z, _splashK(), 'stomp')) world.effects.push(makeDustBurst(_fxW(), _fxP(p), 12, 8));
}

function fireStomp() {
  if (onlineSession?.seat === 1) return onlineSession.queuePower('stomp');
  if (!challengePowerAllowed('stomp') || _powerAsleep('stomp')) return;
  if (lone || (wrestling && wrestling.locked(wrestling.player))) return;
  if (_climbLeap(false)) return;
  if (state.rage < 15 || state.cooldowns.stomp > 0) return;
  state.rage -= 15;
  achievements.havoc('power', 'stomp');
  state.cooldowns.stomp = _paced() ? 3 : 1.5; // (in a run: twice a second and a half, for 15 rage, was the quickest way through a city)
  // Begin a JUMP. The actual ground impact (shockwave + AOE damage) fires
  // at the apex's down-leg in updateKaijuAnim when the jump phase lands.
  // _stompJumpT is total airtime, _stompJumpD is total airtime (constant
  // for normalizing) and _stompImpacted prevents double-impact.
  state._stompJumpT = LEAP.land;
  state._stompJumpD = LEAP.land;
  state._stompImpacted = false;
  // (LEAP: down for 0.08 s, off the ground, and down again at 0.55. The models' jump clips have a leap of their own of up
  // to 38 u and were squeezed to a second: on top of this one the body blinked to twice the height, upside down)
  if (!playAct(state.kaiju.glb, 'h_leap', 0.05, { commit: 0.78 }) && !kaijuOneShot(['jump'], 0.1, 1, { duration: 1.0 })) {
    kaijuOneShot(['stomp'], 0.1, 2.2, { commit: 0.9 });
  }
  audio.charge && audio.charge(); // launch whoosh
  // (and what its feet kick up as they leave the ground)
  if (state.kaiju) { const p = state.kaiju.root.position.clone().setY(0); later(LEAP.crouch, () => { if (!waterImpact(world, p.x, p.z, _splashK(), 'stomp')) _fxW().spawnDustBurst(_fxP(p), 11, 10); }); }
}

// Aftershock (upgrade): a second, wider ring half a second after a stomp lands
function _aftershock(pos) {
  if (!state.upgrades.aftershock) return;
  const at = pos.clone();
  later(0.45, () => {
    _fxW().spawnShockwave(_fxP(at), 0xffb347, 60 * POWER_RADIUS);
    world.shake(0.7, 0.35);
    damageInRadius(at, 60 * POWER_RADIUS * MINI.k, 130, true, false, 'stomp');
  });
}

const ULT_REST = { run: 40, else: 20 }; // s
function fireUltimate() {
  if (onlineSession?.seat === 1) return onlineSession.queuePower('ult');
  if (!challengePowerAllowed('ult') || _powerAsleep('ult')) return;
  if (lone || (wrestling && wrestling.locked(wrestling.player))) return;
  if (state.rage < 100 || state.cooldowns.ult > 0) return;
  state.rage = 0;
  achievements.havoc('power', 'ult');
  if (state.kaiju) { const p = state.kaiju.root.position; kcam.moment('ultimate', p.x, 16, p.z, 1.4, (state.monsterCfg?.ultimateName || 'ULTIMATE').toUpperCase()); }
  // Long cooldown to keep ultimates as a real moment of power instead
  // of a spammable spell. The HUD power bar already shows the countdown
  // generically from state.cooldowns[id].
  state.cooldowns.ult = _paced() ? ULT_REST.run : ULT_REST.else;
  castPresence('ult', state.monsterCfg.variant === 'mecha' ? PLASMA : state.monsterCfg.beam.glow ?? state.monsterCfg.beam.color);
  state._announcedUlt = false;
  const cfg = state.monsterCfg;
  const profile = KAIJU_POWERS[cfg.variant];
  toast('ULTIMATE UNLEASHED!', 'good');
  showMessage(cfg.ultimateName || '!!! KAIJU FURY !!!', 1.4);
  audio.ult();
  // (every model's own was somebody else's clip: two of them threw a backflip and got up off their backs)
  if (state.kaiju.glb && !playAct(state.kaiju.glb, 'h_ult', 0.1, { commit: 1.1 })) {
    const v = state.monsterCfg.variant;
    const anim = profile || v === 'tridon' || v === 'mecha' ? 'cast3' : 'stomp2';
    kaijuOneShot([anim, 'stomp', 'skill2'], 0.1, 1.2, { commit: 1.0 });
  }
  slowMo(0.45, 0.5);

  const origin = new THREE.Vector3(), m = MINI.k, W = _fxW(), R = 130 * POWER_RADIUS, far = _beamReach(360);
  const dir = _aimDir(new THREE.Vector3());
  if (_fpOn || !state.kaiju.glb) { state.kaiju.head.getWorldPosition(origin); origin.addScaledVector(dir, 7.0 * m); }
  else _breathFrom(origin);

  world.shake(2.5, 1.4);
  const center = state.kaiju.root.position.clone();
  if (state._stompJumpT > 0) center.y = 0;
  damageInRadius(center, (profile?.ult ?? R) * m, 250, true, false, 'ult');
  waterImpact(world, center.x, center.z, 3 * _splashK(), 'ult');
  if (profile) {
    const surface = center.clone().setY(Math.max(.3 * m, center.y));
    W.spawnKaijuPower(cfg, 'ult', _fxP(surface), { extent: profile.ult }); // (its own shockwave, on its own beat)
    return;
  }

  // (what the blast leaves behind for a few seconds: embers, sparks, small fires, haze)
  _fxDo(() => spawnPowerAftermath(W, cfg.variant, _fxP(center), R));
  if (cfg.variant === 'gorrak') {
    // ATOMIC DEVASTATION. Round his own feet the street goes up as far as the blast reaches (spawnPowerAftermath above:
    // kaijuPowers.js ORIGINALS), his back blazes, and what he breathes out lands ahead of him: the cloud climbs there, whole
    // in the picture behind his shoulders. (It stood on his own head, its cap out of the top of the frame.)
    W.spawnShockwave(_fxP(center.clone()), cfg.beam.color, R);
    _ultimateBreath(center, dir, cfg.beam.color);
    showMessage('☢\uFE0E ATOMIC DEVASTATION ☢\uFE0E', 1.4);
  } else if (cfg.variant === 'tridon') {
    // TRIDON -- LIGHTNING STORM
    // Chain lightning from each of the kaiju's heads to every enemy in
    // range, plus a flurry of ground strikes for atmosphere.
    const heads = [state.kaiju.head];
    // Find side-head groups (added in monsters.js) heuristically
    state.kaiju.root.traverse((o) => { if (o.userData && o.userData.isSideHead) heads.push(o); });
    let arcs = 0;
    for (const e of world.enemies) {
      if (e.dead || arcs > 16) continue;
      const ep = e.root.position.clone();
      const dx = ep.x - center.x, dz = ep.z - center.z;
      if (dx * dx + dz * dz > (R * m) ** 2) continue;
      ep.y += 4;
      const fromH = heads[arcs % heads.length];
      const fromP = new THREE.Vector3();
      fromH.getWorldPosition(fromP);
      later(arcs * 0.05, () => world.effects.push(makeChainLightning(W, _fxP(fromP), _fxP(ep), cfg.beam.color, 0.55)));
      arcs++;
    }
    // (the sky's own strikes, and what they blow up: ORIGINALS.tridon.storm. They all came down in one frame)
    later(0.2, () => W.spawnShockwave(_fxP(center.clone()), cfg.beam.glow, R));
    showMessage('ϟ THUNDERSTORM ϟ', 1.4);
  } else if (cfg.variant === 'mecha') {
    // MECHAKAI -- MISSILE BARRAGE + PLASMA BEAM
    // 16 missiles ringing outward in two staggered waves + a giant plasma
    // beam covering the front arc + secondary shockwaves.
    W.spawnBeam(_fxP(origin), dir, far / m, PLASMA, 0xffb060);
    _fxDo(() => spawnPowerAccent(W, cfg.variant, 'beam', _fxP(origin), far / m, dir)); // (its muzzle and its vents)
    // (off the shoulders: they came out of its shins)
    const rails = center.clone().setY(center.y + Math.max(14 * m, (origin.y - center.y) * .9));
    makeMissileSwarm(W, _fxP(rails), 120 * POWER_RADIUS, 10);
    later(0.28, () => makeMissileSwarm(W, _fxP(rails), 130 * POWER_RADIUS, 8));
    later(0.18, () => W.spawnShockwave(_fxP(center.clone()), PLASMA, R));
    showMessage('☄\uFE0E MISSILE BARRAGE ☄\uFE0E', 1.4);
  } else {
    // Generic fallback (shouldn't hit, but kept for safety)
    W.spawnBeam(_fxP(origin), dir, far / m, cfg.beam.color, cfg.beam.glow);
    W.spawnShockwave(_fxP(center), 0xffffff, 100 * POWER_RADIUS);
  }

  // What the great beam runs through beyond the blast (Gorrak, Mechra: it was drawn 360 u long and touched no one)
  let struckAt = 0;
  if (cfg.variant !== 'tridon') for (const e of [...world.enemies]) {
    if (e.dead) continue;
    _tmpV1.copy(e.root.position); _tmpV1.y += e.aimY || 4;
    const along = _tmpV2.copy(_tmpV1).sub(origin).dot(dir);
    if (along > 0 && along < far && _tmpV3.copy(origin).addScaledVector(dir, along).distanceToSquared(_tmpV1) < (m < 1 ? 6 : 100)) { struckAt = Math.max(struckAt, along); e.damage(250 * playerMight(), world); }
  }
  // Beam line damage too -- pierce up to 3 buildings along the path.
  // Procedural instances (bodiesIM) and GLB towers (AABB test) are merged
  // and sorted by distance; a Set guards against hitting one twice.
  const ray = new THREE.Raycaster(origin, dir, 0.5, far);
  const cands = _rayGLBBuildingsAll(ray.ray, far);
  if (world.bodiesIM) {
    for (const h of ray.intersectObject(world.bodiesIM, false)) {
      const b = world.buildings[h.instanceId];
      if (b && !b.destroyed) cands.push({ b, d: h.distance, point: h.point });
    }
  }
  cands.sort((a, c) => a.d - c.d);
  const pierced = new Set();
  for (let i = 0; i < cands.length && pierced.size < 3; i++) {
    const { b, point } = cands[i];
    if (b.destroyed || pierced.has(b)) continue;
    pierced.add(b); struckAt = Math.max(struckAt, cands[i].d);
    b._ownBlow = world.time;
    b.damage(450 * playerMight(), point, world);
    world.spawnExplosion(point, 1.4 * _splashK());
  }
  // (Gorrak breathes down into the street ahead of him: what he struck far beyond it is seen to be struck)
  if (cfg.variant === 'gorrak' && struckAt > R * m) W.spawnBeam(_fxP(origin), dir, struckAt / m, cfg.beam.color, cfg.beam.glow);
}

function fireMelee() {
  if (onlineSession?.seat === 1) return;
  if (lone) { lone.shoot(); return; }
  if (wrestling) { wrestling.punch(state.yaw); return; }
  _combo.queue(); // (thrown by _meleeTick as the next blow of the chain)
}

// ---- SMASH: a three-hit combo (src/meleeCombo.js) ----
// Holding SMASH, or tapping it in time, throws two quick blows and a heavy finisher. A swing
// starts on the press and lands `windup` seconds later, on the clip's contact frame; where it is
// aimed is read at the start and picks the motion (src/meleeAnims.js): up at an aircraft in
// reach, down at a tank or anything else at the kaiju's feet, straight punches at tall things.
const _combo = createCombo();
const _stopBudget = createHitStopBudget();
const _scorePops = createScorePops(document);
const _swing = { kind: 'mid', index: 0, rate: 1 };
const _scan = { enemies: [], armored: 0, soft: 0, structure: 0, air: 0, buildingH: 0 };
const _popAt = new THREE.Vector3();
/** Hit-stop for a landed blow, through the budget: blows landing together share one freeze, and
 *  a crowd of them cannot stall the game. Off with SETTINGS · hit pause, reduced motion, online. */
function feelStop(sec) {
  if (reducedCombatMotion || !settings.get('hitStop') || onlineSession) return;
  const ms = _stopBudget.request(sec * 1000, performance.now(), _hitStopUntil);
  if (ms > 0) hitStop(ms / 1000);
}
/** A small "+250" over a world position (src/hitFeedback.js: pooled, merged, four at most). */
function _scorePop(pos, value, big) {
  if (!(value >= 20) || state.paused || state.gameOver) return;
  _popAt.copy(pos).project(camera);
  if (_popAt.z > 1) return;
  _scorePops.show(value, (_popAt.x * 0.5 + 0.5) * window.innerWidth, (0.5 - _popAt.y * 0.5) * window.innerHeight, big);
}
// What stands in a blow's circle, read before the blow lands (what it kills is gone afterwards)
function _meleeScan(center, radius) {
  const S = _scan, r2 = radius * radius;
  S.enemies.length = 0; S.armored = S.soft = S.structure = S.air = S.buildingH = 0;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.dead || e.type === 'heli' || e.type === 'jet') continue;
    const p = e.root.position, dx = p.x - center.x, dz = p.z - center.z;
    if (dx * dx + dz * dz >= r2) continue;
    S.enemies.push(e);
    if (isArmored(e)) S.armored++; else S.soft++;
  }
  for (const list of [state.cars, state.civilians]) {
    if (!list || S.soft) continue;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.dead) continue;
      const p = c.root.position, dx = p.x - center.x, dz = p.z - center.z;
      if (dx * dx + dz * dz < r2) { S.soft++; break; }
    }
  }
  world.buildingGrid?.forEachNear(center.x, center.z, radius + 30, (b) => {
    if (b.destroyed) return;
    const dx = b.group.position.x - center.x, dz = b.group.position.z - center.z, reach = radius + Math.max(b.w, b.d) * 0.5;
    if (dx * dx + dz * dz < reach * reach) { S.structure++; S.buildingH = Math.max(S.buildingH, b.h); }
  });
  return S;
}
// ---- blows on a building that still stands (src/buildingBash.js): each one after the last is worth more, the wall
// cracks louder as it goes, and the last of them hit hardest ----
const BASH_KINDS = new Set(['melee', 'stomp', 'charge', 'roar']);
const _fistAim = { on: false, x: 0, y: 0, z: 0 };
const _bashes = createBashes(), _bashHits = [];
let _bashOf = null, _bashTop = null; // the building being worked on; the last blow on it
function _bashLand(b, before) {
  if (wrestling || lone || duel || _dmgSrc || state.gameOver || b.fest || b.isFence || !((b._h0 || b.h) >= 2.5)) return;
  const hit = _bashes.land(b, before, world.time);
  if (!hit) return;
  hit.b = b;
  if (hit.pts > 0) addScore(hit.pts);
  if (state.combo > 0) state.comboTimer = state.comboMaxTimer; // (a building being worked on keeps the combo alive)
  if (hit.crossed) { addRage(1.5); if (hit.stage >= 2) bumpCombo(); }
  _bashHits.push(hit);
}
/** All the buildings of one blow are in: the one being worked on, or else the tallest, answers for them. */
function _bashFeel() {
  let top = null;
  for (const h of _bashHits) if (h.b === _bashOf || !top || top.b !== _bashOf && (h.b._h0 || h.b.h) > (top.b._h0 || top.b.h)) top = h;
  _bashHits.length = 0;
  _bashTop = top;
  if (!top || top.fell && top.n < 2) return;
  const b = top.b, h = b._h0 || b.h, size = Math.min(1, (h + Math.max(b.w, b.d)) / 110);
  _bashOf = top.fell ? null : b;
  if (top.crossed && !top.fell) {
    audio.collapseLayer('crack', size, 0.55 + 0.15 * top.stage);
  }
}
// Where the blow lands: ahead of the kaiju, or on a ground unit within 36 u and ~70 deg of its
// facing (the assist; capped at reach + 16 u from the kaiju). Returns that unit, if any.
function _meleeCentre(step, out) {
  const kp = state.kaiju.root.position;
  const forward = _fwd.set(Math.sin(state.yaw), 0, Math.cos(state.yaw));
  out.copy(kp).addScaledVector(forward, step.reach);
  // First person: the blow lands where the eyes look, like any first-person game. The building
  // in the middle of the view takes it at that height (a fist into the tenth floor breaks the
  // tenth floor); looking down at the street, it lands where the look meets the ground.
  if (_fpOn && _fpAim(step, out)) return null;
  const mt = _assistTarget(kp, forward, 1.2, 36 * MINI.k, true);
  if (mt) {
    out.copy(mt.root.position).setY(0);
    _tmpV3.subVectors(out, kp).setY(0);
    if (_tmpV3.length() > step.reach + 16 * MINI.k) out.copy(kp).addScaledVector(_tmpV3.normalize(), step.reach + 16 * MINI.k);
  }
  return mt;
}
/** A small kaiju's blow: the same one, its circle and its reach a sixth. */
const _miniSteps = new Map();
function _stepNow(step) {
  if (!(MINI.k < 1)) return step;
  let s = _miniSteps.get(step);
  if (!s) _miniSteps.set(step, s = Object.freeze({ ...step, radius: step.radius * MINI_SIZE, reach: step.reach * MINI_SIZE }));
  return s;
}
const _fpRay = new THREE.Ray(), _fpRayQ = new StructureRayQuery(), _fpGround = new THREE.Vector3();
/** First person: out = the point the eyes look at within the blow's reach. False when they
 *  look at nothing in reach (the sky, a far street): the swing then lands as in third person. */
function _fpAim(step, out) {
  const kp = state.kaiju.root.position;
  // (a unit under the reticle, in reach: the blow goes to it, whatever stands behind)
  const foe = _fpTarget(90).enemy;
  if (foe && foe.type !== 'heli' && foe.type !== 'jet') {
    const p = foe.root.position;
    if (Math.hypot(p.x - kp.x, p.z - kp.z) <= step.reach + step.radius) { out.set(p.x, Math.min(2, _bodyR()), p.z); return true; }
  }
  camera.getWorldDirection(_fpRay.direction);
  _fpRay.origin.copy(camera.position);
  const flat = Math.max(0.2, Math.hypot(_fpRay.direction.x, _fpRay.direction.z));
  const reach = step.reach + step.radius + 10 * MINI.k;            // (from the kaiju, along the ground)
  const eyeAhead = Math.hypot(camera.position.x - kp.x, camera.position.z - kp.z);
  const len = (reach + eyeAhead) / flat;
  const hit = _fpRayQ.nearest(world, _fpRay, len, true, 0);
  if (hit && Math.hypot(hit.point.x - kp.x, hit.point.z - kp.z) <= reach) {
    // (a little into the wall: the footprint clamp in damageInRadius puts it back on the face)
    out.copy(hit.point).addScaledVector(_fpRay.direction, 1.5 * MINI.k);
    out.y = Math.max(MINI.k, hit.point.y);
    return true;
  }
  // the ground in reach
  if (_fpRay.direction.y < -0.05) {
    const d = (camera.position.y - (kp.y || 0)) / -_fpRay.direction.y;
    _fpGround.copy(_fpRay.origin).addScaledVector(_fpRay.direction, d);
    if (Math.hypot(_fpGround.x - kp.x, _fpGround.z - kp.z) <= reach) { out.copy(_fpGround); out.y = kp.y || 0; return false; }
  }
  return false;
}
function _kaijuHeadH() {
  const k = state.kaiju, sc = (state.monsterCfg.stats.scale || 1) * MINI.k;
  if (!k.head) return 22 * sc;
  k.head.getWorldPosition(_swatHead);
  return Math.max(8 * MINI.k, _swatHead.y - k.root.position.y);
}
function _swingStart(index, step) {
  const k = state.kaiju;
  // _impact is safe here -- damageInRadius internally writes to _tmpV1/_tmpV2
  // but never touches _impact, so the center vector survives the loop.
  const mt = _meleeCentre(step, _impact);
  const S = _meleeScan(_impact, step.radius);
  _swing.kind = attackKind({ air: _swatReach(1.3, null) > 0, target: mt ? targetClass(mt.type) : null,
    small: S.soft > 0, buildingH: S.buildingH, headH: _kaijuHeadH() });
  _swing.index = index;
  // Swat: from halfway through the wind-up until a quarter second past the contact frame, a
  // helicopter or jet in arm's reach is knocked out of the sky (an upward swing reaches further)
  _swat.delay = step.windup * 0.5; _swat.t = step.windup * 0.5 + 0.25; _swat.hit.clear(); _swat.n = 0;
  _swat.reach = _swing.kind === 'air' ? (step.heavy ? 1.25 : 1.1) : 1; _swat.heavy = step.heavy;
  if (k.glb) playMeleeSwing(k.glb, _swing.kind, index, step, _swing.rate);
  else { const armR = k.bones?.armR; if (armR) armR.userData.swing = 0.4; }
}
function _swingLand(index, step) {
  const k = state.kaiju, low = _swing.kind === 'low';
  _meleeCentre(step, _impact);
  const S = _meleeScan(_impact, step.radius);
  const score0 = state.score;
  _bashTop = null;
  // (seen from behind the kaiju, a blow at the foot of a wall lands out of sight: the first two go in at the shoulder,
  // one each side of the body, the finisher across the middle. First person aims for itself: _fpAim)
  _fistAim.on = !_fpOn && !low;
  if (_fistAim.on) {
    const side = (step.heavy ? 0 : index % 2 ? -7 : 7) * MINI.k, up = _kaijuHeadH() * (step.heavy ? 0.5 : index % 2 ? 0.62 : 0.8);
    _fistAim.x = -Math.cos(state.yaw) * side; _fistAim.z = Math.sin(state.yaw) * side; _fistAim.y = (k.root.position.y || 0) + up;
  }
  damageInRadius(_impact, step.radius, state.monsterCfg.stats.melee * step.dmg, false, false, 'melee');
  _fistAim.on = false;
  let bigKill = false;
  for (const e of S.enemies) {
    if (e.dead) bigKill ||= e.type === 'mech' || e.type === 'boss' || !!e.elite;
    // the finisher leaves what it does not kill reeling (the boss shrugs it off)
    else if (step.heavy && e.type !== 'boss' && e !== duel) e._stunT = Math.max(e._stunT || 0, e.type === 'mech' ? 0.35 : 0.7);
  }
  const material = impactMaterial(S);
  addRage(step.rage * (material ? 1.25 : 0.25)); // (for the blow that lands: punching the air filled the bar in 14 s)
  if (_fpOn) _fpBlow(step, material, S);
  if (material) {
    audio.meleeHit(material, material === 'armor' ? 0.9 : 0.75, step.heavy);
    // (masonry alone gives a little less than a unit does; a big kill a little more)
    // (and each blow after the first on one building lands heavier than the last, the one that fells it most of all)
    const run = _bashTop && _bashTop.n > 1 ? Math.min(5, _bashTop.n - 1) : 0;
    feelStop(step.stop * (S.enemies.length ? 1 : 0.6 + 0.08 * run) + (bigKill || run > 1 && _bashTop.fell ? 0.04 : 0));
    if (S.enemies.length) world.shake(step.shake[0], step.shake[1]); // (a unit struck; masonry does not move the camera)
    else world.tremble(step.shake[0] * (1 + 0.1 * run), step.shake[1]);
  } else {
    audio.hit();
    if (step.heavy) world.shake(0.2, 0.2);
  }
  if (step.heavy) {
    // the finisher shows its bigger circle; a slam also throws up the street
    _tmpV2.copy(_impact).setY(0.3 * MINI.k);
    _fxW().spawnShockwave(_fxP(_tmpV2.clone()), 0xffcc66, step.radius / MINI.k);
    if (!waterImpact(world, _impact.x, _impact.z, _splashK(), 'stomp')) world.effects.push(makeDustBurst(_fxW(), _fxP(_tmpV2), low ? 14 : 9, low ? 10 : 6));
    if (low && (k.root.position.y || 0) < 1) world.groundBlow('slam', _impact.x, _impact.z, MINI.k);
    rumble(0.6, 0.8, 140);
  } else if (low && material && !waterDepth(_impact.x, _impact.z)) {
    world.effects.push(makeDustBurst(_fxW(), _fxP(_tmpV2.copy(_impact).setY(0.3 * MINI.k)), 6, 4));
  }
  _scorePop(_tmpV2.copy(_impact).setY(_fpOn ? Math.max(4 * MINI.k, _impact.y) : (low ? 5 : 11) * MINI.k), state.score - score0, step.heavy);
}
function _meleeTick(dt, held) {
  // (modes with a strike of their own: unchanged)
  if (lone || wrestling || onlineSession?.seat === 1) { if (held) fireMelee(); _swatTick(dt); return; }
  if (!state.kaiju || !state.monsterCfg || state.gameOver) { _combo.reset(); _swat.t = 0; return; }
  // Adrenal Glands shortens every cooldown: the chain (and its clips) run that much faster
  _swing.rate = Math.min(1.6, Math.max(1, state.upgrades?.cdMult || 1));
  for (const ev of _combo.update(dt * _swing.rate, held)) {
    if (ev.type === 'start') _swingStart(ev.index, _stepNow(ev.step));
    else if (ev.type === 'contact') _swingLand(ev.index, _stepNow(ev.step));
  }
  state.cooldowns.melee = _combo.cooldown / _swing.rate;
  _swatTick(dt);
}
function _meleeReset() {
  _combo.reset(); _stopBudget.reset(); _react.reset(); _scorePops.clear();
  _bashes.reset(); _bashOf = _bashTop = null;
  _swat.t = 0; _reactDmg = 0; _reactFresh = false;
  state._dash = state._sweep = null; state._twist = 0;
  _breath.sec = 0; _breath.ride.length = 0; _burnStop();
  if (state.kaiju?.glb) { unpose(state.kaiju.glb); applyHitTilt(state.kaiju.glb, 0, 0); }
}

// ---- The kaiju's own reaction to being shot (src/meleeCombo.js createHitReact) ----
// Every hit rocks it away from where the shot came from (a lean of the whole body laid over
// whatever clip is playing: nothing is interrupted); a heavy hit - artillery, the boss's slam, a
// burst that takes a tenth of its health - staggers it: a bigger rock and 0.4 s at a third of
// its speed, once every 2.5 s at most. Quiet while an outside system owns the body, in the air
// of a stomp jump and through the ultimate.
const _react = createHitReact();
let _reactDmg = 0, _reactFresh = false, _reactX = 0, _reactZ = 0;
function _reactTick(dt, k, ext) {
  const quiet = ext || !!wrestling || !!lone || state.gameOver || state.cooldowns.ult > 17.4 || (state._stompJumpT || 0) > 0;
  if (_reactDmg > 0) {
    const frac = _reactDmg / Math.max(1, state.maxHp);
    let dx = 0, dz = 1; // (no direction given: from the front)
    if (_reactFresh) {
      const yaw = k.root.rotation.y, wx = _reactX - k.root.position.x, wz = _reactZ - k.root.position.z;
      dx = wx * Math.cos(yaw) - wz * Math.sin(yaw); dz = wx * Math.sin(yaw) + wz * Math.cos(yaw);
    }
    _reactDmg = 0; _reactFresh = false;
    if (!quiet && _react.hit(frac, dx, dz) === 'stagger') {
      world.shake(0.5, 0.3);
      feelStop(0.045);
      audio.meleeHit('soft', 0.9, true);
    }
  }
  if (quiet) { if (_react.active || _react.staggerT > 0) _react.reset(); }
  else _react.update(dt);
  if (k.glb) applyHitTilt(k.glb, _react.tiltX, _react.tiltZ);
}

// SMASH swats aircraft. The swing stays live for ~0.3 s (a jet crosses its reach in a
// blink): any helicopter or jet within arm's reach of the kaiju - in front of it, or
// right overhead - goes down in one blow. Reach scales with the kaiju: horizontally
// 34 u x scale, vertically up to ~1.8x its head height (Gorrak: head ~22 u, so
// helicopters at 18-26 u and low jet passes at 38-46 u are both in reach).
// (the combo: the window opens halfway through a swing's wind-up - _swat.delay - and an upward
// swing reaches a little further - _swat.reach, x the reach and the ceiling.)
const _swat = { t: 0, n: 0, hit: new Set(), delay: 0, reach: 1, heavy: false };
const _swatHead = new THREE.Vector3();
// Aircraft in swatting reach (x mult). hit: the set of those already struck this swing, which
// are skipped and to which the ones found are added; null only counts. -> how many were found.
const _swatFound = [];
function _swatReach(mult, hit) {
  const k = state.kaiju;
  const kp = k.root.position, m = MINI.k, sc = (state.monsterCfg.stats.scale || 1) * m;
  let headY = 22 * sc;
  if (k.head) { k.head.getWorldPosition(_swatHead); headY = Math.max(8 * m, _swatHead.y - kp.y); }
  const top = kp.y + (headY * 1.8 + 4 * m) * mult, reach = 34 * sc * mult, near = 16 * sc, cosMax = Math.cos(1.4);
  const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
  _swatFound.length = 0;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.dead || (e.type !== 'heli' && e.type !== 'jet') || (hit && hit.has(e))) continue;
    const p = e.root.position, dx = p.x - kp.x, dz = p.z - kp.z, d = Math.hypot(dx, dz);
    if (d > reach || p.y > top) continue;
    if (d > near && (dx * fx + dz * fz) / d < cosMax) continue; // (beyond arm's length: only in front)
    _swatFound.push(e);
  }
  return _swatFound.length;
}
function _swatTick(dt) {
  if (_swat.t <= 0) return;
  _swat.t -= dt;
  const k = state.kaiju;
  if (!k || !state.monsterCfg || state.gameOver) { _swat.t = 0; return; }
  if (_swat.delay > 0 && (_swat.delay -= dt) > 0) return;
  const kp = k.root.position, fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
  const score0 = state.score;
  let n = 0, jet = false;
  _swatReach(_swat.reach, _swat.hit);
  for (let i = 0; i < _swatFound.length; i++) {
    const e = _swatFound[i];
    const p = e.root.position, dx = p.x - kp.x, dz = p.z - kp.z;
    _popAt.copy(p); jet ||= e.type === 'jet';
    _swat.hit.add(e);
    world.spawnHitPulse(p.clone(), 0xffcc66);
    world.spawnSparks(p.clone(), 10);
    e._fling = { x: dx + fx * 14, z: dz + fz * 14 }; // (the blow's direction: it is flung that way and crashes, flungWreck.js)
    e.damage(MINI.k < 1 ? state.monsterCfg.stats.melee * playerMight() : Math.max(e.hp + 1, state.monsterCfg.stats.melee), world);
    if (e.dead) n++; // (a small one's blow may only hurt it)
  }
  if (n) {
    _swat.n += n;
    world.shake(0.45, 0.25);
    rumble(0.7, 0.5, 160);
    audio.meleeHit('air', 0.85, _swat.heavy);
    feelStop(jet ? 0.08 : 0.065);
    _scorePop(_tmpV2.copy(_popAt), state.score - score0, n > 1);
    toastMini(_swat.n > 1 ? `SWATTED ×${_swat.n}!` : 'SWATTED!', 'good');
    kcam.moment('swat', _popAt.x, _popAt.y, _popAt.z, 0.6 + n * 0.3);
  }
}

// ------------------------- Collision -------------------------
// Low structures crush on contact without reducing walking speed. Taller
// buildings use a circle/AABB push and continuous contact damage.
const KAIJU_BODY_RADIUS = 8.1;
// radius / wearDps default to the player's body and the classic 35 dps; a
// mode passes its own for another body (the rival kaiju). Returns the last
// building pushed against this call, or null.
let _bumped = null;
// Circle-vs-footprint push for a body that is not the classic walking player
// (a mode's own wear rate, 0 = none): no crush-on-contact, the building
// simply holds the body out while it stands.
function _pushOutOfStructure(pos, radius, b, dt, wearDps) {
  if (b.obb) {
    // a turned lot (the Manhattan grid): its own frame (buildingCollision.js)
    const t = obbTouch(pos, radius, b);
    if (!t) return;
    const hx = t.x, hz = t.z;
    obbPush(pos, radius, b, t);
    _bumped = b;
    if (wearDps) b.damage(wearDps * dt, _tmpV1.set(hx, b.h * 0.6, hz), world);
    return;
  }
  const hw = b.w / 2, hd = b.d / 2;
  const cx = THREE.MathUtils.clamp(pos.x, b.x - hw, b.x + hw), cz = THREE.MathUtils.clamp(pos.z, b.z - hd, b.z + hd);
  const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    pos.x = cx + dx / d * radius; pos.z = cz + dz / d * radius;
  } else {
    // Centre inside the box: out by the nearest edge
    const eL = pos.x - (b.x - hw), eR = (b.x + hw) - pos.x, eN = pos.z - (b.z - hd), eS = (b.z + hd) - pos.z;
    const m = Math.min(eL, eR, eN, eS);
    if (m === eL) pos.x = b.x - hw - radius; else if (m === eR) pos.x = b.x + hw + radius;
    else if (m === eN) pos.z = b.z - hd - radius; else pos.z = b.z + hd + radius;
  }
  _bumped = b;
  if (wearDps) b.damage(wearDps * dt, _tmpV1.set(cx, b.h * 0.6, cz), world);
}
function resolveBuildingCollisions(pos, dt, radius = 0, wearDps = 35) {
  if (!radius) {
    if (!state.monsterCfg) return null;
    radius = _bodyR();
  }
  const grid = world.buildingGrid;
  if (!grid) return null;
  _bumped = null;
  // Only query the cells the kaiju overlaps -- typically 1-4 buildings.
  grid.forEachNear(pos.x, pos.z, radius + 30, (b) => {
    // (wearDps 35: the classic contact, low structures crushed outright - buildingCollision.js)
    if (b.destroyed) return;
    const px = pos.x, pz = pos.z, hp = b.hp;
    if (wearDps === 35) resolveStructureContact(pos, radius, b, dt, world, _tmpV1, MINI.k < 1 ? MINI_DAMAGE : 1);
    else _pushOutOfStructure(pos, radius, b, dt, wearDps);
    if (pos.x !== px || pos.z !== pz || b.hp !== hp || b.destroyed) _bumped = b;
  });
  return _bumped;
}

function updatePlayer(dt, lookDt = 1 / 60) {
  const k = state.kaiju;
  if (!k) return;
  if (localMatch) { readGamepad(); state.vel.set(0, 0, 0); k.glb?.mixer.update(dt); return; }
  // Pull live gamepad state once per frame
  readGamepad();
  state._walks = 0;
  // The control gate (_pctl): all defaults in the classic mode
  const C = _pctl;
  // Right stick aims the camera
  if (C.look && (padInput.lookX !== 0 || padInput.lookY !== 0)) {
    const ps = settings.get('padSens'), inv = settings.get('invertY') ? -1 : 1;
    if (C.faceYaw === null) state.yaw -= padInput.lookX * 0.045 * lookDt * 60 * ps;
    state.pitch -= padInput.lookY * 0.030 * lookDt * 60 * ps * inv;
    state.pitch = THREE.MathUtils.clamp(state.pitch, lone ? -1.35 : _fpOn ? -1.2 : -0.6, lone ? 1.35 : _fpOn ? 1.15 : 0.4);
  }
  if (wrestling) {
    if (padInput.pressed.pause) { togglePause(); return; }
    wrestling.step(dt);
    if (state.gameOver) return;
    if (wrestleInput.grab || padInput.pressed.grab) wrestling.grabInput(state.yaw);
    if (wrestleInput.kick || padInput.pressed.kick) wrestling.kick(state.yaw);
    if (wrestleInput.punch) wrestling.punch(state.yaw);
    wrestleInput.grab = wrestleInput.kick = wrestleInput.punch = false;
    if (wrestling.locked(wrestling.player)) {
      state.vel.set(0, 0, 0);
      state._stompJumpT = state._stompJumpD = 0;
      for (const name of Object.keys(state.cooldowns)) state.cooldowns[name] = Math.max(0, state.cooldowns[name] - dt);
      return;
    }
  }
  // Lock-on: the facing (and with it the chase cam and the aim) is steered for the player
  if (C.faceYaw !== null) {
    const d = C.faceYaw - state.yaw;
    state.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-C.faceRate * dt));
  }
  const sprint = actDown('sprint') || touchInput.sprint || padInput.sprint;
  // Speed multipliers bumped: walk ~16 (was 11), sprint ~28 (was 18). Combined
  // with the per-monster `stats.speed` scalar this is roughly +50% across the
  // board so the kaiju actually feels like a kaiju.
  const small = MINI.k < 1;
  const speed = state.monsterCfg.stats.speed * (sprint ? 32 : 18) * (small ? MINI_PACE : 1) * state.upgrades.speedMult * (_bloodRaging() ? 1.2 : 1) * wadeSpeedMult() * C.move * _shockSlow() * _react.moveScale;

  let mx = 0, mz = 0;
  if (actDown('fwd')) mz += 1;
  if (actDown('back')) mz -= 1;
  if (actDown('left')) mx -= 1;
  if (actDown('right')) mx += 1;
  // Add touch joystick input (overrides if pressed)
  if (touchInput.moveX !== 0 || touchInput.moveZ !== 0) {
    mx += touchInput.moveX;
    mz += touchInput.moveZ;
  }
  // Gamepad left stick
  if (padInput.moveX !== 0 || padInput.moveZ !== 0) {
    mx += padInput.moveX;
    mz += padInput.moveZ;
  }
  if (_onlineInputBlocked) { mx = mz = 0; }
  // This frame's raw input for modes with their own actions (ctx.input)
  {
    const l = Math.hypot(mx, mz), s = l > 1 ? 1 / l : 1;
    _in.moveX = mx * s; _in.moveZ = mz * s;
    _in.sprint = !!sprint;
    _in.attack = _attackHeld();
  }

  if (onlineSession?.seat === 1) { if (padInput.pressed.pause) togglePause(); return; }
  // Movement basis: the facing, unless a mode's camera supplies its own
  const basis = C.moveYaw !== null ? C.moveYaw : state.yaw;
  const sy = Math.sin(basis), cy = Math.cos(basis);
  const forward = _fwd.set(sy, 0, cy);
  // Camera-right vector. forward x up in a right-handed system gives
  // (-cos(yaw), 0, sin(yaw)) -- the previous (cos, 0, -sin) was the
  // negation, so D strafed left and A strafed right.
  const right = _right.set(-cy, 0, sy);
  const move = _move.set(0, 0, 0);
  move.addScaledVector(forward, mz);
  move.addScaledVector(right, mx);
  if (move.lengthSq() > 0) move.normalize();

  // The body reaches its pace in LOCO_ACCEL s and stops in LOCO_STOP s. That is quick enough
  // to feel instant on the stick, and it gives the walk cycle something to blend against:
  // the body used to start and stop dead under a cycle that took 0.25-0.4 s to fade.
  {
    const tx = move.x * speed, tz = move.z * speed;
    const dvx = tx - state.vel.x, dvz = tz - state.vel.z, dv = Math.hypot(dvx, dvz);
    const step = Math.max(speed, Math.hypot(state.vel.x, state.vel.z), 1) * dt / (tx || tz ? LOCO_ACCEL : LOCO_STOP);
    if (dv <= step) { state.vel.x = tx; state.vel.z = tz; }
    else { state.vel.x += dvx / dv * step; state.vel.z += dvz / dv * step; }
  }

  // ext: an outside system (a grapple, a knockdown, a cinematic) owns the
  // root for now, so nothing below moves, turns or poses it from input
  const ext = C.external || _onlineInputBlocked;
  const _px = k.root.position.x, _pz = k.root.position.z;
  if (ext) {
    if (_climb.on) { _climb.off(); k.root.position.y = 0; }
    state.vel.x = 0; state.vel.z = 0;
    state._dash = state._sweep = null; // (taken over in the middle of it: it ends there)
  } else if (state._dash) {
    _dashTick(k, dt);
    crushUnderfoot();
  } else if (_climb.on || small && !(state._stompJumpT > 0) && !state._sweep && k.glb && mz > 0.2 && _climb.ground(dt, k.root.position.x, k.root.position.z, move.x, move.z)) {
    (state._climbMove ||= new THREE.Vector3()).copy(move);
    _climbTick(k, dt, mx, mz, move, speed, sprint);
  } else {
  if (state._sweep && state._sweep.t < SWEEP.wind + SWEEP.whip) state.vel.multiplyScalar(Math.exp(-dt / .05)); // (his feet planted)
  k.root.position.x += state.vel.x * dt;
  k.root.position.z += state.vel.z * dt;
  resolveBuildingCollisions(k.root.position, dt);
  resolveBigEnemyCollisions(k.root.position);
  resolveRivalCollision(k.root.position);
  crushUnderfoot();
  // Clamp to play area. The visible distant scenery (silhouette skyline +
  // mountains) starts beyond ~480u so the boundary always reads as
  // "city extends into the distance" instead of "edge of the world".
  // world.bounds: Tokyo's +-330 square, or the level's play rectangle.
  const bd = world.bounds;
  k.root.position.x = THREE.MathUtils.clamp(k.root.position.x, bd.minX, bd.maxX);
  k.root.position.z = THREE.MathUtils.clamp(k.root.position.z, bd.minZ, bd.maxZ);
  }

  // ============== Animation ==============
  const moving = !ext && !state._dash && speed > 0 && move.lengthSq() > 0;
  // The ground actually covered this frame (walls, wading and upgrades included), eased:
  // the walk cycle below plays at this pace, not at the pace the stick asked for.
  if (dt > 1e-5) {
    const gs = Math.hypot(k.root.position.x - _px, k.root.position.z - _pz) / dt;
    state._groundSpeed = (state._groundSpeed || 0) + (gs - (state._groundSpeed || 0)) * (1 - Math.exp(-dt / 0.08));
  }

  // --- GLB model animation (Gorrak with loaded model) ---
  if (k.glb) {
    const glb = k.glb;
    // Update the animation mixer, then the tail's follow-through on top of the clip
    // (what was laid over it last frame comes off first: the head on its aim, the turned waist, the carrying arm)
    unpose(glb);
    glb.stepLayers?.(dt, moving);
    glb.mixer.update(dt);
    glb.tailMotion?.(dt);

    // Facing. With the stick free (no lock-on, no clip that owns the pose) the body points
    // the way it walks and turns there at a bounded rate: a strafe is a walk to the side and
    // not a forward cycle sliding sideways, and backing up keeps the front to the enemy under
    // a reversed cycle. An attack swings it back onto the aim. Everything else is the aim itself.
    const mecha = state.monsterCfg.variant === 'mecha';
    const free = !ext && C.loco && C.faceYaw === null && !_fpOn; // (first person: the body stands behind the eyes)
    // (sticky: a stick held between back and sideways does not swing the body round and round)
    const backingUp = moving && mz < 0 && Math.abs(mz) >= Math.abs(mx) * (state._backing ? .6 : 1);
    state._backing = backingUp;
    // (a swing, a breath, a throw: the legs walk on the way they were going, and from the waist up it turns to the aim)
    const acting = !!glb.acting, TWIST = 1.15;
    const swept = state._sweep;
    if (swept) {
      swept.t += dt;
      k.root.rotation.y = swept.yaw + sweepTurn(swept.t);
      if (swept.t >= SWEEP.wind + SWEEP.whip + SWEEP.back) state._sweep = null;
    }
    if (_climb.wall) { const w = Math.atan2(-_climb.S.nx, -_climb.S.nz), d = Math.atan2(Math.sin(w - k.root.rotation.y), Math.cos(w - k.root.rotation.y)); k.root.rotation.y += d * (1 - Math.exp(-dt * 16)); state._bodyYawRate = 0; }
    else if (ext || swept) { /* an outside system owns the root's facing; the sweep turns him itself */ }
    else if (state._dash || glb.currentName === 'h_dash') { const D = state._dash; if (D) k.root.rotation.y = Math.atan2(D.dx, D.dz); }
    else if (!free || k._faceInit !== true) { k.root.rotation.y = state.yaw; k._faceInit = true; state._bodyYawRate = 0; }
    else {
      const stepping = moving && !glb.oneShotActive, sign = backingUp ? -1 : 1;
      let want = stepping ? Math.atan2(move.x * sign, move.z * sign) : state.yaw;
      if (stepping && acting) { const off = Math.atan2(Math.sin(want - state.yaw), Math.cos(want - state.yaw)); want = state.yaw + THREE.MathUtils.clamp(off, -TWIST, TWIST); }
      const cur = k.root.rotation.y, d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
      const turn = Math.sign(d) * Math.min(Math.abs(d), (glb.oneShotActive || acting && !stepping ? FACE_RATE_ATTACK : FACE_RATE) * dt);
      k.root.rotation.y = cur + turn;
      // (eased: the mouse turns the aim on some frames and not on others)
      if (dt > 1e-5) state._bodyYawRate = (state._bodyYawRate || 0) + (turn / dt - (state._bodyYawRate || 0)) * (1 - Math.exp(-dt / 0.15));
    }
    {
      const off = acting && free && !swept ? Math.atan2(Math.sin(state.yaw - k.root.rotation.y), Math.cos(state.yaw - k.root.rotation.y)) : 0;
      state._twist = (state._twist || 0) + (THREE.MathUtils.clamp(off, -TWIST, TWIST) - (state._twist || 0)) * (1 - Math.exp(-dt * 15));
      twistSpine(glb, state._twist);
      _burnTick(dt);
      _breathTick(k, dt);
    }
    state._locoHoldT = Math.max(0, (state._locoHoldT || 0) - dt);

    // One-shots (attacks, jump, death) are started by the fire*()
    // functions and locked inside glb.playOnce; locomotion requests made
    // meanwhile are deferred by glb.play until the clip's commit window
    // passes (moving) or it finishes (idle), then crossfade back.
    // The gait is the plain walk or run, played at the pace of the ground the body really
    // covered. (The turn clips are gone from here: Gorrak's "walk turn" is a running turn,
    // and under a walking body its feet ran across the street.)
    let loco, fade, rate = 1;
    if (moving) {
      const sprint = actDown('sprint') || touchInput.sprint || padInput.sprint;
      const back = backingUp && (free || mecha);
      if (back) loco = 'walk'; // (backwards)
      else loco = sprint && glb.actions.run ? 'run' : 'walk';
      fade = mecha ? .2 : .25;
      const nominal = state.monsterCfg.stats.speed * 18 * (loco === 'run' ? 1.78 : 1);
      const pace = THREE.MathUtils.clamp((state._groundSpeed || 0) / nominal * 18 / k.root.scale.x, .35, small ? 3 : 1.35); // (grown by APEX FORM, it takes longer steps)
      rate = THREE.MathUtils.clamp(locoRate(state.monsterCfg, loco) * pace, .3, small ? 3.4 : 2) * (back && loco === 'walk' ? -1 : 1);
    } else {
      loco = 'idle'; fade = 0.3;
    }
    if (_climb.wall && loopAct(glb, 'h_climb', _climb.S.phase) || _climb.S.mode === 'air' && loopAct(glb, 'h_fall')) { /* (miniClimb.js) */ }
    else if (C.loco && !ext) {
      // (a short hold between two gaits, so a stick on the edge of one does not flutter;
      // stopping and starting are never held)
      const held = loco !== glb.currentName && loco !== 'idle' && glb.currentName !== 'idle' && state._locoHoldT > 0 && !glb.oneShotActive;
      if (!held) {
        const fresh = loco !== glb.currentName;
        if (glb.play(loco, fade, rate) && fresh) state._locoHoldT = 0.2;
      }
    }
    // A turn on the spot: the feet shuffle under it for as long as the body is really
    // turning, and stand still when it is not
    {
      const yr = Math.abs(state._bodyYawRate || 0);
      const want = free && !moving && !glb.oneShotActive && !acting ? THREE.MathUtils.clamp((yr - .4) / 1.6, 0, 1) * .5 : 0;
      state._shuffle = (state._shuffle || 0) + (want - (state._shuffle || 0)) * (1 - Math.exp(-dt / 0.12));
      glb.overlay('walk', state._shuffle > .03 ? state._shuffle : 0, Math.min(1.3, .6 + .2 * yr));
    }

    // Vertical bob for stomp jump (parabolic arc)
    state._stompJumpT = Math.max(0, (state._stompJumpT || 0) - dt);
    if (ext) {
      // Taken over mid-jump: the jump is over, its landing blast with it
      state._stompJumpT = 0; state._stompJumpD = 0;
    } else if (state._stompJumpT > 0) {
      const dur = (state._stompJumpD || LEAP.land) - LEAP.crouch;
      const t = Math.max(0, 1 - state._stompJumpT / dur); // (it gathers itself first)
      const JUMP_PEAK_H = 28 * MINI.k;
      k.root.position.y = JUMP_PEAK_H * 4 * t * (1 - t) + (world.prints?.sunk(glb) || 0); // (out of the hole it stands in, if it does)
    } else {
      if (!state._stompImpacted && state._stompJumpD) {
        state._stompImpacted = true;
        state._stompJumpD = 0;
        const impactPos = _impact.copy(k.root.position);
        _fxW().spawnStomp(_fxP(impactPos), state.monsterCfg.variant, undefined, { glb }); // (its front stops where the damage does: it ran on half as far again)
        world.shake(1.2, 0.55);
        damageInRadius(impactPos, 36 * POWER_RADIUS * MINI.k, 220, true, false, 'stomp');
        audio.stomp();
        _aftershock(impactPos);
      }
      k.root.position.y = _climb.on ? _climb.S.y : 0;
    }

    // Stance timers tick down
    state._beamStanceT   = Math.max(0, (state._beamStanceT   || 0) - dt);
    state._roarStanceT   = Math.max(0, (state._roarStanceT   || 0) - dt);
    state._chargeStanceT = Math.max(0, (state._chargeStanceT || 0) - dt);

    // Walk phase for footstep damage (keep it ticking for game logic)
    if (moving) {
      const sprint = actDown('sprint') || touchInput.sprint || padInput.sprint;
      state.walkPhase += dt * (sprint ? 6.5 : 4.5) * (small ? 1.8 : 1);
      const phase = state.walkPhase % (Math.PI * 2);
      if (!state._lastPhase) state._lastPhase = phase;
      const felt = !_climb.on && world.prints && feetOf(glb); // (heard, and felt, when a foot comes down: _footDown)
      if (felt) state._walks = sprint ? 2 : 1;
      if ((state._lastPhase < Math.PI && phase >= Math.PI) || (state._lastPhase > phase)) {
        if (!_climb.on) { damageInRadius(k.root.position, 11 * MINI.k, 60, false, true); if (!felt) world.shake(0.10, 0.12); }
        if (felt || _climb.wall || _climb.S.mode === 'air') { /* (no footfall) */ } else if (_climb.on) audio.footstep(); else if (!waterFootfall(world, k.root.position, sprint)) audio.footstep();
      }
      state._lastPhase = phase;
    }

    // Cooldowns tick
    for (const k2 of Object.keys(state.cooldowns)) {
      state.cooldowns[k2] = Math.max(0, state.cooldowns[k2] - dt);
    }

  } else {
  // --- Procedural animation (Tridon, Mecha, fallback) ---
  // Walk cycle: legs swing in opposition, body bobs UP-DOWN twice per
  // step (heel/toe peaks), torso leans FORWARD when moving (more so when
  // sprinting), and ROLLS side-to-side with the planted foot. Tail follows
  // body yaw with a damped lag so it whips behind the kaiju on turns.
  // Head counter-rolls the body sway and bobs slightly out of phase, so
  // the silhouette reads like a real heavy creature instead of a robot.
  if (moving) state.walkPhase += dt * (sprint ? 6.5 : 4.5);
  const sw  = Math.sin(state.walkPhase);
  const sw2 = Math.abs(Math.sin(state.walkPhase * 1.0)); // 0..1, peaks twice per cycle
  const tIdle = world.time;

  // Stance timers tick down -- set externally by fireBeam / fireRoar /
  // fireCharge so the kaiju visibly reacts to firing each power.
  state._beamStanceT   = Math.max(0, (state._beamStanceT   || 0) - dt);
  state._roarStanceT   = Math.max(0, (state._roarStanceT   || 0) - dt);
  state._chargeStanceT = Math.max(0, (state._chargeStanceT || 0) - dt);

  // ----- Body lean / sway / yaw -----
  // Forward lean when moving, big lean when sprinting, plus a small roar-
  // recoil that pushes the body BACK when roaring.
  let leanTarget = moving ? (sprint ? 0.20 : 0.11) : 0.04;
  if (state._beamStanceT > 0)   leanTarget += 0.10 * (state._beamStanceT / 0.6);
  if (state._roarStanceT > 0)   leanTarget -= 0.12 * (state._roarStanceT / 0.6);
  if (state._chargeStanceT > 0) leanTarget += 0.18 * (state._chargeStanceT / 0.45);
  k.root.rotation.x = THREE.MathUtils.damp(k.root.rotation.x || 0, leanTarget, 7, dt);
  // Side roll synced to walk cycle (waddle), tiny when idle
  k.root.rotation.z = moving ? sw * 0.08 : Math.sin(tIdle * 0.7) * 0.012;
  // Yaw stays driven by player input
  k.root.rotation.y = state.yaw;

  // ----- Vertical bob -----
  // Vertical lift peaks twice per leg cycle (foot strikes), heavier when
  // sprinting. Idle: gentle breathing oscillation. JUMP-STOMP overrides
  // both -- a parabolic arc up to ~JUMP_PEAK_H then slamming back down.
  state._stompJumpT = Math.max(0, (state._stompJumpT || 0) - dt);
  if (state._stompJumpT > 0) {
    const dur = state._stompJumpD || 0.55;
    const t = 1 - state._stompJumpT / dur; // 0..1
    // Parabolic arc: peaks at t=0.5, lands at t=1
    const JUMP_PEAK_H = 28 * MINI.k;
    k.root.position.y = JUMP_PEAK_H * 4 * t * (1 - t);
    // Heavy forward pitch during the slam-down half (looks like a body slam)
    if (t > 0.55) {
      const slamT = (t - 0.55) / 0.45;
      k.root.rotation.x = (k.root.rotation.x || 0) + slamT * 0.35;
    } else {
      // Slight tuck on the way up
      k.root.rotation.x = (k.root.rotation.x || 0) - (1 - Math.abs(t - 0.5) * 2) * 0.15;
    }
  } else {
    if (!state._stompImpacted && state._stompJumpD) {
      // Just landed -- fire the actual stomp shockwave + AOE here so the
      // visuals/damage line up with the slam frame.
      state._stompImpacted = true;
      state._stompJumpD = 0;
      const impactPos = _impact.copy(k.root.position);
      _fxW().spawnStomp(_fxP(impactPos), state.monsterCfg.variant, 38 * POWER_RADIUS);
      world.shake(1.1, 0.5);
      damageInRadius(impactPos, 38 * POWER_RADIUS * MINI.k, 220, true);
      audio.stomp();
      _aftershock(impactPos);
    }
    const bobAmt = moving ? (sprint ? 1.6 : 1.1) : 0.0;
    k.root.position.y = moving
      ? sw2 * bobAmt
      : Math.sin(tIdle * 1.5) * 0.34; // breathing
  }

  // ----- Legs -----
  const legL = k.bones?.legL;
  const legR = k.bones?.legR;
  if (legL && legR) {
    if (moving) {
      legL.rotation.x =  sw * 0.85;
      legR.rotation.x = -sw * 0.85;
      // Lift the swinging leg higher during the forward swing half of cycle
      legL.position.y = (legL.userData._baseY ?? (legL.userData._baseY = legL.position.y)) + Math.max(0, sw) * 0.35;
      legR.position.y = (legR.userData._baseY ?? (legR.userData._baseY = legR.position.y)) + Math.max(0, -sw) * 0.35;
    } else {
      legL.rotation.x = 0; legR.rotation.x = 0;
      // Snap legs back to base height so they don't drift after stop
      if (legL.userData._baseY != null) legL.position.y = legL.userData._baseY;
      if (legR.userData._baseY != null) legR.position.y = legR.userData._baseY;
    }
  }

  // ----- Tail (with yaw lag + walk sway + lift on charge/sprint) -----
  const tail = k.bones?.tail;
  if (tail) {
    state._tailYaw = state._tailYaw == null ? state.yaw : state._tailYaw;
    state._tailYaw = THREE.MathUtils.damp(state._tailYaw, state.yaw, 4, dt);
    const yawLag = state._tailYaw - state.yaw;
    tail.rotation.y = yawLag * 0.7 + Math.sin(tIdle * 1.3) * 0.18 + (moving ? sw * 0.45 : 0);
    // Tail lifts during sprint and during charge stance, droops at rest
    let tailX = moving ? (sprint ? -0.22 : -0.12) : 0.05;
    if (state._chargeStanceT > 0) tailX -= 0.25 * (state._chargeStanceT / 0.45);
    tail.rotation.x = THREE.MathUtils.damp(tail.rotation.x || 0, tailX, 5, dt);
    // Subtle vertical whip
    tail.position.y = (tail.userData._baseY ?? (tail.userData._baseY = tail.position.y)) + (moving ? sw2 * 0.25 : 0);
  }

  // ----- TAIL SWEEP ATTACK (gorrak charge) -----
  // Three-phase animation: WINDUP (cock to one side) -> WHIP (180-deg
  // sweep through 0) -> RECOVERY (ease back). During WHIP, sample the
  // tail tip's world position each frame and damage everything in radius.
  state._tailSwingT = Math.max(0, (state._tailSwingT || 0) - dt);
  if (state._tailSwingT > 0 && tail) {
    const dur = state._tailSwingD || 0.75;
    const tt = 1 - state._tailSwingT / dur; // 0..1 progress
    const dir = state._tailSwingDir || 1;
    const chargeCfg = state.monsterCfg && state.monsterCfg.charge;
    let swingY = 0;
    if (tt < 0.22) {
      // WINDUP: ease into cocked-back pose
      const u = tt / 0.22;
      swingY = dir * 1.65 * (u * u);
    } else if (tt < 0.62) {
      // WHIP: fast sweep across through 0 to opposite side (smoothstep)
      const u = (tt - 0.22) / 0.40;
      const eased = u * u * (3 - 2 * u);
      swingY = dir * (1.65 - 3.30 * eased);
      // Tail-tip world position (approx local space: 0, -3, -10)
      _tmpV1.set(0, -3, -10);
      tail.localToWorld(_tmpV1);
      const dmg = chargeCfg ? chargeCfg.damage * 0.07 : 8;
      damageInRadius(_tmpV1, 14 * POWER_RADIUS * MINI.k, dmg, false);
      // Sparks + dust along the tip path for readability
      if (Math.random() < 0.55) world.effects.push(makeSparks(world, _tmpV1, 5));
      if (Math.random() < 0.30) world.effects.push(makeDustBurst(world, _tmpV1, 8, 4));
      // Spawn the ground-arc visual exactly when the swing crosses the body
      if (!state._tailSwingArcSpawned && eased > 0.45) {
        state._tailSwingArcSpawned = true;
        const arcColor = chargeCfg ? chargeCfg.color : 0xffee44;
        world.effects.push(makeTailSweep(world, k.root.position, state.yaw - dir * 0.3, arcColor));
        world.shake(0.8, 0.4);
      }
    } else {
      // RECOVERY: ease tail back toward neutral
      const u = (tt - 0.62) / 0.38;
      swingY = -dir * 1.65 * (1 - u);
    }
    // Override tail rotation/lift driven by the standard logic above
    tail.rotation.y = swingY;
    tail.rotation.x = -0.22 - 0.20 * Math.abs(Math.sin(tt * Math.PI));
    tail.position.y = (tail.userData._baseY ?? tail.position.y) + 0.7 * Math.abs(Math.sin(tt * Math.PI));
    // Body counter-twist + slight crouch so the swing has visible effort
    k.root.rotation.y = state.yaw + (-dir * 0.32 * Math.sin(tt * Math.PI));
    k.root.rotation.x = (k.root.rotation.x || 0) + 0.10 * Math.sin(tt * Math.PI);
  }

  // ----- Head (counter-sway, idle scan, attack stances) -----
  if (k.head) {
    const head = k.head;
    if (head.userData._baseY == null) head.userData._baseY = head.position.y;
    // Pitch: tiny down-tilt when moving, with bob; idle has slow scanning;
    // beam stance leans head forward; roar stance tilts head BACK (looking up
    // and roaring); charge stance leans head forward + slightly down.
    let pitch = moving ? -0.04 + sw * 0.07 : Math.sin(tIdle * 1.0) * 0.05;
    if (state._beamStanceT > 0)   pitch -= 0.32 * (state._beamStanceT / 0.6);
    if (state._roarStanceT > 0)   pitch += 0.55 * (state._roarStanceT / 0.6);
    if (state._chargeStanceT > 0) pitch -= 0.18 * (state._chargeStanceT / 0.45);
    head.rotation.x = THREE.MathUtils.damp(head.rotation.x || 0, pitch, 9, dt);
    // Yaw scan when idle (creature surveying); counter-roll when moving
    const headYaw = moving ? -sw * 0.06 : Math.sin(tIdle * 0.4) * 0.18;
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y || 0, headYaw, 8, dt);
    // Counter-roll the body sway so the head stays more stable
    head.rotation.z = moving ? -sw * 0.08 : Math.sin(tIdle * 0.6) * 0.025;
    // Head bobs slightly out of phase with the body
    head.position.y = head.userData._baseY - (moving ? sw2 * 0.15 : 0);

    // Jaw opens during beam / roar
    const jaw = head.getObjectByName('jaw');
    if (jaw) {
      let openAmt = 0;
      if (state._beamStanceT > 0) openAmt = 0.5 * (state._beamStanceT / 0.6);
      if (state._roarStanceT > 0) openAmt = Math.max(openAmt, 0.7 * (state._roarStanceT / 0.6));
      jaw.rotation.x = THREE.MathUtils.damp(jaw.rotation.x || 0, openAmt, 12, dt);
    }
  }

  // ----- Arms (opposite swing, melee retains its own animation) -----
  const armL = k.bones?.armL;
  const armR = k.bones?.armR;
  if (armL) armL.rotation.x = THREE.MathUtils.damp(
    armL.rotation.x || 0,
    moving ? -sw * 0.55 : Math.sin(tIdle * 0.8) * 0.05,
    8, dt,
  );
  if (armR) {
    const swing = armR.userData.swing || 0;
    if (swing > 0) {
      armR.rotation.x = -1.5 * Math.sin(swing * Math.PI / 0.4);
      armR.userData.swing = Math.max(0, swing - dt);
    } else {
      armR.rotation.x = THREE.MathUtils.damp(
        armR.rotation.x || 0,
        moving ? sw * 0.55 : -Math.sin(tIdle * 0.8) * 0.05,
        8, dt,
      );
    }
  }
  // Arm side-roll on the swing for an organic shoulder feel
  if (armL) armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z || 0, moving ? -0.15 + sw * 0.08 : -0.12, 6, dt);
  if (armR) armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z || 0, moving ?  0.15 - sw * 0.08 :  0.12, 6, dt);

  // Cooldowns tick
  for (const k2 of Object.keys(state.cooldowns)) {
    state.cooldowns[k2] = Math.max(0, state.cooldowns[k2] - dt);
  }

  // Foot stomp on each step (very light damage)
  if (moving) {
    const phase = state.walkPhase % (Math.PI * 2);
    if (!state._lastPhase) state._lastPhase = phase;
    if ((state._lastPhase < Math.PI && phase >= Math.PI) || (state._lastPhase > phase)) {
      // crossed step -- foot impact hits a small radius hard enough to
      // demolish vehicles / soldiers walked over and chip nearby buildings
      damageInRadius(k.root.position, 7 * MINI.k, 60, false, true);
      world.shake(0.08, 0.12);
      if (!waterFootfall(world, k.root.position, sprint)) audio.footstep();
    }
    state._lastPhase = phase;
  }
  } // end else (procedural animation)

  // Wading: depth under the kaiju eases the body down into the water and
  // feeds the wake. The GLB path leaves root y alone outside a stomp jump,
  // the procedural path rewrites it every frame (bob), so set vs. offset.
  const airborne = (state._stompJumpT || 0) > 0 || _climb.on;
  if (!ext) {
    updateWading(world, k.root.position, state.vel.x * (moving ? 1 : 0), state.vel.z * (moving ? 1 : 0), dt, airborne);
    if (!airborne) {
      if (k.glb) k.root.position.y = -wadeSink() + (world.prints?.sunk(k.glb) || 0);
      else k.root.position.y -= wadeSink();
    }
  }

  // Trigger powers (each group only while the control gate leaves it to the input)
  if (!ext && C.powers && !_onlineInputBlocked) {
    if (actDown('beam') || padInput.pressed.beam) { _powerAsked('beam'); fireBeam(); }
    if (actDown('roar') || padInput.pressed.roar) { _powerAsked('roar'); fireRoar(); }
    if (actDown('charge') || padInput.pressed.charge) { _powerAsked('charge'); fireCharge(); }
    if (C.ult && (actDown('ult') || padInput.pressed.ult)) { _powerAsked('ult'); fireUltimate(); }
    if (actDown('stomp') || padInput.pressed.stomp) { _powerAsked('stomp'); fireStomp(); }
  }
  _grabTick(dt, !ext && C.melee && !_onlineInputBlocked && !state._dash); // (GRAB / THROW: after the mixer, it raises the carrying arm)
  _viewTick();
  _meleeTick(dt, !ext && C.melee && !_onlineInputBlocked && !_grab.busy() && !state._dash && !state._sweep && _attackHeld());
  _reactTick(dt, k, ext);
  if (padInput.pressed.pause) togglePause();
}

// ------------------------- Damage direction indicator -------------------------
// Red chevrons around the screen centre pointing at whatever just shot the
// kaiju, so off-screen tanks/helis aren't invisible damage. Pooled DOM
// nodes; the angle is recomputed every frame against the camera so the
// chevron keeps tracking the source while the player turns.
const _dmgInd = [];
const DMG_IND_LIFE = 1.6;
const _indAngle = (dx, dz) => { camera.getWorldDirection(_tmpV1); return Math.atan2(dx * -_tmpV1.z + dz * _tmpV1.x, dx * _tmpV1.x + dz * _tmpV1.z); };
function addDamageIndicator(srcX, srcZ) {
  _reactX = srcX; _reactZ = srcZ; _reactFresh = true; // (which way the hit rocks the kaiju)
  const root = document.getElementById('dmg-indicators');
  if (!root || !state.kaiju) return;
  // Whoever is in the picture needs no arrow; two from the same side share one
  const kp = state.kaiju.root.position, a = _indAngle(srcX - kp.x, srcZ - kp.z);
  if (Math.abs(a) < 0.62) return;
  for (const d of _dmgInd) {
    if (d.t <= 0) continue;
    const da = Math.abs(((a - _indAngle(d.x - kp.x, d.z - kp.z) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (da < 0.6) { d.x = srcX; d.z = srcZ; d.t = DMG_IND_LIFE; return; }
  }
  let ind = _dmgInd.find((d) => d.t <= 0);
  if (!ind) {
    if (_dmgInd.length >= 3) ind = _dmgInd.reduce((a, b) => (a.t < b.t ? a : b));
    else {
      const el = document.createElement('div');
      el.className = 'dmg-ind';
      root.appendChild(el);
      ind = { el, x: 0, z: 0, t: 0 };
      _dmgInd.push(ind);
    }
  }
  ind.x = srcX; ind.z = srcZ; ind.t = DMG_IND_LIFE;
}
// Boss wind-up cue: one dedicated pulsing orange chevron that tracks the
// boss's LIVE position for the wind-up duration (it is often beside or
// behind the chase cam when it starts charging).
let _warnInd = null; // { el, src, t }
function addWarnIndicator(src, dur) {
  const root = document.getElementById('dmg-indicators');
  if (!root || !src) return;
  if (!_warnInd) {
    const el = document.createElement('div');
    el.className = 'dmg-ind warn';
    root.appendChild(el);
    _warnInd = { el, src: null, t: 0 };
  }
  _warnInd.src = src; _warnInd.t = dur;
}
function updateWarnIndicator(dt) {
  const w = _warnInd;
  if (!w || w.t <= 0 || !state.kaiju) return;
  w.t -= dt;
  if (w.t <= 0 || state.gameOver || !w.src.root || w.src.dead) {
    w.t = 0; w.el.style.opacity = '0'; return;
  }
  const kp = state.kaiju.root.position, sp = w.src.root.position;
  camera.getWorldDirection(_tmpV1);
  const fx = _tmpV1.x, fz = _tmpV1.z;
  const dx = sp.x - kp.x, dz = sp.z - kp.z;
  const ang = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
  w.el.style.transform = `translate(-50%, -50%) rotate(${ang}rad)`;
  w.el.style.opacity = '1';
}
world.onBossPhase = (boss) => {
  havocCallout('OVERDRIVE', boss.kind === 'dreadnought' ? 'THE DREADNOUGHT IS BURNING' : '');
  toast('⚠\uFE0E BOSS OVERDRIVE ⚠\uFE0E', 'bad');
  world.spawnExplosion(boss.root.position.clone().setY(10), 2.0);
  world.shake(0.9, 0.5);
  audio.bossSpawn();
};
world.onBossWindup = (kind, boss, dur) => {
  addWarnIndicator(boss, dur);
  if (kind === 'rain') toastMini('ROCKET RAIN · WATCH THE RINGS', 'bad hint');
  if (kind === 'volley') { if (typeof audio.bossWindup === 'function') audio.bossWindup(); }
  else if (typeof audio.bossSlamWarn === 'function') audio.bossSlamWarn();
};
function updateDamageIndicators(dt) {
  updateWarnIndicator(dt);
  if (!_dmgInd.length || !state.kaiju) return;
  const kp = state.kaiju.root.position;
  // Camera forward projected on the ground plane.
  camera.getWorldDirection(_tmpV1);
  const fx = _tmpV1.x, fz = _tmpV1.z;
  for (const d of _dmgInd) {
    if (d.t <= 0) continue;
    d.t -= dt;
    if (d.t <= 0 || state.gameOver) { d.t = 0; d.el.style.opacity = '0'; continue; }
    const dx = d.x - kp.x, dz = d.z - kp.z;
    // Screen-space angle (0 = up/ahead, positive = clockwise/right).
    const ang = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
    d.el.style.transform = `translate(-50%, -50%) rotate(${ang}rad)`;
    d.el.style.opacity = String(Math.min(1, d.t / (DMG_IND_LIFE * 0.5)));
  }
}

const _camRay = new THREE.Ray();
const _cameraQuery = new StructureRayQuery();
const _camHead = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
/** Camera boom length from origin along dir (unit) that stays out of the
 *  buildings: desiredDist, pulled in to 1.5u short of the first wall (never
 *  under minDist). Also the occlusion test for a mode's own camera. */
const _clearRay = new THREE.Ray(), _clearQuery = new StructureRayQuery();
function _camClearDist(origin, dir, desiredDist, minDist = 11) {
  _clearRay.set(origin, dir);
  const hit = _clearQuery.nearest(world, _clearRay, desiredDist + 2, true, .1);
  return hit && hit.distance < desiredDist ? Math.max(minDist, hit.distance - 1.5) : desiredDist;
}
// Havoc's boom between buildings (chaseCamera.js); in the open it stands where the rig puts it
const _chase = createChaseCamera();
const _chaseArm = { sin: 0, cos: 1, back: 40, up: 0, side: 0, vx: 0, vz: 0, girth: 12, crown: 12 };
const _camSee = new THREE.Vector3();
let _chasing = false;
// dt: real seconds since the last frame (clamped), also handed to a mode's camera
function updateCamera(dt=1/60) {
  if (lone) { lone.cameraUpdate(); return; }
  const k = state.kaiju;
  if (!k) return;
  // (in whatever view it was fired; a paused beam is still to burn)
  const beamDt = state.paused && !onlineSession ? 0 : dt;
  if (_beamView.left > 0) _beamView.left -= beamDt;
  else if (_beamView.k > 0) { _beamView.k *= Math.exp(-beamDt / 0.5); if (_beamView.k < 0.002) _beamView.k = 0; }
  // Sun offset stays constant relative to the kaiju so shadows follow it
  // through the city without ever overflowing the 90u shadow camera.
  if (sun && (sun.castShadow || _lookLevel !== 'tokyo')) {
    sun.position.copy(k.root.position).add(_sunOffset);
  }
  if (kcam.applyCamera(camera)) { _kcCam = true; return; } // (the highlights and the replay theater frame their own shots)
  if (_kcCam) { _kcCam = false; _fpLeave(); camera.near = _camNear(); camera.fov = CAM_FOV; camera.updateProjectionMatrix(); }
  if (localMatch && _wr?.W.running) {
    frameLocalPlayers(camera, _wr.W.player, _wr.W.rival, _wr.W.cam.hidden, dt);
    for (const [i, f] of [_wr.W.player, _wr.W.rival].entries()) {
      // (over the body: one on its back lies 13 u behind its feet, and low)
      if (f.lying) f.mid(localSeatPoint).setY(16); else { localSeatPoint.copy(f.pos); localSeatPoint.y += f.height + 5; }
      localSeatPoint.project(camera);
      const label = document.getElementById('local-marker-' + i);
      label.style.left = `${(localSeatPoint.x + 1) * 50}%`; label.style.top = `${(1 - localSeatPoint.y) * 50}%`;
    }
    return;
  }
  // A mode's camera (wrestling: fight cam, entrances, finishers) takes the
  // frame when it returns true; the chase cam below is the fallback.
  if (_camOverride && _camOverride(camera, Math.min(0.05, dt))) { _camOverridden = true; return; }
  if (_camOverridden) {
    _camOverridden = false;
    if (camera.fov !== CAM_FOV) { camera.fov = CAM_FOV; camera.updateProjectionMatrix(); }
  }
  if (_firstPersonCam(k, dt)) return;
  k.head.getWorldPosition(_camHead);
  const grapple = wrestling?.action;
  const paired = grapple?.paired;
  // Havoc frames the kaiju from behind its shoulder, looking up the street (CAM_RIGS);
  // a duel, a match's fallback and a grapple keep the high boom on the head.
  const rigKey = _mode === MODES.waves && !duel && !wrestling && !paired ? _camRigKey : 'far';
  const rig = CAM_RIGS[rigKey];
  if (rigKey !== _camRigNow) { _camRigNow = rigKey; _camRigBlend = 0; }
  const m = MINI.k; // (every length of the rig goes by the body's size)
  let desiredDist = rig.len * m, side = 0;
  if (paired) {
    const a = grapple.attacker.root.position, b = grapple.defender.root.position;
    _camHead.addVectors(a, b).multiplyScalar(.5);
    _camHead.y += 14;
    desiredDist = 51 + Math.min(19, a.distanceTo(b) * .32);
  }
  const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
  if (rig.shoulder) {
    // Pivot: over the feet, at the height of Gorrak's neck on a kaiju of this height. Not the
    // head bone: it sways with every step and swing (a camera this close would sway with it)
    // and sits anywhere from the neck to the crown, rig by rig.
    const rp = k.root.position, tall = k._camH || CAM_REF_TALL;
    // (the hole it stands in comes slower to the lens than to the feet: its own steps in a lawn do not rock the picture)
    const sunk = world.prints ? world.prints.sunk(k.glb) : 0;
    _camSunk += (sunk - _camSunk) * (1 - Math.exp(-beamDt / 0.8));
    _camHead.set(rp.x, rp.y - sunk + _camSunk + tall * CAM_PIVOT, rp.z);
    // (sized to the kaiju: the nine stand 0.9-1.2 of Gorrak's height)
    const s = THREE.MathUtils.clamp(tall / (CAM_REF_TALL * m), .85, 1.25) * m;
    desiredDist = rig.len * s;
    // While his beam burns the lens leans out past his shoulder and up, as far as the houses leave it room: from straight behind him he hid
    // what he breathed
    if (_beamView.left > 0) _beamView.k += (_beamRoom(k, rig, s, sinY, cosY) - _beamView.k) * (1 - Math.exp(-beamDt / 0.11));
    side = (rig.side + BEAM_LEAN.side * _beamView.k) * s;
    _camOffset.set(-sinY, (rig.up + BEAM_LEAN.up * _beamView.k - state.pitch * rig.pitchCam) / rig.len, -cosY).normalize().multiplyScalar(desiredDist);
    // over the right shoulder: the kaiju stands left of centre and the street ahead is clear
    _camOffset.x += -cosY * side; _camOffset.z += sinY * side;
    // never under the street
    if (_camHead.y + _camOffset.y < CAM_FLOOR * m) _camOffset.y = CAM_FLOOR * m - _camHead.y;
    desiredDist = _camOffset.length();
    _camOffset.multiplyScalar(1 / desiredDist);
  } else {
  _camOffset.set(
    -sinY,
    (rig.up - state.pitch * rig.pitchCam) * m / desiredDist,
    -cosY
  ).normalize();
  }

  if (paired) {
    const {x, z} = grapple.direction;
    _camOffset.set(z, .49, -x).normalize();
    if (!grapple.cameraSide) {
      _camRay.set(_camHead, _camOffset);
      const right = _cameraQuery.nearest(world, _camRay, desiredDist, true, .1)?.distance ?? desiredDist;
      _camOffset.x *= -1;
      _camOffset.z *= -1;
      _camRay.set(_camHead, _camOffset);
      const left = _cameraQuery.nearest(world, _camRay, desiredDist, true, .1)?.distance ?? desiredDist;
      grapple.cameraSide = left > right ? -1 : 1;
    }
    _camOffset.set(z * grapple.cameraSide - x * .16, .49,
      -x * grapple.cameraSide - z * .16).normalize();
  }
  const target = _camTarget, chase = _chasing = _mode === MODES.waves && !duel && !wrestling && !paired;
  if (chase) {
    const A = _chaseArm, tall = k._camH || CAM_REF_TALL, rp = k.root.position;
    A.sin = sinY; A.cos = cosY; A.side = side;
    A.up = _camOffset.y * desiredDist;
    A.back = Math.sqrt(Math.max(m, desiredDist * desiredDist - A.up * A.up - side * side));
    A.vx = state.vel.x; A.vz = state.vel.z;
    A.girth = (fightRadius(state.monsterKey) + 1) * m; A.crown = Math.max(4 * m, rp.y + tall - _camHead.y); A.body = collideRadius(state.monsterKey) * m; A.k = m;
    if (_camRigBlend === 0) _chase.reset();
    if (_climb.wall) { _climbCam(_camHead, desiredDist, side, m, target); _climbSeen = true; } else { if (_climbSeen) { _climbSeen = false; _chase.reset(); } _chase.solve(world.buildingGrid, _camHead, A, dt, target); if (_climb.on) _roofCam(_camHead, target, m, dt); else _roof.b = null; }
  } else {
  let dist = desiredDist;
  _camRay.set(_camHead, _camOffset);
  const obstruction=_cameraQuery.nearest(world,_camRay,desiredDist+2,true,.1);
  if(obstruction&&obstruction.distance<dist)dist=Math.max(11,obstruction.distance-1.5);

  target.copy(_camHead).addScaledVector(_camOffset, dist);
  // Don't let the occlusion pull-in park the camera inside the kaiju's own
  // body (Tridon's wings filled the screen in melee against the boss).
  // If the target lands within the body cylinder, lift it over the
  // shoulders instead, easing so the move isn't a snap.
  if (k._camR) {
    const rp = k.root.position;
    const r = k._camR + 3;
    const top = rp.y + k._camH + 4;
    const hx = target.x - rp.x, hz = target.z - rp.z;
    if (hx * hx + hz * hz < r * r && target.y < top) {
      const inside = 1 - Math.sqrt(hx * hx + hz * hz) / r; // 0 at edge, 1 at axis
      target.y = Math.max(target.y, target.y + (top - target.y) * Math.min(1, 0.6 + inside));
    }
  }
  }
  // Camera shake
  if (world._shakeTime > 0 && !state.paused) {
    target.x += (Math.random() - 0.5) * world._shakeMag * 2 * m;
    target.y += (Math.random() - 0.5) * world._shakeMag * 2 * m;
    target.z += (Math.random() - 0.5) * world._shakeMag * 2 * m;
    world._shakeTime -= dt;
    if (world._shakeTime <= 0) world._shakeMag = 0;
  }
  camera.position.lerp(target, cameraFollowAlpha(dt));
  if (broken()) _camOverGround(camera.position, m);
  if (chase && _climb.on && !_climb.wall) _roofKeep(_camHead, camera.position, m);
  if (chase) _chase.settle(_camHead, camera.position, Math.max(_chaseArm.girth, _chaseArm.crown) + 5 * m);
  _camLook.copy(_camHead);
  if (!paired) {
    // The look point: down the facing, where the beam goes, so the middle of the screen is
    // what the kaiju is aimed at (the far rig looks at the head itself)
    // (from a raised boom, nearer and lower: the kaiju and the street before it)
    const up = chase ? _chase.raised : 0, ahead = rig.ahead + (Math.min(rig.ahead, 30) - rig.ahead) * up;
    if (_climb.wall) _camLook.y += (2.5 + state.pitch * 22) * m; else {
    _camLook.x += sinY * ahead * m; _camLook.z += cosY * ahead * m;
    _camLook.y += (rig.lift * (1 - up) + state.pitch * rig.pitchLook - 14 * up * (rig.shoulder ? 1 : 0)) * m;
    if (chase) _camKeepIn(k, _camLook);
    }
  }
  // A change of rig (the setting, the wheel) eases the look point over instead of snapping it
  if (_camRigBlend < 1) {
    _camRigBlend = Math.min(1, _camRigBlend + dt * 2.5);
    if (_camLookPrev.lengthSq() > 0) _camLook.lerpVectors(_camLookPrev, _camLook, cameraFollowAlpha(dt));
  }
  _camLookPrev.copy(_camLook);
  camera.lookAt(_camLook);
}

/** The lens stays over the ground there is: the rim of a crater is as high as a small kaiju's knee, and one that stands in a hole looks
 *  out over its edge, not into it. */
function _camOverGround(p, m) {
  const e = 1.1 * m + 0.25, h = Math.max(groundY(p.x, p.z), groundY(p.x + e, p.z), groundY(p.x - e, p.z), groundY(p.x, p.z + e), groundY(p.x, p.z - e)) + 0.35 + 1.1 * m;
  if (p.y < h) p.y = h;
}

/** The lens while it climbs: out from the wall and a little below its shoulders, round it as far as the wall lets the player look, and
 *  nearer where a house across the street is in the way. (The chase's own boom, with a street behind it, rose to look down on the roof.) */
let _climbSeen = false;
/** On a ledge or a roof: the building stood on is no box to the chase camera (it is inside that box), and its upper floors stood
 *  between the lens and the kaiju, or round the lens. The boom is raised over them, or cut short of them, by the model itself. */
const _roof = { b: null, shape: null, up: 0 };
function _roofFree(p, dx, dy, dz, len, m) { // how far along that way before the building stood on
  const s = _roof.shape, flat = Math.hypot(dx, dz); if (!s || flat < 1e-3) return len;
  for (let i = 0; i <= 8; i++) { const at = len * i / 8, y = p.y + dy * at; if (y > s.h) return len; const w = s.wall(p.x, y, p.z, dx / flat, dz / flat, flat * at + 1.3 * m); if (w) return Math.max(0, Math.min(at, w.t / flat - 1.3 * m)); if (i && s.top(p.x + dx * at, p.z + dz * at) > y - 0.6 * m) return len * (i - 1) / 8; }
  return len;
}
function _roofCam(p, out, m, dt) {
  const b = _climb.S.b, fresh = !_roof.b; if (b && b !== _roof.b) { _roof.b = b; _roof.shape = _climbShapes.get(b) || null; }
  if (!_roof.shape) return;
  const x = out.x - p.x, y = out.y - p.y, z = out.z - p.z, len = Math.hypot(x, y, z), flat = Math.hypot(x, z); if (flat < 1e-3) return;
  const u0 = Math.atan2(y, flat), hx = x / flat, hz = z / flat; let to = 0, best = -1;
  for (let i = 0; i < 6; i++) { const u = Math.min(1.35, u0 + i * 0.22), f = _roofFree(p, hx * Math.cos(u), Math.sin(u), hz * Math.cos(u), len, m) / len - i * 0.06; if (f > best + 0.02) { best = f; to = u - u0; } }
  _roof.up += (Math.max(0, to) - _roof.up) * (fresh ? 1 : 1 - Math.exp(-dt * (to > _roof.up ? 9 : 2.5)));
  const u = Math.min(1.4, u0 + _roof.up), dx = hx * Math.cos(u), dy = Math.sin(u), dz = hz * Math.cos(u), l = Math.max(1.5 * m, _roofFree(p, dx, dy, dz, len, m));
  out.set(p.x + dx * l, p.y + dy * l, p.z + dz * l);
}
/** The lens on its way there (it lags): in along its line until it is out of the building. */
function _roofKeep(p, c, m) {
  const x = c.x - p.x, y = c.y - p.y, z = c.z - p.z, len = Math.hypot(x, y, z); if (!_roof.shape || len < 1e-3) return;
  const f = _roofFree(p, x / len, y / len, z / len, len, m); if (f < len) { const k = Math.max(f, 1.5 * m) / len; c.set(p.x + x * k, p.y + y * k, p.z + z * k); }
}
const _CLIMB_VIEWS = [[0, 0], [-0.5, 0], [0.5, 0], [0, 0.45], [-0.95, 0.1], [0.95, 0.1], [0, 0.9], [-1.3, 0.2], [1.3, 0.2]], _climbView = { a: 0, u: 0, len: 0, i: 0, t: -1 };
function _climbCam(p, dist, side, m, out) {
  const S = _climb.S, V = _climbView, w = Math.atan2(-S.nx, -S.nz), d = Math.atan2(Math.sin(state.yaw - w), Math.cos(state.yaw - w)), fresh = !(world.time - V.t < 0.2 && world.time >= V.t), dt = fresh ? 1 : world.time - V.t; V.t = world.time;
  const sx = p.x + S.nx * 0.5, sz = p.z + S.nz * 0.5, want = dist * 1.1, dir = _tmpV3;
  const aim = (da, du) => { const a = w + THREE.MathUtils.clamp(THREE.MathUtils.clamp(d, -1.2, 1.2) + da, -1.4, 1.4), u = THREE.MathUtils.clamp(-0.08 - state.pitch * 0.9 + du, -1.1, 1.2), f = Math.cos(u); return dir.set(-Math.sin(a) * f, Math.sin(u), -Math.cos(a) * f); };
  const free = () => _chase.clear(sx, p.y, sz, dir.x, dir.y, dir.z, want, 1.4 * m);
  _chase.gather(world.buildingGrid, p.x, p.z, want + 4, collideRadius(state.monsterKey) * m);
  // (straight out from the wall if the street has room; else along it or from above, whichever is clear. The present view keeps its place for a small gain)
  let best = -1e9, at = 0;
  for (let i = 0; i < _CLIMB_VIEWS.length; i++) { const [da, du] = _CLIMB_VIEWS[i]; aim(da, du); const c = free() / want - 0.13 * (Math.abs(da) + Math.abs(du)) + (i === V.i ? 0.08 : 0); if (c > best) { best = c; at = i; } }
  V.i = at; const k = fresh ? 1 : 1 - Math.exp(-dt * 6); V.a += (_CLIMB_VIEWS[at][0] - V.a) * k; V.u += (_CLIMB_VIEWS[at][1] - V.u) * k;
  aim(V.a, V.u); const c = free(); V.len = fresh || c < V.len ? c : V.len + (c - V.len) * (1 - Math.exp(-dt * 3));
  out.set(sx + dir.x * V.len, Math.max(0.5, p.y + dir.y * V.len), sz + dir.z * V.len);
}

/** How far (0..1) the lens can lean out while a beam burns: the furthest of four steps that has the boom clear of the houses all the way there. */
const _leanArm = { sin: 0, cos: 1, back: 40, up: 0, side: 0, vx: 0, vz: 0, body: 0 };
function _beamRoom(k, rig, s, sinY, cosY) {
  if (reducedCombatMotion) return 0;
  const A = _leanArm; A.sin = sinY; A.cos = cosY; A.vx = state.vel.x; A.vz = state.vel.z; A.body = collideRadius(state.monsterKey) * MINI.k; A.k = MINI.k;
  let room = 0;
  for (let f = 0.25; f <= 1; f += 0.25) {
    const t = (rig.up + BEAM_LEAN.up * f - state.pitch * rig.pitchCam) / rig.len, d = rig.len * s / Math.sqrt(1 + t * t);
    A.back = d; A.up = Math.max(t * d, CAM_FLOOR * MINI.k - _camHead.y); A.side = (rig.side + BEAM_LEAN.side * f) * s;
    if (!_chase.room(world.buildingGrid, _camHead, A)) break;
    room = f;
  }
  return room;
}

/** Lower the look point until the kaiju's shoulders are inside the picture (in the open they always are). */
function _camKeepIn(k, look) {
  const rp = k.root.position, c = camera.position, tall = k._camH || CAM_REF_TALL;
  _camSee.set(rp.x, rp.y + tall * 0.62, rp.z).sub(c);
  const flat = Math.hypot(_camSee.x, _camSee.z), body = Math.atan2(_camSee.y, flat), lim = body + THREE.MathUtils.degToRad(camera.fov) * 0.5 * 0.62;
  const lx = look.x - c.x, lz = look.z - c.z, l = Math.hypot(lx, lz), at = Math.atan2(look.y - c.y, l);
  if (at > lim) look.y = c.y + Math.tan(Math.max(-1.45, lim)) * l;
}

// ------------------------- World tick -------------------------
// (perf) phones: each live effect is 1-6 draws, and in a brawl or a rampage
// they were ~500 of a phone frame's ~750 draws (21-28 ms at 4x CPU); the
// oldest give way first (smoke and dust tails), the newest always show
const MAX_EFFECTS = isMobile ? (Q_LOW ? 45 : 60) : 180;
const MAX_DEBRIS  = isMobile ? (Q_LOW ? 30 : 40) : 140;

// Debris cleanup: only dispose geometries / materials that the mesh owns.
// GLB-cloned debris shares geom + material with the template (Three.js
// Mesh.copy is shallow), so disposing them would thrash GPU buffers and
// risk freeing resources still in use by living siblings.
function _disposeDebris(d) {
  if (d) d._of = null; // (a pooled chunk outlives its city: what it fell off must not stay with it)
  d?.traverse?.((o) => {
    if (!o.userData?._ownedMat) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose?.();
    }
  });
}

let _debrisFrame = 0;
const _dwN = new THREE.Vector3();
function _debrisWall(d, u) {
  const p = d.position, r = 0.25;
  world.buildingGrid.forEachNear(p.x, p.z, 12, (b) => {
    if (b.destroyed || p.y > b.h || b.fest || b.isFence) return;
    const ox = p.x, oz = p.z;
    if (b.obb) { const t = obbTouch(p, r, b); if (!t) return; obbPush(p, r, b, t); }
    else {
      const px = b.w / 2 + r - Math.abs(p.x - b.x), pz = b.d / 2 + r - Math.abs(p.z - b.z);
      if (px <= 0 || pz <= 0) return;
      if (px < pz) p.x += Math.sign(p.x - b.x || 1) * px; else p.z += Math.sign(p.z - b.z || 1) * pz;
    }
    // (out along the wall's normal: what was flying into it comes back off it, slower)
    _dwN.set(p.x - ox, 0, p.z - oz);
    const nl = _dwN.length();
    if (nl < 1e-5) return;
    _dwN.multiplyScalar(1 / nl);
    const vn = u.vel.x * _dwN.x + u.vel.z * _dwN.z;
    if (vn < 0) { u.vel.x -= 1.35 * vn * _dwN.x; u.vel.z -= 1.35 * vn * _dwN.z; u.vel.x *= 0.7; u.vel.z *= 0.7; u.angVel.multiplyScalar(0.7); }
  });
}
function updateWorldEffects(dt) {
  world._fxSpawned = 0;
  world._dbSpawned = 0;
  // (an online guest has no updateWorld: his buildings stood at the first instant of their fall for the whole match)
  if (onlineSession?.seat === 1) { world.kaijuPos = state.kaiju ? state.kaiju.root.position : null; world.tickFalls?.(); }
  tickStand(); tickCarGround(dt, world); unitsOnGround(world.enemies, dt); // (what a blow has broken the ground under is set down on it)
  if (state.kaiju) updateContactShadows(scene, state.kaiju.root.position.x, state.kaiju.root.position.z, world.enemies, state.cars || [], state.civilians || []);
  // Shared instanced sparks/shrapnel/embers (one draw for all of them).
  vfx.tickParticles(dt);
  // Effects
  for (let i = world.effects.length - 1; i >= 0; i--) {
    world.effects[i].tick(dt);
    if (world.effects[i].dead) world.effects.splice(i, 1);
  }
  updateAtomicBlasts(dt); // pooled breath bolts + detonations (not in world.effects: never trimmed)
  updateKaijuPowers(dt); // the newer kaiju's powers (likewise)
  updateCastPresence(dt);
  // Cap effect count -- splice once instead of shifting in a loop (O(n) vs O(n^2))
  if (world.effects.length > MAX_EFFECTS) {
    // (a thrown tank and a swatted jet are in this list too: they fly on, or they went out in mid-air with no crash)
    let drop = world.effects.length - MAX_EFFECTS, n = 0;
    for (const e of world.effects) {
      if (drop > 0 && !e.flung && !e.wreck && !e.keep) { drop--; finishEffect(e); } // (ends it through its own cleanup: sprites, layers, pooled lights)
      else world.effects[n++] = e;
    }
    world.effects.length = n;
  }

  _debrisFrame++;
  const hole = broken();
  // Debris physics: falls, bounces with friction and tumbles less each bounce, comes to
  // rest on the street (a slab kicks up a puff of dust when it first lands hard), and
  // shrinks away over its last half-second instead of blinking out
  for (let i = world.debris.length - 1; i >= 0; i--) {
    const d = world.debris[i], u = d.userData, gy = hole ? groundY(d.position.x, d.position.z) : 0; // (the ground under it, as broken as it is)
    if (u.rest && gy !== (u.gy || 0)) { if (gy < d.position.y - 0.05) { u.rest = false; u.vel.set(0, 0, 0); } else d.position.y = gy; u.gy = gy; }
    if (!u.rest) {
      // A chunk that fell into water sinks slowly instead of bouncing
      if (u.sunk) u.vel.y = -2.5;
      else u.vel.y -= 30 * dt;
      d.position.addScaledVector(u.vel, dt);
      // (the three angles in one: each one set on its own works out the quaternion again)
      const av = u.angVel, dr = d.rotation;
      dr.set(dr.x + av.x * dt, dr.y + av.y * dt, dr.z + av.z * dt);
      // A chunk that flies into a standing building bounces off its wall (docs/destruction-plan.md 3.3; every
      // other frame per chunk, the buildings within a cell or so: a wide one centred far off is missed)
      if (!u.sunk && d.position.y > 0.3 && ((i + _debrisFrame) & 1) === 0 && world.buildingGrid) _debrisWall(d, u);
    }
    if (u.sunk) {
      if (d.position.y < -5) u.life = 0;
    } else if (d.position.y < Math.min(0, gy) && !u.landed && (u.landed = true)
      && waterImpact(world, d.position.x, d.position.z, 0.6, 'debris')) {
      u.sunk = true;
      u.vel.x *= 0.2; u.vel.z *= 0.2;
    } else if (d.position.y < gy && !u.rest) {
      if (u.big && !u.dusted && u.vel.y < -9) {
        u.dusted = true;
        world.spawnDustBurst(new THREE.Vector3(d.position.x, gy, d.position.z), 2 + d.scale.x * 0.4, 3);
      }
      d.position.y = u.gy = gy;
      u.vel.x *= 0.5; u.vel.z *= 0.5;
      if (u.lump && u.vel.y < -7) lumpFalls(world, d.position.x, d.position.z, u.lump, null, u.vel, undefined, d._of || null); // (what it weighs, the street feels)
      u.vel.y = Math.abs(u.vel.y) * 0.3;
      u.angVel.multiplyScalar(0.55);
      if (u.vel.y < 1.2 && Math.abs(u.vel.x) + Math.abs(u.vel.z) < 1.5) u.rest = true;
      u.life -= dt;
    }
    u.life -= dt;
    if (u.life > 0 && u.life < 0.5) {
      if (!u.s0) u.s0 = d.scale.clone();
      d.scale.copy(u.s0).multiplyScalar(Math.max(0.02, u.life / 0.5));
    }
    if (u.life <= 0) {
      if (u.s0) { d.scale.copy(u.s0); u.s0 = null; }   // (a pooled chunk goes back at its size)
      scene.remove(d);
      _disposeDebris(d);
      world.debris.splice(i, 1);
    }
  }
  // Cap debris in a single splice (avoids O(n^2) shift cascade)
  if (world.debris.length > MAX_DEBRIS) {
    const drop = world.debris.length - MAX_DEBRIS;
    for (let i = 0; i < drop; i++) {
      const d = world.debris[i];
      if (d && d.parent) d.parent.remove(d);
      _disposeDebris(d);
    }
    world.debris.splice(0, drop);
  }


  flushBodiesIM(world.bodiesIM);
}
// What comes a moment later in a run, on the run's own clock: it waits through a pause, slows with
// slow motion and is gone with the run (setTimeout did none of that: quitting in the 1.8 s after a
// wave opened its cards over the title screen, and the next run began paused under them).
const _soon = [];
function later(sec, fn) { _soon.push({ t: sec, fn }); }
function _tickSoon(dt) {
  for (let i = 0; i < _soon.length; i++) { const j = _soon[i]; if ((j.t -= dt) <= 0) { _soon.splice(i--, 1); j.fn(); } }
}
// The seconds between the end of a Havoc run and its highlights: what is in the air comes down, burns out, falls over,
// and the units fight on. (Everything used to stop with the run: a beam half burnt, its flash and the smoke hung there
// while the kaiju fell, and the last highlight filmed it.) Nobody's doing any more: it scores for no one.
const AFTERMATH = 8; // s, where no highlights take over
function _aftermath(dt) {
  world.time += dt;
  skyMat.uniforms.time.value = world.time;
  const kpos = state.kaiju.root.position, was = _dmgSrc, score = state.score;
  _dmgSrc = 'env';
  try {
    updateWorldEffects(dt);
    for (const e of world.enemies) if (!e.dead && !(e._stunT > 0)) e.update(dt, world, kpos);
    for (let i = world.shells.length - 1; i >= 0; i--) {
      const s = world.shells[i], p = s.mesh.position.addScaledVector(s.vel, dt);
      if ((s.life -= dt) > 0 && p.y > 0 && p.distanceTo(kpos) > 6 && !_shellHitsBuilding(p)) continue;
      world.spawnExplosion(p.clone(), 0.4);
      scene.remove(s.mesh);
      world.shells.splice(i, 1);
    }
    for (let i = state.artyShells.length - 1; i >= 0; i--) {
      const s = state.artyShells[i];
      s.vel.y -= s.gravity * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if ((s.life -= dt) > 0 && s.mesh.position.y > 0) continue;
      world.spawnExplosion(s.target.clone().setY(0), 1.5); world.groundBlow('shell', s.target.x, s.target.z);
      scene.remove(s.mesh);
      if (s.ring) landingDone(s.ring);
      disposeInstance(s.mesh);
      state.artyShells.splice(i, 1);
    }
    for (let i = state.airstrikes.length - 1; i >= 0; i--) { // (and a bomb on its way comes down: it hung in the sky over the result)
      const a = state.airstrikes[i];
      if (a.mesh && (a.timer -= dt) > 0) { a.mesh.position.set(a.x, 0, a.z).addScaledVector(a.way, -a.timer); landingClock(a.ring, world.time, 1 - a.timer / 2.2, 0.6); continue; }
      if (a.mesh) { world.spawnExplosion(new THREE.Vector3(a.x, 0, a.z), 2.0); world.groundBlow('bomb', a.x, a.z); }
      landingDone(a.ring);
      state.airstrikes.splice(i, 1);
    }
    if (world.cityAnimators) for (const a of world.cityAnimators) a.update(dt, world.time);
  } finally { _dmgSrc = was; state.score = score; } // (a blast of the player's own still going off has its source with it)
}
const _lastCrack = new THREE.Vector3(1e6, 0, 0);
/** A round bursts on a hide (centre c, r out from it), thrown back the way it came. (It went off 5 u from the middle of the body:
 *  inside it, where nobody could see that they were being hit.) */
/** How near the shell came to c on the way it went this step (it covers more than a small kaiju's width in one). */
function _shellNear(s, c, dt) {
  const p = s.mesh.position, v = s.vel, l2 = v.lengthSq() || 1, back = THREE.MathUtils.clamp(((p.x - c.x) * v.x + (p.y - c.y) * v.y + (p.z - c.z) * v.z) / l2, 0, dt);
  return Math.hypot(p.x - v.x * back - c.x, p.y - v.y * back - c.y, p.z - v.z * back - c.z);
}
function _shellOnHide(s, c, r, m = 1) {
  const back = s.vel.clone().normalize().negate(), p = s.mesh.position;
  audio.explosion(0.5);
  world.spawnBallisticImpact(new THREE.Vector3(c.x + back.x * r + (Math.random() - 0.5) * 3 * m, Math.max(2 * m, p.y + (Math.random() - 0.25) * 8 * m), c.z + back.z * r + (Math.random() - 0.5) * 3 * m), back, s.type === 'rifle' ? 'helicopter' : 'shell', 'kaiju');
}
function updateWorld(dt, dtReal = dt) {
  if (state.paused || state.gameOver) return;
  _tickSoon(dt);
  if (state.paused || state.gameOver) return; // (one of them may have ended or held the run)
  updateWorldEffects(dt);
  // Enemies
  const kpos = state.kaiju ? state.kaiju.root.position : new THREE.Vector3();
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    if (e.dead) { world.enemies.splice(i, 1); continue; }
    if (e === duel && wrestling?.locked(wrestling.rival)) continue;
    if (e._stunT > 0) {
      // Paralyzing Roar, a command tank lost: the unit stands dead, arcing, until it wears off
      e._stunT -= dt;
      if ((e._stunFx = (e._stunFx || 0) - dt) <= 0) {
        e._stunFx = 0.42 + (e._unitId || 0) % 5 * 0.04;
        _stunAt.copy(e.root.position); _stunAt.y += e.type === 'mech' ? 6.8 : e.type === 'boss' ? 14 : e.type === 'soldier' ? 1.1 : 1.9;
        _stunAt.x += (Math.random() - 0.5) * 2.4; _stunAt.z += (Math.random() - 0.5) * 2.4;
        world.spawnHitPulse(_stunAt, 0x9fe8ff); world.spawnSparks(_stunAt.clone(), 4);
      }
      continue;
    }
    // (a run-in sent after the rival kaiju hunts it instead: spawnRunIn)
    e.update(dt, world, e._tgtRival && _rival ? _rival.root.position : kpos);
  }
  audio.updateAmbience(world.enemies, kpos);
  audio.updateStages(world.festStages, kpos, camera);

  // Shells -- compute kaiju centre once per frame, not per shell
  if (state.kaiju) {
    _tmpV3.copy(state.kaiju.root.position); _tmpV3.y += 8 * MINI.k;
  }
  for (let i = world.shells.length - 1; i >= 0; i--) {
    const s = world.shells[i];
    s.mesh.position.addScaledVector(s.vel, dt);
    s.life -= dt;
    if (s.smoke) { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = s.smoke; world.spawnSmoke(s.mesh.position.clone(), 0.42, true); } } // (a rocket's smoke trail)
    // Hit kaiju?
    if (state.kaiju) {
      if (MINI.k < 1 ? _shellNear(s, _tmpV3, dt) < 1.7 : s.mesh.position.distanceTo(_tmpV3) < 5) {
        const dealt = hurtKaiju(s.damage);
        _shellOnHide(s, state.kaiju.root.position, 7.5 * MINI.k, MINI.k);
        world.shake(0.25, 0.2);
        state.damageFlash = Math.min(1, state.damageFlash + dealt / 60);
        // Point the damage indicator back along the shell's flight path.
        addDamageIndicator(s.mesh.position.x - s.vel.x, s.mesh.position.z - s.vel.z);
        audio.shellHit();
        scene.remove(s.mesh);
        world.shells.splice(i, 1);
        continue;
      }
    }
    // The rival kaiju stops shells too (its body as an upright cylinder)
    if (_rival && _rival.targetable) {
      const rp = _rival.root.position, sp = s.mesh.position;
      const dx = sp.x - rp.x, dz = sp.z - rp.z, hitR = _rival.radius * 0.6;
      if (dx * dx + dz * dz < hitR * hitR && sp.y > rp.y && sp.y < rp.y + _rival.height) {
        _rival.takeHit(s.damage, 'military', sp.x - s.vel.x, sp.z - s.vel.z);
        _shellOnHide(s, rp, hitR);
        scene.remove(s.mesh);
        world.shells.splice(i, 1);
        continue;
      }
    }
    // Buildings block fire: a shell entering a footprint bursts on it.
    if (_shellHitsBuilding(s.mesh.position)) {
      // (on the face of the wall, thrown back the way it came: it went off inside, where only its smoke came out)
      const back = s.vel.clone().normalize().negate(); audio.explosion(0.35);
      world.spawnBallisticImpact(s.mesh.position.clone().addScaledVector(back, 1.8), back, s.type === 'rifle' ? 'infantry' : 'shell', 'concrete');
      scene.remove(s.mesh);
      world.shells.splice(i, 1);
      continue;
    }
    if (s.life <= 0 || (s.mesh.position.y < 0 && (!broken() || (s.vel.y <= 0 && s.mesh.position.y < groundY(s.mesh.position.x, s.mesh.position.z))))) { // (one fired up out of a crater starts below the street)
      world.spawnExplosion(s.mesh.position.clone(), 0.4);
      scene.remove(s.mesh);
      world.shells.splice(i, 1);
    }
  }

  // The game mode's turn: the wave check (waves), or the match (wrestling)
  _mode.update(dt, dtReal);
  if (_rival) _rivalWorldTick(dt); // the rival kaiju wades and crushes what it stands on, as the player does

  // Slowly regenerate small rage when idle (rageGain upgrade)
  if (_rules.passiveRage) state.rage = Math.min(state.maxRage, state.rage + dt * (duel ? 5 : state.run ? state.run.diff.rage : 1.5) * state.upgrades.rageGainMult);
  if (_rules.passiveRage) addRage(0); // (what fills by itself is announced too)
  // Adrenal Glands: the share of the cooldown tick the upgrade adds
  if (state.upgrades.cdMult > 1) {
    const extra = dt * (state.upgrades.cdMult - 1);
    for (const name in state.cooldowns) if (state.cooldowns[name] > 0) state.cooldowns[name] = Math.max(0, state.cooldowns[name] - extra);
  }
  // Passive HP regen if upgraded
  if (state.upgrades.regenRate > 0) {
    state.hp = Math.min(state.maxHp, state.hp + state.upgrades.regenRate * dt);
  }
  if (state._dmgWindow) state._dmgWindow *= Math.exp(-dt / DPS_WINDOW);
  // Out-of-combat regen: after OOC_REGEN_DELAY s without taking damage.
  if (_rules.oocRegen && !duel && !state.gameOver && state.hp > 0 && world.time - (state._lastHurtT || 0) > OOC_REGEN_DELAY) {
    state.hp = Math.min(state.maxHp, state.hp + OOC_REGEN_RATE * dt);
  }
  // Decay damage flash
  if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 1.6);
  updateDamageIndicators(dt);

  // Flush any pending GPU uploads for the building InstancedMesh once per
  // frame instead of once per damage event.
  flushBodiesIM(world.bodiesIM);

  // ----- Combo timer -----
  if (state.combo > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      if (state.combo >= 8) toastMini(`COMBO ENDED · x${state.combo}`, '');
      state.combo = 0;
    }
  }

  // ----- Pickups -----
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const collected = state.pickups[i].update(dt, world, kpos);
    if (state.pickups[i].dead) state.pickups.splice(i, 1);
  }

  // ----- City animators (pigeon flocks etc.) -----
  if (world.cityAnimators) {
    world.kaijuPos = state.kaiju ? state.kaiju.root.position : null; // L train stomp test
    if (world.enemies.length) updateStreetFlow(dt, world);
    // The level's boats and trains know one kaiju position: with a rival
    // kaiju on the ground, the two take quarter-second turns being it (and
    // what the rival wrecks is not the player's score)
    const rivalTurn = _rival && _rival.root.position.y < 8 && (world.time % 0.5) < 0.25;
    if (rivalTurn) { world.kaijuPos = _rival.root.position; _dmgSrc = 'rival'; }
    for (let i = 0; i < world.cityAnimators.length; i++) {
      world.cityAnimators[i].update(dt, world.time);
    }
    if (rivalTurn) _dmgSrc = null;
  }

  // ----- Boundary barrier pulse -----
  // The cyan ring at the play-area edge fades in only when the kaiju is
  // within 60u of the boundary, so it stays invisible during normal play
  // but gives clear visual feedback the moment the player tries to wander
  // past the city limits.
  if (window.__barrier && state.kaiju) {
    const kx = state.kaiju.root.position.x;
    const kz = state.kaiju.root.position.z;
    const bd = world.bounds;
    const edgeDist = Math.min(kx - bd.minX, bd.maxX - kx, kz - bd.minZ, bd.maxZ - kz);
    const closeness = Math.max(0, (60 - edgeDist) / 60); // 0 beyond 60u from the edge, 1 at limit
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 3);
    if (window.__barrier.update) window.__barrier.update(kx, kz, closeness * (0.8 + 0.2 * pulse), world.time); else window.__barrier.mat.opacity = closeness * (0.18 + 0.20 * pulse);
    window.__barrier.mesh.visible = closeness > 0; // (fully clear, it still drew: both its sides, each with its program looked up again)
  }

  // ----- Cars -----
  for (let i = state.cars.length - 1; i >= 0; i--) {
    const c = state.cars[i];
    if (c.dead) { state.cars.splice(i, 1); continue; }
    if (c._held) continue; // (in the kaiju's hand: grabThrow.js)
    c.update(dt, world, kpos, 380, isMobile ? 48 : 40);
  }

  // ----- Civilians -----
  for (let i = state.civilians.length - 1; i >= 0; i--) {
    const cv = state.civilians[i];
    if (cv.dead) { state.civilians.splice(i, 1); continue; }
    cv.update(dt, world, kpos, 350);
  }
  // Trickle-respawn -- target population caps. Spawn rate scales with
  // the deficit so a big rampage triggers a flood of fresh civilians/
  // cars rather than a slow trickle.
  const civCap = _onRange() ? 0 : _onFirst() ? _firstCivs : Math.round((isMobile ? 34 : 160) * (world.pedShare ?? 1)); // (what a run starts with, or nearly: the streets thinned out to half)
  const civDeficit = Math.max(0, civCap - state.civilians.length);
  if (civDeficit > 0 && Math.random() < dt * Math.min(8, civDeficit * 0.35)) {
    const news = spawnCivilians(scene, 1, 350);
    state.civilians.push(...news);
  }
  const carCap = _onRange() ? 0 : _onFirst() ? FIRST_TRAFFIC : isMobile ? 80 : 540;
  const carDeficit = Math.max(0, carCap - state.cars.length);
  if (!onlineSession) { keepTrafficNear(state.cars, kpos, camera, dt, !!state.cars.length && !state.cars._filled); state.cars._filled = true; }
  if (carDeficit > 0 && Math.random() < dt * Math.min(10, carDeficit * 0.3)) {
    const news = spawnCars(scene, 1, 380, isMobile ? 48 : 40);
    state.cars.push(...news);
  }

  // ----- Artillery shells (parabolic) -----
  for (let i = state.artyShells.length - 1; i >= 0; i--) {
    const s = state.artyShells[i];
    s.life -= dt;
    s.vel.y -= s.gravity * dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.lookAt(_tracerAim.copy(s.mesh.position).add(s.vel)); // (the shell noses over along its arc)
    // Pulse the marker
    if (s.ring) {
      const t01 = 1 - Math.max(0, s.life - 1.0) / 2.4;
      landingClock(s.ring, world.time, t01, 0.7 + Math.sin(world.time * 8) * 0.2);
    }
    if (s.mesh.position.y <= 0 || s.life <= 0) {
      const impact = s.target.clone().setY(0);
      world.spawnExplosion(impact, 1.5);
      world.groundBlow('shell', impact.x, impact.z);
      world.shake(0.4, 0.4);
      // AOE damage to player and buildings
      damageInRadius(impact, 18, s.damage * 0.6, false, false, 'military', 'env');
      const dx = state.kaiju.root.position.x - impact.x;
      const dz = state.kaiju.root.position.z - impact.z;
      if (dx * dx + dz * dz < 18 * 18) {
        hurtKaiju(s.damage);
        addDamageIndicator(impact.x, impact.z);
      }
      scene.remove(s.mesh);
      if (s.ring) landingDone(s.ring);
      disposeInstance(s.mesh);
      state.artyShells.splice(i, 1);
    }
  }

  // ----- Air strikes -----
  // After wave 3, occasionally call in air strikes near the kaiju.
  // Never while a boss is alive: the duel's damage is telegraphed, and a
  // random strike finishing the player mid-fight felt unfair.
  const bossAlive = state.boss && !state.boss.dead;
  if (state.wave >= 3 && state.inWave && !bossAlive && Math.random() < dt * 0.07) {
    spawnAirStrike();
  }
  for (let i = state.airstrikes.length - 1; i >= 0; i--) {
    const a = state.airstrikes[i];
    a.timer -= dt;
    // (the bomb itself, in the last second: the blast used to come out of an empty sky)
    if (a.timer < 1 && a.timer > 0) { if (!a.mesh) { a.way = new THREE.Vector3((Math.random() - 0.5) * 60, -115, (Math.random() - 0.5) * 60); a.mesh = makeTracer(SHELL_PROFILES.arty, _tmpV3.set(a.x, 0, a.z).addScaledVector(a.way, -a.timer), a.way); } a.mesh.position.set(a.x, 0, a.z).addScaledVector(a.way, -a.timer); }
    landingClock(a.ring, world.time, 1 - Math.max(0, a.timer) / 2.2, 0.6 + Math.sin(world.time * 10) * 0.35);
    if (a.timer <= 0) {
      // Drop bombs in sequence
      const impact = new THREE.Vector3(a.x, 0, a.z);
      world.spawnExplosion(impact, 2.0);
      world.groundBlow('bomb', impact.x, impact.z);
      world.shake(1.0, 0.7);
      damageInRadius(impact, 22, 40, false, false, 'military', 'env');
      const dx = state.kaiju.root.position.x - a.x;
      const dz = state.kaiju.root.position.z - a.z;
      if (dx * dx + dz * dz < 22 * 22) {
        hurtKaiju(40);
      }
      landingDone(a.ring);
      state.airstrikes.splice(i, 1);
    }
  }
}

function spawnAirStrike() {
  const kpos = state.kaiju.root.position;
  // Lead the player slightly
  const leadX = kpos.x + state.vel.x * 0.6 + (Math.random() - 0.5) * 30;
  const leadZ = kpos.z + state.vel.z * 0.6 + (Math.random() - 0.5) * 30;
  const ring = landingMark(scene, leadX, leadZ, 22, 0xff5544);
  state.airstrikes.push({ x: ring.position.x, z: ring.position.z, ring, timer: 2.2 });
  toast('⚠\uFE0E AIR STRIKE INCOMING ⚠\uFE0E', 'bad');
}

// ------------------------- Minimap -------------------------
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
const MINIMAP_RANGE = _FIRST ? 130 : 380; // world units shown half-extent

let _mini = null, _miniDirty = true, _miniWater = null;
function _miniLayer(scale) {
  if (_mini && !_miniDirty && _mini.buildings === world.buildings && _mini.water === world.mapWater && _mini.scale === scale) return _mini;
  _miniDirty = false;
  // Cover every point the minimap can show: the play area (and the city)
  // plus the view's half-extent, at the minimap's own scale
  const bd = world.bounds || { minX: -330, maxX: 330, minZ: -330, maxZ: 330 };
  let x0 = bd.minX, x1 = bd.maxX, z0 = bd.minZ, z1 = bd.maxZ;
  for (const b of world.buildings) { const p = b.group.position; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const pad = MINIMAP_RANGE * 1.5;
  x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const canvas = (_mini && _mini.canvas) || document.createElement('canvas');
  const cw = Math.ceil((x1 - x0) * scale), chh = Math.ceil((z1 - z0) * scale);
  if (canvas.width !== cw || canvas.height !== chh) { canvas.width = cw; canvas.height = chh; }
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, cw, chh);
  // Water (levels that carry outlines): filled once per city into its own
  // canvas and copied in on every redraw, not refilled whenever a building
  // falls. (NYC's first layout froze 1-14 s on the first collapse inside the
  // GPU process's canvas raster (RasterDecoder, an ANGLE worker task) and not
  // with the minimap hidden; this repaint is the cheaper part to remove.)
  const wk = world.mapWater && `${x0}|${z0}|${cw}|${chh}`;
  if (wk && !(_miniWater && _miniWater.water === world.mapWater && _miniWater.key === wk)) {
    const wc = (_miniWater && _miniWater.canvas) || document.createElement('canvas');
    wc.width = cw; wc.height = chh;
    _miniWater = { canvas: wc, water: world.mapWater, key: wk };
    const c = wc.getContext('2d');
    c.fillStyle = world.winter ? '#86a3bd' : '#2f7fc9'; // (ice)
    // One path per body so overlaps (river mouth into the lake) don't cancel
    for (const w of world.mapWater) {
      c.beginPath();
      for (const ring of [w.polygon, ...(w.holes || [])]) {
        for (let i = 0; i < ring.length; i++) {
          const x = (ring[i][0] - x0) * scale, y = (ring[i][1] - z0) * scale;
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath();
      }
      c.fill('evenodd');
    }
    // (past the play area's edge the outlines stop, and half the map was black in the middle of the Bay: the wide waters go on
    //  from where they cross the edge, fading; a creek or a slip between two piers does not)
    const inRing = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
    const isWet = (x, z) => world.mapWater.some((w) => inRing(x, z, w.polygon) && !(w.holes || []).some((h) => inRing(x, z, h)));
    const STEP = 5, bx0 = (bd.minX - x0) * scale, bx1 = (bd.maxX - x0) * scale, bz0 = (bd.minZ - z0) * scale, bz1 = (bd.maxZ - z0) * scale;
    if (!_FIRST) for (const [side, from, to, at, far] of [['x', bd.minZ, bd.maxZ, bd.minX + 4, 0], ['x', bd.minZ, bd.maxZ, bd.maxX - 4, cw], ['z', bd.minX, bd.maxX, bd.minZ + 4, 0], ['z', bd.minX, bd.maxX, bd.maxZ - 4, chh]]) {
      const runs = [];
      for (let v = from + STEP / 2; v < to; v += STEP) {
        if (!(side === 'x' ? isWet(at, v) : isWet(v, at))) continue;
        const last = runs[runs.length - 1];
        if (last && v - last[1] < 26) last[1] = v; else runs.push([v, v]);
      }
      const edge = side === 'x' ? (far ? bx1 : bx0) : (far ? bz1 : bz0), g = side === 'x' ? c.createLinearGradient(edge, 0, far, 0) : c.createLinearGradient(0, edge, 0, far);
      const wet = world.winter ? '134, 163, 189' : '47, 127, 201'; g.addColorStop(0, `rgba(${wet}, 0.8)`); g.addColorStop(1, `rgba(${wet}, 0.3)`); c.fillStyle = g;
      for (let [a, b] of runs) {
        if (b - a < 34) continue;
        // (a shore that reaches the corner goes on round it)
        const o = side === 'x' ? z0 : x0, end = side === 'x' ? chh : cw, spread = side === 'x';
        const p = spread && a - from < 12 ? 0 : (a - STEP / 2 - o) * scale, q = spread && to - b < 12 ? end : (b + STEP / 2 - o) * scale;
        if (side === 'x') { c.clearRect(Math.min(edge, far), p, Math.abs(far - edge), q - p); c.fillRect(Math.min(edge, far), p, Math.abs(far - edge), q - p); }
        else { c.clearRect(p, Math.min(edge, far), q - p, Math.abs(far - edge)); c.fillRect(p, Math.min(edge, far), q - p, Math.abs(far - edge)); }
      }
    }
  }
  if (wk) c.drawImage(_miniWater.canvas, 0, 0);
  // The play area's edge
  c.strokeStyle = 'rgba(255, 214, 140, 0.55)'; c.lineWidth = 1.5;
  c.strokeRect((bd.minX - x0) * scale, (bd.minZ - z0) * scale, (bd.maxX - bd.minX) * scale, (bd.maxZ - bd.minZ) * scale);
  // Buildings: every footprint at its own size, a pixel short so the streets between them stay
  // open (dark ground). Brighter with height, landmarks gold. Painted once per city, like the water.
  for (const b of world.buildings) {
    if (b.destroyed) continue;
    const turned = Math.abs(Math.sin(b.group.rotation.y)) > 0.7071;
    const w = Math.max(2, Math.round(((turned ? b.d : b.w) || 8) * scale) - 1), d = Math.max(2, Math.round(((turned ? b.w : b.d) || 8) * scale) - 1);
    const x = Math.round((b.group.position.x - x0) * scale - w / 2), y = Math.round((b.group.position.z - z0) * scale - d / 2);
    c.fillStyle = isLandmark(b) ? '#ffcf5a' : b.h > 70 ? '#e6ebf5' : b.h > 28 ? '#b4bccb' : '#8b94a6';
    c.fillRect(x, y, w, d);
    b._miniDot = [x, y, w, d];
  }
  _mini = { canvas, x0, z0, scale, buildings: world.buildings, water: world.mapWater };
  return _mini;
}
/** A fallen building's dot off the cached layer: that 2 px square cleared and
 *  the water under it copied back, not the whole layer repainted. Repainting
 *  it on a collapse froze the first collapse of a run for 0.4-14 s (Chrome's
 *  2D raster in the GPU process: traced on NYC; gone with the minimap hidden). */
function _miniErase(b) {
  if (!_mini || _mini.buildings !== world.buildings) { _miniDirty = true; return; }
  if (!b._miniDot) return;
  const [x, y, w, d] = b._miniDot;
  b._miniDot = null;
  const c = _mini.canvas.getContext('2d');
  c.clearRect(x, y, w, d);
  if (_miniWater) c.drawImage(_miniWater.canvas, x, y, w, d, x, y, w, d);
  c.fillStyle = 'rgba(96, 58, 44, 0.85)'; c.fillRect(x, y, w, d); // the lot it left: rubble
}
/** START prewarm: the layer painted and every op a run makes on it (an erase,
 *  the blit into the minimap) done once while the loading screen is up. */
function _miniWarm() {
  if (!minimapCtx || !world.buildings) return;
  try {
    const L = _miniLayer((minimapCanvas.width / 2) / MINIMAP_RANGE), c = L.canvas.getContext('2d');
    c.fillStyle = 'rgba(96, 58, 44, 0.85)'; c.fillRect(0, 0, 3, 3);
    c.clearRect(0, 0, 3, 3);
    if (_miniWater) c.drawImage(_miniWater.canvas, 0, 0, 3, 3, 0, 0, 3, 3);
    minimapCtx.drawImage(L.canvas, 0, 0);
    minimapCtx.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);
  } catch (e) { /* the first real frame paints it */ }
}
function drawMinimap() {
  if (!minimapCtx || !state.kaiju) return;
  const cw = minimapCanvas.width, ch = minimapCanvas.height;
  const ctx = minimapCtx;
  ctx.clearRect(0, 0, cw, ch);
  // Ground: opaque and dark, so the light building blocks, blue water and bright blips all read
  // against it (the streets are the ground left between the blocks). A faint grid for scale.
  ctx.fillStyle = '#16201d';
  ctx.fillRect(0, 0, cw, ch);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const v = i * cw / 4;
    ctx.beginPath(); ctx.moveTo(v, 0); ctx.lineTo(v, ch); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(cw, v); ctx.stroke();
  }

  const kx = state.kaiju.root.position.x;
  const kz = state.kaiju.root.position.z;
  const scale = (cw / 2) / MINIMAP_RANGE;
  function w2m(x, z) { return [cw / 2 + (x - kx) * scale, ch / 2 + (z - kz) * scale]; }

  // Water and building dots: one cached world-space layer at the minimap's
  // scale, blitted around the kaiju (redrawn only when a building falls or
  // the city changes; drawing them every refresh was ~11 ms at 4x CPU)
  const L = _miniLayer(scale);
  ctx.drawImage(L.canvas, cw / 2 - (kx - L.x0) * scale, ch / 2 - (kz - L.z0) * scale);

  // (Every blip is a bright fill on a black backing a pixel larger: it stays legible over light
  // buildings and water, and survives the canvas being shown smaller than it is drawn.)
  // Pickups (gold)
  for (const p of state.pickups) {
    if (p.dead) continue;
    const [x, y] = w2m(p.root.position.x, p.root.position.z);
    if (x < 0 || y < 0 || x > cw || y > ch) continue;
    ctx.fillStyle = '#000'; ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 3, y - 3, 6, 6);
  }

  // The bounty: a gold diamond, pinned to the map's edge while it is off it
  if (state.run?.bounty) {
    const tp = state.run.bounty.target.group.position;
    const [bx, by] = w2m(tp.x, tp.z);
    const x = Math.max(10, Math.min(cw - 10, bx)), y = Math.max(10, Math.min(ch - 10, by));
    const r = 8 + 1.5 * Math.sin(world.time * 6);
    ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Air strikes (red ring on a black one)
  for (const a of state.airstrikes) {
    const [x, y] = w2m(a.x, a.z);
    if (x < 0 || y < 0 || x > cw || y > ch) continue;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ff3344'; ctx.lineWidth = 2.5; ctx.stroke();
  }

  // Enemies. Ground: red squares (infantry: small orange ones). Air: cyan crosses. Boss: big magenta.
  for (const e of world.enemies) {
    if (e.dead) continue;
    const [x, y] = w2m(e.root.position.x, e.root.position.z);
    if (x < 0 || y < 0 || x > cw || y > ch) continue;
    if (e.type === 'boss') {
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 8, y - 8, 16, 16);
      ctx.fillStyle = '#ff2fa0'; ctx.fillRect(x - 6, y - 6, 12, 12);
    } else if (e.type === 'jet' || e.type === 'heli') {
      ctx.fillStyle = '#001018'; ctx.fillRect(x - 6, y - 3, 12, 6); ctx.fillRect(x - 3, y - 6, 6, 12);
      ctx.fillStyle = '#5ce1ff'; ctx.fillRect(x - 5, y - 2, 10, 4); ctx.fillRect(x - 2, y - 5, 4, 10);
    } else if (e.type === 'soldier') {
      ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y - 3, 5, 5);
      ctx.fillStyle = '#ffb057'; ctx.fillRect(x - 2, y - 2, 3, 3);
    } else {
      ctx.fillStyle = '#000'; ctx.fillRect(x - 5, y - 5, 9, 9);
      ctx.fillStyle = '#ff3b30'; ctx.fillRect(x - 4, y - 4, 7, 7);
    }
  }
  // The rival kaiju: a large marker, pinned to the map's edge when it is off it
  if (_rival) {
    const [rx, ry] = w2m(_rival.root.position.x, _rival.root.position.z);
    const x = Math.max(9, Math.min(cw - 9, rx)), y = Math.max(9, Math.min(ch - 9, ry));
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 9, y - 9, 18, 18);
    ctx.fillStyle = '#ff2fa0'; ctx.fillRect(x - 7, y - 7, 14, 14);
  }

  // Kaiju arrow at center.
  challengeMode?.minimap(ctx, w2m, cw, ch);
  // Forward in world is (sin(yaw), 0, cos(yaw)). The minimap maps world
  // (+X, +Z) to screen (+X, +Y), so the arrow tip should aim at screen
  // (sin(yaw), cos(yaw)) from center. The triangle is drawn pointing
  // canvas-up; after ctx.rotate(R) the tip lands at (sin(R), -cos(R)).
  // Equating the two gives R = PI - yaw.
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(Math.PI - state.yaw);
  // (a chevron: green on a wide black edge, large enough to find at a glance)
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(9, 9); ctx.lineTo(0, 4); ctx.lineTo(-9, 9); ctx.closePath();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = '#6dff8f'; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

// ------------------------- Upgrade choice modal -------------------------
// img = painted card art (emoji icon is the fallback if it fails to load),
// ac = the card's accent glow.
// havoc: only offered in a Havoc run. once: offered until taken, then never
// again that run. A card without img shows its emoji.
const UPGRADE_POOL = [
  { id: 'hp',    icon: '❤️', img: './assets/ui/upgrades/hp.webp', ac: '#ff4466', name: 'TITAN HEART',    desc: '+30 max HP and full heal', apply: () => { state.maxHp += 30; state.hp = state.maxHp; } },
  { id: 'dmg',   icon: '💥', img: './assets/ui/upgrades/dmg.webp', ac: '#ff8a3c', name: 'CRUSHING BLOWS', desc: '+20% damage to everything', apply: () => { state.upgrades.dmgMult *= 1.2; } },
  { id: 'speed', icon: '🌪️', img: './assets/ui/upgrades/speed.webp', ac: '#7fe0ff', name: 'KAIJU FURY',     desc: '+15% movement speed',      apply: () => { state.upgrades.speedMult *= 1.15; } },
  { id: 'regen', icon: '🩸', img: './assets/ui/upgrades/regen.webp', ac: '#66ff99', name: 'REGEN SCALES',   desc: 'Heal 2 HP / sec passively', apply: () => { state.upgrades.regenRate += 2; } },
  { id: 'rage',  icon: '🔥', img: './assets/ui/upgrades/rage.webp', ac: '#ff7a2a', name: 'WRATH OVERFLOW', desc: '+50% rage gain',           apply: () => { state.upgrades.rageGainMult *= 1.5; } },
  { id: 'combo', icon: '⏱️', img: './assets/ui/upgrades/combo.webp', ac: '#ff3355', name: 'BLOOD FRENZY',   desc: '+1.5s combo timer',        apply: () => { state.comboMaxTimer += 1.5; } },
  { id: 'hpkit', icon: '✨', img: './assets/ui/upgrades/hpkit.webp', ac: '#ffe066', name: 'BATTLE READY',   desc: 'Restore 60 HP and 60 rage', apply: () => { state.hp = Math.min(state.maxHp, state.hp + 60); state.rage = Math.min(state.maxRage, state.rage + 60); } },
  // Power modifiers (Havoc runs only)
  { havoc: true, id: 'aftershock', img: './assets/ui/upgrades/aftershock.webp', once: true, icon: '🌋', ac: '#ffb347', name: 'AFTERSHOCK', desc: 'Every stomp is followed by a second, wider shockwave', apply: () => { state.upgrades.aftershock = true; } },
  { havoc: true, id: 'stunroar', power: 'roar', img: './assets/ui/upgrades/stunroar.webp', once: true, icon: '📣', ac: '#c9a2ff', name: 'PARALYZING ROAR', desc: 'Roar reaches 40% further and stuns the military for 3s', apply: () => { state.upgrades.stunRoar = true; } },
  { havoc: true, id: 'chain', img: './assets/ui/upgrades/chain.webp', once: true, icon: '💣', ac: '#ff5a2a', name: 'CHAIN REACTION', desc: 'Falling buildings explode and wreck everything near them', apply: () => { state.upgrades.chain = true; } },
  { havoc: true, id: 'vamp', img: './assets/ui/upgrades/vamp.webp', icon: '🩸', ac: '#d81e5b', name: 'DEVOURER', desc: 'Every unit destroyed heals 3 HP', apply: () => { state.upgrades.vampiric += 3; } },
  { havoc: true, id: 'haste', img: './assets/ui/upgrades/haste.webp', icon: '⚡', ac: '#ffe14a', name: 'ADRENAL GLANDS', desc: 'All powers recharge 25% faster', apply: () => { state.upgrades.cdMult *= 1.25; } },
];

// Decode the card art when a run starts so the picker never pops in empty.
let _upgradeArtLoaded = false;
// The upgrade cards' art, fetched and decoded behind the START loading screen and kept: the
// cards show these very elements (no request or decode when the upgrade screen opens)
const _upgradeImgs = new Map();
function _preloadUpgradeArt() {
  if (_upgradeArtLoaded) return _upgradeArtLoaded;
  const trophies = new Image(); trophies.src = './assets/ui/achievements/trophies.webp'; // (achievements.css: one may be won in the first minute)
  _upgradeArtLoaded = Promise.all([trophies.decode().catch(() => {}), ...[...UPGRADE_POOL, ...EVOLUTIONS].filter((u) => u.img).map((u) => {
    const im = new Image(); im.decoding = 'async'; im.src = u.img;
    _upgradeImgs.set(u.img, im);
    return im.decode().catch(() => { _upgradeImgs.delete(u.img); });
  })]);
  _upgradeImgs.set('trophies', trophies); // (held)
  return _upgradeArtLoaded;
}

function _fillUpgradeCard(card, u) {
  card.className = 'ucard';
  card.style.setProperty('--ac', u.ac);
  card.innerHTML = `<div class="u-art${u.img ? '' : ' noimg'}">${u.img ? `<img class="icon" src="${u.img}" alt="" width="256" height="256" decoding="async">` : ''}<span class="u-emoji" aria-hidden="true">${u.icon}</span></div><h3>${u.name}</h3><p>${u.desc}</p>`;
  let img = card.querySelector('img');
  if (!img) return null;
  // (the preloaded, decoded element in its place)
  const pre = _upgradeImgs.get(u.img);
  if (pre) { pre.className = 'icon'; pre.alt = ''; pre.width = 256; pre.height = 256; img.replaceWith(pre); img = pre; }
  img.addEventListener('error', () => img.parentElement.classList.add('noimg'), { once: true });
  return img;
}

// START prewarm for the DOM HUD. Chrome compiles a GPU raster program the
// first time each kind of HUD content is drawn (text shadows, gradients,
// conic sweeps, rounded clips, blended art...); on a cold GPU cache each
// link takes 0.1-2.5 s, and during play that froze the frame the first time
// a popup, toast or cooldown showed up. One of each is drawn, near-invisible
// (opacity 0.01) above the opaque loading screen, from the start of the
// loading screen (so the compiles overlap the downloads) until the end.
// Raster is asynchronous, so the end waits for frames to come back to a
// steady rate (the compositor can't commit while tiles are still compiling).
let _hudPrewarm = null;
const _hudWarm = new Set(); // the modes whose HUD this page has been through once: Chrome keeps the programs it built for it
function _hudPrewarmBegin() {
  if (_hudPrewarm) return;
  const $ = (id) => document.getElementById(id);
  const hud = $('hud'), powers = $('powers'), obj = $('wave-objective'), boss = $('boss-bar');
  const modal = $('upgrade-modal'), cards = $('upgrade-cards'), msg = $('message'), banner = $('wave-banner');
  const extra = [], bounty = $('bounty-chip');
  const touchIds = ['joy-zone', 'joystick', 'attack-btn', 'sprint-btn', 'view-btn'];
  _hudPrewarm = { imgs: [], anim: 0, wr: null, trophy: null, restore: () => {
    clearInterval(_hudPrewarm && _hudPrewarm.anim);
    try { if (_hudPrewarm && _hudPrewarm.wr) _hudPrewarm.wr(); } catch (e) { /* hud.start() restores it too */ }
    if (_hudPrewarm && _hudPrewarm.trophy) _hudPrewarm.trophy.restore();
    if (bounty) { bounty.hidden = true; bounty.classList.remove('urgent'); $('bounty-text').textContent = ''; $('bounty-count').textContent = ''; }
    for (const el of extra) el.remove();
    hud.style.removeProperty('opacity'); powers.style.removeProperty('opacity');
    for (const id of ['hud-toasts', 'mini-toasts']) { const w = $(id); if (w) w.innerHTML = ''; }
    for (const m of _feed.splice(0)) clearTimeout(m.timer);
    hud.classList.add('hidden');
    powers.classList.add('hidden');
    for (const id of touchIds) $(id)?.classList.add('hidden');
    obj.classList.remove('complete'); obj.style.display = 'none';
    boss.style.display = 'none';
    if (hudRefs.combo) hudRefs.combo.style.opacity = '0';
    if (hudRefs.comboBar) hudRefs.comboBar.style.transform = 'scaleX(0)';
    $('vitals')?.classList.remove('low');
    hudRefs.lowHp?.classList.remove('active');
    if (hudRefs.damageFlash) hudRefs.damageFlash.style.opacity = '0';
    msg.classList.remove('show'); msg.textContent = '';
    banner.classList.remove('show'); banner.innerHTML = '';
    modal.style.display = 'none'; cards.innerHTML = '';
    _pauseMenu?.classList.add('hidden');
    if (!state.kaiju) minimapCanvas?.classList.add('hidden');
    _hudComboOn = false; _hudLowHp = false; _hudKey = {};
    if (_hudPrewarm && _hudPrewarm.wrMode) document.body.classList.remove('wr-mode'); // (the match's hud.start() sets it again)
    document.body.classList.remove('hud-prewarm');
  } };
  // The match HUD too (wrestling runs): every state of it, drawn the same
  // way by its own module. Its first appearances were 0.3-0.6 s raster
  // program builds each, in the middle of a match.
  try {
    if (_runModeId(selectedLevel) === 'wrestling') {
      if (!_wr) _wr = createWrestling(ctx);
      _hudPrewarm.wr = _wr.W.hud.prewarm();
      // ...and the classic HUD and help card in their match look (wr-mode),
      // which first showed at the bell (a 1.5 s raster build there)
      document.body.classList.add('wr-mode');
      _hudPrewarm.wrMode = true;
      // The fighters' portraits decoded first (_hudPrewarmEnd waits on these):
      // a background image not yet decoded is rastered around (checker-imaged),
      // so the skewed, rounded portrait frames' masked-image program was first
      // built at the bell (0.5-2.4 s)
      for (const key of rosterKeys()) {
        const im = new Image();
        im.src = `assets/${MONSTERS[key].portrait}`;
        _hudPrewarm.imgs.push(im);
      }
    }
  } catch (e) {
    warnOnce('prewarm|wrhud', '[prewarm] match HUD prewarm failed:', e && e.message);
  }
  try {
    document.body.classList.add('hud-prewarm');
    // Kaiju Havoc's callouts in motion (their slam-in, as havocCallout plays it): shown still, their first slam in
    // play built a raster program (an 8 s freeze on this machine's driver, at the first building of a run)
    for (const c of document.querySelectorAll('#hv-calls .wr-call')) {
      if (!c.animate) continue;
      const a = c.animate([{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'scale(0.95)', offset: 0.3 }, { opacity: 1, transform: 'scale(1.03)', offset: 0.6 }, { opacity: 0, transform: 'translateY(-10px) scale(1.02)' }],
        { duration: 600, iterations: Infinity, direction: 'alternate' });
      extra.push({ remove: () => a.cancel() });
    }
    hud.classList.remove('hidden');
    powers.classList.remove('hidden');
    if (touchUI) for (const id of touchIds) $(id)?.classList.remove('hidden');
    // Every power state: ready, cooling (sweep + badge), short of rage, ult charging / ready
    buildPowersBar();
    const st = { beam: 'is-ready', roar: 'is-cd', charge: 'is-low', stomp: 'is-ready', ult: 'is-ready' };
    for (const id of Object.keys(st)) {
      const w = hudRefs.pw[id];
      if (!w) continue;
      w.classList.add(st[id]);
      _sweep(w, 0.5);
      _ring(w, 0.6);
      if (hudRefs.cd[id]) hudRefs.cd[id].textContent = '2.5';
    }
    // The sweeps' end points (an empty / full conic is a different gradient
    // program from a partial one), and the ult ring short of rage
    const pwBar = hudRefs.pw.beam?.parentElement;
    const variant = (src, cls, set, v) => {
      if (!src || !pwBar) return;
      const c = src.cloneNode(true);
      c.className = src.className.replace(/is-\w+/g, '') + ' ' + cls;
      set(c, v);
      pwBar.appendChild(c); extra.push(c);
    };
    for (const v of [0, 1]) variant(hudRefs.pw.roar, 'is-cd', _sweep, v);
    // One power cycles ready -> cooling (sweep running down) -> short of rage
    // and the ult ring fills, so the state transitions and every sweep angle
    // are drawn too
    let tick = 0;
    _hudPrewarm.anim = setInterval(() => {
      tick++;
      const w = hudRefs.pw.beam, u = hudRefs.pw.ult;
      if (w) {
        const s = ['is-ready', 'is-cd', 'is-low'][Math.floor(tick / 8) % 3];
        if (!w.classList.contains(s)) { w.classList.remove('is-ready', 'is-cd', 'is-low'); w.classList.add(s); }
        _sweep(w, 1 - (tick % 8) / 8);
      }
      if (u) _ring(u, (tick % 20) / 20);
      // the trophy toast slides in and out
      if (tick % 14 === 0) _hudPrewarm?.trophy?.step();
      // the callouts' fade transitions (ultimate / wave banner)
      if (tick % 16 === 0) { msg.classList.toggle('show'); banner.classList.toggle('show'); }
      // match runs: the classic HUD and powers fade in at each bell (wr-mode's
      // opacity transition): run that fade, part-faded states and all
      if (_hudPrewarm && _hudPrewarm.wrMode && tick % 10 === 0) {
        const o = (tick / 10) % 2 ? '0.2' : '1';
        for (const n of [hud, powers]) n.style.setProperty('opacity', o, 'important');
      }
    }, 50);
    for (const v of [0, 0.25, 0.75, 1]) variant(hudRefs.pw.ult, 'is-low', _ring, v);
    variant(hudRefs.pw.ult, 'is-cd', _sweep, 0.5);
    // The trophy toast; the mark of a hit (tick() owns the real one: copies); the bounty's chip
    _hudPrewarm.trophy = trophyUI.prewarm();
    for (const cls of ['', 'kill']) {
      const m = combatMarker.cloneNode(false); // (same id, after the real one, as the help card's copy above)
      m.hidden = false; m.className = cls;
      combatMarker.after(m); extra.push(m);
    }
    if (bounty) { bounty.hidden = false; $('bounty-text').textContent = 'WARM UP'; $('bounty-count').textContent = '0:26 · 900m'; }
    _prewarmMinimap();
    // Bars part-filled (the rage fill starts at scaleX(0): nothing to raster)
    if (hudRefs.hpInner) hudRefs.hpInner.style.transform = 'scaleX(0.6)';
    if (hudRefs.ragInner) hudRefs.ragInner.style.transform = 'scaleX(0.6)';
    obj.style.display = 'flex';
    obj.classList.add('complete');
    boss.style.display = 'block';
    if (hudRefs.combo) hudRefs.combo.style.opacity = '1';
    // (its bar is a layer of its own clipped by the rounded track: drawn empty,
    // the compositor's rounded-clip program was first built at the first combo)
    if (hudRefs.comboBar) hudRefs.comboBar.style.transform = 'scaleX(0.6)';
    $('vitals')?.classList.add('low');
    hudRefs.lowHp?.classList.add('active');
    if (hudRefs.damageFlash) hudRefs.damageFlash.style.opacity = '0.85';
    // Toasts keep their real entrance animations (looped), so they raster as
    // the animated layers they are in play
    for (const kind of ['good', 'bad', '']) {
      const t = document.createElement('div'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = 'WARM UP';
      t.style.animation = 'toastIn 0.6s ease-out infinite alternate'; $('hud-toasts')?.appendChild(t);
      const m = document.createElement('div'); m.className = 'mini-toast' + (kind ? ' ' + kind : ''); m.textContent = 'WARM UP';
      m.style.animation = 'miniToastIn 0.6s ease-out infinite alternate'; $('mini-toasts')?.appendChild(m);
    }
    msg.textContent = '☢︎ WARM UP'; msg.classList.add('show');
    banner.innerHTML = 'WAVE 1<small>WARM UP</small>'; banner.classList.add('show');
    const di = $('dmg-indicators');
    for (const cls of ['dmg-ind', 'dmg-ind warn']) {
      const d = document.createElement('div');
      d.className = cls; d.style.opacity = '1';
      di?.appendChild(d); extra.push(d);
    }
    // Upgrade picker (with its art) and the pause sheet
    cards.innerHTML = '';
    _hudPrewarm.imgs.push(...(_hudPrewarm.trophy ? _hudPrewarm.trophy.imgs : []));
    _hudPrewarm.imgs.push(...UPGRADE_POOL.slice(0, 3).map((u) => { const c = document.createElement('div'); cards.appendChild(c); return _fillUpgradeCard(c, u); }).filter(Boolean));
    modal.style.display = 'flex';
    _pauseMenu?.classList.remove('hidden');
  } catch (e) {
    warnOnce('prewarm|hud', '[prewarm] HUD prewarm failed:', e && e.message);
  }
}
// One of each minimap draw (grid, even-odd water fill, dots, air-strike
// ring, rotated arrow) so the 2D canvas' raster programs exist before play
function _prewarmMinimap() {
  if (!minimapCtx) return;
  minimapCanvas.classList.remove('hidden');
  const ctx = minimapCtx, cw = minimapCanvas.width;
  ctx.clearRect(0, 0, cw, cw);
  ctx.fillStyle = 'rgba(20, 0, 30, 0.6)'; ctx.fillRect(0, 0, cw, cw);
  ctx.strokeStyle = 'rgba(255, 80, 100, 0.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cw / 2, 0); ctx.lineTo(cw / 2, cw); ctx.stroke();
  ctx.fillStyle = 'rgba(40, 110, 170, 0.55)';
  ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(90, 20); ctx.lineTo(60, 90); ctx.closePath();
  ctx.moveTo(40, 30); ctx.lineTo(60, 35); ctx.lineTo(50, 55); ctx.closePath(); ctx.fill('evenodd');
  ctx.fillStyle = '#ffcc44'; ctx.fillRect(100, 100, 4, 4);
  ctx.strokeStyle = '#ff3344'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(150, 150, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(cw / 2, cw / 2); ctx.rotate(0.7);
  ctx.fillStyle = '#66ff99'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke(); // (the arrow's wide round-joined edge)
  ctx.restore();
}
async function _hudPrewarmEnd() {
  const pw = _hudPrewarm;
  if (!pw) return;
  const kind = modePicker.value + (pw.wrMode ? ' match' : ''), warm = _hudWarm.has(kind); // (VS alone has the city's HUD, VS for two the match's)
  try {
    await Promise.race([Promise.all(pw.imgs.map((im) => im.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 1500))]);
    // Wait for 6 frames in a row under 50 ms (raster caught up), 4 s at most
    await new Promise((resolve) => {
      const t0 = performance.now(); let last = t0, ok = 0;
      const step = (now) => {
        ok = now - last < 50 ? ok + 1 : 0; last = now;
        if (ok >= 6 || now - t0 > 4000) resolve(); else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    // Then the same states under the page's real styles (body.hud-settle in
    // place of the hud-prewarm overrides), the loading screen 99.2% opaque.
    // Chrome keys raster and compositor programs on the stacking and opacity
    // a layer is drawn with: after the forced-opacity pass alone a match still
    // built 0.6-2.5 s of them at its bell and first pin.
    const ls = document.getElementById('loading-screen');
    if (ls) ls.style.opacity = '0.992';
    document.body.classList.add('hud-settle');
    document.body.classList.remove('hud-prewarm');
    const settled = await new Promise((resolve) => {
      const t0 = performance.now(); let last = t0, ok = 0;
      const step = (now) => {
        ok = now - last < 50 ? ok + 1 : 0; last = now;
        // (1.2 s at least the first time: the looping prewarm animations go through their states)
        if ((ok >= 6 && (warm || now - t0 > 1200)) || now - t0 > 4000) resolve(ok >= 6); else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    if (settled) _hudWarm.add(kind);
  } finally {
    document.body.classList.remove('hud-settle');
    const ls = document.getElementById('loading-screen');
    if (ls) ls.style.opacity = '';
    pw.restore();
    _hudPrewarm = null;
  }
}

// The card picker: shows `picks`, applies the one chosen, then calls onPick.
// title: the heading (default: the between-wave upgrade heading).
const UPGRADE_TITLE = 'CHOOSE A POWER <span class="jp-sub">強化</span>';
function offerCards(picks, onPick, title = UPGRADE_TITLE) {
  _callsDown();
  state.upgradePending = true;
  state.paused = true;
  document.exitPointerLock?.();
  // Reset menu focus so the first upgrade card is highlighted by default
  _menuPad.focused = 0;
  const head = document.getElementById('upgrade-title');
  if (head) head.innerHTML = title;
  const wrap = document.getElementById('upgrade-cards');
  wrap.innerHTML = '';
  const shown = performance.now();
  for (const u of picks) {
    const card = document.createElement('div');
    _fillUpgradeCard(card, u);
    const choose = () => {
      if (!state.upgradePending || performance.now() - Math.max(shown, _loadGoneAt) < 400) return; // (a press from the fight is not a choice)
      if (_loadingScreenEl?.classList.contains('visible')) return; // (nor one made at the loading screen: HEAD START's hand is dealt behind it)
      document.getElementById('upgrade-modal').style.display = 'none';
      state.upgradePending = false;
      state.paused = false;
      _menuPad.focused = -1;
      u.apply?.();
      audio.tone(660, 0.1); audio.tone(880, 0.15);
      if (state.gameOver) return;
      toast(`${u.name}!`, 'good');
      if (!touchUI) _requestPointerLock();
      onPick(u);
    };
    card.addEventListener('click', choose);
    card.addEventListener('touchstart', (e) => { e.preventDefault(); choose(); }, { passive: false });
    wrap.appendChild(card);
  }
  document.getElementById('upgrade-modal').style.display = 'flex';
}
function _pickRandom(pool, n) {
  const from = [...pool], picks = [];
  while (picks.length < n && from.length) picks.push(from.splice(Math.floor(Math.random() * from.length), 1)[0]);
  return picks;
}
// onChosen: what happens once a card is picked (default: the next wave). A
// mode passes its own continuation (wrestling: back to the bell).
function offerUpgrades(onChosen) {
  const run = state.run;
  const pool = UPGRADE_POOL.filter((u) => (!u.havoc || (run && !(u.once && run.taken.has(u.id)))) && !(_paced() && !run.awake && u.power && !powerAwake(u.power, state.wave + 1))); // (none for a power that will still be asleep in the next wave)
  // A claimed bounty buys a second pick from a fresh hand
  const extra = run && run.bonusPicks > 0;
  offerCards(_pickRandom(pool, 3), (u) => {
    if (run && u.once) run.taken.add(u.id);
    if (extra) { run.bonusPicks--; offerUpgrades(onChosen); return; }
    if (onChosen) onChosen(u); else startWave(state.wave + 1);
  }, extra ? 'BOUNTY REWARD · PICK TWO <span class="jp-sub">賞金</span>' : UPGRADE_TITLE);
}

// ------------------------- Evolution Lab (menu) -------------------------
// Spend the DNA banked by Havoc runs on starting perks. Built on <dialog>.
function _labRefresh() {
  const btn = document.getElementById('lab-btn');
  if (btn) btn.querySelector('b').textContent = havocMeta.bank.toLocaleString();
  const list = document.getElementById('lab-list');
  if (!list) return;
  document.getElementById('lab-bank').textContent = havocMeta.bank.toLocaleString();
  const pr = havocMeta.progress(selectedLevel), wins = havocMeta.wins(selectedLevel);
  document.getElementById('lab-city').textContent = `${LEVELS[selectedLevel].name} · ${LEVELS[selectedLevel].winter ? 'HOLIDAY STAGE' : pr.total ? `LANDMARKS RAZED ${pr.done} / ${pr.total}` : 'NO HAVOC RUN YET'}${wins ? ` · CONQUERED ×${wins}` : ''}`;
  list.innerHTML = '';
  for (const p of PERKS) {
    const lvl = havocMeta.perkLevel(p.id), cost = havocMeta.perkCost(p.id);
    const row = document.createElement('div');
    row.className = 'lab-row';
    const pips = p.costs.map((_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    row.innerHTML = `<span class="lab-icon" aria-hidden="true"><img src="${p.img}" alt="" width="56" height="56" decoding="async"></span><div class="lab-what"><b>${p.name}</b><small>${lvl ? p.desc(lvl) : p.unit}</small><span class="lab-pips">${pips}</span></div>`;
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.textContent = cost === null ? 'MAX' : `${cost.toLocaleString()} DNA`;
    buy.disabled = cost === null || cost > havocMeta.bank;
    buy.addEventListener('click', () => { if (havocMeta.buy(p.id)) { audio.tone(660, 0.1); audio.tone(880, 0.15); } _labRefresh(); });
    row.appendChild(buy);
    list.appendChild(row);
  }
  if (_labDialog?.open) _labFocus(_labAt);
}
// The lab's cursor (controller / arrow keys): the perk buttons top to bottom, then CLOSE
const _labDialog = document.getElementById('lab-dialog');
let _labAt = 0;
const _labButtons = () => Array.from(_labDialog.querySelectorAll('#lab-list button, form button'));
function _labFocus(i) {
  const items = _labButtons();
  if (!items.length) return;
  _labAt = Math.max(0, Math.min(items.length - 1, i));
  _setFocus(items, _labAt);
  items[_labAt].scrollIntoView?.({ block: 'nearest' });
}
_labDialog?.addEventListener('keydown', (e) => {
  const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
  if (d) { e.preventDefault(); e.stopPropagation(); _labFocus(_labAt + d); }
  else if (e.key === 'Enter' || e.key === ' ') {
    const b = _labButtons()[_labAt];
    if (b) { e.preventDefault(); e.stopPropagation(); if (!b.disabled) b.click(); }
  }
});
{ const btn = document.getElementById('lab-btn'), dlg = document.getElementById('lab-dialog');
  if (btn && dlg?.showModal) btn.addEventListener('click', () => {
    _labAt = 0; dlg.showModal(); _labRefresh();
    // (first row the player can afford, else the top)
    const can = _labButtons().findIndex((b) => !b.disabled && b.type !== 'submit'); if (can > 0) _labFocus(can);
    dlg.scrollTop = 0; // (the browser gives the first button that works the focus, BACK at the foot while nothing can be bought: a phone opened on the end of the list)
  });
  _labRefresh(); }

// Mute toggle
const muteBtn = document.getElementById('mute-btn');
if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    muteBtn.textContent = audio.muted ? 'SOUND · OFF' : 'SOUND · ON';
  });
  muteBtn.textContent = audio.muted ? 'SOUND · OFF' : 'SOUND · ON';
}

// ------------------------- Game modes + the wrestling seam -------------------------
// A run plays one game mode (see _runModeId): 'waves', the classic survival
// loop, or 'wrestling', Chicago's title match, which lives in src/wrestling/
// and never imports this file. Everything those modules may do here goes
// through the ctx object below (the contract: notes/wrestling_api.md).

// ---- time ----
let _hitStopUntil = 0; // performance.now() ms: the simulation is frozen (dt = 0) until then
let _slowPrio = 0;     // priority of the slow-mo in force (the classic callers use 0)
let _lastDt = 0;       // last frame's simulation dt (QA)
/** Freeze the simulation for sec real seconds (0.5 at most). Overlapping
 *  calls keep the later end; see tick for how it sits over slow-mo. */
function hitStop(sec) {
  rumble(Math.min(1, sec * 6), Math.min(1, sec * 8), 90 + sec * 600); // (every landed blow the fight freezes on is felt)
  _hitStopUntil = Math.max(_hitStopUntil, performance.now() + Math.min(0.5, sec) * 1000);
}

// ---- damage attribution (see damageInRadius) ----
let _dmgSrc = null;
// ---- this frame's raw input (written by updatePlayer and the listeners) ----
const _in = { moveX: 0, moveZ: 0, sprint: false, attack: false, wheel: 0 };
// ---- mode rules read by updateWorld ----
const _rules = { oocRegen: true, passiveRage: true };

// ---- camera ----
let CAM_FOV = settings.get('fov'); // the chase cam's (SETTINGS · field of view); an override that changes it gets it put back
let _camOverride = null, _camOverridden = false;
// The chase cam's framings (SETTINGS · camera distance; the mouse wheel steps through them in Havoc).
// len / up: the boom behind the pivot and its height over it, for a kaiju of Gorrak's size;
// pitchCam / pitchLook: how far looking up or down swings the boom and the look point;
// side: over the right shoulder; ahead / lift: the look point, down the facing from the pivot.
// near and default sit below the head and look up the street, so the kaiju stands as tall as
// the buildings; far is the high boom the game shipped with (it looks down at the head).
const CAM_RIGS = {
  near:    { shoulder: true, len: 30, up: -4,  pitchCam: 20, side: 9,  ahead: 90, lift: 8, pitchLook: 60 },
  default: { shoulder: true, len: 40, up: -2,  pitchCam: 22, side: 12, ahead: 90, lift: 8, pitchLook: 60 },
  far:     { shoulder: false, len: 51, up: 28, pitchCam: 25, side: 0, ahead: 0,  lift: 0, pitchLook: 27 },
};
const BEAM_LEAN = { side: 11, up: 7 }, _beamView = { left: 0, k: 0 }; // (u further out and up while a beam burns; seconds of it left, and how far the lens has gone)
const CAM_REF_TALL = 32, CAM_PIVOT = 0.72, CAM_FLOOR = 3; // (Gorrak stands 32 u tall)
const _camLookPrev = new THREE.Vector3();
let _camRigKey = CAM_RIGS[settings.get('camDist')] ? settings.get('camDist') : 'default', _camRigNow = null, _camRigBlend = 1;
function setCameraOverride(fn) { _camOverride = fn || null; }

// ---- first person (SETTINGS · camera view; V / L3 or the wheel during a run) ----
// The eyes stand where the kaiju's head is, over its feet and never off to a side: a swing or
// a stride moves the head bone about, and only its slow drift is followed. The body is not
// drawn (it still casts its shadow and is still on Kaiju Cam's tape); the arms in the view are
// a pair of their own (firstPerson.js), so a blow shows, and lands where the eyes look.
// Everything goes to one point, the one under the reticle (_fpTarget): fists, breath, throws.
// Havoc only (a duel and a match keep their cameras), and never on the result screen.
let _camView = settings.get('camView') === 'first' ? 'first' : 'third';
let _fpOn = false, _fpInit = false;
const _fpEye = new THREE.Vector3(), _fpHead = new THREE.Vector3(), _fpFwd = new THREE.Vector3(), _fpUp = new THREE.Vector3(), _fpSide = new THREE.Vector3();
const _fpWall = new THREE.Ray(), _fpWallQ = new StructureRayQuery(), _fpTgtRay = new THREE.Ray(), _fpTgtQ = new StructureRayQuery();
const _fpMouthObj = new THREE.Object3D();
const FP_NEAR = 0.4, FP_AHEAD = 0.05, FP_UP = 0.04; // (ahead / up of the head bone: fractions of the kaiju's height)
const _fpV = { ahead: 0, up: 0, move: 0, sprint: 0, fov: 0, kick: 0, kickV: 0, roll: 0, rollV: 0, turn: 0, yaw: 0, time: 0 };
const _fpT = { point: new THREE.Vector3(), dist: 0, enemy: null, building: null, ground: false, frame: -1, max: 0 };
let _fpArms = null, _fpArmsOf = null, _fpFrame = 0;

/** What the reticle is on, out to max: the nearest of a unit (a degree or so of help), a
 *  building and the ground. point: where, or straight ahead at max when it is on nothing. */
function _fpTarget(max) {
  const T = _fpT;
  if (T.frame === _fpFrame && T.max === max) return T;
  T.frame = _fpFrame; T.max = max;
  const o = _fpTgtRay.origin.copy(camera.position), d = camera.getWorldDirection(_fpTgtRay.direction);
  let dist = max;
  T.enemy = null; T.building = null; T.ground = false;
  if (d.y < -1e-3 && -o.y / d.y < dist) { dist = Math.max(1, -o.y / d.y); T.ground = true; }
  const hit = _fpTgtQ.nearest(world, _fpTgtRay, dist, true, 0);
  if (hit) { dist = hit.distance; T.building = hit.building; T.ground = false; }
  let best = Infinity;
  for (const e of world.enemies) {
    if (e.dead) continue;
    const p = e.root.position, ex = p.x - o.x, ey = p.y + (e.aimY || (e.type === 'heli' || e.type === 'jet' ? 0 : 2.5)) - o.y, ez = p.z - o.z;
    const along = ex * d.x + ey * d.y + ez * d.z;
    if (along < 2 || along > dist + 5) continue;
    const off = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - along * along)), room = 4 + along * 0.02;
    if (off < room && off / room + along * 0.002 < best) { best = off / room + along * 0.002; T.enemy = e; }
  }
  T.point.copy(o).addScaledVector(d, dist); T.dist = dist;
  if (T.enemy) { const e = T.enemy, p = e.root.position; T.point.set(p.x, p.y + (e.aimY || (e.type === 'heli' || e.type === 'jet' ? 0 : 2.5)), p.z); T.building = null; T.ground = false; }
  return T;
}
/** Where a breath leaves from, under the eyes, and the way from there to what the reticle is on */
function _fpMouth(out, dir) {
  camera.getWorldDirection(_fpFwd); _fpUp.setFromMatrixColumn(camera.matrixWorld, 1);
  out.copy(camera.position).addScaledVector(_fpFwd, 7 * MINI.k).addScaledVector(_fpUp, -4.5 * MINI.k);
  dir.subVectors(_fpTarget(420).point, out);
  // (something right in front of the face: straight ahead)
  if (dir.lengthSq() < 36 * MINI.k * MINI.k || dir.normalize().dot(_fpFwd) < 0.5) dir.copy(_fpFwd);
  return out;
}
/** Where a held thing is held: over the open palm on the right, nearer the smaller it is (a
 *  storey torn off a block, held at arm's length, was one more small ruin on the skyline) */
function _fpHand(out, r = 3) {
  const far = (5.2 + Math.min(4.5, r) * 2) * (MINI.k < 1 ? 0.55 : 1);
  camera.getWorldDirection(_fpFwd); _fpUp.setFromMatrixColumn(camera.matrixWorld, 1); _fpSide.setFromMatrixColumn(camera.matrixWorld, 0);
  out.copy(camera.position).addScaledVector(_fpFwd, far).addScaledVector(_fpSide, far * 0.5).addScaledVector(_fpUp, -far * 0.2 - r * 0.5);
  if (_grab.state.phase === 'windup') { // (it goes back with the hand: firstPerson.js HOLD to COCKED)
    const u = Math.min(1, _grab.state.t / GRAB.windup);
    out.addScaledVector(_fpSide, 1.8 * u).addScaledVector(_fpUp, 2.4 * u).addScaledVector(_fpFwd, -2.6 * u);
  }
  return true;
}
const _fpThrow = { root: { position: new THREE.Vector3() }, aimY: 1e-3 };
/** What a throw is lobbed at: what the reticle is on (null: the sky, it goes the way of the eyes) */
function _fpThrowAt() {
  const T = _fpTarget(190);
  if (T.enemy) return T.enemy;
  if (!T.building && !T.ground) return null;
  _fpThrow.root.position.copy(T.point);
  return _fpThrow;
}
/** The reticle marks a hit (kill: it brought something down) */
function _fpMark(kill) {
  const el = document.getElementById('fp-reticle');
  if (!el) return;
  const now = performance.now(), k = !!kill;
  if (!k && now < (el._killUntil || 0)) return;
  if (k) el._killUntil = now + 260;
  el.classList.remove('hit', 'kill'); void el.offsetWidth; el.classList.add(k ? 'kill' : 'hit');
}
/** A blow landed: the reticle says so, and the view takes the jolt */
function _fpBlow(step, material, S) {
  if (material) _fpMark(S.enemies.some((e) => e.dead));
  if (reducedCombatMotion) return;
  _fpV.kickV -= material ? (step.heavy ? 1.5 : 0.7) : 0.25;
  _fpV.rollV += (step.heavy ? 0 : _swing.index ? -0.55 : 0.55) * (material ? 1 : 0.5);
}
// The body out of the picture for one draw: just before each of its meshes is drawn its material
// is told to write nothing, and just after to write again. (Not hidden: a hidden mesh casts no
// shadow, and the tape would record it gone. Not another material: that would be a shader to
// build in the middle of a run. The arms wear the same material and are drawn as they are.)
const _fpHid = [];
function _fpMute() { const m = this.material; m._fpC = m.colorWrite; m._fpD = m.depthWrite; m.colorWrite = false; m.depthWrite = false; }
function _fpUnmute() { const m = this.material; m.colorWrite = m._fpC; m.depthWrite = m._fpD; }
function _fpBodyHide() {
  if (_fpArms) _fpArms.mesh.visible = _fpOn && !kcam.driving;
  _fpHid.length = 0;
  if (!state.kaiju || !(kcam.eyes || (_fpOn && !kcam.driving))) return false;
  state.kaiju.root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    _fpHid.push(o, o.onBeforeRender, o.onAfterRender);
    o.onBeforeRender = _fpMute; o.onAfterRender = _fpUnmute;
  });
  return true;
}
function _fpBodyShow() { for (let i = 0; i < _fpHid.length; i += 3) { _fpHid[i].onBeforeRender = _fpHid[i + 1]; _fpHid[i].onAfterRender = _fpHid[i + 2]; } }
function _fpLeave() {
  _fpOn = false;
  if (_fpArms) _fpArms.mesh.visible = false;
  document.getElementById('fp-reticle')?.classList.remove('on');
  document.body.classList.remove('fp-view');
  state.pitch = THREE.MathUtils.clamp(state.pitch, -0.6, 0.4);
}
/** The arms of this kaiju (made behind the loading screen: 20-50 ms that a change of view would show) */
function _fpBuild(k) {
  if (!k.glb || _fpArmsOf === k.glb) return;
  if (_fpArms) _fpArms.dispose();
  _fpArmsOf = k.glb; _fpArms = createFpArms(k.glb);
  if (_fpArms) { scene.add(_fpArms.mesh); _fpArms.reset(); }
}
/** The arms go with the scene (a restart, another fighter) */
function _fpDrop() { _fpLeave(); if (_fpArms) _fpArms.dispose(); _fpArms = null; _fpArmsOf = null; }
function _setCamView(v) {
  if (v === _camView) return;
  settings.set('camView', v); // (applies through _applySettings, and stays for the next run)
  _camView = v === 'first' ? 'first' : 'third';
  toastMini(_camView === 'first' ? 'FIRST PERSON' : 'THIRD PERSON');
}
const _viewBtn = document.getElementById('view-btn'); // (touch: VIEW, beside RUN)
let _viewTouch = false;
_viewBtn?.addEventListener('touchstart', (e) => { e.preventDefault(); _viewTouch = true; }, { passive: false });
function _viewTick() {
  const can = _mode === MODES.waves && !lone && !duel && !wrestling && !localMatch && !onlineSession && !state.gameOver, tapped = _viewTouch;
  _viewTouch = false;
  if (_viewBtn && _viewBtn.classList.contains('hidden') === (can && touchUI)) _viewBtn.classList.toggle('hidden', !(can && touchUI));
  if (!can) return;
  const [a, b] = controls.kb('view');
  if (tapped || (a !== null && _keyHit[a]) || (b !== null && _keyHit[b]) || padInput.pressed.view) _setCamView(_camView === 'first' ? 'third' : 'first');
}
// ---- KAIJU CAM (src/kaijuCam): the run taped as it is played, its highlights behind the result
// screen, and the replay theater (WATCH REPLAY): any moment of the run, from any camera.
// Havoc on its own (no duel, match, online or lone soldier); phones on LOW leave it off.
const _kcMovers = {
  cars: new Map(), civs: new Map(), debris: new Set(), units: new Set(), _c: [], _v: [], _d: [],
  // (stand-ins that are never dead: a car blown up at the end of the run still drew earlier on. Made when a replay first
  // asks for them, once each: an object others inherit from is a slow one to read ever after, and made as the run was
  // taped they slowed every loop over the traffic and the crowd, half a millisecond a frame)
  see(map, item) { if (!map.has(item)) map.set(item, null); },
  _standIns(map, out) { out.length = 0; for (const [item, p] of map) { if (p) { out.push(p); continue; } const s = Object.create(item, { dead: { value: false, writable: true } }); map.set(item, s); out.push(s); } return out; },
  carList() { return this._standIns(this.cars, this._c); },
  civList() { return this._standIns(this.civs, this._v); },
  debrisList() { this._d.length = 0; for (const d of this.debris) this._d.push(d); return this._d; },
};
let _kcRubble = new WeakMap(), _kcTaped = new WeakSet(); // (what this run's tape has a channel for: the rubble's sets outlive a run)
let _kcBoxes = [];            // every building as it stood at the start: { x, z, hw, hd, h, b }
let _kcCam = false; // (Kaiju Cam framed last frame)
function _kcForget() { _kcMovers.cars.clear(); _kcMovers.civs.clear(); _kcMovers.debris.clear(); _kcMovers.units.clear(); _kcMovers._c.length = _kcMovers._v.length = _kcMovers._d.length = 0; _kcRubble = new WeakMap(); _kcTaped = new WeakSet(); _kcBoxes = []; _kcTrees = null; }
// (SETTINGS · Kaiju Cam; ?kcam=0 in the address turns it off for a session)
const _KC_OFF = /[?&]kcam=0\b/.test(location.search);
function _kcEligible() {
  return !_KC_OFF && !_onRange() && !_onFirst() && settings.get('kaijuCam') !== false && _mode === MODES.waves && !lone && !duel && !onlineSession && !localMatch && !wrestling && !(isMobile && Q_LOW);
}
function _kcBegin() {
  _kcForget();
  for (const b of world.buildings) { b.__kcFell = b.destroyed ? -1 : undefined; if (b.h > 3) _kcBoxes.push({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, h: Math.max(b.h, b._h0 || 0), b }); }
  kcam.begin();
}
/** Buildings standing at run time t */
const _kcStood = (B, t) => B.b.__kcFell === undefined || B.b.__kcFell >= t;
// Every tree's crown, by 24 u square (x, y, z, radius): found once, when the first shot is planned. The low
// shots stood among the park's trees and showed a screen of leaves.
let _kcTrees = null;
function _kcCrowns() {
  if (_kcTrees) return _kcTrees;
  _kcTrees = new Map();
  const m = new THREE.Matrix4(), s = new THREE.Sphere();
  scene.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!/ canopy$/i.test(mat?.name || '')) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
      s.copy(o.geometry.boundingSphere).applyMatrix4(m);
      if (!(s.radius > 0.8)) continue;
      const k = Math.floor(s.center.x / 24) + ',' + Math.floor(s.center.z / 24);
      let l = _kcTrees.get(k); if (!l) _kcTrees.set(k, l = []);
      l.push(s.center.x, s.center.y, s.center.z, s.radius);
    }
  });
  return _kcTrees;
}
/** Is (x, y, z) in or right beside a tree's crown (pad: how near counts) */
function _kcInTree(x, y, z, pad) {
  const T = _kcCrowns(), ix = Math.floor(x / 24), iz = Math.floor(z / 24);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const l = T.get((ix + i) + ',' + (iz + j)); if (!l) continue;
    for (let q = 0; q < l.length; q += 4) { const dx = x - l[q], dy = y - l[q + 1], dz = z - l[q + 2], r = l[q + 3] + pad; if (dx * dx + dy * dy + dz * dz < r * r) return true; }
  }
  return false;
}
/** Is p inside a building as it stood at run time t (a replay camera must not be). Not the
 *  building grid: what fell since is gone from it. */
function _kcInside(p, t = 0) {
  for (const B of _kcBoxes) if (p.y <= B.h + 3 && Math.abs(p.x - B.x) < B.hw + 3 && Math.abs(p.z - B.z) < B.hd + 3 && _kcStood(B, t)) return true;
  return p.y < 40 && _kcInTree(p.x, p.y, p.z, 4);
}
/** Does nothing stand between a and b at run time t (but what b itself is in: the one that falls) */
function _kcClear(a, b, t = 0) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  for (const B of _kcBoxes) {
    if (!_kcStood(B, t)) continue;
    if (Math.abs(b.x - B.x) <= B.hw + 2 && Math.abs(b.z - B.z) <= B.hd + 2) continue;
    // (the segment against the box, side by side)
    let u0 = 0, u1 = 0.97, miss = false;
    for (const [o, d, lo, hi] of [[a.x, dx, B.x - B.hw, B.x + B.hw], [a.y, dy, 0, B.h], [a.z, dz, B.z - B.hd, B.z + B.hd]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { miss = true; break; } continue; }
      const p = (lo - o) / d, q = (hi - o) / d;
      u0 = Math.max(u0, Math.min(p, q)); u1 = Math.min(u1, Math.max(p, q));
      if (u0 > u1) { miss = true; break; }
    }
    if (!miss) return false;
  }
  // (nor a tree in the first stretch before the lens, where it fills the picture)
  const len = Math.hypot(dx, dy, dz) || 1;
  for (let s = 4; s < Math.min(48, len * 0.7); s += 4) { const y = a.y + dy / len * s; if (y < 30 && _kcInTree(a.x + dx / len * s, y, a.z + dz / len * s, 0)) return false; }
  return true;
}
const kcam = createKaijuCam({
  scene, camera, canvas: renderer.domElement, mobile: isMobile,
  kaiju: () => state.kaiju,
  // (redrawn from other state every frame, or played again from their emissions: the sims below)
  excluded: (o) => !!(o.userData && (o.userData.carBatch || o.userData.rubblePool || o.userData.kcDerived || o.userData.grit || o.userData.kcSim)),
  focus: () => state.kaiju?.root.position || null,
  sims: [
    { id: 'grit', window: 3.4, reset: resetGrit, emit: (a) => emitGrit(scene, a[0], a[1], a[2]), tick: (dt, now) => tickGrit(now) },
    { id: 'spark', window: 1.6, reset: resetParticles, emit: (a) => _vfxEmit(world, a[0], a[1], a[2]), tick: (dt) => _vfxTick(dt) },
  ],
  insideBuilding: _kcInside, clear: _kcClear,
  // (units out of the player's view were asleep, their matrices held: awake, all of them, the dead too)
  // (and the markers the player fights by stay out of the film: an elite's red diamond and a command tank's rings hung in it, as wide as a house up close)
  onDrive: () => {
    for (const e of _kcMovers.units) { if (e._asleep) wakeUnit(e); if (e._flag) e._flag.visible = false; if (e._cmdRim) e._cmdRim.visible = e._cmdPulse.visible = false; }
    for (const o of scene.children) if (o.name === 'warning') o.visible = false; // (the last shells' marks, left standing when the run ended: a red ring round the feet all through the highlights)
    if (_cmdLinks) _cmdLinks.visible = false;
  },
  worldTime: (t) => { if (t !== undefined) world.time = t; return world.time; },
  extraArrays: (tape) => {
    // (the traffic and the crowd: taped every few samples, blended between)
    for (const c of state.cars) { _kcMovers.see(_kcMovers.cars, c); if (c.root) tape.minor(c.root); }
    for (const c of state.civilians) { _kcMovers.see(_kcMovers.civs, c); if (c.root) tape.minor(c.root); }
    for (const d of world.debris) _kcMovers.debris.add(d);
    for (const w of carWrecks) _kcMovers.debris.add(w);
    for (const e of world.enemies) _kcMovers.units.add(e);
    // the rubble pools are drawn from their sets (city.js cullRubble): tape the sets
    rubbleTouched((set) => {
      let G = _kcRubble.get(set);
      // (a set begins a run empty: its first piece was there from the start of the film)
      if (!G) _kcRubble.set(set, G = tape.group([() => set.at, ...set.all.map((_, p) => () => set.all[p])], 3, (o) => { o[0] = set.count; o[1] = set.next; o[2] = set.room; }, (v) => { set.count = v[0]; set.next = v[1]; set.room = v[2]; }, [0, 0, set.room]));
      tape.touch(G);
    });
    // the sky's clock, the water's ripples and wake, the festival crowd
    tape.uniforms(skyMat.uniforms);
    if (world.water?.uniforms) tape.uniforms(world.water.uniforms);
    const F = festivalTapeTargets();
    if (F && !_kcTaped.has(F)) {
      _kcTaped.add(F);
      tape.array(F, () => F.transforms); tape.array(F.deaths, () => F.deaths);
      tape.channel(1, (o) => { o[0] = F.time.value; }, (v) => { F.time.value = v[0]; });
    }
  },
  afterView: () => { markRubbleDirty(); stInnerView(true, world.time); },
  midView: () => stInnerView(false),
  onOpen: (open) => {
    document.getElementById('gameover')?.classList.toggle('kc-away', open);
    if (open) document.exitPointerLock?.();
  },
  t: (s) => i18n.t(s),
});
// (the particle pools hear their emissions; copies, the callers reuse their vectors)
const _kcArgs = (at, n, o) => [{ x: at.x, y: at.y, z: at.z }, n, o ? { ...o, color: o.color?.isColor ? o.color.clone() : o.color, dir: o.dir ? { x: o.dir.x, z: o.dir.z } : undefined } : {}];
setGritRecorder((at, n, o) => { if (kcam.recording) kcam.simEvent('grit', _kcArgs(at, n, o)); });
setParticleRecorder((at, n, o) => { if (kcam.recording) kcam.simEvent('spark', _kcArgs(at, n, o)); });
/** The result screen while Kaiju Cam has something: the highlights behind it, WATCH REPLAY on it */
function _kcResultScreen() {
  const go = document.getElementById('gameover');
  if (!go) return;
  const reel = kcam.phase === 'reel' || kcam.phase === 'theater';
  go.classList.toggle('kc-behind', reel);
  const btn = document.getElementById('goReplayBtn');
  if (btn) btn.hidden = !kcam.hasReplay;
}
document.getElementById('goReplayBtn')?.addEventListener('click', () => kcam.openTheater());

const _fpS = { swing: null, grab: '', lifted: 0, beam: 0, roar: 0, charge: 0, ult: 0, leap: 0, phase: 0, move: 0, sprint: 0, turn: 0, time: 0 };
const _fpSwing = { index: 0, kind: 'mid', t: 0, windup: 0.15, total: 0.5 };
function _firstPersonCam(k, dt) {
  const want = _camView === 'first' && _mode === MODES.waves && !lone && !duel && !wrestling && !localMatch && !state.gameOver && !!k.glb;
  if (want !== _fpOn) {
    if (!want) _fpLeave();
    _fpOn = want; _fpInit = false;
    camera.near = _camNear(); camera.fov = CAM_FOV; camera.updateProjectionMatrix();
    _camRigNow = null; // (back in third person the chase cam eases in from where the eyes were)
  }
  if (!want) return false;
  _fpFrame++;
  _fpBuild(k);
  const V = _fpV, tall = k._camH || CAM_REF_TALL, rp = k.root.position, sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
  const stop = state.paused ? 0 : dt; // (a pause holds the view still)
  V.time += stop;
  // ---- the eyes: over the feet, as far ahead and as high as the head is on the whole
  k.head.getWorldPosition(_fpHead);
  const ahead = THREE.MathUtils.clamp((_fpHead.x - rp.x) * sinY + (_fpHead.z - rp.z) * cosY, 0, tall * 0.35) + tall * FP_AHEAD;
  const up = THREE.MathUtils.clamp(_fpHead.y - rp.y, tall * 0.55, tall) + tall * FP_UP;
  if (!_fpInit) { V.ahead = ahead; V.up = up; V.yaw = state.yaw; V.turn = 0; _fpArms?.reset(); _fpInit = true; }
  const slow = 1 - Math.exp(-stop * 2.2);
  V.ahead += (ahead - V.ahead) * slow; V.up += (up - V.up) * slow;
  // the stride: down onto each foot as it lands, and a little from side to side
  const speed = Math.hypot(state.vel.x, state.vel.z), moving = speed > 1, sprint = moving && (actDown('sprint') || touchInput.sprint || padInput.sprint);
  const ease = 1 - Math.exp(-stop * 7);
  V.move += ((moving ? 1 : 0) - V.move) * ease; V.sprint += ((sprint ? 1 : 0) - V.sprint) * ease;
  const bob = reducedCombatMotion ? 0 : tall * 0.011 * V.move * (1 + V.sprint * 0.5), ph = state.walkPhase || 0;
  const down = Math.abs(Math.cos(ph)), dip = down * down * down;
  // (a wall between the body and the eyes: they stay on this side of it)
  _fpWall.origin.set(rp.x, rp.y + V.up, rp.z); _fpWall.direction.set(sinY, 0, cosY);
  const wall = _fpWallQ.nearest(world, _fpWall, V.ahead + 1.5 * MINI.k, true, 0), out = wall ? Math.max(0, wall.distance - 1.5 * MINI.k) : V.ahead;
  _fpEye.set(rp.x + sinY * out - cosY * Math.sin(ph) * bob * 0.6, rp.y + V.up - dip * bob, rp.z + cosY * out + sinY * Math.sin(ph) * bob * 0.6);
  camera.position.copy(_fpEye);
  if (_breath.eye && _breath.ride.length && !_breath.swept) _breathCarry(_tmpV1.copy(_fpEye).sub(_breath.eye)); // (the beam goes along: it used to stay behind)
  if (world._shakeTime > 0) {
    if (!state.paused) {
      camera.position.x += (Math.random() - 0.5) * world._shakeMag * 0.9 * MINI.k;
      camera.position.y += (Math.random() - 0.5) * world._shakeMag * 0.9 * MINI.k;
      camera.position.z += (Math.random() - 0.5) * world._shakeMag * 0.9 * MINI.k;
      world._shakeTime -= dt;
    }
    if (world._shakeTime <= 0) world._shakeMag = 0;
  }
  // ---- the jolt of a blow: two springs
  const h = Math.min(stop, 0.033);
  V.kickV += (-V.kick * 190 - V.kickV * 17) * h; V.kick += V.kickV * h;
  V.rollV += (-V.roll * 170 - V.rollV * 16) * h; V.roll += V.rollV * h;
  camera.rotation.set(THREE.MathUtils.clamp(state.pitch + V.kick, -1.5, 1.5), state.yaw + Math.PI, V.roll, 'YXZ');
  // a run widens the view a touch
  V.fov += ((sprint && !reducedCombatMotion ? 7 : 0) - V.fov) * ease;
  const fov = CAM_FOV + V.fov;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (_breath.eye && _breath.ride.length && _breath.swept) { _breathCarry(_fpMouth(_tmpV1, _burnAim).sub(_breath.from)); _breathTurn(); } // (it burns on where the eyes go)
  camera.getWorldDirection(_fpFwd); _fpUp.setFromMatrixColumn(camera.matrixWorld, 1);
  _fpMouthObj.position.copy(camera.position).addScaledVector(_fpFwd, 13 * MINI.k).addScaledVector(_fpUp, -7 * MINI.k); _fpMouthObj.updateMatrixWorld(true);
  // ---- the arms
  if (stop > 0) {
    const turned = Math.atan2(Math.sin(state.yaw - V.yaw), Math.cos(state.yaw - V.yaw)) / stop;
    V.yaw = state.yaw; V.turn += (turned - V.turn) * (1 - Math.exp(-stop * 12));
  }
  if (_fpArms) {
    if (_fpArms.mesh.parent !== scene) scene.add(_fpArms.mesh);
    const S = _fpS, C = _combo.state, g = _grab.state.phase;
    S.swing = null;
    if (C.swinging && C.cur) { S.swing = _fpSwing; _fpSwing.index = _swing.index; _fpSwing.kind = _swing.kind; _fpSwing.t = C.t; _fpSwing.windup = C.cur.windup; _fpSwing.total = C.cur.total; }
    S.grab = g === 'lift' || g === 'hold' || g === 'windup' ? g : ''; S.lifted = _grab.lifted;
    const ult = state.cooldowns.ult || 0, on = (v, w) => Math.min(1, (v || 0) / w);
    S.beam = on(state._beamStanceT, 0.25); S.roar = on(state._roarStanceT, 0.25); S.charge = on(state._chargeStanceT, 0.2);
    S.ult = _cast.t < 1.1 && ult > 0 && _cast.peak === _CAST.ult.glow ? 1 : 0;
    S.leap = (state._stompJumpT || 0) > 0 ? 1 : 0;
    S.phase = ph; S.move = V.move; S.sprint = V.sprint; S.turn = V.turn; S.time = V.time;
    _fpArms.update(stop, camera, S);
  }
  // ---- the reticle: lit when a blow would land, red on a unit
  let el = document.getElementById('fp-reticle');
  if (!el) { el = document.createElement('div'); el.id = 'fp-reticle'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  const T = _fpTarget(420), near = Math.hypot(T.point.x - rp.x, T.point.z - rp.z) <= 41 * MINI.k;
  el.classList.toggle('on', !state.paused);
  document.body.classList.add('fp-view');
  el.classList.toggle('foe', !!T.enemy); el.classList.toggle('reach', near && (!!T.enemy || !!T.building));
  return true;
}
/** This frame's world.shake offset for a camera that replaces the chase cam
 *  (which applies it itself); spends the shake timer the same way. */
function shakeOffset(out) {
  if (!(world._shakeTime > 0)) return out.set(0, 0, 0);
  out.set((Math.random() - 0.5) * world._shakeMag * 2, (Math.random() - 0.5) * world._shakeMag * 2, (Math.random() - 0.5) * world._shakeMag * 2);
  world._shakeTime -= 1 / 60;
  if (world._shakeTime <= 0) world._shakeMag = 0;
  return out;
}
/** Aim of the beam and the ultimate: the camera's forward, flattened. Under a
 *  camera override (a fight cam is not behind the kaiju) the kaiju's facing. */
function _aimDir(out) {
  if (_camOverridden) return out.set(Math.sin(state.yaw), -0.12, Math.cos(state.yaw)).normalize();
  if (_fpOn) return camera.getWorldDirection(out); // (first person: exactly where the eyes look)
  if (CAM_RIGS[_camRigNow]?.shoulder || _chasing) { // (_chasing: between towers the far boom is raised as well, and looks down)
    // The shoulder rigs look up the street, and a beam along that line would clear every
    // tank. It keeps the line it always had: the far boom's forward for this yaw and pitch.
    // (flatter from a small kaiju's height: that line met the street a few steps on)
    const f = CAM_RIGS.far, t = (f.up - state.pitch * f.pitchCam) / f.len, h = f.len / Math.sqrt(1 + t * t);
    return out.set(Math.sin(state.yaw) * h, (state.pitch * f.pitchLook - h * t) * (MINI.k < 1 ? 0.15 : 0.4), Math.cos(state.yaw) * h).normalize();
  }
  camera.getWorldDirection(out);
  out.y *= 0.4;
  return out.normalize();
}

// ---- the rival kaiju as this file sees it ----
// Registered by the mode (ctx.setRivalBody) for as long as it is in play:
// { root, radius, height, aimY, targetable, solid, pushShare,
//   takeHit(amount, kind, srcX, srcZ) }. Every player attack reaches it through
// takeHit: damageInRadius, the beam (snap + tube), shells.
let _rival = null;
// What _assistTarget and the beam's snapped-target path expect of an enemy
const _rivalView = {
  type: 'rival', root: null, aimY: 16,
  get dead() { return !_rival || !_rival.targetable; },
  damage(amount) {
    const p = state.kaiju.root.position;
    if (_rival) _rival.takeHit(amount, 'beam', p.x, p.z);
  },
};
function setRivalBody(body) {
  _rival = body || null;
  _rivalView.root = body ? body.root : null;
  if (body) _rivalView.aimY = body.aimY || 16;
}
// Walk / run playback speed, so the planted foot keeps pace with the ground the body
// covers. MONSTERS[key].stride holds each clip's planted-foot speed (model m/s); the body
// moves at stats.speed walking and 1.78 x stats.speed running in the same units.
// Locomotion feel: seconds to reach walking pace and to stop; how fast the body turns to
// face the way it walks (rad/s), and back onto the aim when an attack starts.
const LOCO_ACCEL = 0.12, LOCO_STOP = 0.14, FACE_RATE = 11, FACE_RATE_ATTACK = 20;
function locoRate(cfg, loco) {
  const clip = cfg.stride?.[loco];
  if (!clip) return 1;
  const ground = cfg.stats.speed * (loco === 'run' ? 1.78 : 1);
  return Math.min(2.2, Math.max(0.45, ground / clip)); // (a run no slower than 0.7 of its pace ran on the spot under a body going half as fast)
}
// Kaiju-vs-kaiju spacing: the models' real girth (torso, not wings or tail),
// against which KAIJU_BODY_RADIUS (8.1, building collision) lets two of them
// stand inside each other.
function fightRadius(key) { return MONSTERS[key]?.fightRadius ?? 12; }
function collideRadius(key) { return KAIJU_BODY_RADIUS * ((MONSTERS[key] && MONSTERS[key].stats.scale) || 1); }
/** Player and rival push each other apart (pos: the player's root position);
 *  the rival gives way by its pushShare of the overlap. */
function resolveRivalCollision(pos) {
  const r = _rival;
  if (!r || !r.solid) return;
  const rp = r.root.position;
  let dx = pos.x - rp.x, dz = pos.z - rp.z;
  const minD = fightRadius(state.monsterKey) + r.radius;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minD * minD) return;
  let d = Math.sqrt(d2);
  if (d < 1e-3) { dx = -Math.sin(state.yaw); dz = -Math.cos(state.yaw); d = 1; }
  const push = minD - d, give = r.pushShare === undefined ? 0.5 : r.pushShare;
  pos.x += dx / d * push * (1 - give); pos.z += dz / d * push * (1 - give);
  rp.x -= dx / d * push * give; rp.z -= dz / d * push * give;
}
// The rival's share of what updatePlayer does for the player's body, every
// frame it is registered: its own wading state, written onto the body for
// its owner to apply (waterDepth 0..1, waterSink = how far to lower the root,
// waterSlow = speed multiplier), ripples and splashes as it moves through
// water, and whatever it stands on crushed (cars, civilians, crowd, small
// military) with nobody scoring. Skipped while it is in the air (root above
// 8 u) or has body.crushes === false.
const _rw = { depth: 0, low: 0, x: 0, z: 0, rippleT: 0, wasIn: false };
function _rivalWorldTick(dt) {
  const b = _rival, p = b.root.position;
  const grounded = p.y < 8;
  // wading
  const raw = grounded ? waterDepth(p.x, p.z) : 0;
  _rw.depth += (raw - _rw.depth) * (1 - Math.exp(-dt / 0.4));
  b.waterDepth = _rw.depth;
  _rw.low += ((grounded ? riverDrop(world, p.x, p.z) : 0) - _rw.low) * (1 - Math.exp(-dt / 0.4));
  b.waterSink = 3.2 * _rw.depth + _rw.low - (world.prints?.sunk(b.glb) || 0); // (and the hole it stands in)
  b.waterSlow = 1 - 0.22 * _rw.depth;
  const moved = Math.hypot(p.x - _rw.x, p.z - _rw.z);
  _rw.x = p.x; _rw.z = p.z;
  if (raw > 0 && world.water) {
    // (the lake's wake trail is a single uniform, the player's: rings and spray instead)
    if (!_rw.wasIn) waterImpact(world, p.x, p.z, 2, 'stomp');
    _rw.rippleT -= dt * (moved > 0.02 ? 3 : 1);
    if (_rw.rippleT <= 0) {
      _rw.rippleT = 1.6;
      world.water.ripple?.(p.x, p.z, moved > 0.02 ? 0.5 : 0.2);
      if (moved > 0.02) world.water.splash?.(p.x, p.z, 0.5 + 0.5 * _rw.depth, 'foot');
    }
  }
  _rw.wasIn = raw > 0;
  if (!grounded || b.crushes === false || dt <= 0) return;
  // underfoot
  const r = KAIJU_BODY_RADIUS + 1, r2 = r * r;
  _dmgSrc = 'rival';
  for (let i = 0; i < state.cars.length; i++) {
    const c = state.cars[i];
    if (c.dead) continue;
    const dx = c.root.position.x - p.x, dz = c.root.position.z - p.z;
    if (dx * dx + dz * dz < r2) c.explode(world);
  }
  for (let i = 0; i < state.civilians.length; i++) {
    const cv = state.civilians[i];
    if (cv.dead) continue;
    const dx = cv.root.position.x - p.x, dz = cv.root.position.z - p.z;
    if (dx * dx + dz * dz < r2) cv.die(world);
  }
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.dead || !_CRUSH_TYPES.has(e.type)) continue;
    const dx = e.root.position.x - p.x, dz = e.root.position.z - p.z;
    if (dx * dx + dz * dz < r2) e.damage(999, world);
  }
  if (world.crowdHit && moved > 0.02) world.crowdHit(p.x, p.z, r2);
  _dmgSrc = null;
}
function _pickRivalKey(playerKey) {
  if (onlineSession) return onlineSession.room.seats[1-onlineSession.seat].fighter;
  if (localMatch) return rivalKey(playerKey);
  if (tourRun && tourRun.fighter === playerKey) return tourRun.rival;
  const others = rosterKeys().filter((k) => k !== playerKey);
  const m = location.search.match(/[?&]rival=(\w+)/); // QA: force the opponent (a hidden one too)
  return m && MONSTERS[m[1]] && m[1] !== playerKey ? m[1] : others[Math.floor(Math.random() * others.length)];
}
/** Swap the rival for another kaiju mid-run (a title defense). The caller has
 *  let go of the old one's root; resolves to the new { key, cfg, glb }. */
async function loadRival(key) {
  if (_rivalCache && _rivalCache.key === key) return _rivalCache;
  if (!MONSTERS[key] || (!localMatch && !onlineSession && key === state.monsterKey)) throw new Error(`loadRival: '${key}' is not a possible rival`);
  // The title defense's next challenger, loaded behind the loading screen like a START: the
  // model, its textures and programs, its baked match clips and the booth lines for the new
  // pair (nothing of it is fetched, decoded or linked once the next match is on)
  const screen = document.getElementById('loading-screen'), status = document.getElementById('loading-status');
  screen.classList.add('visible');
  if (status) status.textContent = 'THE NEXT CHALLENGER';
  freshPatience(); const busyTell = setInterval(_tellBusy, 300);
  try {
    const glb = await loadKaijuModel(key);
    if (_rivalCache) _disposeKaijuGLB(_rivalCache.glb);
    _rivalCache = { key, cfg: MONSTERS[key], glb };
    styleKaiju(glb.root, 1, key);
    world.prints?.ready(glb);
    markShadowCaster(glb.root);
    for (const t of effectTextures()) _texQueue.add(t); // (the challenger's power sheets came with its model: uploaded here too)
    await _preuploadTextures([glb.root]);
    await _linkAsync(glb.root);
    try { await prebakeAnims(glb); } catch (e) { warnOnce('prewarm|anims', '[prewarm] anim bake failed (bakes at the bell instead):', e && e.message); }
    let vo = true;
    vo = !/[?&]vo=0\b/.test(location.search) && settings.get('commentary'); // (SETTINGS · commentary)
    if (vo) {
      const { all, first } = matchVoiceIds(state.monsterKey, key, world.level, world.buildings.filter((b) => b.landmarkId).map((b) => b.landmarkId));
      freshPatience(20); // (as at START)
      await audio.voPreload(all, first, (n, total) => { if (status) status.textContent = `THE NEXT CHALLENGER • ${n}/${total} LINES`; });
      _voKey = `${state.monsterKey}|${key}|${world.level}`;
    }
    return _rivalCache;
  } finally {
    clearInterval(busyTell);
    screen.classList.remove('visible');
  }
}

// ---- damage and buildings for a body that is not the player ----
/** Hurt the player. o: { raw = true, x, z, flash = true }. raw skips the
 *  wave-keyed scaling and burst cap (a kaiju's blow lands in full) and never
 *  ends the run: HP stops at 0 and the mode decides. raw: false is the classic
 *  path (hurtKaiju). x, z: where it came from, for the damage chevron. */
function hurtPlayer(amount, o) {
  if (!state.kaiju || state.gameOver || !(amount > 0)) return 0;
  let dealt;
  if (o && o.raw === false) dealt = hurtKaiju(amount);
  else {
    dealt = Math.min(amount, Math.max(0, state.hp));
    state.hp -= dealt;
    state._lastHurtT = world.time;
  }
  if (!o || o.flash !== false) state.damageFlash = Math.min(1, state.damageFlash + dealt / 60);
  if (o && o.x !== undefined) addDamageIndicator(o.x, o.z);
  return dealt;
}
const _otherSrc = (src) => (src && src !== 'player' ? src : null);
/** resolveBuildingCollisions for any body; src other than 'player' keeps the wear from scoring. */
function resolveBodyVsBuildings(pos, radius, dt, wearDps = 35, src = 'player') {
  const was = _dmgSrc;
  _dmgSrc = _otherSrc(src);
  const hit = resolveBuildingCollisions(pos, dt, radius, wearDps);
  _dmgSrc = was;
  return hit;
}
function damageBuilding(b, amount, point, src = 'player') {
  const was = _dmgSrc;
  _dmgSrc = _otherSrc(src);
  if (!_dmgSrc) b._ownBlow = world.time;
  const r = b.damage(amount, point || null, world);
  _dmgSrc = was;
  return r;
}
/** Whose doing whatever happens now is, for something that will be finished a frame or two later (city.js _stDefer) */
world.buildingHit = (p) => _shellHitsBuilding(p); // (the standing building p is in, or null)
world.damageBuilding = (b, amount, point) => damageBuilding(b, amount, point, 'env'); // (by nobody's hand: what falls out of the sky)
world.asNow = () => { const src = _dmgSrc; return (fn) => { const was = _dmgSrc; _dmgSrc = src; try { fn(); } finally { _dmgSrc = was; } }; };
function collapseBuilding(b, src = 'player') {
  if (b.destroyed) return;
  const was = _dmgSrc;
  _dmgSrc = _otherSrc(src);
  b.collapse(world);
  _dmgSrc = was;
}
// Building queries (module-level visitors: no closure per call)
const _bq = { x: 0, z: 0, r: 0, dx: 0, dz: 0, cb: null, hit: null };
function _bqNear(b) {
  if (b.destroyed) return;
  const cx = THREE.MathUtils.clamp(_bq.x, b.x - b.w / 2, b.x + b.w / 2), cz = THREE.MathUtils.clamp(_bq.z, b.z - b.d / 2, b.z + b.d / 2);
  const dx = _bq.x - cx, dz = _bq.z - cz;
  if (dx * dx + dz * dz <= _bq.r * _bq.r) _bq.cb(b);
}
/** cb(b) for every standing building whose footprint is within r of (x, z). */
function forEachBuildingNear(x, z, r, cb) {
  const grid = world.buildingGrid;
  if (!grid) return;
  _bq.x = x; _bq.z = z; _bq.r = r; _bq.cb = cb;
  grid.forEachNear(x, z, r + 30, _bqNear);
}
function _bqAt(b) {
  if (!_bq.hit && !b.destroyed && Math.abs(_bq.x - b.x) < b.w / 2 && Math.abs(_bq.z - b.z) < b.d / 2) _bq.hit = b;
}
/** The standing building whose footprint contains (x, z), or null. */
function buildingAt(x, z) {
  const grid = world.buildingGrid;
  if (!grid) return null;
  _bq.x = x; _bq.z = z; _bq.hit = null;
  grid.forEachNear(x, z, 34, _bqAt);
  return _bq.hit;
}
function _bqSweep(b) {
  if (b.destroyed) return;
  // The segment against the footprint grown by the body's radius (slab test)
  const hw = b.w / 2 + _bq.r, hd = b.d / 2 + _bq.r, ox = _bq.x - b.x, oz = _bq.z - b.z;
  let t0 = 0, t1 = 1;
  if (Math.abs(_bq.dx) < 1e-6) { if (Math.abs(ox) > hw) return; } else {
    const a = (-hw - ox) / _bq.dx, c = (hw - ox) / _bq.dx;
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return;
  }
  if (Math.abs(_bq.dz) < 1e-6) { if (Math.abs(oz) > hd) return; } else {
    const a = (-hd - oz) / _bq.dz, c = (hd - oz) / _bq.dz;
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return;
  }
  _bq.cb(b, t0);
}
/** cb(b, t) for every standing building a body of `radius` crosses moving
 *  from (x0, z0) to (x1, z1); t = 0..1 where along the move it first touches.
 *  Not sorted: order by t if the order matters. */
function sweepBuildings(x0, z0, x1, z1, radius, cb) {
  const grid = world.buildingGrid;
  if (!grid) return;
  _bq.x = x0; _bq.z = z0; _bq.dx = x1 - x0; _bq.dz = z1 - z0; _bq.r = radius; _bq.cb = cb;
  grid.forEachNear((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(_bq.dx, _bq.dz) / 2 + radius + 30, _bqSweep);
}
/** A landmark's display name ('Willis Tower'), '' for an ordinary building and for one never called out (quietPlaces.js). */
function landmarkName(b) {
  return isQuietPlace(b) ? '' : _placeName(b);
}
function _placeName(b) {
  if (!b || !b.landmarkId || /^block_/.test(b.landmarkId)) return ''; // (a tower with a model of its own and no name: its file's id was called out in the title match)
  if (b._lmName === undefined) {
    b._lmName = b.landmarkName ? placeTitle(b.landmarkName, { foreign: /^(ja|zh)/.test(i18n.getLanguage()) }) // (map data: not every name is one to shout)
      : b.landmarkId.replace(/_(rear|twin)$/, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return b._lmName;
}

// ---- flung aircraft, GRAB and THROW (src/flungWreck.js, src/grabThrow.js) ----
// What a projectile's impact catches round it: units (by distance in the air too, so a wreck
// going off beside a helicopter takes it along), cars, people. Returns the units killed.
function _flingBlast(x, y, z, r, amount, skip) {
  const r2 = r * r;
  let killed = 0;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (e.dead || e === skip || e === duel) continue;
    const q = e.root.position, dx = q.x - x, dz = q.z - z, dy = Math.max(0, Math.abs(q.y - y) - 6);
    if (dx * dx + dz * dz + dy * dy >= r2) continue;
    e.damage(amount * playerMight() * (e.armored ? 0.6 : 1), world);
    if (e.dead) killed++;
  }
  if (y < 8) {
    for (const c of state.cars || []) { if (c.dead || c._held) continue; const dx = c.root.position.x - x, dz = c.root.position.z - z; if (dx * dx + dz * dz < r2) c.explode(world); }
    for (const cv of state.civilians || []) { if (cv.dead) continue; const dx = cv.root.position.x - x, dz = cv.root.position.z - z; if (dx * dx + dz * dz < r2) cv.die(world); }
    if (world.crowdHit) { const n = world.crowdHit(x, z, r2); for (let i = 0; i < Math.min(n, 3); i++) world.onCivilianStomped(); }
  }
  return killed;
}
const _flight = createFlight({
  world, point: new THREE.Vector3(), groundAt: groundY,
  damageBuilding: (b, amount, point) => damageBuilding(b, amount === Infinity ? amount : amount * playerMight(), point),
  might: playerMight,
  blast: _flingBlast,
  embers: (pos, n) => vfx.emitParticles(world, pos, Math.max(1, Math.round(n * (QUALITY_PROFILE.particleMul || 1))), { speed: [0.5, 3.5], up: [-1, 4], gravity: 8, life: [0.35, 0.8], size: 0.3, color: 0xff7a22, hdr: 2.2 }),
  // The payoff: a wreck or a thrown thing that lands on something is called out and paid for
  onImpact(proj, hit) {
    const swat = proj.tag === 'swat'; if (proj.root?.userData.weighs) proj.root.userData.met = hit.kind; // (a piece of a building: city.js _moveStructs)
    if (hit.kind === 'water') { waterImpact(world, hit.x, hit.z, 1.6, 'debris'); return; }
    audio.meleeImpact('stomp', hit.kind === 'building' ? 1 : 0.7);
    if (hit.y < 4 && (proj.kind === 'boulder' || proj.kind === 'statue')) { const a = (proj.spec?.r || 2) * 1.5, v = proj.body; if (hit.kind !== 'building' && !proj.root?.userData.weighs) lumpFalls(world, hit.x, hit.z, [a, a * 0.8, a], [0, 0, 0, 1], { x: v.vx, y: v.vy, z: v.vz }, 5); } // (a lump of building: by its weight)
    else if (hit.y < 4 && (hit.kind === 'ground' || hit.kind === 'unit')) world.groundBlow(proj.spec?.boom > 1 ? 'crash' : 'thrown', hit.x, hit.z, Math.min(1.5, Math.max(0.8, (proj.spec?.r || 2.6) / 2.6)));
    if (hit.kind === 'building' && hit.b && !(hit.b.isFence || hit.b.fest)) {
      const bonus = (swat ? 300 : 200) + (hit.felled ? 300 : 0);
      addScore(bonus); addRage(swat ? 6 : 4);
      toastMini(`${i18n.t(hit.felled ? 'DEMOLISHED' : swat ? 'CRASH LANDING' : 'DIRECT HIT')} · +${Math.floor(bonus * comboMult())}`, 'good');
      kcam.moment(hit.felled ? 'demolished' : swat ? 'crash' : 'impact', hit.b.x, Math.max(6, (hit.b._h0 || hit.b.h || 0) * 0.5), hit.b.z, hit.felled ? 1.5 : 1);
      if (hit.felled) hitStop(0.05);
    } else if (hit.kind === 'unit' && hit.unit) {
      addScore(400); addRage(6, 'army');
      toastMini(`${i18n.t(swat ? 'MIDAIR COLLISION' : 'BULLSEYE')} · +${Math.floor(400 * comboMult())}`, 'good');
      { const p = hit.unit.root?.position; if (p) kcam.moment('impact', p.x, p.y + 4, p.z, 1, swat ? 'MIDAIR COLLISION' : 'BULLSEYE'); }
      hitStop(0.05);
    } else if (hit.kills > 0 && !swat) toastMini(`${i18n.t('DIRECT HIT')} · ${hit.kills}`, 'good');
  },
});
// A swatted helicopter or jet (enemies.js die -> flungOut) leaves along the blow: away from the
// kaiju, up a little, to one side or the other, toward a building if one is in its way.
const _FLING_OFFS = [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7];
world.flingAircraft = (actor, dir) => {
  if (!state.kaiju || lone || onlineSession || _mode.id === 'wrestling') return false;
  const p = actor.root.position, jet = actor.type === 'jet';
  const speed = (jet ? 78 : 64) * (0.9 + Math.random() * 0.25), vy = 7 + Math.random() * 11;
  // (the offsets tried in a shuffled order past the first two, so it is not always dead ahead)
  const offs = _FLING_OFFS.slice().sort((a, b) => (Math.abs(a) < 0.3 && Math.abs(b) < 0.3 ? Math.random() - 0.5 : Math.abs(a) - Math.abs(b) + (Math.random() - 0.5) * 0.3));
  const yaw = pickFlingYaw({ x: p.x, y: p.y + 1, z: p.z, r: 3.2 }, Math.atan2(dir.x, dir.z), speed, vy,
    { grid: world.buildingGrid, isWater: world.isWater }, offs);
  const vx = Math.sin(yaw) * speed, vz = Math.cos(yaw) * speed;
  const proj = _flight.launch({
    kind: jet ? 'jet' : 'heli', root: actor.root, actor, vx, vy, vz, cy: 1,
    spin: (jet ? 9 : 7) * (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.5), roll: jet ? 7 : 3.5,
    axis: new THREE.Vector3(vz, 0, -vx).normalize(), tag: 'swat',
    onEnd: (pr) => { const root = pr.root; if (root.parent) root.parent.remove(root); disposeInstance(root); },
  });
  return !!proj;
};
const _grabEl = { prompt: document.createElement('div'), btn: document.getElementById('grab-btn'), shown: '' };
_grabEl.prompt.id = 'grab-prompt'; _grabEl.prompt.hidden = true; _grabEl.prompt.setAttribute('role', 'status');
_grabEl.prompt.innerHTML = '<span class="key" data-l10n-skip><span class="kk"></span><span class="pk"></span></span><span class="what"></span>';
document.getElementById('hud')?.appendChild(_grabEl.prompt); // (in the HUD: hidden with it on the menus and the result screen)
const _GRAB_NAMES = { tank: 'TANK', artillery: 'ARTILLERY', car: 'CAR', boulder: 'RUBBLE', statue: 'SCULPTURE' };
const _grab = createGrabThrow({
  world, scene, flight: _flight,
  kaiju: () => state.kaiju, yaw: () => state.yaw, scale: () => (state.monsterCfg?.stats.scale || 1) * MINI.k,
  aim: (out) => _aimDir(out),
  // (first person: what is held is held up in the view, and the hand goes for what the eyes are on)
  handAt: (out, r) => _fpOn && _fpHand(out, r), focus: () => (_fpOn ? _fpTarget(120).point : null),
  cars: () => state.cars,
  heap: nearestRubbleHeap,
  rubble: makeRubbleChunk,
  statue: (x, z, reach) => (onlineSession ? null : nearestStatue(world, x, z, reach)),
  piece: (x, z, reach) => (onlineSession ? null : nearestPiece(x, z, reach)),
  parked: (x, z, reach) => (onlineSession ? null : nearestParked(x, z, reach)),
  // (a throw is helped onto a unit near the aim: ~17 degrees for aircraft, ~23 for ground units)
  assist: (origin, dir) => { if (_fpOn) return _fpThrowAt(); const e = _assistTarget(origin, dir, 0.3, 190, false, 0.4); return e && e !== _rivalView ? e : null; },
  act: (what) => (what === 'grab' ? playAct(state.kaiju?.glb, 'h_grab', 0.08, { commit: 0.4 })
    : playAct(state.kaiju?.glb, 'h_throw', 0.05, { commit: 0.45 }) || kaijuOneShot(['punch', 'meleePunch'], 0.08, 1.7, { commit: 0.4, restart: true })),
  wake: wakeUnit,
  onEvent(name, item) {
    _firstStreet?.hand(name, item);
    if (name === 'grab') { audio.meleeImpact('punch', 0.6); rumble(0.4, 0.3, 90); world.shake(0.15, 0.15); }
    else if (name === 'throw') { audio.hit(); rumble(0.6, 0.4, 120); }
  },
});
// GRAB went down this frame: its key or mouse button, its pad button (readGamepad), the touch button
var _grabReady = true; // (var: _grabReset is reachable before this line has run)
/** A restart: the hand is empty and nothing is in the air. */
function _grabReset() { if (_grabReady) { _grab.reset(); _flight.reset(); _grabShow(''); } }
let _grabTouch = false, _grabSmashWas = false;
function _grabPressed() {
  const [a, b] = controls.kb('grab');
  const hit = (a !== null && !!_keyHit[a]) || (b !== null && !!_keyHit[b]) || padInput.pressed.grab || _grabTouch;
  _grabTouch = false;
  return hit;
}
if (_grabEl.btn) _grabEl.btn.addEventListener('touchstart', (e) => { e.preventDefault(); _grabTouch = true; }, { passive: false });
/** Once a frame from updatePlayer (after the mixer): `on` while the classic kaiju is the player's to drive. */
function _grabTick(dt, on) {
  const active = on && !state.gameOver && !lone && !wrestling && !localMatch && !onlineSession && _mode.id !== 'wrestling';
  if (!active && !_grab.holding) { _grabTouch = false; if (_grabEl.shown) _grabShow(''); return; }
  const smash = _attackHeld(), smashHit = smash && !_grabSmashWas; // (a fresh press of SMASH throws: one held since before the grab does not)
  _grabSmashWas = smash;
  _grab.update(dt, { press: _grabPressed(), smash: smashHit, active });
  let t = _grab.target;
  if (t && _fpOn) { const p = _fpTarget(420).point; if (Math.hypot(t.x - p.x, t.z - p.z) > (t.r || 0) + 14) t = null; } // (first person: what the eyes are on; GRAB itself still takes what is nearest)
  _grabShow(_grab.state.phase === 'hold' ? 'THROW' : t ? 'GRAB ' + (t.label || _GRAB_NAMES[t.kind] || '') : '');
}
// The contextual prompt (keyboard / pad: a key cap and a word by the reticle; touch: the button appears)
function _grabShow(what) {
  if (what === _grabEl.shown) return;
  _grabEl.shown = what;
  const { prompt, btn } = _grabEl;
  if (prompt) {
    prompt.hidden = !what || touchUI;
    if (what) {
      const kk = prompt.querySelector('.kk'), pk = prompt.querySelector('.pk'), w = prompt.querySelector('.what');
      if (kk) kk.textContent = _powerKey('grab');
      if (pk) { pk.dataset.padBtn = _powerPad('grab'); pk.textContent = pk.dataset.padBtn ? padName(pk.dataset.padBtn) : '—'; }
      if (w) w.textContent = what === 'THROW' ? i18n.t('THROW') : i18n.t('GRAB') + ' ' + i18n.t(what.slice(5));
    }
  }
  if (btn) {
    btn.classList.toggle('hidden', !what || !touchUI);
    if (what) { btn.textContent = i18n.t(what === 'THROW' ? 'THROW' : 'GRAB'); btn.classList.toggle('throw', what === 'THROW'); }
  }
}

// ---- military run-ins (wrestling interference) ----
const _RUN_IN = { tank: Tank, heli: Helicopter, mech: Mech, jet: Jet, artillery: Artillery, soldier: Soldier, boss: BossMech };
/** Spawn `count` units of kind ('tank' | 'heli' | 'mech' | 'jet' | 'artillery'
 *  | 'soldier') on a ring around a point, outside any wave bookkeeping.
 *  o: { x, z (centre; default the player), rMin = 150, rMax = 220,
 *  target: 'player' (default) | 'rival' }. Returns how many spawned. */
function spawnRunIn(kind, count = 1, o) {
  const C = _RUN_IN[kind];
  if (!C || !state.kaiju || (kind === 'soldier' && GLB_CONTENT && !hasSoldiers())) return 0;
  const air = kind === 'heli' || kind === 'jet';
  const kp = state.kaiju.root.position;
  const cx = o && o.x !== undefined ? o.x : kp.x, cz = o && o.z !== undefined ? o.z : kp.z;
  const rMin = (o && o.rMin) || 150, rMax = (o && o.rMax) || 220;
  const bd = world.bounds, m = 25;
  for (let i = 0; i < count; i++) {
    let x = 0, z = 0, ok = false;
    for (let a = 0; a < 20 && !ok; a++) {
      const ang = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
      x = cx + Math.cos(ang) * r; z = cz + Math.sin(ang) * r;
      ok = x > bd.minX + m && x < bd.maxX - m && z > bd.minZ + m && z < bd.maxZ - m && (air || !world.isWater || !world.isWater(x, z)) && (air || a > 14 || !_shellHitsBuilding(_tmpV1.set(x, 1, z)));
    }
    if (!ok) { const p = world.landPoint ? world.landPoint() : [world.center.x, world.center.z]; x = p[0]; z = p[1]; }
    const e = new C(x, z);
    if (kind === 'mech' || kind === 'boss') markShadowCaster(e.root);
    if (kind === 'boss') { state.boss = e; bossName.textContent = militaryBossName; /* (it kept the name of the last run's boss) */ document.getElementById('boss-bar').style.display = 'block'; audio.bossSpawn(); }
    e._tgtRival = !!(o && o.target === 'rival');
    scene.add(e.root);
    world.enemies.push(e);
    restrictShadowCasters(e.root);
  }
  return count;
}

// The powers by id (function declarations: hoisted)
const _POWER_FN = { beam: fireBeam, roar: fireRoar, charge: fireCharge, stomp: fireStomp, ult: fireUltimate };
/** Take the result screen back down and carry on with the same run (a title
 *  defense after a win): the simulation runs again, the run HUD and music
 *  return. The mode resets its own actors. False if no result screen is up. */
function continueRun() {
  if (!state.gameOver || !state.kaiju) return false;
  state.gameOver = false;
  document.getElementById('gameover').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('powers').classList.remove('hidden');
  if (touchUI) for (const id of ['joy-zone', 'joystick', 'attack-btn', 'sprint-btn']) document.getElementById(id)?.classList.remove('hidden');
  audio.startMusic();
  if (!touchUI) _requestPointerLock();
  return true;
}

// ---- the player as a mode sees it ----
const _playerView = {
  get root() { return state.kaiju ? state.kaiju.root : null; },
  get glb() { return state.kaiju ? state.kaiju.glb : null; },
  get head() { return state.kaiju ? state.kaiju.head : null; },
  get key() { return state.monsterKey; },
  get cfg() { return state.monsterCfg; },
  get hp() { return state.hp; }, set hp(v) { state.hp = v; },
  get maxHp() { return state.maxHp; }, set maxHp(v) { state.maxHp = v; },
  get rage() { return state.rage; }, set rage(v) { state.rage = Math.max(0, Math.min(state.maxRage, v)); },
  get maxRage() { return state.maxRage; },
  get yaw() { return state.yaw; }, set yaw(v) { state.yaw = v; },
  get pitch() { return state.pitch; }, set pitch(v) { state.pitch = THREE.MathUtils.clamp(v, -0.6, 0.4); },
  get vel() { return state.vel; },
  get cooldowns() { return state.cooldowns; },
  get upgrades() { return state.upgrades; },
  get airborne() { return (state._stompJumpT || 0) > 0; },
  get bodyRadius() { return fightRadius(state.monsterKey); },
  get collideRadius() { return collideRadius(state.monsterKey); },
  control: _pctl,
  releaseControl() { Object.assign(_pctl, _PCTL_DEFAULTS); },
  playOnce: kaijuOneShot,
  /** Fire 'beam' | 'roar' | 'charge' | 'stomp' | 'ult' as its key would (same gate, rage and cooldown checks); true if it fired. */
  firePower(id) {
    const fn = _POWER_FN[id];
    if (!fn || !state.kaiju || state.gameOver || _pctl.external || !_pctl.powers || (id === 'ult' && !_pctl.ult)) return false;
    const cd = state.cooldowns[id];
    fn();
    return state.cooldowns[id] > cd;
  },
};

// ---- ctx: the one object the wrestling modules get ----
const ctx = {
  get local() { return localMatch; },
  get tutorial() { return tutorialRun; }, // a training session: scripted partner, lessons, nothing recorded
  playerStorage,
  achievements: { wrestling(event, payload) {
    if (!onlineSession) achievements.wrestling(event, payload);
    if (event === 'match:start' && !tutorialRun) beginPlayerHistory();
    else if (event === 'match:won' || event === 'match:lost') playerHistory.finish(event === 'match:won' ? 'won' : 'lost', {
      seconds: payload.time, score: state.score, wave: state.wave,
      playerFalls: payload.playerFalls, rivalFalls: payload.rivalFalls,
    });
  } },
  get tour() { return tourRun; },
  scene, camera, renderer, world, audio, vfx, MONSTERS,
  debug: /[?&]debug\b/.test(location.search),
  quality: Object.freeze({ tier: QUALITY, high: Q_HIGH, med: Q_MED, low: Q_LOW, isMobile, touchUI, glbContent: GLB_CONTENT,
    full: !isMobile && !Q_LOW, shadows: RP.shadows, post: RP.post, particleMul: QUALITY_PROFILE.particleMul }),
  events: null, // the wrestling event bus (createWrestling sets it)
  // time and feel
  slowMo,
  // (SETTINGS · hit pause; an online match keeps it, both sides count the same frames)
  hitStop(sec) { if (settings.get('hitStop') || onlineSession) hitStop(sec); },
  /** SETTINGS · camera shake, for a camera that shakes itself */
  shakeScale: () => settings.get('shake'),
  /** SETTINGS · commentary: is the booth to be heard */
  boothVoice: () => settings.get('commentary') !== false,
  get frozen() { return performance.now() < _hitStopUntil; },
  shake(mag, dur) { world.shake(mag, dur); },
  shakeOffset,
  // camera
  setCameraOverride, camClearDist: _camClearDist,
  // the two kaiju
  player: _playerView,
  get rival() { return _rivalCache; },
  loadRival, setRivalBody,
  bodyRadius: fightRadius, collideRadius,
  // damage
  hurtPlayer,
  /** o: { kind = 'aoe', src = 'player', aerial = true } (see damageInRadius). */
  damageInRadius(center, radius, amount, o) {
    damageInRadius(center, radius, amount, !o || o.aerial !== false, false, (o && o.kind) || 'aoe', (o && o.src) || 'player');
  },
  // buildings and the map
  resolveBuildingCollisions: resolveBodyVsBuildings,
  forEachBuildingNear, sweepBuildings, buildingAt, damageBuilding, collapseBuilding, landmarkName, isLandmark, nameFeed: _nameFeed, forEachPieceNear,
  clampToBounds(pos) {
    const bd = world.bounds;
    pos.x = THREE.MathUtils.clamp(pos.x, bd.minX, bd.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, bd.minZ, bd.maxZ);
  },
  isWater(x, z) { return !!world.isWater && world.isWater(x, z); },
  /** 0 on land, 0..1 with the depth of the water at (x, z). */
  waterDepth,
  /** How far the ground has given way under a kaiju (u, minus: down). */
  sunk: (glb) => world.prints?.sunk(glb) || 0,
  // effects (the budgeted world.spawn* family is on ctx.world)
  fx: {
    dustBurst(pos, radius = 14, count = 8) { const e = makeDustBurst(world, pos, radius, count); if (e) world.effects.push(e); },
    add(effect) { world.effects.push(effect); },
    /** Splash + ripple + sound if (x, z) is water; returns whether it was. */
    waterImpact(x, z, size = 2, kind = 'stomp') { return waterImpact(world, x, z, size, kind); },
  },
  /** Phones: only marked casters keep their shadow. Mark a root you add mid-run. */
  markShadowCaster(root) { markShadowCaster(root); restrictShadowCasters(root); },
  // screen feedback
  ui: {
    popup() {}, // (floating world popups were removed from the game; kept so old callers do nothing)
    message: showMessage, banner: showWaveBanner, toast, toastMini,
    warnIndicator: addWarnIndicator, damageIndicator: addDamageIndicator,
  },
  // raw input (edges last one frame; see _setKey / readGamepad)
  input: {
    keys,
    held(code) { return !_onlineInputBlocked && !!keys[code]; },
    pressed(code) { return !_onlineInputBlocked && !!_keyHit[code]; },
    released(code) { return !!_keyUp[code]; },
    get moveX() { return _onlineInputBlocked ? 0 : _in.moveX; },
    get moveZ() { return _onlineInputBlocked ? 0 : _in.moveZ; },
    get sprint() { return !_onlineInputBlocked && _in.sprint; },
    get attack() { return !_onlineInputBlocked && _in.attack; },
    get wheel() { return _in.wheel; },
    get lookX() { return padInput.lookX; },
    get lookY() { return padInput.lookY; },
    get pointerLocked() { return document.pointerLockElement === renderer.domElement; },
    pad: {
      get connected() { return padInput.connected; },
      down(i) { return !_onlineInputBlocked && !!padInput.down[i]; },
      pressed(i) { return !_onlineInputBlocked && !!padInput.hit[i]; },
      axis(i) { return padInput.axes[i] || 0; },
      get lt() { return _onlineInputBlocked ? 0 : padInput.lt; },
      get rt() { return padInput.rt; },
      /** Take button i off its classic job (0 A melee, 1 B roar, 2 X beam, 3 Y charge, 5 RB stomp, 6 LT sprint, 7 RT ult, 8 Back pause) or give it back. */
      reserve(i, on = true) { if (on) _padReserved.add(i); else _padReserved.delete(i); },
    },
    /** A new on-screen control: touches on it no longer start a camera drag. */
    registerTouchControl(el) { if (el && !_touchControls.includes(el)) _touchControls.push(el); },
    /** Make el a held button reporting as `code` through held / pressed / released (touch, and mouse for desktop testing). */
    bindTouchButton(el, code) {
      ctx.input.registerTouchControl(el);
      const down = (e) => { e.preventDefault(); _setKey(code, true); };
      const up = (e) => { e.preventDefault(); _setKey(code, false); };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
      el.addEventListener('mousedown', down); el.addEventListener('mouseup', up); el.addEventListener('mouseleave', up);
      return () => {
        for (const name of ['touchstart', 'mousedown']) el.removeEventListener(name, down);
        for (const name of ['touchend', 'touchcancel', 'mouseup', 'mouseleave']) el.removeEventListener(name, up);
        _setKey(code, false);
      };
    },
  },
  // flow
  get aiLevel() { return aiLevelPicker.value; }, // the solo Title Match rival: 'easy' | 'medium' | 'hard'
  rules: _rules,
  addScore, addRage,
  gameOver, offerUpgrades, continueRun,
  military: {
    spawn: spawnRunIn,
    get count() { return world.enemies.length; },
    /** Remove every unit on the field (nobody scores). */
    clear() {
      const was = _dmgSrc;
      _dmgSrc = 'env';
      for (const e of world.enemies) if (!e.dead) e.damage(1e6, world);
      _dmgSrc = was;
    },
  },
};

function beginPlayerHistory() {
  playerHistory.begin({ mode: onlineSession ? onlineSession.room.mode === 'vs' ? 'online-vs' : 'online-title' : localMatch ? localMatch.versus ? 'local-vs' : 'local-title' : challengeRun ? 'challenge' : tourRun ? 'tour' : modePicker.value,
    fighter: state.monsterKey, opponent: (localMatch || onlineSession) ? _rivalCache?.key || '' : '', city: world.level || selectedLevel,
    mission: challengeRun?.mission.name || tourRun?.name || '' });
}

// ---- the modes ----
function challengePowerAllowed(power) {
  return !challengeRun?.mission.allowed || challengeRun.mission.allowed.includes(power);
}
function startCityChallenge() {
  const run = challengeRun, mission = run.mission;
  // (one power's worth of rage to begin with: with the ultimate in hand from the first second, and the targets side by side,
  // one press won most missions. A Power Trial keeps its full bar: it may use only the one power it is about)
  state.inWave = false; state.rage = mission.kind === 'trial' ? 100 : 40; state.upgrades.rageGainMult = mission.kind === 'trial' ? 3 : 1.5;
  document.getElementById('wave-objective').style.display = 'none';
  challengeMode = createHavocChallengeMode({ mission, scene, world, state, camera,
    onStart() { cityChallenges.start(run.ticket); },
    onWave(index, siege) {
      state.wave = 1 + mission.rank + index;
      const near = { rMin: 70, rMax: 130 }, rank = mission.rank;
      if (siege) {
        spawnRunIn('tank', 2 + rank + index, near);
        if (index === 0) spawnRunIn('soldier', 4 + rank, near);
        if (index === 1) { spawnRunIn('heli', 1 + Math.floor(rank / 2), near); spawnRunIn('mech', 1 + Math.floor(rank / 3), near); }
        if (index === 2) spawnRunIn('boss', 1, near);
        showWaveBanner(`ASSAULT ${index + 1} / 3`, mission.name.toUpperCase());
      } else {
        spawnRunIn('tank', 2 + Math.floor(rank / 2), near); spawnRunIn('soldier', 3 + rank, near);
        showWaveBanner('CITY CHALLENGE', mission.name.toUpperCase());
      }
    },
    onFinish(result, notify) {
      run.result = cityChallenges.finish(run.ticket, result);
      if (notify && run.result) gameOver(run.result.won);
    },
  });
  challengeMode.start();
}
// waves: the classic loop, exactly as it was (startWave, the wave-clear
// check, upgrades between waves).
function _wavesUpdate(dt = 0) {
  if (challengeRun) return;
  _havocRunUpdate(dt);
  _shockTick(dt);
  // Wave check
  // (one in the hand, or thrown and not yet down, is still in the fight: its end counts for this wave)
  const inHand = _grabReady && (!!_grab.held?.actor || _flight.live.some((p) => p.actor && !p.actor.dead));
  if (state.inWave && world.enemies.length === 0 && !inHand) {
    state.inWave = false;
    achievements.havoc('wave', state.wave);
    const retreated = state.run?.retreated; if (state.run) state.run.retreated = false;
    // How the wave was fought (Havoc runs): fast, and without being hit much
    const wr = state.run, wn = state.wave, boss = wn % 4 === 0;
    const swift = !!wr && !retreated && wr.waveT <= 50 + wn * 9 + (boss ? 45 : 0);
    const clean = !!wr && !retreated && (wr.waveHurt || 0) < state.maxHp * 0.1;
    later(boss ? 4.4 : 1.8, () => { // (a boss is seen to fall first: the cards came up over it)
      state.score += 1000;
      state.hp = Math.min(state.maxHp, state.hp + 30);
      if ((swift || clean) && state.kaiju) { const kp = state.kaiju.root.position.clone(); world.spawnShockwave(kp, clean ? 0x7dffb0 : 0xffd24a, 60); if (swift && clean) world.spawnShockwave(kp.clone(), 0xffd24a, 90); }
      if (swift) { state.score += 400 * wn; state.rage = Math.min(state.maxRage, state.rage + 20); toastMini(`SWIFT · +${400 * wn} · +20 RAGE`, 'good'); }
      if (clean) { state.score += 600 * wn; state.hp = Math.min(state.maxHp, state.hp + 20); setTimeout(() => toastMini(`UNTOUCHED · +${600 * wn} · +20 HP`, 'good'), swift ? 900 : 0); }
      audio.waveClear();
      havocMeta.flush();
      _afterWave(state.wave);
    });
    showMessage(retreated ? 'THEY RETREAT · WAVE CLEARED · +1000' : 'WAVE CLEARED · +1000', 2.0);
    // Victory dance on wave clear
    // (one-shot lock, commit 0: dances while standing, moving cuts it off)
    _cheer(0.3, { commit: 0 });
  }
}

// ------------------------- The Havoc run -------------------------
// What makes one run more than "wave n+1": a landmark bounty each wave, power
// modifiers and an evolution after each boss, elites and reinforcements as the
// threat stage climbs, a finale at FINAL_WAVE, and DNA banked for the lab.
const EVOLUTIONS = [
  { id: 'apex', img: './assets/ui/upgrades/apex.webp', icon: '🦖', ac: '#ff8a3c', name: 'APEX FORM', desc: 'Grow 12% larger · +50 max HP · +25% damage',
    apply: () => { state.maxHp += 50; state.hp = state.maxHp; state.upgrades.dmgMult *= 1.25;
      const root = state.kaiju?.root; if (root) { _apexGrown = { root, scale: root.scale.clone() }; root.scale.multiplyScalar(1.12); } } },
  { id: 'storm', img: './assets/ui/upgrades/storm.webp', icon: '🌩️', ac: '#7fe0ff', name: 'STORM HIDE', desc: 'A shockwave bursts from you every 5s while the military is close',
    apply: () => { state.upgrades.aura = true; } },
  { id: 'blood', img: './assets/ui/upgrades/blood.webp', icon: '👹', ac: '#ff3355', name: 'BLOOD RAGE', desc: 'Below 40% HP: +60% damage and +20% speed',
    apply: () => { state.upgrades.bloodRage = true; } },
  { id: 'wind', img: './assets/ui/upgrades/wind.webp', icon: '💀', ac: '#66ff99', name: 'SECOND WIND', desc: 'Once per run, rise from a killing blow with 60% HP',
    apply: () => { state.upgrades.secondWind += 1; } },
];
// (the kaiju model is cached between runs: Apex Form's growth is undone when the run is torn down)
let _apexGrown = null;
function _havocRunReset() {
  if (_apexGrown) { _apexGrown.root.scale.copy(_apexGrown.scale); _apexGrown = null; }
  _miniApply(null, false); // (and the model back at its full size)
  _bountyClear();
  havocMeta.flush();
}
/** What the player's own blows, powers and throws are multiplied by (CRUSHING BLOWS, BLOOD RAGE) */
function playerMight() { return (state.upgrades?.dmgMult || 1) * (_bloodRaging() ? 1.6 : 1) * (MINI.k < 1 ? MINI_DAMAGE : 1); }
const _bloodRaging = () => state.upgrades.bloodRage && state.hp > 0 && state.hp < state.maxHp * 0.4;
function _havocRunStart() {
  const lv = world.level || selectedLevel;
  // (guest: a holiday stage. It pays DNA like any run; its landmarks and its conquest are not Chicago's)
  state.run = { city: lv, guest: !!world.winter, level: havocLevelPicker.value, diff: havocLevel(havocLevelPicker.value), waveT: 0, bounty: null, bountyTried: false, bounties: 0, bonusPicks: 0, newLandmarks: 0,
    taken: new Set(), evos: new Set(), endless: false, stragT: -1, retreated: false, reinforced: false, spawned: 0, auraT: 0, blasts: [], paid: false,
    wreck: createWreckRage(), awake: false, sweepTold: false }; // (awake: every power at once, for tests)
  const names = new Set();
  for (const b of world.buildings || []) { const n = _checklistName(b); if (n && !b.destroyed) names.add(n); }
  if (!state.run.guest) havocMeta.setTotal(lv, names.size, names);
  // Starting perks from the Evolution Lab
  const hide = havocMeta.perkLevel('hide'), claws = havocMeta.perkLevel('claws'), fury = havocMeta.perkLevel('fury');
  if (hide) { state.maxHp = Math.round(state.maxHp * (1 + 0.1 * hide)); state.hp = state.maxHp; }
  if (claws) state.upgrades.dmgMult *= 1 + 0.06 * claws;
  if (fury) state.rage = Math.min(state.maxRage, [0, 35, 70, 100][fury]);
  if (havocMeta.perkLevel('gene')) offerUpgrades(() => startWave(1));
  else startWave(1);
}
/** The name a building is listed under in the city's landmark checklist ('' = not a landmark). */
function _checklistName(b) {
  return isLandmark(b) ? _placeName(b) : '';
}
function _afterWave(n) {
  const run = state.run;
  const upgrades = () => offerUpgrades();
  const evolve = () => {
    const left = EVOLUTIONS.filter((e) => !run.evos.has(e.id));
    if (!left.length) return upgrades();
    offerCards(_pickRandom(left, 3), (e) => { run.evos.add(e.id); offerUpgrades(() => { startWave(state.wave + 1); havocNews(e.name + '!', '', 'EVOLVED'); }); }, // (called out once the cards are gone: it played behind the next hand)
      'EVOLUTION <span class="jp-sub">進化</span>');
  };
  if (!run) return upgrades();
  if (n === FINAL_WAVE && !run.endless) {
    const city = LEVELS[world.stage || 'tokyo'].name;
    run.won = true; if (!run.guest) havocMeta.win(run.city); havocMeta.flush();
    const prize = Math.round(400 * run.diff.dna);
    return offerCards([
      { img: './assets/ui/upgrades/claim.webp', icon: '👑', ac: '#ffd24a', name: `CLAIM ${city}`, desc: `End the run as its conqueror · +${prize} DNA`,
        apply: () => gameOver(true, { subtitle: `${state.monsterCfg.name} broke the last line. ${run.guest ? 'Winter Chicago' : CHALLENGE_NAMES[run.city] || city} is yours.` }) },
      { img: './assets/ui/upgrades/endless.webp', icon: '♾️', ac: '#ff3355', name: 'ENDLESS RAMPAGE', desc: `The city is yours either way (+${prize} DNA). They will never stop coming.`,
        apply: () => { run.endless = true; } },
    ], () => evolve(), `${city} HAS FALLEN <span class="jp-sub">勝利</span>`);
  }
  if (n % 4 === 0) return evolve();
  upgrades();
}
// ---- bounty: one named landmark each wave, on a clock ----
let _bountyBeam = null, _bountyChipT = 0;
function _bountyClear() {
  const run = state.run;
  if (run) run.bounty = null;
  if (_bountyBeam) { scene.remove(_bountyBeam); }
  const chip = document.getElementById('bounty-chip');
  if (chip) chip.hidden = true;
}
function _bountyBeamMesh() {
  if (!_bountyBeam) {
    // A shaft of light: a soft-edged card that turns to face the player (lightShaft.js; it was a cylinder: a solid pillar with hard sides)
    _bountyBeam = new THREE.Mesh(new THREE.PlaneGeometry(9, 380).translate(0, -110, 0), lightShaftMaterial(0xffd24a));
    _bountyBeam.frustumCulled = false;
    _bountyBeam.userData.kcDerived = true; // (a marker for the player: Kaiju Cam leaves it out)
  }
  return _bountyBeam;
}
function _bountyStart() {
  const run = state.run, kp = state.kaiju.root.position;
  run.bountyTried = true;
  const seen = new Set(), cands = [];
  for (const b of world.buildings || []) {
    if (b.destroyed || !b.group || isQuietPlace(b)) continue;
    const name = _checklistName(b);
    if (!name || seen.has(name)) continue;
    const d = Math.hypot(b.group.position.x - kp.x, b.group.position.z - kp.z);
    if (d < 70 || d > 520) continue;
    seen.add(name);
    // (ones never brought down in this city come first)
    cands.push({ b, name, d, rank: d + (!run.guest && havocMeta.hasLandmark(run.city, name) ? 160 : 0) });
  }
  if (!cands.length) return;
  cands.sort((x, y) => x.rank - y.rank);
  const c = cands[Math.floor(Math.random() * Math.min(5, cands.length))];
  run.bounty = { target: c.b, name: c.name, t: 26 + c.d / 9, total: 26 + c.d / 9 };
  _bountyBeamMesh().position.set(c.b.group.position.x, 300, c.b.group.position.z);
  scene.add(_bountyBeam);
  havocNews(c.name.toUpperCase(), 'FOLLOW THE BEAM', 'BOUNTY', () => run.bounty?.target === c.b); // (and the chip at the top: a toast said it a third time, across both of them on a phone)
  audio.tone(520, 0.12); audio.tone(780, 0.18);
  _bountyChipT = 0;
}
function _bountyClaimed() {
  const run = state.run, b = run.bounty;
  _bountyClear();
  run.bounties++; run.bonusPicks++;
  const pay = 1500 * Math.max(1, state.wave);
  state.score += pay;
  state.rage = state.maxRage;
  // (in the landmarks' own line, with its name: a tall bounty's DOWN GOES went up first, and that it had paid was never said)
  landmarkCallout(b.name, b.target._h0 || b.target.h || 0, `+${pay.toLocaleString()} · FULL RAGE · EXTRA UPGRADE`);
  toast(`BOUNTY CLAIMED · +${pay.toLocaleString()}`, 'good');
  audio.tone(660, 0.1); audio.tone(990, 0.2);
  slowMo(0.35, 0.5);
}
function _havocRunUpdate(dt) {
  const run = state.run;
  if (!run || !(dt > 0)) return;
  if (run.blasts.length) {
    _chainBlast = true;
    try {
      for (const at of run.blasts.splice(0)) { world.spawnExplosion(at.clone().setY(6), 2.2); damageInRadius(at, 42, 90, true, false, 'aoe'); }
    } finally { _chainBlast = false; }
  }
  if (!state.inWave) return;
  run.waveT += dt;
  // -- bounty --
  const bo = run.bounty;
  if (!bo) { if (!run.bountyTried && run.waveT > 5) _bountyStart(); }
  else {
    bo.t -= dt;
    if (bo.target.destroyed) _bountyClaimed(); // (brought down by something that is not the player's hit)
    else if (bo.t <= 0) { _bountyClear(); toast(`BOUNTY LOST · ${bo.name.toUpperCase()}`, 'bad'); }
    else {
      _bountyBeam.material.opacity = 0.8 + 0.2 * Math.sin(world.time * 5);
      _bountyBeam.rotation.y = Math.atan2(camera.position.x - _bountyBeam.position.x, camera.position.z - _bountyBeam.position.z);
      if ((_bountyChipT -= dt) <= 0) {
        _bountyChipT = 0.2;
        const chip = document.getElementById('bounty-chip'), kp = state.kaiju.root.position, tp = bo.target.group.position;
        if (chip) {
          chip.hidden = false;
          chip.classList.toggle('urgent', bo.t < 10);
          const sec = Math.ceil(bo.t);
          document.getElementById('bounty-text').textContent = bo.name.toUpperCase();
          document.getElementById('bounty-count').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} · ${Math.round(Math.hypot(tp.x - kp.x, tp.z - kp.z) * 5)}m`;
          document.getElementById('bounty-bar').style.transform = `scaleX(${Math.max(0, bo.t / bo.total)})`;
        }
      }
    }
  }
  // -- storm hide (evolution): a pulse whenever the military is close --
  if (state.upgrades.aura && (run.auraT -= dt) <= 0) {
    const kp = state.kaiju.root.position;
    let near = false;
    for (const e of world.enemies) if (!e.dead && Math.hypot(e.root.position.x - kp.x, e.root.position.z - kp.z) < 48 * MINI.k) { near = true; break; }
    run.auraT = near ? 5 : 0.5;
    if (near) { _fxW().spawnShockwave(_fxP(kp.clone()), 0x7fe0ff, 48); damageInRadius(kp.clone(), 48 * MINI.k, 70, true, false, 'aoe'); }
  }
  _commandTanks(dt);
  _eliteAttacks(dt);
  // -- no hunting for the last few: they come to you, and then they run --
  const boss = state.boss && !state.boss.dead;
  let live = 0;
  for (const e of world.enemies) if (!e.dead) live++;
  // (from wave 4 a thinned-out wave calls in a second drop, once)
  if (state.wave - run.diff.late >= 4 && !run.reinforced && run.spawned > 0 && live > 0 && live <= run.spawned * 0.4 && !boss) {
    run.reinforced = true; run.stragT = -1;
    startWave(state.wave, true);
    return;
  }
  const few = Math.max(1, Math.min(3, Math.floor(run.spawned * 0.2)));
  if (!boss && live > 0 && live <= few && run.waveT > 12) {
    if (run.stragT < 0) { run.stragT = 25; toastMini(`LAST ${live} · CLOSING IN`, 'good'); }
    run.stragT -= dt;
    const kp = state.kaiju.root.position;
    for (const e of world.enemies) {
      if (e.dead) continue;
      e._rush = true;
      if (run.stragT <= 0) {
        // Out of nerve: gone, no score (the wave check above ends the wave next frame)
        world.spawnSmoke?.(e.root.position.clone().setY(3), 1.2);
        e.dead = true;
        e.root.parent && e.root.parent.remove(e.root);
        disposeInstance(e.root);
        run.retreated = true;
      } // (while _rush is set they come straight at the kaiju, round what is in the way: militaryMotion.js)
    }
  } else if (live > few) run.stragT = -1;
}
// Each elite kind has an attack of its own on top of its class's fire: the Siege Tank a
// three-round burst, the Gunship a fan of rockets, the War Mech (and the Mk II boss) lobbed
// shells that mark where they land. Stunned units and blocked lines of fire hold.
const ELITE_NAMES = { tank: 'SIEGE TANK', heli: 'GUNSHIP', mech: 'WAR MECH' };
const _elFrom = new THREE.Vector3(), _elTo = new THREE.Vector3(), _elDir = new THREE.Vector3();
function _eliteAim(e, kp, spreadYaw = 0) {
  if (e._muzzle) e._muzzle.getWorldPosition(_elFrom); else _elFrom.copy(e.root.position).setY(e.root.position.y + (e.type === 'mech' ? 5 : e.type === 'boss' ? 13 : 1.4));
  _elDir.set(kp.x, kp.y * 0.5 + 8, kp.z).sub(_elFrom).normalize();
  if (spreadYaw) _elDir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, spreadYaw);
}
function _eliteAttacks(dt) {
  const kp = state.kaiju.root.position;
  for (const e of world.enemies) {
    if (e.dead || !(e.elite || e.mk2) || e._stunT > 0) continue;
    const d = Math.hypot(kp.x - e.root.position.x, kp.z - e.root.position.z);
    // (a burst in progress)
    if (e._burst > 0 && (e._burstT -= dt) <= 0) { e._burst--; e._burstT = 0.17; _eliteAim(e, kp); world.spawnShell(_elFrom, _elDir, 'tank'); world.spawnMuzzleFlash(_elFrom, 0.5, _elDir); }
    if (e._eliteT === undefined) e._eliteT = 3 + Math.random() * 4;
    if ((e._eliteT -= dt) > 0) continue;
    // Every special attack is announced: red flashes at the muzzle for 0.6 s, then it comes
    const ready = e.type === 'tank' ? d <= 115 : e.type === 'heli' ? d <= 130 : (e.type === 'mech' || e.mk2) ? d <= 190 && d >= 28 : true;
    if (ready && !e._eliteWind) {
      e._eliteWind = 0.6; e._eliteFlash = 0;
    }
    if (e._eliteWind > 0) {
      e._eliteWind -= dt;
      if ((e._eliteFlash -= dt) <= 0) { e._eliteFlash = 0.2; _eliteAim(e, kp); world.spawnHitPulse(_elFrom, 0xff2a44); }
      if (e._eliteWind > 0) continue;
      e._eliteWind = 0;
    }
    if (e.type === 'tank') {
      _eliteAim(e, kp);
      if (d > 115 || world.fireBlocked(_elFrom, _elTo.set(kp.x, 8, kp.z))) { e._eliteT = 0.6; continue; }
      e._burst = 3; e._burstT = 0; e._eliteT = 4.6;
    } else if (e.type === 'heli') {
      if (d > 130) { e._eliteT = 0.6; continue; }
      for (const yaw of [-0.21, -0.07, 0.07, 0.21]) { _eliteAim(e, kp, yaw); world.spawnShell(_elFrom, _elDir, 'rocket'); }
      world.spawnMuzzleFlash(_elFrom, 0.7);
      e._eliteT = 5.5;
    } else if (e.type === 'mech' || e.mk2) {
      if (d > 190 || d < 28) { e._eliteT = 0.6; continue; }
      _eliteAim(e, kp);
      const n = e.mk2 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = i ? 10 + Math.random() * 14 : 0;
        world.spawnArtilleryShell(_elFrom.clone(), new THREE.Vector3(kp.x + Math.cos(a) * r, 0, kp.z + Math.sin(a) * r));
      }
      world.spawnMuzzleFlash(_elFrom, 0.8);
      e._eliteT = e.mk2 ? 6.5 : 6;
    } else e._eliteT = 1e9;
  }
}
/** A command tank: gold marker, tougher, and it drives the units round it. */
const CMD_MAT = new THREE.MeshBasicMaterial({ color: 0xffc83a, fog: false });
const CMD_RANGE = 85;
// The orders themselves: a thin gold line from each command tank to every unit it is driving
const CMD_LINKS = isMobile ? 14 : 28;
let _cmdLinks = null;
function _cmdLinkMesh() {
  if (_cmdLinks) return _cmdLinks;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CMD_LINKS * 6), 3).setUsage(THREE.DynamicDrawUsage));
  _cmdLinks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffc83a, fog: false, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  _cmdLinks.frustumCulled = false; _cmdLinks.renderOrder = 3; _cmdLinks.visible = false;
  _cmdLinks.userData.kcDerived = true; // (a marker: not on Kaiju Cam's tape, see onDrive)
  return _cmdLinks;
}
// Its reach, drawn on the street: a gold rim at the range, and a pulse that runs out to it.
// The rim is a thin line, thinner still to nothing close to the lens, and not drawn inside another command tank's
// reach: together they have one outline. (Each was a band 1.4 u wide, crossing the others: gold hoops all over the
// ground, and on a phone the nearest was as wide as a street.)
const CMD_RING_GEOM = new THREE.RingGeometry(0.97, 1.012, 96).rotateX(-Math.PI / 2);
const _cmdAts = { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }; // (x, z, 1 if there is one)
const _cmdRimMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { color: { value: new THREE.Color(0xffc83a) }, opacity: { value: 0.5 }, uAt: _cmdAts, uReach: { value: CMD_RANGE } },
  vertexShader: `varying vec2 vW, vC; varying float vD;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; vC = modelMatrix[3].xz; vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 color, uAt[6]; uniform float opacity, uReach; varying vec2 vW, vC; varying float vD;
    void main() {
      float d = distance(vW, vC), e = fwidth(d) + 0.05, a = smoothstep(0.26 + e, 0.26, abs(d - uReach + 0.4)) * smoothstep(12.0, 60.0, vD);
      for (int i = 0; i < 6; i++) if (uAt[i].z > 0.5 && distance(vC, uAt[i].xy) > 1.0 && distance(vW, uAt[i].xy) < uReach - 0.5) a = 0.0;
      if (a < 0.004) discard;
      gl_FragColor = vec4(color, a * opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const CMD_PULSE_GEOM = new THREE.RingGeometry(0.98, 1, 96).rotateX(-Math.PI / 2);
CMD_RING_GEOM.userData.shared = CMD_PULSE_GEOM.userData.shared = true;
const _cmdRingMat = () => new THREE.MeshBasicMaterial({ color: 0xffc83a, fog: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
function _makeCommander(e) {
  e.commander = true;
  (state.run.cmds ||= []).push(e);
  e.maxHp = Math.round(e.maxHp * 1.8); e.hp = e.maxHp;
  e.root.scale.multiplyScalar(1.15);
  const flag = new THREE.Mesh(ELITE_GEOM, CMD_MAT);
  flag.position.y = 7.5; flag.scale.set(1.5, 2.4, 1.5);
  e.root.add(flag); e._flag = flag;
  const k = CMD_RANGE / e.root.scale.x;
  const rim = new THREE.Mesh(CMD_RING_GEOM, _cmdRimMat()), pulse = new THREE.Mesh(CMD_PULSE_GEOM, _cmdRingMat());
  rim.scale.set(k, 1, k); rim.position.y = pulse.position.y = 0.45 / e.root.scale.x;
  rim.renderOrder = pulse.renderOrder = 3;
  rim.castShadow = pulse.castShadow = false;
  flag.userData.kcDerived = rim.userData.kcDerived = pulse.userData.kcDerived = true;
  e.root.add(rim, pulse);
  e._cmdRim = rim; e._cmdPulse = pulse; e._cmdK = k;
}
// Units inside a live command tank's range tick their weapon cooldowns 60% faster. Destroying one
// (not a retreat) stuns everything that was taking its orders and pays a bonus.
const _cmds = [], _stunAt = new THREE.Vector3();
function _commandTanks(dt) {
  _cmds.length = 0;
  const list = state.run.cmds;
  if (!list || !list.length) { if (_cmdLinks) _cmdLinks.visible = false; return; }
  // (the run's own list: a destroyed unit leaves world.enemies before this runs)
  for (let i = list.length - 1; i >= 0; i--) if (list[i]._cmdDone) list.splice(i, 1);
  for (const e of list) {
    if (!e.dead && !e._held) {
      _cmds.push(e); e._cmdAt = e._cmdAt || new THREE.Vector3(); e._cmdAt.copy(e.root.position);
      // (the rim breathes; the pulse runs out from the hull every 1.6 s and fades as it arrives)
      const u = (world.time / 1.6 + (e._unitId || 0) * 0.37) % 1;
      e._cmdRim.visible = e._cmdPulse.visible = true;
      if (e._gs) e._cmdRim.position.y = e._cmdPulse.position.y = (0.45 - e._gs.g) / e.root.scale.x; // (down in a crater its reach is still drawn on the street)
      e._cmdRim.material.uniforms.opacity.value = 0.42 + 0.12 * Math.sin(world.time * 3);
      e._cmdPulse.scale.set(e._cmdK * (0.06 + 0.94 * u), 1, e._cmdK * (0.06 + 0.94 * u));
      e._cmdPulse.material.opacity = 0.32 * (1 - u) * (1 - u);
      continue;
    }
    if (e._cmdDone) continue;
    if (e._held && !e.dead) { // (in the kaiju's hand: its orders stop, and what becomes of it is still to come)
      e._cmdTaken = true; e._cmdRim.visible = e._cmdPulse.visible = false; e._cmdAt?.copy(e.root.position);
      continue;
    }
    e._cmdDone = true;
    if (e._cmdRim) { e._cmdRim.visible = e._cmdPulse.visible = false; e._cmdRim.material.dispose(); e._cmdPulse.material.dispose(); }
    if (!(e.hp <= 0 || e._crushed || e._cmdTaken) || !e._cmdAt) continue;
    for (const o of world.enemies) {
      if (o.dead || o.type === 'boss' || Math.hypot(o.root.position.x - e._cmdAt.x, o.root.position.z - e._cmdAt.z) > CMD_RANGE) continue;
      o._stunT = Math.max(o._stunT || 0, 3);
      // (each unit that loses its orders shorts out where it stands)
      _tmpV3.copy(o.root.position); _tmpV3.y += o.type === 'mech' ? 5.6 : 1.4;
      world.spawnHitPulse(_tmpV3, 0xffc83a); world.spawnSparks(_tmpV3.clone(), 10);
    }
    // (the tank goes up harder than a line tank, and the ring it drew runs out to its full range)
    const at = e._cmdAt.clone().setY(1);
    world.spawnShockwave(at, 0xffc83a, CMD_RANGE);
    world.spawnExplosion(at.clone().setY(4), 2.2);
    world.spawnSmokeColumn?.(at, 26);
    world.shake?.(0.7, 0.4);
    addScore(600); addRage(10, 'army');
    havocNews('COMMAND TANK DOWN', 'THEIR LINE BREAKS');
  }
  for (let i = 0; i < _cmdAts.value.length; i++) { const c = _cmds[i]; if (c) _cmdAts.value[i].set(c.root.position.x, c.root.position.z, 1); else _cmdAts.value[i].z = 0; }
  const links = _cmdLinkMesh();
  if (!_cmds.length) { links.visible = false; return; }
  if (links.parent !== scene) scene.add(links);
  const pos = links.geometry.attributes.position, lift = (o) => (o.type === 'mech' ? 5.6 : o.type === 'heli' || o.type === 'jet' ? 0 : 1.4);
  let n = 0;
  for (const o of world.enemies) {
    if (o.dead || o.commander || o._stunT > 0 || typeof o.cooldown !== 'number') continue;
    for (const c of _cmds) {
      if (Math.hypot(o.root.position.x - c.root.position.x, o.root.position.z - c.root.position.z) > CMD_RANGE) continue;
      o.cooldown -= dt * 0.6;
      if (n < CMD_LINKS) {
        pos.setXYZ(n * 2, c.root.position.x, c.root.position.y + 4.4, c.root.position.z);
        pos.setXYZ(n * 2 + 1, o.root.position.x, o.root.position.y + lift(o), o.root.position.z);
        n++;
      }
      break;
    }
  }
  links.geometry.setDrawRange(0, n * 2); pos.needsUpdate = true;
  links.visible = n > 0;
  links.material.opacity = 0.34 + 0.12 * Math.sin(world.time * 5); // (thin: it is a hint, 28 of them crossed out the street)
}
/** Marks a spawned unit as an elite: tougher, bigger, flagged, and worth a drop. */
const ELITE_GEOM = new THREE.OctahedronGeometry(0.9);
ELITE_GEOM.userData.shared = true;
const ELITE_MAT = new THREE.MeshBasicMaterial({ color: 0xff2a44, fog: false });
function _makeElite(e) {
  e.elite = true;
  e.maxHp = Math.round(e.maxHp * 2.4); e.hp = e.maxHp;
  if (e.shootRange) e.shootRange *= 1.15;
  e.root.scale.multiplyScalar(1.2);
  const flag = new THREE.Mesh(ELITE_GEOM, ELITE_MAT);
  flag.position.y = e.type === 'mech' ? 12 : e.type === 'heli' ? 5 : 6;
  flag.scale.setScalar(e.type === 'mech' ? 1 : 1.35);
  flag.userData.kcDerived = true;
  e.root.add(flag); e._flag = flag; // (off when it is a wreck: enemies.js)
}
/** End-of-run bookkeeping: DNA for the lab and the checklist written out. Returns what to show. */
function _havocRunFinish(victory) {
  const run = state.run;
  if (!run || run.paid) return null;
  run.paid = true;
  _bountyClear();
  const dna = havocMeta.earn(Math.round(dnaForRun({ score: state.score, wave: state.wave, victory: victory || run.won, bounties: run.bounties, newLandmarks: run.newLandmarks }) * run.diff.dna));
  if (victory && !run.won && !run.guest) havocMeta.win(run.city);
  havocMeta.flush();
  return { dna, bank: havocMeta.bank, fresh: run.newLandmarks, ...(run.guest ? { done: 0, total: 0 } : havocMeta.progress(run.city)) };
}
// ---- the test range (levels/range.js) ----
const _range = { slow: false, tip: null };
function _rangeStart() {
  state.run = null; state.inWave = false; state.wave = 0; _range.slow = false;
  const o = document.getElementById('wave-objective'); if (o) o.style.display = 'none';
  if (!_range.tip) {
    const el = _range.tip = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:30;padding:7px 16px;border-radius:999px;background:rgba(8,12,18,.72);color:#e8eef6;font:600 13px/1.4 system-ui,sans-serif;letter-spacing:.03em;pointer-events:none;white-space:nowrap';
    document.body.appendChild(el);
  }
  _rangeNext(); _rangeTip();
}
function _rangeTip() {
  const n = world.buildings.filter((b) => !b.destroyed).length;
  _range.tip.textContent = `TEST RANGE (build 7) · ${n} standing · R rebuild · N next tower · T slow motion${_range.slow ? ' ON' : ''}`;
}
function _rangeUpdate() {
  state.hp = state.maxHp; state.rage = state.maxRage; state.cooldowns.ult = Math.min(state.cooldowns.ult, 2);
  if (_range.slow) slowMo(0.25, 0.5, 9);
  if (world.time - (_range.t || 0) > 0.5 || world.time < _range.t) { _range.t = world.time; _rangeTip(); }
}
/** In front of the nearest tower still standing that is not the one it is at. */
function _rangeNext() {
  const kp = state.kaiju.root.position, d = (b) => Math.hypot(b.x - kp.x, b.z - kp.z);
  const b = world.buildings.filter((q) => !q.destroyed && d(q) > 55).sort((p, q) => d(p) - d(q))[0] || world.buildings.find((q) => !q.destroyed);
  if (!b) return;
  kp.set(b.x + 9, 0, b.z + b.d / 2 + 24); state.vel.set(0, 0, 0); state.yaw = Math.PI;
}
window.addEventListener('keydown', (e) => {
  if (!_onRange() || !state.kaiju || state.paused || state.gameOver || _startingGame || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyR') _playAgain();
  else if (e.code === 'KeyN') _rangeNext();
  else if (e.code === 'KeyT') { _range.slow = !_range.slow; if (!_range.slow) state.slowMoUntil = 0; _rangeTip(); }
});
// ---- the first visit's street (firstStreet.js): the lessons and the title over a run on the few blocks ----
var FIRST_TRAFFIC = isMobile ? 24 : 60, _firstCivs = 0; // (var: read by runs above this line)
let _firstStreet = null;
function _firstStart() {
  state.run = null; state.inWave = false; state.wave = 0;
  const o = document.getElementById('wave-objective'); if (o) o.style.display = 'none';
  _firstStreet.start();
}
// (RANGE typed on the menu opens it)
let _typed = '';
window.addEventListener('keydown', (e) => {
  if (state.kaiju || _startingGame || _RANGE_ASKED || !/^Key[A-Z]$/.test(e.code) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
  _typed = (_typed + e.code[3]).slice(-5);
  if (_typed === 'RANGE') location.search = '?range=1';
});
let _wr = null; // the wrestling composer, built on first use
const MODES = {
  // needsRival: a second kaiju is loaded for the run. ownsKO: the mode ends
  // the run itself (the player's HP reaching 0 is a fall, not game over).
  waves: {
    id: 'waves', needsRival: false, ownsKO: false, onBuildingDestroyed: null,
    start() { if (_onRange()) _rangeStart(); else if (_onFirst()) _firstStart(); else if (challengeRun) startCityChallenge(); else _havocRunStart(); },
    update(dt) { if (_onRange()) _rangeUpdate(); else if (_onFirst()) _firstStreet.update(dt); else _wavesUpdate(dt); },
    updateIdle() {},
    onGameOver() {},
    gameOverText() { return null; },
    dispose() {},
  },
  wrestling: {
    id: 'wrestling', needsRival: true, ownsKO: true,
    start() {
      const hooks = { ambient: () => ({cars:[...state.cars],civilians:[...state.civilians]}), makeAmbient: type => (type==='cars'?spawnCars:spawnCivilians)(scene,1,380)[0], disposeEnemy: e => disposeInstance(e.root), collapse: collapseBuilding, blow: (...a) => sameBlow(world, ...a), enemy: (type,x,z) => _RUN_IN[type] ? new _RUN_IN[type](x,z) : null, artillery: () => state.artyShells, timeScale: () => _lastDt > 0 ? state.slowMoUntil > performance.now() ? state.slowMoScale : 1 : 0 };
      // (the other one left, and the room with them, while this side was loading)
      if (onlineSession && !onlineSession.room) throw Object.assign(new Error('The opponent left while the match was loading'), { loadFailure: true });
      if (onlineSession?.seat === 1) {
        _wr = createOnlinePresentation(ctx, onlineSession, { i18n, hooks, inputEnabled: () => !state.paused && !state.gameOver && document.hasFocus(), onResult(result) {
          playerHistory.finish(result.won ? 'won' : 'lost', { seconds: result.match.time, playerFalls: result.match.playerFalls, rivalFalls: result.match.rivalFalls });
          gameOver(result.won, { keepPose: true, title: result.won ? 'YOU WIN' : 'OPPONENT WINS', subtitle: result.reason === 'disconnect' ? result.won ? 'Opponent disconnected. Match ended by forfeit.' : 'Connection lost. Match ended by forfeit.' : 'ONLINE MATCH COMPLETE', waveLabel: 'Falls', waveValue: `${result.match.playerFalls} – ${result.match.rivalFalls}` });
        } });
        beginPlayerHistory();
      } else if (onlineSession) _wr = createOnlineHost(createWrestling(ctx, {online:onlineSession}),ctx,onlineSession,{ ...hooks, i18n });
      else _wr = createWrestling(ctx);
      document.getElementById('goRetryBtn').innerHTML = onlineSession ? 'REQUEST REMATCH' : 'PLAY AGAIN<small></small>'; // (the small line says what it replays)
      _wr.start({ rival: _rivalCache });
    },
    update(dt, dtReal) { if (_wr) _wr.update(dt, dtReal); },
    updateIdle(dtReal) { if (_wr) _wr.updateIdle(dtReal); },
    onGameOver(victory) { if (_wr) _wr.onGameOver(victory); },
    onBuildingDestroyed(b, by) { if (_wr) _wr.onBuildingDestroyed(b, by); },
    gameOverText(victory) { return _wr ? _wr.gameOverText(victory) : null; },
    dispose() { if (_wr) { _wr.dispose(); _wr = null; } },
  },
};
let _mode = MODES.waves;
/** Everything a mode may have changed in this file, back to the classic defaults (restart-in-place). */
function _resetSeams() {
  Object.assign(_pctl, _PCTL_DEFAULTS);
  _camOverride = null;
  _hitStopUntil = 0; _slowPrio = 0; _dmgSrc = null;
  _meleeReset();
  _rules.oocRegen = true; _rules.passiveRage = true;
  _padReserved.clear();
  setRivalBody(null);
  if (camera.fov !== CAM_FOV) { camera.fov = CAM_FOV; camera.updateProjectionMatrix(); }
}
// QA (?debug): the seams, drivable from scripts
if (window.__qa) {
  Object.assign(window.__qa, {
    ctx,
    mode: () => _mode.id,
    rivalKey: () => (_rivalCache ? _rivalCache.key : null),
    control: _pctl,
    hitStop: (sec) => hitStop(sec),
    // SMASH: melee() the combo and the reaction as they stand; holdMelee(on) holds the button;
    // hitFrom(amount, x, z) a shot from (x, z), through the wave scaling like a shell
    melee: () => ({ next: _combo.next, swinging: _combo.swinging, t: _combo.state.t, landed: _combo.state.landed, kind: _swing.kind, index: _swing.index,
      clip: state.kaiju?.glb?.actName || state.kaiju?.glb?.currentName, react: { x: _react.tiltX, z: _react.tiltZ, last: _react.last, move: _react.moveScale, active: _react.active } }),
    holdMelee: (on) => { touchInput.attackHeld = !!on; },
    hitFrom: (amount, x, z) => { const d = hurtKaiju(amount); addDamageIndicator(x, z); return d; },
    slowMo: (scale, sec, prio) => slowMo(scale, sec, prio),
    time: () => ({ now: world.time, dt: _lastDt, frozen: performance.now() < _hitStopUntil, slow: performance.now() < state.slowMoUntil ? state.slowMoScale : 1, slowPrio: _slowPrio }),
    camOverride: (fn) => setCameraOverride(fn),
    kcam: () => kcam,
    fp: () => ({ on: _fpOn, arms: _fpArms, target: _fpOn ? _fpTarget(420) : null, eye: _fpEye, bodyHidden: _fpHid.length / 3 }),
    kcamWhy: () => ({ on: !_KC_OFF && settings.get('kaijuCam') !== false, waves: _mode === MODES.waves, lone: !!lone, duel: !!duel, online: !!onlineSession, local: !!localMatch, wr: !!wrestling, mobileLow: !!(isMobile && Q_LOW), starting: !!_startingGame, over: !!state.gameOver, paused: !!state.paused }),
    camRigs: CAM_RIGS, // the chase cam's framings, tunable live
    camRig: (key) => { if (CAM_RIGS[key]) _camRigKey = key; return _camRigNow; },
    hurt: (amount, raw = true) => hurtPlayer(amount, { raw }),
    runIn: (kind, n, o) => spawnRunIn(kind, n, o),
    // GRAB / THROW and flung wrecks: the hand (grab.held, grab.target, grab.state), the projectiles in the air, a press of GRAB
    grab: _grab, flight: _flight, grabPress: () => { _grabTouch = true; },
    // fire('melee' | 'beam' | 'roar' | 'charge' | 'stomp' | 'ult'): rage and cooldown topped up first
    fire: (what) => {
      state.rage = state.maxRage;
      state.cooldowns[what] = 0;
      ({ melee: fireMelee, beam: fireBeam, roar: fireRoar, charge: fireCharge, stomp: fireStomp, ult: fireUltimate })[what]();
    },
  });
  // __qa.wr: the wrestling composer's hooks (rival, player, match, events, force, ko...), null before the first match
  Object.defineProperty(window.__qa, 'wr', { get: () => (_wr ? _wr.qa : null) });
}

// ------------------------- Main loop -------------------------
let last = performance.now();
// Dynamic resolution (desktop floor 1.0, mobile RP.prMin): if the
// smoothed frame time stays over 20 ms for 2 s, drop the pixel ratio by 0.1.
// Raise by 0.05 after 5 s at <= 17.5 ms, i.e. holding vsync: on a 60 Hz
// display the frame time never goes below 16.7 ms, so the old "< 14 ms"
// rule could never recover a lowered PR. A PR that proved too slow becomes
// a ceiling for 30 s so it doesn't oscillate. Only measured during
// gameplay frames (menus are throttled to ~15 fps).
const _dyn = createResolutionState();
document.addEventListener('visibilitychange',()=>{
  last=performance.now();_dyn.ema=16.7;_dyn.slowT=_dyn.fastT=0;
  if(!document.hidden)audio.resume();
});
function _dynResTick(dtRaw) {
  if (_startingGame) return;
  const next = resolutionForFrame(_dyn, {
    seconds: dtRaw, now: performance.now(), ratio: _curPR, enabled: RP.dynRes,
    max: Math.min(window.devicePixelRatio, QUALITY_PR),
    min: Math.min(window.devicePixelRatio, QUALITY_PR, RP.prMin),
  });
  if (next !== _curPR) {
    _curPR = next;
    _dyn.slowT = 0; _dyn.fastT = 0;
    fitRenderer();
  }
  // Still slow for 8 s at the lowest resolution there is: this card can't afford the smooth edges
  if (composer && composer.renderTarget1.samples && RP.dynRes) {
    const floor = Math.min(window.devicePixelRatio, QUALITY_PR, RP.prMin);
    _msaaSlow = _curPR <= floor + 1e-3 && _dyn.ema > 28 ? _msaaSlow + Math.min(dtRaw, 0.1) : 0;
    if (_msaaSlow > 8) for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = 0; rt.dispose(); }
  }
}
let _msaaSlow = 0;
let _camSunk = 0;
// The feet of every kaiju on the street, once a frame after all has moved: their prints, the sound and the jolt of the player's
// own steps, and how deep they stand (groundPrints.js). Nothing while Kaiju Cam has the clock: the prints are there, by their time.
const _footed = [{}, {}], _footAt = new THREE.Vector3();
function _footDown(at, kind, F) {
  const hard = kind !== null && kind <= 3, k = F.k;
  if (hard && k > 0.5 && _footAt.set(at.x, 0.1, at.z).distanceToSquared(camera.position) < 160 * 160) {
    // (a breath of dust at the toes and at one side)
    for (let i = 0; i < (isMobile ? 1 : 3); i++) {
      const a = at.yaw + [0.5, -0.6, 2.4][i], r = at.L * 0.5;
      _footAt.set(at.x + Math.sin(a) * r, 0.1, at.z + Math.cos(a) * r);
      const e = vfx.spawn('trackDust', { world, pos: _footAt, args: [2.1, 0xb9b0a2] }); if (e) world.effects.push(e);
    }
  } else if (kind !== null && !hard && k > 0.5 && _footAt.set(at.x, 0.1, at.z).distanceToSquared(camera.position) < 160 * 160) {
    // (earth: clods of it jump, and little dust)
    const F = clodsAt(world, at, kind, k); _footAt.set(at.x + Math.sin(at.yaw) * at.L * 0.45, 0.1, at.z + Math.cos(at.yaw) * at.L * 0.45);
    const e = F && F.soft && vfx.spawn('trackDust', { world, pos: _footAt, args: [1.9, F.dust] }); if (e) world.effects.push(e);
  }
}
function _playerFootDown(at, kind, F) {
  _footDown(at, kind, F);
  if (!state._walks) return;
  world.shake(0.10, 0.12);
  const run = state._walks > 1, m = Math.min(1, Math.sqrt(F.k)); // (a small kaiju treads lightly)
  rumble((run ? 0.3 : 0.22) * m, (run ? 0.17 : 0.12) * m, 70, true);
  // (into the water that stands in a crater)
  if (!world.winter && world.ground?.pools?.depthAt(at.x, at.z) > 0.12) { _intoPool(at.x, at.z, 0.45, 'foot'); audio.waterStep(0.35, run); return; }
  if (!waterFootfall(world, _footAt.set(at.x, 0, at.z), run)) audio.footstep(false, world.prints.sound(at, kind), { size: F.k });
}
// A kaiju somebody else moves: the rival's, the one that hunts the lone soldier. Heard by how far off it is
function _otherFootDown(at, kind, F) {
  _footDown(at, kind, F);
  const d = _footAt.set(at.x, 0, at.z).distanceTo(camera.position), vol = Math.max(0, Math.min(1, (120 - d) / 85)) ** 1.5;
  if (vol > 0.03 && !world.isWater?.(at.x, at.z)) audio.footstep(false, world.prints.sound(at, kind), { size: F.k, vol, other: true });
}
function _intoPool(x, z, size, kind) { const e = !LEGACY_VFX && vfx.spawn('waterSplash', { world, pos: _footAt.set(x, 0, z), args: [size, kind] }); if (e) world.effects.push(e); }
/** A stomp has gone through a street: the water main under it may burst (city.js), and the hole fills (groundPools.js). */
function _mayBurst(at, glb) {
  const P = world.ground?.pools; if (!P) return;
  if (P.depthAt(at.x, at.z) > 0.1) { if (!world.winter) { _intoPool(at.x, at.z, 1.7); audio.waterSplash(1.7, 'stomp'); } return; } // (in winter it is ice)
  if (P.live >= LIVE) return;
  const x = at.x, z = at.z, feet = (feetOf(glb)?.foot || []).map((f) => ({ x: f.x, z: f.z })), way = camera.getWorldDirection(new THREE.Vector3()), l = Math.hypot(way.x, way.z) || 1;
  breakMain(world, () => burstAt(world.ground, x, z, way.x / l, way.z / l, feet));
}
const _fighterDrop = (F, from) => { if (from > 9) world.prints.stomp(F.glb, 'stomp', null, 1, Math.min(1, from / 18)); }; // (a leap in a title match: its stomp, and off the ropes)
function _feetTick() {
  const P = world.prints, k = state.kaiju;
  if (!P) return;
  if (kcam.driving || !k || !k.glb) { P.time = null; return; }
  const me = _footed[0], it = _footed[1], W = _wr && _wr.W, mine = W && W.player, his = duel || _rival;
  me.glb = k.glb; me.sets = !!lone;
  me.free = !_climb.on && !(mine && (mine.held || mine.lie > 0.3)) && !(wrestling && wrestling.locked(wrestling.player));
  me.still = !!wrestling && !_climb.on && wrestling.planted(wrestling.player); // (a punch thrown in a hole ended on the street, and he sank back into it)
  me.air = (state._stompJumpT || 0) > 0 && state._stompJumpT < (state._stompJumpD || LEAP.land) - LEAP.crouch || k.root.position.y > 2;
  me.fast = state._walks > 1; me.step = lone || localMatch || onlineSession?.seat === 1 ? _otherFootDown : _playerFootDown; me.drop = mine ? _fighterDrop : null; me.fells = _mode.id !== 'wrestling' && !lone && !localMatch; // (as its footsteps' circle does: damageInRadius)
  it.glb = his ? his.glb : null; it.sets = !!duel;
  it.free = !!his && !his.held && !(his.lie > 0.3) && !(duel && wrestling && wrestling.locked(wrestling.rival));
  it.air = !!his && !!his.root && his.root.position.y > 2; it.fast = false; it.step = _otherFootDown; it.drop = duel ? null : _fighterDrop;
  P.step(_footed);
}
window.__dynRes = () => ({ pr: _curPR, emaMs: +_dyn.ema.toFixed(1) });

// The loop. A frame that throws costs that frame and no more: the next one is asked for all the same (it used to be asked for
// on the frame's own last line, so one fault anywhere stopped the picture for good, without a word). A whole second of
// nothing but faults is another matter: the run is paid out and the player is told.
const FAULTS_MAX = 60;
let _faults = 0; // failed frames in a row
const _faultsSaid = new Set(); // (each told once, not sixty times a second)
function tick(now) {
  try { _frame(now); _faults = 0; }
  catch (e) { _frameFailed(e); }
  if (_faults < FAULTS_MAX) requestAnimationFrame(tick);
}
function _frameFailed(e) {
  _faults++;
  _dmgSrc = null; // (left set by a blow that did not come back, nothing the player did would have counted again)
  clearFrameEdges(); wrestleInput.grab = wrestleInput.kick = wrestleInput.punch = false; // (a press that led into the fault is not a new press in the next frame)
  const text = String((e && e.stack) || e);
  if (!_faultsSaid.has(text) && _faultsSaid.size < 20) { _faultsSaid.add(text); console.error('[KAIJU HAVOC] a frame failed:', e); window.__dbg?.('FRAME FAILED: ' + ((e && e.message) || e) + ' @ ' + text.slice(0, 300), '#f99'); }
  if (_faults < FAULTS_MAX) return;
  let saved = false;
  try { _payRun(); flushPlayer(); saved = playerProfiles.persistent; } catch (err) { console.error('[KAIJU HAVOC] the run could not be paid out:', err); }
  document.exitPointerLock?.();
  const box = document.createElement('div');
  box.className = 'overlay'; box.style.zIndex = '9999'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'THE GAME HIT AN ERROR');
  box.innerHTML = '<div class="warn-card"><div class="wc-title">THE GAME HIT AN ERROR</div><div class="wc-body" style="margin-bottom:18px"></div><div class="wc-actions"><button class="start-btn" type="button">RELOAD THE GAME</button></div></div>';
  box.querySelector('.wc-body').textContent = saved ? 'Your progress is saved. Reload to play on.' : 'Reload to play on.';
  const b = box.querySelector('button');
  b.addEventListener('click', () => location.reload());
  box.addEventListener('keydown', (ev) => ev.stopPropagation()); // (Enter is for this button: the menu's keys would press PLAY AGAIN behind it)
  box.addEventListener('mousedown', (ev) => { if (ev.target !== b) ev.preventDefault(); });
  document.body.appendChild(box); b.focus();
}
function _frame(now) {
  const dtRaw = Math.max(0, (now - last) / 1000); // (never back: the first frame of a tab just shown can be stamped earlier than `last`, set as it was shown)
  last = now;
  if(document.hidden){if(onlineSession)onlineSession.input({});return;}
  if (localMatch && state.kaiju && !_startingGame && !state.gameOver) {
    localMatch.poll(keys, navigator.getGamepads?.() || [], now, _keyHit);
    const missing = localMatch.missing;
    document.getElementById('local-connection').textContent = missing.length ? `P${missing.join(' / P')} CONTROLLER DISCONNECTED · RECONNECT TO RESUME` : '';
    if (missing.length && !state.paused && !onlineSession) togglePause(true);
    else if (localMatch.pausePressed && !onlineUI.isOpen && !trophyUI.isOpen && !tourUI.isOpen && !challengeUI.isOpen && !profileUI.isOpen && !controlsUI.isOpen && !settingsUI.isOpen) togglePause();
  }
  const markerHidden = now > combatHitUntil || state.paused || state.gameOver || !state.kaiju;
  if (combatMarker.hidden !== markerHidden) combatMarker.hidden = markerHidden;
  const slowActive = now < state.slowMoUntil;
  // Hit-stop outranks slow-mo: the simulation holds still (dt = 0) while the
  // camera, HUD and audio keep running on real time, and a slow-mo in force
  // is put on hold for the freeze rather than burning down under it.
  const frozen = now < _hitStopUntil;
  if (frozen && slowActive) state.slowMoUntil += dtRaw * 1000;
  const dtReal = Math.min(0.05, dtRaw);
  const dt = frozen ? 0 : dtReal * (slowActive ? state.slowMoScale : 1);
  _lastDt = dt;
  if(!localMatch&&state.paused&&state.kaiju&&!state.gameOver&&!state.upgradePending){
    readGamepad();if(padInput.pressed.pause&&!trophyUI.isOpen&&!tourUI.isOpen&&!challengeUI.isOpen&&!profileUI.isOpen&&!controlsUI.isOpen&&!settingsUI.isOpen)togglePause(false);
  }
  const loadingUp = _loadingScreenEl && _loadingScreenEl.classList.contains('visible') && !_settling; // (_settleGpu: the first frames play under it)
  const onlineHost = onlineSession?.seat === 0 && state.kaiju && !loadingUp && onlineSession.room?.phase === 'playing' && !state.gameOver;
  if (onlineHost) {
    let menuPaused = state.paused;
    _onlineInputBlocked = menuPaused || !document.hasFocus();
    state.paused = false;
    playerHistory.advance(dtRaw,state.score,state.wave); state.elapsedTime += dtRaw;
    _wr.beginFrame();
    try {
      stepOnlineFrame(dtRaw, (real) => {
        const stopped = performance.now() < _hitStopUntil;
        const slow = performance.now() < state.slowMoUntil;
        if (stopped && slow && !frozen) state.slowMoUntil += real * 1000;
        const step = stopped ? 0 : real * (slow ? state.slowMoScale : 1);
        _lastDt = step; world.time += step; skyMat.uniforms.time.value = world.time;
        state.paused = false;
        _onlineInputBlocked = menuPaused || !document.hasFocus();
        updatePlayer(step, real);
        menuPaused ||= state.paused;
        _onlineInputBlocked = menuPaused || !document.hasFocus();
        state.paused = false; // an online menu only suppresses its owner's controls
        if (!state.gameOver) updateWorld(step, real);
        menuPaused ||= state.paused;
        return !state.gameOver;
      }, clearFrameEdges);
    } finally {
      _wr.endFrame();
      state.paused = (menuPaused || state.paused) && !state.gameOver; _onlineInputBlocked = false;
    }
    updateCamera(Math.min(.1,dtRaw)); updateHUD(); _dynResTick(dtRaw);
  } else if (!state.paused && !state.gameOver && !loadingUp) {
    if (state.kaiju && !_startingGame) { achievements.advance(dtRaw, state.score); playerHistory.advance(dtRaw, state.score, state.wave); }
    state.elapsedTime += dtRaw;
    world.time += dt;
    skyMat.uniforms.time.value = world.time;
    if (state.kaiju) {
      if (lone) updateLoneSoldier(dt);
      else if (onlineSession) { if(onlineSession.seat===1) { const real = frameSeconds(dtRaw); updatePlayer(dt,real); _mode.update(dt,real); updateWorldEffects(real * (onlineSession.snapshot?.timeScale ?? 1)); } else _mode.updateIdle(dtReal); }
      else { updatePlayer(dt); if (!state.paused && !state.gameOver) updateWorld(dt, dtReal); }
      if (!_startingGame && !state.paused && !state.gameOver) challengeMode?.update(Math.max(0, dtRaw));
      if (!_startingGame && !state.gameOver && _kcEligible()) { if (kcam.phase === 'idle') _kcBegin(); _feetTick(); kcam.frame(dt); } // (the legs first: the tape takes them as they stand)
      _dynResTick(dtRaw);
    }
    if (_FIRST) _firstStreet.before(camera);
    updateCamera(Math.min(.1,dtRaw));
    if (_FIRST) _firstStreet.camera(camera);
    updateHUD();
    // Minimap is a full canvas redraw; ~15Hz is plenty
    if (state.kaiju && now - (state._lastMini || 0) > 66) { drawMinimap(); state._lastMini = now; }
  } else if (state.kaiju) {
    // KAIJU CAM: once the run is over its highlights play behind the result screen (and the
    // replay theater over it); while they do, they own the scene
    const kcDrive = state.gameOver && kcam.update(dtRaw);
    if (state.gameOver) _kcResultScreen();
    if (kcDrive) state._afterT = 0;
    else if (state.gameOver && state._afterT > 0) { state._afterT -= dtReal; _aftermath(dt); }
    // Keep victory and defeat animations playing after the simulation stops.
    if (!kcDrive && !onlineSession && state.kaiju.mixer && (state.gameOver || !state.paused)) {
      if (state.gameOver) unpose(state.kaiju.glb);
      state.kaiju.mixer.update(Math.min(0.05, dtRaw));
      state.kaiju.glb?.tailMotion?.(Math.min(0.05, dtRaw));
      if (state.gameOver && state.kaiju.glb) _easeOff(state.kaiju, Math.min(0.05, dtRaw));
      if (state._topple) _updateTopple(Math.min(0.05, dtRaw)); else if (state.gameOver) _deadLands();
      if (state._deadFall != null) { // (it died, or won, in the middle of a stomp's leap)
        const p = state.kaiju.root.position, h = Math.min(0.05, dtRaw), floor = -wadeSink() + (world.prints?.sunk(state.kaiju.glb) || 0);
        state._deadFall += 90 * h; p.y = Math.max(floor, p.y - state._deadFall * h);
        if (p.y <= floor) state._deadFall = null;
      }
    }
    const idleReal = onlineSession?.seat === 1 ? frameSeconds(dtRaw) : dtReal;
    if (!kcDrive) _mode.updateIdle(state.paused && !state.gameOver && !onlineSession ? 0 : idleReal); // (a pause holds the rival's wind-up, the booth and the HUD's clocks too)
    // the mode's actors and online replica keep up with elapsed time
    if (onlineSession?.seat === 1 && !state.gameOver && !loadingUp) {
      updateWorldEffects(idleReal * (onlineSession.snapshot?.timeScale ?? 1));
      skyMat.uniforms.time.value = world.time;
    }
    if (state.gameOver) duel?.updateResult(Math.min(.05, dtRaw));
    updateCamera(Math.min(.1,dtRaw));
  }
  // Every raw edge is consumed once, even when the host took multiple steps.
  clearFrameEdges();
  // Menu navigation (gamepad) -- runs whenever the menu or upgrade modal
  // is on screen, regardless of paused/gameOver state.
  const trophyWasOpen = trophyUI.isOpen || tourUI.isOpen || challengeUI.isOpen || profileUI.isOpen || controlsUI.isOpen || settingsUI.isOpen || creditsUI?.isOpen || onlineUI.isOpen;
  trophyUI.update(dtRaw, !_startingGame && !_loadingScreenEl?.classList.contains('visible'));
  tourUI.update(dtRaw);
  challengeUI.update(dtRaw);
  profileUI.update(dtRaw);
  controlsUI.update(dtRaw);
  settingsUI.update(dtRaw);
  creditsUI?.update(dtRaw);
  onlineUI.update(dtRaw);
  challengeMode?.pause(state.paused || state.gameOver || _startingGame);
  if (!trophyWasOpen) pollMenuGamepad(dtRaw);
  else if (!onlineUI.isOpen) _padHeld(); // (the press that closed it is not a new one for the menu behind: B out of ONLINE MULTIPLAYER went back to the title as well)
  // Look layer (look.js): the slide toward dusk advances with play time; the
  // kaiju positions feed the analytic shadows. The ultimate's additive domes
  // fill the frame for ~2 s after it fires (its 20 s cooldown is the clock):
  // exposure dips under them so they read as light instead of clipping.
  {
    const k = state.kaiju, playing = k && !state.paused && !state.gameOver;
    const ultT = k && !state.gameOver && state.cooldowns.ult > 0 ? 20 - state.cooldowns.ult : 9;
    setLookDip(ultT < 2.6 ? Math.min(1, ultT / 0.12) * Math.min(1, (2.6 - ultT) / 1.3) : 0);
    updateLook(playing ? dt : 0, world.time, camera, k ? k.root : null, _rival?.root ?? duel?.glb.root ?? null);
    // SETTINGS · reduce flashing: the bloom glare (the look or a level sets it; scaled once per value)
    if (bloomPass) {
      if (bloomPass.strength !== _bloomOut) _bloomBase = bloomPass.strength;
      _bloomOut = _bloomBase * (settings.get('reduceFlash') ? 0.5 : 1);
      bloomPass.strength = _bloomOut;
    }
  }
  if (window.__cinePass) {
    _tickBends(dt);
    window.__cinePass.uniforms.time.value = world.time;
    // Project the sun's world position into screen space so god rays
    // streak from wherever the sun actually is in the camera's view.
    // When the sun is behind the camera the screen-pos is off-screen
    // and the god-ray contribution naturally fades to zero.
    // (Chicago: the sun disc's direction, a far point along it)
    if (_LAYER_LOOKS[_lookLevel]) _tmpSun.copy(lookSunDir()).multiplyScalar(1200).add(camera.position).project(camera);
    else _tmpSun.copy(sun.position).project(camera);
    window.__cinePass.uniforms.sunPos.value.set(
      (_tmpSun.x + 1) * 0.5,
      (_tmpSun.y + 1) * 0.5,
    );
    // Cull god rays when sun is well off-screen (clip space outside +/-1.4)
    const off = Math.max(Math.abs(_tmpSun.x), Math.abs(_tmpSun.y)) > 1.4 || _tmpSun.z > 1;
    // (Chicago: fading out as its sun sets; lit windows would streak instead)
    window.__cinePass.uniforms.godStr.value = off ? 0.0 : (Q_HIGH ? 0.55 : 0.30) * (_LAYER_LOOKS[_lookLevel] ? lookSunUp() * 0.8 : 1);
  }
  vfx.tick(dt);
  // Behind the pause overlay the
  // city only needs ~15 fps (it cost ~6 ms GPU per frame at full rate).
  // Input, gamepad and menu logic above still run every frame.
  const idleScreen = !state.kaiju || state.paused;
  _syncPauseMenu();
  // Not at the menu: one upload there can block for 0.2-0.4 s while the GPU
  // process is still busy with boot (a budget can't split a single call);
  // START uploads what's queued behind the loading bar instead.
  if (_texQueue.size && state.kaiju) _drainTexQueue(4);
  // No draws behind the (opaque) loading screen: a draw there would link the
  // just-flushed GLB buildings' programs on first use, behind the
  // compileAsync queue (_prewarmShaders).
  // ...nor behind the menu, as opaque: the city that is left there after a run was drawn for nobody.
  const unseen = !state.kaiju && _menuVisible() && !kcam.driving;
  if (!loadingUp && !unseen && (!idleScreen || now - _lastIdleRender >= IDLE_RENDER_MS)) {
    _lastIdleRender = now;
    if (RP.shadows && RP.shadowEvery > 1 && ++_shadowFrame >= RP.shadowEvery) {
      _shadowFrame = 0;
      renderer.shadowMap.needsUpdate = true;
    }
    scene.userData.replay = kcam.driving;
    if (kcam.driving) { _batchSets[0][0] = _kcMovers.carList(); _batchSets[1][0] = _kcMovers.debrisList(); _batchSets[2][0] = _kcMovers.civList(); _batchSets[3][0] = null; if (state.kaiju) updateContactShadows(scene, state.kaiju.root.position.x, state.kaiju.root.position.z, _kcMovers.units, _batchSets[0][0], _batchSets[2][0]); }
    else { _batchSets[0][0] = state.cars; _batchSets[1][0] = world.debris; _batchSets[2][0] = state.civilians; _batchSets[3][0] = carWrecks; }
    batchMovers(_batchSets, scene, camera);
    cullRubble(camera);
    cullFestivalCrowd(camera);
    // This frame's view, for next frame's off-screen skips (civilian mixers)
    _viewPM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _viewFrustum.setFromProjectionMatrix(_viewPM);
    world.viewFrustum = _viewFrustum;
    if (!kcam.driving) { cullMilitary(world.enemies, _viewFrustum, camera.position, sun); _flushTracers(); }
    const bare = _fpBodyHide();
    try {
      _feetTick();
      world.ground?.prepare(renderer, camera); // (what has struck the ground since the last picture)
      world.prints?.prepare(!composer);
      if (composer) composer.render();
      else renderer.render(scene, camera);
    } finally { if (bare) _fpBodyShow(); }
  }
}
// The fronts of world.bend, on the screen of this frame
const _bends = [], _bendP = new THREE.Vector3();
function _tickBends(dt) {
  const U = window.__cinePass.uniforms.bend.value, tan = Math.tan(camera.fov * Math.PI / 360);
  if (!state.kaiju || kcam.driving) _bends.length = 0;
  for (let i = _bends.length - 1; i >= 0; i--) { const b = _bends[i]; b.t += dt; if (b.t >= b.life) _bends.splice(i, 1); }
  for (let i = 0; i < 2; i++) {
    const b = _bends[i], o = U[i];
    o.w = 0;
    if (!b) continue;
    const d = _bendP.set(b.x, b.y, b.z).distanceTo(camera.position), u = b.t / b.life, r = b.r * (1 - (1 - u) * (1 - u));
    _bendP.applyMatrix4(camera.matrixWorldInverse);
    if (_bendP.z > -4 || r > d * 0.96) continue; // (behind the lens, or it has already run over it)
    _bendP.applyMatrix4(camera.projectionMatrix);
    o.set(_bendP.x * 0.5 + 0.5, _bendP.y * 0.5 + 0.5, r / Math.sqrt(d * d - r * r) / tan * 0.5, b.k * (1 - u) * Math.min(1, u * 9) * Math.min(1, 70 / d));
  }
  window.__cinePass.uniforms.bendA.value = camera.aspect;
}
const IDLE_RENDER_MS = 66;
// Traffic, flying debris and civilians (the phone-LOW box crowd; skinned
// pedestrians stay individual), drawn batched (carBatch.js); items set per frame
const _batchSets = [[null, (c) => c.root, 12, RP.carFar || 0, true], [null, (d) => d, 8], [null, (c) => c.root, 8, RP.civFar || 0], [null, (w) => w, 8, RP.carFar || 0, true]];
const _viewFrustum = new THREE.Frustum(), _viewPM = new THREE.Matrix4();
// The scene itself never moves. With matrixAutoUpdate on, three recomposes its matrix every frame
// and takes that for a move: it then multiplies the world matrix of every object under it, all
// 5,000-8,000, static tiles and the off-screen crowd (matrixWorldAutoUpdate off: carBatch.js)
// included. Off, what did not move is left alone.
scene.matrixAutoUpdate = false; quickStill(scene);
scene.rest.kept = keepDrawList(scene, renderer, camera, !isMobile); // (for a script to look at: on, and how much of the last picture went that way)
const _loadingScreenEl = document.getElementById('loading-screen');
let _lastIdleRender = -Infinity;
requestAnimationFrame(tick);

// The first visit: no menu, straight into its street
if (_FIRST) {
  _mobileDataAccepted = true; // (it is a few megabytes, and nobody has chosen a thing yet)
  modePicker.value = 'havoc'; playersPicker.value = 'solo';
  _firstStreet = createFirstStreet({
    state, world, scene, camera, controls, i18n, touchUI, audio, spawnPlace: () => world.spawn,
    key: _powerKey, pad: _powerPad, padName, grab: _grab, flight: _flight, streetPoints, standCar, Tank, restrictShadowCasters,
    beam: _bountyBeamMesh, control: _pctl, setCameraOverride, message: showMessage, spawnCivilians, slowMo,
    bodyHeight: () => state.kaiju?._camH || 22, firstPerson: () => _fpOn,
  });
  if (window.__qa) window.__qa.first = _firstStreet;
  startGame('cindervault').then((ok) => { if (ok) { window.__taste.ready(); _firstStreet.show(); _firstRest().then(() => import('./firstStreetAhead.js')).then((m) => m.fetchAhead()).catch(() => { /* the menu loads as it always does */ }); } else window.__taste.leave(null); });
}
