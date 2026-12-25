import { localPlayerId } from './playerProfiles.js';
export const HISTORY_KEY = 'kaiju_history_v1';
const modes = ['havoc', 'title', 'vs', 'lone', 'challenge', 'tour', 'local-title', 'local-vs', 'online-title', 'online-vs'];
const outcomes = ['won', 'lost', 'left', 'interrupted'];
const number = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(n, 1e12) : 0;
const timestamp = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(n, 8640000000000000) : 0;
const text = (s) => typeof s === 'string' ? s.slice(0, 100) : '';
function cleanRun(r) {
  if (!r || !modes.includes(r.mode)) return null;
  return { id: text(r.id), mode: r.mode, fighter: text(r.fighter), city: text(r.city), mission: text(r.mission), opponent: text(r.opponent),
    started: timestamp(r.started), seconds: number(r.seconds), score: number(r.score), wave: number(r.wave),
    medal: Math.min(3, number(r.medal)), playerFalls: number(r.playerFalls), rivalFalls: number(r.rivalFalls),
    outcome: outcomes.includes(r.outcome) ? r.outcome : null, ended: timestamp(r.ended) };
}
export function createPlayerHistory({ storage, now = Date.now, makeId = localPlayerId } = {}) {
  const none = () => ({ played: 0, wins: 0, losses: 0, seconds: 0 });
  let recent = [], totals = none(), active = null, sinceSave = 0, persistent = !!storage;
  let seen = null;                    // the text last read or written here
  let added = none();                 // what this tab has added to the totals since
  let known = 0;                      // runs counted in it then
  const mine = new Set();             // the runs begun or closed in this tab
  let theirs = null;                  // the run under way in another tab of the game: a write here leaves it standing
  /** Takes in what is stored now: another tab's runs, beside this one's (they were written over). */
  function pull() {
    let saved;
    try { const text = storage?.getItem(HISTORY_KEY) || null; if (!text || text === seen) return; seen = text; saved = JSON.parse(text); }
    catch { return; /* damaged history cannot affect achievements/campaigns */ }
    if (saved?.version !== 1) return;
    const runs = new Map();
    // (one run told twice: a tab opened while it was being played called it interrupted. The later word counts)
    for (const r of [...recent, ...(Array.isArray(saved.recent) ? saved.recent : []).map(cleanRun)]) {
      if (!r?.outcome) continue;
      const key = r.id || `${r.mode} ${r.started} ${r.ended}`, was = runs.get(key);
      if (!was || r.ended > was.ended) runs.set(key, r);
    }
    const all = [...runs.values()];
    if (recent.length) all.sort((a, b) => b.ended - a.ended); // (two lists only: a stored one is in the order it was played, whatever the clock said)
    recent = all.slice(0, 100);
    // (fewer runs than there were: a tab of the game as it was before saves were put together has written its old state back)
    const played = number(saved.totals?.played), older = played < known;
    known = played;
    for (const key of Object.keys(totals)) { const n = number(saved.totals?.[key]) + added[key]; totals[key] = number(Math.max(0, older ? Math.max(totals[key], n) : n)); }
    const run = cleanRun(saved.active);
    theirs = run && !mine.has(run.id) ? run : null;
  }
  pull();
  active = theirs; theirs = null; // (at the start: the run this browser left unfinished)
  if (active) mine.add(active.id);
  const count = (key, n) => { totals[key] += n; added[key] += n; };
  // (idle: nothing under way and nothing unsaved; a tab at its menu does not write over the matches played in another)
  let dirty = false;
  function flush() { if (active || dirty) write(); }
  function write() {
    sinceSave = 0;
    pull();
    try {
      if (!storage) throw Error('No storage');
      const text = JSON.stringify({ version: 1, recent, totals, active: active || theirs });
      seen = text; // (seen first: where nothing can be stored, the profile hands this very text back, and it is not another tab's)
      storage.setItem(HISTORY_KEY, text); added = none(); known = totals.played; persistent = true; dirty = false;
    }
    catch { persistent = false; dirty = true; }
  }
  function finish(outcome, result = {}) {
    if (!active || !outcomes.includes(outcome)) return null;
    const record = cleanRun({ ...active, ...result, id: active.id, mode: active.mode, fighter: active.fighter, city: active.city, mission: active.mission, started: active.started, outcome, ended: now() });
    active = null; pull();
    const told = record.id ? recent.findIndex((r) => r.id === record.id) : -1; // (called interrupted by a tab opened meanwhile)
    if (told >= 0) { const [r] = recent.splice(told, 1); count('played', -1); count('seconds', -r.seconds); }
    recent.unshift(record); recent.length = Math.min(100, recent.length);
    count('played', 1); count('seconds', record.seconds);
    if (outcome === 'won') count('wins', 1); else if (outcome === 'lost') count('losses', 1);
    write(); return { ...record };
  }
  if (active) finish('interrupted');
  return {
    get persistent() { return persistent; }, get active() { return active ? { ...active } : null; },
    cancel() { if (active) { active = null; write(); } },
    summary: () => ({ ...totals }), recent: () => recent.map((r) => ({ ...r })), flush, finish,
    begin(run) {
      if (!modes.includes(run.mode)) return false;
      if (active) finish('left');
      active = cleanRun({ ...run, id: makeId(), started: now(), seconds: 0 }); mine.add(active.id); flush(); return true;
    },
    advance(dt, score, wave) {
      if (!active || !Number.isFinite(dt) || dt < 0) return;
      const seconds = Math.min(.25, dt); active.seconds += seconds; active.score = number(score); active.wave = number(wave);
      sinceSave += seconds; if (sinceSave >= 15) flush();
    },
  };
}
