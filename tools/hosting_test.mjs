// The game is served from one place: its libraries and its fonts are its own copies, and no other server has to answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { vendorFiles, importsOf } from './make_vendor.mjs';
import { gameText, charsOf } from './game_text.mjs';

const at = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(at(f), 'utf8');
const walk = (d) => fs.readdirSync(at(d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const page = read('index.html'), map = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;

test('the libraries are the installed ones, byte for byte, and all the game imports of them is there', () => {
  const files = vendorFiles();
  assert.deepEqual(walk('assets/vendor').sort(), Object.keys(files).sort(), 'run: node tools/make_vendor.mjs');
  for (const [to, from] of Object.entries(files)) assert.ok(fs.readFileSync(at(to)).equals(fs.readFileSync(at(from))), `${to} is not ${from}: run node tools/make_vendor.mjs`);
  for (const [name, f] of [['three', 'build/three.module.js'], ['three/addons/', 'examples/jsm/'], ['@dimforge/rapier3d-compat', 'rapier.es.js']]) {
    const lib = name.replace('/addons/', ''), v = JSON.parse(read(`node_modules/${lib}/package.json`)).version;
    assert.equal(map[name], `./assets/vendor/${lib.replace('@dimforge/', '')}-${v}/${f}`, `${name} in the import map of index.html`);
  }
  // (what counts as an import: all of the ways the game and three write them)
  assert.deepEqual(importsOf("import * as A from 'a';\nimport {\n\tB,\n\tC\n} from './b.js';\nimport './c.js';\nexport { d } from \"d\";\nconst e = await import('e');\n// text 'from' here"), ['a', './b.js', './c.js', 'd', 'e']);
});

test('nothing the game starts with comes from another server', () => {
  const outside = (text) => [...text.matchAll(/https?:\/\/[^\s"'`)<>]+/g)].map((m) => m[0]).filter((u) => !/^http:\/\/(www\.w3\.org|localhost|\$\{)/.test(u));
  // The page: the online match server (asked when a match is), and the phone console of ?debug, that very file
  assert.deepEqual(outside(page), ['https://kaiju-nvvv.onrender.com', 'https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js']);
  assert.match(page, /s\.integrity = 'sha384-[\w+/]{64}'; s\.crossOrigin = 'anonymous';/);
  // The code: the spare for the texture unpacker, when our own does not arrive, and an example in a sentence
  // (and the links of the credits, which are followed only by whoever presses them: tools/credits_test.mjs)
  assert.deepEqual(walk('src').filter((f) => /\.(js|css)$/.test(f) && f !== 'src/creditsUI.js').flatMap((f) => outside(read(f)).map((u) => `${f} ${u}`)),
    ['src/city.js https://unpkg.com/three@0.160.0/examples/jsm/libs/basis/', 'src/online/ui.js https://your-server.onrender.com']);
  for (const f of ['assets/fonts/fonts.css', 'assets/fonts/fonts_rest.css']) assert.deepEqual(outside(read(f)), [], f);
});

// ---- the fonts (tools/make_fonts.py)
const codes = (text) => { const s = new Set(); for (const [, a, z] of text.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/g)) for (let c = parseInt(a, 16); c <= parseInt(z || a, 16); c++) s.add(c); return s; };
const faces = (f) => [...read(f).matchAll(/@font-face\{font-family:'([^']+)';font-weight:(\d+);font-display:swap;src:url\(([^)?]+)\?v=(\w{8})\) format\('woff2'\);unicode-range:([^}]+)\}/g)]
  .map(([, family, weight, file, v, range]) => ({ family, weight: +weight, file, v, chars: codes(range) }));
const main = faces('assets/fonts/fonts.css'), rest = faces('assets/fonts/fonts_rest.css'), all = [...main, ...rest];
const named = (s) => [...s].map((c) => `${c} U+${c.codePointAt(0).toString(16).toUpperCase()}`).join(', ');

test('every font file is there, and no character is in two files of a font', async () => {
  const { createHash } = await import('node:crypto');
  for (const f of ['fonts.css', 'fonts_rest.css']) assert.equal(faces('assets/fonts/' + f).length, read('assets/fonts/' + f).split('@font-face').length - 1, `${f}: a rule this test cannot read`);
  for (const f of all) assert.equal(createHash('sha1').update(fs.readFileSync(at('assets/fonts/' + f.file))).digest('hex').slice(0, 8), f.v, f.file);
  const there = walk('assets/fonts').filter((f) => f.endsWith('.woff2')).map((f) => f.slice(13));
  assert.deepEqual(there.sort(), [...new Set(all.map((f) => f.file))].sort());
  for (const key of new Set(all.map((f) => `${f.family} ${f.weight}`))) {
    const seen = new Map();
    for (const f of all) if (`${f.family} ${f.weight}` === key) for (const c of f.chars) { assert.ok(!seen.has(c), `${key}: U+${c.toString(16)} in ${seen.get(c)} and ${f.file}`); seen.set(c, f.file); }
  }
});

test("every character of the game's text is in the files that are fetched before the menu, in every face", () => {
  const { game, jaZh } = gameText(), css = read('assets/fonts/fonts.css');
  const none = codes(css.match(/not in Noto Sans JP[^*]*\*\//)[0]);
  const boot = read('src/intro.js').match(/const BOOT_TEXT = '([^']+)'/)[1];
  const wanted = [...read('src/intro.js').match(/const FONT_FACES = \[([\s\S]*?)\];/)[1].matchAll(/\['([^']+)', (\d+)\]/g)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual([...new Set(main.map((f) => `${f.family} ${f.weight}`))].sort(), wanted.sort(), 'the faces intro.js waits for are those of fonts.css');
  const inFont = (fam, file) => { const s = new Set(); for (const f of all) if (f.family === fam && f.weight === 400 && file(f)) for (const c of f.chars) s.add(c); return s; };
  const atBoot = (f) => main.includes(f) && [...boot].some((c) => f.chars.has(c.codePointAt(0)));
  const first = inFont('Noto Sans JP', atBoot), later = inFont('Noto Sans JP', (f) => main.includes(f));
  assert.equal(named([...game].filter((c) => !first.has(c.codePointAt(0)) && !none.has(c.codePointAt(0)) && c > '\u009f')), '', 'new characters: run python tools/make_fonts.py');
  assert.equal(named([...jaZh].filter((c) => !later.has(c.codePointAt(0)) && !none.has(c.codePointAt(0)))), '', 'new characters: run python tools/make_fonts.py');
  // (what the other fonts have of the game's text comes with their first files as well: nothing of it is left for a later piece)
  for (const fam of ['Reggae One', 'Bebas Neue']) { const late = inFont(fam, (f) => rest.includes(f)); assert.equal(named([...game, ...jaZh].filter((c) => late.has(c.codePointAt(0)))), '', fam); }
  for (const f of main) assert.equal(atBoot(f), !f.file.endsWith('/ja-zh.woff2'), f.file);
  assert.equal(main.reduce((n, f) => n + (f.weight === 400), 0), 10);
});

test('the brush font has every ornament that is set in it', async () => {
  const { MONSTERS } = await import('../src/monsters.js');
  const brush = new Set(main.filter((f) => f.family === 'Yuji Boku').flatMap((f) => [...f.chars]));
  const uses = walk('src').filter((f) => /\.(js|css)$/.test(f)).concat('index.html').flatMap((f) => read(f).split(/\r?\n/).filter((l) => /'Yuji Boku'/.test(l) && !/FONT_FACES|\['Yuji/.test(l)).map((l) => `${f} ${l.trim()}`));
  assert.ok(brush.has(0x20), 'the space: lines are set by the first font that names it');
  assert.equal(uses.length, 9, `a new use of the brush font: its text must be the game's own (tools/make_fonts.py)\n${uses.join('\n')}`);
  const set = Object.values(MONSTERS).map((m) => m.kanji).join('') + '怪獣敗北参戦操作王者';
  assert.equal(named([...charsOf(set)].filter((c) => !brush.has(c.codePointAt(0)))), '');
});
