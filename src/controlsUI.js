// Controls on screen: a drawn picture of the device in the player's hands
// (keyboard + mouse, an Xbox / PlayStation / Switch pad, a touch screen) with
// every bound key or button marked with its action, used three ways:
//  - the loading screen's device card (renderDeviceCard),
//  - the setup menu's CONTROLS panel (thumbnail + legend, renderMenuPanel),
//  - the CONTROLS screen (createControlsUI): remap any action, two slots per
//    device, conflicts swap, reset to defaults; mouse, keys or a pad drive it.
// Bindings live in controls.js; this module only draws and edits them.
import { ACTIONS, FIXED, keyLabel, actionById, kbBindable, padBindable, TOUCH_OPTIONS, TOUCH_DEFAULTS, TOUCH_SCALE } from './controls.js';
import { PAD_NAMES, padFamilyNow } from './padGlyphs.js';
import { i18n } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (s) => esc(i18n.t(s));
// The word drawn on a key (they stayed English in every language). The four moves have rows of their own, 'KEY BACK':
// BACK alone is the menus' "go back" and LEFT the history's "left the match".
const MOVES = { fwd: 'KEY FWD', back: 'KEY BACK', left: 'KEY LEFT', right: 'KEY RIGHT' };
const tagText = (a) => (i18n.getLanguage() !== 'en' && MOVES[a.id] ? i18n.t(MOVES[a.id]) : i18n.t(a.short));
/** a tag's text element: 8.5 px, smaller when the word is wider than the key */
const tagSVG = (a, x, y, w) => {
  const t = tagText(a), wide = [...t].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 9 : 4.1), 0);
  return `<text class="tag" x="${x}" y="${y}"${wide > w - 2 ? ` style="font-size:${(8.5 * (w - 2) / wide).toFixed(1)}px"` : ''}>${esc(t)}</text>`;
};

// ---------------------------------------------------------------- colours
const ACT_COLOR = {
  fwd: '#4fd1c5', back: '#4fd1c5', left: '#4fd1c5', right: '#4fd1c5', sprint: '#7ad3ff',
  melee: '#ff7a45', stomp: '#ff9f43', beam: '#5ab8ff', roar: '#ff5d5d', charge: '#c77dff', ult: '#ffd84a',
  grab: '#9be36b', kick: '#9be36b', look: '#d8c8b8', pause: '#d8c8b8', move: '#4fd1c5',
};
export const actionColor = (id) => ACT_COLOR[id] || '#d8c8b8';
const calloutName = (a) => a.name.replace(/^POWER \d · /, '');

/** Which device the player is using: 'pad' | 'touch' | 'kb'. */
export function detectDevice() {
  const body = typeof document !== 'undefined' ? document.body : null;
  if (body?.dataset.input === 'pad') return 'pad'; // (a pad on a tablet: the pad is what is in hand)
  if (body?.classList.contains('touch')) return 'touch';
  if (body?.dataset.input === 'key') return 'kb';
  try { if ([...(navigator.getGamepads?.() || [])].some((p) => p?.connected)) return 'pad'; } catch { /* no gamepad API */ }
  return 'kb';
}
export function padLabelOf(family = padFamilyNow()) {
  return family === 'ps' ? 'PLAYSTATION CONTROLLER' : family === 'switch' ? 'SWITCH PRO CONTROLLER' : 'XBOX CONTROLLER';
}
export const padGlyph = (i, family = padFamilyNow()) => (PAD_NAMES[family] || PAD_NAMES.xbox)[i] ?? `B${i}`;

/** code -> action id, per device, from the binding table. */
function owners(controls, dev) {
  const m = new Map();
  for (const a of ACTIONS) {
    const s = dev === 'kb' ? controls.kb(a.id) : controls.pad(a.id);
    if (s) for (const c of s) if (c !== null && c !== undefined && !m.has(c)) m.set(c, a.id);
  }
  return m;
}

// ---------------------------------------------------------------- keyboard + mouse
const U = 40, KP = 3; // key unit, gap
const KB_ROWS = (() => {
  const keys = [];
  const row = (y, list) => { let x = 0; for (const k of list) { const [code, w = 1, gap = 0] = Array.isArray(k) ? k : [k]; x += gap; keys.push({ code, x, y, w }); x += w; } };
  row(0, ['Escape', ['F1', 1, 1], 'F2', 'F3', 'F4', ['F5', 1, 0.5], 'F6', 'F7', 'F8', ['F9', 1, 0.5], 'F10', 'F11', 'F12']);
  row(1.25, ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', ['Backspace', 2]]);
  row(2.25, [['Tab', 1.5], 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', ['Backslash', 1.5]]);
  row(3.25, [['CapsLock', 1.75], 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', ['Enter', 2.25]]);
  row(4.25, [['ShiftLeft', 2.25], 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', ['ShiftRight', 2.75]]);
  row(5.25, [['ControlLeft', 1.25], ['MetaLeft', 1.25], ['AltLeft', 1.25], ['Space', 6.25], ['AltRight', 1.25], ['MetaRight', 1.25], ['ContextMenu', 1.25], ['ControlRight', 1.25]]);
  for (const [code, x, y] of [['Insert', 15.25, 1.25], ['Home', 16.25, 1.25], ['PageUp', 17.25, 1.25], ['Delete', 15.25, 2.25], ['End', 16.25, 2.25], ['PageDown', 17.25, 2.25],
    ['ArrowUp', 16.25, 4.25], ['ArrowLeft', 15.25, 5.25], ['ArrowDown', 16.25, 5.25], ['ArrowRight', 17.25, 5.25]]) keys.push({ code, x, y, w: 1 });
  return keys;
})();
const KB_CAPS = { MetaLeft: '⊞', MetaRight: '⊞', ContextMenu: '☰', ControlLeft: 'CTRL', ControlRight: 'CTRL', AltLeft: 'ALT', AltRight: 'ALT', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', Backspace: '⌫', Enter: 'ENTER' };

/** Keyboard + mouse picture. opts.tags: print the action under each bound key. */
export function keyboardSVG(controls, { tags = true, cls = '' } = {}) {
  const own = owners(controls, 'kb');
  const fixed = new Map(FIXED.kb.map((f) => [f.code, f]));
  const wide = KB_ROWS.some((k) => k.x >= 15 && own.has(k.code));
  const kbW = (wide ? 18.25 : 15) * U;
  const mouseX = kbW + 34, W = mouseX + 118, H = 6.25 * U + 34;
  let s = `<svg data-l10n-skip class="cx-dev cx-kb ${cls}" viewBox="-6 -6 ${W + 12} ${H + 12}" role="img" aria-label="${tr('Keyboard & mouse')}" xmlns="http://www.w3.org/2000/svg">`;
  s += `<rect class="kb-case" x="-6" y="-6" width="${kbW + 12}" height="${6.25 * U + 12}" rx="10"/>`;
  for (const k of KB_ROWS) {
    if (!wide && k.x >= 15) continue;
    const id = own.get(k.code), f = fixed.get(k.code);
    const x = k.x * U + KP / 2, y = k.y * U + KP / 2, w = k.w * U - KP, h = U - KP;
    const on = id || f?.id;
    const col = on ? actionColor(on) : null;
    const cap = KB_CAPS[k.code] || keyLabel(k.code);
    s += `<g class="k${on ? ' on' : ''}${f && !id ? ' fixed' : ''}" data-code="${k.code}"${on ? ` data-act="${on}" style="--c:${col}"` : ''}>`;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
    if (on && tags) {
      const a = id ? actionById(id) : f;
      s += `<text class="cap" x="${x + w / 2}" y="${y + h * 0.47}">${esc(cap)}</text>${tagSVG(a, x + w / 2, y + h * 0.84, w)}`;
    } else s += `<text class="cap${cap.length > 2 ? ' sm' : ''}" x="${x + w / 2}" y="${y + h * 0.62}">${esc(cap)}</text>`;
    s += '</g>';
  }
  // mouse: body, two buttons, wheel, side buttons
  const mx = mouseX, my = 18, mw = 112, mh = 196;
  const btn = (code, d, tx, ty) => {
    const id = own.get(code), col = id ? actionColor(id) : null;
    return `<g class="mb${id ? ' on' : ''}" data-code="${code}"${id ? ` data-act="${id}" style="--c:${col}"` : ''}><path d="${d}"/>${id && tags ? `${tagSVG(actionById(id), tx, ty, mw / 2 - 6)}` : ''}<text class="cap sm" x="${tx}" y="${ty - (id && tags ? 13 : 0)}">${esc(keyLabel(code))}</text></g>`;
  };
  s += `<g class="mouse"><path class="m-body" d="M${mx} ${my + 70} C${mx} ${my + 20} ${mx + 18} ${my} ${mx + mw / 2} ${my} C${mx + mw - 18} ${my} ${mx + mw} ${my + 20} ${mx + mw} ${my + 70} L${mx + mw} ${my + 130} C${mx + mw} ${my + 175} ${mx + mw - 26} ${my + mh} ${mx + mw / 2} ${my + mh} C${mx + 26} ${my + mh} ${mx} ${my + 175} ${mx} ${my + 130} Z"/>`;
  s += btn('Mouse0', `M${mx + 3} ${my + 70} C${mx + 3} ${my + 24} ${mx + 20} ${my + 4} ${mx + mw / 2 - 3} ${my + 3} L${mx + mw / 2 - 3} ${my + 78} L${mx + 3} ${my + 78} Z`, mx + mw / 4, my + 58);
  s += btn('Mouse2', `M${mx + mw - 3} ${my + 70} C${mx + mw - 3} ${my + 24} ${mx + mw - 20} ${my + 4} ${mx + mw / 2 + 3} ${my + 3} L${mx + mw / 2 + 3} ${my + 78} L${mx + mw - 3} ${my + 78} Z`, mx + mw * 3 / 4, my + 58);
  s += btn('Mouse1', `M${mx + mw / 2 - 7} ${my + 18} h14 v34 h-14 Z`, mx + mw / 2, my + 92);
  if (own.has('Mouse3')) s += btn('Mouse3', `M${mx - 2} ${my + 100} h6 v22 h-6 Z`, mx - 16, my + 116);
  if (own.has('Mouse4')) s += btn('Mouse4', `M${mx - 2} ${my + 126} h6 v22 h-6 Z`, mx - 16, my + 142);
  s += `<g class="mlook" data-act="look" style="--c:${actionColor('look')}"><text class="cap sm" x="${mx + mw / 2}" y="${my + 140}">${tr('LOOK')}</text><path d="M${mx + mw / 2 - 26} ${my + 154} h52 M${mx + mw / 2} ${my + 128} v0" /><path class="arr" d="M${mx + mw / 2 - 30} ${my + 154} l7 -5 v10 Z M${mx + mw / 2 + 30} ${my + 154} l-7 -5 v10 Z"/></g>`;
  s += '</g></svg>';
  return s;
}

// ---------------------------------------------------------------- gamepad
const PAD_LAYOUT = {
  xbox: { ls: [80, 80], dpad: [112, 132], rs: [190, 132], face: [222, 80], view: [128, 74], menu: [172, 74], home: [150, 46] },
  ps: { dpad: [80, 80], ls: [112, 134], rs: [190, 134], face: [222, 80], view: [104, 46], menu: [196, 46], home: [150, 120], touchpad: true },
  switch: { ls: [80, 80], dpad: [112, 132], rs: [190, 132], face: [222, 80], view: [126, 60], menu: [174, 60], home: [166, 90], capture: [134, 90] },
};
const FACE_STYLE = {
  xbox: { fill: '#1b1d22', ink: ['#6cc04a', '#e2483d', '#3c8ce7', '#f5c518'] },
  ps: { fill: '#1b1d22', ink: ['#86a8ff', '#ff6b6b', '#ef8ad8', '#4fd1a5'] },
  switch: { fill: '#2a2c32', ink: ['#f2efe9', '#f2efe9', '#f2efe9', '#f2efe9'] },
};

/** Gamepad picture with call-outs: every bound button names its action. */
export function padSVG(controls, { family = padFamilyNow(), callouts = true, cls = '' } = {}) {
  const L = PAD_LAYOUT[family] || PAD_LAYOUT.xbox, F = FACE_STYLE[family] || FACE_STYLE.xbox;
  const own = owners(controls, 'pad');
  const S = callouts ? 1.3 : 1; // (the pad drawn larger beside its call-outs)
  const ox = callouts ? 255 : 10, oy = callouts ? 66 : 10;
  const W = callouts ? 900 : 320, H = callouts ? 366 : 232;
  const P = (x, y) => [ox + x * S, oy + y * S];
  const anchors = []; // { i, x, y, side }
  const attr = (i) => {
    const id = own.get(i);
    return `data-b="${i}"${id ? ` data-act="${id}" class="pb on" style="--c:${actionColor(id)}"` : ' class="pb"'}`;
  };
  let s = `<svg data-l10n-skip class="cx-dev cx-pad cx-pad-${family} ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(i18n.t(padLabelOf(family)))}" xmlns="http://www.w3.org/2000/svg"><g transform="translate(${ox} ${oy}) scale(${S})">`;
  // triggers + bumpers (behind the body)
  s += `<g ${attr(6)}><rect x="58" y="0" width="54" height="22" rx="9"/><text class="gl" x="85" y="15">${esc(padGlyph(6, family))}</text></g>`;
  s += `<g ${attr(7)}><rect x="188" y="0" width="54" height="22" rx="9"/><text class="gl" x="215" y="15">${esc(padGlyph(7, family))}</text></g>`;
  s += `<g ${attr(4)}><rect x="46" y="20" width="72" height="14" rx="7"/></g>`;
  s += `<g ${attr(5)}><rect x="182" y="20" width="72" height="14" rx="7"/></g>`;
  anchors.push({ i: 6, x: 70, y: 10, side: -1 }, { i: 4, x: 52, y: 27, side: -1 }, { i: 7, x: 230, y: 10, side: 1 }, { i: 5, x: 248, y: 27, side: 1 });
  s += '<path class="pad-body" d="M70 30 C100 18 200 18 230 30 C268 42 296 114 298 162 C300 206 262 216 240 188 L212 152 C186 142 114 142 88 152 L60 188 C38 216 0 206 2 162 C4 114 32 42 70 30 Z"/>';
  if (L.touchpad) s += '<rect class="pad-detail" x="116" y="34" width="68" height="40" rx="7"/>';
  // sticks (L3 / R3 = clicking them)
  for (const [key, i, c] of [['ls', 10, L.ls], ['rs', 11, L.rs]]) {
    s += `<g ${attr(i)}><circle class="stick-well" cx="${c[0]}" cy="${c[1]}" r="21"/><circle cx="${c[0]}" cy="${c[1]}" r="14"/><text class="gl sm" x="${c[0]}" y="${c[1] + 4}">${key === 'ls' ? 'L' : 'R'}</text></g>`;
    anchors.push({ i: key, x: c[0], y: c[1], side: key === 'ls' ? -1 : 1 });
  }
  // d-pad
  const [dx, dy] = L.dpad;
  s += `<rect class="pad-detail" x="${dx - 7}" y="${dy - 7}" width="14" height="14"/>`;
  for (const [i, x, y, w, h, ax, ay] of [[12, dx - 7, dy - 21, 14, 15, dx, dy - 14], [13, dx - 7, dy + 6, 14, 15, dx, dy + 14], [14, dx - 21, dy - 7, 15, 14, dx - 14, dy], [15, dx + 6, dy - 7, 15, 14, dx + 14, dy]]) {
    s += `<g ${attr(i)}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/></g>`;
    if (own.has(i)) anchors.push({ i, x: ax, y: ay, side: -1 });
  }
  // face buttons: 0 bottom, 1 right, 2 left, 3 top
  const [fx, fy] = L.face;
  for (const [i, x, y] of [[0, fx, fy + 18], [1, fx + 18, fy], [2, fx - 18, fy], [3, fx, fy - 18]]) {
    const id = own.get(i);
    s += `<g ${attr(i)}><circle cx="${x}" cy="${y}" r="10.5" style="${id ? '' : `fill:${F.fill}`}"/><text class="gl face" x="${x}" y="${y + 4.5}" style="fill:${id ? '#14090a' : F.ink[i]}">${esc(padGlyph(i, family))}</text></g>`;
    anchors.push({ i, x: x + 6, y, side: 1 });
  }
  // view / menu / home
  s += `<g ${attr(8)}><rect x="${L.view[0] - 7}" y="${L.view[1] - 5}" width="14" height="10" rx="5"/></g>`;
  s += `<g class="pb fixed" data-b="9" data-act="pause" style="--c:${actionColor('pause')}"><rect x="${L.menu[0] - 7}" y="${L.menu[1] - 5}" width="14" height="10" rx="5"/></g>`;
  s += `<circle class="pad-detail" cx="${L.home[0]}" cy="${L.home[1]}" r="7"/>`;
  if (L.capture) s += `<rect class="pad-detail" x="${L.capture[0] - 5}" y="${L.capture[1] - 5}" width="10" height="10" rx="2"/>`;
  anchors.push({ i: 9, x: L.menu[0], y: L.menu[1], side: 1 });
  s += '</g>';
  if (callouts) {
    // labels: one per used anchor, stacked down each side in the anchors' order (no crossings)
    const label = (a) => {
      if (a.i === 'ls') { const l3 = own.get(10); return { act: 'move', name: `${i18n.t('MOVE')}${l3 ? ` · ${padGlyph(10, family)} ${i18n.t(calloutName(actionById(l3)))}` : ''}`, glyph: family === 'ps' ? 'L' : 'LS', ids: ['move', l3].filter(Boolean) }; }
      if (a.i === 'rs') { const r3 = own.get(11); return { act: 'look', name: `${i18n.t('LOOK')}${r3 ? ` · ${padGlyph(11, family)} ${i18n.t(calloutName(actionById(r3)))}` : ''}`, glyph: family === 'ps' ? 'R' : 'RS', ids: ['look', r3].filter(Boolean) }; }
      if (a.i === 9) return { act: 'pause', name: i18n.t('PAUSE'), glyph: padGlyph(9, family), ids: ['pause'] };
      const id = own.get(a.i);
      return id ? { act: id, name: i18n.t(calloutName(actionById(id))), glyph: padGlyph(a.i, family), ids: [id] } : null;
    };
    for (const side of [-1, 1]) {
      const list = anchors.filter((a) => a.side === side).map((a) => ({ ...a, l: label(a) })).filter((a) => a.l);
      list.sort((a, b) => a.y - b.y || (side < 0 ? a.x - b.x : b.x - a.x));
      const GAP = 27, top = 22, bot = H - 14;
      let y = top;
      for (const a of list) { a.ly = Math.max(y, oy + a.y * S); y = a.ly + GAP; }
      for (let k = list.length - 1, lim = bot; k >= 0; k--) { list[k].ly = Math.min(list[k].ly, lim); lim = list[k].ly - GAP; }
      for (const a of list) {
        const [ax, ay] = P(a.x, a.y), tx = side < 0 ? ox - 22 : ox + 300 * S + 22, lx = side < 0 ? ox - 14 : ox + 300 * S + 14;
        const col = actionColor(a.l.act);
        const text = side < 0
          ? `<tspan class="nm">${esc(a.l.name)}</tspan><tspan class="g" dx="8">${esc(a.l.glyph)}</tspan>`
          : `<tspan class="g">${esc(a.l.glyph)}</tspan><tspan class="nm" dx="8">${esc(a.l.name)}</tspan>`;
        s += `<g class="co" data-act="${a.l.ids.join(' ')}" style="--c:${col}"><path d="M${ax} ${ay} L${lx} ${a.ly}"/><circle cx="${ax}" cy="${ay}" r="2.6"/><text class="${side < 0 ? 'l' : 'r'}" x="${tx}" y="${a.ly + 6}">${text}</text></g>`;
      }
    }
  }
  return s + '</svg>';
}

// ---------------------------------------------------------------- touch
// The real phone layout (index.html #mobile-ui on an 844 x 390 landscape phone), drawn
// at 0.8 scale with the player's touch settings: mirrored for the left hand, button
// size, floating zone or fixed stick, RUN toggle / hold.
const PH_W = 844, PH_H = 390, PH_K = 0.8, PH_X = 112, PH_Y = 46;
const POWER_ARC = [['stomp', 192, 'STOMP'], ['beam', 166, 'BEAM'], ['roar', 140, 'ROAR'], ['charge', 114, 'CHARGE'], ['ult', 88, 'ULT']];
export function touchSVG(controls, { cls = '', labels = true } = {}) {
  const t = controls?.touch ? controls.touch() : { ...TOUCH_DEFAULTS };
  const left = t.hand === 'left', sc = TOUCH_SCALE[t.size] || 1;
  const M = (x, y, mirror = true) => [PH_X + (mirror && left ? PH_W - x : x) * PH_K, PH_Y + y * PH_K];
  const pad = 16, joy = 125 * sc, smash = 86 * sc, pw = 48 * sc, arcR = (pw + 22) / 0.47;
  const lbl = (x, y, text, c = '', size = 13) => labels ? `<text class="tl${c}" x="${x}" y="${y}" style="font-size:${size}px">${esc(i18n.t(text))}</text>` : '';
  let s = `<svg data-l10n-skip class="cx-dev cx-touch ${cls}" viewBox="0 0 900 410" role="img" aria-label="${tr('Touch controls')}" xmlns="http://www.w3.org/2000/svg">`;
  s += '<rect class="ph-body" x="78" y="22" width="744" height="366" rx="48"/><rect class="ph-screen" x="112" y="46" width="675.2" height="312" rx="16"/><circle class="ph-cam" cx="96" cy="205" r="5"/>';
  // floating stick: the zone it can appear in (lower 68% of the stick-side 45%)
  if (t.stick === 'float') {
    const zx = PH_X + (left ? 0.55 * PH_W : 0) * PH_K, zy = PH_Y + PH_H * 0.32 * PH_K, zw = PH_W * 0.45 * PH_K;
    s += `<g class="tb zone" data-act="move" style="--c:${actionColor('move')}"><rect x="${zx}" y="${zy}" width="${zw}" height="${PH_H * 0.68 * PH_K}" rx="12"/>${lbl(zx + zw / 2, zy + 18, 'TOUCH ANYWHERE HERE', ' dim', 14)}</g>`;
  }
  // stick
  const [jx, jy] = M(pad + joy / 2, PH_H - pad - joy / 2), jr = joy / 2 * PH_K;
  s += `<g class="tb on" data-act="move" style="--c:${actionColor('move')}"><circle class="ring" cx="${jx}" cy="${jy}" r="${jr}"/><circle cx="${jx}" cy="${jy}" r="${jr * 0.44}"/>${lbl(jx, jy + 6, 'MOVE', ' in', 18)}</g>`;
  // RUN above the stick
  const [rx, ry] = M(pad + 24, PH_H - (pad + joy + pad) - 24);
  s += `<g class="tb on" data-act="sprint" style="--c:${actionColor('sprint')}"><circle cx="${rx}" cy="${ry}" r="${24 * PH_K}"/>${lbl(rx, ry + 5, 'RUN', ' in', 14)}${lbl(rx + (left ? -1 : 1) * 30, ry + 6, t.run === 'hold' ? 'HOLD' : 'TAP TO TOGGLE', ' side' + (left ? ' end' : ''), 16)}</g>`;
  // SMASH + the power arc round it
  const scx = PH_W - pad - smash / 2, scy = PH_H - pad - smash / 2;
  const [sx, sy] = M(scx, scy);
  s += `<g class="tb on big" data-act="melee" style="--c:${actionColor('melee')}"><circle cx="${sx}" cy="${sy}" r="${smash / 2 * PH_K}"/>${lbl(sx, sy + 7, 'SMASH', ' in', 19)}</g>`;
  for (const [id, a, name] of POWER_ARC) {
    const r = (id === 'ult' ? pw * 1.25 : pw) / 2 * PH_K, rad = a * Math.PI / 180;
    const [px, py] = M(scx + Math.cos(rad) * arcR, scy - Math.sin(rad) * arcR);
    // label outward from SMASH, so neighbours on the arc never collide
    const ux = Math.cos(rad) * (left ? -1 : 1), uy = Math.sin(rad), side = Math.abs(ux) > 0.3;
    const tx = px + ux * (r + 7), ty = side ? py - uy * (r + 7) + 6 : py - r - 8;
    s += `<g class="tb on" data-act="${id}" style="--c:${actionColor(id)}"><circle cx="${px}" cy="${py}" r="${r}"/>${lbl(tx, ty, name, side ? (ux < 0 ? ' side end' : ' side') : '', 16)}</g>`;
  }
  // drag to look, pause
  const [lx, ly] = M(PH_W * (left ? 0.36 : 0.64), 120, false);
  s += `<g class="tb look" data-act="look" style="--c:${actionColor('look')}"><path class="drag" d="M${lx - 60} ${ly} h120 M${lx - 66} ${ly} l12 -8 v16 Z M${lx + 66} ${ly} l-12 -8 v16 Z"/><circle class="tap" cx="${lx}" cy="${ly}" r="10"/>${lbl(lx, ly - 20, 'DRAG ANYWHERE TO LOOK', '', 20)}</g>`;
  const [qx, qy] = M(PH_W - 34, 30, false);
  s += `<g class="tb on" data-act="pause" style="--c:${actionColor('pause')}"><circle cx="${qx}" cy="${qy}" r="15"/><path class="pz" d="M${qx - 4} ${qy - 6} v12 M${qx + 4} ${qy - 6} v12"/>${lbl(qx - 22, qy + 6, 'PAUSE', ' side end', 16)}</g>`;
  return s + '</svg>';
}

// ---------------------------------------------------------------- legends
/** Compact key -> action chips for a device (loading card, menu panel). */
export function legendHTML(controls, dev, family = padFamilyNow()) {
  const chip = (caps, id, name) => `<span class="cx-chip" data-act="${id}" style="--c:${actionColor(id)}">${caps.map((c) => `<kbd>${esc(c)}</kbd>`).join('')}<b>${tr(name)}</b></span>`;
  const out = [];
  if (dev === 'kb') {
    const mv = ['fwd', 'left', 'back', 'right'].map((id) => keyLabel(controls.kb(id)[0] ?? controls.kb(id)[1]) || '—');
    out.push(chip(mv, 'move', 'MOVE'), chip(['MOUSE'], 'look', 'LOOK'));
    for (const a of ACTIONS) {
      if (a.group === 'MOVEMENT' && a.id !== 'sprint') continue;
      if (a.group === 'DUEL') continue;
      const c = controls.kb(a.id).filter((v) => v !== null);
      out.push(chip(c.length ? [keyLabel(c[0])] : ['—'], a.id, calloutName(a)));
    }
    out.push(chip(['ESC'], 'pause', 'PAUSE'));
  } else if (dev === 'pad') {
    out.push(chip([family === 'ps' ? 'L' : 'LS'], 'move', 'MOVE'), chip([family === 'ps' ? 'R' : 'RS'], 'look', 'LOOK'));
    for (const a of ACTIONS) {
      if (!a.pad || a.group === 'DUEL') continue;
      const i = controls.padFirst(a.id);
      out.push(chip([i >= 0 ? padGlyph(i, family) : '—'], a.id, calloutName(a)));
    }
    out.push(chip([padGlyph(9, family)], 'pause', 'PAUSE'));
  } else if (dev === 'touch') {
    const t = controls.touch();
    out.push(chip(['◎'], 'move', 'MOVE'), chip(['☝'], 'look', 'DRAG TO LOOK'), chip(['SMASH'], 'melee', 'SMASH'),
      chip(['◔'], 'beam', 'POWER ARC'), chip(['RUN'], 'sprint', t.run === 'hold' ? 'HOLD TO RUN' : 'TAP TO RUN'), chip(['II'], 'pause', 'PAUSE'));
  }
  return out.join('');
}

function deviceName(dev, family) {
  return dev === 'pad' ? padLabelOf(family) : dev === 'touch' ? 'TOUCH CONTROLS' : 'KEYBOARD & MOUSE';
}
const DEV_ICON = { kb: '⌨', pad: '🎮', touch: '☝' };

/** The loading screen's card: the detected device, its picture with the bindings, a legend. */
export function renderDeviceCard(el, controls) {
  if (!el) return;
  const dev = detectDevice(), family = padFamilyNow();
  const pic = dev === 'pad' ? padSVG(controls, { family }) : dev === 'touch' ? touchSVG(controls) : keyboardSVG(controls);
  el.dataset.dev = dev;
  el.innerHTML = `<div class="cx-card-head"><span class="cx-ico" aria-hidden="true">${DEV_ICON[dev]}</span><span class="cx-kick">${tr('CONTROLS')} <span class="jp" data-l10n-skip>操作</span></span><b>${tr(deviceName(dev, family))}</b><span class="cx-det">${tr('DETECTED')}</span></div>
    <div class="cx-card-pic">${pic}</div>${dev === 'kb' ? `<div class="cx-legend">${legendHTML(controls, dev, family)}</div>` : ''}
    <p class="cx-card-foot">${tr(dev === 'touch' ? 'CHANGE THE LAYOUT IN SETUP · CONTROLS' : 'REMAP IN SETUP · CONTROLS')}</p>`;
}

/** The setup menu's CONTROLS panel: a thumbnail of the device and the chips, opening the CONTROLS screen. */
export function renderMenuPanel(el, controls) {
  if (!el) return;
  const dev = detectDevice(), family = padFamilyNow();
  const pic = dev === 'pad' ? padSVG(controls, { family, callouts: false, cls: 'mini' }) : dev === 'touch' ? touchSVG(controls, { cls: 'mini', labels: false }) : keyboardSVG(controls, { tags: false, cls: 'mini' });
  el.dataset.dev = dev;
  el.innerHTML = `<span class="cx-mini-pic">${pic}</span><span class="cx-legend mini">${legendHTML(controls, dev, family)}</span>`;
}

// ---------------------------------------------------------------- the CONTROLS screen
const KB_HINT = 'CLICK A SLOT, THEN PRESS A KEY OR MOUSE BUTTON';
const PAD_HINT = 'SELECT A SLOT, THEN PRESS A BUTTON';
const TOUCH_HINT = 'TAP A SETTING TO CHANGE IT · THE PICTURE SHOWS YOUR LAYOUT';
const DEVS = ['kb', 'pad', 'touch'];
// How each kaiju action is done on a touch screen (the TOUCH tab's list)
const TOUCH_HOW = [
  ['move', 'MOVE', (t) => t.stick === 'fixed' ? 'FIXED STICK' : 'FLOATING STICK'],
  ['look', 'LOOK', () => 'DRAG ANYWHERE'],
  ['sprint', 'SPRINT', (t) => t.run === 'hold' ? 'HOLD RUN' : 'TAP RUN'],
  ['melee', 'SMASH', () => 'HOLD SMASH'],
  ['stomp', 'STOMP', () => 'POWER ARC'],
  ['grab', 'GRAB / THROW', () => 'BUTTON APPEARS IN REACH'],
  ['beam', 'POWER 1 · BEAM', () => 'POWER ARC'],
  ['roar', 'POWER 2 · ROAR', () => 'POWER ARC'],
  ['charge', 'POWER 3 · CHARGE', () => 'POWER ARC'],
  ['ult', 'ULTIMATE', () => 'TOP OF THE ARC'],
  ['pause', 'PAUSE', () => 'II BUTTON'],
];

/**
 * The remap screen. hooks: onOpen() / onClose() (pause the run, clear held keys).
 * Returns { open(dev?), close(), isOpen, update(dt) } (update polls the pad while open).
 */
export function createControlsUI(controls, { onOpen = () => {}, onClose = () => {}, sound = () => {} } = {}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'controls-dialog';
  dialog.setAttribute('aria-labelledby', 'cx-title');
  dialog.innerHTML = `<div class="cx-bg" aria-hidden="true"></div>
  <header class="cx-head">
    <div class="cx-titles"><p class="cx-kicker">${tr('SETUP')}<span class="jp"> · 操作設定</span></p><h2 id="cx-title">${tr('CONTROLS')}</h2></div>
    <div class="cx-tabs" role="tablist">
      <span class="cx-bump" data-pad-btn="LB">LB</span>
      <button type="button" role="tab" class="cx-tab" data-dev="kb"><span aria-hidden="true">⌨</span> ${tr('KEYBOARD & MOUSE')}</button>
      <button type="button" role="tab" class="cx-tab" data-dev="pad"><span aria-hidden="true">🎮</span> ${tr('GAMEPAD')}</button>
      <button type="button" role="tab" class="cx-tab" data-dev="touch"><span aria-hidden="true">☝</span> ${tr('TOUCH')}</button>
      <span class="cx-bump" data-pad-btn="RB">RB</span>
    </div>
    <span class="cx-detected" aria-live="polite"></span>
    <button type="button" class="cx-close" aria-label="${tr('Close')}">${tr('CLOSE')}</button>
  </header>
  <div class="cx-body">
    <section class="cx-visual" aria-hidden="true"></section>
    <section class="cx-list" role="list"></section>
  </div>
  <footer class="cx-foot">
    <p class="cx-help"></p>
    <p class="cx-status" role="status" aria-live="polite"></p>
    <button type="button" class="cx-reset">${tr('RESET TO DEFAULTS')}</button>
    <button type="button" class="cx-done">${tr('DONE')}</button>
  </footer>
  <div class="cx-listen" hidden><div class="cx-listen-card">
    <p class="cx-listen-k">${tr('REBIND')}</p><h3 class="cx-listen-name"></h3><p class="cx-listen-slot"></p>
    <p class="cx-listen-prompt"></p><div class="cx-listen-bar"><i></i></div><p class="cx-listen-hint"></p>
  </div></div>`;
  document.body.appendChild(dialog);
  const $ = (q) => dialog.querySelector(q);
  const visual = $('.cx-visual'), list = $('.cx-list'), status = $('.cx-status'), listenEl = $('.cx-listen');
  let dev = 'kb', listen = null, focusEl = null, prev = {}, cooldown = 0.3, resetArmed = 0, statusTimer = 0, suppressClick = 0;

  function say(msg, kind = '') { status.textContent = msg; status.dataset.kind = kind; clearTimeout(statusTimer); statusTimer = setTimeout(() => { status.textContent = ''; }, 4500); }
  function slotLabel(d, code) {
    if (code === null || code === undefined) return null;
    return d === 'kb' ? keyLabel(code) : padGlyph(code);
  }
  function render() {
    const family = padFamilyNow();
    dialog.dataset.dev = dev;
    for (const t of dialog.querySelectorAll('.cx-tab')) { t.setAttribute('aria-selected', String(t.dataset.dev === dev)); t.classList.toggle('on', t.dataset.dev === dev); }
    const padNow = [...(navigator.getGamepads?.() || [])].some((p) => p?.connected);
    const touchNow = document.body.classList.contains('touch');
    $('.cx-detected').textContent = dev === 'pad' ? (padNow ? `${i18n.t('DETECTED')}: ${i18n.t(padLabelOf(family))}` : i18n.t('NO CONTROLLER CONNECTED · SHOWING XBOX LAYOUT'))
      : dev === 'touch' ? (touchNow ? `${i18n.t('DETECTED')}: ${i18n.t('TOUCH SCREEN')}` : i18n.t('FOR PHONES AND TABLETS'))
      : `${i18n.t('DETECTED')}: ${i18n.t('KEYBOARD & MOUSE')}`;
    visual.innerHTML = dev === 'pad' ? padSVG(controls, { family: padNow ? family : 'xbox' }) : dev === 'touch' ? touchSVG(controls) : keyboardSVG(controls);
    $('.cx-help').textContent = i18n.t(dev === 'pad' ? PAD_HINT : dev === 'touch' ? TOUCH_HINT : KB_HINT);
    $('.cx-reset').disabled = controls.isDefault(dev);
    if (dev === 'touch') { renderTouch(); return; }
    let html = '', group = '';
    const head = (g) => `<h3 class="cx-group"><span>${tr(g)}</span>${g === 'SYSTEM' ? '' : `<em>${tr('PRIMARY')}</em><em>${tr('ALTERNATE')}</em>`}</h3>`;
    for (const a of ACTIONS) {
      if (dev === 'pad' && !a.pad) continue;
      if (a.group !== group) { group = a.group; html += head(group); }
      const slots = dev === 'kb' ? controls.kb(a.id) : controls.pad(a.id);
      html += `<div class="cx-row" role="listitem" data-act="${a.id}" style="--c:${actionColor(a.id)}"><span class="cx-name"><i aria-hidden="true"></i>${tr(a.name)}</span>`;
      for (let s = 0; s < 2; s++) {
        const lbl = slotLabel(dev, slots[s]);
        html += `<button type="button" class="cx-slot${lbl ? '' : ' empty'}" data-act="${a.id}" data-slot="${s}" aria-label="${esc(i18n.t(a.name))} · ${tr(s ? 'ALTERNATE' : 'PRIMARY')} · ${esc(lbl || i18n.t('UNBOUND'))}">${lbl ? (dev === 'kb' ? `<kbd>${esc(lbl)}</kbd>` : `<span class="cx-pg" data-l10n-skip>${esc(lbl)}</span>`) : '—'}</button>`;
      }
      html += '</div>';
    }
    html += head('SYSTEM');
    for (const f of FIXED[dev]) {
      const lbl = dev === 'kb' ? keyLabel(f.code) : typeof f.btn === 'number' ? padGlyph(f.btn) : (f.btn === 'LS' ? (family === 'ps' ? 'L' : 'LS') : (family === 'ps' ? 'R' : 'RS'));
      html += `<div class="cx-row fixed" role="listitem" data-act="${f.id}" style="--c:${actionColor(f.id)}"><span class="cx-name"><i aria-hidden="true"></i>${tr(f.name)}</span><span class="cx-lock" title="${tr('FIXED')}">${dev === 'kb' ? `<kbd>${esc(lbl)}</kbd>` : `<span class="cx-pg" data-l10n-skip>${esc(lbl)}</span>`} <span aria-hidden="true">🔒</span></span></div>`;
    }
    html += `<p class="cx-note">${tr('Title Match and online matches keep their own move sets.')}</p>`;
    list.innerHTML = html;
    if (focusEl && !focusEl.isConnected) {
      const q = focusEl.dataset?.act ? `.cx-slot[data-act="${focusEl.dataset.act}"][data-slot="${focusEl.dataset.slot}"]` : null;
      focusEl = (q && list.querySelector(q)) || null;
      if (focusEl) focus(focusEl, false);
    }
  }
  /** TOUCH tab: how each action is done, then the layout settings (segmented buttons). */
  function renderTouch() {
    const t = controls.touch();
    let html = `<h3 class="cx-group solo"><span>${tr('TOUCH LAYOUT')}</span></h3>`;
    for (const o of TOUCH_OPTIONS) {
      html += `<div class="cx-row opt" role="listitem" data-opt="${o.id}"><span class="cx-name">${tr(o.name)}</span><span class="cx-seg" role="radiogroup" aria-label="${tr(o.name)}">`;
      for (const [v, name] of o.values) html += `<button type="button" role="radio" class="${t[o.id] === v ? 'on' : ''}" aria-checked="${t[o.id] === v}" data-opt="${o.id}" data-val="${v}">${tr(name)}</button>`;
      html += '</span></div>';
    }
    html += `<h3 class="cx-group solo"><span>${tr('HOW TO PLAY ON TOUCH')}</span></h3>`;
    for (const [id, name, how] of TOUCH_HOW) {
      html += `<div class="cx-row fixed how" role="listitem" data-act="${id}" style="--c:${actionColor(id)}"><span class="cx-name"><i aria-hidden="true"></i>${tr(name)}</span><span class="cx-how">${tr(how(t))}</span></div>`;
    }
    html += `<p class="cx-note">${tr('Title Match adds GRAB, BLOCK, TAUNT and LOCK buttons.')}</p>`;
    list.innerHTML = html;
    if (focusEl && !focusEl.isConnected && focusEl.dataset?.opt) {
      focusEl = list.querySelector(`.cx-seg button[data-opt="${focusEl.dataset.opt}"].on`);
      if (focusEl) focus(focusEl, false);
    }
  }
  function highlight(id) {
    for (const el of visual.querySelectorAll('.hl')) el.classList.remove('hl');
    for (const el of list.querySelectorAll('.cx-row.hl')) el.classList.remove('hl');
    if (!id) return;
    for (const el of visual.querySelectorAll('[data-act]')) if (el.dataset.act.split(' ').includes(id)) el.classList.add('hl');
    list.querySelector(`.cx-row[data-act="${id}"]`)?.classList.add('hl');
  }
  function navGrid() {
    const rows = [[...dialog.querySelectorAll('.cx-tab')]];
    for (const r of list.querySelectorAll('.cx-row:not(.fixed)')) rows.push([...r.querySelectorAll('.cx-slot, .cx-seg button')]);
    rows.push([$('.cx-reset'), $('.cx-done')].filter((b) => !b.disabled));
    return rows.filter((r) => r.length);
  }
  function focus(el, scroll = true) {
    for (const f of dialog.querySelectorAll('.pad-focus')) f.classList.remove('pad-focus');
    focusEl = el;
    if (!el) return;
    el.classList.add('pad-focus');
    el.focus({ preventScroll: true });
    if (scroll) el.scrollIntoView?.({ block: 'nearest' });
    highlight(el.dataset.act || null);
  }
  function nav(dx, dy) {
    const rows = navGrid();
    let r = rows.findIndex((row) => row.includes(focusEl));
    if (r < 0) { focus(rows[1]?.[0] || rows[0][0]); return; }
    let c = rows[r].indexOf(focusEl);
    if (dy) {
      r = Math.max(0, Math.min(rows.length - 1, r + dy)); c = Math.min(c, rows[r].length - 1);
      if (r === 0) c = rows[0].findIndex((t) => t.dataset.dev === dev);
      const on = rows[r].findIndex((b) => b.matches('.cx-seg button.on')); if (on >= 0) c = on; // (a setting row: land on its value)
    }
    if (dx) {
      if (r === 0) { stepDev(dx); c = rows[0].findIndex((t) => t.dataset.dev === dev); }
      else c = Math.max(0, Math.min(rows[r].length - 1, c + dx));
    }
    focus(rows[r][Math.max(0, c)]);
    sound('move');
  }
  function stepDev(dir) { setDev(DEVS[Math.max(0, Math.min(DEVS.length - 1, DEVS.indexOf(dev) + dir))]); }
  function setDev(d) {
    if (d === dev) return;
    dev = d; resetArmed = 0;
    const act = focusEl?.dataset?.act, slot = focusEl?.dataset?.slot;
    render();
    const again = act && list.querySelector(`.cx-slot[data-act="${act}"][data-slot="${slot}"]`);
    if (again) focus(again, false);
    sound('move');
  }
  function startListen(id, slot) {
    const a = actionById(id); if (!a) return;
    const held = new Set();
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) pad.buttons.forEach((b, i) => { if (b?.pressed) held.add(i); });
    listen = { id, slot, t: 0, held, dev };
    listenEl.hidden = false;
    $('.cx-listen-name').textContent = i18n.t(a.name);
    $('.cx-listen-slot').textContent = i18n.t(slot ? 'ALTERNATE' : 'PRIMARY');
    $('.cx-listen-prompt').textContent = i18n.t(dev === 'kb' ? 'PRESS A KEY OR MOUSE BUTTON' : pad ? 'PRESS A BUTTON ON YOUR CONTROLLER' : 'CONNECT A CONTROLLER AND PRESS A BUTTON');
    $('.cx-listen-hint').textContent = i18n.t(dev === 'kb' ? 'ESC CANCEL · BACKSPACE CLEAR' : 'START / ESC CANCEL · BACK / BACKSPACE CLEAR');
    const bar = $('.cx-listen-bar i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    listenEl.style.setProperty('--c', actionColor(id));
    highlight(id);
    sound('select');
  }
  function endListen() {
    listen = null; listenEl.hidden = true;
    suppressClick = performance.now() + 250;
    cooldown = Math.max(cooldown, 0.2);
    if (focusEl) focus(focusEl, false);
  }
  function commit(code) {
    if (!listen) return;
    const { id, slot, dev: d } = listen;
    const r = controls.bind(d, id, slot, code);
    endListen();
    if (!r.ok) { say(i18n.t('THAT KEY CANNOT BE BOUND'), 'bad'); sound('error'); return; }
    const a = actionById(id);
    if (code === null) say(`${i18n.t(a.name)} · ${i18n.t(slot ? 'ALTERNATE' : 'PRIMARY')} · ${i18n.t('UNBOUND')}`);
    else if (r.swapped) {
      const b = actionById(r.swapped.id), was = slotLabel(d, r.swapped.code);
      say(`${slotLabel(d, code)} → ${i18n.t(a.name)} · ${i18n.t(b.name)} ⇄ ${was || i18n.t('UNBOUND')}`, 'swap');
    } else say(`${slotLabel(d, code)} → ${i18n.t(a.name)}`, 'good');
    sound('confirm');
  }
  function clearFocused() {
    const el = focusEl;
    if (!el?.classList.contains('cx-slot')) return;
    listen = { id: el.dataset.act, slot: +el.dataset.slot, dev, held: new Set(), t: 0 };
    commit(null);
  }
  function reset() {
    if (controls.isDefault(dev)) return;
    if (!resetArmed) { resetArmed = 2.5; say(i18n.t('PRESS AGAIN TO RESET ALL TO DEFAULTS'), 'bad'); $('.cx-reset').classList.add('armed'); return; }
    resetArmed = 0; $('.cx-reset').classList.remove('armed');
    controls.reset(dev);
    say(i18n.t(dev === 'kb' ? 'KEYBOARD & MOUSE RESET TO DEFAULTS' : dev === 'touch' ? 'TOUCH LAYOUT RESET TO DEFAULTS' : 'GAMEPAD RESET TO DEFAULTS'), 'good');
    sound('confirm');
  }
  let returnFocus = null;
  function open(d) {
    if (dialog.open) return;
    returnFocus = document.activeElement;
    dev = d || detectDevice();
    onOpen();
    render();
    dialog.showModal();
    prev = {}; cooldown = 0.3; resetArmed = 0; status.textContent = '';
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) pad.buttons.forEach((b, i) => { prev[i] = !!b?.pressed; });
    focus(list.querySelector('.cx-slot, .cx-seg button.on'));
  }
  function close() {
    if (!dialog.open) return;
    if (listen) endListen();
    dialog.close();
  }
  dialog.addEventListener('close', () => {
    listen = null; listenEl.hidden = true;
    onClose();
    try { returnFocus?.focus?.({ preventScroll: true }); } catch { /* gone */ }
  });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); if (listen) endListen(); else close(); });
  const off = controls.onChange(() => { if (dialog.open) render(); });
  void off;

  // mouse: tabs, slots, hover highlight
  dialog.addEventListener('click', (e) => {
    if (performance.now() < suppressClick || listen) { e.preventDefault(); e.stopPropagation(); return; }
    const tab = e.target.closest('.cx-tab'); if (tab) { setDev(tab.dataset.dev); focus(tab, false); return; }
    const slot = e.target.closest('.cx-slot'); if (slot) { focus(slot, false); startListen(slot.dataset.act, +slot.dataset.slot); return; }
    const seg = e.target.closest('.cx-seg button');
    if (seg) {
      const o = TOUCH_OPTIONS.find((x) => x.id === seg.dataset.opt), v = o?.values.find(([x]) => String(x) === seg.dataset.val);
      if (v) { focus(seg, false); controls.setTouch(o.id, v[0]); const now = list.querySelector(`.cx-seg button[data-opt="${o.id}"].on`); if (now) focus(now, false); say(`${i18n.t(o.name)} · ${i18n.t(v[1])}`, 'good'); sound('confirm'); }
      return;
    }
    if (e.target.closest('.cx-reset')) { reset(); return; }
    if (e.target.closest('.cx-done, .cx-close')) { close(); }
  }, true);
  list.addEventListener('pointerover', (e) => { if (listen) return; const r = e.target.closest('.cx-row'); highlight(r?.dataset.act || focusEl?.dataset?.act || null); });
  list.addEventListener('pointerleave', () => { if (!listen) highlight(focusEl?.dataset?.act || null); });
  visual.addEventListener('pointerover', (e) => { if (listen) return; const k = e.target.closest('[data-act]'); if (k) highlight(k.dataset.act.split(' ')[0]); });

  // keys: while open the run never sees them (capture + stop)
  window.addEventListener('keydown', (e) => {
    if (!dialog.open) return;
    e.stopImmediatePropagation();
    if (listen) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') { endListen(); sound('back'); return; }
      if (e.code === 'Backspace' || (listen.dev === 'kb' && e.code === 'Delete')) { commit(null); return; }
      if (listen.dev !== 'kb') return;
      if (kbBindable(e.code)) commit(e.code);
      else { say(i18n.t('THAT KEY CANNOT BE BOUND'), 'bad'); sound('error'); }
      return;
    }
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); sound('back'); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) { e.preventDefault(); nav(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); if (focusEl) focusEl.click(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearFocused(); return; }
    if (k === 'q' || k === 'Q' || k === 'PageUp') { stepDev(-1); return; }
    if (k === 'e' || k === 'E' || k === 'PageDown') { stepDev(1); return; }
  }, true);
  window.addEventListener('keyup', (e) => { if (dialog.open) e.stopImmediatePropagation(); }, true);
  // (a finger tap also fires mouse events: on a touch it cancels instead of binding LMB)
  let lastTouch = -1e9;
  window.addEventListener('touchstart', () => { lastTouch = performance.now(); }, { capture: true, passive: true });
  const mouseBind = (e) => {
    if (!dialog.open) return;
    if (!listen) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (performance.now() - lastTouch < 800) { endListen(); return; }
    if (listen.dev !== 'kb' || e.button > 4) return;
    commit('Mouse' + e.button);
  };
  window.addEventListener('mousedown', mouseBind, true);
  window.addEventListener('contextmenu', (e) => { if (dialog.open && (listen || performance.now() < suppressClick)) e.preventDefault(); }, true);
  window.addEventListener('mouseup', (e) => { if (dialog.open) e.stopImmediatePropagation(); }, true);

  return {
    get isOpen() { return dialog.open; },
    open, close, render,
    update(dt) {
      if (!dialog.open) return;
      dt = Math.min(0.1, dt || 0);
      if (resetArmed) { resetArmed = Math.max(0, resetArmed - dt); if (!resetArmed) $('.cx-reset').classList.remove('armed'); }
      const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
      if (listen) {
        listen.t += dt;
        if (listen.t > 7) { endListen(); say(i18n.t('NO INPUT · REBIND CANCELLED')); return; }
      }
      if (!pad) return;
      const down = (i) => !!pad.buttons[i]?.pressed;
      const press = (i) => down(i) && !prev[i];
      if (listen) {
        for (const i of [...listen.held]) if (!down(i)) listen.held.delete(i);
        for (let i = 0; i < pad.buttons.length; i++) {
          if (!down(i) || listen.held.has(i) || prev[i]) continue;
          if (i === 9) { endListen(); sound('back'); break; }
          if (listen.dev !== 'pad') { if (i === 1) { endListen(); sound('back'); } break; }
          if (i === 8) { commit(null); break; }
          if (padBindable(i)) { commit(i); break; }
        }
      } else {
        cooldown = Math.max(0, cooldown - dt);
        if (!cooldown) {
          const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
          if (press(1) || press(9)) { close(); sound('back'); }
          else if (press(4)) stepDev(-1);
          else if (press(5)) stepDev(1);
          else if (press(2)) clearFocused();
          else if (press(3)) reset();
          else if (press(12) || press(13) || press(14) || press(15) || Math.abs(ax) > 0.55 || Math.abs(ay) > 0.55) {
            nav(press(14) || ax < -0.55 ? -1 : press(15) || ax > 0.55 ? 1 : 0, press(12) || ay < -0.55 ? -1 : press(13) || ay > 0.55 ? 1 : 0);
            cooldown = 0.18;
          } else if (press(0) && focusEl) focusEl.click();
        }
      }
      for (let i = 0; i < pad.buttons.length; i++) prev[i] = down(i);
    },
  };
}
