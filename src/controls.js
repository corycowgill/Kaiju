// The player's control bindings: which key / mouse button and which gamepad button
// does each kaiju action. Two slots per device (primary, alternate). The table is
// saved per player profile (kaiju_controls_v1) and read by the run every frame
// (game.js actDown / readGamepad), by the powers bar, the loading screen's
// device card and the CONTROLS screen (controlsUI.js), which remaps it.
//
// Keyboard codes are KeyboardEvent.code ('KeyW', 'Digit1', 'Space'...) plus
// 'Mouse0' / 'Mouse1' / 'Mouse2'. Pad slots are standard-mapping button indices
// (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 10 L3, 11 R3, 12-15 d-pad).
// Fixed (not remappable): mouse / right stick look, left stick move, Esc and
// Start pause: shown on the screens as locked rows so the map is complete.

export const CONTROLS_KEY = 'kaiju_controls_v1';

/** Action order is the screen order. group: MOVEMENT / COMBAT / POWERS / DUEL. */
export const ACTIONS = Object.freeze([
  { id: 'fwd', name: 'MOVE FORWARD', short: 'FWD', group: 'MOVEMENT', kb: ['KeyW', null], pad: null },
  { id: 'back', name: 'MOVE BACK', short: 'BACK', group: 'MOVEMENT', kb: ['KeyS', null], pad: null },
  { id: 'left', name: 'MOVE LEFT', short: 'LEFT', group: 'MOVEMENT', kb: ['KeyA', null], pad: null },
  { id: 'right', name: 'MOVE RIGHT', short: 'RIGHT', group: 'MOVEMENT', kb: ['KeyD', null], pad: null },
  { id: 'view', name: 'CAMERA VIEW', short: 'VIEW', group: 'MOVEMENT', kb: ['KeyV', null], pad: [10, null], late: true },
  { id: 'sprint', name: 'SPRINT', short: 'SPRINT', group: 'MOVEMENT', kb: ['ShiftLeft', 'ShiftRight'], pad: [4, 6] },
  { id: 'melee', name: 'SMASH', short: 'SMASH', group: 'COMBAT', kb: ['Mouse0', null], pad: [0, null] },
  { id: 'stomp', name: 'STOMP', short: 'STOMP', group: 'COMBAT', kb: ['Space', null], pad: [5, null] },
  // (Havoc: pick up a tank, a car or rubble and throw it, grabThrow.js; a duel: grapple the rival)
  { id: 'grab', name: 'GRAB / THROW', short: 'GRAB', group: 'COMBAT', kb: ['KeyE', null], pad: [12, 11] },
  { id: 'beam', name: 'POWER 1 · BEAM', short: 'BEAM', group: 'POWERS', kb: ['Digit1', null], pad: [2, null] },
  { id: 'roar', name: 'POWER 2 · ROAR', short: 'ROAR', group: 'POWERS', kb: ['Digit2', null], pad: [1, null] },
  { id: 'charge', name: 'POWER 3 · CHARGE', short: 'CHARGE', group: 'POWERS', kb: ['Digit3', null], pad: [3, null] },
  { id: 'ult', name: 'ULTIMATE', short: 'ULT', group: 'POWERS', kb: ['KeyQ', null], pad: [7, null] },
  { id: 'kick', name: 'KICK', short: 'KICK', group: 'DUEL', kb: ['KeyF', null], pad: [13, null] },
]);
const BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));

/** Locked rows: what the player cannot remap, shown for a complete map. */
export const FIXED = Object.freeze({
  kb: Object.freeze([
    { id: 'look', name: 'LOOK', short: 'LOOK', code: 'MouseMove' },
    { id: 'pause', name: 'PAUSE', short: 'PAUSE', code: 'Escape' },
  ]),
  pad: Object.freeze([
    { id: 'move', name: 'MOVE', short: 'MOVE', btn: 'LS' },
    { id: 'look', name: 'LOOK', short: 'LOOK', btn: 'RS' },
    { id: 'pause', name: 'PAUSE', short: 'PAUSE', btn: 9 },
  ]),
});
/**
 * Touch layout settings (phones and tablets have no keys to remap: the layout is what moves).
 * hand: which side the action buttons sit on; size: button scale; stick: floating (jumps under
 * the thumb) or fixed; run: RUN toggles or works while held; look: drag-to-look sensitivity.
 */
export const TOUCH_OPTIONS = Object.freeze([
  { id: 'hand', name: 'LAYOUT', values: [['right', 'RIGHT-HANDED'], ['left', 'LEFT-HANDED']] },
  { id: 'size', name: 'BUTTON SIZE', values: [['s', 'SMALL'], ['m', 'MEDIUM'], ['l', 'LARGE']] },
  { id: 'stick', name: 'JOYSTICK', values: [['float', 'FLOATING'], ['fixed', 'FIXED']] },
  { id: 'run', name: 'RUN BUTTON', values: [['toggle', 'TOGGLE'], ['hold', 'HOLD']] },
  { id: 'look', name: 'LOOK SENSITIVITY', values: [[0.6, 'LOW'], [1, 'NORMAL'], [1.5, 'HIGH'], [2, 'MAX']] },
]);
export const TOUCH_DEFAULTS = Object.freeze({ hand: 'right', size: 'm', stick: 'float', run: 'toggle', look: 1 });
/** Button scale per size setting. */
export const TOUCH_SCALE = Object.freeze({ s: 0.84, m: 1, l: 1.18 });
const touchValid = (id, v) => !!TOUCH_OPTIONS.find((o) => o.id === id)?.values.some(([x]) => x === v);

/** Keys that cannot be bound (they open menus / leave the page). */
const KB_BLOCKED = new Set(['Escape', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F5', 'F11', 'F12']);
/** Pad buttons that cannot be bound: Start / Back pause, Home belongs to the system. */
const PAD_BLOCKED = new Set([8, 9, 16]);

export const kbBindable = (code) => typeof code === 'string' && /^(Key[A-Z]|Digit\d|Numpad\w+|F\d{1,2}|Arrow\w+|Shift\w+|Control\w+|Alt\w+|Space|Tab|CapsLock|Enter|Backspace|Backquote|Minus|Equal|Bracket\w+|Backslash|Semicolon|Quote|Comma|Period|Slash|Insert|Delete|Home|End|PageUp|PageDown|IntlBackslash|Mouse[0-4])$/.test(code) && !KB_BLOCKED.has(code);
export const padBindable = (i) => Number.isInteger(i) && i >= 0 && i < 16 && !PAD_BLOCKED.has(i);

function defaults() {
  const kb = {}, pad = {};
  for (const a of ACTIONS) { kb[a.id] = [...a.kb]; pad[a.id] = a.pad ? [...a.pad] : null; }
  return { kb, pad, touch: { ...TOUCH_DEFAULTS } };
}

/**
 * A binding table over a storage (getItem / setItem). Pure: no DOM. Listeners hear
 * every change (rebind, reset, load).
 */
export function createControls(storage) {
  let map = defaults();
  const listeners = new Set();
  function load() {
    map = defaults();
    let saved = null;
    try { saved = JSON.parse(storage?.getItem(CONTROLS_KEY) || 'null'); } catch { saved = null; }
    if (saved && typeof saved === 'object') {
      for (const a of ACTIONS) {
        const k = saved.kb?.[a.id];
        if (Array.isArray(k)) map.kb[a.id] = [0, 1].map((s) => (k[s] === null || kbBindable(k[s])) ? k[s] ?? null : map.kb[a.id][s]);
        const p = saved.pad?.[a.id];
        if (a.pad && Array.isArray(p)) map.pad[a.id] = [0, 1].map((s) => (p[s] === null || padBindable(p[s])) ? p[s] ?? null : map.pad[a.id][s]);
      }
      if (saved.touch && typeof saved.touch === 'object') for (const o of TOUCH_OPTIONS) if (touchValid(o.id, saved.touch[o.id])) map.touch[o.id] = saved.touch[o.id];
      // (a hand-edited save could bind one code twice: first action wins. An action added
      // after players had saves (late) comes last: its default V must not take a V they gave to SPRINT)
      for (const dev of ['kb', 'pad']) {
        const seen = new Set();
        for (const a of [...ACTIONS.filter((a) => !a.late), ...ACTIONS.filter((a) => a.late)]) for (let s = 0; s < 2; s++) {
          const c = map[dev][a.id]?.[s];
          if (c === null || c === undefined) continue;
          if (seen.has(c)) map[dev][a.id][s] = null; else seen.add(c);
        }
      }
    }
    emit();
  }
  function save() { try { storage?.setItem(CONTROLS_KEY, JSON.stringify(map)); } catch { /* session-only */ } }
  function emit() { for (const fn of listeners) fn(); }
  /** The action (and slot) a code is bound to on a device, or null. */
  function owner(dev, code) {
    for (const a of ACTIONS) { const s = map[dev][a.id]; if (s) for (let i = 0; i < 2; i++) if (s[i] === code) return { id: a.id, slot: i }; }
    return null;
  }
  /**
   * Bind code to action's slot on dev ('kb' | 'pad'); null clears the slot. A code another
   * action holds is swapped: that action takes this slot's old code (AAA conflict rule).
   * Returns { ok, swapped: { id, slot, code } | null }.
   */
  function bind(dev, id, slot, code) {
    const a = BY_ID.get(id);
    if (!a || (dev === 'pad' && !a.pad) || (slot !== 0 && slot !== 1)) return { ok: false };
    if (code !== null && !(dev === 'kb' ? kbBindable(code) : padBindable(code))) return { ok: false };
    const cur = map[dev][id];
    const old = cur[slot];
    if (old === code) return { ok: true, swapped: null };
    let swapped = null;
    if (code !== null) {
      const o = owner(dev, code);
      if (o) {
        if (o.id === id) cur[o.slot] = old; // (moving between my own two slots)
        else { map[dev][o.id][o.slot] = old; swapped = { id: o.id, slot: o.slot, code: old }; }
      }
    }
    cur[slot] = code;
    save(); emit();
    return { ok: true, swapped };
  }
  function reset(dev) {
    const d = defaults();
    if (!dev || dev === 'kb') map.kb = d.kb;
    if (!dev || dev === 'pad') map.pad = d.pad;
    if (!dev || dev === 'touch') map.touch = d.touch;
    save(); emit();
  }
  load();
  return {
    load, bind, reset, owner,
    /** [primary, alternate] codes of an action on a device (null for an unbound slot). */
    kb: (id) => map.kb[id] || [null, null],
    pad: (id) => map.pad[id] || null,
    /** Is the action held, given a per-code test (game.js passes its key / mouse state). */
    kbDown(id, isDown) { const s = map.kb[id]; return !!s && ((s[0] !== null && isDown(s[0])) || (s[1] !== null && isDown(s[1]))); },
    /** First bound pad button of an action (for prompts), or -1. */
    padFirst(id) { const s = map.pad[id]; return s ? (s[0] ?? s[1] ?? -1) : -1; },
    isDefault(dev) { const d = defaults(); return JSON.stringify(d[dev]) === JSON.stringify(map[dev]); },
    /** The touch layout settings (a copy). */
    touch: () => ({ ...map.touch }),
    /** Set one touch setting; dir (+1 / -1) steps through its values instead of naming one. */
    setTouch(id, value, dir = 0) {
      const o = TOUCH_OPTIONS.find((x) => x.id === id); if (!o) return false;
      if (dir) { const i = o.values.findIndex(([x]) => x === map.touch[id]); value = o.values[(i + dir + o.values.length) % o.values.length][0]; }
      if (!touchValid(id, value)) return false;
      if (map.touch[id] === value) return true;
      map.touch[id] = value; save(); emit(); return true;
    },
    snapshot: () => JSON.parse(JSON.stringify(map)),
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

const KEY_NAMES = {
  Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT',
  Tab: 'TAB', CapsLock: 'CAPS', Enter: 'ENTER', Backspace: 'BKSP', Escape: 'ESC', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[',
  BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓',
  ArrowLeft: '←', ArrowRight: '→', Insert: 'INS', Delete: 'DEL', Home: 'HOME', End: 'END', PageUp: 'PGUP', PageDown: 'PGDN', IntlBackslash: '\\',
  Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'MB4', Mouse4: 'MB5', MouseMove: 'MOUSE',
};
/** A keycap label for a KeyboardEvent.code ('KeyW' -> 'W', 'Digit1' -> '1', 'Mouse0' -> 'LMB'). */
export function keyLabel(code) {
  if (code === null || code === undefined) return '';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  let m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
  m = /^Digit(\d)$/.exec(code); if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code); if (m) return 'NUM ' + m[1].replace('Add', '+').replace('Subtract', '-').replace('Multiply', '*').replace('Divide', '/').replace('Decimal', '.').toUpperCase();
  return String(code).toUpperCase();
}
export const actionById = (id) => BY_ID.get(id);
