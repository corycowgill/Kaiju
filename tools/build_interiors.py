"""The picture every room inside a building is drawn with (assets/interiors/rooms.webp): floors with the shadows of
their own furniture, walls, ceilings, and furniture seen from the front and from above, cut out by its alpha.

What is on it and where is the table in src/buildingInteriors.js; everything here is modelled in code, no other source.

  node tools/rooms_table.mjs > rooms.json                                                (where things are)
  blender -b -P tools/build_interiors.py -- rooms.json <scratch dir>                     (renders a PNG of each)
  python tools/build_interiors.py rooms.json <scratch dir> assets/interiors/rooms.webp   (paints the floors, puts them together)
"""
import json, math, os, random, sys

try:
    import bpy
    BLENDER = True
except ImportError:
    BLENDER = False
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
T = json.load(open(args[0])); OUT = os.path.abspath(args[1]); os.makedirs(OUT, exist_ok=True)
SPR = T['sprites']

BOOKS = [(.62, .16, .14), (.13, .3, .52), (.78, .62, .2), (.2, .42, .25), (.42, .22, .46), (.85, .82, .74), (.1, .12, .16), (.75, .36, .14)]
WOOD, DWOOD, PALE, METAL, BLACK, WHITE = (.6, .42, .26), (.3, .19, .12), (.8, .68, .5), (.55, .57, .6), (.05, .055, .065), (.9, .9, .88)
WH = 3.05   # a room's height


def render_all():
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
    sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .62
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 1.3; sun.data.angle = 1.2; sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam
    mats, made = {}, []

    def mat(c, glow=0):
        k = (tuple(round(x, 3) for x in c), glow)
        if k not in mats:
            m = mats[k] = bpy.data.materials.new('m'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            l = tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c)
            b.inputs['Base Color'].default_value = (*l, 1); b.inputs['Roughness'].default_value = .65
            if glow: b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*l, 1); b.inputs['Emission Strength'].default_value = min(glow, 1.15)
        return mats[k]

    def mesh(v, f, c, glow=0, hide=False):
        me = bpy.data.meshes.new('x'); me.from_pydata(v, [], f); me.materials.append(mat(c, glow)); o = bpy.data.objects.new('x', me)
        sc.collection.objects.link(o); made.append(o)
        if hide: o.visible_camera = False

    # (x to the right, y away from the front, z up; a box by its middle on the floor, its width, depth and height)
    def box(x, y, z, w, d, h, c, glow=0, hide=False, rx=0.):
        v = [(sx * w / 2, sy * d / 2, sz * h) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
        if rx: v = [(a, b * math.cos(rx) - q * math.sin(rx), b * math.sin(rx) + q * math.cos(rx)) for a, b, q in v]
        mesh([(a + x, b + y, q + z) for a, b, q in v], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], c, glow, hide)

    def cyl(x, y, z, r, h, c, n=24, r2=None, glow=0, axis='z'):
        r2 = r if r2 is None else r2
        v = [(r * math.cos(6.2832 * i / n), r * math.sin(6.2832 * i / n), 0) for i in range(n)] + [(r2 * math.cos(6.2832 * i / n), r2 * math.sin(6.2832 * i / n), h) for i in range(n)]
        if axis == 'x': v = [(q, a, b) for a, b, q in v]
        if axis == 'y': v = [(a, q, b) for a, b, q in v]
        mesh([(a + x, b + y, q + z) for a, b, q in v], [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], c, glow)

    def rows(n, w): return [(-w * (n - 1) / 2 + w * i) for i in range(n)]

    def chair(x, y, face, c=(.14, .25, .44)):
        cyl(x, y, .02, .26, .04, BLACK, 5); cyl(x, y, .05, .03, .38, METAL, 8); box(x, y, .43, .5, .48, .08, c)
        box(x, y + face * .24, .55, .46, .06, .52, c, rx=-.1 * face)
        for s in (-1, 1): box(x + s * .27, y, .5, .04, .3, .2, BLACK)

    def monitor(x, y):
        R = random.Random(int(x * 97) + 5)
        box(x, y, 0, .22, .16, .015, BLACK); box(x, y, 0, .04, .04, .2, BLACK); box(x, y, .13, .62, .04, .38, BLACK)
        box(x, y - .025, .15, .58, .01, .34, R.choice([(.12, .3, .55), (.85, .88, .9), (.1, .12, .16), (.8, .84, .88)]), .9)
        for k in range(5): box(x - .2 + R.random() * .2, y - .032, .19 + k * .055, .1 + R.random() * .22, .005, .022, R.choice([(.3, .6, .9), (.5, .55, .6), (.95, .6, .2), (.3, .75, .5)]), .9)

    # ---- a wall 18 m long, from the front (x 0..18): what hangs on it and stands against it
    def wall(c, skirt=None):
        box(9, .1, 0, 18, .2, WH, c); box(9, -.01, 0, 18, .04, .12, skirt or tuple(x * .55 for x in c)); box(9, -.005, WH - .05, 18, .03, .05, tuple(min(1, x * 1.05) for x in c))
    def door(x, c=(.45, .3, .19), glass=0, no=0):
        box(x, -.02, 0, 1.1, .08, 2.2, (.75, .75, .73)); box(x, -.06, 0, .95, .06, 2.1, c); cyl(x + .36, -.12, 1.02, .035, .05, (.8, .75, .6), 10, axis='y')
        if glass: box(x - .12, -.095, 1.1, .22, .01, .8, (.55, .68, .75), .3)
        if no: box(x + .8, -.02, 1.5, .26, .03, .16, (.15, .16, .18)); box(x + .8, -.04, 1.55, .16, .01, .05, (.9, .9, .85))
    def picture(x, z, w, h, seed):
        R = random.Random(seed); box(x, -.02, z, w, .05, h, BLACK); box(x, -.05, z + .05, w - .1, .01, h - .1, (.93, .92, .88))
        pal = R.choice([[(.8, .35, .2), (.15, .3, .45), (.9, .75, .4)], [(.2, .45, .45), (.85, .5, .35), (.95, .9, .8)], [(.55, .2, .3), (.85, .7, .55), (.2, .25, .35)]])
        for k in range(4):
            bw, bh = R.uniform(.2, .6) * w, R.uniform(.2, .5) * h; box(x + R.uniform(-.5, .5) * (w - bw - .2), -.057 - k * .002, z + .1 + R.random() * (h - bh - .2), bw, .002, bh, pal[k % 3])
    def board(x, z, w, h):
        R = random.Random(int(x * 10)); box(x, -.02, z, w, .04, h, METAL); box(x, -.045, z + .04, w - .08, .01, h - .08, (.97, .97, .97))
        for k in range(9): box(x - w * .36 + R.random() * w * .5, -.055, z + .12 + R.random() * (h - .3), .1 + R.random() * .5, .004, .025, R.choice([(.1, .2, .6), (.7, .15, .12), (.1, .45, .2), (.1, .1, .12)]))
        for k in range(5): box(x + w * .2 + (k % 3) * .16, -.055, z + h * .45 + (k // 3) * .18, .12, .004, .12, R.choice([(.98, .85, .3), (.95, .55, .6), (.5, .8, .9)]))
    def screen(x, z, w, h, c=(.1, .25, .5)):
        box(x, -.05, z, w, .08, h, BLACK); box(x, -.1, z + .04, w - .08, .01, h - .08, c, 1.1); box(x, -.11, z + h * .78, w * .6, .004, h * .07, WHITE, 1)
        for k in range(5): box(x - w * .3 + k * w * .13, -.11, z + h * .18, w * .08, .004, h * (.15 + .1 * ((k * 3) % 5)), (.95, .65, .25), 1.1)
    def clock(x, z):
        cyl(x, -.03, z, .19, .03, BLACK, axis='y'); cyl(x, -.05, z, .165, .02, WHITE, axis='y'); box(x, -.07, z, .018, .004, .13, BLACK); box(x + .045, -.07, z - .01, .1, .004, .018, BLACK)
    def shelf_of(x, z, w, c, seed, hh=.3):
        box(x, -.12, z, w, .24, .03, c); R = random.Random(seed); a = x - w / 2 + .05
        while a < x + w / 2 - .12:
            q = .035 + R.random() * .05; h = hh * (.6 + R.random() * .35)
            if R.random() < .12: a += .12; continue
            box(a + q / 2, -.12, z + .03, q, .18, h, R.choice(BOOKS)); a += q + .004
    def pipe(z, r, c, y=-.12):
        cyl(0, y, z, r, 18, c, 14, axis='x')
        for k in range(10): cyl(.9 + k * 1.8, y, z, r * 1.25, .07, METAL, 14, axis='x')
    def lamps(xs, z=1.75, c=(1, .86, .55)):
        for x in xs: box(x, -.12, z, .18, .16, .3, c, 1.1)

    def walls(i):
        if i == 0:
            wall((.86, .85, .82)); board(3, .95, 2.6, 1.3); clock(5.3, 2.35); door(7, glass=1, no=1); picture(9.6, 1.1, 1.6, 1.1, 1); shelf_of(12.2, 1.5, 1.8, WOOD, 3); shelf_of(12.2, 2.0, 1.8, WOOD, 4); door(15, glass=1, no=1)
            box(17, -.15, 0, .8, .3, 1.35, (.62, .64, .66)); box(17, -.31, .7, .7, .01, .02, BLACK); box(17, -.31, .3, .7, .01, .02, BLACK)
        if i == 1:
            wall((.5, .62, .68)); screen(4, 1, 2.6, 1.45); board(9, .95, 3, 1.35); door(12.6, (.7, .56, .38), 1, 1); screen(15.6, 1.05, 2.0, 1.15, (.12, .4, .36))
            for x in (1.6, 6.4, 11.5, 14, 17.4): box(x, -.03, .5, .06, .06, 2.4, (.42, .53, .59))
        if i == 2:
            wall((.9, .9, .86)); box(4.8, -.02, .9, 9, .03, .6, (.3, .58, .57)); box(4.8, -.3, 0, 9, .6, .86, (.93, .93, .91)); box(4.8, -.32, .86, 9.1, .66, .05, (.32, .33, .35))
            for k in range(30): box(.4 + k * .3, -.037, .9, .012, .004, .6, (.8, .86, .85))
            for k in range(1, 4): box(4.8, -.037, .9 + k * .15, 9, .004, .012, (.8, .86, .85))
            for k in range(10): box(.75 + k * .9, -.61, .08, .84, .02, .74, (.96, .96, .94)); box(.75 + k * .9, -.63, .7, .3, .02, .025, METAL)
            for k in (0, 1, 2, 5, 6, 8, 9): box(.75 + k * .9, -.17, 1.62, .86, .34, .72, (.42, .6, .6)); box(.75 + k * .9, -.35, 1.66, .3, .02, .025, METAL)
            box(4, -.2, 1.65, 1.4, .36, .5, (.7, .71, .72)); box(3.9, -.39, 1.7, 1, .01, .4, (.08, .09, .1)); box(6.6, -.35, .91, .35, .3, .4, BLACK); box(6.6, -.51, 1.1, .2, .01, .08, (.9, .3, .2), 1)
            for k in range(5): cyl(7.2 + k * .16, -.35, .91, .05, .12, BOOKS[k], 10)
            box(11, -.4, 0, .95, .75, 1.95, (.8, .81, .82)); box(11, -.785, 1.2, .9, .01, .01, (.3, .3, .3)); box(11.35, -.8, 1.35, .03, .03, .5, METAL); picture(13.6, 1.1, 1.4, 1, 6); clock(15.2, 2.3); door(16.7)
        if i == 3:
            wall((.43, .29, .19), (.24, .15, .1)); picture(3, 1.2, 1.7, 1.1, 2); door(6.7, (.34, .21, .13), 0, 1); picture(10.4, 1.2, 1.2, 1.2, 7); door(13.6, (.34, .21, .13), 0, 1); lamps((1.2, 5, 8.6, 12, 16.4))
            for k in range(12): box(k * 1.5 + .75, -.02, .3, 1.38, .03, 2.45, (.49, .34, .22)); box(k * 1.5 + .75, -.04, .42, 1.2, .01, 2.2, (.44, .3, .19))
        if i == 4:
            wall((.75, .73, .69)); box(3.3, -.12, 1.6, 2.6, .05, .42, (.78, .62, .3), .35); screen(7.8, 1, 1.3, 1.5, (.12, .16, .3)); picture(16.9, 1, 1.4, 1.5, 9)
            for k in range(22): box(.15 + k * .3, -.05, .12, .14, .08, 2.7, (.55, .38, .24))
            for k in range(5): box(9.4 + k * 1.95, -.02, .15, 1.9, .03, 2.7, (.83, .81, .77) if k % 2 else (.79, .77, .73))
            for x in (11.2, 14.2): box(x, -.05, 0, 1.5, .06, 2.3, METAL); box(x - .36, -.09, 0, .68, .03, 2.2, (.72, .73, .75)); box(x + .36, -.09, 0, .68, .03, 2.2, (.68, .69, .71)); box(x, -.09, 2.42, .4, .03, .14, (.95, .4, .15), 1.1)
        if i == 5:
            wall((.42, .42, .43)); pipe(2.7, .13, (.68, .2, .15)); pipe(2.35, .09, (.2, .36, .62)); pipe(.45, .07, (.8, .66, .18)); box(4, -.15, .7, 1.2, .3, 1.5, (.5, .54, .52)); box(9, -.03, .5, 2.6, .05, 1.4, (.24, .25, .26)); door(13.4, (.5, .52, .5))
            for k in range(6): box(3.7 + (k % 3) * .3, -.31, 1.75 - (k // 3) * .3, .1, .02, .1, [(.2, .8, .3), (.9, .25, .15), (.95, .75, .2)][k % 3], 1.1)
            for k in range(10): box(9, -.07, .56 + k * .13, 2.5, .04, .05, (.5, .5, .5))
            box(15.6, -.02, 1.4, .6, .02, .5, (.92, .76, .12)); cyl(15.6, -.05, 1.62, .12, .02, BLACK, 3, axis='y')
        if i == 6: wall((.84, .8, .72)); picture(2.4, 1.2, 1.5, 1.1, 5); door(5, WHITE); screen(8.6, 1, 1.9, 1.1, (.2, .35, .3)); shelf_of(11.6, 1.3, 1.6, WOOD, 6); shelf_of(11.6, 1.85, 1.6, WOOD, 7); door(14.2, WHITE); picture(16.5, 1.3, 1.2, .9, 8)
        if i == 7:
            wall((.58, .66, .68)); picture(3, 1.4, 1.8, .9, 11); box(6.9, -.3, 0, 2.2, .6, 2.35, (.92, .91, .88)); door(10.4, WHITE); picture(13.4, 1.2, 1, 1.3, 12); shelf_of(16, 1.4, 1.6, WOOD, 9); lamps((1.5, 4.5), 1.4)
            for k in (-1, 0, 1): box(6.9 + k * .73, -.61, .06, .7, .02, 2.2, (.96, .95, .92)); box(6.9 + k * .73 + .25, -.64, 1, .03, .03, .3, METAL)
        if i == 8:
            wall((.78, .68, .56), (.32, .2, .14)); box(9, -.02, .12, 18, .04, .9, (.52, .3, .24)); box(9, -.05, 1.02, 18, .06, .06, (.72, .58, .34)); lamps((4.3, 8.7, 13.1, 17.4))
            for x in (2, 6.4, 10.8, 15.2): door(x, (.33, .2, .13), 0, 1)
        if i == 9:
            wall((.24, .26, .31)); box(9, -.3, 2.55, 18, .5, .08, METAL); pipe(2.7, .05, (.2, .5, .85), y=-.4); pipe(2.7, .05, (.95, .75, .15), y=-.25); box(13.4, -.2, 0, 1.5, .4, 2.1, (.7, .72, .74)); door(15.8, METAL, 1)
            for k in range(5):
                box(1.2 + k * 2.2, -.3, 0, 1.9, .6, 2.2, (.06, .065, .075))
                for q in range(64): box(1.2 + k * 2.2 - .7 + (q % 8) * .2, -.61, .25 + (q // 8) * .22, .05, .01, .04, [(.2, .9, .45), (.2, .55, 1), (.2, .9, .45), (1, .6, .15)][(q * 7 + k) % 4], 1.1)
            for k in range(12): box(13.4, -.41, .5 + k * .1, 1.2, .01, .04, (.35, .37, .4))
        if i == 10:
            wall((.75, .78, .8)); box(7, -.02, .35, 13, .03, 2.2, (.62, .72, .78)); box(9, -.02, 2.62, 18, .02, .2, (.92, .45, .12)); screen(15.3, 1.4, 1.7, 1, (.5, .12, .1)); door(17.1, METAL, 1)
            for k in range(7): box(.5 + k * 2.17, -.04, .35, .03, .02, 2.2, (.4, .46, .5))
            for k in range(6): box(1.5 + k * 2.2, -.04, .5, .5, .01, 1.9, (.72, .8, .85))
        if i == 11:
            wall((.76, .7, .6), (.3, .2, .14)); box(4, -.06, .4, 4, .1, 1.1, (.34, .17, .2)); picture(4, 1.75, 2.2, .85, 13); lamps((1.6, 6.4), 1.25); door(9, (.33, .2, .13)); screen(12.6, 1.1, 1.8, 1.05, (.16, .3, .42)); box(12.6, -.25, 0, 2.6, .5, .75, DWOOD); picture(16.2, 1.1, 1.1, 1.3, 14)
            for k in range(6): box(2.3 + k * .68, -.12, .45, .64, .04, 1.0, (.42, .2, .24))
        if i == 12:
            R = random.Random(3); wall((.2, .24, .22)); box(4.4, -.03, 1.35, 5, .04, 1.3, (.07, .085, .08)); box(11.4, -.25, 0, 7, .5, 1, DWOOD); box(11.4, -.2, 1.9, 7, .02, .03, (1, .8, .45), 1.1); door(16.7, DWOOD, 1)
            for k in range(18): box(2.4 + (k % 3) * 1.7, -.055, 2.35 - (k // 3) * .17, .5 + R.random() * .7, .004, .05, (.9, .88, .8))
            for z in (1.4, 1.95):
                box(11.4, -.14, z, 7, .28, .05, WOOD)
                for k in range(34): cyl(8.1 + k * .2, -.14, z + .05, .055, .2 + .1 * R.random(), R.choice([(.12, .35, .2), (.5, .22, .1), (.75, .6, .25), (.8, .8, .78), (.2, .3, .45)]), 8, .03)
        if i == 13:
            wall((.6, .57, .52)); box(9, -.06, 1.4, 18, .08, .05, (.68, .7, .72)); pipe(2.7, .04, (.8, .4, .15))
            for k in range(30): box(.3 + k * .6, -.05, 0, .06, .1, WH, (.68, .7, .72))
            for k in (0, 1, 2, 3, 8, 9): box(.6 + k * 1.2, -.02, .0, 1.15, .02, 2.5 if k % 3 else 1.3, (.72, .7, .66))
            for x in (7.5, 7.7): box(x, -.02, .6, .03, .02, 2.1, (.92, .85, .3))
        if i == 14:
            wall((.63, .625, .6)); box(9, -.01, .12, 18, .01, .85, (.42, .5, .5)); cyl(5.6, -.12, .6, .1, .55, (.8, .1, .08), 12); box(9.9, -.02, 1.3, .5, .02, .7, (.9, .72, .12))
            for k in range(1, 10): box(1.8 * k, -.004, 0, .015, .01, WH, (.5, .5, .48))
            for x in (7.6, 16.4): box(x, -.08, 1.9, 1.5, .1, .14, (1, 1, .95), 1.1)
            for x in (3.4, 12.4):
                door(x, (.62, .2, .14), 1); box(x, -.06, 2.4, .95, .08, .34, (.05, .5, .22), 1.1)
                for k in range(4): box(x - .3 + k * .2, -.105, 2.47, .1, .01, .2, WHITE, 1.1)
        if i == 15: wall((.8, .79, .76))
        if i in (16, 17):
            wall((.8, .8, .78) if i == 16 else (.82, .78, .7)); fr = (.35, .37, .4) if i == 16 else WHITE
            for k in range(5):
                x = 1.8 + k * 3.6; w = 3.1 if i == 16 else 2.2; z = .75 if i == 16 else .6
                box(x, -.03, z, w + .12, .08, 1.75, fr); box(x, -.08, z + .06, w, .01, 1.63, (.62, .78, .92), 1.0); box(x, -.09, z + .06, w, .01, .5, (.55, .62, .66), .7); box(x, -.1, z, .05, .03, 1.75, fr)
                if i == 16:
                    for q in range(int([.5, 1.1, .3, .7, .2][k] / .075)): box(x, -.12, z + 1.68 - q * .075, w, .04, .05, (.86, .86, .84))
                    box(x, -.15, .15, 2.6, .2, .5, (.9, .9, .88))
                    for q in range(5): box(x, -.26, .2 + q * .08, 2.4, .01, .03, (.5, .5, .5))
                else:
                    cc = [(.62, .3, .26), (.3, .42, .52), (.75, .66, .5), (.42, .5, .36), (.62, .3, .26)][k]; cyl(x - 1.6, -.16, 2.62, .03, 3.2, METAL, 8, axis='x')
                    for s in (-1, 1):
                        for q in range(5): cyl(x + s * (w / 2 + .18 - q * .1), -.16, .1, .065, 2.5, cc, 8)
        if i in (18, 19):
            wall((.86, .89, .9)); box(9, -.006, 1.2, 18, .01, .28, (.25, .5, .6))
            for k in range(60): box(.15 + k * .3, -.003, 0, .012, .01, WH, (.68, .74, .76))
            for k in range(11): box(9, -.003, .3 * k, 18, .01, .012, (.68, .74, .76))
            for k in range(4):
                x = 2 + k * 4.6; box(x, -.25, .75, .7, .45, .16, WHITE); cyl(x, -.4, .9, .02, .2, METAL, 8); box(x, -.03, 1.25, .8, .03, 1, (.7, .8, .86), .3); box(x + 1.9, -.05, 0, 1.1, .05, 2.1, (.5, .58, .62))

    # ---- what stands in the rooms: each makes itself about 0, and says how it is looked at: 'front': x0, x1, z0, z1;
    # 'top': x0, x1, and the plan's z (down the picture)
    def s_benchTop():
        R = random.Random(2); box(0, 0, .7, 6.4, 1.6, .04, PALE); box(0, 0, .74, 6.4, .05, .012, (.35, .38, .4))
        for x in rows(4, 1.6):
            for s in (-1, 1):
                box(x, s * .5, .74, .46, .16, .02, (.18, .19, .21)); box(x + .34 * s, s * .5, .74, .07, .11, .03, BLACK); box(x, s * .3, .74, .24, .17, .012, BLACK)
                if R.random() < .8: box(x - .5 * s, s * (.42 + R.random() * .15), .74, .22, .3, .012 + R.random() * .03, (.97, .97, .95))
                if R.random() < .6: cyl(x + .55 * s, s * .28, .74, .045, .1, R.choice([(.8, .25, .2), (.95, .95, .95), (.2, .4, .6)]), 14)
                if R.random() < .4: box(x - .55 * s, s * .2, .74, .16, .2, .04, R.choice(BOOKS))
        for x in (-1.6, 0, 1.6): box(x, 0, .741, .012, 1.6, .004, (.6, .5, .36))
        return 'top', -3.2, 3.2, -.8, .8
    def s_chairsTop():
        for x in rows(4, 1.6):
            box(x, 0, .43, .52, .5, .08, (.16, .28, .48)); box(x, -.24, .5, .48, .07, .5, (.12, .2, .36))
            for s in (-1, 1): box(x + s * .28, 0, .5, .05, .3, .2, BLACK)
        return 'top', -3.2, 3.2, -.35, .35
    def s_monitors():
        for x in rows(4, 1.6): monitor(x, 0)
        return 'front', -3.2, 3.2, 0, .56
    def s_chairs():
        for k, x in enumerate(rows(4, 1.6)): chair(x + [.05, -.1, .12, 0][k], 0, -1)
        return 'front', -3.2, 3.2, 0, 1.12
    def s_benchSide():
        for x in (-3.17, -1.6, 0, 1.6, 3.17): box(x, 0, 0, .06, 1.4, .7, (.82, .82, .8))
        for k, x in enumerate(rows(4, 1.6)):
            box(x + .5, -.3, .05, .4, .5, .6, (.8, .8, .79)); box(x, 0, .72, 1.54, .04, .46, (.33, .46, .52) if k % 2 else (.4, .52, .5))
            for q in range(3): box(x + .5, -.56, .1 + q * .19, .36, .01, .16, (.9, .9, .89)); box(x + .5, -.57, .2 + q * .19, .12, .01, .02, BLACK)
        box(0, 0, .3, 6.3, .02, .38, (.72, .73, .72)); return 'front', -3.2, 3.2, 0, 1.2
    def s_pipes():
        for z, r, c in ((.62, .12, (.68, .2, .15)), (.33, .09, (.2, .38, .66)), (.12, .07, (.82, .68, .2))):
            cyl(-4.5, 0, z, r, 9, c, 16, axis='x')
            for k in range(6): cyl(-4 + k * 1.6, 0, z, r * 1.28, .1, METAL, 16, axis='x')
        for k in range(4): box(-3.3 + k * 2.2, .1, 0, .05, .05, .8, (.4, .4, .42))
        return 'front', -4.5, 4.5, 0, .8
    def s_glaze():
        f = (.24, .25, .28)
        for x in (-2.965, -1.5, 0, 1.0, 2.965): box(x, 0, 0, .08, .08, WH, f)
        for z in (0, WH - .08, 2.2): box(0, 0, z, 6, .08, .08, f)
        for k in range(3):
            for x, w in ((-2.23, 1.4), (-.75, 1.43), (1.98, 1.9)): box(x, 0, 1.0 + k * .17, w, .02, .11, (.85, .91, .93))
        box(.5, -.05, .95, .06, .1, .5, METAL); return 'front', -3, 3, 0, WH
    def s_liftDoors():
        box(0, .2, 0, 4.86, .2, WH, (.78, .765, .73)); box(0, .05, 0, 2.5, .15, 2.5, (.45, .46, .48)); box(0, -.09, 0, .03, .05, 2.3, (.12, .12, .13))
        for s in (-1, 1): box(s * .52, -.05, 0, 1.02, .08, 2.3, (.74, .75, .77)); box(s * .9, -.1, 0, .05, .02, 2.3, (.62, .63, .65))
        box(0, 0, 2.58, .8, .06, .22, BLACK); box(-.15, -.05, 2.62, .12, .02, .14, (1, .45, .12), 1.1); box(.12, -.05, 2.62, .2, .02, .14, (1, .45, .12), 1.1)
        box(1.65, 0, 1.05, .2, .06, .4, METAL); cyl(1.65, -.06, 1.32, .05, .03, (1, .85, .4), 12, axis='y', glow=1.1); cyl(1.65, -.06, 1.16, .05, .03, WHITE, 12, axis='y'); box(0, 0, 0, 4.86, .3, .1, (.4, .4, .4)); return 'front', -2.43, 2.43, 0, WH
    def s_shaft():
        R = random.Random(8); box(0, .15, 0, 4.86, .2, 3.75, (.28, .28, .27))
        for r in range(16):
            for c in range(-1, 7): g = .4 + R.random() * .07; box(-2.43 + (c + (.5 if r % 2 else 0)) * .82 + .41, .1, r * .234, .8, .2, .222, (g, g * .985, g * .95))
        for x in (-1.3, 1.3):
            box(x, -.05, 0, .09, .1, 3.75, (.6, .61, .63))
            for k in range(3): box(x, -.03, .5 + k * 1.2, .5, .08, .1, (.5, .51, .53))
        box(0, -.02, 1.4, .5, .01, .7, (.85, .68, .16)); return 'front', -2.43, 2.43, 0, 3.75
    def s_liftCar():
        box(0, .1, 0, 2.2, .1, 2.6, (.55, .4, .27)); box(0, -.02, .95, 2.1, .06, .06, METAL); box(0, .03, 1.15, 1.3, .02, 1.1, (.78, .84, .88), .5); box(0, 0, 2.45, 2.2, .1, .15, (1, .97, .88), 1.1); box(0, 0, 0, 2.2, .1, .12, METAL)
        for x in (-.72, 0, .72): box(x, .04, .15, .66, .04, 2.2, (.62, .46, .31))
        return 'front', -1.1, 1.1, 0, 2.6
    def s_books():
        box(0, .25, 0, 3, .06, 2.2, DWOOD); box(0, .05, 2.15, 3, .4, .05, DWOOD)
        for x in (-1.475, -.5, .5, 1.475): box(x, .05, 0, .05, .4, 2.2, DWOOD)
        for r in range(5):
            for k, x in enumerate((-1, 0, 1)): shelf_of(x, .02 + r * .43, .95, DWOOD, r * 7 + k, .36)
        return 'front', -1.5, 1.5, 0, 2.2
    def vend(c, seed):
        R = random.Random(seed); box(0, 0, 0, 1.05, .1, 1.95, c); box(-.12, -.06, .55, .72, .04, 1.25, (.07, .08, .1)); box(-.12, -.07, .57, .66, .01, 1.2, (.75, .82, .85), .8)
        for r in range(5):
            box(-.12, -.09, .6 + r * .235, .68, .02, .02, (.3, .3, .3))
            for k in range(7): cyl(-.4 + k * .095, -.1, .62 + r * .235, .036, .15, R.choice([(.85, .2, .15), (.95, .75, .15), (.2, .55, .25), (.2, .4, .8), (.95, .95, .95), (.9, .45, .1)]), 8)
        box(.39, -.06, 1.05, .14, .03, .3, BLACK); box(.39, -.08, 1.25, .1, .01, .06, (.3, 1, .5), 1.1); box(-.1, -.06, .2, .6, .03, .2, (.05, .05, .06)); box(0, -.06, 1.83, 1, .02, .08, WHITE, 1.1); return 'front', -.525, .525, 0, 1.95
    def s_vend0(): return vend((.72, .1, .1), 1)
    def s_vend1(): return vend((.1, .22, .6), 2)
    def s_racks():
        for x in rows(4, 1.2):
            box(x, 0, 0, 1.17, .1, 2.15, (.09, .095, .105)); box(x, -.05, .08, 1.04, .02, 2, (.14, .145, .16))
            for u in range(15):
                g = .13 + .09 * ((u * 5 + int(x * 3)) % 3); box(x, -.07, .12 + u * .13, .98, .02, .11, (g, g, g * 1.1)); box(x + .22, -.085, .145 + u * .13, .4, .006, .05, (.03, .03, .04))
                for q in range(4): box(x - .4 + q * .1, -.085, .16 + u * .13, .045, .006, .035, [(.2, .95, .45), (.2, .6, 1), (.2, .95, .45), (1, .6, .15), (.3, .3, .3)][(q * 3 + u * 2 + int(x * 5)) % 5], 1.1)
        return 'front', -2.4, 2.4, 0, 2.15
    def s_chiller():
        box(0, 0, 0, 3.6, .1, 2.1, (.42, .5, .47)); box(0, -.03, 0, 3.6, .1, .18, (.2, .22, .22)); box(.5, -.06, .3, 1.2, .04, 1.6, (.48, .56, .53)); box(.95, -.09, 1, .04, .03, .3, METAL); box(1.45, -.07, 1, .5, .06, .7, (.75, .76, .74)); cyl(1.45, -.12, 1.5, .1, .03, WHITE, 16, axis='y'); box(1.45, -.07, .35, .5, .02, .3, (.95, .78, .12))
        for k in range(15): box(-1.1, -.06, .35 + k * .1, 1.1, .05, .05, (.24, .29, .27))
        for k, c in enumerate([(.2, .9, .3), (.95, .7, .1), (.9, .15, .1)]): cyl(1.32 + k * .13, -.12, 1.15, .035, .03, c, 10, axis='y', glow=1.1)
        return 'front', -1.8, 1.8, 0, 2.1
    def s_fans():
        box(0, 0, 0, 3.6, 2, .1, (.46, .53, .5))
        for x in (-.9, .9):
            cyl(x, 0, .1, .82, .08, (.62, .66, .64), 36); cyl(x, 0, .17, .74, .03, (.06, .07, .07), 36); cyl(x, 0, .22, .14, .06, METAL, 16)
            for k in range(6): a = k * 1.0472; mesh([(x + .1 * math.cos(a), .1 * math.sin(a), .22), (x + .7 * math.cos(a), .7 * math.sin(a), .22), (x + .7 * math.cos(a + .5), .7 * math.sin(a + .5), .24), (x + .1 * math.cos(a + .9), .1 * math.sin(a + .9), .24)], [(0, 1, 2, 3)], (.35, .38, .38))
        return 'top', -1.8, 1.8, -1, 1
    def s_plant():
        R = random.Random(4); h = 1.9; cyl(0, 0, 0, .2, .45, (.85, .84, .8), 20, .25); cyl(0, 0, .4, .025, h - .9, (.3, .22, .14), 8)
        for k in range(46):
            a, r, z, q = R.random() * 6.28, .15 + R.random() * .38, .5 + R.random() * (h - .75), R.random() * .8 - .1; L, dx, dy = .32 + R.random() * .22, math.cos(a), math.sin(a)
            p = lambda s, t: (dx * (r * .4 + s * L) - dy * t, dy * (r * .4 + s * L) + dx * t, z + s * L * q)
            mesh([p(0, 0), p(.45, -.1), p(1, 0), p(.45, .1)], [(0, 1, 2, 3)], (.14, .3 + R.random() * .3, .15))
        return 'front', -.55, .55, 0, 1.9
    def s_bedTop():
        box(0, 0, 0, 1.9, 2.1, .4, WHITE); box(0, -.35, .4, 1.92, 1.42, .06, (.24, .36, .56)); box(0, .3, .45, 1.92, .22, .05, (.92, .92, .92)); box(0, -.75, .45, 1.92, .35, .05, (.78, .6, .26))
        for x in (-.47, .47): box(x, .76, .42, .74, .42, .12, (.97, .97, .96)); box(x, .76, .54, .6, .3, .03, (1, 1, 1))
        return 'top', -.95, .95, -1.05, 1.05
    def s_counterFront():
        box(0, .1, 0, 5, .2, .92, (.9, .9, .88)); box(0, 0, 0, 5, .15, .1, (.25, .25, .26)); box(0, -.03, .25, .8, .01, .35, (.06, .06, .07)); box(0, -.05, .87, 5, .1, .05, (.28, .29, .31))
        for k in range(10): box(-2.25 + k * .5, -.01, .13, .47, .03, .68, (.42, .58, .58) if k not in (4, 5) else (.75, .76, .77)); box(-2.25 + k * .5, -.04, .72, .2, .02, .025, METAL)
        return 'front', -2.5, 2.5, 0, .92
    def s_counterTop():
        box(0, 0, 0, 5, .75, .04, (.4, .41, .43)); box(-1.4, 0, .04, .75, .48, .006, METAL); box(-1.4, 0, .046, .6, .38, .004, (.35, .36, .38)); cyl(-1.4, .24, .04, .03, .2, WHITE, 10); box(0, 0, .04, .62, .52, .01, BLACK); box(1.2, .1, .04, .45, .3, .2, (.75, .3, .2)); cyl(1.75, 0, .04, .14, .05, WHITE, 20); box(2.2, .1, .04, .3, .4, .03, PALE)
        for sx in (-1, 1):
            for sy in (-1, 1): cyl(sx * .16, sy * .13, .05, .1, .006, (.35, .12, .08), 20)
        for k in range(3): cyl(1.72 + k * .05, .02 * k, .07, .05, .06, (.85, .4, .1), 10)
        return 'top', -2.5, 2.5, -.375, .375
    def s_receptionFront():
        box(0, .1, 0, 4.4, .2, 1.12, DWOOD); box(0, -.05, 1.05, 4.4, .2, .07, (.88, .87, .84)); box(0, -.02, 0, 4.4, .08, .08, (.7, .55, .25)); box(0, -.05, .98, 4.3, .03, .03, (1, .85, .5), 1.1)
        for k in range(22): box(-2.1 + k * .2, -.01, .12, .13, .05, .82, (.46, .3, .18))
        return 'front', -2.2, 2.2, 0, 1.12
    def s_meetTop():
        box(0, 0, 0, 5.2, 1.5, .05, (.4, .25, .15)); box(0, 0, .05, 4.9, .3, .004, (.32, .2, .12)); cyl(0, 0, .05, .12, .04, BLACK, 20)
        for x in (-1.6, 0, 1.6):
            for s in (-1, 1): box(x, s * .5, .05, .34, .24, .015, (.72, .73, .75)); box(x, s * .5, .066, .28, .1, .003, (.15, .16, .18)); box(x + .45, s * .48, .05, .21, .3, .008, WHITE); cyl(x - .35, s * .3, .05, .04, .1, WHITE, 12)
        return 'top', -2.6, 2.6, -.75, .75
    def round_(top):
        cyl(0, 0, .7, .62, .04, (.93, .92, .89), 40); cyl(0, 0, .03, .05, .68, METAL, 10); cyl(0, 0, 0, .34, .04, METAL, 24); c = (.85, .42, .13)
        for k in range(4):
            a = k * 1.5708 + .3; x, y, bx, by = .86 * math.cos(a), .86 * math.sin(a), 1.05 * math.cos(a), 1.05 * math.sin(a); cyl(x, y, .42, .22, .05, c, 20)
            for sx in (-1, 1):
                for sy in (-1, 1): cyl(x + .14 * sx, y + .14 * sy, 0, .018, .42, (.3, .3, .32), 6)
            mesh([(bx - .22 * math.sin(a) * s, by + .22 * math.cos(a) * s, z) for z in (.48, .92) for s in (-1, 1)], [(0, 1, 3, 2)], c)
            if top: cyl(.36 * math.cos(a), .36 * math.sin(a), .74, .12, .012, (.99, .99, .99) if k % 2 else (.3, .5, .6), 20); cyl(.42 * math.cos(a + .5), .42 * math.sin(a + .5), .74, .035, .1, (.8, .3, .2), 10)
        return ('top', -1.2, 1.2, -1.2, 1.2) if top else ('front', -1.2, 1.2, 0, 1)
    def s_roundTop(): return round_(True)
    def s_roundSide(): return round_(False)
    def s_tread():
        c = (.13, .13, .15); box(-.1, 0, .1, 1.7, .6, .1, c); mesh([(.6, -.05, .2), (.74, -.05, .2), (.92, -.05, 1.25), (.78, -.05, 1.25)], [(0, 1, 2, 3)], (.6, .61, .63)); box(.78, 0, 1.2, .3, .6, .18, c); box(.66, -.05, 1.24, .05, .3, .1, (.3, .8, 1), 1.1); box(.4, -.05, .98, .75, .05, .06, (.75, .2, .15))
        for x in (-.8, .6): box(x, 0, 0, .1, .5, .1, c)
        return 'front', -1, 1, 0, 1.5
    def s_weights():
        for x in (-1.2, 1.2): box(x, 0, 0, .08, .4, 1.3, (.55, .56, .58))
        for q, z in enumerate((.3, .7, 1.1)):
            box(0, 0, z - .06, 2.4, .3, .05, (.55, .56, .58)); r = .13 - .017 * q
            for k in range(5): cyl(-1 + k * .4, -.1, z + .1, r, .05, BLACK, 16, axis='x'); cyl(-.8 + k * .4, -.1, z + .1, r, .05, (.6, .15, .12) if k % 2 else BLACK, 16, axis='x'); box(-.9 + k * .4, -.1, z + .08, .2, .03, .03, METAL)
        return 'front', -1.3, 1.3, 0, 1.4
    def s_boxes():
        for x, z, w, h, q in ((-.33, 0, .62, .6, 1), (.33, 0, .64, .5, .92), (-.3, .6, .58, .42, .95), (.28, .5, .5, .55, 1.04)): box(x, 0, z, w, .5, h, (.72 * q, .55 * q, .36 * q)); box(x, -.255, z, .08, .01, h, (.85, .78, .6))
        return 'front', -.65, .65, 0, 1.25
    def litter(paper):
        R = random.Random(paper)
        for k in range(26 if paper else 44):
            x, y, a, sheet = R.uniform(-.85, .85), R.uniform(-.85, .85), R.random() * 6.3, paper and k < 18
            w, d, c = (.13, .18, (.97, .97, .95)) if sheet else (.05 + R.random() * .16, .05 + R.random() * .12, R.choice([(.75, .74, .7), (.62, .6, .57), (.5, .48, .45), (.85, .84, .8)])); h = .004 if sheet else .05; ca, sa = math.cos(a), math.sin(a)
            mesh([(x + ca * p * w - sa * q * d, y + sa * p * w + ca * q * d, k * .001 + h) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], c)
        return 'top', -1, 1, -1, 1
    def s_litter(): return litter(1)
    def s_litter2(): return litter(0)
    def sofa(top):
        c = (.35, .4, .47); box(0, .3, 0, 2.2, .3, .88, c); box(0, 0, .06, 1.9, .8, .12, (.2, .22, .26)); box(-.7, -.02, .46, .36, .12, .34, (.85, .55, .2))
        for s in (-1, 1): box(s * 1.0, 0, 0, .2, .9, .62, (.31, .36, .43)); box(s * .45, -.06, .16, .86, .76, .28, (.42, .47, .55)); box(s * .45, .14, .42, .84, .2, .42, (.4, .45, .53))
        return ('top', -1.1, 1.1, -.45, .45) if top else ('front', -1.1, 1.1, 0, .88)
    def s_sofaFront(): return sofa(False)
    def s_sofaTop(): return sofa(True)
    def s_rail():
        for x in (-1.47, 0, 1.47): box(x, 0, 0, .06, .05, 1, METAL)
        for z in (.05, .35, .65): box(0, 0, z, 3, .05, .07, METAL)
        for k in range(19): box(-1.35 + k * .15, 0, .08, .03, .03, .86, (.7, .71, .73))
        box(0, 0, .92, 3, .08, .08, WHITE); return 'front', -1.5, 1.5, 0, 1
    def s_duct():
        box(0, 0, 0, 2, .1, .5, (.66, .68, .7))
        for k in range(5): box(-.98 + k * .49, -.06, 0, .05, .04, .5, (.8, .82, .84)); box(-.74 + k * .49, -.055, .24, .4, .01, .015, (.55, .57, .6))
        return 'front', -1, 1, 0, .5
    def s_panel():
        R = random.Random(1); box(0, 0, 0, 1.2, .6, .02, (.86, .86, .83)); box(.1, .05, .021, .4, .2, .001, (.7, .64, .5))
        for k in range(80): box(R.uniform(-.55, .55), R.uniform(-.26, .26), .02, .02, .02, .001, (.6, .6, .58))
        for s in (-1, 1): box(0, s * .29, .02, 1.2, .03, .02, WHITE)
        return 'top', -.6, .6, -.3, .3
    def s_rug():
        box(0, 0, 0, 3.8, 2.6, .02, (.62, .28, .22)); box(0, 0, .02, 3.4, 2.2, .004, (.84, .74, .55)); box(0, 0, .024, 3.2, 2.0, .004, (.24, .33, .44))
        for k in range(8): box(-1.2 + (k % 4) * .8, -.5 + (k // 4) * 1, .028, .4, .4, .003, (.84, .62, .34))
        return 'top', -1.9, 1.9, -1.3, 1.3
    def s_deskTop():
        box(0, 0, 0, 1.9, .9, .04, (.5, .34, .21)); box(-.35, .1, .04, .21, .3, .02, WHITE); box(.55, -.1, .04, .28, .2, .06, (.2, .35, .5)); cyl(.2, -.2, .04, .05, .08, WHITE, 12)
        for k in range(9): box(0, -.4 + k * .1, .04, 1.9, .006, .001, (.42, .28, .18))
        return 'top', -.95, .95, -.45, .45
    def s_cables():
        R = random.Random(3)
        for k in range(7):
            x, c, e = -.3 + k * .1, [(.05, .05, .06), (.2, .45, .85), (.9, .75, .15), (.75, .15, .12), (.06, .06, .07), (.5, .52, .55), (.9, .45, .1)][k], R.uniform(0, .45); f = lambda z: x + math.sin(z * 5 + k) * .1 * (1 - z)
            for q in range(10): z0, z1 = 1 - q * (1 - e) / 10, 1 - (q + 1) * (1 - e) / 10; mesh([(f(z0) - .022, 0, z0), (f(z0) + .022, 0, z0), (f(z1) + .022, 0, z1), (f(z1) - .022, 0, z1)], [(0, 1, 2, 3)], c)
        return 'front', -.4, .4, 0, 1
    def s_column():
        R = random.Random(2); box(0, 0, 0, .7, .1, 3.75, (.66, .65, .62))
        for k in range(5): box(0, -.05, .9 * k, .7, .01, .02, (.52, .51, .49))
        for k in range(20): box(R.uniform(-.3, .3), -.05, R.uniform(0, 3.6), .05, .006, .05, (.5, .5, .48))
        return 'front', -.35, .35, 0, 3.75
    def s_concrete():
        R = random.Random(5); box(0, 0, 0, 2, .1, 1, (.6, .59, .56))
        for k in range(260): g = R.uniform(.52, .67); cyl(R.uniform(-1, 1), -.052, R.uniform(0, 1), .015 + R.random() * .035, .004, (g, g * .97, g * .92), 7, axis='y')
        return 'front', -1, 1, 0, 1
    def s_mat(): [box(-.9 + i * .6, -.3 + j * .6, 0, .59, .59, .04, (.24, .28, .32) if (i + j) % 2 else (.28, .33, .37)) for i in range(4) for j in range(2)]; return 'top', -1.2, 1.2, -.6, .6
    def s_steps(): box(0, 0, 0, 1.3, .1, .3, (.66, .65, .62)); box(0, -.05, .24, 1.3, .02, .06, (.85, .68, .16)); return 'front', -.65, .65, 0, .3
    def s_doorSteel(): box(0, 0, 0, 1, .1, 2.1, (.5, .53, .52)); return 'front', -.5, .5, 0, 2.1
    def s_screen():
        box(0, 0, 0, 1.6, .05, .9, BLACK); box(0, -.03, .04, 1.52, .01, .82, (.16, .34, .55), 1.1); box(0, -.04, .04, 1.52, .01, .3, (.2, .42, .24), 1.1); cyl(.4, -.045, .62, .1, .01, (1, .85, .5), 20, axis='y', glow=1.1); return 'front', -.8, .8, 0, .9
    def s_white(): box(0, 0, 0, 1, .1, 1, (1, 1, 1), 1); return 'front', -.5, .5, 0, 1
    drawn = {k[2:]: f for k, f in locals().items() if k.startswith('s_')}

    def shoot(name, view, x0, x1, a, b, w, h, ss=2):
        W, H = x1 - x0, b - a; sc.render.resolution_x, sc.render.resolution_y = w * ss, h * ss
        # (the frame is the picture's shape, what is in it may not be: it is squeezed to fit, as it will be stretched back)
        ar = (W / H) / (w / h); sc.render.pixel_aspect_x, sc.render.pixel_aspect_y = (ar, 1) if ar >= 1 else (1, 1 / ar)
        cam.data.ortho_scale = max(W, H); cam.data.clip_end = 100
        if view == 'top': cam.location = ((x0 + x1) / 2, -(a + b) / 2, 30); cam.rotation_euler = (0, 0, 0); sun.rotation_euler = (.35, .25, 0)
        else: cam.location = ((x0 + x1) / 2, -30, (a + b) / 2); cam.rotation_euler = (math.pi / 2, 0, 0); sun.rotation_euler = (.75, .3, 0)
        sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
        for o in made: d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
        made.clear()

    only = args[2].split(',') if len(args) > 2 else None
    for name, (x, y, w, h) in SPR.items():
        if only and name not in only or name.startswith('ceil'): continue
        if name.startswith('floor'):
            # (white, under its own furniture and walls, which only cast their shadows: compose() paints it)
            L = T['layouts'][int(name[5:])]; box(9, -9, -.1, 18, 18, .1, (.93, .93, .93))
            for x0, z0, x1, z1, _ in L['walls']: box((x0 + x1) / 2, -(z0 + z1) / 2, 0, abs(x1 - x0) + .12, abs(z1 - z0) + .12, 3, (.8, .8, .8), hide=True)
            for n, px, pz, r in L['shadows']:
                c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][r]
                for bx0, bz0, bx1, bz1, y0, y1 in T['shadow'][n]:
                    q = [(c * a + s * b + px, -s * a + c * b + pz) for a, b in ((bx0, bz0), (bx1, bz1))]
                    box((q[0][0] + q[1][0]) / 2, -(q[0][1] + q[1][1]) / 2, y0, abs(q[1][0] - q[0][0]), abs(q[1][1] - q[0][1]), y1 - y0, (.5, .5, .5), hide=True)
            shoot(name, 'top', 0, 18, 0, 18, w, h)
        elif name.startswith('wall'): walls(int(name[4:])); shoot(name, 'front', 0, 18, 0, WH, w, h)
        else: shoot(name, *drawn[name](), w, h)


def compose():
    import numpy as np
    from PIL import Image
    A = np.zeros((T['h'], T['w'], 4), np.float32); rng = np.random.default_rng(7)
    f3 = lambda *k: np.array(k, np.float32)

    def noise(n, cells, amp):
        g = rng.random((cells, cells)).astype(np.float32); return (np.asarray(Image.fromarray(g).resize((n, n), Image.BICUBIC)) - .5) * 2 * amp

    def floor(i, n):   # (n pixels across 18 m)
        y, x = np.mgrid[0:n, 0:n].astype(np.float32) * 18 / n
        hsh = lambda a, b: (np.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1
        def tiles(s, a, b, line, var, chk=False):
            tx, ty = np.floor(x / s), np.floor(y / s); k = ((tx + ty) % 2)[..., None] if chk else hsh(tx, ty)[..., None]
            o = f3(*a) * (1 - k) + f3(*b) * k + ((hsh(tx + 3, ty + 9) - .5) * var)[..., None]; o[(x % s < .036) | (y % s < .036)] = line; return o
        def boards(a, b, w=.22, l=2.2):
            r = np.floor(y / w); q = np.floor((x + hsh(r, r * 0) * l) / l); k = hsh(q, r)[..., None]; o = f3(*a) * (1 - k) + f3(*b) * k
            o = o + (np.sin(x * 9 + hsh(q, r) * 60 + np.sin(y * 40) * .6) * .012)[..., None]; o[(y % w) < .036] *= .72; return o
        plain = lambda *k: np.ones((n, n, 3), np.float32) * f3(*k)
        def lay(c, m, o): c[m] = o[m]
        wet = lambda: tiles(.3, (.86, .9, .9), (.8, .86, .87), (.6, .68, .7), .02)
        if i == 0: c = tiles(.6, (.36, .42, .5), (.42, .48, .56), (.31, .36, .43), .03); lay(c, (np.floor(x / .6) + np.floor(y / .6) * 3) % 7 == 0, tiles(.6, (.3, .5, .58), (.32, .54, .62), (.28, .4, .48), .02)); lay(c, y > 15.6, tiles(.6, (.56, .54, .49), (.61, .59, .54), (.48, .46, .42), .02))
        elif i == 1: c = tiles(.6, (.47, .46, .45), (.53, .52, .5), (.42, .41, .4), .03); lay(c, (x > 11) & (y < 7.6), boards((.62, .45, .29), (.7, .52, .34))); lay(c, (x > 11) & (y > 7.8) & (y < 12.3), plain(.66, .53, .26))
        elif i == 2: c = tiles(.6, (.31, .42, .41), (.37, .48, .47), (.28, .37, .36), .03); lay(c, (y > 6.2) & (y < 10.2), tiles(.6, (.54, .54, .51), (.6, .59, .56), (.47, .47, .45), .02))
        elif i == 3: c = boards((.55, .38, .24), (.64, .46, .3)); lay(c, (y > 7.4) & (y < 10.4), tiles(.6, (.4, .45, .52), (.45, .5, .57), (.35, .4, .46), .02))
        elif i == 4: c = tiles(.6, (.9, .9, .87), (.36, .62, .6), (.75, .77, .75), .02, True)
        elif i == 5: c = plain(.62, .55, .46); lay(c, (y > 7.6) & (y < 10.4), plain(.46, .2, .2)); lay(c, (y > 7.9) & (y < 10.1), plain(.54, .26, .24))
        elif i == 6:
            c = tiles(1.2, (.84, .82, .77), (.88, .86, .81), (.7, .67, .62), .02); c[np.abs(np.sin(x * 1.3 + noise(n, 9, 3) + y * .7)) < .035] *= .88
            lay(c, np.minimum(np.minimum(x, 18 - x), np.minimum(y, 18 - y)) % 9 < .5, plain(.27, .25, .24)); lay(c, (np.abs(x - 9) < 1.6) & (y < 15), plain(.5, .13, .17)); lay(c, (np.abs(np.abs(x - 9) - 1.4) < .08) & (y < 15), plain(.8, .62, .28))
        elif i == 7: c = plain(.45, .445, .43) + (noise(n, 7, .06) + noise(n, 40, .03))[..., None]; k = (((x + y) % 1) < .5)[..., None]; lay(c, (np.abs(x - 12) < .2) | (np.abs(y - 10) < .2), np.where(k, f3(.85, .68, .14), f3(.12, .12, .12)))
        elif i == 14: c = plain(.56, .55, .53) + (noise(n, 7, .06) + noise(n, 40, .03))[..., None]; lay(c, (np.abs(x - 6) < .05) | (np.abs(y - 6.3) < .05), plain(.85, .3, .15))
        elif i == 15: c = tiles(.9, (.64, .625, .59), (.7, .68, .65), (.48, .47, .45), .02) + noise(n, 30, .015)[..., None]
        elif i == 8: c = boards((.7, .54, .36), (.78, .62, .43)); lay(c, (x > 9.4) & (y < 7), plain(.66, .62, .56)); lay(c, (x > 12.6) & (y > 11), wet())
        elif i == 9: c = boards((.62, .47, .32), (.7, .55, .38)); lay(c, (y > 13) & ((x < 5.6) | (x > 12.4)), wet())
        elif i == 10: c = tiles(.6, (.5, .55, .62), (.55, .6, .67), (.33, .37, .43), .02); m = (np.floor(x / .6) + np.floor(y / .6) * 3) % 4 == 0; c[m & ((x % .15) < .07)] *= .55
        elif i == 11: c = plain(.22, .23, .25) + (rng.random((n, n)) < .06)[..., None] * f3(.12, .16, .2); lay(c, (np.abs(y - 6) < .12) | (np.abs(y - 13.2) < .12), plain(.9, .5, .12))
        elif i == 12: c = plain(.46, .19, .22); lay(c, (np.abs((x + y) % 1.2 - .6) < .06) | (np.abs((x - y) % 1.2 - .6) < .06), plain(.66, .45, .28)); lay(c, (y > 7.7) & (y < 10.3), plain(.22, .27, .38)); lay(c, (y > 7.7) & (y < 10.3) & (np.abs((x + y) % .9 - .45) < .05), plain(.6, .5, .3))
        elif i == 13: c = boards((.46, .31, .2), (.56, .39, .25), .18); lay(c, y > 13.2, tiles(.45, (.88, .87, .83), (.2, .22, .23), (.5, .5, .5), .02, True))
        return np.clip(c + noise(n, 24, .012)[..., None], 0, 1)

    # (what is brighter than 0.62 in a ceiling is a lamp: the shader lights it)
    def ceil(i, n):
        y, x = np.mgrid[0:n, 0:n].astype(np.float32) * 18 / n
        if i == 2:   # (a bare slab with its services)
            c = np.ones((n, n, 3), np.float32) * f3(.36, .355, .34) + noise(n, 20, .03)[..., None]; c[y % 6 > 5.4] *= .75
            for z, w, k in ((3, .55, (.55, .57, .58)), (12.5, .55, (.53, .55, .56)), (5, .14, (.55, .17, .13)), (5.5, .1, (.18, .33, .55)), (14.4, .1, (.6, .5, .16))):
                d = np.abs(y - z); m = d < w; c[m] = (f3(*k) * (1 - (d / w)[..., None] ** 2 * .5))[m]; c[m & (x % 1.8 < .12)] *= .75; c[(y - z > w) & (y - z < w + .35)] *= .7
            c[(x % 6 > 2) & (x % 6 < 4.4) & (np.abs(y - 9) < .15)] = 1; return np.clip(c, 0, 1)
        c = np.ones((n, n, 3), np.float32) * {0: .59, 1: .56, 3: .58}[i] * f3(1, .995, .97)
        if i == 0:
            tx, ty = np.floor(x / 1.2), np.floor(y / 1.2); c += ((rng.random((n, n)) < .12) * -.04)[..., None]; c[(x % 1.2 < .08) | (y % 1.2 < .08)] *= .8
            c[((tx % 4 == 1) | (tx % 4 == 2)) & (ty % 3 == 1) & (y % 1.2 > .14) & (y % 1.2 < 1.1) & ~((tx % 4 == 1) & (x % 1.2 < .14))] = (1, .99, .95); c[(tx % 4 == 0) & (ty % 6 == 4) & (y % .3 < .15)] *= .55
        elif i == 1:
            for q in (3, 9, 15): c[(np.abs(x - q) < .17) & (y > 1) & (y < 17)] = (1, .98, .9)
            d = np.minimum(np.minimum(x, 18 - x), np.minimum(y, 18 - y)); c[(d > .5) & (d < .75)] *= .85
        else:
            for qx in range(2, 18, 5):
                for qy in range(2, 18, 5): d = np.hypot(x - qx - .5, y - qy - .5); c[d < .4] = (1, .96, .84)
        return np.clip(c, 0, 1)

    def bleed(a):   # (colour under what is cut out: its own, spread, or its edge goes dark in the mipmaps)
        rgb, al = a[..., :3] * a[..., 3:], a[..., 3:].copy()
        for _ in range(12):
            r2, w2 = rgb.copy(), al.copy()
            for ax in (0, 1):
                for d in (1, -1): r2 += np.roll(rgb, d, ax) * .5; w2 += np.roll(al, d, ax) * .5
            rgb, al = r2, w2
            k = np.maximum(1, al); rgb /= k; al /= k
        return np.concatenate([np.where(a[..., 3:] > .98, a[..., :3], rgb / np.maximum(al, 1e-4)), a[..., 3:]], -1)

    for name, (x, y, w, h) in SPR.items():
        if name.startswith('ceil'): p = np.concatenate([ceil(int(name[4:]), w * 2), np.ones((w * 2, w * 2, 1), np.float32)], -1)
        else:
            f = os.path.join(OUT, name + '.png')
            if not os.path.exists(f): print('missing', name); continue
            p = np.asarray(Image.open(f).convert('RGBA'), np.float32) / 255
            if name.startswith('floor'): s = np.clip(p[..., :1] / np.percentile(p[..., :1], 90), 0, 1.04); p = np.concatenate([floor(int(name[5:]), w * 2) * (.5 + .5 * s), np.ones_like(s)], -1)
        # (halved, the colour weighed by what it covers)
        p = p.reshape(h, 2, w, 2, 4); al = p[..., 3:].mean((1, 3)); rgb = (p[..., :3] * p[..., 3:]).sum((1, 3)) / np.maximum(p[..., 3:].sum((1, 3)), 1e-4)
        A[y:y + h, x:x + w] = np.clip(bleed(np.concatenate([rgb, al], -1)) if al.min() < .98 else np.concatenate([rgb, np.ones_like(al)], -1), 0, 1)
    im = Image.fromarray((A * 255 + .5).astype(np.uint8), 'RGBA'); os.makedirs(os.path.dirname(os.path.abspath(args[2])), exist_ok=True)
    im.save(args[2], quality=84, method=6, exact=True, alpha_quality=90); print(args[2], os.path.getsize(args[2]) // 1024, 'KB')


render_all() if BLENDER else compose()
