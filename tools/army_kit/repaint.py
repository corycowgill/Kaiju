"""New pictures for the army's walkers, on the shapes and the unwrapping they have (run by repaint.mjs, inside Blender):
what they were painted with (skins/) shaded in the corners, worn at the edges, with bumps, metal and lights of its own.

  blender -b -P tools/army_kit/repaint.py -- <folder with the unpacked models> [names...]
"""
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
from nodes import N, lin  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
WORK, names = args[0], args[1:]
SKINS = os.path.join(HERE, 'skins')
# model: which file's shape; lights: a mask of what shines; wear, dust; camo: for the cloth; grade: saturation and lightness
JOBS = {
    'mech': dict(model='mech', skin='mech', lights='mech_lights', wear=0.75, metal=0.55, rough=0.46, grade=(0.6, 0.95)),
    'boss': dict(model='mech', skin='boss', lights=None, wear=0.6, metal=0.6, rough=0.4, grade=(1.0, 0.92), only=('color',)),
    'soldier': dict(model='soldier', skin='soldier', lights=None, wear=0.2, metal=0.0, rough=0.82, camo=('#8a8d62', '#6b5639', '#b3a878'), gear='#7f7d5e'),
    'dreadnought': dict(model='dreadnought', skin='dreadnought', lights='red', wear=0.7, metal=0.14, rough=0.62, dust=0.5, camo_over=('#7b7d66', '#55524a'), grade=(1.0, 2.3)),
}


def paint(name, J):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    s.cycles.device = 'GPU'
    bpy.ops.import_scene.gltf(filepath=os.path.join(WORK, J['model'] + '.glb'))
    objs = [o for o in s.objects if o.type == 'MESH' and len(o.data.polygons) > 20]
    for o in list(s.objects):
        if o.type == 'MESH' and o not in objs:
            bpy.data.objects.remove(o)
    # two metres tall, whatever it was, so that every length below means the same
    from mathutils import Vector
    for o in objs:   # (as it stands at rest)
        for m in list(o.modifiers):
            o.modifiers.remove(m)
        w = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = w
        # Some of their triangles are wound the wrong way round for the surface they are in (the game draws both sides and
        # never minds). Baked like that their bumps point into the hull, and their corners' shade is that of the inside
        me = o.data
        lean = [c.vector.copy() for c in me.corner_normals]
        wrong = [f for f in me.polygons if f.normal.dot(sum((lean[i] for i in f.loop_indices), Vector())) < 0]
        for f in wrong:
            f.flip()
        if wrong:
            print('PAINTED', name, 'with', len(wrong), 'of', len(me.polygons), 'triangles turned round in', o.name)
    bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo, up = Vector([min(p[i] for p in P) for i in range(3)]), Vector([max(p[i] for p in P) for i in range(3)])
    k = 2.0 / max(up - lo)
    from mathutils import Matrix
    for o in objs:
        o.matrix_world = Matrix.Scale(k, 4) @ Matrix.Translation(-(lo + up) / 2) @ o.matrix_world
    bpy.context.view_layer.update()
    zlo = -(up.z - lo.z) / 2 * k

    m = bpy.data.materials.new(name)
    n = N(m)
    geo = n.new('ShaderNodeNewGeometry')
    n.pos = geo.outputs['Position']
    img = bpy.data.images.load(os.path.join(SKINS, J['skin'] + '.webp'))
    tex = n.new('ShaderNodeTexImage')
    tex.image = img
    skin = tex.outputs[0]
    rgb = n.new('ShaderNodeSeparateColor')
    n.put(rgb.inputs[0], skin)
    lum = n.new('ShaderNodeRGBToBW')
    n.put(lum.inputs[0], skin)
    lum = lum.outputs[0]
    nz, ps = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeSeparateXYZ')
    n.put(nz.inputs[0], geo.outputs['Normal'])
    n.put(ps.inputs[0], n.pos)
    ao = n.new('ShaderNodeAmbientOcclusion', samples=16)
    ao.inputs['Distance'].default_value = 0.16
    ao = ao.outputs['AO']
    bev, wide = n.new('ShaderNodeBevel', samples=8), n.new('ShaderNodeBevel', samples=8)
    bev.inputs['Radius'].default_value, wide.inputs['Radius'].default_value = 0.004, 0.012
    dot = n.new('ShaderNodeVectorMath', operation='DOT_PRODUCT')
    n.put(dot.inputs[0], wide.outputs[0])
    n.put(dot.inputs[1], geo.outputs['Normal'])
    fine, big = n.noise(38.0, 5.0, seed=1.0), n.noise(4.0, 3.0, seed=2.0)
    edge = n.math('MULTIPLY', n.step(n.math('SUBTRACT', 1.0, dot.outputs['Value']), 0.02, 0.16), n.step(ao, 0.5, 0.85))
    wear = n.math('MULTIPLY', edge, n.step(fine, 0.66 - 0.3 * J['wear'], 0.76 - 0.24 * J['wear']))

    col = skin
    if 'grade' in J:   # (less of the colour a toy has; lighter or darker)
        h = n.new('ShaderNodeHueSaturation')
        h.inputs['Saturation'].default_value, h.inputs['Value'].default_value = J['grade'][0], J['grade'][1]
        n.put(h.inputs['Color'], col)
        col = h.outputs[0]
    orange = n.step(n.math('SUBTRACT', rgb.outputs[0], rgb.outputs[2]), 0.05, 0.1)
    if 'camo' in J:
        a, b = n.noise(13.0, 2.0, 0.8, seed=3.0), n.noise(15.0, 2.0, 0.8, seed=9.0)
        c = n.mix(n.step(a, 0.52, 0.55), lin(J['camo'][0]), lin(J['camo'][1]))
        c = n.mix(n.step(b, 0.57, 0.6), c, lin(J['camo'][2]))
        # cloth is what was dark and dull; straps and plates, what was lighter. How light it was still shows
        cloth = n.mix(1.0, c, n.mix(n.step(lum, 0.012, 0.045), (0.16, 0.16, 0.17, 1), (1.15, 1.15, 1.15, 1)), 'MULTIPLY')
        gear = n.mix(1.0, lin(J['gear']), n.mix(n.step(lum, 0.08, 0.55), (0.75, 0.75, 0.75, 1), (2.1, 2.05, 1.9, 1)), 'MULTIPLY')
        col = n.mix(orange, n.mix(n.step(lum, 0.085, 0.13), cloth, gear), n.mix(1.0, skin, (1.9, 1.3, 0.8, 1), 'MULTIPLY'))
    if 'camo_over' in J:
        a, b = n.noise(3.2, 2.0, 0.8, seed=3.0), n.noise(3.6, 2.0, 0.8, seed=9.0)
        hull = n.step(lum, 0.03, 0.06)
        col = n.mix(n.math('MULTIPLY', n.math('MULTIPLY', n.step(a, 0.53, 0.545), hull), 0.8), col, lin(J['camo_over'][0]))
        col = n.mix(n.math('MULTIPLY', n.math('MULTIPLY', n.step(b, 0.59, 0.605), hull), 0.85), col, lin(J['camo_over'][1]))
        col = n.mix(n.step(n.math('SUBTRACT', rgb.outputs[0], rgb.outputs[1]), 0.08, 0.16), col, lin('#b3261a'))
    col = n.mix(n.step(big, 0.3, 0.72, 0.0, 0.5), col, n.mix(1.0, col, (0.72, 0.71, 0.68, 1), 'MULTIPLY'))
    col = n.mix(n.step(fine, 0.4, 0.75, 0.0, 0.2), col, n.mix(1.0, col, (0.55, 0.52, 0.48, 1), 'MULTIPLY'))
    streak = n.math('MULTIPLY', n.step(n.noise(1.0, 4.0, at=n.scaled(30, 30, 2.4), seed=5.0), 0.55, 0.72), n.step(n.math('ABSOLUTE', nz.outputs[2]), 0.6, 0.2))
    col = n.mix(n.math('MULTIPLY', streak, 0.12 if 'camo' in J else 0.38), col, (0.03, 0.024, 0.018, 1))
    col = n.mix(n.math('MULTIPLY', n.math('SUBTRACT', 1.0, n.step(ao, 0.2, 0.92)), 0.85), col, n.mix(1.0, col, (0.13, 0.12, 0.11, 1), 'MULTIPLY'))
    if 'camo' not in J:
        col = n.mix(n.math('MULTIPLY', wear, 0.85), col, lin('#a5a29a'))
    dust = J.get('dust', 0.3)
    d = n.math('MULTIPLY', n.step(ps.outputs[2], zlo + 0.42, zlo), n.math('MULTIPLY', n.step(n.noise(9.0, 5.0, seed=6.0), 0.3, 0.7), dust))
    col = n.mix(d, col, lin('#7a6a52'))
    # what shines
    shine = None
    if J['lights'] == 'red':
        shine = n.mix(n.step(n.math('SUBTRACT', rgb.outputs[0], rgb.outputs[1]), 0.08, 0.16), (0, 0, 0, 1), (1.0, 0.07, 0.03, 1))
    elif J['lights']:
        t2 = n.new('ShaderNodeTexImage')
        t2.image = bpy.data.images.load(os.path.join(SKINS, J['lights'] + '.webp'))
        shine = n.mix(1.0, t2.outputs[0], (0.16, 0.68, 1.0, 1), 'MULTIPLY')   # (one colour, whatever they were painted)
        col = n.mix(t2.outputs[0], col, (0.02, 0.09, 0.13, 1))
    r = n.math('ADD', J['rough'], n.step(fine, 0.3, 0.7, -0.1, 0.1))
    r = n.math('SUBTRACT', r, n.math('MULTIPLY', wear, 0.18))
    r = n.math('ADD', r, n.math('MULTIPLY', d, 0.4), clamp=True)
    metal = n.math('MULTIPLY', n.math('ADD', J['metal'], n.math('MULTIPLY', wear, 0.4)), n.math('SUBTRACT', 1.0, d), clamp=True)
    if 'camo' in J:
        r = n.math('SUBTRACT', r, n.math('MULTIPLY', orange, 0.6), clamp=True)   # (the visor)
        metal = 0.0
    comb = n.new('ShaderNodeCombineColor')
    for sk, v in zip(comb.inputs, (ao, r, metal)):
        n.put(sk, v)
    # the lines drawn on it are grooves, and cloth has folds
    b1, b2 = n.new('ShaderNodeBump'), n.new('ShaderNodeBump')
    b1.inputs['Strength'].default_value, b1.inputs['Distance'].default_value = 0.45, 0.006
    n.put(b1.inputs['Height'], n.step(lum, 0.0, 0.25))
    n.put(b1.inputs['Normal'], bev.outputs[0])
    b2.inputs['Strength'].default_value, b2.inputs['Distance'].default_value = (0.4, 0.008) if 'camo' in J else (0.12, 0.003)
    n.put(b2.inputs['Height'], n.noise(16.0, 4.0, 1.5, seed=8.0) if 'camo' in J else n.noise(90.0, 3.0, seed=7.0))
    n.put(b2.inputs['Normal'], b1.outputs[0])
    out, em, dif = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeEmission'), n.new('ShaderNodeBsdfDiffuse')
    n.put(dif.inputs['Normal'], b2.outputs[0])
    goal = n.new('ShaderNodeTexImage')
    n.t.nodes.active = goal
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(m)
        for f in o.data.polygons:
            f.material_index = 0
    s.cycles.samples = 24
    s.render.bake.margin = 6
    s.render.bake.margin_type = 'EXTEND'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    for mode in J.get('only', ('color', 'orm', 'normal') + (('emit',) if shine else ())):
        side = 1024 if mode in ('color', 'normal') else 512
        im = bpy.data.images.new(mode, side, side, alpha=False)
        im.colorspace_settings.name = 'sRGB' if mode in ('color', 'emit') else 'Non-Color'
        if mode == 'normal':
            im.generated_color = (0.5, 0.5, 1, 1)
        goal.image = im
        for sk in (out.inputs[0], em.inputs[0]):
            while sk.is_linked:
                n.t.links.remove(sk.links[0])
        if mode == 'normal':
            n.t.links.new(dif.outputs[0], out.inputs[0])
        else:
            n.t.links.new(em.outputs[0], out.inputs[0])
            n.put(em.inputs[0], {'color': col, 'orm': comb.outputs[0], 'emit': shine}[mode])
        bpy.ops.object.bake(type='NORMAL' if mode == 'normal' else 'EMIT')
        im.filepath_raw = os.path.join(WORK, f'{name}_{mode}.png')
        im.file_format = 'PNG'
        im.save()
    print('PAINTED', name)


for k in names or list(JOBS):
    paint(k, JOBS[k])
