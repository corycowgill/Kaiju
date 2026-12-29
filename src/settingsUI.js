// The SETTINGS screen: GAMEPLAY / AUDIO / DISPLAY / CONTROLS / ACCESSIBILITY tabs over the
// settings.js schema, a detail panel describing the selected row, reset per tab.
// Mouse, touch, keys (arrows move and adjust, Enter, Esc, Q / E tabs) and a pad
// (d-pad / stick, A, B, LB / RB, Y reset) all drive it. Changes apply live.
import { SETTINGS, SETTING_TABS, formatSetting, settingDef } from './settings.js';
import { i18n, LANGUAGES } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (s) => esc(i18n.t(s));
const TAB_ICON = { GAMEPLAY: '◆', AUDIO: '♪', DISPLAY: '▣', CONTROLS: '🎮', ACCESSIBILITY: '♿' };
const TAB_JP = { GAMEPLAY: '怪獣', AUDIO: '音声', DISPLAY: '画面', CONTROLS: '操作', ACCESSIBILITY: '補助' };

/**
 * hooks: onOpen / onClose (pause the run), sound(kind), blocked() (another screen on top),
 * openControls(), quality: { get(), set(tier) -> 'reload' | 'confirm' } (a run in progress
 * asks for a second press), language: { get(), set(code) }.
 */
export function createSettingsUI(settings, hooks = {}) {
  const { onOpen = () => {}, onClose = () => {}, sound = () => {}, blocked = () => false, openControls = () => {} } = hooks;
  const dialog = document.createElement('dialog');
  dialog.id = 'settings-dialog';
  dialog.className = 'cx-like';
  dialog.setAttribute('aria-labelledby', 'st-title');
  dialog.innerHTML = `<div class="cx-bg" aria-hidden="true"></div>
  <header class="cx-head">
    <div class="cx-titles"><p class="cx-kicker">${tr('SETUP')}<span class="jp"> · 設定</span></p><h2 id="st-title">${tr('SETTINGS')}</h2></div>
    <div class="cx-tabs st-tabs" role="tablist">
      <span class="cx-bump" data-pad-btn="LB">LB</span>
      ${SETTING_TABS.map((t) => `<button type="button" role="tab" class="cx-tab st-tab" data-tab="${t}"><span aria-hidden="true">${TAB_ICON[t]}</span> ${tr(t)}</button>`).join('')}
      <span class="cx-bump" data-pad-btn="RB">RB</span>
    </div>
    <button type="button" class="cx-close" aria-label="${tr('Close')}">${tr('CLOSE')}</button>
  </header>
  <div class="cx-body st-body">
    <section class="st-list" role="list"></section>
    <aside class="st-detail" aria-live="polite"></aside>
  </div>
  <footer class="cx-foot">
    <p class="cx-help">${tr('↑↓ SELECT · ←→ ADJUST · CHANGES APPLY RIGHT AWAY')}</p>
    <p class="cx-status" role="status" aria-live="polite"></p>
    <button type="button" class="cx-reset st-reset">${tr('RESET TAB')}</button>
    <button type="button" class="cx-done st-done">${tr('DONE')}</button>
  </footer>`;
  document.body.appendChild(dialog);
  const $ = (q) => dialog.querySelector(q);
  const list = $('.st-list'), detail = $('.st-detail'), status = $('.cx-status');
  let tab = 'GAMEPLAY', focusEl = null, prev = {}, cooldown = 0.3, statusTimer = 0, resetArmed = 0, qualityArmed = null, rangeArmed = false, returnFocus = null, holdT = 0;

  function say(msg, kind = '') { status.textContent = msg; status.dataset.kind = kind; clearTimeout(statusTimer); statusTimer = setTimeout(() => { status.textContent = ''; }, 4000); }
  function valueOf(s) {
    if (s.id === 'quality') return hooks.quality?.get();
    if (s.id === 'language') return hooks.language?.get();
    return settings.get(s.id);
  }
  function choices(s) { return s.id === 'language' ? LANGUAGES.map((l) => [l.code, l.name]) : s.values; }
  function rowHTML(s) {
    const v = valueOf(s);
    let ctl = '';
    if (s.type === 'slider') {
      const pct = ((v - s.min) / (s.max - s.min)) * 100;
      ctl = `<span class="st-slider"><button type="button" class="st-step" data-dir="-1" tabindex="-1" aria-label="${tr('Less')}">‹</button>
        <input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}" style="--p:${pct}%" aria-label="${tr(s.name)}" tabindex="-1">
        <button type="button" class="st-step" data-dir="1" tabindex="-1" aria-label="${tr('More')}">›</button><output>${esc(formatSetting(s, v))}</output></span>`;
    } else if (s.type === 'toggle') {
      ctl = `<span class="cx-seg st-seg" role="radiogroup">${[[false, 'OFF'], [true, 'ON']].map(([x, n]) => `<button type="button" tabindex="-1" role="radio" aria-checked="${v === x}" class="${v === x ? 'on' : ''}" data-val="${x}">${tr(n)}</button>`).join('')}</span>`;
    } else if (s.type === 'choice') {
      const lang = s.id === 'language';
      ctl = `<span class="cx-seg st-seg${lang ? ' wrap' : ''}" role="radiogroup">${choices(s).map(([x, n]) => `<button type="button" tabindex="-1" role="radio" aria-checked="${v === x}" class="${v === x ? 'on' : ''}${s.id === 'quality' && qualityArmed === x ? ' armed' : ''}" data-val="${esc(String(x))}"${lang ? ` lang="${x}" translate="no"` : ''}>${lang ? esc(n) : tr(n)}</button>`).join('')}</span>`;
    } else if (s.type === 'button') {
      ctl = `<button type="button" class="st-btn" tabindex="-1">${tr('OPEN')} <b aria-hidden="true">›</b></button>`;
    }
    return `<div class="st-row st-t-${s.type}" role="listitem" tabindex="-1" data-id="${s.id}"><span class="st-name">${tr(s.name)}</span>${ctl}</div>`;
  }
  function render() {
    dialog.dataset.tab = tab;
    for (const t of dialog.querySelectorAll('.st-tab')) { const on = t.dataset.tab === tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); }
    const focusedId = focusEl?.dataset?.id;
    list.innerHTML = `<h3 class="cx-group solo"><span>${tr(tab)} <span class="jp" data-l10n-skip>${TAB_JP[tab]}</span></span></h3>` + SETTINGS.filter((s) => s.tab === tab).map(rowHTML).join('');
    $('.st-reset').disabled = settings.isDefault(tab);
    if (focusedId) { const again = list.querySelector(`.st-row[data-id="${focusedId}"]`); if (again) focus(again, false); else focus(list.querySelector('.st-row'), false); }
    showDetail();
  }
  function showDetail() {
    const s = focusEl?.dataset?.id && settingDef(focusEl.dataset.id);
    if (!s) { detail.innerHTML = `<p class="st-d-kick">${tr(tab)}</p>`; return; }
    const v = valueOf(s);
    const shown = s.id === 'language' ? (LANGUAGES.find((l) => l.code === v)?.name || v) : s.type === 'button' ? '' : i18n.t(formatSetting(s, v));
    let extra = '';
    if (s.type === 'slider') extra = `<div class="st-meter"><i style="width:${((v - s.min) / (s.max - s.min)) * 100}%"></i></div>`;
    if (s.id === 'quality' && qualityArmed) extra = `<p class="st-d-warn">${tr('PRESS AGAIN TO RELOAD · THIS RUN ENDS')}</p>`;
    const def = s.def !== null && s.def !== undefined && s.type !== 'button' ? `<p class="st-d-def">${tr('DEFAULT')}: ${esc(i18n.t(formatSetting(s, s.def)))}</p>` : '';
    detail.innerHTML = `<p class="st-d-kick">${tr(s.tab)}</p><h3>${tr(s.name)}</h3><p class="st-d-val"${s.id === 'language' ? ' translate="no"' : ''}>${esc(shown)}</p>${extra}<p class="st-d-desc">${tr(s.desc)}</p>${def}`;
  }
  function focus(el, scroll = true) {
    for (const f of dialog.querySelectorAll('.pad-focus')) f.classList.remove('pad-focus');
    focusEl = el;
    if (!el) { showDetail(); return; }
    el.classList.add('pad-focus');
    el.focus({ preventScroll: true });
    if (scroll) el.scrollIntoView?.({ block: 'nearest' });
    showDetail();
  }
  function rows() { return [...list.querySelectorAll('.st-row')]; }
  function navGrid() { return [[...dialog.querySelectorAll('.st-tab')], ...rows().map((r) => [r]), [$('.st-reset'), $('.st-done')].filter((b) => !b.disabled)]; }
  function nav(dy) {
    const g = navGrid();
    let r = g.findIndex((row) => row.includes(focusEl));
    if (r < 0) { focus(rows()[0]); return; }
    r = Math.max(0, Math.min(g.length - 1, r + dy));
    const c = r === 0 ? g[0].findIndex((t) => t.dataset.tab === tab) : 0;
    focus(g[r][Math.max(0, c)]);
    sound('move');
  }
  function setTab(t) {
    if (t === tab || !SETTING_TABS.includes(t)) return;
    tab = t; resetArmed = 0; qualityArmed = null;
    const onTabs = focusEl?.classList.contains('st-tab');
    render();
    focus(onTabs ? dialog.querySelector(`.st-tab[data-tab="${t}"]`) : rows()[0], false);
    sound('move');
  }
  const stepTab = (d) => setTab(SETTING_TABS[Math.max(0, Math.min(SETTING_TABS.length - 1, SETTING_TABS.indexOf(tab) + d))]);
  /** Pick a value for a special row (quality, language) or a stored one. */
  function choose(s, value) {
    if (s.id === 'quality') {
      if (value === hooks.quality?.get()) { qualityArmed = null; render(); return; }
      const r = hooks.quality?.set(value, qualityArmed === value);
      if (r === 'confirm' || r === 'confirm-menu') { qualityArmed = value; say(i18n.t(r === 'confirm' ? 'PRESS AGAIN TO RELOAD · THIS RUN ENDS' : 'PRESS AGAIN TO RELOAD'), 'bad'); render(); }
      return;
    }
    if (s.id === 'language') { hooks.language?.set(value); render(); say(`${i18n.t('TEXT LANGUAGE')} · ${LANGUAGES.find((l) => l.code === value)?.name || value}`, 'good'); return; }
    if (settings.set(s.id, value)) { sound('select'); say(`${i18n.t(s.name)} · ${i18n.t(formatSetting(s, settings.get(s.id)))}`, 'good'); }
  }
  /** Left / right on a row. */
  function adjust(el, dir) {
    const s = el && settingDef(el.dataset.id); if (!s) return;
    if (s.type === 'button') return;
    if (s.special) {
      const vals = choices(s), i = vals.findIndex(([x]) => x === valueOf(s));
      const n = vals[Math.max(0, Math.min(vals.length - 1, i + dir))];
      if (n && n[0] !== valueOf(s)) choose(s, n[0]);
      return;
    }
    if (settings.step(s.id, dir)) sound('move');
  }
  /** A / Enter on a row: flip a toggle, step a choice (wrapping), open a button. */
  function activate(el) {
    if (!el) return;
    if (el.classList.contains('st-tab') || el.classList.contains('st-reset') || el.classList.contains('st-done')) { el.click(); return; }
    const s = settingDef(el.dataset.id); if (!s) return;
    if (s.type === 'button') {
      if (s.id === 'remap') openControls();
      else if (s.id === 'testRange' && hooks.testRange?.(rangeArmed) === 'confirm') { rangeArmed = true; say(i18n.t('PRESS AGAIN TO RELOAD · THIS RUN ENDS'), 'bad'); }
      return;
    }
    if (s.type === 'toggle') { settings.set(s.id, !settings.get(s.id)); sound('select'); return; }
    if (s.type === 'choice') {
      const vals = choices(s), i = vals.findIndex(([x]) => x === valueOf(s));
      choose(s, vals[(i + 1) % vals.length][0]);
    }
  }
  function reset() {
    if (settings.isDefault(tab)) return;
    if (!resetArmed) { resetArmed = 2.5; $('.st-reset').classList.add('armed'); say(i18n.t('PRESS AGAIN TO RESET THIS TAB'), 'bad'); return; }
    resetArmed = 0; $('.st-reset').classList.remove('armed');
    settings.reset(tab); render();
    say(`${i18n.t(tab)} · ${i18n.t('RESET TO DEFAULTS')}`, 'good'); sound('confirm');
  }
  function open(t) {
    if (dialog.open) return;
    returnFocus = document.activeElement;
    if (t && SETTING_TABS.includes(t)) tab = t;
    qualityArmed = null; rangeArmed = false; resetArmed = 0;
    onOpen();
    render();
    dialog.showModal();
    prev = {}; cooldown = 0.3; status.textContent = '';
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) pad.buttons.forEach((b, i) => { prev[i] = !!b?.pressed; });
    focus(rows()[0]);
  }
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('close', () => { onClose(); try { returnFocus?.focus?.({ preventScroll: true }); } catch { /* gone */ } });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  settings.onChange((id) => {
    if (!dialog.open) return;
    const s = settingDef(id);
    if (s?.tab === tab) {
      const row = list.querySelector(`.st-row[data-id="${id}"]`);
      // (a slider stays the one in the hand: replaced, a drag ended at its first step)
      const range = row && s.type === 'slider' ? row.querySelector('input[type="range"]') : null;
      if (range) {
        const v = settings.get(id);
        if (+range.value !== v) range.value = v;
        range.style.setProperty('--p', `${((v - s.min) / (s.max - s.min)) * 100}%`);
        const o = row.querySelector('output'); if (o) o.textContent = formatSetting(s, v);
      } else if (row) { const fresh = document.createElement('div'); fresh.innerHTML = rowHTML(s); const n = fresh.firstElementChild; row.replaceWith(n); if (focusEl === row) focus(n, false); }
      $('.st-reset').disabled = settings.isDefault(tab);
      showDetail();
    }
  });

  // ---- mouse / touch
  dialog.addEventListener('click', (e) => {
    const tb = e.target.closest('.st-tab'); if (tb) { setTab(tb.dataset.tab); focus(dialog.querySelector(`.st-tab[data-tab="${tb.dataset.tab}"]`), false); return; }
    if (e.target.closest('.st-reset')) { reset(); return; }
    if (e.target.closest('.st-done, .cx-close')) { close(); sound('back'); return; }
    const row = e.target.closest('.st-row'); if (!row) return;
    const s = settingDef(row.dataset.id); focus(row, false);
    const stepB = e.target.closest('.st-step'); if (stepB) { adjust(row, +stepB.dataset.dir); return; }
    const seg = e.target.closest('.cx-seg button');
    if (seg && s) {
      const v = s.type === 'toggle' ? seg.dataset.val === 'true' : choices(s).find(([x]) => String(x) === seg.dataset.val)?.[0];
      if (v !== undefined) choose(s, v);
      return;
    }
    if (e.target.closest('.st-btn')) activate(row);
  });
  dialog.addEventListener('input', (e) => {
    const input = e.target.closest('input[type="range"]'); if (!input) return;
    const row = input.closest('.st-row'), s = settingDef(row?.dataset.id); if (!s) return;
    input.style.setProperty('--p', `${((+input.value - s.min) / (s.max - s.min)) * 100}%`);
    settings.set(s.id, +input.value);
  });
  list.addEventListener('pointerover', (e) => { const row = e.target.closest('.st-row'); if (row && row !== focusEl && !e.target.closest('input')) focus(row, false); });

  // ---- keys (the run never sees them while this is open)
  window.addEventListener('keydown', (e) => {
    if (!dialog.open || blocked()) return;
    e.stopImmediatePropagation();
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); sound('back'); return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); nav(k === 'ArrowUp' ? -1 : 1); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      if (focusEl?.classList.contains('st-tab')) stepTab(k === 'ArrowLeft' ? -1 : 1);
      else if (focusEl?.classList.contains('st-row')) adjust(focusEl, k === 'ArrowLeft' ? -1 : 1);
      else { const f = [$('.st-reset'), $('.st-done')].filter((b) => !b.disabled); const i = f.indexOf(focusEl); if (i >= 0) focus(f[Math.max(0, Math.min(f.length - 1, i + (k === 'ArrowLeft' ? -1 : 1)))]); }
      return;
    }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); activate(focusEl); return; }
    if (k === 'q' || k === 'Q' || k === 'PageUp') { stepTab(-1); return; }
    if (k === 'e' || k === 'E' || k === 'PageDown') { stepTab(1); return; }
  }, true);
  window.addEventListener('keyup', (e) => { if (dialog.open && !blocked()) e.stopImmediatePropagation(); }, true);

  return {
    get isOpen() { return dialog.open; },
    open, close, render,
    update(dt) {
      if (!dialog.open) return;
      dt = Math.min(0.1, dt || 0);
      if (resetArmed) { resetArmed = Math.max(0, resetArmed - dt); if (!resetArmed) $('.st-reset')?.classList.remove('armed'); }
      const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
      if (!pad) return;
      const down = (i) => !!pad.buttons[i]?.pressed, press = (i) => down(i) && !prev[i];
      if (blocked()) { for (let i = 0; i < pad.buttons.length; i++) prev[i] = down(i); cooldown = 0.25; return; }
      cooldown = Math.max(0, cooldown - dt);
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      const lr = down(14) || ax < -0.55 ? -1 : down(15) || ax > 0.55 ? 1 : 0;
      const ud = press(12) || ay < -0.55 ? -1 : press(13) || ay > 0.55 ? 1 : 0;
      if (press(1) || press(9)) { close(); sound('back'); }
      else if (press(4)) stepTab(-1);
      else if (press(5)) stepTab(1);
      else if (press(3)) reset();
      else if (press(0)) activate(focusEl);
      else if (!cooldown && ud) { nav(ud); cooldown = 0.18; }
      else if (lr) {
        // held left / right repeats (sliders sweep), the first step at once
        const first = press(14) || press(15) || (holdT === 0);
        holdT += dt;
        if (first || (!cooldown && holdT > 0.35)) {
          if (focusEl?.classList.contains('st-tab')) stepTab(lr); else adjust(focusEl, lr);
          cooldown = first ? 0.3 : 0.07;
        }
      }
      if (!lr) holdT = 0;
      for (let i = 0; i < pad.buttons.length; i++) prev[i] = down(i);
    },
  };
}
