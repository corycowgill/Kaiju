import { isQuietPlace } from './quietPlaces.js';

export const CHALLENGE_SAVE_KEY = 'kaiju_city_challenges_v1';
export const CHALLENGE_CITIES = Object.freeze(['chicago', 'dc', 'nyc', 'seattle', 'sf', 'tokyo']);
export const CHALLENGE_NAMES = Object.freeze({ chicago: 'Chicago', dc: 'Washington DC', nyc: 'New York City', seattle: 'Seattle', sf: 'San Francisco', tokyo: 'Tokyo' });
export const CHALLENGE_TYPES = Object.freeze(['demolition', 'siege', 'precision', 'trial']);
const types = {
  demolition: ['Demolition Run', 'Destroy every gold-marked target before time runs out. Marked targets have weakened foundations.'],
  siege: ['Military Siege', 'Clear three military assaults, including the boss in the final assault.'],
  precision: ['Precision Rampage', 'Destroy the gold-marked landmark while keeping all three green-marked buildings standing. The landmark has weakened foundations.'],
  trial: ['Power Trial', 'Destroy every gold-marked target using only melee and the listed power. Marked targets have weakened foundations.'],
};
// Seconds for gold and silver, and what each further city adds. Gold is about twice what a script that walks straight from
// target to target needs (demolition 25-36 s, trial 26-61, siege 31-71, precision 5-15). They were 80 to 185 s: every win was gold.
const PACE = { demolition: [50, 4, 85, 7], trial: [50, 10, 85, 15], siege: [70, 12, 120, 20], precision: [20, 2, 40, 5] };
export const CHALLENGES = Object.freeze(CHALLENGE_CITIES.flatMap((city, rank) => CHALLENGE_TYPES.map((kind) => Object.freeze({
  id: `${city}-${kind}`, city, rank, kind, name: types[kind][0], description: types[kind][1],
  goal: kind === 'precision' ? 1 : kind === 'siege' ? 3 : (kind === 'trial' ? 5 : 6) + rank,
  limit: (kind === 'siege' ? 300 : kind === 'precision' ? 210 : 180) + rank * 10,
  gold: PACE[kind][0] + rank * PACE[kind][1],
  silver: PACE[kind][2] + rank * PACE[kind][3],
  allowed: kind === 'trial' ? Object.freeze(['melee', ['stomp', 'roar', 'charge', 'beam', 'stomp', 'charge'][rank]]) : null,
}))));
const byId = new Map(CHALLENGES.map((m) => [m.id, m]));
const finite = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
// The limits the first records were made under: a medal won by them stays won
const firstMedal = (m, s) => (s <= (m.kind === 'siege' ? 160 : m.kind === 'precision' ? 85 : 80) + m.rank * 5 ? 3 : s <= (m.kind === 'siege' ? 230 : m.kind === 'precision' ? 140 : 125) + m.rank * 7 ? 2 : 1);
export function challengeMedal(mission, seconds) {
  return !finite(seconds) || seconds >= mission.limit ? 0 : seconds <= mission.gold ? 3 : seconds <= mission.silver ? 2 : 1;
}

export function createHavocChallenges({ storage, now = Date.now, onChange = () => {} } = {}) {
  let city = CHALLENGE_CITIES[0], fighter = 'godzilla', records = {}, active = null, serial = 0, persistent = !!storage;
  const fresh = () => ({ attempts: 0, medal: 0, bestTime: null, bestScore: 0, fighter: '', at: null });
  let seen = null, opened = false; // the text last read or written here; whether the page has read its save (its own picks stand from then on)
  let tried = {};   // attempts begun in this tab since, by mission
  /** Takes in what is stored: at the start, and before every write what another tab of the game has earned since (it was
   *  written over). The better time, medal and score of the two are kept. */
  function pull() {
    const text = storage?.getItem(CHALLENGE_SAVE_KEY) || null;
    if (!text || text === seen) return;
    const first = !opened, saved = JSON.parse(text);
    seen = text;
    if (saved?.version === 1) {
      if (first && CHALLENGE_CITIES.includes(saved.city)) city = saved.city;
      if (first && /^(godzilla|ghidorah|mecha|cindervault|brineveil|rimehorn|vesperax|thornwake|ferrumaw)$/.test(saved.fighter)) fighter = saved.fighter;
      for (const m of CHALLENGES) {
        const r = saved.records?.[m.id]; if (!r) continue;
        const clean = fresh();
        if (Number.isSafeInteger(r.attempts) && r.attempts >= 0) clean.attempts = Math.min(1000000, r.attempts);
        // Recompute medal from the recorded time; malformed records cannot unlock a city.
        if (finite(r.bestTime) && challengeMedal(m, r.bestTime) > 0) {
          clean.bestTime = r.bestTime; clean.medal = Math.max(challengeMedal(m, r.bestTime), Math.min(Number.isInteger(r.medal) ? r.medal : 0, firstMedal(m, r.bestTime)));
          clean.bestScore = finite(r.bestScore) ? Math.min(1e12, r.bestScore) : 0;
          clean.fighter = typeof r.fighter === 'string' ? r.fighter : '';
          clean.at = finite(r.at) ? r.at : 0;
        }
        const own = records[m.id];
        if (own) {
          if (own.bestTime !== null && (clean.bestTime === null || own.bestTime < clean.bestTime)) { clean.bestTime = own.bestTime; clean.fighter = own.fighter; clean.at = own.at; }
          clean.medal = Math.max(clean.medal, own.medal); clean.bestScore = Math.max(clean.bestScore, own.bestScore);
        }
        clean.attempts += tried[m.id] || 0;
        records[m.id] = clean;
      }
    }
  }
  try { pull(); } catch (e) { if (e?.name !== 'SyntaxError') persistent = false; }
  opened = true;
  let dirty = false; // (a save that failed; a tab that has changed nothing does not write over another's medals)
  function save() {
    try {
      if (!storage) throw Error('No storage');
      try { pull(); } catch (e) { if (e?.name !== 'SyntaxError') throw e; }
      const text = JSON.stringify({ version: 1, city, fighter, records });
      seen = text; // (seen first: where nothing can be stored, the profile hands this very text back, and it is not another tab's)
      storage.setItem(CHALLENGE_SAVE_KEY, text); tried = {}; persistent = true; dirty = false;
    }
    catch { persistent = false; dirty = true; }
    onChange();
  }
  const record = (id) => records[id] || (records[id] = fresh());
  const api = {
    get city() { return city; }, get fighter() { return fighter; }, get persistent() { return persistent; },
    record(id) { return byId.has(id) ? { ...record(id) } : null; },
    unlocked(level) {
      const index = CHALLENGE_CITIES.indexOf(level);
      return index === 0 || index > 0 && CHALLENGES.filter((m) => m.rank < index).every((m) => record(m.id).medal > 0);
    },
    selectCity(level) { if (!api.unlocked(level)) return false; city = level; save(); return true; },
    selectFighter(key) { if (!/^(godzilla|ghidorah|mecha|cindervault|brineveil|rimehorn|vesperax|thornwake|ferrumaw)$/.test(key)) return false; fighter = key; save(); return true; },
    summary() {
      const completed = CHALLENGES.filter((m) => record(m.id).medal > 0), gold = CHALLENGES.filter((m) => record(m.id).medal === 3).length;
      return { completed: completed.length, gold, medalPoints: CHALLENGES.reduce((sum, m) => sum + record(m.id).medal, 0),
        siege: completed.filter((m) => m.kind === 'siege').length, precision: completed.filter((m) => m.kind === 'precision').length,
        trials: completed.filter((m) => m.kind === 'trial').length };
    },
    prepare(id) {
      const mission = byId.get(id); if (!mission || !api.unlocked(mission.city)) return null;
      const ticket = Object.freeze({ id, fighter, serial: ++serial }); active = { ticket, started: false };
      return { mission, ticket, fighter };
    },
    start(ticket) { if (active?.ticket !== ticket || active.started) return false; active.started = true; record(ticket.id).attempts++; tried[ticket.id] = (tried[ticket.id] || 0) + 1; save(); return true; },
    finish(ticket, result) {
      if (active?.ticket !== ticket || !active.started || !finite(result.time) || !finite(result.score)) return null;
      active = null;
      const mission = byId.get(ticket.id), r = record(ticket.id), medal = result.won ? challengeMedal(mission, result.time) : 0;
      const personalBest = medal > 0 && (r.bestTime === null || result.time < r.bestTime);
      if (medal) {
        if (personalBest) { r.bestTime = result.time; r.medal = Math.max(r.medal, medal); r.fighter = ticket.fighter; r.at = now(); }
        r.bestScore = Math.max(r.bestScore, Math.min(1e12, result.score));
      }
      save(); return { ...result, won: medal > 0, medal, personalBest, best: { ...r }, summary: api.summary() };
    },
    cancel(ticket) { if (active?.ticket === ticket) active = null; }, flush() { if (dirty) save(); },
  };
  if (!api.unlocked(city)) city = CHALLENGE_CITIES[0];
  return api;
}

/** Select actual destructible structures; references never survive a world rebuild. */
export function selectChallengeTargets(mission, buildings, spawn) {
  if (mission.kind === 'siege') return { targets: [], protected: [] };
  const distance = (b, p) => Math.hypot(b.x - p.x, b.z - p.z);
  const eligible = buildings.filter((b) => !b.destroyed && !b.isBridge && !b.isFence && !b.indestructible && !isQuietPlace(b) && finite(b.hp) && b.hp > 0 && b.h >= 8 && distance(b, spawn) >= 28);
  eligible.sort((a, b) => distance(a, spawn) - distance(b, spawn));
  // The nearest ones, but a good walk apart, so that each is a stop of its own (closer together only where the city gives no other:
  // they were simply the nearest, side by side, and one blow took them all)
  let targets = [], protectedBuildings = [];
  for (const apart of [60, 40, 25, 0]) {
    targets = [];
    for (const b of eligible) { if (targets.length === mission.goal) break; if (targets.every((t) => distance(b, t) >= apart)) targets.push(b); }
    if (targets.length === mission.goal) break;
  }
  if (mission.kind === 'precision') {
    const named = eligible.filter((b) => b.landmarkId), known = named.filter((b) => !/^(block|fill)_/.test(b.landmarkId)); // (a place with a name before a block that only has its own model)
    const landmark = known.find((b) => distance(b, spawn) >= 90) || known[0] || named[0]; // (not the one the kaiju starts beside)
    if (!landmark) throw Error('No destructible landmark available');
    targets = [landmark];
    // Its nearest neighbours, but none in the way: walking straight at the landmark trampled one of them
    const dx = landmark.x - spawn.x, dz = landmark.z - spawn.z, len = Math.hypot(dx, dz) || 1;
    const inTheWay = (b) => { const t = Math.max(0, Math.min(len, ((b.x - spawn.x) * dx + (b.z - spawn.z) * dz) / len)); return distance(b, { x: spawn.x + dx / len * t, z: spawn.z + dz / len * t }) < Math.hypot(b.w || 0, b.d || 0) / 2 + 14; };
    const near = eligible.filter((b) => b !== landmark).sort((a, b) => distance(a, landmark) - distance(b, landmark));
    protectedBuildings = [...near.filter((b) => !inTheWay(b)), ...near.filter(inTheWay)].slice(0, 3);
    if (protectedBuildings.length !== 3) throw Error('Not enough structures to protect');
  }
  if (targets.length !== mission.goal) throw Error('Not enough mission targets');
  return { targets, protected: protectedBuildings };
}

export function createChallengeAttempt({ mission, targets = [], protected: protectedBuildings = [], onWave = () => {}, onStart = () => {}, onFinish = () => {} }) {
  if (mission.kind !== 'siege' && targets.length !== mission.goal) throw Error('Mission targets do not match its objective');
  if (mission.kind === 'precision' && protectedBuildings.length !== 3) throw Error('Precision mission needs three protected buildings');
  let started = false, result = null, elapsed = 0, assault = 0, bossKilled = false;
  const destroyed = new Set();
  const api = {
    get result() { return result; },
    get elapsed() { return elapsed; },
    get assault() { return assault; },
    get remaining() { return targets.filter((b) => !destroyed.has(b)).length; },
    allows(power) { return !mission.allowed || mission.allowed.includes(power); },
    start() {
      if (started) return; started = true; onStart();
      onWave(0, mission.kind === 'siege');
    },
    building(b, by = 'player') { if (started && !result && by === 'player' && b.destroyed && targets.includes(b)) destroyed.add(b); },
    kill(kind, by = 'player') { if (started && !result && assault === 2 && kind === 'boss' && by === 'player') bossKilled = true; },
    finish(won, reason, score = 0, notify = true) {
      if (result) return result;
      result = { won, reason, time: elapsed, score: finite(score) ? score : 0 };
      onFinish(result, notify); return result;
    },
    step(seconds, { hp, score = 0, armyRemaining = 0 } = {}) {
      if (!started || result || !finite(seconds)) return;
      elapsed += Math.min(.25, seconds);
      // Resolve after all damage in this frame. A blast that takes down both
      // the landmark and a protected building must never count as a success.
      if (protectedBuildings.some((b) => b.destroyed)) return api.finish(false, 'PROTECTED BUILDING LOST', score);
      if (targets.some((b) => b.destroyed && !destroyed.has(b))) return api.finish(false, 'TARGET LOST TO ANOTHER FORCE', score);
      if (hp <= 0) return api.finish(false, 'DEFEATED', score);
      if (elapsed >= mission.limit) return api.finish(false, 'TIME EXPIRED', score);
      if (mission.kind === 'siege') {
        if (armyRemaining === 0) {
          if (assault < 2) { assault++; onWave(assault, true); }
          else if (bossKilled) api.finish(true, 'SIEGE BROKEN', score);
        }
      } else if (destroyed.size === targets.length) api.finish(true, 'OBJECTIVE COMPLETE', score);
    },
  };
  return api;
}
