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
KIND = {'r18042492': 'hex', 'r3170084': 'brick', 'r2067899': 'sett', 'r7896089': 'stone', 'r7896105': 'hex', 'w425335581': 'sett', 'w1389034059': 'stone', 'r18042491': 'hex'}
for w in CP['paths'] + MP['plazas']:
    if 'line' in w and not (w['line'][0] == w['line'][-1] and w['id'] == 'w425335581'): continue
    g = area(w)
    if g is None or not g.intersects(cp): continue
    if g.intersection(cp).area < 0.4 * g.area and w['id'] != 'r2067899': continue
    plaza[KIND.get(w['id'], 'hex')].append(g)
play, clay, sand, bowls, FENCED = [], [], [], [], []
for w in CP['play']:
    g = area(w)
    if g is None: continue
    if w.get('leisure') == 'playground': play.append(g); OUT['play'].append((w.get('name', ''), g)); FENCED.append(('iron', g))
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
plaza['stone'].append(Polygon([[157.07, -57.02], [157.21, -57.27], [156.56, -57.63], [157.8, -59.87], [158.22, -59.65], [158.66, -59.69], [159.1, -59.67], [159.58, -59.53], [160.02, -59.33], [160.43, -59.05], [160.8, -58.74], [161.09, -58.25], [159.76, -55.86]]))  # (round the basin of the Pulitzer Fountain: no lawn there)
lay('brick', U(plaza['brick'])); lay('sett', U(plaza['sett'])); lay('stone', U(plaza['stone'])); 
PL = lay('hex', U(plaza['hex']))
ZOOCOURT = Polygon([(181.5, -135.1), (188.5, -131.4), (196.9, -146.5), (189.9, -150.2)]).buffer(1.1, join_style=2)
lay('brick', ZOOCOURT)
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
# (what stands in the open, and is to be seen: no tree in its way)
OPEN = [(131, -187.5, 4.6), (156.8, -168.5, 3.4), (141.3, -169.2, 3.6), (173.8, -293, 4.2), (200.1, -146.7, 2.4), (119.8, -195.8, 3.2), (131, -316, 1.6), (202.5, -187.9, 2.2), (198.5, -190.4, 2.2), (177.05, -244.5, 1.8), (267, -340.5, 1.6), (321.85, -355.2, 1.8), (169.7, -359, 2.2), (189.6, -316.7, 4.2), (277.8, -276.8, 3.2), (145.2, -256.2, 3.8), (188.9, -140.9, 3.4), (210.5, -156, 2.6), (150, -294.4, 1.8), (278.1, -300.7, 2.6), (258, -288.3, 2.0), (166.3, -197.2, 1.4), (227, -173.9, 2.2), (95, -236.4, 2.8), (88, -234, 3), (94.6, -240.4, 3),
    (-18.4, 166.9, 1.9), (-15, 179, 1.8), (3.6, 179.2, 2.2), (2.7, 184.6, 1.6), (4.2, 182, 1.6), (1.2, 187.2, 1.6), (6.4, 174, 1.8), (7.4, 172, 1.8), (-15.9, 154.1, 1), (-18.1, 155.2, 1), (-29.6, 175.4, 1), (-6.6, 188.1, 1), (5.4, 166.2, 1), (33.9, -149.7, 4),
    (414.6, 347.2, 3.4), (414.6, 362.4, 3.4), (423.6, 50.7, 2.6), (272, 245, 2.2), (261, 236, 1.2), (260, 240, 1.2), (271, 220, 1.4), (386.8, 97.4, 1.5), (241.5, 272.2, 4.5), (257.8, 268.2, 1.6), (427.2, 311.5, 3.5), (-435.3, 283.7, 2.6), (-321, -94.5, 3.6), (-363, 58, 1.6), (-208, -211, 1.6), (-416, 171, 2.4), (-454.6, 191, 1.6), (-435.2, 209.8, 2), (-79.6, 249, 2.3)]
def openly(x, z): return all(math.hypot(x - a, z - b) > r for a, b, r in OPEN) and not solidhouse.contains(Point(x, z))
solidhouse = prep(houses.buffer(1.0))
def tree(x, z, kind, s=1.0):
    if not openly(x, z): return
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
    if any(math.hypot(x - a, z - b) < d for a, b, d in ((131, -316, 1.35), (173.8, -293, 2), (202.5, -187.9, 1.2), (177.05, -244.5, 1.2), (267, -340.5, 1.2), (321.85, -355.2, 1.2), (278.1, -300.7, 2.1), (258, -288.3, 1.6))): return False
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

# ============================================================ the other parks, squares and piers
GH = {k: [] for k in list(G) + ['gravel', 'line']} # (on the piers' decks, .8 up)
G['gravel'], G['line'] = [], []
# (the park's drives, without cars since 2018, are parted by two white lines: who walks, who rides, who races)
if True:
    D = U(G['drive']); m = U([LineString(l).simplify(0.05).offset_curve(s * ww / 6).buffer(0.022, cap_style=2, quad_segs=1) for ww, l, n in drives if 'Drive' in n and ww > 1.5 and LineString(l).length > 1 for s in (-1, 1)])
    m = clean(m.intersection(D.buffer(-0.2))); m = U([p for p in polys(m) if p.area > 0.02]); G['line'].append(m); G['drive'] = [clean(D.difference(m))]
OUT.update(fences=[(k, p.exterior, False) for k, g in FENCED for p in polys(g)], courts=[], spots=[], beds=[(clean(U(beds).intersection(inside)), False)], houses={}, slabs=[])
SURF = {'asphalt': 'path', 'paved': 'path', 'paving_stones': 'hex', 'concrete': 'stone', 'concrete:plates': 'stone', 'wood': 'deck', 'metal': 'stone', 'gravel': 'gravel', 'fine_gravel': 'gravel', 'compacted': 'gravel', 'pebblestone': 'gravel', 'sett': 'sett', 'grass': 'lawn', 'dirt': 'dirt', 'woodchips': 'dirt', 'rubber': 'rubber', 'tartan': 'rubber', 'artificial_turf': 'turf', 'sand': 'sand', 'asphalt;concrete': 'path'}
items = []
for f, ks in ((SP, ('parks', 'gardens', 'play', 'pedestrian', 'water_fountains')), (MP, ('parks', 'plazas', 'lawns_beds'))):
    for k in ks:
        for w in f[k]:
            g = area(w)
            if g is not None and g.area > 0.15 and g.intersects(BOX): items.append((w, g, k))
ITREE = STRtree([g for _, g, _ in items])
houses_all = [(b, clean(Polygon(b['footprint']))) for b in L['buildings'] if b.get('footprint') and len(b['footprint']) > 2]
HTREE = STRtree([g for _, g in houses_all])
points = [(t[0], t[1], t[2]) for t in TREES]
PTREE = STRtree([Point(x, z) for x, z, _ in points])
def oblong(g):
    """The rectangle round a court: its middle, its turn (local x along its length), length, width."""
    r = g.minimum_rotated_rectangle; P = list(r.exterior.coords); a = math.dist(P[0], P[1]); b = math.dist(P[1], P[2])
    p, q = (P[0], P[1]) if a >= b else (P[1], P[2]); t = math.atan2(-(q[1] - p[1]), q[0] - p[0])
    return r.centroid.x, r.centroid.y, t, max(a, b), min(a, b)
def on(cx, cz, t, u, v): return cx + u * math.cos(t) + v * math.sin(t), cz - u * math.sin(t) + v * math.cos(t)
def court(sport, g, high, lines=True):
    cx, cz, t, l, w = oblong(g); OUT['courts'].append((sport, round(cx, 2), round(cz, 2), round(t, 3), round(l, 2), round(w, 2), int(high)))
    L_ = lambda *p: LineString([on(cx, cz, t, *q) for q in p]).buffer(0.028, cap_style=2, join_style=2); o = []
    arc = lambda u, v, r, a0, a1, n=12: L_(*[(u + math.cos(a0 + (a1 - a0) * i / n) * r, v + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)])
    a, b = l / 2 - 0.12, w / 2 - 0.12; pi = math.pi
    if min(a, b) < 0.3: return []
    rect = lambda u0, v0, u1, v1: L_((u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0))
    if sport == 'basketball':
        o = [rect(-a, -b, a, b), L_((0, -b), (0, b)), arc(0, 0, min(0.36, b * 0.3), 0, 2 * pi)]
        for s in (-1, 1): o += [L_((s * a, -0.49), (s * (a - 1.16), -0.49), (s * (a - 1.16), 0.49), (s * a, 0.49)), arc(s * (a - 0.3), 0, min(1.35, b * 0.85), pi / 2 if s > 0 else -pi / 2, 3 * pi / 2 if s > 0 else pi / 2)]
    elif sport in ('tennis', 'pickleball', 'padel'):
        a, b = (min(a, 2.38), min(b, 1.1)) if sport == 'tennis' else (a * 0.86, b * 0.8)
        o = [rect(-a, -b, a, b), rect(-a, -b * 0.75, a, b * 0.75), rect(-a * 0.54, -b * 0.75, a * 0.54, b * 0.75), L_((-a * 0.54, 0), (a * 0.54, 0))]
    elif sport == 'soccer':
        o = [rect(-a, -b, a, b), L_((0, -b), (0, b)), arc(0, 0, min(1.83, b * 0.35), 0, 2 * pi, 18)]
        for s in (-1, 1): o += [L_((s * a, -b * 0.5), (s * (a - min(3.3, a * 0.3)), -b * 0.5), (s * (a - min(3.3, a * 0.3)), b * 0.5), (s * a, b * 0.5))]
    elif sport == 'handball': o = [rect(-a, -b, a, b), L_((0, -b), (0, b))]
    elif sport == 'volleyball': o = [rect(-min(a, 1.7), -min(b, 0.8), min(a, 1.7), min(b, 0.8))]
    return [q.intersection(g) for q in o] if lines else []
WALKS = []
CLR = [] # what no tree and no bench may stand on: paved ground and houses, region by region
def region(name, ids, base='lawn', *, extra=None, high=False, path=None, floor='hex', less=None, dry=(), grow=None, own=(), fence=None, lamps=3.1, seats=0.68, keep=True, points_as=None, seatline=None, unlaid=(), row=None, floors=()):
    """One park: its outline is that of `ids`. base: what lies between the walks; path: the walks' surface (None: as surveyed);
    floor: a paved square's; grow: (step, kind) trees scattered on its unpaved ground; less: what is cut out of it."""
    global here, noseat
    R = U([by(i) for i in ids] + ([extra] if extra is not None else []) + [g for _, g in floors])
    R = clean(R.intersection(BOX).difference(KERB if not high else Polygon()))
    R = clean(R.difference(U([q for q in REGIONS.values()]).buffer(0.01)))
    if not high: R = clean(R.difference(wat_n))
    if less is not None: R = clean(R.difference(less))
    if R.is_empty: print('empty', name); return R
    REGIONS[name] = R; HIGH[name] = high
    D_ = GH if high else G; took = [Polygon()]; put_ = {}
    def lay(kind, g, pad=0):
        g = clean(clean(clean(g).intersection(R)).difference(took[0])); g = U([p for p in polys(g) if p.area > 0.02])
        if not g.is_empty: D_[kind].append(g); took[0] = clean(took[0].union(g)); put_.setdefault(kind, []).append(g)
        return g
    q = prep(R); mine = []
    for i in ITREE.query(R):
        w, g, k = items[i]
        if w['id'] in ids or w['id'] in unlaid or not q.intersects(g): continue
        if g.intersection(R).area > 0.55 * g.area: mine.append((w, g, k))
    hs = [g for i in HTREE.query(R) for b, g in [houses_all[i]] if g.intersection(R).area > 0.3 * g.area and b['id'] not in GONE]
    water_ = [g for w, g, k in mine if k == 'water_fountains' or w.get('natural') == 'water' or w.get('amenity') == 'fountain']; pools = U(water_)
    # courts first, with their lines
    solid_, soft = [], []
    for w, g, k in sorted(mine, key=lambda m: m[1].area):
        sp = w.get('sport', ''); le = w.get('leisure', '')
        if le == 'pitch':
            s = 'basketball' if 'basketball' in sp else 'tennis' if sp == 'tennis' else 'pickleball' if 'pickle' in sp else 'padel' if 'padel' in sp else 'handball' if 'handball' in sp else 'volleyball' if 'volley' in sp else 'table_tennis' if 'table' in sp else 'skate' if 'skate' in sp else 'baseball' if 'ball' in sp and 'soccer' not in sp else 'soccer' if 'soccer' in sp else 'court'
            for l_ in court(s, g, high): lay('line', l_)
            if s == 'baseball':
                cx, cz, t, l, ww = oblong(g); pass
            soft.append((dict(basketball='court', tennis='court', pickleball='court', padel='turf', handball='stone', volleyball='sand', skate='stone', baseball='turf', soccer='turf', table_tennis='hex').get(s, 'path') if w.get('surface') != 'grass' else 'lawn', g)); solid_.append(g)
        elif le == 'playground': soft.append((SURF.get(w.get('surface'), 'rubber') if w.get('surface') != 'ground' else 'dirt', g)); solid_.append(g); OUT['play'].append((name, g, high)); OUT['fences'].append(('iron', g.exterior if g.geom_type == 'Polygon' else None, high))
        elif le == 'dog_park': soft.append(('gravel', g)); solid_.append(g); OUT['fences'].append(('iron', g.exterior if g.geom_type == 'Polygon' else None, high)); OUT['spots'].append(('dogs', g, high))
    for k, g in soft: lay(k, g)
    taken_w = pools.buffer(0.01) if water_ else Polygon(); took[0] = clean(took[0].union(taken_w))
    ls = []
    for p in L['paths']:
        g = LineString(p['points'])
        if g.intersects(R): ls.append((max(0.5, p['width']), g, path or SURF.get(p.get('surface'), 'path')))
    paved_ = []
    order = {}
    for w, g, k in mine:
        if k in ('pedestrian', 'plazas') or (w.get('highway') == 'pedestrian'): order.setdefault(SURF.get(w.get('surface'), floor), []).append(g)
    gardens = [g for w, g, k in mine if k == 'gardens' or w.get('leisure') == 'garden' or w.get('landuse') == 'flowerbed']
    lawns = [g for w, g, k in mine if w.get('landuse') == 'grass' or w.get('natural') == 'grassland']
    BD = lay('bed', U(gardens).difference(U([g.buffer(ww / 2) for ww, g, _ in ls]))) if gardens else Polygon()
    LW = lay('lawn', U(lawns).difference(U([g.buffer(ww / 2) for ww, g, _ in ls]))) if lawns else Polygon()
    for k, l in order.items(): paved_.append(lay(k, U(l)))
    bypath = {}
    for ww, g, k in ls: bypath.setdefault(k, []).append(g.buffer(ww / 2, cap_style=1, join_style=1, quad_segs=3))
    for k, l in bypath.items(): paved_.append(lay(k, round_(U(l))))
    for k, g in floors: lay(k, g)
    rest = lay(base, R)
    if BD.area > 0: OUT['beds'].append((BD, high))
    GREEN = clean(U([BD, LW] + ([rest] if base in ('lawn', 'wood', 'bed', 'meadow') else [])))
    hard = U(solid_ + hs + water_); CLR.append(hard)
    # trees: those surveyed, then what is known to grow there
    n0 = len(OUT['trees']); no = prep(clean(hard.buffer(0.35)))
    if keep:
        for i in PTREE.query(R):
            x, z, k = points[i]
            if q.contains(Point(x, z)) and not no.contains(Point(x, z)) and free(x, z, 0.8): tree(x, z, points_as or (k if k in ('elm', 'plane') else mix(x, z)), 0.72 + 0.3 * h01(x * 3, z)); 
            if high and n0 < len(OUT['trees']): pass
    if grow:
        step, kind = grow[:2]; sc = grow[2] if len(grow) > 2 else (0.6, 0.9)
        scatter(clean(GREEN.buffer(-0.15).difference(hard.buffer(0.8)).difference(U([g.buffer(ww / 2 + 0.1) for ww, g, _ in ls]))), step, kind or mix, s=sc)
        if base not in ('lawn', 'wood', 'bed', 'meadow'): # (a paved park: its trees stand round its edge, in their pits)
            bar = prep(U([hard.buffer(0.3)] + [g.buffer(ww / 2 + 0.05) for ww, g, _ in ls if ww < 1.2]))
            for p in polys(R.buffer(-0.45)):
                e_ = p.exterior; m = max(1, int(e_.length / step))
                for i in range(m):
                    c = e_.interpolate((i + 0.5) * e_.length / m)
                    if not bar.contains(c) and free(c.x, c.y, step * 0.75): tree(c.x, c.y, kind or mix(c.x, c.y), sc[0] + (sc[1] - sc[0]) * h01(c.x, c.y))
    if row: row(R, GREEN)
    if high:
        for i in range(n0, len(OUT['trees'])): OUT['trees'][i] = OUT['trees'][i][:4] + (1,)
    if fence: 
        for p in polys(R): OUT['fences'].append((fence, p.exterior, high))
    # seats and lamps along the walks
    here = prep(R); seatno = prep(clean(U([hard.buffer(0.2), U([g.buffer(ww / 2 - 0.03) for ww, g, _ in ls])]))); nb, nl = len(OUT['benches']), len(OUT['lamps'])
    for ww, g, k in ls:
        if g.length < 2.4: continue
        side = 1 if h01(g.coords[0][0], g.coords[0][1]) < 0.5 else -1; s = 1.2
        while s < g.length - 0.8:
            c, e = g.interpolate(s), g.interpolate(s + 0.2); dx, dz = (e.x - c.x) / 0.2, (e.y - c.y) / 0.2
            if not here.contains(c): s += 0.68; continue
            if seats and ww > 0.45 and (s % 5.4) < 2.1:
                x, z = c.x - dz * side * (ww / 2 + 0.17), c.y + dx * side * (ww / 2 + 0.17); p = Point(x, z)
                if here.contains(p) and not seatno.contains(p) and not near(taken_b, x, z, 0.62): mark(taken_b, x, z); OUT['benches'].append((round(x, 2), round(z, 2), round(math.atan2(dz * side, -dx * side), 2)) + ((1,) if high else ()))
            if lamps and (s % lamps) < 0.7:
                x, z = c.x + dz * side * (ww / 2 + 0.15), c.y - dx * side * (ww / 2 + 0.15); p = Point(x, z)
                if here.contains(p) and not seatno.contains(p) and all(math.hypot(a - x, b - z) >= 4 for i in range(-2, 3) for j in range(-2, 3) for a, b in taken_l.get((int(x // 2) + i, int(z // 2) + j), [])): mark(taken_l, x, z); OUT['lamps'].append((round(x, 2), round(z, 2)) + ((1,) if high else ()))
            s += 0.68
    print('  %-22s area %6.0f trees %4d benches %3d lamps %3d' % (name, R.area, len(OUT['trees']) - n0, len(OUT['benches']) - nb, len(OUT['lamps']) - nl))
    return R
def seat(x, z, r, high=False):
    if not near(taken_b, x, z, 0.5): mark(taken_b, x, z); OUT['benches'].append((round(x, 2), round(z, 2), round(r, 2)) + ((1,) if high else ()))
def lamp(x, z, high=False): mark(taken_l, x, z); OUT['lamps'].append((round(x, 2), round(z, 2)) + ((1,) if high else ()))
REGIONS = {'cp': clean(cp)}; HIGH = {'cp': False}
DRY = {'water_13', 'water_15'}; wat_n = U([clean(Polygon(w['polygon'], [h for h in w.get('holes', []) if len(h) > 2])) for w in L['water'] if w['id'] not in DRY])
GONE = set()

# what is built there already (src/levels/nycOwn.js): lots that are gone, and houses with ground of their own
import re
own_js = open(ROOT + '/src/levels/nycOwn.js', encoding='utf8').read(); GONE.update(re.findall(r"'(\w+)'", own_js[own_js.index('LOTS_OUT'):own_js.index('PARTS')]))
def rect(x, z, r, w, d, pad=0): return Polygon([on(x, z, r, u * (w / 2 + pad), v * (d / 2 + pad)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
un = lambda u, v: on(251.6, 279.2, -0.505, u, v)
UN_HOUSES = [list(rect(*un(-1.3, -19.6), -0.505, 11, 27, 0.1).exterior.coords), list(rect(*un(8.1, -11.8), -0.505, 10, 27.6, 0.1).exterior.coords), list(rect(*un(-12.7, 9.05), -0.505, 13, 4.9, 0.1).exterior.coords), list(rect(251.6, 279.2, -0.505, 4.4, 17.5, 0.1).exterior.coords)]
CP_SHEDS = U([rect(-436, 332.6, -0.138, 13, 69, 0.1), rect(-430.5, 292.9, -0.138, 13, 9.8, 0.1)])
def freedoms(R):
    """Four Freedoms Park: 120 little-leaf lindens in double rows down both sides of a lawn that narrows toward the room at the point."""
    A, B = (365.7, 261.1), (393.8, 224.6); l = math.dist(A, B); e = ((B[0] - A[0]) / l, (B[1] - A[1]) / l); n = (-e[1], e[0])
    p = lambda u, v: (A[0] + e[0] * u + n[0] * v, A[1] + e[1] * u + n[1] * v); half_ = lambda u: 1.5 + (u - 7) * 0.135
    for s in (-1, 1):
        for row_ in (0, 1):
            for k in range(30):
                u = 6.4 + k * 0.92 * 0.98; x, z = p(u, s * (half_(u) + 0.75 + row_ * 1.05))
                if R.buffer(-0.25).contains(Point(x, z)): tree(x, z, 'oak', 0.5 + 0.06 * h01(k, s + row_))
    for k in range(5): tree(*p(38.6, (k - 2) * 1.9), 'elm', 0.62)
def pier84(R): pass
def pier64(R): pass
zoo_ = by('w265347580'); thick_ = clean(zoo_.buffer(-0.85, join_style=2).buffer(0.85, join_style=2).intersection(zoo_))
OUT['houses'] = {'zoo': [(1.35, thick_)], 'zoo_walk': [(0.62, clean(zoo_.difference(thick_.buffer(0.02))))], 'tavern': [(1.0, U([by('w265347579'), by('w362647331')]))], 'rink_house': [(1.0, by('w265347591'))], 'arsenal_wing': [(1.82, by('w265347582'))], 'zoo_tickets': [(1.3, by('w265347584'))], 'mineral': [(1.1, by('w265347585'))],
    'zoo_walls': [(0.35, U([LineString(BYID[i].get('line') or BYID[i]['poly']).buffer(0.09, cap_style=2, join_style=2) for i in ('w1449560166', 'w1449560167', 'w1449560168', 'w1449560171')]))], 'boathouse': [(1, clean(Polygon(next(b for b in L['buildings'] if b['id'] == 'b2773')['footprint'])))]}
LP = {p['id']: clean(Polygon(p['polygon'])) for p in L['parks'] if len(p['polygon']) > 2}
PIERS_NEW = ['r11157444', 'r20781067', 'r20784929']
print('regions')
# ---- squares ----
bry = by('w22727025'); lawn_b = LP['park_54']
G['lawn'].append(clean(lawn_b)) # (Bryant Park's one great lawn, in its walk of gravel)
region('bryant', ['w22727025'], 'gravel', extra=U([by(i) for i in ('w702073785', 'w702073782', 'w702073787', 'w702073788', 'w702073789') if i in BYID]), floors=[('hex', Polygon([on(-9.6, 171.5, -GRID, u, v) for u, v in ((10, -11.6), (17.4, -11.6), (17.4, 1), (10, 1))]))], less=lawn_b.union(Polygon([on(-9.6, 171.5, -GRID, u, v) for u, v in ((17.3, -12.4), (40, -12.4), (40, 13), (17.3, 13))])), seats=0, lamps=0, points_as='plane')
region('grand_army', ['r16711715', 'r16711716', 'r16711717'], 'hex', less=Point(158.4, -56.2).buffer(0.1), lamps=0, seats=0, points_as='plane')
region('herald', ['w1121582607', 'r15001528', 'w1121932360'], 'hex', lamps=0, seats=0, path='hex')
region('greeley', ['w1121932385', 'r15004229', 'w1122124508'], 'hex', lamps=0, seats=0, path='hex')
region('columbus_n', ['r14893519', 'r14888295'], 'hex', seats=0)
region('dante', ['w154416663'], 'hex', grow=(1.9, 'plane')); region('tucker', ['w154416666'], 'hex', grow=(1.8, 'elm'))
region('coliseum', ['w262350725'], 'lawn', grow=(2.4, None), fence='iron')
region('balsley', ['w293720019'], 'hex', grow=(2.2, 'plane'))
# ---- the East Side ----
region('un_garden', ['r9340888', 'r16012634', 'r16009532', 'r16009529', 'r16009530', 'r16009531', 'r16009533', 'r16012636', 'r16012638', 'w1184574016', 'r12153101'], 'lawn', less=U([Polygon([(o[0], o[1]) for o in s]) for s in UN_HOUSES]), lamps=4.5)
region('hammarskjold', ['r6992452'], 'brick', grow=(2.4, 'plane'))
region('ralph_bunche', ['w385106972'], 'hex', grow=(2.2, 'elm')); region('trygve_lie', ['w455314804'], 'hex', grow=(2.0, 'plane'))
region('tudor_n', ['w23048485'], 'lawn', grow=(2.3, None), fence='iron'); region('tudor_s', ['w23048493'], 'lawn', grow=(2.3, None), fence='iron')
region('moses', ['w531580782', 'r16013950', 'w1184673296'], 'path', grow=(3, 'plane'), fence='mesh')
region('st_vartan', ['r14425097', 'w1082729243'], 'path', grow=(2.2, 'plane'), fence='iron')
region('sutton', ['r16000824', 'w996107909'], 'hex', grow=(2.1, 'plane'), fence='iron')
region('haswell', ['w997819338'], 'stone', grow=(2.4, 'elm'), fence='rail'); region('sycamores', ['w257389723'], 'hex', grow=(1.9, 'plane'), fence='iron')
region('catherine', ['w295969929'], 'path', grow=(2.2, 'plane'), fence='iron'); region('detmold', ['w343765233'], 'lawn', grow=(2.2, None), fence='rail')
region('tramway', ['w351201923'], 'hex', grow=(2.1, 'plane')); region('honey_locust', ['r11225305'], 'hex', grow=(2.0, 'elm')); region('coffey', ['w1183761752', 'w1183963690'], 'hex', grow=(2.2, 'elm'))
region('macarthur', ['w1183958467'], 'path', grow=(2.0, 'plane'), fence='iron')
region('new_wave', ['r16004390', 'w33804388'], 'stone', grow=(2.6, 'elm'), fence='rail')
# ---- Roosevelt Island ----
region('four_freedoms', ['w108315458'], 'lawn', keep=False, seats=0, lamps=0, row=lambda R, g: freedoms(R), path='stone')
region('southpoint', ['w237393267'], 'meadow', grow=(3.1, None, (0.55, 0.85)))
# ---- Long Island City ----
region('gantry', ['w25428484', 'r9141938', 'w232472175', 'w256192518', 'w547006252', 'w547006253', 'w763224354', 'w702695225'], 'lawn', path='hex', lamps=4)
region('gantry_piers', ['w296199836', 'w700373671', 'w700373676'], 'deck', fence='rail', lamps=0)
# ---- the Hudson shore ----
region('riverside_south', ['r20781076'], 'lawn', grow=(3.0, None, (0.55, 0.8)), lamps=4)
region('west_end', ['r23174506'], 'lawn', grow=(2.4, None, (0.55, 0.8)))
region('clinton_cove', ['r20812942'], 'lawn', grow=(2.6, None, (0.5, 0.75)))
region('pier97', ['w586069303', 'w837696042'], 'hex', high=True, fence='rail', less=Polygon([(-200, -260), (-190, -260), (-190, -215), (-200, -215)]))
region('pier96', ['r11157444'], 'deck', high=True, fence='rail')
region('pier84', ['w1525221468'], 'deck', high=True, fence='rail', row=lambda R, g: pier84(R))
region('pier84_land', ['w118116798'], 'hex', less=by('w1525221468'), grow=(2.0, 'plane'))
region('pier86', ['w150810572'], 'stone', high=True, lamps=0, seats=0, fence='rail')
region('pier83', ['w374102170'], 'path', high=True, lamps=0, seats=0, fence='rail'); region('pier81', ['r20784929'], 'path', high=True, lamps=0, seats=0, fence='rail')
region('pier76', ['w1525221477', 'w1023817153'], 'path', high=True, fence='rail', less=box(-379, 25, -340, 80) if False else None)
region('pier66', ['w174791015', 'w174791013', 'w905644267', 'w905645106'], 'deck', high=True, fence='rail', lamps=0, seats=0)
region('pier64', ['r20781067'], 'hex', high=True, fence='rail', row=lambda R, g: pier64(R))
region('chelsea_cove', ['r20781066', 'r20800243', 'r20800245'], 'lawn', path='hex', lamps=4, grow=(3.2, None, (0.5, 0.75)), less=CP_SHEDS)
region('chelsea_piers', ['r20800246', 'r20800247', 'r20800248'], 'path', lamps=0, seats=0, less=CP_SHEDS)
region('pier94', ['r20800106'], 'path', lamps=0, seats=0)
region('greenway', ['r20812914', 'r20812915', 'r20812916', 'r20812917', 'r20812918', 'r20812919', 'r20812920', 'r20812921', 'r20812922', 'r20812924', 'r20812933', 'r20812934', 'r20812935', 'r20812936', 'r20812937', 'r20812938', 'r20812939', 'r20812940', 'r20812941', 'w499081438', 'w499081440', 'w499081442', 'w499081443', 'w499081444', 'w499082591', 'w499105787', 'w888552538', 'w888552540', 'w888552564', 'w888552567', 'w888552568', 'r12668659', 'r20812925', 'r20812926', 'r20812927', 'r20812928', 'r20812930', 'r20812932'], 'lawn', grow=(2.7, None, (0.5, 0.72)), lamps=0, seats=0)
# ---- the West Side ----
region('chelsea_waterside', ['w22903972'], 'path', grow=(2.4, 'plane', (0.55, 0.8)), fence='iron')
region('chelsea_park', ['w22900959'], 'path', grow=(2.3, 'plane'), fence='iron')
region('dewitt_clinton', ['w22941918'], 'path', grow=(2.3, 'plane'), fence='iron')
region('abzug', ['r13678220', 'r16240737', 'r16240738', 'r16240739', 'r16240740', 'r13678221', 'r21323067', 'r21323068'], 'lawn', path='hex')
region('public_square', ['w1201126571', 'r16233426', 'r16233427', 'r16233428', 'r16239215'], 'bed', less=U([Point(-326.2, 163.6).buffer(5.2)]), grow=(2.6, 'elm'))
region('moore', ['w22961904'], 'path', grow=(2.0, 'plane'), fence='iron')
for n_, i_ in (('hells_kitchen', 'w266077859'), ('mccaffrey', 'w266077861'), ('matthews', 'w266097823'), ('aponte', 'w266113539'), ('penn_south_play', 'w257671578'), ('bennerson', 'w117994215'), ('sapolin', 'w1550934228'), ('sandbox', 'w822687811'), ('ederle', 'r10025591'), ('waterline', 'w1065159600'), ('gutenberg', 'w224057007')):
    region(n_, [i_], 'path', grow=(2.1, 'plane'), fence='iron')
region('penn_south', ['r15553997', 'r15554019'], 'lawn', grow=(3.0, None))
region('clinton_garden', ['w266077858'], 'bed', grow=(2.4, 'ornamental'), fence='iron')
region('lincoln_30', ['w705304809'], 'hex', grow=(2.0, 'elm')); region('mcmahon', ['w702078581'], 'lawn', grow=(2.4, 'elm')); region('moses_plaza', ['w108199253', 'w108199260'], 'hex', grow=(2.4, 'plane'))
for n_, i_ in (('greenacre', 'w86338375'), ('paley', 'w264003876'), ('poses', 'w334715965')): region(n_, [i_], 'hex', grow=(1.5, 'elm', (0.45, 0.6)), lamps=0, seats=0)

# ============================================================ out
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
def cells(g, s):
    """A shape in pieces no wider than s, so that a foot treads down only what is under it."""
    o = []
    for p in polys(g):
        x0, z0, x1, z1 = p.bounds
        for i in range(int(x0 // s), int(x1 // s) + 1):
            for j in range(int(z0 // s), int(z1 // s) + 1): o += [q for q in polys(p.intersection(box(i * s, j * s, (i + 1) * s, (j + 1) * s))) if q.area > 0.05]
    return o
def write():
    J = {'source': 'OpenStreetMap contributors, ODbL 1.0; tools/build_nyc_parks.py. Hundredths of a unit in ground, rocks, hedges and beds; units elsewhere (0.2 u a metre, +x east, -z north).'}
    J['ground'] = {k: flat(U(l)) for k, l in G.items() if l}
    J['deck'] = {k: flat(U(l)) for k, l in GH.items() if l}
    J['rocks'] = [crag(h, p) for h, p, _ in OUT['rocks']]
    J['hedges'] = [[h, int(hi), ring_(q.simplify(0.02).exterior)] for h, g, hi in OUT['hedges'] for q in cells(g, 2.4)]
    J['beds'] = [[int(hi), ring_(q.simplify(0.04).exterior)] for g, hi in OUT['beds'] for q in cells(g, 3) if q.area > 0.15]
    lines_ = [(k, LineString(l), 0) for k, l in OUT['walls']]
    gates = U([LineString(p['points']).buffer(max(0.3, p['width'] / 2 + 0.05)) for p in L['paths']] + [drive.buffer(0.2), path.buffer(0.1)])
    for k, g, hi in OUT['fences']:
        if g is None: continue
        for l in parts(clean_line(g.difference(gates) if k not in ('rail',) else g)):
            if l.length > 0.7: lines_.append((k, l.simplify(0.04), int(hi)))
    J['walls'] = [[k, hi, [round(v * 100) for q in l.coords for v in q]] for k, l, hi in lines_]
    kinds = sorted({q[2] for q in OUT['trees']}); J['kinds'] = kinds
    J['trees'] = [v for q in OUT['trees'] for v in (round(q[0] * 10), round(q[1] * 10), kinds.index(q[2]) + (100 if len(q) > 4 else 0), round(q[3] * 100))]
    for k in ('benches', 'lamps'):
        n = 3 if k == 'benches' else 2
        J[k] = [round(v * 100) for q in OUT[k] if len(q) == n for v in q]; J[k + 'High'] = [round(v * 100) for q in OUT[k] if len(q) > n for v in q[:n]]
    J['courts'] = OUT['courts']; J['play'] = playthings(); J['houses'] = {k: [[h, ring_(p.simplify(0.05).exterior)] for h, g in l for p in polys(g) if p.area > 0.3] for k, l in OUT['houses'].items()}
    J['drives'] = [[w, [round(v * 100) for q in l for v in q]] for w, l, _ in drives]
    J['lake'] = [ring_(lake.simplify(0.05).exterior)] + [ring_(Polygon(h).simplify(0.05).exterior) for h in lake.interiors]
    J['shapes'] = {'water_7': [ring_(max(polys(by('w22886740')), key=lambda p: p.area).simplify(0.03).exterior)]}
    J['piers'] = [ring_(max(polys(by(i)), key=lambda p: p.area).simplify(0.05).exterior) for i in PIERS_NEW]
    J['regions'] = [ring_(p.simplify(0.15).exterior) for k, g in REGIONS.items() if not HIGH[k] for p in polys(g) if p.area > 0.5]
    J['regionsHigh'] = [ring_(p.simplify(0.15).exterior) for k, g in REGIONS.items() if HIGH[k] for p in polys(g) if p.area > 0.5]
    J['noroad'] = sorted(car_free); J['narrow'] = sorted(TRANS); J['naturalWater'] = ['water_6', 'water_20']; J['dry'] = sorted(DRY)
    whole = unary_union([g.buffer(0.02) for g in REGIONS.values()]); own_ = clean(whole.buffer(0.6))
    J['noparks'] = [p['id'] for p in L['parks'] if p.get('surface') != 'pier' and len(p['polygon']) > 2 and clean(Polygon(p['polygon'])).intersection(own_).area > 0.6 * clean(Polygon(p['polygon'])).area]
    J['laidPiers'] = [p['id'] for p in L['parks'] if p.get('surface') == 'pier' and clean(Polygon(p['polygon'])).intersection(U([g for k, g in REGIONS.items() if HIGH[k]]).buffer(0.3)).area > 0.9 * clean(Polygon(p['polygon'])).area]
    f = ROOT + '/assets/levels/nyc_parks.json'
    json.dump(J, open(f, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
    print(os.path.getsize(f), 'bytes', {k: len(v) for k, v in J.items() if hasattr(v, '__len__') and k != 'source'})
def clean_line(g): return g
def playthings():
    """What stands on the playgrounds: [thing, x, z, turn, on a pier], set out on a loose grid inside each."""
    o = []; ORDER = ('tower', 'swings', 'dome', 'springs', 'slide', 'swings', 'seesaw', 'tower', 'sandbox', 'spinner')
    for n, g, *hi in OUT['play']:
        k = int(h01(g.centroid.x, g.centroid.y) * 10); c = clean(g.buffer(-0.75)); st = 2.5
        if c.is_empty: c = clean(g.buffer(-0.45))
        if c.is_empty: continue
        x0, z0, x1, z1 = c.bounds; q = prep(c); r = math.atan2(-CT[1], CT[0]); m = 0
        for i in range(int((x1 - x0) // st) + 1):
            for j in range(int((z1 - z0) // st) + 1):
                x, z = x0 + (i + 0.5) * min(st, max(st * 0.6, (x1 - x0) / (int((x1 - x0) // st) + 1))), z0 + (j + 0.5) * min(st, max(st * 0.6, (z1 - z0) / (int((z1 - z0) // st) + 1)))
                if q.contains(Point(x, z)) and (g.area < 120 or h01(i, j) < 0.62): o.append([ORDER[(k + m) % 10], round(x, 2), round(z, 2), round(r + (math.pi / 2 if h01(j, i) < 0.4 else 0), 2), int(bool(hi and hi[0]))]); m += 1
    return o
write()
import collections
print('trees', collections.Counter(t[2] for t in OUT['trees']), 'benches', len(OUT['benches']), 'lamps', len(OUT['lamps']), 'rocks', len(OUT['rocks']), 'walls', len(OUT['walls']))
if '--plot' in sys.argv:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    from matplotlib.path import Path as MP_; from matplotlib.patches import PathPatch
    i = sys.argv.index('--plot'); fn = sys.argv[i + 1]; ext = [float(v) for v in sys.argv[i + 2].split(',')] if len(sys.argv) > i + 2 else None
    COL = dict(lawn='#8fc060', wood='#5a8a3c', bed='#b5842f', meadow='#c8c060', path='#9a9a9a', drive='#505050', clay='#d08a50', rubber='#6070b0', sand='#f0e0a0', dirt='#a08060', court='#40a080', hex='#c0b8a8', stone='#e0dccc', brick='#c06a4a', sett='#707880', deck='#a07850', pink='#d8a090', turf='#40b050', gravel='#d8c8a0', line='#ffffff')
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
