"""The people in the traffic (src/fleet.js): the festival's nine Meshy characters, sat down or stood at a counter, and a Meshy
motorcycle rider, posed here once and shipped as still meshes on one picture.

    python tools/build_vehicle_people.py <rider.glb>

Writes assets/vehicles/people.glb: a mesh per person and pose, metres, facing +Z, the seat at the origin (standing: the feet), and
their one picture (1024 square: 5 by 2 cells, person_01..09 and the rider).
"""
import io, json, shutil, struct, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FEST = ROOT / 'assets/enemies/festival'
OUT = ROOT / 'assets/vehicles'
CW, CH = 204, 512  # a cell of the picture
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def glb(path):
    b = Path(path).read_bytes()
    n = struct.unpack('<I', b[12:16])[0]
    j, raw = json.loads(b[20:20 + n]), b[28 + n:]

    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = WIDE[a['type']]; t = np.dtype(TYPES[a['componentType']])
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); step = v.get('byteStride') or t.itemsize * k
        r = np.frombuffer(raw[o:o + step * (a['count'] - 1) + t.itemsize * k] + b'\0' * (step - t.itemsize * k), 'u1').reshape(a['count'], step)[:, :t.itemsize * k]
        return np.frombuffer(r.tobytes(), t).reshape(a['count'], k)
    return j, raw, read


def quat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def turn(axis, deg):
    a = np.asarray(axis, float); a /= np.linalg.norm(a); r = np.radians(deg) / 2
    return quat([*(a * np.sin(r)), np.cos(r)])


def aim(u, v):
    """The rotation that takes direction u to direction v."""
    u, v = np.asarray(u, float), np.asarray(v, float); u, v = u / np.linalg.norm(u), v / np.linalg.norm(v)
    c = np.cross(u, v); s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-6 else turn(c, np.degrees(np.arctan2(s, u @ v)))


class Person:
    def __init__(self, path):
        j, _, read = glb(path)
        self.j = j; pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']; sk = j['skins'][0]
        self.P, self.N, self.uv = (read(at[k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0'))
        self.J, self.W = read(at['JOINTS_0']).astype(int), read(at['WEIGHTS_0']).astype(float); self.W /= self.W.sum(1, keepdims=True)
        self.idx = read(pr['indices']).ravel().astype(int); self.ibm = read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        self.joints = sk['joints']; self.name = {n.get('name', '').split(':')[-1]: i for i, n in enumerate(j['nodes'])}
        self.parent = {c: i for i, n in enumerate(j['nodes']) for c in n.get('children', [])}
        # the pose it was bound in, in the world: the inverse of each inverse bind
        self.bind = {n: np.linalg.inv(self.ibm[k]) for k, n in enumerate(self.joints)}

    def pose(self, aims, lean=0, head=0):
        """aims: bone -> (the bone at its far end, where it should point). Children follow their parents."""
        R = {}  # node -> its turn away from the bind pose, in world axes

        def of(n):
            if n in R: return R[n]
            p = self.parent.get(n); up = of(p) if p in self.bind else np.eye(3); r = up
            for b, (e, d) in aims.items():
                if self.name[b] == n: r = aim(up @ (self.bind[self.name[e]][:3, 3] - self.bind[n][:3, 3]), d) @ up
            if n == self.name['Spine']: r = turn([1, 0, 0], lean) @ up
            if n == self.name['Head']: r = turn([1, 0, 0], head) @ up
            R[n] = r; return r

        T = {}

        def at(n):
            if n in T: return T[n]
            p = self.parent.get(n); b = self.bind[n][:3, 3]
            T[n] = b if p not in self.bind else at(p) + of(p) @ (b - self.bind[p][:3, 3]); return T[n]
        P, N = np.zeros_like(self.P), np.zeros_like(self.N)
        for k, n in enumerate(self.joints):
            r, t, b = of(n), at(n), self.bind[n][:3, 3]; q = (self.P - b) @ r.T + t; m = self.N @ r.T
            for c in range(4):
                w = np.where(self.J[:, c] == k, self.W[:, c], 0)[:, None]; P += w * q; N += w * m
        return P, N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)), at


def limbs(arm, fore, thigh, shin, foot=(0.05, -0.25, 1)):
    o = {}
    for s, S in ((1, 'Left'), (-1, 'Right')):
        m = lambda d: (d[0] * s, d[1], d[2])
        o |= {S + 'Arm': (S + 'ForeArm', m(arm)), S + 'ForeArm': (S + 'Hand', m(fore)), S + 'Hand': (S + 'HandMiddle1', m(fore))}
        if thigh: o |= {S + 'UpLeg': (S + 'Leg', m(thigh)), S + 'Leg': (S + 'Foot', m(shin)), S + 'Foot': (S + 'ToeBase', m(foot))}
    return o


POSES = {
    'drive': dict(aims=limbs((0.22, -0.72, 0.6), (-0.16, 0.22, 1), (0.16, 0.12, 1), (0.04, -0.62, 0.8)), lean=-8),
    'sit': dict(aims=limbs((0.2, -1, 0.12), (-0.28, -0.34, 1), (0.12, 0.04, 1), (0.03, -1, 0.16)), lean=-4),
    'serve': dict(aims=limbs((0.28, -1, 0.22), (-0.2, 0.05, 1), None, None), lean=9, head=6),
}
CAST = {'drive': [1, 2, 5, 7], 'sit': [1, 2, 3, 4, 5, 6, 7, 8, 9], 'serve': [3, 6]}
LODS = {'': 'far', '_low': 'distant'}


def cell(i):
    return (i % 5) * CW, (i // 5) * CH


LIGHTEN = '''
import bpy, sys
a, b, n = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, float(n) / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=b, export_format='GLB')
'''


def lighter(path, tris):
    """The model cut down to so many triangles (Blender)."""
    d = Path(tempfile.mkdtemp()); (d / 'l.py').write_text(LIGHTEN); exe = shutil.which('blender') or str(Path.home() / 'Tools/Blender/blender.exe')
    subprocess.run([exe, '-b', '--python', str(d / 'l.py'), '--', str(Path(path).resolve()), str(d / 'o.glb'), str(tris)], check=True, stdout=subprocess.DEVNULL); return d / 'o.glb'


def ease(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def swing(P, N, w, pivot, R):
    """Turns the points about a pivot, each by its weight."""
    q = (P - pivot) @ R.T + pivot; m = N @ R.T; w = w[:, None]; N = N + (m - N) * w
    return P + (q - P) * w, N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))


def rider(path, sheet):
    """The rider as Meshy made him or her, half standing: the thighs brought up and the shins back, on to a saddle."""
    j, raw, read = glb(path); P, N, U, I = [], [], [], []; n = 0
    for m in j['meshes']:
        for pr in m['primitives']:
            at = pr['attributes']; p = read(at['POSITION']).astype(float); P.append(p); N.append(read(at['NORMAL']).astype(float)); U.append(read(at['TEXCOORD_0']).astype(float)); I.append(read(pr['indices']).ravel().astype(int) + n); n += len(p)
    P, N, U, I = np.vstack(P), np.vstack(N), np.vstack(U), np.concatenate(I)
    P[:, 1] -= P[:, 1].min(); P *= 1.66 / P[:, 1].max(); P[:, 0] -= np.median(P[P[:, 1] > 1.35, 0])
    im = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
    sheet.paste(Image.open(io.BytesIO(raw[o:o + v['byteLength']])).convert('RGB').resize((CW, CH), Image.LANCZOS).point(lambda v: int(255 * (v / 255) ** 0.8)), cell(9))
    for s in (1, -1):
        side = P[:, 0] * s > 0; hip, knee, foot = (np.array(p) * [s, 1, 1] for p in ((0.1, 0.8, -0.19), (0.185, 0.47, -0.05), (0.21, 0.1, -0.13)))
        d = (knee - hip) / np.linalg.norm(knee - hip); along = (P - hip) @ d; low = P[:, 1] < 0.86
        leg = np.where(side & low, ease((along + 0.05) / 0.13), 0); shin = np.where(side, ease((0.53 - P[:, 1]) / 0.12), 0)
        R = aim(d, [0.36 * s, -0.24, 0.9]); K = aim(R @ (foot - knee), [0.04 * s, -0.94, -0.34]); toe = turn([1, 0, 0], 12)
        P, N = swing(P, N, leg, hip, R); k2 = hip + R @ (knee - hip); P, N = swing(P, N, shin, k2, K)
        arm = np.where(side & (P[:, 1] > 1.08) & (P[:, 1] < 1.34), ease((P[:, 2] + 0.1) / 0.1), 0); P, N = swing(P, N, arm, np.array([0.2 * s, 1.26, -0.12]), turn([1, 0, 0], 27))
    P, N = swing(P, N, ease((P[:, 1] - 0.74) / 0.16), np.array([0, 0.8, -0.2]), turn([1, 0, 0], 9))
    return P - [0, 0.735, -0.19], N, U, I


def main():
    OUT.mkdir(exist_ok=True); sheet = Image.new('RGB', (1024, 1024), (70, 70, 70)); meshes = []

    def keep(name, P, N, uv, idx, c):
        x, y = cell(c); uv = np.column_stack([(x + 1 + uv[:, 0] * (CW - 2)) / 1024, (y + 1 + uv[:, 1] * (CH - 2)) / 1024]); meshes.append((name, P, N, uv, idx))
    for p in range(1, 10):
        pic = Image.open(FEST / f'person_0{p}.jpg').convert('RGB'); x0, x1 = 0.75, 0.95; k = pic.width
        sheet.paste(pic.crop((int(x0 * k), 0, int(x1 * k), pic.height)).resize((CW, CH), Image.LANCZOS), cell(p - 1))
        for low, lod in LODS.items():
            who = Person(FEST / f'person_0{p}_{lod}.glb')
            uv = who.uv.copy()
            if low:  # (its own strip of the picture is not carried: each point takes the nearest one's place in the far model's)
                far = Person(FEST / f'person_0{p}_far.glb'); ff = far.idx.reshape(-1, 3); mid = far.P[ff].mean(1); tri = who.idx.reshape(-1, 3)
                P3, N3, J3, W3, U3 = [], [], [], [], []
                for t in tri:
                    q = who.P[t]; f = ff[np.argmin(((mid - q.mean(0)) ** 2).sum(1))]; a, b, c = far.P[f]; e = np.linalg.pinv(np.column_stack([b - a, c - a]))
                    for v in t:
                        s = np.clip(e @ (who.P[v] - a), 0, 1); s = s / max(1, s.sum()); U3.append(far.uv[f[0]] + (far.uv[f[1]] - far.uv[f[0]]) * s[0] + (far.uv[f[2]] - far.uv[f[0]]) * s[1]); P3.append(who.P[v]); N3.append(who.N[v]); J3.append(who.J[v]); W3.append(who.W[v])
                who.P, who.N, who.J, who.W, uv, who.idx = map(np.array, (P3, N3, J3, W3, U3, range(len(P3))))
            uv[:, 0] = (uv[:, 0] - x0) / (x1 - x0)
            for pose, cast in CAST.items():
                if p not in cast: continue
                P, N, at = who.pose(**POSES[pose]); hip = at(who.name['Hips'])
                P = P - ([hip[0], P[:, 1].min(), hip[2]] if pose == 'serve' else [hip[0], hip[1] - 0.11, hip[2]])
                f = who.idx.reshape(-1, 3); f = f[P[f][:, :, 1].max(1) > 0.85] if pose == 'serve' else f  # (their legs are behind the counter)
                keep(f'{pose}_{p}{low}', P, N, uv, f.ravel(), p - 1)
    if len(sys.argv) > 1:
        for name, tris in (('rider_low', 600), ('rider', 2400)): keep(name, *rider(lighter(sys.argv[1], tris), sheet), 9)
    # the GLB: positions and UVs as floats would be fat; a millimetre and a 65535th are enough
    blob, views, acc, nodes, gm = bytearray(), [], [], [], []

    def put(a, ct, ty, norm=False, target=34962, mm=False):
        while len(blob) % 4: blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, 'target': target}); blob.extend(a.tobytes())
        d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
        if norm: d['normalized'] = True
        if mm: d |= {'min': a.min(0).tolist(), 'max': a.max(0).tolist()}
        acc.append(d); return len(acc) - 1
    for name, P, N, uv, idx in meshes:
        gm.append({'name': name, 'primitives': [{'attributes': {'POSITION': put(P.astype('<f4'), 5126, 'VEC3', mm=True), 'NORMAL': put(N.astype('<f4'), 5126, 'VEC3'), 'TEXCOORD_0': put(uv.astype('<f4'), 5126, 'VEC2')}, 'indices': put(idx.astype('<u2'), 5123, 'SCALAR', target=34963), 'material': 0}]}); nodes.append({'name': name, 'mesh': len(gm) - 1})
    f = io.BytesIO(); sheet.save(f, 'JPEG', quality=88)
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': f.tell()}); blob.extend(f.getvalue())
    while len(blob) % 4: blob.append(0)
    js = json.dumps({'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': gm, 'materials': [{'name': 'people', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}}], 'textures': [{'source': 0}], 'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/jpeg'}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    (OUT / 'people.glb').write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(len(meshes), 'meshes', (OUT / 'people.glb').stat().st_size // 1024, 'KB,', f.tell() // 1024, 'of it the picture')
    for name, P, *_ in meshes:
        if name in ('drive_1', 'sit_1', 'serve_3', 'rider'): print(name, P.min(0).round(2), P.max(0).round(2))


if __name__ == '__main__':
    main()
