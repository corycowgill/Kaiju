// The ground gives way: what the game asks for when something heavy lands. One GroundDamage a city (world.ground).
//
// landing(), crater(), trench(), sag() and press() say what struck and how hard; here it is settled whether the ground can
// take it (a roof, water, a pier's deck, a tunnel's roof cannot), what stands near and holds it (the houses still up), and the
// field is stamped (groundField.js). groundView.js draws it; heightAt() is where everything that stands on the street asks.
//
// A blow is written just before the next picture is drawn, not in the call: by then the same blow has brought down what it
// brings down, and the walls left are the ones that hold. And a house that falls later frees its lot: the blows of the last
// minutes that reach it are run again there (freed()).
import { GroundField, KIND, bowl, landing, sag, press, isBlocked, isHard } from './groundField.js';
import { GroundView, linkEarth } from './groundView.js';
import { GroundBake } from './groundBake.js';
import { readGround, sweep } from './groundSurface.js';
import { GroundCracks } from './groundCracks.js';
import { GroundPools } from './groundPools.js';
import { soleMask, FAINT, SOLE_PX } from './kaijuFeet.js';
import { lookSunDir } from './look.js';
import { isMobile, Q_LOW } from './quality.js';

const TILES = (isMobile ? 26 : Q_LOW ? 42 : 64) ** 2;
const AGAIN = [1, 1.3, 1.48, 1.56], WIDER = [1, 1.1, 1.16, 1.2]; // how much deeper and wider a second, third, fourth blow in one place makes it; then it stays
const KEPT = 60;            // blows remembered, to be run again on a lot that comes free
let _rehearsed = false;
let _field = null, _view = null; // (kept from city to city: some 24 MB, and the shaders with them)

export class GroundDamage {
  constructor(scene, world, skip = null) {
    this.world = world; this.scene = scene;
    const t0 = performance.now();
    this.surface = readGround(scene, world, skip, isMobile);
    this.readMs = performance.now() - t0;
    if (!_field) { _field = new GroundField({ tiles: TILES }); _view = new GroundView(_field); }
    world.fellHooks?.push((x, z, rad) => this.surface.low?.touch(x, z, rad));
    _field.surface = this.surface; _field.clear();
    this.field = _field; this.view = _view; _field.keep = isMobile ? 240 : Q_LOW ? 1000 : 2000; // (some 40 tiles a tower, 6 KB each: the film goes back over many towers)
    _view.world = world; _view.attach(scene); _view.tones(null, world.winter);
    _view.bake?.dispose(); _view.bake = new GroundBake(this.surface.sheets);
    this.cracks = new GroundCracks(scene, this.surface, world.isWater);
    this.pools = new GroundPools(scene, world, this);
    this.clear();
  }
  /** With the first shaders the game links, before there is a city. */
  static link(renderer) { linkEarth(renderer); }
  /** Whole again (a run that begins anew in the same city). */
  clear() { this.field.clear(); this.surface.low?.reset(); this.cracks.clear(); this.pools.clear(); this.asked = []; this.blows = []; this.places = []; this.stir = []; this.seed = 1; }
  /** Behind the loading screen: what would be linked, made or measured with the first blow. */
  warm(renderer) {
    const p = this.world.spawn || { x: 0, z: 0 };
    _view.warm(renderer); _view.bake.warm(renderer, p.x, p.z);
    _view.tones(_view.bake.means(renderer, this.surface), this.world.winter);
    sweep();
    this._rehearse();
  }
  /** A few blows on a small field of their own: the browser compiles this code as it is first used, and that was 10 ms of the frame
   *  the first stomp landed in, and of the first step on a lawn (so the soles come first). */
  _rehearse() {
    if (_rehearsed) return; _rehearsed = true;
    const F = new GroundField({ tiles: 120, surface: { at: (x) => (x > 0 ? KIND.PAVING : KIND.GRASS), clear: () => 9 } }), walls = [[30, 0, 1, 0, 4, 4]], sole = soleMask({ key: 'rehearsal', side: 0, L: 6.6, W: 5.8, half: 7, press: Float32Array.from({ length: SOLE_PX ** 2 }, (_, o) => +(Math.hypot(o % SOLE_PX - SOLE_PX / 2, Math.floor(o / SOLE_PX) - SOLE_PX / 2) < SOLE_PX / 4)) });
    F.sun = lookSunDir();
    for (let k = 0, t0 = performance.now(); k < 8 && performance.now() - t0 < 30; k++) { F.now = k; F.stamp(press({ x: -9 * k, z: 30, yaw: k, L: 6.6, W: 5.8, depth: 0.5 / FAINT, mask: sole })); F.run(1000); }
    for (let k = 0, t0 = performance.now(); k < 8 && performance.now() - t0 < 60; k++) {
      F.clear(); F.now = k;
      F.stamp(landing({ feet: [{ x: -7, z: k, yaw: 0.2, L: 6.6, W: 5.8, r: 6 }, { x: 8, z: k, yaw: -0.2, L: 6.6, W: 5.8, r: 6 }], depth: 1.5, seed: k + 1 }), { walls });
      F.stamp(bowl({ x: 9, z: 9, r: 4, depth: 0.8, seed: k + 1 }), { walls, later: true }); F.stamp(sag({ x: 0, z: -4, W: 9, D: 7, rot: 0.4, depth: 0.9, wide: 6, seed: k + 1 }), { walls, later: true });
      F.run(1000); F.heightAt(1, k); F.restAt(-3, k);
    }
  }
  /** Just before a picture is drawn (game.js): what was asked for since the last one is written. */
  prepare(renderer, camera) {
    const F = this.field;
    F.now = this.world.time; F.sun = lookSunDir();
    // (first as it lies now: an online guest's clock can have been put back behind the last blow here, and one written on a tile
    // that is put by would go with it. So it waits those few ms; and so does a blow whose time is still to come, a body on its way down)
    F.rewind(F.now);
    if (F.wound === F.was.length && this.asked.length) { let n = 0; for (const q of this.asked) if (q.o.t > F.now) this.asked[n++] = q; else this._write(q); this.asked.length = n; }
    _view.prepare(renderer, camera); this.cracks.frame(F.now); this.pools.frame();
    // (what stands low on the street and is part of a large mesh: it goes down with what it stands on)
    const S = this.surface, low = S.low;
    if (F.count && low) { for (const p of F.dirty) low.stir(F, p); low.run(F, F.now); }
    S.follow();
  }
  heightAt(x, z) { const F = this.field; if (!F.count) return 0; F.now = this.world.time; return F.heightAt(x, z); }
  kindAt(x, z) { return this.surface.at(x, z); }
  /** Can the ground be broken here? */
  solid(x, z, r = 1) { return !isBlocked(this.surface.at(x, z)) && this.surface.clear(x, z) > r * 0.25; }
  /** The standing buildings that reach within r of (x, z), as boxes the field keeps clear of. */
  walls(x, z, r, but = null) {
    const out = [], grid = this.world.buildingGrid;
    if (!grid) return out;
    grid.forEachNear(x, z, r + Math.max(grid.maxHalfX, grid.maxHalfZ), (b) => {
      if (b.destroyed || b === but || !(b.h > 0.6)) return;
      const o = b.obb, hw = o ? o.hw : b.w / 2, hd = o ? o.hd : b.d / 2;
      if (Math.abs(b.x - x) > r + b.w / 2 + 1 || Math.abs(b.z - z) > r + b.d / 2 + 1) return;
      out.push([b.x, b.z, o ? o.c : 1, o ? o.s : 0, hw, hd]);
    });
    return out;
  }
  _write({ shape, o, only }) {
    const R = Math.max(shape.x1 - shape.x0, shape.z1 - shape.z0) / 2, x = (shape.x0 + shape.x1) / 2, z = (shape.z0 + shape.z1) / 2;
    const job = this.field.stamp(shape, { walls: this.walls(x, z, R, o.but), burnt: o.burnt, speed: o.speed, t: only ? this.world.time : o.t, only, later: !o.now, spread: true });
    if (!shape.soft) this.stir.push({ x0: shape.x0, x1: shape.x1, z0: shape.z0, z1: shape.z1, until: job.t + R * 1.5 / job.speed + 0.5, job });
    if (o.star && !only) for (const [a, b, r] of o.star) this.cracks.add(a, b, r, o.t, Math.min(1, 0.45 + 0.35 * shape.depth), shape.seed);
  }
  /** Where the ground is on the move, as boxes { x0, x1, z0, z1 }: what lies there goes down with it (city.js _lieDown). Each is
   *  given until a little after it has come to rest. */
  stirring() {
    const L = this.stir, now = this.world.time;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i], j = q.job; if (j.i < j.tiles.length) q.until = Math.max(q.until, now + 0.6); else if (now > q.until) L.splice(i, 1); }
    return L;
  }
  /** How the ground lies within r of (x, z), as a number: the same while nothing moves there, -1 while it does (groundField.js). */
  state(x, z, r) { const F = this.field; if (!F.count) return 0; F.now = this.world.time; return F.state(x - r, z - r, x + r, z + r); }
  _ask(shape, o) {
    const q = { shape, o: { t: this.world.time, ...o } };
    this.asked.push(q);
    if (!shape.soft) { this.blows.push(q); if (this.blows.length > KEPT) this.blows.shift(); }
    return shape;
  }
  /** Has something come down here before? How much deeper and wider this time; null: it can go no deeper. */
  _again(x, z, r) {
    for (const p of this.places) if (Math.hypot(p.x - x, p.z - z) < 0.35 * p.r) { if (++p.n >= AGAIN.length) { p.n = AGAIN.length; return null; } return { deep: AGAIN[p.n], wide: WIDER[p.n] }; }
    this.places.push({ x, z, r, n: 0 }); if (this.places.length > 200) this.places.shift();
    return { deep: 1, wide: 1 };
  }
  /** Something heavy came down at (x, z): a bowl, r to the crest of its rim, depth deep. o: { burnt, rim, reach, speed, but }. Null if the ground there cannot give. */
  crater(x, z, r, depth, o = {}) {
    if (!this.solid(x, z, 0.5)) return null;
    const k = this._again(x, z, r);
    return k && this._ask(bowl({ x, z, seed: this.seed++ % 97 + 1, ...o, r: r * k.wide, depth: depth * k.deep }), { now: true, star: k.deep < 1.4 ? [[x, z, r]] : null, ...o });
  }
  /** A kaiju lands on its feet: [{ x, z, yaw, L, W }] (each sole's middle, the way its toes point, its size). Null if no foot is on ground that gives. */
  landing(feet, depth, o = {}) {
    const on = feet.filter((f) => this.solid(f.x, f.z, 0.5));
    if (!on.length) return null;
    const k = this._again(on[0].x, on[0].z, on[0].r || on[0].L);
    const wide = (f) => f.r || Math.min(8, Math.max(4.5, 0.95 * f.L));
    return k && this._ask(landing({ seed: this.seed++ % 97 + 1, ...o, feet: on.map((f) => ({ ...f, r: wide(f) * k.wide })), depth: depth * k.deep }), { now: true, star: k.deep < 1.4 ? on.map((f) => [f.x, f.z, wide(f)]) : null, ...o });
  }
  /** Something long came down from (x0, z0) to (x1, z1): a furrow, half-width r; grow: 0 as deep all along .. 1 from nothing. */
  trench(x0, z0, x1, z1, r, depth, o = {}) {
    const long = Math.hypot(x1 - x0, z1 - z0) || 1;
    return this._ask(bowl({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r, depth, long, ax: (x1 - x0) / long, az: (z1 - z0) / long, seed: this.seed++ % 97 + 1, reach: 1.6, rim: depth * 0.3, ...o }), o);
  }
  /** A building of w x d came down on its lot, its heap reaching `heap` u past the walls: the lot goes down, and the street round it
   *  breaks and sags toward it. o.speed: how fast that runs out (u/s); o.arms: how many cracks run on from it; o.seed: its pattern. */
  sag(x, z, w, d, rot, depth, wide, o = {}) {
    return this._ask(sag({ x, z, W: w, D: d, rot, depth, wide, heap: o.heap ?? 1, seed: o.seed ?? this.seed++ % 97 + 1, arms: o.arms ?? 7, plan: o.plan }), { speed: 6, ...o });
  }
  /** Dents that what falls leaves (groundWeight.js): worked out from what lay there already, so not deepened here, nor run again. */
  dent(shape, o = {}) { this.asked.push({ shape, o: { t: this.world.time, ...o } }); return shape; }
  /** A sole pressed into soft ground (grass, earth, sand); hard ground is left as it is. See groundField.js press. */
  press(o) { return this.solid(o.x, o.z, 0.5) ? this._ask(press(o), { now: true, speed: 60 }) : null; }
  /** A building is gone: blows that had reached it reach over its lot now. */
  freed(b) {
    const o = b.obb, hw = o ? o.hw : b.w / 2, hd = o ? o.hd : b.d / 2, R = Math.hypot(hw, hd) + 2.5, only = [b.x, b.z, o ? o.c : 1, o ? o.s : 0, hw, hd];
    for (const q of this.blows) {
      const s = q.shape;
      if (this.asked.includes(q)) continue; // (not written yet: its walls are still to be taken)
      if (s.x0 > b.x + R || s.x1 < b.x - R || s.z0 > b.z + R || s.z1 < b.z - R || this.world.time - q.o.t > 240 || this.asked.length > 60) continue;
      this.asked.push({ shape: s, o: { ...q.o, now: false, speed: 200 }, only });
    }
  }
}
export { KIND, isHard, isBlocked };
