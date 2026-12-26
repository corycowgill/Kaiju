// THE END CREDITS: how the game was built, who and what it owes thanks to, and the notices some of them ask for.
// A roll that can be smashed: a hit on a credit breaks its letters and one building of the skyline behind it; the last
// part, the notices, is kaiju-proof and always stays readable. The full licence texts are in assets/licenses.txt.
// What the lines claim is held against the repository in tools/credits_test.mjs.
// Loaded when CREDITS is first pressed (game.js), with its style sheet credits.css.
import { MONSTERS, rosterKeys } from './monsters.js';

// A row: n the name (tr: translated too), t what is said of it, who a fighter's key. The headings and every t are in locales/credits.js.
const cast = {
  godzilla: 'Did every stomp in person.', ghidorah: 'Three heads, one dressing room, no agreement.', mecha: 'Appears courtesy of an extended warranty, now void.',
  cindervault: 'Was asked not to smoke on set.', brineveil: 'Also did the lighting.', rimehorn: 'Kept the crew’s lunch cold. Then ate it.',
  vesperax: 'Own nails, own blades, own mirror.', thornwake: 'Method actor. Stood in a park for weeks.', ferrumaw: 'Catering. The trays are missing.', santa: 'Uncredited, until now.',
};
export function creditSections(roster = rosterKeys()) {
  const santa = roster.includes('santa');
  return [
    { h: 'PRESENTED BY', jp: '提供', rows: [{ n: 'HALLUCINATED GAMES', t: 'The studio that lets the model cook, then eats whatever comes out of the oven.', big: true }] },
    { h: 'DIRECTED BY', jp: '監督', rows: [{ n: 'ONE HUMAN', tr: true, t: '“The buildings are too tanky.” “The lighting is too dark.” “The strafe is reversed.”', big: true }] },
    { h: 'WRITTEN, PROGRAMMED AND OVERTHOUGHT BY', jp: '脚本', rows: [
      { n: 'CLAUDE · ANTHROPIC', t: 'An AI. Has never seen a building. Has knocked down thousands.', big: true },
      { n: 'OPENAI CODEX', t: 'Started six of the kaiju, then left them with us.' }] },
    { h: 'CAST', jp: '出演', cast: true, rows: roster.map((who) => ({ who, n: MONSTERS[who].name.toUpperCase(), e: MONSTERS[who].epithet, t: cast[who] })) },
    { h: 'STUNTS', jp: '特撮', rows: [
      { n: 'THE BUILDINGS', tr: true, t: 'About 5,000 real ones, modeled one by one. Each of them did its own fall.' },
      { n: 'THE SAME BUILDINGS, STACKED', tr: true, t: 'More than 270 kilometers high. Please do not.' },
      { n: 'THE ARMY', tr: true, t: 'Aimed for the knees. From down there, it is all knees.' },
      { n: 'THE TREES', tr: true, t: 'Fixed six times. Still nervous.' },
      { n: 'FOURTEEN PIGEONS', tr: true, t: 'Circling since April. They have seen things.' },
      { n: 'THE SOFAS', tr: true, t: 'Yes, there are sofas in there. You were busy.' }] },
    { h: 'VOICES AND NOISES', jp: '音', rows: [
      { n: 'MIKE BRANNIGAN & STERLING VANCE', t: 'More than two and a half hours of ringside talk. Neither of them exists.' },
      { n: 'THE CROWD', tr: true, t: 'Forty-six people talking over each other. All of them are math.' },
      { n: 'PUNCHES AND COLLAPSES', tr: true, t: 'Also math. Louder math.' },
      { n: 'THE REFEREE', tr: true, t: 'Was in the game for not quite twenty minutes. The booth is still not over it.' }] },
    { h: 'THE MAKING OF', jp: '制作秘話', time: true, rows: [
      { n: 'APRIL 25, 2026', tr: true, t: 'First version: three kaiju and one made-up Tokyo.' },
      { n: '11 MINUTES LATER', tr: true, t: 'It gets iPhone support. Priorities.' },
      { n: '7 HOURS LATER', tr: true, t: 'KAIJU RAMPAGE is renamed KAIJU HAVOC. Much calmer.' },
      { n: 'ONE APRIL MORNING', tr: true, t: 'The kaiju are made four times bigger. Six minutes later, somebody makes them smaller.' },
      { n: 'MAY TO NOVEMBER', tr: true, t: '179 days of silence. Even kaiju hibernate.' },
      { n: 'NOVEMBER 5', tr: true, t: 'Soldiers a hundred times too tall fall out of the sky. Fixed. The kaiju were relieved.' },
      { n: 'NOVEMBER 7', tr: true, t: 'More than 50 changes in one day, most of them to Chicago. Sorry, Chicago.' },
      { n: 'SINCE THEN', tr: true, t: 'More than 600 saved versions, more than 350 tests, and a bridge the city keeps rebuilding.' }] },
    { h: 'THE MACHINES THAT HELPED', jp: '機械', intro: 'Much of what you see and hear was made with AI. These are the ones to blame.', rows: [
      { n: 'MESHY', t: 'The bodies of the kaiju. No gym was involved.' },
      { n: 'BLENDER', t: 'The skylines, the tanks, the trains and, yes, the sofas.' },
      { n: 'MICROSOFT TRELLIS.2', t: 'A few buildings and a lot of rubble.' },
      { n: 'STABLE AUDIO 3 · POWERED BY STABILITY AI', t: 'Roars, sirens, screams and the festival bands.' },
      { n: 'GOOGLE’S GENERATIVE AI', tr: true, t: 'The main theme. No human hummed it first.' },
      { n: 'QWEN3-TTS', t: 'Gave two made-up announcers their voices.' },
      { n: 'MINIMAX H3 & FLUX.2', t: 'Most of the trailer and the battle clips. Nobody got wet.' },
      { n: 'OPENAI IMAGE MODELS', tr: true, t: 'Concept pictures and some of the surfaces.' },
      { n: 'AMBIENTCG', t: 'The pavement. It deserved better than us.' },
      ...(santa ? [{ n: '“JINGLE BELLS” · J. PIERPONT, 1857', t: 'Now with body slams.' }] : [])] },
    { h: 'SPECIAL THANKS', jp: '感謝', rows: [
      { n: 'EVERYONE WHO MAPS THE WORLD FOR FREE', tr: true, t: 'It is a beautiful map. We are sorry about the footprints.' },
      { n: 'WIKIDATA, WIKIPEDIA & WIKIMEDIA COMMONS', t: 'For showing us what the buildings looked like. Before.' },
      { n: 'YOU', tr: true, t: 'For playing. And for whatever it was you did to Tokyo.', big: true }] },
  ];
}
// The notices, in their owners' words: not translated, not breakable. [heading, text or [link text, address], ...]
export const NOTICES = [
  ['CITY MAPS', '© OpenStreetMap contributors. Data available under the Open Database License.', ['openstreetmap.org/copyright', 'https://www.openstreetmap.org/copyright']],
  ['TOKYO', 'Building heights made by processing the 3D city model of Project PLATEAU (Ministry of Land, Infrastructure, Transport and Tourism, Japan), edited for this game.', ['mlit.go.jp/plateau', 'https://www.mlit.go.jp/plateau/'],
    'Height tiles: plateau-tokyo23ku-building-mvt-2020 by indigo-lab, CC BY 4.0, modified.', ['github.com/indigo-lab', 'https://github.com/indigo-lab/plateau-tokyo23ku-building-mvt-2020'], ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']],
  ['CHICAGO', 'This game uses data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data. The data is subject to change at any time. It is understood that the data is being used at one’s own risk. Some storey counts: public records of Cook County, Illinois.'],
  ['NEW YORK CITY', 'NYC Open Data: Building Footprints (Office of Technology and Innovation) and 2015 Street Tree Census (NYC Parks), modified for this game.'],
  ['SEATTLE', 'City of Seattle, Enterprise Data; Seattle Department of Transportation. Modified for this game.'],
  ['SAN FRANCISCO', 'DataSF, City and County of San Francisco: Building Footprints and Street Tree List.'],
  ['HILLS', '3DEP, GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Terrain Tiles by Mapzen.'],
  ['3D ENGINE', 'three.js © 2010-2023 three.js authors (MIT License)', ['threejs.org', 'https://threejs.org/']],
  ['PHYSICS', 'Rapier © 2020 Dimforge (Apache License 2.0)', ['rapier.rs', 'https://rapier.rs/']],
  ['UNPACKING', 'Basis Universal © Binomial LLC (Apache License 2.0) · meshoptimizer © 2016-2022 Arseny Kapoulkine (MIT License) · zstddec and ktx-parse © 2020 Don McCurdy (MIT License) · Zstandard © Yann Collet, Facebook, Inc. (BSD License)'],
  ['LETTERING', 'Bebas Neue © 2010 Dharma Type · Noto Sans JP © 2014-2021 Adobe · Reggae One © 2020 The Reggae Project Authors · Yuji Boku © 2021 The Yuji Project Authors (SIL Open Font License 1.1)'],
];
export const LICENSES = './assets/licenses.txt';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a); // (at the menu only: no run is going)

function rowHTML(r) {
  return `<li class="cr-row${r.big ? ' big' : ''}" data-smash>${r.who ? `<span class="cr-pic" style="background-image:url('./assets/${MONSTERS[r.who].portrait}')" aria-hidden="true"></span>` : ''}
    <div class="cr-say"><b class="cr-n"${r.tr ? '' : ' data-l10n-skip'}>${esc(r.n)}</b>${r.e ? `<i class="cr-e">${esc(r.e)}</i>` : ''}<span class="cr-t">${esc(r.t)}</span></div></li>`;
}
export function rollHTML(sections) {
  const link = ([text, url]) => `<a href="${url}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const head = (h, jp) => `<h3>${esc(h)}<span class="jp" aria-hidden="true">${jp}</span></h3>`;
  return `<div class="cr-title"><small data-l10n-skip>KAIJU HAVOC</small><h2 id="cr-heading">THE END CREDITS</h2><span class="jp" aria-hidden="true">終劇</span><p>Every name here built something. Go on, knock it down.</p></div>
    ${sections.map((s) => `<section class="cr-sec${s.cast ? ' cast' : ''}${s.time ? ' time' : ''}">${head(s.h, s.jp)}${s.intro ? `<p class="cr-intro">${esc(s.intro)}</p>` : ''}<ul>${s.rows.map(rowHTML).join('')}</ul></section>`).join('')}
    <section class="cr-sec cr-proof">${head('KAIJU-PROOF SECTION', '耐震')}<p class="cr-intro">The lawyers poured this concrete themselves. Go ahead, hit it.</p>
      <dl>${NOTICES.map(([k, ...v]) => `<div class="cr-row" data-proof><dt>${esc(k)}</dt><dd data-l10n-skip>${v.map((x) => (Array.isArray(x) ? link(x) : esc(x))).join(' ')}</dd></div>`).join('')}</dl>
      <p class="cr-row cr-lic" data-proof><a href="${LICENSES}" target="_blank" rel="noopener">READ ALL THE LICENSES</a></p>
      <p class="cr-row cr-fine" data-proof>An original homage to giant-monster movies, not affiliated with any film or studio. The cities are real, the damage is not, and no city has endorsed any of this.</p></section>
    <div class="cr-end"><b>NO REAL CITY WAS HARMED</b><span>The insurance would not have covered it anyway.</span></div>`;
}

/** sound(kind): 'smash' | 'clang' | 'press'. mayOpen(): asked when all has arrived, which can be well after the press. */
export function createCreditsUI({ sound = () => {}, mayOpen = () => true, onClose = () => {} } = {}) {
  let dialog = null, win, roll, sky, count, toast, after, rows = [], total = 0, flat = 0;
  // (rest: seconds until the roll moves on by itself after the player moved it; still: it never does, less motion was asked for)
  let y = 0, max = 0, rest = 0, fling = 0, still = false, ended = false, sceneAt = 0, drag = null, dragged = false, aim = null, back = null, seen = {}, padWait = 0, toastAt = 0;
  let marks = [], half = 0, styled = null; // (where the rows stood when last measured, and half the window's height then)
  const style = () => (styled ??= new Promise((done, failed) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./credits.css', import.meta.url).href + new URL(import.meta.url).search });
    css.onload = done; css.onerror = () => { css.remove(); styled = null; failed(new Error('credits.css')); }; // (the next press asks again)
    document.head.append(css);
  }));

  function build() {
    dialog = document.createElement('dialog');
    dialog.id = 'credits-roll'; dialog.setAttribute('aria-labelledby', 'cr-heading');
    dialog.innerHTML = `<header class="cr-top"><span class="cr-count" role="status"></span><button type="button" class="cr-close" aria-label="Close credits">CLOSE <kbd>ESC</kbd></button></header>
      <div class="cr-sky" aria-hidden="true"></div><div class="cr-window"><div class="cr-roll"></div></div><div class="cr-after" hidden></div>
      <p class="cr-hint"><span class="mouse">CLICK A CREDIT TO SMASH IT</span><span class="touch">TAP A CREDIT TO SMASH IT</span><span class="keys">SPACE SMASHES, ARROWS SCROLL</span></p><div class="cr-toast" role="status"></div>`;
    document.body.append(dialog);
    [win, roll, sky, count, toast, after] = ['window', 'roll', 'sky', 'count', 'toast', 'after'].map((c) => dialog.querySelector('.cr-' + c));
    dialog.querySelector('.cr-close').addEventListener('click', close);
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dialog.addEventListener('close', () => { roll.innerHTML = after.innerHTML = sky.innerHTML = ''; rows = []; onClose(); if (back?.isConnected) back.focus({ preventScroll: true }); });
    dialog.addEventListener('wheel', (e) => { e.preventDefault(); move(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY); }, { passive: false });
    win.addEventListener('pointerdown', (e) => { if (e.button) return; dragged = false; fling = 0; drag = { id: e.pointerId, at: e.clientY, from: e.clientY, t: performance.now(), v: 0, on: false }; });
    dialog.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.pointerType === 'mouse' && !e.buttons) { drag = null; return; } // (let go where we did not hear of it)
      if (!drag.on && Math.abs(e.clientY - drag.from) > 8) drag.on = true;
      if (!drag.on) return;
      const now = performance.now(), d = drag.at - e.clientY;
      drag.v = 0.7 * drag.v + 0.3 * (d / Math.max(4, now - drag.t)) * 1000; drag.at = e.clientY; drag.t = now; move(d);
    });
    const up = (e) => { if (!drag || e.pointerId !== drag.id) return; if (drag.on && performance.now() - drag.t < 80) fling = drag.v; dragged = drag.on; drag = null; };
    dialog.addEventListener('pointerup', up); dialog.addEventListener('pointercancel', up); dialog.addEventListener('pointerleave', up);
    win.addEventListener('click', (e) => {
      if (dragged) { dragged = false; e.preventDefault(); return; } // (the end of a drag is not a hit, nor a visit to a link)
      if (e.target.closest('a')) return;
      const row = e.target.closest('.cr-row'); aimAt(null); if (row) hit(row, e.clientX, e.clientY);
    });
    // Tab goes through the links: the roll comes to them, and waits
    win.addEventListener('focusin', (e) => { if (!e.target.matches('a:focus-visible')) return; win.scrollTop = 0; const r = e.target.getBoundingClientRect(); move(r.top - win.clientHeight / 2); rest = 1e9; });
    win.addEventListener('focusout', () => { if (rest > 100) rest = 1; });
  }
  function fill() {
    roll.innerHTML = rollHTML(creditSections()); after.hidden = true; after.innerHTML = ''; dialog.classList.remove('over', 'seen', 'havoc');
    rows = [...roll.querySelectorAll('.cr-row')]; total = rows.filter((r) => 'smash' in r.dataset).length; flat = 0;
    // A building for each credit that can fall, the tall ones in the middle
    sky.innerHTML = Array.from({ length: total }, (_, i) => {
      const x = i / total, mid = 1 - Math.abs(x - 0.5) * 1.5;
      return `<i style="left:${(x * 100).toFixed(2)}%;width:${(100 / total * rand(0.9, 1.35)).toFixed(2)}%;height:${(rand(18, 48) + mid * rand(10, 52)).toFixed(0)}%;--lit:${rand(6, 11).toFixed(0)}px;--rows:${rand(6, 12).toFixed(0)}px;--tint:#ffd98a${['22', '55', '88', 'aa'][i * 7 % 4]}"></i>`;
    }).join('');
    tell(); toast.className = 'cr-toast'; toast.textContent = ''; aim = null;
    y = 0; rest = 1.6; fling = 0; ended = dragged = false; drag = null; marks = []; measure();
    const again = () => { if (dialog.open) measure(); }; // (the page is translated a moment later, and the fonts may still be on their way)
    requestAnimationFrame(again); document.fonts?.ready.then(again);
  }
  /** After a turn of the phone what was in the middle is in the middle again: the roll is shorter sideways, and a place near the end was past it. */
  function measure() {
    const top = roll.getBoundingClientRect().top, was = marks, at = y + half;
    marks = [0, ...rows.map((r) => r.getBoundingClientRect().top - top), roll.offsetHeight];
    half = win.clientHeight / 2; max = Math.max(0, roll.offsetHeight - win.clientHeight);
    if (y > 0 && was.length === marks.length && was.some((m, i) => Math.abs(m - marks[i]) > 2)) {
      let i = 0; while (i < was.length - 2 && was[i + 1] <= at) i++;
      y = marks[i] + (marks[i + 1] - marks[i]) * (at - was[i]) / ((was[i + 1] - was[i]) || 1) - half; rest = Math.max(rest, 1.6);
    }
    y = Math.max(0, Math.min(max, y)); place();
  }
  function place() { roll.style.transform = `translate3d(0,${-y.toFixed(2)}px,0)`; }
  function move(d) { y = Math.max(0, Math.min(max, y + d)); rest = Math.max(rest, 1.4); place(); }
  function tell() { count.textContent = `CREDITS FLATTENED ${flat} / ${total}`; }
  function say(text, kind = '') { toast.textContent = text; toast.className = 'cr-toast show ' + kind; toastAt = performance.now() + (kind ? 3600 : 1500); }
  function aimAt(row) { if (aim === row) return; aim?.classList.remove('aim'); aim = row; aim?.classList.add('aim'); }
  /** What a key or the pad hits: the credit nearest the middle of the screen that still stands. */
  function nearest() {
    const mid = win.clientHeight * 0.44; let best = null, d0 = win.clientHeight * 0.33;
    for (const r of rows) { if (r.classList.contains('flat')) continue; const b = r.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < d0) { d0 = d; best = r; } }
    return best;
  }
  function stomp() {
    if (ended) { if (sceneAt < 0) after.querySelector('button').click(); return; }
    const r = nearest(); if (!r) return;
    const b = r.getBoundingClientRect(); aimAt(r); hit(r, b.left + b.width * rand(0.3, 0.7), b.bottom);
  }
  function hit(row, x, z) {
    rest = Math.max(rest, 1);
    if ('proof' in row.dataset) {
      row.classList.remove('clang'); void row.offsetWidth; row.classList.add('clang');
      sound('clang'); say('KAIJU-PROOF'); return;
    }
    if (row.classList.contains('flat')) return;
    shatter(row, x, z); row.classList.add('flat'); flat++; tell(); sound('smash');
    const up = [...sky.children].filter((b) => !b.className), b = up[Math.floor(Math.random() * up.length)];
    if (b) { b.style.setProperty('--tilt', rand(-14, 14).toFixed(0) + 'deg'); b.className = 'down'; }
    if (flat === total) { dialog.classList.add('havoc'); say('TOTAL HAVOC. NOT ONE CREDIT LEFT STANDING.', 'all'); sound('press'); }
  }
  /** The letters of a row fly off from where they stood, fall, and lie in a heap under it. */
  function shatter(row, x, z) {
    const box = row.getBoundingClientRect(), heap = document.createElement('div'), quiet = calm(), parts = [];
    heap.className = 'cr-heap'; heap.setAttribute('aria-hidden', 'true'); heap.dataset.l10nSkip = '';
    for (const el of row.querySelectorAll('.cr-n, .cr-e, .cr-t')) {
      const node = el.firstChild; if (node?.nodeType !== 3) continue;
      const style = getComputedStyle(el), range = document.createRange(), text = node.data;
      // (a name breaks into letters, a sentence into words; one written without spaces into threes)
      const cut = el.matches('.cr-n') ? /\S/gu : /\s/.test(text.trim()) ? /\S+/gu : /\S{1,3}/gu;
      for (const m of text.matchAll(cut)) {
        range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
        const r = range.getBoundingClientRect(); if (!r.width) continue;
        const s = document.createElement('span'); s.textContent = m[0];
        s.style.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize}/${r.height.toFixed(1)}px ${style.fontFamily}`;
        s.style.color = style.color; s.style.left = (r.left - box.left).toFixed(1) + 'px'; s.style.top = (r.top - box.top).toFixed(1) + 'px';
        heap.append(s); parts.push([s, r]);
      }
    }
    row.append(heap);
    if (!quiet) for (let i = 0; i < 6; i++) { // (the dust of it)
      const d = document.createElement('i'), by = rand(-1, 1); heap.append(d);
      d.style.left = (x - box.left + by * 90).toFixed(0) + 'px'; d.style.top = (box.height * rand(0.6, 1)).toFixed(0) + 'px';
      d.animate([{ transform: 'scale(0.3)', opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { transform: `translate(${(by * 130).toFixed(0)}px,${rand(-46, 0).toFixed(0)}px) scale(${rand(1.3, 2.1).toFixed(2)})`, opacity: 0 }], { duration: rand(700, 1300), delay: rand(120, 380), easing: 'ease-out' });
    }
    for (const [s, r] of parts) {
      const floor = Math.max(4, box.bottom - r.bottom + r.height * 0.3), stays = Math.random() < 0.6 ? 0.3 : 0, turn = rand(-150, 150), out = (r.left + r.width / 2 - x) * rand(0.2, 0.9) + rand(-50, 50);
      if (quiet) { s.style.opacity = stays; s.style.transform = `translate(${(out * 0.15).toFixed(0)}px,${floor.toFixed(0)}px) rotate(${(turn / 3).toFixed(0)}deg)`; continue; }
      const up = -rand(140, 420) * (r.bottom > z - 30 ? 1 : 0.6), g = 1500, T = (-up + Math.sqrt(up * up + 2 * g * floor)) / g, N = 9, frames = [];
      for (let i = 0; i <= N; i++) { const t = T * i / N; frames.push({ offset: 0.8 * i / N, opacity: 1, transform: `translate(${(out * i / N).toFixed(1)}px,${(up * t + g * t * t / 2).toFixed(1)}px) rotate(${(turn * i / N).toFixed(0)}deg)` }); }
      const flatOn = 90 * Math.round(turn / 90);
      frames.push({ offset: 0.88, opacity: 1, transform: `translate(${(out * 1.03).toFixed(1)}px,${(floor - 5).toFixed(1)}px) rotate(${flatOn}deg)` },
        { offset: 1, opacity: stays, transform: `translate(${(out * 1.04).toFixed(1)}px,${floor.toFixed(1)}px) rotate(${(flatOn + rand(-12, 12)).toFixed(0)}deg)` });
      s.animate(frames, { duration: T * 1000 / 0.8, fill: 'forwards' });
    }
  }
  /** After the last line: black, then one of the cast looks back in. */
  function scene() {
    ended = true; sceneAt = 0; aimAt(null);
    const keys = rosterKeys(), m = MONSTERS[keys[Math.floor(Math.random() * keys.length)]];
    after.innerHTML = `<div class="cr-back" style="background-image:url('./assets/${m.portrait}')" aria-hidden="true"></div><b class="cr-kanji" data-l10n-skip aria-hidden="true">${m.kanji}</b>
      <div class="cr-word"><strong>${m.name.toUpperCase()} WILL RETURN</strong><span>The bridge may take a little longer.</span><div><button type="button" class="again">ROLL IT AGAIN</button><button type="button" class="done">BACK TO THE MENU</button></div></div>`;
    after.querySelector('.again').addEventListener('click', () => { fill(); dialog.querySelector('.cr-close').focus({ preventScroll: true }); });
    after.querySelector('.done').addEventListener('click', close);
    after.hidden = false; void after.offsetWidth; dialog.classList.add('over');
  }
  async function open() {
    await style();
    if (dialog?.open || !mayOpen()) return;
    if (!dialog) build();
    back = document.activeElement;
    dialog.showModal(); fill();
    still = calm(); seen = held(); padWait = 0.3;
    dialog.querySelector('.cr-close').focus({ preventScroll: true });
  }
  function close() { if (dialog?.open) dialog.close(); }

  const pad = () => [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
  const held = () => { const p = pad(), o = {}; if (p) for (const i of [0, 1, 9]) o[i] = !!p.buttons[i]?.pressed; return o; };
  function input(dt) {
    const p = pad(); if (!p) return;
    const now = held(), hitKey = (i) => now[i] && !seen[i];
    padWait = Math.max(0, padWait - dt);
    if (!padWait) {
      if (hitKey(1) || hitKey(9)) close();
      else if (hitKey(0)) stomp();
      else { const s = p.buttons[12]?.pressed ? -1 : p.buttons[13]?.pressed ? 1 : Math.abs(p.axes[1] || 0) > 0.25 ? p.axes[1] : 0; if (s) move(s * 900 * dt); }
    }
    seen = now;
  }
  // The game's own keys are not for this screen. Tab stays the browser's, and Enter and Space on a link or a button.
  const onControl = (e) => e.target?.closest?.('#credits-roll a, #credits-roll .cr-after button');
  window.addEventListener('keydown', (e) => {
    if (!dialog?.open) return;
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const page = win.clientHeight * 0.8, go = { ArrowDown: 90, ArrowUp: -90, PageDown: page, PageUp: -page, Home: -1e9, End: 1e9 }[e.key];
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (go) { e.preventDefault(); move(go); }
    else if (e.key === ' ' && !onControl(e)) { e.preventDefault(); if (!e.repeat) stomp(); }
    else if (e.key === 'Enter' && e.repeat) e.preventDefault(); // (held since the press that opened this: it would press CLOSE)
  }, true);
  window.addEventListener('keyup', (e) => {
    if (!dialog?.open) return;
    e.stopImmediatePropagation();
    if (e.key === ' ' && !onControl(e)) e.preventDefault(); // (CLOSE has the focus: it would be pressed as Space comes up)
  }, true);
  window.addEventListener('resize', () => { if (dialog?.open) measure(); });

  return {
    open, close,
    get isOpen() { return !!dialog?.open; },
    update(dt) {
      if (!dialog?.open) return;
      dt = Math.min(dt, 0.1); input(dt);
      if (!dialog.open) return;
      if (toastAt && performance.now() > toastAt) { toast.classList.remove('show'); toastAt = 0; }
      if (ended) {
        if (sceneAt < 0) return;
        const was = sceneAt; sceneAt += dt;
        if (was <= 1.5 && sceneAt > 1.5) sound('press');
        if (sceneAt > (still ? 1.6 : 3.3)) { sceneAt = -1; dialog.classList.add('seen'); after.querySelector('.again').focus({ preventScroll: true }); }
        return;
      }
      if (Math.abs(fling) > 20 && !drag) { move(fling * dt); fling *= Math.exp(-3 * dt); }
      if (rest > 0) rest -= dt;
      else if (!drag && !still) { y = Math.min(max, y + Math.max(34, win.clientHeight * 0.062) * dt); place(); }
      if (max > 0 && y >= max - 1 && rest <= 0 && !drag) scene();
    },
  };
}
