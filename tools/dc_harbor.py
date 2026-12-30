"""Washington's piers, docks and the boats at them, into assets/levels/dc_parks.json (its "piers" and "boats"):

  python tools/dc_harbor.py layout.json survey_folder [--plot out.jpg]     (tools/build_dc_parks.py runs it too)

piers: [kind, ring] a length of deck at a time (each breaks by itself), kind 0 boards on piles, 1 a floating dock, 2 concrete on piles.
boats: [kind, x, z, ry, length], bow along +x turned by ry; kinds as in src/levels/dcWaterfront.js. A boat lies at every finger there is room for.
Data: DC Open Data (OCTO, DDOT), CC BY 4.0; OpenStreetMap contributors, ODbL 1.0; the slips of the newest docks measured on the
District's aerial photograph of 2025 (DC GIS).
"""
import json, math, sys, os, random
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import affinity, make_valid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def polys(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [p for q in getattr(g, 'geoms', []) for p in polys(q)]
clean = lambda g: unary_union(polys(make_valid(g)))
load = lambda f: json.load(open(f, encoding='utf8'))

# The docks' share of taken slips; the combs of fingers along the newest ones (from, to, first finger, every, how long, which sides)
SHARE = {'Capital Yacht Club': 0.95, 'The Wharf Marina TBD': 0.9, 'Market Pier': 0.6, 'Columbia Island Marina': 0.8}
COMBS = [((100.6, 240.7), (110.7, 250.9), 2.4, 2.75, 2.9, (-1, 1)), ((110.2, 231.2), (121.4, 242.5), 2.3, 2.6, 2.6, (1,)), ((124.5, 251.6), (105.6, 270.3), 2.6, 2.75, 2.5, (-1, 1))]
BERTHS = [  # (kind, x, z, toward (dx, dz), length): the vessels too large for a slip
    ('yacht76', 101.2, 236.9, (-10, 11.4), 14.6), ('cruise', 95.35, 257.2, (-0.48, -0.88), 12.6), ('cruise2', 111.8, 252.5, (0.72, -0.7), 9.2),
    ('taxi', 31.2, 180.5, (0.68, 0.73), 4.6), ('taxi', 56.6, 184.9, (0.985, -0.17), 4.4), ('tour', 36.2, 180.6, (0.7, -0.7), 3.6),
    ('fire', 141.6, 263.2, (0.37, 0.93), 4.3), ('police', 139.4, 258.2, (0.37, 0.93), 2.2), ('police', 131.8, 252.2, (0.72, -0.69), 2.0)]

def main(layout, survey, plot=None):
    L, U = load(layout), survey.rstrip('/') + '/'
    rnd = random.Random(1791)
    river = clean(unary_union([Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 3]).buffer(0) for w in L['water'] if w['kind'] != 'pond']))
    def placed(l):
        if l.get('ring'):
            c, s = math.cos(l['rot']), math.sin(l['rot']); return Polygon([(l['x'] + a * c + b * s, l['z'] - a * s + b * c) for a, b in l['ring']]).buffer(0)
        return affinity.translate(affinity.rotate(box(-l['w'] / 2, -l['d'] / 2, l['w'] / 2, l['d'] / 2), -l['rot'], origin=(0, 0), use_radians=True), l['x'], l['z'])
    built = unary_union([placed(b) for b in [*L['landmarks'], *L['buildings']] if b['x'] < 200 and b['z'] > 50])
    roads = unary_union([LineString(r['points']).buffer(r['width'] / 2 + 0.7) for r in L['roads']])
    room = clean(river.intersection(box(-476, -276, 476, 275.2)).difference(unary_union([built.buffer(0.1), roads])))
    decks = []
    for q in load(U + 'dc_piers.json')['piers']:
        r = sorted([Polygon(p).buffer(0) for p in q['rings'] if len(p) > 3], key=lambda p: -p.area); g = r[0]
        for h in r[1:]: g = g.difference(h) if g.contains(h.representative_point()) else g.union(h)
        m = q['marina']; decks.append([0 if m in ('District Pier', 'Transit Pier', 'Recreation Pier') else 1, m, g])
    P = {e['id']: e for e in load(U + 'plazas.json')['pier']}; taken = unary_union([g for *_, g in decks]).buffer(0.4)
    for i, w in (('w1190492631', 0.4), ('w1190492632', 0.55), ('w1190492633', 0.7), ('w1190492634', 0.42), ('w1190492635', 0.5), ('w1190492636', 0.4), ('w1190492637', 0.42), ('w1190494282', 0.42)): decks.append([1, 'new', LineString(P[i]['pts']).buffer(w / 2, cap_style=3, join_style=2)])
    for i in ('w1190501304', 'w1190501307'): decks.append([2, 'market', Polygon(P[i]['pts']).buffer(0)])
    fingers = []  # [root, tip, width]
    for a, b, t, every, long, sides in COMBS:
        l = math.dist(a, b); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); ribs = []
        while t < l - 0.3:
            for s in sides: p = (a[0] + u[0] * t, a[1] + u[1] * t); q = (p[0] - u[1] * s * long, p[1] + u[0] * s * long); ribs.append(LineString([p, q]).buffer(0.1, cap_style=2)); fingers.append([p, q, 0.2, 'new'])
            t += every
        decks.append([1, 'new', unary_union(ribs)])
    for k, m, g in decks:  # (the fingers of the surveyed docks: a short edge between two long ones that run back side by side)
        if m not in SHARE: continue
        for c in polys(g.simplify(0.06)):
            p = list(c.exterior.coords)[:-1]; p = p if c.exterior.is_ccw else p[::-1]; n = len(p)
            for i in range(n):
                a, b, d, e = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]; w, l0, l1 = math.dist(b, d), math.dist(a, b), math.dist(d, e)
                if not 0.08 < w < 0.75 or min(l0, l1) < 1.1: continue
                u = ((b[0] - a[0]) / l0, (b[1] - a[1]) / l0); v = ((d[0] - e[0]) / l1, (d[1] - e[1]) / l1); t = ((d[0] - b[0]) / w, (d[1] - b[1]) / w)
                if u[0] * v[0] + u[1] * v[1] < 0.95 or u[0] * t[1] - u[1] * t[0] < 0.7: continue
                l = min(l0, l1, 5.5); B = ((b[0] + d[0]) / 2, (b[1] + d[1]) / 2); fingers.append([(B[0] - u[0] * l, B[1] - u[1] * l), B, w, m])
    whole = clean(unary_union([g for *_, g in decks])); out, boats = [], []
    done = Polygon()
    for k, m, g in decks:
        g = clean(g.difference(done)); done = done.union(g.buffer(0.005)); g = clean(g.intersection(room if k == 1 else river.buffer(0.9).difference(unary_union([built, roads]))))
        for c in polys(g):
            if c.area < 0.12: continue
            r = list(c.minimum_rotated_rectangle.exterior.coords); e = sorted([(r[0], r[1], r[2]), (r[1], r[2], r[3])], key=lambda s: -math.dist(s[0], s[1])); (a, b, d) = e[0]; l, w = math.dist(a, b), math.dist(b, d); n = max(1, round(l / (3.3 if k != 1 else 4.4)))
            for i in range(n):
                u, v = i / n, (i + 1) / n; cell = Polygon([(a[0] + (b[0] - a[0]) * t + (d[0] - b[0]) * s, a[1] + (b[1] - a[1]) * t + (d[1] - b[1]) * s) for t, s in ((u, -0.1), (v, -0.1), (v, 1.1), (u, 1.1))])
                for p in polys(clean(c.intersection(cell))):
                    p = p.simplify(0.05)
                    if p.area > 0.08: out.append([k, *[[round(v * 100) for q in list(h.coords)[:-1] for v in q] for h in (p.exterior,)]])
    lie = [];  berth = lambda x, z, a, l, w: affinity.translate(affinity.rotate(box(-l / 2, -w / 2, l / 2, w / 2), a, origin=(0, 0), use_radians=True), x, z)
    def moor(k, x, z, a, l, w, clear=0.02):
        p = berth(x, z, a, l, w)
        if not room.contains(p) or p.intersection(whole).area > 0.006 + clear * 0.2 or any(p.intersects(q) for q in lie): return False
        lie.append(p); boats.append([k, round(x, 2), round(z, 2), round(-a, 2), round(l, 2)]); return True
    BEAM = {'yacht76': 2.5, 'cruise': 2.6, 'cruise2': 2.2, 'taxi': 1.3, 'tour': 1.1, 'fire': 1.1, 'police': 0.7}
    for k, x, z, (dx, dz), l in BERTHS:
        a = math.atan2(dz, dx)
        ok = any(moor(k, x + math.cos(a + math.pi / 2) * s, z + math.sin(a + math.pi / 2) * s, a, l, BEAM[k]) for s in (0, 0.2, -0.2, 0.4, -0.4, 0.7, -0.7, 1, -1, 1.4, -1.4, 1.8, -1.8, 2.3, -2.3))
        if not ok: print('no berth for', k, x, z)
    fingers.sort(key=lambda f: (f[3], round(f[0][0] - f[0][1], 1)))
    for A, B, w, m in fingers:
        l = math.dist(A, B); a = math.atan2(B[1] - A[1], B[0] - A[0])
        for s in (1, -1):
            if rnd.random() > SHARE.get(m, 0.72): continue
            L_ = min(4.4, l * rnd.uniform(0.86, 1.04))
            for k, t0 in [(k, t0) for k in (0.33, 0.3, 0.26, 0.22) for t0 in (0.12, 0.3, 0.5)]:
                bw = L_ * k; o = w / 2 + 0.05 + bw / 2; t = t0 + L_ / 2; r = rnd.random()
                kind = 'sail' if k < 0.27 else 'yacht' if L_ > 2.5 and r < 0.66 else 'express' if r < 0.88 else 'trawler' if L_ > 2.3 else 'console'
                if moor(kind, A[0] + math.cos(a) * t - math.sin(a) * s * o, A[1] + math.sin(a) * t + math.cos(a) * s * o, a if rnd.random() < 0.8 else a + math.pi, L_, bw): break
    # the pedal boats of the Tidal Basin, in rows of five along their two long docks
    g = next(g for _, m, g in decks if m == 'Tidal Basin Boat Rental'); a = 0.5236
    for x, z, a in ((-87.0, 72.9, 0.51), (-84.6, 71.4, 0.51), (-82.9, 72.2, 0.51), (-85.2, 75.6, 0.51), (-78.6, 75.9, 0.51), (-76.4, 77.2, 0.51), (-80.2, 77.4, 0.51), (-78.2, 78.7, 0.51)):
        for o in (0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2):
            if moor('pedals', x - math.sin(a) * o, z + math.cos(a) * o, a, 2.0, 0.52): break
        else: print('no room for pedal boats at', x, z)
    f = ROOT + '/assets/levels/dc_parks.json'; J = load(f); J['piers'], J['boats'] = out, boats
    open(f, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':'), ensure_ascii=False))
    n = {}
    for b in boats: n[b[0]] = n.get(b[0], 0) + 1
    print('piers', len(out), 'lengths; boats', len(boats), n)
    print('fingers', {m: sum(f[3] == m for f in fingers) for m in {f[3] for f in fingers}})
    if plot:
        from PIL import Image, ImageDraw
        views = [(18, 128, 160, 276), (-96, 60, -66, 88), (-378, 250, -340, 276)]; s = 13; ims = []
        for x0, z0, x1, z1 in views:
            q = s if x1 - x0 > 60 else 26; im = Image.new('RGB', (int((x1 - x0) * q), int((z1 - z0) * q)), (120, 118, 114)); d = ImageDraw.Draw(im); T = lambda p: ((p[0] - x0) * q, (p[1] - z0) * q)
            for p in polys(river): d.polygon([T(c) for c in p.exterior.coords], fill=(60, 90, 110))
            for p in polys(built.intersection(box(x0, z0, x1, z1))): d.polygon([T(c) for c in p.exterior.coords], fill=(120, 60, 60))
            for p in polys(roads.intersection(box(x0, z0, x1, z1))): d.polygon([T(c) for c in p.exterior.coords], outline=(40, 40, 44))
            for k, r in out: d.polygon([T((r[i] / 100, r[i + 1] / 100)) for i in range(0, len(r), 2)], fill=((150, 110, 70), (200, 200, 190), (170, 165, 160))[k], outline=(20, 20, 20))
            for (k, *_), p in zip(boats, lie): d.polygon([T(c) for c in p.exterior.coords], fill={'yacht': (255, 255, 255), 'sail': (255, 240, 120), 'pedals': (60, 90, 230)}.get(k, (255, 170, 120)))
            ims.append(im)
        W = max(i.width for i in ims); o = Image.new('RGB', (W, sum(i.height for i in ims))); y = 0
        for i in ims: o.paste(i, (0, y)); y += i.height
        o.save(plot, quality=88)

if __name__ == '__main__': main(sys.argv[1], sys.argv[2], sys.argv[4] if len(sys.argv) > 4 else None)
