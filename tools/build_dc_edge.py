"""The first row beyond the map's north, east and south edges: assets/levels/dc_edge.json.

  python tools/build_dc_edge.py layout.json south_b.json south_r.json south_h.json

The streets that reach the edge run on to I Street in the north and to Third Street in the east; between them the other halves of the blocks:
offices downtown, terraces on Capitol Hill, with trees at the kerb. Nobody can go there: they are to look at.
Streets: OpenStreetMap contributors, ODbL 1.0 (as in dc_layout.json). The houses are set out by rule, not surveyed. Needs shapely.
South of the map (Southwest as far as P Street, the ballpark, the Navy Yard's river front) streets and houses are the real ones: south_b, south_r: Overpass
answers (building; highway, leisure) for 38.8705,-77.0228,38.8757,-77.0015; south_h: DC GIS "Buildings - 3D", CC BY 4.0: [[x0, z0, x1, z1, highest m, median m]].
"""
import json, math, os, sys
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = json.load(open(sys.argv[1], encoding='utf8')); B = L['bounds']; L['roads'] = [r for r in L['roads'] if not str(r.get('id', '')).startswith('edge_')] # (the dump has this file's own streets in it)
rnd = lambda *a: (math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1
N0, N1, IST = B['minZ'], -299.9, -295.0; E0, E1, THIRD = B['maxX'], 496.0, 486.2; WEST, FAR = -456, 360
roads = []
for r in L['roads']:
    if r['kind'] == 'alley' or r['expressway'] or r['width'] < 4 or 'Parkway' in (r['name'] or ''): continue
    P = r['points']
    for a, b in ((P[1], P[0]), (P[-2], P[-1])):
        d = math.dist(a, b) or 1; ux, uz = (b[0] - a[0]) / d, (b[1] - a[1]) / d
        if b[1] < N0 + 0.05 and uz < -0.35 and WEST < b[0]: to = N1 - 1.5 if 'Capitol' not in r['name'] else N1 - 1.5
        elif b[0] > E0 - 0.05 and ux > 0.35 and b[1] > N0 + 2 and b[1] < 262: to = None
        else: continue
        k = (N1 - b[1]) / uz if to else (E1 - b[0]) / ux; q = [round(b[0] + ux * k, 2), round(b[1] + uz * k, 2)]
        roads.append(dict(id='edge_%d' % len(roads), name=r['name'], width=r['width'], kind=r['kind'], expressway=False, points=[b, q]))
roads.append(dict(id='edge_i', name='I Street Northwest', width=7, kind='major', expressway=False, points=[[WEST, IST], [FAR, IST]]))
roads.append(dict(id='edge_3', name='3rd Street Northeast', width=4.5, kind='minor', expressway=False, points=[[THIRD, N0 + 1], [THIRD, -40.1]]))
roads.append(dict(id='edge_3s', name='3rd Street Southeast', width=4.5, kind='minor', expressway=False, points=[[THIRD, -40.1], [THIRD, 256]]))
ways = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.3, cap_style=2, join_style=2) for r in roads])
shown = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.2, cap_style=2, join_style=2, mitre_limit=2) for r in L['roads'] if len(r['points']) > 1])
polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon']

# ---- downtown: each half block cut across into one to four houses ----
houses = []
land = box(WEST, N1 - 0.2, FAR, N0 - 0.35).difference(ways).difference(shown).difference(box(WEST - 9, IST - 9, FAR + 9, IST + 4.8))
for p in polys(land):
    x0, z0, x1, z1 = p.bounds
    if p.area < 9 or x1 - x0 < 2.4: continue
    n = max(1, round((x1 - x0) / 11.5)); cuts = [x0 + (x1 - x0) * (k + (rnd(x0, k) - 0.5) * 0.3 * (0 < k < n)) / n for k in range(n + 1)]
    for a, b in zip(cuts, cuts[1:]):
        for q in polys(p.intersection(box(a + 0.02, z0 - 1, b - 0.02, z1 + 1)).simplify(0.25)):
            if q.area < 6: continue
            c = q.centroid; R = q.buffer(-0.1, join_style=2); R = max(polys(R), key=lambda g: g.area); ring = [[round((x - c.x) * 100), round((z - c.y) * 100)] for x, z in list(R.exterior.coords)[:-1]]
            k = rnd(c.x, c.y); west = c.x < -300; top = 5.2 + k * 2.6 if west else 7.2 + k * 2.2; thin = min(b - a, z1 - z0) < 4
            houses.append([round(c.x * 100), round(c.y * 100), ring, round((3.2 + k * 1.2 if thin else top) * 100), int(rnd(c.y, c.x, 5) * 7)])
# ---- the Hill: terraces along both sides of Third Street ----
rows, taken = [], []
def terrace(x, z0, z1, rot, d):
    z = z0
    while z1 - z > 2.6:
        w = min(z1 - z, 5.5 + rnd(x, z) * 5); w = z1 - z if z1 - z - w < 2.6 else w
        rows.append([round(x * 100), round((z + w / 2) * 100), round(rot, 3), round(w * 100) - 3, round(d * 100), 9 + int(rnd(z, x) * 3)]); z += w
for x0, x1, rot in ((E0 + 0.25, THIRD - 2.25 - 1.25, math.pi / 2), (THIRD + 2.25 + 1.25, E1 + 1.6, -math.pi / 2)):
    for p in polys(box(x0, N0 + 2, x1, 256).difference(unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.35, cap_style=2) for r in roads if not r['id'].startswith('edge_3')]))):
        a, b, c, d = p.bounds
        r = p.simplify(0.3); z0, z1 = b, d
        while z0 < z1 and not r.buffer(0.05).contains(box(x0, z0, x1, z0 + 0.3)): z0 += 0.2
        while z1 > z0 and not r.buffer(0.05).contains(box(x0, z1 - 0.3, x1, z1)): z1 -= 0.2
        if z1 - z0 > 2.6: terrace((x0 + x1) / 2, z0 + 0.1, z1 - 0.1, rot, min(4.4, x1 - x0))
# ---- the south: streets, houses and the ballpark as they are ----
S0, S1, SW, SE = B['maxZ'], 358.4, 150.2, B['maxX']; LA, LO = 38.888, -77.03; K = 111320 * math.cos(math.radians(LA)) * .2
at = lambda g: [((p['lon'] - LO) * K, (LA - p['lat']) * 22114.8) for p in g]; osm = lambda f: [e for e in json.load(open(f, encoding='utf8'))['elements'] if e.get('geometry')]
from shapely.ops import linemerge
strip = box(SW, S0, SE, S1); names = {}
for e in osm(sys.argv[3]):
    t = e['tags']
    if t.get('highway') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street') and len(e['geometry']) > 1 and not t.get('tunnel'): names.setdefault((t.get('name') or '', t['highway'] == 'primary' or 'South Capitol' in (t.get('name') or '')), []).append(LineString(at(e['geometry'])))
south, ends = [], [(p, r) for r in L['roads'] for p in (r['points'][0], r['points'][-1]) if abs(p[1] - S0) < 0.6 and p[0] > SW and not r['expressway']]
for (name, major), ls in sorted(names.items()):
    m = linemerge(ls)
    for l in (m.geoms if hasattr(m, 'geoms') else [m]):
        g = l.intersection(strip)
        for q in (g.geoms if hasattr(g, 'geoms') else [g]):
            if q.geom_type != 'LineString' or q.length < 5 or not name or q.is_ring and q.length < 16: continue
            P = [[round(x, 2), round(z, 2)] for x, z in q.simplify(0.12).coords]
            if any(o['name'][:9] == name[:9] and LineString(o['points']).buffer(4 if major else 1.8).contains(q.interpolate(0.5, normalized=True)) for o in south): continue # (its other carriageway: one here, as inside)
            for k in (0, -1):
                if abs(P[k][1] - S0) < 0.4: # (on from where the street inside ends)
                    n = min(ends, key=lambda e: abs(e[0][0] - P[k][0]) + (0 if e[1]['name'] == name else 1.5))
                    if abs(n[0][0] - P[k][0]) < 3: P[k] = list(n[0])
            south.append(dict(id='edge_s%d' % len(south), name=name, width=7 if major else 4.5, kind='major' if major else 'minor', expressway=False, points=P))
sways = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.0, cap_style=2, join_style=2) for r in south]); inner = unary_union([affinity.rotate(box(b['x'] - b['w'] / 2, b['z'] - b['d'] / 2, b['x'] + b['w'] / 2, b['z'] + b['d'] / 2), -math.degrees(b['rot'])) for b in L['buildings'] if b['z'] > S0 - 40])
heights = json.load(open(sys.argv[4])); blocks = []; park = {}
for e in osm(sys.argv[2]) + [e for e in osm(sys.argv[3]) if e['tags'].get('leisure') in ('stadium', 'pitch')]:
    t = e['tags']; P = at(e['geometry'])
    if len(P) < 4: continue
    g = Polygon(P).buffer(0); c = g.centroid
    if t.get('leisure') == 'stadium': park['ring'] = [[round(x * 100), round(z * 100)] for x, z in list(g.simplify(0.25).exterior.coords)[:-1]]; ball = g; continue
    if t.get('leisure') == 'pitch':
        if t.get('sport') == 'baseball': park['field' if c.x > 360 else 'diamond'] = [[round(x * 100), round(z * 100)] for x, z in list(g.simplify(0.15).exterior.coords)[:-1]]
        continue
    if g.bounds[3] > S1 + 6 or not SW < c.x < SE or g.bounds[3] < S0 + 2 or g.intersection(inner).area > 0.12 * g.area: continue
    if g.bounds[1] < S0 - 0.3: # (one that stands across the edge, and is not inside: what of it lies out here)
        g = max(polys(g.intersection(box(SW, S0 + 0.3, SE, S1))), key=lambda q: q.area, default=None)
        if g is None or g.area < 8: continue
        c = g.centroid
    a, b, c1, d = g.bounds; over = [((min(c1, v[2]) - max(a, v[0])) * (min(d, v[3]) - max(b, v[1])) / ((v[2] - v[0]) * (v[3] - v[1]) + 1e-6), v[5] if v[5] > 3 else v[4]) for v in heights if min(c1, v[2]) > max(a, v[0]) and min(d, v[3]) > max(b, v[1])]; h = max(over, default=(0, 0))
    m = h[1] if h[0] > 0.25 else 3.4 * float(t.get('building:levels') or 0) or (9 if g.area < 25 else 14); q = g.difference(sways).simplify(0.3)
    for p in polys(q):
        if p.area > 1.6: blocks.append((p, m, t))
houses_s = []
def shop(p, H, k): c = p.centroid; houses_s.append([round(c.x * 100), round(c.y * 100), [[round((x - c.x) * 100), round((z - c.y) * 100)] for x, z in list(p.exterior.coords)[:-1]], round(H * 100), k])
# (a row of small houses is one long one here: each its own footprint would be three hundred of them)
small = unary_union([p.buffer(0.2, join_style=2) for p, m, t in blocks if m < 13 and p.area < 26 or p.area < 5]).buffer(-0.2, join_style=2)
for p in polys(small):
    p = p.simplify(0.5)
    if p.geom_type == 'Polygon' and p.area > 4: shop(p, 1.9 + rnd(p.centroid.x, p.centroid.y) * 0.5, 3 if rnd(p.centroid.y, p.centroid.x) < 0.8 else 6)
for p, m, t in blocks:
    if m < 13 and p.area < 26 or p.area < 5 or p.is_empty or ball.buffer(-1).intersects(p.representative_point()): continue
    H = max(1.4, m * 0.2); k = 6 if m < 16 else [2, 4, 1, 5, 2, 4, 6][int(rnd(p.centroid.x, p.centroid.y) * 7)]
    if 'parking' in t.get('building', '') or 'Garage' in (t.get('name') or ''): k, H = 7, max(H, 3.4)
    shop(p, H, k)
lawns = [] # (each block's green: gardens and yards west of South Capitol Street, and the river's bank in the east)
for r in polys(strip.difference(sways.buffer(0.25)).difference(unary_union([ball.buffer(4), box(361, S0, 408, S1), box(408, S0, SE, 331)])).buffer(-0.35).simplify(0.3)):
    if r.area > 9: lawns.append([[round(x * 100), round(z * 100)] for x, z in list(r.exterior.coords)[:-1]])
trees_s = []; solid = unary_union([p.buffer(0.7) for p, m, t in blocks] + [ball.buffer(1.2)]); free = strip.difference(sways).difference(solid)
def plant(x, z, k): 
    if free.contains(Point(x, z)) and all(math.hypot(x - u / 100, z - v / 100) > 2.6 for u, v, _ in trees_s): trees_s.append([round(x * 100), round(z * 100), k])
for r in south: # (at the kerbs)
    l = LineString(r['points']); k = 2.0
    while k < l.length - 1:
        a, b, m = l.interpolate(k - 0.2), l.interpolate(k + 0.2), l.interpolate(k); q = math.dist(a.coords[0], b.coords[0]) or 1; ux, uz = (b.x - a.x) / q, (b.y - a.y) / q; o = r['width'] / 2 + 1.2
        for s in (1, -1):
            if rnd(m.x, m.y, s) < 0.72: plant(m.x - uz * o * s, m.y + ux * o * s, 0 if rnd(m.y, m.x) < 0.5 else 1)
        k += 5.2
grove = [box(SW, S0, 172, S1), box(290, 296, 312, 330)] # (the waterfront park; the ball field in King-Greenleaf, open in the middle)
for i in range(400):
    x, z = SW + rnd(i, 1) * 26, S0 + rnd(i, 2) * (S1 - S0)
    if rnd(i, 3) < 0.5: plant(x, z, int(rnd(i, 4) * 2))
if park.get('diamond'): D = Polygon([[x / 100, z / 100] for x, z in park['diamond']]).buffer(1.5); trees_s = [t for t in trees_s if not D.contains(Point(t[0] / 100, t[1] / 100))]
# ---- trees at the kerbs ----
trees = []; heads = [LineString(r['points']) for r in roads]
for r, l in zip(roads, heads):
    k = 2.4
    while k < l.length - 1:
        for s in (1, -1):
            a, b = l.interpolate(k - 0.2), l.interpolate(k + 0.2); q = math.dist(a.coords[0], b.coords[0]); ux, uz = (b.x - a.x) / q, (b.y - a.y) / q; m = l.interpolate(k); o = r['width'] / 2 + 0.35; x, z = m.x - uz * o * s, m.y + ux * o * s
            if rnd(x, z) < 0.78 and all(h is l or h.distance(Point(x, z)) > g['width'] / 2 + 1.0 for g, h in zip(roads, heads)) and all(math.hypot(x - u / 100, z - v / 100) > 2.4 for u, v, _ in trees[-60:]) and (z < N0 - 0.6 or x > E0 + 0.6): trees.append([round(x * 100), round(z * 100), 0 if rnd(z, x) < 0.55 else 1])
        k += 4.8
out = dict(meta=dict(source='streets: OpenStreetMap contributors, ODbL 1.0; the houses by rule (tools/build_dc_edge.py)', units='hundredths of a game unit; houses x, z, ring about it, height, style; rows x, z, turn, front, depth, height in metres; trees x, z, kind'),
           north=N1, east=E1 + 1.7, south=[SW, S0, SE, S1], southHouses=houses_s, southTrees=trees_s, southLawns=lawns, park=park, roads=roads + south, houses=houses, rows=rows, trees=trees)
f = os.path.join(ROOT, 'assets', 'levels', 'dc_edge.json'); json.dump(out, open(f, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
print('south', len(south), 'streets', len(houses_s), 'houses', len(trees_s), 'trees', len(lawns), 'lawns', {k: len(v) for k, v in park.items()}); print(len(roads), 'streets', len(houses), 'houses', len(rows), 'terraces', len(trees), 'trees', os.path.getsize(f) // 1024, 'KB')
