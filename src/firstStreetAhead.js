// While the first visit's street is played (firstStreet.js), the game's own files come in behind it, a few at a time and at the
// lowest priority, into the browser's cache: nothing is run or unpacked before the street is over, so it does not stutter.
// Which files the menu asks for, and what it then begins to fetch behind itself: src/firstStreetFiles.js, recorded by tools/make_first_files.mjs. A file
// missing from that list, or one too many, costs a little time and nothing else.
let stopped = false;
export async function fetchAhead(at = 3) {
  const map = JSON.parse(document.querySelector('script[type=importmap]').textContent).imports;
  const code = Object.entries(map).filter(([k]) => /^\.\/src\/.*\.js$/.test(k)).map(([, v]) => v);
  // (someone who asked for less data gets the code only: it has to come in any case)
  const saving = !!navigator.connection?.saveData; let files = [];
  if (!saving) {
    const [{ FILES }, { ASSET_HASHES }] = await Promise.all([import('./firstStreetFiles.js'), import('./assetManifest.js')]);
    const phone = matchMedia('(pointer: coarse)').matches;
    files = FILES[phone ? 'phone' : 'computer'].map((f) => (/[?]/.test(f) ? `./${f}` : `./${f}${ASSET_HASHES[f] ? `?h=${ASSET_HASHES[f]}` : ''}`)); // (the very address assetCache.js asks for)
  }
  const list = [...code, map['@dimforge/rapier3d-compat'], ...files].filter(Boolean); let i = 0;
  const one = async () => { while (i < list.length && !stopped) { const u = list[i++]; try { const r = await fetch(u, { priority: 'low' }), b = r.body?.getReader(); if (b) while (!(await b.read()).done); } catch { /* the game asks again */ } } };
  await Promise.all(Array.from({ length: at }, one));
}
/** The game itself has started: it asks for what it still needs, in its own order. */
export function stopAhead() { stopped = true; }
