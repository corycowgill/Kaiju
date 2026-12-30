"""Where the walls of Washington's plain blocks stand on the ground, and which of them look at the open: assets/levels/dc_grounds.json, for the
ground floors laid before them (src/levels/dcGrounds.js).

  python tools/build_dc_grounds.py standing.json

standing.json: node tools/dump_dc_layout.mjs standing.json  (its `plain`: the blocks that are models of dc_heroes.js; `rings`: every outline
that stands). The walls are read from the models themselves, whose ground storey may step out of the survey's outline. Units .2 u a metre,
+X east, -Z north; in the file hundredths of a unit: { walls: { id: [x0, z0, x1, z1, ..] } }, the outside to the right of the way from 0 to 1.
Outlines: OpenStreetMap contributors, ODbL 1.0. Needs shapely, numpy.
"""
import json, math, os, struct, sys
import numpy as np
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); J = json.load(open(sys.argv[1], encoding='utf8')); S = 0.2
def walls(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); bin_ = d[28 + n:]; p = g['meshes'][0]['primitives'][0]; node = g['nodes'][0]
    assert not any(k in node for k in ('translation', 'rotation', 'scale', 'matrix')), f
    def acc(i, t, w): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; return np.frombuffer(bin_, t, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)
    P, N = acc(p['attributes']['POSITION'], '<f4', 3), acc(p['attributes']['NORMAL'], '<f4', 3); I = acc(p['indices'], {5123: '<u2', 5125: '<u4'}[g['accessors'][p['indices']]['componentType']], 1).reshape(-1, 3)
    out = {}
    for t in I:
        a = P[t]; m = N[t].mean(0)
        if abs(m[1]) > 0.3 or a[:, 1].min() > 0.4 or a[:, 1].max() < 2: continue
        low = a[a[:, 1] < a[:, 1].min() + 0.05]
        if len(low) < 2: continue
        q, r = low[0][[0, 2]], low[1][[0, 2]]
        if np.hypot(*(r - q)) < 0.3: continue
        # (the outside to the right of the way: right of (ux, uz), with z south, is (-uz, ux))
        u = (r - q); right = np.array([-u[1], u[0]])
        if right @ m[[0, 2]] < 0: q, r = r, q
        out[tuple(np.round([*q, *r], 2))] = 1
    return [np.array(k) * S for k in out]
def ring_of(w):
    l = unary_union([LineString([(a[0], a[1]), (a[2], a[3])]) for a in w]); p = list(polygonize(l)); return unary_union(p) if p else None

rings = [Polygon(r).buffer(0) for r in J['rings']]; T = STRtree(rings); out, seen = {}, 0
W = {h['id']: [w + np.array([h['x'], h['z']] * 2) for w in walls(ROOT + '/assets/buildings/dc/' + h['file'])] for h in J['plain']}
own = [(k, r) for k, r in ((k, ring_of(w)) for k, w in W.items()) if r is not None]; O = STRtree([r for _, r in own])
def shut(p, me): return any(rings[i].contains(p) for i in T.query(p)) or any(own[i][1].contains(p) for i in O.query(p))
for h in J['plain']:
    l = []
    for x0, z0, x1, z1 in W[h['id']]:
        L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L; n = max(1, round(L / 0.3)); free = [not shut(Point(x0 + ux * t - uz * 0.3, z0 + uz * t + ux * 0.3), h['id']) for t in ((i + 0.5) * L / n for i in range(n))]; seen += n; i = 0
        while i < n:
            if not free[i]: i += 1; continue
            j = i
            while j + 1 < n and free[j + 1]: j += 1
            a, b = i * L / n, (j + 1) * L / n
            if b - a > 0.25: l += [round(100 * v) for v in (x0 + ux * a, z0 + uz * a, x0 + ux * b, z0 + uz * b)]
            i = j + 1
    if l: out[h['id']] = l
f = ROOT + '/assets/levels/dc_grounds.json'
json.dump({'meta': {'source': 'outlines: OpenStreetMap contributors, ODbL 1.0', 'by': 'tools/build_dc_grounds.py', 'row': 'hundredths of a unit: x0, z0, x1, z1 of each open wall'}, 'walls': out}, open(f, 'w'), separators=(',', ':'))
print(len(out), 'houses of', len(J['plain']), sum(len(v) for v in out.values()) // 4, 'walls', round(sum(math.hypot(v[i + 2] - v[i], v[i + 3] - v[i + 1]) for v in out.values() for i in range(0, len(v), 4)) / 100), 'u', os.path.getsize(f))
