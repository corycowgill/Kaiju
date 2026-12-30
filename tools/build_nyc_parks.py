"""New York's parks, squares and piers as surveyed: assets/levels/nyc_parks.json.

  python tools/build_nyc_parks.py <folder of the survey's extracts> [--plot out.png [x0,z0,x1,z1]]

The folder holds centralpark_units.json, multipolygons_units.json, squares_piers_units.json and cp_trees_ringbox.json:
OpenStreetMap extracts already in the layout's units (0.2 u a metre, +X east, -Z north). Every surface is cut so that no two
of them overlap: what is a path is in no bed, what is a bed is in no lawn; the level lays them all at one height with nothing
fighting over a pixel. Trees stand where they are surveyed, in the rows they are known to stand in (the Mall, Bryant Park,
Four Freedoms), and scattered through what the map calls wood. Needs shapely. Data: OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, sys, os
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union, polygonize
from shapely.prepared import prep
from shapely.strtree import STRtree
from shapely import make_valid, set_precision

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = [a for a in sys.argv[1:] if not a.startswith('--')]
D = A[0]
rd = lambda f: json.load(open(os.path.join(D, f), encoding='utf8'))
L = json.load(open(ROOT + '/assets/levels/nyc_layout.json', encoding='utf8'))
TREES = json.load(open(ROOT + '/assets/levels/nyc_trees.json', encoding='utf8'))['trees']
CP, MP, SP, RB = rd('centralpark_units.json'), rd('multipolygons_units.json'), rd('squares_piers_units.json'), rd('cp_trees_ringbox.json')
GRID = 0.505; UT = (math.sin(GRID), -math.cos(GRID)); CT = (math.cos(GRID), math.sin(GRID)) # up town, and across toward the East River
BOX = box(L['bounds']['minX'], L['bounds']['minZ'], L['bounds']['maxX'], L['bounds']['maxZ'])
num = lambda v: float(str(v).split(';')[0].split()[0]) if v and str(v)[0].isdigit() else 0
h01 = lambda x, z: (math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def clean(g): return unary_union(polys(make_valid(g)))
def area(w):
    if 'multi' in w:
        o = unary_union([clean(Polygon(r)) for r in w['multi']['outer'] if len(r) > 3])
        i = [clean(Polygon(r)) for r in w['multi'].get('inner', []) if len(r) > 3]
        return clean(o.difference(unary_union(i))) if i else clean(o)
    P = w.get('poly')
    if P is None:
        P = w.get('line', [])
        if len(P) < 4 or P[0] != P[-1]: return None
    return clean(Polygon(P)) if len(P) > 2 else None
U = lambda l: unary_union([g for g in l if g is not None and not g.is_empty]) if l else Polygon()
every = [w for f in (CP, MP, SP) for k, v in f.items() if isinstance(v, list) for w in v]
BYID = {}
for w in every: BYID.setdefault(w['id'], w)
by = lambda i: area(BYID[i])
layer0 = lambda w: str(w.get('layer', '0')) in ('0', '') and str(w.get('level', '0')) in ('0', '')

# ---- the map as the level has it ----
wat = U([clean(Polygon(w['polygon'], [h for h in w.get('holes', []) if len(h) > 2])) for w in L['water']])
rivers = U([clean(Polygon(w['polygon'], [h for h in w.get('holes', []) if len(h) > 2])) for w in L['water'] if w['kind'] == 'river'])
cp = clean(Polygon(next(p for p in L['parks'] if p['name'] == 'Central Park')['polygon']))
DRIVE = ('East Drive', 'West Drive', 'Center Drive', 'Terrace Drive', 'Warner LeRoy Place', '')
in_cp = lambda r: cp.intersection(LineString(r['points'])).length > 0.35 * LineString(r['points']).length
car_free = {r['id'] for r in L['roads'] if in_cp(r) and (r['name'] in DRIVE or (r['name'] == 'West 67th Street'))}
TRANS = {r['id'] for r in L['roads'] if in_cp(r) and 'Transverse' in r['name']}
def half(r): return (4.5 if r['id'] in TRANS else max(7 if r['class'] == 'major' else 4.5, r['width'])) / 2
road = lambda pad: U([LineString(r['points']).buffer(half(r) + pad, cap_style=2, join_style=1, quad_segs=3) for r in L['roads'] if r['id'] not in car_free and len(r['points']) > 1])
ROADS = road(0.9) # (under the edge of the pavement, so no seam opens)
KERB = road(1.25)

G = {k: [] for k in ('lawn', 'wood', 'bed', 'meadow', 'path', 'drive', 'clay', 'rubber', 'sand', 'dirt', 'court', 'hex', 'stone', 'brick', 'sett', 'deck', 'pink', 'turf')}
OUT = {'trees': [], 'benches': [], 'lamps': [], 'rocks': [], 'hedges': [], 'walls': [], 'courts': [], 'play': [], 'steps': []}

# ============================================================ Central Park
WET = ('water', 'fountain')
waters = [(w, area(w)) for w in CP['water']]
lake = clean(by('r7895705').intersection(BOX)); lake = max(polys(lake), key=lambda p: p.area)
pond = U([g for w, g in waters if g is not None]).union(lake)
NAMED_W = {'Wallach Walk': 0.8, 'Wien Walk': 0.9, 'Central Park Driveway': 0.8, 'Strawberry Fields': 0.6, 'Bow Bridge': 0.95, 'Literary Walk': 2.4}
SOFT = ('woodchips', 'dirt', 'ground', 'mulch', 'rock', 'unpaved', 'gravel', 'compacted', 'fine_gravel', 'pebblestone')
lines = {'path': [], 'drive': [], 'dirt': [], 'hex': [], 'bridle': []}; steps = []; walks = []; drives = []
for w in CP['paths']:
    h, s = w.get('highway'), w.get('surface', '')
    if 'line' not in w or len(w['line']) < 2 or h == 'secondary': continue
    if w.get('tunnel') in ('yes', 'building_passage') or w.get('covered') == 'yes': continue
    if w.get('area') == 'yes': continue
    g = LineString(w['line']); n = w.get('name', '')
    if not g.intersects(cp): continue
    if h in ('pedestrian', 'service', 'unclassified') and ('Drive' in n or n in ('West 67th Street', 'Warner LeRoy Place', 'West 72nd Street')) or n in ('Central Park Outer Loop',) and h != 'footway':
        ww = num(w.get('width')) * 0.2 or {'pedestrian': 2.0, 'service': 1.5, 'unclassified': 2.0}[h]
        if n == 'Terrace Drive' and ww < 1.6: ww = 1.6
        lines['drive'].append(g.buffer(ww / 2, cap_style=1, quad_segs=4)); drives.append((ww, w['line'], n)); continue
    if h == 'service': lines['path'].append(g.buffer(0.42, quad_segs=2)); continue
    if h == 'bridleway': lines['bridle'].append(g.buffer(0.55, quad_segs=3)); continue
    if h == 'steps': steps.append((g, w)); continue
    ww = num(w.get('width')) * 0.2 or NAMED_W.get(n) or (1.4 if h == 'pedestrian' else 0.3 if s in SOFT else 0.62)
    if w.get('footway') == 'sidewalk' and not g.within(cp.buffer(-1.2)): ww = 0.9
    k = 'dirt' if s in SOFT else 'hex' if s in ('paving_stones', 'sett') else 'path'
    lines[k].append(g.buffer(ww / 2, cap_style=1, join_style=1, quad_segs=3)); walks.append((ww, w['line'], k))
round_ = lambda g, r=0.14: clean(clean(g).buffer(r, quad_segs=2).buffer(-r, quad_segs=2)).simplify(0.03)
drive, path, dirt, hexp, bridle = (round_(U(lines[k])) for k in ('drive', 'path', 'dirt', 'hex', 'bridle'))
STEP = U([g.buffer(0.42, cap_style=2, join_style=2) for g, _ in steps])

plaza = {'hex': [], 'brick': [], 'stone': [], 'sett': []}
KIND = {'r18042492': 'hex', 'r3170084': 'brick', 'r2067899': 'sett', 'r7896089': 'stone', 'r7896105': 'hex', 'w425335581': 'stone', 'w1389034059': 'stone', 'r18042491': 'hex'}
for w in CP['paths'] + MP['plazas']:
    if 'line' in w and not (w['line'][0] == w['line'][-1] and w['id'] == 'w425335581'): continue
    g = area(w)
    if g is None or not g.intersects(cp): continue
    if g.intersection(cp).area < 0.4 * g.area and w['id'] != 'r2067899': continue
    plaza[KIND.get(w['id'], 'hex')].append(g)
play, clay, sand, bowls = [], [], [], []
for w in CP['play']:
    g = area(w)
    if g is None: continue
    if w.get('leisure') == 'playground': play.append(g); OUT['play'].append((w.get('name', ''), g))
    elif w.get('sport') == 'baseball': clay.append((w.get('name'), g))
    elif w.get('sport') == 'croquet': bowls.append(g)
    elif w.get('sport') == 'beachvolleyball': sand.append(g)
rocks = [(w, area(w)) for w in CP['rocks']]
wood, lawn, beds, mead = [], [], [], []
for w in CP['lawns_beds'] + [w for w in MP['lawns_beds'] if area(w).intersects(cp)]:
    g = area(w)
    if g is None or not g.intersects(cp): continue
    if w.get('natural') == 'wood': wood.append(g)
    elif w.get('natural') == 'sand': sand.append(g)
    elif w.get('leisure') == 'garden' or w.get('landuse') == 'flowerbed': (beds if g.area < 60 else lawn).append(g)
    elif w.get('landuse') == 'meadow': mead.append(g)
    elif w.get('landuse') == 'grass': lawn.append(g)
fieldlawn = by('w427795583')
sheep = by('w290827260')
houses = U([area(w) for w in CP['buildings']])

inside = clean(cp.difference(KERB))
taken = [Polygon()]
def lay(kind, g, within=inside, pad=0):
    """What is left of g once everything laid before it is taken out."""
    g = clean(clean(g).intersection(within)).difference(taken[0]); g = clean(g)
    g = U([p for p in polys(g) if p.area > 0.04])
    if not g.is_empty: G[kind].append(g); taken[0] = clean(taken[0].union(g))
    return g
taken[0] = clean(pond)
lay('drive', drive)
lay('brick', U(plaza['brick'])); lay('sett', U(plaza['sett'])); lay('stone', U(plaza['stone'])); 
PL = lay('hex', U(plaza['hex']))
for _, g in clay: lay('clay', g)
for g in play: lay('rubber', g)
lay('sand', U(sand)); lay('stone', STEP)
PT = lay('path', path.difference(U(play))); lay('hex', hexp); lay('dirt', U([dirt, bridle]))
paved = taken[0]
for g in bowls: lay('turf', g)
lay('bed', U(beds)); lay('meadow', U(mead))
open_ = U([sheep, fieldlawn] + lawn)
lay('lawn', open_)
WOOD = lay('wood', U(wood))
lay('lawn', inside)

# ---- rocks: the outcrops of schist, each with its height ----
TALL = {'Umpire Rock': 1.05, 'Rat Rock': 1.05, "Cat Rock": 0.9}
for w, g in rocks:
    if g is None: continue
    for p in polys(clean(g.intersection(cp).difference(pond.buffer(-0.1)).difference(KERB))):
        if p.area < 0.5: continue
        h = TALL.get(w.get('name')) or min(0.85, 0.1 + 0.085 * math.sqrt(p.area) * (0.8 + 0.5 * h01(p.centroid.x, p.centroid.y)))
        OUT['rocks'].append((round(h, 2), p.simplify(0.08), w.get('name', '')))
ROCK = U([p for _, p, _ in OUT['rocks']])

# ---- trees ----
placed = {}
def free(x, z, d):
    i, j = int(x // 3), int(z // 3)
    return all(math.hypot(a - x, b - z) >= d for p in (-1, 0, 1) for q in (-1, 0, 1) for a, b in placed.get((i + p, j + q), []))
def tree(x, z, kind, s=1.0):
    placed.setdefault((int(x // 3), int(z // 3)), []).append((x, z)); OUT['trees'].append((round(x, 1), round(z, 1), kind, round(s, 2)))
solid = prep(clean(U([drive.buffer(0.25), PT, pond.buffer(0.12), U([g for _, g in clay]).buffer(0.5), ROCK.buffer(-0.35), houses.buffer(0.5), KERB, sheep.buffer(-0.6)] + [b.buffer(0.6) for b in bowls] + plaza['brick'] + plaza['sett'] + sand)))
# the Mall: four rows of elms, two each side of the walk, from the Olmsted bed to the Concourse
# the Mall: four rows of elms, two each side of the walk, from the foot of Literary Walk to the Bandshell's Concourse
MA, MB = (177.9, -190.2), (196.6, -253.6); ml = math.hypot(MB[0] - MA[0], MB[1] - MA[1]); mu = ((MB[0] - MA[0]) / ml, (MB[1] - MA[1]) / ml)
at = lambda u, v: (MA[0] + mu[0] * u - mu[1] * v, MA[1] + mu[1] * u + mu[0] * v)
clear = prep(U([drive.buffer(0.25), pond.buffer(0.12), U([g for _, g in clay]).buffer(0.5), houses.buffer(0.5), KERB, U(plaza['brick'] + plaza['sett'])]))
for v in (-3.55, -1.72, 1.72, 3.55):
    for k in range(38):
        x, z = at(k * 1.86, v + 0.12 * (h01(k, v) - 0.5))
        if not clear.contains(Point(x, z)) and (k * 1.86 < 53 or abs(v) > 3 or k % 2 == 0): tree(x, z, 'elm', 0.92 + 0.14 * h01(x, z))
mix = lambda x, z: 'oak' if h01(x, z) < 0.13 else 'plane' if h01(x, z) < 0.25 else 'elm' if h01(z, x) < 0.36 else 'ornamental' if h01(x + 1, z) > 0.93 else 'wood'
# every tree the map has a point for
here = prep(inside)
for x, z, *k in [t for t in TREES] + [t for t in RB['trees']]:
    q = Point(x, z)
    if here.contains(q) and not solid.contains(q) and free(x, z, 0.9): tree(x, z, k[0] if k and k[0] in ('elm', 'plane') else mix(x, z), 0.75 + 0.3 * h01(x * 3, z))
def scatter(g, step, kind, keep=lambda x, z: True, d=None, s=(0.75, 1.05)):
    g = clean(g); 
    if g.is_empty: return
    q = prep(g); x0, z0, x1, z1 = g.bounds
    for i in range(int(x0 // step), int(x1 // step) + 1):
        for j in range(int(z0 // step), int(z1 // step) + 1):
            x, z = (i + 0.15 + 0.7 * h01(i, j)) * step, (j + 0.15 + 0.7 * h01(j, i + 9)) * step
            if q.contains(Point(x, z)) and keep(x, z) and free(x, z, d or step * 0.7): tree(x, z, kind(x, z) if callable(kind) else kind, s[0] + (s[1] - s[0]) * h01(x, z * 1.3))
shade = clean(U([drive.buffer(0.45), PT.buffer(0.12), pond.buffer(0.25), U([g for _, g in clay]).buffer(0.8), U(play).buffer(0.3), ROCK.buffer(-0.3), houses.buffer(0.8), KERB, sheep.buffer(0.2), U(bowls).buffer(0.6), U(plaza['brick'] + plaza['sett'] + plaza['stone'] + plaza['hex']).buffer(0.3), fieldlawn.buffer(0.3), U(mead)]))
open_l = U([g for g in lawn if g.area > 25]).buffer(-0.9)
ZOO = Polygon([(175, -122), (192, -112), (207, -139), (190, -151), (176, -151)]).buffer(0.1); RINK = Polygon([(131, -150), (152, -154), (156, -134), (138, -128)])
sites = U([ZOO, RINK, Polygon([(193, -262), (206, -262), (214, -293), (194, -293)]), box(238, -314, 250, -297), Point(173.7, -292.8).buffer(5.6), Point(131, -187.5).buffer(3.6), box(86, -249, 101, -231)])
WD = clean(WOOD.difference(shade).difference(sites)); scatter(WD, 2.15, lambda x, z: 'oak' if h01(x, z) < 0.1 else 'wood')
rest = clean(inside.difference(shade).difference(WOOD).difference(open_l).difference(sites))
# (groves and glades: thick near the walls and the drives, thinner on the slopes between)
rim = clean(inside.difference(inside.buffer(-7)))
scatter(rest.intersection(rim), 2.6, mix, d=1.9)
grove = lambda x, z: math.sin(x * 0.13 + math.sin(z * 0.09) * 2) + math.sin(z * 0.17 + x * 0.05) + 1.5 * h01(x, z) > 0.55
scatter(rest.difference(rim), 2.75, mix, grove, d=2.0)

# ---- the wall round the park, and the pavement and the row of trees outside it ----
outer = clean(cp.difference(road(1.25)).buffer(-0.02))
edge = U([LineString([(26, -150), (82, -254), (150, -380)]).buffer(9), LineString([(30, -143), (156, -72)]).buffer(6), LineString([(176, -79), (345, -385)]).buffer(6)])
WALLIN = 0.62
OUTL = clean(cp.buffer(-0.02).difference(road(1.25)))
strip = clean(OUTL.difference(OUTL.buffer(-WALLIN, join_style=2)).intersection(edge).difference(LineString([(66, -229), (100, -222), (145, -182), (182, -164), (222, -159)]).buffer(3)).difference(box(140, -385, 345, -377)))
for k in ('lawn', 'wood', 'bed', 'dirt'): G[k] = [clean(g.difference(strip)) for g in G[k]]
G['hex'].append(clean(strip.difference(U([drive, PT, U(plaza['sett'])]))))
ring = []
for p in polys(OUTL.buffer(-WALLIN, join_style=2)): ring += [LineString(p.exterior.coords)]
gate = U([drive.buffer(0.5), path.buffer(0.35), hexp.buffer(0.35), U(plaza['sett']).buffer(0.3)])
wl = U([l.intersection(edge).difference(box(140, -385, 345, -376.5)) for l in ring])
TL = U([LineString(r['points']) for r in L['roads'] if r['id'] in TRANS]).buffer(4.1)
def parts(g): return [] if g.is_empty else [g] if g.geom_type == 'LineString' else [q for p in getattr(g, 'geoms', []) for q in parts(p)]
from shapely.ops import linemerge
for l in parts(wl.difference(gate).difference(TL)):
    if l.length > 0.8: OUT['walls'].append(('park', [(round(x, 2), round(z, 2)) for x, z in l.simplify(0.03).coords]))
# (the sunk road's own: rubble, waist high to a car)
tw = U([LineString(p.exterior.coords) for p in polys(OUTL.buffer(-0.12, join_style=2))]).intersection(TL)
for l in parts(tw.difference(drive.buffer(0.3))):
    if l.length > 0.8: OUT['walls'].append(('rubble', [(round(x, 2), round(z, 2)) for x, z in l.simplify(0.05).coords]))
for p in ring:
    q = LineString(clean(Polygon(p.coords).buffer(0.32)).exterior.coords); n = int(q.length / 2.5)
    for i in range(n):
        c = q.interpolate(i * 2.5)
        if edge.contains(c) and strip.buffer(0.1).contains(c) and not gate.contains(c) and free(c.x, c.y, 1.6): tree(c.x, c.y, 'elm' if h01(c.x, c.y) < 0.6 else 'plane', 0.72)

# ---- benches along the walks (each looks across its walk), and lamps ----
taken_b = {}
def near(d_, x, z, d):
    i, j = int(x // 2), int(z // 2)
    return any(math.hypot(a - x, b - z) < d for p in (-1, 0, 1) for q in (-1, 0, 1) for a, b in d_.get((i + p, j + q), []))
def mark(d_, x, z): d_.setdefault((int(x // 2), int(z // 2)), []).append((x, z))
noseat = prep(U([drive.buffer(0.15), PT.buffer(-0.02), G['hex'] and U(G['hex']).buffer(-0.02), pond.buffer(0.1), KERB, U([p for _, p, _ in OUT['rocks']]), U([g for _, g in clay]), U(play), houses, U(plaza['brick']), U(sand)]))
def bench(x, z, r, force=False):
    if not force and (noseat.contains(Point(x, z)) or not here.contains(Point(x, z))): return False
    if near(taken_b, x, z, 0.62): return False
    mark(taken_b, x, z); OUT['benches'].append((round(x, 2), round(z, 2), round(r, 2))); return True
for v in (-1, 1):
    k = 2.2
    while k < 50: # (Literary Walk and the Mall: one behind the other all the way, under the elms)
        x, z = at(k, v * 1.36); bench(x, z, math.atan2(-v * -mu[1], -v * mu[0]), True); k += 0.68 if int(k / 0.68) % 9 else 1.5
taken_l = {}
for ww, l, k in walks + [(w_, l_, 'drive') for w_, l_, _ in drives]:
    g = LineString(l); side = 1 if h01(l[0][0], l[0][1]) < 0.5 else -1
    if k == 'dirt' or g.length < 3: continue
    s = 1.5
    while s < g.length - 1:
        c, e = g.interpolate(s), g.interpolate(s + 0.2); dx, dz = (e.x - c.x) / 0.2, (e.y - c.y) / 0.2
        if k != 'drive' and ww > 0.5 and (s % 7.5) < 2.6: x, z = c.x - dz * side * (ww / 2 + 0.2), c.y + dx * side * (ww / 2 + 0.2); bench(x, z, math.atan2(dz * side, -dx * side))
        lx, lz = c.x + dz * side * (ww / 2 + 0.16), c.y - dx * side * (ww / 2 + 0.16)
        if (s % 3) < 0.7 and not near(taken_l, lx, lz, 1.99) and here.contains(Point(lx, lz)) and not noseat.contains(Point(lx, lz)):
            far = all(math.hypot(a - lx, b - lz) >= 4.6 for i in range(-3, 4) for j in range(-3, 4) for a, b in taken_l.get((int(lx // 2) + i, int(lz // 2) + j), []))
            if far: mark(taken_l, lx, lz); OUT['lamps'].append((round(lx, 2), round(lz, 2)))
        s += 0.68

# ============================================================ out
REGIONS = {'cp': clean(cp)}
OUT['regions'] = []
ring_ = lambda r: [round(v * 100) for q in (list(r.coords)[:-1]) for v in q]
def flat(g, tile=90, tol=0.02, least=0.03):
    """[[ring, hole, ..], ..], each ring [x, z, x, z, ..] in hundredths of a unit, no piece longer than a tile."""
    o = []
    for p in polys(g):
        x0, z0, x1, z1 = p.bounds
        cells = [p] if x1 - x0 < tile and z1 - z0 < tile else [q for i in range(int(x0 // tile), int(x1 // tile) + 1) for j in range(int(z0 // tile), int(z1 // tile) + 1) for q in polys(p.intersection(box(i * tile, j * tile, (i + 1) * tile, (j + 1) * tile)))]
        for q in cells:
            q = q.simplify(tol)
            for s in polys(make_valid(q)):
                if s.area > least: o.append([ring_(s.exterior)] + [ring_(h) for h in s.interiors if Polygon(h).area > 0.01])
    return o
def crag(h, p):
    """An outcrop as a skin of triangles: ledges that step up from its edge, broken out of true. [area, [x, z, y ..], [a, b, c ..]]"""
    from shapely import delaunay_triangles
    from shapely.geometry import MultiPoint
    p = p.segmentize(max(0.35, math.sqrt(p.area) / 7)); st = max(0.42, math.sqrt(p.area) / 6.5); x0, z0, x1, z1 = p.bounds
    pts = [q for q in p.exterior.coords[:-1]]
    for i in range(int(x0 // st), int(x1 // st) + 1):
        for j in range(int(z0 // st), int(z1 // st) + 1):
            x, z = (i + 0.5 + 0.8 * (h01(i, j) - 0.5)) * st, (j + 0.5 + 0.8 * (h01(j, i) - 0.5)) * st
            if p.contains(Point(x, z)) and p.exterior.distance(Point(x, z)) > st * 0.3: pts.append((x, z))
    deep = max([p.exterior.distance(Point(q)) for q in pts] + [0.1]); ix = {(round(a, 6), round(b, 6)): k for k, (a, b) in enumerate(pts)}
    Y = []
    for k, (x, z) in enumerate(pts):
        d = p.exterior.distance(Point(x, z)) / deep
        # (the rock dips one way: long slabs up from the south, a broken face to the north)
        t = min(1, d * 1.7) ** 0.7; ledge = round(t * 3) / 3 * 0.6 + t * 0.4
        Y.append(0 if d < 1e-6 else h * ledge * (0.72 + 0.5 * h01(x * 2, z)) * (0.8 + 0.3 * (z - z0) / max(0.1, z1 - z0)))
    T = []
    for q in delaunay_triangles(MultiPoint(pts)).geoms:
        if p.buffer(1e-4).contains(q.centroid):
            c = [ix[(round(a, 6), round(b, 6))] for a, b in q.exterior.coords[:3]]
            (ax, az), (bx, bz), (cx, cz) = (pts[k] for k in c)
            if (bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0: c = [c[0], c[2], c[1]] # (their faces up)
            T += c
    return [round(p.area, 1), [round(v * 100) for (x, z), y in zip(pts, Y) for v in (x, z, y)], T]
def write():
    J = {'source': 'OpenStreetMap contributors, ODbL 1.0; tools/build_nyc_parks.py. Hundredths of a unit in ground, rocks and hedges; units elsewhere (0.2 u a metre, +x east, -z north).'}
    J['ground'] = {k: flat(U(l)) for k, l in G.items() if l}
    J['rocks'] = [crag(h, p) for h, p, _ in OUT['rocks']]
    J['hedges'] = [[h, ring_(q.exterior)] for h, g in OUT['hedges'] for q in polys(g)]
    J['walls'] = [[k, [round(v * 100) for q in l for v in q]] for k, l in OUT['walls']]
    kinds = sorted({q[2] for q in OUT['trees']}); J['kinds'] = kinds
    J['trees'] = [v for x, z, k, s in OUT['trees'] for v in (round(x * 10), round(z * 10), kinds.index(k), round(s * 100))]
    J['benches'] = [v for x, z, r in OUT['benches'] for v in (round(x * 100), round(z * 100), round(r * 100))]
    J['lamps'] = [v for x, z in OUT['lamps'] for v in (round(x * 100), round(z * 100))]
    J['drives'] = [[w, [round(v * 100) for q in l for v in q]] for w, l, _ in drives]
    J['lake'] = [ring_(lake.simplify(0.05).exterior)] + [ring_(Polygon(h).simplify(0.05).exterior) for h in lake.interiors]
    J['regions'] = [ring_(p.simplify(0.2).exterior) for g in REGIONS.values() for p in polys(g)]
    J['noroad'] = sorted(car_free); J['narrow'] = sorted(TRANS)
    whole = unary_union(list(REGIONS.values())); wp = prep(whole.buffer(0.6))
    J['noparks'] = [p['id'] for p in L['parks'] if p.get('surface') != 'pier' and len(p['polygon']) > 2 and clean(Polygon(p['polygon'])).intersection(whole).area > 0.6 * clean(Polygon(p['polygon'])).area]
    f = ROOT + '/assets/levels/nyc_parks.json'
    json.dump(J, open(f, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
    print(os.path.getsize(f), 'bytes', {k: len(v) for k, v in J.items() if hasattr(v, '__len__') and k != 'source'})
write()
import collections
print('trees', collections.Counter(t[2] for t in OUT['trees']), 'benches', len(OUT['benches']), 'lamps', len(OUT['lamps']), 'rocks', len(OUT['rocks']), 'walls', len(OUT['walls']))
if '--plot' in sys.argv:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    from matplotlib.path import Path as MP_; from matplotlib.patches import PathPatch
    i = sys.argv.index('--plot'); fn = sys.argv[i + 1]; ext = [float(v) for v in sys.argv[i + 2].split(',')] if len(sys.argv) > i + 2 else None
    COL = dict(lawn='#8fc060', wood='#5a8a3c', bed='#b5842f', meadow='#c8c060', path='#9a9a9a', drive='#505050', clay='#d08a50', rubber='#6070b0', sand='#f0e0a0', dirt='#a08060', court='#40a080', hex='#c0b8a8', stone='#e0dccc', brick='#c06a4a', sett='#707880', deck='#a07850', pink='#d8a090', turf='#40b050')
    fig = plt.figure(figsize=(18, 18 * ((ext[3] - ext[1]) / (ext[2] - ext[0]) if ext else 1))); ax = fig.add_axes([0, 0, 1, 1])
    def dr(g, c, z=1, a=1, lw=0):
        for p in polys(g):
            v, k = [], []
            for r in [p.exterior] + list(p.interiors):
                q = list(r.coords); v += q; k += [MP_.MOVETO] + [MP_.LINETO] * (len(q) - 2) + [MP_.CLOSEPOLY]
            ax.add_patch(PathPatch(MP_(v, k), fc=c, ec='k', lw=lw, zorder=z, alpha=a))
    dr(wat.union(pond), '#6fa8dc', 0); dr(road(0), '#303030', 0.5); 
    for k, l in G.items():
        for g in l: dr(g, COL[k], 1, 1, 0.1)
    for h, p, n in OUT['rocks']: dr(p, '#444444', 3)
    for l in L['buildings'] :
        if l.get('footprint'): dr(Polygon(l['footprint']), '#d0a0a0', 0.6)
    col = {'elm': 'k', 'oak': 'g', 'plane': 'c', 'ornamental': 'm', 'wood': 'y'}
    for k in col:
        t = [q for q in OUT['trees'] if q[2] == k]; ax.scatter([q[0] for q in t], [q[1] for q in t], s=6, c=col[k], zorder=5)
    if OUT['benches']: ax.scatter([q[0] for q in OUT['benches']], [q[1] for q in OUT['benches']], s=3, c='r', zorder=6)
    if OUT['lamps']: ax.scatter([q[0] for q in OUT['lamps']], [q[1] for q in OUT['lamps']], s=8, c='yellow', marker='x', zorder=6)
    for q in OUT['walls']: ax.plot([p[0] for p in q[-1]], [p[1] for p in q[-1]], c='#ff00ff', lw=1, zorder=6)
    e = ext or [25, -379, 345, -70]; ax.set_xlim(e[0], e[2]); ax.set_ylim(e[3], e[1]); fig.savefig(fn, dpi=100)
