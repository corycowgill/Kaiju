"""blender -b -P tools/street_kit/build.py -- <chicago|nyc> [name ...] [--preview <dir>]

Builds a city's shared street buildings (kit.py says how; chicago.py and newyork.py have the buildings themselves):
assets/buildings/<city>/<prefix><name>.glb. Afterwards, for the web, the phones, the graphics card and the browser's store
(<match>: chicago/gen_low3_ or nyc/nyc_st_):
  node tools/optimize_assets.mjs '<match>' && node tools/make_mobile_assets.mjs '<match>'
  node tools/make_ktx2_assets.mjs '<match>' && node tools/make_asset_manifest.mjs
"""
import bpy, sys, os, math, tempfile
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import kit, importlib

REPO = os.path.dirname(os.path.dirname(HERE))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREV = None
if '--preview' in argv:
    i = argv.index('--preview')
    PREV = argv[i + 1]
    del argv[i:i + 2]
CITY = argv.pop(0)
PREFIX, module = {'chicago': ('gen_low3_', 'chicago'), 'nyc': ('nyc_st_', 'newyork')}[CITY]
buildings = importlib.import_module(module)
OUT = os.path.join(REPO, 'assets', 'buildings', CITY)
names = argv or list(buildings.ALL)
TMP = tempfile.mkdtemp()
FONT = next((f for f in ('C:/Windows/Fonts/arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if os.path.exists(f)), None)
# each side's right, up and out
VIEWS = {'F': ((1, 0, 0), (0, 0, 1), (0, -1, 0)), 'B': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), 'R': ((0, 1, 0), (0, 0, 1), (1, 0, 0)),
         'L': ((0, -1, 0), (0, 0, 1), (-1, 0, 0)), 'T': ((1, 0, 0), (0, 1, 0), (0, 0, 1))}
VIEWS = {k: tuple(np.array(a, float) for a in v) for k, v in VIEWS.items()}
SHARE = {'F': 1.0, 'R': 0.85, 'L': 0.85, 'B': 0.6, 'T': 0.55}   # how fine each picture is, next to the front's


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.samples, c.use_denoising, c.max_bounces, c.pixel_filter_type, c.filter_width = 48, False, 0, 'BLACKMAN_HARRIS', 1.15
    s.render.film_transparent = True
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    s.render.dither_intensity = 0
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        p.compute_device_type = 'OPTIX'
        p.get_devices()
        for d in p.devices:
            d.use = d.type == 'OPTIX'
        c.device = 'GPU'
    except Exception as e:
        print('no graphics card to render on:', e)
    return s


def mesh_of(name, polys, mats=None):
    V, F, M, slots = [], [], [], list(polys)
    for i, mat in enumerate(slots):
        for p in polys[mat]:
            F.append(list(range(len(V), len(V) + len(p))))
            V.extend(p)
            M.append(i)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    if mats:
        for m in slots:
            me.materials.append(mats.get(m))
        me.polygons.foreach_set('material_index', M)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def add_texts(B, mats):
    font = bpy.data.fonts.load(FONT) if FONT else None
    for s, b, u, v, size, words, mat, o, width, vertical in B.texts:
        c = bpy.data.curves.new('t', 'FONT')
        c.body = '\n'.join(words) if vertical else words
        c.size, c.align_x, c.align_y, c.space_line = size * 1.35, 'CENTER', 'CENTER', 0.78
        if font:
            c.font = font
        ob = bpy.data.objects.new('t', c)
        bpy.context.scene.collection.objects.link(ob)
        c.materials.append(mats.get(mat))
        bpy.context.view_layer.update()
        ob.scale = (min(1.0, width / max(ob.dimensions.x, 1e-3)) if width else 1.0, 1, 1)
        ob.location = kit.at(s, u, v, o, b)
        ob.rotation_euler = (math.pi / 2, 0, {'F': 0, 'R': math.pi / 2, 'B': math.pi, 'L': -math.pi / 2}[s])


def spread_edges(a, fill):
    """The colours at the building's outline carried out into the empty part, so none of the empty bleeds back in."""
    rgb, ok = a[..., :3].copy(), a[..., 3] > 0.95
    if not ok.any():
        return rgb
    rgb[~ok] = 0
    for _ in range(24):
        if ok.all():
            break
        s, n = np.zeros_like(rgb), np.zeros(ok.shape, np.float32)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            q, r = np.roll(ok, d, ax).copy(), np.roll(rgb, d, ax)
            e = [slice(None)] * 2
            e[ax] = 0 if d > 0 else -1
            q[tuple(e)] = False
            s += r * q[..., None]
            n += q
        new = (~ok) & (n > 0)
        rgb[new] = s[new] / n[new][:, None]
        ok |= new
    rgb[~ok] = fill if fill is not None else rgb[ok].mean(0)
    return rgb


def picture(s, mats, view, box, W, H):
    """The building from one side, in colour and by which way it faces. box: (r0, r1, u0, u1) in that side's right and up."""
    right, up, out = VIEWS[view]
    r0, r1, u0, u1 = box
    c = right * (r0 + r1) / 2 + up * (u0 + u1) / 2 + out * 200
    cam = s.camera
    cam.matrix_world = Matrix([[right[i], up[i], out[i], c[i]] for i in range(3)] + [[0, 0, 0, 1]])
    d = cam.data
    d.type, d.ortho_scale, d.clip_end, d.sensor_fit = 'ORTHO', (r1 - r0) if W >= H else (u1 - u0), 1000, 'HORIZONTAL' if W >= H else 'VERTICAL'
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    got = []
    for mode in (0, 1):
        mats.look(mode, right, up, out)
        s.view_settings.view_transform = 'Raw' if mode else 'Standard'
        f = os.path.join(TMP, f'side{mode}.png')
        s.render.filepath = f
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f)
        im.colorspace_settings.name = 'Non-Color'
        a = np.empty(W * H * 4, np.float32)
        im.pixels.foreach_get(a)
        bpy.data.images.remove(im)
        got.append(spread_edges(a.reshape(H, W, 4), np.array((0.5, 0.5, 1.0)) if mode else None))
    return got


def pack(sizes, W, H, pad=8):
    """On shelves, the tallest first. {k: (w, h)} -> {k: (x, y)}, or None if they don't fit."""
    x = y = shelf = 0
    at = {}
    for k, (w, h) in sorted(sizes.items(), key=lambda q: -q[1][1]):
        if x + w + pad > W:
            x, y, shelf = 0, y + shelf, 0
        if w + pad > W or y + h + pad > H:
            return None
        at[k] = (x + pad // 2, y + pad // 2)
        x += w + pad
        shelf = max(shelf, h + pad)
    return at


def image(a, name, raw):
    H, W = a.shape[:2]
    im = bpy.data.images.new(name, W, H)
    im.colorspace_settings.name = 'Non-Color' if raw else 'sRGB'
    px = np.ones((H, W, 4), np.float32)
    px[..., :3] = np.clip(a, 0, 1)
    im.pixels.foreach_set(px.ravel())
    im.filepath_raw, im.file_format = os.path.join(TMP, name + '.png'), 'PNG'
    im.save()
    im.pack()
    return im


def build(name):
    s = reset()
    mats = kit.Mats()
    B = buildings.ALL[name]()
    full = PREFIX + name
    hi = mesh_of('hi', B.hi, mats)
    add_texts(B, mats)
    s.camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(s.camera)
    pts = np.array([p for q, _ in B.lo for p in q])
    lo, up = pts.min(0), pts.max(0)
    ext, m = {}, 0.06
    for v in ('F', 'B', 'R', 'T') + (() if B.same else ('L',)):
        r, u = pts @ VIEWS[v][0], pts @ VIEWS[v][1]
        ext[v] = (r.min() - m, r.max() + m, u.min() - (m if v == 'T' else 0), u.max() + m)

    # the plain pieces of material the faces hidden behind others take: one each, as large as the largest that wants it
    plain = {}
    for q, own in B.lo:
        if own and own not in VIEWS:
            q = np.array(q)
            wide, high = np.linalg.norm(np.ptp(q[:, :2], 0)), max(0.2, np.ptp(q[:, 2]))
            if np.ptp(q[:, 2]) < 0.05:   # (a level face lies along x and y)
                wide, high = np.ptp(q[:, 0]), max(0.2, np.ptp(q[:, 1]))
            a = plain.get(own, (0, 0))
            plain[own] = (max(a[0], wide), max(a[1], high))
    if plain:
        boards = {}
        for i, (own, (wide, high)) in enumerate(plain.items()):
            x = 500 + i * 60
            boards[own] = [[(x - 1, 0, -1), (x + wide + 1, 0, -1), (x + wide + 1, 0, high + 1), (x - 1, 0, high + 1)]]
            ext[own] = (x, x + wide, 0, high)
        mesh_of('boards', boards, mats)

    def side_of(v):
        return v if v in VIEWS else 'F'

    def sizes(p):
        return {v: (max(8, round((e[1] - e[0]) * p * SHARE.get(v, 0.5))), max(8, round((e[3] - e[2]) * p * SHARE.get(v, 0.5)))) for v, e in ext.items()}

    for W, H in ((512, 512), (1024, 512), (1024, 1024)):   # the smallest sheet that shows 24 pixels a metre, or the largest
        a, b = 2.0, 34.0
        for _ in range(22):
            p = (a + b) / 2
            if pack(sizes(p), W, H):
                a = p
            else:
                b = p
        if a >= 24:
            break
    size, place = sizes(a), pack(sizes(a), W, H)
    col, nrm = np.full((H, W, 3), 0.4, np.float32), np.zeros((H, W, 3), np.float32)
    nrm[:] = (0.5, 0.5, 1)
    for v, e in ext.items():
        (w, h), (x, y), P = size[v], place[v], 4
        for sheet, im in zip((col, nrm), picture(s, mats, side_of(v), e, w, h)):
            q = np.pad(im, ((P, P), (P, P), (0, 0)), 'edge')
            X0, Y0, X1, Y1 = max(0, x - P), max(0, y - P), min(W, x + w + P), min(H, y + h + P)
            sheet[Y0:Y1, X0:X1] = q[Y0 - y + P:Y1 - y + P, X0 - x + P:X1 - x + P]
    mat = bpy.data.materials.new(full)
    mat.use_nodes = True
    t = mat.node_tree
    bs = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Roughness'].default_value, bs.inputs['Metallic'].default_value = 0.9, 0
    c, n, q = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeNormalMap')
    c.image, n.image = image(col, 'basecolor', False), image(nrm, 'normal', True)
    t.links.new(c.outputs[0], bs.inputs['Base Color'])
    t.links.new(n.outputs[0], q.inputs['Color'])
    t.links.new(q.outputs[0], bs.inputs['Normal'])

    L = mesh_of(full, {'x': [p for p, _ in B.lo]})
    me = L.data
    me.materials.append(mat)
    uv = me.uv_layers.new(name='UVMap').data
    for f, (_, own) in zip(me.polygons, B.lo):
        N = np.array(f.normal)
        v = max('FBRLT', key=lambda k: float(N @ VIEWS[k][2]) + (0.06 if k in 'FB' else 0))
        if own in VIEWS:
            v, own = own, None
        if v == 'L' and B.same:
            v = 'R'
        P = np.array([me.vertices[me.loops[li].vertex_index].co for li in f.loop_indices])
        r, u, e = P @ VIEWS[v][0], P @ VIEWS[v][1], ext[own or v]
        if own:
            r, u = r - r.min() + e[0], u - u.min() + e[2]
        (x, y), (w, h) = place[own or v], size[own or v]
        for li, a_, b_ in zip(f.loop_indices, r, u):
            uv[li].uv = ((x + (a_ - e[0]) / (e[1] - e[0]) * w) / W, (y + (b_ - e[2]) / (e[3] - e[2]) * h) / H)
    if not all(-0.01 < c < 1.01 for d in uv for c in d.uv):   # (the game has no direction for the bumps of such a face: black)
        raise ValueError(full + ': a face runs off its picture')
    bpy.ops.object.select_all(action='DESELECT')
    L.select_set(True)
    bpy.context.view_layer.objects.active = L
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, full + '.glb'), use_selection=True, export_format='GLB', export_yup=True, export_animations=False)
    print(f'BUILT {full} {up[0] - lo[0]:.1f} x {up[1] - lo[1]:.1f} x {up[2]:.1f} m, {sum(len(p.vertices) - 2 for p in L.data.polygons)} tris, sheet {W}x{H} at {a:.1f} px/m, detail {sum(len(p) for p in B.hi.values())} faces')
    if PREV:
        preview(s, L, full, up, lo)


def preview(s, L, full, up, lo):
    """The light model with its texture, in the sun: from the street corner and from behind."""
    for o in list(s.objects):
        o.hide_render = o is not L
    s.cycles.max_bounces, s.cycles.use_denoising, s.render.film_transparent = 3, True, False
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    bg = s.world.node_tree.nodes['Background']
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.45, 0.58, 0.8, 1), 0.75
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    s.collection.objects.link(sun)
    sun.data.energy, sun.data.color, sun.rotation_euler = 3.4, (1, 0.88, 0.72), (math.radians(52), 0, math.radians(-38))
    g = mesh_of('g', {'x': [[(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)]]})
    gm = bpy.data.materials.new('g')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.16, 0.16, 0.17, 1)
    g.data.materials.append(gm)
    c = s.camera
    c.data.type, c.data.lens, c.data.sensor_fit = 'PERSP', 42, 'HORIZONTAL'
    s.render.resolution_x, s.render.resolution_y = 960, 720
    size = max(up[0] - lo[0], up[1] - lo[1], up[2] * 1.15)
    for k, way in enumerate(((-0.75, -1.15, 0.5), (0.95, 1.0, 0.85))):
        p = Vector(way) * size * 1.35 + Vector((0, 0, up[2] * 0.4))
        c.location = p
        c.rotation_euler = (Vector((0, 0, up[2] * 0.42)) - p).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(PREV, f'{full}_{k}.png')
        bpy.ops.render.render(write_still=True)


for n in names:
    build(n)
