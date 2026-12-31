// Havoc mode's long game: what a run is building towards (threat stages and a
// finale), and what carries over between runs (a DNA bank spent on starting
// perks, and the list of named landmarks brought down in each city).
// Pure logic and storage only: game.js owns the HUD, the scene and the rules.
export const HAVOC_META_KEY = 'kaiju_havoc_meta_v1';
/** The wave whose boss ends the campaign (the run may go on, endless, after it). */
export const FINAL_WAVE = 12;

// Starting perks bought with DNA. costs[i] buys level i + 1.
export const PERKS = Object.freeze([
  { id: 'hide', img: './assets/ui/upgrades/perk_hide.webp', name: 'THICK HIDE', icon: '🛡️', costs: [300, 800, 1800], desc: (l) => `+${l * 10}% max HP`, unit: '+10% max HP per level' },
  { id: 'claws', img: './assets/ui/upgrades/perk_claws.webp', name: 'KILLER INSTINCT', icon: '💥', costs: [300, 800, 1800], desc: (l) => `+${l * 6}% damage`, unit: '+6% damage per level' },
  { id: 'fury', img: './assets/ui/upgrades/perk_fury.webp', name: 'BORN ANGRY', icon: '🔥', costs: [200, 500, 1100], desc: (l) => `Start with ${[0, 35, 70, 100][l]} rage`, unit: 'Start each run with rage banked' },
  { id: 'gene', img: './assets/ui/upgrades/perk_gene.webp', name: 'HEAD START', icon: '🧬', costs: [1500], desc: () => 'Pick an upgrade before wave 1', unit: 'Pick an upgrade before wave 1' },
]);
const PERK_BY_ID = new Map(PERKS.map((p) => [p.id, p]));

// What the military calls the fight, and what it brings, as the run goes on.
const STAGES = [
  { from: 1, name: 'LOCAL DEFENSE', tag: 'THREAT I' },
  { from: 4, name: 'NATIONAL GUARD', tag: 'THREAT II' },
  { from: 7, name: 'TOTAL WAR', tag: 'THREAT III' },
  { from: 10, name: 'LAST LINE', tag: 'THREAT IV' },
  { from: FINAL_WAVE + 1, name: 'ENDLESS RAMPAGE', tag: 'THREAT V' },
];
export function threatStage(wave) {
  let s = STAGES[0];
  for (const st of STAGES) if (wave >= st.from) s = st;
  return s;
}
/** True on the first wave of a stage (its arrival is announced). */
export const stageStarts = (wave) => STAGES.some((s) => s.from === wave && wave > 1);

// How hard a Havoc run is. Hard is the army at full strength; the others scale it down:
//   count  size of each drop            hp     enemy health
//   dmg    damage the kaiju takes       skill  gunnery (aim, fire rate, how they use ground)
//   rage   rage earned                  late   waves by which elites, reinforcements, command tanks,
//   dna    DNA paid for the run                rocket teams and strike jets arrive later
export const HAVOC_LEVELS = Object.freeze({
  easy: Object.freeze({ count: 0.7, hp: 0.75, dmg: 0.65, skill: 0.55, rage: 1.25, late: 2, dna: 0.7 }),
  medium: Object.freeze({ count: 0.85, hp: 0.9, dmg: 0.82, skill: 0.8, rage: 1.1, late: 1, dna: 1 }),
  hard: Object.freeze({ count: 1, hp: 1, dmg: 1, skill: 1, rage: 1, late: 0, dna: 1.3 }),
});
export const havocLevel = (id) => HAVOC_LEVELS[id] || HAVOC_LEVELS.medium;

/** The wave each power wakes in. (With all of them from the first second, a run had shown everything the kaiju can do, and
 *  flattened the city with it, by its third wave.) */
export const POWER_WAVES = Object.freeze({ beam: 1, stomp: 1, roar: 2, charge: 3, ult: 4 });
export const powerAwake = (id, wave) => wave >= (POWER_WAVES[id] || 1);
/** The powers that wake as this wave begins ([] in the first: those are simply there). */
export const powersWaking = (wave) => (wave > 1 ? Object.keys(POWER_WAVES).filter((id) => POWER_WAVES[id] === wave) : []);

/** Rage in a run comes from the fight more than from the rubble: units pay ARMY_RAGE times their worth, and wreckage
 *  (buildings, cars, people underfoot) shares WRECK_RAGE.perSecond, of which bank is kept for a big fall. (A falling block paid
 *  for the next beam, which felled the next block: wreckage was four fifths of all rage, and the ultimate came every 19 s.) */
export const ARMY_RAGE = 2.5, ORB_RAGE = 15;
export const WRECK_RAGE = Object.freeze({ perSecond: 3, bank: 8 });
export function createWreckRage({ perSecond, bank } = WRECK_RAGE) {
  let have = bank, at = null;
  return {
    /** What of want is paid, at time now (s). */
    take(want, now) {
      if (at !== null) have = Math.min(bank, have + Math.max(0, now - at) * perSecond);
      at = now;
      const paid = Math.min(Math.max(0, want), have);
      have -= paid;
      return paid;
    },
  };
}

/** How many of a wave's units of one kind are elites (tougher, bigger, worth more). */
export function eliteCount(wave, count) {
  if (wave < 4 || count <= 0) return 0;
  return Math.min(count, Math.max(1, Math.floor(count * Math.min(0.5, 0.12 + (wave - 4) * 0.05))));
}

/** DNA paid for a finished run. */
export function dnaForRun({ score = 0, wave = 0, victory = false, bounties = 0, newLandmarks = 0 } = {}) {
  const n = Math.floor(Math.max(0, score) / 150) + Math.max(0, wave - 1) * 15 + bounties * 40 + newLandmarks * 5 + (victory ? 400 : 0);
  return Math.max(0, Math.min(20000, Math.round(n)));
}

const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function clean(raw) {
  const d = { version: 1, bank: 0, perks: {}, cities: {}, wins: {} };
  if (!record(raw) || raw.version !== 1) return d;
  if (Number.isFinite(raw.bank) && raw.bank >= 0) d.bank = Math.floor(raw.bank);
  if (record(raw.perks)) for (const p of PERKS) {
    const l = raw.perks[p.id];
    if (Number.isInteger(l) && l > 0) d.perks[p.id] = Math.min(l, p.costs.length);
  }
  if (record(raw.cities)) for (const [city, c] of Object.entries(raw.cities)) {
    if (!/^[a-z]{2,12}$/.test(city) || !record(c)) continue;
    const got = Array.isArray(c.got) ? [...new Set(c.got.filter((s) => typeof s === 'string' && s.length <= 80))].slice(0, 4000) : [];
    d.cities[city] = { got, total: Number.isInteger(c.total) && c.total >= 0 ? c.total : 0 };
  }
  if (record(raw.wins)) for (const [city, n] of Object.entries(raw.wins)) {
    if (/^[a-z]{2,12}$/.test(city) && Number.isInteger(n) && n > 0) d.wins[city] = n;
  }
  return d;
}

/** storage: getItem / setItem (the player's profile storage). Never throws.
 *  The game may be open in more than one tab: a save puts what this tab has changed on top of what is stored now (it wrote
 *  back all it had read when it was opened, over whatever another tab had earned since). */
export function createHavocMeta(storage) {
  let persistent = true;
  let data, seen = null; // (seen: the text last read or written here)
  try { seen = storage.getItem(HAVOC_META_KEY) || null; data = clean(JSON.parse(seen)); } catch { data = clean(null); persistent = false; }
  const copy = (d) => JSON.parse(JSON.stringify(d));
  let base = copy(data); // what is stored, as far as this tab knows: data less base is what it has changed
  /** Takes in what another tab has stored since. */
  function pull() {
    let text, raw;
    try { text = storage.getItem(HAVOC_META_KEY) || null; if (!text || text === seen) return; raw = JSON.parse(text); } catch { return; }
    if (!record(raw) || raw.version !== 1) return;
    const now = clean(raw), stored = copy(now);
    // (less there than this tab knows was stored: a tab of the game as it was before saves were put together, which has
    // written its old state back. What is known here stands)
    const worth = (d) => PERKS.reduce((n, p) => n + p.costs.slice(0, d.perks[p.id] || 0).reduce((a, c) => a + c, 0), d.bank);
    if (worth(now) < worth(base) || PERKS.some((p) => (now.perks[p.id] || 0) < (base.perks[p.id] || 0))) { now.bank = data.bank; now.perks = { ...data.perks }; }
    else {
      now.bank = Math.max(0, now.bank + data.bank - base.bank);
      for (const p of PERKS) {
        const l = (now.perks[p.id] || 0) + (data.perks[p.id] || 0) - (base.perks[p.id] || 0);
        if (l > 0) now.perks[p.id] = Math.min(l, p.costs.length);
      }
    }
    for (const [id, c] of Object.entries(data.cities)) {
      const n = (now.cities[id] ||= { got: [], total: 0 });
      n.got = [...new Set([...n.got, ...c.got])];
      if (c.total !== (base.cities[id]?.total || 0)) n.total = c.total;
    }
    for (const [id, w] of Object.entries(data.wins)) now.wins[id] = Math.max(w, (now.wins[id] || 0) + w - (base.wins[id] || 0));
    data = now; base = stored; seen = text; sets.clear();
  }
  const sets = new Map(); // city -> Set of landmark names
  const known = new Map(); // city -> Set of the names that count there now (this session)
  const setOf = (city) => {
    if (!sets.has(city)) sets.set(city, new Set(data.cities[city]?.got || []));
    return sets.get(city);
  };
  let dirty = false;
  function save() {
    dirty = false;
    pull();
    try {
      const text = seen = JSON.stringify(data); // (seen first: where nothing can be stored, the profile hands this very text back, and it is not another tab's)
      storage.setItem(HAVOC_META_KEY, text); base = copy(data);
    } catch { persistent = false; }
  }
  const city = (id) => (data.cities[id] ||= { got: [], total: 0 });
  return {
    get persistent() { return persistent; },
    get bank() { return data.bank; },
    perkLevel: (id) => data.perks[id] || 0,
    /** Cost of the next level, or null when maxed. */
    perkCost(id) {
      const p = PERK_BY_ID.get(id);
      const l = data.perks[id] || 0;
      return p && l < p.costs.length ? p.costs[l] : null;
    },
    buy(id) {
      const shown = this.perkCost(id);
      pull();
      const cost = this.perkCost(id);
      if (cost === null || cost !== shown || cost > data.bank) return false; // (shown: another tab has bought this level, and the next one costs more)
      data.bank -= cost;
      data.perks[id] = (data.perks[id] || 0) + 1;
      save();
      return true;
    },
    earn(n) {
      if (!(n > 0)) return 0;
      data.bank += Math.floor(n);
      save();
      return Math.floor(n);
    },
    /** The named landmarks standing in a city when a run starts there. */
    setTotal(id, total, names = null) {
      if (names) known.set(id, new Set(names)); // (what counts as one has changed before: a name off the list is not in the tally)
      const c = city(id);
      if (Number.isInteger(total) && total > 0 && c.total !== total) { c.total = total; dirty = true; }
    },
    /** Records a landmark brought down. True the first time ever for that city. */
    markLandmark(id, name) {
      if (!name || typeof name !== 'string') return false;
      const s = setOf(id);
      if (s.has(name)) return false;
      s.add(name);
      city(id).got.push(name);
      dirty = true; // written at the end of the wave / run, not once per building
      return true;
    },
    hasLandmark: (id, name) => setOf(id).has(name),
    progress(id) {
      const c = data.cities[id], on = known.get(id);
      return { done: c ? Math.min(on ? c.got.reduce((n, g) => n + (on.has(g) ? 1 : 0), 0) : c.got.length, c.total || c.got.length) : 0, total: c ? c.total : 0 };
    },
    win(id) { data.wins[id] = (data.wins[id] || 0) + 1; save(); },
    wins: (id) => data.wins[id] || 0,
    flush() { if (dirty) save(); },
  };
}
