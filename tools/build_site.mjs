// Put together the folder that is published: everything a player's browser can ask for, and nothing else.
// The files are copied as they are, so the game plays the same from it as from the repo. Only the game's own code goes without
// its comments and indentation (tools/lean_code.mjs: the same program word for word, a quarter less to download).
//
// usage: node --expose-internals tools/build_site.mjs [out-folder]     default: _site, a new or empty folder   (no npm install
//        needed; without --expose-internals the code is copied as it is too)
//        node tools/build_site.mjs --list           only say what goes in and what stays out
//
// What stays out, and why no browser asks for it:
//   - what is not index.html, favicon.ico, src/ or assets/ (tools, art sources, docs, the online server)
//   - Blender files, and the stand-in map layouts some cities were first built on
//   - the original of a model that has a compressed copy (assets/ktx2/, computers) AND is not needed by phones either:
//     they have a copy of their own (assets/m/), or the model is a building only computers show (desktopOnly in the
//     src/levels/*_heroes.js lists). An original that is not provably one of these goes in.
// The testing options ?ktx2=0 and ?mtex=full ask for those originals: they need the whole repo, not this folder.
//
// Then it checks its own work, and leaves with an error (nothing is published) if anything is missing or altered.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { importsOf } from './make_vendor.mjs';
import { canLean, leanCode } from './lean_code.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIMIT_MB = 950; // GitHub Pages takes 1 GB: stop well before it
const data = (f) => import(pathToFileURL(path.join(REPO, f)).href);

/** A file as it is published. */
const published = (f) => { const b = fs.readFileSync(path.join(REPO, f)); return canLean() && /^src\/.+\.js$/.test(f) ? Buffer.from(leanCode(b.toString('utf8'))) : b; };

/** What is published and what is left out, by name. Files git ignores are neither. */
export async function siteFiles(files = null) {
  files ??= execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: REPO, maxBuffer: 1 << 28 })
    .toString('utf8').split('\0').filter((f) => f && fs.existsSync(path.join(REPO, f))).sort();
  const [{ KTX2_VARIANTS }, { MOBILE_VARIANTS }] = await Promise.all([data('src/ktx2Assets.js'), data('src/mobileAssets.js')]);
  const computersOnly = new Set(), shared = new Set();
  for (const f of files.filter((n) => /^src\/levels\/[a-z]+_heroes\.js$/.test(n))) {
    const city = path.basename(f).split('_')[0];
    for (const h of Object.values(await data(f)).filter(Array.isArray).flat()) (h.desktopOnly === true ? computersOnly : shared).add(`buildings/${city}/${h.file}`);
  }
  const spare = (rel) => KTX2_VARIANTS.has(rel) && (MOBILE_VARIANTS.has(rel)
    || (computersOnly.has(rel.replace(/_lod1\.glb$/, '.glb')) && !shared.has(rel.replace(/_lod1\.glb$/, '.glb'))));
  const site = [], out = { 'not part of the game': [], 'Blender files and stand-in layouts': [], 'originals of compressed models': [] };
  for (const f of files) {
    if (!/^(index\.html|favicon\.ico|src\/.+|assets\/.+)$/.test(f)) out['not part of the game'].push(f);
    else if (/\.blend$|^assets\/levels\/\w+_layout_placeholder\.json$/.test(f)) out['Blender files and stand-in layouts'].push(f);
    else if (f.startsWith('assets/') && spare(f.slice(7))) out['originals of compressed models'].push(f);
    else site.push(f);
  }
  return { site, out };
}

/** Everything the game's own lists and models name, held against what is published. Returns what is wrong, as text. */
export async function siteFaults(site, root = REPO) {
  const have = new Set(site), bad = [], at = (f) => path.join(root, f);
  const [{ KTX2_VARIANTS }, { MOBILE_VARIANTS }, { ASSET_HASHES }] = await Promise.all([data('src/ktx2Assets.js'), data('src/mobileAssets.js'), data('src/assetManifest.js')]);
  for (const v of KTX2_VARIANTS) if (!have.has(`assets/ktx2/${v}`)) bad.push(`assets/ktx2/${v}: on the list for computers, not in the site`);
  for (const v of MOBILE_VARIANTS) if (!have.has(`assets/m/${v}`)) bad.push(`assets/m/${v}: on the list for phones, not in the site`);
  for (const f of Object.keys(ASSET_HASHES)) {
    const rel = f.replace(/^assets\/(ktx2\/|m\/)?/, '');
    if (!have.has(f) && !(f === `assets/${rel}` && KTX2_VARIANTS.has(rel))) bad.push(`${f}: a model the game knows, not in the site`);
  }
  for (const f of site) {
    if (!f.endsWith('.glb')) continue;
    const b = fs.readFileSync(at(f));
    if (crypto.createHash('sha1').update(b).digest('hex').slice(0, 10) !== ASSET_HASHES[f]) bad.push(`${f}: not the file src/assetManifest.js was made for (run tools/make_asset_manifest.mjs)`);
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
    for (const { uri } of [...(j.images || []), ...(j.buffers || [])]) if (uri && !uri.startsWith('data:')) {
      const part = path.posix.join(path.posix.dirname(f), decodeURIComponent(uri.replace(/[?#].*$/, '')));
      if (!have.has(part)) bad.push(`${part}: a picture ${f} asks for, not in the site`);
    }
  }
  const page = fs.readFileSync(at('index.html'), 'utf8'), map = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  for (const u of Object.values(map)) if (!u.endsWith('/') && !have.has(u.replace(/^\.\/|\?.*$/g, ''))) bad.push(`${u}: in the page's import map, not in the site`);
  for (const [, u] of page.matchAll(/["'(](?:\.\/)?((?:assets|src)\/[\w./@-]+\.\w+)(?=["')?#])/g)) if (!have.has(u)) bad.push(`${u}: named in index.html, not in the site`);
  // The modules, the libraries' too: what each imports is in the site, by the page's import map, and from nowhere else
  for (const f of site) {
    if (!/^(src|assets\/vendor)\/.*\.js$/.test(f)) continue;
    for (const n of importsOf(fs.readFileSync(at(f), 'utf8'))) {
      const dir = Object.keys(map).find((k) => k.endsWith('/') && n.startsWith(k));
      const to = /^\.{1,2}\//.test(n) ? path.posix.join(path.posix.dirname(f), n) : map[n] || (dir ? map[dir] + n.slice(dir.length) : n);
      if (!have.has(to.replace(/^\.\/|\?.*$/g, ''))) bad.push(`${f} imports ${n} (${to}): not in the site`);
    }
  }
  for (const f of site) if (/^assets\/fonts\/.*\.css$/.test(f)) for (const [, u] of fs.readFileSync(at(f), 'utf8').matchAll(/url\(([^)?]+)/g)) if (!have.has(`assets/fonts/${u}`)) bad.push(`assets/fonts/${u}: a font ${f} names, not in the site`);
  for (const f of ['assets/basis/basis_transcoder.js', 'assets/basis/basis_transcoder.wasm']) if (!have.has(f)) bad.push(`${f}: unpacks the computers' textures, not in the site`);
  return bad;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = process.argv.includes('--list'), OUT = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(REPO, '_site'));
  const { site, out } = await siteFiles(), size = (l) => l.reduce((n, f) => n + fs.statSync(path.join(REPO, f)).size, 0) / 1e6;
  const line = (n, l) => console.log(`  ${size(l).toFixed(1).padStart(7)} MB ${String(l.length).padStart(7)} files  ${n}`);
  console.log('left out:'); for (const [why, l] of Object.entries(out)) line(why, l);
  console.log('published:'); line('index.html, favicon.ico, src/, assets/', site);
  let bad = [];
  if (!only) {
    // (it only ever writes, and only to a new or empty folder: it deletes nothing)
    if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) { console.error(`${OUT} has files in it: name a new folder`); process.exit(1); }
    for (const f of site) { const to = path.join(OUT, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, published(f)); }
    fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
    for (const f of site) if (!fs.readFileSync(path.join(OUT, f)).equals(published(f))) bad.push(`${f}: the copy differs`);
    const code = site.filter((f) => /^src\/.+\.js$/.test(f)), kb = (root) => code.reduce((n, f) => n + zlib.gzipSync(fs.readFileSync(path.join(root, f))).length, 0) / 1000;
    console.log(canLean() ? `the game's code on the line: ${kb(OUT).toFixed(0)} KB, ${kb(REPO).toFixed(0)} with its comments` : 'the code is copied with its comments (start this with node --expose-internals)');
  }
  bad = bad.concat(await siteFaults(site, only ? REPO : OUT));
  if (size(site) > LIMIT_MB) bad.push(`${size(site).toFixed(0)} MB: over ${LIMIT_MB} MB, and GitHub Pages takes 1,000`);
  for (const b of bad.slice(0, 40)) console.error('  ! ' + b);
  if (bad.length) { console.error(`${bad.length} faults: not fit to publish`); process.exit(1); }
  console.log(only ? 'nothing the game names is missing' : `written to ${OUT}: every copy true to its source, nothing the game names is missing`);
}
