import { i18n } from './i18n.js';
import { ACHIEVEMENTS } from './achievements.js';

const number = (n) => i18n.formatNumber(Math.floor(n));
const icon = (a, extra = '') => {
  const own = ['america-first', 'business-continuity', 'new-stadium'].includes(a.art); // its own SVG
  const artClass = own ? `${a.art}-trophy-art` : a.art === 'challenges' ? 'challenge-trophy-art' : '';
  const position = own ? '50% 50%' : a.art === 'challenges'
    ? `${a.artIndex % 3 * 50}% ${Math.floor(a.artIndex / 3) * 100}%`
    : `${a.icon % 8 * 100 / 7}% ${Math.floor(a.icon / 8) * 20}%`;
  return `<span class="trophy-art ${artClass} ${extra}" aria-hidden="true" style="background-position:${position}"></span>`;
};

/** Native modal for focus containment; toasts never take focus or block play. */
export function createAchievementUI(tracker, { onOpen = () => {}, onClose = () => {}, chime = () => {} } = {}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'trophy-room';
  dialog.setAttribute('aria-labelledby', 'trophy-heading');
  dialog.innerHTML = `
    <header class="trophy-header">
      ${icon(ACHIEVEMENTS[47], 'trophy-hero')}
      <div><p class="trophy-eyebrow">THE KAIJU ARCHIVE <span class="jp">· 実績</span></p><h2 id="trophy-heading">TROPHY ROOM</h2><p class="trophy-intro">Leave a mark. Build your legend.</p></div>
      <button type="button" class="trophy-close" aria-label="Close Trophy Room">CLOSE <kbd>ESC</kbd></button>
    </header>
    <section class="trophy-summary" aria-label="Collection progress">
      <div><b id="trophy-total">0 <small>/ ${ACHIEVEMENTS.length}</small></b><span>TROPHIES UNLOCKED</span></div>
      <div><b id="trophy-points">0</b><span>TROPHY POINTS</span></div>
      <div class="trophy-completion"><b id="trophy-percent">0%</b><span>COLLECTION COMPLETE</span><progress id="trophy-overall" max="${ACHIEVEMENTS.length}" value="0" aria-label="Trophy collection completion"></progress></div>
    </section>
    <div class="trophy-tools">
      <div class="trophy-filters" role="group" aria-label="Filter trophies by mode">
        <button type="button" data-trophy-mode="all" aria-pressed="true">ALL <span>${ACHIEVEMENTS.length}</span></button>
        <button type="button" data-trophy-mode="havoc" aria-pressed="false">HAVOC <span>${ACHIEVEMENTS.filter((a) => a.mode === 'havoc').length}</span></button>
        <button type="button" data-trophy-mode="wrestling" aria-pressed="false">WRESTLING <span>20</span></button>
        <button type="button" data-trophy-mode="legacy" aria-pressed="false">LEGACY <span>4</span></button>
      </div>
      <div class="trophy-search-tools"><input type="search" id="trophy-search" aria-label="Search trophies" placeholder="Find a trophy…" maxlength="80"><select id="trophy-status" aria-label="Filter trophies by unlock status"><option value="all">All trophies</option><option value="unlocked">Unlocked</option><option value="locked">Locked</option></select></div>
    </div>
    <p id="trophy-results" class="trophy-results" role="status"></p>
    <div class="trophy-grid" id="trophy-grid"></div>
    <footer class="trophy-footer"><span id="trophy-save-note">Progress saves automatically on this device.</span><span>BRONZE · SILVER · GOLD · PLATINUM</span></footer>`;
  document.body.appendChild(dialog);

  const toast = document.createElement('div');
  toast.id = 'achievement-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.setAttribute('aria-atomic', 'true');
  document.body.appendChild(toast);
  const grid = dialog.querySelector('#trophy-grid');
  const search = dialog.querySelector('#trophy-search');
  const status = dialog.querySelector('#trophy-status');
  const results = dialog.querySelector('#trophy-results');
  const filters = [...dialog.querySelectorAll('[data-trophy-mode]')];
  let mode = 'all', returnFocus = null, queue = [], active = null, toastTime = 0, gap = 0;
  let previousButtons = {}, padCooldown = 0, shownCount = '', entering = false;

  function refresh() {
    const s = tracker.summary(), count = `${s.unlocked} / ${s.total}`;
    // (the menus' counters: written only when the count moves. Every building, kill and combo step of a run
    // comes through here, and the write set the translator's observer to work too: 1-3 ms in the frame of an ultimate)
    if (count !== shownCount) {
      shownCount = count;
      document.querySelectorAll('[data-trophy-count]').forEach((el) => { el.textContent = count; });
    }
    if (!dialog.open) return;
    dialog.querySelector('#trophy-total').innerHTML = `${s.unlocked} <small>/ ${s.total}</small>`;
    dialog.querySelector('#trophy-points').textContent = number(s.points);
    dialog.querySelector('#trophy-percent').textContent = `${Math.floor(s.unlocked / s.total * 100)}%`;
    dialog.querySelector('#trophy-overall').value = s.unlocked;
    dialog.querySelector('#trophy-save-note').textContent = tracker.persistent
      ? 'Progress saves automatically on this device.' : 'Browser storage is unavailable. Progress lasts for this session.';
    const query = search.value.trim().toLocaleLowerCase();
    const visible = ACHIEVEMENTS.filter((a) => {
      const earned = tracker.unlockedAt(a.id) !== null;
      return (mode === 'all' || a.mode === mode) && (status.value === 'all' || earned === (status.value === 'unlocked'))
        && (!query || `${a.name} ${a.description} ${i18n.t(a.name)} ${i18n.t(a.description)}`.toLocaleLowerCase().includes(query));
    });
    results.textContent = `${visible.length} ${visible.length === 1 ? 'trophy' : 'trophies'} · ${mode === 'all' ? 'All modes' : mode === 'legacy' ? 'Legacy milestones' : mode === 'havoc' ? 'Kaiju Havoc' : 'Title Match'}`;
    grid.innerHTML = visible.length ? visible.map((a) => {
      const at = tracker.unlockedAt(a.id), earned = at !== null, progress = tracker.progress(a);
      const percent = Math.floor(progress / a.goal * 100);
      const date = earned ? new Date(at).toLocaleDateString(i18n.getLanguage(), { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      return `<article class="trophy-card ${earned ? 'earned' : 'locked'} tier-${a.tier}" data-trophy-id="${a.id}">
        <div class="trophy-card-top">${icon(a)}<div><span class="trophy-category">${a.mode === 'legacy' ? 'LEGACY' : a.mode === 'havoc' ? 'HAVOC' : 'WRESTLING'}</span><h3>${a.name}</h3><span class="trophy-tier">${a.tier} <i>·</i> ${a.points} TP</span></div><span class="trophy-state" aria-label="${earned ? 'Unlocked' : 'Locked'}">${earned ? '✓' : '◇'}</span></div>
        <p class="trophy-description">${a.description}</p>
        <div class="trophy-progress-label"><span>${earned ? 'UNLOCKED · ' + date : a.scope.toUpperCase()}</span><b>${earned ? 'COMPLETE' : number(progress) + ' / ' + number(a.goal)}</b></div>
        <progress max="${a.goal}" value="${progress}" aria-label="${a.name}: ${percent}% complete"></progress>
      </article>`;
    }).join('') : '<div class="trophy-empty"><b>No trophies found.</b><p>Try another search or filter.</p></div>';
  }
  function open() {
    if (dialog.open) return;
    returnFocus = document.activeElement;
    onOpen();
    dialog.showModal();
    previousButtons = {}; padCooldown = 0.35;
    refresh();
    dialog.querySelector('.trophy-close').focus({ preventScroll: true });
  }
  function close() { dialog.close(); }
  dialog.querySelector('.trophy-close').addEventListener('click', close);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('close', () => {
    onClose();
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });
  filters.forEach((button) => button.addEventListener('click', () => {
    mode = button.dataset.trophyMode;
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    refresh(); grid.scrollTop = 0;
  }));
  search.addEventListener('input', refresh);
  status.addEventListener('change', refresh);
  document.querySelectorAll('[data-open-trophies]').forEach((button) => button.addEventListener('click', open));

  // Stop the game's keyboard handlers while retaining native text input,
  // select behavior and the modal's Tab focus trap.
  window.addEventListener('keydown', (e) => {
    if (!dialog.open) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.target === dialog || e.target?.tagName === 'BUTTON') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); grid.scrollBy({ top: e.key === 'ArrowDown' ? 180 : -180 }); }
    }
  }, true);
  window.addEventListener('keyup', (e) => { if (dialog.open) e.stopImmediatePropagation(); }, true);

  function pollGamepad(dt) {
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (!pad) return;
    const pressed = (i) => !!pad.buttons[i]?.pressed && !previousButtons[i];
    padCooldown = Math.max(0, padCooldown - dt);
    if (padCooldown === 0) {
      if (pressed(1) || pressed(9)) close();
      else if (pressed(14) || pressed(15)) {
        const next = (filters.findIndex((b) => b.dataset.trophyMode === mode) + (pressed(14) ? -1 : 1) + filters.length) % filters.length;
        filters[next].click(); filters[next].focus({ preventScroll: true }); padCooldown = 0.18;
      } else if (pad.buttons[12]?.pressed || pad.axes[1] < -0.55) grid.scrollBy({ top: -500 * dt });
      else if (pad.buttons[13]?.pressed || pad.axes[1] > 0.55) grid.scrollBy({ top: 500 * dt });
      else if (pressed(0)) document.activeElement?.click();
    }
    for (const i of [0, 1, 9, 12, 13, 14, 15]) previousButtons[i] = !!pad.buttons[i]?.pressed;
  }
  function fillToast(a) {
    toast.className = `tier-${a.tier}`;
    toast.innerHTML = `${icon(a)}<div class="achievement-toast-copy"><span class="achievement-toast-eyebrow">${a.tier === 'platinum' ? 'PLATINUM TROPHY EARNED' : 'ACHIEVEMENT UNLOCKED'} <b>+${a.points} TP</b></span><strong>${a.name}</strong><span class="achievement-toast-description">${a.description}</span></div><span class="achievement-toast-check" aria-hidden="true">✓</span><span class="achievement-toast-timer" aria-hidden="true"></span>`;
  }
  /** START prewarm (game.js _hudPrewarmBegin): the toast, art and all, drawn under the loading screen. Its first
   *  appearance built Chrome's raster programs for it: 110 + 25 ms of the first trophy of a run (traced, RTX 4060).
   *  Returns { imgs to wait for, step: slides it in or out, restore }, or null when a real one is up. */
  function prewarm() {
    if (active) return null;
    fillToast(ACHIEVEMENTS[0]);
    toast.setAttribute('aria-live', 'off');
    toast.style.zIndex = '150'; // (the loading screen is at 200)
    const imgs = ['trophies', 'challenges'].map((n) => { const im = new Image(); im.src = `assets/ui/achievements/${n}.webp`; return im; });
    return {
      imgs,
      step() { toast.classList.toggle('visible'); },
      restore() { toast.className = ''; toast.innerHTML = ''; toast.style.zIndex = ''; toast.setAttribute('aria-live', 'polite'); },
    };
  }
  return {
    get isOpen() { return dialog.open; },
    prewarm,
    open, close, refresh,
    enqueue(a) { queue.push(a); },
    update(dt, notificationsAllowed = true) {
      if (dialog.open) pollGamepad(Math.min(dt, 0.05));
      if (document.hidden || !notificationsAllowed) return;
      dt = Math.max(0, Math.min(dt, 0.1));
      if (active) {
        // Separate the enter transition from content insertion, including back-to-back unlocks: a frame later
        // (asking for a layout in between instead cost 1.6-3.8 ms of a frame where a building had just come down).
        if (entering) { entering = false; toast.classList.add('visible'); }
        toastTime += dt;
        if (toastTime >= 4.8) { toast.classList.remove('visible'); active = null; gap = 0.4; }
      } else if (gap > 0) { gap -= dt; }
      else if (queue.length) {
        active = queue.shift(); toastTime = 0;
        fillToast(active);
        entering = true;
        chime(active.tier);
      }
    },
  };
}
