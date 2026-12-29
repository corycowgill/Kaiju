// The code as it is published: without its comments and indentation, which are a quarter of it on the line. Nothing else is
// touched: no name is changed and no line is joined to another, so an error still says which function it was in. Each file is
// read again afterwards and must be the same program, word for word; one that is not, or cannot be read, is published as it is.
// The reader is the one Node itself carries (no npm install needed): node --expose-internals.
import { createRequire } from 'node:module';

let acorn = null;
try { acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn'); } catch { /* not started with --expose-internals */ }
export const canLean = () => !!acorn;

const read = (src, onComment) => {
  const out = [];
  acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', onComment, onToken: (t) => out.push(t) }); // (parsed, not only cut into words: what a / means depends on it)
  return out;
};
const words = (l) => l.map((t) => `${t.type.label}|${typeof t.value === 'object' && t.value ? `${t.value.pattern}/${t.value.flags}` : t.value}`);

/** The same program without comments and indentation; the source as it was if that cannot be told. */
export function leanCode(src) {
  if (!acorn) return src;
  try {
    const cut = [], tokens = read(src, (block, text, a, b) => { cut.push([a, b, /\n/.test(text) ? '\n' : ' ']); });
    if (cut.some(([a, b]) => /@license|@preserve|copyright/i.test(src.slice(a, b)))) return src; // (somebody else's: as it came)
    let s = '', at = 0;
    for (const [a, b, put] of cut) { s += src.slice(at, a) + put; at = b; }
    s += src.slice(at);
    // (indentation and empty lines, but not inside a text that runs over several lines: a shader's # lines, a page's markup)
    const texts = read(s, null).filter((t) => t.type.label === 'template' || t.type.label === 'string').map((t) => [t.start, t.end]).filter(([a, b]) => s.slice(a, b).includes('\n'));
    let k = 0;
    s = s.replace(/[ \t\r]*\n[ \t\r\n]*/g, (m, i) => {
      while (k < texts.length && texts[k][1] <= i) k++;
      const t = texts[k];
      return t && i + m.length > t[0] && i < t[1] ? m : '\n';
    });
    const a = words(tokens), b = words(read(s, null));
    return a.length === b.length && a.every((w, i) => w === b[i]) ? s : src;
  } catch { return src; }
}
