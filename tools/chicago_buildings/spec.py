#!/usr/bin/env python3
"""Step 3: spec. Start specs/<hero id>.json from a dossier: the massing (OSM
building:part prisms, else the layout footprint at the best-sourced height)
and a first-guess facade from the tagged colour / material / year. The facade
is then corrected by hand against the reference photo and the Wikipedia
description (the review step), and anything the public data lacks (a spire,
a crown, a missing setback) is added to parts / extras.

usage: python3 tools/chicago_buildings/spec.py b34 [--id nema_chicago] [--force]
"""
import argparse, os, re
from common import DOSSIERS, SPECS, load_json, save_json, slug

ap = argparse.ArgumentParser()
ap.add_argument('buildings', nargs='+')
ap.add_argument('--id', default='')
ap.add_argument('--force', action='store_true')
a = ap.parse_args()

NAMED = {'white': '#e8e6e0', 'black': '#1c1d1f', 'grey': '#8a8c8f', 'gray': '#8a8c8f', 'silver': '#b9bec4', 'brown': '#6b4a35',
         'red': '#8c3b2e', 'blue': '#3f6a8f', 'green': '#4d7a66', 'beige': '#cfc2a4', 'tan': '#c2a67e', 'yellow': '#d8c27a'}


def colour(v):
    if not v:
        return None
    v = v.strip().lower()
    if re.match(r'#[0-9a-f]{6}$', v):
        return v
    if re.match(r'#[0-9a-f]{3}$', v):
        return '#' + ''.join(c * 2 for c in v[1:])
    return NAMED.get(v)


def darker(h, k):
    return '#' + ''.join(f'{max(0, min(255, round(int(h[i:i + 2], 16) * k))):02x}' for i in (1, 3, 5))


def guess_facade(d):
    """First guess only: the photo review overrides it."""
    tags = d.get('osm', {})
    pc = [colour(p.get('colour')) for p in d.get('parts', []) if p.get('colour')]
    col = colour(tags.get('building:colour')) or (max(set(pc), key=pc.count) if pc and any(pc) else None)
    mats = ' '.join([tags.get('building:material', '')] + [p.get('material', '') for p in d.get('parts', [])]
                    + (d.get('wikidata') or {}).get('material', [])).lower()
    year = int(((d.get('wikidata') or {}).get('year') or tags.get('start_date', '0')[:4] or '0').strip() or 0) if re.match(r'\d{4}', ((d.get('wikidata') or {}).get('year') or tags.get('start_date', '') or '')) else 0
    if 'glass' in mats or year >= 1985:
        g = col or '#4f7089'
        return {'style': 'curtain', 'glass': g, 'wall': '#aeb4ba', 'spandrel': darker(g, 0.8), 'floorM': 3.9, 'bayM': 1.5}
    if year and year < 1945 or re.search(r'stone|brick|limestone|terracotta|masonry', mats):
        w = col or '#cbbfa6'
        return {'style': 'punched', 'wall': w, 'glass': '#2c3540', 'floorM': 3.7, 'bayM': 2.4, 'weather': 0.3}
    if year and year < 1985:
        return {'style': 'grid', 'wall': col or '#3a3c40', 'glass': '#27313a', 'floorM': 3.8, 'bayM': 1.6}
    g = col or '#4f7089'
    return {'style': 'curtain', 'glass': g, 'wall': '#aeb4ba', 'spandrel': darker(g, 0.8), 'floorM': 3.9, 'bayM': 1.5}


for bid in a.buildings:
    d = load_json(os.path.join(DOSSIERS, bid + '.json'))
    if not d:
        raise SystemExit(f'{bid}: no dossier (run research.py {bid})')
    hid = a.id if a.id and len(a.buildings) == 1 else slug(d['name'] or (d.get('osm', {}).get('addr:housenumber', '') + ' ' + d.get('osm', {}).get('addr:street', '')) or bid) or f'block_{bid}'
    path = os.path.join(SPECS, hid + '.json')
    if os.path.exists(path) and not a.force:
        print(f'{hid}: spec exists (--force to overwrite)')
        continue
    hs = d.get('heights', {})
    # Roof height: Wikidata / OSM tags are architectural heights, the parts are measured prisms
    # A source more than 25% off the layout and unsupported by another is dropped
    # (Wikidata heights are sometimes feet entered as metres)
    def sane(k):
        v = hs.get(k)
        if not v:
            return None
        others = [hs[o] for o in hs if o != k]
        return v if any(abs(v - o) <= 0.25 * o for o in others) or not others else None
    best = sane('parts') or sane('wikidata') or sane('osm') or hs['layout']
    parts = []
    usable = [p for p in d.get('parts', []) if p.get('top')]
    if usable and d.get('partsCoverage', 0) >= 0.6:
        for p in usable:
            q = {'poly': p['poly'], 'min': p['min'], 'top': p['top']}
            if p.get('roof_shape') in ('pyramidal', 'dome', 'hipped', 'onion', 'cone') and p.get('roof_height'):
                rh = float(re.match(r'[\d.]+', p['roof_height']).group(0))
                q.update(roof='pyramid', roofH=rh, top=round(p['top'] - rh, 1))
            parts.append(q)
        massing = 'osm building:part'
    else:
        parts.append({'poly': d['layout']['footprint'], 'min': 0, 'top': best})
        massing = 'layout footprint (no usable OSM parts): one prism; add setbacks by hand'
    tags = d.get('osm', {})
    addr = ' '.join(x for x in (tags.get('addr:housenumber'), tags.get('addr:street')) if x) or (d.get('city') or {}).get('address', '')
    spec = {
        'id': hid, 'building': bid, 'name': d['name'] or addr, 'address': addr,
        'replaces': [bid] + d.get('podiums', []),
        'heightM': best, 'massing': massing,
        'facade': guess_facade(d),
        'parts': parts, 'extras': [],
        'sources': [s for s in (
            'OpenStreetMap ' + d['osmRef'] if d.get('osmRef') else '',
            'Wikidata ' + d['wikidata']['id'] if d.get('wikidata') else '',
            'Wikipedia: ' + d['wikipedia']['title'] if d.get('wikipedia') else '',
            *('Photo: ' + p['page'] for p in d.get('photos', []))) if s],
        'review': 'UNREVIEWED: facade is a guess from tags',
    }
    save_json(path, spec)
    print(f'{hid}: {len(parts)} parts ({massing}), roof {best} m, facade {spec["facade"]["style"]}')
