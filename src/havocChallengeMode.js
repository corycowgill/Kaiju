import * as THREE from 'three';
import { createChallengeAttempt, selectChallengeTargets } from './havocChallenges.js';
import { lightShaftMaterial } from './lightShaft.js';

export const missionClock = (seconds) => { const s = Math.ceil(Math.max(0, seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A run owns its beacons and HUD. No timers or actor references escape dispose. */
const METRES = 5; // metres to a unit of the map (the distance shown read 119m for a tower 600 m away)
export function createHavocChallengeMode({ mission, scene, world, state, camera, onStart, onWave, onFinish }) {
  const selection = selectChallengeTargets(mission, world.buildings, state.kaiju.root.position);
  for (const b of selection.targets) b.hp = Math.min(b.hp, 160 + mission.rank * 25, b.maxHp * (0.55 + 0.03 * mission.rank));
  const marked = [...selection.targets.map((b) => ({ b, protected: false })), ...selection.protected.map((b) => ({ b, protected: true }))];
  const group = new THREE.Group(); group.name = 'challenge-beacons'; group.userData.kcDerived = true; // (markers for the player: Kaiju Cam leaves them out)
  // A shaft of light over each, as a run's bounty has it, and a thin ring round its foot. (It was a pale drum as wide as the block, with hard sides.)
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  const ringGeometry = new THREE.RingGeometry(.965, 1, 48); ringGeometry.rotateX(-Math.PI / 2);
  const material = lightShaftMaterial(0xffffff), ringsMaterial = lightShaftMaterial(0xffffff, null);
  const beams = new THREE.InstancedMesh(geometry, material, marked.length || 1);
  const rings = new THREE.InstancedMesh(ringGeometry, ringsMaterial, marked.length || 1);
  beams.count = rings.count = marked.length; beams.frustumCulled = rings.frustumCulled = false;
  group.add(beams, rings); scene.add(group);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), quaternion = new THREE.Quaternion();
  const color = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), FLAT = new THREE.Quaternion();
  let clock = 0;
  /** The shafts turn to face the player; the rings lie still. */
  function syncBeacons() {
    for (let i = 0; i < marked.length; i++) {
      const { b, protected: ally } = marked[i];
      const radius = Math.max(b.w, b.d) * .6 + 4, ground = b.group?.position?.y || 0;
      // (from its roof up: the bright foot of the light stood inside the walls)
      position.set(b.x, ground + Math.max(0, b.h - 3), b.z); scale.set(b.destroyed ? 0 : 9, b.destroyed ? 0 : 230, 1);
      quaternion.setFromAxisAngle(UP, camera ? Math.atan2(camera.position.x - b.x, camera.position.z - b.z) : 0);
      matrix.compose(position, quaternion, scale); beams.setMatrixAt(i, matrix);
      position.y = ground + .4; scale.set(b.destroyed ? 0 : radius, 1, b.destroyed ? 0 : radius);
      matrix.compose(position, FLAT, scale); rings.setMatrixAt(i, matrix);
      color.set(ally ? '#1cff86' : '#ffab1f'); beams.setColorAt(i, color); rings.setColorAt(i, color);
    }
    beams.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
  }
  syncBeacons();
  const hud = document.createElement('section'); hud.id = 'hc-hud'; hud.setAttribute('aria-label', 'City challenge objective');
  hud.innerHTML = `<div class="hc-hud-top"><span>${mission.name.toUpperCase()}</span><b class="hc-clock"></b></div><p class="hc-objective"></p><div class="hc-hud-track"><i></i></div><p class="hc-detail"></p><span class="hc-medal-pace"></span>`;
  // (where a run's objective stands, in the HUD's own column: as a panel of its own it lay over the feed at the left)
  const column = document.querySelector('#hud .hud-center'), toasts = document.getElementById('hud-toasts');
  if (column && toasts?.parentElement === column) column.insertBefore(hud, toasts); else document.body.appendChild(hud);
  document.body.classList.add('hc-run');
  let refreshTime = 0, disposed = false;
  const attempt = createChallengeAttempt({ mission, ...selection, onStart, onWave,
    onFinish(result, notify) { hud.hidden = true; group.visible = false; onFinish(result, notify); } });
  function refresh() {
    const left = Math.max(0, mission.limit - attempt.elapsed), remaining = attempt.remaining;
    hud.querySelector('.hc-clock').textContent = missionClock(left);
    hud.classList.toggle('hc-urgent', left < 30);
    hud.querySelector('.hc-objective').textContent = mission.kind === 'siege'
      ? `ASSAULT ${attempt.assault + 1} / 3 · ${world.enemies.filter((e) => !e.dead).length} UNITS LEFT`
      : `${mission.goal - remaining} / ${mission.goal} ${mission.kind === 'precision' ? 'LANDMARK' : 'MARKED TARGETS'} DESTROYED`;
    hud.querySelector('.hc-hud-track i').style.transform = `scaleX(${mission.kind === 'siege' ? attempt.assault / 3 : (mission.goal - remaining) / mission.goal})`;
    const nearest = selection.targets.filter((b) => !b.destroyed).reduce((best, b) => Math.min(best, Math.hypot(b.x - state.kaiju.root.position.x, b.z - state.kaiju.root.position.z)), Infinity);
    hud.querySelector('.hc-detail').textContent = mission.kind === 'precision' ? `KEEP ALL ${selection.protected.length} GREEN BUILDINGS STANDING · ${Math.round(nearest * METRES)}m TO TARGET`
      : mission.allowed ? `ALLOWED: ${mission.allowed.join(' + ').toUpperCase()}${Number.isFinite(nearest) ? ` · TARGET ${Math.round(nearest * METRES)}m` : ''}`
      : mission.kind === 'siege' ? 'DEFEAT THE BOSS IN THE FINAL ASSAULT' : `${Number.isFinite(nearest) ? `NEAREST TARGET ${Math.round(nearest * METRES)}m · ` : ''}FOLLOW GOLD BEACONS / MINIMAP DIAMONDS`;
    hud.querySelector('.hc-medal-pace').textContent = attempt.elapsed <= mission.gold ? `GOLD PACE · FINISH BY ${missionClock(mission.gold)}` : attempt.elapsed <= mission.silver ? `SILVER PACE · FINISH BY ${missionClock(mission.silver)}` : 'BRONZE PACE · FINISH BEFORE TIME EXPIRES';
  }
  return {
    mission, selection, attempt,
    start() { attempt.start(); refresh(); },
    building(b, by) { attempt.building(b, by); },
    kill(kind, by) { attempt.kill(kind, by); },
    allows: (power) => attempt.allows(power),
    pause(on) { hud.hidden = on || !!attempt.result; },
    finishFromGameOver() { return attempt.finish(false, 'DEFEATED', state.score, false); },
    update(dt) {
      if (disposed || attempt.result) return;
      if (marked.length) { clock += dt; material.opacity = .85 + .15 * Math.sin(clock * 4); ringsMaterial.opacity = .5 + .15 * Math.sin(clock * 3); syncBeacons(); }
      attempt.step(dt, { hp: state.hp, score: state.score, armyRemaining: world.enemies.filter((e) => !e.dead).length });
      refreshTime += dt;
      if (refreshTime >= .1 && !attempt.result) { refreshTime = 0; refresh(); }
    },
    minimap(ctx, w2m, width, height) {
      if (attempt.result) return;
      for (const { b, protected: ally } of marked) {
        if (b.destroyed) continue;
        const [mx, my] = w2m(b.x, b.z), x = Math.max(9, Math.min(width - 9, mx)), y = Math.max(9, Math.min(height - 9, my));
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y); ctx.closePath();
        ctx.fillStyle = ally ? '#62ffc0' : '#ffcb60'; ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
      }
    },
    dispose() {
      if (disposed) return; disposed = true; document.body.classList.remove('hc-run'); hud.remove(); group.removeFromParent();
      geometry.dispose(); ringGeometry.dispose(); material.dispose(); ringsMaterial.dispose(); beams.dispose(); rings.dispose();
    },
  };
}
