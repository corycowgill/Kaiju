// What the first visit's street teaches, in order, and when a lesson is learned: no DOM, no three.js (firstStreet.js plays it,
// tools/first_street_test.mjs tests it). A lesson ends by doing the thing, never by a clock, and never blocks what was learned before.
import rows, { SAME } from './locales/first.js';

export const FLAG = 'kaiju_first_taste_v1';
/** say: the line; act: the action whose key is shown (controls.js), null for moving; label: the word on the touch button. */
export const STEPS = Object.freeze([
  { id: 'move', say: 'WALK DOWN THE STREET', act: null, label: 'MOVE' },
  { id: 'smash', say: 'BRING THAT BUILDING DOWN', act: 'melee', label: 'SMASH' },
  { id: 'eyes', say: 'SWITCH TO FIRST PERSON', act: 'view', label: 'VIEW' },
  { id: 'back', say: 'SWITCH BACK TO THIRD PERSON', act: 'view', label: 'VIEW' },
  { id: 'grab', say: 'PICK UP THE BUS', act: 'grab', label: 'GRAB' },
  { id: 'throw', say: 'THROW IT AT THE TANK', act: 'grab', label: 'THROW' },
  { id: 'beam', say: 'BURN THE TANKS', act: 'beam', label: 'BEAM' },
  { id: 'ult', say: 'LEVEL THE WHOLE STREET', act: 'ult', label: 'ULT' },
].map(Object.freeze));
const WALK = 16;

/** The lessons over what happens in the street. tell(event, n): 'walk' (n: how far), 'fell' (a building), 'view' (n: 1 through its eyes, 0 from
 *  behind it), 'held', 'hit' (what was thrown
 *  arrived), 'burnt' (n: tanks left), 'ult'. Returns true when that ended the lesson. */
export function createLessons(onStep = () => {}) {
  let i = 0, walked = 0;
  const now = () => STEPS[i] || null, next = () => { i++; onStep(now(), i); return true; };
  return {
    now, get index() { return i; }, get done() { return i >= STEPS.length; },
    /** Is the action there yet? (the beam is not, before its lesson) */
    has: (act) => act === null || act === 'stomp' || STEPS.findIndex((s) => s.act === act) <= i,
    tell(event, n = 0) {
      const s = now()?.id;
      if (event === 'walk') { walked += n; return s === 'move' && walked >= WALK && next(); }
      if (event === 'fell') return (s === 'move' || s === 'smash') ? (i = 1, next()) : false; // (who smashes before walking knows both)
      if (event === 'view') return ((s === 'eyes' && n > 0) || (s === 'back' && n <= 0)) && next();
      if (event === 'held') return s === 'grab' && next();
      if (event === 'hit') return s === 'throw' && next();
      if (event === 'burnt') return s === 'beam' && n <= 0 && next();
      if (event === 'ult') return s === 'ult' && next();
      return false;
    },
  };
}

const CODES = ['en', 'es', 'fr', 'ja', 'zh-CN'];
/** The browser's language if the game has it: a first visitor has not chosen one yet. */
export function firstLanguage(stored, wanted = []) {
  if (CODES.includes(stored)) return stored;
  for (const w of wanted) { const c = CODES.find((x) => x.slice(0, 2) === String(w).slice(0, 2).toLowerCase()); if (c) return c; }
  return 'en';
}
export function texts(lang) {
  const at = CODES.indexOf(lang), all = new Map((rows + SAME).split('\n').filter(Boolean).map((r) => { const c = r.split('|'); return [c[0], c]; }));
  return (s) => all.get(s)?.[Math.max(0, at)] ?? s;
}
