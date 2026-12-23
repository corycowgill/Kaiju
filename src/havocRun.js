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

/** storage: getItem / setItem (the player's profile storage). Never throws. */
export function createHavocMeta(storage) {
  let persistent = true;
  let data;
  try { data = clean(JSON.parse(storage.getItem(HAVOC_META_KEY) || 'null')); } catch { data = clean(null); persistent = false; }
  const sets = new Map(); // city -> Set of landmark names
  const known = new Map(); // city -> Set of the names that count there now (this session)
  const setOf = (city) => {
    if (!sets.has(city)) sets.set(city, new Set(data.cities[city]?.got || []));
    return sets.get(city);
  };
  let dirty = false;
  function save() {
    dirty = false;
    try { storage.setItem(HAVOC_META_KEY, JSON.stringify(data)); } catch { persistent = false; }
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
      const cost = this.perkCost(id);
      if (cost === null || cost > data.bank) return false;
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
