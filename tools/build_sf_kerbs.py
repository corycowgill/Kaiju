"""San Francisco's corners: where the streets of the level, wider than the city's own, leave asphalt that no car crosses, the pavement is
built out: on the corners of the avenues that meet at a slant, between lanes that part, and as a strip along the houses that come right up
to the kerb. Written into assets/levels/sf_streets.json as `kerbs`: [[x, z, x, z, ..], ..], and the
middles of the pieces of avenue where the cars keep to one lane for it as `narrow` (src/levels/sfStreets.js reads both).

    python -X utf8 tools/build_sf_kerbs.py <net.json> <drawn.json>

net.json: the car net as the level built it, [[ax, az, bx, bz, way, median, width, lane kept to], ..] ("net"; world.levelStats.net). drawn.json: the houses as
they stand, [[x, z, w, d, h, [hw, hd, cos, sin] | 0], ..]. Both are read from the running level; run it again when streets or houses change.
"""
import collections, json, math, os, sys
import numpy as np, shapely
from shapely.geometry import LineString, Polygon, Point, MultiPoint, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

R_ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
L = json.load(open(R_ + '/assets/levels/sf_layout.json', encoding='utf8')); F = R_ + '/assets/levels/sf_streets.json'; S = json.load(open(F, encoding='utf8'))
net = json.load(open(sys.argv[1]))['net']; drawn = json.load(open(sys.argv[2]))
CAR, LORRY, ROOM = 0.34, 0.47, 0.26            # half as wide as they are; how near a kerb they come
NEAR = float(sys.argv[3]) if len(sys.argv) > 3 else 0.62   # how near an outer lane a wall shuts it

# ---- the lanes, as city.js lays them (laneOffset, _lanes)
def lanes(way, med, w):
    half = w / 2
    if way and not med:
        n = min(4, max(1, round((w - 1.5) / 1.45))); return [0.0] if n < 2 else [((k + .5) / n * 2 - 1) * (half - .75) for k in range(n)]
    if half < 2: return [half * .42]
    room = half - .75 - med; n = min(4, max(1, math.floor(room / .78))); return [med + (k + .5) * room / n for k in range(n)]
# ---- the houses
def rect(x, z, w, d, c, s): return Polygon([(x + c * u * w / 2 + s * v * d / 2, z - s * u * w / 2 + c * v * d / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
# (a model set square on its lot is only known by the box round it: there the map's own outline)
own = [p if p.is_valid else p.buffer(0) for p in (Polygon(b['footprint']) for b in L['buildings'])]; tree = STRtree(own)
loose = []
def standing(x, z, w, d, o):
    if o: return [rect(x, z, o[0] * 2, o[1] * 2, o[2], o[3])]
    b = box(x - w / 2, z - d / 2, x + w / 2, z + d / 2); l = [own[i] for i in tree.query(b) if own[i].intersection(b).area > .4 * own[i].area]
    if l and sum(p.area for p in l) > .3 * b.area: loose.extend(l); return l
    return [b]
H = [p for x, z, w, d, h, o in drawn if h > .9 for p in standing(x, z, w, d, o)]
houses = unary_union(H); core = unary_union([unary_union([h for h in H if h not in loose]).buffer(-.05)] + [p.buffer(-.9, join_style=2) for p in loose]) # (under a model the pavement reaches in as far as its walls may stand back)
walls = STRtree(H)

nodes = {}; N = []
def node(x, z):
    k = (round(x, 1), round(z, 1))
    if k not in nodes: nodes[k] = len(N); N.append((x, z, []))
    return nodes[k]
E = []; HELD = []
for ax, az, bx, bz, way, med, w, *held in net:                    # (held: the lane kept to beside the rails, -9: none)
    l = math.hypot(bx - ax, bz - az)
    if l < 1e-3: continue
    a, b = node(ax, az), node(bx, bz); i = len(E); held = held[0] if held and held[0] > -9 else None; HELD.append(held); E.append((a, b, l, (bx - ax) / l, (bz - az) / l, way, med, w)); N[a][2].append(i); N[b][2].append(i)
# (where a wall stands closer to the outer lane than a pavement is wide the cars keep to one lane each way, off it: sfStreets.js keepClear)
lone = set(); narrow = []
for i, (a, b, l, dx, dz, way, med, w) in enumerate(E):
    if med or HELD[i] is not None or len(lanes(way, med, w)) < 2 or l < .4: continue
    ax, az, _ = N[a]; o = max(lanes(way, med, w)); near = False
    for s in (1, -1):
        g = LineString([(ax - dz * o * s + dx * l * t, az + dx * o * s + dz * l * t) for t in (.04, .96)]).buffer(NEAR, cap_style=2)
        if any(H[k].intersection(g).area > .12 for k in walls.query(g)): near = True
    if near: lone.add(i)
todo = list(lone)                               # (from corner to corner: no weaving in the middle of a block)
while todo:
    i = todo.pop(); a, b, l, dx, dz, way, med, w = E[i]
    for n in (a, b):
        if len(N[n][2]) != 2: continue
        j = [k for k in N[n][2] if k != i]
        if j and j[0] not in lone and HELD[j[0]] is None and not E[j[0]][6] and len(lanes(*E[j[0]][5:])) > 1: lone.add(j[0]); todo.append(j[0])
for i in lone: a, b, l, dx, dz, way, med, w = E[i]; narrow.append([round(N[a][0] + dx * l / 2, 1), round(N[a][1] + dz * l / 2, 1)])
print(len(lone), 'pieces of avenue with one lane each way, of', len(E))
plain = lanes
def lanes_of(i):
    _, _, _, _, _, way, med, w = E[i]; o = plain(way, med, w) if HELD[i] is None else [HELD[i]]; return o if i not in lone else ([0.0] if way else o[:1])
def swept(lanes_of):
    used = []
    for i, (a, b, l, dx, dz, way, med, w) in enumerate(E):         # straight on
        ax, az, _ = N[a]
        for o in lanes_of(i):
            for s in ((1,) if way else (1, -1)): used.append(LineString([(ax - dz * o * s, az + dx * o * s), (ax - dz * o * s + dx * l, az + dx * o * s + dz * l)]).buffer(LORRY + ROOM, cap_style=2))
    def body(P, D, l, h):                           # the ground under one that is l long, at P, heading D
        c = np.stack([P + D * l * s + np.stack([-D[:, 1], D[:, 0]], 1) * h * t for s, t in ((-.5, -1), (.5, -1), (.5, 1), (-.5, 1))], 1); return shapely.polygons(c)
    for n, (x, z, es) in enumerate(N):              # and round the corners (CarNetFollower._netPose: from where it was into the new lane)
        for i in es:
            a, b, l, dx, dz, way, med, w = E[i]
            if way and b != n: continue
            s = 1 if b == n else -1; ux, uz = dx * s, dz * s
            for j in es:
                if j == i: continue
                a2, b2, l2, ex, ez, way2, med2, w2 = E[j]
                if way2 and a2 != n: continue
                q = 1 if a2 == n else -1; vx, vz = ex * q, ez * q; dot = ux * vx + uz * vz
                if dot > .9985 or dot < -.9: continue
                y0, y1 = math.atan2(ux, uz), math.atan2(vx, vz); turn = math.atan2(math.sin(y0 - y1), math.cos(y0 - y1))
                for o in lanes_of(i):
                    for o2 in lanes_of(j):
                        c = np.array([-uz * o + vz * o2, ux * o - vx * o2]); far = float(np.hypot(*c))
                        for ln, h in ((1.62, CAR), (2.6, LORRY)):
                            T = max(1.4, ln * .9, far * 1.3); t = np.linspace(0, T, 9); k = 1 - t / T; k = k * k * (3 - 2 * k); yaw = y1 + turn * k
                            P = np.stack([x + vx * t - vz * o2 + c[0] * k, z + vz * t + vx * o2 + c[1] * k], 1); used.extend(body(P, np.stack([np.sin(yaw), np.cos(yaw)], 1), ln, h + ROOM * .7))
    return unary_union(used)
full = swept(lambda i: plain(*E[i][5:]) if HELD[i] is None else [HELD[i]]); used = swept(lanes_of)
print('lanes', round(full.area), round(used.area))

# ---- the asphalt, and what of it is not the kerb's to take: the tracks, the reserve, bus and bicycle lanes, the avenues with islands of their own
J = S['ways']; asphalt, side, keep = [], [], []; meet = collections.defaultdict(list)
for r in L['roads']:
    if r.get('tunnel') or r.get('expressway') or len(r['points']) < 2 or r['points'][0] == r['points'][-1] and len(set(map(tuple, r['points']))) < 2: continue
    minor = r['width'] < 4.5; w = max(r['width'], 4 if minor else 6); g = LineString(r['points']); mark = J.get(r['id'], '').lstrip('-ord0123456789') if J.get(r['id']) else ''
    asphalt.append(g.buffer(w / 2, cap_style=2, join_style=1)); name = r.get('name') or ''
    for p in (r['points'][0], r['points'][-1]): meet[tuple(p)].append(w / 2)
    if minor: side.append(g.buffer(1.32, cap_style=2))
    if any(m in mark for m in 'bgkc'): keep.append(g.buffer(w / 2 - .05, cap_style=2))
    if name in ('The Embarcadero', 'King Street', 'Van Ness Avenue', 'Jefferson Street', 'Market Street', 'Lombard Street'): keep.append(g.buffer(4.6))
for k in ('cable', 'tram', 'rail'):
    for l in S['track'].get(k, []):
        if len(l) > 1: keep.append(LineString([p[:2] for p in l]).buffer(.95))
for l in S['metro']: keep.append(LineString(l).buffer(.95))
if S['reserve']: keep.append(LineString([p[:2] for p in S['reserve']]).buffer(5))
asphalt += [Point(p).buffer(min(sorted(w)[-2:]), quad_segs=4) for p, w in meet.items() if len(w) > 1]; asphalt, side, keep = unary_union(asphalt), unary_union(side), unary_union(keep)
bare = asphalt.difference(unary_union([used, side, keep])); clear = asphalt.difference(unary_union([full, side, keep]))
bare, clear = bare.difference(core), clear.difference(core)
opened = lambda g, r: g.buffer(-r, quad_segs=3).buffer(r, quad_segs=3)
wide = opened(clear, .5)
# (beside a wall that stands in the street or at its edge a narrower strip will do)
strip = opened(bare.intersection(houses.buffer(.95, join_style=2)), .2)
# (no trough of asphalt between it and the block, and no notch in it as short as a gap between two houses)
B = L['bounds']; land = box(B['minX'] - 5, B['minZ'] - 5, B['maxX'] + 5, B['maxZ'] + 5).difference(asphalt)
near = unary_union([wide, strip]).buffer(2); whole = unary_union([land.intersection(near), wide, strip]).buffer(1, quad_segs=2, join_style=2).buffer(-1, quad_segs=2, join_style=2)
allk = opened(unary_union([wide, strip, whole.intersection(bare)]), .16)
allk = allk.difference(unary_union([used.buffer(-ROOM * .5), side, keep]))
allk = unary_union([allk, allk.buffer(.26, cap_style=3, join_style=2).intersection(land.buffer(.01)).difference(core)]) # (over the old kerbstone)
out = []
for g in getattr(allk, 'geoms', [allk]):
    if g.geom_type != 'Polygon': continue
    g = g.simplify(.09)
    if g.area < 1.1 or g.is_empty: continue
    if g.interiors:                             # (a ring round something: cut through its hole)
        parts = []; todo = [g]
        while todo:
            p = todo.pop()
            if p.geom_type != 'Polygon': todo.extend(getattr(p, 'geoms', [])); continue
            if not p.interiors: parts.append(p); continue
            c = Polygon(p.interiors[0]).representative_point(); X0, Z0, X1, Z1 = p.bounds
            todo += [p.intersection(box(X0 - 1, Z0 - 1, c.x, Z1 + 1)), p.intersection(box(c.x, Z0 - 1, X1 + 1, Z1 + 1))]
    else: parts = [g]
    for p in parts:
        if p.area < .5: continue
        R = list(p.exterior.coords)[:-1]
        if not p.exterior.is_ccw: R.reverse()
        out.append([round(v, 2) for q in R for v in q])
out.sort()
A = sum(Polygon(list(zip(o[::2], o[1::2]))).area for o in out)
print(len(out), 'pieces of pavement,', sum(map(len, out)) // 2, 'corners,', round(A), 'square units of', round(asphalt.area), 'of asphalt')
S['kerbs'] = out; S['narrow'] = sorted(narrow); json.dump(S, open(F, 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
