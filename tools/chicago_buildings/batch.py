#!/usr/bin/env python3
"""Step 3b: specs for many buildings at once, from a short list of facade presets.

Each line of the list: <building> <preset> [wall or glass colour] [second colour] [| review note]
  b23 pi #6a5a4a #3a3530 | Photo: dark bronze piers.
  b70 gr #3f6a78
Presets (PRE below): gr / go glass curtain (residential / office floor heights), do dark steel
grid, pi piers, ri ribbon windows, cr / br / lo / bo punched masonry (concrete, brick, pale
stone, dark brick), sl slit windows, pk parking decks. A line with a note counts as reviewed;
without one the spec is marked low confidence. Hero ids come from the building's name
(block_<building> when it has none), with the building id appended when the name is taken.

usage: KAIJU_CITY=sf python3 batch.py list.txt --name sf1     # ids -> .cache/<name>.txt
"""
import argparse, glob, json, os, subprocess, sys
from common import CACHE, DOSSIERS, HERE, SPECS, load_json, save_json, slug

PRE = {
    'gr': lambda c='#4f7c9c', w='#c4cdd3': {'style': 'curtain', 'glass': c, 'wall': w, 'floorM': 3.1, 'bayM': 1.5},
    'go': lambda c='#4a6a80', w='#a3adb3': {'style': 'curtain', 'glass': c, 'wall': w, 'floorM': 3.9, 'bayM': 1.5},
    'do': lambda c='#2a2c2f', g='#2c343b': {'style': 'grid', 'wall': c, 'glass': g, 'mullion': .17, 'floorM': 3.8, 'bayM': 1.5},
    'pi': lambda c='#b9b6ae', g='#44525e': {'style': 'piers', 'wall': c, 'glass': g, 'spandrel': '#8f8c84', 'mullion': .32, 'spandrelH': .3, 'floorM': 3.9, 'bayM': 1.8},
    'ri': lambda c='#e6ddc8', g='#33383d': {'style': 'ribbon', 'wall': c, 'glass': g, 'spandrelH': .48, 'floorM': 3.8, 'bayM': 1.6},
    'cr': lambda c='#cfc8b9', g='#3d4750': {'style': 'punched', 'wall': c, 'glass': g, 'floorM': 3.0, 'bayM': 1.8, 'windowW': .6},
    'br': lambda c='#a9765e', g='#33393f': {'style': 'punched', 'wall': c, 'glass': g, 'floorM': 3.1, 'bayM': 1.9, 'windowW': .55},
    'lo': lambda c='#d0c6ae', g='#343a40': {'style': 'punched', 'wall': c, 'glass': g, 'floorM': 3.7, 'bayM': 2.3, 'weather': .25},
    'bo': lambda c='#8e5f4a', g='#2f3439': {'style': 'punched', 'wall': c, 'glass': g, 'floorM': 3.5, 'bayM': 2.2, 'weather': .3},
    'sl': lambda c='#c9c2b0', g='#2c3035': {'style': 'punched', 'wall': c, 'glass': g, 'floorM': 3.2, 'bayM': 1.6, 'windowW': .22},
    'pk': lambda c='#b5b1a7', g='#1f2123': {'style': 'garage', 'wall': c, 'glass': g, 'floorM': 3.2, 'bayM': 2.5},
}
LOW = ('Not individually reviewed against a photo: facade preset chosen from the building type, era, '
       'OSM tags and the written record; low confidence, recheck.')

ap = argparse.ArgumentParser()
ap.add_argument('list')
ap.add_argument('--name', default='batch')
a = ap.parse_args()

used = {}
for p in glob.glob(os.path.join(SPECS, '*.json')):
    s = load_json(p)
    used[s['id']] = s['building']
ids = []
for line in open(a.list):
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    head, _, note = line.partition('|')
    q = head.split()
    b, pre, cols = q[0], q[1], q[2:4]
    if b in used.values():
        print('already has a spec:', b)
        continue
    d = load_json(os.path.join(DOSSIERS, b + '.json'))
    if not d:
        print('no dossier:', b)
        continue
    hid = slug(d.get('name') or '') or f'block_{b}'
    if hid in used:
        hid = f'{hid[:40]}_{b}'
    r = subprocess.run([sys.executable, os.path.join(HERE, 'spec.py'), b, '--id', hid], capture_output=True, text=True)
    p = os.path.join(SPECS, hid + '.json')
    if not os.path.exists(p):
        print('no spec written:', b, hid, r.stderr[-200:])
        continue
    s = load_json(p)
    s['facade'] = PRE[pre](*cols)
    s['review'] = note.strip() or LOW
    save_json(p, s)
    used[hid] = b
    ids.append(hid)
os.makedirs(CACHE, exist_ok=True)
with open(os.path.join(CACHE, a.name + '.txt'), 'w') as f:
    f.write(' '.join(ids))
print(len(ids), 'specs ->', os.path.join(CACHE, a.name + '.txt'))
