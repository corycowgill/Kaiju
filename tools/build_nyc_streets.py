# New York's streets as surveyed, laid into the game's own (which are wider than the real ones): which way each runs, where the
# subway stairs, bus stops, bicycle docks, hydrants, boxes, stands and clocks are, the squares that are closed to cars, the
# yards' tracks, and which walls of the one-off buildings face a street, for their shop fronts.
#   node tools/nyc_layout_dump.mjs layout.json
#   python -I tools/build_nyc_streets.py <survey folder> layout.json assets/levels/nyc_streets.json
# Survey: OpenStreetMap contributors, ODbL 1.0, in the layout's units (.2 u a metre).
import json, math, os, re, struct, sys
import numpy as np
from PIL import Image, ImageDraw

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
data, dump, out = sys.argv[1:4]
L = json.load(open(dump)); D = lambda f: json.load(open(os.path.join(data, f), encoding='utf8'))
RAW = {r['id']: r for r in json.load(open(os.path.join(REPO, 'assets/levels/nyc_layout.json')))['roads']}
B = L['bounds']; K = 8; X0, Z0 = B['minX'] - 10, B['minZ'] - 10; W, H = int((B['maxX'] + 10 - X0) * K), int((B['maxZ'] + 10 - Z0) * K)
px = lambda x, z: ((x - X0) * K, (z - Z0) * K)
r2 = lambda v: round(float(v), 2)

# ---- the one-off models: their footprint, and their walls at 1.5 m over the ground ----
src = open(os.path.join(REPO, 'src/levels/nyc_heroes.js'), encoding='utf8').read()
HEROES = {h['id']: h for h in json.loads(re.sub(r',\s*\]', ']', src[src.index('[', src.index('NYC_HEROES')):src.index('];') + 1]))}
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(bin_, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    for nd in j['nodes']:
        if 'mesh' not in nd: continue
        t = np.array(nd.get('translation', [0, 0, 0])); s = np.array(nd.get('scale', [1, 1, 1]))
        for p in j['meshes'][nd['mesh']]['primitives']: yield acc(p['attributes']['POSITION']).astype(float) * s + t, acc(p['indices']).reshape(-1, 3).astype(int)
def cut(P, I, y):
    for tri in I:
        a = P[tri]; h = a[:, 1] - y; q = []
        for i in range(3):
            j = (i + 1) % 3
            if h[i] * h[j] < 0: q.append(a[i] + (a[j] - a[i]) * (h[i] / (h[i] - h[j])))
        if len(q) == 2: yield q[0][0], q[0][2], q[1][0], q[1][2]
def joined(seg):
    g = {}
    for x0, z0, x1, z1 in seg:
        if math.hypot(x1 - x0, z1 - z0) < 0.05: continue
        a = math.atan2(z1 - z0, x1 - x0) % math.pi; a = 0 if a > math.pi - 0.004 else a; c, s = math.cos(a), math.sin(a); d = -x0 * s + z0 * c
        g.setdefault((round(a / 0.01), round(d / 0.15)), []).append((min(x0 * c + z0 * s, x1 * c + z1 * s), max(x0 * c + z0 * s, x1 * c + z1 * s), a, d))
    for l in g.values():
        l.sort(); cur = list(l[0])
        for p in l[1:]:
            if p[0] <= cur[1] + 0.1: cur[1] = max(cur[1], p[1])
            else: yield cur; cur = list(p)
        yield cur
occ = Image.new('L', (W, H), 0); od = ImageDraw.Draw(occ); walls = {}
stands = {l['id'] for l in L['landmarks']}
for h in HEROES.values():
    if h['id'] not in stands: continue
    seg = []
    for P, I in load(os.path.join(REPO, 'assets/buildings/nyc', h['file'])):
        Q = [px(h['x'] + p[0] * 0.2, h['z'] + p[2] * 0.2) for p in P]
        for tri in I: od.polygon([Q[i] for i in tri], fill=255)
        seg += cut(P, I, 1.5)
    walls[h['id']] = [(h['x'] + (u * math.cos(a) - d * math.sin(a)) * 0.2, h['z'] + (u * math.sin(a) + d * math.cos(a)) * 0.2, h['x'] + (v * math.cos(a) - d * math.sin(a)) * 0.2, h['z'] + (v * math.sin(a) + d * math.cos(a)) * 0.2) for u, v, a, d in joined(seg) if v - u > 7]
def quad(b, by=0):
    c, s = math.cos(b.get('rotY') or 0), math.sin(b.get('rotY') or 0); return [px(b['x'] + u * (b['w'] / 2 + by) * c + v * (b['d'] / 2 + by) * s, b['z'] - u * (b['w'] / 2 + by) * s + v * (b['d'] / 2 + by) * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
for b in L['buildings']: od.polygon(quad(b), fill=255)
for b in L['landmarks']:
    if b['id'] not in walls and b['kind'] == 'building' and b['h'] > 1: od.polygon(quad(b), fill=255)
if '--occ' in sys.argv: occ.save(sys.argv[sys.argv.index('--occ') + 1])
OCC = np.asarray(occ) > 0
def full(x, z):
    i, j = int((x - X0) * K), int((z - Z0) * K); return not (0 <= i < W and 0 <= j < H) or bool(OCC[j, i])

# ---- which way each street runs ----
def seg_of(pts): return [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
def near(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; l = dx * dx + dz * dz or 1e-9; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t
cells = {}
for s in D('streets_units.json')['streets']:
    if s['highway'] in ('cycleway', 'living_street'): continue
    one = {'yes': 1, '1': 1, '-1': -1}.get(s.get('oneway'), 0)
    for a, b in seg_of(s['line']):
        for i in range(int((min(a[0], b[0]) - 4) // 8), int((max(a[0], b[0]) + 4) // 8) + 1):
            for j in range(int((min(a[1], b[1]) - 4) // 8), int((max(a[1], b[1]) + 4) // 8) + 1): cells.setdefault((i, j), []).append((a, b, one, s.get('name')))
have = {r['id'] for r in L['roads']}
def direction(r):
    up = down = both = 0
    for a, b in seg_of(r['points']):
        l = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(l / 1.5)); dx, dz = (b[0] - a[0]) / (l or 1), (b[1] - a[1]) / (l or 1)
        for k in range(n):
            t = (k + 0.5) / n; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); best = {}
            for q0, q1, one, name in cells.get((int(p[0] // 8), int(p[1] // 8)), []):
                if r['name'] and name != r['name']: continue
                m = math.hypot(q1[0] - q0[0], q1[1] - q0[1]) or 1e-9; g = ((q1[0] - q0[0]) * dx + (q1[1] - q0[1]) * dz) / m
                if abs(g) < 0.9: continue
                d, u = near(p, q0, q1); w = one * (1 if g > 0 else -1)
                if d < 2.4 and 0 < u < 1: best[w] = min(best.get(w, 9), d)
            if not best: continue
            if 0 in best and best[0] <= min(best.values()) + 0.1 or (1 in best and -1 in best): both += l / n
            elif 1 in best: up += l / n
            elif -1 in best: down += l / n
    t = up + down + both
    return 0 if t < 0.3 or both > 0.5 * t else 1 if up > 0.7 * t else -1 if down > 0.7 * t else 0
TWO = {'Park Avenue', '12th Avenue', 'West 34th Street', 'East 34th Street', 'West 42nd Street', 'East 42nd Street', 'West 57th Street', 'East 57th Street', 'East 72nd Street', 'West 72nd Street', 'Central Park West', 'York Avenue', 'West 23rd Street', 'Queensboro Bridge', 'Central Park South'}
ways = {}; head = {}
def runs(r, w=1): # (u: how far uptown it runs, v: how far east; the larger decides)
    a, b = r['points'][0], r['points'][-1]; u, v = (b[0] - a[0]) * 0.483 - (b[1] - a[1]) * 0.875, (b[0] - a[0]) * 0.875 + (b[1] - a[1]) * 0.483
    return ('u' if abs(u) > abs(v) else 'v', (1 if (u if abs(u) > abs(v) else v) > 0 else -1) * w)
key = lambda r: r['name'] + (' north' if r['name'] == 'Broadway' and r['points'][0][1] < -90 else '')
for r in L['roads']:
    w = 0 if r['name'] in TWO else direction(r)
    if w: ways[r['id']] = w
    l = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in seg_of(r['points'])); k = runs(r, w) if w else None
    if r['name']: h = head.setdefault(key(r), {}); h[k] = h.get(k, 0) + l
# (a street that goes one way for most of its length goes that way for all of it: the survey's short pieces at the crossings are of either kind)
for r in L['roads']:
    h = head.get(key(r)); best = h and max((k for k in h), key=lambda k: h[k])
    if best and h[best] > 0.6 * sum(h.values()) and runs(r)[0] == best[0] and not (r['name'] == '11th Avenue' and not ways.get(r['id'])): ways[r['id']] = runs(r)[1] * best[1]
    elif best is None and h and h[None] > 0.6 * sum(h.values()): ways.pop(r['id'], None)

# ---- the kerbs: a surveyed point goes to the pavement of the street it stands on ----
SW = 1.2
lanes = Image.new('L', (W, H), 0); ld = ImageDraw.Draw(lanes); kerbs = {}
for r in L['roads']:
    ld.line([px(*p) for p in r['points']], fill=255, width=max(1, round(r['width'] * K)), joint='curve')
    for a, b in seg_of(r['points']):
        for i in range(int((min(a[0], b[0]) - 7) // 8), int((max(a[0], b[0]) + 7) // 8) + 1):
            for j in range(int((min(a[1], b[1]) - 7) // 8), int((max(a[1], b[1]) + 7) // 8) + 1): kerbs.setdefault((i, j), []).append((a, b, r))
LANES = np.asarray(lanes) > 0
def lane(x, z, pad=0):
    for u, v in ((0, 0), (pad, 0), (-pad, 0), (0, pad), (0, -pad)):
        i, j = int((x + u - X0) * K), int((z + v - Z0) * K)
        if not (0 <= i < W and 0 <= j < H) or LANES[j, i]: return True
    return False
def water(x, z):
    def inside(p):
        c = False; j = len(p) - 1
        for i in range(len(p)):
            if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
            j = i
        return c
    return any(inside(w['polygon']) and not any(inside(h) for h in w['holes']) for w in L['water'])
def kerb(p, off, long=0.4, reach=3.2):
    """(x, z, ry) on the pavement `off` from the kerb, facing the street, or None."""
    best = None
    for a, b, r in kerbs.get((int(p[0] // 8), int(p[1] // 8)), []):
        d, t = near(p, a, b)
        if best is None or d - r['width'] / 2 < best[0]: best = (d - r['width'] / 2, a, b, r, t)
    if not best or best[0] > reach: return None
    _, a, b, r, t = best; l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-9; dx, dz = (b[0] - a[0]) / l, (b[1] - a[1]) / l
    side = 1 if (p[0] - a[0]) * -dz + (p[1] - a[1]) * dx > 0 else -1; o = side * (r['width'] / 2 + off)
    for step in (0, 1, -1, 2, -2, 3, -3, 4.5, -4.5):
        u = t * l + step
        x, z = a[0] + dx * u - dz * o, a[1] + dz * u + dx * o
        if any(lane(x + dx * e, z + dz * e, 0.15) or full(x + dx * e, z + dz * e) for e in (-long, 0, long)) or water(x, z): continue
        return [r2(x), r2(z), r2(math.atan2(dz * side, -dx * side))]
    return None
def spread(items, least):
    out = []
    for p in items:
        if p and all(math.hypot(p[0] - q[0], p[1] - q[1]) > least for q in out): out.append(p)
    return out
F = D('street_furniture_units.json')
inb = lambda p: B['minX'] + 2 < p[0] < B['maxX'] - 2 and B['minZ'] + 2 < p[1] < B['maxZ'] - 2
at = lambda k, off, long, least=1.2: spread([kerb(f['p'], off, long) for f in F[k] if inb(f['p'])], least)
S = {'subway': at('subway_entrances', 0.5, 0.8, 2.2), 'docks': at('bike_docks', 0.3, 2.2, 5), 'hydrants': at('hydrants', 0.2, 0.2), 'post': at('post_boxes', 0.3, 0.25), 'stops': at('bus_stops', 0.42, 1.0, 4), 'stands': at('vendors', 0.55, 0.9, 3), 'links': at('phones_linknyc', 0.3, 0.3), 'clocks': spread([kerb(f['p'], 0.35, 0.2) for f in F['clocks'] if inb(f['p']) and f.get('support') != 'wall_mounted'], 1)}

# ---- the walls that face a street ----
fronts = {}
for id_, segs in walls.items():
    l_ = []
    for x0, z0, x1, z1 in segs:
        l = math.hypot(x1 - x0, z1 - z0); dx, dz = (x1 - x0) / l, (z1 - z0) / l; mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        for sd in (1, -1):
            nx, nz = -dz * sd, dx * sd
            free = [not full(x0 + dx * l * t + nx * 0.45, z0 + dz * l * t + nz * 0.45) and not full(x0 + dx * l * t + nx * 0.9, z0 + dz * l * t + nz * 0.9) for t in (0.1, 0.3, 0.5, 0.7, 0.9)]
            if sum(free) < 4 or not full(mx - nx * 0.4, mz - nz * 0.4): continue
            # (a street before it, running along it, within a pavement's width or so)
            best = None
            for a, b, r in kerbs.get((int(mx // 8), int(mz // 8)), []):
                m = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-9; g = abs((b[0] - a[0]) * dx + (b[1] - a[1]) * dz) / m; d, t = near((mx, mz), a, b); c = d - r['width'] / 2
                qx, qz = a[0] + (b[0] - a[0]) * t - mx, a[1] + (b[1] - a[1]) * t - mz
                if g > 0.9 and qx * nx + qz * nz > 0 and c < 4 and (best is None or c < best[0]): best = (c, r)
            if not best: continue
            # (left to right as seen from the street)
            e = (x0, z0, x1, z1) if sd < 0 else (x1, z1, x0, z0)
            l_.append([r2(v) for v in e] + [best[1]['name']])
            break
    if l_: fronts[id_] = l_
names = sorted({q[4] for l_ in fronts.values() for q in l_})
fronts = {k: [q[:4] + [names.index(q[4])] for q in v] for k, v in fronts.items()}

# ---- where buildings stand, by half units: a row at a time as the lengths of its runs (open, built, open ..), in base 36 ----
def solid():
    s = 2; w, h = int((B['maxX'] - B['minX']) * s), int((B['maxZ'] - B['minZ']) * s); k = K // s; i0 = int((B['minX'] - X0) * K); j0 = int((B['minZ'] - Z0) * K); rows = []
    b36 = lambda n: (b36(n // 36) if n > 35 else '') + '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36]
    for j in range(h):
        block = OCC[j0 + j * k:j0 + (j + 1) * k, i0:i0 + w * k].reshape(k, w, k).sum(axis=(0, 2)) * 2 > k * k; e = np.flatnonzero(np.diff(np.concatenate(([0], block.astype(int), [0]))))
        rows.append(' '.join(b36(int(v)) for v in np.diff(np.concatenate(([0], e)))))
    return {'w': w, 'h': h, 'rows': '|'.join(rows)}

J = {'source': 'OpenStreetMap contributors, ODbL 1.0; walls from this city\'s own models. Game units (0.2 u a metre, +x east, +z south). Written by tools/build_nyc_streets.py', 'ways': ways, **S, 'streets': names, 'fronts': fronts, 'solid': solid()}
json.dump(J, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print({k: len(v) for k, v in J.items() if k != 'solid'}, 'solid', len(J['solid']['rows']), os.path.getsize(out), 'walls', sum(len(v) for v in fronts.values()), 'u of front', round(sum(math.hypot(q[2] - q[0], q[3] - q[1]) for v in fronts.values() for q in v)))
