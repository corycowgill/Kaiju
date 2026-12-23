"""The smoke, dust and fire picture sheets (assets/vfx/smoke_plume_8x8, dust_burst_8x8, fire_loop_8x8). Smoke and dust: 64 frames of a puff that billows up, thins
and is torn away, worked out as a cloud with light falling through it. (The sheets they replace were one hard-edged ball,
the same outline for forty frames: a rocket's trail was a string of cotton balls.)
    python tools/vfx_smoke.py [fire] [preview.png]"""
import sys, numpy as np
from pathlib import Path
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'vfx'
N, W, D = 128, 128, 72

def noise(seed, power):
    """A tileable volume of cloud noise, 0..1, even in its values."""
    r = np.random.default_rng(seed); f = np.fft.fftn(r.standard_normal((N, N, N)))
    k = np.sqrt(sum(np.meshgrid(*[np.fft.fftfreq(N) * N] * 3, indexing='ij')[i] ** 2 for i in range(3))); k[0, 0, 0] = 1
    f *= k ** -power; f[0, 0, 0] = 0
    v = np.real(np.fft.ifftn(f)); o = np.empty(v.size); o[np.argsort(v.ravel())] = np.linspace(0, 1, v.size)
    return o.reshape(v.shape).astype(np.float32)

def sheet(name, seed, lumps, squash, dark, light, tear):
    big, fine = noise(seed, 2.3), noise(seed + 1, 1.75); rng = np.random.default_rng(seed + 2)
    y, x, z = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, W), np.linspace(-0.8, 0.8, D), indexing='ij') # (y down)
    at = lambda v, s, dx, dy, dz: map_coordinates(v, [((y * s + dy) * N * .5) % N, ((x * s + dx) * N * .5) % N, ((z * s + dz) * N * .5) % N], order=1, mode='wrap')
    # a few billows, not one ball: each its own place, size and moment
    c = [(rng.uniform(-.4, .4), rng.uniform(-.25, .32), rng.uniform(-.25, .25), rng.uniform(.36, .58), rng.uniform(0, .16)) for _ in range(lumps)]
    im = Image.new('RGBA', (W * 8, W * 8)); L0 = None
    for i in range(64):
        t = i / 63; g = 1 - (1 - t) ** 2.6
        wx, wy = (at(big, .8, 1.7, t * .35, .3) - .5) * .55, (at(big, .8, .2, t * .45 + .6, .9) - .5) * .55
        body = np.full_like(x, -1.5)
        for cx, cy, cz, r, t0 in c:
            gg = np.clip((g - t0 * .5) / (1 - t0 * .5), 0, 1); R = r * (.42 + .86 * gg)
            q = ((x + wx - cx * (.45 + gg * .75)) ** 2 + ((y + wy - cy * (.4 + gg * .6) + t * .16) / squash) ** 2 + ((z - cz * gg) * 1.1) ** 2) / (R * R)
            body = np.maximum(body, 1 - q)
        n = at(fine, 1.15 - .25 * t, 0, t * .5, t * .12) * .62 + at(fine, 2.5 - .5 * t, .4, t * .8, .1) * .38
        d = np.clip(body * 1.55 + .1 + (n - .5) * (1.9 + tear * t) * np.clip(1.15 + body * .9, 0, 1) - 1.35 * t ** 2.1, 0, 1)
        fade = np.clip((1.02 - np.sqrt(x * x + y * y)) * 5, 0, 1)  # (never as far as its frame's edge)
        d = d * fade * min(1, t * 14 + .25) * (1 - t ** 3)
        # light from above and a little from the front, and what the cloud lets through
        s = gaussian_filter(d, 1.2); up = np.cumsum(s, axis=0) * 2 / W; near = np.cumsum(s, axis=2) * 1.6 / D
        lit = np.exp(-up * 4.6 - near * .8) * .8 + np.exp(-near * 2.6) * .2
        a = 1 - np.exp(-d * 17 / D * (1.05 - .35 * t)); T = np.cumprod(1 - a, axis=2); T = np.concatenate([np.ones_like(T[:, :, :1]), T[:, :, :-1]], axis=2)
        alpha = 1 - np.prod(1 - a, axis=2); v = (T * a * lit).sum(2) / np.maximum(alpha, 1e-4)
        v = np.clip(v * 1.25, 0, 1)[..., None]; col = np.array(dark) * (1 - v) + np.array(light) * v
        px = np.concatenate([col, np.clip(alpha, 0, 1)[..., None]], axis=2); im.paste(Image.fromarray((np.clip(px, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'), ((i % 8) * W, (i // 8) * W))
    im.save(OUT / f'{name}@1k.webp', quality=88, method=6); im.resize((512, 512), Image.LANCZOS).save(OUT / f'{name}@512.webp', quality=86, method=6)
    return im
def fire(name, seed):
    """A burning fire, 64 frames that loop: tongues that rise, thin and break off, white-hot at the seat. (The one before was
    a flat-bottomed block of flame, the same all over.)"""
    big, fine = noise(seed, 2.1), noise(seed + 1, 1.6); im = Image.new('RGBA', (W * 8, W * 8)); S = W * 2
    y, x = np.meshgrid(1 - (np.arange(S) + .5) / S, (np.arange(S) + .5) / S * 2 - 1, indexing='ij') # (y up from the seat)
    ramp = np.array([[0, .25, .03, .01], [.18, .62, .10, .015], [.42, .95, .34, .04], [.66, 1, .68, .16], [.86, 1, .90, .46], [1, 1, .98, .80]])
    for i in range(64):
        t = i / 64; c, s = .18 * np.cos(t * 2 * np.pi), .18 * np.sin(t * 2 * np.pi)
        at = lambda v, sx, sy, up, ox: map_coordinates(v, [((y * sy - t * up) * N) % N, ((x * sx + ox + c * .3) * N) % N, np.full(x.shape, (.5 + s) * N)], order=1, mode='wrap')
        sway = (at(big, .22, .32, 1, .1) - .5) * 1.05 * y ** .8 + (at(fine, .5, .7, 2, .6) - .5) * .2 * y
        n = at(big, .55, .42, 1, .3) * .5 + at(fine, .8, .62, 2, .7) * .32 + at(fine, 1.7, 1.3, 3, .2) * .18
        f = np.zeros_like(x)
        for cx, wide, tall, k in [(0, .52, .97, 1), (-.34, .3, .62, .95), (.33, .32, .7, .95), (.1, .36, .8, 1)]:
            h = np.clip(y / tall, 0, 1); w = wide * (1 - h) ** .78 * (1 - .28 * np.exp(-(h / .12) ** 2)) + .012
            b = 1 - np.abs(x + sway * (1 if cx == 0 else 1.25) - cx) / w
            f = np.maximum(f, k * (b * .95 + (n - .53) * (1.0 + 2.5 * h)) * (h < 1))
        f = np.clip(f, 0, 1.4) * np.clip(y / .05 + .15, 0, 1) * np.clip((1 - np.abs(x)) * 8, 0, 1) * np.clip((1 - y) * 8, 0, 1)
        alpha = np.clip(f * 2.6, 0, 1); alpha = alpha * alpha * (3 - 2 * alpha)
        heat = np.clip(f * 1.0 * (1.12 - .55 * y), 0, 1); col = np.stack([np.interp(heat, ramp[:, 0], ramp[:, j]) for j in (1, 2, 3)], axis=2)
        px = Image.fromarray((np.clip(np.concatenate([col, alpha[..., None] * .97], axis=2), 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').resize((W, W), Image.LANCZOS)
        im.paste(px, ((i % 8) * W, (i // 8) * W))
    im.save(OUT / f'{name}@1k.webp', quality=88, method=6); im.resize((512, 512), Image.LANCZOS).save(OUT / f'{name}@512.webp', quality=86, method=6)
    return im
if 'fire' in sys.argv: # (only the fire)
    a = fire('fire_loop_8x8', 47); o = Image.new('RGB', a.size, (110, 150, 190)); o.paste(a, (0, 0), a); o.save(sys.argv[-1]); sys.exit()
fire('fire_loop_8x8', 47)
a = sheet('smoke_plume_8x8', 11, 5, 1.0, (.13, .125, .13), (.80, .79, .78), .9)
b = sheet('dust_burst_8x8', 29, 6, .72, (.27, .21, .155), (.86, .75, .60), 1.2)
if len(sys.argv) > 1:
    o = Image.new('RGB', (2048, 1024), (110, 150, 190)); o.paste(a, (0, 0), a); o.paste(b, (1024, 0), b); o.save(sys.argv[1])
