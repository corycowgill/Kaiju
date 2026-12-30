"""The small houses of the map that the level leaves out (lower than a storey and a half, or on what the widened streets and alleys
leave of their lots): the largest box inside what is free of each outline, written into assets/levels/sf_streets.json as small:
[[x, z, w, d, rot, h, zone, front] ..] (front: which side looks at the street, 0 its +z, 1 +x, 2 -z, 3 -x). sfPlaces.js draws them (smallHouses).

    python tools/build_sf_small.py <folder with streets.json and drawn.json>

The two files come out of the level, as for build_sf_lots.py; drawn.json from a run without these houses (small: []).
Outlines and heights: OpenStreetMap contributors, ODbL 1.0."""
import collections, json, math, os, sys
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'; IN = sys.argv[1]
EDGE, SIDE, LEAST, ST = .5, 1.3, 2.6, .15 # (pavement kept to a street; the narrowest and the smallest there is; the grid it is looked for on)
read = lambda f: json.load(open(f, encoding='utf8'))
L, S, P, T = (read(R + 'assets/levels/sf_%s.json' % n) for n in ('layout', 'streets', 'parks', 'trees'))
fix = lambda q: (lambda g: g if g.is_valid else g.buffer(0))(Polygon(q))
def rect(x, z, w, d, c, s): return Polygon([(x + c * u * w / 2 + s * v * d / 2, z - s * u * w / 2 + c * v * d / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
road = [LineString(q).buffer(w / 2) for w, q in read(IN + '/streets.json') if len(q) > 1]; TR = STRtree(road)
walk = [LineString(q).buffer(w / 2 + EDGE, quad_segs=3) for w, q in read(IN + '/streets.json') if len(q) > 1]
drawn = read(IN + '/drawn.json'); D = [rect(x, z, o[0] * 2, o[1] * 2, o[2], o[3]) if o else box(x - w / 2, z - d / 2, x + w / 2, z + d / 2) for x, z, w, d, h, o in drawn]
other = [fix(p['polygon']) for p in L['parks'] if len(p['polygon']) > 2] + [fix(w['polygon']) for w in L['water'] if len(w.get('polygon') or []) > 2] + [box(*y) for y in S['yard']]
other += [fix(q[0]) for k in ('base', 'ground') for v in P[k].values() for l in v.values() for q in l if len(q[0]) > 2]
other += [Point(t[0], t[1]).buffer(.3) for t in T['trees']] + [Point(t[0], t[1]).buffer(.4) for t in P['trees']] + [Point(q[0], q[1]).buffer(.15) for l in S['fur'].values() for q in l if isinstance(q, list)]
other += [Polygon([(-58.3, -109.6), (-58.8, -118.8), (-45.4, -110.4)]).buffer(.4), Point(-49.9, -111.7).buffer(2.4)] # (the birds over Broadway and their square)
taken = {'fill_b%d' % i for i in (0, 1, 2, 3, 16)} # (sfStation.js clearYard)
r = L['ring']; other += [Point(r['x'], r['z']).buffer(26)] + [Point(q['x'], q['z']).buffer(6) for q in [L['spawn'].get('player') or L['spawn'], L['soldier'], *L['duel'].values()] if isinstance(q, dict) and 'x' in q]
ALL = [*walk, *[d.buffer(.1, join_style=2) for d in D], *other]; TA = STRtree(ALL); TD = STRtree(D); B = L['bounds']

def biggest(p, ang):
    c, s = math.cos(ang), math.sin(ang); q = shapely.transform(p, lambda a: np.c_[a[:, 0] * c - a[:, 1] * s, a[:, 0] * s + a[:, 1] * c]); X0, Z0, X1, Z1 = q.bounds
    nx, nz = int((X1 - X0) / ST), int((Z1 - Z0) / ST)
    if nx < 4 or nz < 4: return None
    gx, gz = np.meshgrid(X0 + (np.arange(nx) + .5) * ST, Z0 + (np.arange(nz) + .5) * ST); M = shapely.contains_xy(q, gx, gz); H = np.zeros(nx, int); best = (0,)
    for j in range(nz):
        H = np.where(M[j], H + 1, 0); st = []
        for i in range(nx + 1):
            h = H[i] if i < nx else 0; k = i
            while st and st[-1][1] >= h:
                k, hh = st.pop(); w, d = (i - k) * ST, hh * ST
                if min(w, d) >= SIDE and w * d > best[0] and max(w, d) < 6 * min(w, d): best = (w * d, X0 + k * ST + w / 2, Z0 + (j + 1) * ST - d / 2, w, d)
            st.append((k, h))
    if not best[0]: return None
    _, x, z, w, d = best; return x * c + z * s, -x * s + z * c, w, d, ang

def front(x, z, w, d, a): # (the side with the nearest street before it)
    c, s = math.cos(a), math.sin(a); best = (1e9, 0)
    for i, (u, v) in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))):
        q = Point(x + c * u * (w / 2 + .3) + s * v * (d / 2 + .3), z - s * u * (w / 2 + .3) + c * v * (d / 2 + .3)); near = min((road[k].distance(q) for k in TR.query(q.buffer(12))), default=20)
        if any(D[k].contains(q) for k in TD.query(q)): near += 30
        best = min(best, (near, i))
    return best[1]
out = []; n = 0; bare = 0
for b in L['buildings']:
    if b.get('landmark') or b['id'] in taken or b['id'] == 'b1440' or b['height'] < .5: continue
    p = fix(b['footprint'])
    if p.area < 3 or not (B['minX'] + 2 < b['cx'] < B['maxX'] - 2 and b['cz'] < B['maxZ'] - 2): continue
    near = [D[i] for i in TD.query(p)]
    if near and p.intersection(unary_union(near)).area / p.area > .35: continue
    rem = p.difference(unary_union([ALL[i] for i in TA.query(p)])); bare += p.area
    E = [(math.hypot(x1 - x0, z1 - z0), -math.atan2(z1 - z0, x1 - x0)) for q in [list(p.exterior.coords)] for (x0, z0), (x1, z1) in zip(q, q[1:])]; A = []
    for l, a in sorted(E, reverse=True):
        a = (a + math.pi / 4) % (math.pi / 2) - math.pi / 4
        if l > 1 and all(abs(a - q) > .06 for q in A): A.append(a)
    made = []
    for _ in range(4):
        c = [r for g in getattr(rem, 'geoms', [rem]) if g.geom_type == 'Polygon' and g.area > LEAST for a in A[:4] for r in [biggest(g, a)] if r]
        if not c: break
        r = max(c, key=lambda r: r[2] * r[3])
        if r[2] * r[3] < LEAST: break
        made.append(r); rem = rem.difference(rect(*r[:4], math.cos(r[4]), math.sin(r[4])).buffer(.06, join_style=2))
    n += bool(made)
    for x, z, w, d, a in made: out.append([round(float(v), k) for v, k in ((x, 2), (z, 2), (w, 2), (d, 2), (a, 3))] + [round(max(.62, min(b['height'], 2 * min(w, d), 5)), 2), b['zone'], front(x, z, w, d, a)])
out.sort(key=lambda o: (o[1], o[0])); S['small'] = out
json.dump(S, open(R + 'assets/levels/sf_streets.json', 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
print(n, 'houses,', len(out), 'boxes, area', round(sum(o[2] * o[3] for o in out)), 'of', round(bare), 'bare;', collections.Counter(o[6] for o in out))
