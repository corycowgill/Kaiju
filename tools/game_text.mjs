// Every character the game's own text can show, for the font files (tools/make_fonts.py makes them, tools/hosting_test.mjs checks them).
//   game:  index.html, the style sheets and the code (the ornaments in Japanese among it), and the texts in English, Spanish and French
//   jaZh:  what only the Japanese and Chinese texts add
// usage: node tools/game_text.mjs    prints both as JSON
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NAMED = { nbsp: 0xa0, middot: 0xb7, times: 0xd7, hellip: 0x2026, mdash: 0x2014, ndash: 0x2013, larr: 0x2190, uarr: 0x2191, rarr: 0x2192, darr: 0x2193, bull: 0x2022, laquo: 0xab, raquo: 0xbb, lsaquo: 0x2039, rsaquo: 0x203a, lsquo: 0x2018, rsquo: 0x2019, ldquo: 0x201c, rdquo: 0x201d, copy: 0xa9, reg: 0xae, trade: 0x2122, deg: 0xb0, amp: 0x26, lt: 0x3c, gt: 0x3e, quot: 0x22, apos: 0x27 };
const chr = (n) => (n > 0x7e && n < 0x110000 ? String.fromCodePoint(n) : '');

/** The characters of a file's text, also those written as codes: \u6557, \u{1f525}, a style sheet's '\6557', &#8594;, &rarr; */
export function charsOf(text) {
  const all = new Set();
  const add = (s) => { for (const c of s) if (c.codePointAt(0) > 0x7e) all.add(c); };
  add(text);
  for (const [, a, b] of text.matchAll(/\\u(?:\{([\da-f]+)\}|([\da-f]{4}))/gi)) add(chr(parseInt(a || b, 16)));
  for (const [, a] of text.matchAll(/\\([\da-f]{4,6})/gi)) add(chr(parseInt(a, 16)));
  for (const [, a, b] of text.matchAll(/&#(?:x([\da-f]+)|(\d+));/gi)) add(chr(a ? parseInt(a, 16) : +b));
  for (const [e, name] of text.matchAll(/&([a-zA-Z]{2,8});/g)) {
    if (!NAMED[name]) throw new Error(`${e}: a character by name that tools/game_text.mjs does not know`);
    add(chr(NAMED[name]));
  }
  return all;
}

export function gameText(root = REPO) {
  const files = ['index.html', ...fs.readdirSync(path.join(root, 'src'), { recursive: true }).map((f) => 'src/' + String(f).replaceAll('\\', '/')).filter((f) => /\.(js|css|html)$/.test(f))].sort();
  const game = new Set(), jaZh = new Set();
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    if (!f.startsWith('src/locales/')) { for (const c of charsOf(text)) game.add(c); continue; }
    // (a table: English | es | fr | ja | zh-CN, or for the trophies: id | four names | four descriptions)
    for (const row of text.split('\n')) {
      const cells = row.split('|');
      cells.forEach((cell, i) => { const eastern = cells.length === 5 ? i > 2 : cells.length === 9 && (i === 3 || i === 4 || i > 6); for (const c of charsOf(cell)) (eastern ? jaZh : game).add(c); });
    }
  }
  for (const c of game) jaZh.delete(c);
  const line = (s) => [...s].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');
  return { game: line(game), jaZh: line(jaZh) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.stdout.write(JSON.stringify(gameText()));
