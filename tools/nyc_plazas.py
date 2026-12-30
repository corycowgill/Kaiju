# Broadway's plazas and the other streets that New York has given to walkers, cut to the roadways the game draws: adds "plazas" to
# assets/levels/nyc_streets.json as { kind: [[outer ring, holes..], ..] }, and "greenway", the cycle path along the Hudson.
#   node tools/nyc_layout_dump.mjs layout.json; python -I tools/nyc_plazas.py <survey folder> layout.json assets/levels/nyc_streets.json
# Survey: OpenStreetMap contributors, ODbL 1.0, in the layout's units (.2 u a metre). Needs shapely.
import json, os, sys
from shapely.geometry import LineString, Polygon, MultiPolygon, box
from shapely.ops import unary_union

data, dump, out = sys.argv[1:4]
M = {str(p['id']): p for p in json.load(open(os.path.join(data, 'multipolygons_units.json'), encoding='utf8'))['plazas']}
L = json.load(open(dump)); S = json.load(open(out, encoding='utf8'))
KINDS = {
    'granite': ['r14942838', 'r14954874', 'r14954875', 'r14954876'],  # Times Square and Duffy Square
    'tan': ['r15001527', 'r15015310', 'r15015311'],                   # Broadway from Herald Square to 42nd Street
    'pale': ['r17011126', 'r17011759'],                               # Pershing Square and what goes with it, under the viaduct
}
# (ways the survey has as streets for walking: Shubert Alley, Vanderbilt Avenue by Grand Central, 42nd to 43rd)
EXTRA = {'granite': [LineString([(-70.7, 81.4), (-63.7, 68.8)]).buffer(0.95, cap_style=2)], 'pale': [LineString([(79.4, 196.2), (86.2, 183.9)]).buffer(1.35, cap_style=2)], 'tan': []}
def poly(p): return unary_union([Polygon(o).buffer(0) for o in p['multi']['outer']])
roads = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 0.13, cap_style=2, join_style=2) for r in L['roads'] if len(r['points']) > 1 and (r.get('rule') or r['name'])])
gone, res = None, {}
for kind, ids in KINDS.items():
    a = unary_union([poly(M[i]) for i in ids if i in M] + EXTRA[kind]).buffer(1.1, join_style=2).buffer(-0.6, join_style=2)
    a = a.difference(roads)
    if gone is not None: a = a.difference(gone)
    gone = a if gone is None else gone.union(a)
    a = a.buffer(-0.12, join_style=2).buffer(0.12, join_style=2).simplify(0.05)
    l = []
    for g in (a.geoms if isinstance(a, MultiPolygon) else [a]):
        if g.area < 0.8: continue
        l.append([[[round(x, 2), round(z, 2)] for x, z in list(r.coords)[:-1]] for r in [g.exterior, *[h for h in g.interiors if Polygon(h).area > 0.5]]])
    res[kind] = l; print(kind, len(l), 'pieces', round(a.area), 'u2', sum(len(r) for p in l for r in p), 'points')
S['plazas'] = res
# two-way streets that lie on a longer piece of themselves (what was left when the map's two carriageways were made one): not drawn again
two = [(r, LineString(r['points'])) for r in L['roads'] if (r.get('rule') or {}).get('two')]
S['double'] = sorted({r['id'] for r, g in two for q, h in two if q is not r and q['name'] == r['name'] and (h.length, q['id']) > (g.length, r['id']) and g.intersection(h.buffer(min(r['width'], q["width"]) * 0.5, cap_style=2)).length > 0.8 * g.length}); print('drawn twice:', len(S['double']))
# the greenway: a line west of the highway's own (Twelfth Avenue is seventy short ways in the map: their points in bins up town, evened out)
W = {}
for r in L['roads']:
    if r['name'] != '12th Avenue' or r['width'] < 6 or r['expressway']: continue
    for (ax, az), (bx, bz) in zip(r['points'], r['points'][1:]):
        n = max(1, int(((bx - ax) ** 2 + (bz - az) ** 2) ** 0.5))
        for k in range(n):
            x, z = ax + (bx - ax) * k / n, az + (bz - az) * k / n; W.setdefault(round((x * 0.483 - z * 0.875) / 3), []).append(x * 0.875 + z * 0.483)
line = [(k * 3, sum(W[k]) / len(W[k])) for k in sorted(W)]
for _ in range(3): line = [line[0]] + [(b[0], (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(line, line[1:], line[2:])] + [line[-1]]
S['greenway'] = [[round((a - 4.65) * 0.875 + u * 0.483, 2), round((a - 4.65) * 0.483 - u * 0.875, 2)] for u, a in line]; print('greenway', len(line), 'points')
json.dump(S, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
