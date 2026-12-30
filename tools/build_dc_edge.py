"""The first row beyond the map's north and east edges: assets/levels/dc_edge.json.

  python tools/build_dc_edge.py layout.json

The streets that reach the edge run on to I Street in the north and to Third Street in the east; between them the other halves of the blocks:
offices downtown, terraces on Capitol Hill, with trees at the kerb. Nobody can go there: they are to look at.
Streets: OpenStreetMap contributors, ODbL 1.0 (as in dc_layout.json). The houses are set out by rule, not surveyed. Needs shapely.
"""
import json, math, os, sys
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import affinity

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = json.load(open(sys.argv[1], encoding='utf8')); B = L['bounds']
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
           north=N1, east=E1 + 1.7, roads=roads, houses=houses, rows=rows, trees=trees)
f = os.path.join(ROOT, 'assets', 'levels', 'dc_edge.json'); json.dump(out, open(f, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
print(len(roads), 'streets', len(houses), 'houses', len(rows), 'terraces', len(trees), 'trees', os.path.getsize(f) // 1024, 'KB')
