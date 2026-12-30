"""Seattle's rails (assets/levels/seattle_rails.json) from OpenStreetMap: the two streetcar lines in their streets, the railway with its
yard at King Street, the light rail; where they lie in a cut and the way each line's trains go. Units .2 u a metre. +X east, -Z north.
python -I tools/build_seattle_rails.py <the survey's transit.json>"""
import json, math, sys
from pathlib import Path
from shapely.geometry import LineString, MultiLineString, Polygon, box
from shapely.ops import linemerge, substring, unary_union

R = Path(__file__).resolve().parent.parent
T = json.load(open(sys.argv[1], encoding='utf8'))
W = {l['id']: [tuple(p) for p in l['points']] for l in T['lines']}
K = {l['id']: l for l in T['lines']}
roads = json.load(open(R / 'assets/levels/seattle_layout.json', encoding='utf8'))['roads']
street = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 1.25, cap_style=2, join_style=2) for r in roads if not r.get('expressway')])


def chain(*ids):
    """One line of ways end to end, each turned the way it goes on."""
    out = []
    for k, i in enumerate(ids):
        p = W[i]
        if not out:
            n = W[ids[k + 1]] if k + 1 < len(ids) else None
            if n and min(math.dist(p[0], n[0]), math.dist(p[0], n[-1])) < min(math.dist(p[-1], n[0]), math.dist(p[-1], n[-1])): p = p[::-1]
            out = list(p); continue
        if math.dist(out[-1], p[-1]) < math.dist(out[-1], p[0]): p = p[::-1]
        if math.dist(out[-1], p[0]) > 0.6: print('gap', i, round(math.dist(out[-1], p[0]), 2))
        out += p[1:] if math.dist(out[-1], p[0]) < 0.05 else p
    return out


def slim(P, tol=0.02): return [[round(c, 2) for c in p] for p in LineString(P).simplify(tol).coords]


paths = dict(
    slu=[chain('w34743864', 'w34743863', 'w916423490', 'w34743862'), chain('w34743862', 'w916423489', 'w170853813', 'w34743864')],
    fh=[chain('w264982704', 'w318161398', 'w318161538', 'w1059789995'), chain('w595933901', 'w318161536', 'w336131391', 'w264982704')],
    main1=[chain('w55752462', 'w58800790', 'w656618938', 'w58800789', 'w656620311', 'w656620310', 'w334251610', 'w59257373', 'w749937837', 'w59257331', 'w749937836')],
    main2=[chain('w334251598', 'w58800792', 'w55921095', 'w334251604', 'w334251607', 'w656618934', 'w762125251', 'w749937835', 'w762517034', 'w887291374')],
    link=[chain('w164665655'), chain('w170853848')],
)
# (the lines that end at a terminal's stub: the first point is the stub's end)
if math.dist(paths['slu'][0][0], (78.2, -97.8)) > 1: raise SystemExit('slu starts at ' + str(paths['slu'][0][0]))
paths['fh'] = [[p for p in P if p[0] < 330] for P in paths['fh']]
paths['link'] = [P if P[0][1] < P[-1][1] else P[::-1] for P in paths['link']]
paths['main2'] = [[(197.9, 206.0), (197.9, 224.0), (197.6, 243.0)] + [p for p in paths['main2'][0] if p[1] > 244.5]]
for k in ('main1', 'main2', 'link'): paths[k] = [[p for p in P if p[1] < 470] for P in paths[k]]

# (the light rail under Union Station's offices, from its trench at the station plaza to its portal)
for k, T0 in enumerate(([(218.35, 184), (218.35, 240), (217.1, 258)], [(217.35, 184), (217.35, 240), (216.1, 258)])): paths['link'][k] = T0 + paths['link'][k]

# ---- the north line, out of its tunnel under the Market to the sculpture park's three tracks (tools/seattle_parks_zones.py) ----
mid = LineString([(-189.0, -153.0), (-198.0, -161.0), (-217.7, -181.4), (-228.2, -192.8), (-253.6, -221.4), (-296, -268.8), (-318, -293)])
east, west = chain('w361813520')[::-1], chain('w321942214')[::-1]
if east[0][0] < east[-1][0]: east = east[::-1]
if west[0][0] < west[-1][0]: west = west[::-1]
paths['north'] = []
for P, o in ((west, 1), (east, -1)):
    side = [c for c in mid.parallel_offset(1.05, 'left' if o > 0 else 'right').coords]
    if side[0][0] < side[-1][0]: side = side[::-1]
    P = [p for p in P if -152 < p[0] < -14]; a = [p for p in side if p[0] < -190]
    paths['north'].append(P + a)
    print('north', o, P[-1], a[0])

# ---- the ballast: the railway south of King Street, the light rail south of its tunnel, the bay's line ----
heavy = []
for l in T['lines']:
    if l['kind'] not in ('rail', 'light_rail') or l['tunnel'] == 'yes' or l['tunnel'] == 'building_passage' or l['bridge'] == 'yes': continue
    P = LineString(l['points'])
    if l['kind'] == 'light_rail' and min(p[1] for p in l['points']) < 279: continue
    c = P.intersection(box(160, 206, 233, 444.6)) if l['kind'] == 'rail' else P.intersection(box(200, 284, 240, 444.6))
    heavy += [g for g in getattr(c, 'geoms', [c]) if g.geom_type == 'LineString' and g.length > 0.4]
north = [LineString([p for p in P if p[0] > -187.4 or p[0] < -400]) for P in paths['north']]
heavy = linemerge(MultiLineString(heavy)); heavy = [g for g in getattr(heavy, 'geoms', [heavy]) if g.length > 2]
print(len(heavy), 'tracks', round(sum(g.length for g in heavy)))
bed = unary_union([g.buffer(0.62, cap_style=2, join_style=2) for g in heavy] + [g.buffer(0.62, cap_style=2, join_style=2) for g in north]).buffer(0.2).buffer(-0.2)
cross = unary_union([LineString(r['points']).buffer(r['width'] / 2, cap_style=2) for r in roads if not r.get('expressway')])
bed = bed.difference(cross).simplify(0.04)

# ---- where it lies in a cut: ring, along which axis it climbs, [at, how deep] ----
def biggest(g): return max(getattr(g, 'geoms', [g]), key=lambda q: q.area)


pits = []
king = biggest(unary_union([box(188.4, 231.2, 198.55, 300), box(195.0, 212, 198.55, 233)]).difference(street).buffer(-0.35, join_style=2).buffer(0.35, join_style=2))
pits.append(dict(id='king', ring=king, axis=1, y=[[205, -1.16], [258, -1.16], [300, 0]]))
pits.append(dict(id='id', ring=box(214.3, 213.6, 220.9, 237.4), axis=1, y=[[205, -1.16], [240, -1.16]]))
pits.append(dict(id='link', ring=biggest(box(213.6, 279, 219.2, 303).intersection(unary_union([LineString(P).buffer(0.66) for P in paths['link']])).difference(street)).convex_hull, axis=1, y=[[279, -1.16], [303, 0]]))
n = unary_union([LineString(P).buffer(0.62) for P in paths['north']]).intersection(box(-66, -70, -20, -10)).buffer(0.3).buffer(-0.3).difference(street)
walk = Polygon([(-28, -32), (-12, -32), (-12, -17), (-28, -17)])
n = biggest(n.difference(walk.buffer(1.4))); pits.append(dict(id='north', ring=n, axis=0, y=[[-66, 0], [-28, -1.16]]))
def floors(p):
    # (cut where the climb begins, so that each piece is one plane)
    g = p['ring'].simplify(0.05); out = []
    x0, z0, x1, z1 = g.bounds; Y = [a for a, _ in p['y']]; Y = [-999] + Y[1:-1] + [999]
    for a, b in zip(Y, Y[1:]):
        c = g.intersection(box(a, -999, b, 999) if p['axis'] == 0 else box(-999, a, 999, b))
        out += [[[round(x, 2), round(y, 2)] for x, y in q.exterior.coords[:-1]] for q in getattr(c, 'geoms', [c]) if q.geom_type == 'Polygon' and q.area > 0.05]
    return out


for p in pits: p['floor'] = floors(p)
for p in pits: print(p['id'], [round(v, 1) for v in p['ring'].bounds], round(p['ring'].area, 1)); p['ring'] = [[round(x, 2), round(y, 2)] for x, y in list(p['ring'].simplify(0.05).exterior.coords)[:-1]]

# ---- streets it crosses on the level: x, z, the way of the track, half the street's width, the street's way ----
gates = []
for name, P in [('north', paths['north'][0]), ('north', paths['north'][1]), ('main', paths['main1'][0]), ('link', paths['link'][0]), ('link', paths['link'][1])]:
    L = LineString(P)
    for r in roads:
        if r.get('expressway') or not r['name'] or r['name'].startswith(('Alaskan', 'Elliott', '2nd Avenue Ext', 'South Jackson', '3rd', 'Seattle B')): continue
        g = L.intersection(LineString(r['points']))
        if g.is_empty: continue
        q = g.geoms[0] if hasattr(g, 'geoms') else g; d = L.project(q); a, b = L.interpolate(d - 1), L.interpolate(d + 1)
        s = LineString(r['points']); e = s.project(q); u, v = s.interpolate(max(0, e - .5)), s.interpolate(min(s.length, e + .5))
        gates.append([name, round(q.x, 2), round(q.y, 2), round(math.atan2(b.x - a.x, b.y - a.y), 3), round(r['width'] / 2, 2), round(math.atan2(v.x - u.x, v.y - u.y), 3)]); print('gate', r['name'], gates[-1])

# ---- the streetcars' rails, drawn in the street ----
tram = [LineString(l['points']).intersection(box(-293, -444.6, 293, 444.6)) for l in T['lines'] if l['kind'] == 'tram' and l['tunnel'] != 'building_passage' and not l['id'].startswith('w2649757')]
tram = [g for c in tram for g in getattr(c, 'geoms', [c]) if g.geom_type == 'LineString']
tram = linemerge(MultiLineString(tram)); tram = [slim(g.coords) for g in getattr(tram, 'geoms', [tram]) if g.length > 1]

# ---- what stood on the tracks in the map as drawn ----
lay = json.load(open(R / 'assets/levels/seattle_layout.json', encoding='utf8')); on = unary_union([bed.buffer(0.3)] + [LineString(P).buffer(0.6) for P in paths['north']] + [Polygon(p['ring']).buffer(0.5) for p in pits if p['id'] != 'id'] + [Polygon(p['ring']) for p in pits if p['id'] == 'id'] + [LineString([p[:2] for p in chain(i)]).buffer(0.7) for i in ('w776663914', 'w776663913')]); drop = []
for b in lay['buildings']:
    g = Polygon(b['footprint']).buffer(0)
    if (b['id'].startswith('fill_') or b['id'] == 'b1928') and g.intersection(on).area > 0.4: drop.append(b['id'])
for p in lay['parks']:
    if p['id'].startswith('fill_') and Polygon(p['polygon']).buffer(0).intersection(on).area > 2.5: drop.append(p['id'])
print('drop', drop)


def rings(g): return [[[[round(x, 2), round(y, 2)] for x, y in r.coords[:-1]] for r in [q.exterior, *q.interiors]] for q in getattr(g, 'geoms', [g]) if q.area > 0.3]


plat = {p['id']: p['points'] for p in T['platforms']}
out = dict(meta=dict(source='OpenStreetMap contributors, ODbL 1.0', by='tools/build_seattle_rails.py', units='0.2 u a metre'), drop=drop, tram=tram, tracks=[slim(g.coords) for g in heavy + north], bed=rings(bed), paths={k: [slim(P) for P in v] for k, v in paths.items()},
           east=[slim([p for p in chain(i) if p[0] < 330]) for i in ('w776663914', 'w776663913')], pits=pits, gates=gates, platforms={k: plat[k] for k in ('w55752444', 'w55752446', 'w55752449', 'w712159405', 'w332972707', 'w322777960', 'w322781172', 'w336135897', 'w425646006')})
f = R / 'assets/levels/seattle_rails.json'; f.write_text(json.dumps(out, separators=(',', ':')), encoding='utf8'); print(f.stat().st_size // 1024, 'KB', {k: [len(P) for P in v] for k, v in out['paths'].items()})
