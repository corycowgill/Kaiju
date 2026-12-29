"""The Art Institute's block as surveyed (its gardens, walks, tracks and trees): assets/levels/chicago_artinstitute.json, and its
two bronze lions on their granite plinths: assets/buildings/chicago/art_institute_lion_{south,north}.glb.

  python tools/build_art_institute.py osm.json [--lions south.glb north.glb] [--plot out.png]

osm.json: an Overpass "out geom" answer for 41.8780,-87.6248,41.8832,-87.6190. Grant Park's ground (tools/build_grant_park.py)
stops at the box cut here. The lions are Meshy models. Units: the layout's (0.2 u a metre, +X east, -Z north).
Data: OpenStreetMap contributors, ODbL 1.0. Needs shapely.
"""
import io, json, math, os, struct, sys
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely import make_valid
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, LA, LO = 0.2, 41.876, -87.62075
KX, KZ = 111320 * math.cos(math.radians(LA)) * S, 110574 * S
P = lambda q: ((q['lon'] - LO) * KX, -(q['lat'] - LA) * KZ)
osm = json.load(open(sys.argv[1], encoding='utf8'))['elements']
L = json.load(open(f'{ROOT}/assets/levels/chicago_layout.json', encoding='utf8'))
tag = lambda e: e.get('tags', {})
def polys(g):
    if g.is_empty: return []
    return [g] if g.geom_type == 'Polygon' else [p for q in getattr(g, 'geoms', []) for p in polys(q)]
clean = lambda g: unary_union(polys(make_valid(g)))
U = lambda l: clean(unary_union([g for g in l if g is not None and not g.is_empty])) if l else Polygon()
line = lambda e: [P(q) for q in e.get('geometry') or [] if q]
def area(e):
    if e['type'] == 'way':
        g = line(e); return clean(Polygon(g)) if len(g) > 3 and g[0] == g[-1] else None
    if e['type'] != 'relation': return None
    r = {}
    for role in ('outer', 'inner'):
        ls = [LineString([P(q) for q in m['geometry'] if q]) for m in e.get('members', []) if m.get('role') == role and len(m.get('geometry') or []) > 1]
        r[role] = unary_union(list(polygonize(unary_union(ls)))) if ls else Polygon()
    return clean(r['outer'].difference(r['inner'])) if not r['outer'].is_empty else None
ground = lambda t: t.get('tunnel') not in ('yes', 'building_passage', 'covered') and t.get('indoor') != 'yes' and not str(t.get('layer', '0')).startswith('-') and not str(t.get('level', '0')).startswith('-')

art = next(l for l in L['landmarks'] if l['id'] == 'art_institute')
lot = box(art['x'] - art['w'] / 2, art['z'] - art['d'] / 2, art['x'] + art['w'] / 2, art['z'] + art['d'] / 2)
museum = next(area(e) for e in osm if e['id'] == 1870546)
school = Polygon([(-19.2, -74.9), (-7.0, -75.0), (-6.5, -57.6), (-9.5, -57.5), (-11.0, -59.7), (-19.0, -59.7)])
built = museum.union(school)
# the cut the railway runs in, between the two halves of the museum
rails = [LineString(line(e)) for e in osm if tag(e).get('railway') == 'rail' and len(line(e)) > 1]
cut = box(-39.55, lot.bounds[1], -28.6, lot.bounds[3])
rails = [r for r in (g.intersection(cut) for g in rails) if r.length > 1]
rails = [q for r in rails for q in (r.geoms if hasattr(r, 'geoms') else [r]) if q.length > 1]
lane = box(-32.6, lot.bounds[1], -28.6, lot.bounds[3])   # (the bus road beside the tracks)
ballast = clean(cut.difference(lane))
court = box(-22.2, -82.4, -14.5, -76.6)
site = clean(lot.difference(built).difference(cut).difference(court)).union(court)
paths, plazas, beds, pools = [], [], [], []
for e in osm:
    t = tag(e); h = t.get('highway'); g = line(e) if e['type'] == 'way' else []
    a = area(e) if e['type'] != 'node' else None
    if h in ('footway', 'path', 'pedestrian', 'steps') and ground(t) and t.get('bridge') != 'yes':
        if a is not None and (t.get('area') == 'yes' or h == 'pedestrian' or e['type'] == 'relation'): plazas.append(a)
        elif len(g) > 1: paths.append(LineString(g).buffer(0.34 if h != 'pedestrian' else 0.7, cap_style=2, quad_segs=2))
    elif a is None: continue
    elif t.get('natural') == 'water' or t.get('amenity') == 'fountain': pools.append(a)
    elif t.get('leisure') == 'garden': beds.append(a)
less = lambda g, *q: clean(g.intersection(site).difference(U(list(q))))
pool = less(U(pools)); bed = less(U(beds), pool); path = less(U(paths), pool, bed)
# (between the front and Michigan Avenue all is paved, and the terrace of the south garden is)
plaza = less(U(plazas + [box(-55, -90.6, -53.5, -67.4), box(-52.6, -66.9, -44.9, -56.7), box(-10.4, -103.1, -5.4, -91), court]), pool, bed, path)
trees, near = [], []
for e in osm:
    if tag(e).get('natural') != 'tree': continue
    p = Point(*P(e))
    if lot.contains(p) and built.distance(p) > 0.45 and not pool.contains(p) and not cut.contains(p) and all(p.distance(q) > 0.9 for q in near):
        near.append(p); trees.append([round(p.x, 1), round(p.y, 1)])
def out(g, tol=0.04, least=0.1):
    return [[[[round(x, 2), round(z, 2)] for x, z in r.coords[:-1]] for r in [q.exterior, *q.interiors] if len(r.coords) > 3] for p in polys(g) if p.area >= least for q in polys(p.simplify(tol))]
J = {'meta': {'units': 'chicago_layout units (0.2 u/m), +X east, -Z north; polygons [outer ring, hole...]', 'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_art_institute.py'},
     'ground': {'path': out(path.union(lane)), 'plaza': out(plaza), 'bed': out(bed), 'pool': out(pool), 'ballast': out(ballast)},
     'rails': [[[round(v, 2) for v in p] for p in r.simplify(0.02).coords] for r in rails], 'trees': trees}
o = ROOT + '/assets/levels/chicago_artinstitute.json'
open(o, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':')))
print(os.path.getsize(o) // 1024, 'KB', {k: len(v) for k, v in J['ground'].items()}, 'rails', len(rails), 'trees', len(trees))

if '--plot' in sys.argv:
    from PIL import Image, ImageDraw
    k = 18; im = Image.new('RGB', (52 * k, 52 * k), (70, 105, 50)); d = ImageDraw.Draw(im); T = lambda p: ((p[0] + 56) * k, (p[1] + 105) * k)
    for n, c in {'path': (200, 195, 180), 'plaza': (225, 215, 195), 'bed': (190, 110, 60), 'pool': (70, 140, 220), 'ballast': (120, 110, 100)}.items():
        for p in J['ground'][n]:
            m = Image.new('L', im.size); q = ImageDraw.Draw(m); q.polygon([T(v) for v in p[0]], fill=255)
            for h in p[1:]: q.polygon([T(v) for v in h], fill=0)
            im.paste(c, (0, 0), m)
    for r in J['rails']: d.line([T(p) for p in r], fill=(20, 20, 20), width=2)
    for p in polys(built): d.line([T(v) for v in p.exterior.coords], fill=(255, 0, 0), width=2)
    for x, z in trees: a, b = T((x, z)); d.ellipse((a - 5, b - 5, a + 5, b + 5), outline=(20, 220, 40))
    im.save(sys.argv[sys.argv.index('--plot') + 1])

# ---- the lions: the head toward +Z, metres, the plinth's foot at y 0 ----
if '--lions' in sys.argv:
    import numpy as np
    from PIL import Image
    N, PIC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}, 1024
    T = {5123: '<u2', 5125: '<u4', 5126: '<f4'}
    for name, src in zip(('south', 'north'), sys.argv[sys.argv.index('--lions') + 1:][:2]):
        b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j, raw = json.loads(b[20:20 + n]), b[28 + n:]
        def read(i):
            a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
            return np.frombuffer(raw, T[a['componentType']], a['count'] * N[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, N[a['type']])
        pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']
        V, W, uv, idx = read(at['POSITION']).astype(float), read(at['NORMAL']).astype(float), read(at['TEXCOORD_0']).astype(float), read(pr['indices']).ravel().astype(int)
        # it stands across the corner of its box: along the slab, then, the head ahead
        low = V[V[:, 1] < V[:, 1].min() + 0.05][:, [0, 2]]; c = low.mean(0); e, m = np.linalg.eigh(np.cov((low - c).T)); ax = m[:, 1]
        head = V[V[:, 1] > V[:, 1].max() - 0.08][:, [0, 2]].mean(0) - c; ax = ax * np.sign(head @ ax)
        R = np.array([[ax[1], 0, -ax[0]], [0, 1, 0], [ax[0], 0, ax[1]]])
        V = (V - [c[0], V[:, 1].min(), c[1]]) @ R.T; W = W @ R.T
        k = 2.87 / V[:, 1].max(); V *= k                     # (287 cm from the slab to the top of the mane)
        slab = V[V[:, 1] < 0.12]; hx, z0, z1 = abs(slab[:, 0]).max() + 0.12, slab[:, 2].min() - 0.12, slab[:, 2].max() + 0.12
        v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0)
        im = Image.open(io.BytesIO(raw[o:o + v['byteLength']])).convert('RGB').resize((PIC, PIC - 64), Image.LANCZOS)
        # (the picture gives a dark bronze with the light it was drawn in; the lions stand green in the street)
        px = np.asarray(im).astype(float); px = np.clip((px / 255) ** 0.72 * 255 * [0.94, 1.03, 0.99], 0, 255)
        pic = np.zeros((PIC, PIC, 3)); pic[:PIC - 64] = px
        g = np.random.default_rng(4); grain = g.normal(0, 1, (64, PIC)); grain = (grain + np.roll(grain, 1, 1) + np.roll(grain, 1, 0)) / 1.7
        pic[PIC - 64:] = np.clip(np.array([136, 133, 127]) + grain[..., None] * 9, 0, 255)
        uv[:, 1] *= (PIC - 64) / PIC
        # the plinth: a stepped foot, the die, a cap
        PV, PN, PU, PI = [], [], [], []
        def block(w, d0, d1, y0, y1):
            q = np.array([[s, t, u] for s in (-w, w) for t in (y0, y1) for u in (d0, d1)])
            for a_, s in ((0, -1), (0, 1), (1, 1), (2, -1), (2, 1)):
                f = q[np.isclose(q[:, a_], q[:, a_].max() if s > 0 else q[:, a_].min())]; nn = np.zeros(3); nn[a_] = s
                u_ = [i for i in range(3) if i != a_]; f = f[[0, 1, 3, 2]]
                if np.cross(f[1] - f[0], f[2] - f[1]) @ nn < 0: f = f[::-1]
                i0 = len(PV); PV.extend(f); PN.extend([nn] * 4)
                e0, e1 = f[:, u_[0]] - f[:, u_[0]].min(), f[:, u_[1]] - f[:, u_[1]].min()
                if u_[0] == 1: e0, e1 = e1, e0
                PU.extend(np.stack([0.02 + e0 / 5.5, (PIC - 60 + 54 * np.clip(e1 / 5, 0, 1)) / PIC], 1)); PI.extend([i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3])
        block(hx + 0.3, z0 - 0.3, z1 + 0.3, 0, 0.3); block(hx + 0.12, z0 - 0.12, z1 + 0.12, 0.3, 0.45); block(hx, z0, z1, 0.45, 1.75); block(hx + 0.07, z0 - 0.07, z1 + 0.07, 1.75, 1.9)
        V[:, 1] += 1.9; mid = (z0 + z1) / 2; n0 = len(V)
        V = np.vstack([V, PV]); V[:, 2] -= mid; W = np.vstack([W, PN]); W /= np.linalg.norm(W, axis=1, keepdims=True); uv = np.vstack([uv, PU]); idx = np.concatenate([idx, np.array(PI) + n0])
        buf = io.BytesIO(); Image.fromarray(pic.astype('u1')).save(buf, 'JPEG', quality=86)
        parts = [V.astype('<f4').tobytes(), W.astype('<f4').tobytes(), uv.astype('<f4').tobytes(), idx.astype('<u2').tobytes(), buf.getvalue()]
        views, blob = [], b''
        for i, q in enumerate(parts): views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(q), **({'target': 34963 if i == 3 else 34962} if i < 4 else {})}); blob += q + b'\0' * (-len(q) % 4)
        G = {'asset': {'version': '2.0', 'generator': 'tools/build_art_institute.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'lion_' + name}],
             'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
             'materials': [{'name': 'lion bronze', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.1, 'roughnessFactor': 0.72}}],
             'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'images': [{'bufferView': 4, 'mimeType': 'image/jpeg'}], 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
             'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(V), 'type': 'VEC3', 'min': [float(x) for x in V.astype('f4').min(0)], 'max': [float(x) for x in V.astype('f4').max(0)]},
                           {'bufferView': 1, 'componentType': 5126, 'count': len(V), 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': len(V), 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5123, 'count': len(idx), 'type': 'SCALAR'}]}
        js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        o = f'{ROOT}/assets/buildings/chicago/art_institute_lion_{name}.glb'
        open(o, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
        print(name, os.path.getsize(o) // 1024, 'KB', len(idx) // 3, 'triangles', 'box', V.min(0).round(2), V.max(0).round(2))
