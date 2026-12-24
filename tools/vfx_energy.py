"""The energy picture sheets (assets/vfx): explosion_fireball_8x8, energy_burst_8x8, energy_wisp_8x8, water_splash_8x8, arc_strip_1x8; the foot of fire_loop_8x8.
Every one is worked out here, frame by frame; nothing is downloaded.
  explosion    64 frames of a fireball: fire seen through the cracks of its own smoke, cooling from the outside in, torn away
  burst        64 frames of a flash: tapered spikes thrown out of a ragged white heart that is gone before they let go (grey: the
               shader colours it, deep at its edge and white in its heart)
  wisp         64 frames, looping, of curling strands of light with nothing square about them (grey, coloured the same way)
  splash       64 frames of water thrown up and falling back: sheets that tear into drops (pale, tinted lightly)
  water        the skin of a wave: matter_water_color and _normal, Brineveil's tile (loaded with him, not at start)
  flame        the film of real fire there was, with a ragged foot in place of a straight cut (reads the old sheet from git)
  arc          8 bolts, a row each: a kinked trunk with forks that thin out (grey)
    python tools/vfx_energy.py [explosion burst wisp splash water flame arc] [--preview file.png]"""
import sys, numpy as np
from pathlib import Path
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'vfx'
N, W = 128, 128
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def noise(seed, power, dims=3):
    """A tileable field of cloud noise, 0..1, even in its values."""
    r = np.random.default_rng(seed); f = np.fft.fftn(r.standard_normal((N,) * dims))
    k = np.sqrt(sum(g ** 2 for g in np.meshgrid(*[np.fft.fftfreq(N) * N] * dims, indexing='ij'))); k.flat[0] = 1
    f *= k ** -power; f.flat[0] = 0
    v = np.real(np.fft.ifftn(f)); o = np.empty(v.size); o[np.argsort(v.ravel())] = np.linspace(0, 1, v.size)
    return o.reshape(v.shape).astype(np.float32)

def put(im, i, rgba):
    im.paste(Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'), ((i % 8) * W, (i // 8) * W))
def save(im, name):
    for suffix, px in (('@1k', 1024), ('@512', 512)):
        # (written beside it and put in its place at once: other copies of the game may share the old file, or be loading it)
        f = OUT / f'{name}{suffix}.webp'; t = f.with_suffix('.tmp'); (im if px == im.width else im.resize((px, px), Image.LANCZOS)).save(t, 'WEBP', quality=88 if px > 600 else 86, method=6); t.replace(f)
    return im
def small(a, k=2):
    """k x k pixels to one."""
    h, w = a.shape[:2]; return a.reshape(h // k, k, w // k, k, -1).mean((1, 3))

FIRE = np.array([[0, 0, 0, 0], [.16, .30, .03, .008], [.36, .86, .20, .02], [.58, 1.0, .50, .07], [.78, 1.0, .80, .30], [1, 1.0, .97, .82]])
def explosion():
    D = 64; big, fine = noise(5, 2.2), noise(6, 1.7); rng = np.random.default_rng(9)
    y, x, z = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, W), np.linspace(-.85, .85, D), indexing='ij') # (y down)
    at = lambda v, s, dx, dy, dz: map_coordinates(v, [((y * s + dy) * N * .5) % N, ((x * s + dx) * N * .5) % N, ((z * s + dz) * N * .5) % N], order=1, mode='wrap')
    lobes = []
    for i in range(11): # (thrown every way, a little more up than down, no two alike)
        a = i * 2.399 + rng.uniform(-.3, .3); u = rng.uniform(-.75, .95); s = np.sqrt(1 - u * u) if abs(u) < 1 else 0
        lobes.append((np.cos(a) * s, -u, np.sin(a) * s, rng.uniform(.24, .46), rng.uniform(.24, .36), rng.uniform(0, .10)))
    im = Image.new('RGBA', (W * 8, W * 8))
    for i in range(64):
        t = i / 63; g = 1 - (1 - t) ** 3.4
        wx, wy, wz = (at(big, .85, 1.7, .3 + t * .2, .3) - .5) * .5, (at(big, .85, .2, t * .35 + .6, .9) - .5) * .5, (at(big, .85, .9, .1, .5) - .5) * .4
        body = 1 - ((x + wx) ** 2 + (y + wy + t * .10) ** 2 + (z + wz) ** 2) / (.16 + .50 * g) ** 2
        for cx, cy, cz, r, far, t0 in lobes:
            gg = np.clip((g - t0) / (1 - t0), 0, 1); R = r * (.22 + .72 * gg); f = far * (.25 + 1.25 * gg)
            body = np.maximum(body, 1 - ((x + wx - cx * f) ** 2 + (y + wy - cy * f + t * .12) ** 2 + (z + wz - cz * f) ** 2) / (R * R))
        n = at(fine, .95 - .2 * t, .1, t * .45, t * .1) * .6 + at(fine, 2.3 - .6 * t, .4, t * .7, .2) * .4
        ball = 1 - (x * x + (y + t * .10) ** 2 + (z * 1.1) ** 2) / (.30 + .60 * g) ** 2 # (never past a round, ragged outline: it filled its picture to the corners)
        body = np.minimum(body, ball * 1.5 + (at(big, 1.3, .9, t * .3, .6) - .5) * 1.5 + .10)
        d = np.clip(body * 1.9 + .10 + (n - .5) * (1.9 + 1.4 * t) * np.clip(1.2 + body, 0, 1) - 1.75 * max(0, t - .22) ** 1.5, 0, 1)
        d *= np.clip((1.0 - np.sqrt(x * x + y * y)) * 6, 0, 1) * (1 - sm(.80, 1, t))
        # how hot it is: through and through at first, then only down in its cracks and its heart
        heat = np.clip(1.5 - 2.7 * t ** .62 + (.56 - n * .55 - at(fine, 1.6, .7, t * .5 + .2, .4) * .45) * (1.0 + 1.5 * min(1, t * 3)) + np.clip(body, 0, 1) * .42, 0, 1.15) * (1 - sm(.42, .72, t))
        glow = np.stack([np.interp(heat, FIRE[:, 0], FIRE[:, j]) for j in (1, 2, 3)], axis=3)
        s = gaussian_filter(d, 1.0); up = np.cumsum(s, axis=0) * 2 / W; near = np.cumsum(s, axis=2) * 1.7 / D
        lit = np.exp(-up * 4.2 - near * .7) * .75 + np.exp(-near * 2.4) * .25
        a = 1 - np.exp(-d * (22 - 8 * t) / D); T = np.cumprod(1 - a, axis=2); T = np.concatenate([np.ones_like(T[:, :, :1]), T[:, :, :-1]], axis=2)
        soot = np.array([.40, .365, .34]) * lit[..., None] + np.array([.055, .045, .04])
        near_fire = gaussian_filter(heat * d, (5, 5, 3))[..., None] * np.array([1.0, .33, .06]) * 1.1 # (its smoke takes the light of the fire beside it)
        k = np.clip(heat * 1.5, 0, 1)[..., None]
        col = (soot + near_fire) * (1 - k) + glow * 1.25 * k
        alpha = 1 - np.prod(1 - a, axis=2); rgb = ((T * a)[..., None] * col).sum(2) / np.maximum(alpha, 1e-4)[..., None]
        put(im, i, np.concatenate([rgb, np.clip(alpha * 1.06, 0, 1)[..., None]], axis=2))
    return save(im, 'explosion_fireball_8x8')

def burst():
    S = W * 2; rng = np.random.default_rng(21); fine = noise(31, 1.7, 2)
    y, x = np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S * 2 - 1, indexing='ij'); r = np.hypot(x, y); th = np.arctan2(y, x)
    K = 26; spikes = [((i + rng.uniform(-.42, .42)) / K * 2 * np.pi - np.pi, rng.uniform(.42, 1.0) ** (1 if i % 3 else .35), rng.uniform(.5, 1.25) * (1.7 if i % 5 == 0 else 1), rng.uniform(0, .12)) for i in range(K)]
    spikes += [(rng.uniform(-np.pi, np.pi), rng.uniform(.22, .55), rng.uniform(.28, .5), rng.uniform(0, .10)) for _ in range(30)] # (and small thin ones between)
    pol = lambda s, dr: map_coordinates(fine, [((r * s - dr) * N) % N, (th / (2 * np.pi) * N) % N], order=1, mode='wrap')
    teeth = (np.abs(np.sin(th * 5.5 + 1)) * .5 + np.abs(np.sin(th * 8.5 + 2.4)) * .3 + np.abs(np.sin(th * 14.5)) * .2) ** 1.6
    im = Image.new('RGBA', (W * 8, W * 8))
    for i in range(64):
        t = i / 63; e = 1 - (1 - t) ** 2.8; I = np.zeros_like(r)
        # the heart: a ragged star of white, never a ball, gone before the spikes have left it (alone among them it was a ball on a string)
        heart = (.20 * sm(-.06, .07, t) + .07) * (1 - sm(.08, .46, t)); I = np.maximum(I, 1.5 * np.exp(-(r / np.maximum(1e-3, heart * (.42 + 1.25 * teeth + .35 * pol(.5, t * .3)))) ** 2.0) * (1 - sm(.30, .46, t)))
        for a, far, wide, t0 in spikes:
            g = np.clip((e + .16 - t0) / (1.16 - t0), 0, 1); d = np.angle(np.exp(1j * (th - a))); across, along = r * np.sin(np.clip(d, -1.5, 1.5)), np.where(np.abs(d) < 1.5, r * np.cos(d), -1)
            head = .96 * far * g; loose = sm(.26, .95, t); tail = head * loose * .92; span = max(1e-3, head - tail); u = (along - tail) / span; k = sm(.16, .50, t); v = np.clip(u, 0, 1)
            w = .034 * wide * (1 - .55 * t) * ((1 - k) * 1.35 * (1 - v) ** .85 + k * v ** .55 * np.clip((1 - v) * 1.6, 0, 1) ** .8) + 1e-4 # (a blade out of the heart; let go, thin where it comes from and fullest near its point)
            I = np.maximum(I, (np.exp(-(across / w) ** 2) * 1.15 + .26 * np.exp(-(across / (w * 3.0)) ** 2)) * ((u > 0) & (u < 1)) * (1 - sm(.55, .98, t)) * (.72 + .5 * pol(1.2, t * 1.5)))
        I += .17 * np.exp(-(r / (.20 + .45 * e)) ** 2) * (1 - sm(.06, .5, t)) * (.3 + 1.2 * pol(1, t))
        I = np.clip(I, 0, 1) * np.clip((1 - r) * 14, 0, 1); px = small(np.stack([I, I, I, np.clip(I * 1.7, 0, 1)], axis=2)); put(im, i, px)
    return save(im, 'energy_burst_8x8')

def wisp():
    S = W * 2; big, mid = noise(41, 2.9), noise(42, 2.35)
    y, x = np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S * 2 - 1, indexing='ij'); r0, th = np.hypot(x, y), np.arctan2(y, x)
    im = Image.new('RGBA', (W * 8, W * 8)); ridge = lambda v, p: np.clip(1 - np.abs(2 * v - 1), 0, 1) ** p
    for i in range(64):
        p = i / 64 * 2 * np.pi; c, s = np.cos(p), np.sin(p)
        # (a slow loop through the noise, looked up along a spiral: its strands are drawn round the middle as they leave it)
        tw = th + 1.5 * r0 ** .8; X, Y = np.cos(tw) * r0, np.sin(tw) * r0
        at = lambda v, k, ox, oy, m: map_coordinates(v, [((Y * k + oy + .13 * m * s) * N * .5) % N, ((X * k + ox + .13 * m * c) * N * .5) % N, np.full(x.shape, (.5 + .11 * m * s) * N) % N], order=1, mode='wrap')
        wx, wy = (at(big, .8, .1, .3, 1) - .5) * .85, (at(big, .8, .7, .9, 1) - .5) * .85; X, Y = X + wx, Y + wy
        thick, thin, more = ridge(at(big, .85, .2, .5, 1), 7), ridge(at(mid, .95, .6, .1, 1.4), 9), ridge(at(big, 1.45, .75, .35, 1.2), 8)
        r = r0 + (at(big, 1.0, .4, .2, 1.3) - .5) * .55; body = 1 - sm(.10, .88, r)
        # (made of its strands: light only where they cross and in a small heart. It was white over a third of itself, a cut-out)
        gaps = .35 + .65 * at(mid, .7, .35, .85, 1); I = body * .20 * gaps + (thick * .62 + more * .50) * body ** .75 + thin * body ** .6 * .36 + .30 * body ** 9
        I = np.sqrt(np.clip(I, 0, 1) * np.clip((1 - np.maximum(np.abs(x), np.abs(y))) * 8, 0, 1)) # (the card reads the sheet as light, not as paint: its half tones would come out dark)
        put(im, i, small(np.stack([I, I, I, np.clip(I * 1.8 - .10, 0, 1)], axis=2)))
    return save(im, 'energy_wisp_8x8')

def splash():
    S = W * 2; rng = np.random.default_rng(78); f2 = noise(51, 2.2, 2); K = 13
    # a crown: tongues of water thrown up and out, each a string of water thinning toward its tip and breaking into drops
    ta = np.linspace(-1, 1, K) + rng.uniform(-.06, .06, K); tv = (1.02 - .42 * ta ** 2) * rng.uniform(.72, 1.0, K); M = 420
    k = np.repeat(np.arange(K), M); q = np.tile(np.linspace(0, 1, M), K) # (q: from its foot to its tip)
    lean = ta[k] * .66; v0 = tv[k] * (.30 + .70 * q ** .8) * 2.30; bend = rng.uniform(-.10, .10, K)[k]; loose = np.clip(q * 1.15 - .35, 0, 1) * rng.random(K * M) ** 1.3
    vx = lean * (.35 + .75 * q) + bend * np.sin(q * 5) + rng.normal(0, .15, K * M) * loose; vy = v0 + rng.normal(0, .20, K * M) * loose; t0 = .10 * (1 - q) + .03 * rng.random(K)[k]
    sz = (3.9 * (1 - q) ** .55 + 1.1) * rng.uniform(.6, 1.15, K * M) * np.where(loose > .45, .62, 1)
    im = Image.new('RGBA', (W * 8, W * 8)); G = 3.0; yy, xx = np.meshgrid(np.arange(S), np.arange(S), indexing='ij'); u, v = (xx + .5) / S * 2 - 1, 1 - (yy + .5) / S
    for i in range(64):
        t = i / 63 * 1.36; age = np.clip(t - t0, 0, None); px = vx * age * (1 - .12 * age); py = vy * age - .5 * G * age * age + .02; F = np.zeros((S, S))
        on = (t > t0) & (py > 0) & (py < .985) & (np.abs(px) < .97); ix, iy = ((px + 1) * .5 * S).astype(int), ((1 - py) * S).astype(int); keep = rng.random(K * M) # (its strings give out as they stretch)
        on &= keep > sm(.35, 1.2, age) * .80; z = sz * (1 - .30 * t)
        for lo, hi, sig in ((0, 1.5, 1.05), (1.5, 2.6, 1.8), (2.6, 9, 3.0)):
            m = on & (z >= lo) & (z < hi); g = np.zeros((S, S)); np.add.at(g, (np.clip(iy[m], 0, S - 1), np.clip(ix[m], 0, S - 1)), 1); F += np.minimum(gaussian_filter(g, (sig * 1.5, sig)) * sig * sig * 5.0, 2.2)
        web = np.minimum(gaussian_filter(F, (6, 5)), 1.0) * (1 - sm(.25, .80, t)); n = map_coordinates(f2, [((v * .9 + t * .5) * N) % N, ((u * .8 + .3) * N) % N], order=1, mode='wrap')
        A = np.clip(F * .95 + web * sm(.38, .75, n) * .75 - .10, 0, None); a = 1 - np.exp(-A * 1.5)
        h = gaussian_filter(np.minimum(A, 2.4), 1.3); gy, gx = np.gradient(h); L = np.clip((gx * .5 + gy * .85) * 2.6, -1, 1) # (lit from above and one side)
        lum = np.clip(.60 + .34 * L + .20 * np.exp(-A * 1.8) + .10 * v, .18, 1); foam = np.exp(-((v - .04) / .10) ** 2) * np.clip(1 - np.abs(u) / (.28 + .36 * sm(0, .7, t)), 0, 1) * (.35 + .9 * n) * sm(0, .08, t) * (1 - sm(.7, 1.3, t))
        mist = np.exp(-(u / (.28 + .24 * t)) ** 2) * (1 - sm(.10 + .25 * t, .45 + .30 * t, v + (n - .5) * .55)) * sm(.08, .45, t) * (1 - sm(.8, 1.34, t)) * .36 * n * 1.4
        al = 1 - (1 - a) * (1 - np.clip(foam, 0, .9)) * (1 - mist); al = np.clip(al, 0, 1) * (1 - sm(1.10, 1.36, t)) * np.clip((1 - np.abs(u)) * 9, 0, 1) * np.clip((1 - v) * 9, 0, 1) * sm(0, .05 + .11 * np.clip(np.abs(u) * 1.5 + n * .5, 0, 1), v); # (its foot is rounded off, ragged: thrown through the air, any way up, a straight cut showed)
        lum = np.clip(lum + foam * .5, 0, 1)
        put(im, i, small(np.stack([lum * .90, lum * .97, np.clip(lum * 1.04, 0, 1), al], axis=2)))
    return save(im, 'water_splash_8x8')

def water():
    """The skin of a body of water (kaijuPowers.js: WATER): deep and streaked with foam up its back (v 0 .. .42), white and full of
    holes along its crest (.. .64), light coming through its hollow face (.. .88), foam at its foot. Its left and right edges meet."""
    S = 1024; rng = np.random.default_rng(64); y, x = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); n1, n2 = noise(61, 2.1, 2), noise(62, 1.5, 2)
    at = lambda f, kx, ky, ox=0., oy=0.: map_coordinates(f, [((y * ky + oy) * N) % N, ((x * kx + ox) * N) % N], order=1, mode='wrap')
    wx, wy = (at(n1, 1, 1) - .5) * .10, (at(n1, 1, 1, .4, .7) - .5) * .10
    def lace(cx, cy, k): # (the walls between round holes: foam drawn out by the water under it)
        P = rng.random((cy, cx, 2)); gx, gy = (x + wx * k) * cx, (y + wy * k) * cy; ix, iy = np.floor(gx).astype(int), np.floor(gy).astype(int); a = np.full((S, S), 9.); b = np.full((S, S), 9.)
        for j in (-1, 0, 1):
            for i in (-1, 0, 1):
                q = P[(iy + j) % cy, (ix + i) % cx]; d = np.hypot(ix + i + q[..., 0] - gx, iy + j + q[..., 1] - gy); lo = np.minimum(a, d); b = np.minimum(np.maximum(a, d), b); a = lo
        return b - a
    big, small_ = lace(9, 7, 1.), lace(23, 17, 1.6)
    v = y; much = np.interp(v, [0, .10, .30, .42, .47, .60, .65, .72, .84, .90, 1], [.06, .12, .26, .66, 1.02, .98, .55, .16, .20, .80, .95]) # how much of it is foam
    patch = at(n1, 2, 2, .2, .1) * .62 + at(n2, 3, 3) * .38; w = np.clip(much * 1.25 + (patch - .55) * .95, 0, 1.4)
    foam = np.maximum(1 - sm(.0, .40, big / np.maximum(w, .02) * .42), (1 - sm(.0, .42, small_ / np.maximum(w - .16, .02) * .36)) * .92); foam = np.clip(np.maximum(foam, sm(.86, 1.18, w + (at(n2, 7, 7) - .5) * .35)), 0, 1) * sm(.03, .22, w)
    streak = at(n2, 9, 1.1, .1, .3); fine = at(n2, 26, 3.2, .6, .2) # (it runs along v)
    deep, teal, thin, white = [np.array(c) for c in ([.007, .062, .115], [.018, .215, .285], [.075, .50, .55], [.80, .91, .95])]
    t = np.interp(v, [0, .42, .5, .66, .70, .88, 1], [.05, .85, 1.0, 1.75, 1.95, .9, .5]); t = np.clip(t + (streak - .5) * .75 + (at(n1, 2, 2, .5, .5) - .5) * .5, 0, 2)[..., None]
    body = np.where(t < 1, deep + (teal - deep) * t, teal + (thin - teal) * (t - 1)) * (.80 + .45 * fine[..., None]); k = (foam * (.62 + .38 * sm(.25, .7, at(n2, 8, 8)) * (.7 + .3 * at(n2, 21, 21))))[..., None]
    lin = body * (1 - k) + white * k; rgb = np.where(lin < .0031, lin * 12.92, 1.055 * np.clip(lin, 0, 1) ** (1 / 2.4) - .055)
    h = gaussian_filter(foam, 2.2, mode='wrap') * 3.2 + gaussian_filter(streak, 1.5, mode='wrap') * 2.6 * (1 - .85 * gaussian_filter(foam, 9, mode='wrap')) + at(n2, 5, 5, .3, .8) * 2.0 * foam + at(n1, 3, 3) * 3.0; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2.2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2.2; gy[[0, 1, -2, -1]] = 0; nn = np.dstack([-gx, gy, np.ones_like(h)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    made = []
    for name, a in (('matter_water_color', rgb), ('matter_water_normal', nn * .5 + .5)):
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGB'); made.append(im)
        for suffix, px in (('@1k', 1024), ('@512', 512)):
            f = OUT / f'{name}{suffix}.webp'; f.unlink(missing_ok=True); (im if px == S else im.resize((px, px), Image.LANCZOS)).save(f, quality=80 if 'color' in name else 54, method=6)
    o = Image.new('RGBA', (S, S)); o.paste(made[0].resize((S // 2, S // 2)), (0, 0)); o.paste(made[1].resize((S // 2, S // 2)), (S // 2, 0)); return o

def arc():
    H, L, SS = 128, 1024, 2; rng = np.random.default_rng(3); out = np.zeros((H * 8, L), np.float32)
    def path(n, y0, y1, off):
        p = np.array([y0, y1], float); d = off
        while len(p) < n: m = (p[1:] + p[:-1]) / 2 + rng.uniform(-1, 1, len(p) - 1) * d; q = np.empty(len(p) * 2 - 1); q[::2] = p; q[1::2] = m; p = q; d *= .60
        return p
    X = (np.arange(L * SS) + .5) / SS; Y = (np.arange(H * SS) + .5)[:, None] / SS
    for row in range(8):
        I = np.zeros((H * SS, L * SS), np.float32); trunk = path(129, 64, 64, 17); tx = np.linspace(0, L, 129)
        def draw(xs, ys, w0, w1, k):
            yc = np.interp(X, xs, ys, left=-999, right=-999); u = np.clip((X - xs[0]) / (xs[-1] - xs[0]), 0, 1); w = (w0 + (w1 - w0) * u) * (.75 + .5 * np.interp(X, xs, rng.random(len(xs)))); slope = np.sqrt(1 + np.gradient(np.interp(X, xs, ys), X) ** 2) # (taken past its ends too: measured against nothing there, every fork began and ended in an upright tick)
            d = np.abs(Y - yc[None]) / np.minimum(slope, 5)[None]; on = ((X >= xs[0]) & (X <= xs[-1]))[None]
            np.maximum(I, (np.exp(-(d / w[None]) ** 2) * k + .34 * k * np.exp(-d / (w[None] * 3.4 + 1))) * on, out=I)
        draw(tx, trunk, 3.6, 2.7, 1.0)
        if row % 2: draw(tx, trunk * .55 + path(129, 64, 64, 30) * .45, 1.5, 1.2, .62) # (a second strand beside it)
        for _ in range(7):
            i0 = int(rng.integers(6, 100)); n = int(rng.integers(9, 30)); xs = tx[i0:min(129, i0 + n)]; end = trunk[i0] + rng.choice([-1, 1]) * rng.uniform(18, 50)
            if len(xs) < 5: continue
            ys = np.interp(np.linspace(0, 1, len(xs)), np.linspace(0, 1, 33), path(33, trunk[i0], np.clip(end, 6, 122), 11)); draw(xs, ys, 2.1, .7, .82)
        I = np.clip(I, 0, 1) * np.clip(np.minimum(Y, H - Y) / 9, 0, 1); out[row * H:(row + 1) * H] = small(I, SS)[..., 0]
    im = Image.fromarray((np.stack([out, out, out, np.clip(out * 1.6, 0, 1)], axis=2) * 255 + .5).astype(np.uint8), 'RGBA')
    return save(im, 'arc_strip_1x8')

def flame():
    # the fire sheet itself is a film of real flame: only its foot is made here. It was cut off in a straight line: on the ground nobody saw it, but round a kaiju's
    # spines and in the air every tongue ended like a torn-off rag. (taken from the sheet as it was, so that this can be run again)
    import io, subprocess
    im = Image.open(io.BytesIO(subprocess.run(['git', 'show', '71c0f08b0:assets/vfx/fire_loop_8x8@1k.webp'], capture_output=True, check=True).stdout)).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255
    out = a.copy(); f2 = noise(63, 1.9, 2); h = 1 - (np.arange(W) + .5)[:, None] / W; x = (np.arange(W) + .5)[None] / W
    for i in range(64):
        y0, x0 = i // 8 * W, i % 8 * W; t = i / 64 * 2 * np.pi; c = a[y0:y0 + W, x0:x0 + W]; al = c[..., 3]; mass = al[int(W * .8):].sum(0) + 1e-3; mid = (mass * x[0]).sum() / mass.sum(); wide = max(.12, np.sqrt((mass * (x[0] - mid) ** 2).sum() / mass.sum()) * 1.9)
        def n(k, sx, sy): return map_coordinates(f2, np.broadcast_arrays(((h * sy + .04 * np.sin(t) + k) * N) % N, ((x * sx + .12 * np.cos(t) + k) * N) % N), order=1, mode='wrap')
        cut = .055 + .20 * np.clip(np.abs(x - mid) / wide, 0, 1.2) ** 1.7 + (n(.1, .55, .25) - .5) * .22 + (n(.6, 2.6, 1.1) - .5) * .17 # (where its foot is here: lowest in the middle, in licks)
        k = sm(0, .075, h - cut); warm = sm(.0, .27, h - cut); out[y0:y0 + W, x0:x0 + W, 3] = al * k
        for j, d in enumerate((.62, .16, .05)): out[y0:y0 + W, x0:x0 + W, j] = c[..., j] * (d + (1 - d) * warm) # (and it cools to a deep red there, as it does along its other edges)
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
    return save(im, 'fire_loop_8x8')

ALL = dict(explosion=explosion, burst=burst, wisp=wisp, splash=splash, water=water, flame=flame, arc=arc)
if __name__ == '__main__':
    args = sys.argv[1:]; pre = args[args.index('--preview') + 1] if '--preview' in args else None; want = [a for a in args if a in ALL] or list(ALL)
    made = [ALL[n]() for n in want]
    if pre:
        o = Image.new('RGB', (1024 * len(made), 1024), (70, 100, 140))
        for i, a in enumerate(made): o.paste(a, (1024 * i, 0), a)
        o.save(pre)
