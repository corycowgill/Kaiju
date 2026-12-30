"""San Francisco's parks and squares as surveyed: assets/levels/sf_parks.json from an OpenStreetMap extract.

  python tools/build_sf_parks.py <folder> [--plot out.png x0 z0 x1 z1]

The folder holds sf_grounds.json and sf_furniture.json (the survey: areas, ways and points in the layout's own units, 0.2 u a
metre, +X east, -Z north) and live.json (the streets, buildings and park polygons as the game lays them out: its streets are
wider than the real ones, so what a park keeps is what lies behind their pavements). Everything comes out cut so that no two
surfaces overlap: what is a path is in no bed, what is a bed is in no lawn. sfParks.js lays each at its own height.
Needs shapely. Data: OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, sys, os, random, re
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, nearest_points
from shapely.prepared import prep
from shapely import make_valid, STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = sys.argv[1] + '/'
rd = lambda p: json.load(open(p, encoding='utf8'))
FEAT, FURN, LIVE = rd(D + 'sf_grounds.json')['features'], rd(D + 'sf_furniture.json')['features'], rd(D + 'live.json')
TREES = rd(ROOT + '/assets/levels/sf_trees.json')['trees']
LAY = rd(ROOT + '/assets/levels/sf_layout.json'); B = LAY['bounds']
R2 = lambda q: [[round(x, 2), round(z, 2)] for x, z in q]
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'LineString': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in lines(q)]
clean = lambda g: unary_union(polys(make_valid(g)))
def area(f):
    if 'poly' in f: return clean(Polygon(f['poly'])) if len(f['poly']) > 3 else None
    if 'polys' in f:
        o = unary_union([clean(Polygon(q)) for q in f['polys'] if len(q) > 3]); h = [clean(Polygon(q)) for q in f.get('holes', []) if len(q) > 3]
        return clean(o.difference(unary_union(h))) if h else o
    if 'line' in f and len(f['line']) > 3 and f['line'][0] == f['line'][-1]: return clean(Polygon(f['line']))
    return None
ROOFED = ((-21, 12, 3, 31), (-109, -68, -97, -60), (13, 200, 72, 236))  # (St Mary's Square, Woh Hei Yuen, the Children's Garden: parks on a roof that the streets run level with)
def ground(f):  # (at street level: nothing in a station, on a roof or in a tunnel)
    q = (f.get('line') or f.get('poly') or (f.get('polys') or [[f.get('at', [1e9, 1e9])]])[0])[0]
    if any(a <= q[0] <= c and b <= q[1] <= d for a, b, c, d in ROOFED) and not str(f.get('level', '0')).startswith('-') and not str(f.get('layer', '0')).startswith('-'): return True
    if f.get('tunnel') in ('yes', 'building_passage', 'covered') or f.get('indoor') == 'yes': return False
    for k in ('layer', 'level'):
        try:
            if all(float(x) < 0 or float(x) > 1.5 for x in str(f.get(k, '0')).split(';')): return False
        except ValueError: pass
    return True

# ---- what is there already ----
SIDE = 1.2
way = lambda r, more: LineString(r['pts']).buffer(r['w'] / 2 + more, cap_style=2, join_style=2)
STREETS = [r for r in LIVE['roads'] if not r['ex'] and len(r['pts']) > 1]
carr = unary_union([way(r, 0) for r in STREETS])
walk = unary_union([way(r, 0 if r['kind'] == 'alley' else SIDE) for r in STREETS])
# (a model drawn to the map's axes stands on the outlines of the blocks it takes the place of, not on the box round it)
FOOT = {b['id']: clean(Polygon(b['footprint'])) for b in LAY['buildings'] if len(b.get('footprint') or []) > 2}
HERO = {h['id']: clean(unary_union([FOOT[i] for i in h['replaces'] if i in FOOT]).intersection(box(h['x'] - h['w'] / 2, h['z'] - h['d'] / 2, h['x'] + h['w'] / 2, h['z'] + h['d'] / 2)))
        for h in map(json.loads, re.findall(r'^\s*(\{"id".*\}),?\s*$', open(ROOT + '/src/levels/sf_heroes.js', encoding='utf8').read(), re.M))}
def lot(b, pad=0):
    if not HERO.get(b.get('id'), Polygon()).is_empty: return HERO[b['id']].buffer(pad, join_style=2)
    o = b['obb'] or {'hw': b['w'] / 2, 'hd': b['d'] / 2, 'c': 1, 's': 0}; w, d = o['hw'] + pad, o['hd'] + pad
    return Polygon([(b['x'] + u * o['c'] + v * o['s'], b['z'] - u * o['s'] + v * o['c']) for u, v in ((-w, -d), (w, -d), (w, d), (-w, d))]) if w > 0.05 and d > 0.05 else Polygon()
# (small things in the middle of a square are no wall to its ground)
SOFT = ('dewey_monument', 'cupids_span', 'vaillancourt_fountain', 'dragon_gate', 'golden_gate_bridge')
BUILT = [b for b in LIVE['buildings'] if b.get('id') not in SOFT and b['h'] > 0.3]
built = unary_union([lot(b, -0.35) for b in BUILT]); walls = [lot(b, 0.12) for b in BUILT]; WT = STRtree(walls)
inwall = lambda p: any(walls[i].contains(p) for i in WT.query(p))
pier = unary_union([clean(Polygon(p['poly'])) for p in LIVE['parks'] if p['surface'] == 'pier'])
water = unary_union([clean(Polygon(w['polygon'], [h for h in w.get('holes', []) if len(h) > 2])) for w in LAY['water'] if w.get('kind') != 'pond']).difference(pier)
frame = box(B['minX'], B['minZ'], B['maxX'], B['maxZ'])

# ---- the sites: each park with the ground it has where the survey names none, and what grows in it ----
# base: lawn | rough (a hillside: long grass and shrubs) | slab (concrete) | brick | plaza (stone) | bed (the floor of a wood) | gravel | asphalt | play
# tree: the kinds of the trees the survey marks; plant: how far apart to plant where the survey has none and the pictures do; custom: drawn by hand
SITES = {
    'Washington Square Park': dict(base='lawn', tree=['cypress', 'plane', 'poplar'], plant=1.6), 'Union Square': dict(base='plaza', custom=1), 'Marini Plaza': dict(base='plaza', tree=['plane']),
    'Civic Center Plaza': dict(base='slab', tree=['pollard']), "Saint Mary's Square": dict(base='slab', tree=['plane', 'cypress', 'ficus']), 'Huntington Park': dict(base='slab', tree=['plane', 'ficus'], plant=2.3),
    'Yerba Buena Gardens': dict(base='lawn', tree=['plane', 'ficus', 'cherry']), 'Transamerica Redwood Park': dict(base='bed', tree=['redwood'], plant=1.7), 'Sydney G. Walton Square': dict(base='lawn', tree=['poplar', 'cypress', 'plane'], plant=2.4),
    "Levi's Plaza": dict(base='lawn', tree=['plane', 'willow', 'cypress'], plant=2.6), 'Embarcadero Plaza': dict(base='brick', tree=['plane', 'poplar']), 'Harry Bridges Plaza': dict(base='slab', tree=['palm']),
    'Sue Bierman Park': dict(base='lawn', tree=['plane', 'ficus', 'poplar'], plant=3), 'South Park': dict(base='slab', tree=['plane'], plant=2.4), 'South Beach Park': dict(base='lawn', tree=['plane', 'cypress'], plant=3.6), 'Rincon Park': dict(base='slab', tree=['cypress', 'palm']),
    'China Basin Park': dict(base='slab', tree=['cypress', 'plane']), 'Mission Creek Park': dict(base='rough', tree=['plane', 'ficus', 'cypress'], plant=3), 'Joseph Conrad Square': dict(base='brick', tree=['plane'], plant=1.6),
    'Pioneer Park': dict(base='rough', tree=['cypress', 'cypress', 'plane'], plant=2.1), 'Aquatic Park Historic District': dict(base='slab', tree=['cypress', 'ficus']), 'Francisco Park': dict(base='rough', tree=['cypress', 'ficus', 'plane'], plant=2.8),
    'George Sterling Park': dict(base='rough', tree=['cypress', 'cypress', 'ficus'], plant=2.2), 'Ina Coolbrith Park': dict(base='rough', tree=['cypress', 'plane'], plant=1.9), 'Joe DiMaggio Playground': dict(base='asphalt', tree=['plane', 'cypress']),
    'Victoria Manalo Draves Park': dict(base='lawn', tree=['plane', 'ficus'], plant=5), 'Boeddeker Park': dict(base='slab', tree=['plane', 'ficus'], plant=2.4), 'Helen Wills Park': dict(base='slab', tree=['plane', 'ficus'], plant=2.6), 'Michelangelo Playground': dict(base='rough', tree=['ficus', 'cypress'], plant=2.2),
    'Fay Park': dict(base='lawn', tree=['ficus', 'cherry'], plant=2.2), 'Willie "Woo Woo" Wong Park': dict(base='slab', tree=['ficus']), 'Sergeant John Macaulay Park': dict(base='slab', tree=['ficus'], plant=2.2), 'Woh Hei Yuen Recreation Center': dict(base='slab', tree=['ficus', 'cherry'], plant=2),
    'Turk-Hyde Mini Park': dict(base='slab', tree=['ficus'], plant=1.8), 'Broadway Tunnel West Mini Park': dict(base='rough', tree=['ficus'], plant=1.8), "Tenderloin Children's Playground": dict(base='play', tree=['ficus']), 'Brannan Street Wharf': dict(base='slab'),
    'Waterfront Plaza': dict(base='brick', tree=['plane'], plant=2), 'Emerald Park': dict(base='lawn', tree=['plane', 'cherry'], plant=2), 'The Crossing at East Cut': dict(base='slab', tree=['ficus']), 'Rincon Hill Dog Park': dict(base='gravel', tree=['cypress', 'plane'], plant=2.4), 'Jack Early Park': dict(base='rough', tree=['cypress'], plant=1.7),
    'War Memorial Court': dict(base='lawn', custom=1, tree=['ficus']), 'Hallidie Plaza': dict(base='brick', custom=1), 'The Commons': dict(base='slab', tree=['plane'], plant=2.2), 'Empire Park': dict(base='brick', tree=['ficus'], plant=1.7), '50 Beale Street Plaza': dict(base='slab', tree=['plane']),
    'Ecker Square': dict(base='brick', tree=['ficus'], plant=2), 'Yerba Buena Dog Park': dict(base='gravel', tree=['ficus']), 'Rincon Place': dict(base='slab', tree=['ficus'], plant=2), 'Urban Alchemy Oasis': dict(base='slab', tree=['ficus'], plant=2), 'Pier 29 Public Shore': dict(base='slab'), 'Frank Cresci Plaza': dict(base='slab'),
    'Molinari Mana Park': dict(base='brick', tree=['ficus'], plant=1.3), 'Urban Park': dict(base='slab', tree=['plane']), 'PG&E Plaza': dict(base='brick'), 'Washington Hyde Mini Park': dict(base='rough', tree=['ficus'], plant=1.7), 'The Parks at 5M': dict(base='slab', tree=['plane']),
}
# (no outline of their own in the survey: the garden on the roof of Moscone South, the square before the Jewish Museum)
OWN = [("Children's Garden", dict(base='slab', tree=['plane', 'cherry', 'ficus'], plant=2.6), [(38.5, 219), (35.2, 215), (44.3, 205.8), (47.5, 206.5), (53, 212), (65.5, 200.8), (74.5, 209.5), (72, 212.5), (66.5, 219), (62.5, 222.6), (53.5, 226)])]
PED = {'United Nations Plaza': dict(base='brick', tree=['plane']), 'Fulton Plaza': dict(base='slab', tree=['pollard']), 'Portsmouth Square': dict(base='brick', custom=1), 'Seals Plaza': dict(base='slab')}
norm = lambda s: s.replace('\u2019', "'").replace('\u201c', '"').replace('\u201d', '"')
site, used = [], set()  # [name, spec, polygon]
for f in FEAT:
    n = norm(f.get('name', '')); s = SITES.get(n) if f.get('leisure') in ('park', 'common', 'dog_park', 'POPS', 'playground', 'garden') else PED.get(n)
    if s is None or (n == 'The Parks at 5M' and not ground(f)): continue
    a = area(f)
    if a is not None and a.area > 2: site.append([n, s, a]); used.add(f['osm'])
for n, s, q in OWN: site.append([n, s, clean(Polygon(q))])
for p in LIVE['parks']:  # (what the map calls a park and the extract has under another tag)
    if p['name'] == "Levi's Plaza" and p['surface'] == 'paved': site.append(["Levi's Plaza paved", dict(base='brick', tree=['plane']), clean(Polygon(p['poly']))])
    elif p['name'] in ('Hallidie Plaza', 'Sue Bierman Park', 'Embarcadero Plaza', 'Portsmouth Square', 'Union Square') and p['surface'] != 'pier': site.append([p['name'], SITES.get(p['name']) or PED[p['name']], clean(Polygon(p['poly']))])
for f in FEAT:  # (the small commons without a name)
    if f['osm'] in used or not ground(f) or f.get('leisure') not in ('common', 'park') or norm(f.get('name', '')) in SITES or f.get('name') in ('Salesforce Park', 'Rooftop Park', 'Patricia\u2019s Green', "Patricia's Green"): continue
    a = area(f)
    if a is not None and 3 < a.area < 200: site.append([f.get('name', ''), dict(base='slab', tree=['ficus'], plant=2.4), a])
seen = Polygon(); keep = clean(walk.union(built).union(water))
for s in site:
    g = clean(s[2].intersection(frame).difference(keep).difference(seen)); g = clean(g.buffer(-0.12, join_style=2).buffer(0.12, join_style=2).intersection(g))
    s[2] = unary_union([p for p in polys(g) if p.area > 0.8]); seen = seen.union(s[2])
site = [s for s in site if not s[2].is_empty]
SITE = clean(unary_union([s[2] for s in site]))

# ---- surfaces, over the whole map; each is cut to the ground that is free ----
free = clean(frame.difference(keep)); near = prep(SITE.buffer(0.5))
WIDTH = {'pedestrian': 1.1, 'steps': 0.55, 'cycleway': 0.7, 'path': 0.45}
SURF = {'gravel': 'gravel', 'fine_gravel': 'gravel', 'dirt': 'gravel', 'ground': 'gravel', 'compacted': 'gravel', 'unpaved': 'gravel', 'pebblestone': 'gravel', 'wood': 'deck', 'brick': 'brick', 'bricks': 'brick', 'paving_stones': 'plaza'}
G = {k: [] for k in ('path', 'gravel', 'deck', 'plaza', 'brick', 'slab', 'bed', 'lawn', 'court', 'play', 'sand', 'water', 'turf')}
steps, courts = [], []
for f in FEAT:
    if not ground(f): continue
    a = area(f); n = f.get('name', ''); h = f.get('highway'); le = f.get('leisure'); la = f.get('landuse'); na = f.get('natural')
    if h in ('footway', 'pedestrian', 'steps', 'path', 'cycleway'):
        sf = SURF.get(f.get('surface', ''))
        loop = 'poly' in f and h != 'pedestrian' and f.get('area') != 'yes'  # (a walk that comes back to its start is no plaza)
        if ('poly' in f or 'polys' in f) and not loop:
            if a is not None and norm(n) not in PED and a.area < 900: G[sf or 'slab'].append(a)
        elif len(f.get('line') or f.get('poly') or []) > 1:
            l = LineString(f['line'] if 'line' in f else f['poly'] + ([] if f['poly'][0] == f['poly'][-1] else [f['poly'][0]]))
            if f.get('footway') in ('crossing', 'sidewalk') and not near.contains(l): continue
            try: w = float(str(f.get('width', '0')).split()[0]) * 0.2
            except ValueError: w = 0
            w = w or WIDTH.get(h, 0.55)
            G[sf if sf in ('gravel', 'deck', 'brick') else 'path'].append(l.buffer(w / 2, join_style=1, cap_style=2, quad_segs=3))
            if h == 'steps': steps.append((l, w))
        continue
    if a is None or a.is_empty: continue
    if f.get('man_made') == 'planter' or le == 'garden' or la == 'flowerbed' or na in ('shrubbery', 'scrub', 'wood') or la in ('forest', 'allotments'):
        if a.area < 400 and 'Salesforce' not in n and norm(n) not in SITES: G['bed'].append(a)
    elif la == 'grass': G['lawn'].append(a)
    elif f.get('amenity') == 'fountain' or (na == 'water' and a.area < 60) or f.get('man_made') == 'pond': G['water'].append(a)
    elif le == 'pitch':
        sp = f.get('sport', '')
        if 'baseball' in sp or sp in ('soccer', 'rugby_union'): G['turf' if f.get('surface') == 'artificial_turf' else 'lawn'].append(a)
        elif f.get('surface') == 'compacted' or sp == 'boules': G['gravel'].append(a)
        else: G['court'].append(a)
        if sp: courts.append((sp, a))
    elif le == 'playground': G['play'].append(a)
    elif na in ('sand', 'beach'): G['sand'].append(a)
ORDER = ['water', 'court', 'path', 'gravel', 'deck', 'play', 'brick', 'slab', 'plaza', 'sand', 'bed', 'turf', 'lawn']
# (outside the sites only what is planted or played on: the pavements and yards of the rest are the streets')
LOOSE = {'court', 'play', 'bed', 'sand', 'water', 'turf', 'lawn'}
custom = clean(unary_union([s[2] for s in site if s[1].get('custom')]))
taken, OUT = custom, {}
for k in ORDER:
    if not G[k]: continue
    u = clean(unary_union(G[k])); u = clean(u.buffer(0.06, join_style=1, quad_segs=2).buffer(-0.06, join_style=1, quad_segs=2)) if k in ('path', 'gravel') else u
    u = clean(u.intersection(free if k in LOOSE else SITE).difference(taken)); u = unary_union([p for p in polys(u) if p.area > 0.06])
    OUT[k] = u; taken = clean(taken.union(u))
base = {}
for n, s, g in site: base[s['base']] = base.get(s['base'], Polygon()).union(g)

# ---- the map's own polygons that all this takes the place of; those that stay keep their ground ----
region = clean(SITE.union(unary_union([OUT[k] for k in LOOSE if k in OUT and not OUT[k].is_empty])))
gone, stay = [], []
for p in LIVE['parks']:
    if p['surface'] == 'pier': continue
    a = clean(Polygon(p['poly'])); b = a.difference(walk).difference(built)
    if b.area < 0.3: continue
    if b.intersection(region).area / b.area > 0.5: gone.append(p['id'])
    elif b.intersection(region).area > 0.05: stay.append((p, a))
for p, a in stay:  # (paving gives way to nothing; a plain lawn round a bed that is surveyed keeps the bed on it)
    for k in OUT:
        if not OUT[k].is_empty and k in ('lawn', 'turf', 'sand'): OUT[k] = clean(OUT[k].difference(a))
    for k in base: base[k] = clean(base[k].difference(a))
SITE = clean(unary_union([g for g in base.values() if not g.is_empty]))
cut = {}  # (by their place in the layout's list)
for i, q in enumerate(LIVE['paths']):
    l = LineString(q['points'])
    if l.intersects(SITE): cut[i] = [R2(m.coords) for m in lines(l.difference(SITE)) if m.length > 0.6]

def out(g, tol=0.03, tile=48, least=0.05):
    """[ [ring, hole, hole...], ... ]: cut into tiles, so that no one polygon carries the whole park's holes."""
    g = clean(g.simplify(tol)); r = []
    if g.is_empty: return r
    x0, z0, x1, z1 = g.bounds
    for i in range(math.floor(x0 / tile), math.floor(x1 / tile) + 1):
        for j in range(math.floor(z0 / tile), math.floor(z1 / tile) + 1):
            for p in polys(g.intersection(box(i * tile, j * tile, (i + 1) * tile, (j + 1) * tile))):
                if p.area >= least: r.append([R2(q.coords[:-1]) for q in [p.exterior, *[h for h in p.interiors if Polygon(h).area > 0.02]]])
    return r
split = lambda g: {'g': out(g.difference(pier)), 'd': out(g.intersection(pier))}  # (on the ground; on a pier's deck)

# ---- hedges, walls, fences ----
hedges, low, fences = [], [], []
def num(v, d):
    try: return float(str(v).split()[0])
    except ValueError: return d
for f in FEAT:
    b = f.get('barrier')
    if b not in ('hedge', 'wall', 'retaining_wall', 'fence', 'handrail', 'guard_rail', 'kerb') or not ground(f): continue
    q = f.get('line') or f.get('poly')
    if not q or len(q) < 2 or not LineString(q).intersects(frame): continue
    l = LineString(q)
    if b == 'hedge':
        a = area(f) if f.get('area') == 'yes' or f.get('natural') == 'shrubbery' else None
        sh = a if a is not None and not a.is_empty else l.buffer(0.13, cap_style=2, join_style=2)
        sh = clean(sh.intersection(free).simplify(0.04)); h = num(f.get('height', 1), 1) * 0.2
        if sh.is_empty: continue
        x0, z0, x1, z1 = sh.bounds  # (in pieces of 2 units: the game treads them down one by one)
        for i in range(math.floor(x0 / 2), math.floor(x1 / 2) + 1):
            for j in range(math.floor(z0 / 2), math.floor(z1 / 2) + 1):
                for p in polys(clean(sh.intersection(box(i * 2, j * 2, i * 2 + 2, j * 2 + 2)))):
                    if p.area > 0.02: hedges.append([round(max(h, 0.12), 2), [R2(r.coords[:-1]) for r in [p.exterior, *p.interiors]]])
        continue
    if b == 'wall' and f.get('area') == 'yes' and Polygon(q).is_valid and Polygon(q).area > 0.5: continue
    for m in lines(l.simplify(0.04).difference(walk if b == 'fence' else carr).difference(built).difference(custom).intersection(frame)):
        if m.length < 0.5: continue
        if b in ('wall', 'retaining_wall'): low.append([round(num(f.get('height', 0.6 if b == 'wall' else 0.8), 0.7) * 0.2, 2), {'glass': 1, 'brick': 2}.get(f.get('material'), 0), R2(m.coords)])
        elif b == 'kerb': low.append([0.05, 0, R2(m.coords)])
        else: fences.append(['c' if f.get('fence_type') == 'chain_link' else 'w' if f.get('material') == 'wood' else 'r', round(num(f.get('height', 3 if f.get('fence_type') == 'chain_link' else 1.1), 1.1) * 0.2, 2), R2(m.coords)])

# ---- trees: each where it stands; and where the survey leaves a park bare that is not, by the pictures of it ----
rnd = random.Random(7)
sel = lambda ks: unary_union([OUT[k] for k in ks if k in OUT and not OUT[k].is_empty])
phard = prep(sel(('path', 'court', 'play', 'water', 'sand', 'slab', 'brick', 'deck', 'plaza', 'gravel')).buffer(0.12)); pwater = prep(sel(('water', 'court', 'play')).buffer(0.25))
trees, dropped, at = [], [], []
sites = [(n, s, g, prep(g.buffer(0.25))) for n, s, g in site]
closed = prep(clean(carr.buffer(0.25)))
big = lambda x, z, d: all(abs(x - a) > d or abs(z - b) > d or math.hypot(x - a, z - b) > d for a, b in at)
for t in TREES:
    p = Point(t[0], t[1])
    for n, s, g, pg in sites:
        if not pg.contains(p): continue
        if s.get('custom') or closed.contains(p) or inwall(p) or pwater.contains(p): dropped.append([t[0], t[1]]); break
        k = s.get('tree') or ['ficus']; kind = 'palm' if t[2] == 'palm' else k[rnd.randrange(len(k))]
        trees.append([t[0], t[1], kind, round(0.8 + rnd.random() * 0.3, 2)]); at.append((t[0], t[1])); break
lawnish = OUT.get('lawn', Polygon())
for n, s, g, pg in sites:
    if not s.get('plant') or s.get('custom'): continue
    st = s['plant']; x0, z0, x1, z1 = g.bounds; mead = max(polys(lawnish.intersection(g)), key=lambda p: p.area, default=None)
    inner = prep(g.buffer(-0.35)); open_ = prep(mead.buffer(-0.6)) if mead is not None and mead.area > 40 else None  # (the great lawn in the middle stays open)
    for i in range(int((x1 - x0) / st) + 1):
        for j in range(int((z1 - z0) / st) + 1):
            x, z = x0 + (i + rnd.random()) * st, z0 + (j + rnd.random()) * st; p = Point(x, z); q = rnd.random(); k = s['tree'][rnd.randrange(len(s['tree']))]; e = rnd.random()
            if q < 0.12 or not inner.contains(p) or phard.contains(p) or closed.contains(p) or inwall(p) or (open_ and open_.contains(p)) or not big(x, z, st * 0.8): continue
            trees.append([round(x, 2), round(z, 2), k, round(0.62 + e * 0.4, 2)]); at.append((x, z))

# ---- benches, lamps and the like, and which way they look ----
ways = [LineString(f['line']) for f in FEAT if f.get('highway') and 'line' in f and len(f['line']) > 1 and ground(f)]; YT = STRtree(ways)
okc = prep(clean(carr.buffer(0.08))); wet = prep(water)
ok = lambda p: frame.contains(p) and not okc.contains(p) and not inwall(p) and not wet.contains(p)
def look(p):
    w = ways[YT.nearest(p)]; q = nearest_points(w, p)[0]
    if p.distance(q) < 0.12:
        s = w.project(q); a, b = w.interpolate(max(0, s - 0.2)), w.interpolate(s + 0.2); return math.atan2(b.y - a.y, -(b.x - a.x))
    return math.atan2(q.x - p.x, q.y - p.y)
P = {k: [] for k in ('bench', 'lamp', 'bin', 'flag', 'drink', 'bollard', 'play')}
inC = prep(custom)
for f in FURN:
    if 'at' not in f or not ground(f): continue
    x, z = f['at'][:2]; p = Point(x, z); q = [round(x, 2), round(z, 2)]
    if inC.contains(p) or not ok(p): continue
    if f.get('amenity') == 'bench': P['bench'].append([*q, round(look(p), 2), 1 if f.get('backrest') == 'no' or f.get('material') in ('concrete', 'stone') else 0])
    elif f.get('highway') == 'street_lamp':
        if near.contains(p): P['lamp'].append(q)
    elif f.get('amenity') == 'waste_basket': P['bin'].append(q)
    elif f.get('man_made') == 'flagpole': P['flag'].append([*q, round(min(30.5, num(f.get('height', 9), 9)) * 0.2, 2)])
    elif f.get('amenity') == 'drinking_water': P['drink'].append(q)
    elif f.get('barrier') == 'bollard': P['bollard'].append(q)
    elif f.get('playground') and f['playground'] != 'hopscotch': P['play'].append([*q, f['playground']])
# (lamps along the walks of a park that has none in the survey, one every 35 m, to either side in turn)
have = [Point(q) for q in P['lamp']]
for n, s, g, pg in sites:
    if s.get('custom') or g.area < 60 or sum(1 for q in have if pg.contains(q)) > 3: continue
    k = 0
    for w in ways:
        for m in lines(w.intersection(g)):
            t = 1.5
            while t < m.length:
                a, b, c = m.interpolate(max(0, t - 0.2)), m.interpolate(min(m.length, t + 0.2)), m.interpolate(t); d = math.hypot(b.x - a.x, b.y - a.y) or 1; e = -0.5 if k % 2 else 0.5; t += 7
                p = Point(c.x - (b.y - a.y) / d * e, c.y + (b.x - a.x) / d * e)
                if g.contains(p) and ok(p) and all(p.distance(h) > 5 for h in have): have.append(p); P['lamp'].append([round(p.x, 2), round(p.y, 2)]); k += 1
# ---- courts: sport, middle, turn, length, width, on a deck ----
C = []
for sp, a in courts:
    if not frame.contains(a.centroid) or built.intersects(a.centroid) or walk.intersection(a).area > a.area * 0.3: continue
    r = a.minimum_rotated_rectangle
    if r.geom_type != 'Polygon': continue
    q = list(r.exterior.coords)[:4]; d = [math.dist(q[0], q[1]), math.dist(q[1], q[2])]; k = 0 if d[0] > d[1] else 1
    C.append([sp, round(r.centroid.x, 2), round(r.centroid.y, 2), round(math.atan2(-(q[k + 1][1] - q[k][1]), q[k + 1][0] - q[k][0]), 3), round(max(d), 2), round(min(d), 2), 1 if pier.contains(r.centroid) else 0])
S2 = SITE.difference(custom)
ST = [[round(w, 2), R2(m.coords)] for l, w in steps for m in lines(l.intersection(S2)) if m.length > 0.25]
from build_sf_harbor import harbor
HB = harbor(LAY, unary_union([lot(b) for b in BUILT if b.get('id') not in ('pier_39', 'golden_gate_bridge')]))
# ---- the crooked block of Lombard Street: its lane, its beds, the stairs beside it (sfLombard.js) ----
LB = box(-265.5, -206.5, -238.4, -198); inLB = lambda g: g is not None and not g.is_empty and LB.contains(g.centroid)
LOMB = {'lane': R2(LineString([p for r in LIVE['roads'] if r['id'] == 'road_1158' for p in r['pts']]).simplify(0.03).coords), 'road': 'road_1158',
        'beds': [R2(p.exterior.coords[:-1]) for f in FEAT if f.get('leisure') == 'garden' and inLB(area(f)) for p in polys(area(f).simplify(0.04))],
        'steps': [R2(LineString(f['line']).simplify(0.04).coords) for f in FEAT if f.get('highway') == 'steps' and 'line' in f and LB.contains(LineString(f['line']).centroid)]}
gone += [p['id'] for p in LIVE['parks'] if p['id'] not in gone and inLB(clean(Polygon(p['poly'])))]
print('lombard', {k: len(v) for k, v in LOMB.items()})
J = {'meta': {'units': 'sf_layout units (0.2 u/m), +X east, -Z north; polygons [outer ring, hole...]', 'source': 'OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)', 'by': 'tools/build_sf_parks.py'},
     'gone': gone, 'paths': cut, 'base': {k: split(g) for k, g in base.items() if not g.is_empty}, 'ground': {k: split(g) for k, g in OUT.items() if not g.is_empty},
     'sites': [[n, out(g, 0.15, 4000)] for n, s, g in site if g.area > 8],
     'hedges': hedges, 'walls': low, 'fences': fences, 'steps': ST, 'courts': C, 'trees': trees, 'noTrees': dropped, 'harbor': HB, 'lombard': LOMB, **P}
o = ROOT + '/assets/levels/sf_parks.json'
open(o, 'w', encoding='utf8', newline='\n').write(json.dumps(J, separators=(',', ':'), ensure_ascii=False))
print(os.path.getsize(o) // 1024, 'KB', {k: len(v['g']) + len(v['d']) for k, v in J['ground'].items()}, 'base', {k: round(g.area) for k, g in base.items()}, 'gone', len(gone), 'stay', len(stay), 'cut paths', len(cut))
print('stay', [(p['name'], p['kind'], p['surface'], round(a.area)) for p, a in stay])
print({k: len(J[k]) for k in ('sites', 'hedges', 'walls', 'fences', 'steps', 'courts', 'trees', 'noTrees', *P)})

i = 0
while '--plot' in sys.argv[i:]:
    from PIL import Image, ImageDraw
    i = sys.argv.index('--plot', i) + 1; fn, x0, z0, x1, z1 = sys.argv[i], *map(float, sys.argv[i + 1:i + 5]); k = 1100 / (x1 - x0); im = Image.new('RGB', (1100, int((z1 - z0) * k)), (40, 40, 46)); d = ImageDraw.Draw(im); T = lambda p: ((p[0] - x0) * k, (p[1] - z0) * k)
    COL = {'path': (190, 185, 175), 'slab': (165, 163, 158), 'plaza': (215, 210, 200), 'brick': (178, 96, 76), 'bed': (120, 100, 50), 'lawn': (70, 125, 50), 'rough': (95, 120, 60), 'gravel': (170, 150, 110), 'deck': (120, 85, 60), 'court': (50, 110, 120), 'play': (200, 120, 60), 'sand': (230, 210, 150), 'water': (70, 140, 220), 'turf': (60, 150, 70), 'asphalt': (80, 80, 84)}
    for grp in ('base', 'ground'):
        for n, v in J[grp].items():
            for p in v['g'] + v['d']:
                q = [T(a) for a in p[0]]; xs = [a[0] for a in q]; zs = [a[1] for a in q]
                if max(xs) < 0 or max(zs) < 0 or min(xs) > im.width or min(zs) > im.height: continue
                b = (int(min(xs)), int(min(zs)), int(max(xs)) + 2, int(max(zs)) + 2); m = Image.new('L', (b[2] - b[0], b[3] - b[1])); dm = ImageDraw.Draw(m); dm.polygon([(a - b[0], c - b[1]) for a, c in q], fill=255)
                for h in p[1:]: dm.polygon([(T(a)[0] - b[0], T(a)[1] - b[1]) for a in h], fill=0)
                im.paste(COL.get(n, (255, 0, 255)), b[:2], m)
    for h, p in hedges: d.polygon([T(q) for q in p[0]], fill=(20, 60, 20))
    for w in low: d.line([T(q) for q in w[2]], fill=(255, 255, 255))
    for w in fences: d.line([T(q) for q in w[2]], fill=(250, 90, 250))
    for b in BUILT:
        if x0 < b['x'] < x1 and z0 < b['z'] < z1 and not lot(b).is_empty: d.polygon([T(q) for q in lot(b).exterior.coords], outline=(200, 90, 90)) if lot(b).geom_type == 'Polygon' else None
    for q in trees: a, b = T(q); d.ellipse((a - 5, b - 5, a + 5, b + 5), outline={'palm': (255, 200, 0), 'cypress': (0, 160, 60), 'poplar': (200, 255, 80), 'pollard': (255, 255, 255)}.get(q[2], (60, 240, 60)))
    for n, c in (('bench', (255, 220, 0)), ('lamp', (255, 255, 220)), ('flag', (255, 0, 0)), ('play', (0, 255, 255)), ('bin', (0, 0, 0))):
        for q in P[n]: a, b = T(q); d.ellipse((a - 2, b - 2, a + 2, b + 2), fill=c)
    im.save(fn)
