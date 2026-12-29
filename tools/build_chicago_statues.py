"""Packs the statues of Grant Park's monuments (Meshy, from photographs; bare meshes, the game colours them) into assets/levels/chicago_statues.json.

    python -I tools/build_chicago_statues.py <folder with hebe.glb, spirit.glb, solti.glb>

Each: p, its corners (x, y, z in thousandths of its own height, feet at 0, the middle of its foot at x 0, z 0), i, its triangles.
"""
import json, os, struct, sys

out = {}
for name in ('hebe', 'spirit', 'solti'):
    b = open(os.path.join(sys.argv[1], name + '.glb'), 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, data = json.loads(b[20:20 + n]), b[28 + n:]
    prim = j['meshes'][0]['primitives'][0]

    def read(k, fmt, per):
        a = j['accessors'][k]
        v = j['bufferViews'][a['bufferView']]
        assert v.get('byteStride', struct.calcsize(fmt) * per) == struct.calcsize(fmt) * per
        return struct.unpack_from('<%d%s' % (a['count'] * per, fmt), data, v.get('byteOffset', 0) + a.get('byteOffset', 0))

    p, idx = read(prim['attributes']['POSITION'], 'f', 3), read(prim['indices'], 'I', 1)
    ys = p[1::3]
    y0, h = min(ys), max(ys) - min(ys)
    foot = [k for k in range(len(ys)) if ys[k] < y0 + h * 0.06]
    mid = [(min(p[k * 3 + c] for k in foot) + max(p[k * 3 + c] for k in foot)) / 2 for c in (0, 2)]
    q = [round((v - (mid[0], y0, mid[1])[k % 3]) / h * 1000) for k, v in enumerate(p)]
    out[name] = {'p': q, 'i': list(idx)}
    print(name, len(ys), 'corners', len(idx) // 3, 'triangles')
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'levels', 'chicago_statues.json')
with open(path, 'w', newline='\n') as f:
    json.dump(out, f, separators=(',', ':'))
print(os.path.getsize(path), 'bytes')
