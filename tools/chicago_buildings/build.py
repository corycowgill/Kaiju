"""Step 4: build. Blender script: specs/<id>.json -> assets/buildings/chicago/<id>.glb
(+ a preview render in .cache/previews/ with --preview) and an entry in built.json.

usage: blender -b -P tools/chicago_buildings/build.py -- <id> [<id> ...] [--preview] [--all]

The model is authored in the game's world axes and real metres: glTF +X east,
+Y up, +Z south, origin on the ground at the centre of its plan bounding box,
so the level places it at exact scale with no rotation or fitting.

Geometry: one prism per massing part (OSM building:part or hand-written),
flat or pyramid roof, plus spires / masts. One mesh, one material (base
colour + normal map, the same variant as the other Chicago heroes: no new
shader program, one draw call).

Texture: a 'column' strip, WPX wide x HPX tall. U repeats along the walls
(NB window bays per repeat, each wall edge snapped to whole bays); V is the
building's height in metres from the ground to its top, so the lobby, shaft,
mechanical floors and crown each get their own treatment (facade.zones). The
top rows hold the flat roof and accent (spire) colours.
"""
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
# (as common.py: KAIJU_CITY picks the city; Blender's Python does not import common)
CITY = os.environ.get('KAIJU_CITY', 'chicago')
DATA = HERE if CITY == 'chicago' else os.path.join(HERE, 'cities', CITY)
SPECS = os.path.join(DATA, 'specs')
OUT = os.path.join(REPO, {'chicago': 'assets/buildings/chicago', 'sf': 'assets/buildings/sf/heroes', 'nyc': 'assets/buildings/nyc/heroes', 'seattle': 'assets/buildings/seattle/heroes', 'dc': 'assets/buildings/dc/heroes'}[CITY])
PREV = os.path.join(DATA, '.cache/previews')
BUILT = os.path.join(DATA, 'built.json')

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = '--preview' in argv
ids = [a for a in argv if not a.startswith('--')]
if '--all' in argv:
    ids = sorted(f[:-5] for f in os.listdir(SPECS) if f.endswith('.json'))

NB = 8          # window bays per texture repeat
WPX = 128      # texture width: set per building in build() (128; 256 for a supertall outside New York)
V_WALL = 0.90   # walls use v 0..V_WALL; above: the roof surface, then the accent band
V_ROOF_TOP = 0.975
V_ROOF = (V_WALL + V_ROOF_TOP) / 2   # a plain sample of the roof colour (pitched roofs, penthouse tops)
V_ACCENT = 0.985
ROOF_REPEAT = 4   # the roof surface repeats every ROOF_REPEAT * NB bays across a flat roof


def tex_height(H):
    # About 6 to 11 px a metre up the wall: the density New York shipped with, now every city's
    # (the supertalls outside New York keep their full-size textures: they are the skyline)
    top = 250 if CITY == 'nyc' else 170
    return 2048 if H > top else 1024 if H > 90 else 512 if H > 45 else 256


def tex_width(H):
    return 256 if H > 170 and CITY != 'nyc' else 128


ROOF_TONES = ['#4a4d52', '#5c5e60', '#8a8983', '#a5a39b', '#6a6661', '#73767a', '#b4b1a8', '#55524e']
U_PARAPET, U_PLANT = 0.625, 0.875   # columns of the accent band (see make_textures)


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def hash01(a):
    """Cheap integer hash -> 0..1, vectorised."""
    a = (a.astype(np.int64) * 2654435761) & 0xFFFFFFFF
    a ^= a >> 15
    a = (a * 2246822519) & 0xFFFFFFFF
    a ^= a >> 13
    return (a & 0xFFFF) / 65535.0


DEFAULTS = {
    'style': 'curtain', 'floorM': 3.9, 'bayM': 1.5,
    'wall': '#8a8f96', 'glass': '#3d5568', 'spandrel': None,
    'mullion': 0.08,      # mullion / pier width, share of a bay
    'spandrelH': 0.24,    # spandrel height, share of a floor
    'windowW': 0.58, 'windowH': 0.55, 'sill': 0.22,   # punched windows
    'vary': 0.05,         # pane-to-pane brightness variation
    'blinds': 0.06,       # share of panes with pale blinds drawn
}


def facade_block(y, p, seed):
    """Rows at heights y (metres above the zone's foot) -> rgb (n, WPX, 3), relief (n, WPX)."""
    n = len(y)
    fm = p['floorM']
    f = np.floor(y / fm).astype(np.int64)
    T = (y / fm - f)[:, None]
    col = np.arange(WPX)
    bay = (col * NB // WPX)[None, :]
    S = ((col * NB / WPX) % 1.0)[None, :]
    wall, glass = rgb(p['wall']), rgb(p['glass'])
    sp = rgb(p['spandrel']) if p.get('spandrel') else wall
    hs = hash01(f[:, None] * 7919 + bay * 104729 + seed)
    style = p['style']
    mw = p['mullion']
    is_wall = np.zeros((n, WPX), bool)
    is_sp = np.zeros((n, WPX), bool)
    if style in ('curtain', 'grid'):
        is_wall = (S < mw / 2) | (S > 1 - mw / 2)
        is_sp = (T < p['spandrelH']) & ~is_wall
        if style == 'grid':   # spandrel in the frame colour, with a floor line
            is_wall = is_wall | (T < 0.05)
    elif style == 'ribbon':   # strip windows between solid bands
        band = (T > p['spandrelH']) & (T < 0.94)
        is_wall = ~band | ((S < mw / 2) | (S > 1 - mw / 2)) & band & False
        is_sp = band & ((S < mw / 2) | (S > 1 - mw / 2))
    elif style == 'piers':    # vertical piers, dark spandrels between them
        is_wall = (S < mw / 2) | (S > 1 - mw / 2)
        is_sp = (T < p['spandrelH']) & ~is_wall
    elif style == 'punched':  # masonry wall with single windows
        ww, wh, sill = p['windowW'], p['windowH'], p['sill']
        win = (np.abs(S - 0.5) < ww / 2) & (T > sill) & (T < sill + wh)
        is_wall = ~win
    elif style == 'lobby':    # tall glazing between piers, a fascia above
        pier = ((col * (NB // 2) / WPX) % 1.0)[None, :]
        is_wall = (pier < 0.14) | (pier > 0.86) | (y[:, None] > y.max() - 0.9)
        is_sp = np.zeros((n, WPX), bool)
    elif style == 'louver':   # mechanical floor: fine horizontal blades
        is_wall = np.ones((n, WPX), bool)
    elif style == 'solid':
        is_wall = np.ones((n, WPX), bool)
    elif style == 'garage':   # open parking decks: dark slots between slabs
        is_wall = (T < 0.42) | ((S < 0.06) | (S > 0.94))
    else:
        raise SystemExit(f'unknown facade style {style}')
    is_glass = ~is_wall & ~is_sp
    out = np.empty((n, WPX, 3), np.float32)
    relief = np.zeros((n, WPX), np.float32)
    # Glass: pane variation, a soft top-to-bottom gradient in each pane, blinds
    shade = 1 - p['vary'] + 2 * p['vary'] * hs
    shade = shade * (0.94 + 0.12 * T) if style != 'lobby' else shade * 0.9
    g = glass[None, None, :] * shade[:, :, None]
    if p['blinds'] > 0 and style not in ('lobby', 'garage'):
        hb = hash01(f[:, None] * 3571 + bay * 9973 + seed + 77)
        drawn = (hb < p['blinds']) & (T > (0.55 if style == 'punched' else 0.7))
        g = np.where(drawn[:, :, None], g * 0.55 + np.array([0.80, 0.78, 0.72], np.float32) * 0.45, g)
    if style == 'garage':
        g = g * 0.35
    out[:] = g
    w = np.broadcast_to(wall, (n, WPX, 3)).copy()
    if style == 'louver':
        blade = ((y * 5.0) % 1.0 < 0.5)[:, None]
        w = w * np.where(blade, 0.78, 1.0)[:, :, None]
        relief = np.broadcast_to(np.where(blade, 0.3, 1.0), (n, WPX)).astype(np.float32).copy()
    elif style == 'punched':  # shadow under the lintel, a pale sill
        ww, wh, sill = p['windowW'], p['windowH'], p['sill']
        inx = np.abs(S - 0.5) < ww / 2 + 0.03
        w = np.where((inx & (T > sill + wh) & (T < sill + wh + 0.05))[:, :, None], w * 0.82, w)
        w = np.where((inx & (T < sill) & (T > sill - 0.05))[:, :, None], np.minimum(w * 1.08, 1), w)
    out = np.where(is_wall[:, :, None], w, out)
    out = np.where(is_sp[:, :, None], np.broadcast_to(sp, (n, WPX, 3)) * (0.95 + 0.1 * hs)[:, :, None], out)
    if style != 'louver':
        relief = np.where(is_wall, 1.0, np.where(is_sp, 0.55, 0.0)).astype(np.float32)
    return out, relief


def make_textures(spec, H, name):
    """Column textures for a building H metres tall: saves <name>_bc.jpg / _n.jpg, returns bpy images."""
    fac = {**DEFAULTS, **{k: v for k, v in spec['facade'].items() if k not in ('zones', 'roof', 'accent', 'weather')}}
    # New York has 1600 of these: its textures step up later (512 px to 90 m, 1024 to 250 m) and
    # compress a little harder, which halves its download for a facade no softer in play
    lean = WPX == 128
    hpx = tex_height(H)
    rows = int(hpx * V_WALL)
    y = (np.arange(rows) + 0.5) / rows * H
    img = np.zeros((hpx, WPX, 3), np.float32)
    rel = np.zeros((hpx, WPX), np.float32)
    seed = sum(ord(c) for c in name)
    zones = sorted(spec['facade'].get('zones', []), key=lambda z: z['from'])
    if not zones and spec.get('autoZones', True) and fac['style'] in ('curtain', 'grid', 'ribbon', 'piers', 'punched') and H > 11:
        # No hand-written zones: a ground floor of tall glazing between piers under a fascia, and a
        # top band (a plain attic on masonry and concrete, plant louvres on a tall glass tower)
        gl = '#%02x%02x%02x' % tuple(int(c * 255 * 0.92) for c in rgb(fac['glass']))
        zones.append({'from': 0, 'to': 4.6 if H < 30 else 6.2 if H < 90 else 9.0, 'style': 'lobby', 'glass': gl})
        if fac['style'] in ('curtain', 'grid'):
            if H > 60:
                zones.append({'from': H - 3.6, 'to': H + 1, 'style': 'louver'})
        else:
            zones.append({'from': H - 1.1, 'to': H + 1, 'style': 'solid'})
    cuts = [(0.0, H + 1, fac)]
    for z in zones:   # later zones overwrite the shaft
        cuts.append((z['from'], z['to'], {**fac, **{k: v for k, v in z.items() if k not in ('from', 'to')}}))
    for lo, hi, p in cuts:
        m = (y >= lo) & (y < hi)
        if m.any():
            c, r = facade_block(y[m] - lo, p, seed + int(lo * 13))
            img[:rows][m] = c
            rel[:rows][m] = r
    # Sky gradient up the building and a little grain / weathering
    grad = (0.93 + 0.14 * (y / H))[:, None, None]
    img[:rows] *= grad
    rng = np.random.default_rng(seed)
    img[:rows] *= (1 + (rng.random((rows, WPX, 1), dtype=np.float32) - 0.5) * (0.015 if lean else 0.05))   # (fine grain is most of a JPEG's bytes)
    wth = spec['facade'].get('weather', 0.0)
    if wth:
        streak = np.cumsum(rng.random((rows, WPX), dtype=np.float32) - 0.5, axis=0)
        streak = (streak - streak.min()) / max(float(np.ptp(streak)), 1e-6)
        img[:rows] *= (1 - wth * 0.35 * streak)[:, :, None]
    # Roof deck: the spec's colour, or one of the usual membranes and gravels picked by the name
    roof = rgb(spec['facade'].get('roof') or ROOF_TONES[seed % len(ROOF_TONES)])
    # (a gabled building has no spire: its accent band holds the wall colour, for the gable ends)
    gabled = any(p.get('roof') == 'gable' for p in spec['parts'])
    accent = rgb(spec['facade'].get('accent', spec['facade'].get('wall', '#c9ccd0') if gabled else '#c9ccd0'))
    r0, a0 = rows, int(hpx * V_ROOF_TOP)
    # The roof surface: speckled gravel or membrane, sheet seams, and broad patchy weathering
    nr = a0 - r0
    deck = 1 + (rng.random((nr, WPX), dtype=np.float32) - 0.5) * 0.14
    kx = np.interp(np.arange(WPX), np.linspace(0, WPX, 9), np.append(rng.random(8), 0)[[0, 1, 2, 3, 4, 5, 6, 7, 0]])
    ky = np.interp(np.arange(nr), np.linspace(0, nr, 4), rng.random(4))
    deck *= 0.93 + 0.10 * kx[None, :] + 0.05 * ky[:, None]
    deck[:, ::WPX // 16] *= 0.86            # sheet seams
    deck[int(nr * 0.36)] *= 0.88            # a cross seam
    img[r0:a0] = roof[None, None, :] * deck[:, :, None]
    img[a0:] = accent
    # The accent band's right half: the wall colour (parapets, penthouses) and plant metal (rooftop units)
    img[a0:, WPX // 2:WPX * 3 // 4] = rgb(fac['wall']) * 0.97
    img[a0:, WPX * 3 // 4:] = rgb('#9a9ea1')
    rel[r0:] = 0.5
    img = np.clip(img, 0, 1)
    # Normal map from the relief (U wraps)
    k = 2.2
    dx = (np.roll(rel, -1, 1) - np.roll(rel, 1, 1)) * k
    dy = np.zeros_like(rel)
    dy[1:-1] = (rel[2:] - rel[:-2]) * k
    nz = 1.0 / np.sqrt(dx * dx + dy * dy + 1)
    nrm = np.stack([-dx * nz * 0.5 + 0.5, -dy * nz * 0.5 + 0.5, nz * 0.5 + 0.5], -1)
    os.makedirs(os.path.join(DATA, '.cache/tex'), exist_ok=True)
    images = []
    # The normal map is saved at half size: it stays uncompressed on the GPU (ETC1S wrecks
    # normals), so at full size it was 4/5 of a hero's texture memory once the colour map is KTX2
    nrm = nrm.reshape(hpx // 2, 2, WPX // 2, 2, 3).mean((1, 3))
    for arr, suffix, cs, q in ((img, 'bc', 'sRGB', 72 if lean else 80), (nrm, 'n', 'Non-Color', 70 if lean else 78)):
        hh, ww = arr.shape[:2]
        im = bpy.data.images.new(f'{name}_{suffix}', ww, hh, alpha=False)
        px = np.ones((hh, ww, 4), np.float32)
        px[:, :, :3] = arr
        im.pixels.foreach_set(px.ravel())
        im.filepath_raw = os.path.join(DATA, '.cache/tex', f'{name}_{suffix}.jpg')
        im.file_format = 'JPEG'
        bpy.context.scene.render.image_settings.quality = q
        im.save(quality=q)
        im.source = 'FILE'
        im.reload()
        im.colorspace_settings.name = cs
        images.append(im)
    return images


def clean_poly(poly, tol=0.08):
    """Drop repeated and collinear points; return it counter-clockwise in Blender XY (x east, y north)."""
    pts = [(float(x), -float(z)) for x, z in poly]
    out = []
    for p in pts:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > tol:
            out.append(p)
    if len(out) > 1 and math.hypot(out[0][0] - out[-1][0], out[0][1] - out[-1][1]) <= tol:
        out.pop()
    keep = []
    n = len(out)
    for i in range(n):
        a, b, c = out[i - 1], out[i], out[(i + 1) % n]
        cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(cross) > tol * max(math.hypot(b[0] - a[0], b[1] - a[1]), math.hypot(c[0] - b[0], c[1] - b[1])):
            keep.append(b)
    out = keep if len(keep) >= 3 else out
    area = sum(out[i][0] * out[(i + 1) % len(out)][1] - out[(i + 1) % len(out)][0] * out[i][1] for i in range(len(out))) / 2
    return out if area > 0 else out[::-1]


def pt_in(q, poly):
    x, y, c = q[0], q[1], False
    for i in range(len(poly)):
        a, b = poly[i], poly[i - 1]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c


def clip_y(poly, y0, sign):
    """The part of a polygon with sign * (y - y0) >= 0 (Sutherland-Hodgman)."""
    out = []
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        da, db = sign * (a[1] - y0), sign * (b[1] - y0)
        if (da >= 0) != (db >= 0):
            t = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * t, y0))
        if db >= 0:
            out.append(b)
    return out


def inset_poly(poly, d):
    """Mitred inward offset of a counter-clockwise polygon (small d only)."""
    n, out = len(poly), []
    for i in range(n):
        a, b, c = poly[i - 1], poly[i], poly[(i + 1) % n]
        l0, l1 = math.hypot(b[0] - a[0], b[1] - a[1]) or 1, math.hypot(c[0] - b[0], c[1] - b[1]) or 1
        n0 = (-(b[1] - a[1]) / l0, (b[0] - a[0]) / l0)
        n1 = (-(c[1] - b[1]) / l1, (c[0] - b[0]) / l1)
        k = d / max(1 + n0[0] * n1[0] + n0[1] * n1[1], 0.35)
        out.append((b[0] + (n0[0] + n1[0]) * k, b[1] + (n0[1] + n1[1]) * k))
    return out


def roof_kit(quad, poly, hi, others, seed, tall, plain, cornice=False):
    """What stands on a flat roof: a parapet with a coping, and (unless `plain`) a mechanical
    penthouse or two and a scatter of rooftop units, all seeded by the building's name."""
    import random
    n = len(poly)
    area = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)) / 2
    if area < 40:
        return
    vp = V_ACCENT + 0.003
    pp, th = (1.2 if tall else 0.9), 0.45
    inner = inset_poly(poly, th)
    up = [(U_PARAPET, vp)] * 4
    if all(pt_in(q, poly) for q in inner):
        for i in range(n):
            a, b, ai, bi = poly[i], poly[(i + 1) % n], inner[i], inner[(i + 1) % n]
            if math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05:
                continue
            quad([(a[0], a[1], hi), (b[0], b[1], hi), (b[0], b[1], hi + pp), (a[0], a[1], hi + pp)], up)
            quad([(a[0], a[1], hi + pp), (b[0], b[1], hi + pp), (bi[0], bi[1], hi + pp), (ai[0], ai[1], hi + pp)], up)
            quad([(bi[0], bi[1], hi), (ai[0], ai[1], hi), (ai[0], ai[1], hi + pp), (bi[0], bi[1], hi + pp)], up)
    if cornice:   # a projecting ledge at the roofline, under the parapet
        outer = inset_poly(poly, -0.55)
        z0, z1 = hi - 0.45, hi
        for i in range(n):
            a, b, ao, bo = poly[i], poly[(i + 1) % n], outer[i], outer[(i + 1) % n]
            if math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05:
                continue
            quad([(b[0], b[1], z0), (a[0], a[1], z0), (ao[0], ao[1], z0), (bo[0], bo[1], z0)], up)
            quad([(ao[0], ao[1], z0), (bo[0], bo[1], z0), (bo[0], bo[1], z1), (ao[0], ao[1], z1)], up)
            quad([(ao[0], ao[1], z1), (bo[0], bo[1], z1), (b[0], b[1], z1), (a[0], a[1], z1)], up)
    if plain or area < 150:
        return
    rnd = random.Random(seed)
    # Work in a frame along the longest wall
    L, ux, uy = 0, 1, 0
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        ln = math.hypot(b[0] - a[0], b[1] - a[1])
        if ln > L:
            L, ux, uy = ln, (b[0] - a[0]) / ln, (b[1] - a[1]) / ln
    ss = [q[0] * ux + q[1] * uy for q in poly]
    tt = [-q[0] * uy + q[1] * ux for q in poly]
    W = lambda s_, t_: (s_ * ux - t_ * uy, s_ * uy + t_ * ux)
    placed = []

    def free(s_, t_, w, d, h, margin):
        hw, hd = w / 2 + margin, d / 2 + margin
        pts = [W(s_, t_)] + [W(s_ + i * hw, t_ + j * hd) for i in (-1, 1) for j in (-1, 1)]
        if not all(pt_in(q, poly) for q in pts):
            return False
        for op, olo, ohi in others:   # under (or inside) a taller part of the same building
            if ohi > hi + 0.5 and olo < hi + h and any(pt_in(q, op) for q in pts):
                return False
        return all(abs(s_ - o[0]) > (w + o[2]) / 2 + 1 or abs(t_ - o[1]) > (d + o[3]) / 2 + 1 for o in placed)

    def box(s_, t_, w, d, h, useU, topV):
        c = [W(s_ - w / 2, t_ - d / 2), W(s_ + w / 2, t_ - d / 2), W(s_ + w / 2, t_ + d / 2), W(s_ - w / 2, t_ + d / 2)]
        for i in range(4):
            a, b = c[i], c[(i + 1) % 4]
            quad([(a[0], a[1], hi), (b[0], b[1], hi), (b[0], b[1], hi + h), (a[0], a[1], hi + h)], [(useU, vp)] * 4)
        quad([(q[0], q[1], hi + h) for q in c], [topV] * 4)
        placed.append((s_, t_, w, d))

    def scatter(count, size, margin, useU, topV, spread):
        sm, tm = (min(ss) + max(ss)) / 2, (min(tt) + max(tt)) / 2
        se, te = (max(ss) - min(ss)) * spread, (max(tt) - min(tt)) * spread
        for _ in range(count):
            w, d, h = size()
            for _try in range(24):
                s_, t_ = sm + rnd.uniform(-se, se), tm + rnd.uniform(-te, te)
                if free(s_, t_, w, d, h, margin):
                    box(s_, t_, w, d, h, useU, topV)
                    break

    r = math.sqrt(area)
    # Mechanical penthouse(s): lift overruns and plant rooms, set well back from the edge
    scatter(3 if area > 9000 else 2 if area > 3000 else 1,
            lambda: (min(max(r * rnd.uniform(0.26, 0.36), 5), 24), min(max(r * rnd.uniform(0.16, 0.22), 4), 13), rnd.uniform(3.2, 4.6)),
            2.5, U_PARAPET, (0.5 + 1 / 32, V_ROOF), 0.22)
    # Rooftop units: chillers, air handlers, fans
    scatter(min(22, int(area / 350) + 1), lambda: (rnd.uniform(2.2, 4.2), rnd.uniform(1.6, 2.6), rnd.uniform(1.1, 2.0)),
            1.6, U_PLANT, (U_PLANT, vp), 0.4)


def build(spec):
    name = spec['id']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts = [p for p in spec['parts'] if p.get('top') and len(p['poly']) >= 3]
    # steps: hand-written setbacks on a part. Above each step's `from` height the
    # plan is the part's polygon scaled by `scale` about `about` ([x, z], default
    # its centroid): {"from": 150, "scale": 0.85}
    stepped = []
    for p in parts:
        steps = sorted(p.get('steps', []), key=lambda t: t['from'])
        if not steps:
            stepped.append(p)
            continue
        cx = sum(q[0] for q in p['poly']) / len(p['poly'])
        cz = sum(q[1] for q in p['poly']) / len(p['poly'])
        cuts = [{'from': p.get('min', 0), 'scale': 1.0}] + steps
        for i, t in enumerate(cuts):
            hi = cuts[i + 1]['from'] if i + 1 < len(cuts) else p['top']
            ax, az = t.get('about', [cx, cz])
            k = t['scale']
            stepped.append({**{kk: v for kk, v in p.items() if kk != 'steps'}, 'min': t['from'], 'top': hi,
                            'poly': [[ax + (q[0] - ax) * k, az + (q[1] - az) * k] for q in p['poly']],
                            **({'roof': 'flat'} if i + 1 < len(cuts) else {})})
    parts = stepped
    if not parts:
        raise SystemExit(f'{name}: no parts')
    extras = spec.get('extras', [])
    H = max([p['top'] + (p.get('roofH', 0) if p.get('roof') in ('pyramid', 'gable') else 0) for p in parts])
    Hfull = max([H] + [e['top'] for e in extras])
    fac = {**DEFAULTS, **spec['facade']}
    bay = fac['bayM']
    global WPX
    WPX = tex_width(H)
    verts, uvs, faces = [], [], []   # faces: tuples of vertex indices (verts are per-face: flat shading)

    def quad(pts, uv):
        i = len(verts)
        verts.extend(pts)
        uvs.extend(uv)
        faces.append(tuple(range(i, i + len(pts))))

    vw = lambda yy: yy / H * V_WALL
    for pi, p in enumerate(parts):
        poly = clean_poly(p['poly'])
        lo, hi = float(p.get('min', 0)), float(p['top'])
        if hi - lo < 0.2:
            continue
        n = len(poly)
        for i in range(n):
            a, b = poly[i], poly[(i + 1) % n]
            ln = math.hypot(b[0] - a[0], b[1] - a[1])
            if ln < 0.05:
                continue
            nb = max(1, round(ln / bay))
            u0 = ((pi * 3 + i * 5) % NB) / NB
            u1 = u0 + nb / NB
            quad([(a[0], a[1], lo), (b[0], b[1], lo), (b[0], b[1], hi), (a[0], a[1], hi)],
                 [(u0, vw(lo)), (u1, vw(lo)), (u1, vw(hi)), (u0, vw(hi))])
        ruv = lambda q: (q[0] / (bay * NB), V_ROOF + 0.004 * math.sin(q[1] * 0.1))
        # A flat roof takes the whole roof surface at square texels, mirrored back and forth along y
        mpp = ROOF_REPEAT * bay * NB / WPX
        band = tex_height(H) * (V_ROOF_TOP - V_WALL) * 0.8 * mpp
        def flat_uv(q, k):   # k: which strip of the roof (each strip runs the surface the other way)
            t = min(max(q[1] / band - k, 0), 1)
            return (q[0] / (ROOF_REPEAT * bay * NB), V_WALL + (V_ROOF_TOP - V_WALL) * (0.1 + 0.8 * (1 - t if k % 2 else t)))
        if p.get('roof') == 'pyramid' and p.get('roofH'):
            cx = sum(q[0] for q in poly) / n
            cy = sum(q[1] for q in poly) / n
            apex = (cx, cy, hi + p['roofH'])
            for i in range(n):
                a, b = poly[i], poly[(i + 1) % n]
                if p.get('roofFacade'):   # a glazed / clad pyramid: carry the wall texture up it
                    ln = math.hypot(b[0] - a[0], b[1] - a[1])
                    nb = max(1, round(ln / bay))
                    quad([(a[0], a[1], hi), (b[0], b[1], hi), apex], [(0, vw(hi)), (nb / NB, vw(hi)), (nb / NB / 2, vw(min(apex[2], H)))])
                else:
                    quad([(a[0], a[1], hi), (b[0], b[1], hi), apex], [ruv(a), ruv(b), ruv(apex)])
        elif p.get('roof') == 'gable' and p.get('roofH'):
            # A pitched roof over the plan's tightest bounding rectangle, ridge along its long side
            # (for near-rectangular plans: sheds, clubhouses, wharf restaurants), with a small overhang
            best = None
            for i in range(n):
                a, b = poly[i], poly[(i + 1) % n]
                ln = math.hypot(b[0] - a[0], b[1] - a[1])
                if ln < 0.5:
                    continue
                ux, uz = (b[0] - a[0]) / ln, (b[1] - a[1]) / ln
                ss = [q[0] * ux + q[1] * uz for q in poly]
                tt = [-q[0] * uz + q[1] * ux for q in poly]
                ar = (max(ss) - min(ss)) * (max(tt) - min(tt))
                if best is None or ar < best[0]:
                    best = (ar, ux, uz, min(ss), max(ss), min(tt), max(tt))
            _, ux, uz, s0, s1, t0, t1 = best
            if s1 - s0 < t1 - t0:   # ridge along the long side
                ux, uz, s0, s1, t0, t1 = -uz, ux, t0, t1, -s1, -s0
            ov = 0.4
            s0, s1, t0, t1, tm = s0 - ov, s1 + ov, t0 - ov, t1 + ov, (t0 + t1) / 2
            P = lambda s_, t_, y: (s_ * ux - t_ * uz, s_ * uz + t_ * ux, y)
            rh = hi + p['roofH']
            for ta, tb in ((t0, tm), (tm, t1)):
                pts = [P(s0, ta, hi if ta != tm else rh), P(s1, ta, hi if ta != tm else rh), P(s1, tb, hi if tb != tm else rh), P(s0, tb, hi if tb != tm else rh)]
                quad(pts, [(0, V_ROOF), ((s1 - s0) / (bay * NB), V_ROOF), ((s1 - s0) / (bay * NB), V_ROOF + 0.004), (0, V_ROOF + 0.004)])
            for se in (s0 + ov, s1 - ov):   # gable ends, in the plain wall colour (the accent band)
                g = [P(se, t0 + ov, hi), P(se, t1 - ov, hi), P(se, tm, rh)]
                quad(g, [(0, V_ACCENT + 0.003)] * 3)
            quad([P(s0, t0, hi), P(s0, t1, hi), P(s1, t1, hi), P(s1, t0, hi)], [(0, V_ROOF)] * 4)   # soffit
        else:
            if spec.get('roofKit', True):
                others = [(clean_poly(o['poly']), float(o.get('min', 0)), float(o['top'])) for oi, o in enumerate(parts) if oi != pi]
                roof_kit(quad, poly, hi, others, sum(ord(c) for c in name) * 31 + pi, H > 25, fac['style'] == 'garage' or hi - lo < 5,
                         cornice=fac['style'] == 'punched' and hi - lo >= 8 and spec.get('autoZones', True) and not spec['facade'].get('zones'))
            # The cap, cut into strips one roof-surface band deep (a UV can't fold inside a triangle)
            ys = [q[1] for q in poly]
            for k in range(math.floor(min(ys) / band), math.floor(max(ys) / band) + 1):
                strip = clip_y(clip_y(poly, k * band, 1), (k + 1) * band, -1)
                if len(strip) < 3:
                    continue
                for tri in tessellate_polygon([[Vector((q[0], q[1], 0)) for q in strip]]):
                    t = [strip[j] for j in tri]
                    ar = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])
                    if abs(ar) < 1e-4:
                        continue
                    if ar < 0:   # tessellate_polygon's winding varies: make the cap face up
                        t = t[::-1]
                    quad([(q[0], q[1], hi) for q in t], [flat_uv(q, k) for q in t])
    for e in extras:   # spires, masts, flagpoles: tapered prisms in the accent colour
        if e['type'] != 'spire':
            raise SystemExit(f"{name}: unknown extra {e['type']}")
        sides = e.get('sides', 6)
        r0, r1 = e.get('r', 1.0), e.get('rTop', e.get('r', 1.0) * 0.25)
        ex, ey = e['x'], -e['z']
        ring = lambda r, zz: [(ex + r * math.cos(2 * math.pi * k / sides), ey + r * math.sin(2 * math.pi * k / sides), zz) for k in range(sides)]
        lo, hi = ring(r0, e['base']), ring(r1, e['top'])
        v = V_ACCENT + 0.003 if not e.get('roofColour') else V_ROOF
        for k in range(sides):
            k2 = (k + 1) % sides
            quad([lo[k], lo[k2], hi[k2], hi[k]], [(0.1, v), (0.2, v), (0.2, v + 0.002), (0.1, v + 0.002)])
        quad(hi, [(0.1 + 0.01 * k, v) for k in range(sides)])
    # Centre the plan bounding box on the origin; remember where that is in the layout frame
    xs, ys = [v[0] for v in verts], [v[1] for v in verts]
    ox, oy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    verts = [(v[0] - ox, v[1] - oy, v[2]) for v in verts]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    uvl = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = uvs[mesh.loops[li].vertex_index]
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bc, nm = make_textures(spec, H, name)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = spec['facade'].get('roughness', 0.45 if fac['style'] in ('curtain', 'grid') else 0.8)
    bsdf.inputs['Metallic'].default_value = 0.0
    t1 = nt.nodes.new('ShaderNodeTexImage')
    t1.image = bc
    nt.links.new(t1.outputs['Color'], bsdf.inputs['Base Color'])
    t2 = nt.nodes.new('ShaderNodeTexImage')
    t2.image = nm
    nmap = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(t2.outputs['Color'], nmap.inputs['Color'])
    nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    mesh.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_image_format='AUTO', export_animations=False, export_cameras=False, export_lights=False,
                              export_tangents=False, export_vertex_color='NONE')
    tris = sum(len(f) - 2 for f in faces)
    info = {'id': name, 'file': name + '.glb', 'bboxM': [round(max(xs) - min(xs), 2), round(Hfull, 2), round(max(ys) - min(ys), 2)],
            'roofM': round(H, 2), 'originOffsetM': [round(ox, 2), round(-oy, 2)], 'tris': tris,
            'kb': round(os.path.getsize(path) / 1024)}
    if PREVIEW:
        render_preview(obj, name, Hfull, max(max(xs) - min(xs), max(ys) - min(ys)))
    return info


def render_preview(obj, name, H, W):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 12
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 1280, 900
    sc.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.70, 0.95, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sc.world = world
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(55), 0, math.radians(-35))
    sc.collection.objects.link(sun)
    bpy.ops.mesh.primitive_plane_add(size=max(W, H) * 8)
    g = bpy.context.object
    gm = bpy.data.materials.new('g')
    gm.diffuse_color = (0.32, 0.33, 0.34, 1)
    g.data.materials.append(gm)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens = 45
    sc.collection.objects.link(cam)
    sc.camera = cam
    os.makedirs(PREV, exist_ok=True)
    dist = max(H * 1.45, W * 2.6)
    # Two views side by side: from the south-west (street level-ish) and the north-east (higher)
    for tag, az, el in (('sw', 215, 12), ('ne', 40, 28)):
        a, e = math.radians(az), math.radians(el)
        # az: compass bearing of the camera from the building (0 north, 90 east)
        cam.location = (dist * math.sin(a) * math.cos(e), dist * math.cos(a) * math.cos(e), H * 0.45 + dist * math.sin(e))
        d = Vector((0, 0, H * 0.48)) - cam.location
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.resolution_x, sc.render.resolution_y = 640, 900
        sc.render.filepath = os.path.join(PREV, f'{name}_{tag}.png')
        bpy.ops.render.render(write_still=True)


built = {}
if os.path.exists(BUILT):
    with open(BUILT) as f:
        built = json.load(f)
for i in ids:
    with open(os.path.join(SPECS, i + '.json')) as f:
        spec = json.load(f)
    info = build(spec)
    built[i] = info
    print(f"BUILT {i}: {info['bboxM'][0]:.0f} x {info['bboxM'][2]:.0f} x {info['bboxM'][1]:.0f} m, {info['tris']} tris, {info['kb']} KB")
    with open(BUILT, 'w') as f:   # after every building, so a stopped run keeps its record
        json.dump(dict(sorted(built.items())), f, indent=1)
        f.write('\n')
