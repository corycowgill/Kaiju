"""Seattle's parks, squares and shore as surveyed: assets/levels/seattle_parks.json.

  python tools/build_seattle_parks.py <folder of extracts> [--plot out.png [zone]]

The folder holds one JSON an area, cut from OpenStreetMap: lists of elements ({id, tags.., polygon | outer + holes | line | at}) already
in the layout's units (0.2 u a metre, +X east, -Z north; x = (lon + 122.3425) * 15037.64, z = -(lat - 47.6085) * 22236.54).
Zones (parks_zones.py) say what a place is made of: an order of coats, each painted over the ones before, so that no two surfaces of the
ground overlap and nothing fights over a pixel. The streets are cut out as wide as the game lays them, with their pavements.
Needs shapely. Data: OpenStreetMap contributors, ODbL 1.0; what the map lacks was drawn from the county's aerial photographs by hand.
"""
import json, math, os, sys, glob
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union
from shapely import make_valid, prepare

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
ARG = [a for a in sys.argv[1:] if not a.startswith('--')]
L = json.load(open(ROOT + '/assets/levels/seattle_layout.json', encoding='utf8'))
SIDE, EPS = 1.2, 0.06

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def clean(g): return unary_union(polys(make_valid(g)))
U = lambda *g: clean(unary_union([q for q in g if q is not None and not q.is_empty])) if g else Polygon()

# ---- the survey ----
E = {}
for f in sorted(glob.glob(ARG[0] + '/*.json')):
    D = json.load(open(f, encoding='utf8'))
    if not isinstance(D, dict): continue
    for k in ('grounds', 'paved', 'pools', 'barriers', 'piers', 'paths', 'things', 'trees', 'art', 'lines', 'bridges'):
        for e in D.get(k, []) if isinstance(D.get(k), list) else []:
            if isinstance(e, dict) and 'id' in e and e['id'] not in E: E[e['id']] = {**e, '_k': k}
print(len(E), 'elements')

def area(e):
    if isinstance(e, str): e = E[e]
    if 'polygon' in e: return clean(Polygon(e['polygon'])) if len(e['polygon']) > 2 else None
    if e.get('outer'):
        O = e['outer'] if isinstance(e['outer'][0][0], list) else [e['outer']]; H = e.get('holes') or []
        H = H if not H or isinstance(H[0][0], list) else [H]
        return clean(unary_union([clean(Polygon(o)) for o in O if len(o) > 2]).difference(unary_union([clean(Polygon(h)) for h in H if len(h) > 2])))
    if 'line' in e and len(e['line']) > 3 and e['line'][0] == e['line'][-1]: return clean(Polygon(e['line']))
    return None

# ---- the streets as the game lays them (streets.js, seattle.js STREET_MIN) ----
def width(r): return max(r['width'], 6 if r['class'] == 'major' else 4)
ROADS = [r for r in L['roads'] if not r.get('expressway') and len(r['points']) > 1]
_wide = [(r['id'], r.get('name'), LineString(r['points']).buffer(width(r) / 2 + SIDE - EPS, cap_style=1, join_style=2, quad_segs=3)) for r in ROADS]
def streets(near, skip=()):
    b = box(*near.bounds); return unary_union([g for i, n, g in _wide if i not in skip and n not in skip and g.intersects(b)])

def num(t, k, d):
    try: return float(str(t.get(k, '')).split()[0].replace("'", '')) * 0.2
    except (ValueError, IndexError): return d
def level(t): return t.get('tunnel') in ('yes', 'building_passage', 'covered') or t.get('indoor') == 'yes' or str(t.get('layer', '0')).startswith('-') or str(t.get('level', '0')).startswith('-')
def above(t): return t.get('bridge') == 'yes' or str(t.get('layer', '0')) not in ('0', '') and not str(t.get('layer')).startswith('-')
SURF = {'concrete': 'conc', 'concrete:plates': 'conc', 'asphalt': 'asph', 'paving_stones': 'stone', 'paved': 'conc', 'sett': 'setts', 'cobblestone': 'setts', 'bricks': 'brick', 'fine_gravel': 'gravel', 'gravel': 'gravel', 'compacted': 'gravel', 'unpaved': 'gravel', 'ground': 'gravel', 'dirt': 'gravel', 'woodchips': 'bed', 'wood': 'deck', 'boardwalk': 'deck', 'rock': 'rock'}

def polys_lines(g):
    from shapely.ops import linemerge
    ls = [l for l in (getattr(g, 'geoms', [g])) if l.geom_type == 'LineString' and l.length > 0]
    if not ls: return []
    m = linemerge(ls); return list(getattr(m, 'geoms', [m]))

class Zone:
    def __init__(self, name, poly, base, cut=(), lots=(), y=0, water=()):
        """name; its outline (shapely); what lies where nothing is painted; cut: streets not cut out of it (ids or names); lots: plain lots of the map that stand where nothing does; y: how high its deck lies; water: the map's waters that are not there"""
        self.name, self.poly, self.coats, self.trees, self.walls, self.things, self.lots, self.y, self.water, self.ramps = name, clean(poly), [], [], [], {}, list(lots), y, list(water), []
        self.block = streets(self.poly, cut); self.poly = clean(self.poly.difference(self.block)); self.paint(base, self.poly)
    def paint(self, kind, g):
        g = clean(g).intersection(self.poly) if g is not None else None
        if g is None or g.is_empty: return self
        g = clean(g); self.coats = [(k, clean(q.difference(g))) for k, q in self.coats]; self.coats.append((kind, g)); return self
    def ids(self, kind, *ids):
        for i in ids: self.paint(kind, area(i))
        return self
    def walks(self, kind=None, wide=0.55, skip=(), only=None, within=None):
        by = {}
        for e in E.values():
            if e['_k'] != 'paths' or e['id'] in skip or (only and e['id'] not in only) or level(e) or (above(e) and not only): continue
            if e.get('footway') in ('crossing', 'sidewalk') and not only: continue
            if len(e['line']) < 2: continue
            g = LineString(e['line'])
            if not g.intersects(self.poly): continue
            w = num(e, 'width', {'steps': 0.6, 'cycleway': 0.6, 'pedestrian': 1.2}.get(e.get('highway'), wide))
            k = kind or SURF.get(e.get('surface'), 'conc')
            by.setdefault(k, []).append(g.buffer(w / 2, cap_style=2, join_style=1, quad_segs=3))
        for k, gs in by.items():
            g = unary_union(gs).buffer(0.1, join_style=1, quad_segs=2).buffer(-0.1, join_style=1, quad_segs=2)
            self.paint(k, g if within is None else g.intersection(within))
        return self
    def auto(self, only=None, skip=(), wood='wood', grass='lawn'):
        """What the map has as planting and paving, by its tags."""
        for want, tests in (('g', None), ('p', None)):
            for e in E.values():
                if e['id'] in skip or level(e) or above(e) or e['_k'] not in ('grounds', 'paved'): continue
                a = area(e)
                if a is None or a.area < 0.1 or not a.representative_point().intersects(self.poly): continue
                if want == 'g':
                    n = e.get('natural'); u = e.get('landuse')
                    k = wood if n in ('wood', 'scrub', 'tree_row') else 'meadow' if n in ('heath', 'grassland') else 'beach' if n in ('beach', 'shingle') else 'bed' if u == 'flowerbed' or e.get('leisure') == 'garden' else grass if u in ('grass', 'recreation_ground', 'village_green') else None
                else: k = SURF.get(e.get('surface'), 'conc') if e['_k'] == 'paved' and e.get('area:highway') not in ('traffic_island',) and 'natural' not in e else None
                if k: self.paint(k, a)
        return self
    def add_trees(self, kind='street', needle='evergreen', within=None, skip=None, pick=None):
        for e in E.values():
            if e['_k'] != 'trees': continue
            p = Point(e['at'])
            if not p.intersects(self.poly) or (within is not None and not p.intersects(within)) or (skip is not None and p.intersects(skip)): continue
            k = needle if e.get('leaf_type') == 'needleleaved' else kind
            if pick: k = pick(e) or k
            self.trees.append([*e['at'], k])
        return self
    def grove(self, g, kinds, step, seed=1, clear=()):
        """Trees where the map has a wood and does not count them: a loose grid, kinds taken in turn by chance."""
        g = clean(g).intersection(self.poly)
        if g.is_empty: return self
        x0, z0, x1, z1 = g.bounds; prepare(g); h = lambda a, b: (math.sin(a * 127.1 + b * 311.7 + seed) * 43758.5453) % 1
        i = 0; z = z0 + step / 2
        while z < z1:
            x = x0 + step / 2 + (step / 2 if i % 2 else 0)
            while x < x1:
                px, pz = x + (h(x, z) - .5) * step * .7, z + (h(z, x) - .5) * step * .7
                if g.contains(Point(px, pz)) and all(math.hypot(px - t[0], pz - t[1]) > step * .62 for t in self.trees): self.trees.append([round(px, 2), round(pz, 2), kinds[int(h(px, pz) * len(kinds))]])
                x += step
            z += step * .87; i += 1
        return self
    def row(self, a, b, n, kind):
        for i in range(n): t = i / (n - 1) if n > 1 else 0; self.trees.append([round(a[0] + (b[0] - a[0]) * t, 2), round(a[1] + (b[1] - a[1]) * t, 2), kind])
        return self

    # ---- what stands on it ----
    def ramp(self, *q):
        """A slope of four corners, the first two at the top, the last two on the city's ground."""
        g = clean(Polygon([(q[i], q[i + 1]) for i in range(0, 8, 2)])); self.coats = [(k, clean(c.difference(g))) for k, c in self.coats]; self.ramps.append([round(v, 2) for v in q]); return self
    def edge_rail(self, by, kind='rail', gap=None, inset=0.12, least=0.8):
        """A rail along the edge that lies by something (the water), but where gap covers it."""
        g = self.poly.buffer(-inset, join_style=2).boundary.intersection(by.buffer(abs(inset) + 0.5))
        if gap is not None: g = g.difference(gap)
        for l in polys_lines(g):
            l = l.simplify(0.06)
            if l.length > least: self.walls.append([kind, [[round(x, 2), round(y, 2)] for x, y in l.coords]])
        return self
    def put(self, kind, x, z, ry=0, *more):
        if not Point(x, z).intersects(self.poly): self.missed = getattr(self, 'missed', 0) + 1; return self
        self.things.setdefault(kind, []).append([round(x, 2), round(z, 2), round(ry, 2), *more]); return self
    def line(self, kind, *q):
        self.walls.append([kind, [[round(q[i], 2), round(q[i + 1], 2)] for i in range(0, len(q), 2)]]); return self
    def barriers(self, skip=(), only=None, kinds={'retaining_wall': 'ret', 'wall': 'wall', 'fence': 'fence', 'hedge': 'hedge', 'bollard': 'bollards', 'handrail': 'rail'}):
        for e in E.values():
            if e['_k'] != 'barriers' or e['id'] in skip or (only and e['id'] not in only): continue
            q = e.get('line') or (e['polygon'] + e['polygon'][:1] if 'polygon' in e else None); k = kinds.get(e.get('barrier'))
            if not k or not q or len(q) < 2 or level(e) or above(e): continue
            g = LineString(q).simplify(0.05).intersection(self.poly)
            for l in getattr(g, 'geoms', [g]):
                if l.geom_type == 'LineString' and l.length > 0.3: self.walls.append([k, [[round(x, 2), round(y, 2)] for x, y in l.coords]])
        return self
    def furnish(self, skip=()):
        """Benches, bins, racks, bollards and poles where the map has them; a bench faces the walk beside it."""
        ways = [LineString(e['line']) for e in E.values() if e['_k'] == 'paths' and len(e['line']) > 1 and LineString(e['line']).distance(self.poly) < 1]
        def facing(x, z):
            p = Point(x, z); w = min(ways, key=lambda l: l.distance(p), default=None)
            if w is None or w.distance(p) > 4: return 0
            q = w.interpolate(w.project(p)); d = math.hypot(q.x - x, q.y - z)
            if d > 0.15: return math.atan2(q.x - x, q.y - z)
            r = w.interpolate(w.project(p) + 0.3); return math.atan2(r.y - z, -(r.x - x))
        for e in E.values():
            if e['id'] in skip: continue
            if e['_k'] == 'grounds' and e.get('amenity') == 'bench':
                a = area(e)
                if a is None or not a.intersects(self.poly): continue
                r = a.minimum_rotated_rectangle.exterior.coords; d = [math.dist(r[0], r[1]), math.dist(r[1], r[2])]; k = 0 if d[0] > d[1] else 1; c = a.centroid
                self.put('slab', c.x, c.y, math.atan2(-(r[k + 1][1] - r[k][1]), r[k + 1][0] - r[k][0]), round(max(d), 2)); continue
            if e['_k'] != 'things' or 'at' not in e or not Point(e['at']).intersects(self.poly): continue
            x, z = e['at']; m = e.get('amenity'); b = e.get('barrier'); mm = e.get('man_made')
            if m == 'bench': self.put('bench', x, z, facing(x, z))
            elif m == 'waste_basket': self.put('bin', x, z)
            elif m == 'bicycle_parking': self.put('racks', x, z, facing(x, z), max(1, min(6, int(num(e, 'capacity', 0.8) * 5 / 2))))
            elif b == 'bollard': self.put('bollard', x, z)
            elif mm == 'flagpole': self.put('flag', x, z)
        return self
    def lamps(self, kind, step, *lines, off=0.0):
        """Lamps every step along lines, off to alternate sides."""
        for q in lines:
            g = LineString([(q[i], q[i + 1]) for i in range(0, len(q), 2)]) if not hasattr(q, 'length') else q; n = max(1, round(g.length / step)); s = 1; at = lambda t: g.interpolate(t, normalized=True)
            for i in range(n + 1):
                a, b = at(i / n), at(min(1, i / n + 0.01)) if i < n else at(0.99); l = math.dist((a.x, a.y), (b.x, b.y)) or 1; dx, dz = (b.x - a.x) / l * (1 if i < n else -1), (b.y - a.y) / l * (1 if i < n else -1); s = -s
                x, z = a.x - dz * off * s, a.y + dx * off * s
                if Point(x, z).intersects(self.poly): self.put('lamp:' + kind, x, z, math.atan2(dz * s, -dx * s) if off else math.atan2(dx, dz))
        return self

def tiles(g, size=48):
    for p in polys(g):
        x0, z0, x1, z1 = p.bounds
        if len(p.exterior.coords) + sum(len(h.coords) for h in p.interiors) < 120: yield p; continue
        i = math.floor(x0 / size)
        while i * size < x1:
            j = math.floor(z0 / size)
            while j * size < z1: yield from polys(p.intersection(box(i * size, j * size, (i + 1) * size, (j + 1) * size))); j += 1
            i += 1
R2 = lambda r: [[round(x, 2), round(z, 2)] for x, z in r.coords[:-1]]
def out(g):
    o = []
    for p in tiles(clean(g)):
        q = p.simplify(0.03)
        for s in polys(make_valid(q)):
            if s.area < 0.02 or len(s.exterior.coords) < 4: continue
            o.append([R2(s.exterior), *[R2(h) for h in s.interiors if Polygon(h).area > 0.01]])
    return o

from seattle_parks_zones import zones  # noqa: E402  (what each place is made of)
Z = zones(sys.modules[__name__])

if __name__ == '__main__':
    whole = U(*[z.poly for z in Z]); seen = set(); J = {'meta': {'source': 'OpenStreetMap contributors, ODbL 1.0 (surfaces, paths, beds, trees, furniture); outlines the map lacks drawn by hand', 'units': '0.2 u a metre, +X east, -Z north'}, 'zones': []}
    n = {}
    for z in Z:
        g = {}
        for k, q in z.coats:
            if not q.is_empty: g.setdefault(k, []).extend(out(q))
        for k, q in g.items(): n[k] = n.get(k, 0) + len(q)
        trees = {}
        for t in z.trees:
            q = (round(t[0] * 2), round(t[1] * 2))
            if q in seen: continue
            seen.add(q); trees.setdefault(t[2], []).extend([round(t[0], 2), round(t[1], 2)])
        J['zones'].append({'name': z.name, 'rings': [R2(p.simplify(0.1).exterior) for p in polys(z.poly) if p.area > 1], 'ground': g, 'trees': trees, 'walls': z.walls, 'things': z.things, **({'y': z.y, 'ramps': z.ramps} if z.y else {})})
    drop = []
    for p in L['parks']:
        a = clean(Polygon(p['polygon'])) if len(p['polygon']) > 2 else Polygon()
        if not a.area or not a.intersects(whole): continue
        a = a.difference(streets(a))
        if a.intersection(whole).area > 0.5 * max(0.01, a.area): drop.append(p['id'])
    lots = [i for z in Z for i in z.lots]
    J['drop'] = drop; J['lots'] = lots; J['dry'] = [i for z in Z for i in z.water]
    s = json.dumps(J, separators=(',', ':')); open(ROOT + '/assets/levels/seattle_parks.json', 'w', encoding='utf8', newline='\n').write(s)
    print('things outside their zone, left out:', {z.name: z.missed for z in Z if getattr(z, 'missed', 0)})
    print(len(s) // 1024, 'KB;', n, len(seen), 'trees;', len(drop), 'parks of the layout replaced;', len(lots), 'lots cleared:', *lots)
    if '--plot' in sys.argv:
        from PIL import Image, ImageDraw
        COL = {'lawn': '#6fae4a', 'meadow': '#b9b35c', 'bed': '#5b7a35', 'wood': '#3f6b34', 'conc': '#c9c6bd', 'pale': '#e4e0d4', 'asph': '#8a8a88', 'stone': '#c9b8a0', 'brick': '#b0684a', 'setts': '#9a9690', 'gravel': '#a89a80', 'beach': '#c0b090', 'rock': '#707478', 'deck': '#a07850', 'dirt': '#8a6a4a', 'pool': '#4a90c0', 'track': '#5f8f7a'}
        n = ARG[2] if len(ARG) > 2 else None; zz = [z for z in Z if not n or z.name == n]; b = unary_union([z.poly for z in zz]).bounds; k = min(14, 1800 / max(b[2] - b[0], b[3] - b[1]))
        im = Image.new('RGB', (int((b[2] - b[0]) * k) + 2, int((b[3] - b[1]) * k) + 2), '#222'); d = ImageDraw.Draw(im); P = lambda r: [((x - b[0]) * k, (y - b[1]) * k) for x, y in r]
        for z in zz:
            for kd, g in z.coats:
                for p in polys(g):
                    d.polygon(P(p.exterior.coords), fill=COL.get(kd, '#ff00ff'))
        for z in zz:
            for kd, g in z.coats:
                for p in polys(g):
                    pass
            for t in z.trees: x, y = P([t[:2]])[0]; d.ellipse([x - 4, y - 4, x + 4, y + 4], outline='#0a3a10' if t[2] in ('evergreen', 'fir', 'cedar', 'pine') else '#1f7a2a')
        im.save(ARG[1]); print(ARG[1], im.size)
