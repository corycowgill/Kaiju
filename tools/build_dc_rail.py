"""Washington's railway as it lies on the game's streets -> assets/levels/dc_rail.json (src/levels/dcRail.js).

  python tools/build_dc_rail.py <layout.json>

The lines are the map's (OpenStreetMap): the main line from Virginia over the Long Bridge, along Maryland Avenue and Virginia Avenue
Southwest to the tunnel at New Jersey Avenue; the branch to the First Street Tunnel and Union Station; the Yellow Line's bridge; the
tracks and platforms behind Union Station. The middle of each pair of tracks is followed, on one bed. Here every length of it is told
apart: on a bank between walls, on girders over a street, on piers over the river, or under a roof. Needs shapely.
"""
import json, math, os, sys
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely import affinity

L = json.load(open(sys.argv[1], encoding='utf8')); H = 2.0
MAIN = [(-300, 520), (-195.9, 365.9), (-109.6, 238.2), (-106.2, 233.2), (-100.7, 224.5), (-95.8, 216.3), (-87.2, 201.4), (-82.2, 192.6), (-80, 188.4), (-57.6, 149.2), (-54.2, 142.8), (-44.5, 126.2),
        (-40.5, 118.6), (-38, 114), (-36.3, 111.8), (-34.6, 109.6), (-32, 106.6), (-29.6, 104), (-27.5, 101.8), (-25, 99.6), (-21.5, 97.1), (-19, 95.4), (-16.5, 93.9), (-14, 92.6), (-12, 91.5), (-8, 89.7), (8, 84.4), (35.5, 74.9),
        (67, 64), (84, 57.2), (101, 51), (105, 49.6), (108.5, 48.5), (114, 47.4), (119, 46.7), (125, 46.5), (131, 47.3), (138, 49), (144, 51.7), (171, 61), (178, 63.6), (188, 67.3), (213, 76.3), (218.6, 78.4),
        (254, 90.6), (259, 92.3), (270, 96.6), (281, 100.9), (284.6, 102.1), (293.7, 105), (317.8, 113.2), (330, 117.6), (358.8, 127.8), (367, 130.8), (376.2, 134.1), (400.6, 142.4)]
BRANCH = [(259.6, 92), (270, 95.6), (276, 97.6), (281, 98.9), (284.3, 99.6), (288.5, 100.4), (292.4, 101), (299, 101.4), (303.2, 101.4), (309.8, 100.8), (316.7, 100.1), (323, 99.2), (327.4, 98.4), (333.7, 97.1), (339.5, 95.6), (347.5, 93), (352.8, 91), (358.2, 88.8), (362.2, 86.9), (367.3, 84.3), (372.2, 81.6), (376.7, 78.7), (380.4, 76.2)]
YELLOW = [(-222.6, 370), (-217.2, 367.1), (-212.6, 363.9), (-207.4, 358.2), (-202.7, 353.2), (-198.6, 347), (-172.9, 309.2), (-116.4, 224.5), (-114.4, 221.8), (-112, 219), (-109.4, 216.7), (-106.7, 214.6), (-104.3, 212.9), (-101.7, 211.3), (-99.5, 210.2), (-96, 208.6)]
dist = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])

def smooth(P, step=1.5, k=3):
    g = LineString(P); n = round(g.length / step); Q = [g.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]
    for _ in range(k): Q = [Q[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(Q, Q[1:], Q[2:])] + [Q[-1]]
    return Q
def height(kind, p):
    x, z = p
    if kind == 'main':  # down to the cutting before New Jersey Avenue; up from the park to the river's bridge
        return H - 1.15 * max(0, min(1, (x - 368) / 34))
    if kind == 'yellow': return 0.02 + (H - 0.1) * max(0, min(1, (z - 211.5) / 26))  # out of the ground beside the freeway
    return H
WATER = prep(unary_union([Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 2]).buffer(0) for w in L['water'] if w['kind'] != 'pond']))
road = [(LineString(r['points']).buffer(r['width'] / 2 + 0.45, cap_style=2), r) for r in L['roads'] if len(r['points']) > 1]
from shapely import STRtree
RT = STRtree([g for g, _ in road])
def foot(b):
    c, s = math.cos(b['rot']), math.sin(b['rot']); q = b.get('ring') or [(-b['w'] / 2, -b['d'] / 2), (b['w'] / 2, -b['d'] / 2), (b['w'] / 2, b['d'] / 2), (-b['w'] / 2, b['d'] / 2)]
    return Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for u, v in q]).buffer(0)
houses = [(foot(b), b['id']) for b in L['buildings'] + L['landmarks'] if b.get('kind', 'building') == 'building']; HT = STRtree([g for g, _ in houses])

GONE = {'fill_b41', 'fill_b77', 'fill_b78', 'fill_b79', 'fill_b108', 'fill_b30', 'block_b378', 'fill_b37', 'fill_b38', 'block_b492', 'block_b493', 'block_b497', 'block_b1703'}  # (the kit's blocks on the beds: dcRail.js OFF_THE_LINE)
def line(kind, P, hw, tracks, inn=None, out=None, tunnel=None):
    Q = smooth(P); rows = []; Q0 = Q; n = len(Q); moved = [0.0] * n
    # (the game's houses are plain boxes on the map's outlines: where one reaches into the bed the line gives way a little)
    nor = lambda i: (lambda a, b, l: (-(b[1] - a[1]) / l, (b[0] - a[0]) / l))(Q0[max(0, i - 1)], Q0[min(n - 1, i + 1)], dist(Q0[max(0, i - 1)], Q0[min(n - 1, i + 1)]))
    for _ in range(60):
        want = moved[:]
        for i, p in enumerate(Q0):
            if tunnel and tunnel(p) or p[1] > 276: continue
            r = nor(i); q = Point(p[0] + r[0] * moved[i], p[1] + r[1] * moved[i])
            for j in HT.query(q.buffer(hw + 0.12)):
                g, b = houses[j]
                if b in GONE: continue
                d = g.distance(q); near = g.exterior.interpolate(g.exterior.project(q)); s = ((q.x - near.x) * r[0] + (q.y - near.y) * r[1]) * (1 if d > 0 else -1)
                if d < hw + 0.12: want[i] += (1 if s > 0 else -1) * (hw + 0.12 - d) * 0.5
        moved = [max(-1.3, min(1.3, v)) for v in want]
        for _ in range(3): moved = [moved[0]] + [(a + 2 * b + c) / 4 for a, b, c in zip(moved, moved[1:], moved[2:])] + [moved[-1]]
    Q = [(p[0] + nor(i)[0] * moved[i], p[1] + nor(i)[1] * moved[i]) for i, p in enumerate(Q0)]
    for i, p in enumerate(Q):
        a, b = Q[max(0, i - 1)], Q[min(len(Q) - 1, i + 1)]; l = dist(a, b); r = (-(b[1] - a[1]) / l, (b[0] - a[0]) / l)
        at = [Point(p[0] + r[0] * o, p[1] + r[1] * o) for o in (-hw, -hw / 2, 0, hw / 2, hw)]
        wet = p[1] > 276.4 and p[0] < -80 or any(WATER.contains(q) for q in at)
        over = any(road[j][0].contains(q) for q in at for j in RT.query(q))
        k = 'w' if wet else 's' if over else 'b'
        if tunnel and tunnel(p): k = 't'
        rows.append([*p, height(kind, p), k])
    # (a bank shorter than a lorry between two streets is a bridge too)
    i = 0
    while i < len(rows):
        j = i
        while j + 1 < len(rows) and rows[j + 1][3] == rows[i][3]: j += 1
        if rows[i][3] == 'b' and 0 < i and j < len(rows) - 1 and (j - i + 1) < 3: 
            for q in range(i, j + 1): rows[q][3] = rows[i - 1][3]
        i = j + 1
    hit = {}
    for x, z, h, k in rows:
        if k == 't' or not (-476 < x < 476 and z < 276): continue
        d = Point(x, z).buffer(hw)
        for j in HT.query(d):
            if houses[j][1] not in GONE and houses[j][0].intersects(d): hit.setdefault(houses[j][1], (round(x), round(z), round(hw + 0 - houses[j][0].distance(Point(x, z)), 2)))
    print(kind, len(rows), 'points; in its way:', hit)
    run = [];
    for r in rows:
        if run and run[-1][0] == r[3]: run[-1][1] += 1
        else: run.append([r[3], 1])
    print('   ', ' '.join(f'{k}{n}' for k, n in run))
    return {'id': kind, 'hw': hw, 'tracks': tracks, 'p': [[round(x, 2), round(z, 2), round(h, 2)] for x, z, h, _ in rows], 'k': ''.join(r[3] for r in rows)}
decks = [line('main', MAIN, 1.3, [-0.6, 0.6], tunnel=lambda p: -23.4 < p[0] < 40.2),
         line('branch', BRANCH, 1.3, [-0.6, 0.6]),
         line('yellow', YELLOW, 1.3, [-0.58, 0.58])]
# (the branch leaves the main line's bed where the two are a track's width apart)
m = LineString([p[:2] for p in decks[0]['p']]); b = decks[1]; n = next(i for i, p in enumerate(b['p']) if m.distance(Point(p[:2])) > 1.9)
print('branch parts at', b['p'][n]); b['join'] = n
# ---- Union Station's yard: beside the parking house, seven tracks and four platforms, under H Street and away north ----
U, R0 = (0.284, -0.959), (0.959, 0.284); O = (416.4, -230.4)
at = lambda t, s: [round(O[0] + R0[0] * t + U[0] * s, 2), round(O[1] + R0[1] * t + U[1] * s, 2)]
yard = {'tracks': [{'t': t, 'a': at(t, 1.2), 'b': at(t, 120)} for t in (1.0, 3.9, 5.15, 8.05, 9.3, 12.2, 13.45)],
        'platforms': [{'a': at(t, 0.4), 'b': at(t, n), 'w': 1.45} for t, n in ((2.45, 49), (6.6, 52), (10.75, 49))],
        'bed': [at(-0.2, -0.2), at(14.6, -0.2), at(14.6, 24), at(18.4, 30), at(18.4, 120), at(-0.2, 120)], 'u': U}
bed = Polygon(yard['bed']); print('yard: in its way:', [i for g, i in houses if i not in GONE and g.intersects(bed) and g.intersection(bed).area > 0.3])
doc = {'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_dc_rail.py',
       'units': 'dc_layout units (0.2 u/m), +X east, -Z north. decks: p [x, z, height of the bed] every 1.5 u; k: what carries it there (b: a bank between walls, s: girders over a street, w: over the river, t: under a roof); tracks: from its middle, to the right',
       'decks': decks, 'yard': yard}
f = os.path.join(os.path.dirname(__file__), '..', 'assets', 'levels', 'dc_rail.json')
open(f, 'w', newline='\n').write(json.dumps(doc, separators=(',', ':'))); print(os.path.getsize(f), 'bytes')
