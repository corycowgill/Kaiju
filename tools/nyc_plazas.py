# Broadway's plazas and the other streets that New York has given to walkers, cut to the roadways the game draws: adds "plazas" to
# assets/levels/nyc_streets.json as { kind: [[outer ring, holes..], ..] }.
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
json.dump(S, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
