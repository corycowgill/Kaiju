"""The ground of Seattle's blocks (assets/levels/seattle_blocks.json): what lies between the pavements, the houses and the parks, by
quarter: brick and setts in Pioneer Square and at the Market, granite downtown, gardens on the hills, yards in SoDo; the planted strips
at the kerbs; what stands in the open corners. From the layout as the game builds it. Units .2 u a metre. +X east, -Z north.
python -I tools/build_seattle_blocks.py <folder with game.json (the buildings as they stand: [{x, z, w, d, h, o: [hw, hd, c, s], f}])>"""
import json, math, random, sys
from collections import Counter
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import STRtree

R, D = Path(__file__).resolve().parent.parent, Path(sys.argv[1])
rnd = random.Random(20)


# ---- the quarters: src/levels/seattleHoods.js ----
def left(x, z, ax, az, bx, bz): return (bx - ax) * (z - az) - (bz - az) * (x - ax) < 0


I5 = [(216, -445), (214, -223), (186, -100), (172, -40), (208, 40), (246, 120)]


def east(x, z):
    for (ax, az), (bx, bz) in zip(I5, I5[1:]):
        if az <= z < bz: return x > ax + (bx - ax) * (z - az) / (bz - az)
    return False


def hood(x, z):
    if x < 100 and z > 215: return 'port'
    if z > 228 and x < 206: return 'stadium' if x > 100 and z < 436 else 'sodo'
    if z > 296: return 'sodo'
    if x > 206 and z > 156: return 'id'
    if (x < 100) if z > 150 else left(x, z, 100, 151, -181, -146): return 'center' if x < -165 and z < -130 else 'waterfront'
    if z > 119 and x < 206: return 'pioneer'
    if z < -223: return 'uptown' if x < -196 or (x < -78 and z < -376) else 'center' if x < -78 else 'hill' if east(x, z) else 'slu'
    if east(x, z): return 'hill'
    if not left(x, z, 5, -25, 201, -250):
        if not left(x, z, 5, -25, 62, 58) and z < 30: return 'market'
        if z < -128: return 'denny'
        return 'retail' if left(x, z, 36, 55, 281, -97) else 'core'
    if x - z > 147: return 'denny'
    if x > -32 and not left(x, z, 5, -25, -193, -224): return 'belltown'
    return 'market' if left(x, z, 5, -25, -193, -224) and x > -30 else 'belltown'


# what the ground of a quarter's blocks is, and how often
GROUND = dict(pioneer=[('brick', 5), ('setts', 4)], market=[('brick', 1)], id=[('conc', 4), ('asph', 3), ('brick', 1)], sodo=[('asph', 4), ('gravel', 4), ('conc', 1)], stadium=[('asph', 2), ('conc', 2)],
              belltown=[('conc', 5), ('asph', 2), ('pale', 1)], slu=[('pale', 4), ('conc', 3), ('stone', 1)], denny=[('pale', 4), ('stone', 2)], core=[('stone', 5), ('pale', 1)], retail=[('stone', 2), ('conc', 3)],
              hill=[('turf', 5), ('conc', 2)], uptown=[('turf', 5), ('conc', 2)], center=[('conc', 1)], waterfront=[('conc', 1)])
STRIP = dict(slu=('meadow', 0.75), denny=('bed', 0.8), belltown=('bed', 0.6), uptown=('turf', 0.85), hill=('turf', 0.85), waterfront=('meadow', 0.6), center=('turf', 0.6), id=('bed', 0.25), core=('bed', 0.12))
# what stands in the open corners: [thing, weight] and how far apart
THINGS = dict(pioneer=([('planter', 3), ('table', 3), ('bench', 2), ('skip', 2), ('racks', 2), ('tree', 4)], 2.1), market=([('planter', 4), ('crates', 4), ('table', 2)], 1.9), id=([('skip', 2), ('planter', 2), ('tree', 3), ('shrub', 3), ('racks', 1), ('crates', 1)], 2.2),
              sodo=([('stack', 4), ('skip', 3), ('tank', 1), ('hut', 1), ('crates', 3), ('drums', 2), ('grass', 3)], 3.0), stadium=([('barrier', 3), ('skip', 1), ('tree', 2), ('hut', 1)], 3.4),
              belltown=([('skip', 3), ('planter', 3), ('tree', 4), ('racks', 2), ('table', 2), ('shrub', 3)], 2.1), slu=([('planter', 4), ('bench', 3), ('tree', 5), ('grass', 5), ('racks', 2), ('table', 2)], 2.0),
              denny=([('planter', 4), ('bench', 3), ('tree', 5), ('grass', 4), ('racks', 2), ('table', 3)], 2.0), core=([('planter', 5), ('bench', 3), ('tree', 4), ('racks', 1), ('shrub', 2)], 2.2),
              retail=([('planter', 4), ('bench', 3), ('tree', 3), ('racks', 2), ('table', 2)], 2.2), hill=([('tree', 6), ('shrub', 9), ('fence', 2), ('shed', 1), ('skip', 1), ('racks', 1)], 1.7), uptown=([('tree', 6), ('shrub', 9), ('fence', 2), ('shed', 1), ('skip', 1), ('racks', 1)], 1.7))


def pick(l):
    t = rnd.random() * sum(w for _, w in l)
    for k, w in l:
        t -= w
        if t <= 0: return k
    return l[-1][0]


L = json.loads((R / 'assets/levels/seattle_layout.json').read_text(encoding='utf8'))
B = L['bounds']; frame = box(B['minX'] - 2, B['minZ'] - 2, B['maxX'] + 2, B['maxZ'] + 2)
ways = [(LineString(r['points']), max(r['width'], 6 if r['class'] != 'minor' else 4)) for r in L['roads'] if not r.get('expressway') and r['id'] != 'road_822' and len(r['points']) > 1]
carriage = unary_union([g.buffer(w / 2, cap_style='round') for g, w in ways]); paved = unary_union([g.buffer(w / 2 + 1.1, cap_style='round') for g, w in ways])
water = unary_union([Polygon(w['polygon'], w.get('holes') or []).buffer(0) for w in L['water']])
zones = json.loads((R / 'assets/levels/seattle_parks.json').read_text(encoding='utf8'))['zones']
parks = unary_union([Polygon(r).buffer(0) for q in zones for r in q['rings'] if len(r) > 2] + [Polygon(p['polygon']).buffer(0) for p in L['parks'] if len(p['polygon']) > 2])
i5 = json.loads((R / 'assets/levels/seattle_i5.json').read_text(encoding='utf8')); cut = unary_union([Polygon(r) for r in i5['open'] + i5['green']])
decks = unary_union([LineString([p[:2] for p in l['p']]).buffer(l['hw'] + 0.4) for l in i5['lines'] if max(p[2] for p in l['p']) > 0.1] + [LineString(r['points']).buffer(r['width'] / 2 + 0.4) for r in L['roads'] if r.get('expressway') and len(r['points']) > 1])
ring = box(24, 242, 118, 398); port = box(-20, 210, 100, 445)
game = json.loads((D / 'game.json').read_text(encoding='utf8'))['b']


def box_of(b):
    hw, hd, c, s = b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0)
    return Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))])


houses = [box_of(b) for b in game if not b.get('f')]; walls = unary_union(houses); tree = STRtree(houses)
of = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
land = frame.difference(unary_union([paved, water.buffer(0.5), parks, cut.buffer(0.2)]))

out, area = {}, Counter()
for q in of(land):
    c = q.representative_point(); h = hood(c.x, c.y)
    if h not in GROUND or q.area < 3 or q.within(walls): continue
    k = pick(GROUND[h]); q = q.simplify(0.15); area[k] += q.area
    if k == 'conc': continue  # (as the ground plane is)
    ring_ = lambda r: [round(v, 1) for p in list(r.coords)[:-1] for v in p]
    out.setdefault(k, []).append([ring_(q.exterior), *[ring_(i) for i in q.interiors if Polygon(i).area > 1.5]])

# ---- the strips at the kerbs ----
strips, n = {}, 0
stop = prep(unary_union([water, cut, ring, port, walls.buffer(0.15), parks.buffer(-1.2)])); roads = STRtree([g for g, _ in ways])
for i, (g, w) in enumerate(ways):
    if g.length < 9: continue
    others = [j for j in roads.query(g.buffer(w)) if j != i]; cross = prep(unary_union([ways[j][0].buffer(ways[j][1] / 2 + 1.7, cap_style='flat') for j in others]) if others else Point(9e9, 9e9))
    for side in (-1, 1):
        t = 1.5
        while t < g.length - 2.5:
            l = 2.2 + rnd.random() * 2.6; a, b = g.interpolate(t), g.interpolate(min(t + l, g.length - 1)); t += l + 0.7 + rnd.random() * 0.9
            d = a.distance(b); h = hood(a.x, a.y)
            if d < 1.5 or h not in STRIP or rnd.random() > STRIP[h][1]: continue
            ux, uz = (b.x - a.x) / d, (b.y - a.y) / d; o = side * (w / 2 + 0.37)
            p, q = (a.x - uz * o, a.y + ux * o), (b.x - uz * o, b.y + ux * o); s = LineString([p, q])
            if cross.intersects(s) or stop.intersects(s) or LineString([a, b]).hausdorff_distance(g) == 0: continue
            if carriage.distance(s) < 0.2: continue
            strips.setdefault(STRIP[h][0], []).extend(round(v, 1) for v in (*p, *q)); n += 1

# ---- what stands in the open ----
free = land.difference(unary_union([walls.buffer(0.42), decks, ring, port])).buffer(-0.3)
things, cells = {}, set()
for q in of(free):
    if q.area < 1.2: continue
    x0, z0, x1, z1 = q.bounds; P = prep(q); h0 = hood(*q.representative_point().coords[0]); step = THINGS.get(h0, ([], 3))[1]
    for _ in range(int((x1 - x0) * (z1 - z0) / step ** 2 * 1.7) + 2):
        x, z = x0 + rnd.random() * (x1 - x0), z0 + rnd.random() * (z1 - z0); h = hood(x, z)
        if h not in THINGS or not P.contains(Point(x, z)): continue
        if any((X - x) ** 2 + (Z - z) ** 2 < step ** 2 for cx in range(-1, 2) for cz in range(-1, 2) for X, Z in things.get(('c', int(x // 4) + cx, int(z // 4) + cz), [])): continue
        k = pick(THINGS[h][0]); near = houses[tree.nearest(Point(x, z))]; d = near.distance(Point(x, z))
        # (turned as the nearest wall stands)
        c = list(near.exterior.coords); e = min(zip(c, c[1:]), key=lambda e: LineString(e).distance(Point(x, z))); ry = math.atan2(-(e[1][1] - e[0][1]), e[1][0] - e[0][0])
        if k in ('skip', 'crates', 'racks') and d > 2.2: k = 'tree' if h not in ('sodo', 'market') else 'stack' if h == 'sodo' else 'planter'
        if k == 'tree' and d < 0.75: k = 'shrub' if h in ('hill', 'uptown', 'id', 'belltown') else 'planter'
        things.setdefault(('c', int(x // 4), int(z // 4)), []).append((x, z)); things.setdefault(k, []).extend((round(x, 1), round(z, 1), round(ry, 2)))
things = {k: v for k, v in things.items() if isinstance(k, str)}
res = dict(meta=dict(source='the layout: OpenStreetMap contributors, ODbL 1.0', by='tools/build_seattle_blocks.py', units='0.2 u a metre'), ground=out, strips=strips, things=things)
f = R / 'assets/levels/seattle_blocks.json'; f.write_text(json.dumps(res, separators=(',', ':')), encoding='utf8')
print({k: round(v) for k, v in area.items()}, {k: (len(v), sum(len(r) for q in v for r in q) // 2) for k, v in out.items()}, 'strips', n, {k: len(v) // 3 for k, v in things.items()}, f.stat().st_size, 'bytes')
