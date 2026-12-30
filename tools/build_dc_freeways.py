"""Washington's freeways as lines with a height at every point -> assets/levels/dc_freeways.json (src/levels/dcWays.js, freeway.js).

  python tools/build_dc_freeways.py <layout.json> <survey_folder> [plan.png]

layout.json: the city as the game lays it (tools/dump_dc_layout.mjs); survey_folder: OpenStreetMap's roads.json in the game's units.
The heights are solved for all of it at once (a linear programme): over a street or the river there is room for a lorry, under the
railway it lies on the ground, where one carriageway crosses another there is room between, a ramp climbs no steeper than one in
ten, and otherwise it lies as low and bends as little as it can. Needs shapely and scipy.
"""
import json, math, sys, os
from collections import defaultdict
import numpy as np
from scipy.optimize import linprog
from scipy.sparse import coo_matrix
from shapely.geometry import LineString, Point
from shapely import STRtree

LAY, U = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2]
R = json.load(open(os.path.join(U, 'roads.json'), encoding='utf8'))
RAIL = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'levels', 'dc_rail.json'), encoding='utf8')) if os.path.exists(os.path.join(os.path.dirname(__file__), '..', 'assets', 'levels', 'dc_rail.json')) else None
STEP, OVER, GAP, STEEP = 1.5, 1.85, 1.75, 0.1
B = LAY['bounds']; X0, X1, Z0, Z1 = B['minX'], B['maxX'], B['minZ'], B['maxZ']
dist = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])

# ---- the ways ----
KINDS = ('motorway', 'motorway_link', 'trunk', 'trunk_link')
# (left on the ground with the city's streets or out altogether: what is under roofs, what the game's flat ground has no room for)
def left_out(w):
    p = w['pts'][len(w['pts']) // 2]; n = w.get('name') or ''
    if p[1] < -70 and p[0] > -100: return True                     # the 3rd Street Tunnel's openings north of the Mall, and the Mall's own ramps
    if -60 < p[1] < 36 and p[0] > 0: return True                   # the 9th and 12th Street tunnels' ramps on the Mall and at Independence Avenue
    if n == '9th Street Expressway' and p[1] > 105 and p[1] < 140: return True  # its bridge over the freeway to Maine Avenue: the freeway is over the streets here
    if p[0] > -353 and p[0] < -200 and p[1] < -120: return True     # E Street east of 23rd (under it, and then under Virginia Avenue)
    return False
EXP = [LineString(r['points']) for r in LAY['roads'] if r['expressway'] and len(r['points']) > 1]; CITY = [LineString(r['points']) for r in LAY['roads'] if not r['expressway'] and len(r['points']) > 1]
def of_the_city(P):  # (a trunk road that the game has as one of its streets: Constitution Avenue, 14th Street)
    g = LineString(P); q = [g.interpolate(t, normalized=True) for t in (.2, .5, .8)]
    if not any(X0 < p.x < X1 and p.y < Z1 for p in q): return False
    return sum(min(e.distance(p) for e in EXP) > 0.8 and min(c.distance(p) for c in CITY) < 3 for p in q) >= 2
ways = []
for k in KINDS:
    for w in R.get(k, []):
        if len(w['pts']) < 2 or w.get('tunnel') or left_out(w) or of_the_city(w['pts']): continue
        P = [tuple(p) for p in w['pts']]
        ly = float(w.get('layer') or (1 if w.get('bridge') else 0))
        if max(p[0] for p in P) < X0 - 4 or min(p[0] for p in P) > X1 + 30 or min(p[1] for p in P) > Z1 + 95 or max(p[1] for p in P) < Z0: continue
        try: lanes = int(str(w.get('lanes') or (1 if 'link' in k else 3)).split(';')[0])
        except ValueError: lanes = 2
        ways.append({'P': P, 'lanes': max(1, min(4, lanes)), 'bridge': bool(w.get('bridge')), 'layer': ly, 'name': w.get('name') or '', 'link': 'link' in k, 'one': w.get('oneway') != 'no'})

# (the 9th Street Expressway's mouth is under D Street and the railway: cut there)
def clip(P, keep):
    out, run = [], []
    for i, p in enumerate(P):
        if keep(p):
            if not run and i and not keep(P[i - 1]):
                a, b = P[i - 1], p
                for _ in range(24):
                    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); a, b = (a, m) if keep(m) else (m, b)
                run.append(b)
            run.append(p)
        elif run:
            a, b = run[-1], p
            for _ in range(24):
                m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); a, b = (m, b) if keep(m) else (a, m)
            run.append(a); out.append(run); run = []
    if run: out.append(run)
    return [q for q in out if len(q) > 1 and sum(dist(q[i], q[i - 1]) for i in range(1, len(q))) > 0.4]
CUTS = [lambda p: not (90 < p[0] < 122 and p[1] < 97),              # 9th Street Expressway: its mouth south of D Street
        lambda p: not (283 < p[0] < 312 and p[1] < 57.5),           # the 3rd Street Tunnel's, south of the Capitol's grounds
        lambda p: not (30 < p[0] < 60 and p[1] < 40),               # the 12th Street Expressway's
        lambda p: not (-354.5 < p[0] < -200 and p[1] < -120)]       # E Street's, under 23rd
NAMED = [('9th Street Expressway', CUTS[0]), ('3rd Street Tunnel', CUTS[1]), ('12th Street Expressway', CUTS[2]), ('E Street', CUTS[3])]
W = []
for w in ways:
    runs = [w['P']]
    for c in CUTS: runs = [q for r in runs for q in clip(r, c)]
    W += [{**w, 'P': r} for r in runs]

# ---- one graph: every way sampled, joined where they share a point ----
key = lambda p: (round(p[0] * 5), round(p[1] * 5))
ends = defaultdict(int)
for w in W:
    for p in w['P']: ends[key(p)] += 1
nodes, at = [], {}                       # x, z
def node(p, join):
    k = key(p)
    if join and k in at: return at[k]
    nodes.append(p); i = len(nodes) - 1
    if join: at[k] = i
    return i
edges = []                               # a, b, way, length
for wi, w in enumerate(W):
    ids = []
    P = w['P']
    for i, p in enumerate(P):
        if i:
            a = P[i - 1]; l = dist(a, p); n = max(1, round(l / STEP))
            for j in range(1, n): ids.append(node((a[0] + (p[0] - a[0]) * j / n, a[1] + (p[1] - a[1]) * j / n), False))
        ids.append(node(p, True))
    ids = [q for i, q in enumerate(ids) if not i or q != ids[i - 1]]
    w['ids'] = ids; w['s'] = [0]
    for a, b in zip(ids, ids[1:]): l = max(0.05, dist(nodes[a], nodes[b])); edges.append((a, b, wi, l)); w['s'].append(w['s'][-1] + l)
deg = defaultdict(int)
for a, b, _, _ in edges: deg[a] += 1; deg[b] += 1
for w in W: w['hw'] = round((w['lanes'] * 1.5 + 0.6) / 2, 2)

# ---- what they have to clear ----
streets = [(LineString(r['points']), r) for r in LAY['roads'] if not r['expressway'] and r['kind'] != 'alley' and len(r['points']) > 1]
ST = STRtree([s[0] for s in streets])
water = []
from shapely.geometry import Polygon
from shapely.ops import unary_union
for w in LAY['water']:
    if w['kind'] == 'pond': continue
    q = Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 2]); water.append(q if q.is_valid else q.buffer(0))
WET = unary_union(water).buffer(-0.3)
from shapely.prepared import prep
WETP = prep(WET)
tie = {}                                 # node -> exact height
for i, p in enumerate(nodes):
    if deg[i] != 1: continue
    off = p[0] < X0 + 3 or p[0] > X1 - 3 or p[1] > Z1 - 3
    if off: continue
    near = min((streets[j][0].distance(Point(p)) - streets[j][1]['width'] / 2 for j in ST.query(Point(p).buffer(4))), default=9)
    tie[i] = 0                            # a mouth, or a street it comes down into
low, high, soft = {}, {}, {}
def crossing(P, geom):
    g = LineString(P)
    if not g.intersects(geom): return []
    x = g.intersection(geom)
    return [(q.x, q.y) for q in getattr(x, 'geoms', [x]) if q.geom_type == 'Point']
for wi, w in enumerate(W):
    g = LineString(w['P']); ids = w['ids']; total = w['s'][-1]
    for j in ST.query(g):
        sg, r = streets[j]
        for x, z in crossing(w['P'], sg):
            s = g.project(Point(x, z)); half = r['width'] / 2 + 0.6
            # (one that ends in this street does not cross it)
            endhit = [i for i in (0, -1) if deg[ids[i]] == 1 and abs((0 if i == 0 else total) - s) < half + 2.2]
            if endhit: continue
            for i, q in enumerate(ids):
                if abs(w['s'][i] - s) <= half: low[q] = max(low.get(q, 0), OVER)
    for i, q in enumerate(ids):
        if WETP.contains(Point(nodes[q])): low[q] = max(low.get(q, 0), 1.6)
        if nodes[q][1] > Z1: low[q] = max(low.get(q, 0), 1.6)
if RAIL:
    for d in RAIL['decks']:
        rg = LineString([p[:2] for p in d['p']])
        for i, p in enumerate(nodes):
            q = Point(p)
            if rg.distance(q) < d['hw'] + 0.6:
                h = float(np.interp(rg.project(q), np.cumsum([0] + [dist(a, b) for a, b in zip(d['p'], d['p'][1:])]), [v[2] for v in d['p']]))
                if h > 1.4: high[i] = 0.0; low.pop(i, None)
# (above the pair of them that cross: by the map's layers)
sep = []
G = [LineString(w['P']) for w in W]; T = STRtree(G)
for a in range(len(W)):
    for b in T.query(G[a]):
        if b <= a: continue
        A, C = W[a], W[b]
        for x, z in crossing(A['P'], G[b]):
            if any(dist((x, z), nodes[q]) < 3 for q in (set(A['ids']) & set(C['ids']))): continue
            up, dn = (A, C) if A['layer'] > C['layer'] else (C, A)
            if up['layer'] == dn['layer']: print('  same layer', round(x), round(z), A['name'], '|', C['name']); continue
            for q in up['ids']:
                if dist(nodes[q], (x, z)) < dn['hw'] + 1.0:
                    m = min(dn['ids'], key=lambda v: dist(nodes[v], nodes[q])); sep.append((q, m))
# (carriageways side by side lie at one height)
side = []
KD = defaultdict(list)
for wi, w in enumerate(W):
    for i, q in enumerate(w['ids'][:-1]): KD[(int(nodes[q][0] // 4), int(nodes[q][1] // 4))].append((wi, i, q))
def head(w, i): a, b = nodes[w['ids'][i]], nodes[w['ids'][min(i + 1, len(w['ids']) - 1)]]; l = dist(a, b) or 1; return ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
for wi, w in enumerate(W):
    for i, q in list(enumerate(w['ids'][:-1]))[::2]:
        x, z = nodes[q]; h = head(w, i); best = {}
        for cx in range(int(x // 4) - 1, int(x // 4) + 2):
            for cz in range(int(z // 4) - 1, int(z // 4) + 2):
                for vj, j, v in KD[(cx, cz)]:
                    if vj <= wi or v == q: continue
                    d = dist(nodes[v], (x, z)); k = head(W[vj], j)
                    if d < w['hw'] + W[vj]['hw'] + 0.3 and abs(k[0] * h[0] + k[1] * h[1]) > 0.93 and d < best.get(vj, (99,))[0]: best[vj] = (d, v)
        side += [(q, v) for _, v in best.values()]

# ---- the programme ----
n = len(nodes); rows, cols, vals, rhs, cost = [], [], [], [], [0.004] * n; nv = [n]; nr = [0]
def var(c): cost.append(c); nv[0] += 1; return nv[0] - 1
def le(terms, b):
    for v, c in terms: rows.append(nr[0]); cols.append(v); vals.append(c)
    rhs.append(b); nr[0] += 1
over = var(400)                          # (the steepest a ramp has to be beyond one in ten)
for a, b, _, l in edges:
    s = var(60)
    for sg in (1, -1): le([(a, sg), (b, -sg), (s, -1)], STEEP * l)
adj = defaultdict(list)
for w in W:
    for a, b, c in zip(w['ids'], w['ids'][1:], w['ids'][2:]):
        l0, l1 = max(.3, dist(nodes[a], nodes[b])), max(.3, dist(nodes[b], nodes[c])); t = var(1.0)
        for sg in (1, -1): le([(a, sg / l0), (b, -sg / l0 - sg / l1), (c, sg / l1), (t, -1)], 0)
for q, h in low.items():
    if q in tie or q in high: continue
    s = var(8); le([(q, -1), (s, -1)], -h)
for q, h in high.items(): s = var(40); le([(q, 1), (s, -1)], h)
for q, m in sep: s = var(14); le([(q, -1), (m, 1), (s, -1)], -GAP)
for q, m in side:
    s = var(1.6)
    for sg in (1, -1): le([(q, sg), (m, -sg), (s, -1)], 0)
bnds = [((tie[i], tie[i]) if i in tie else (0, 6)) for i in range(n)] + [(0, None)] * (nv[0] - n)
A = coo_matrix((vals, (rows, cols)), shape=(nr[0], nv[0])).tocsr()
sol = linprog(cost, A_ub=A, b_ub=rhs, bounds=bnds, method='highs'); print(sol.message, 'nodes', n, 'of', nv[0], 'unknowns')
H = sol.x[:n]
for q, h in sorted(low.items(), key=lambda v: v[0]):
    if H[q] < h - 0.3 and q not in high: print('  low over', [round(v) for v in nodes[q]], round(H[q], 2), 'wanted', h)
for q, m in sep:
    if H[q] - H[m] < GAP - 0.35: print('  tight', [round(v) for v in nodes[q]], round(H[q], 2), 'over', round(H[m], 2))
worst = sorted(((abs(H[a] - H[b]) / l, l, nodes[a]) for a, b, _, l in edges if l > .4), reverse=True)[:5]; print('steepest', [(round(s, 2), [round(v) for v in p]) for s, l, p in worst])

# ---- end to end: at every join the straightest way on ----
start, used = defaultdict(list), set()
for wi, w in enumerate(W): start[w['ids'][0]].append(wi)
into = defaultdict(list)
for wi, w in enumerate(W): into[w['ids'][-1]].append(wi)
nxt, prv = {}, {}
for q in list(into):
    pairs = []
    for a in into[q]:
        for b in start.get(q, []):
            if a == b: continue
            h0, h1 = head(W[a], len(W[a]['ids']) - 2), head(W[b], 0); c = h0[0] * h1[0] + h0[1] * h1[1]
            pairs.append((c + (0.05 if W[a]['link'] == W[b]['link'] else 0) + (0.02 if W[a]['lanes'] == W[b]['lanes'] else 0), a, b, c))
    for _, a, b, c in sorted(pairs, reverse=True):
        if a in nxt or b in prv or c < 0.7: continue
        nxt[a] = b; prv[b] = a
decks = []
for wi in range(len(W)):
    if wi in prv or wi in used: continue
    chain = [wi]; used.add(wi)
    while chain[-1] in nxt and nxt[chain[-1]] not in used: chain.append(nxt[chain[-1]]); used.add(chain[-1])
    # (one deck for as long as its width holds; it changes with a lane more or less)
    decks.append(chain)
out = []
def thin(P):
    keep = [0]
    def go(i, j):
        if j - i < 2: return
        a, b = P[i], P[j]; best, bk = 0, 0; L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 or 1e-9
        for k in range(i + 1, j):
            t = max(0, min(1, ((P[k][0] - a[0]) * (b[0] - a[0]) + (P[k][1] - a[1]) * (b[1] - a[1])) / L2)); d = math.hypot(P[k][0] - a[0] - (b[0] - a[0]) * t, P[k][1] - a[1] - (b[1] - a[1]) * t) + abs(P[k][2] - a[2] - (b[2] - a[2]) * t) * 2
            if d > best: best, bk = d, k
        if best > 0.06: go(i, bk); keep.append(bk); go(bk, j)
    go(0, len(P) - 1); keep.append(len(P) - 1); return [P[k] for k in sorted(set(keep))]
for chain in decks:
    w0 = W[chain[0]]; P = []; hw = max(W[c]['hw'] * (W[c]['s'][-1]) for c in chain); hw = sum(W[c]['hw'] * W[c]['s'][-1] for c in chain) / sum(W[c]['s'][-1] for c in chain)
    lanes = max(1, round((hw * 2 - 0.6) / 1.5)); hw = (lanes * 1.5 + 0.6) / 2
    for c in chain:
        for q in W[c]['ids']:
            p = (nodes[q][0], nodes[q][1], float(H[q]))
            if not P or dist(P[-1], p) > 0.05: P.append(p)
    for e in (0, -1):                     # (past the map's edge it goes on to the other bank, or into the haze)
        x, z, h = P[e]
        if x < X0 + 3 or x > X1 - 3 or z > Z1 - 3:
            a = P[min(6, len(P) - 1)] if e == 0 else P[max(0, len(P) - 7)]; l = dist(P[e], a) or 1; d = ((x - a[0]) / l, (z - a[1]) / l); q = (x + d[0] * 230, z + d[1] * 230, h)
            if X0 - 60 < q[0] < X1 + 60 and Z0 - 60 < q[1] < Z1 + 60: continue  # (it leads in, not out)
            P = [q] + P if e == 0 else P + [q]
    if sum(dist(a, b) for a, b in zip(P, P[1:])) < 5: continue
    names = [W[c]['name'] for c in chain if W[c]['name']]
    out.append({'n': max(set(names), key=names.count) if names else '', 'hw': round(hw, 2), 'p': [[round(x, 1), round(z, 1), round(h, 2) if h > 0.03 else -0.012] for x, z, h in thin(P)]})
out.sort(key=lambda d: -sum(dist(a, b) for a, b in zip(d['p'], d['p'][1:])))
doc = {'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_dc_freeways.py', 'units': 'dc_layout units (0.2 u/m), +X east, -Z north; p: [x, z, height of the deck]; hw: half its width', 'ways': out}
f = os.path.join(os.path.dirname(__file__), '..', 'assets', 'levels', 'dc_freeways.json')
open(f, 'w', newline='\n').write(json.dumps(doc, separators=(',', ':'))); print(len(out), 'ways', os.path.getsize(f), 'bytes')
if len(sys.argv) > 3:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    f = plt.figure(figsize=(19, 11), dpi=100); a = f.add_axes([0, 0, 1, 1]); a.set_xlim(-480, 480); a.set_ylim(290, -276)
    for g, r in streets: a.plot(*zip(*r['points']), color='#ddd', lw=r['width'] * .7)
    for w in W: a.scatter([nodes[q][0] for q in w['ids']], [nodes[q][1] for q in w['ids']], c=[H[q] for q in w['ids']], cmap='turbo', vmin=0, vmax=5, s=9, zorder=3)
    if RAIL:
        for d in RAIL['decks']: a.plot([p[0] for p in d['p']], [p[1] for p in d['p']], 'k-', lw=1, zorder=4)
    f.savefig(sys.argv[3])
