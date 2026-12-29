"""The museums' part of the picture the rooms are drawn with (assets/interiors/rooms.webp, from row 1536 down): galleries' walls
and floors, sixteen paintings of the Art Institute, dioramas, tanks, planets and the views of space. Where each is: MUSEUM_SPRITES
in src/museumRooms.js. Run after build_interiors.py (which paints the rows above):

  node tools/rooms_table.mjs > rooms.json
  python tools/build_museum_rooms.py rooms.json assets/interiors/rooms.webp

The photographs and paintings (tools/data/museums; sources there in SOURCES.md) are all in the public domain or CC0."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
T = json.load(open(sys.argv[1])); OUT = sys.argv[2]; SPR = T['sprites']; HERE = os.path.dirname(os.path.abspath(__file__)); TOP = 1536
rng = np.random.default_rng(11)
im = Image.new('RGBA', (T['w'], T['h']), (0, 0, 0, 0)); old = Image.open(OUT).convert('RGBA'); im.paste(old.crop((0, 0, T['w'], TOP)), (0, 0))
pic = lambda n: Image.open(f'{HERE}/data/museums/{n}.jpg').convert('RGB')
def put(name, a):
    x, y, w, h = SPR[name]; a = a.convert('RGBA'); a = a if a.size == (w, h) else a.resize((w, h), Image.LANCZOS); im.paste(a, (x, y))
size = lambda n: SPR[n][2:]
noise = lambda w, h, s, k=1: np.asarray(Image.fromarray((rng.random((max(2, h // s), max(2, w // s))) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255 * k
arr = lambda a: Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def crop(a, w, h, cx=.5, cy=.5, zoom=1.):
    k = min(a.width / w, a.height / h) / zoom; cw, ch = w * k, h * k; x, y = (a.width - cw) * cx, (a.height - ch) * cy; return a.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((w, h), Image.LANCZOS)

# ---- floors
w, h = size('mfWood'); a = np.zeros((h, w, 3))
for i in range(0, h, 16):
    o = rng.integers(0, 64)
    for j in range(-64, w, 64): x0, x1 = max(0, j + o), max(0, min(w, j + o + 64)); a[i:i + 16, x0:x1] = np.array((168, 122, 76)) * rng.uniform(.84, 1.1); a[i:i + 16, x0:x0 + 1] *= .7
    a[i] *= .75
a *= (1 + (noise(w, h, 4)[..., None] - .5) * .12); put('mfWood', arr(a))
w, h = size('mfMarble'); a = np.zeros((h, w, 3))
for i in range(4):
    for j in range(4): a[i * 64:i * 64 + 64, j * 64:j * 64 + 64] = np.array((206, 198, 184) if (i + j) % 2 else (176, 160, 142)) * rng.uniform(.96, 1.04)
v = np.abs(noise(w, h, 24) - .5) < .02; a[v] *= .88; a[::64] *= .75; a[:, ::64] *= .75; put('mfMarble', arr(a))
w, h = size('mfDark'); a = np.ones((h, w, 3)) * (34, 38, 58) * (1 + (rng.random((h, w, 1)) - .5) * .5); put('mfDark', arr(a))
d = ImageDraw.Draw(im); x, y = SPR['mfDark'][:2]
for r in (40, 84, 120): d.ellipse([x + 128 - r, y + 128 - r, x + 128 + r, y + 128 + r], outline=(70, 84, 130), width=2)
w, h = size('mfTile'); a = np.zeros((h, w, 3))
for i in range(0, h, 32):
    for j in range(0, w, 32): a[i:i + 32, j:j + 32] = np.array((62, 84, 92)) * rng.uniform(.85, 1.15)
a[::32] *= .6; a[:, ::32] *= .6; put('mfTile', arr(a))
# ---- ceilings: a laylight of frosted glass; stars
w, h = size('mcGlass'); a = np.ones((h, w, 3)) * (214, 212, 204); a[24:232, 24:232] = (250, 250, 246)
for k in range(24, 236, 26): a[24:232, k:k + 3] = (170, 168, 160); a[k:k + 3, 24:232] = (170, 168, 160)
put('mcGlass', arr(a))
w, h = size('mcStars'); a = np.ones((h, w, 3)) * (12, 15, 34) + noise(w, h, 40)[..., None] * (14, 12, 30)
for _ in range(240): j, i = rng.integers(1, w - 2), rng.integers(1, h - 2); b = rng.random() ** 2; a[i, j] = 120 + 135 * b; a[i + (b > .7), j + (b > .7)] = 120 + 135 * b
put('mcStars', arr(a))
# ---- walls, 512 x 96 for a room 18 m long
def wall(name, base, skirt, rail=None, tone=.05):
    w, h = size(name); a = np.ones((h, w, 3)) * base * (1 + (noise(w, h, 9)[..., None] - .5) * tone); a[-7:] = skirt; a[-8] = np.array(skirt) * .6; a[:4] = np.minimum(255, np.array(base) * 1.14); a[4] = np.array(base) * .7
    if rail: a[rail:rail + 2] = np.array(base) * .72
    return a
put('mwPale', arr(wall('mwPale', (196, 194, 186), (120, 104, 84))))
a = wall('mwRed', (116, 42, 44), (92, 62, 38), 62, .1)
for j in range(0, 512, 16):
    for i in range(10, 60, 12): a[i:i + 5, (j + (i // 12 % 2) * 8) % 512:(j + (i // 12 % 2) * 8) % 512 + 4] *= 1.14
put('mwRed', arr(a))
a = wall('mwStone', (204, 196, 178), (150, 138, 118))
for i in range(12, 88, 19): a[i] *= .82
for k, i in enumerate(range(12, 88, 19)): a[i:i + 19, (k % 2) * 21::42] *= .88
a[6:11, ::8] *= .7; put('mwStone', arr(a))
a = wall('mwNight', (24, 28, 54), (60, 66, 96))
for _ in range(260): a[rng.integers(6, 84), rng.integers(0, 512)] = rng.uniform(120, 255)
a[60:62] = (70, 120, 190); put('mwNight', arr(a))
a = wall('mwSea', (22, 66, 86), (16, 34, 44), None, .3); a[18:20] = (90, 170, 180); put('mwSea', arr(a))
# ---- the paintings in their frames
for n in T['paintings']:
    w, h = size('art_' + n); a = Image.new('RGB', (w, h), (150, 112, 48)); d = ImageDraw.Draw(a); d.rectangle([1, 1, w - 2, h - 2], outline=(222, 184, 98)); d.rectangle([4, 4, w - 5, h - 5], outline=(92, 62, 24), width=2)
    p = pic(n); a.paste(ImageOps.fit(p, (w - 14, h - 14), Image.LANCZOS), (7, 7)); put('art_' + n, a)
# ---- dioramas: the animals behind glass, a dark frame, a lit front
for n, cx, cy, z in (('bison', .5, .5, 1), ('elk', .4, .6, 1.1), ('bear', .5, .6, 1.5), ('zebra', .5, .5, 1), ('gorilla', .5, .4, 1)):
    w, h = size('dio_' + n); a = Image.new('RGB', (w, h), (38, 28, 20)); a.paste(ImageEnhance.Color(ImageEnhance.Brightness(crop(pic(n), w - 20, h - 24, cx, cy, z)).enhance(1.06)).enhance(1.12), (10, 8)); d = ImageDraw.Draw(a); d.rectangle([w // 2 - 30, h - 13, w // 2 + 30, h - 5], fill=(196, 164, 92)); put('dio_' + n, a)
# ---- the tanks: water behind glass
for n, s, cx, cy, z in (('Reef', 'reef', .5, .8, 1.05), ('Reef2', 'reef2', .5, .7, 1), ('Turtle', 'turtle', .5, .5, 1), ('Shark', 'shark', .5, .3, 1.35), ('Jelly', 'jelly', .4, .6, 1), ('Jelly2', 'jelly2', .5, .5, 1), ('Beluga', 'beluga', .5, .5, 1)):
    w, h = size('tk' + n); a = np.asarray(ImageEnhance.Color(crop(pic(s), w, h, cx, cy, z)).enhance(1.15), float).copy(); a *= np.linspace(1.25, .85, h)[:, None, None]; a[:2] = (190, 235, 240); a[-5:] = (20, 26, 30); put('tk' + n, arr(a))
# ---- space
for n, s, cx, cy, z in (('Nebula', 'nebula', .5, .3, 1.1), ('Galaxy', 'galaxy', .5, .5, 1), ('Saturn', 'saturn', .5, .5, 1.05), ('Lander', 'lander', .7, .45, 1)): w, h = size('sp' + n); put('sp' + n, crop(pic(s), w, h, cx, cy, z))
p = pic('milky'); w, h = size('spMilky'); a = np.asarray(p.crop((int(p.width * .14), int(p.height * .16), int(p.width * .86), int(p.height * .84))).resize((w, h), Image.LANCZOS), float) * .55
for _ in range(500): a[rng.integers(0, h), rng.integers(0, w)] = rng.uniform(140, 255)
put('spMilky', arr(a))
for n in ('earth', 'jupiter'): put('pl_' + n, pic(n).resize(size('pl_' + n), Image.LANCZOS))
w, h = size('pl_mars'); a = np.array((186, 96, 56)) * (.72 + noise(w, h, 22)[..., None] * .4 + noise(w, h, 7)[..., None] * .16); a[:7] = (236, 226, 216); a[-5:] = (228, 214, 204); put('pl_mars', arr(a))
m = pic('moon'); k = m.width; m = m.crop((int(k * .22), int(m.height * .22), int(k * .78), int(m.height * .78))); w, h = size('pl_moon'); a = Image.new('RGB', (w, h)); a.paste(m.resize((w // 2, h)), (0, 0)); a.paste(ImageOps.mirror(m).resize((w // 2, h)), (w // 2, 0)); put('pl_moon', a)
w, h = size('pl_sun'); a = np.array((255, 190, 70)) * (.86 + noise(w, h, 10)[..., None] * .3); put('pl_sun', arr(a))
# ---- bone, hide, foil, water
w, h = size('bone'); yy, xx = np.mgrid[0:h, 0:w]; a = np.array((214, 196, 160)) * (.8 + .2 * np.sin(yy / h * math.pi))[..., None] * (1 + (noise(w, h, 6)[..., None] - .5) * .22); a[:, :4] *= .62; a[:, -4:] *= .62; put('bone', arr(a))
w, h = size('spines'); a = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(a)
for j in (4, 25, 46): d.polygon([(j, h), (j + 3, 4), (j + 10, 0), (j + 13, h)], fill=(206, 186, 150, 255)); d.line([(j + 3, 6), (j + 2, h)], fill=(140, 118, 88, 255), width=2)
put('spines', a)
def skull(name, outline, holes, teeth, lines=()):
    w, h = size(name); a = Image.new('RGBA', (w * 4, h * 4), (0, 0, 0, 0)); d = ImageDraw.Draw(a); s = lambda p: [(x * w * 4, y * h * 4) for x, y in p]
    d.polygon(s(outline), fill=(216, 198, 162, 255)); d.line(s(outline + outline[:1]), fill=(138, 116, 84, 255), width=7)
    for q in holes: d.polygon(s(q), fill=(0, 0, 0, 0)); d.line(s(q + q[:1]), fill=(128, 106, 76, 255), width=6)
    for x, y, l, r in teeth: d.polygon(s([(x - .016, y), (x + .016, y), (x + r, y + l)]), fill=(240, 232, 210, 255), outline=(150, 128, 96, 255))
    for q in lines: d.line(s(q), fill=(156, 132, 98, 255), width=6)
    a = a.resize((w, h), Image.LANCZOS); b = np.asarray(a).copy(); b[..., :3] = np.where(b[..., 3:] > 0, b[..., :3], (190, 170, 134)); put(name, Image.fromarray(b))
# (they look to the right)
skull('skullRex', [(.02, .3), (.2, .06), (.42, .04), (.72, .14), (.95, .28), (.99, .46), (.6, .52), (.3, .56), (.98, .72), (.96, .84), (.5, .9), (.12, .74), (.06, .5)],
      [[(.3, .14), (.4, .13), (.42, .3), (.34, .36)], [(.5, .2), (.66, .24), (.68, .38), (.5, .4)], [(.12, .22), (.22, .2), (.22, .42), (.12, .42)], [(.83, .27), (.9, .3), (.88, .36), (.82, .34)]],
      [(.44 + .075 * i, .52 - .004 * i, .13 - .03 * (i % 2), -.012) for i in range(8)] + [(.5 + .075 * i, .69 + .012 * i, -.09, -.01) for i in range(6)])
skull('skullTrike', [(.0, .3), (.08, .04), (.3, .0), (.42, .2), (.56, .3), (.86, .5), (.98, .74), (.9, .94), (.8, .84), (.5, .92), (.3, .78), (.1, .66)],
      [[(.5, .36), (.58, .4), (.56, .5), (.48, .48)], [(.8, .58), (.88, .64), (.86, .74), (.78, .7)]], [(.5 + .05 * i, .78, .06, 0) for i in range(5)], [[(.08, .1), (.36, .5)], [(.02, .32), (.34, .58)], [(.2, .04), (.4, .4)]])
w, h = size('hide'); a = np.array((112, 102, 92)) * (.74 + noise(w, h, 9)[..., None] * .3 + noise(w, h, 3)[..., None] * .2); a[::9] *= .86; put('hide', arr(a))
w, h = size('foil'); a = np.array((228, 170, 66)) * (.6 + noise(w, h, 7)[..., None] * .75); put('foil', arr(a))
w, h = size('water'); n = np.abs(noise(w, h, 14) - .5) + np.abs(noise(w, h, 8) - .5); a = np.array((34, 140, 168)) + np.where(n < .12, 1, 0)[..., None] * (90, 80, 70); put('water', arr(a))
w, h = size('beluga'); a = np.ones((h, w, 3)) * (232, 238, 240) * (1 + (noise(w, h, 12)[..., None] - .5) * .08); put('beluga', arr(a))
im.save(OUT, quality=84, method=6, alpha_quality=90, exact=True); print(im.size, os.path.getsize(OUT))
