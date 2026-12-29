// Game settings: one schema (tabs, rows, defaults, ranges) and a store bound to the
// player profile (kaiju_settings_v1). game.js applies them (audio buses, camera,
// look, HUD, flashes); settingsUI.js draws and edits them. Pure: no DOM.

export const SETTINGS_KEY = 'kaiju_settings_v1';

/**
 * Every setting. type: 'slider' (min, max, step; shown as a percentage unless unit says
 * otherwise), 'choice' (values: [value, label]), 'toggle' (true / false). desc: the help
 * line on the screen's detail panel.
 */
export const SETTINGS = Object.freeze([
  // ---- AUDIO
  { id: 'master', tab: 'AUDIO', name: 'MASTER VOLUME', type: 'slider', min: 0, max: 100, step: 5, def: 100, unit: '%', desc: 'Overall loudness of the game.' },
  { id: 'music', tab: 'AUDIO', name: 'MUSIC', type: 'slider', min: 0, max: 100, step: 5, def: 80, unit: '%', desc: 'Score and city music, including the festival stages.' },
  { id: 'sfx', tab: 'AUDIO', name: 'SOUND EFFECTS', type: 'slider', min: 0, max: 100, step: 5, def: 100, unit: '%', desc: 'Roars, powers, explosions, collapsing buildings, the crowd and menu sounds.' },
  { id: 'voice', tab: 'AUDIO', name: 'COMMENTARY VOLUME', type: 'slider', min: 0, max: 100, step: 5, def: 100, unit: '%', desc: 'The announcers in the Title Match broadcast booth.' },
  { id: 'commentary', tab: 'AUDIO', name: 'COMMENTARY', type: 'toggle', def: true, desc: 'Voiced commentary in matches. Captions still show when it is off.' },
  // ---- GAMEPLAY
  { id: 'miniKaiju', tab: 'GAMEPLAY', name: 'MINI KAIJU', type: 'toggle', def: false, desc: 'Havoc as a kaiju one sixth the size that does one sixth of the damage. Its health stays the same. Walk into a building to climb it. Challenges, matches and online play are not affected.' },
  // ---- DISPLAY
  { id: 'fov', tab: 'DISPLAY', name: 'FIELD OF VIEW', type: 'slider', min: 55, max: 95, step: 5, def: 70, unit: '°', desc: 'How wide the chase camera sees. Wider shows more of the city; narrower makes the kaiju look bigger.' },
  { id: 'kaijuCam', tab: 'DISPLAY', name: 'KAIJU CAM', type: 'toggle', def: true, desc: 'Records each Havoc run: its highlights play behind the result screen, and WATCH REPLAY opens the whole run from any camera. Uses memory while you play; turn it off on a slow computer.' },
  { id: 'camView', tab: 'DISPLAY', name: 'CAMERA VIEW', type: 'choice', values: [['third', 'THIRD PERSON'], ['first', 'FIRST PERSON']], def: 'third', desc: 'Havoc from behind the kaiju, or through its eyes. V (L3 on a gamepad) switches during a run; so does the mouse wheel past the nearest distance.' },
  { id: 'camDist', tab: 'DISPLAY', name: 'CAMERA DISTANCE', type: 'choice', values: [['near', 'NEAR'], ['default', 'DEFAULT'], ['far', 'FAR']], def: 'default', desc: 'How close the chase camera follows in Havoc. Nearer makes the kaiju tower over the street; Far looks down on the city from high behind. The mouse wheel changes it during a run.' },
  { id: 'shake', tab: 'DISPLAY', name: 'CAMERA SHAKE', type: 'choice', values: [[0, 'OFF'], [0.5, 'LOW'], [1, 'NORMAL'], [1.5, 'HIGH']], def: 1, desc: 'Camera shake from stomps, powers and blasts.' },
  { id: 'hud', tab: 'DISPLAY', name: 'HUD SIZE', type: 'choice', values: [[0.85, 'SMALL'], [1, 'MEDIUM'], [1.15, 'LARGE']], def: 1, desc: 'Size of the health, rage, score and powers display.' },
  { id: 'quality', tab: 'DISPLAY', name: 'GRAPHICS QUALITY', type: 'choice', values: [['low', 'LOW'], ['med', 'MED'], ['high', 'HIGH']], def: null, special: true, desc: 'Shadows, bloom, particles and texture detail. Changing it reloads the game.' },
  { id: 'testRange', tab: 'DISPLAY', name: 'DESTRUCTION TEST RANGE', type: 'button', special: true, desc: 'Twenty towers far apart and no army: a place to try the destruction. Opening it reloads the game; open it again here to leave.' },
  // ---- CONTROLS
  { id: 'mouseSens', tab: 'CONTROLS', name: 'MOUSE SENSITIVITY', type: 'slider', min: 0.3, max: 2.5, step: 0.1, def: 1, unit: 'x', desc: 'How far the camera turns for a mouse movement.' },
  { id: 'padSens', tab: 'CONTROLS', name: 'GAMEPAD LOOK SPEED', type: 'slider', min: 0.3, max: 2.5, step: 0.1, def: 1, unit: 'x', desc: 'How fast the right stick turns the camera.' },
  { id: 'invertY', tab: 'CONTROLS', name: 'INVERT LOOK UP / DOWN', type: 'toggle', def: false, desc: 'Push up to look down, for mouse, right stick and touch.' },
  { id: 'vibration', tab: 'CONTROLS', name: 'CONTROLLER VIBRATION', type: 'toggle', def: true, desc: 'Rumble on big hits, stomps and collapses.' },
  { id: 'remap', tab: 'CONTROLS', name: 'CUSTOMIZE CONTROLS', type: 'button', special: true, desc: 'Remap keys, mouse and gamepad buttons, or set up the touch layout.' },
  // ---- ACCESSIBILITY
  { id: 'reduceFlash', tab: 'ACCESSIBILITY', name: 'REDUCE FLASHING', type: 'toggle', def: false, desc: 'Dims bloom glare, the ultimate\u2019s burst and the red damage flash.' },
  { id: 'hitStop', tab: 'ACCESSIBILITY', name: 'HIT PAUSE', type: 'toggle', def: true, desc: 'A split-second freeze as a heavy blow lands. Turn it off for unbroken motion.' },
  { id: 'holdAttack', tab: 'ACCESSIBILITY', name: 'SMASH', type: 'choice', values: [['hold', 'HOLD'], ['toggle', 'TAP TO TOGGLE']], def: 'hold', desc: 'Keep attacking without holding the button: tap SMASH once to start, again to stop.' },
  { id: 'language', tab: 'ACCESSIBILITY', name: 'TEXT LANGUAGE', type: 'choice', values: [], def: null, special: true, desc: 'Menus and on-screen text. Audio remains in English.' },
]);
export const SETTING_TABS = Object.freeze(['GAMEPLAY', 'AUDIO', 'DISPLAY', 'CONTROLS', 'ACCESSIBILITY']);
const BY_ID = new Map(SETTINGS.map((s) => [s.id, s]));
export const settingDef = (id) => BY_ID.get(id);
const stored = (s) => !s.special && s.type !== 'button';

/** Is v a legal value for setting s. */
export function validSetting(s, v) {
  if (!s) return false;
  if (s.type === 'toggle') return typeof v === 'boolean';
  if (s.type === 'slider') return typeof v === 'number' && Number.isFinite(v) && v >= s.min - 1e-9 && v <= s.max + 1e-9;
  if (s.type === 'choice') return s.values.some(([x]) => x === v);
  return false;
}
const snap = (s, v) => {
  const n = Math.round((v - s.min) / s.step);
  return Math.min(s.max, Math.max(s.min, +(s.min + n * s.step).toFixed(4)));
};

export function settingDefaults() {
  const o = {};
  for (const s of SETTINGS) if (stored(s)) o[s.id] = s.def;
  return o;
}

/** The store. legacy: { commentary } read from before settings existed (kh_vo). */
export function createSettings(storage, legacy = {}) {
  let v = settingDefaults();
  const listeners = new Set();
  function load() {
    v = settingDefaults();
    if (typeof legacy.commentary === 'boolean') v.commentary = legacy.commentary;
    let saved = null;
    try { saved = JSON.parse(storage?.getItem(SETTINGS_KEY) || 'null'); } catch { saved = null; }
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const s of SETTINGS) if (stored(s) && validSetting(s, saved[s.id])) v[s.id] = s.type === 'slider' ? snap(s, saved[s.id]) : saved[s.id];
    }
  }
  function save() { try { storage?.setItem(SETTINGS_KEY, JSON.stringify(v)); } catch { /* session only */ } }
  function emit(id) { for (const fn of listeners) fn(id, v[id]); }
  load();
  return {
    get: (id) => v[id],
    all: () => ({ ...v }),
    /** Set a value (sliders snap to their step). Returns false for an unknown id or illegal value. */
    set(id, value) {
      const s = BY_ID.get(id);
      if (!s || !stored(s)) return false;
      if (s.type === 'slider' && typeof value === 'number') value = snap(s, value);
      if (!validSetting(s, value)) return false;
      if (v[id] === value) return true;
      v[id] = value; save(); emit(id); return true;
    },
    /** Step a setting: sliders by their step, choices through their values, toggles flip. */
    step(id, dir) {
      const s = BY_ID.get(id);
      if (!s || !stored(s)) return false;
      if (s.type === 'slider') return this.set(id, Math.min(s.max, Math.max(s.min, v[id] + dir * s.step)));
      if (s.type === 'toggle') return this.set(id, !v[id]);
      const i = s.values.findIndex(([x]) => x === v[id]);
      return this.set(id, s.values[Math.max(0, Math.min(s.values.length - 1, i + dir))][0]);
    },
    /** Put one tab (or everything) back to its defaults. */
    reset(tab) {
      const d = settingDefaults();
      for (const s of SETTINGS) if (stored(s) && (!tab || s.tab === tab) && v[s.id] !== d[s.id]) { v[s.id] = d[s.id]; emit(s.id); }
      save();
    },
    isDefault(tab) { const d = settingDefaults(); return SETTINGS.every((s) => !stored(s) || (tab && s.tab !== tab) || v[s.id] === d[s.id]); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

/** A value as the screen shows it ('80%', '70°', '1.2x', 'ON'). */
export function formatSetting(s, value) {
  if (s.type === 'toggle') return value ? 'ON' : 'OFF';
  if (s.type === 'choice') return s.values.find(([x]) => x === value)?.[1] ?? String(value ?? '');
  if (s.unit === 'x') return `${value.toFixed(1)}x`;
  return `${Math.round(value)}${s.unit || ''}`;
}
