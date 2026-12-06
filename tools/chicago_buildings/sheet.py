#!/usr/bin/env python3
"""Review aid: a contact sheet of reference photos (and, with --previews, the
built model's render beside each) in .cache/sheets/. Needs Pillow.

usage: python3 tools/chicago_buildings/sheet.py b35 b36 ... [--previews] [--name batch1]
"""
import argparse, os
from PIL import Image, ImageDraw
from common import CACHE, DOSSIERS, SPECS, load_json

ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='+')
ap.add_argument('--previews', action='store_true')
ap.add_argument('--name', default='sheet')
ap.add_argument('--height', type=int, default=520)
a = ap.parse_args()
hero = {}
for f in os.listdir(SPECS) if os.path.isdir(SPECS) else []:
    s = load_json(os.path.join(SPECS, f))
    hero[s['building']] = s['id']
tiles = []
for bid in a.ids:
    d = load_json(os.path.join(DOSSIERS, bid + '.json')) or {}
    paths = [os.path.join(CACHE, p['cache']) for p in d.get('photos', [])][:1]
    if a.previews and bid in hero:
        paths += [os.path.join(CACHE, 'previews', f'{hero[bid]}_{t}.png') for t in ('sw', 'ne')]
    for p in paths:
        if os.path.exists(p):
            im = Image.open(p).convert('RGB')
            im = im.resize((max(1, round(im.width * a.height / im.height)), a.height))
            if im.width > a.height * 1.3:
                im = im.crop(((im.width - int(a.height * 1.3)) // 2, 0, (im.width + int(a.height * 1.3)) // 2, a.height))
            ImageDraw.Draw(im).rectangle([0, 0, im.width, 15], fill=(0, 0, 0))
            ImageDraw.Draw(im).text((3, 2), f"{bid} {d.get('name', '')[:30]}", fill=(255, 255, 0))
            tiles.append(im)
W = sum(t.width for t in tiles) + 4 * len(tiles)
sheet = Image.new('RGB', (W, a.height), (40, 40, 40))
x = 0
for t in tiles:
    sheet.paste(t, (x, 0))
    x += t.width + 4
os.makedirs(os.path.join(CACHE, 'sheets'), exist_ok=True)
out = os.path.join(CACHE, 'sheets', a.name + '.jpg')
sheet.save(out, quality=85)
print(out, sheet.size)
