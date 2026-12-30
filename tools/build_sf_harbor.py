"""San Francisco's marinas: which of the layout's piers are floats, low on the water, and what lies moored at them.

Called by build_sf_parks.py (the 'harbor' of sf_parks.json). The docks are the map's (OpenStreetMap contributors, ODbL 1.0); where
it has a dock without its fingers they are set out as on the docks beside it. The boats are ours: one beside every free edge.
"""
import math, random
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import make_valid, STRtree

R2 = lambda q: [[round(x, 2), round(z, 2)] for x, z in q]
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
clean = lambda q: unary_union(polys(make_valid(Polygon(q))))
rect = lambda x, z, a, l, w: Polygon([(x + p * math.cos(a) - q * math.sin(a), z + p * math.sin(a) + q * math.cos(a)) for p, q in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2))])

FLOAT = {'South Beach': ('park_860', 'park_868'), 'Pier 39': ('park_909', 'park_910'), 'gates': ('park_911', 'park_912', 'park_921', 'park_922', 'park_878', 'park_879', 'park_881', 'park_885', 'park_870', 'park_906', 'park_924', 'park_926'),
         'K-Dock': ('park_913', 'park_914', 'park_916', 'park_917', 'park_918', 'park_919', 'park_920')}
SPLIT = {'park_908': 'Pier 39', 'park_930': 'Hyde Street'}  # (a pier drawn in one with its docks: what is thin floats)

def harbor(L, solid):
    """L: sf_layout.json; solid: whatever stands on the shore. Returns the piers left as decks, the floats and the boats."""
    rnd = random.Random(1906); P = {p['id']: p for p in L['parks'] if p.get('surface') == 'pier'}
    water = unary_union([clean(w['polygon']) for w in L['water']]); gone, decks, F = [], [], {}
    for k, ids in FLOAT.items():
        for i in ids: gone.append(i); F.setdefault(k, []).append(clean(P[i]['polygon']))
    for i, k in SPLIT.items():
        g = clean(P[i]['polygon']); t = 0.75 if k == 'Pier 39' else 0.45; body = g.buffer(-t).buffer(t + 0.05, join_style=2).intersection(g); keep = [body]
        for q in polys(g.difference(body)):
            b = q.bounds
            if q.area < 0.15 or (b[2] - b[0] > 40 and b[3] - b[1] > 40): keep.append(q)  # (scraps; the breakwater)
            else: F.setdefault(k, []).append(q)
        gone.append(i); decks += [[i, R2(q.exterior.coords[:-1])] for q in polys(unary_union(keep).buffer(0.01)) if q.area > 0.4]
    piers = unary_union([clean(p['polygon']) for i, p in P.items() if i not in gone] + [Polygon(d[1]) for d in decks])
    land = unary_union([solid, piers]); fl = {k: unary_union(v) for k, v in F.items()}

    water = unary_union([water, *(q.buffer(0.35) for q in fl.values())]).buffer(0.02)  # (the map's water keeps a hand's breadth off its docks)

    # ---- fingers where the map has a bare dock: 2.45 apart, as at Docks A and B ----
    def edges(g, lo):
        for q in polys(g.simplify(0.06)):
            c = list(q.exterior.coords)[:-1]
            if not q.exterior.is_ccw: c.reverse()  # (all round the same way: the outside is at (dz, -dx))
            n = len(c)
            for i in range(n):
                a, b = c[i], c[(i + 1) % n]; l = math.dist(a, b)
                if l >= lo: yield a, b, l, c[i - 1], c[(i + 2) % n]
    for k in ('South Beach', 'Pier 39'):
        add = []; have = fl[k]
        for a, b, l, _, _ in edges(have, 9):
            mine = []
            dx, dz = (b[0] - a[0]) / l, (b[1] - a[1]) / l; nx, nz = dz, -dx; t = 1.5
            while t < l - 0.5:
                x, z = a[0] + dx * t + nx * 1.22, a[1] + dz * t + nz * 1.22; f = rect(x, z, math.atan2(nz, nx), 2.44, 0.3); room = rect(x + nx * 0.9, z + nz * 0.9, math.atan2(nz, nx), 4.2, 1.6)
                if water.contains(room) and not land.intersects(room) and have.intersection(room).area < 0.05 and not any(q.distance(f) < 1.4 for q in mine) and not any(q.intersects(room) for q in add): add.append(f); mine.append(f)
                t += 0.245
        fl[k] = unary_union([have, *add])
    allF = unary_union(list(fl.values()))

    # ---- the boats: along every short edge, one; along a long one, as many as it has room for ----
    boats, held = [], [rect(-299 - 0.69 * t + 0.724 * o, -360 - 0.724 * t - 0.69 * o, math.atan2(-0.724, -0.69), l, w) for t, o, l, w in ((13.5, 3.6, 18, 4.8), (3.9, -2.4, 9.8, 2.3), (28.2, 4.8, 9, 4.6), (37.2, 1.8, 4, 4))]  # (where the old ships lie: sfHarbor.js)
    def moor(x, z, a, l, w, kind, tight=0.05):
        r = rect(x, z, a, l, w)
        if not water.contains(r) or land.distance(r) < tight or allF.distance(r) < 0.015 or any(q.distance(r) < 0.1 for q in held if abs(q.centroid.x - x) < 6 and abs(q.centroid.y - z) < 6): return False
        held.append(r); boats.append([round(x, 2), round(z, 2), round(-a, 3), round(l, 2), kind]); return True
    for k, most, fill in (('South Beach', 2.75, 0.93), ('Pier 39', 2.6, 0.9), ('Hyde Street', 2.4, 0.7)):
        for a, b, l, prev, nxt in edges(fl[k], 1.0):
            dx, dz = (b[0] - a[0]) / l, (b[1] - a[1]) / l; nx, nz = dz, -dx
            if l > 6:
                if k == 'Hyde Street' or k == 'Pier 39':
                    t = 0.4
                    while t < l - 2:
                        L1 = rnd.uniform(1.9, most)
                        if rnd.random() < fill * 0.8: w = L1 * 0.29; moor(a[0] + dx * (t + L1 / 2) + nx * (w / 2 + 0.06), a[1] + dz * (t + L1 / 2) + nz * (w / 2 + 0.06), math.atan2(dz, dx) + (math.pi if rnd.random() < 0.4 else 0), L1, w, pick(rnd, k))
                        t += L1 + 0.35
                continue
            if rnd.random() > fill: continue
            # (its bow to the dock the finger grows from: the end where the outline turns inward)
            turn = lambda p, q, r: (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])
            inA, inB = turn(prev, a, b) < 0, turn(a, b, nxt) < 0
            if inA and inB: continue  # (the dock itself, between two of its fingers)
            for scale in (1.0, 0.85, 0.72):
                L1 = min(most, l * rnd.uniform(0.98, 1.22)) * scale; w = L1 * rnd.uniform(0.28, 0.31); e = 0.12 + L1 / 2; t = e if inA else l - e if inB else l / 2; s = -1 if inA or not inB else 1
                if rnd.random() < 0.2: s = -s
                if moor(a[0] + dx * t + nx * (w / 2 + 0.05), a[1] + dz * t + nz * (w / 2 + 0.05), math.atan2(dz * s, dx * s), L1, w, pick(rnd, k)): break
    # (nose in to a quay, side by side: [from, to, how long, kind]: the fishing fleet in the Wharf's lagoon, the boats behind Pier 47)
    for a, b, lo, hi, every, kind in ((((-226.6, -337.2), (-210.6, -339.7), 1.6, 2.2, 1.0, 'fish')), ((-224.4, -345.6), (-210.2, -344.9), 1.7, 2.3, 1.15, 'fish'), ((-209.5, -352.9), (-227.6, -353.8), 1.7, 2.4, 1.2, 'fish'),
                                      ((-280.5, -339.3), (-263, -342.4), 1.8, 2.6, 1.25, None), ((-240.5, -352.0), (-253, -352.2), 1.9, 2.7, 1.3, None), ((-255.5, -353.2), (-271.5, -353.4), 1.8, 2.6, 1.3, None)):
        l = math.dist(a, b); dx, dz = (b[0] - a[0]) / l, (b[1] - a[1]) / l; nx, nz = dz, -dx; t = every / 2
        while t < l:
            for g in (0.12, 0.3, 0.6):
                L1 = rnd.uniform(lo, hi); s = -1 if rnd.random() < 0.85 else 1; w = L1 * 0.33 if kind else L1 * 0.29
                if moor(a[0] + dx * t + nx * (L1 / 2 + g), a[1] + dz * t + nz * (L1 / 2 + g), math.atan2(nz * s, nx * s) + rnd.uniform(-0.03, 0.03), L1, w, kind or pick(rnd, 'Hyde Street')): break
            t += every
    # ---- the floats cut in pieces, each to go under by itself; their piles, along the edges ----
    cells = []; dock = lambda g, m, h: [cells.append([m, h, R2(p.exterior.coords[:-1])]) for q in polys(g.simplify(0.03)) for i in range(int(q.bounds[0] // 5), int(q.bounds[2] // 5) + 1) for j in range(int(q.bounds[1] // 5), int(q.bounds[3] // 5) + 1) for p in polys(q.intersection(box(i * 5, j * 5, i * 5 + 5, j * 5 + 5))) if p.area > 0.03]
    for k, g in fl.items(): dock(g, 1 if k == 'K-Dock' else 0, 0.34 if k == 'gates' else 0.3)
    piles, near = [], []
    for k, g in fl.items():
        if k == 'gates': continue
        for a, b, l, _, _ in edges(g, 0.25):
            for p in ([a] if l < 5 else [(a[0] + (b[0] - a[0]) * i / int(l / 5), a[1] + (b[1] - a[1]) * i / int(l / 5)) for i in range(int(l / 5))]):
                q = Point(p)
                if water.contains(q.buffer(0.1)) and not land.intersects(q.buffer(0.15)) and all(q.distance(o) > (2.4 if k != 'K-Dock' else 1.2) for o in near[-200:]) and not any(o.distance(q) < 0.07 for o in held if abs(o.centroid.x - q.x) < 3 and abs(o.centroid.y - q.y) < 3): near.append(q); piles.append([round(q.x, 2), round(q.y, 2)])
    return {'gone': gone, 'decks': decks, 'floats': cells, 'piles': piles, 'boats': boats}

def pick(rnd, k):
    r = rnd.random()
    return 'sloop' if r < (0.72 if k == 'South Beach' else 0.45) else 'yacht' if r < 0.88 else 'runabout'
