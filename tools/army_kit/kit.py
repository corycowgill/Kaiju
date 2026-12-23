"""What the army's vehicles are put together from (tools/army_kit/build.py bakes them).

Metres, and three ways: x to the side, f forward, z up. A Model has parts (hull, turret, gun, rotor_main...), each with the
point it turns about and the part it sits on. What is added to a part is in the light model the game draws; what is added
with hi=True (bolts, slats, hatch rims, words) is only in the detailed one its pictures are taken from.

Running gear: a track is a belt of links and wheels that look the same every twelfth of a turn, so the game shows it moving
with one shape key a side: at 1 every link stands where the next one was, and every wheel has turned one twelfth.
"""
import math
from collections import namedtuple

import numpy as np

Poly = namedtuple('Poly', 'pts mat src key')   # src: the polygon whose picture it takes (a copy). key: (name, pts at 1)
V = lambda *a: np.array(a, float)


def unit(a):
    n = np.linalg.norm(a)
    return a / n if n > 1e-9 else a


class Part:
    def __init__(self, model, name, pivot=(0, 0, 0), parent=None):
        self.model, self.name, self.pivot, self.parent = model, name, V(*pivot), parent
        self.solids, self.floats, self.texts, self.ends = [], [], [], {}

    # --- solids. Each is a closed shell of its own (build.py turns its faces outward)
    def solid(self, faces, mat, hi=False, src=None, key=None):
        """faces: lists of points, or (points, material)."""
        S = []
        for i, f in enumerate(faces):
            pts, m = f if isinstance(f, tuple) else (f, mat)
            S.append(Poly([V(*p) for p in pts], m, (src, i) if src is not None else None, None))
        (self.floats if hi else self.solids).append(S)
        return S

    def hexa(self, lo, up, mat, skip='', **k):
        """Eight corners: four below (in order round), four above them. skip: D below, U above, 0-3 the sides."""
        F = [] if 'D' in skip else [lo[::-1]]
        F += [] if 'U' in skip else [up]
        F += [[lo[i], lo[(i + 1) % 4], up[(i + 1) % 4], up[i]] for i in range(4) if str(i) not in skip]
        return self.solid(F, mat, **k)

    def box(self, x0, x1, f0, f1, z0, z1, mat, skip='', dx=0.0, df=0.0, df0=None, **k):
        """dx, df: how much narrower and shorter it is at the top on each side (df0: at the back, if not the same).
        Sides: 0 back, 1 the x1 side, 2 front, 3 the x0 side."""
        d0 = df if df0 is None else df0
        lo = [(x0, f0, z0), (x1, f0, z0), (x1, f1, z0), (x0, f1, z0)]
        up = [(x0 + dx, f0 + d0, z1), (x1 - dx, f0 + d0, z1), (x1 - dx, f1 - df, z1), (x0 + dx, f1 - df, z1)]
        return self.hexa(lo, up, mat, skip, **k)

    def prof(self, pts, x0, x1, mat, lean=None, skip='', **k):
        """A side view (f, z), as thick as from x0 to x1. lean: (from this height, the sides come in by this much a metre).
        skip: numbers of the edges to leave open, L or R for the ends."""
        inn = (lambda z: max(0, z - lean[0]) * lean[1]) if lean else (lambda z: 0)
        a = [(x0 + inn(z), f, z) for f, z in pts]
        b = [(x1 - inn(z), f, z) for f, z in pts]
        n, drop = len(pts), skip.split()
        F = [[a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]] for i in range(n) if str(i) not in drop]
        F += ([] if 'L' in drop else [a]) + ([] if 'R' in drop else [b[::-1]])
        return self.solid(F, mat, **k)

    def loft(self, rings, mat, caps=True, **k):
        """Rings of the same number of points, one after another."""
        n = len(rings[0])
        F = [[r[i], r[(i + 1) % n], q[(i + 1) % n], q[i]] for r, q in zip(rings, rings[1:]) for i in range(n)]
        if caps:
            F += [rings[0][::-1], rings[-1]]
        return self.solid(F, mat, **k)

    def cyl(self, p, q, r, mat, n=12, r1=None, caps='01', turn=0.0, cap=None, **k):
        """From p to q. caps: which ends are closed. cap: what the ends are made of."""
        p, q = V(*p), V(*q)
        ax = unit(q - p)
        u = unit(np.cross(ax, V(0, 0, 1) if abs(ax[2]) < 0.9 else V(1, 0, 0)))
        w = np.cross(ax, u)
        r1 = r if r1 is None else r1
        ring = lambda c, R: [c + (u * math.cos(turn + i / n * math.tau) + w * math.sin(turn + i / n * math.tau)) * R for i in range(n)]
        a, b = ring(p, r), ring(q, r1)
        F = [[a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]] for i in range(n)]
        if '0' in caps and r > 1e-4:
            F.append((a[::-1], cap or mat))
        if '1' in caps and r1 > 1e-4:
            F.append((b, cap or mat))
        return self.solid(F, mat, **k)

    def tube(self, pts, r, mat, n=6, **k):
        """A bent bar through these points."""
        for p, q in zip(pts, pts[1:]):
            self.cyl(p, q, r, mat, n=n, **k)

    def turned(self, p, axis, rings, mat, n=12, src=None, mats=None, caps='01', **k):
        """Turned on a lathe: rings (along the axis, radius) from p."""
        p, ax = V(*p), unit(V(*axis))
        u = unit(np.cross(ax, V(0, 0, 1) if abs(ax[2]) < 0.9 else V(1, 0, 0)))
        w = np.cross(ax, u)
        R = [[p + ax * s + (u * math.cos(i / n * math.tau) + w * math.sin(i / n * math.tau)) * r for i in range(n)] for s, r in rings]
        F = [([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], mats[j] if mats else mat) for j, (a, b) in enumerate(zip(R, R[1:])) for i in range(n)]
        if '0' in caps:
            F.append((R[0][::-1], mats[0] if mats else mat))
        if '1' in caps:
            F.append((R[-1], mats[-1] if mats else mat))
        return self.solid(F, mat, src=src, **k)

    # --- what is only in the picture
    def bolts(self, pts, n, r=0.022, h=0.015, mat='paint'):
        n = unit(V(*n))
        for p in pts:
            self.cyl(V(*p) - n * 0.005, V(*p) + n * h, r, mat, n=6, hi=True)

    def slab(self, c, n, up, w, h, t, mat, sink=0.006):
        """A thin plate on a face: middle, which way it faces, which way is up on it, width, height, thickness."""
        c, n, up = V(*c), unit(V(*n)), V(*up)
        up = unit(up - n * np.dot(up, n))
        s = np.cross(up, n)
        P = [c + s * a * w / 2 + up * b * h / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.hexa([p - n * sink for p in P], [p + n * t for p in P], mat, hi=True)

    def grille(self, c, n, up, w, h, slats, mat='black', bar='paint', across=False):
        """Slats over a dark opening."""
        self.slab(c, n, up, w, h, 0.004, mat)
        c, n, up = V(*c), unit(V(*n)), V(*up)
        up = unit(up - n * np.dot(up, n))
        s = np.cross(up, n)
        d, span, e = (up, h, s) if not across else (s, w, up)
        for i in range(slats):
            q = c + d * span * ((i + 0.5) / slats - 0.5)
            a, b = (w, span / slats * 0.5) if not across else (span / slats * 0.5, h)
            self.slab(q, n, up, a, b, 0.03, bar)
        for k in (-1, 1):
            self.slab(c + s * k * (w / 2 + 0.02), n, up, 0.05, h + 0.09, 0.035, bar)
            self.slab(c + up * k * (h / 2 + 0.02), n, up, w + 0.09, 0.05, 0.035, bar)

    def seam(self, a, b, n, w=0.018, mat='gap'):
        """The dark line between two plates."""
        a, b, n = V(*a), V(*b), unit(V(*n))
        d = unit(b - a)
        s = np.cross(d, n) * w / 2
        self.hexa([a - s - n * 0.01, a + s - n * 0.01, b + s - n * 0.01, b - s - n * 0.01], [a - s + n * 0.003, a + s + n * 0.003, b + s + n * 0.003, b - s + n * 0.003], mat, hi=True)

    def star(self, c, n, up, r, mat='white', disc=None, sink=0.05, t=0.02):
        """A five-pointed star, on a disc if that has a material."""
        c, n, up = V(*c), unit(V(*n)), V(*up)
        up = unit(up - n * np.dot(up, n))
        s = np.cross(up, n)
        if disc:
            self.cyl(c - n * sink, c + n * t * 0.5, r * 1.3, disc, n=24, hi=True)
        P = [c + (s * math.sin(k * math.pi / 5) + up * math.cos(k * math.pi / 5)) * (r if k % 2 == 0 else r * 0.4) for k in range(10)]
        for k in range(1, 10, 2):   # five points and the middle, so that every face is a plain one
            q = [P[k], P[(k + 1) % 10], P[(k + 2) % 10]]
            self.solid([[p - n * sink for p in q][::-1], [p + n * t for p in q]] + [[q[i] - n * sink, q[(i + 1) % 3] - n * sink, q[(i + 1) % 3] + n * t, q[i] + n * t] for i in range(3)], mat, hi=True)
        q = [P[k] for k in range(1, 10, 2)]
        self.solid([[p - n * sink for p in q][::-1], [p + n * t for p in q]] + [[q[i] - n * sink, q[(i + 1) % 5] - n * sink, q[(i + 1) % 5] + n * t, q[i] + n * t] for i in range(5)], mat, hi=True)

    def text(self, c, n, up, size, words, mat='white', width=None):
        self.texts.append((V(*c), unit(V(*n)), V(*up), size, words, mat, width))

    def end(self, name, p):
        """A point the game asks for by name (a muzzle, an exhaust)."""
        self.ends[name] = V(*p)


class Model:
    """colours: camo (three), spare (a plain colour), glow (what shines), wear, dust (0 to 1), panel: metres between seams."""

    def __init__(self, name, camo, spare, glow=(1.0, 0.35, 0.1), wear=0.5, dust=0.6, scale=1.0, sheet=1024, dust_top=1.3, dust_colour='#7a6a52', rough=0.72, metal=0.12, blotch=0.55):
        self.name, self.camo, self.spare, self.glow, self.wear, self.dust, self.sheet, self.scale = name, camo, spare, glow, wear, dust, sheet, scale
        self.dust_top, self.dust_colour, self.rough, self.metal, self.blotch = dust_top, dust_colour, rough, metal, blotch
        self.parts, self._protos, self.keys = {}, {}, []

    def part(self, name, pivot=(0, 0, 0), parent=None):
        p = self.parts[name] = Part(self, name, pivot, parent)
        return p

    # --- running gear
    def _copy(self, part, kind, faces, mat, key=None, moved=None):
        """A piece there are many of: the first is unwrapped and painted, the others take its picture. moved: the same faces
        where they are when the shape key `key` is at 1."""
        first = kind not in self._protos
        S = part.solid(faces, mat, src=None if first else kind)
        if first:
            self._protos[kind] = (part.name, len(part.solids) - 1)
        if key:
            if key not in self.keys:
                self.keys.append(key)
            part.solids[-1] = [p._replace(key=(key, [V(*q) for q in (m[0] if isinstance(m, tuple) else m)])) for p, m in zip(S, moved)]

    def wheel(self, part, x, f, z, r, w, side, key, kind='wheel', n=12, tyre=0.2, spokes=False):
        """A wheel on the outside of side (+1 or -1): rubber round a dished rim, the same every 1/n of a turn."""
        def at(turn):
            # (its own polygons, so that copies have them in the same order whichever side they are on)
            def P(s, R, i):
                a = turn + i / n * math.tau
                return (x + side * s, f + math.cos(a) * R, z + math.sin(a) * R)
            ri = r * (1 - tyre)
            rows = [(-w / 2, r, 'rubber'), (w / 2, r, 'rubber'), (w / 2, ri, 'paint2'), (w / 2 - 0.09 * r / 0.36, ri * 0.86, 'paint2'), (w / 2 - 0.07 * r / 0.36, ri * 0.4, 'paint2'), (w / 2 + 0.02, ri * 0.34, 'steel')]
            F = []
            for (s0, r0, m), (s1, r1, _) in zip(rows, rows[1:]):
                for i in range(n):
                    mm = 'black' if spokes and s0 == rows[3][0] and i % 2 else m
                    F.append(([P(s0, r0, i), P(s0, r0, i + 1), P(s1, r1, i + 1), P(s1, r1, i)], mm))
            F.append(([P(rows[-1][0], rows[-1][1], i) for i in range(n)], 'steel'))
            return F
        # (two dark spokes of twelve would not look the same a twelfth on: every other one, so the key goes two steps)
        step = math.tau / n
        self._copy(part, kind, at(0), 'rubber', key, at(-step * (2 if spokes else 1)))

    def track(self, part, x, w, side, key, wheels, thick=0.075, pitch=0.19, kind='link'):
        """A belt round these wheels [(f, z, radius)], and the wheels. pitch: a link's length, near enough."""
        pts = []
        for f, z, R in wheels:
            pts += [(f + math.cos(a / 40 * math.tau) * (R + thick / 2), z + math.sin(a / 40 * math.tau) * (R + thick / 2)) for a in range(40)]
        # the convex hull of them, and then even steps along it
        pts = sorted(set((round(a, 5), round(b, 5)) for a, b in pts))
        cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
        half = []
        for seq in (pts, pts[::-1]):
            h = []
            for p in seq:
                while len(h) > 1 and cross(h[-2], h[-1], p) <= 0:
                    h.pop()
                h.append(p)
            half.append(h[:-1])
        loop = np.array(half[0] + half[1])
        seg = np.roll(loop, -1, 0) - loop
        L = np.concatenate([[0], np.cumsum(np.hypot(seg[:, 0], seg[:, 1]))])
        N = max(8, round(L[-1] / pitch))
        step = L[-1] / N

        def along(s):
            s %= L[-1]
            i = int(np.searchsorted(L, s, 'right') - 1) % len(loop)
            return loop[i] + seg[i] * ((s - L[i]) / max(1e-9, L[i + 1] - L[i]))

        def link(s):
            a, b = along(s - step * 0.46), along(s + step * 0.46)
            d = (b - a) / np.hypot(*(b - a))
            o = np.array([d[1], -d[0]])   # (outward: the belt runs with the inside on its left)
            c = []
            for q, e in ((a, 1), (b, 1), (b, -1), (a, -1)):
                g = q + o * e * thick / 2
                c.append(g)
            rib = [a + (b - a) * t + o * (thick / 2 + (0.035 if h else 0)) for t, h in ((0.3, 0), (0.38, 1), (0.62, 1), (0.7, 0))]
            x0, x1 = x - w / 2, x + w / 2
            A = lambda p, X: (X, p[0], p[1])
            F = [[A(c[0], x0), A(rib[0], x0), A(rib[0], x1), A(c[0], x1)], [A(rib[0], x0), A(rib[1], x0), A(rib[1], x1), A(rib[0], x1)], [A(rib[1], x0), A(rib[2], x0), A(rib[2], x1), A(rib[1], x1)],
                 [A(rib[2], x0), A(rib[3], x0), A(rib[3], x1), A(rib[2], x1)], [A(rib[3], x0), A(c[1], x0), A(c[1], x1), A(rib[3], x1)]]
            F += [[A(c[1], x0), A(c[2], x0), A(c[2], x1), A(c[1], x1)], [A(c[3], x0), A(c[0], x0), A(c[0], x1), A(c[3], x1)], [A(c[2], x0), A(c[3], x0), A(c[3], x1), A(c[2], x1)]]
            X = x1 if side > 0 else x0   # (its inner end is never seen)
            F.append([A(c[0], X), A(rib[0], X), A(rib[1], X), A(rib[2], X), A(rib[3], X), A(c[1], X), A(c[2], X), A(c[3], X)])
            return F
        way = -1   # (going forward the belt runs back along the ground)
        for i in range(N):
            self._copy(part, kind, link(i * step), 'steel', key, link(i * step + way * step * 1.0))
        return step
