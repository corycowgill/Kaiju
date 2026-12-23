"""A Blender material's nodes, written as sums (build.py, repaint.py)."""


def lin(h):
    if not isinstance(h, str):
        return tuple(h) + (1.0,)
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


class N:
    """A material's nodes, written as sums."""

    def __init__(self, m):
        m.use_nodes = True
        self.t = m.node_tree
        self.t.nodes.clear()

    def new(self, kind, **k):
        n = self.t.nodes.new(kind)
        for a, v in k.items():
            setattr(n, a, v)
        return n

    def put(self, sock, v):
        if hasattr(v, 'links'):
            self.t.links.new(v, sock)
        elif v is not None:
            sock.default_value = v

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    def step(self, v, a, b, lo=0.0, hi=1.0):
        n = self.new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for s, x in zip(n.inputs[:5], (v, a, b, lo, hi)):
            self.put(s, x)
        return n.outputs[0]

    def mix(self, f, a, b, how='MIX'):
        n = self.new('ShaderNodeMix', data_type='RGBA', blend_type=how, clamp_factor=True)
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, scale, detail=3.0, distort=0.0, at=None, seed=0.0, rough=0.55):
        n = self.new('ShaderNodeTexNoise', noise_dimensions='4D')
        self.put(n.inputs['Vector'], at if at is not None else self.pos)
        self.put(n.inputs['W'], seed)
        self.put(n.inputs['Scale'], scale)
        self.put(n.inputs['Detail'], detail)
        self.put(n.inputs['Roughness'], rough)
        self.put(n.inputs['Distortion'], distort)
        return n.outputs[0]

    def scaled(self, x, y, z):
        n = self.new('ShaderNodeVectorMath', operation='MULTIPLY')
        self.put(n.inputs[0], self.pos)
        n.inputs[1].default_value = (x, y, z)
        return n.outputs[0]
