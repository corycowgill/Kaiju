"""The people in a town's streets (src/levels/townPeople.js): the festival's nine Meshy characters, their own rigs posed here (standing,
at a stall, with a camera, cheering, sat down) and walked and run through a stride, and on a bicycle's pedals, baked to the places of their points in each frame.

    python tools/build_town_people.py

Writes assets/levels/town_people.bin: "TWN1", the length of a JSON head, the head, then for each model (person_01..09, first the finer,
then the light one) its corners' uv (u16 x 2, on the traffic's picture: src/fleet.js), its triangles (u16) and its frames (the finer ones neither run nor ride): for every frame
every point as i16 x 4 (x, y, z in millimetres, facing +z, y 0 the ground, or the seat; the normal as two bytes, octahedral).
"""
import json, struct, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_vehicle_people import CH, CW, FEST, ROOT, Person, cell, limbs  # noqa: E402

deg = np.radians


def d(a, x=0.03):
    """A limb that hangs down, swung forward by a degrees."""
    return (x, -np.cos(deg(a)), np.sin(deg(a)))


def stride(k, n, run):
    """One of n frames of a stride: what each limb points along."""
    o = {}
    for s, S, ph in ((1, 'Left', 0.0), (-1, 'Right', np.pi)):
        f = 2 * np.pi * k / n + ph
        hip = 38 * np.sin(f) + 12 if run else 25 * np.sin(f) + 3
        knee = 22 + 82 * max(0, np.sin(f + 1.35)) ** 1.2 if run else 6 + 50 * max(0, np.sin(f + 1.25)) ** 1.5
        arm = -42 * np.sin(f) - 8 if run else -24 * np.sin(f)
        fore = arm + (88 if run else 22 + 8 * np.sin(f + np.pi))
        m = lambda v: (v[0] * s, v[1], v[2])
        shin = hip - knee; toe = shin + 78
        o |= {S + 'UpLeg': (S + 'Leg', m(d(hip, 0.04))), S + 'Leg': (S + 'Foot', m(d(shin, 0.0))), S + 'Foot': (S + 'ToeBase', m(d(toe, 0.06))),
              S + 'Arm': (S + 'ForeArm', m(d(arm, 0.2))), S + 'ForeArm': (S + 'Hand', m(d(fore, 0.0 if run else 0.06))), S + 'Hand': (S + 'HandMiddle1', m(d(fore, 0.0)))}
    return dict(aims=o, lean=13 if run else 2)


def pedal(k, n):
    """On a bicycle: each foot on its pedal, the thigh and the shin as those then lie (.42 m each, the crank .17 m)."""
    o = limbs((0.16, -0.62, 0.8), (-0.02, -0.4, 0.95), (0, -1, 0), (0, -1, 0))
    for S, ph, s in (('Left', 0.0, 1), ('Right', np.pi, -1)):
        f = -2 * np.pi * k / n + ph; z, y = 0.1 + 0.17 * np.cos(f), -0.68 + 0.17 * np.sin(f); D = min(0.835, np.hypot(z, y)); a = np.degrees(np.arctan2(z, -y)); b = np.degrees(np.arccos(D / 0.84))
        o |= {S + 'UpLeg': (S + 'Leg', (0.05 * s, *d(a + b)[1:])), S + 'Leg': (S + 'Foot', (0, *d(a - b)[1:])), S + 'Foot': (S + 'ToeBase', (0.04 * s, *d(74 + 14 * np.sin(f))[1:]))}
    return dict(aims=o, lean=26, head=-14)


LEG = ((0.05, -1, 0.02), (0.03, -1, -0.04))
STILL = {
    'stand': dict(aims=limbs((0.2, -1, 0.04), (0.05, -1, 0.22), *LEG)),
    'hold': dict(aims=limbs((0.16, -1, 0.22), (-0.3, 0.3, 1), *LEG), lean=3, head=16),
    'photo': dict(aims=limbs((0.2, -0.2, 1), (-0.42, 0.62, 0.8), *LEG), lean=-3),
    'cheer': dict(aims=limbs((0.62, 0.9, 0.1), (0.1, 1, 0.12), (0.14, -1, 0.02), (0.05, -1, -0.02)), lean=-5, head=-8),
    'sit': dict(aims=limbs((0.2, -1, 0.12), (-0.28, -0.34, 1), (0.12, 0.04, 1), (0.03, -1, 0.16)), lean=-4),
}
WALK, RUN = 8, 8
FRAMES = [(k, v) for k, v in STILL.items()] + [(f'walk{i}', stride(i, WALK, False)) for i in range(WALK)] + [(f'run{i}', stride(i, RUN, True)) for i in range(RUN)] + [(f'ride{i}', pedal(i, 6)) for i in range(6)]


def octa(N):
    n = N / np.maximum(1e-9, np.abs(N).sum(1, keepdims=True)); xy = n[:, [0, 1]].copy(); low = n[:, 2] < 0; s = np.where(xy >= 0, 1, -1)
    xy[low] = ((1 - np.abs(xy[:, ::-1])) * s)[low]; q = np.clip(np.round(xy * 127), -127, 127).astype(int) + 128
    return (q[:, 0] * 256 + q[:, 1] - 32768).astype('<i2')


def light(p, far):
    """The light model, each of its points with a place on the far model's picture (its own strip of it is not carried)."""
    who = Person(FEST / f'person_0{p}_distant.glb'); ff = far.idx.reshape(-1, 3); mid = far.P[ff].mean(1); V, uv, idx, had = [], [], [], {}
    for t in who.idx.reshape(-1, 3):
        q = who.P[t]; f = ff[np.argmin(((mid - q.mean(0)) ** 2).sum(1))]; a, b, c = far.P[f]; e = np.linalg.pinv(np.column_stack([b - a, c - a]))
        for v in t:
            s = np.clip(e @ (who.P[v] - a), 0, 1); s = s / max(1, s.sum()); u = far.uv[f[0]] + (far.uv[f[1]] - far.uv[f[0]]) * s[0] + (far.uv[f[2]] - far.uv[f[0]]) * s[1]
            key = tuple(who.P[v].round(4)); same = next((i for i in had.get(key, []) if np.abs(uv[i] - u).max() < 0.03), None)
            if same is None: same = len(V); V.append(v); uv.append(u); had.setdefault(key, []).append(same)
            idx.append(same)
    who.P, who.N, who.J, who.W, who.uv, who.idx = who.P[V], who.N[V], who.J[V], who.W[V], np.array(uv), np.array(idx); return who


def main():
    head, blob = dict(frames=[k for k, _ in FRAMES], models=[]), bytearray()
    for p in range(1, 10):
        far = Person(FEST / f'person_0{p}_far.glb')
        for low, who in ((0, far), (1, light(p, far))):
            u = np.clip((who.uv[:, 0] - 0.75) / 0.2, 0, 1); x, y = cell(p - 1)
            uv = np.column_stack([(x + 1 + u * (CW - 2)) / 1024, (y + 1 + np.clip(who.uv[:, 1], 0, 1) * (CH - 2)) / 1024]); out = [(uv * 65535).round().astype('<u2').tobytes(), who.idx.astype('<u2').tobytes()]
            if len(who.idx) % 2: out.append(b'\0\0')
            for name, how in FRAMES[:None if low else len(STILL) + WALK]:  # (who runs is drawn light)
                P, N, at = who.pose(**how); hip = at(who.name['Hips'])
                P = P - ([hip[0], hip[1] - 0.11, hip[2]] if name[:3] in ('sit', 'rid') else [hip[0], P[:, 1].min(), hip[2]])
                q = np.empty((len(P), 4), '<i2'); q[:, :3] = (P * 1000).round(); q[:, 3] = octa(N); out.append(q.tobytes())
                if p == 1 and not low: print(name, P.min(0).round(2), P.max(0).round(2))
            head['models'].append(dict(person=p, low=low, points=len(who.P), corners=len(who.idx), at=len(blob))); blob += b''.join(out)
            while len(blob) % 4: blob.append(0)
    js = json.dumps(head, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    (ROOT / 'assets/levels/town_people.bin').write_bytes(b'TWN1' + struct.pack('<I', len(js)) + js + blob); print(len(js) + len(blob) >> 10, 'KB', [(m['person'], m['low'], m['points'], m['corners'] // 3) for m in head['models']][:4])


if __name__ == '__main__':
    main()
