"""The Museum Campus, Burnham Harbor and Northerly Island as surveyed: assets/levels/chicago_museumcampus.json.

  python tools/build_museum_campus.py osm.json [--plot out.png]

osm.json: an Overpass "out geom" answer for 41.8505,-87.6215,41.8690,-87.6030. The ground is cut as Grant Park's is
(tools/build_grant_park.py): no two surfaces overlap. Units: the layout's (0.2 u a metre, +X east, -Z north).
Data: OpenStreetMap contributors, ODbL 1.0. Needs shapely.
"""
import json, math, os, sys
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely import make_valid
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, LA, LO = 0.2, 41.876, -87.62075
KX, KZ = 111320 * math.cos(math.radians(LA)) * S, 110574 * S
P = lambda q: ((q['lon'] - LO) * KX, -(q['lat'] - LA) * KZ)
osm = json.load(open(sys.argv[1], encoding='utf8'))['elements']
lay = lambda n: json.load(open(f'{ROOT}/assets/levels/{n}.json', encoding='utf8'))
L, SF, GP = lay('chicago_layout'), lay('chicago_soldier_field_site'), lay('chicago_grantpark')
tag = lambda e: e.get('tags', {})
def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
clean = lambda g: unary_union(polys(make_valid(g)))
U = lambda l: clean(unary_union([g for g in l if g is not None and not g.is_empty])) if l else Polygon()
line = lambda e: [P(q) for q in e.get('geometry') or [] if q]
def area(e):
    if e['type'] == 'way':
        g = line(e); return clean(Polygon(g)) if len(g) > 3 and g[0] == g[-1] else None
    if e['type'] != 'relation': return None
    r = {}
    for role in ('outer', 'inner'):
        ls = [LineString([P(q) for q in m['geometry'] if q]) for m in e.get('members', []) if m.get('role') == role and len(m.get('geometry') or []) > 1]
        r[role] = unary_union(list(polygonize(unary_union(ls)))) if ls else Polygon()
    return clean(r['outer'].difference(r['inner'])) if not r['outer'].is_empty else None
ground = lambda t: t.get('tunnel') not in ('yes', 'building_passage', 'covered') and t.get('indoor') != 'yes' and not str(t.get('layer', '0')).startswith('-') and not str(t.get('level', '0')).startswith('-')

# ---- the land: the layout's lawns and plazas east of the Drive, off its streets and out of the water ----
def poly(q):
    q = q.get('polygon') if isinstance(q, dict) else q
    return clean(Polygon(q)) if q and len(q) > 2 else Polygon()
WID = {'minor': 4, 'major': 7, 'lsd': 7}
roads = U([LineString(r['points']).buffer(max(r['width'], WID.get(r['class'], 4)) / 2 + 1.2, cap_style=2, join_style=2) for r in L['roads'] if len(r['points']) > 1])
drive = [p for i in ('road_513', 'road_514') for p in next(r['points'] for r in L['roads'] if r['id'] == i)]
east = Polygon(sorted([p for p in drive if 186 < p[1] < 440], key=lambda p: p[1]) + [[60, 440], [270, 440], [270, 186]]).buffer(0)
land = U([poly(p['polygon']) for p in L['parks'] if p['kind'] != 'beach' and p.get('surface') not in ('railyard', 'parking')] + [poly(SF['northPlaza'])] + [poly(p) for p in SF['plazas']])
wet = U([poly(w['polygon']) for w in L['water'] if w['kind'] == 'lake'] + [poly(p['polygon']) for p in L['parks'] if p['kind'] == 'beach'])
lots = U([poly(p['polygon']) for p in SF['parking'] if p.get('parking') in ('surface', '')])
grant = U([Polygon(p[0], p[1:]) for p in GP['park']])
yard = U([poly(p['polygon']) for p in L['parks'] if p.get('surface') in ('railyard', 'parking')])
park = clean(land.intersection(unary_union([box(24, 186.4, 262, 431.2).intersection(east), box(84, 155, 262, 187)])).difference(U([roads, wet, lots, yard, grant.buffer(0.02)])))
park = U([p for p in polys(park.buffer(-0.25, join_style=2).buffer(0.25, join_style=2)) if p.area > 3])

# ---- paving ----
paths, plazas = [], [poly(SF['northPlaza'])] + [poly(p) for p in SF['plazas']]
for e in osm:
    t = tag(e); h = t.get('highway')
    if h not in ('footway', 'path', 'pedestrian', 'steps', 'cycleway') or not ground(t): continue
    g = line(e); a = area(e) if t.get('area') == 'yes' or e['type'] == 'relation' or (h == 'pedestrian' and g and g[0] == g[-1]) else None
    if a is not None: (plazas if a.area > 3 else paths).append(a); continue
    if len(g) < 2: continue
    trail = 'Lakefront Trail' in t.get('name', '')
    paths.append(LineString(g).buffer((1.1 if trail else {'pedestrian': 1.5, 'steps': 0.6, 'cycleway': 0.8}.get(h, 0.62)) / 2, cap_style=2, quad_segs=3))
paths = clean(U(paths).buffer(0.12, quad_segs=2).buffer(-0.12, quad_segs=2)); plazas = U(plazas)
beds, meadows, ponds = [], [], []
for e in osm:
    t = tag(e); a = area(e)
    if a is None: continue
    if t.get('natural') == 'water' or t.get('amenity') == 'fountain':
        if a.area < 700 and ground(t) and 'marina' != t.get('leisure'): ponds.append(a)
    elif t.get('leisure') == 'garden' or t.get('landuse') == 'flowerbed' or t.get('natural') == 'shrubbery': beds.append(a)
    elif t.get('natural') in ('grassland', 'scrub') or t.get('landuse') == 'meadow': meadows.append(a)
stadium = next(area(e) for e in osm if tag(e).get('name') == 'Soldier Field' and tag(e).get('building'))
cut = lambda g, *less: clean(g.intersection(park).difference(U(list(less))))
pondU = cut(U(ponds), stadium); bedU = cut(U(beds), pondU); pathU = cut(paths, pondU, bedU)
plazaU = cut(plazas, pondU, bedU, pathU); meadowU = cut(U(meadows), pondU, bedU, pathU, plazaU)

# ---- what is built ----
def rect(a):
    q = list(a.minimum_rotated_rectangle.exterior.coords)[:4]; e = [math.dist(q[0], q[1]), math.dist(q[1], q[2])]; k = 0 if e[0] >= e[1] else 1
    return [round(a.centroid.x, 2), round(a.centroid.y, 2), round(max(e), 2), round(min(e), 2), round(math.atan2(-(q[k + 1][1] - q[k][1]), q[k + 1][0] - q[k][0]), 3)]
BIG = ('Soldier Field', 'Field Museum', 'Shedd Aquarium', 'Adler Planetarium', 'Waldron Parking Deck')
big = [area(e) for e in osm if tag(e).get('name') in BIG and tag(e).get('building')]
sheds, allb = [], []
for e in osm:
    t = tag(e)
    if not t.get('building') or t.get('name') in BIG or t['building'] in ('stadium', 'museum', 'parking', 'apartments'): continue
    a = area(e)
    if a is None or a.area < 0.25: continue
    c = a.centroid
    if not (park.buffer(1.5).contains(c)) or any(b.contains(c) for b in big): continue
    sheds.append(rect(a) + [t.get('name', ''), t['building']]); allb.append(a)
trees, cell = [], {}
keep = U([pondU, roads.buffer(-0.5), lots, wet] + [b.buffer(0.7) for b in big] + [a.buffer(0.3) for a in allb])
for e in osm:
    if tag(e).get('natural') != 'tree': continue
    x, z = P(e); p = Point(x, z)
    if not park.buffer(0.6).contains(p) or keep.contains(p): continue
    k = (int(x // 1.3), int(z // 1.3))   # (planted closer than a crown here: one stands for both)
    if k in cell: continue
    cell[k] = 1; trees.append([round(x, 1), round(z, 1)])
docks, fingers = [], []
for e in osm:
    t = tag(e); g = line(e)
    if t.get('man_made') != 'pier' or len(g) < 2: continue
    m = LineString(g)
    if not (116 < m.centroid.x < 200 and 215 < m.centroid.y < 432): continue
    if g[0] == g[-1]: # (drawn round its edge: its long middle line)
        r = rect(area(e)) if area(e) is not None and area(e).area > 0.05 else None
        if not r: continue
        c, s = math.cos(r[4]), -math.sin(r[4]); g = [(r[0] - c * r[2] / 2, r[1] - s * r[2] / 2), (r[0] + c * r[2] / 2, r[1] + s * r[2] / 2)]; m = LineString(g)
    (docks if t.get('name', '').startswith('Dock') or m.length > 7 else fingers).append([[round(v, 2) for v in p] for p in m.simplify(0.05).coords])
things = {}
for e in osm:
    t = tag(e); n = t.get('name')
    if not n or not (t.get('tourism') or t.get('historic') or t.get('amenity') or t.get('building') or t.get('leisure')): continue
    a = area(e); c = P(e) if e['type'] == 'node' else (a.centroid.x, a.centroid.y) if a is not None and not a.is_empty else None
    if c and 26 < c[0] < 262 and 184 < c[1] < 431: things[n] = [round(c[0], 2), round(c[1], 2)] + (rect(a)[2:5] if a is not None else [])
outline = {n: [[round(v, 2) for v in p] for p in max(polys(area(e)), key=lambda p: p.area).simplify(0.05).exterior.coords[:-1]] for e in osm for n in [tag(e).get('name')] if n in BIG and tag(e).get('building')}
def out(g, tol=0.04, least=0.12):
    r = []
    for p in polys(g):
        if p.area < least: continue
        q = p.simplify(tol)
        for q in polys(q): r.append([[[round(x, 2), round(z, 2)] for x, z in ring.coords[:-1]] for ring in [q.exterior, *q.interiors] if len(ring.coords) > 3])
    return r
J = {'meta': {'units': 'chicago_layout units (0.2 u/m), +X east, -Z north; polygons [outer ring, hole...]', 'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_museum_campus.py'},
     'park': out(park, 0.08, 2), 'ground': {'path': out(pathU, 0.05), 'plaza': out(plazaU, 0.05), 'bed': out(bedU, 0.06), 'meadow': out(meadowU, 0.12), 'pond': out(pondU)},
     'trees': trees, 'sheds': sheds, 'docks': docks, 'fingers': fingers, 'things': things, 'outline': outline}
o = ROOT + '/assets/levels/chicago_museumcampus.json'
open(o, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':'), ensure_ascii=False).replace('\u015b', 's').replace('\u00ed\u010d', 'ic'))  # (names in letters the game's fonts carry)
print(os.path.getsize(o) // 1024, 'KB', {k: (len(v), sum(len(r) for p in v for r in p)) for k, v in J['ground'].items()}, 'park', len(J['park']), round(park.area), 'trees', len(trees), 'sheds', len(sheds), 'docks', len(docks), 'fingers', len(fingers), 'things', len(things))
if '--plot' in sys.argv:
    from PIL import Image, ImageDraw
    k = 7; im = Image.new('RGB', (240 * k, 250 * k), (40, 44, 60)); d = ImageDraw.Draw(im); T = lambda p: ((p[0] - 24) * k, (p[1] - 184) * k)
    def fill(ps, c):
        for p in ps:
            m = Image.new('L', im.size); q = ImageDraw.Draw(m); q.polygon([T(v) for v in p[0]], fill=255)
            for h in p[1:]: q.polygon([T(v) for v in h], fill=0)
            im.paste(c, (0, 0), m)
    fill(J['park'], (70, 105, 50))
    for n, c in {'path': (200, 195, 180), 'plaza': (225, 215, 195), 'bed': (190, 110, 60), 'meadow': (150, 150, 90), 'pond': (70, 140, 220)}.items(): fill(J['ground'][n], c)
    for x, z in trees: a, b = T((x, z)); d.ellipse((a - 4, b - 4, a + 4, b + 4), outline=(20, 220, 40))
    for l in docks: d.line([T(q) for q in l], fill=(255, 230, 150), width=4)
    for l in fingers: d.line([T(q) for q in l], fill=(255, 230, 150), width=1)
    for s in sheds: a, b = T(s); d.rectangle((a - 4, b - 4, a + 4, b + 4), outline=(255, 60, 60))
    for n, q in outline.items(): d.polygon([T(v) for v in q], outline=(255, 0, 0))
    for n, v in things.items(): d.text(T(v), n[:20], fill=(255, 255, 0))
    im.save(sys.argv[sys.argv.index('--plot') + 1])
