"""What grows along Washington's streets: assets/levels/dc_greens.json.

  python tools/build_dc_greens.py layout.json survey_folder game.json low.json

The city's own street trees (each of its species), where the pavements before the houses have room for them, in their boxes; and the front
gardens of the rowhouses, a strip of green behind an iron fence, open where the stairs come down.
game.json, low.json: out of the running game: where the walls stand .55 and .15 over the ground (segs, four numbers a piece in hundredths of a unit).
Run after build_dc_lanes.py, build_dc_streets.py and build_dc_fronts.py. Units .2 u a metre, +X east, -Z north. Needs shapely, numpy.
Data: DC Open Data (OCTO, DDOT), CC BY 4.0; OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, os, re, sys, collections
import numpy as np
from shapely import affinity, make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); AS = os.path.join(ROOT, 'assets', 'levels')
load = lambda f: json.load(open(f, encoding='utf8'))
L, U, G, LOW = load(sys.argv[1]), sys.argv[2].rstrip('/') + '/', load(sys.argv[3]), load(sys.argv[4])
PK, ST, FR, LN = (load(f'{AS}/dc_{k}.json') for k in ('parks', 'streets', 'fronts', 'lanes'))
B = L['bounds']; inside = lambda x, z, p=1: B['minX'] + p < x < B['maxX'] - p and B['minZ'] + p < z < B['maxZ'] - p
rnd = lambda *a: (math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1

class Walls:
    C = 2.0
    def __init__(self, segs):
        self.S = np.array(segs, dtype=float).reshape(-1, 4) / 100; self.g = collections.defaultdict(list)
        for i, (a, b, c, d) in enumerate(self.S):
            for u in range(int(min(a, c) // self.C), int(max(a, c) // self.C) + 1):
                for v in range(int(min(b, d) // self.C), int(max(b, d) // self.C) + 1): self.g[(u, v)].append(i)
    def off(self, x, z, r):
        """How far the nearest wall is from (x, z), up to r."""
        I = [i for u in range(int((x - r) // self.C), int((x + r) // self.C) + 1) for v in range(int((z - r) // self.C), int((z + r) // self.C) + 1) for i in self.g.get((u, v), ())]
        if not I: return r
        s = self.S[I]; ex, ez = s[:, 2] - s[:, 0], s[:, 3] - s[:, 1]; t = np.clip(((x - s[:, 0]) * ex + (z - s[:, 1]) * ez) / np.maximum(ex * ex + ez * ez, 1e-9), 0, 1)
        return min(r, float(np.hypot(s[:, 0] + ex * t - x, s[:, 1] + ez * t - z).min()))
    def hit(self, x, z, dx, dz, far):
        best, seen = far, set()
        for k in range(int(far / 0.8) + 2):
            t = min(far, k * 0.8); key = (int((x + dx * t) // self.C), int((z + dz * t) // self.C))
            if key in seen or not self.g.get(key): continue
            seen.add(key); s = self.S[self.g[key]]; ex, ez = s[:, 2] - s[:, 0], s[:, 3] - s[:, 1]; det = dx * ez - dz * ex; ok = np.abs(det) > 1e-7; det = np.where(ok, det, 1)
            qx, qz = s[:, 0] - x, s[:, 1] - z; t1 = (qx * ez - qz * ex) / det; w = (qx * dz - qz * dx) / det; m = ok & (t1 > -0.02) & (w >= 0) & (w <= 1)
            if m.any(): best = min(best, float(t1[m].min()))
        return best if best < far else None
W, F = Walls(G['segs']), Walls(LOW['segs'])

# ---- the kerbs ----
roads = [r for r in L['roads'] if not r['expressway'] and r['kind'] != 'alley' and len(r['points']) > 1]
for r in roads: r['kerb'] = LN['lanes'].get(r['id'], {}).get('k') or r['width'] / 2; r['raised'] = r['kerb'] < r['width'] / 2
line = [LineString(r['points']) for r in roads]; rt = STRtree(line)
def on_lanes(x, z, more=0):
    p = Point(x, z); return any(line[j].distance(p) < roads[j]['kerb'] + more for j in rt.query(p.buffer(4.6)))
def crossing(x, z, me, d=1.9):
    """Too near a crossing: the crosswalk's end."""
    p = Point(x, z); return any(roads[j]['name'] != roads[me]['name'] and line[j].distance(p) < roads[j]['width'] / 2 + d for j in rt.query(p.buffer(6)))
CELL, took = 3.0, collections.defaultdict(list)
def take(x, z, r): took[(int(x // CELL), int(z // CELL))].append((x, z, r))
def room(x, z, r):
    i, j = int(x // CELL), int(z // CELL); return not any(math.hypot(x - a, z - b) < r + q for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b, q in took[(i + u, j + v)])
crowns = collections.defaultdict(list)
def alone(x, z, r):
    i, j = int(x // 4), int(z // 4); return not any(math.hypot(x - a, z - b) < r for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b in crowns[(i + u, j + v)])
def crown(x, z): crowns[(int(x // 4), int(z // 4))].append((x, z))
for l in PK['trees'].values():
    for i in range(0, len(l), 2): crown(l[i] / 10, l[i + 1] / 10)
SIZE = dict(shelter=0.95, bikes=0.85, twin=0.12, globe=0.12, arm=0.12, papers=0.4, planter=0.22, can=0.2)
for k, l in ST['at'].items():
    for i in range(0, len(l), 3): take(l[i] / 100, l[i + 1] / 100, SIZE.get(k.rstrip('^'), 0.14))
for p in ST['plates']: take(p[0] / 100, p[1] / 100, 0.12)

# ---- the street trees ----
def kind_of(n):
    n = n.lower()
    for k, rx in (('cherry', 'prunus|cherry|plum'), ('elm', 'ulmus|elm|zelkova'), ('holly', 'magnolia grandiflora|southern magnolia|ilex|holly|yew'), ('small', 'magnolia|cercis|redbud|cornus|dogwood|lagerstroemia|crape|crepe|malus|crab|amelanchier|serviceberry|pyrus|hawthorn|crataegus|syringa|lilac|maackia|goldenrain|fringe'),
                  ('pine', 'pinus|pine|cedr|cedar|spruce|juniper|cypress|taxodium|cryptomeria|arborvitae|metasequoia|redwood'), ('linden', 'tilia|linden|ginkgo|gleditsia|locust|carpinus|hornbeam|pear|liriodendron|tulip|liquidambar|sweet ?gum|nyssa|tupelo|birch|betula|celtis|hackberry')):
        if re.search(k and rx, n): return k
    return 'oak'
CROWN = dict(elm=2.0, oak=1.62, linden=1.12, cherry=1.24, small=0.74, pine=1.02, holly=0.84)
trees, boxes, left = collections.defaultdict(list), [], collections.Counter()
for t in load(U + 'dc_street_trees.json')['trees']:
    x, z = t[0], t[1]
    if not inside(x, z, 1.5): continue
    p, kind = Point(x, z), kind_of(f'{t[2]} {t[3]}')
    near = sorted((line[i].distance(p) - roads[i]['width'] / 2, int(i)) for i in rt.query(p.buffer(9))); q = None
    for d, i in near[:2]:
        if d > 3.2 or roads[i]['width'] < 4: continue
        r, l = roads[i], line[i]; k0 = l.project(p); off = r['kerb'] + 0.27
        for n in range(13):
            k = k0 + (n + 1) // 2 * 0.4 * (1 if n % 2 else -1)
            if k < 0.6 or k > l.length - 0.6: continue
            a, b = l.interpolate(k - 0.3), l.interpolate(k + 0.3); m = math.hypot(b.x - a.x, b.y - a.y) or 1; ux, uz = (b.x - a.x) / m, (b.y - a.y) / m; s = 1 if ux * (z - a.y) - uz * (x - a.x) >= 0 else -1
            c = l.interpolate(k); X, Z = c.x - uz * off * s, c.y + ux * off * s
            if not inside(X, Z, 1.5) or on_lanes(X, Z, 0.16) or crossing(X, Z, i) or not alone(X, Z, 2.7) or not room(X, Z, 0.2): continue
            w = W.off(X, Z, 2.2)
            if w < 0.42: continue
            q = (X, Z, w, math.atan2(uz * s, -ux * s), r['raised']); break
        if q: break
    if not q: left['no room'] += 1; continue
    X, Z, w, ry, up = q; s = min(1, max(0.5, (w + 0.4) / CROWN[kind]))
    if kind in ('oak', 'elm') and s < 0.62: kind, s = 'linden', min(1, max(0.55, (w + 0.35) / CROWN['linden']))
    crown(X, Z); take(X, Z, 0.26); trees[kind] += [round(X * 100), round(Z * 100), round(s * 100)]; boxes.append((round(X * 100), round(Z * 100), round(ry * 100), int(up)))

# ---- the gardens before the houses ----
H = [b for b in G['b'] if not b['br'] and 1.1 < b['h'] < 4.3 and re.match(r'(block_|fill_|b\d+$|$)', b['id'])]
def poly(b):
    hw, hd, c, s = b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0); return Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))])
P = [poly(b).buffer(0.35) for b in H]; T = STRtree(P); fronts = [(f[0], f[1], f[3] / 2 + 0.25) for f in FR['fronts']]
def quarter(x, z): return (x > 385 and z < 170 and z > -165) or (x < -200) or (x > 100 and x < 260 and z > 90)
gardens = []; STEP = 0.1
for i, (l, r) in enumerate(zip(line, roads)):
    m = l.interpolate(0.5, normalized=True)
    if r['width'] < 4 or not quarter(m.x, m.y): continue
    for s in (1, -1):
        run = []
        def shut():
            n = len(run)
            if n * STEP >= 0.55:
                parts = max(1, round(n * STEP / 1.35))
                for k in range(parts):
                    a, b = run[k * n // parts], run[min(n - 1, (k + 1) * n // parts)]
                    if math.dist(a[:2], b[:2]) < 0.4: continue
                    d = min(q[2] for q in run[k * n // parts:(k + 1) * n // parts + 1])
                    gardens.append([round(v * 100) for v in (a[0], a[1], b[0], b[1], d - 0.02)] + [s])
            run.clear()
        for k in range(int(l.length / STEP)):
            t = k * STEP; a, b = l.interpolate(max(0, t - 0.2)), l.interpolate(min(l.length, t + 0.2)); q = math.hypot(b.x - a.x, b.y - a.y) or 1; nx, nz = -(b.y - a.y) / q * s, (b.x - a.x) / q * s; c = l.interpolate(t); x, z = c.x + nx * r['kerb'], c.y + nz * r['kerb']
            d = F.hit(x, z, nx, nz, 3.2) if inside(x, z) and not crossing(x, z, i, 1.5) else None
            ok = d is not None and d > 1.1 and any(P[j].contains(Point(x + nx * (d + 0.1), z + nz * (d + 0.1))) for j in T.query(Point(x + nx * (d + 0.1), z + nz * (d + 0.1))))
            if ok:
                f = max(0.8, d - 0.62); X, Z = x + nx * f, z + nz * f; deep = d - f
                ok = not on_lanes(X, Z, 0.3) and room(X, Z, 0.1) and not any(math.hypot(X - u, Z - v) < w + 0.4 for u, v, w in fronts)
            if not ok or (run and (abs(run[-1][2] - deep) > 0.1 or math.dist(run[-1][:2], (X, Z)) > 0.2)): shut()
            if ok: run.append((X, Z, deep))
        shut()
# ---- the yards: what neither street nor house nor park has, in the quarters of rowhouses and of the low blocks of Southwest ----
FW = load(AS + '/dc_freeways.json')
def placed(l):
    if l.get('ring'):
        c, s = math.cos(l['rot']), math.sin(l['rot']); return make_valid(Polygon([(l['x'] + a * c + b * s, l['z'] - a * s + b * c) for a, b in l['ring']]))
    return affinity.translate(affinity.rotate(box(-l['w'] / 2, -l['d'] / 2, l['w'] / 2, l['d'] / 2), -l['rot'], origin=(0, 0), use_radians=True), l['x'], l['z'])
def unpack(a):
    o, x, z = [], 0, 0
    for i in range(0, len(a), 2): x += a[i]; z += a[i + 1]; o.append((x / 100, z / 100))
    return o
area = lambda p: make_valid(Polygon(unpack(p[0]), [unpack(h) for h in p[1:] if len(h) > 6]))
QUARTERS = [box(386, -160, 475.5, 165), box(100, 92, 262, 275), box(262, 60, 386, 165), box(-475, -200, -352, -128)]
bare = unary_union(QUARTERS)
cut = [LineString(r['points']).buffer(r['width'] / 2 + (1.17 if r['kind'] != 'alley' else 0.02), cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if len(r['points']) > 1]
cut += [placed(l).buffer(-0.04) for l in [*L['landmarks'], *L['buildings']]]
cut += [affinity.translate(affinity.rotate(box(-w / 2, -d / 2, w / 2, d / 2), -ry, origin=(0, 0), use_radians=True), x, z) for n, x, z, w, d, ry in (s[:6] for s in L['sites'])]
cut += [LineString([p[:2] for p in w['p']]).buffer(w['hw'] + 0.4, cap_style=2) for w in FW['ways']]
cut += [make_valid(Polygon(w['polygon'])).buffer(0.3) for w in L['water']] + [area(p) for p in PK['grass']] + [area(p) for l in PK['ground'].values() for p in l] + [make_valid(Polygon(p['polygon'])) for p in L['parks'] if p.get('polygon') and p.get('surface') == 'parking']
cut += [LineString([(f[0] - math.cos(f[2]) * f[3] / 2, f[1] + math.sin(f[2]) * f[3] / 2), (f[0] + math.cos(f[2]) * f[3] / 2, f[1] - math.sin(f[2]) * f[3] / 2)]).buffer(1.1, cap_style=2) for f in FR['fronts']]
bare = bare.difference(unary_union([c.intersection(bare.envelope) for c in cut])).buffer(-0.12).buffer(0.12, join_style=2).simplify(0.04)
def pack(ring):
    o, x, z = [], 0, 0
    for a, b in list(ring)[:-1]: a, b = round(a * 100), round(b * 100); o += [a - x, b - z]; x, z = a, b
    return o
yards = [[pack(p.exterior.coords), *[pack(h.coords) for h in p.interiors if Polygon(h).area > 0.05]] for p in (bare.geoms if hasattr(bare, 'geoms') else [bare]) if p.geom_type == 'Polygon' and p.area > 0.35]
out = dict(yards=yards, meta=dict(source='DC Open Data (OCTO / DDOT), CC BY 4.0, https://opendata.dc.gov; OpenStreetMap contributors, ODbL 1.0', by='tools/build_dc_greens.py',
    units='hundredths of a game unit (0.2 u a metre, +X east, -Z north); trees { kind: x, z, scale }; boxes x, z, turn (+z to the street), 1 on the higher pavement; gardens x0, z0, x1, z1 (along the fence), depth to the house, side of the line it lies on; yards: rings of grass [x, z, dx, dz, ..], the first the outline, the others its holes'),
    trees=trees, boxes=[v for b in boxes for v in b], gardens=[v for g in gardens for v in g])
json.dump(out, open(AS + '/dc_greens.json', 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
print({k: len(v) // 3 for k, v in trees.items()}, len(boxes), 'trees; left', dict(left), len(yards), 'yards', round(bare.area), 'uu', len(gardens), 'gardens', round(sum(math.dist(g[:2], g[2:4]) for g in gardens) / 100), 'u;', os.path.getsize(AS + '/dc_greens.json') // 1024, 'KB')
