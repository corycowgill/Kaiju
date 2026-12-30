"""The great rooms' part of the picture the rooms are drawn with (assets/interiors/rooms.webp, from row 2720 down, and two strips the
museums' rows had room for): stretches of tall wall, painted ceilings, the National Gallery's pictures, plants, glass, trains, stalls.
Where each is: greatSprites in src/greatExhibits.js. Run after build_museum_rooms.py (which paints the rows above):

  node tools/rooms_table.mjs > rooms.json
  python tools/build_great_rooms.py rooms.json <the picture as it was> assets/interiors/rooms.webp

The paintings and photographs (tools/data/museums; sources there in SOURCES.md) are in the public domain or CC0; all else is drawn here."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageOps
T = json.load(open(sys.argv[1])); OUT = sys.argv[3]; SPR = T['sprites']; HERE = os.path.dirname(os.path.abspath(__file__)); TOP = 2720
rng = np.random.default_rng(29); pi = math.pi; cos, sin, sqrt = math.cos, math.sin, math.sqrt
im = Image.new('RGBA', (T['w'], T['h']), (0, 0, 0, 0)); im.paste(Image.open(sys.argv[2]).convert('RGBA').crop((0, 0, T['w'], TOP)), (0, 0))
pic = lambda n: Image.open(f'{HERE}/data/museums/{n}.jpg').convert('RGB')
def put(name, a):
    x, y, w, h = SPR[name]; a = a.convert('RGBA'); a = a if a.size == (w, h) else a.resize((w, h), Image.LANCZOS)
    b = np.asarray(a).copy(); e = b[..., 3] < 8
    if e.any() and not e.all(): b[e, :3] = b[~e, :3].mean(0)   # (what is cut out has the colour of the rest: no dark rim far off)
    im.paste(Image.fromarray(b), (x, y))
size = lambda n: SPR[n][2:]
noise = lambda w, h, s: np.asarray(Image.fromarray((rng.random((max(2, h // s), max(2, w // s))) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255
arr = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def crop(a, w, h, cx=.5, cy=.5, zoom=1.):
    k = min(a.width / w, a.height / h) / zoom; cw, ch = w * k, h * k; x, y = (a.width - cw) * cx, (a.height - ch) * cy; return a.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((w, h), Image.LANCZOS)
mul = lambda c, k: tuple(int(max(0, min(255, v * k))) for v in c[:3])
class Pen:
    """Drawing in the sprite's own pixels, four times as fine."""
    def __init__(s, name, bg=None): s.n = name; s.w, s.h = size(name); s.im = Image.new('RGBA', (s.w * 4, s.h * 4), (*bg, 255) if bg else (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def q(s, p): return [(x * 4, y * 4) for x, y in p]
    def set(s, a): s.im = arr(a).convert('RGBA'); s.d = ImageDraw.Draw(s.im)
    def rect(s, x0, y0, x1, y1, c, o=None, w=1):
        if x1 > x0 and y1 > y0: s.d.rectangle([x0 * 4, y0 * 4, x1 * 4 - 1, y1 * 4 - 1], fill=c and (*c[:3], 255), outline=o and (*o[:3], 255), width=int(w * 4))
    def poly(s, p, c, o=None, w=1):
        s.d.polygon(s.q(p), fill=(*c[:3], 255))
        if o: s.line(p + p[:1], o, w)
    def line(s, p, c, w=1): s.d.line(s.q(p), fill=(*c[:3], 255), width=max(1, int(w * 4)), joint='curve')
    def disc(s, x, y, r, c, ry=None, o=None, w=1): ry = ry or r; s.d.ellipse([(x - r) * 4, (y - ry) * 4, (x + r) * 4, (y + ry) * 4], fill=c and (*c[:3], 255), outline=o and (*o[:3], 255), width=int(w * 4))
    def ring(s, x, y, r, c, w=1): s.disc(x, y, r, None, None, c, w)
    def arc(s, x, y, r, a, b, c, w=1): s.d.arc([(x - r) * 4, (y - r) * 4, (x + r) * 4, (y + r) * 4], a, b, fill=(*c[:3], 255), width=max(1, int(w * 4)))
    def round(s, x0, y0, x1, y1, r, c): s.d.rounded_rectangle([x0 * 4, y0 * 4, x1 * 4, y1 * 4], r * 4, fill=(*c[:3], 255))
    def arch(s, x, y0, y1, r, c, point=0):
        """An opening from y1 (its foot) up to y0, r each way: round at the top, or pointed."""
        half = [(cos(t / 10 * pi / 2) ** (.8 if point else 1), sin(t / 10 * pi / 2)) for t in range(11)]; k = r * (point or 1)
        p = [(x - r, y1)] + [(x - r * a, y0 + k - k * b) for a, b in half] + [(x + r * a, y0 + k - k * b) for a, b in half[::-1]] + [(x + r, y1)]
        s.poly(p, c); return p
    def grain(s, k=.06, n=5): a = np.asarray(s.im, float).copy(); a[..., :3] *= (1 + (noise(s.w * 4, s.h * 4, n * 4)[..., None] - .5) * k * 2); s.set(a); return s
    def out(s): put(s.n, s.im.resize((s.w, s.h), Image.LANCZOS))
def sky(p, pts, top=(150, 190, 226), foot=(236, 240, 236)):
    """Daylight in an opening."""
    m = Image.new('L', p.im.size, 0); ImageDraw.Draw(m).polygon(p.q(pts), fill=255); W, H = p.im.size; ys = [y for _, y in pts]
    g = np.clip((np.arange(H) / 4 - min(ys)) / max(1, max(ys) - min(ys)), 0, 1)[:, None, None]; p.im.paste(arr(np.broadcast_to(np.array(top) * (1 - g) + np.array(foot) * g, (H, W, 3))), (0, 0), m); p.d = ImageDraw.Draw(p.im)
def stones(p, c, y0, y1, bh=12, bw=34, k=.82):
    for i, y in enumerate(np.arange(y0, y1, bh)):
        p.line([(0, y), (p.w, y)], mul(c, k), .5)
        for x in np.arange((i % 2) * bw / 2, p.w, bw): p.line([(x, y), (x, min(y1, y + bh))], mul(c, k), .5)
def panes(p, x, y0, y1, r, c, dx, dy, w=1.2):
    """The bars of a round-headed window, its head's middle at y0 + r."""
    for u in np.arange(-r, r + .1, dx): p.line([(x + u, y0 + r - sqrt(max(0, r * r - u * u))), (x + u, y1)], c, w)
    for y in np.arange(y1 - dy, y0, -dy): R = r if y > y0 + r else sqrt(max(0, r * r - (y0 + r - y) ** 2)); p.line([(x - R, y), (x + R, y)], c, w)

# ==== tall walls, a bay of each: 176 x 256
ST = (206, 196, 176); p = Pen('byArch', ST); w, h = p.w, p.h; stones(p, ST, 0, h)
for x in (0, w - 16):
    p.rect(x, 14, x + 16, h - 14, mul(ST, 1.08)); p.rect(x - 2, 10, x + 18, 22, mul(ST, 1.14)); p.rect(x - 2, h - 16, x + 18, h, mul(ST, .92))
    for k in (3, 8, 13): p.line([(x + k, 22), (x + k, h - 22)], mul(ST, .86), .8)
p.rect(0, 0, w, 10, mul(ST, 1.12)); p.rect(0, 10, w, 12, mul(ST, .7)); p.arch(w / 2, 24, 176, 56, mul(ST, 1.16)); sky(p, p.arch(w / 2, 30, 176, 50, (90, 96, 96))); panes(p, w / 2, 30, 176, 50, (96, 100, 98), 10, 12)
p.rect(24, 176, w - 24, 184, mul(ST, 1.14)); p.rect(24, 184, w - 24, 186, mul(ST, .66)); p.arch(w / 2, 196, h - 6, 22, (92, 76, 58)); p.rect(w / 2 - 12, 212, w / 2 + 12, h - 6, (232, 206, 150)); p.line([(w / 2, 212), (w / 2, h - 6)], (92, 76, 58), 1.6); p.rect(0, h - 6, w, h, mul(ST, .62)); p.grain().out()
WD = (112, 68, 40); p = Pen('byRead', (222, 208, 178)); w, h = p.w, p.h
p.arch(w / 2, 12, 122, 50, (236, 222, 190)); sky(p, p.arch(w / 2, 17, 122, 45, (110, 96, 76))); panes(p, w / 2, 17, 122, 45, (112, 98, 78), 9, 12)
for x in (0, w - 14):
    p.rect(x, 0, x + 14, 126, (232, 218, 188))
    for k in (4, 10): p.line([(x + k, 6), (x + k, 122)], (190, 172, 138), .8)
p.rect(0, 122, w, h, WD); p.rect(0, 122, w, 128, mul(WD, 1.5))
BK = [(126, 34, 30), (38, 62, 98), (46, 84, 56), (150, 112, 52), (84, 46, 34), (182, 160, 120), (60, 42, 72), (30, 52, 60), (166, 72, 38), (104, 92, 70)]
def shelves(p, x0, x1, y0, y1, rows):
    s = (y1 - y0) / rows
    for r in range(rows):
        t = y0 + r * s; f = t + s - 1.6; p.rect(x0, t, x1, f, (40, 24, 16)); x = x0 + 1
        while x < x1 - 2: b = min(x + rng.uniform(1.6, 3.6), x1 - 1); g = s * rng.uniform(.62, .84); p.rect(x, f - g, b, f, mul(BK[rng.integers(len(BK))], rng.uniform(.8, 1.25))); p.line([(x + .5, f - g * .7), (b - .4, f - g * .7)], (214, 180, 96), .5); x = b + .1
for a, b in ((132, 182), (194, 248)):
    for k in range(4): x = k * w / 4; shelves(p, x + 5, x + w / 4 - 5, a, b, 4); p.rect(x - 4, a - 4, x + 4, b + 2, mul(WD, 1.3)); p.line([(x, a), (x, b)], mul(WD, .7), .8)
p.rect(0, 183, w, 193, mul(WD, 1.2)); p.rect(0, 168, w, 170, (206, 170, 92))
for x in range(0, w, 5): p.line([(x, 170), (x, 184)], (196, 160, 84), .8)
p.rect(0, 249, w, h, mul(WD, .7)); p.grain(.05).out()
def glass(p, x, y0, y1, r, seed):
    """A lancet of stained glass: medallions on a ground of blue."""
    g = np.random.default_rng(seed); p.arch(x, y0, y1, r, (34, 30, 34), 1.6); C = [(196, 36, 40), (36, 70, 176), (232, 180, 54), (44, 132, 84), (120, 50, 140), (226, 226, 210), (70, 130, 206), (214, 104, 40)]; top = lambda u: y0 + r * 1.6 * (1 - sqrt(max(0, 1 - (abs(u) / r) ** 1.6)))
    for i, y in enumerate(np.arange(y0, y1, 5.2)):
        for j, u in enumerate(np.arange(-r + 1.2, r - 1.2, 4.1)):
            if y < top(u) + 1 or y < top(u + 3.4) + 1 or y > y1 - 6: continue
            a = abs(u + 1.7) / r; m = i % 9; c = C[(i // 9 * 3 + (2 if m in (3, 4, 5) and a < .34 else 0)) % 8] if 2 <= m <= 6 and a < .62 else C[1 if (i + j) % 3 else 6]
            p.poly([(x + u + .3, y + .3), (x + u + 3.8, y + (.3 if (i + j) % 2 else 1.4)), (x + u + 3.8, y + 4.9), (x + u + .3, y + (4.9 if j % 2 else 4))], mul(c, g.uniform(.8, 1.35)))
    p.line([(x, y0 + 4), (x, y1)], (30, 28, 32), 1.4)
    for y in np.arange(y0 + r * 1.8, y1, 24): p.line([(x - r, y), (x + r, y)], (30, 28, 32), 1)
G = (178, 172, 162); p = Pen('byGlass', G); w, h = p.w, p.h; stones(p, G, 0, h, 9, 26, .9); p.arch(w / 2, 2, 158, 62, mul(G, 1.12), 1.5); p.arch(w / 2, 8, 156, 56, mul(G, .72), 1.5)
glass(p, w / 2 - 28, 34, 154, 24, 60); glass(p, w / 2 + 28, 34, 154, 24, 116); p.disc(w / 2, 34, 15, (34, 30, 34))
for k in range(6): p.disc(w / 2 + cos(k * 1.047) * 8, 34 + sin(k * 1.047) * 8, 4.4, ((206, 40, 44), (50, 92, 200))[k % 2])
p.disc(w / 2, 34, 4, (240, 196, 70)); p.rect(0, 158, w, 164, mul(G, 1.12)); p.rect(0, 164, w, 166, mul(G, .6))
for k in range(5): x = (k + .5) * w / 5; p.arch(x, 176, h - 10, 13, mul(G, .74), 1.5); p.line([(x - 15, 184), (x - 15, h - 10)], mul(G, 1.16), 2.4)
p.rect(0, h - 10, w, h, mul(G, .7)); p.grain(.07).out()
# (a theatre's side wall: boxes in tiers between gilt pilasters)
CR, GO = (226, 214, 190), (206, 162, 78); p = Pen('byBox', CR); w, h = p.w, p.h; p.rect(0, 0, w, 14, GO); p.rect(0, 14, w, 17, mul(GO, .6))
for t in range(3):
    y = 26 + t * 74; p.arch(w / 2, y - 4, y + 48, 58, GO, .8); p.arch(w / 2, y, y + 48, 53, (96, 22, 26), .8); p.arch(w / 2, y + 9, y + 48, 38, (54, 12, 18), .8)
    for s in (-1, 1): p.poly([(w / 2 + s * 53, y + 48), (w / 2 + s * 53, y + 26), (w / 2 + s * 34, y + 9), (w / 2 + s * 40, y + 28), (w / 2 + s * 45, y + 48)], (166, 32, 36))
    p.disc(w / 2, y + 18, 5, (255, 226, 150)); p.rect(16, y + 46, w - 16, y + 64, mul(CR, 1.08)); p.rect(16, y + 46, w - 16, y + 49, GO); p.rect(16, y + 61, w - 16, y + 64, GO)
    for k in range(5):
        x = 32 + k * 28; p.disc(x, y + 55, 5, GO); p.disc(x, y + 55, 3, mul(GO, 1.25))
        if k < 4: p.arc(x + 14, y + 50, 9, 20, 160, GO, 1.2)
for x in (0, w - 14):
    p.rect(x, 17, x + 14, h - 10, mul(CR, 1.08)); p.rect(x - 2, 17, x + 16, 27, GO); p.rect(x, h - 24, x + 14, h - 10, mul(GO, .9))
    for k in (4, 7, 10): p.line([(x + k, 28), (x + k, h - 26)], mul(CR, .82), .8)
p.rect(0, h - 10, w, h, (84, 42, 30)); p.grain(.04).out()
MB = (212, 200, 180); p = Pen('byCol', MB); w, h = p.w, p.h; p.rect(42, 46, w - 42, 134, mul(MB, .9)); p.rect(46, 50, w - 46, 130, mul(MB, 1.05)); p.disc(w / 2, 90, 27, mul(MB, .84)); p.disc(w / 2, 90, 23, mul(MB, 1.1)); p.disc(w / 2, 90, 9, mul(MB, .86))
p.rect(56, 162, w - 56, h - 14, mul(MB, 1.12)); p.rect(62, 168, w - 62, h - 14, (120, 82, 52)); p.poly([(50, 162), (w / 2, 146), (w - 50, 162)], mul(MB, 1.14), mul(MB, .8)); p.line([(w / 2, 168), (w / 2, h - 14)], (74, 48, 30), 1.4)
for k in (0, 1):
    for j in (0, 1): p.rect(w / 2 - 22 + k * 24, 174 + j * 34, w / 2 - 2 + k * 24, 202 + j * 34, (146, 104, 68))
p.rect(0, 0, w, 34, mul(MB, 1.08)); p.rect(0, 12, w, 14, mul(MB, .72)); p.rect(0, 32, w, 35, mul(MB, .62))
for x in range(2, w, 10): p.rect(x, 5, x + 5, 12, mul(MB, .82))
for x in (0, w - 28):
    for k in range(28): p.line([(x + k + .5, 48), (x + k + .5, h - 16)], mul(MB, 1.16 - .42 * abs(k / 28 * 2 - .7) ** 1.5 - (.12 if k % 5 == 0 else 0)), 1.2)
    p.rect(x - 3, 35, x + 31, 48, mul(MB, 1.12)); p.disc(x + 3, 42, 5, mul(MB, .88)); p.disc(x + 25, 42, 5, mul(MB, .88)); p.rect(x - 3, h - 18, x + 31, h, mul(MB, .9))
p.rect(28, h - 14, w - 28, h, mul(MB, .66)); p.grain(.05, 9).out()
p = Pen('byWood', (178, 122, 72)); w, h = p.w, p.h
for x in range(0, w, 11): c = mul((180, 124, 74), rng.uniform(.82, 1.12)); p.rect(x, 0, x + 10, h, c); p.line([(x + 10.4, 0), (x + 10.4, h)], (84, 52, 30), .9); p.line([(x + .5, 0), (x + .5, h)], mul(c, 1.2), .5)
for y in (0, 62, 128, 196): p.rect(0, y, w, y + 3, (96, 60, 34)); p.rect(0, y + 3, w, y + 4, (220, 170, 110))
for y in (30, 96, 162):
    for x in (30, 88, 146): p.disc(x, y, 3.4, (255, 232, 180))
p.rect(0, h - 8, w, h, (70, 46, 30)); p.grain(.1, 3).out()
p = Pen('byStl', (0, 0, 0)); w, h = p.w, p.h; sky(p, [(0, 0), (w, 0), (w, h), (0, h)], (132, 176, 220), (222, 232, 234))
for k in range(16):
    x, y = rng.uniform(0, w), rng.uniform(20, 150)
    for e in (-2, -1, 0, 1, 2): p.disc(x + e * 7, y + abs(e) * 1.5, 7 - abs(e), (232, 240, 246), 3.4)
x = 0
while x < w: b = rng.uniform(8, 22); p.rect(x, h - rng.uniform(26, 74), x + b, h, mul((146, 160, 174), rng.uniform(.9, 1.1))); x += b
for x in np.arange(0, w + 1, w / 6): p.rect(x - 1.6, 0, x + 1.6, h, (226, 230, 232)); p.line([(x + 1.8, 0), (x + 1.8, h)], (120, 130, 138), .8)
for y in range(0, h, 32): p.rect(0, y, w, y + 2.6, (214, 220, 224)); p.line([(0, y + 3), (w, y + 3)], (120, 130, 138), .7)
p.rect(0, h - 7, w, h, (120, 126, 130)); p.out()
D = (178, 160, 138); p = Pen('byDeco', D); w, h = p.w, p.h
for y in range(0, h, 43):
    for x in range(0, w, 44): p.rect(x, y, x + 44, y + 43, mul(D, rng.uniform(.9, 1.1)), mul(D, .74), .6)
a = np.asarray(p.im, float).copy(); a[np.abs(noise(w * 4, h * 4, 70) - .5) < .012, :3] *= .74; p.set(a)
for k, c in ((26, (196, 200, 204)), (20, (92, 84, 78)), (15, (214, 170, 86))): p.rect(w / 2 - k, 24 + (26 - k) * 2, w / 2 + k, h, c)
for y in range(48, h - 60, 16): p.poly([(w / 2 - 12, y + 14), (w / 2, y), (w / 2 + 12, y + 14), (w / 2 + 12, y + 18), (w / 2, y + 4), (w / 2 - 12, y + 18)], (108, 74, 40))
p.rect(w / 2 - 15, h - 62, w / 2 + 15, h, (120, 84, 46))
for e in (-10, -5, 0, 5, 10): p.line([(w / 2 + e, h - 58), (w / 2 + e, h - 2)], (226, 184, 98), 1)
for x in (w / 2 - 62, w / 2 + 62):
    p.rect(x - 7, 70, x + 7, 122, (150, 154, 158)); p.rect(x - 4, 74, x + 4, 118, (255, 234, 178))
    for y in (82, 95, 108): p.rect(x - 9, y, x + 9, y + 2, (190, 194, 198))
p.rect(0, 0, w, 10, (196, 200, 204)); p.rect(0, 10, w, 15, (72, 62, 56)); p.rect(0, h - 12, w, h, (52, 44, 40))
for x in range(0, w, 11): p.poly([(x, 24), (x + 5.5, 15), (x + 11, 24)], (214, 170, 86))
p.grain(.04).out()
BR = (152, 84, 62); p = Pen('byBrick', BR); w, h = p.w, p.h
for i, y in enumerate(range(0, h, 4)):
    for x in np.arange(-(i % 2) * 5, w, 10): p.rect(x, y, x + 9.4, y + 3.4, mul(BR, rng.uniform(.78, 1.16)))
p.arch(w / 2, 34, 168, 44, (214, 200, 176)); sky(p, p.arch(w / 2, 40, 164, 38, (54, 66, 60))); panes(p, w / 2, 40, 164, 38, (54, 66, 60), 9.5, 13, 1.5)
for x in (0, w - 14):
    p.rect(x, 0, x + 14, h, mul(BR, .86))
    for y in range(0, h, 4): p.line([(x, y), (x + 14, y)], mul(BR, .66), .5)
p.rect(0, 0, w, 12, (88, 98, 90)); p.rect(0, h - 40, w, h - 37, (206, 190, 164)); p.rect(0, h - 7, w, h, (78, 70, 64)); p.grain(.05).out()
PL = (222, 218, 206); p = Pen('byPlst', PL); w, h = p.w, p.h; p.rect(0, 0, w, 22, mul(PL, 1.08)); p.rect(0, 28, w, 30, mul(PL, .76))
for x in range(0, w, 9): p.rect(x, 22, x + 5, 27, mul(PL, .84))
for x in range(11, w, 22): p.disc(x, 11, 5, mul(PL, .88)); p.disc(x, 11, 2.6, mul(PL, 1.12))
p.rect(44, 64, 132, 200, mul(PL, 1.1)); p.poly([(38, 66), (88, 44), (138, 66)], mul(PL, 1.12), mul(PL, .8)); sky(p, [(50, 74), (126, 74), (126, 194), (50, 194)])
for x in (69, 88, 107): p.line([(x, 74), (x, 194)], (236, 234, 226), 2)
for y in (104, 134, 164): p.line([(50, y), (126, y)], (236, 234, 226), 1.6)
p.rect(40, 194, 136, 201, mul(PL, 1.1)); p.rect(40, 201, 136, 203, mul(PL, .7))
for x in (4, w - 32):
    p.rect(x, 40, x + 28, h - 24, None, mul(PL, .82), 1.4); p.rect(x + 4, 46, x + 24, h - 30, mul(PL, 1.04)); p.disc(x + 14, 62, 7, mul(PL, .88)); p.disc(x + 14, 62, 4, mul(PL, 1.12))
    for y in range(76, 200, 14): p.arc(x + 14, y, 6, 0, 180, mul(PL, .84), 1)
p.rect(0, h - 24, w, h - 21, mul(PL, .8)); p.rect(0, h - 10, w, h, (120, 104, 84)); p.grain(.03).out()
def leaf(p, x, y, t, R, c, vein=1.3):
    e = (cos(t), sin(t)); Q = lambda u, k: (x + e[0] * u * R - e[1] * k * R, y + e[1] * u * R + e[0] * k * R); p.poly([Q(-1, 0), Q(-.3, .42), Q(.4, .3), Q(1, 0), Q(.4, -.3), Q(-.3, -.42)], c); p.line([Q(-1, 0), Q(.9, 0)], mul(c, vein), .4)
def leaves(p, n, C, r0, r1, box=None):
    x0, y0, x1, y1 = box or (0, 0, p.w, p.h)
    for _ in range(n): leaf(p, rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(0, 2 * pi), rng.uniform(r0, r1), mul(C[rng.integers(len(C))], rng.uniform(.7, 1.3)))
GR = [(52, 110, 48), (84, 146, 58), (34, 82, 44), (120, 168, 70), (60, 128, 84), (150, 176, 96)]
p = Pen('byGreen', (22, 44, 26)); leaves(p, 900, GR, 4, 11)
for x, y, c in ((10, 30, (170, 60, 90)), (110, 70, (200, 190, 120)), (30, 150, (150, 60, 130)), (120, 190, (196, 90, 60)), (70, 100, (190, 210, 150))): leaves(p, 46, [c], 3, 7, (x, y, x + 50, y + 34))
p.out()
w, h = size('fluted'); a = np.ones((h, w, 3)) * 224; a *= (1 - .3 * (np.abs(np.sin(np.arange(w) / w * pi * 4)) < .32))[None, :, None]; a[:10] *= .9; a[-10:] *= .86; put('fluted', arr(a * (1 + (noise(w, h, 8)[..., None] - .5) * .05)))
w, h = size('trunk'); a = np.ones((h, w, 3)) * (142, 116, 84); y = np.arange(h); a *= (1 - .34 * ((y % 9) < 2) - .12 * ((y % 9) > 6))[:, None, None]; a *= (.72 + .28 * np.sin(np.arange(w) / w * pi))[None, :, None]; put('trunk', arr(a * (1 + (noise(w, h, 3)[..., None] - .5) * .3)))

# ==== ceilings, great pictures: 256 high
p = Pen('clStars', (44, 116, 112)); w, h = p.w, p.h; a = np.asarray(p.im, float).copy(); a[..., :3] *= (.86 + noise(w * 4, h * 4, 240)[..., None] * .28); p.set(a); GL = (222, 190, 104); g = np.random.default_rng(5)
for y in (52, 204): p.line([(x, y + 16 * sin(x / 512 * 2 * pi + (y > 100))) for x in range(0, 513, 8)], (150, 160, 110), .7)
p.line([(x, 128 + 40 * sin(x / 512 * 2 * pi)) for x in range(0, 513, 8)], GL, 1)
for k in range(11):   # (figures of stars, of no real sky)
    cx, cy = 30 + k * 45, 60 + (k * 83) % 140; P = [(cx + 22 * cos(t * 1.1) * g.uniform(.4, 1.1), cy + 24 * sin(t * 1.1) * g.uniform(.4, 1.1)) for t in range(6)]; p.line(P, GL, .8); p.line([P[1], P[4]], GL, .6)
    for x, y in P: p.disc(x, y, 1.7, (255, 240, 190))
for _ in range(420): p.disc(g.uniform(0, w), g.uniform(0, h), g.uniform(.3, 1), (250, 236, 186))
p.rect(0, 0, w, 7, (206, 176, 110)); p.rect(0, h - 7, w, h, (206, 176, 110))
for x in range(2, w, 8): p.rect(x, 2, x + 4, 5, (120, 92, 48)); p.rect(x, h - 5, x + 4, h - 2, (120, 92, 48))
p.out()
def cloudy(w, h, top=(96, 140, 190), warm=(244, 206, 170)):
    n = noise(w, h, max(2, w // 13)) * .6 + noise(w, h, max(2, w // 30)) * .3 + noise(w, h, max(2, w // 80)) * .14; t = np.clip((n - .42) * 3.2, 0, 1)[..., None]; s = np.clip(noise(w, h, max(2, w // 9)) * 1.3 - .3, 0, 1)[..., None]; return np.array(top) * (1 - t) + (np.array((246, 240, 228)) * (1 - s) + np.array(warm) * s) * t
p = Pen('clCloud', (150, 104, 48)); w, h = p.w, p.h; p.im.paste(arr(cloudy(800, 800)), (112, 112)); p.d = ImageDraw.Draw(p.im)
for k, c in ((2, (226, 184, 98)), (8, (104, 66, 34)), (18, (226, 184, 98)), (25, (240, 206, 128))): p.rect(k, k, w - k, h - k, None, c, 1.8)
for x in range(14, w, 19):
    for a, b in ((x, 13.5), (x, h - 13.5), (13.5, x), (h - 13.5, x)): p.disc(a, b, 4, (236, 196, 110))
p.out()
p = Pen('clDeco', (150, 88, 52)); w, h = p.w, p.h; R = lambda x, y, r, t: (x + r * cos(t), y + r * sin(t))
for k in range(28): p.poly([(128, 128), R(128, 128, 200, k / 28 * 2 * pi), R(128, 128, 200, (k + .5) / 28 * 2 * pi)], ((206, 158, 78), (184, 120, 60))[k % 2])
for r, c in ((112, (92, 48, 34)), (106, (226, 188, 104)), (74, (92, 48, 34)), (68, (236, 204, 130)), (34, (92, 48, 34)), (28, (250, 224, 150))): p.ring(128, 128, r, c, 3)
for k in range(12): x, y = R(128, 128, 88, k / 12 * 2 * pi); p.poly([(x - 6, y), (x, y - 11), (x + 6, y), (x, y + 11)], (92, 48, 34))
p.rect(0, 0, w, h, None, (92, 48, 34), 6); p.rect(8, 8, w - 8, h - 8, None, (226, 188, 104), 2); p.grain(.06).out()
w, h = size('jungle'); put('jungle', ImageEnhance.Color(ImageEnhance.Brightness(crop(pic('jungle'), w, h, .4, .5)).enhance(1.35)).enhance(1.15))
w, h = size('folds'); x = np.arange(w) / w; a = np.ones((h, w, 3)) * 235 * (.72 + .28 * np.sin(x * 2 * pi * 9 + .6 * np.sin(x * 2 * pi * 3)))[None, :, None]; a *= (1 - .18 * np.linspace(0, 1, h) ** 3)[:, None, None]; a[-12:-7] *= 1.2; a[-7::2] *= .8; put('folds', arr(a))
p = Pen('organ', (118, 74, 42)); w, h = p.w, p.h
for x0, n, top in ((6, 9, 40), (58, 13, 14), (118, 3, 60), (138, 13, 14), (202, 9, 40)):
    b = 4.4 if n > 3 else 5; x1 = x0 + n * b
    for k in range(n):
        t = top + abs(k - (n - 1) / 2) * 5; X = x0 + k * b
        for e in np.arange(0, b - .4, .5): p.line([(X + e, t), (X + e, 214)], mul((206, 210, 206), .62 + .5 * sin((e + .4) / b * pi)), .6)
        p.poly([(X + .8, 196), (X + b / 2, 186), (X + b - 1.2, 196), (X + b / 2, 200)], (60, 50, 44))
    p.rect(x0 - 3, 212, x1 + 3, 220, (176, 126, 70)); p.line([(x0 - 2, 220), (x0 - 2, top - 4)], (176, 126, 70), 2.4); p.line([(x1 + 1, 220), (x1 + 1, top - 4)], (176, 126, 70), 2.4)
p.rect(0, 220, w, h, (106, 64, 36)); p.rect(0, 0, w, 7, (196, 150, 82))
for x in range(6, w, 32): p.rect(x, 226, x + 26, 250, (140, 90, 52))
p.grain(.04).out()
p = Pen('decoSun', (112, 66, 44)); w, h = p.w, p.h
for k in range(25): p.poly([(80, 176), R(80, 176, 260, pi + k / 25 * pi), R(80, 176, 260, pi + (k + .6) / 25 * pi)], ((226, 178, 84), (198, 204, 208), (244, 208, 120))[k % 3])
for k, c in ((40, (92, 50, 36)), (32, (244, 208, 120)), (22, (170, 110, 54)), (12, (252, 232, 170))): p.disc(80, 176, k, c)
p.rect(0, 176, w, h, (112, 66, 44))
for k, c in enumerate(((198, 204, 208), (92, 50, 36), (226, 178, 84), (92, 50, 36), (244, 208, 120))): p.rect(20 + k * 12, 176, 140 - k * 12, 186 + k * 14, c)
p.rect(0, 0, w, h, None, (212, 216, 218), 4); p.rect(7, 7, w - 7, h - 7, None, (92, 50, 36), 2); p.out()
a = pic('princess'); put('princess', a.crop((int(a.width * .02), int(a.height * .01), int(a.width * .98), int(a.height * .99))))

# ==== ceilings and floors, 128 square
def coffer(name, base, rose, deep):
    p = Pen(name, base)
    for x in (0, 64):
        for y in (0, 64):
            for k, m in ((5, .72), (9, 1.12), (13, .62), (16, .9)): p.rect(x + k, y + k, x + 64 - k, y + 64 - k, mul(base, m))
            p.rect(x + 19, y + 19, x + 45, y + 45, deep)
            for t in range(8): p.disc(*R(x + 32, y + 32, 7, t * pi / 4), 4, rose)
            p.disc(x + 32, y + 32, 4, mul(rose, 1.25))
    p.grain(.05).out()
coffer('clGold', (190, 140, 66), (246, 212, 128), (90, 48, 34)); coffer('clCoffer', (214, 206, 188), (238, 230, 210), (170, 160, 142))
p = Pen('clGlass', (0, 0, 0)); sky(p, [(0, 0), (128, 0), (128, 128), (0, 128)], (176, 206, 232), (226, 236, 240))
for k in range(0, 129, 16): p.line([(k, 0), (k, 128)], (112, 124, 130), 1.4); p.line([(0, k), (128, k)], (112, 124, 130), 2.6 if k % 64 == 0 else 1)
p.rect(0, 0, 5, 128, (92, 102, 108)); p.out()
# (a bay of a ribbed vault, half of it across: springing at the foot of the picture, crown at its top)
RB = (222, 214, 200); p = Pen('clVault', (188, 180, 166)); stones(p, (188, 180, 166), 0, 128, 8, 22, .9)
for c, b in ((mul(RB, .6), 7), (RB, 4.6)): p.line([(0, 128), (128, 0)], c, b); p.line([(128, 128), (0, 0)], c, b)
p.rect(0, 0, 5, 128, RB); p.rect(123, 0, 128, 128, RB); p.rect(0, 0, 128, 4, RB); p.disc(64, 64, 6, (214, 176, 96)); p.grain(.05).out()
p = Pen('clAmber', (244, 206, 132))
for x in range(0, 128, 32):
    for y in range(0, 128, 32): p.rect(x, y, x + 32, y + 32, mul((246, 214, 146), rng.uniform(.9, 1.08))); p.disc(x + 16, y + 16, 9, (222, 160, 80), None, (150, 96, 44), 1)
for k in range(0, 129, 32): p.line([(k, 0), (k, 128)], (128, 90, 50), 1.6); p.line([(0, k), (128, k)], (128, 90, 50), 1.6)
p.rect(0, 0, 128, 128, None, (120, 84, 46), 3); p.out()
p = Pen('clRig', (56, 60, 66))
for x in (0, 64):
    p.rect(x, 0, x + 7, 128, (128, 134, 140)); p.rect(0, x, 128, x + 5, (112, 118, 124))
    for y in (0, 64): p.line([(x, y), (x + 64, y + 64)], (92, 98, 104), 2); p.line([(x + 64, y), (x, y + 64)], (92, 98, 104), 2)
p.rect(28, 0, 40, 128, (150, 154, 158)); p.line([(31, 0), (31, 128)], (190, 194, 198), 1.4); p.grain(.06).out()
def star(p, x, y, r, c, d, n=8, k=.3):
    for i in range(n):
        a = i / n * 2 * pi; tip = R(x, y, r if i % 2 == 0 or n != 8 else r * .62, a - pi / 2)
        for s, e in ((1, c), (-1, d)): p.poly([(x, y), tip, R(x, y, r * k, a - pi / 2 + s * pi / n)], e)
p = Pen('flStar', (186, 172, 148)); p.grain(.06, 7); p.rect(0, 0, 128, 128, None, (120, 68, 52), 5); p.rect(8, 8, 120, 120, None, (70, 84, 76), 1.6); p.disc(64, 64, 50, (168, 112, 84)); p.disc(64, 64, 46, (190, 178, 156)); star(p, 64, 64, 45, (112, 58, 46), (74, 90, 80))
for x in (18, 110):
    for y in (18, 110): p.disc(x, y, 6, (112, 58, 46))
p.out()
p = Pen('flCarpet', (172, 172, 172))
for y in range(0, 136, 16):
    for x in range(0, 136, 16): X = x + (y // 16 % 2) * 8; p.disc(X, y, 5, (150, 150, 150)); p.disc(X, y, 2.4, (188, 184, 172))
p.grain(.12, 1).out()
w, h = size('flWood'); a = np.zeros((h, w, 3))
for i in range(0, h, 8):
    o = rng.integers(0, 64)
    for j in range(-64, w, 64): a[i:i + 8, max(0, j + o):max(0, j + o + 64)] = np.array((184, 138, 88)) * rng.uniform(.9, 1.08); a[i:i + 8, max(0, min(w - 1, j + o))] *= .7
    a[i] *= .78
put('flWood', arr(a * (1 + (noise(w, h, 3)[..., None] - .5) * .1)))
w, h = size('flStone'); a = np.zeros((h, w, 3))
for i in (0, 64):
    for j in (0, 64): a[i:i + 64, j:j + 64] = np.array((190, 180, 162)) * rng.uniform(.93, 1.05)
a *= (1 + (noise(w, h, 12)[..., None] - .5) * .12); a[np.abs(noise(w, h, 20) - .5) < .014] *= .88; a[::64] *= .72; a[:, ::64] *= .72; put('flStone', arr(a))
p = Pen('flSoil', (66, 50, 36)); p.grain(.5, 1); leaves(p, 260, [(84, 96, 44), (112, 86, 46), (60, 92, 44), (90, 66, 40)], 2, 5); p.out()
w, h = size('flGloss'); a = np.ones((h, w, 3)) * 176 * (.94 + noise(w, h, 40)[..., None] * .14); a[::64] *= .86; a[:, ::64] *= .86; put('flGloss', arr(a))
# (a sixth of a dome, from its eye down to its foot: ribs, and coffers that grow)
DM = (206, 196, 172); p = Pen('domeRib', DM); w, h = p.w, p.h; y = 6
for r in range(6):
    s = 11 + r * 3.1
    for k in range(4):
        x = k * 64 + 8
        for e, m in ((0, .8), (3, 1.12), (6, .66), (9, .9)): p.rect(x + e, y + e * .4, x + 48 - e, y + s - e * .4, mul(DM, m))
        p.disc(x + 24, y + s / 2, min(6, s * .24), (222, 180, 96))
    y += s + 2
for k in range(5): p.rect(k * 64 - 5, 0, k * 64 + 5, h, (228, 218, 194)); p.line([(k * 64, 0), (k * 64, h)], (222, 180, 96), 1.6)
p.rect(0, 0, w, 5, (222, 180, 96)); p.grain(.04).out()
RC = [(204, 38, 44), (44, 84, 198), (240, 190, 60), (60, 150, 100)]; p = Pen('rose'); p.disc(64, 64, 63, (158, 150, 140)); p.disc(64, 64, 57, (28, 26, 34))
for r, n, s in ((48, 16, 7.4), (32, 12, 6.6), (18, 8, 5.4)):
    for k in range(n): x, y = R(64, 64, r, k / n * 2 * pi); p.disc(x, y, s, mul(RC[(k + r) % 4], rng.uniform(.9, 1.3))); p.disc(x, y, s * .42, RC[(k + r + 2) % 4])
for k in range(8): p.line([R(64, 64, 10, k * pi / 4 + .2), R(64, 64, 57, k * pi / 4 + .2)], (120, 114, 108), 1.6)
p.disc(64, 64, 9, (250, 214, 110)); p.disc(64, 64, 5, (204, 38, 44)); p.out()
# (the eye of a dome: sky and gold, nobody in it)
yy, xx = np.mgrid[0:128, 0:128]; r = np.hypot(xx - 63.5, yy - 63.5) / 64; a = cloudy(128, 128, (110, 150, 196), (250, 190, 120)); g = np.clip(1 - r * 1.5, 0, 1)[..., None]; a = a * (1 - g) + np.array((255, 226, 150)) * g + (np.sin(np.arctan2(yy - 63.5, xx - 63.5) * 24) > .3)[..., None] * np.clip(1.1 - r, 0, 1)[..., None] * 26
a[r > .93] = (214, 172, 90); a[(r > .9) & (r < .94)] = (120, 82, 44); put('apoth', arr(a))

# ==== the National Gallery's pictures, in their frames
for n in [k[3:] for k in SPR if k.startswith('ng_') and k != 'ng_kente']:
    w, h = size('ng_' + n); src = pic(n)
    if n == 'alba': p = Pen('ng_alba'); p.disc(80, 80, 79, (150, 108, 46)); p.ring(80, 80, 77, (226, 188, 100), 2); m = Image.new('L', (560, 560), 0); ImageDraw.Draw(m).ellipse([0, 0, 559, 559], fill=255); p.im.paste(src.resize((560, 560), Image.LANCZOS), (40, 40), m); p.out(); continue
    a = Image.new('RGB', (w, h), (146, 106, 46)); d = ImageDraw.Draw(a); d.rectangle([1, 1, w - 2, h - 2], outline=(222, 184, 98)); d.rectangle([4, 4, w - 5, h - 5], outline=(92, 62, 24), width=2); a.paste(ImageOps.fit(src, (w - 14, h - 14), Image.LANCZOS), (7, 7)); put('ng_' + n, a)
p = Pen('ng_kente', (40, 26, 18)); KC = [(222, 160, 40), (176, 40, 34), (38, 96, 56), (30, 30, 34), (222, 160, 40), (40, 70, 130)]   # (strips woven and sewn side by side)
for i in range(8):
    for j in range(20):
        x, y = i * 12, j * 8
        if (j // 2 + i) % 2: p.rect(x, y, x + 11.6, y + 8, KC[(j + i) % 2 * 4 if (j + i * 3) % 5 else 1])
        else:
            for k in range(4): p.rect(x, y + k * 2, x + 11.6, y + k * 2 + 1.2, KC[(i * 2 + j // 2) % 6])
        if (j + i * 2) % 4 == 0: p.poly([(x + 6, y), (x + 11, y + 4), (x + 6, y + 8), (x + 1, y + 4)], KC[(i + j) % 6])
p.grain(.14, 1).out()
# ---- modern pictures of nobody's but this game's
def modern(k):
    p = Pen(f'md{k}', (236, 230, 216)); s = p.w; g = np.random.default_rng(40 + k); C = [(204, 46, 38), (30, 64, 140), (238, 186, 42), (28, 28, 32), (240, 236, 224), (44, 128, 110), (226, 120, 60), (120, 90, 150)]
    if k == 0:   # fields that glow into one another
        n = s * 4; a = np.ones((n, n, 3)) * (176, 58, 34); y = np.linspace(0, 1, n)[:, None, None]; e = np.clip(np.minimum(np.arange(n), n - np.arange(n)) / 50, 0, 1)[None, :, None]
        for lo, hi, c in ((.07, .4, (240, 150, 40)), (.46, .62, (90, 24, 52)), (.67, .93, (226, 92, 60))): t = np.clip(np.minimum((y - lo) / .05, (hi - y) / .05), 0, 1) * e; a = a * (1 - t) + np.array(c) * t
        p.set(a * (1 + (noise(n, n, 14)[..., None] - .5) * .16))
    elif k == 1:   # one gesture over another
        for _ in range(70):
            P = [tuple(g.uniform(0, s, 2))]
            for _ in range(9): P.append((P[-1][0] + g.normal(0, 13), P[-1][1] + g.normal(0, 13)))
            p.line(P, C[g.integers(0, 6)], g.uniform(.5, 2.6))
        for _ in range(260): p.disc(g.uniform(0, s), g.uniform(0, s), g.uniform(.4, 2.2), C[g.integers(0, 6)])
    elif k == 2:   # arcs in the corners
        for o, (x, y, a0) in enumerate(((0, 0, 0), (160, 0, 90), (160, 160, 180), (0, 160, 270))):
            for q, r in enumerate(range(80, 6, -11)): p.d.pieslice([(x - r) * 4, (y - r) * 4, (x + r) * 4, (y + r) * 4], a0, a0 + 90, fill=(*C[(q + o * 3) % 8], 255))
        p.poly([(80, 50), (110, 80), (80, 110), (50, 80)], C[3])
    elif k == 3:   # bars and weights
        for x, y, w, h, c in ((10, 14, 60, 96, 1), (74, 14, 20, 40, 2), (98, 14, 50, 26, 0), (74, 60, 74, 50, 3), (10, 116, 26, 30, 0), (40, 116, 108, 12, 5), (40, 132, 60, 14, 2)): p.rect(x, y, x + w, y + h, C[c])
    elif k == 4:
        for i in range(5):
            for j in range(5): p.disc(20 + i * 22, 20 + j * 22, 9.5 - abs(i - 2) - abs(j - 2) * 1.2, C[(i * 2 + j * 3) % 8 if (i * 2 + j * 3) % 8 != 4 else 0])
    elif k == 5:
        for q in range(30): p.line([(x, 64 + 40 * sin(x / 128 * 2 * pi + q * .22) * cos(q * .11) + (q - 15) * 3) for x in range(0, 129, 4)], C[1] if q % 3 else C[0], 1.3)
    elif k == 6:
        p.rect(0, 0, s, s, C[3])
        for a in range(12): p.poly([(64, 64), R(64, 64, 92, a / 6 * pi), R(64, 64, 92, (a + .45) / 6 * pi)], C[(0, 2, 6)[a % 3]])
        p.disc(64, 64, 22, C[4]); p.disc(64, 64, 13, C[1])
    else:
        for x in range(0, 128, 32):
            for y in range(0, 128, 32): p.poly([(x, y), (x + 32, y + (x // 32 % 2) * 14), (x + 32, y + 30), (x, y + 18 + (y // 32 % 2) * 12)], mul(C[(x // 32 * 3 + y // 32 * 5) % 8], g.uniform(.85, 1.15)))
    p.grain(.05, 2).out()
for k in range(8): modern(k)

# ==== flags, water, hangings: 128 high
def flag(name, n, stars, old):
    p = Pen(name, (236, 232, 224)); w, h = p.w, p.h; red, white, blue = ((178, 34, 52), (240, 240, 238), (44, 52, 110)) if not old else ((150, 62, 56), (214, 198, 166), (58, 62, 92)); cw, ch = w * .41, h * (8 if old else 7) / n
    for i in range(n): p.rect(0, i * h / n, w, (i + 1) * h / n, white if i % 2 else red)
    p.rect(0, 0, cw, ch, blue)
    for x, y in stars: star(p, x * cw, y * ch, 4.8 if old else 2.5, white, white, 5, .4)
    p.grain(.14 if old else .05, 4)
    if old: a = np.asarray(p.im, float).copy(); a[np.arange(w * 4)[None, :] / 4 > noise(8, h * 4, 24)[:, :1] * 14 + 102, 3] = 0; a[noise(w * 4, h * 4, 40) > .95, 3] = 0; p.set(a)   # (its fly end is long gone)
    p.out()
flag('flag', 13, [((i + 1) / 12, (j + 1) / 10) for j in range(9) for i in range(11) if (i + j) % 2 == 0], False); flag('banner', 15, [((i + (.75 if j % 2 else .4)) / 3.1, (j + .6) / 5.2) for j in range(5) for i in range(3)], True)
w, h = size('tkKelp'); a = np.asarray(ImageEnhance.Color(crop(pic('kelp'), w, h, .5, .35)).enhance(1.1), float).copy(); a *= np.linspace(1.2, .8, h)[:, None, None]; a[-4:] = (20, 26, 30); put('tkKelp', arr(a))
w, h = size('tkOtter'); a = np.asarray(crop(pic('otter'), w, h, .52, .55, 2.1), float).copy(); a[-4:] = (20, 26, 30); put('tkOtter', arr(a))
p = Pen('waves', (206, 164, 82)); w, h = p.w, p.h   # (a folding screen: gold leaf, waves, pines on their rocks)
for x in range(0, w, 16):
    for y in range(0, h, 16): p.rect(x, y, x + 15.6, y + 15.6, mul((208, 166, 84), rng.uniform(.93, 1.07)))
for x, y, r in ((126, 70, 26), (196, 60, 22), (30, 96, 40), (160, 92, 44), (92, 110, 46), (220, 108, 44)):
    for k, c in enumerate(((46, 78, 104), (236, 230, 206), (70, 110, 132), (236, 230, 206), (46, 78, 104), (214, 176, 96), (46, 78, 104))): p.disc(x, y, r * (1 - k * .13), c, r * (1 - k * .13) * .7)
for x, y, s in ((60, 60, 13), (178, 42, 15), (236, 76, 10)):
    p.poly([(x - s, y + s), (x - s * .5, y - s * .6), (x + s * .1, y - s * 1.2), (x + s * .5, y - s * .1), (x + s, y + s)], (74, 84, 74))
    for e in (-1, 0, 1): p.disc(x + e * s * .5, y - s * 1.1 - abs(e) * 2, s * .5, (52, 98, 66), s * .28)
p.out()
p = Pen('mural', (112, 120, 64)); w, h = p.w, p.h; sky(p, [(0, 0), (w, 0), (w, 74), (0, 74)], (118, 150, 176), (240, 214, 164))   # (hills, a river, two porticoes under trees)
for k, c in enumerate(((134, 146, 150), (118, 134, 116), (138, 136, 86), (112, 120, 64), (92, 92, 52))): p.poly([(0, h)] + [(x, 60 + k * 14 + 11 * sin(x * (.02 + k * .011) + k * 2) - (18 if k == 0 else 4) * abs(sin(x * .021 + k))) for x in range(0, w + 1, 4)] + [(w, h)], c)
p.poly([(118, h), (140, h), (150, 104), (138, 92), (146, 82), (142, 82), (130, 92), (138, 106)], (150, 178, 186))
for x in (84, 172):
    p.rect(x, 66, x + 22, 96, (222, 210, 184)); p.poly([(x - 3, 67), (x + 11, 58), (x + 25, 67)], (232, 220, 194))
    for e in range(4): p.rect(x + 1 + e * 6, 68, x + 3.4 + e * 6, 95, (178, 164, 138))
for x, s in ((26, 1), (46, .7), (212, 1.1), (238, .8)):
    p.rect(x - 2 * s, 128 - 58 * s, x + 2 * s, 122, (86, 62, 44))
    for a, b, r, c in ((0, 74, 20, (62, 88, 48)), (-12, 60, 15, (76, 102, 54)), (12, 62, 15, (54, 78, 44))): p.disc(x + a * s, 128 - b * s, r * s, c, r * s * .7)
p.rect(0, 0, w, h, None, (198, 158, 84), 4); p.grain(.12, 3).out()
p = Pen('textile', (150, 40, 34))
for y in range(0, 128, 32):
    for x in range(-16, 144, 32):
        c, d = ((38, 34, 36), (226, 214, 186))[::1 if (x // 32 + y // 32) % 2 else -1]
        for e, q in ((0, c), (4, (150, 40, 34)), (8, d), (12, (206, 150, 60))): p.poly([(x + 16, y + e), (x + 32 - e, y + 16), (x + 16, y + 32 - e), (x + e, y + 16)], q)
for y in (0, 62, 125): p.rect(0, y, 128, y + 3, (38, 34, 36))
p.grain(.12, 1).out()
LB = (206, 198, 180); p = Pen('labyr'); p.disc(64, 64, 63.5, LB)
for r in range(12, 64, 5): p.ring(64, 64, r, (92, 84, 96), 2.6)
for a, t in zip(range(11, 60, 5), (.2, 1.7, 3.3, 4.8, .9, 2.5, 4, 5.6, 1.3, 1.57)): p.line([R(64, 64, a, t), R(64, 64, a + 5, t)], LB, 5)
for t in (0, pi / 2, pi, 1.5 * pi): p.line([R(64, 64, 14, t), R(64, 64, 60, t)], (92, 84, 96), 1.6)
p.out()

# ==== what is cut out, 128 high
p = Pen('frond'); w, h = p.w, p.h; p.line([(0, 64), (w - 4, 64)], (96, 132, 58), 3)
for k in range(30):
    x = 5 + k * 5; L = 60 * sin(min(1, (k + 3) / 9) * pi / 2) * (1 - max(0, k - 12) / 24)
    for s in (-1, 1): p.poly([(x, 64), (x + 6, 64), (x + 15 + L * .3, 64 + s * L), (x + 11 + L * .24, 64 + s * L)], mul(GR[k % 4], 1.1))
p.out()
def bush(name, C, kind):
    p = Pen(name); g = np.random.default_rng(len(name))
    if kind == 'fern':
        for k in range(17):
            a = pi * (.06 + .88 * k / 16); L = 58 + 34 * sin(a); P = [(64 + cos(a) * L * t, 126 - sin(a) * L * 1.15 * t + 34 * t * t * abs(cos(a))) for t in np.linspace(0, 1, 14)]; c = mul(C[k % len(C)], g.uniform(.8, 1.25)); p.line(P, mul(c, .8), 1.4)
            for i in range(1, 13):
                (x0, y0), (x1, y1) = P[i], P[i + 1]; dx, dy = x1 - x0, y1 - y0; m = 1.9 * (1 - i / 15)
                for s in (-1, 1): p.poly([(x0, y0), (x1, y1), (x0 + dx * .8 - s * dy * m, y0 + dy * .8 + s * dx * m)], c)
    else:
        for _ in range(150): a = g.uniform(0, pi); r = 62 * sqrt(g.uniform(0, 1)); leaf(p, 64 + cos(a) * r, max(10, 124 - sin(a) * r * 1.8), math.atan2(-sin(a), cos(a)) + g.normal(0, .5), g.uniform(9, 17), mul(C[g.integers(len(C))], g.uniform(.65, 1.3)))
        for _ in range(46 if kind == 'flowers' else 0):
            a = g.uniform(.1, pi - .1); r = g.uniform(14, 60); x, y = 64 + cos(a) * r, 118 - sin(a) * r * 1.65; c = [(232, 70, 120), (250, 196, 60), (250, 246, 240), (196, 70, 190), (240, 110, 60)][g.integers(5)]
            for q in range(5): p.disc(*R(x, y, 3.2, q * 1.257), 2.7, c)
            p.disc(x, y, 1.8, (250, 220, 90))
    p.out()
bush('leafy', GR, 'leaf'); bush('fern', [(74, 140, 56), (106, 168, 70), (50, 110, 50)], 'fern'); bush('flowers', GR[:3], 'flowers')
BS = (214, 172, 90); p = Pen('crystal'); p.line([(48, 0), (48, 30)], BS, 2.6); p.line([(48, 8), (4, 78)], (232, 214, 170), 1.2); p.line([(48, 8), (92, 78)], (232, 214, 170), 1.2)
for y, r in ((30, 14), (52, 30), (78, 44)):
    p.line([(48 - r, y), (48 + r, y)], BS, 2.4)
    for x in np.arange(48 - r, 48 + r + 1, 6.2): L = 13 + 9 * (1 - abs(x - 48) / r); p.poly([(x - 2.4, y + 1), (x + 2.4, y + 1), (x + 1.7, y + L), (x, y + L + 4), (x - 1.7, y + L)], (255, 246, 222)); p.line([(x, y + 2), (x, y + L)], (216, 206, 186), .8); p.disc(x, y - 4.4, 2.5, (255, 240, 190))
p.poly([(38, 96), (48, 126), (58, 96)], (255, 244, 214)); p.disc(48, 98, 11, (255, 246, 222)); p.out()
p = Pen('seatRow'); w = p.w   # (eight seats of a theatre, seen from before or behind)
for k in range(8): x = k * 32; p.round(x + 3, 6, x + 29, 92, 6.5, (208, 206, 204)); p.round(x + 6, 11, x + 26, 60, 5, (232, 230, 228)); p.rect(x + 4, 66, x + 28, 82, (184, 182, 180)); p.rect(x, 44, x + 4, 124, (120, 116, 112)); p.rect(x + 28, 44, x + 32, 124, (120, 116, 112)); p.rect(x + 1, 40, x + 6, 48, (150, 130, 104))
p.rect(0, 118, w, 124, (96, 92, 90)); p.out()
p = Pen('wheel')
for k in range(8): p.line([R(64, 64, 56, k * pi / 8), R(64, 64, -56, k * pi / 8)], (216, 216, 212), 5)
p.ring(64, 64, 63, (214, 214, 210), 8.5); p.ring(64, 64, 59, (236, 236, 232), 2.5); p.disc(64, 64, 15, (232, 232, 228)); p.disc(64, 64, 7, (120, 120, 118)); p.out()
p = Pen('gear'); p.poly([R(48, 64, 47 if k % 4 in (0, 1) else 38, k / 28 * pi) for k in range(56)], (222, 220, 214)); p.disc(48, 64, 30, (196, 194, 188)); p.disc(48, 64, 7, (90, 90, 92))
for k in range(6): p.disc(*R(48, 64, 19, k * pi / 3), 7, (70, 70, 72))
p.out()
p = Pen('guitars')
for k, c in enumerate(((196, 40, 36), (236, 226, 200), (38, 70, 150), (206, 132, 48))):
    x = 20 + k * 40; p.rect(x - 2.6, 14, x + 2.6, 84, (120, 76, 44)); p.poly([(x - 4.4, 3), (x + 4.4, 1), (x + 3.6, 17), (x - 3.6, 17)], (60, 38, 26))
    for y in range(20, 74, 5): p.line([(x - 2.6, y), (x + 2.6, y)], (206, 200, 190), .6)
    for j in range(6): p.disc(x + (5.4 if j % 2 else -5.4), 5 + j // 2 * 4, 1.2, (220, 220, 216))
    p.disc(x, 104, 17, c, 19); p.disc(x, 84, 12.5, c, 14)
    if k % 2 == 0:
        p.poly([(x - 14, 90), (x - 17, 68), (x - 7, 80)], c); p.poly([(x + 14, 90), (x + 15, 72), (x + 7, 80)], c); p.poly([(x - 6, 76), (x + 14, 96), (x + 10, 114), (x - 4, 108)], (240, 236, 226)); p.rect(x - 7, 84, x + 7, 88, (40, 40, 42)); p.rect(x - 7, 95, x + 7, 99, (40, 40, 42))
    else: p.disc(x, 93, 6, (40, 24, 16)); p.ring(x, 93, 7.4, (96, 60, 34), 1.4)
    p.rect(x - 7, 108, x + 7, 111, (40, 36, 34))
    for e in (-1.5, -.5, .5, 1.5): p.line([(x + e, 8), (x + e, 109)], (226, 224, 214), .4)
p.out()
p = Pen('clothes'); p.rect(0, 5, 128, 8, (190, 194, 200))
for k in range(11):
    x = 8 + k * 11.2; c = mul([(206, 60, 70), (50, 80, 140), (236, 226, 206), (60, 60, 66), (226, 170, 70), (80, 140, 120), (180, 110, 160)][k % 7], rng.uniform(.9, 1.1)); L = 96 + (k * 37 % 24)
    p.line([(x, 8), (x, 13)], (150, 150, 150), 1); p.poly([(x - 2, 13), (x + 2, 13), (x + 7.4, 21), (x + 6.6, L), (x - 6.6, L), (x - 7.4, 21)], c); p.line([(x - 3, 26), (x - 3.4, L - 2)], mul(c, .74), .9); p.line([(x + 3, 26), (x + 3.4, L - 2)], mul(c, 1.2), .7)
p.out()
def shelf(name, bg, rows, item):
    p = Pen(name, bg); s = p.h / rows
    for r in range(rows): y = r * s + s - 3; p.rect(0, r * s, p.w, y, mul(bg, .84)); item(p, r, y, s); p.rect(0, y, p.w, y + 3, mul(bg, 1.12))
    p.out()
SH = [(190, 40, 46), (34, 34, 40), (206, 156, 110), (60, 80, 130), (236, 232, 224), (150, 90, 60), (226, 180, 90)]
def shoes(p, r, y, s):
    for k in range(5):
        c = SH[(k * 3 + r * 2) % 7]
        for e, m in ((3.4, .72), (0, 1.05)): x = 6 + k * 25 + e; p.poly([(x, y), (x, y - 9), (x + 3, y - 13), (x + 5, y - 7), (x + 14, y - 3), (x + 15, y)], mul(c, m))
def cosmetics(p, r, y, s):
    x = 4
    while x < 122: b = rng.uniform(4, 9); g = rng.uniform(8, s - 7); c = [(240, 190, 196), (250, 240, 226), (214, 172, 96), (196, 60, 90), (120, 170, 190), (60, 50, 60)][rng.integers(6)]; p.rect(x, y - g, x + b, y, c); p.rect(x + b * .2, y - g - 3, x + b * .8, y - g, (226, 196, 120)); p.line([(x + 1, y - g + 1), (x + 1, y - 1)], mul(c, 1.25), .8); x += b + rng.uniform(1.6, 4)
def loaves(p, r, y, s):
    for k in range(6):
        x = 11 + k * 21; c = mul((196, 132, 64), rng.uniform(.8, 1.2))
        if (r + k) % 3 == 0: p.rect(x - 9, y - 11, x + 9, y, (238, 204, 110)); p.disc(x, y - 8, 3, (206, 160, 70)); continue
        p.disc(x, y - 7, 9.4, c, 7)
        for e in range(3): p.line([(x - 5 + e * 5, y - 11), (x - 2 + e * 5, y - 5)], mul(c, 1.35), 1.4)
def porcelain(p, r, y, s):
    for k in range(7):
        x = 10 + k * 18; g = rng.uniform(.7, 1) * (s - 7); b = 5 + (k * 5 % 4); B = (40, 76, 160); p.poly([(x - b * .5, y), (x - b, y - g * .5), (x - b * .4, y - g * .86), (x - b * .55, y - g), (x + b * .55, y - g), (x + b * .4, y - g * .86), (x + b, y - g * .5), (x + b * .5, y)], (232, 238, 244))
        p.line([(x - b * .8, y - g * .5), (x, y - g * .66), (x + b * .8, y - g * .46)], B, 1.5); p.disc(x, y - g * .34, 1.9, B); p.line([(x - b * .5, y - g + 1), (x + b * .5, y - g + 1)], B, 1)
shelf('shoes', (214, 204, 188), 5, shoes); shelf('cosmet', (226, 214, 200), 4, cosmetics)
p = Pen('fishIce', (216, 230, 238))
for x, y in zip(rng.uniform(0, 128, 700), rng.uniform(0, 128, 700)): p.poly([(x, y), (x + 5, y + 1), (x + 3, y + 5)], mul((222, 236, 244), rng.uniform(.84, 1.1)))
for j, c in enumerate(((214, 98, 72), (150, 160, 172), (222, 122, 92), (120, 134, 150), (200, 70, 60), (170, 178, 184), (226, 150, 120))):
    for k in range(3): x, y = 24 + k * 42 + (j % 2) * 8, 12 + j * 17; p.poly([(x - 19, y - 5), (x - 13, y), (x - 19, y + 5)], mul(c, .8)); p.disc(x, y, 15, c, 5); p.disc(x + 1, y + 2, 12, mul(c, 1.3), 2.2); p.disc(x + 11, y - 1, 1.1, (20, 20, 22))
p.out()
def heap(name, bg, C, r, n, one):
    p = Pen(name, bg); s = 128 / n
    for i in range(n):
        for j in range(n):
            x0, y0 = i * s, j * s; p.rect(x0, y0, x0 + s, y0 + s, (146, 104, 62)); c = C[(i * 3 + j * 5) % len(C)]
            for q, y in enumerate(np.arange(y0 + 2 + r, y0 + s - 2, r * 1.5)):
                for x in np.arange(x0 + 2 + r + q % 2 * r * .8, x0 + s - 1 - r * .6, r * 1.9): one(p, x, y, r, mul(c, rng.uniform(.82, 1.18)))
    p.out()
def ball(p, x, y, r, c): p.disc(x, y, r, mul(c, .7)); p.disc(x - .3, y - .3, r * .86, c); p.disc(x - r * .3, y - r * .35, r * .28, mul(c, 1.5))
def bloom(p, x, y, r, c):
    for q in range(5): p.disc(*R(x, y, r * .6, q * 1.257), r * .5, c)
    p.disc(x, y, r * .3, (250, 224, 120))
heap('fruit', (120, 84, 50), [(206, 42, 40), (240, 150, 40), (236, 212, 70), (96, 160, 60), (130, 50, 110), (226, 90, 60), (60, 110, 50), (238, 190, 80)], 3.4, 4, ball); heap('blooms', (60, 110, 54), [(226, 60, 110), (250, 200, 60), (246, 240, 236), (170, 80, 190), (240, 110, 50), (250, 160, 190), (206, 36, 50)], 4.4, 4, bloom)

# ==== 96 high
RD, CM = (134, 32, 34), (236, 220, 180); p = Pen('cableSide'); w, h = p.w, p.h; p.rect(84, 12, 188, 80, RD)
for x in (4, 24, 44, 64, 84, 186): p.rect(x, 12, x + 3, 84, (150, 100, 54))
for x in (90, 114, 138, 162): p.rect(x, 18, x + 20, 46, (206, 226, 232)); p.rect(x, 18, x + 20, 22, CM)
for y0, y1, c in ((52, 54, (222, 184, 98)), (72, 74, (222, 184, 98)), (56, 70, (160, 44, 42))): p.rect(88, y0, 184, y1, c)
p.rect(2, 2, w - 2, 12, CM); p.rect(2, 11, w - 2, 13, (92, 60, 30)); p.rect(4, 52, 84, 58, (170, 112, 60)); p.rect(4, 58, 84, 78, (120, 72, 40)); p.rect(4, 36, 84, 40, (170, 112, 60)); p.rect(0, 80, w, 86, (70, 44, 34)); p.rect(0, 86, w, 90, (40, 34, 32)); p.out()
p = Pen('carSide'); X = lambda m: 96 + m * 36.9; Y = lambda m: 96 - m * 60; O = lambda P: [(X(a), Y(b)) for a, b in P]
p.poly(O([(-2.52, .36), (-2.55, .9), (-1.3, 1.06), (-.8, 1.54), (.35, 1.54), (.98, 1.06), (2.4, .95), (2.55, .5), (2.5, .34)]), (228, 228, 230)); p.poly(O([(-1.1, 1.06), (-.72, 1.46), (-.26, 1.46), (-.26, 1.06)]), (52, 70, 86)); p.poly(O([(-.18, 1.06), (-.18, 1.46), (.3, 1.46), (.82, 1.06)]), (52, 70, 86))
p.line(O([(-2.45, .8), (2.4, .82)]), (250, 250, 250), 2); p.line(O([(-2.4, .46), (2.4, .46)]), (150, 150, 154), 2.4); p.line(O([(-.22, 1.06), (-.22, .42)]), (150, 150, 154), .8)
for m in (-1.55, 1.55): p.disc(X(m), Y(.34), 14, (26, 26, 28), 20.4); p.disc(X(m), Y(.34), 8, (206, 208, 212), 12)
p.out()
p = Pen('tier', (222, 214, 196)); w = p.w
for y0, y1, c in ((0, 14, (150, 36, 38)), (14, 21, BS), (74, 82, BS), (82, 96, (190, 180, 160))): p.rect(0, y0, w, y1, c)
for k in range(8):
    x = 16 + k * 32
    for r, c in ((11, BS), (7.4, (238, 206, 132)), (3, (170, 122, 58))): p.disc(x, 48, r, c)
    p.arc(x + 16, 38, 12, 15, 165, BS, 2.2); p.disc(x + 16, 54, 3, BS); p.disc(x + 16, 89, 3.4, (255, 236, 186))
p.out()
p = Pen('lights', (20, 14, 44)); w, h = p.w, p.h; a = np.asarray(p.im, float).copy(); yy, xx = np.mgrid[0:h * 4, 0:w * 4] / 4
for x0, sl, c in ((20, .5, (255, 60, 140)), (50, .16, (60, 160, 255)), (80, 0, (255, 220, 120)), (110, -.16, (120, 255, 180)), (140, -.5, (190, 90, 255))): a[..., :3] += np.array(c) * np.clip(1 - np.abs(xx - x0 - sl * yy) / (2 + yy * .11), 0, 1)[..., None] * .75
p.set(a); p.rect(0, 84, w, h, (30, 16, 40))
for x in (20, 50, 80, 110, 140): p.disc(x, 3, 3, (255, 255, 240))
for x in range(4, w, 9): p.rect(x, 84 - rng.uniform(4, 26), x + 5, 84, (255, 90, 160))
p.out()
p = Pen('board', (18, 20, 22))
for x, b in ((6, 26), (50, 40), (130, 20), (164, 22)): p.rect(x, 4, x + b, 9, (240, 240, 236))
for r in range(9):
    for x, n in ((6, 9), (50, int(rng.integers(10, 23))), (132, 4), (164, int(rng.integers(5, 8)))):
        for j in range(n):
            if rng.random() > .16: p.rect(x + j * 3.2, 15 + r * 9, x + j * 3.2 + 2.2, 20.4 + r * 9, (250, 190, 60))
p.out()
p = Pen('clock'); p.disc(48, 48, 47, (206, 162, 78)); p.disc(48, 48, 41, (252, 246, 224))
for k in range(12): p.line([R(48, 48, 31, k * pi / 6), R(48, 48, 37, k * pi / 6)], (40, 34, 28), 3.4 if k % 3 == 0 else 1.8)
p.line([(48, 48), (28, 36)], (30, 26, 22), 4); p.line([(48, 48), (66, 20)], (30, 26, 22), 2.8); p.disc(48, 48, 3.6, (30, 26, 22)); p.out()
p = Pen('docs', (56, 48, 38)); IN = (70, 48, 30)
for x in (5, 46, 87):
    p.rect(x, 6, x + 36, 90, (226, 208, 168)); p.line([(x + 5, 13), (x + 31, 13)], IN, 3)
    for y in np.arange(20, 74, 3): p.line([(x + 4, y), (x + 32 - rng.uniform(0, 8), y)], (120, 92, 62), .8)
    for k in range(3): p.line([(x + 5 + k * 9, 81), (x + 9 + k * 9, 78), (x + 12 + k * 9, 83)], IN, .8)
p.grain(.08, 6).out(); shelf('bread', (150, 104, 62), 4, loaves)
p = Pen('neon', (14, 12, 20)); NC = [(255, 60, 120), (70, 200, 255), (255, 210, 80), (120, 255, 150)]
for q in range(3): p.line([(8 + k * 6, 48 + 26 * sin(k * .5 + q * .9) * (1 - q * .2)) for k in range(30)], NC[q], 2.4)
for k, x in enumerate((36, 96, 156)): p.ring(x, 48, 20, NC[(k + 1) % 4], 2.4); star(p, x, 48, 13, NC[k], NC[k], 5, .45)
p.out()
p = Pen('brass', (46, 24, 36)); HN = (230, 182, 86)
for k in range(4):
    x, y = 6 + (k % 2) * 62, 24 + (k // 2) * 46; p.line([(x, y), (x + 40, y)], HN, 3); p.poly([(x + 38, y - 2), (x + 54, y - 12), (x + 54, y + 12), (x + 38, y + 2)], (240, 198, 104)); p.line([(x + 8, y), (x + 8, y + 11), (x + 32, y + 11), (x + 32, y)], HN, 2.6)
    for e in (14, 20, 26): p.line([(x + e, y - 7), (x + e, y + 13)], (250, 216, 130), 2.2)
p.out(); shelf('shelfPorc', (120, 88, 58), 4, porcelain)
p = Pen('stands', (112, 112, 112))   # (rows of seats, seen from across the hall)
for y in range(0, 96, 12):
    p.rect(0, y + 9, 160, y + 12, (84, 84, 84))
    for x in np.arange(0, 160, 6.15): p.round(x + .7, y + 1, x + 5.3, y + 9, 1.5, mul((214, 214, 214), rng.uniform(.88, 1.1)))
    p.rect(76, y, 83, y + 12, (168, 168, 164))
p.out()
p = Pen('awning', (250, 246, 236))
for x in range(0, 96, 24): p.rect(x, 0, x + 12, 96, (190, 188, 184))
p.rect(0, 84, 96, 96, (178, 174, 168)); p.out()

# ==== tiles of 64
def tile(name, base, k=.1, n=6, f=None):
    p = Pen(name, base)
    if f: f(p)
    p.grain(k, n).out()
def lines(c, step, w=.7, wob=0, up=False):
    def f(p):
        for v in range(0, 65, step): e = v + rng.uniform(-wob, wob) if wob else v; p.line([(v, 0), (e, 64)] if up else [(0, v), (64, e)], c, w)
    return f
def t_silver(p):
    for x in (0, 32):
        p.line([(x, 0), (x, 64)], (150, 156, 162), .8)
        for y in range(3, 64, 6): p.disc(x + 2, y, .7, (150, 156, 162))
def veins(c, d):
    def f(p):
        for k, x in enumerate(range(-6, 72, 9)): p.line([(x + 9 * sin(y * .16 + x), y) for y in range(-2, 68, 3)], d if k % 2 else c, rng.uniform(.5, 1.4))
    return f
def t_brick(p):
    for i, y in enumerate(range(0, 64, 8)):
        for x in range(0, 80, 16): p.rect(x - (i % 2) * 8, y, x - (i % 2) * 8 + 15, y + 7.2, mul((158, 92, 70), rng.uniform(.8, 1.15)))
def t_blue(p):
    B = (36, 74, 160); p.rect(0, 2, 64, 6, B); p.rect(0, 56, 64, 60, B)
    for q in (0, 3): p.line([(x, 20 + 5 * sin(x * .3 + q)) for x in range(0, 66, 2)], B, 2)
    for x in (0, 32, 64): p.disc(x, 40, 7, (52, 92, 176)); p.disc(x, 40, 3.4, (230, 236, 244)); p.arc(x + 16, 46, 9, 180, 360, B, 1.8)
def t_clay(p):
    K = (54, 34, 28)
    for x in range(0, 64, 16): p.poly([(x, 30), (x + 8, 18), (x + 16, 30), (x + 8, 42)], K if x % 32 == 0 else (230, 206, 168))
    p.rect(0, 10, 64, 13, K); p.rect(0, 46, 64, 49, K); p.line([(x, 54 + 3 * (x // 4 % 2)) for x in range(0, 66, 4)], K, 1.4)
def t_iron(p):
    lines((84, 88, 90), 32, 1)(p)
    for x in range(4, 64, 8):
        for y in (4, 28, 36, 60): p.disc(x, y, 1.4, (160, 164, 166))
def t_keys(p):
    lines((150, 150, 150), 2, .5)(p)
    for y in range(1, 64, 2):
        if y // 2 % 7 not in (2, 6): p.rect(0, y, 38, y + 1.2, (16, 16, 18))
def t_gauge(p):
    for x in (16, 48):
        for y in (16, 48): p.disc(x, y, 12, (110, 78, 36)); p.disc(x, y, 10, (250, 240, 214)); p.line([(x, y), (x + 6, y - 5)], (30, 26, 24), 1.4)
def t_basket(p):
    for x in range(0, 64, 8):
        for y in range(0, 64, 5): p.rect(x + y // 5 % 2 * 4, y, x + y // 5 % 2 * 4 + 4, y + 4, (96, 46, 34) if (x // 8 + y // 15) % 4 == 0 else (140, 92, 50))
def dots(r, c, ry=None):
    def f(p):
        for y in range(0, 72, 16):
            for x in range(0, 72, 16): p.disc(x + y // 16 % 2 * 8, y, r, c, ry)
    return f
def t_screen(p):
    p.rect(4, 5, 34, 28, (60, 170, 220)); p.disc(48, 17, 11, (250, 180, 60));
    for k, v in enumerate((8, 14, 11, 20, 17)): p.rect(5 + k * 6, 58 - v, 9 + k * 6, 58, (120, 240, 170))
    for y in range(36, 60, 5): p.line([(38, y), (60, y)], (200, 220, 236), 1.4)
def t_court(p): W = (246, 240, 228); lines((178, 128, 76), 4, .5)(p); p.line([(0, 32), (64, 32)], W, 1.4); p.ring(32, 32, 9, W, 1.4); p.rect(1, 1, 63, 63, None, W, 1.4)
def t_gem(p):
    for x in range(0, 64, 16):
        for y in range(0, 64, 16): p.poly([(x, y), (x + 16, y), (x + 16, y + 16)], mul((206, 206, 214), rng.uniform(.6, 1.2))); p.poly([(x, y), (x, y + 16), (x + 16, y + 16)], mul((206, 206, 214), rng.uniform(.6, 1.2)))
def t_plaster(p):
    for x in (16, 48): p.disc(x, 32, 8, (206, 198, 182)); p.disc(x, 32, 5, (238, 232, 218))
def t_panel(p): p.rect(5, 5, 59, 59, None, (74, 36, 22), 2); p.rect(8, 8, 56, 56, (128, 68, 40))
for a in (('silver', (198, 204, 210), .05, 8, t_silver), ('fabric', (226, 216, 194), .08, 1, lines((200, 186, 158), 13, 1, 0, True)), ('marbRed', (150, 70, 56), .24, 5, veins((214, 170, 150), (96, 38, 34))), ('marbGreen', (52, 84, 70), .26, 5, veins((150, 178, 160), (26, 46, 40))), ('leaf', (206, 160, 76), .16, 6, lines((232, 192, 108), 16, 1)), ('oak', (172, 128, 82), .16, 2, lines((126, 88, 54), 5, .7, 1.4)),
          ('brickT', (120, 104, 92), .06, 4, t_brick), ('potBlue', (230, 236, 242), .04, 6, t_blue), ('potClay', (184, 104, 66), .12, 5, t_clay), ('iron', (120, 124, 126), .16, 5, t_iron), ('teal', (38, 118, 124), .12, 6), ('keys', (244, 242, 236), 0, 6, t_keys), ('gauge', (190, 146, 70), .08, 6, t_gauge), ('basket', (190, 144, 86), .1, 2, t_basket), ('mahog', (112, 58, 34), .2, 2, t_panel), ('ice', (222, 234, 242), .05, 10),
          ('leather', (150, 120, 100), .16, 3, dots(1.6, (90, 66, 52))), ('screenUI', (24, 40, 62), 0, 6, t_screen), ('rust', (150, 84, 50), .3, 4), ('plasterT', (226, 220, 206), .06, 8, t_plaster), ('court', (206, 156, 98), .05, 6, t_court), ('jade', (110, 160, 126), .16, 5), ('gem', (206, 206, 214), 0, 6, t_gem), ('straw', (206, 172, 110), .16, 1, lines((160, 122, 70), 4, .8)), ('skinF', (206, 212, 216), .14, 5, lambda p: p.rect(0, 0, 64, 20, (176, 182, 188))), ('damask', (206, 204, 200), .04, 3, dots(5, (232, 230, 226), 7))): tile(*a)
for n, c, d in (('glassR', (226, 40, 44), (255, 170, 60)), ('glassB', (30, 90, 220), (120, 230, 240)), ('glassY', (246, 176, 30), (255, 244, 170)), ('glassG', (40, 170, 90), (210, 250, 120))): t = noise(64, 64, 14)[..., None] * .6; put(n, arr((np.array(c) * (1 - t) + np.array(d) * t) * (.8 + .4 * np.abs(np.sin((np.arange(64)[:, None] + np.arange(64)[None] * .4) * .3)))[..., None]))
p = Pen('net')
for k in range(-64, 65, 8): p.line([(k, 0), (k + 64, 64)], (240, 240, 240), 1.5); p.line([(k + 64, 0), (k, 64)], (240, 240, 240), 1.5)
p.out(); p = Pen('kelpS'); p.line([(32 + 5 * sin(y * .12), y) for y in range(0, 65, 3)], (120, 96, 36), 2.4)
for k in range(9): y = 4 + k * 7; s = 1 if k % 2 else -1; x = 32 + 5 * sin(y * .12); p.poly([(x, y + 3), (x + s * 10, y - 2), (x + s * 28, y + 1), (x + s * 13, y + 5)], mul((166, 140, 46), rng.uniform(.75, 1.25))); p.disc(x + s * 3, y + 2, 2, (190, 164, 70))
p.out()

# ==== two strips among the museums' rows: the Peacock Room's shutters, gold on blue; old brick
GD = (212, 168, 76); p = Pen('mwPeacock', (24, 74, 82)); w, h = p.w, p.h; p.grain(.1, 10)
for y in (4, 9, 14):
    for x in range(0, w, 8): p.arc(x + y % 2 * 4, y, 4.4, 0, 180, (52, 116, 116), .8)
for k in range(4):
    X = 64 + k * 128; s = 1 if k % 2 else -1; p.rect(X - 58, 16, X + 58, 58, None, GD, 1.4); p.disc(X, 40, 9, GD, 6); p.line([(X + s * 7, 38), (X + s * 12, 28), (X + s * 11, 23)], GD, 2.6); p.disc(X + s * 12, 22, 2.6, GD)
    for e in range(3): p.line([(X + s * 12, 20), (X + s * (10 + e * 2), 16.6)], GD, .7)
    for q in range(9): a = pi * (.12 + .055 * q); P = [(X - s * cos(a) * r, 47 - sin(a) * r * .55) for r in (6, 20, 34, 48)]; p.line(P, GD, 1); p.disc(*P[-1], 2.4, GD); p.disc(*P[-1], 1.2, (30, 110, 130))
p.rect(0, 0, w, 3, GD); p.rect(0, 60, w, h, (70, 46, 30)); p.out()
p = Pen('mwBrick', (120, 104, 92))
for i, y in enumerate(range(0, 64, 4)):
    for x in range(0, p.w + 12, 12): p.rect(x - (i % 2) * 6, y, x - (i % 2) * 6 + 11.4, y + 3.5, mul((156, 94, 74), rng.uniform(.78, 1.15)))
p.rect(0, 60, p.w, 64, (80, 72, 66)); p.grain(.05).out()
im.save(OUT, quality=82, method=6, alpha_quality=100, exact=True); print(im.size, os.path.getsize(OUT))
