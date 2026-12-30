"""Washington's shop fronts: assets/levels/dc_fronts.json. Every shop, bar, bank, hotel and theatre of the map with its own name on the nearest
wall that looks at a street, the lobbies of the office houses, and nameless lit fronts beside them where the street is a shopping street.

  python tools/build_dc_fronts.py layout.json survey_folder game.json

game.json: out of the running game: { b: its buildings [{ id, x, z, w, d, h, o: [hw, hd, cos, sin] or null, u: model }], segs: where the
walls stand .55 over the ground, four numbers a piece in hundredths of a unit }. survey_folder: shops.json (OpenStreetMap contributors, ODbL 1.0).
Units .2 u a metre, +X east, -Z north. Needs shapely.
"""
import json, math, os, re, sys, collections
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda f: json.load(open(f, encoding='utf8'))
L, U, G = load(sys.argv[1]), sys.argv[2].rstrip('/') + '/', load(sys.argv[3])
B = L['bounds']; inside = lambda x, z: B['minX'] + 1 < x < B['maxX'] - 1 and B['minZ'] + 0.5 < z < B['maxZ'] - 1
rnd = lambda *a: (math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1

# ---- the walls, in cells of 4 ----
S = np.array(G['segs'], dtype=float).reshape(-1, 4) / 100; C = 4.0; grid = collections.defaultdict(list)
for i, (a, b, c, d) in enumerate(S):
    for u in range(int(min(a, c) // C), int(max(a, c) // C) + 1):
        for v in range(int(min(b, d) // C), int(max(b, d) // C) + 1): grid[(u, v)].append(i)
def hit(x, z, dx, dz, far):
    """How far from (x, z) on toward (dx, dz) the first wall is, or None."""
    best, seen = far, set()
    for k in range(int(far / 1.5) + 2):
        t = min(far, k * 1.5); key = (int((x + dx * t) // C), int((z + dz * t) // C))
        if key in seen: continue
        seen.add(key); I = grid.get(key)
        if not I: continue
        s = S[I]; ex, ez = s[:, 2] - s[:, 0], s[:, 3] - s[:, 1]; det = dx * ez - dz * ex; ok = np.abs(det) > 1e-7; det = np.where(ok, det, 1)
        qx, qz = s[:, 0] - x, s[:, 1] - z; t1 = (qx * ez - qz * ex) / det; w = (qx * dz - qz * dx) / det
        m = ok & (t1 > -0.02) & (w >= 0) & (w <= 1)
        if m.any(): best = min(best, float(t1[m].min()))
    return best if best < far else None

# ---- the houses ----
H = [b for b in G['b'] if not b['br'] and b['h'] > 1.15]
def poly(b):
    hw, hd, c, s = b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0); return Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for u, v in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))])
P = [poly(b).buffer(0.2) for b in H]; T = STRtree(P)
def house(x, z):
    p = Point(x, z); l = [i for i in T.query(p) if P[i].contains(p)]; return min(l, key=lambda i: P[i].area) if l else None
# (the state's own houses, the museums, the churches, the quiet places: no shop is let into their walls)
OPEN = re.compile(r'^(block_|fill_|b\d+$|$)')
NO = re.compile(r'white_house|capitol(?!_)|court|museum|memorial|monument|library|church|cathedral|archives|treasury|eeob|castle|gallery|department|federal|bureau|senate|house_office|cannon|longworth|rayburn|russell|dirksen|hart|fbi|hoover|irs|epa|justice|commerce|usda|hud|dot_|nasa|faa|school|synagogue|temple|blair|guard|embassy|station|barracks|navy|fire', re.I)

# ---- along both kerbs of every street: how far off the wall is ----
roads = [r for r in L['roads'] if not r['expressway'] and r['kind'] != 'alley' and len(r['points']) > 1]
# (where the kerb comes in before the houses, the pavement begins there: dc_lanes.json)
KERB = {i: v['k'] for i, v in load(ROOT + '/assets/levels/dc_lanes.json')['lanes'].items() if v.get('k')}
for r in roads: r['width'] = 2 * KERB.get(r['id'], r['width'] / 2)
line = [LineString(r['points']) for r in roads]; rt = STRtree(line); STEP = 0.3; slots, runs = [], 0
def free_of_lanes(x, z, me):
    p = Point(x, z); return all(j == me or line[j].distance(p) > roads[j]['width'] / 2 - 0.02 for j in rt.query(p.buffer(4)))
for i, (l, r) in enumerate(zip(line, roads)):
    n = int(l.length / STEP)
    for s in (1, -1):
        prof = []
        for k in range(n + 1):
            t = min(l.length, k * STEP + 0.01); a, b = l.interpolate(max(0, t - 0.4)), l.interpolate(min(l.length, t + 0.4)); q = math.hypot(b.x - a.x, b.y - a.y) or 1; ux, uz = (b.x - a.x) / q, (b.y - a.y) / q
            m = l.interpolate(t); nx, nz = -uz * s, ux * s; x, z = m.x + nx * r['width'] / 2, m.y + nz * r['width'] / 2
            d = hit(x, z, nx, nz, 3.4) if inside(x, z) else None
            h = house(x + nx * (d + 0.25), z + nz * (d + 0.25)) if d is not None else None
            prof.append((d, h, x, z, nx, nz) if d is not None and h is not None and free_of_lanes(x + nx * d, z + nz * d, i) else None)
        a = 0
        while a < len(prof):
            if prof[a] is None: a += 1; continue
            b = a
            while b + 1 < len(prof) and prof[b + 1] and prof[b + 1][1] == prof[a][1] and prof[b + 1][4] * prof[a][4] + prof[b + 1][5] * prof[a][5] > 0.985 and max(p[0] for p in prof[a:b + 2]) - min(p[0] for p in prof[a:b + 2]) < 0.4: b += 1
            long = (b - a) * STEP
            if long >= 1.2:
                runs += 1; m = max(1, round(long / 1.7)); w = long / m
                for k in range(m):
                    u, v = a + round(k * (b - a) / m), a + round((k + 1) * (b - a) / m); part = prof[u:v + 1]; near, deep = min(p[0] for p in part), max(p[0] for p in part); c = part[len(part) // 2]
                    if near < 0.13: continue  # (it would stand in the lanes)
                    p0, p1 = part[0], part[-1]; wide = min(2.4, math.hypot(p1[2] - p0[2], p1[3] - p0[3])); nx, nz = c[4], c[5]; mx, mz = (p0[2] + p1[2]) / 2 + nx * near, (p0[3] + p1[3]) / 2 + nz * near
                    if wide < 0.95: continue
                    slots.append(dict(x=mx, z=mz, nx=-nx, nz=-nz, w=wide, room=near, back=deep - near, h=c[1], street=r['name'] or '', up=2 if r['id'] in KERB else 0, run=runs, i=k, n=m))
            a = b + 1
print(len(S), 'walls;', runs, 'runs of wall;', len(slots), 'places')
# (one wall seen from two streets' ends: the nearer stays)
slots.sort(key=lambda s: s['room']); kept, near = [], collections.defaultdict(list)
for s in slots:
    k = (int(s['x'] // 3), int(s['z'] // 3)); c = [q for u in (-1, 0, 1) for v in (-1, 0, 1) for q in near[(k[0] + u, k[1] + v)]]
    if any(math.hypot(q['x'] - s['x'], q['z'] - s['z']) < (q['w'] + s['w']) * 0.46 for q in c): continue
    near[k].append(s); kept.append(s)
slots = kept

# ---- the quarters ----
def hood(x, z):
    if 118 < x < 205 and z < -224: return 'chinatown'
    if x > 385 and z < 160: return 'hill'
    if x > 250 and z > 160: return 'yard'
    if -60 < x < 215 and z > 118: return 'wharf'
    if z > 20: return 'sw'
    if x < -190: return 'foggy'
    if x < 0: return 'west'
    return 'penn'
# (as it stands over the door, where the map has it otherwise; what is inside a museum's court or has its marquee already)
SAY = {'Shakspeare Theatre Company - Sydney Harmon Hall': 'Sidney Harman Hall', 'Shakespeare Theatre Company - Klein Theater': 'Klein Theatre', 'Woolly Mammoth Theatre Company': 'Woolly Mammoth', 'Homewood Suites by Hilton Washington DC Capitol-Navy Yard': 'Homewood Suites', 'Willard InterContinental Hotel': 'Willard'}
SKIP = re.compile(r'^(Courtyard Cafe|National Theatre|Mead Theatre Lab|Editors)')
shops, D = {}, load(U + 'shops.json')
for k, l in D.items():
    if k == 'meta': continue
    for e in l:
        n = e.get('name', ''); x = sum(p[0] for p in e['pts']) / len(e['pts']); z = sum(p[1] for p in e['pts']) / len(e['pts'])
        n = SAY.get(n, n)
        if not n or SKIP.search(n) or '\ufffd' in n or not inside(x, z) or e.get('shop') == 'vacant' or k in ('museum', 'gallery') or re.search(r'ATM|Vacant|closed|Food Court', n, re.I) or str(e.get('level', '0')) not in ('0', '0;1', '1', '-1;0'): continue
        q = f"{k} {e.get('amenity', '')} {e.get('shop', '')} {e.get('cuisine', '')}"
        kind = 'hotel' if k == 'hotel' else 'theatre' if k in ('theatre', 'cinema') else 'bank' if k == 'bank' else 'bar' if re.search(r'\bbar\b|pub|nightclub|alcohol|wine|cannabis', q) else 'cafe' if re.search('cafe|coffee|bakery|ice_cream|pastry|donut', q) else 'food' if re.search('restaurant|fast_food|food', q) else 'shop'
        shops[(n, round(x / 4), round(z / 4))] = dict(name=re.sub(r'\s+', ' ', n), kind=kind, x=x, z=z, street=e.get('addr:street', ''), out=e.get('outdoor_seating') == 'yes', q=q)
shops = list(shops.values()); pt = STRtree([Point(s['x'], s['z']) for s in slots]); pairs = []
ORDER = dict(theatre=0, hotel=0.5)
for k, s in enumerate(shops):
    p = Point(s['x'], s['z'])
    for j in pt.query(p.buffer(13)):
        q = slots[int(j)]; d = p.distance(Point(q['x'], q['z'])); idn = H[q['h']]['id']
        if d > (13 if shops[k]['kind'] not in ('hotel', 'theatre') else 9) or NO.search(idn): continue
        if not OPEN.match(idn) and d > 7: continue
        pairs.append((d + (5 if s['street'] and q['street'] and s['street'] != q['street'] else 0) + ORDER.get(s['kind'], 4) + (3 if q['room'] < 0.3 else 0), k, int(j)))
done = set()
for d, k, j in sorted(pairs):
    if k in done or 'name' in slots[j]: continue
    done.add(k); slots[j].update(name=shops[k]['name'], kind=shops[k]['kind'], out=shops[k]['out'], q=shops[k]['q'])
# ---- a lobby to every house of offices, nameless fronts beside the named ones ----
MORE = dict(penn=.34, chinatown=.75, hill=.3, wharf=.5, yard=.3, foggy=.2, west=.3, sw=.14); byrun, byhouse = collections.defaultdict(list), collections.defaultdict(list)
for s in slots: byrun[s['run']].append(s); byhouse[s['h']].append(s)
for h, l in byhouse.items():
    b = H[h]; plain = OPEN.match(b['id']) and not NO.search(b['id']) and not re.search(r'row|house|federal_pair|greek|carriage|queen|limestone|italianate|empire|townhouse', b['u'])
    if not plain: continue
    free = [s for s in l if 'name' not in s]
    if b['h'] > 3.2 and free:
        m = max(free, key=lambda s: (s['n'] - abs(s['i'] - (s['n'] - 1) / 2) * 1.5) + s['room'] + rnd(s['x'], s['z'])); m['kind'] = 'lobby'
    for s in free:
        if 'kind' not in s and rnd(s['x'], s['z'], 3) < MORE[hood(s['x'], s['z'])] * (1 if any('name' in q for q in byrun[s['run']]) else .5 if b['h'] > 2 else .15): s['kind'] = 'shop' if rnd(s['z'], s['x']) < .8 else 'food'
slots = [s for s in slots if 'kind' in s]
hoods, kinds = ['penn', 'chinatown', 'hill', 'wharf', 'yard', 'foggy', 'west', 'sw'], ['shop', 'cafe', 'food', 'bar', 'bank', 'hotel', 'theatre', 'lobby']
ZH = [('bank', '銀行'), ('hotel', '酒店'), ('cinema|theatre', '戲院'), ('coffee|cafe', '咖啡'), ('pharmacy|chemist', '藥房'), ('bubble_tea', '珍珠奶茶'), ('bakery|pastry|donut', '餅家'), ('chinese', '中餐館'), ('ice_cream', '雪糕'), ('bar|pub', '酒吧'), ('restaurant|fast_food|food', '餐廳'), ('optician', '眼鏡'), ('clothes|shoes', '服裝'), ('hairdresser|beauty', '美容'), ('gift', '禮品'), ('', '商店')]
who, keys, out = [], {}, []
for s in sorted(slots, key=lambda s: (hoods.index(hood(s['x'], s['z'])), s['x'])):
    b = H[s['h']]; k = (b['id'], b['x'], b['z'])
    if k not in keys: keys[k] = len(who); who.append([b['id'], b['x'], b['z']])
    hd = hood(s['x'], s['z']); zh = next(z for r, z in ZH if re.search(r, s.get('q', ''))) if hd == 'chinatown' and s.get('name') else ''
    out.append([round(s['x'], 2), round(s['z'], 2), round(math.atan2(s['nx'], s['nz']), 3), round(s['w'], 2), round(s['room'], 2), round(s['back'], 2), hoods.index(hd), kinds.index(s['kind']), keys[k], (1 if s.get('out') else 0) + s['up'], s.get('name', ''), *([zh] if zh else [])])
f = os.path.join(ROOT, 'assets', 'levels', 'dc_fronts.json')
json.dump(dict(meta=dict(source='names: OpenStreetMap contributors, ODbL 1.0', by='tools/build_dc_fronts.py', row='x, z, turn, width, to the lanes, how far the wall steps back, quarter, kind, house, tables outside (+2: on the higher pavement before the houses), name, in Chinese'), hoods=hoods, kinds=kinds, houses=who, fronts=out), open(f, 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
print(len(shops), 'shops,', len(done), 'placed;', len(out), 'fronts', collections.Counter(kinds[o[7]] for o in out), collections.Counter(hoods[o[6]] for o in out), os.path.getsize(f) // 1024, 'KB')
print('without a wall:', [s['name'] for k, s in enumerate(shops) if k not in done and s['kind'] in ('hotel', 'theatre')])
