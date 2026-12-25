// Fighters that are off the menu until they are found: the holiday guest out of season (monsters.js isHidden).
// What has been found is remembered with the player's other saves.
import { playerStorage } from './playerStorage.js';
import { MONSTERS, revealFighter } from './monsters.js';

export const SECRETS_KEY = 'kaiju_secrets_v1';
function read() {
  try {
    const v = JSON.parse(playerStorage.getItem(SECRETS_KEY) || 'null');
    return v?.version === 1 && Array.isArray(v.fighters) ? v.fighters.filter((k) => MONSTERS[k]?.holiday) : [];
  } catch (e) { return []; }
}
for (const k of read()) revealFighter(k);

/** Put a holiday fighter on the menu for good. */
export function unlockFighter(key) {
  if (!MONSTERS[key]?.holiday) return;
  const all = new Set(read()); // (read again first: what another tab has found is kept)
  all.add(key);
  revealFighter(key);
  try { playerStorage.setItem(SECRETS_KEY, JSON.stringify({ version: 1, fighters: [...all].sort() })); } catch (e) { /* this session only */ }
}

/** Watches what is typed on the menu for a word. feed(letter) is true on the last one. */
export function wordWatch(word) {
  let typed = '';
  return (letter) => {
    typed = (typed + letter.toLowerCase()).slice(-word.length);
    if (typed !== word) return false;
    typed = '';
    return true;
  };
}
