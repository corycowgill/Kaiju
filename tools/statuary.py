"""A sculptor's workshop: the Meshy people that are in the repo already (assets/enemies/festival, assets/enemies/soldier), their rigs posed,
then dressed as a sculptor dresses a model, in clay: a field of distances over a grid into which the body, its coat, cloak and hat are put and
melted together, and out of which one closed skin is taken and thinned. No person is made up of shapes here: the figure, the face and the hands
are always one of the Meshy characters'. Horses, chairs, rifles and cloth are modelled here. Used by tools/build_dc_statues.py.

Metres, a person facing +Z, left hand at +X, feet at y 0.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import binary_dilation, gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import fast_simplification

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_vehicle_people import FEST, ROOT, Person, turn, aim  # noqa: E402

V = lambda *a: np.array(a, float)
unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))
_people = {}


def person(who):
    """1..9: the festival's; a path: another rigged character as a plain GLB."""
    if who not in _people: _people[who] = Person(FEST / f'person_0{who}_near.glb' if isinstance(who, int) else who)
    return _people[who]


def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


# ---- fields: each takes the points (n, 3), gives how far outside each is ----
def cone(a, b, r1, r2=None):
    """A limb: round at both ends, r1 thick at a and r2 at b."""
    a, b = V(*a), V(*b); r2 = r1 if r2 is None else r2; ba = b - a; L = max(1e-9, ba @ ba)
    def f(p): t = np.clip((p - a) @ ba / L, 0, 1); return np.linalg.norm(p - a - t[:, None] * ba, axis=1) - (r1 + (r2 - r1) * t)
    return f


def line(pts, radii):
    fs = [cone(pts[i], pts[i + 1], radii[i], radii[i + 1]) for i in range(len(pts) - 1)]
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), 0.012)
        return d
    return f


def egg(c, r, R=None):
    """An ellipsoid of half axes r about c, turned by R."""
    c, r = V(*c), V(*r)
    def f(p): q = p - c; q = q if R is None else q @ R; k = np.linalg.norm(q / r, axis=1); g = np.linalg.norm(q / (r * r), axis=1); return k * (k - 1) / np.maximum(1e-9, g)
    return f


def box(c, half, R=None, r=0.0):
    c, half = V(*c), V(*half) - r
    def f(p): q = p - c; q = np.abs(q if R is None else q @ R) - half; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return f


def rod(a, b, r, r2=None):
    """A cylinder with flat ends."""
    a, b = V(*a), V(*b); u = b - a; L = np.linalg.norm(u); u = u / L; r2 = r if r2 is None else r2
    def f(p): q = p - a; t = q @ u; s = np.linalg.norm(q - t[:, None] * u, axis=1) - (r + (r2 - r) * np.clip(t / L, 0, 1)); e = np.maximum(-t, t - L); return np.minimum(np.maximum(s, e), 0) + np.hypot(np.maximum(s, 0), np.maximum(e, 0))
    return f


def ring(c, axis, R, r, sx=1.0):
    c, n = V(*c), unit(axis)
    def f(p): q = p - c; t = q @ n; s = np.linalg.norm(q - t[:, None] * n, axis=1); return np.hypot(s - R, t * sx) - r
    return f


def sheet(P, thick):
    """Cloth: a grid of points P (m, n, 3), bent as they lie, so thick."""
    P = np.asarray(P, float); m, n = P.shape[:2]; from scipy.ndimage import zoom
    Q = np.stack([zoom(P[..., k], (max(1, int(60 / m)), max(1, int(60 / n))), order=3 if min(m, n) > 3 else 1) for k in range(3)], -1).reshape(-1, 3); T = cKDTree(Q)
    return lambda p: T.query(p, workers=-1)[0] - thick


class Body:
    """One of the Meshy people, posed. aims: bone -> (towards which bone, the direction); wear: bone's name begins with -> how thick its cloth lies."""
    def __init__(s, who, aims, lean=0, head=0, wear=None, floor=True, turn_head=0, lay=None, shift=(0, 0, 0), n=90000, seed=1, blur=0.010):
        w = person(who); aims = {'LeftShoulder': ('LeftArm', (1, 0.0, -0.05)), 'RightShoulder': ('RightArm', (-1, 0.0, -0.05))} | aims; P, N, at = w.pose(aims, lean, head); s.w = w; F = w.idx.reshape(-1, 3)
        if turn_head:
            k = w.name['Head']; pivot = at(k); W = sum(np.where(w.J[:, c] == w.joints.index(k), w.W[:, c], 0) for c in range(4)); R = turn([0, 1, 0], turn_head); P = P + ((P - pivot) @ R.T + pivot - P) * W[:, None]; N = N + (N @ R.T - N) * W[:, None]
        t = np.zeros(len(P)); T = np.zeros(len(w.joints)); wear = wear or {}
        for k, j in enumerate(w.joints):
            nm = w.j['nodes'][j].get('name', '').split(':')[-1]; b = nm[4:] if nm.startswith('Left') else nm[5:] if nm.startswith('Right') else nm
            T[k] = next((v for q, v in wear.items() if nm == q), next((v for q, v in wear.items() if b.startswith(q)), 0))
        for c in range(4): t += T[w.J[:, c]] * w.W[:, c]
        # (the face: what is dark in its picture lies a little deeper, so that brow, eyes and mouth are there in one colour too)
        if isinstance(who, int): t = t + relief(who) * np.where(np.isin(w.J[np.arange(len(P)), np.argmax(w.W, 1)], [k for k, j in enumerate(w.joints) if 'Head' in w.j['nodes'][j].get('name', '')]), 1, 0)
        s.dy = P[:, 1].min() if floor else 0; s.lay = np.eye(3) if lay is None else lay; s.shift = V(*shift); go = lambda p: (p - [0, s.dy, 0]) @ s.lay.T + s.shift; P, N = go(P), N @ s.lay.T; s.at = lambda b: go(at(w.name[b])[None])[0]
        rng = np.random.default_rng(seed); A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; ar = np.linalg.norm(np.cross(B - A, C - A), axis=1); i = rng.choice(len(F), n, p=ar / ar.sum()); u, v = rng.random(n), rng.random(n); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]; k = 1 - u - v; g = F[i]
        mix = lambda X: X[g[:, 0]] * k[:, None] + X[g[:, 1]] * u[:, None] + X[g[:, 2]] * v[:, None]; s.P, s.N, s.t = mix(P), mix(N), mix(t[:, None])[:, 0]; s.N /= np.maximum(1e-9, np.linalg.norm(s.N, axis=1, keepdims=True)); s.tree = cKDTree(s.P); s.blur = blur
        s.bone = w.J[g[:, 0], np.argmax(w.W[g[:, 0]], axis=1)]; s.names = [w.j['nodes'][j].get('name', '').split(':')[-1] for j in w.joints]

    def of(s, *bones):
        """The points of the skin on bones whose names contain one of these."""
        return s.P[np.isin(s.bone, [k for k, n in enumerate(s.names) if any(b in n for b in bones)])]

    def front(s, x, y, back=False):
        """How far out the clothed skin stands at (x, y), to the front."""
        q = (np.abs(s.P[:, 0] - x) < 0.02) & (np.abs(s.P[:, 1] - y) < 0.02); z = s.P[q, 2] + s.t[q] * s.N[q, 2]; return (z.min() if back else z.max()) if len(z) else 0.0

    def field(s, crease=0.0, seed=0.0):
        """crease: how deep the folds of what is worn."""
        def f(p, shape=None, h=0.01):
            d, i = s.tree.query(p, k=8, workers=-1, distance_upper_bound=0.25); out = ~np.isfinite(d[:, 0]); i = np.where(np.isfinite(d), i, 0); d = np.where(np.isfinite(d), d, 9); U = np.where(out, 0.25, d[:, 0])
            n = s.N[i]; w = np.exp(-(d / s.blur) ** 2 + (d[:, :1] / s.blur) ** 2) * np.maximum(0, np.einsum('ijk,ik->ij', n, n[:, 0])); w /= w.sum(1, keepdims=True) + 1e-12
            near = (np.einsum('ijk,ijk->ij', p[:, None] - s.P[i], n) * w).sum(1); t = (s.t[i] * w).sum(1)
            # (some of the people have a skin within the skin: what the outside air does not reach is body)
            W = U.reshape(shape); lab, _ = label(W > 0.013); air = lab == lab[0, 0, 0]; by = binary_dilation(air, iterations=int(np.ceil(0.013 / h)) + 1).ravel(); air = air.ravel(); r = np.where(U > 0.013, np.where(air, U, -U), np.where(by, np.clip(near, -U, U), -U))
            if crease: a = np.sin(p[:, 1] * 31 + p[:, 0] * 23 + 2.2 * np.sin(p[:, 2] * 17 + seed) + seed) + 0.7 * np.sin(p[:, 1] * 19 - p[:, 2] * 27 + 1.7 * np.sin(p[:, 0] * 21) + seed * 2); t = t + crease * a * np.clip(t / 0.012, 0, 1)
            return r - t
        f.hollow = True; return f


_relief = {}


def relief(who, deep=0.009):
    if who not in _relief:
        from PIL import Image; w = person(who); im = np.asarray(Image.open(FEST / f'person_0{who}.jpg').convert('L')).astype(float) / 255; a, b = gaussian_filter(im, 1.5), gaussian_filter(im, 22); d = np.clip((a - b) / 0.22, -1, 1); h, k = im.shape
        _relief[who] = deep * d[np.clip((w.uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((w.uv[:, 0] % 1 * k).astype(int), 0, k - 1)]
    return _relief[who]


def reach(who, side, to, bend, arm=True, **pose):
    """The aims that bring a wrist (or an ankle) to a place, the elbow (the knee) toward `bend`. pose: as for Body, already with the rest."""
    w = person(who); aims = {'LeftShoulder': ('LeftArm', (1, 0.0, -0.05)), 'RightShoulder': ('RightArm', (-1, 0.0, -0.05))} | pose.get('aims', {}); _, _, at = w.pose(aims, pose.get('lean', 0), pose.get('head', 0)); A, B, C = (('Arm', 'ForeArm', 'Hand') if arm else ('UpLeg', 'Leg', 'Foot')); a = at(w.name[side + A]) + V(*pose.get('shift', (0, 0, 0))); b0, c0 = (w.bind[w.name[side + k]][:3, 3] for k in (B, C)); a0 = w.bind[w.name[side + A]][:3, 3]; l1, l2 = np.linalg.norm(b0 - a0), np.linalg.norm(c0 - b0)
    d = V(*to) - a; L = min(np.linalg.norm(d), (l1 + l2) * 0.995); u = unit(d); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); y = np.sqrt(max(0, l1 * l1 - x * x)); k = V(*bend); k = unit(k - (k @ u) * u); e = a + u * x + k * y; return {side + A: (side + B, e - a), side + B: (side + C, a + u * L - e)}


def drape(P, top, hem, slack, folds=(9, 0.10), gap=None, thick=None, mid=None, seed=0.0, tight=0.05, sway=(0, 0)):
    """Cloth hung over what the points P are, from height top down to hem (a number, or a function of the angle: 0 is front, +90 deg the figure's left).
    It falls straight from whatever stands out farthest above. folds: (how many round, how deep); gap: (from, to) degrees left open; thick: a shell so thick, else filled."""
    nT, dy = 72, 0.012; low = hem if np.isscalar(hem) else min(hem(a) for a in np.linspace(-np.pi, np.pi, 72)); nY = int((top - low) / dy) + 3; mid = np.array(mid if mid is not None else np.median(P[:, [0, 2]], axis=0))
    q = P[P[:, 1] < top + 0.02]; r = np.hypot(q[:, 0] - mid[0], q[:, 2] - mid[1]); a = np.arctan2(q[:, 0] - mid[0], q[:, 2] - mid[1]); i = ((a + np.pi) / (2 * np.pi) * nT).astype(int) % nT; k = np.clip(((top - q[:, 1]) / dy).astype(int), 0, nY - 1); R = np.zeros((nY, nT)); np.maximum.at(R, (k, i), r)
    for _ in range(2): R = np.maximum(R, np.maximum(np.roll(R, 1, 1), np.roll(R, -1, 1)) * 0.985)
    R = np.maximum.accumulate(R, 0); R = np.maximum(R, tight); R = gaussian_filter(R, (1.6, 1.8), mode=('nearest', 'wrap')); y = np.arange(nY) * dy; t = np.clip(y / max(0.05, top - low), 0, 1)
    R += (slack(t) if callable(slack) else slack * t)[:, None]; th = np.linspace(-np.pi, np.pi, nT, endpoint=False); n, amp = folds
    R *= 1 + amp * (t[:, None] ** 0.8) * (0.62 * np.sin(n * th + seed + 1.3 * np.sin(2 * th + seed)) + 0.38 * np.sin((n * 1.7 // 1) * th + 2.1 * seed + t[:, None] * 1.5)); Rw = np.concatenate([R, R[:, :1]], 1)
    def f(p):
        x, z = p[:, 0] - mid[0] - sway[0] * np.clip((top - p[:, 1]) / (top - low), 0, 1) ** 1.5, p[:, 2] - mid[1] - sway[1] * np.clip((top - p[:, 1]) / (top - low), 0, 1) ** 1.5; a = np.arctan2(x, z); rho = np.hypot(x, z); rr = map_coordinates(Rw, [np.clip((top - p[:, 1]) / dy, 0, nY - 1), (a + np.pi) / (2 * np.pi) * nT], order=1); d = (rho - rr) * 0.82
        if thick: d = np.abs(d + thick / 2) - thick / 2
        h = hem if np.isscalar(hem) else hem(a); d = np.maximum(d, np.maximum(p[:, 1] - top, h - p[:, 1]))
        if gap:
            g0, g1 = np.radians(gap[0]), np.radians(gap[1]); m, w = (g0 + g1) / 2, (g1 - g0) / 2; off = np.abs((a - m + np.pi) % (2 * np.pi) - np.pi); d = np.maximum(d, (w - off) * np.maximum(rho, 0.05))
        return d
    return f


class Clay:
    def __init__(s, lo, hi, h=0.011):
        s.lo, s.h = V(*lo), h; s.n = np.ceil((V(*hi) - s.lo) / h).astype(int) + 1; g = np.meshgrid(*[s.lo[k] + np.arange(s.n[k]) * h for k in range(3)], indexing='ij'); s.p = np.stack(g, -1).reshape(-1, 3); s.d = np.full(len(s.p), 9.0)

    def put(s, f, k=0.018):
        d = f(s.p, s.n, s.h) if getattr(f, 'hollow', False) else f(s.p)
        s.d = smin(s.d, d, k); return s

    def cut(s, f, k=0.0): s.d = -smin(-s.d, f(s.p), k); return s

    def skin(s, tris, soft=0.6, fine=()):
        """fine: [(place, how far round it, how many times finer)]"""
        D = s.d.reshape(s.n).astype(np.float32); D[[0, -1]] = np.maximum(D[[0, -1]], s.h); D[:, [0, -1]] = np.maximum(D[:, [0, -1]], s.h); D[:, :, [0, -1]] = np.maximum(D[:, :, [0, -1]], s.h); D = gaussian_filter(np.clip(D, -0.2, 0.2), soft) if soft else D
        P, F, _, _ = marching_cubes(D, 0); F = F[:, ::-1]
        # (crumbs that hang on nothing are swept up)
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        e = np.vstack([F[:, [0, 1]], F[:, [1, 2]]]); _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P), len(P))), directed=False); c = np.bincount(lab[F[:, 0]]); F = F[c[lab[F[:, 0]]] > max(60, 0.004 * len(F))]
        W = P * s.h; tab = np.linspace(0, 6, 2400)
        for c, r, g in fine: # (the thinning measures there with a longer rule: the place is blown up, thinned, and let down again)
            q = W - (V(*c) - s.lo) * 1; d = np.linalg.norm(q, axis=1); m = tab + (g - 1) * r * (1 - np.exp(-tab / r)); W = V(*c) - s.lo + q * (np.interp(d, tab, m) / np.maximum(1e-9, d))[:, None]
        W, F = fast_simplification.simplify(W.astype(np.float32), F.astype(np.int32), target_count=int(tris), agg=5); W = W.astype(float)
        for c, r, g in reversed(fine): q = W - (V(*c) - s.lo); d = np.linalg.norm(q, axis=1); m = tab + (g - 1) * r * (1 - np.exp(-tab / r)); W = V(*c) - s.lo + q * (np.interp(d, m, tab) / np.maximum(1e-9, d))[:, None]
        P = W / s.h; u = np.unique(F); m = np.zeros(len(P), int); m[u] = np.arange(len(u)); P, F = P[u], m[F]
        G = np.stack(np.gradient(gaussian_filter(D, 0.8)), 0); n = np.stack([map_coordinates(G[k], P.T, order=1) for k in range(3)], 1); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); X = P * s.h + s.lo
        # (which way round: a face looks the way its corners' normals do)
        A, B, C = X[F[:, 0]], X[F[:, 1]], X[F[:, 2]]; g = np.cross(B - A, C - A); flip = np.einsum('ij,ij->i', g, n[F].mean(1)) < 0; F[flip] = F[flip][:, ::-1]; return X, n, F


def far(P, N, F, tris):
    """The same with fewer corners, each with the normal of the nearest one it had."""
    Q, G = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_count=int(tris), agg=6); u = np.unique(G); m = np.zeros(len(Q), int); m[u] = np.arange(len(u)); Q, G = Q[u], m[G]
    n = N[cKDTree(P).query(Q)[1]]; A, B, C = Q[G[:, 0]], Q[G[:, 1]], Q[G[:, 2]]; g = np.cross(B - A, C - A); a = np.zeros_like(Q); [np.add.at(a, G[:, k], g) for k in range(3)]; a /= np.maximum(1e-9, np.linalg.norm(a, axis=1, keepdims=True)); n = n * 0.4 + a * 0.6; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); return Q.astype(float), n, G


# ---- a horse ----
def horse(gait='stand', head=(0, 0)):
    """Fields of a horse, its withers about 1.6 m, facing +Z, its middle over 0; and where its back is (the seat). gait: stand, walk, rear, trot."""
    up = {'rear': 38, 'leap': 14}.get(gait, 0); piv = V(0, 1.0, -0.62); R = turn([1, 0, 0], -up); T = lambda p: tuple(R @ (V(*p) - piv) + piv); out = []; add = lambda k, *a: out.append((k(*a), 0.05))
    add(cone, T((0, 1.27, 0.38)), T((0, 1.24, -0.12)), 0.285, 0.30); add(cone, T((0, 1.24, -0.12)), T((0, 1.29, -0.55)), 0.30, 0.285); add(cone, T((0, 1.12, 0.52)), T((0, 1.32, 0.42)), 0.235, 0.22) # barrel, croup, breast
    out.append((cone(T((0, 1.44, 0.12)), T((0, 1.46, 0.40)), 0.12, 0.14), 0.12)); n0, n1 = T((0, 1.38, 0.52)), T((0, 1.72, 0.82 + head[0])); n2 = T((0, 1.96 + head[1], 0.98 + head[0])); out.append((line([n0, n1, n2], [0.235, 0.17, 0.125]), 0.09)) # neck
    m = T((0, 1.66 + head[1] * 0.7, 1.26 + head[0])); h = lambda t, x=0, y=0: tuple(V(*n2) * (1 - t) + V(*m) * t + R @ V(x, y, 0)); out.append((line([h(0), h(0.45), h(1.0)], [0.125, 0.10, 0.075]), 0.03)); out.append((egg(h(0.18, 0, -0.03), (0.08, 0.13, 0.12)), 0.03))
    for s in (-1, 1): out.append((cone(h(-0.12, s * 0.055, 0.07), h(-0.24, s * 0.065, 0.20), 0.032, 0.008), 0.012))
    out.append((line([T((0, 1.62, 0.44)), T((0, 1.92, 0.76 + head[0])), h(-0.18, 0, 0.08), h(0.12, 0, 0.09)], [0.035, 0.045, 0.045, 0.02]), 0.02)) # mane
    tail = {'rear': [(0, 1.36, -0.82), (0, 1.22, -1.06), (0, 0.72, -1.16), (0, 0.2, -1.1)], 'trot': [(0, 1.42, -0.80), (0, 1.40, -1.04), (0, 0.95, -1.22), (0, 0.6, -1.24)]}.get(gait, [(0, 1.42, -0.80), (0, 1.33, -0.96), (0, 0.85, -1.0), (0, 0.5, -0.98)]); out.append((line([T(tail[0])] + tail[1:] if up else tail, [0.05, 0.085, 0.10, 0.03]), 0.02))
    # legs: [shoulder or hip, elbow or stifle, knee or hock, fetlock, hoof]
    F0 = [(0.14, 1.12, 0.44), (0.15, 0.96, 0.42), (0.14, 0.56, 0.45), (0.14, 0.18, 0.44), (0.14, 0.05, 0.49)]; H0 = [(0.15, 1.18, -0.56), (0.16, 0.92, -0.46), (0.15, 0.58, -0.70), (0.15, 0.20, -0.68), (0.15, 0.05, -0.62)]
    up1 = [(0.14, 1.12, 0.46), (0.15, 0.98, 0.52), (0.14, 0.80, 0.86), (0.14, 0.44, 0.76), (0.14, 0.33, 0.70)]; back1 = [(0.14, 1.12, 0.44), (0.15, 0.95, 0.38), (0.14, 0.56, 0.30), (0.14, 0.20, 0.12), (0.14, 0.06, 0.14)]; hs = [(0.15, 1.18, -0.56), (0.16, 0.92, -0.42), (0.15, 0.57, -0.52), (0.15, 0.20, -0.42), (0.15, 0.05, -0.34)]; hb = [(0.15, 1.18, -0.56), (0.16, 0.92, -0.52), (0.15, 0.60, -0.86), (0.15, 0.24, -0.98), (0.15, 0.09, -0.98)]
    fold = [(0.14, 1.12, 0.46), (0.15, 1.00, 0.56), (0.14, 0.92, 0.94), (0.14, 0.60, 0.86), (0.14, 0.50, 0.76)]; fold2 = [(0.14, 1.12, 0.46), (0.15, 0.96, 0.58), (0.14, 0.72, 0.90), (0.14, 0.42, 0.72), (0.14, 0.34, 0.62)]
    sets = {'stand': (F0, F0, H0, H0), 'walk': (up1, F0, hs, hb), 'trot': (up1, back1, hb, hs), 'rear': (fold, fold2, None, None), 'leap': (fold, fold2, H0, hb)}[gait]; rear = [(0.15, 1.18, -0.56), (0.17, 0.93, -0.28), (0.17, 0.52, -0.56), (0.17, 0.18, -0.44), (0.17, 0.05, -0.36)]
    for s, fore, hind in ((1, sets[0], sets[2]), (-1, sets[1], sets[3])):
        g = lambda P: [(x * s, y, z) for x, y, z in P]; fp = [T(p) for p in g(fore)] if up else g(fore); hp = g(hind or rear)
        if up: hp[0] = T(hp[0])
        out.append((line(fp, [0.15, 0.115, 0.068, 0.048, 0.055]), 0.03)); out.append((cone(fp[4], tuple(V(*fp[4]) + (V(*fp[4]) - V(*fp[3])) * 0.12 + V(0, -0.0, 0)), 0.055, 0.062), 0.01))
        out.append((line(hp, [0.235, 0.15, 0.075, 0.05, 0.055]), 0.03)); out.append((cone(hp[4], tuple(V(*hp[4]) + V(0, -0.02, 0.01)), 0.055, 0.062), 0.01))
    return out, T((0, 1.57, 0.06)), R


# ---- the file ----
def octa(n):
    n = n / np.maximum(1e-9, np.abs(n).sum(1, keepdims=True)); e = n[:, :2].copy(); b = n[:, 2] < 0; e[b] = (1 - np.abs(n[b][:, [1, 0]])) * np.where(n[b][:, :2] >= 0, 1, -1); return np.round(np.clip(e, -1, 1) * 127).astype('i1')


def pack(path, figures):
    """figures: name -> [(P, N, F), lighter ..], to one file: 'STAT', the head's length, the head (JSON), then for each its corners (int16, tenths of a millimetre times its unit), normals (int8 octahedral), triangles (uint16)."""
    head, body, at = {}, [], 0
    for name, lods in figures.items():
        head[name] = []
        for P, N, F in lods:
            u = max(1e-4, np.abs(P).max() / 32000); a = np.round(P / u).astype('<i2').tobytes() + octa(N).tobytes(); a += b'\0' * (len(a) % 2); a += F.astype('<u2').tobytes(); a += b'\0' * (-len(a) % 4); head[name].append([at, len(P), len(F), round(u, 9), round(float(P[:, 1].max()), 3)]); body.append(a); at += len(a)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); Path(path).write_bytes(b'STAT' + struct.pack('<I', len(h)) + h + b''.join(body))
