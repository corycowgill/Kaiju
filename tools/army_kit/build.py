"""The army's vehicles: models put together here and painted by baking (Blender, no assets needed).

  blender -b -P tools/army_kit/build.py -- [names...] [--preview dir]

Each design in vehicles.py makes assets/military/<name>.glb: one mesh a moving part (hull, turret, gun, rotor_main...), all
on one sheet (colour, bumps, roughness and metal, and what shines), and empty nodes for its muzzles. The pictures are taken
from a detailed twin with bolts, slats, seams and lettering on it, its paint worn at the edges and dirty in the corners.
"""
import math
import os
import sys

import bpy
import bmesh
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
import vehicles  # noqa: E402
from nodes import N, lin  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'assets', 'military')
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = None
if '--preview' in args:
    i = args.index('--preview')
    PREVIEW = args[i + 1]
    del args[i:i + 2]
B3 = lambda p: (float(p[0]), -float(p[1]), float(p[2]))


# what each material is under its dirt: colour, roughness, metal
BASE = {'rubber': ('#1b1a19', 0.92, 0.0), 'steel': ('#5a544b', 0.55, 0.75), 'gun': ('#2b2d2d', 0.45, 0.65), 'glass': ('#0c1418', 0.07, 0.0), 'canvas': ('#7a6c4a', 0.95, 0.0), 'canvas2': ('#4d5238', 0.95, 0.0),
        'white': ('#d8d6cc', 0.7, 0.0), 'black': ('#121212', 0.85, 0.1), 'gap': ('#0b0b0a', 0.95, 0.0), 'yellow': ('#c99a1e', 0.65, 0.0), 'red': ('#9b2a20', 0.65, 0.0), 'orange': ('#c5561c', 0.65, 0.0), 'silver': ('#8d9092', 0.35, 0.85), 'burnt': ('#453a34', 0.5, 0.8), 'wood': ('#6d5236', 0.9, 0.0),
        'lamp': ('#e9e4d2', 0.2, 0.0), 'tail': ('#7a120c', 0.3, 0.0), 'glow': ('#ffffff', 0.4, 0.0), 'copper': ('#a8683c', 0.35, 0.9)}
SHINE = {'lamp': (1.0, 0.86, 0.6, 0.55), 'tail': (1.0, 0.06, 0.02, 0.6)}


def material(M, name):
    """Four pictures from one set of nodes: colour, roughness and metal, bumps, light. switch(mode) says which."""
    m = bpy.data.materials.new(name)
    n = N(m)
    geo = n.new('ShaderNodeNewGeometry')
    n.pos = geo.outputs['Position']
    base = name.split('.')[0]
    sep = n.new('ShaderNodeSeparateXYZ')
    n.put(sep.inputs[0], n.pos)
    nz = n.new('ShaderNodeSeparateXYZ')
    n.put(nz.inputs[0], geo.outputs['True Normal'])
    paint = base in ('paint', 'paint2')
    soft = base in ('canvas', 'canvas2')
    flat = base in ('gap', 'glow', 'lamp', 'tail', 'glass')
    ao = n.new('ShaderNodeAmbientOcclusion', samples=12, only_local=True)
    ao.inputs['Distance'].default_value = 0.45
    ao = ao.outputs['AO']
    bev = n.new('ShaderNodeBevel', samples=6)
    bev.inputs['Radius'].default_value = 0.022 if not soft else 0.07
    wide = n.new('ShaderNodeBevel', samples=6)
    wide.inputs['Radius'].default_value = 0.04
    dot = n.new('ShaderNodeVectorMath', operation='DOT_PRODUCT')
    n.put(dot.inputs[0], wide.outputs[0])
    n.put(dot.inputs[1], geo.outputs['True Normal'])
    fine, big = n.noise(9.0, 5.0, seed=1.0), n.noise(0.9, 3.0, seed=2.0)
    # the edges the paint has gone from (not the corners: those are where it is dark)
    edge = n.math('MULTIPLY', n.step(n.math('SUBTRACT', 1.0, dot.outputs['Value']), 0.03, 0.2), n.step(ao, 0.55, 0.85))
    wear = n.math('MULTIPLY', edge, n.step(fine, 0.62 - 0.3 * M.wear, 0.72 - 0.22 * M.wear))
    if paint:
        if base == 'paint':
            a, b = n.noise(M.blotch, 2.0, 0.7, seed=3.0 + len(M.name)), n.noise(M.blotch * 1.15, 2.0, 0.7, seed=9.0 + len(M.name))
            col = n.mix(n.step(a, 0.535, 0.55), lin(M.camo[0]), lin(M.camo[1]))
            col = n.mix(n.step(b, 0.6, 0.615), col, lin(M.camo[2]))
        else:
            col = lin(M.spare)
        col = n.mix(1.0, col, (1.4, 1.4, 1.4, 1), 'MULTIPLY')   # (the game's evenings are dark)
        rough, metal = M.rough, M.metal
    else:
        c, rough, metal = BASE[base]
        col = lin(c)
        if base == 'glow':
            col = lin(tuple(0.08 + 0.55 * x for x in M.glow))
    if not flat:
        col = n.mix(n.step(big, 0.3, 0.75), n.mix(1.0, col, (0.8, 0.8, 0.8, 1), 'MULTIPLY'), n.mix(1.0, col, (1.12, 1.1, 1.06, 1), 'MULTIPLY'))
        col = n.mix(n.step(fine, 0.35, 0.7, 0.0, 0.22), col, n.mix(1.0, col, (0.62, 0.6, 0.56, 1), 'MULTIPLY'))
        # rain down the sides
        streak = n.math('MULTIPLY', n.step(n.noise(1.0, 4.0, at=n.scaled(7, 7, 0.55), seed=5.0), 0.56, 0.74), n.step(n.math('ABSOLUTE', nz.outputs[2]), 0.6, 0.25))
        col = n.mix(n.math('MULTIPLY', streak, 0.4 if paint else 0.2), col, (0.035, 0.028, 0.02, 1))
        col = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1.0, n.step(ao, 0.25, 0.95)), 0.82), col, n.mix(1.0, col, (0.16, 0.14, 0.12, 1), 'MULTIPLY'))
        if paint:
            col = n.mix(n.math('MULTIPLY', wear, 0.9), col, lin('#85817a'))
        elif base in ('steel', 'gun', 'burnt', 'silver'):
            col = n.mix(n.math('MULTIPLY', edge, 0.7), col, lin('#a39d92'))
        if M.dust > 0:
            low = n.step(sep.outputs[2], M.dust_top, 0.0)
            top = n.math('MULTIPLY', n.step(nz.outputs[2], 0.5, 0.95), 0.28)
            d = n.math('MULTIPLY', n.math('MAXIMUM', low, top), n.math('MULTIPLY', n.step(n.noise(2.3, 5.0, seed=6.0), 0.28, 0.72), M.dust))
            col = n.mix(d, col, lin(M.dust_colour))
            rough_d = d
        else:
            rough_d = 0.0
        r = n.math('ADD', rough, n.step(fine, 0.3, 0.7, -0.09, 0.09))
        r = n.math('SUBTRACT', r, n.math('MULTIPLY', wear if paint else edge, 0.25))
        r = n.math('ADD', r, n.math('MULTIPLY', rough_d, 0.35), clamp=True)
        me = n.math('MULTIPLY', n.math('ADD', metal, n.math('MULTIPLY', wear if paint else 0.0, 0.7)), n.math('SUBTRACT', 1.0, rough_d), clamp=True)
    else:
        r, me = rough, metal
        if base == 'glass':
            col = n.mix(n.step(sep.outputs[2], 0.0, 4.0), col, lin('#1d3038'))
    comb = n.new('ShaderNodeCombineColor')
    n.put(comb.inputs[0], ao if not flat else 1.0)
    n.put(comb.inputs[1], r)
    n.put(comb.inputs[2], me)
    shine = SHINE.get(base) or (tuple(M.glow) + (1.0,) if base == 'glow' else None)
    out = n.new('ShaderNodeOutputMaterial')
    em, dif = n.new('ShaderNodeEmission'), n.new('ShaderNodeBsdfDiffuse')
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.0 if flat else 0.35 if soft else 0.14
    bump.inputs['Distance'].default_value = 0.03
    n.put(bump.inputs['Height'], n.noise(3.0, 4.0, 1.2, seed=8.0) if soft else n.noise(26.0, 3.0, seed=7.0))
    n.put(bump.inputs['Normal'], bev.outputs[0])
    n.put(dif.inputs['Normal'], bump.outputs[0])

    def switch(mode):
        for s in (out.inputs[0], em.inputs[0]):
            while s.is_linked:
                n.t.links.remove(s.links[0])
        em.inputs[1].default_value = 1.0
        if mode == 'normal':
            n.t.links.new(dif.outputs[0], out.inputs[0])
            return
        n.t.links.new(em.outputs[0], out.inputs[0])
        v = {'color': col, 'orm': comb.outputs[0], 'emit': tuple(x * shine[3] for x in shine[:3]) + (1.0,) if shine else (0, 0, 0, 1)}[mode]
        n.put(em.inputs[0], v)
    return m, switch


def oriented(S):
    """The solid's faces as (points in order, facing out)."""
    bm = bmesh.new()
    at, back = {}, {}
    key = lambda p: tuple(round(float(c), 5) for c in p)
    for p in S:
        for q in p.pts:
            if key(q) not in at:
                at[key(q)] = v = bm.verts.new(B3(q))
                back[v] = key(q)
    faces = []
    for i, p in enumerate(S):
        vs = []
        for q in p.pts:
            v = at[key(q)]
            if not vs or (vs[-1] is not v and vs[0] is not v):
                vs.append(v)
        if len(vs) < 3:
            faces.append(None)
            continue
        try:
            faces.append(bm.faces.new(vs))
        except ValueError:
            faces.append(None)
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in faces if f])
    order = []
    for p, f in zip(S, faces):
        if f is None:
            order.append(None)
            continue
        idx = {}
        for i, q in enumerate(p.pts):
            idx.setdefault(key(q), i)
        order.append([idx[back[v]] for v in f.verts])
    bm.free()
    return order


def mesh(name, faces, mats):
    """faces: (points, material, solid's number). Corners are shared inside one solid only."""
    verts, idx, F, mi = [], {}, [], []
    for pts, m, s in faces:
        f = []
        for q in pts:
            k = (s,) + tuple(round(float(c), 5) for c in q)
            if k not in idx:
                idx[k] = len(verts)
                verts.append(B3(q))
            f.append(idx[k])
        F.append(f)
        mi.append(m)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], F)
    names = sorted(set(mi))
    for k in names:
        me.materials.append(mats[k][0] if mats else None)
    for p, m in zip(me.polygons, mi):
        p.material_index = names.index(m)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(34))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o, idx


def lettering(T, mats):
    c, nrm, up, size, words, mat, width = T
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y = words, size, 'CENTER', 'CENTER'
    for f in (r'C:\Windows\Fonts\arialbd.ttf',):
        if os.path.exists(f):
            cu.font = bpy.data.fonts.load(f, check_existing=True)
    cu.extrude = 0.004
    o = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    if width and o.dimensions.x > width:
        cu.size *= width / o.dimensions.x
    from mathutils import Matrix, Vector
    z = Vector(B3(nrm)).normalized()
    y = Vector(B3(up))
    y = (y - z * y.dot(z)).normalized()
    x = y.cross(z)
    o.matrix_world = Matrix(((x.x, y.x, z.x, -c[1] * 0 + c[0] + z.x * 0.004), (x.y, y.y, z.y, -c[1] + z.y * 0.004), (x.z, y.z, z.z, c[2] + z.z * 0.004), (0, 0, 0, 1)))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    me.transform(o.matrix_world)
    me.materials.clear()
    me.materials.append(mats[mat][0])
    bpy.data.objects.remove(o)
    q = bpy.data.objects.new('text', me)
    bpy.context.scene.collection.objects.link(q)
    return q


def select(objs, active):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def build(name, make):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'OPTIX'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type != 'CPU'
        s.cycles.device = 'GPU'
    except Exception as e:  # noqa: BLE001
        print('no GPU:', e)
    M = make()
    # every solid, facing out
    solids = {}   # (part, number) -> its faces' point orders
    for p in M.parts.values():
        for i, S in enumerate(p.solids):
            solids[p.name, i] = oriented(S)
    names = {q.mat for p in M.parts.values() for S in p.solids + p.floats for q in S} | {t[5] for p in M.parts.values() for t in p.texts}
    mats = {k: material(M, k) for k in names}

    # the detailed twin: everything, in one
    faces, k = [], 0
    for p in M.parts.values():
        for i, S in enumerate(p.solids):
            k += 1
            faces += [([q.pts[j] for j in o], q.mat, k) for q, o in zip(S, solids[p.name, i]) if o]
        for S in p.floats:
            k += 1
            faces += [([q.pts[j] for j in o], q.mat, k) for q, o in zip(S, oriented(S)) if o]
    hi, _ = mesh('hi', faces, mats)
    words = [lettering(t, mats) for p in M.parts.values() for t in p.texts]
    if words:
        select([hi] + words, hi)
        bpy.ops.object.join()

    # the light model's own faces (not the copies), unwrapped together
    own, k = [], 0
    for p in M.parts.values():
        for i, S in enumerate(p.solids):
            k += 1
            for j, (q, o) in enumerate(zip(S, solids[p.name, i])):
                if o and q.src is None:
                    own.append((p.name, i, j, [q.pts[c] for c in o], k))
    low, _ = mesh('low', [(pts, 'low', k) for _, _, _, pts, k in own], None)
    lm = bpy.data.materials.new('low')
    lm.use_nodes = True
    low.data.materials.clear()
    low.data.materials.append(lm)
    for f in low.data.polygons:
        f.material_index = 0
    select([low], low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=2.2 / M.sheet)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = low.data.uv_layers.active.data
    where = {}
    for f, (pn, i, j, pts, _) in zip(low.data.polygons, own):
        o = solids[pn, i][j]
        where[pn, i, j] = {c: tuple(uv[li].uv) for c, li in zip(o, f.loop_indices)}

    # bake
    s.cycles.samples = 24
    s.cycles.use_denoising = False
    bk = s.render.bake
    bk.use_selected_to_active, bk.cage_extrusion, bk.max_ray_distance, bk.margin, bk.use_clear = True, 0.055, 0.12, 6, True
    bk.margin_type = 'EXTEND'
    tex = lm.node_tree.nodes.new('ShaderNodeTexImage')
    lm.node_tree.nodes.active = tex
    pics = {}
    shines = any(k in ('glow', 'lamp', 'tail') for k in names)
    for mode in ('color', 'orm', 'normal') + (('emit',) if shines else ()):
        side = M.sheet if mode in ('color', 'normal') else M.sheet // 2   # (how rough it is and what shines: half as fine will do)
        im = pics[mode] = bpy.data.images.new(f'{name}_{mode}', side, side, alpha=False)
        im.colorspace_settings.name = 'sRGB' if mode in ('color', 'emit') else 'Non-Color'
        if mode == 'normal':
            im.generated_color = (0.5, 0.5, 1, 1)
        tex.image = im
        for _, sw in mats.values():
            sw(mode)
        select([hi, low], low)
        bpy.ops.object.bake(type='NORMAL' if mode == 'normal' else 'EMIT')
        im.pack()

    # the model itself
    fin = bpy.data.materials.new(name)
    fin.use_nodes = True
    t = fin.node_tree
    bs = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    nd = {}
    for mode, im in pics.items():
        nd[mode] = t.nodes.new('ShaderNodeTexImage')
        nd[mode].image = im
    t.links.new(nd['color'].outputs[0], bs.inputs['Base Color'])
    sp, nm = t.nodes.new('ShaderNodeSeparateColor'), t.nodes.new('ShaderNodeNormalMap')
    t.links.new(nd['orm'].outputs[0], sp.inputs[0])
    t.links.new(sp.outputs[1], bs.inputs['Roughness'])
    t.links.new(sp.outputs[2], bs.inputs['Metallic'])
    t.links.new(nd['normal'].outputs[0], nm.inputs['Color'])
    t.links.new(nm.outputs[0], bs.inputs['Normal'])
    if 'emit' in nd:
        t.links.new(nd['emit'].outputs[0], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = 1.0
    bpy.data.objects.remove(hi)
    bpy.data.objects.remove(low)
    made, tris = [], {}
    from mathutils import Vector
    for p in M.parts.values():
        fs, uvs, keys = [], [], []
        base = sum(len(q.solids) for q in list(M.parts.values())[:list(M.parts).index(p.name)])
        for i, S in enumerate(p.solids):
            for j, (q, o) in enumerate(zip(S, solids[p.name, i])):
                if not o:
                    continue
                w = where.get((p.name, i, j)) or where[M._protos[q.src[0]] + (q.src[1],)]
                fs.append(([q.pts[c] for c in o], 'x', base + i))
                uvs.append([w.get(c) or next(iter(w.values())) for c in o])
                keys.append((q.key, o))
        if not fs:
            o = bpy.data.objects.new(p.name, None)
            s.collection.objects.link(o)
        else:
            o, idx = mesh(p.name, fs, None)
            me = o.data
            me.materials.clear()
            me.materials.append(fin)
            layer = me.uv_layers.new(name='UVMap').data
            for f, u in zip(me.polygons, uvs):
                f.material_index = 0
                for li, c in zip(f.loop_indices, u):
                    layer[li].uv = c
            here = sorted({k[0] for k, _ in keys if k})
            if here:
                o.shape_key_add(name='Basis')
                for h in here:
                    kb = o.shape_key_add(name=h)
                    for f, (k, od) in zip(me.polygons, keys):
                        if k and k[0] == h:
                            for vi, c in zip(f.vertices, od):
                                kb.data[vi].co = B3(k[1][c])
            off = Vector(B3(p.pivot))
            me.transform(__import__('mathutils').Matrix.Translation(-off), shape_keys=True)
            tris[p.name] = sum(len(f.vertices) - 2 for f in me.polygons)
        made.append((p, o))
    objs = {p.name: o for p, o in made}
    for p, o in made:
        q = M.parts[p.parent] if p.parent else None
        o.location = Vector(B3(p.pivot - (q.pivot if q is not None else 0)))
        if q is not None:
            o.parent = objs[q.name]
        for e, at in p.ends.items():
            x = bpy.data.objects.new(e, None)
            s.collection.objects.link(x)
            x.parent = o
            x.location = Vector(B3(at - p.pivot))
            objs[e] = x
    select(list(objs.values()), next(iter(objs.values())))
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), use_selection=True, export_format='GLB', export_yup=True, export_animations=False, export_morph=True, export_morph_normal=False, export_image_format='AUTO')
    print(f'BUILT {name} {sum(tris.values())} tris {tris}, {len(own)} faces painted, twin {len(faces)}')
    if PREVIEW:
        preview(name, M, s, objs)


def preview(name, M, s, objs):
    from mathutils import Vector
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs.values() if o.type == 'MESH' for c in o.bound_box]
    lo, up = Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
    mid, size = (lo + up) / 2, (up - lo).length
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.62, 0.8, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 3.6, 0.02
    sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
    s.collection.objects.link(sun)
    g = bpy.data.meshes.new('g')
    g.from_pydata([(-60, -60, lo.z), (60, -60, lo.z), (60, 60, lo.z), (-60, 60, lo.z)], [], [(0, 1, 2, 3)])
    s.collection.objects.link(bpy.data.objects.new('g', g))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.lens = 60
    s.cycles.samples = 32
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = 1200, 760
    s.view_settings.view_transform = 'AgX'
    for i, (a, e) in enumerate(((-52, 20), (128, 34))):
        d = size * 1.32
        cam.location = mid + Vector((math.sin(math.radians(a)) * math.cos(math.radians(e)), -math.cos(math.radians(a)) * math.cos(math.radians(e)), math.sin(math.radians(e)))) * d
        cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(PREVIEW, f'{name}_{i}.png')
        bpy.ops.render.render(write_still=True)


for n in args or list(vehicles.ALL):
    build(n, vehicles.ALL[n])
