"""Grant Park's ground as surveyed: assets/levels/chicago_grantpark.json from an OpenStreetMap extract.

  python tools/build_grant_park.py osm.json rail.json [--plot out.png]

osm.json / rail.json: Overpass "out geom" answers for 41.8665,-87.6260,41.8850,-87.6130 (leisure, landuse, natural, barrier,
building, man_made and footways; railway=rail). Everything comes out in the layout's units (0.2 u a metre, +X east, -Z north),
cut so that no two surfaces of the ground overlap: what is a path is in no bed, what is a bed is in no lawn. The level then
lays each at its own height with nothing fighting over a pixel. Needs shapely. Data: OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, sys, os
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union
from shapely import make_valid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, LA, LO = 0.2, 41.876, -87.62075
KX, KZ = 111320 * math.cos(math.radians(LA)) * S, 110574 * S
P = lambda q: ((q['lon'] - LO) * KX, -(q['lat'] - LA) * KZ)
A = [a for a in sys.argv[1:] if not a.startswith('--')]
osm = json.load(open(A[0], encoding='utf8'))['elements']
rail = json.load(open(A[1], encoding='utf8'))['elements']
L = json.load(open(ROOT + '/assets/levels/chicago_layout.json', encoding='utf8'))
MIL = json.load(open(ROOT + '/assets/levels/chicago_millennium.json', encoding='utf8'))

def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def clean(g): return unary_union(polys(make_valid(g)))
def line(e): return [P(q) for q in e.get('geometry') or [] if q]
def area(e):
    """The element as an area: a closed way, or a relation's outers less its inners."""
    if e['type'] == 'way':
        g = line(e)
        return clean(Polygon(g)) if len(g) > 3 and g[0] == g[-1] else None
    if e['type'] != 'relation': return None
    out, inn = [], []
    from shapely.ops import polygonize
    for role, dst in (('outer', out), ('inner', inn)):
        ls = [LineString([P(q) for q in m['geometry'] if q]) for m in e.get('members', []) if m.get('role') == role and len(m.get('geometry') or []) > 1]
        if ls: dst += list(polygonize(unary_union(ls)))
    return clean(unary_union(out).difference(unary_union(inn))) if out else None
tag = lambda e: e.get('tags', {})

# ---- where the park is: the blocks between its streets ----
SIDE = 1.2
BRIDGE = [r['id'] for r in L['roads'] if r['class'] and -12 < min(p[0] for p in r['points']) and max(p[0] for p in r['points']) < 24
          and -154 < min(p[1] for p in r['points']) and max(p[1] for p in r['points']) < -128]
roads = unary_union([LineString(r['points']).buffer(r['width'] / 2 + SIDE, cap_style=2, join_style=2) for r in L['roads'] if r['id'] not in BRIDGE and len(r['points']) > 1])
lots = unary_union([clean(Polygon(p['polygon'])) for p in L['parks'] if p['name'] in ('Grant Park', 'Maggie Daley Park', 'Millennium Park', 'Butler Field', 'Peanut Park') and len(p['polygon']) > 2])
art = next(l for l in L['landmarks'] if l['id'] == 'art_institute')
artbox = box(art['x'] - art['w'] / 2, art['z'] - art['d'] / 2, art['x'] + art['w'] / 2, art['z'] + art['d'] / 2)
# (the block runs on under the tracks between Michigan Avenue and the park)
whole = unary_union([lots, box(-56, -183, 0, 186), box(3, -183, 55, 186)])
park = clean(whole.difference(roads).intersection(unary_union([box(-57, -184, 58, 186.5), Polygon([(50, -184), (104, -184), (104, -158), (74, -146), (58, -128), (50, -128)])])))
park = clean(park.buffer(-0.7, join_style=2).buffer(0.7, join_style=2).intersection(park))
park = unary_union([p for p in polys(park) if p.area > 12]).difference(artbox)

ground_level = lambda t: t.get('tunnel') not in ('yes', 'building_passage', 'covered') and t.get('indoor') != 'yes' and not t.get('layer', '0').startswith('-') and not str(t.get('level', '0')).startswith('-')
# ---- paving ----
paths, plazas, pink = [], [], []
WALK = ('footway', 'path', 'pedestrian', 'steps', 'cycleway')
steps = []
for e in osm:
    t = tag(e); h = t.get('highway')
    if h not in WALK or not ground_level(t): continue
    if t.get('bridge') == 'yes' and t.get('layer', '0') != '0' and 'BP' in t.get('name', ''): continue
    a = area(e) if (t.get('area') == 'yes' or e['type'] == 'relation' or (h == 'pedestrian' and line(e) and line(e)[0] == line(e)[-1])) else None
    if a is not None and not a.is_empty:
        (plazas if h == 'pedestrian' or a.area > 3 else paths).append(a); continue
    g = line(e)
    if len(g) < 2: continue
    try: w = float(str(t.get('width', '0')).split()[0]) * S
    except ValueError: w = 0
    if t.get('footway') in ('crossing', 'sidewalk') and not LineString(g).within(park.buffer(1)): continue
    w = w or {'pedestrian': 1.5, 'steps': 0.6, 'cycleway': 0.8}.get(h, 0.62)
    paths.append(LineString(g).buffer(w / 2, join_style=1, cap_style=2, quad_segs=3))
    if h == 'steps': steps.append(LineString(g))
buck = next(e for e in osm if tag(e).get('name') == 'Buckingham Fountain')
bpoly = area(buck); bc = bpoly.centroid
# (the fountain's own plaza is crushed pink granite, walled by hedges; the rest of the park's paving is grey)
pinkzone = Point(bc.x, bc.y).buffer(24)
paths = clean(unary_union(paths).buffer(0.12, join_style=1, quad_segs=2).buffer(-0.12, join_style=1, quad_segs=2)); plazas = clean(unary_union(plazas))

water, beds, meadows, sand, turf = [], [], [], [], []
for e in osm:
    t = tag(e); a = None
    if t.get('natural') == 'water' or t.get('amenity') == 'fountain':
        a = area(e)
        if a is not None and a.area < 120 and ground_level(t): water.append(a)
    elif t.get('leisure') == 'garden' or t.get('landuse') == 'flowerbed' or t.get('natural') == 'shrubbery':
        a = area(e)
        if a is not None and a.area < 900: (meadows if 'Plate' in t.get('name', '') or t.get('name') == 'Lurie Garden' else beds).append((a, t.get('name', '')))
    elif t.get('landuse') == 'meadow':
        a = area(e)
        if a is not None: meadows.append((a, t.get('name', '')))
    elif t.get('natural') == 'sand':
        a = area(e)
        if a is not None: sand.append(a)

# ---- buildings the ground keeps clear of ----
built = unary_union([a for e in osm if tag(e).get('building') and tag(e)['building'] not in ('roof', 'no') for a in [area(e)] if a is not None and a.area > 0.4 and a.area < 600])

# ---- pitches ----
fields, courts = [], []
FIELD_LAWN = {'Lower Hutchinson Field': None, 'Upper Hutchinson Field': None}
for e in osm:
    t = tag(e)
    if t.get('sport') == 'baseball':
        q = line(e); xs = [p[0] for p in q]; zs = [p[1] for p in q]
        fields.append([min(xs), min(zs), max(xs), max(zs), t.get('surface') == 'clay'])
    elif t.get('sport') in ('tennis', 'pickleball'):
        q = line(e)[:4]; c = [sum(p[i] for p in q) / 4 for i in (0, 1)]
        d = [math.dist(q[0], q[1]), math.dist(q[1], q[2])]; k = 0 if d[0] > d[1] else 1
        r = math.atan2(-(q[k + 1][1] - q[k][1]), q[k + 1][0] - q[k][0])
        courts.append([t['sport'][0], round(c[0], 2), round(c[1], 2), round(r, 3), round(max(d), 2), round(min(d), 2)])
# (the skinned infields are surveyed too, as sand: each lies toward the corner of its field where home plate is)
diamonds, skins = [], []
for e in osm:
    t = tag(e)
    if t.get('natural') != 'sand': continue
    a = area(e)
    if a is None or a.area < 12: continue
    c = a.centroid; f = next((f for f in fields if f[0] - .3 < c.x < f[2] + .3 and f[1] - .3 < c.y < f[3] + .3), None)
    if not f: continue
    mid = sum((g[0] + g[2]) / 2 for g in fields if (g[0] > 0) == (f[0] > 0)) / sum(1 for g in fields if (g[0] > 0) == (f[0] > 0))
    sx = 1 if c.x < mid else -1; sz = 1 if c.y < (f[1] + f[3]) / 2 else -1
    x0, z0, x1, z1 = a.bounds; q = 0.87 * min(x1 - x0, z1 - z0) / 2 * math.sqrt(.5) * 1.18
    diamonds.append([round(c.x - sx * q, 2), round(c.y - sz * q, 2), sx, sz]); skins.append(a)
skins = unary_union(skins)
court_ground = []
for n in ('Maggie Daley Tennis Courts', 'Grant Pickleball Courts', 'Grant Tennis Courts'):
    a = next((area(e) for e in osm if tag(e).get('name') == n), None)
    if a is not None: court_ground.append(a)
court_ground = unary_union(court_ground)

# ---- the tracks west of the park: one strip of ballast, the rails on it ----
tr = [LineString(line(e)) for e in rail if tag(e).get('railway') == 'rail' and len(line(e)) > 1]
strip = clean(unary_union([l.buffer(0.55, cap_style=2) for l in tr]).buffer(0.8).buffer(-0.8)).intersection(clean(whole.difference(roads))).intersection(box(-42, -106, 0, 186)).difference(artbox)
strip = unary_union([p for p in polys(strip) if p.area > 6])
rails = []
for l in tr:
    g = l.intersection(strip)
    for q in (g.geoms if hasattr(g, 'geoms') else [g]):
        if q.geom_type == 'LineString' and q.length > 3: rails.append([[round(v, 2) for v in p] for p in q.simplify(0.05).coords])

# ---- cut each out of the next ----
cut = lambda g, *less: clean(g.intersection(park).difference(unary_union([x for x in less if not x.is_empty])))
bowl = bpoly.buffer(1.35, join_style=1)  # the pool, its coping and the ring of grass round it: the fountain's own model
waterU = cut(unary_union(water), bowl)
courtU = cut(court_ground)
strip = strip.difference(courtU)
ribbon = LineString(MIL['maggieDaley']['skatingRibbon']['centerline'] + MIL['maggieDaley']['skatingRibbon']['centerline'][:1]).buffer(0.72)
play = unary_union([clean(Polygon(g['polygon'])) for g in MIL['maggieDaley']['playGarden']])
skinU = cut(skins, courtU)
# (Grainger Plaza, round the Bean, and the rink below it: paved wall to wall)
deck = box(-47.3, -156.4, -38.2, -140.2)  # (over the restaurant, which is a building on the map)
plazaU = cut(plazas, waterU, courtU, skinU, strip, built, bowl).union(deck)
pathU = cut(paths, waterU, courtU, skinU, strip, built, plazaU, bowl, ribbon)
pave = unary_union([plazaU, pathU])
ring = clean(paths.intersection(box(16.6, -13.8, 43.6, 22.8))).convex_hull
pinkU = cut(pave.intersection(pinkzone).union(ring), bowl); plazaU = plazaU.difference(pinkzone); pathU = pathU.difference(pinkzone)
sandU = cut(unary_union(sand), pave, waterU, courtU, skinU, strip, play) if sand else Polygon()
meadowU = cut(unary_union([a for a, _ in meadows]), pave, waterU, strip, ribbon, play)
bedU = cut(unary_union([a for a, _ in beds if a.area < 260]), pave, waterU, courtU, skinU, strip, meadowU, built, bowl, ribbon, play)
roseU = unary_union([a for a, n in beds if 'Rose' in n or 'Formal' in n or n.startswith('Congress')])
flowerU = bedU.intersection(roseU); bedU = bedU.difference(roseU)
bedU = bedU.difference(ring); flowerU = flowerU.difference(ring)
plates = clean(unary_union([a for a, n in meadows if 'Plate' in n or n == 'Lurie Garden'])); lurieU = meadowU.intersection(plates); meadowU = meadowU.difference(plates)

# (the Pritzker's seats: inside the ring of pylons, between the stage and the lawn)
lawn = area(next(e for e in osm if tag(e).get('name') == 'The Great Lawn'))
seatU = cut(Polygon([(-27.6, -165.2), (-10.0, -165.2), (-9.9, -152), (-28, -152)]), pave, lawn.buffer(0.1), built)
seatU = unary_union([p for p in polys(seatU) if p.area > 1.5])

def out(g, tol=0.035, tile=48, least=0.12):
    """[ [ring, hole, hole...], ... ]: cut into tiles, so that no one polygon carries the whole park's holes."""
    g = clean(g.simplify(tol)); r = []
    if g.is_empty: return r
    x0, z0, x1, z1 = g.bounds
    for i in range(math.floor(x0 / tile), math.floor(x1 / tile) + 1):
        for j in range(math.floor(z0 / tile), math.floor(z1 / tile) + 1):
            for p in polys(g.intersection(box(i * tile, j * tile, (i + 1) * tile, (j + 1) * tile))):
                if p.area < least: continue
                r.append([[[round(x, 2), round(z, 2)] for x, z in ring.coords[:-1]] for ring in [p.exterior, *[h for h in p.interiors if Polygon(h).area > 0.03]]])
    return r
# ---- hedges, walls ----
polylines = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and not q.is_empty]
hedges, walls = [], []
def height(t, d):
    try: return float(str(t.get('height', d)).split()[0])
    except ValueError: return d
for e in osm:
    t = tag(e); b = t.get('barrier')
    if b not in ('hedge', 'wall', 'retaining_wall', 'fence'): continue
    if not ground_level(t): continue
    g = line(e)
    if len(g) < 2: continue
    l = LineString(g)
    if not l.intersects(park) or l.intersection(roads).length > l.length * 0.3 or l.intersects(bowl): continue
    if b == 'hedge':
        a = area(e) if t.get('area') == 'yes' or (g[0] == g[-1] and Polygon(g).buffer(-0.25).is_empty) else None
        sh = a if a is not None and not a.is_empty else l.buffer(0.14, cap_style=2, join_style=2)
        sh = clean(sh.difference(unary_union([strip])).intersection(park.buffer(0.3)))
        h = height(t, 1.1)
        sh = sh.simplify(0.04); x0, z0, x1, z1 = sh.bounds if not sh.is_empty else (0, 0, 0, 0)
        # (in pieces of 2 units: the game treads them down one by one)
        for i in range(math.floor(x0 / 2), math.floor(x1 / 2) + 1):
            for j in range(math.floor(z0 / 2), math.floor(z1 / 2) + 1):
                for p in polys(clean(sh.intersection(box(i * 2, j * 2, i * 2 + 2, j * 2 + 2)))):
                    if p.area > 0.03: hedges.append([round(min(h, 5) * S, 2), [[[round(x, 2), round(z, 2)] for x, z in r.coords[:-1]] for r in [p.exterior, *p.interiors]]])
    elif b != 'fence':
        for q in polylines(l.simplify(0.05).intersection(park.buffer(-0.15))):
            if q.length > 1: walls.append([[round(v, 2) for v in p] for p in q.coords])

# ---- trees: each where it stands ----
trees = []
keep = unary_union([seatU, lawn, ring, courtU, skinU, waterU, strip, built, roads.buffer(-0.7), bowl, artbox])
region = unary_union([park.buffer(1.6)])
for e in osm:
    if tag(e).get('natural') != 'tree': continue
    x, z = P(e); p = Point(x, z)
    if region.contains(p) and not keep.contains(p): trees.append([round(x, 1), round(z, 1)])
# ---- single things ----
things = {}
for e in osm:
    t = tag(e); n = t.get('name')
    if not n and not t.get('building'): continue
    a = area(e)
    if e['type'] == 'node': c = P(e)
    elif a is not None and not a.is_empty: c = (a.centroid.x, a.centroid.y)
    elif e['type'] == 'way' and line(e): m = LineString(line(e)).centroid if len(line(e)) > 1 else None; c = (m.x, m.y) if m else None
    else: continue
    if not c or not park.buffer(3).contains(Point(c)): continue
    r = [[round(v, 2) for v in p] for p in polys(a.simplify(0.04))[0].exterior.coords[:-1]] if a is not None and polys(a) else None
    if n: things.setdefault(n, {'x': round(c[0], 2), 'z': round(c[1], 2), **({'poly': r} if r and len(r) < 60 else {})})
pyl = []
for e in osm:
    if tag(e).get('building') == 'yes' and len(e.get('geometry') or []) == 20 and not tag(e).get('name'):
        a = area(e)
        if a.area < 0.6 and -30 < a.centroid.x < -7 and -170 < a.centroid.y < -126: pyl.append([round(a.centroid.x, 2), round(a.centroid.y, 2)])
WANT = ['Cloud Gate', 'Crown Fountain', 'Jay Pritzker Pavilion', 'Millennium Monument', 'McCormick Tribune Ice Rink', 'Joan W. and Irving B. Harris Theater for Music and Dance', 'Southwest Exelon Pavilion',
        'Southeast Exelon Pavilion', 'Northeast Exelon Pavilion', 'Northwest Exelon Pavilion / Millennium Park Information Center', 'James C. Petrillo Music Shell', 'Equestrian Indians (The Spearman)',
        'Equestrian Indians (The Bowman)', 'John Alexander Logan Monument', 'Abraham Lincoln: The Head of State', 'Agora', 'Grant Skate Park', 'Buckingham Fountain', 'Fountain Cafe', 'Bobtail Ice Cream & Coffee',
        'Buckingham North Comfort Station', 'Buckingham South Comfort Station', 'The Great Lawn', 'The Seam', 'Light Plate', 'Dark Plate', 'West Hedge', "Cancer Survivors' Garden", 'City Mini Golf', 'Chicago Stock Exchange Arch',
        'Rosenberg Fountain (Hebe)', 'Lurie Garden', 'McDonald\'s Cycle Center', 'Spirit of Music (Theodore Thomas Memorial)']
J = {'meta': {'units': 'chicago_layout units (0.2 u/m), +X east, -Z north; polygons [outer ring, hole...]', 'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_grant_park.py'},
     'park': out(park, 0.1, 400), 'bridgeRoads': BRIDGE,
     'ground': {'path': out(pathU), 'plaza': out(plazaU), 'pink': out(pinkU), 'bed': out(bedU, 0.06), 'flower': out(flowerU), 'meadow': out(meadowU), 'lurie': out(lurieU), 'seat': out(seatU), 'sand': out(sandU, 0.06), 'water': out(waterU), 'court': out(courtU), 'skin': out(skinU, 0.02), 'ballast': out(strip, 0.08)},
     'rails': rails, 'hedges': hedges, 'walls': walls, 'trees': trees, 'courts': courts, 'diamonds': diamonds, 'pylons': pyl,
     'steps': [[[round(v, 2) for v in p] for p in s.coords] for s in steps if s.within(park) and s.length > 0.3],
     'things': {k: things[k] for k in WANT if k in things}}
o = ROOT + '/assets/levels/chicago_grantpark.json'
open(o, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':'), ensure_ascii=False))
print(os.path.getsize(o) // 1024, 'KB; roads that are the BP Bridge:', BRIDGE)
print({k: (len(v), sum(len(r) for p in v for r in p)) for k, v in J['ground'].items()}, 'hedges', len(hedges), 'walls', len(walls), 'trees', len(trees), 'courts', len(courts), 'pylons', len(pyl), 'rails', len(rails), 'steps', len(J['steps']))
print('missing', [k for k in WANT if k not in things])
if '--plot' in sys.argv:
    from PIL import Image, ImageDraw
    k = 8; im = Image.new('RGB', (170 * k, 380 * k), (40, 40, 46)); d = ImageDraw.Draw(im); T = lambda p: ((p[0] + 60) * k, (p[1] + 188) * k)
    C = {'path': (190, 185, 175), 'plaza': (215, 210, 200), 'pink': (222, 176, 160), 'bed': (120, 150, 60), 'flower': (210, 90, 140), 'meadow': (150, 150, 100), 'lurie': (150, 110, 200), 'seat': (200, 60, 50), 'sand': (230, 210, 150), 'water': (70, 140, 220), 'court': (40, 120, 90), 'skin': (205, 165, 100), 'ballast': (110, 100, 95)}
    for p in J['park']:
        d.polygon([T(q) for q in p[0]], fill=(70, 105, 50))
        for h in p[1:]: d.polygon([T(q) for q in h], fill=(40, 40, 46))
    from itertools import chain
    for n, c in C.items():
        for p in J['ground'][n]:
            m = Image.new('1', im.size); 
            xs = [T(q)[0] for q in p[0]]; zs = [T(q)[1] for q in p[0]]; bx = (int(min(xs)), int(min(zs)), int(max(xs)) + 2, int(max(zs)) + 2)
            m = Image.new('L', (max(1, bx[2] - bx[0]), max(1, bx[3] - bx[1]))); dm = ImageDraw.Draw(m)
            dm.polygon([(T(q)[0] - bx[0], T(q)[1] - bx[1]) for q in p[0]], fill=255)
            for h in p[1:]: dm.polygon([(T(q)[0] - bx[0], T(q)[1] - bx[1]) for q in h], fill=0)
            im.paste(c, bx[:2], m)
    for h, p in hedges: d.polygon([T(q) for q in p[0]], fill=(20, 60, 20))
    for w in walls: d.line([T(q) for q in w], fill=(255, 255, 255))
    for x, z in trees: a, b = T((x, z)); d.ellipse((a - 5, b - 5, a + 5, b + 5), outline=(20, 200, 40))
    for r in rails: d.line([T(q) for q in r], fill=(0, 0, 0))
    for hx, hz, sx, sz in diamonds: a, b = T((hx, hz)); d.ellipse((a - 5, b - 5, a + 5, b + 5), fill=(255, 0, 0))
    for n, v in J['things'].items(): a, b = T((v['x'], v['z'])); d.text((a, b), n[:22], fill=(255, 255, 0))
    im.save(sys.argv[sys.argv.index('--plot') + 1])
