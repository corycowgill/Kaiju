"""Things more than one of them has: guns, hatches, lamps, stores, armour, rotors."""
import math

import numpy as np

from kit import V, unit


def gun_on_ring(P, at, aim=0.0, mat='gun', shield=False):
    """A machine gun on a pintle."""
    x, f, z = at
    c, s = math.cos(aim), math.sin(aim)
    F = lambda a, u: (x + s * a, f + c * a, z + u)
    P.cyl((x, f, z - 0.02), (x, f, z + 0.2), 0.035, mat, n=6)
    P.cyl(F(-0.35, 0.24), F(0.35, 0.24), 0.07, mat, n=6)
    P.cyl(F(0.35, 0.24), F(1.15, 0.24), 0.028, mat, n=6)
    P.box(x + 0.08, x + 0.26, f - 0.12, f + 0.12, z + 0.14, z + 0.34, 'paint2')
    if shield:
        P.hexa([F(0.22, 0.02), F(0.24, 0.02), F(0.24, 0.5), F(0.22, 0.5)], [(p[0] + 0.3 * c, p[1] - 0.3 * s, p[2]) for p in (F(0.22, 0.02), F(0.24, 0.02), F(0.24, 0.5), F(0.22, 0.5))], 'paint')


def hatch(P, x, f, z, r=0.34, h=0.1, blocks=0, mat='paint'):
    P.cyl((x, f, z - 0.02), (x, f, z + h), r, mat, n=14, caps='1')
    P.cyl((x, f, z + h), (x, f, z + h + 0.025), r * 0.86, 'paint', n=16, hi=True)
    P.box(x - 0.05, x + 0.05, f - r, f - r * 0.7, z + h, z + h + 0.06, 'paint2', hi=True)
    P.tube([(x - 0.12, f + 0.1, z + h + 0.02), (x - 0.12, f + 0.1, z + h + 0.07), (x + 0.12, f + 0.1, z + h + 0.07), (x + 0.12, f + 0.1, z + h + 0.02)], 0.012, 'paint2', hi=True)
    for k in range(blocks):
        a = k / blocks * math.tau
        P.box(x + math.sin(a) * r * 0.92 - 0.07, x + math.sin(a) * r * 0.92 + 0.07, f + math.cos(a) * r * 0.92 - 0.05, f + math.cos(a) * r * 0.92 + 0.05, z + h - 0.03, z + h + 0.09, 'glass', skip='D')


def lamp(P, x, f, z, r=0.09, n=(0, 1, 0), mat='lamp', hi=False, rim='paint2'):
    d = unit(V(*n))
    p = V(x, f, z)
    P.cyl(p - d * 0.06, p + d * 0.06, r * 1.25, rim, n=10, hi=hi, caps='1')
    P.cyl(p + d * 0.05, p + d * 0.066, r, mat, n=12, hi=True)


def bags(P, x0, x1, f0, f1, z, n, seed=1, h=0.3):
    """Rolled canvas and packs, side by side."""
    w = (x1 - x0) / n
    for i in range(n):
        k = math.sin((i + 1) * 12.9898 * seed) * 43758.5453
        k -= math.floor(k)
        a, b = x0 + i * w + 0.02, x0 + (i + 1) * w - 0.02
        P.box(a, b, f0 + 0.04 * k, f1 - 0.05 * (1 - k), z, z + h * (0.75 + 0.45 * k), ('canvas', 'canvas2')[int(k * 9) % 2], dx=0.05, df=0.06)
        for t in (0.3, 0.7):
            m = a + (b - a) * t
            P.box(m - 0.02, m + 0.02, f0 - 0.0, f1 + 0.0, z, z + h * (0.75 + 0.45 * k) + 0.012, 'black', dx=0.0, df=0.045, hi=True)


def smoke_pots(P, x, f, z, side, n=5, up=0.6):
    P.box(x - 0.13, x + 0.13, f - 0.3, f + 0.3, z - 0.1, z + 0.2, 'paint2')
    for i in range(n):
        q = V(x + side * 0.08, f + 0.24 - i * 0.12, z + 0.05)
        d = unit(V(side * 1.0, 0.7 - i * 0.12, up))
        P.cyl(q, q + d * 0.24, 0.052, 'paint2', n=8, caps='1', cap='black')


def running(M, H, x, w, key, road, idler, sprocket, side, pitch=0.19):
    """One side's belt and wheels, each (f, z, radius). pitch: near a twelfth of the way round a road wheel."""
    M.track(H, x, w, side, key, road + [idler, sprocket], pitch=pitch)
    for f, z, r in road:
        M.wheel(H, x, f, z, r, w * 0.92, side, key, kind='road')
    for k, (f, z, r) in (('idler', idler), ('sprocket', sprocket)):
        M.wheel(H, x, f, z, r, w * 0.88, side, key, kind=k, tyre=0.12)


def oct_ring(f, w, zb, zt, lo=0.55, up=0.5, x=0.0, waist=(0.3, 0.62)):
    """Eight points round a body: its half width, where it starts and ends in height."""
    h = zt - zb
    q = [(w * lo, zb), (w, zb + h * waist[0]), (w * 0.97, zb + h * waist[1]), (w * up, zt)]
    return [(x + a, f, z) for a, z in q] + [(x - a, f, z) for a, z in q[::-1]]


def _face(c, n, up):
    c, n, up = V(*c), unit(V(*n)), V(*up)
    up = unit(up - n * float(up @ n))
    return c, n, up, np.cross(up, n)


def bricks(P, c, n, up, cols, rows, w, h, t=0.09, gap=0.03, mat='paint'):
    """Blocks of reactive armour on a face."""
    c, n, up, s = _face(c, n, up)
    for i in range(cols):
        for j in range(rows):
            m = c + s * (i - (cols - 1) / 2) * (w + gap) + up * (j - (rows - 1) / 2) * (h + gap)
            at = lambda k, o: [m + n * o + s * a * (w / 2 - k) + up * b * (h / 2 - k) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            P.hexa(at(0, 0), at(0.025, t), mat, skip='D')
            P.bolts([m + n * t + s * a * w * 0.32 + up * b * h * 0.3 for a in (-1, 1) for b in (-1, 1)], n, 0.024, 0.016)


def hazard(P, c, n, up, w, h, k=5):
    """Yellow and black stripes."""
    P.slab(c, n, up, w, h, 0.01, 'yellow')
    c, n, up, s = _face(c, n, up)
    for i in range(k):
        a = -w / 2 + w * i / k
        q = [c + s * min(w / 2, a + d) + up * e * h / 2 for d, e in ((0, -1), (w / k * 0.5, -1), (w / k * 0.5 + h * 0.35, 1), (h * 0.35, 1))]
        P.hexa([p - n * 0.002 for p in q], [p + n * 0.014 for p in q], 'black', hi=True)


def rocket_pod(P, x, f, z, r=0.24, length=1.7):
    P.turned((x, f - length / 2, z), (0, 1, 0), [(0, r * 0.55), (0.25, r), (length - 0.12, r), (length, r * 0.86)], 'paint2', n=10, mats=['paint2', 'paint2', 'black'])
    for i in range(7):
        a, R = i / 6 * math.tau, (0 if i == 6 else r * 0.5)
        P.cyl((x + math.cos(a) * R, f + length / 2 - 0.03, z + math.sin(a) * R), (x + math.cos(a) * R, f + length / 2 + 0.02, z + math.sin(a) * R), r * 0.2, 'red', n=8, hi=True)


def missile(P, x, f, z, r=0.085, length=1.6, body='white', tip='black', fins=True):
    b = f - length / 2
    P.turned((x, b, z), (0, 1, 0), [(0, r * 0.9), (length * 0.84, r), (length * 0.95, r * 0.7), (length, r * 0.15)], body, n=7, mats=[body, tip, tip])
    for a in (math.pi / 4, 3 * math.pi / 4) if fins else ():
        c, s, t = math.cos(a) * r * 2.4, math.sin(a) * r * 2.4, 0.012
        nx, nz = -math.sin(a) * t, math.cos(a) * t
        q = [(-1, 0), (1, 0), (1, 0.16), (0.4, 0.32), (-0.4, 0.32), (-1, 0.16)]
        A, B = ([(x + c * u + k * nx, b + v, z + s * u + k * nz) for u, v in q] for k in (-1, 1))
        P.loft([A, B], body)


def blades(P, c, n, r0, r1, chord, mat='gun', axis='z', tip='yellow', t=0.05, pitch=0.12, droop=0.02):
    """n blades round c, turning about z (or x: a tail rotor)."""
    for i in range(n):
        a = i / n * math.tau
        d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))

        def at(R, w, h):
            u, v, h = d[0] * R + s[0] * w, d[1] * R + s[1] * w, h + w * pitch - droop * R * R * 0.06
            return (c[0] + u, c[1] + v, c[2] + h) if axis == 'z' else (c[0] + h, c[1] + u, c[2] + v)
        for a0, a1, m in ((r0, r1 * 0.93, mat), (r1 * 0.93, r1, tip)):
            P.hexa([at(a0, -chord / 2, 0), at(a1, -chord / 2, 0), at(a1, chord / 2, 0), at(a0, chord / 2, 0)], [at(a0, -chord / 2, t), at(a1, -chord / 2, t), at(a1, chord / 2, t * 0.4), at(a0, chord / 2, t * 0.4)], m)
