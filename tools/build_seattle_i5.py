"""Interstate 5 through downtown Seattle: assets/levels/seattle_i5.json for src/levels/seattleFreeway.js.

    python tools/build_seattle_i5.py <data folder>

The folder holds i5.json (OpenStreetMap by Overpass: way[highway~"motorway|motorway_link"] with geometry, box
47.592,-122.340,47.6215,-122.322) and game.json (the boxes of what stands in the game: { b: [{ id, x, z, w, d, o }] }).
The layout has the freeway as lines on the ground, without the part under the Convention Center and Freeway Park. Here: every
carriageway with its height along it (over Denny Way on piers, down under Olive Way, in its cut as far as Madison Street, up
again over Cherry and James), the outline of the cut, where it is open to the sky, and the green beside it. Units .2 u a metre.
OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, re, sys
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

R = Path(__file__).resolve().parent.parent
D = Path(sys.argv[1])
KX, KZ = 75188.2 * .2, -111182.7 * .2
Z0, Z1 = -221.0, 106.0                 # the stretch that is laid here; the layout's own lines go on from it
H, DEEP = 2.6, -1.75                   # the deck's height on its piers; the bed of the cut
SKY = [(-222, H), (-216, H), (-183, DEEP), (28, DEEP), (68, 2.35), (76, H), (110, H)]   # height by z along the main line
WIDE = {1: 2.7, 2: 3.7, 3: 4.7, 4: 5.6, 5: 6.2, 6: 6.6}


def sky(z):
    for (a, p), (b, q) in zip(SKY, SKY[1:]):
        if z <= b:
            t = max(0, min(1, (z - a) / (b - a)))
            return p + (q - p) * t * t * (3 - 2 * t)
    return SKY[-1][1]


def box_of(b):
    hw, hd, c, s = b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0)
    return Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))])


def rings(g, least=5.0, tol=0.06):
    out = []
    for q in getattr(g, 'geoms', [g]):
        if q.geom_type == 'Polygon' and q.area > least:
            out.append([[round(x, 2), round(z, 2)] for x, z in q.simplify(tol).exterior.coords[:-1]])
    return out


J = json.loads((D / 'i5.json').read_text(encoding='utf8'))
region = box(140, Z0 - 2, 300, Z1 + 2)
main, ramps = [], []
for e in J['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or not re.match('motorway', t.get('highway', '')) or t.get('ref') in ('SR 99', 'I 90'):
        continue
    P = [((p['lon'] + 122.3425) * KX, (p['lat'] - 47.6085) * KZ) for p in e['geometry']]
    express = 'Express' in t.get('name', '')
    # (the reversible lanes run under the northbound ones from Freeway Park to Cherry Street; and the ramps out of that tunnel)
    if t.get('tunnel') == 'yes' and express and max(p[1] for p in P) > -20:
        P = [p for p in P if p[1] < -20]
    if e['id'] in (124272619, 124272639, 124272620, 310004600, 1564174395, 62412699, 310004599, 96260963, 124940792, 531638072):
        continue
    if len(P) < 2:
        continue
    g = LineString(P).intersection(region)
    for q in getattr(g, 'geoms', [g]):
        if q.geom_type != 'LineString' or q.length < 1:
            continue
        w = dict(id=e['id'], P=list(q.coords), n=int(t.get('lanes', '2')), up=int(t.get('layer', '0')), link=t['highway'] == 'motorway_link')
        (ramps if w['link'] else main).append(w)

# ---- joined end to end where just two of one kind meet, so that lanes and lines run on ----
def join(W):
    W = [dict(w) for w in W]
    done = False
    while not done:
        done = True
        for a in W:
            nx = [b for b in W if b is not a and math.dist(a['P'][-1], b['P'][0]) < 0.05]
            pv = [b for b in W if b is not a and nx and math.dist(b['P'][-1], nx[0]['P'][0]) < 0.05]
            if len(nx) == 1 and not pv:
                b = nx[0]
                la, lb = LineString(a['P']).length, LineString(b['P']).length
                a['P'] = a['P'] + b['P'][1:]
                a['n'] = a['n'] if la > lb else b['n']
                a['up'] = max(a['up'], b['up'])
                W.remove(b)
                done = False
                break
    return W


main, ramps = join(main), join(ramps)
L = json.loads((R / 'assets/levels/seattle_layout.json').read_text(encoding='utf8'))
streets = [(LineString(r['points']), max(r['width'], 4 if r['class'] == 'minor' else 6), r) for r in L['roads'] if not r.get('expressway') and r['id'] != 'road_822']
near = [(g, w, r) for g, w, r in streets if g.distance(region) < 1]


def fine(P, step=1.5):
    q = LineString(P)
    n = max(1, round(q.length / step))
    return [q.interpolate(q.length * i / n).coords[0] for i in range(n + 1)], q.length / n


lines, trunk = [], unary_union([LineString(w['P']) for w in main])
for w in main:
    P, _ = fine(w['P'])
    lines.append(dict(P=P, h=[sky(z) for x, z in P], hw=WIDE[min(6, w['n'])] / 2, run=1))
for w in ramps:
    P, step = fine(w['P'])
    ends = []
    for p in (P[0], P[-1]):
        d = min((q['P'] for q in main), key=lambda q: LineString(q).distance(Point(p)))
        on_main = LineString(d).distance(Point(p)) < 0.4
        at_edge = p[1] < Z0 or p[1] > Z1
        on_ramp = [q for q in ramps if q is not w and LineString(q['P']).distance(Point(p)) < 0.3]
        on_street = min(g.distance(Point(p)) for g, _, _ in near) < 1.2
        ends.append(sky(p[1]) if on_main or at_edge else 0.0 if on_street else sky(p[1]) if on_ramp else 0.0)
    n = len(P) - 1
    h = [ends[0] + (ends[1] - ends[0]) * (lambda t: t * t * (3 - 2 * t))(i / n) for i in range(n + 1)]
    # (alongside the main line it is one road with it)
    for i, p in enumerate(P):
        d = trunk.distance(Point(p))
        k = max(0, min(1, (5.0 - d) / 2.2))
        h[i] += (sky(p[1]) - h[i]) * k * (0 if (i in (0, n) and abs(ends[0 if i == 0 else 1]) < 0.01 and d > 1) else 1)
    if w['id'] in (4748969, 56178982):         # (the Seneca Street ramp, up over the main line from the bridge at Cherry)
        h = [max(v, 0.9 if 2 < i < n - 2 else 0) for i, v in enumerate(h)]
    for _ in range(3):
        h = [h[0]] + [(h[i - 1] + 2 * h[i] + h[i + 1]) / 4 for i in range(1, n)] + [h[n]]
    lines.append(dict(P=P, h=h, hw=WIDE[min(6, w['n'])] / 2, run=0))

# ---- the cut: under everything that lies lower than a man is high; it begins and ends where the road comes to the level of the streets ----
z = Z0
while sky(z) > -0.02: z += 0.1
za = z
z = 28
while sky(z) < -0.02: z += 0.1
zb = z
low = []
for l in lines:
    for i in range(len(l['P']) - 1):
        if min(l['h'][i], l['h'][i + 1]) < -0.02 and l['h'][i] < 0.3:
            low.append(LineString(l['P'][i:i + 2]).buffer(l['hw'] + 0.55, cap_style='flat', join_style='mitre'))
            low.append(Point(l['P'][i]).buffer(l['hw'] + 0.5, quad_segs=3))
cut = unary_union(low).buffer(1.4, join_style='mitre').buffer(-1.4, join_style='mitre').intersection(box(100, za, 300, zb))
cut = unary_union([Polygon(q.exterior) for q in getattr(cut, 'geoms', [cut]) if q.area > 20]).simplify(0.12)
game = json.loads((D / 'game.json').read_text(encoding='utf8'))['b']
houses = unary_union([box_of(b) for b in game if not b.get('f')]).buffer(0.35, join_style='mitre')
parks = json.loads((R / 'assets/levels/seattle_parks.json').read_text(encoding='utf8'))
green = unary_union([Polygon(r).buffer(0) for q in parks['zones'] for r in q['rings'] if len(r) > 2])
road = unary_union([g.buffer(w / 2 + 1.05, cap_style='flat', join_style='mitre') for g, w, r in near if g.distance(cut) < 6])
# (Freeway Park and the Convention Center lie on their lid: from University Street's end to 9th and Pike)
lid = Polygon([(150, -101), (215, -101), (215, -52), (150, -52)])
sky_ = cut.difference(unary_union([houses, green.buffer(0.3), road, lid])).buffer(-0.35).buffer(0.35, join_style='mitre')
sky_ = unary_union([q for q in getattr(sky_, 'geoms', [sky_]) if q.area > 7]).simplify(0.06)
side = cut.buffer(3.4).difference(unary_union([cut, houses, green, road, unary_union([g.buffer(w / 2 + 1.2) for g, w, r in near])])).intersection(box(100, za + 4, 300, zb - 4)).buffer(-0.25).buffer(0.25)
roof = cut.difference(sky_)
near_wall = cut.exterior if cut.geom_type == 'Polygon' else unary_union([q.exterior for q in cut.geoms])


def edges(g):
    """[x0, z0, x1, z1, 1 where a street or a lid goes on over the cut there]"""
    out = []
    for q in getattr(g, 'geoms', [g]):
        c = [tuple(p) for p in q.exterior.coords]
        if q.exterior.is_ccw: c = c[::-1]
        for a, b in zip(c, c[1:]):
            m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if math.dist(a, b) > 0.03: out.append([round(v, 2) for v in (*a, *b)] + [int(near_wall.distance(m) > 0.5)])
    return out


def holed(g):
    f = lambda c: [[round(x, 2), round(z, 2)] for x, z in list(c.coords)[:-1]]
    return [[f(q.exterior), *[f(i) for i in q.interiors]] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 0.3]


out = dict(meta=dict(source='OpenStreetMap contributors, ODbL 1.0', by='tools/build_seattle_i5.py', units='0.2 u a metre'),
           skip=[140, Z0, 300, Z1], sky=SKY,
           lines=[dict(p=[[round(x, 2), round(z, 2), round(h, 2)] for (x, z), h in zip(l['P'], l['h'])], hw=l['hw'], run=l['run']) for l in lines],
           cut=rings(cut), open=rings(sky_), edges=edges(sky_), roof=holed(roof), green=rings(side, 3.0))
(R / 'assets/levels/seattle_i5.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf8')
print(len(lines), 'carriageways, z', round(za, 1), round(zb, 1), len(out['cut']), 'cut', [round(Polygon(r).area) for r in out['cut']], 'open', [round(Polygon(r).area) for r in out['open']], 'edges', len(out['edges']), sum(e[4] for e in out['edges']), 'roof', len(out['roof']), 'green', len(out['green']), (R / 'assets/levels/seattle_i5.json').stat().st_size, 'bytes')
