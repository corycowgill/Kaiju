#!/usr/bin/env python3
"""Bake the kaiju power art into assets/vfx/.

  python3 tools/build_power_textures.py <dir of source PNGs>

Sources (generated images, 1024 px):
  basalt / ice / amethyst / bark / iron   surface tiles for the solid pieces a power
                                          throws up -> matter_<name>_color, matter_<name>_normal
  decal_<element>                         a glowing ground mark on black
                                          -> power_decal_<element> (RGB = the glow,
                                             A = the stain it leaves behind)
Each is written at two sizes with the suffixes vfx.js resolves (@1k, @512).
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

SRC = sys.argv[1]
OUT = 'assets/vfx'
MATTER = {'basalt': 0.0, 'ice': 0.09, 'amethyst': 0.09, 'bark': 0.0, 'iron': 0.0}   # name: border to crop
DECALS = ['cinder', 'rime', 'brine', 'vesp', 'thorn', 'ferr']

def tileable(a):
    """Cross-fade the tile with itself rolled half way, so its edges meet."""
    h, w = a.shape[:2]
    r = np.roll(a, (h // 2, w // 2), axis=(0, 1))
    y = np.abs(np.linspace(-1, 1, h))[:, None]; x = np.abs(np.linspace(-1, 1, w))[None, :]
    k = np.clip((np.maximum(x, y) - 0.6) / 0.35, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    return a * (1 - k) + r * k

def normal_from(height, strength):
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.dstack([-gx, gy, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)

def save(img, name, sizes, **kw):
    for suffix, px in sizes:
        img.resize((px, px), Image.LANCZOS).save(f'{OUT}/{name}{suffix}.webp', 'WEBP', method=6, **kw)

for name, crop in MATTER.items():
    im = Image.open(f'{SRC}/{name}.png').convert('RGB')
    w = im.width; c = int(w * crop)
    a = np.asarray(im.crop((c, c, w - c, w - c)).resize((512, 512), Image.LANCZOS), dtype=np.float32) / 255
    a = tileable(a)
    col = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    lum = np.asarray(col.convert('L').filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255
    nrm = Image.fromarray(normal_from(lum, 7.0))
    sizes = [('@1k', 512), ('@512', 256)]
    save(col, f'matter_{name}_color', sizes, quality=86)
    save(nrm, f'matter_{name}_normal', sizes, quality=90)

for name in DECALS:
    im = Image.open(f'{SRC}/decal_{name}.png').convert('RGB')
    a = np.asarray(im, dtype=np.float32) / 255
    lum = a.max(axis=2)
    ys, xs = np.where(lum > 0.06)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    half = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 * 1.04
    box = [int(round(v)) for v in (cx - half, cy - half, cx + half, cy + half)]
    im = im.crop(box).resize((1024, 1024), Image.LANCZOS)   # (crop pads with black outside the source)
    a = np.asarray(im, dtype=np.float32) / 255
    g = np.linspace(-1, 1, 1024); r = np.hypot(g[None, :], g[:, None])
    edge = 1 - np.clip((r - 0.84) / 0.15, 0, 1); edge = edge * edge * (3 - 2 * edge)
    a *= edge[..., None]
    lum = a.max(axis=2)
    # the stain: where the mark burned, spread a little past it, thinning to the rim
    wide = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) / 255
    body = np.clip(1 - r / 0.9, 0, 1) ** 0.6
    stain = np.clip(np.maximum(wide * 2.6, lum * 0.9) * (0.55 + 0.45 * body), 0, 1) * edge
    rgba = np.dstack([a, stain])
    out = Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), 'RGBA')
    save(out, f'power_decal_{name}', [('@1k', 1024), ('@512', 512)], quality=88, exact=True)
print('ok')
