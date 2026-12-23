"""Shared street buildings, modelled in detail and baked onto a light mesh.

A building is written once, in metres (chicago.py, newyork.py). Everything goes into the DETAIL model: walls with their windows
set back in them, sills, lintels, cornices with brackets, shopfronts, brick. What gives it its shape goes into the LIGHT
model too (lo=True). The detail is then looked at square
on from the front, the sides, the back and above (colour with the dirt of its corners in it, and which way each point
faces), and those pictures are the light model's texture: each of its faces takes the picture it is square on to.
One mesh, one material, one draw.

x to the right, y away from the street, z up; the street front is at y = -d/2 (glTF +Z, as the levels' other kit pieces).
"""
import bpy, math


def at(side, u, v, o, b):
    """A point on a side: u along it (to the right, seen from outside), v up, o out from its plane, b: how far that is from the middle."""
    return {'F': (u, -(b + o), v), 'B': (-u, b + o, v), 'R': (b + o, u, v), 'L': (-(b + o), -u, v)}[side]


# ------------------------------------------------------------------ materials
def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


# colour 1, colour 2, joint (shares of the base colour), joint width, brick w x h, offset, how deep the joint is, weather
COURSES = {
    'brick': (0.78, 1.24, None, 0.018, 0.46, 0.155, 0.5, 0.035, 0.16),
    'stone': (0.92, 1.08, 0.62, 0.020, 1.15, 0.52, 0.5, 0.030, 0.14),
    'panel': (0.95, 1.05, 0.45, 0.022, 1.50, 1.10, 0.0, 0.030, 0.08),
    'clap': (0.98, 1.02, 0.55, 0.014, 60.0, 0.17, 0.0, 0.030, 0.12),   # clapboard: a board is as long as the wall
}


class Mats:
    """Materials by name: 'brick:#a05040', 'stone:', 'panel:', 'clap:', 'corr:' (corrugated), 'paint:', 'metal:', 'roof:', 'plain:', 'glass', 'shop'."""

    def __init__(self):
        self.done = {}
        g = self.view = bpy.data.node_groups.new('View', 'ShaderNodeTree')
        out = g.nodes.new('NodeGroupOutput')
        self.mode = g.nodes.new('ShaderNodeValue')
        g.interface.new_socket('mode', in_out='OUTPUT', socket_type='NodeSocketFloat')
        g.links.new(self.mode.outputs[0], out.inputs['mode'])
        self.axes = {}
        for k in ('right', 'up', 'out'):
            n = g.nodes.new('ShaderNodeCombineXYZ')
            g.interface.new_socket(k, in_out='OUTPUT', socket_type='NodeSocketVector')
            g.links.new(n.outputs[0], out.inputs[k])
            self.axes[k] = n

    def look(self, mode, right, up, out):
        """mode 0: colour; 1: which way things face, as seen with these axes."""
        self.mode.outputs[0].default_value = mode
        for k, v in (('right', right), ('up', up), ('out', out)):
            for i in range(3):
                self.axes[k].inputs[i].default_value = float(v[i])

    def get(self, name):
        if name in self.done:
            return self.done[name]
        kind, _, col = name.partition(':')
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        N, L = t.nodes.new, t.links.new

        def calc(op, a, b=None):
            n = N('ShaderNodeMath')
            n.operation = op
            for i, x in enumerate((a, b)):
                if x is None:
                    continue
                if isinstance(x, (int, float)):
                    n.inputs[i].default_value = x
                else:
                    L(x, n.inputs[i])
            return n.outputs[0]

        geo = N('ShaderNodeNewGeometry')
        P, Q = N('ShaderNodeSeparateXYZ'), N('ShaderNodeSeparateXYZ')
        L(geo.outputs['Position'], P.inputs[0])
        L(geo.outputs['True Normal'], Q.inputs[0])
        sx = calc('GREATER_THAN', calc('ABSOLUTE', Q.outputs[0]), 0.6)
        sz = calc('GREATER_THAN', calc('ABSOLUTE', Q.outputs[2]), 0.6)

        def either(f, a, b):
            return calc('ADD', calc('MULTIPLY', a, calc('SUBTRACT', 1.0, f)), calc('MULTIPLY', b, f))

        along = either(sx, P.outputs[0], P.outputs[1])
        uv = N('ShaderNodeCombineXYZ')
        L(along, uv.inputs[0])
        L(either(sz, P.outputs[2], P.outputs[1]), uv.inputs[1])

        def noise(scale, stretch=(1, 1, 1), detail=2.0):
            v = N('ShaderNodeVectorMath')
            v.operation = 'MULTIPLY'
            L(geo.outputs['Position'], v.inputs[0])
            v.inputs[1].default_value = stretch
            n = N('ShaderNodeTexNoise')
            n.inputs['Scale'].default_value = scale
            n.inputs['Detail'].default_value = detail
            L(v.outputs[0], n.inputs['Vector'])
            return n.outputs[0]

        def shade(color, f):
            v = N('ShaderNodeVectorMath')
            v.operation = 'SCALE'
            L(color, v.inputs[0])
            L(f, v.inputs['Scale'])
            return v.outputs[0]

        def ramp(fac, stops):
            r = N('ShaderNodeValToRGB')
            e = r.color_ramp.elements
            e[0].position, e[0].color = stops[0][0], srgb(stops[0][1])
            e[1].position, e[1].color = stops[-1][0], srgb(stops[-1][1])
            for p, k in stops[1:-1]:
                e.new(p).color = srgb(k)
            L(fac, r.inputs[0])
            return r.outputs[0]

        bump, wear = None, 0.12
        if kind in COURSES:
            c1, c2, cm, joint, bw, bh, off, deep, wear = COURSES[kind]
            base = srgb(col)

            def f(k):
                return tuple(min(1, x * k) for x in base[:3]) + (1,)

            br = N('ShaderNodeTexBrick')
            br.offset = off
            mortar = f(cm) if cm else tuple(0.55 * a + 0.45 * b for a, b in zip(base[:3], (0.42, 0.4, 0.37))) + (1,)
            for s, v in (('Color1', f(c1)), ('Color2', f(c2)), ('Mortar', mortar), ('Scale', 1.0), ('Mortar Size', joint), ('Mortar Smooth', 0.2), ('Bias', 0.0), ('Brick Width', bw), ('Row Height', bh)):
                br.inputs[s].default_value = v
            L(uv.outputs[0], br.inputs['Vector'])
            c = br.outputs['Color']
            bump = (calc('SUBTRACT', 1.0, br.outputs['Fac']), deep)
        elif kind == 'glass':
            # (dark and a little blue: that is what the look layer lights at dusk. Sky in some panes, a blind here and there)
            sn = N('ShaderNodeVectorMath')
            sn.operation = 'SNAP'
            L(geo.outputs['Position'], sn.inputs[0])
            sn.inputs[1].default_value = (1.7, 1.7, 1.9)
            pane = N('ShaderNodeTexWhiteNoise')
            L(sn.outputs[0], pane.inputs[0])
            c = ramp(calc('ADD', calc('MULTIPLY', pane.outputs[0], 0.8), calc('MULTIPLY', noise(0.35), 0.3)),
                     ((0.0, '#1d2a36'), (0.55, '#2b3c4b'), (0.84, '#3a5064'), (0.9, '#6d7f8c'), (1.0, '#4b6377')))
            wear = 0
        elif kind == 'shop':
            # (goods on shelves up to a man's height, dark over them, a sheen on the glass)
            sn = N('ShaderNodeVectorMath')
            sn.operation = 'SNAP'
            L(geo.outputs['Position'], sn.inputs[0])
            sn.inputs[1].default_value = (0.7, 0.7, 0.55)
            cell = N('ShaderNodeTexWhiteNoise')
            L(sn.outputs[0], cell.inputs[0])
            goods = ramp(cell.outputs[0], ((0.0, '#232c32'), (0.4, '#2b353b'), (0.6, '#3d3a34'), (0.75, '#33403f'), (0.9, '#4d4436'), (1.0, '#2a3238')))
            low = calc('LESS_THAN', P.outputs[2], 1.75)
            dark = ramp(noise(0.5, (1, 1, 0.3), 1.0), ((0.35, '#1c262e'), (0.7, '#3a4a55')))
            v = N('ShaderNodeVectorMath')
            v.operation = 'ADD'
            L(shade(goods, low), v.inputs[0])
            L(shade(dark, calc('SUBTRACT', 1.0, low)), v.inputs[1])
            c = v.outputs[0]
            wear = 0
        else:
            n = N('ShaderNodeRGB')
            n.outputs[0].default_value = srgb(col)
            c = n.outputs[0]
            if kind == 'corr':
                bump = (calc('SINE', calc('MULTIPLY', along, 20.0)), 0.03)
            wear = {'roof': 0.3, 'metal': 0.1, 'plain': 0}.get(kind, 0.12)
        if wear:
            # (weather: blotches, and runs down the wall)
            w = calc('ADD', calc('MULTIPLY', noise(0.45), 0.55), calc('MULTIPLY', noise(1.0, (2.6, 2.6, 0.16)), 0.45))
            c = shade(c, calc('ADD', 1.0 - wear, calc('MULTIPLY', w, wear * 2.0)))
        # the dirt of the corners
        ao = N('ShaderNodeAmbientOcclusion')
        ao.samples = 12
        ao.inputs['Distance'].default_value = 1.1
        c = shade(c, calc('ADD', 0.4, calc('MULTIPLY', ao.outputs['AO'], 0.6)))
        # which way it faces, its edges a little rounded
        bev = N('ShaderNodeBevel')
        bev.samples = 6
        bev.inputs['Radius'].default_value = 0.05
        nrm = bev.outputs[0]
        if bump:
            b = N('ShaderNodeBump')
            b.inputs['Strength'].default_value = 0.8
            b.inputs['Distance'].default_value = bump[1]
            L(bump[0], b.inputs['Height'])
            L(nrm, b.inputs['Normal'])
            nrm = b.outputs[0]
        view = N('ShaderNodeGroup')
        view.node_tree = self.view
        enc = N('ShaderNodeCombineXYZ')
        for i, k in enumerate(('right', 'up', 'out')):
            d = N('ShaderNodeVectorMath')
            d.operation = 'DOT_PRODUCT'
            L(nrm, d.inputs[0])
            L(view.outputs[k], d.inputs[1])
            L(calc('ADD', calc('MULTIPLY', d.outputs['Value'], 0.5), 0.5), enc.inputs[i])
        a = shade(c, calc('SUBTRACT', 1.0, view.outputs['mode']))
        b = shade(enc.outputs[0], view.outputs['mode'])
        s = N('ShaderNodeVectorMath')
        s.operation = 'ADD'
        L(a, s.inputs[0])
        L(b, s.inputs[1])
        em, out = N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial')
        L(s.outputs[0], em.inputs['Color'])
        L(em.outputs[0], out.inputs['Surface'])
        self.done[name] = m
        return m


# ------------------------------------------------------------------ a building
class Building:
    def __init__(self, w, d, wall, trim, frame='paint:#e9e6dc', same_sides=True):
        self.w, self.d, self.wall, self.trim, self.frame, self.same = w, d, wall, trim, frame, same_sides
        self.hi, self.lo, self.texts = {}, [], []

    # --- shapes
    def poly(self, pts, mat, lo=False, hi=True, own=False):
        """own: a face of the light model that something stands in front of (behind a parapet, among things on a roof): it
        takes a piece of its plain material instead of the picture it is square on to. Or the side whose picture it takes ('F':
        an awning, that is as much square on to the sky but has a cornice over it)."""
        pts = [tuple(map(float, p)) for p in pts]
        if hi:
            self.hi.setdefault(mat, []).append(pts)
        if lo:
            self.lo.append((pts, own if isinstance(own, str) else mat if own else None))

    def box(self, x0, x1, y0, y1, z0, z1, mat, lo=False, top=None, hi=True, skip='', own=False, under=False):
        """skip: sides to leave out (F R B L, T: top, U: underneath). under: the light model has an underside too."""
        a, b, c, d = (x0, y0), (x1, y0), (x1, y1), (x0, y1)
        for k, (p, q) in zip('FRBL', ((a, b), (b, c), (c, d), (d, a))):
            if k not in skip:
                self.poly([p + (z0,), q + (z0,), q + (z1,), p + (z1,)], mat, lo, hi, own)
        if 'T' not in skip:
            self.poly([a + (z1,), b + (z1,), c + (z1,), d + (z1,)], top or mat, lo, hi)
        if z0 > 0.05 and 'U' not in skip:
            self.poly([a + (z0,), d + (z0,), c + (z0,), b + (z0,)], mat, lo and under, hi)

    def sbox(self, s, b, u0, u1, v0, v1, o0, o1, mat, lo=False, **k):
        """A box on a side: u along it, v up, o out of the wall."""
        p, q = at(s, u0, v0, o0, b), at(s, u1, v1, o1, b)
        self.box(min(p[0], q[0]), max(p[0], q[0]), min(p[1], q[1]), max(p[1], q[1]), v0, v1, mat, lo, **k)

    def quad(self, s, b, u0, u1, v0, v1, o, mat, lo=False):
        self.poly([at(s, u0, v0, o, b), at(s, u1, v0, o, b), at(s, u1, v1, o, b), at(s, u0, v1, o, b)], mat, lo)

    def prism(self, x, y, r, z0, z1, n, mat, lo=False, r1=None, turn=0.0, top=None, own=False):
        r1 = r if r1 is None else r1

        def P(k, R, z):
            return (x + math.cos(turn + k / n * math.tau) * R, y + math.sin(turn + k / n * math.tau) * R, z)

        for k in range(n):
            self.poly([P(k, r, z0), P(k + 1, r, z0), P(k + 1, r1, z1), P(k, r1, z1)] if r1 > 0.01 else [P(k, r, z0), P(k + 1, r, z0), (x, y, z1)], mat, lo, own=own)
        if r1 > 0.01:
            self.poly([P(k, r1, z1) for k in range(n)], top or mat, lo)

    def text(self, s, b, u, v, size, words, mat, o=0.03, width=None, vertical=False):
        self.texts.append((s, b, u, v, size, words, mat, o, width, vertical))

    # --- walls
    def facade(self, s, b, u0, u1, v0, v1, mat, wins=()):
        """A wall with openings (win(), shop(), rollup(), door()); what is in each is added too."""
        us = sorted({u0, u1, *[x for w in wins for x in (w['u0'], w['u1']) if u0 <= x <= u1]})
        vs = sorted({v0, v1, *[x for w in wins for x in (w['v0'], w['v1']) if v0 <= x <= v1]})
        for a, c in zip(us, us[1:]):
            for e, f in zip(vs, vs[1:]):
                m, n = (a + c) / 2, (e + f) / 2
                if not any(w['u0'] < m < w['u1'] and w['v0'] < n < w['v1'] for w in wins):
                    self.quad(s, b, a, c, e, f, 0, mat)
        for w in wins:
            self._opening(s, b, w, mat)

    def _opening(self, s, b, w, mat):
        a, c, e, f, dp, r = w['u0'], w['u1'], w['v0'], w['v1'], w['depth'], w.get('arch', 0)

        def q(*p):
            self.poly([at(s, x, y, o, b) for x, y, o in p], mat)

        q((a, e, 0), (a, e, -dp), (a, f, -dp), (a, f, 0))
        q((c, e, -dp), (c, e, 0), (c, f, 0), (c, f, -dp))
        q((a, e, 0), (c, e, 0), (c, e, -dp), (a, e, -dp))
        q((a, f, -dp), (c, f, -dp), (c, f, 0), (a, f, 0))
        if r:
            n, m, h = 10, (a + c) / 2, (c - a) / 2
            pt = [(m - h * math.cos(k / n * math.pi), f - r + r * math.sin(k / n * math.pi)) for k in range(n + 1)]
            for (x0, y0), (x1, y1) in zip(pt, pt[1:]):
                q((x0, y0, 0), (x1, y1, 0), (x1, f, 0), (x0, f, 0))
                q((x0, y0, -dp), (x1, y1, -dp), (x1, y1, 0), (x0, y0, 0))
                if w.get('hood'):
                    def g(x, y, t=0.2):
                        return (m + (x - m) * (1 + t / h), f - r + (y - f + r) * (1 + t / max(r, 0.3)) + (t * 0.4 if y > f - r else 0))
                    self.poly([at(s, *p, 0.08, b) for p in ((x0, y0), (x1, y1), g(x1, y1), g(x0, y0))], w['hood'])
            if w.get('hood'):
                self.sbox(s, b, m - 0.16, m + 0.16, f - 0.08, f + 0.34, 0, 0.14, w['hood'])
        w['fill'](self, s, b, w)

    def panes(self, s, b, w, cols, rows, t=0.07, mat=None, glass='glass', bars=0.045):
        """Glass in an opening, its frame, and bars at these shares of its width and height."""
        a, c, e, f, o = w['u0'], w['u1'], w['v0'], w['v1'], -w['depth']
        mat = mat or self.frame
        self.quad(s, b, a, c, e, f, o + 0.01, glass)
        for p in ((a, a + t, e, f), (c - t, c, e, f), (a, c, e, e + t), (a, c, f - t, f)):
            self.sbox(s, b, *p, o, o + 0.08, mat)
        for u in cols:
            x = a + (c - a) * u
            self.sbox(s, b, x - bars / 2, x + bars / 2, e, f, o, o + 0.06, mat)
        for v in rows:
            y = e + (f - e) * v
            self.sbox(s, b, a, c, y - bars / 2, y + bars / 2, o, o + 0.07, mat)


# ------------------------------------------------------------------ what goes in a wall
GRIDS = {
    'dh': ((), (0.5,)), 'dh2': ((0.5,), (0.5,)), 'one': ((), ()), 'chi': ((0.24, 0.76), (0.72,)), 'pair': ((0.5,), ()),
    'steel': ((0.25, 0.5, 0.75), (0.25, 0.5, 0.75)), 'steel6': (tuple(k / 6 for k in range(1, 6)), (0.25, 0.5, 0.75)),
    'strip': ((0.2, 0.4, 0.6, 0.8), (0.3,)), 'tall': ((0.5,), (0.33, 0.67)), 'slider': ((0.5,), (0.18,)),
}


def win(u, v, w, h, kind='dh', depth=0.22, arch=0, sill=None, lintel=None, hood=None, frame=None, glass='glass'):
    """A window: its middle u, its sill v."""
    def fill(B, s, b, W):
        c, r = GRIDS[kind]
        steel = kind.startswith('steel')
        B.panes(s, b, W, c, r, mat=frame, glass=glass, t=0.06 if steel else 0.09, bars=0.045 if steel else 0.075)
        if sill:
            B.sbox(s, b, u - w / 2 - 0.12, u + w / 2 + 0.12, v - 0.16, v, 0, 0.13, sill)
        if lintel and not arch:
            B.sbox(s, b, u - w / 2 - 0.16, u + w / 2 + 0.16, v + h, v + h + 0.28, 0, 0.06, lintel)
    return dict(u0=u - w / 2, u1=u + w / 2, v0=v, v1=v + h, depth=depth, arch=arch, hood=hood, fill=fill)


def row(us, v, w, h, **k):
    return [win(u, v, w, h, **k) for u in us]


def spread(u0, u1, n, edge=0.5):
    """n places between u0 and u1, half a gap from the ends."""
    return [u0 + (u1 - u0) * (i + edge) / (n - 1 + 2 * edge) for i in range(n)]


def shop(u0, u1, top=3.1, paint='paint:#23352c', door=0.5, bulk=0.55, transom=0.55, depth=0.45, panes=None):
    """A shopfront: panelled base, plate glass, transom lights, a door set back (door: where along it, None for none)."""
    def fill(B, s, b, W):
        o, w = -depth, u1 - u0
        B.quad(s, b, u0, u1, 0, top, o, 'shop')
        B.sbox(s, b, u0, u1, 0, bulk, o, o + 0.12, paint)
        B.sbox(s, b, u0, u1, top - transom - 0.1, top - transom, o, o + 0.12, paint)
        B.sbox(s, b, u0, u1, top - 0.1, top, o, o + 0.14, paint)
        n = panes or max(2, round(w / 1.7))
        for k in range(n + 1):
            x = u0 + w * k / n
            B.sbox(s, b, max(u0, x - 0.06), min(u1, x + 0.06), 0, top, o, o + 0.13, paint)
        for k in range(n * 3):
            x = u0 + w * (k + 0.5) / (n * 3)
            B.sbox(s, b, x - 0.02, x + 0.02, top - transom, top, o, o + 0.08, paint)
        if door is not None:
            x = u0 + w * door
            B.sbox(s, b, x - 0.62, x + 0.62, 0, 2.5, o + 0.02, o + 0.16, paint)
            B.quad(s, b, x - 0.42, x + 0.42, 0.35, 2.05, o + 0.17, 'shop')
            B.sbox(s, b, x + 0.34, x + 0.4, 0.95, 1.25, o + 0.16, o + 0.24, 'metal:#c9b26a')
    return dict(u0=u0, u1=u1, v0=0.0, v1=top, depth=depth, fill=fill)


def rollup(u, w, h, mat='corr:#8d9294', depth=0.35, lights=False, v=0.0):
    """A door that rolls up; v: a loading dock's is off the ground."""
    def fill(B, s, b, W):
        a, c, o = u - w / 2, u + w / 2, -depth
        B.quad(s, b, a, c, v, v + h, o, mat)
        n = max(3, round(h / 0.55))
        for k in range(1, n):
            B.sbox(s, b, a, c, v + h * k / n - 0.025, v + h * k / n + 0.025, o, o + 0.05, mat)
        for i in range(4 if lights else 0):
            x = a + w * (i + 0.5) / 4
            B.quad(s, b, x - w * 0.09, x + w * 0.09, v + h * 0.52, v + h * 0.66, o + 0.06, 'glass')
        for x in (a, c - 0.12):
            B.sbox(s, b, x, x + 0.12, v, v + h, o, o + 0.14, 'metal:#5b5f62')
    return dict(u0=u - w / 2, u1=u + w / 2, v0=v, v1=v + h, depth=depth, fill=fill)


def door(u, w=1.1, h=2.4, mat='paint:#3a2f28', depth=0.25, light=True):
    def fill(B, s, b, W):
        B.quad(s, b, u - w / 2, u + w / 2, 0, h, -depth, mat)
        if light:
            B.quad(s, b, u - w * 0.3, u + w * 0.3, h * 0.5, h * 0.88, -depth + 0.02, 'glass')
        B.sbox(s, b, u - w * 0.3, u + w * 0.3, h * 0.1, h * 0.4, -depth, -depth + 0.04, mat)
    return dict(u0=u - w / 2, u1=u + w / 2, v0=0.0, v1=h, depth=depth, fill=fill)


# ------------------------------------------------------------------ what goes on a building
def cornice(B, sides, z, h=0.7, out=0.55, mat=None, brackets=0.0, w=None, d=None):
    """A cornice round these sides, its top at z. The light model gets one box a side."""
    mat = mat or B.trim
    w, d = w or B.w, d or B.d
    for s in sides:
        half, b = (w / 2, d / 2) if s in 'FB' else (d / 2, w / 2)
        near = {'F': 'LR', 'B': 'RL', 'R': 'FB', 'L': 'BF'}[s]
        e0, e1 = (out if q in sides else 0 for q in near)
        B.sbox(s, b, -half - e0, half + e1, z - h * 0.34, z, 0, out, mat)
        B.sbox(s, b, -half - e0 * 0.75, half + e1 * 0.75, z - h * 0.62, z - h * 0.34, 0, out * 0.72, mat)
        B.sbox(s, b, -half, half, z - h, z - h * 0.62, 0, out * 0.32, mat)
        if brackets:
            n = max(2, round(2 * half / brackets))
            for k in range(n + 1):
                u = -half + 0.15 + (2 * half - 0.3) * k / n
                B.sbox(s, b, u - 0.09, u + 0.09, z - h * 1.5, z - h * 0.34, 0, out * 0.6, mat)
        B.sbox(s, b, -half - e0, half + e1, z - h * 0.6, z, 0, out, mat, lo=True, hi=False, under=True)


def band(B, sides, z, h=0.3, out=0.1, mat=None):
    """A string course: too shallow for the light model."""
    for s in sides:
        half, b = (B.w / 2, B.d / 2) if s in 'FB' else (B.d / 2, B.w / 2)
        B.sbox(s, b, -half - out, half + out, z, z + h, 0, out, mat or B.trim)


def shell(B, z, roof='roof:#5b5a57', par=0.9, t=0.35, cope=None, w=None, d=None, x=0.0, y=0.0, z0=0.0, walls=None):
    """The body: its outer walls (the detail's own are facade()'s, unless walls names a material), a parapet with its coping, the roof behind it."""
    w, d = w or B.w, d or B.d
    X0, X1, Y0, Y1, top = x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + par
    O = ((X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1))
    I = ((X0 + t, Y0 + t), (X1 - t, Y0 + t), (X1 - t, Y1 - t), (X0 + t, Y1 - t))
    for k in range(4):
        m = (k + 1) % 4
        B.poly([O[k] + (z0,), O[m] + (z0,), O[m] + (top,), O[k] + (top,)], walls or B.wall, lo=True, hi=walls is not None)
        B.poly([I[m] + (z,), I[k] + (z,), I[k] + (top,), I[m] + (top,)], B.wall, lo=par > 0.3, own=True)
        B.poly([O[k] + (top,), O[m] + (top,), I[m] + (top,), I[k] + (top,)], cope or B.trim, lo=True)
    B.poly([p + (z,) for p in I], roof, lo=True)


def awning(B, s, b, u0, u1, z, mat, out=1.1, drop=0.8, stripe=None):
    n = max(3, round((u1 - u0) / 0.45))

    def P(u, v, o):
        return at(s, u, v, o, b)

    for k in range(n):
        a, c = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
        m = stripe if stripe and k % 2 else mat
        B.poly([P(a, z - drop, out), P(c, z - drop, out), P(c, z, 0.02), P(a, z, 0.02)], m)
        B.poly([P(a, z - drop - 0.22, out), P(c, z - drop - 0.22, out), P(c, z - drop, out), P(a, z - drop, out)], m)
    e = z - drop - 0.2
    B.poly([P(u0, e, out), P(u1, e, out), P(u1, z, 0.02), P(u0, z, 0.02)], mat, lo=True, hi=False, own='F')
    B.poly([P(u0, e, 0), P(u0, e, out), P(u0, z, 0.02)], mat, lo=True)
    B.poly([P(u1, e, out), P(u1, e, 0), P(u1, z, 0.02)], mat, lo=True)
    B.poly([P(u1, e, out), P(u0, e, out), P(u0, z, 0.02), P(u1, z, 0.02)], mat, lo=True, hi=False)  # (from underneath)


def fascia(B, s, b, u0, u1, z, h, mat, words='', ink='plain:#f4ecd6', out=0.12):
    """A sign board along a wall."""
    B.sbox(s, b, u0, u1, z, z + h, 0, out, mat)
    if words:
        B.text(s, b, (u0 + u1) / 2, z + h / 2, h * 0.62, words, ink, out + 0.02, (u1 - u0) * 0.86)


def water_tank(B, x, y, z, r=1.5, h=3.0, legs=2.4):
    for i in (-1, 1):
        for j in (-1, 1):
            px, py = x + i * r * 0.62, y + j * r * 0.62
            B.box(px - 0.1, px + 0.1, py - 0.1, py + 0.1, z, z + legs, 'metal:#3d3a38', lo=True, skip='TU')
    B.box(x - r * 0.85, x + r * 0.85, y - r * 0.85, y + r * 0.85, z + legs - 0.15, z + legs, 'metal:#3d3a38')
    B.prism(x, y, r, z + legs, z + legs + h, 10, 'corr:#6d5640', lo=True)
    B.prism(x, y, r * 1.08, z + legs + h, z + legs + h + r * 0.75, 10, 'metal:#4c4741', lo=True, r1=0.0)
    for k in (0.2, 0.5, 0.8):
        B.prism(x, y, r * 1.02, z + legs + h * k, z + legs + h * k + 0.06, 10, 'metal:#2e2b29')


def penthouse(B, x, y, w, d, z, h, mat='brick:#8b6a58', roof='roof:#5b5a57'):
    B.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, mat, lo=True, top=roof, own=True)
    B.box(x - w / 2 - 0.1, x + w / 2 + 0.1, y - d / 2 - 0.1, y + d / 2 + 0.1, z + h, z + h + 0.12, 'metal:#8d8f90', skip='T')


def fire_escape(B, s, b, u, floors, w=3.0, mat='metal:#26282a'):
    """floors: the heights of its landings."""
    for i, z in enumerate(floors):
        B.sbox(s, b, u - w / 2, u + w / 2, z - 0.08, z, 0, 1.0, mat, lo=True, under=True, own=True)
        for k in range(int(w / 0.22) + 1):
            x = u - w / 2 + k * 0.22
            B.sbox(s, b, x, x + 0.03, z, z + 0.95, 0.96, 1.0, mat)
        B.sbox(s, b, u - w / 2, u + w / 2, z + 0.92, z + 0.98, 0.95, 1.01, mat)
        if i:
            z0, n, d = floors[i - 1], 12, 1 if i % 2 else -1
            for k in range(n):
                t = (k + 0.5) / n
                x = u - d * w * 0.36 + d * w * 0.72 * t
                B.sbox(s, b, x - 0.14, x + 0.14, z0 + (z - z0) * t - 0.03, z0 + (z - z0) * t + 0.03, 0.35, 0.85, mat)


def chimney(B, x, y, w, d, z, h, mat):
    B.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, mat, lo=True, own=True)
    B.box(x - w / 2 - 0.08, x + w / 2 + 0.08, y - d / 2 - 0.08, y + d / 2 + 0.08, z + h - 0.25, z + h, 'stone:#a8a092')


def ring(B, x, y, r, z0, z1, n, mat, wins=(), glass='glass', trim=None, turn=0.0):
    """A round corner tower: its wall, and windows a face at these heights (sill, height)."""
    B.prism(x, y, r, z0, z1, n, mat, lo=True, turn=turn)
    for k in range(n):
        a = turn + (k + 0.5) / n * math.tau
        c, s, half, q = math.cos(a), math.sin(a), r * math.sin(math.pi / n) * 0.62, r * math.cos(math.pi / n)
        for v, h in wins:
            for g, m, o in ((1.22, trim or B.trim, 0.02), (1.0, glass, 0.04)):
                e = (g - 1) * 0.6
                B.poly([(x + c * (q + o) + s * half * g * i, y + s * (q + o) - c * half * g * i, z) for i, z in ((-1, v - e), (1, v - e), (1, v + h + e), (-1, v + h + e))], m)
            B.poly([(x + c * (q + 0.06) + s * half * i, y + s * (q + 0.06) - c * half * i, z) for i, z in ((-1, v + h * 0.5 - 0.05), (1, v + h * 0.5 - 0.05), (1, v + h * 0.5 + 0.05), (-1, v + h * 0.5 + 0.05))], trim or B.trim)


def gable(B, side, b, u0, u1, z, steps, mat, t=0.35, cope=None):
    """A stepped parapet: (share of the width, height) each, the widest first."""
    m, half = (u0 + u1) / 2, (u1 - u0) / 2
    v = z
    for k, h in steps:
        B.sbox(side, b, m - half * k, m + half * k, v, v + h, -t, 0, mat, lo=True, top=cope or B.trim)
        B.sbox(side, b, m - half * k - 0.06, m + half * k + 0.06, v + h - 0.14, v + h, -t - 0.05, 0.07, cope or B.trim)
        v += h


def balcony(B, s, b, u, w, z, out=1.4, rail='glass', slab='plain:#c9c7c0'):
    B.sbox(s, b, u - w / 2, u + w / 2, z - 0.2, z, 0, out, slab, lo=True, under=True, own=True)
    B.quad(s, b, u - w / 2, u + w / 2, z, z + 1.0, out - 0.03, rail, lo=True)
    B.sbox(s, b, u - w / 2, u + w / 2, z + 0.98, z + 1.05, out - 0.08, out, 'metal:#3a3d40')
    for e in (-1, 1):
        x = u + e * w / 2
        q = [at(s, x, z, 0, b), at(s, x, z, out, b), at(s, x, z + 1.0, out, b), at(s, x, z + 1.0, 0, b)]
        B.poly(q if e > 0 else q[::-1], rail, lo=True)


# ------------------------------------------------------------------ row houses, tenements and the rest of Manhattan
def hood(B, s, b, u, v, w, kind, mat):
    """What goes over a window whose head is at v: 'slab', 'pediment', 'curve' or 'keys' (a flat arch with its keystone)."""
    if kind == 'slab':
        B.sbox(s, b, u - w / 2 - 0.2, u + w / 2 + 0.2, v + 0.22, v + 0.4, 0, 0.26, mat)
        B.sbox(s, b, u - w / 2 - 0.12, u + w / 2 + 0.12, v, v + 0.22, 0, 0.1, mat)
        for e in (-1, 1):
            x = u + e * (w / 2 + 0.08)
            B.sbox(s, b, x - 0.08, x + 0.08, v - 0.25, v + 0.22, 0, 0.18, mat)
        return
    if kind == 'keys':
        B.sbox(s, b, u - w / 2 - 0.14, u + w / 2 + 0.14, v, v + 0.34, 0, 0.05, mat)
        B.sbox(s, b, u - 0.11, u + 0.11, v - 0.03, v + 0.42, 0, 0.12, mat)
        return
    h, n = w / 2 + 0.22, 2 if kind == 'pediment' else 8
    B.sbox(s, b, u - h, u + h, v, v + 0.16, 0, 0.16, mat)
    P = [(-h + 2 * h * k / n, 0.16 + (0.42 * (1 - abs(2 * k / n - 1)) if kind == 'pediment' else 0.34 * math.sin(math.pi * k / n))) for k in range(n + 1)]
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        B.poly([at(s, u + x0, v + 0.16, 0.1, b), at(s, u + x1, v + 0.16, 0.1, b), at(s, u + x1, v + y1, 0.1, b), at(s, u + x0, v + y0, 0.1, b)], mat)
        B.poly([at(s, u + x0, v + y0 - 0.02, 0.24, b), at(s, u + x1, v + y1 - 0.02, 0.24, b), at(s, u + x1, v + y1 + 0.13, 0.24, b), at(s, u + x0, v + y0 + 0.13, 0.24, b)], mat)
        B.poly([at(s, u + x0, v + y0 + 0.13, 0.24, b), at(s, u + x1, v + y1 + 0.13, 0.24, b), at(s, u + x1, v + y1 + 0.13, 0, b), at(s, u + x0, v + y0 + 0.13, 0, b)], mat)


def hooded(B, s, b, us, v, w, h, over, mat, sill=None, **k):
    """A row of windows with hoods over them (over: hood()'s kinds)."""
    for u in us:
        hood(B, s, b, u, v + h, w, over, mat)
    return row(us, v, w, h, sill=sill or mat, **k)


def stoop(B, u, h, mat, w=1.7, run=2.6, land=0.9, rail='metal:#1f2122'):
    """Steps up to a front door at height h."""
    b, n = B.d / 2, max(3, round(h / 0.19))
    B.sbox('F', b, u - w / 2, u + w / 2, 0, h, 0, land, mat, lo=True, own=True, skip='T')
    B.poly([at('F', u - w / 2, h, land, b), at('F', u + w / 2, h, land, b), at('F', u + w / 2, h, 0, b), at('F', u - w / 2, h, 0, b)], mat, lo=True, own=True)   # (there is a cornice over it)
    for k in range(n):
        B.sbox('F', b, u - w / 2, u + w / 2, 0, h * (n - k) / (n + 1), land + run * k / n, land + run * (k + 1) / n, mat)
    P = [at('F', u + e * w / 2, z, o, b) for e, z, o in ((-1, 0, land + run), (1, 0, land + run), (1, h, land), (-1, h, land))]
    B.poly(P, mat, lo=True, hi=False)
    B.poly([at('F', u + w / 2, 0, land + run, b), at('F', u + w / 2, 0, land, b), at('F', u + w / 2, h, land, b)], mat, lo=True)
    B.poly([at('F', u - w / 2, 0, land, b), at('F', u - w / 2, 0, land + run, b), at('F', u - w / 2, h, land, b)], mat, lo=True)
    for e in (-1, 1):
        x = u + e * (w / 2 - 0.06)
        for k in range(9):
            t = k / 8
            B.sbox('F', b, x - 0.03, x + 0.03, h * (1 - t), h * (1 - t) + 0.9, land + run * t - 0.03, land + run * t + 0.03, rail)
        for k in range(12):
            t = (k + 0.5) / 12
            B.sbox('F', b, x - 0.045, x + 0.045, h * (1 - t) + 0.82, h * (1 - t) + 0.95, land + run * (t - 0.05), land + run * (t + 0.05), rail)


def porch(B, s, b, u, z, w, h, mat, kind='slab', door_mat='paint:#2c1c14', light=True):
    """A front door up a stoop: its opening (returned), with pilasters and a hood on brackets."""
    for e in (-1, 1):
        x = u + e * (w / 2 + 0.2)
        B.sbox(s, b, x - 0.17, x + 0.17, z, z + h, 0, 0.2, mat)
        B.sbox(s, b, x - 0.13, x + 0.13, z + h - 0.35, z + h + 0.1, 0, 0.42, mat)
    hood(B, s, b, u, z + h, w + 0.5, kind, mat)

    def fill(B, s, b, W):
        o = -0.45
        B.quad(s, b, u - w / 2, u + w / 2, z, z + h, o, door_mat)
        for e in (-1, 1):
            B.sbox(s, b, u + e * w / 4 - w * 0.17, u + e * w / 4 + w * 0.17, z + 0.25, z + h * 0.36, o, o + 0.05, door_mat)
            B.quad(s, b, u + e * w / 4 - w * 0.15, u + e * w / 4 + w * 0.15, z + h * 0.42, z + h * 0.76, o + 0.03, 'glass')
        if light:
            B.quad(s, b, u - w / 2 + 0.06, u + w / 2 - 0.06, z + h * 0.83, z + h - 0.06, o + 0.03, 'glass')
        B.sbox(s, b, u - 0.02, u + 0.02, z, z + h * 0.8, o, o + 0.07, 'plain:#120c09')
    return dict(u0=u - w / 2, u1=u + w / 2, v0=z, v1=z + h, depth=0.45, fill=fill)


def quoins(B, s, b, u, z0, z1, mat, w=0.55, h=0.42):
    k, z = 0, z0
    while z < z1 - 0.1:
        t = w if k % 2 else w * 0.65
        B.sbox(s, b, u - (t if u > 0 else 0), u + (0 if u > 0 else t), z + 0.02, min(z1, z + h) - 0.02, 0, 0.07, mat)
        z += h
        k += 1


def mansard(B, z, h, back, mat, us=(), trim=None, w=None, d=None, roof='roof:#5b5a57', sides='F', kind='curve', size=(1.15, 1.7)):
    """A steep slate roof from z, set back `back` metres at its top on these sides, with dormers along the front."""
    w, d = w or B.w, d or B.d
    x0, x1, y0, y1 = -w / 2, w / 2, -d / 2, d / 2
    X0, X1 = x0 + (back if 'L' in sides else 0), x1 - (back if 'R' in sides else 0)
    Y0, Y1, t = y0 + (back if 'F' in sides else 0), y1 - (back if 'B' in sides else 0), z + h
    lo = ((x0, y0), (x1, y0), (x1, y1), (x0, y1))
    hi = ((X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1))
    for k in range(4):
        m = (k + 1) % 4
        B.poly([lo[k] + (z,), lo[m] + (z,), hi[m] + (t,), hi[k] + (t,)], mat, lo=True)
    B.poly([p + (t,) for p in hi], roof, lo=True)
    trim, (dw, dh) = trim or B.trim, size
    for u in us:
        v = z + 0.35
        B.sbox('F', d / 2, u - dw / 2 - 0.18, u + dw / 2 + 0.18, v - 0.1, v + dh + 0.2, -back * 0.95, -0.12, trim, lo=True)
        B.quad('F', d / 2, u - dw / 2, u + dw / 2, v, v + dh, -0.1, 'glass')
        B.sbox('F', d / 2, u - 0.03, u + 0.03, v, v + dh, -0.12, -0.05, B.frame)
        B.sbox('F', d / 2, u - dw / 2, u + dw / 2, v + dh * 0.5 - 0.03, v + dh * 0.5 + 0.03, -0.12, -0.05, B.frame)
        hood(B, 'F', d / 2 - 0.12, u, v + dh + 0.08, dw, kind, trim)
    for u0 in (x0, x1 - 0.25):
        B.box(u0, u0 + 0.25, y0, y0 + back * 1.1, z, t + 0.3, B.wall, lo=True, own=True)


def bay_front(B, s, b, u, w, z0, z1, out, mat, floors, trim=None, sides=3, win_h=2.0, frame=None):
    """A bow or a canted bay, floors: the heights of its sills. sides: 3 canted, more for a bow."""
    trim = trim or B.trim
    if sides == 3:
        P = [(-w / 2, 0), (-w * 0.27, out), (w * 0.27, out), (w / 2, 0)]
    else:
        P = [(-w / 2 * math.cos(math.pi * k / sides), out * math.sin(math.pi * k / sides) ** 0.8) for k in range(sides + 1)]
    for (a, p), (c, q) in zip(P, P[1:]):
        def quad(k0, k1, v0, v1, o, m, lo=False):
            B.poly([at(s, u + a + (c - a) * k, v, p + (q - p) * k + o, b) for k, v in ((k0, v0), (k1, v0), (k1, v1), (k0, v1))], m, lo=lo)
        quad(0, 1, z0, z1, 0, mat, lo=True)
        for v in floors:
            quad(0.12, 0.88, v - 0.16, v + win_h + 0.22, 0.03, trim)
            quad(0.2, 0.8, v, v + win_h, 0.05, frame or B.frame)
            quad(0.27, 0.73, v + 0.09, v + win_h - 0.09, 0.07, 'glass')
            quad(0.2, 0.8, v + win_h * 0.5 - 0.04, v + win_h * 0.5 + 0.04, 0.09, frame or B.frame)
        for z, h, o in [(z0 - 0.05, 0.35, 0.12), (z1 - 0.3, 0.35, 0.2)] + [(v - 0.6, 0.22, 0.1) for v in floors[1:]]:
            quad(0, 1, z, z + h, o, trim)
    for z, up in ((z1, True), (z0, False)):
        q = [at(s, u + a, z, p, b) for a, p in P]
        B.poly(q if up else q[::-1], trim, lo=True)


def marquee(B, u, w, z, h, out, words, mat, ink='plain:#2a1a14', face='plain:#f4ecd8', small=''):
    """A theatre's marquee, its name on the front."""
    b = B.d / 2
    B.sbox('F', b, u - w / 2, u + w / 2, z, z + h, 0, out, mat, lo=True, under=True, skip='T')
    B.poly([at('F', u - w / 2, z + h, out, b), at('F', u + w / 2, z + h, out, b), at('F', u + w / 2, z + h, 0, b), at('F', u - w / 2, z + h, 0, b)], mat, lo=True, own=True)
    B.sbox('F', b, u - w / 2 + 0.2, u + w / 2 - 0.2, z + 0.22, z + h - 0.22, out, out + 0.05, face)
    for k in range(int(w / 0.4)):
        x = u - w / 2 + 0.2 + k * 0.4
        for v in (z + 0.11, z + h - 0.11):
            B.sbox('F', b, x - 0.06, x + 0.06, v - 0.06, v + 0.06, out, out + 0.08, 'plain:#ffe9a8')
    B.text('F', b, u, z + h * (0.62 if small else 0.5), h * (0.4 if small else 0.55), words, ink, out + 0.07, w * 0.86)
    if small:
        B.text('F', b, u, z + h * 0.27, h * 0.2, small, ink, out + 0.07, w * 0.8)


def blade(B, u, z0, z1, words, mat, ink='plain:#fbf2dc', out=1.3, gap=0.25):
    """A sign that stands out from the front, read down it from both sides (the building's sides must differ: same_sides=False)."""
    b, t, y = B.d / 2, 0.14, B.d / 2 + gap + out / 2
    B.sbox('F', b, u - t, u + t, z0, z1, gap, gap + out, mat, lo=True, under=True)
    size = min((z1 - z0) / (len(words) * 1.12), out * 0.86)
    for v in (z0 + 0.4, z1 - 0.4):
        B.sbox('F', b, u - 0.05, u + 0.05, v - 0.05, v + 0.05, 0, gap, 'metal:#2a2c2e')
    B.text('R', u + t, -y, (z0 + z1) / 2, size, words, ink, 0.03, out * 0.7, vertical=True)
    B.text('L', -(u - t), y, (z0 + z1) / 2, size, words, ink, 0.03, out * 0.7, vertical=True)


def coolers(B, s, b, wins, every=4, start=1):
    """Air conditioners in some of the windows."""
    for i, w in enumerate(wins):
        if i % every == start and w['u1'] - w['u0'] > 0.8:
            m = (w['u0'] + w['u1']) / 2
            B.sbox(s, b, m - 0.33, m + 0.33, w['v0'], w['v0'] + 0.42, -0.1, 0.3, 'metal:#c9ccca')
            for k in range(4):
                B.sbox(s, b, m - 0.29, m + 0.29, w['v0'] + 0.07 + k * 0.09, w['v0'] + 0.1 + k * 0.09, 0.3, 0.32, 'metal:#6e7375')
    return wins


def plain_sides(B, H, floors, wall, sill=None, n=4, w=0.95, h=1.7, back=None, sides='RL', b=None):
    """The sides and the back: common brick and a few windows at these heights (floors)."""
    f, r = B.d / 2, B.w / 2
    for s in sides:
        B.facade(s, r, -f, f, 0, H, wall, [x for v in floors for x in row(spread(-f, f, n), v, w, h, sill=sill)] if n else [])
    if back is not None:
        us = spread(-r, r, back)
        B.facade('B', f, -r, r, 0, H, wall, coolers(B, 'B', f, [x for v in floors for x in row(us, v, w, h, sill=sill)], 5, 2) + [door(us[0] + (us[1] - us[0]) / 2 if back > 1 else r * 0.6, light=False)])
