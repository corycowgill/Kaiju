# Side walls of the old loft buildings that stand clear above the house next door: where a painter once wrote a firm's name.
# Adds "painted" { house id: [[x0, z0, x1, z1, foot, height, which]] } (left to right as it is seen) to assets/levels/nyc_streets.json.
#   python -I tools/nyc_painted.py layout.json assets/levels/nyc_streets.json        (layout.json: tools/nyc_layout_dump.mjs)
import json, struct, numpy as np, re, math, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); s = open(os.path.join(R, 'src/levels/nyc_heroes.js'), encoding='utf8').read()
H = json.loads(re.sub(r',\s*\]', ']', s[s.index('[', s.index('NYC_HEROES')):s.index('];') + 1])); L = json.load(open(sys.argv[1])); S = json.load(open(sys.argv[2], encoding='utf8'))
def load(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5122: '<i2', 5121: 'u1', 5120: 'i1'}[a['componentType']]); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride')
        return np.array([np.frombuffer(B, d, c, o + k * st) for k in range(a['count'])]) if st and st != d.itemsize * c else np.frombuffer(B, d, a['count'] * c, o).reshape(-1, c)
    for q in j['nodes']:
        if 'mesh' in q:
            for p in j['meshes'][q['mesh']]['primitives']: yield acc(p['attributes']['POSITION']).astype(float) * np.array(q.get('scale', [1, 1, 1])) + np.array(q.get('translation', [0, 0, 0])), acc(p['indices']).reshape(-1, 3).astype(int)
def walls(h, y): # the outline at height y, wall by wall, each with its outside
    seg = []
    for P, I in load(os.path.join(R, 'assets/buildings/nyc', h['file'])):
        for t in I:
            a = P[t]; k = a[:, 1] - y; q = [a[i] + (a[(i + 1) % 3] - a[i]) * (k[i] / (k[i] - k[(i + 1) % 3])) for i in range(3) if k[i] * k[(i + 1) % 3] < 0]
            if len(q) == 2:
                n = np.cross(a[1] - a[0], a[2] - a[0]); l = math.hypot(n[0], n[2])
                if l > 1e-6 and abs(n[1]) < l * 0.1: seg.append((round(math.atan2(n[2], n[0]) / 0.02), q[0], q[1], n[0] / l, n[2] / l))
    by = {}
    for k, a, b, nx, nz in seg: d = a[0] * nx + a[2] * nz; by.setdefault((k, round(d / 1.5)), []).append((-a[0] * nz + a[2] * nx, -b[0] * nz + b[2] * nx, nx, nz, d))
    for l in by.values(): u0 = min(min(p[0], p[1]) for p in l); u1 = max(max(p[0], p[1]) for p in l); _, _, nx, nz, d = l[0]; cover = sum(abs(p[1] - p[0]) for p in l); yield u0, u1, nx, nz, d, cover
boxes = [(b['x'], b['z'], b['w'], b['d'], b.get('rotY', b.get('rot', 0)), b.get('h', 0) or b.get('height', 0)) for b in L['buildings']] + [(h['x'], h['z'], h['w'], h['d'], -0.505 if h['w'] else 0, h['height']) for h in H]
def tall(x, z): # how high what stands at a place is
    m = 0
    for bx, bz, w, d, r, h in boxes:
        if h > m and abs(x - bx) < 14 and abs(z - bz) < 14: dx, dz = x - bx, z - bz; c, s = math.cos(r), math.sin(r); u, v = dx * c - dz * s, dx * s + dz * c; m = h if abs(u) < w / 2 and abs(v) < d / 2 else m
    return m
roads = [(p, q, r['width']) for r in L['roads'] for p, q in zip(r['points'], r['points'][1:])]
out = {}; n = 0
for h in H:
    up = 34 + (h['x'] * .483 - h['z'] * .875 + 269) / 16.15; a = h['x'] * .875 + h['z'] * .483; y = h['height']
    if not (4.5 < y < 24 and -230 < a < 330 and 20 < up < 60): continue
    st = [int(h.get('stone', '888888')[i:i + 2], 16) for i in (0, 2, 4)]
    if st[0] - st[2] < 34 or not h['id'].startswith('block_') or (22 < up < 30 and -130 < a < -40): continue # (red brick, and not the Penn South houses)
    m = [w for w in walls(h, (y - 1.2) * 5) if (w[1] - w[0]) * .2 > 2.6 and w[5] > (w[1] - w[0]) * 0.9]
    best = None
    for u0, u1, nx, nz, d, _ in m:
        l = min(3.2, (u1 - u0) * .2 - 0.4); hh = min(2.4, l * .75); c = (u0 + u1) / 2 * .2; X = h['x'] + nx * d * .2 - nz * c; Z = h['z'] + nz * d * .2 + nx * c; y0 = y - 0.5 - hh
        near = [tall(X + nx * k, Z + nz * k) for k in (0.8, 1.8, 3.2, 5)]
        if y0 < 2.6 or max(near) > y0 + 0.1 or near[0] < 1: continue # (over a lower house, not over a street)
        far = [tall(X + nx * k, Z + nz * k) for k in range(7, 24, 2)]; score = sum(1 for q in far if q < y0)
        if score >= 5 and (best is None or score > best[0]): best = (score, [round(float(q), 2) for q in (X + nx * .03 - nz * l / 2, Z + nz * .03 + nx * l / 2, X + nx * .03 + nz * l / 2, Z + nz * .03 - nx * l / 2, y0, hh)] + [n % 2])
    if best: out[h['id']] = [best[1]]; n += 1; print(h['id'], best, round(up, 1), round(a))
S['painted'] = out; print(n); json.dump(S, open(sys.argv[2], 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
