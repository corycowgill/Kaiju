"""Washington's parks, squares and gardens as surveyed: assets/levels/dc_parks.json.

  node tools/dump_dc_layout.mjs layout.json
  python tools/build_dc_parks.py layout.json survey_folder [--plot out.png x0 z0 x1 z1 pixels]..

layout.json: the city as the game lays it (its streets are wider than life: the ground is cut to them). survey_folder: OpenStreetMap
extracts by kind (parks, plazas, paths, barriers, furniture, trees .json: { kind: [{ id, pts, tags.. }] }, in the layout's units) and the
District's trees and lamps (dc_street_trees, dc_street_lights, dc_piers .json). No surface of the upper layer overlaps another. Needs shapely.
Data: OpenStreetMap contributors, ODbL 1.0; DC Open Data (OCTO, DDOT), CC BY 4.0.
"""
import json, math, sys, os, collections
from shapely.geometry import Polygon, LineString, Point, box, MultiPoint
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid, affinity
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dc_parks_plan as plan

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = [a for a in sys.argv[1:]]
load = lambda f: json.load(open(f, encoding='utf8'))
L, U = load(A[0]), A[1].rstrip('/') + '/'
PK, PZ, PA, BA, FU, TR = (load(U + n + '.json') for n in ('parks', 'plazas', 'paths', 'barriers', 'furniture', 'trees'))
B = L['bounds']; MAP = box(B['minX'], B['minZ'], B['maxX'], B['maxZ'])

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def clean(g): return unary_union(polys(make_valid(g)))
def lines(g): return [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and not q.is_empty]
def area(e): p = e['pts']; return clean(Polygon(p)) if len(p) > 3 and math.dist(p[0], p[-1]) < 0.05 else None
def areas(D, *kinds, **o): return [a for k in kinds for e in D.get(k, []) for a in [area(e)] if a is not None and a.area > o.get('least', 0.02) and a.area < o.get('most', 1e9)]
U_ = lambda l: unary_union([x for x in l if x is not None and not x.is_empty])
def grown(P, by):
    f = lambda a, b: (b[0] + (b[0] - a[0]) / (math.dist(a, b) or 1) * by, b[1] + (b[1] - a[1]) / (math.dist(a, b) or 1) * by)
    return [f(P[1], P[0]), *P[1:-1], f(P[-2], P[-1])]
shape = lambda q: q if hasattr(q, 'geom_type') else Polygon(q)
ground = lambda t: t.get('tunnel') not in ('yes', 'building_passage', 'covered') and t.get('covered') != 'yes' and not str(t.get('layer', '0')).startswith('-') and t.get('indoor') != 'yes'

# ---- streets, water, buildings ----
SIDE = 1.2
street = U_([LineString(grown(r['points'], SIDE)).buffer(r['width'] / 2 + SIDE, cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if r['kind'] != 'alley' and not r['expressway'] and r['id'] not in plan.NO_CARS])
alley = U_([LineString(r['points']).buffer(r['width'] / 2 + 0.1, cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if r['kind'] == 'alley' and r['id'] not in plan.NO_CARS])
# (the freeways as they stand on their piers, tools/build_dc_freeways.py: nothing of a park lies or grows under one)
FW = [LineString([p[:2] for p in w['p']]).buffer(w['hw'] + 0.2, cap_style=2, join_style=2, mitre_limit=2) for w in load(os.path.join(ROOT, 'assets', 'levels', 'dc_freeways.json'))['ways']]
alley = U_([alley, *FW])
roads = clean(U_([street, alley]))
def placed(l):
    if l.get('ring'):
        c, s = math.cos(l['rot']), math.sin(l['rot']); return clean(Polygon([(l['x'] + a * c + b * s, l['z'] - a * s + b * c) for a, b in l['ring']]))
    return affinity.translate(affinity.rotate(box(-l['w'] / 2, -l['d'] / 2, l['w'] / 2, l['d'] / 2), -l['rot'], origin=(0, 0), use_radians=True), l['x'], l['z'])
stands = {l['id']: placed(l) for l in L['landmarks'] if l['id'] not in plan.OPEN}
built = U_([*stands.values(), *[placed(b) for b in L['buildings']]])
river = U_([clean(Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 3])) for w in L['water'] if w['kind'] != 'pond'])
pond = clean(U_([*[clean(Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 3])) for w in L['water'] if w['kind'] == 'pond' and w.get('id') not in plan.DRY], *areas({'f': [e for e in PZ['fountain'] if e['id'] not in plan.DRY]}, 'f'), *[a for a in areas(PK, 'water', most=900)], *[Polygon(p) for p in plan.POOLS]]))
pond = clean(pond.difference(U_([shape(r) for r in plan.NO_POOL])))
land = clean(MAP.difference(river))
free = clean(land.difference(roads))

# ---- what the game's own monuments, kiosks and piers stand on; the Metro's ways down, each moved to the nearest place clear of the lanes and walls ----
def plot_of(x, z, w, d, ry, by=0): return affinity.translate(affinity.rotate(box(-w / 2 - by, -d / 2 - by, w / 2 + by, d / 2 + by), -ry, origin=(0, 0), use_radians=True), x, z)
lanes = U_([*[LineString(r['points']).buffer(r['width'] / 2 + 0.06, cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if r['id'] not in plan.NO_CARS and not r['expressway']], *FW])
sites = [(s[0], plot_of(*s[1:6])) for s in L.get('sites', [])]
for n, p in sites:
    if n.startswith('block_railway') or n in ('long_bridge', 'yellow_line_bridge'): continue
    for what, g in (('a street', lanes), ('a building', built), ('the river', river)):
        a = p.intersection(g).area
        if a > 0.04 and a > p.area * 0.04: print('!!', n, 'at', round(p.centroid.x, 1), round(p.centroid.y, 1), 'stands on', what, f'{a / p.area:.0%}')
for i, (n, p) in enumerate(sites):
    for m, q in sites[i + 1:]:
        if m != n and not m.startswith('block_') and not n.startswith('block_') and p.intersection(q).area > 0.1 * min(p.area, q.area): print('!!', n, 'and', m, 'overlap at', round(q.centroid.x, 1), round(q.centroid.y, 1))
sitesU = U_([p for _, p in sites]); metro, shutU = [], U_([lanes, built.buffer(0.12), river, sitesU])
rd = [LineString(r['points']) for r in L['roads'] if r['kind'] != 'alley' and not r['expressway']]; rt = STRtree(rd)
for x, z, t in load(U + 'dc_metro_entrances.json')['entrances']:
    if 'ELEVATOR' in t['NAME'] or not MAP.contains(Point(x, z)): continue
    l = rd[rt.nearest(Point(x, z))]; k = l.project(Point(x, z)); a, b = l.interpolate(max(0, k - 0.5)), l.interpolate(k + 0.5); r0 = math.atan2(-(b.y - a.y), b.x - a.x); best = None
    for i in range(0, 20):
        for j in range(24 if i else 1):
            for r in (r0, r0 + math.pi / 2):
                u, v = x + math.cos(j * math.pi / 12) * i * 0.4, z + math.sin(j * math.pi / 12) * i * 0.4
                if best is None and not plot_of(u, v, 4.4, 1.3, r).intersects(shutU) and not any(math.hypot(u - m[0], v - m[1]) < 5 for m in metro): best = (round(u, 2), round(v, 2), t['NAME'].title().replace("'E", "'E").replace('Pl-', 'Place-').replace(' Sw', ' SW'), round(r, 2))
        if best: break
    if best: metro.append(best)
    else: print('no room for the Metro at', x, z, t['NAME'])
sitesU = U_([sitesU, *[plot_of(m[0], m[1], 4.6, 1.4, m[3]) for m in metro]])

# ---- what is what ----
S = collections.defaultdict(list)
for kind, ring in plan.GROUND: S[kind].append(clean(Polygon(ring)))
mown = areas(PK, 'grass', 'grassland')
beds = areas(PK, 'garden', 'flowerbed', 'scrub')
woods = areas(PK, 'wood')
walks = []
KIND = {'asphalt': 'asphalt', 'bricks': 'brick', 'sett': 'setts', 'gravel': 'gravel', 'fine_gravel': 'gravel', 'pebblestone': 'gravel', 'compacted': 'gravel', 'dirt': 'gravel', 'unpaved': 'gravel', 'ground': 'gravel', 'wood': 'boards'}
W = {'pedestrian': 1.5, 'steps': 0.7, 'cycleway': 0.7, 'footway': 0.62, 'path': 0.5, 'track': 0.8}
for k in ('footway', 'path', 'pedestrian', 'steps', 'cycleway', 'track'):
    for e in PA.get(k, []):
        if not ground(e) or e['id'] in plan.NO_PATH: continue
        kind = KIND.get(e.get('surface'), 'path')
        if e.get('area') == 'yes' or (k == 'pedestrian' and math.dist(e['pts'][0], e['pts'][-1]) < 0.05):
            a = area(e)
            if a is not None: S['plaza' if kind == 'path' else kind].append(a)
            continue
        if len(e['pts']) < 2 or e.get('bridge') == 'yes' and river.intersects(LineString(e['pts'])): continue
        try: w = float(str(e.get('width', '0')).replace("'", ' ').split()[0]) * (0.0610 if "'" in str(e.get('width')) else 0.2)
        except ValueError: w = 0
        walks.append((LineString(e['pts']), kind, w or W[k], k))
for a in areas(PZ, 'pedestrian', 'square', 'area footway', 'footway', 'area yes'): S['plaza'].append(a)
steps = areas(PZ, 'area steps')
lots = [clean(Polygon(p['polygon'])) for p in L['parks'] if p.get('surface') == 'parking']
parkland = U_([*areas(PK, 'park', 'recreation_ground', 'golf_course', 'dog_park'), *[clean(Polygon(p['polygon'])) for p in L['parks'] if p['kind'] in ('lawn', 'garden') and p.get('surface') != 'parking']])
green = U_([parkland, *mown, *beds, *woods, *[shape(r) for r in plan.GREEN]])
hard = U_([shape(r) for r in plan.PAVED])
less = lambda g, *q: clean(g.difference(U_(q))) if not g.is_empty else g

waterU = less(pond.intersection(free), U_([v for k, v in stands.items() if k not in plan.IN_WATER]))
# (a walk is as wide as what the lawns on both its sides leave it, up to 12 m; over a lawn mapped whole it has its usual width)
lawnsU = U_([*mown, *beds]); near = U_([l.buffer(1.25, cap_style=2, quad_segs=2) for l, *_ in walks])
gap = less(near.intersection(parkland), lawnsU, built, waterU, hard, *[shape(r) for r in plan.NO_GAP])
gap = clean(gap.buffer(-0.08).buffer(0.08))
byk = collections.defaultdict(list)
for l, k, w, h in walks: byk[k].append(l.buffer(w / 2, join_style=1, cap_style=2, quad_segs=3))
pitch = collections.defaultdict(list)
for e in PK.get('pitch', []):
    a = area(e)
    if a is not None: pitch[e.get('sport', '')].append((a, e))
order, took = [], []
def take(kind, g, clip=True, open_=0.06):
    g = clean(g.intersection(free)) if clip else g
    g = less(g, built, *took)
    if open_: g = clean(g.buffer(-open_, join_style=2).buffer(open_, join_style=2)).intersection(g)
    g = clean(g)
    if g.is_empty: return
    took.append(g); order.append((kind, g))
take('water', waterU, open_=0)
for k, r in plan.FIRST: take(k, shape(r))
_sand = areas(PK, 'sand'); _infield = [a for a in _sand if a.centroid.x < -30 and a.centroid.y < 180]   # (the ball fields' infields are of orange clay)
take('clay', U_(_infield)); take('sand', U_([a for a in _sand if a not in _infield]))
take('court', U_([a for s in ('tennis', 'pickleball', 'basketball') for a, _ in pitch[s]]))
lot = U_(lots)
took.append(lot)
for k in ('setts', 'brick', 'granite', 'gravel', 'plaza', 'rubber', 'boards'): take(k, U_([a for a in S[k] if a.area > 0.05]))
take('step', U_(steps), open_=0)
for k in ('brick', 'setts', 'gravel', 'asphalt', 'boards', 'path'): take(k, U_(byk[k]).buffer(0.12, join_style=1, quad_segs=2).buffer(-0.12, join_style=1, quad_segs=2) if byk[k] else Polygon())
# what the lawns leave between them, and the slits between a walk and the pavement beside it
allwalk = U_([g for k, g in order if k not in ('water', 'sand', 'clay', 'court')])
slit = less(U_([allwalk, street]).buffer(0.32, join_style=2).buffer(-0.32, join_style=2), street, allwalk)
gapkind = lambda p: next((k for k, r in plan.GAPS if shape(r).contains(p)), 'path')
gaps = collections.defaultdict(list)
for p in polys(clean(U_([gap, slit]))):
    if p.area > 0.02: gaps[gapkind(p.representative_point())].append(p)
for k, l in gaps.items(): take(k, U_(l), open_=0.02)
for k, r in plan.REST: take(k, shape(r))   # (what is still open in these outlines)
take('bed', U_(beds), open_=0.05)
for k, r in plan.LAWN: take(k, shape(r))
grass = less(green.intersection(free), lot, hard, U_([shape(r) for _, r in plan.REST]), pond.buffer(0.02))
grass = clean(grass.buffer(-0.1, join_style=2).buffer(0.1, join_style=2))
grass = less(grass, U_([g.buffer(-0.12, join_style=2) for k, g in order if k in ('plaza', 'granite', 'setts', 'brick', 'gravel') for g in polys(g) if g.area > 20]))

# ---- a square's own stone, whatever the map calls its walks ----
for ring, to in plan.TINT:
    ring, put = shape(ring), []
    for k, g in order:
        if k not in to: put.append((k, g)); continue
        put += [(kk, clean(q)) for kk, q in ((to[k], g.intersection(ring)), (k, g.difference(ring))) if not q.is_empty]
    order[:] = put

# ---- yards: the blocks of houses are gardens behind, paved in front ----
yard = []
for r in plan.YARDS:
    y = less(clean(shape(r).intersection(free)), built.buffer(0.3, join_style=2), lot, green, street.buffer(0.5), *took)
    yard += [p for p in polys(clean(y.buffer(-0.35, join_style=2).buffer(0.35, join_style=2))) if p.area > 1.2]
grass = U_([grass, *yard])
for n, p in enumerate(yard):
    if not (q := p.buffer(-0.45)).is_empty: plan.grove(['oak', 'linden', 'small', 'linden', 'holly', 'small', 'elm'], q, 2.7, 0.55, 50 + n % 7)   # (their trees; no survey counts them)

def out(g, tol=0.045, tile=48, least=0.1):
    """[[ring, hole..]..]: in tiles, each ring [x, z, dx, dz, dx, dz..] in hundredths of a unit."""
    g = clean(g.simplify(tol)); r = []
    if g.is_empty: return r
    x0, z0, x1, z1 = g.bounds
    for i in range(math.floor(x0 / tile), math.floor(x1 / tile) + 1):
        for j in range(math.floor(z0 / tile), math.floor(z1 / tile) + 1):
            for p in polys(g.intersection(box(i * tile, j * tile, (i + 1) * tile, (j + 1) * tile))):
                if p.area < least: continue
                r.append([delta(q.coords[:-1]) for q in [p.exterior, *[h for h in p.interiors if Polygon(h).area > 0.05]]])
    return r
def delta(pts):
    o, a = [], (0, 0)
    for x, z in pts:
        q = (round(x * 100), round(z * 100))
        if o and q == a: continue
        o += [q[0] - a[0], q[1] - a[1]]; a = q
    return o
kinds = collections.defaultdict(list)
for k, g in order: kinds[k].append(g)
G = {k: U_(v) for k, v in kinds.items()}

# ---- hedges, walls, fences ----
def num(v, d):
    try: return float(str(v).split()[0])
    except (ValueError, IndexError): return d
hedges, walls, fences = [], [], []
dropped = U_([shape(r) for r in plan.NO_WALL_IN])
off = U_([roads, built.buffer(0.15), river])
for e in [*BA.get('hedge', []), *plan.HEDGES]:
    if len(e['pts']) < 2: continue
    a = area(e); l = LineString(e['pts'])
    sh = a if a is not None and (e.get('area') == 'yes' or a.buffer(-0.25).is_empty) else l.buffer(e.get('w', 0.26) / 2, cap_style=2, join_style=2)
    sh = clean(sh.difference(off)).simplify(0.04)
    if sh.is_empty: continue
    x0, z0, x1, z1 = sh.bounds
    for i in range(math.floor(x0 / 2), math.floor(x1 / 2) + 1):
        for j in range(math.floor(z0 / 2), math.floor(z1 / 2) + 1):
            for p in polys(clean(sh.intersection(box(i * 2, j * 2, i * 2 + 2, j * 2 + 2)))):
                if p.area > 0.03: hedges.append([round(num(e.get('height'), 1.0) * 20), [delta(q.coords[:-1]) for q in [p.exterior, *p.interiors]]])
for k, dst, h0 in (('wall', walls, 0.9), ('retaining_wall', walls, 0.6), ('fence', fences, 1.2)):
    for e in [*BA.get(k, []), *plan.BARRIERS.get(k, [])]:
        if len(e['pts']) < 2 or e['id'] in plan.NO_WALL: continue
        for q in lines(LineString(e['pts']).simplify(0.04).difference(off if e['id'] != 'plan' else roads).difference(Polygon() if e['id'] == 'plan' else dropped)):
            if q.length > 0.6: dst.append([round(num(e.get('height'), h0) * 20), e.get('look', 0), delta(q.coords)])

# ---- trees ----
import re
def kind_of(name, leaf=''):
    n = name.lower()
    if re.search(r'prunus|cherry|plum', n): return 'cherry'
    if re.search(r'ulmus|elm|zelkova', n): return 'elm'
    if re.search(r'magnolia grandiflora|southern magnolia|ilex|holly|taxus|yew|buxus', n): return 'holly'
    if re.search(r'magnolia|cercis|redbud|cornus|dogwood|lagerstroemia|crape|crepe|malus|crab|amelanchier|serviceberry|pyrus|hawthorn|crataegus|syringa|lilac|maackia|goldenrain|fringe', n): return 'small'
    if re.search(r'pinus|pine|cedr|cedar|picea|spruce|juniper|fir\b|abies|cypress|taxodium|cryptomeria|arborvitae|thuja|metasequoia|redwood|hemlock', n) or leaf == 'needleleaved': return 'pine'
    if re.search(r'tilia|linden|ginkgo|gleditsia|locust|carpinus|hornbeam|pear|liriodendron|tulip|liquidambar|sweet ?gum|nyssa|tupelo|birch|betula|celtis|hackberry', n): return 'linden'
    return 'oak'
T = []
ours = [shape(r) for r in plan.OURS]
def spread(rows, r, f):
    """Those of rows that stand clear by r of what is there already."""
    grid = collections.defaultdict(list)
    for t in T: grid[(int(t[0] // 2), int(t[1] // 2))].append(t)
    for x, z, k in rows:
        if f < 3 and any(o.contains(Point(x, z)) for o in ours): continue
        c = (int(x // 2), int(z // 2)); d = r * (1.5 if k in ('elm', 'oak') else 1)
        if any(math.hypot(t[0] - x, t[1] - z) < d for i in (-1, 0, 1) for j in (-1, 0, 1) for t in grid[(c[0] + i, c[1] + j)]): continue
        t = (x, z, k, f); T.append(t); grid[c].append(t)
base = load(ROOT + '/assets/levels/dc_trees.json')['trees']
osm = TR['trees']
where = STRtree([Point(t[0], t[1]) for t in osm])
def species(x, z, k):
    if k in ('elm', 'cherry'): return k
    j = where.nearest(Point(x, z)); t = osm[j]
    if math.hypot(t[0] - x, t[1] - z) < 0.5:
        n = ' '.join(str(v) for v in t[2:4]); 
        if n.strip() or t[4]: return kind_of(n, t[4])
    return None
hsh = lambda x, z: (math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1
def guess(x, z):
    h = hsh(x, z); r = next((k for k, q in plan.GROVES if Polygon(q).contains(Point(x, z))), None)
    if r: return r if isinstance(r, str) else r[int(h * len(r))]
    return 'oak' if h < 0.46 else 'linden' if h < 0.7 else 'elm' if h < 0.8 else 'small' if h < 0.9 else 'holly' if h < 0.95 else 'pine'
spread([(x, z, species(x, z, k) or guess(x, z)) for x, z, k, *_ in base], 0.35, 0)
spread([(t[0], t[1], kind_of(' '.join(map(str, t[2:4])), t[4]) if (t[2] or t[3] or t[4]) else guess(t[0], t[1])) for t in osm], 0.7, 1)
st = load(U + 'dc_street_trees.json'); st = st['trees']
spread([(t[0], t[1], kind_of(f'{t[2]} {t[3]}')) for t in st if MAP.contains(Point(t[0], t[1]))], 0.9, 2)
for kinds, where_, deep, step, share, seed in plan.SHORES: plan.grove(kinds, clean(river.buffer(deep).intersection(shape(where_)).difference(river.buffer(0.35))), step, share, seed)
spread([(x, z, k) for k, x, z in plan.trees()], 0.8, 3); spread([(x, z, k) for k, x, z in plan.BEDTREES], 0.8, 4)   # (4: in a bed too)
carr = U_([LineString(r['points']).buffer(r['width'] / 2 + 0.28, cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if r['id'] not in plan.NO_CARS])
bad = U_([carr, river, built.buffer(0.35), waterU.buffer(0.15), G.get('court', Polygon()), G.get('sand', Polygon()), G.get('clay', Polygon()), sitesU.buffer(0.45), *[shape(r) for r in plan.NO_TREES]])
tree = STRtree(polys(bad)); bl = polys(bad)
def ok(x, z): p = Point(x, z); return not any(bl[i].contains(p) for i in tree.query(p))
# (a street's tree that the game's wider lanes stand on moves back to its pavement)
def shift(x, z):
    if ok(x, z): return x, z
    for r in (0.35, 0.7, 1.05):
        for a in range(8):
            q = (x + math.cos(a * math.pi / 4) * r, z + math.sin(a * math.pi / 4) * r)
            if ok(*q): return q
pave = polys(U_([g for k, g in order if k in ('path', 'gravel', 'plaza', 'granite', 'brick', 'setts', 'asphalt', 'green', 'bed')])); pt = STRtree(pave)
def paved(x, z, l=pave, t=pt): p = Point(x, z); return any(l[i].distance(p) < 0.25 for i in t.query(p.buffer(0.3)))
walked = polys(U_([g for k, g in order if k in ('path', 'gravel', 'plaza', 'granite', 'brick', 'setts', 'asphalt', 'step')])); wkt = STRtree(walked)
trees = collections.defaultdict(list); n0 = len(T)
for x, z, k, f in T:
    q = shift(x, z) if f < 3 else ((x, z) if ok(x, z) and not (paved(x, z) if f == 3 else paved(x, z, walked, wkt)) else None)
    if q: trees[k].append((round(q[0], 1), round(q[1], 1)))

# ---- benches, lamps, bollards, bins, flagpoles ----
wl = [l for l, *_ in walks]; wt = STRtree(wl)
hardU = U_([g for k, g in order if k in ('path', 'gravel', 'plaza', 'granite', 'brick', 'setts', 'asphalt')]); hp = polys(hardU); ht = STRtree(hp)
pts = lambda *ks: [(e['pts'][0], e) for k in ks for e in FU.get(k, []) if len(e['pts']) == 1]
clear = U_([carr, river, built.buffer(0.1), waterU, sitesU.buffer(0.12)]); cl = polys(clear); ct = STRtree(cl)
def fits(x, z): p = Point(x, z); return MAP.contains(p) and not any(cl[i].contains(p) for i in ct.query(p))
benches = []
for (x, z), e in [*pts('bench'), *[((x, z), {'ry': r}) for x, z, r in plan.BENCHES]]:
    if not fits(x, z) or any(math.hypot(x - b[0], z - b[1]) < 0.42 for b in benches[-60:]) or any(shape(r).contains(Point(x, z)) for r in plan.NO_BENCH): continue
    if 'ry' in e: benches.append((round(x, 2), round(z, 2), round(e['ry'], 2))); continue
    if e.get('direction', '').replace('.', '').isdigit(): r = math.radians(180 - float(e['direction']))
    else:
        l = wl[wt.nearest(Point(x, z))]; q = l.interpolate(l.project(Point(x, z))); r = math.atan2(q.x - x, q.y - z)
    benches.append((round(x, 2), round(z, 2), round(r, 2)))
lights = load(U + 'dc_street_lights.json'); lights = lights['lights']
lamps, lg = [], collections.defaultdict(list)
def alone(x, z, r=2.2):
    c = (int(x // 3), int(z // 3))
    if any(math.hypot(x - a, z - b) < r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in lg[(c[0] + i, c[1] + j)]): return False
    lg[c].append((x, z)); return True
off_street = street.buffer(0.1)
for x, z in [*[p for p, _ in pts('street_lamp')], *[(l[0], l[1]) for l in lights], *plan.LAMPS]:
    if fits(x, z) and not off_street.contains(Point(x, z)) and alone(x, z): lamps.append((round(x, 1), round(z, 1)))
bollards = []
for (x, z) in [*[e['pts'][0] for e in BA['bollard'] if len(e['pts']) == 1], *plan.BOLLARDS]:
    if fits(x, z) and MAP.contains(Point(x, z)) and all(math.hypot(x - a, z - b) > 0.2 for a, b in bollards[-80:]): bollards.append((round(x, 2), round(z, 2)))
bins = [(round(x, 2), round(z, 2)) for (x, z), _ in pts('waste_basket') if fits(x, z)] + plan.BINS
poles = [(round(x, 2), round(z, 2), e.get('flag:name') or e.get('flag:type') or '', num(e.get('height'), 12)) for (x, z), e in pts('flagpole') if fits(x, z) and not built.buffer(0.3).contains(Point(x, z))]

flat = lambda l, k=100: [round(v * k) for r in l for v in r]
J = {'meta': {'units': 'dc_layout units (0.2 u/m), +X east, -Z north. ground: { kind: [[ring, hole..]..] }, a ring [x, z, dx, dz, ..] in hundredths of a unit; hedges [height, rings], walls and fences [height, look, line]; trees { kind: [x, z..] in tenths }; benches [x, z, turn..], lamps, bollards, bins [x, z..] in hundredths',
              'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright); trees and lamps also DC Open Data (OCTO, DDOT), CC BY 4.0 (https://opendata.dc.gov)', 'by': 'tools/build_dc_parks.py'},
     'drifts': plan.DRIFTS,
     'grass': out(grass, 0.06, 64, 0.2), 'ground': {k: out(g, 0.05 if k != 'bed' else 0.07) for k, g in G.items()},
     'hedges': hedges, 'walls': walls, 'fences': fences,
     'metro': metro, 'small': [list(s) for s in plan.SMALL],
     'trees': {k: [v for t in sorted(l, key=lambda t: (t[0] // 60, t[1])) for v in (round(t[0] * 10), round(t[1] * 10))] for k, l in trees.items()},
     'benches': flat(benches), 'lamps': flat(lamps), 'bollards': flat(bollards), 'bins': flat(bins), 'poles': [[round(x * 100), round(z * 100), n, h] for x, z, n, h in poles]}
o = ROOT + '/assets/levels/dc_parks.json'
open(o, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':'), ensure_ascii=False))
print(os.path.getsize(o) // 1024, 'KB', {k: len(json.dumps(v, separators=(',', ':'))) // 1024 for k, v in J.items()})
print({k: (round(g.area), len(J['ground'][k]), sum(len(r) // 2 for p in J['ground'][k] for r in p)) for k, g in G.items()}, 'grass', round(grass.area), sum(len(r) // 2 for p in J['grass'] for r in p))
print('trees', {k: len(v) for k, v in trees.items()}, sum(map(len, trees.values())), 'of', n0, '; hedges', len(hedges), 'walls', len(walls), 'fences', len(fences), 'benches', len(benches), 'lamps', len(lamps), 'bollards', len(bollards), 'bins', len(bins), 'poles', len(poles))
import dc_harbor; dc_harbor.main(A[0], A[1])
for i in [i for i, a in enumerate(A) if a == '--plot']:
    from PIL import Image, ImageDraw
    f = A[i + 1]; x0, z0, x1, z1, s = map(float, A[i + 2:i + 7]) if len(A) > i + 6 else (B['minX'], B['minZ'], B['maxX'], B['maxZ'], 3)
    C = {'path': (214, 202, 172), 'gravel': (222, 205, 160), 'plaza': (225, 220, 210), 'granite': (190, 188, 190), 'setts': (165, 130, 125), 'brick': (170, 90, 75), 'asphalt': (95, 95, 100), 'boards': (150, 110, 70), 'bed': (140, 130, 55), 'water': (60, 110, 170), 'court': (50, 110, 170), 'sand': (240, 230, 180), 'rubber': (190, 90, 60), 'step': (250, 250, 250), 'lawn': (60, 130, 50), 'green': (110, 190, 90), 'fairway': (90, 160, 70), 'flower': (220, 90, 140), 'clay': (190, 120, 80)}
    k = 2; im = Image.new('RGB', (int((x1 - x0) * s * k), int((z1 - z0) * s * k)), (120, 118, 114)); d = ImageDraw.Draw(im); T_ = lambda p: ((p[0] - x0) * s * k, (p[1] - z0) * s * k)
    win = box(x0, z0, x1, z1)
    def fill(g, c, bg=None):
        for p in sorted(polys(g.intersection(win)), key=lambda p: -p.area):
            E = [T_(q) for q in p.exterior.coords]; u, v = int(min(q[0] for q in E)), int(min(q[1] for q in E))
            m = Image.new('L', (int(max(q[0] for q in E)) - u + 2, int(max(q[1] for q in E)) - v + 2), 0); dm = ImageDraw.Draw(m); dm.polygon([(q[0] - u, q[1] - v) for q in E], fill=255)
            for h in p.interiors: dm.polygon([(T_(q)[0] - u, T_(q)[1] - v) for q in h.coords], fill=0)
            im.paste(c, (u, v), m)
    fill(U_([Polygon(w) for w in []]), (0, 0, 0)); fill(river, (70, 100, 120)); fill(grass, (84, 128, 62)); fill(lot, (110, 110, 120))
    for kk, g in order: fill(g, C.get(kk, (255, 0, 255)))
    fill(roads, (70, 70, 76)); fill(built, (120, 60, 60))
    for h, r in hedges:
        P = []; a = [0, 0]
        for q in range(0, len(r[0]), 2): a = [a[0] + r[0][q], a[1] + r[0][q + 1]]; P.append(T_((a[0] / 100, a[1] / 100)))
        d.polygon(P, fill=(20, 70, 20))
    for l, c in ((walls, (255, 255, 255)), (fences, (20, 20, 20))):
        for h, _, r in l:
            P = []; a = [0, 0]
            for q in range(0, len(r), 2): a = [a[0] + r[q], a[1] + r[q + 1]]; P.append(T_((a[0] / 100, a[1] / 100)))
            d.line(P, fill=c, width=3)
    if '--notrees' not in A:
        for kk, c in (('oak', (30, 90, 30)), ('elm', (60, 120, 30)), ('linden', (120, 170, 60)), ('cherry', (240, 170, 190)), ('small', (220, 150, 220)), ('pine', (10, 60, 60)), ('holly', (0, 40, 20))):
            for t in trees[kk]:
                a, b = T_(t); r = 0.5 * s * k; d.ellipse((a - r, b - r, a + r, b + r), outline=c, width=2)
    for _, p in sites: fill(p, (200, 40, 160))
    for m in metro: fill(plot_of(m[0], m[1], 3.2, 1.3, m[3]), (30, 30, 200))
    for l, c, r in ((benches, (255, 140, 0), 0.25), (lamps, (255, 255, 0), 0.25), (bollards, (255, 0, 0), 0.12), (bins, (0, 0, 0), 0.15), (poles, (0, 255, 255), 0.3)):
        for t in l: a, b = T_(t); q = r * s * k; d.ellipse((a - q, b - q, a + q, b + q), fill=c)
    im.resize((im.size[0] // k, im.size[1] // k), Image.LANCZOS).save(f, quality=88)
