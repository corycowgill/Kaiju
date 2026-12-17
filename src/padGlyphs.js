// Which controller is in the player's hands, and what its buttons are called, so every prompt
// (menu legends, the powers bar, the title match's HUD) names the button that is actually there.
// Standard mapping indices: 0 bottom, 1 right, 2 left, 3 top face button; 4 / 5 bumpers;
// 6 / 7 triggers; 8 back / select; 9 start / menu.
export const PAD_NAMES = Object.freeze({
  xbox: Object.freeze(['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS', 'D↑', 'D↓', 'D←', 'D→']),
  ps: Object.freeze(['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→']),
  switch: Object.freeze(['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', 'D↑', 'D↓', 'D←', 'D→']),
});
/** The button names a menu legend or HUD uses (Xbox letters) to their standard-mapping index. */
export const PAD_INDEX = Object.freeze({ A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, DU: 12, DD: 13, DL: 14, DR: 15 });
/** The legend name (PAD_INDEX key) of a standard-mapping index, for data-pad-btn. */
export const PAD_KEY = Object.freeze(Object.fromEntries(Object.entries(PAD_INDEX).map(([k, v]) => [v, k])));

/** 'xbox' | 'ps' | 'switch' from a Gamepad id (vendor ids 054c Sony, 057e Nintendo). Anything else reads as Xbox. */
export function padFamily(id = '') {
  const s = String(id).toLowerCase();
  if (/045e|xbox|xinput/.test(s)) return 'xbox'; // "Xbox Wireless Controller" must not read as a PlayStation pad
  if (/054c|playstation|dualsense|dualshock|wireless controller/.test(s)) return 'ps';
  if (/057e|nintendo|pro controller|joy-con/.test(s)) return 'switch';
  return 'xbox';
}

let family = 'xbox';
const listeners = new Set();
/** The family in use now. */
export const padFamilyNow = () => family;
/** Set from the pad that was just used; tells the page (body[data-pad]) and anyone listening. */
export function setPadFamily(f) {
  if (!PAD_NAMES[f] || f === family) return;
  family = f;
  if (typeof document !== 'undefined' && document.body) document.body.dataset.pad = f;
  for (const fn of listeners) fn(f);
}
export function onPadFamily(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** What the button is called on this pad: padName('A') or padName(0). */
export function padName(btn) {
  const i = typeof btn === 'number' ? btn : /^\d+$/.test(btn) ? +btn : PAD_INDEX[btn];
  return i === undefined ? String(btn) : PAD_NAMES[family][i] || String(btn);
}
