"""Soldier Field as it stands, from its survey (tools/data/soldier_field_survey.json): the west stand on its raking columns, the
glass ribbon round the other three sides, the 1924 horseshoe with its two colonnades. Every curve and height is measured.

  python tools/build_soldier_field.py <outdir> [--check points.npz]

writes soldier_field.glb, soldier_field_lod1.glb, m/soldier_field.glb, m/soldier_field_lod1.glb (raw). Then copy them under
assets/ and run optimize_assets, make_ktx2_assets and make_asset_manifest. --check: how far the model is from the scan.
Metres: e(ast), n(orth), z over the street. The game's ground is flat, so the field, 2.8 m under the street, is lifted to it and
the first rows with it (up()). Needs numpy, scipy, shapely 2.1, Pillow."""
import io, json, math, os, struct, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon, Point, LineString
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
D = json.load(open(f'{HERE}/data/soldier_field_survey.json', encoding='utf8')); CV = {int(k): v for k, v in D['curves'].items()}
C = np.array([333., -1512.]); rad = math.radians
ORIGIN, ROT = (67.3 / .2, -305.2 / .2), -1.497 # (the landmark's place in chicago_layout.json)
def curve(pts):
    """A smooth function of the angle through {angle: value}; angles may run past 360."""
    k = sorted(pts); return PchipInterpolator(k, [pts[a] for a in k], extrapolate=True)
def pick(key, i, lo, hi, keep=lambda v: True, wild=1.6):
    """Column i of a deck from the survey between two angles, readings that jump out of line left out."""
    q = {}
    for T in range(lo, hi + 1, 4):
        v = CV[T % 360].get(key)
        if v and keep(v): q[T] = v[i]
    k = sorted(q); out = {}
    for a in k:
        near = [b for b in k if 0 < abs(b - a) <= 12]
        if len(near) >= 2:
            f = np.polyfit([b - a for b in near], [q[b] for b in near], min(2, len(near) - 1))
            if abs(f[-1] - q[a]) > wild: continue
        out[a] = q[a]
    return curve(out)
P2 = lambda T, r: (C[0] + r * math.cos(rad(T)), C[1] + r * math.sin(rad(T)))
FIELD = .7 # (clear of the city's lawns, which run on under the stadium)
up = lambda z: z if z >= 5 else FIELD + (z + 2.8) * ((5 - FIELD) / 7.8)

# ---- the curves ----
low0, low1 = pick('low', 0, -20, 380), pick('low', 2, -20, 380, lambda v: v[3] > .9)
lowz = pick('low', 3, -20, 380, lambda v: v[3] > .9, .8)
wm0 = pick('wm', 0, 128, 240, lambda v: v[1] < 11.4); wm1 = pick('wm', 2, 128, 240, lambda v: 17.3 < v[3] < 17.9)
wu0 = pick('wu', 0, 124, 244, lambda v: v[1] > 20.4); wu35 = pick('wu', 2, 124, 244, lambda v: 34.3 < v[3] < 35.7)
em0, em1 = pick('em', 0, 312, 412, lambda v: v[3] > 7.1), pick('em', 2, 312, 412, lambda v: v[3] > 7.1)
ec0 = pick('ec', 0, 312, 412); ecS = pick('ec', 2, 312, 412, lambda v: v[3] > 18.9)
ne0 = pick('ne', 0, 64, 124); se0 = pick('se', 0, 244, 304)
ra, rb = pick('roof', 0, 264, 432), pick('roof', 2, 264, 432)
rz = curve({248: 31, 264: 31, 268: 31.8, 272: 32.8, 276: 33.4, 280: 34.2, 284: 34.6, 288: 35.2, 292: 35.9, 296: 36.5, 300: 37.1, 304: 37.6, 308: 38.1, 312: 38.6, 320: 39.1, 328: 39.5, 336: 39.8, 348: 40.1, 360: 40.1, 372: 40, 384: 39.7, 396: 39.3, 404: 38.9, 412: 38.5, 416: 38.2, 420: 37.8, 424: 37.2, 428: 36.8, 432: 36.3, 436: 36})
_w = Polygon(D['west']).buffer(0)
def ray(g, T):
    x = LineString([tuple(C), P2(T, 400)]).intersection(g.exterior); return max(math.dist(C, q.coords[0]) for q in getattr(x, 'geoms', [x]))
_rw = curve({T: ray(_w, T) for T in range(120, 250, 5)}); rim = lambda T: float(_rw(min(247, max(121, T)))) + .3
cutN, cutS = (lambda n: 283.2 - (n + 1398) * .025), (lambda n: 295.6 - (n + 1575) * .072)  # where the west stand is cut off, north and south
ist = curve({246: 128, 252: 131, 256: 134, 264: 138, 272: 140, 280: 141, 288: 140, 296: 136, 304: 132, 312: 125.5, 320: 118.5, 328: 111})  # the terraces' foot
zb = curve({248: 21, 270: 20, 290: 19.5, 305: 18, 318: 14.5, 330: 13.6, 360: 13.6, 396: 13.6, 410: 15.5, 420: 18.5, 432: 21})  # the ribbon's lower edge

hold = lambda t: min(246, max(122, t)) # (the stand's tips keep their last measured section)

# ---- pictures ----
def font(px):
    for f in ('C:/Windows/Fonts/georgiab.ttf', 'DejaVuSerif-Bold.ttf'):
        try: return ImageFont.truetype(f, px)
        except OSError: pass
    return ImageFont.load_default()
rng = np.random.default_rng(7)
def turf(W=1024):
    """The field with its margins, 134 x 74 m, and under it a strip for the lettering over the south gate."""
    s = W / 134; H = int(74 * s); im = Image.new('RGB', (W, H + 72), (58, 104, 48)); d = ImageDraw.Draw(im); x0, y0 = (W - 109.73 * s) / 2, (H - 48.77 * s) / 2; Y = lambda y: x0 + y * .9144 * s
    for k in range(-2, 26): d.rectangle([Y(k * 5), 0, Y(k * 5 + 5), H], fill=((62, 112, 50) if k % 2 else (52, 97, 44)))
    d.rectangle([x0 - 6, y0 - 6, W - x0 + 6, H - y0 + 6], outline=(236, 238, 234), width=6)
    for k in range(2, 23): d.line([Y(k * 5), y0, Y(k * 5), H - y0], fill=(232, 236, 230), width=2 if k not in (2, 22) else 4)
    for k in range(10, 111):
        for y in (y0 + 1, y0 + 48.77 * s * .443, y0 + 48.77 * s * .557, H - y0 - 5): d.line([Y(k), y - 2, Y(k), y + 3], fill=(222, 228, 220), width=1)
    f = font(int(4.4 * s))
    for i, t in enumerate((10, 20, 30, 40, 50, 40, 30, 20, 10)):
        for flip in (0, 1):
            g = Image.new('L', (int(9 * s), int(5.4 * s))); ImageDraw.Draw(g).text((g.width / 2, g.height / 2), f'{t // 10} {t % 10}', font=f, fill=235, anchor='mm')
            if flip: g = g.rotate(180)
            im.paste((230, 234, 228), (int(Y(20 + i * 10) - g.width / 2), int((y0 + 8 * s) if flip else (H - y0 - 8 * s - g.height))), g)
    F = font(int(7 * s))
    for x, t, a in ((Y(5), 'CHICAGO', 90), (Y(115), 'BEARS', -90)):
        g = Image.new('L', (int(46 * s), int(8.4 * s))); ImageDraw.Draw(g).text((g.width / 2, g.height / 2), t, font=F, fill=255, anchor='mm'); b = Image.new('L', g.size); ImageDraw.Draw(b).text((g.width / 2, g.height / 2), t, font=F, fill=255, anchor='mm', stroke_width=3)
        g, b = g.rotate(a, expand=True), b.rotate(a, expand=True); at = (int(x - g.width / 2), int(H / 2 - g.height / 2)); im.paste((22, 30, 56), at, b); im.paste((206, 92, 38), at, g)
    d.rectangle([0, H, W, H + 72], fill=(206, 203, 194)); d.text((W * .25, H + 36), 'SOLDIER FIELD', font=font(52), fill=(44, 44, 46), anchor='mm'); return im, H / (H + 72)
def seats():
    a = np.zeros((128, 256, 3)); a[:] = (150, 148, 142)
    for r in range(8):
        y = r * 16
        for x in range(26, 256, 6): a[y + 4:y + 14, x:x + 5] = np.array((38, 48, 74)) * rng.uniform(.82, 1.16)
        a[y:y + 4, 26:] = (92, 94, 100); a[y:y + 16, :26] = (184, 180, 170); a[y + 8:y + 10, :26] = (150, 147, 140)
    return Image.fromarray(a.clip(0, 255).astype('uint8'))
def glass():
    """Upper half: one storey of the ribbon (a dark row of windows, two pale ones, white fins). Lower half: the west stand's green glass."""
    a = np.zeros((256, 256, 3)); L, Dk = np.array((150, 188, 192.)), np.array((44, 62, 74.))
    for i in range(4):
        x = slice(i * 64, i * 64 + 64); t = rng.uniform(.93, 1.06); a[0:44, x] = L * t; a[44:86, x] = Dk * t; a[86:128, x] = L * 1.05 * t
        for r in range(3): a[128 + r * 43:min(256, 171 + r * 43), x] = np.array((62, 84, 84.)) * rng.uniform(.8, 1.2)
        a[:, i * 64:i * 64 + 2] = (206, 214, 214)
    for y in (0, 42, 84): a[y:y + 3] = (226, 231, 230)
    a[126:128] = (228, 232, 231)
    for y in (171, 214): a[y:y + 2] = (150, 160, 158)
    return Image.fromarray(a.clip(0, 255).astype('uint8'))
def skin():
    a = np.zeros((256, 256, 3)); a[:] = (139, 136, 129)
    for y in range(0, 256, 16): a[y:y + 16] *= rng.uniform(.93, 1.07); a[y:y + 2] = (96, 94, 90)
    for x in range(0, 256, 64): a[:, x:x + 64] *= rng.uniform(.96, 1.04); a[:, x:x + 2] = (108, 106, 102)
    return Image.fromarray(a.clip(0, 255).astype('uint8'))
PAL = dict(deck=(166, 176, 190), concrete=(188, 184, 174), tile=(152, 66, 48), door=(98, 128, 104), window=(38, 44, 46), steel=(222, 226, 228), navy=(30, 38, 62), black=(20, 22, 26), grass=(84, 112, 56),
           red=(170, 38, 44), white=(236, 236, 234), blue=(38, 50, 96), roof=(226, 226, 222), tar=(74, 72, 72), brick=(132, 72, 58), screen=(30, 40, 66), lamp=(250, 248, 236), soffit=(172, 176, 178), shade=(58, 60, 64))
ROUGH = dict(window=.25, screen=.3, steel=.45, black=.5); GLOW = dict(screen=(46, 66, 120), lamp=(255, 244, 214))
KEYS = list(PAL)
def palette():
    b, o, m = (Image.new('RGB', (128, 128), c) for c in ((0, 0, 0), (255, 200, 0), (0, 0, 0)))
    for i, k in enumerate(KEYS):
        q = [i % 8 * 16, i // 8 * 16, i % 8 * 16 + 15, i // 8 * 16 + 15]
        for im, c in ((b, PAL[k]), (o, (255, int(255 * ROUGH.get(k, .85)), 0)), (m, GLOW.get(k, (0, 0, 0)))): ImageDraw.Draw(im).rectangle(q, fill=c)
    return b, o, m
TV = turf()[1]

class Mesh:
    def __init__(s, lod): s.m = {k: ([], []) for k in ('turf', 'seat', 'glass', 'lime', 'skin', 'pal')}; s.lod = lod; s.clip = None
    def tri(s, mat, p, uv):
        if s.clip:
            for q, u in cut(p, uv, s.clip): s.m[mat][0].append(q); s.m[mat][1].append(u)
        else: s.m[mat][0].append(p); s.m[mat][1].append(uv)
    def quad(s, mat, a, b, c, d, uv=((0, 0), (1, 0), (1, 1), (0, 1)), out=None):
        """a b c d round the face; out: a direction it should look (its winding is turned to it)."""
        if out is not None:
            n = np.cross(np.subtract(b, a), np.subtract(d, a)) + np.cross(np.subtract(d, c), np.subtract(b, c))
            if np.dot(n, out) < 0: b, d = d, b; uv = (uv[0], uv[3], uv[2], uv[1])
        s.tri(mat, (a, b, c), (uv[0], uv[1], uv[2])); s.tri(mat, (a, c, d), (uv[0], uv[2], uv[3]))
    def col(s, k): i = KEYS.index(k); u = ((i % 8 * 16 + 8) / 128, (i // 8 * 16 + 8) / 128); return (u, u, u, u)
    def face(s, k, a, b, c, d, out=None):
        """A flat face: k a palette colour, or lime (its courses in metres)."""
        if k == 'lime':
            w, h = math.dist(a, b) / 5.2, math.dist(a, d) / 5.2; z = a[2] / 5.2; s.quad('lime', a, b, c, d, ((0, -z), (w, -z), (w, -z - h), (0, -z - h)), out)
        else: s.quad('pal', a, b, c, d, s.col(k), out)
    def loft(s, k, lo, hi, out, uv=None):
        """Between two lines of points; out: a direction, or 1 / -1: away from the middle or to it."""
        for i in range(len(lo) - 1):
            a, b, c, d = lo[i], lo[i + 1], hi[i + 1], hi[i]; mx, my = (a[0] + b[0]) / 2 - C[0], (a[1] + b[1]) / 2 - C[1]; o = out if isinstance(out, tuple) else (mx * out, my * out, 0)
            if uv: s.quad(k, a, b, c, d, uv(i), o)
            else: s.face(k, a, b, c, d, o)
    def flat(s, k, poly, z, scale=5.2):
        for g in getattr(poly, 'geoms', [poly]):
            if g.is_empty or g.geom_type != 'Polygon': continue
            for t in constrained_delaunay_triangles(g).geoms:
                q = list(t.exterior.coords)[:3]
                if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0: q = q[::-1]
                p = tuple((x, y, z) for x, y in q); s.tri('lime' if k == 'lime' else 'pal', p, tuple((x / scale, y / scale) for x, y in q) if k == 'lime' else s.col(k)[:3])
    def box(s, k, c, ax, w, d, z0, z1, top=None, bottom=False):
        """Centre (e, n), ax the direction of its width."""
        ax = np.array(ax) / math.hypot(*ax); ay = np.array((-ax[1], ax[0])); q = [np.array(c) + ax * w / 2 * i + ay * d / 2 * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(4):
            a, b = q[i], q[(i + 1) % 4]; m = (a + b) / 2 - np.array(c); s.face(k, (*a, z0), (*b, z0), (*b, z1), (*a, z1), (*m, 0))
        s.face(top or k, *[(*p, z1) for p in q], (0, 0, 1))
        if bottom: s.face(k, *[(*p, z0) for p in q], (0, 0, -1))
    def beam(s, k, a, b, w):
        a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d); x = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); x /= np.linalg.norm(x); y = np.cross(d, x)
        n = 4 if s.lod == 0 else 3; r = [(x * math.cos(t) + y * math.sin(t)) * w * .65 for t in (2 * math.pi * i / n + .785 for i in range(n))]
        for i in range(n): p, q = r[i], r[(i + 1) % n]; s.face(k, tuple(a + p), tuple(a + q), tuple(b + q), tuple(b + p), tuple(p + q))
def cut(p, uv, side):
    """The part of a triangle where side(e, n) >= 0."""
    d = [side(q[0], q[1]) for q in p]
    if min(d) >= 0: return [(p, uv)]
    if max(d) <= 0: return []
    o = []
    for i in range(3):
        j = (i + 1) % 3
        if d[i] >= 0: o.append((p[i], uv[i]))
        if (d[i] >= 0) != (d[j] >= 0): t = d[i] / (d[i] - d[j]); o.append((tuple(np.add(p[i], np.multiply(np.subtract(p[j], p[i]), t))), tuple(np.add(uv[i], np.multiply(np.subtract(uv[j], uv[i]), t)))))
    return [((o[0][0], o[i][0], o[i + 1][0]), (o[0][1], o[i][1], o[i + 1][1])) for i in range(1, len(o) - 1)]
big = lambda g: max(getattr(g, 'geoms', [g]), key=lambda q: q.area)
def unit(v): v = np.array(v, float); return v / (np.linalg.norm(v) or 1)

def build(lod):
    """lod 0: the desktop's near model; 1: a phone's near model, and the desktop's far one; 2: a phone's far one."""
    M = Mesh(lod); ST = (4, 6, 12)[lod]
    at = lambda T, r, z: (*P2(T, float(r)), float(z)); span = lambda a, b, st=ST: list(np.linspace(a, b, max(2, round((b - a) / st) + 1)))
    def deck(T, r0, z0, r1, z1, n, under=None, front=None):
        """A deck of seats: rows by the picture, n sections round; under: how thick it is; front: how far its front goes down."""
        A, B = [at(t, r0(t), up(z0(t))) for t in T], [at(t, r1(t), up(z1(t))) for t in T]; v = [math.dist(a, b) / .92 / 8 for a, b in zip(A, B)]; u = [n * (t - T[0]) / (T[-1] - T[0]) for t in T]
        M.loft('seat', A, B, (0, 0, 1), lambda i: ((u[i], v[i]), (u[i + 1], v[i + 1]), (u[i + 1], 0), (u[i], 0)))
        if under: M.loft('soffit', [(x, y, z - under) for x, y, z in A], [(x, y, z - under) for x, y, z in B], (0, 0, -1))
        if front: M.loft('navy', [(x, y, z - front) for x, y, z in A], [(x, y, z + .9) for x, y, z in A], -1)
    k_ = lambda v: (lambda t: v)
    # ---- the field and the lower bowl ----
    q = [np.array(p) for p in D['pitch'][:4]]; cx = sum(q) / 4; L = unit(q[2] - q[1] + q[3] - q[0]); X_ = np.array((-L[1], L[0])) # L: north
    ring = Polygon([P2(t, float(low0(t))) for t in np.arange(0, 360, ST)]).buffer(.4)
    for t in constrained_delaunay_triangles(ring).geoms:
        p = list(t.exterior.coords)[:3]
        if (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) < 0: p = p[::-1]
        M.tri('turf', tuple((x, y, FIELD) for x, y in p), tuple((.5 - np.dot(np.array(a) - cx, L) / 134, float(np.clip(.5 + np.dot(np.array(a) - cx, X_) / 74, .004, .996)) * TV) for a in p))
    T = span(0, 360); M.loft('navy', [at(t, low0(t), .1) for t in T], [at(t, low0(t), up(-.7) + .5) for t in T], -1)
    deck(T, low0, k_(-.7), low1, lowz, 44)
    for g in (1, -1): # goal posts
        b = cx + L * g * 54.9; M.beam('lamp', (*b, 0), (*b, 3.2), .3); M.beam('lamp', (*(b - X_ * 2.8), 3.2), (*(b + X_ * 2.8), 3.2), .25)
        for i in (-1, 1): M.beam('lamp', (*(b + X_ * 2.8 * i), 3.2), (*(b + X_ * 2.8 * i), 13.7), .2)
    # ---- the west stand ----
    side = lambda e, n: (cutN(n) if n > C[1] else cutS(n)) - e
    W = span(106, 258); M.clip = side; wu1 = lambda t: wu35(hold(t)) + 8.6
    M.loft('shade', [at(t, low1(t) + 1.5, up(1)) for t in W], [at(t, low1(t) + 1.5, 13) for t in W], -1)
    m0, m1, u0 = [(lambda t, f=f: float(f(hold(t)))) for f in (wm0, wm1, wu0)]; deck(W, m0, k_(11), m1, k_(17.6), 28, 1.2, 1.8); M.loft('window', [at(t, m1(t) + .3, 17.4) for t in W], [at(t, u0(t) + .3, 20.9) for t in W], -1)
    deck(W, u0, k_(20.9), wu1, k_(40.4), 28, None, .8)
    # its outside: the metal lip, the raking underside, the green glass down to the deck
    prof = [(-3.4, 43.6), (0, 41.8), (-.8, 39.6), (-13.5, 28.6), (-20.5, 13.4)]; X = lambda i: [at(t, rim(t) + prof[i][0], prof[i][1]) for t in W]
    U = [rim(180) * rad(t - 106) for t in W]; sk = lambda w, h: (lambda i: ((U[i] / w, h[0]), (U[i + 1] / w, h[0]), (U[i + 1] / w, h[1]), (U[i] / w, h[1])))
    M.loft('skin', X(1), X(0), (0, 0, 1), sk(9, (.3, 0))); M.loft('skin', X(2), X(1), 1, sk(9, (.2, 0)))
    M.loft('skin', X(3), X(2), (0, 0, -1), sk(9, (1.7, 0)))
    g0, g1 = X(4), X(3)
    for r in range(3):
        a, b = [[tuple(np.add(p, np.multiply(np.subtract(q, p), f))) for p, q in zip(g0, g1)] for f in (r / 3, (r + 1) / 3)]
        M.loft('glass', a, b, 1, lambda i: ((U[i] / 9, .99), (U[i + 1] / 9, .99), (U[i + 1] / 9, .51), (U[i] / 9, .51)))
    M.loft('shade', [at(t, wu1(t), 40.4) for t in W], [at(t, rim(t) - 3.4, 43.6) for t in W], -1)
    for t in span(109, 256, 7 if lod == 0 else 14): # the raking columns, and their ribs on under the metal
        if side(*P2(t, rim(t) - 14)) < 1: continue
        M.beam('steel', at(t, rim(t) - 21.5, 13.4), at(t, rim(t) - 14, 28.4), 1.1); M.beam('steel', at(t, rim(t) - 13.6, 28.3), at(t, rim(t) - 1.2, 39.2), .7)
    R = span(107, 257, 4 if lod == 0 else 8) # the white tubes over the last rows
    for a, b in zip(R, R[1:]):
        if side(*P2(a, rim(a) - 9)) < 0 or side(*P2(b, rim(b) - 9)) < 0: continue
        M.beam('steel', at(a, rim(a) - 8.6, 45.5), at(b, rim(b) - 8.6, 45.5), .7)
        if lod < 2: M.beam('steel', at(a, rim(a) - 8.6, 45.5), at(a, rim(a) - 2.6, 43.6), .4); M.beam('steel', at(a, rim(a) - 8.6, 45.4), at(a, rim(a) - 9.4, 39.5), .4)
        if lod == 0: M.beam('steel', at(a, rim(a) - 6, 44.8), at(b, rim(b) - 6, 44.8), .35); M.box('lamp', P2((a + b) / 2, rim(a) - 9), np.subtract(P2(a, 1), C), 1.6, .5, 44.3, 45.3)
    M.clip = None
    # where it is cut off: a pale wall from the seats' edge to its underside
    for cutf, ns in ((cutN, np.linspace(-1396.5, -1447, 14 if lod == 0 else 7)), (cutS, np.linspace(-1573, -1634, 14 if lod == 0 else 7))):
        line = []
        for n in ns:
            e = cutf(n); r = math.dist((e, n), C); t = math.degrees(math.atan2(n - C[1], e - C[0])) % 360; R0 = rim(t); b, m = m0(t), m1(t)
            zt = np.interp(r, [b, m, m + .4, float(wu1(t)), R0 - 3.4, R0], [11, 17.6, 20.9, 40.4, 43.6, 41.8]); zu = 9.2 if r < m else np.interp(r, [m, R0 - 20.5, R0 - 13.5, R0 - .8, R0], [13.4, 13.4, 28.6, 39.6, 41.6])
            line.append(((e + .05, n, min(zu, zt - .2)), (e + .05, n, zt + .9)))
        for (a, d), (b, c) in zip(line, line[1:]): M.face('soffit', a, b, c, d, (1, 0, 0)); M.face('steel', d, c, (c[0] - .8, c[1], c[2]), (d[0] - .8, d[1], d[2]), (0, 0, 1))
    # ---- north and south ends ----
    rn = curve({56: 93, 60: 100, 64: 107, 68: 112, 72: 116, 76: 119, 80: 121, 88: 124, 92: 128.5, 96: 131, 104: 134, 112: 137, 120: 144, 126: 150}); zn = lambda t: 4.9 + .418 * (rn(t) - ne0(t))
    M.clip = lambda e, n: min(e - cutN(n) - .1, -1382.5 - n); T = span(57.5, 126); deck(T, ne0, k_(4.9), rn, zn, 14, None, 1.6)
    M.clip = lambda e, n: e - cutS(n) - .1; T = span(246, 308); rs = lambda t: 115 if t < 296 else 115 - (t - 296) * .55; deck(T, se0, k_(4.9), rs, lambda t: 4.9 + .4 * (rs(t) - se0(t)), 14, 1.2, 1.6)
    M.clip = None
    edge = [(cutN(-1383) + .2, -1382.6), (322, -1382.6), (338, -1382.6), (362, -1386), (384, -1394)]; zt = [25.4, 25.6, 25.4, 23.5, 22]
    for i in range(4): a, b = edge[i], edge[i + 1]; M.face('concrete', (*a, 13.4), (*b, 13.4), (*b, zt[i + 1] + .8), (*a, zt[i] + .8), (0, 1, 0))
    M.face('concrete', (283.3, -1382.6, 13.4), (283.3, -1398, 13.4), (283.3, -1398, 19), (283.3, -1382.6, 25.6), (-1, 0, 0))
    # ---- the east side: mezzanine, suites, club seats, and the glass ribbon over them ----
    E = span(308, 418); deck(E, em0, k_(5.2), em1, k_(7.6), 26, None, 1.8); M.loft('window', [at(t, em1(t) + .2, 7.4) for t in E], [at(t, ec0(t) + .2, 12.6) for t in E], -1)
    ec1 = lambda t: max(float(ecS(t)), float(ra(t)) + .4); club = lambda t: 13.5 + .555 * (ec1(t) - float(ec0(t))); deck(E, ec0, k_(13.5), ec1, club, 26, .9, 1.1)
    B = span(250, 431); Ra = lambda t: float(ra(max(264, t))) + (1.5 if t < 264 else 0); Rb = lambda t: max(Ra(t) + 1.5, float(rb(max(264, t))))
    ub = [94 * rad(t - 250) for t in B]; foot = lambda t: club(t) if 312 < t < 416 else 21
    M.loft('roof', [at(t, Ra(t), rz(t)) for t in B], [at(t, Rb(t), rz(t)) for t in B], (0, 0, 1))
    n = 4 if lod == 0 else 2; f = lambda t, k: foot(t) + (rz(t) - foot(t)) * k / n
    for r in range(n): M.loft('glass', [at(t, Ra(t), f(t, r)) for t in B], [at(t, Ra(t), f(t, r + 1)) for t in B], -1, lambda i: ((ub[i] / 6, .49), (ub[i + 1] / 6, .49), (ub[i + 1] / 6, 0), (ub[i] / 6, 0)))
    bulge = lambda h: 3.3 * math.sin(math.pi * min(1, h / 26) ** .8) + .8 * min(1, h / 26); N = 6 if lod == 0 else 3
    def pt(t, k): h = float(rz(t) - zb(t)) * k / N; return at(t, Rb(t) + bulge(h), rz(t) - h)
    for k in range(N):
        M.loft('glass', [pt(t, k + 1) for t in B], [pt(t, k) for t in B], 1, lambda i: ((ub[i] / 6, .495), (ub[i + 1] / 6, .495), (ub[i + 1] / 6, 0), (ub[i] / 6, 0)))
        if lod == 0 and k: M.loft('steel', [pt(t, k) for t in B], [tuple(np.add(pt(t, k), (.55 * math.cos(rad(t)), .55 * math.sin(rad(t)), .1))) for t in B], (0, 0, 1)) # the white fins
    M.loft('steel', [at(t, Rb(t), rz(t)) for t in B], [at(t, Rb(t) + .1, rz(t) + .9) for t in B], 1)
    M.loft('soffit', [pt(t, N) for t in B], [at(t, Ra(t) - 2, zb(t) - (.2 if t < 310 else 0)) for t in B], (0, 0, -1))
    for t, g in ((250, -1), (431, 1)): # its two ends
        a, b = P2(t, Ra(t)), P2(t, Rb(t) + 1.2); M.face('steel', (*a, float(zb(t))), (*b, float(zb(t))), (*b, float(rz(t))), (*a, float(rz(t))), (-math.sin(rad(t)) * g, math.cos(rad(t)) * g, 0))
    for i, t in enumerate(span(254, 322, 4 if lod == 0 else 9)): M.beam('steel', at(t, Rb(t) - 2.5, zb(t)), at(t + 1.6 * (-1) ** i, Rb(t) - 9, .1), .9)
    if lod < 2: # the lights along its inner edge
        for t in span(312, 418, 1.8 if lod == 0 else 9): M.beam('steel', at(t, Ra(t) + 3.5, rz(t)), at(t, Ra(t) - .3, rz(t) + 3.2), .3)
    F = span(312, 418); M.loft('lamp', [at(t, Ra(t) - .6, rz(t) + 2.2) for t in F], [at(t, Ra(t) - .3, rz(t) + 3.4) for t in F], -1); M.loft('steel', [at(t, Ra(t) - .4, rz(t) + 2.2) for t in F], [at(t, Ra(t) - .1, rz(t) + 3.4) for t in F], 1)
    M.box('steel', (409, -1507.5), (0, 1), 5, 2.6, 40, 46.3)
    if lod == 0:
        for e, n_, w, d, h in ((411, -1470, 6, 4, 1.6), (413, -1535, 5, 3, 1.4), (405, -1575, 7, 4, 1.8), (398, -1428, 6, 5, 2), (415, -1490, 3, 3, 1.2)): M.box('concrete', (e, n_), (0, 1), w, d, 38.5, 40.2 + h)
    # the video boards, 39 x 12 m, one over each end
    for a, b, z0, z1 in (((339, -1391.5), (374, -1409.5), 28, 41), ((301.5, -1625), (343, -1625), 23.4, 35.9)):
        a, b = np.array(a, float), np.array(b, float); d = unit(b - a); m = (a + b) / 2; o = np.array((-d[1], d[0])); o = o if np.dot(o, C - m) > 0 else -o; w = math.dist(a, b) / 2 - .8; M.box('steel', m, d, 2 * w + 1.6, 2, z0, z1, bottom=True); p = m + o * 1.12
        M.face('screen', (*(p - d * w), z0 + .7), (*(p + d * w), z0 + .7), (*(p + d * w), z1 - .7), (*(p - d * w), z1 - .7), (*o, 0))
    # ---- the horseshoe of 1924 ----
    H = big(Polygon(D['outline']).buffer(0).intersection(Polygon([(200, -1700), (470, -1700), (470, -1362), (200, -1362)])).simplify(.35 if lod == 0 else .9))
    fr = {}
    for s, a, u in (('E', (436.2, -1466.), (4.7, -80.)), ('W', None, (7.7, -104.6))):
        u = unit(u); o = np.array((-u[1], u[0])) * (1 if s == 'E' else -1); a = np.array(a) if a else np.array((228.4, -1467.9)) + u * 15.4 - o * 1.4; fr[s] = (lambda x, y, a=a, u=u, o=o: tuple(a + u * x + o * y)); fr[s + 'u'], fr[s + 'o'] = u, o
    strip = lambda f, a, b, c, d: Polygon([f(a, c), f(b, c), f(b, d), f(a, d)])
    porch = big(H.intersection(Polygon([(320, -1690), (366, -1690), (366, -1660), (320, -1660)])).difference(Point(*C).buffer(154.3, 64))); top = H.difference(porch)
    for s in 'EW': top = top.difference(strip(fr[s], -15.6, 96.6, -1.3, 14)).union(strip(fr[s], -15.6, 1.8, -12, 1.4)).union(strip(fr[s], 79, 96.6, -12, 1.4)).union(strip(fr[s], 1, 80, -14, -1.3))
    top = Polygon(big(top.buffer(.02).buffer(-.02)).exterior)
    def inner(t):
        t %= 360
        if 120 <= t <= 248: return rim(t) - 23
        if 248 < t < 321: return float(ist(t)) + (8 if t < 300 else 6.8)
        if 64 <= t < 120: return 137 if t > 82 else 123
        return Rb(t if t > 200 else t + 360) - 5
    void = Polygon([P2(t, inner(t)) for t in np.arange(0, 360, (2, 4, 8)[lod])]).buffer(0).difference(Polygon([(240, -1360), (283.4, -1360), (283.4, -1397.5), P2(118, rim(121) - 21), P2(121, rim(121) - 21), P2(124, 135)]))
    M.flat('deck', top.difference(void), 13.4)
    ex = [np.array(p) for p in top.exterior.coords]; ccw = top.exterior.is_ccw; way = lambda a, b, c: unit((b[1] - a[1], a[0] - b[0]) if c else (a[1] - b[1], b[0] - a[0]))
    for a, b in zip(ex, ex[1:]):
        o = way(a, b, ccw); M.face('lime', (*a, 0), (*b, 0), (*b, 14.5), (*a, 14.5), (*o, 0))
        if lod < 2: i = -o * .6; M.face('lime', (*(a + i), 13.4), (*(b + i), 13.4), (*(b + i), 14.5), (*(a + i), 14.5), (*i, 0)); M.face('concrete', (*a, 14.5), (*b, 14.5), (*(b + i), 14.5), (*(a + i), 14.5), (0, 0, 1))
    if lod < 2: # its cornice
        c2 = big(top.buffer(.35, join_style=2).simplify(.3)); cor = [np.array(p) for p in c2.exterior.coords]
        for a, b in zip(cor, cor[1:]): M.face('lime', (*a, 12.2), (*b, 12.2), (*b, 12.9), (*a, 12.9), (*way(a, b, c2.exterior.is_ccw), 0))
        M.flat('concrete', c2.difference(top), 12.9)
    M.flat('concrete', Point(*C).buffer(141, 24 if lod == 0 else 10).intersection(Polygon([tuple(C), P2(246, 260), P2(288, 260), P2(331, 260)])).difference(Point(*C).buffer(86, 24)), .6) # the concourse under the ribbon
    def pane(k, c, o, w, z0, z1, off=.12):
        o = unit(o); t = np.array((-o[1], o[0])) * w / 2; p = np.array(c) + o * off; M.face(k, (*(p - t), z0), (*(p + t), z0), (*(p + t), z1), (*(p - t), z1), (*o, 0))
    # windows and doors round it: a tall window a bay, two small ones under it; pavilions with their pedestals
    piers = [np.array(p) for p in ((429.8, -1608.4), (402, -1646.6), (363.5, -1663.3), (322.5, -1664.8), (290.6, -1655), (254.4, -1617.4))]; gate = Polygon(porch.convex_hull).buffer(3)
    for p in piers:
        d = unit(p - C); s = (-d[1], d[0]); M.box('lime', p - d * .6, s, 5, 4.4, 0, 16.4); M.box('lime', p - d * .6, s, 3.4, 3.2, 16.4, 18.4)
        if lod < 2: pane('window', p + d * 1.6, d, 1.6, 6, 9.6); pane('door', p + d * 1.6, d, 1.6, 0, 3)
    if lod < 2:
        for a, b in zip(ex, ex[1:]):
            l = math.dist(a, b); o = way(a, b, ccw); m = (a + b) / 2
            if l < 3.4 or m[1] > -1560 or gate.contains(Point(*m)): continue
            n = max(1, round(l / 5.2))
            for i in range(n):
                p = a + (b - a) * (i + .5) / n
                if min(math.dist(p, q) for q in piers) < 4.4: continue
                pane('window', p, o, 1.7, 6, 9.6)
                if lod == 0: [pane('window', p + (b - a) / l * j, o, .9, 2, 3.4) for j in (-1, 1)]
    # the south gate: its porch, five doors, the medallions and the name
    M.flat('concrete', porch, 4.4); pe = [np.array(p) for p in porch.exterior.coords]
    for a, b in zip(pe, pe[1:]):
        o = way(a, b, porch.exterior.is_ccw); l = math.dist(a, b)
        if l < .05 or np.dot((a + b) / 2 - C, o) < 0: continue
        M.face('lime', (*a, 0), (*b, 0), (*b, 5), (*a, 5), (*o, 0)); n = max(1, round(l / 4))
        if l > 2.5 and lod < 2: [pane('door', a + (b - a) * (i + .5) / n, o, 1.7, 0, 3) for i in range(n)]
    gd = lambda t: (P2(t, 154.6), (math.cos(rad(t)), math.sin(rad(t))))
    for t in (267.4, 269, 276.4, 278): pane('window', *gd(t), 2, 6.2, 8.2)
    for t in (270.7, 272.7, 274.7): pane('window', *gd(t), 1.7, 5.4, 9.4)
    p, o = gd(272.7); o = np.array(o); t = np.array((-o[1], o[0])); q = np.array(p) + o * .35; M.quad('turf', (*(q - t * 8.5), 10), (*(q + t * 8.5), 10), (*(q + t * 8.5), 12), (*(q - t * 8.5), 12), ((.02, .99), (.48, .99), (.48, TV + .02), (.02, TV + .02)), (*o, 0))
    # the terraces inside it, and the wall under them
    S = span(249, 321); n = 6 if lod == 0 else 3; wd = lambda t: 8 if t < 300 else 6.8
    for k in range(n):
        r0, r1 = [(lambda t, f=f: float(ist(t)) + wd(t) * f) for f in (k / n, (k + 1) / n)]; z = 11.8 + 3.6 * (k + 1) / n
        M.loft('concrete', [at(t, r0(t), z - 3.6 / n) for t in S], [at(t, r0(t), z) for t in S], -1); M.loft('deck' if k % 2 else 'roof', [at(t, r0(t), z) for t in S], [at(t, r1(t), z) for t in S], (0, 0, 1))
    M.loft('concrete', [at(t, ist(t), 0) for t in S], [at(t, ist(t), 11.8) for t in S], -1); M.loft('concrete', [at(t, inner(t), 13.4) for t in S], [at(t, inner(t), 15.4) for t in S], 1)
    # the lawn that banks up to the north stand
    G = span(66, 118); M.clip = lambda e, n: min(e - 284, -1362 - n); M.loft('grass', [at(t, 137, 18.6) for t in G], [at(t, 153, 13.5) for t in G], (0, 0, 1)); M.clip = lambda e, n: e - 284; M.loft('concrete', [at(t, 137, 13.4) for t in G], [at(t, 137, 18.6) for t in G], -1); M.clip = None
    # ---- the colonnades: 22 pairs of columns between two temples ----
    nc = (10, 6, 4)[lod]
    def column(p):
        prof = [(1.02, 14.4), (.82, 23.1), (1.12, 23.6), (1.12, 24.2)] if lod < 2 else [(1, 14.4), (.85, 24.2)]
        for (a, z0), (b, z1) in zip(prof, prof[1:]):
            for i in range(nc):
                t0, t1 = 2 * math.pi * i / nc, 2 * math.pi * (i + 1) / nc; q = lambda r, t, z: (p[0] + r * math.cos(t), p[1] + r * math.sin(t), z); M.quad('lime', q(a, t0, z0), q(a, t1, z0), q(b, t1, z1), q(b, t0, z1), ((i / nc, -z0 / 5.2), ((i + 1) / nc, -z0 / 5.2), ((i + 1) / nc, -z1 / 5.2), (i / nc, -z1 / 5.2)), (math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0))
    def slab(f, k, a, b, c, d, z0, z1, top=None, under=False): M.box(k, f((a + b) / 2, (c + d) / 2), np.subtract(f(1, 0), f(0, 0)), b - a, abs(d - c), z0, z1, top, under)
    for s in 'EW':
        f, o, u = fr[s], fr[s + 'o'], fr[s + 'u']
        slab(f, 'lime', 1.8, 79, -13.4, -1.3, 0, 14.4, 'brick'); slab(f, 'lime', 1.8, 79, -1.3, 2.1, 0, 4.5, 'roof')
        for a, b in ((-15.6, 1.8), (79, 96.6)): slab(f, 'lime', a, b, -17.4, 1.4, 0, 14.4, 'brick')
        for i in range(22): column(f(2.5 + 3.6 * i, -3)); column(f(2.5 + 3.6 * i, -11.7))
        for xs in ((-13.6, -9.6, -4, 0), (80.8, 84.8, 90.4, 94.4)):
            for x in xs: [column(f(x, y)) for y in ((-.4, -4.1, -11.7, -15.4) if x in (xs[0], xs[3]) else (-.4, -15.4))]
        slab(f, 'lime', 1.6, 79.2, -13.2, -1.5, 24.2, 27.6, 'tar', True); slab(f, 'lime', 1.6, 79.2, -13.7, -1, 27.6, 28.1, 'tar', True)
        for a, b in ((-15.2, 1.6), (79.2, 96)):
            slab(f, 'lime', a, b, -16.9, 1, 24.2, 27.4, None, True); m = (a + b) / 2; e = lambda x, y, z: (*f(x, y), z); A, B_ = a - .5, b + .5
            slab(f, 'lime', A, B_, -17.4, 1.5, 27.4, 27.9, None, True)
            for x in (A, B_): M.face('tile', e(x, -17.4, 27.9), e(x, 1.5, 27.9), e(m, 1.5, 30.4), e(m, -17.4, 30.4), (0, 0, 1))
            for y, g in ((1.4, 1), (-17.3, -1)):
                p = (e(A, y, 27.9), e(B_, y, 27.9), e(m, y, 30.4)); nn = np.cross(np.subtract(p[1], p[0]), np.subtract(p[2], p[0])); p = p if np.dot(nn[:2], o * g) > 0 else (p[0], p[2], p[1]); M.tri('lime', p, tuple((q[0] / 5.2, q[2] / 5.2) for q in p))
            if lod == 0:
                for y in (1.2, -17.1): M.box('lime', f(m, y), u, .9, .6, 30.2, 31.9); [M.box('lime', f(x, y), u, .8, .6, 27.9, 29.1) for x in (A + .4, B_ - .4)]
            if lod < 2: # the pavilion under the temple: a framed window, doors, a row of medallions
                p = f(m, 1.4); pane('window', p, o, 1.8, 5.6, 9.6, .2); [pane('door', f(m + j, 1.4), o, 1.6, 0, 2.9) for j in (-3.2, 0, 3.2)]
                if lod == 0: pane('concrete', p, o, 3, 5.2, 10.4, .1); [pane('concrete', f(m + (j - 2.5) * 2.7, 1.4), o, .9, 11.6, 12.5) for j in range(6)]
        if lod < 2:
            for g in range(5):
                x = 40.3 + (g - 2) * 14.5; [pane('window', f(x + j, -1.3), o, 1.75, 5.3, 9.8) for j in (-3.6, 0, 3.6)]; pane('door', f(x, 2.1), o, 1.8, 0, 3.4)
                if lod == 0: [pane('window', f(x + j, 2.1), o, 1.1, 1.7, 3.2) for j in (-3.7, 3.7)]
        if lod == 0: # the frieze: shields between its triglyphs; the rail between the columns
            for i in range(43): x = 2.5 + 1.8 * i; pane('concrete', f(x, -1.5), o, .95, 25.6, 26.55); pane('shade', f(x + .9, -1.5), o, .5, 25.4, 26.8, .07)
            for i in range(21): pane('door', f(4.3 + 3.6 * i, -3), o, 1.7, 14.5, 15.5)
    # ---- flags round the promenade ----
    for i, p in enumerate(D['poles']):
        if not top.contains(Point(*p)) or void.contains(Point(*p)) or (lod and i % 2) or lod == 2: continue
        M.beam('steel', (*p, 13.4), (*p, 25), .26); d = unit((.92, .39) if i % 3 else (.8, .6)); q = np.array(p)
        for j, k in enumerate(('red', 'white', 'red', 'white', 'red')): # the canton takes the upper stripes' first part
            z = 22.6 + j * .47; x0 = 1.4 if j > 1 else 0; M.face(k, (*(q + d * x0), z), (*(q + d * 3.4), z - .25), (*(q + d * 3.4), z + .22), (*(q + d * x0), z + .47))
        M.face('blue', (*q, 23.54), (*(q + d * 1.4), 23.54), (*(q + d * 1.4), 24.95), (*q, 24.95))
    return M

def png(im): b = io.BytesIO(); im.save(b, 'PNG'); return b.getvalue()
def old(name):
    """A picture of the first model that is kept: its courses of stone, and the reliefs."""
    return open(f'{HERE}/data/{name}.webp', 'rb').read()
def write(M, path):
    J = {'asset': {'version': '2.0', 'generator': 'build_soldier_field.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'soldier_field', 'mesh': 0}], 'meshes': [{'name': 'soldier_field', 'primitives': []}], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': [], 'bufferViews': [], 'buffers': [{}]}; B = bytearray()
    def view(b, t=None):
        B.extend(b'\0' * (-len(B) % 4)); v = {'buffer': 0, 'byteOffset': len(B), 'byteLength': len(b)}; v.update({'target': t} if t else {}); B.extend(b); J['bufferViews'].append(v); return len(J['bufferViews']) - 1
    def tex(name, b):
        b = b if isinstance(b, bytes) else png(b); webp = b[:4] == b'RIFF'; J['images'].append({'name': name, 'mimeType': 'image/webp' if webp else 'image/png', 'bufferView': view(b)}); i = len(J['images']) - 1
        J['textures'].append({'sampler': 0, **({'extensions': {'EXT_texture_webp': {'source': i}}} if webp else {'source': i})}); return {'index': len(J['textures']) - 1}
    J['extensionsUsed'] = ['EXT_texture_webp']; J['extensionsRequired'] = ['EXT_texture_webp']
    b, o, m = palette(); mat = lambda n, r, mt, base, **k: {'name': n, 'pbrMetallicRoughness': {'roughnessFactor': r, 'metallicFactor': mt, 'baseColorTexture': base}, **k}
    mats = {'turf': mat('sf_turf', .95, 0, tex('sf_turf_base', turf()[0])), 'seat': mat('sf_seat_steps', .7, 0, tex('sf_step_base', seats())), 'glass': mat('sf_glass_dark', .12, 0, tex('sf_glassdk_base', glass()), normalTexture=tex('sf_glassdk_normal', old('sf_glassdk_normal'))),
            'lime': mat('sf_limestone', .75, 0, tex('sf_lime_base', old('sf_lime_base')), normalTexture=tex('sf_lime_normal', old('sf_lime_normal'))), 'skin': mat('sf_skin', .42, .45, tex('sf_skin_base', skin()), normalTexture=tex('sf_skin_normal', old('sf_skin_normal'))),
            'pal': {'name': 'soldier_field_palette', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': tex('soldier_field_pal', b), 'metallicRoughnessTexture': tex('soldier_field_orm', o)}, 'emissiveFactor': [1, 1, 1], 'emissiveTexture': tex('soldier_field_emi', m)}}
    c, s = math.cos(ROT), math.sin(ROT); lo, hi, tris = np.full(3, 1e9), np.full(3, -1e9), 0
    for k, (P, U) in M.m.items():
        P = np.array(P, float); U = np.array(U, np.float32); dx, dz = P[..., 0] - ORIGIN[0], -(P[..., 1] - ORIGIN[1]); V = np.stack([dx * c - dz * s, P[..., 2], dx * s + dz * c], -1)
        n = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); l = np.linalg.norm(n, axis=1); ok = l > 1e-6; V, U, n = V[ok], U[ok], n[ok] / l[ok, None]; N = np.repeat(n[:, None], 3, 1); V = V.reshape(-1, 3).astype(np.float32); lo, hi = np.minimum(lo, V.min(0)), np.maximum(hi, V.max(0)); tris += len(n); pr = {'attributes': {}, 'material': len(J['materials'])}
        for a, d, t in (('POSITION', V, 'VEC3'), ('NORMAL', N.reshape(-1, 3).astype(np.float32), 'VEC3'), ('TEXCOORD_0', U.reshape(-1, 2), 'VEC2')):
            x = {'bufferView': view(d.tobytes(), 34962), 'componentType': 5126, 'count': len(d), 'type': t}
            if a == 'POSITION': x['min'], x['max'] = V.min(0).tolist(), V.max(0).tolist()
            J['accessors'].append(x); pr['attributes'][a] = len(J['accessors']) - 1
        J['meshes'][0]['primitives'].append(pr); J['materials'].append(mats[k])
    B.extend(b'\0' * (-len(B) % 4)); J['buffers'][0]['byteLength'] = len(B); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(path, tris, 'triangles', {k: len(v[0]) for k, v in M.m.items()}, 'box', lo.round(2), hi.round(2))
def check(M, npz):
    """The model's top surface against the scan's, on a half metre grid over the stadium."""
    d = np.load(npz); m = ~np.isin(d['c'], (3, 4, 5, 7)); e, n, z = d['e'][m], d['n'][m], d['z'][m] - 181; x0, y0, w, h, r = 222, -1676, 450, 632, .5
    i, j = ((e - x0) / r).astype(int), ((n - y0) / r).astype(int); k = (i >= 0) & (i < w) & (j >= 0) & (j < h); i, j, z = i[k], j[k], z[k]; S = np.full((h, w), np.nan); o = np.argsort(z); S[j[o], i[o]] = z[o]; G = np.zeros((h, w))
    for P, _ in M.m.values():
        for t in P:
            t = np.array(t); a, b = np.maximum(np.floor((t[:, :2].min(0) - (x0, y0)) / r).astype(int), 0), np.minimum(np.ceil((t[:, :2].max(0) - (x0, y0)) / r).astype(int), (w - 1, h - 1))
            if (b < a).any(): continue
            X, Y = np.meshgrid(x0 + (np.arange(a[0], b[0] + 1) + .5) * r, y0 + (np.arange(a[1], b[1] + 1) + .5) * r); u, v = t[1] - t[0], t[2] - t[0]; q = u[0] * v[1] - u[1] * v[0]
            if abs(q) < 1e-9: continue
            p, s = ((X - t[0, 0]) * v[1] - (Y - t[0, 1]) * v[0]) / q, (u[0] * (Y - t[0, 1]) - u[1] * (X - t[0, 0])) / q; ok = (p >= 0) & (s >= 0) & (p + s <= 1); Z = t[0, 2] + p * u[2] + s * v[2]; g = G[a[1]:b[1] + 1, a[0]:b[0] + 1]; g[ok] = np.maximum(g[ok], Z[ok])
    S5 = np.where(S < 5, up(np.float64(-2.8)) + (np.maximum(S, -2.8) + 2.8) * ((5 - FIELD) / 7.8), S); D_ = G - S5; ok = ~np.isnan(D_) & (np.hypot(x0 + (np.arange(w) + .5) * r - C[0], (y0 + (np.arange(h) + .5) * r - C[1])[:, None]) < 150) & (G > 0); q = np.abs(D_[ok])
    print(f'against the scan: median {np.median(q):.2f} m off, within 0.5 m {100 * (q < .5).mean():.0f} %, 1 m {100 * (q < 1).mean():.0f} %, 2 m {100 * (q < 2).mean():.0f} %')
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    f, ax = plt.subplots(1, 3, figsize=(24, 12)); [(x.imshow(I, origin='lower', cmap=c, vmin=a, vmax=b, extent=(x0, x0 + w * r, y0, y0 + h * r)), x.set_title(t)) for x, I, c, a, b, t in ((ax[0], S5, 'nipy_spectral', 0, 47, 'scan'), (ax[1], G, 'nipy_spectral', 0, 47, 'model'), (ax[2], D_, 'seismic', -6, 6, 'model - scan'))]; plt.tight_layout(); plt.savefig(sys.argv[1] + '/check.png', dpi=60)
if __name__ == '__main__':
    o = sys.argv[1]; full = build(0); write(full, f'{o}/soldier_field.glb'); one = build(1); write(one, f'{o}/soldier_field_lod1.glb'); write(one, f'{o}/m/soldier_field.glb'); write(build(2), f'{o}/m/soldier_field_lod1.glb')
    if '--check' in sys.argv: check(full, sys.argv[sys.argv.index('--check') + 1])
