// The end credits (src/creditsUI.js): the notices that have to be there are there, every line is translated, and what the jokes count is true.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creditSections, rollHTML, NOTICES, LICENSES } from '../src/creditsUI.js';
import { MONSTERS, CORE_FIGHTERS } from '../src/monsters.js';
import { TRANSLATION_MESSAGES } from '../src/i18n.js';

const at = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(at(f), 'utf8');
const all = creditSections(Object.keys(MONSTERS)), rows = all.flatMap((s) => s.rows), html = rollHTML(all);
const known = new Set(TRANSLATION_MESSAGES.map((m) => m.source.toLowerCase()));

test('the notices the sources of the game ask for are in the part that cannot be smashed', () => {
  const proof = NOTICES.map((n) => n.flat().join(' ')).join('\n');
  for (const s of ['© OpenStreetMap contributors', 'Open Database License', 'https://www.openstreetmap.org/copyright', // (a visible credit and the way to the licence: the ODbL)
    'Project PLATEAU', 'Ministry of Land, Infrastructure, Transport and Tourism, Japan', 'edited for this game', 'https://www.mlit.go.jp/plateau/',
    'indigo-lab, CC BY 4.0, modified', 'https://github.com/indigo-lab/plateau-tokyo23ku-building-mvt-2020', 'https://creativecommons.org/licenses/by/4.0/',
    'modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago', 'courtesy of the U.S. Geological Survey',
    'three.js', 'Rapier', 'Basis Universal', 'meshoptimizer', 'zstddec', 'ktx-parse', 'Zstandard', 'Bebas Neue', 'Noto Sans JP', 'Reggae One', 'Yuji Boku']) assert.ok(proof.includes(s), s);
  const part = html.slice(html.indexOf('cr-proof')), hits = part.slice(0, part.indexOf('</section>'));
  assert.equal(hits.split('data-proof').length - 1, NOTICES.length + 2); assert.ok(!hits.includes('data-smash'));
  assert.ok(hits.includes(`href="${LICENSES}"`));
  for (const [, url, rest] of html.matchAll(/<a href="([^"]+)"([^>]*)>/g)) { assert.ok(url === LICENSES || url.startsWith('https://'), url); assert.equal(rest, ' target="_blank" rel="noopener"', url); }
  assert.ok(rows.some((r) => /POWERED BY STABILITY AI/.test(r.n)) && rows.some((r) => /MINIMAX H3/.test(r.n)));
  assert.match(read('index.html'), /<button class="trailer-btn" id="creditsBtn" type="button">CREDITS<\/button>/);
});

test('assets/licenses.txt has the notice of every library and font the site serves, and the licence texts', () => {
  const text = read(LICENSES.slice(2));
  const folders = [...fs.readdirSync(at('assets/vendor')).map((d) => `assets/vendor/${d}`), 'assets/basis', 'assets/fonts'];
  for (const d of folders) assert.ok(text.includes(d), d);
  for (const d of fs.readdirSync(at('assets/fonts'))) if (!d.endsWith('.css')) assert.ok(text.includes(read(`assets/fonts/${d}/OFL.txt`).split(/\r?\n/)[0].trim()), d);
  for (const s of ['Copyright (c) 2010-2023 three.js authors', 'Copyright 2020 Dimforge EURL', '2016-2026 Binomial LLC', 'Copyright (c) 2016-2022 Arseny Kapoulkine', 'Copyright (c) 2020 Don McCurdy', 'Copyright (c) 2016-present, Yann Collet, Facebook, Inc.',
    'Permission is hereby granted, free of charge', 'Redistributions in binary form must reproduce', 'SIL OPEN FONT LICENSE Version 1.1', 'END OF TERMS AND CONDITIONS', 'https://opendatacommons.org/licenses/odbl/1-0/']) assert.ok(text.includes(s), s);
});

test('every line of the credits is in all five languages, but for names and notices', () => {
  const words = [...all.flatMap((s) => [s.h, s.intro]), ...rows.flatMap((r) => [r.tr && r.n, r.e, r.t]), ...NOTICES.map((n) => n[0]).filter((n) => !/^(TOKYO|CHICAGO|NEW YORK CITY|SEATTLE|SAN FRANCISCO)$/.test(n))].filter(Boolean);
  // (the lines round them, and those said while it runs)
  const src = read('src/creditsUI.js').replace(/&amp;/g, '&');
  for (const m of html.matchAll(/<(?:h2|h3|p|b|span|a)\b(?![^>]*(?:data-l10n-skip|class="jp"))[^>]*>([^<]*[a-z]{3}[^<]*)</gi)) words.push(m[1].replace(/&amp;/g, '&'));
  for (const m of src.matchAll(/say\('([^']+)'/g)) words.push(m[1]);
  for (const m of src.matchAll(/<(?:span class="(?:mouse|touch|keys)"|strong|span|button[^>]*)>([^<$]*[A-Za-z]{3}[^<$]*)</g)) words.push(m[1]);
  words.push('CREDITS', 'Close credits', 'CREDITS FLATTENED {done} / {total}', '{name} WILL RETURN');
  const missing = [...new Set(words.map((w) => w.trim()).filter((w) => w && !known.has(w.toLowerCase())))].filter((w) => !rows.some((r) => !r.tr && r.n === w) && !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(w)); // (names and addresses)
  assert.deepEqual(missing, []); assert.ok(new Set(words).size > 90);
});

test('a hidden guest stays hidden: nothing of Santa in the credits until Santa is on the roster', () => {
  const quiet = rollHTML(creditSections(CORE_FIGHTERS));
  assert.ok(!/santa|jingle/i.test(quiet)); assert.match(html, /SANTA/); assert.match(html, /JINGLE BELLS/);
  for (const k of CORE_FIGHTERS) assert.ok(quiet.includes(MONSTERS[k].name.toUpperCase()));
  for (const r of rows) assert.ok(r.t && r.t.length > 8, r.n);
});

test('what the credits count is so', async () => {
  const said = (re) => assert.ok(rows.some((r) => re.test(r.t) || re.test(r.n)), String(re));
  const heroes = []; for (const f of fs.readdirSync(at('src/levels')).filter((n) => n.endsWith('_heroes.js'))) heroes.push(...Object.values(await import(at('src/levels/' + f))).filter(Array.isArray).flat());
  // (Washington's made in code instead of from files: one of a kind all the same, as high as the map has the block each stands on)
  globalThis.window ??= { innerWidth: 1440, innerHeight: 900 }; globalThis.location ??= { search: '', href: 'http://localhost/', hostname: 'localhost' }; const map = new Map(JSON.parse(read('assets/levels/dc_layout.json')).buildings.map((b) => [b.id, b])); heroes.push(...(await import(at('src/levels/dcBuildings.js'))).BUILT.filter((e) => map.has(e.of)).map((e) => ({ id: e.id, heightMetres: e.hm || map.get(e.of).heightMetres })));
  said(/^About 5,000 real ones/); assert.ok(heroes.length > 4750 && heroes.length < 5500, `${heroes.length} one-off models`);
  const km = heroes.reduce((n, h) => n + (h.heightMetres || 0), 0) / 1000; said(/^More than 270 kilometers/); assert.ok(km > 270 && km < 330, `${km} km`);
  said(/^FOURTEEN PIGEONS$/); assert.match(read('src/city.js'), /COUNT = 14\b/);
  said(/^Forty-six people/); assert.match(read('tools/wrestling_sfx/synth.mjs'), /walla: 46 people talking over each other/);
  said(/sofas/); assert.match(read('tools/build_interiors.py'), /sofa/i);
  said(/more than 350 tests/); const tests = read('package.json').match(/"test": "node --test ([^"]+)"/)[1].split(' ').reduce((n, f) => n + (read(f).match(/^\s*test\(/gm) || []).length, 0); assert.ok(tests > 340, `${tests} test( calls`);
  // (the longest of the booth's lines and the days of the log are history: checked once, 2026-12-25)
});
