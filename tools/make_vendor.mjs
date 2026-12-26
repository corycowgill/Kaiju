// Copies the libraries the game runs on, three.js and the physics engine, from node_modules to assets/vendor/, unchanged:
// the game serves them itself, so that no other company's server has to answer for it to start.
//
// usage: node tools/make_vendor.mjs     after npm install; again after changing a version in package.json or importing
//                                       a file of three's the game did not use before (npm test says so)
// The versions are in the folder names: a new one is a new address, which no browser has an old copy of. The page's import
// map (index.html) names the same folders.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (f) => path.join(REPO, f);
const version = (name) => JSON.parse(fs.readFileSync(at(`node_modules/${name}/package.json`), 'utf8')).version;
const walk = (d) => fs.readdirSync(at(d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
/** What a module imports, by name. */
export const importsOf = (text) => [...text.matchAll(/(?:^|[;\n}])\s*(?:import|export)\b(?:[^'"();]*?\bfrom)?\s*['"]([^'"\n]+)['"]|\bimport\(\s*['"]([^'"\n]+)['"]/g)].map((m) => m[1] || m[2]);

/** { 'assets/vendor/...': 'node_modules/...' }: every file of the libraries the game's modules reach, and the licences. */
export function vendorFiles() {
  const libs = { three: `assets/vendor/three-${version('three')}`, '@dimforge/rapier3d-compat': `assets/vendor/rapier3d-compat-${version('@dimforge/rapier3d-compat')}` };
  const files = {}, todo = [];
  const want = (name) => {
    if (name === 'three') todo.push(['three', 'build/three.module.js']);
    else if (name.startsWith('three/addons/')) todo.push(['three', 'examples/jsm/' + name.slice(13)]);
    else if (name === '@dimforge/rapier3d-compat') todo.push([name, 'rapier.es.js']);
    else throw new Error(`"${name}": a library tools/make_vendor.mjs does not know`);
  };
  for (const f of walk('src').filter((n) => n.endsWith('.js'))) for (const n of importsOf(fs.readFileSync(at(f), 'utf8'))) if (!/^\.{1,2}\//.test(n)) want(n);
  while (todo.length) {
    const [lib, f] = todo.pop(), to = `${libs[lib]}/${f}`;
    if (files[to]) continue;
    files[to] = `node_modules/${lib}/${f}`;
    for (const n of importsOf(fs.readFileSync(at(files[to]), 'utf8'))) if (/^\.{1,2}\//.test(n)) todo.push([lib, path.posix.join(path.posix.dirname(f), n)]); else want(n);
  }
  for (const [lib, dir] of Object.entries(libs)) files[`${dir}/LICENSE`] = `node_modules/${lib}/LICENSE`;
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const files = vendorFiles();
  // (what is there and no longer used goes: the folder holds nothing but these copies)
  if (fs.existsSync(at('assets/vendor'))) for (const f of walk('assets/vendor')) if (!files[f]) { fs.unlinkSync(at(f)); console.log('gone: ' + f); }
  for (const [to, from] of Object.entries(files)) { fs.mkdirSync(path.dirname(at(to)), { recursive: true }); fs.copyFileSync(at(from), at(to)); }
  console.log(`${Object.keys(files).length} files, ${(Object.keys(files).reduce((n, f) => n + fs.statSync(at(f)).size, 0) / 1e6).toFixed(2)} MB in assets/vendor`);
}
