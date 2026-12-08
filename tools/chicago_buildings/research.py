#!/usr/bin/env python3
"""Step 2: research. For each queued building, gather the public record into
dossiers/<building>.json and a reference photo in .cache/photos/:
  - OpenStreetMap: the outline's tags (address, name, height, levels, year,
    architect, colour, material) and every building:part inside it (the
    Simple 3D Buildings massing: polygon, height, min_height, roof, colour)
  - Wikidata (from the OSM wikidata tag): height, floors, year, architect,
    image file names, the English Wikipedia title
  - Wikipedia: the lead and the architecture / design paragraphs
  - City of Chicago building footprints (chicago:building_id): address range,
    stories, year built
Part polygons are stored in building-local metres: +X east, +Z south, origin
at the layout building's (cx, cz).

usage: python3 tools/chicago_buildings/research.py b34 b35 ...
       python3 tools/chicago_buildings/research.py --next 20     # top todo entries
       python3 tools/chicago_buildings/research.py --rank 1-60   # by queue rank
"""
import argparse, json, os, re, urllib.parse
from common import (CACHE, DOSSIERS, QUEUE, Proj, dist_to_poly, fetch, load_json, load_layout,
                    poly_area, poly_centroid, save_json)

ap = argparse.ArgumentParser()
ap.add_argument('ids', nargs='*')
ap.add_argument('--next', type=int, default=0)
ap.add_argument('--rank', default='')
ap.add_argument('--force', action='store_true', help='redo buildings that already have a dossier')
ap.add_argument('--no-photos', action='store_true')
a = ap.parse_args()

L = load_layout()
P = Proj(L)
S = L['meta']['scale']
B = {b['id']: b for b in L['buildings']}
Q = load_json(QUEUE)
if not Q:
    raise SystemExit('run queue.py first')
QB = {e['building']: e for e in Q['buildings']}

ids = list(a.ids)
if a.rank:
    lo, hi = (int(x) for x in a.rank.split('-'))
    ids += [e['building'] for e in Q['buildings'] if lo <= e['rank'] <= hi]
if a.next:
    ids += [e['building'] for e in Q['buildings'] if e['status'] == 'todo'][:a.next]

PART_KEYS = ('height', 'min_height', 'building:levels', 'building:min_level', 'roof:shape', 'roof:height', 'roof:levels',
             'building:colour', 'building:material', 'roof:colour', 'roof:material', 'building:part', 'name')
TAG_KEYS = ('name', 'alt_name', 'old_name', 'addr:housenumber', 'addr:street', 'building', 'building:use', 'height',
            'building:levels', 'start_date', 'architect', 'building:architecture', 'building:colour', 'building:material',
            'roof:shape', 'wikidata', 'wikipedia', 'chicago:building_id', 'website', 'heritage', 'tourism', 'amenity')


def num(v):
    m = re.match(r'\s*(-?\d+(\.\d+)?)', str(v or ''))
    return float(m.group(1)) if m else None


def osm_element(ref):
    """'way/123' or 'relation/45' -> tags (and member way ids for a relation)."""
    kind, _, oid = ref.partition('/')
    raw = fetch(f'https://api.openstreetmap.org/api/0.6/{kind}/{oid}.json', f'osm/{kind}_{oid}.json')
    if not raw:
        return {}, []
    el = json.loads(raw)['elements'][0]
    return el.get('tags', {}), [m['ref'] for m in el.get('members', []) if m['type'] == 'way']


def osm_building(b):
    """For a layout block with no OSM ref (New York's come from the city's own footprints): the
    OSM building whose centroid lies in the block's footprint, the largest when several do.
    Returns ('way/123', tags) or ('', {}). Reads the map reply osm_parts has cached."""
    x0, z0, x1, z1 = b['aabb']
    la1, lo0 = P.to_latlon(x0, z0)
    la0, lo1 = P.to_latlon(x1, z1)
    pad = 0.00012
    raw = fetch(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={lo0 - pad:.6f},{la0 - pad:.6f},{lo1 + pad:.6f},{la1 + pad:.6f}',
                f'osm/map_{b["id"]}.json', timeout=90)
    if not raw:
        return '', {}
    els = json.loads(raw)['elements']
    nodes = {e['id']: (e['lat'], e['lon']) for e in els if e['type'] == 'node'}
    ways = {e['id']: e for e in els if e['type'] == 'way'}
    cands = []   # (ref, tags, outer way id)
    for wid, w in ways.items():
        t = w.get('tags', {})
        if t.get('building') and t['building'] != 'no':
            cands.append((f'way/{wid}', t, wid))
    for e in els:
        t = e.get('tags', {})
        if e['type'] == 'relation' and t.get('building') and t['building'] != 'no':
            for m in e['members']:
                if m['type'] == 'way' and m.get('role') in ('outer', '') and m['ref'] in ways:
                    cands.append((f"relation/{e['id']}", t, m['ref']))
    best = None
    for ref, t, wid in cands:
        nd = ways[wid]['nodes']
        nd = nd[:-1] if len(nd) > 1 and nd[0] == nd[-1] else nd
        if len(nd) < 3 or any(n not in nodes for n in nd):
            continue
        world = [P.to_xz(*nodes[n]) for n in nd]
        if dist_to_poly(poly_centroid(world), b['footprint']) > 0:
            continue
        # a named building beats a bigger anonymous one (a tower on a shared podium)
        key = (1 if t.get('name') or t.get('wikidata') else 0, abs(poly_area(world)))
        if best is None or key > best[0]:
            best = (key, ref, t)
    return (best[1], best[2]) if best else ('', {})


def osm_parts(b):
    """building:part ways whose centroid lies in (or within 4 m of) the layout
    footprint, as local-metre polygons."""
    x0, z0, x1, z1 = b['aabb']
    la1, lo0 = P.to_latlon(x0, z0)
    la0, lo1 = P.to_latlon(x1, z1)
    pad = 0.00012
    raw = fetch(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={lo0 - pad:.6f},{la0 - pad:.6f},{lo1 + pad:.6f},{la1 + pad:.6f}',
                f'osm/map_{b["id"]}.json', timeout=90)
    if not raw:
        return None
    els = json.loads(raw)['elements']
    nodes = {e['id']: (e['lat'], e['lon']) for e in els if e['type'] == 'node'}
    ways = {e['id']: e for e in els if e['type'] == 'way'}
    # Multipolygon parts: the relation's tags on its outer ways
    rel_tags = {}
    for e in els:
        if e['type'] == 'relation' and 'building:part' in e.get('tags', {}):
            for m in e['members']:
                if m['type'] == 'way' and m.get('role') in ('outer', ''):
                    rel_tags[m['ref']] = e['tags']
    fp = b['footprint']
    out = []
    for wid, w in ways.items():
        t = w.get('tags', {})
        if 'building:part' not in t:
            t = rel_tags.get(wid)
            if not t:
                continue
        if t.get('building:part') == 'no':
            continue
        nd = w['nodes'][:-1] if len(w['nodes']) > 1 and w['nodes'][0] == w['nodes'][-1] else w['nodes']
        if len(nd) < 3 or any(n not in nodes for n in nd):
            continue
        world = [P.to_xz(*nodes[n]) for n in nd]
        if dist_to_poly(poly_centroid(world), fp) > 4 * S:
            continue
        poly = [[round((x - b['cx']) / S, 2), round((z - b['cz']) / S, 2)] for x, z in world]
        top = num(t.get('height'))
        lv = num(t.get('building:levels'))
        if top is None and lv:
            top = round(lv * 3.6, 1)
        part = {'osm': f'way/{wid}', 'poly': poly, 'top': top, 'min': num(t.get('min_height')) or 0.0,
                'areaM2': round(abs(poly_area(poly)))}
        if part['min'] == 0 and num(t.get('building:min_level')):
            part['min'] = round(num(t['building:min_level']) * 3.6, 1)
        for k in PART_KEYS[4:]:
            if k in t and k != 'building:part':
                part[k.replace('building:', '').replace(':', '_')] = t[k]
        out.append(part)
    out.sort(key=lambda p: (p['min'], -(p['top'] or 0)))
    return out


def wd_entity(qid):
    raw = fetch(f'https://www.wikidata.org/wiki/Special:EntityData/{qid}.json', f'wd/{qid}.json')
    if not raw:
        return None
    return next(iter(json.loads(raw)['entities'].values()))


def wd_summary(qid):
    e = wd_entity(qid)
    if not e:
        return None
    c = e.get('claims', {})

    def vals(p):
        return [x['mainsnak'].get('datavalue', {}).get('value') for x in c.get(p, []) if x['mainsnak'].get('datavalue')]

    def label(q):
        ent = wd_entity(q)
        return ent and ent.get('labels', {}).get('en', {}).get('value')

    out = {'id': qid, 'label': e.get('labels', {}).get('en', {}).get('value'),
           'description': e.get('descriptions', {}).get('en', {}).get('value')}
    hs = [float(v['amount']) for v in vals('P2048')]
    if hs:
        out['heightM'] = hs
    fl = [int(float(v['amount'])) for v in vals('P1101')]
    if fl:
        out['floors'] = fl
    yr = [v['time'][1:5] for v in vals('P571') + vals('P1619')]
    if yr:
        out['year'] = yr[0]
    for p, k in (('P84', 'architect'), ('P149', 'style'), ('P186', 'material')):
        names = [label(v['id']) for v in vals(p)[:3]]
        names = [n for n in names if n]
        if names:
            out[k] = names
    imgs = vals('P18')
    if imgs:
        out['images'] = imgs[:3]
    if vals('P373'):
        out['commonsCategory'] = vals('P373')[0]
    sl = e.get('sitelinks', {}).get('enwiki')
    if sl:
        out['enwiki'] = sl['title']
    return out


def strip_wikitext(t):
    for _ in range(6):  # nested templates
        t = re.sub(r'\{\{[^{}]*\}\}', '', t)
    t = re.sub(r'<ref[^>]*/>', '', t)
    t = re.sub(r'<ref[^>]*>.*?</ref>', '', t, flags=re.S)
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', '', t)
    t = re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]', r'\1', t)
    t = re.sub(r'\[\[([^\]]*)\]\]', r'\1', t)
    t = re.sub(r"'{2,}", '', t)
    t = re.sub(r'<[^>]+>', '', t)
    return re.sub(r'[ \t]+', ' ', t).strip()


def wikipedia(title):
    raw = None
    for _ in range(3):
        raw = fetch('https://en.wikipedia.org/w/index.php?action=raw&title=' + urllib.parse.quote(title.replace(' ', '_')),
                    'wp/' + re.sub(r'\W+', '_', title) + '.txt', min_gap=2.5)
        m = raw and re.match(r'#REDIRECT\s*\[\[([^\]#|]+)', raw, re.I)
        if not m:
            break
        title = m.group(1)
    if not raw:
        return None
    out = {'title': title}
    m = re.search(r'\|\s*image\s*=\s*([^\n|]+\.(?:jpe?g|png|JPE?G|PNG))', raw)
    if m:
        out['infoboxImage'] = m.group(1).strip().replace('File:', '')
    for k in ('architect', 'architecture_firm', 'architectural_style', 'floor_count', 'roof', 'antenna_spire', 'top_floor', 'completion_date', 'material', 'cladding'):
        m = re.search(r'\|\s*' + k + r'\s*=\s*([^\n]+)', raw)
        if m and strip_wikitext(m.group(1)):
            out.setdefault('infobox', {})[k] = strip_wikitext(m.group(1))[:160]
    secs = re.split(r'\n==+\s*([^=\n]+?)\s*==+\n', raw)
    lead = strip_wikitext(secs[0])
    out['lead'] = re.sub(r'\n{2,}', '\n', lead)[-1800:] if len(lead) > 1800 else lead
    for i in range(1, len(secs) - 1, 2):
        if re.search(r'architect|design|descri|exterior|building|facade|structure', secs[i], re.I):
            txt = re.sub(r'\n{2,}', '\n', strip_wikitext(secs[i + 1]))
            if len(txt) > 80:
                out.setdefault('sections', {})[secs[i]] = txt[:1500]
        if len(out.get('sections', {})) >= 3:
            break
    return out


def city_record(bid):
    raw = fetch(f'https://data.cityofchicago.org/resource/syp8-uezg.json?bldg_id={bid}&$limit=1', f'city/{bid}.json')
    rows = json.loads(raw) if raw else []
    if not rows:
        return None
    r = rows[0]
    addr = f"{r.get('f_add1', '')}-{r.get('t_add1', '')} {r.get('pre_dir1', '')} {r.get('st_name1', '')} {r.get('st_type1', '')}".strip()
    return {'address': re.sub(r'\s+', ' ', addr), 'name': ' / '.join(x for x in (r.get('bldg_name1'), r.get('bldg_name2')) if x),
            'stories': num(r.get('stories')), 'yearBuilt': num(r.get('year_built'))}


def photo(file_name, bid, n):
    ext = os.path.splitext(file_name)[1].lower() or '.jpg'
    rel = f'photos/{bid}_{n}{ext}'
    url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(file_name.replace(' ', '_')) + '?width=960'
    ok = fetch(url, rel, binary=True, min_gap=5.0)
    return {'file': file_name, 'cache': rel, 'page': 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(file_name.replace(' ', '_'))} if ok else None


done = 0
for bid in ids:
    b = B.get(bid)
    if not b:
        print(f'{bid}: not in the layout')
        continue
    path = os.path.join(DOSSIERS, bid + '.json')
    if os.path.exists(path) and not a.force:
        print(f'{bid}: dossier exists (--force to redo)')
        continue
    print(f'{bid} {b.get("name") or "(unnamed)"}')
    d = {'building': bid, 'name': b.get('name') or '', 'osmRef': b.get('osm') or '',
         'layout': {'xz': [b['cx'], b['cz']], 'heightM': round(b['height'] / S, 1), 'levels': b.get('levels'),
                    'heightSource': b.get('heightSource'),
                    'footprint': [[round((x - b['cx']) / S, 2), round((z - b['cz']) / S, 2)] for x, z in b['footprint']]},
         'podiums': [o['id'] for o in L['buildings'] if o.get('podiumOf') == bid]}
    d['layout']['areaM2'] = round(abs(poly_area(d['layout']['footprint'])))
    tags = {}
    ref = d['osmRef']
    if re.match(r'(way|relation)/\d+$', ref):
        tags, _ = osm_element(ref)
    parts = osm_parts(b)
    if not ref:   # no ref on the block: match the OSM building standing in its footprint
        ref, tags = osm_building(b)
        d['osmRef'] = ref
        if ref:
            d['osmMatched'] = True
        if not d['name'] and tags.get('name'):
            d['name'] = tags['name']
    d['osm'] = {k: tags[k] for k in TAG_KEYS if k in tags}
    d['parts'] = parts or []
    if parts:
        ground = sum(p['areaM2'] for p in parts if p['min'] < 1)
        d['partsCoverage'] = round(ground / max(d['layout']['areaM2'], 1), 2)
        tops = [p['top'] for p in parts if p['top']]
        d['partsTopM'] = max(tops) if tops else None
    qid = tags.get('wikidata')
    if qid:
        d['wikidata'] = wd_summary(qid)
    title = (d.get('wikidata') or {}).get('enwiki') or (tags.get('wikipedia', '').partition(':')[2] if tags.get('wikipedia', '').startswith('en:') else '')
    if title:
        d['wikipedia'] = wikipedia(title)
    if tags.get('chicago:building_id'):
        d['city'] = city_record(tags['chicago:building_id'].split(';')[0])
    if not a.no_photos:
        files = list((d.get('wikidata') or {}).get('images', []))
        ib = (d.get('wikipedia') or {}).get('infoboxImage')
        if ib and ib not in files:
            files.insert(0, ib)
        d['photos'] = [p for p in (photo(f, bid, i) for i, f in enumerate(files[:2])) if p]
    # Height check across sources (the layout, OSM tag, parts, Wikidata)
    hs = {'layout': d['layout']['heightM'], 'osm': num(tags.get('height')), 'parts': d.get('partsTopM'),
          'wikidata': max((d.get('wikidata') or {}).get('heightM') or [0]) or None}
    d['heights'] = {k: v for k, v in hs.items() if v}
    save_json(path, d)
    done += 1
    print(f"   parts {len(d['parts'])} (coverage {d.get('partsCoverage', 0)}), heights {d['heights']}, "
          f"wikidata {'yes' if d.get('wikidata') else 'no'}, wikipedia {'yes' if d.get('wikipedia') else 'no'}, photos {len(d.get('photos', []))}")
if done:
    # Re-read the queue: a long run must not write back statuses that changed meanwhile
    Q = load_json(QUEUE)
    for e in Q['buildings']:
        if e['status'] == 'todo' and os.path.exists(os.path.join(DOSSIERS, e['building'] + '.json')):
            e['status'] = 'researched'
    Q['counts'] = {}
    for e in Q['buildings']:
        Q['counts'][e['status']] = Q['counts'].get(e['status'], 0) + 1
    save_json(QUEUE, Q)
