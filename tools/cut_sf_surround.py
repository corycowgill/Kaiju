"""The bay past the bounds in assets/levels/sf_surround.json, cut along the lines the level clips it by (sf.js OUTSIDE).

sf.js cuts each water polygon to the four rectangles outside the play box one half-plane at a time, which joins the parts of
an inlet by slivers along the cut; the triangulation then laid water over land by Mission Creek (trees and blocks stood in it).
A polygon that lies in one rectangle already comes through that whole. Running it again changes nothing.

    PYTHONUTF8=1 python tools/cut_sf_surround.py
"""
import json
from shapely import affinity
from shapely.geometry import Polygon, box

DIR = 'assets/levels/'
S = json.load(open(DIR + 'sf_surround.json', encoding='utf8'))
B = json.load(open(DIR + 'sf_layout.json', encoding='utf8'))['bounds']
F = 1e4
RECTS = [box(-F, -F, B['minX'], F), box(B['maxX'], -F, F, F), box(B['minX'], -F, B['maxX'], B['minZ']), box(B['minX'], B['maxZ'], B['maxX'], F), box(B['minX'], B['minZ'], B['maxX'], B['maxZ'])]
out = []
for w in S['water']:
    p = Polygon(w['polygon'], w.get('holes') or []).buffer(0)
    for r in RECTS:
        q = p.intersection(r)
        for g in getattr(q, 'geoms', [q]):
            if g.geom_type != 'Polygon' or g.area < 4: continue
            R = lambda ring: [[round(x, 1), round(z, 1)] for x, z in list(ring.coords)[:-1]]
            out.append({'name': w.get('name'), 'polygon': R(g.exterior), 'holes': [R(h) for h in g.interiors]})
wet = [Polygon(w['polygon'], w['holes']).buffer(0) for w in out]
def dry(b):  # (blocks of the backdrop that stand in it more than by a corner go)
    q = affinity.translate(affinity.rotate(box(-b[2] / 2, -b[3] / 2, b[2] / 2, b[3] / 2), -(b[5] if len(b) > 5 else 0), origin=(0, 0), use_radians=True), b[0], b[1])
    return sum(q.intersection(p).area for p in wet if p.intersects(q)) < 0.08 * q.area
n = len(S['boxes']); S['boxes'] = [b for b in S['boxes'] if dry(b)]; S['meta']['counts']['boxes'] = len(S['boxes']); print(n - len(S['boxes']), 'blocks stood in the water')
S['water'] = out; S['meta']['counts']['water'] = len(out)
json.dump(S, open(DIR + 'sf_surround.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'pieces', [len(w['polygon']) for w in out])
