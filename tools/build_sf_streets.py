"""San Francisco's streets from the map: assets/levels/sf_streets.json (src/levels/sfStreets.js reads it).

    python -X utf8 tools/build_sf_streets.py <folder of extracts>

The extracts are OpenStreetMap features (Overpass, December 2026; OpenStreetMap contributors, ODbL 1.0), already in the layout's frame
(0.2 units a metre, +x east, -z north) but for ways.json, which is only read for its tags:
  ways.json              way[highway] of the city, as Overpass gives it
  sf_rails.json          tram, cable car, light rail and railway tracks, their stops, subway entrances, the route relations
  sf_trolleywires.json   the streets under trolleybus wires
  sf_furniture.json      post boxes, bicycle docks and racks, toilets, telephones, information boards
  sf_shops.json          shops, cafes, bars, hotels: where, and of what kind (no names are kept but a few that are sights)
"""
import collections, heapq, json, math, os, re, sys

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda f: json.load(open(os.path.join(SRC, f), encoding='utf8'))
L = json.load(open(os.path.join(ROOT, 'assets/levels/sf_layout.json'), encoding='utf8'))
B = L['bounds']
inb = lambda p, m=0: B['minX'] - m < p[0] < B['maxX'] + m and -420 - m < p[1] < B['maxZ'] + m
R1 = lambda p: [round(p[0], 1), round(p[1], 1)]
R2 = lambda p: [round(p[0], 2), round(p[1], 2)]
dist = math.dist


def simple(pts, tol=0.06):
    """Douglas and Peucker."""
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz)
    far, at = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / l if l > 1e-6 else dist(pts[i], a)
        if d > far: far, at = d, i
    return [a, b] if far < tol else simple(pts[:at + 1], tol)[:-1] + simple(pts[at:], tol)


def joined(lines, tol=0.12):
    """Lines that only meet each other end to end, as one."""
    key = lambda p: (round(p[0] / tol), round(p[1] / tol)); ends = collections.defaultdict(list); left = {i: l[:] for i, l in enumerate(lines) if len(l) > 1}
    for i, l in left.items():
        for e in (0, -1): ends[key(l[e])].append(i)
    out = []
    while left:
        i, l = left.popitem()
        for back in (0, 1):
            while True:
                k = [j for j in ends[key(l[-1])] if j in left]
                if len(ends[key(l[-1])]) != 2 or not k: break
                n = left.pop(k[0]); l += (n if key(n[0]) == key(l[-1]) else n[::-1])[1:]
            l.reverse()
        out.append(l)
    return out


def clipped(pts, m=6):
    runs, run = [], []
    for p in pts:
        if inb(p, m): run.append(p)
        else:
            if len(run) > 1: runs.append(run)
            run = []
    if len(run) > 1: runs.append(run)
    return runs


# ---- how each street is marked: '<way><lanes><marks>' by the layout's road id. way: 'o' one way as it is drawn, 'r' one way back,
# '-' both ways; marks: b a lane for buses at the kerb, c such lanes down the middle, k a bicycle lane, g a protected one, d one of a pair
tags = {e['id']: e['tags'] for e in load('ways.json')['elements'] if e['type'] == 'way'}
num = lambda v: int(re.match(r'\d+', v).group()) if v and re.match(r'\d+', v) else 0
ways, one = {}, []
MID = ('Market Street', 'Van Ness Avenue', 'South Van Ness Avenue')
for r in L['roads']:
    t = tags.get(int(r['osm'].split('/')[1]))
    if not t or r.get('expressway'): continue
    way = {'yes': 'o', '1': 'o', 'true': 'o', '-1': 'r'}.get(t.get('oneway'), '-')
    n = num(t.get('lanes')); marks = ''
    if any(num(t.get(k)) for k in ('lanes:bus', 'lanes:psv', 'lanes:bus:forward', 'lanes:bus:backward')) or t.get('busway') or 'bus' in str(t.get('bus:lanes')): marks += 'b'
    if r['name'] in MID: marks = marks.replace('b', '') + 'c'
    cyc = [t.get('cycleway' + k) for k in ('', ':right', ':left', ':both')]
    if 'track' in cyc or 'separate' in cyc: marks += 'g'
    elif 'lane' in cyc: marks += 'k'
    ways[r['id']] = [way, n, marks]
    if way != '-': one.append((r, way))
near = lambda p, pts: min((dist(p, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)), (b[0] - a[0], b[1] - a[1])) for a, b in zip(pts, pts[1:]) for l2 in [((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) or 1]
                          for t in [max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2))])
by = collections.defaultdict(list)
for r, w in one: by[r['name']].append((r, w))
for r, w in one:
    a, b = r['points'][0], r['points'][-1]; m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; s = 1 if w == 'o' else -1
    if len(r['points']) > 2: m = r['points'][len(r['points']) // 2]
    for q, v in by[r['name']]:
        if q is r or not r['name']: continue
        d, (dx, dz) = near(m, q['points']); u = 1 if v == 'o' else -1
        if d < 9 and ((b[0] - a[0]) * dx + (b[1] - a[1]) * dz) * s * u < 0: ways[r['id']][2] += 'd'; break
WAYS = {k: f'{w}{n}{m}' for k, (w, n, m) in ways.items() if w != '-' or n or m}

# ---- rails. route: the two tracks of each line, end to end. track: every rail in the street, joined up
rail = load('sf_rails.json')


def chain(lines):
    segs = [l[:] for l in lines]; out = segs[0]
    if len(segs) > 1 and min(dist(out[-1], segs[1][0]), dist(out[-1], segs[1][-1])) > min(dist(out[0], segs[1][0]), dist(out[0], segs[1][-1])): out.reverse()
    for s in segs[1:]: out += (s if dist(out[-1], s[0]) <= dist(out[-1], s[-1]) else s[::-1])[1:]
    return out


ROUTE = {}
for r in rail['routes']:
    k = {'PH': 'hyde', 'PM': 'mason', 'C': 'california', 'F': 'f'}[r['ref']] + ('Out' if 'outbound' in r['name'] else 'In')
    ROUTE[k] = [R2(p) for p in simple(max(clipped(chain(r['lines']), 0), key=len))]
surface = lambda w: not w.get('tunnel') and int(w.get('layer', 0)) >= 0 and 'line' in w
cable = [l for k, l in ROUTE.items() if not k.startswith('f')]
oncable = lambda p: any(near(p, l)[0] < 0.4 for l in cable)
TRACK = {'cable': [], 'tram': [], 'rail': []}
for w in rail['ways']:
    if not surface(w) or w['railway'] not in ('tram', 'light_rail', 'rail'): continue
    k = 'rail' if w['railway'] == 'rail' else 'cable' if w['railway'] == 'tram' and oncable(w['line'][len(w['line']) // 2]) else 'tram'
    TRACK[k] += clipped(w['line'])
TRACK = {k: [[R2(p) for p in simple(l, 0.04)] for l in joined(v)] for k, v in TRACK.items()}
at = lambda f: [R1(n['at']) for n in rail['nodes'] if 'at' in n and inb(n['at']) and f(n)]
subway = at(lambda n: n.get('railway') == 'subway_entrance')
FSTOP = [p for p in at(lambda n: n.get('railway') == 'tram_stop') if any(near(p, ROUTE[k])[0] < 0.6 for k in ('fIn', 'fOut'))]
CSTOP = [p for p in at(lambda n: n.get('railway') == 'tram_stop') if oncable(p)]

# ---- the waterfront's reserve: the ground between the two carriageways of the Embarcadero and King Street, with the two tracks in it.
# [x, z, half its width] from pier 39 to the last of King Street
def way_through(a, b, ban=()):
    """The shortest way over the rails from near a to near b; what is in ban costs forty times as much."""
    key = lambda p: (round(p[0] / .12), round(p[1] / .12)); G, P = collections.defaultdict(list), {}
    for w in rail['ways']:
        if not surface(w) or w['railway'] not in ('tram', 'light_rail'): continue
        for p, q in zip(w['line'], w['line'][1:]): P[key(p)], P[key(q)] = p, q; G[key(p)].append((key(q), dist(p, q))); G[key(q)].append((key(p), dist(p, q)))
    s, t = (min(P, key=lambda k: dist(P[k], c)) for c in (a, b)); D, F, todo = {s: 0}, {}, [(0, s)]
    while todo:
        d, k = heapq.heappop(todo)
        if k == t: break
        for n, l in G[k]:
            c = d + l * (40 if frozenset((k, n)) in ban else 1)
            if c < D.get(n, 9e9): D[n], F[n] = c, k; heapq.heappush(todo, (c, n))
    o = [t]
    while o[-1] != s: o.append(F[o[-1]])
    return [P[k] for k in o[::-1]], {frozenset(e) for e in zip(o, o[1:])}


def onto(p, l):
    """The nearest point of a line."""
    best = None
    for a, b in zip(l, l[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]; u = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1))); q = (a[0] + dx * u, a[1] + dz * u)
        if best is None or dist(p, q) < dist(p, best): best = q
    return best


def every(l, step):
    out, rest = [l[0]], step
    for a, b in zip(l, l[1:]):
        d = dist(a, b); at = rest
        while at <= d: out.append((a[0] + (b[0] - a[0]) * at / d, a[1] + (b[1] - a[1]) * at / d)); at += step
        rest = at - d
    return out


ends = (212, -14), (146, 406); METRO_A, used = way_through(*ends); METRO_B, _ = way_through(*ends, used)
north = [p for p in every(ROUTE['fIn'][::-1], 2.5) if p[0] > -62 and p[1] < 1000]; cut = min(range(len(north)), key=lambda i: dist(north[i], ends[0])); north = north[:cut]
RESERVE = []
for line, other in ((north, ROUTE['fOut']), (every(METRO_A, 2.5), METRO_B)):
    for p in line:
        q = onto(p, other); g = dist(p, q)
        if 0.4 < g < 5.5: RESERVE.append([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, max(1.6, g / 2 + 0.95)])
for _ in range(3): RESERVE = [RESERVE[0]] + [[(a[i] + 2 * b[i] + c[i]) / 4 for i in range(3)] for a, b, c in zip(RESERVE, RESERVE[1:], RESERVE[2:])] + [RESERVE[-1]]
RESERVE = [[round(v, 2) for v in p] for p in RESERVE]

# (the light rail comes up out of its tunnel between the two streetcar tracks, by Folsom Street, and has the reserve to itself down King Street)
LRT_A, used = way_through((239.3, 21.7), ends[1]); LRT_B, _ = way_through((241.0, 21.2), ends[1], used)
MSTOP = [p for p in at(lambda n: n.get('railway') == 'tram_stop') if any(near(p, l)[0] < 0.6 for l in (LRT_A, LRT_B)) and p not in CSTOP]

# ---- wires
wires = [[R1(p) for p in simple(l, 0.12)] for l in joined([q for w in load('sf_trolleywires.json')['ways'] for q in clipped(w['line'], 2)], 0.2)]

# ---- what stands on the pavement
fur = collections.defaultdict(list)
for f in load('sf_furniture.json')['features']:
    if 'at' not in f or not inb(f['at']) or f.get('level', '0') not in ('0', None): continue
    k = {'post_box': 'post', 'bicycle_rental': 'dock', 'bicycle_parking': 'rack', 'toilets': 'wc', 'telephone': 'phone'}.get(f.get('amenity')) or ('info' if f.get('tourism') == 'information' and f.get('information') in ('board', 'map') else 'ad' if f.get('man_made') == 'advertising' else 'cabinet' if f.get('man_made') == 'street_cabinet' else None)
    if k == 'wc' and not re.search('ecaux|kiosk|public', json.dumps(f), re.I): continue
    if k: fur[k].append(R1(f['at']))
fur['subway'] = subway

# ---- shops, by kind
KIND = [('chinese', r'chinese|dim_sum|cantonese|hong_kong|szechuan|sichuan|taiwan'), ('noodle', r'noodle|ramen'), ('viet', r'vietnam|pho'), ('thai', r'thai|lao'), ('sushi', r'japan|sushi'), ('korean', r'korea'), ('indian', r'india|pakist|nepal|halal'), ('mex', r'mexic|taco|burrito|salvador'), ('pizza', r'pizza'),
        ('ital', r'italian|pasta'), ('burger', r'burger|american|diner|breakfast'), ('sea', r'seafood|fish|crab|oyster'), ('steak', r'steak'), ('sandwich', r'sandwich|deli|bagel')]
SHOP = {'convenience': 'market', 'supermarket': 'super', 'grocery': 'market', 'greengrocer': 'produce', 'deli': 'deli', 'alcohol': 'liquor', 'wine': 'liquor', 'beverages': 'liquor', 'bakery': 'bakery', 'pastry': 'bakery', 'tea': 'tea', 'coffee': 'cafe', 'gift': 'gifts', 'souvenir': 'gifts', 'jewelry': 'jewel', 'watches': 'jewel',
        'hairdresser': 'hair', 'beauty': 'nails', 'cosmetics': 'nails', 'massage': 'massage', 'laundry': 'laundry', 'dry_cleaning': 'cleaners', 'florist': 'flowers', 'books': 'books', 'clothes': 'fashion', 'shoes': 'fashion', 'bag': 'fashion', 'fashion_accessories': 'fashion', 'boutique': 'fashion', 'optician': 'optic', 'herbalist': 'herbs', 'butcher': 'butcher', 'seafood': 'seamarket',
        'hardware': 'hardware', 'doityourself': 'hardware', 'art': 'gallery', 'antiques': 'antiques', 'music': 'records', 'tattoo': 'tattoo', 'car_repair': 'auto', 'car_parts': 'auto', 'motorcycle_repair': 'auto', 'bicycle': 'bikes', 'copyshop': 'print', 'tobacco': 'smoke', 'cannabis': 'smoke', 'mobile_phone': 'phones', 'department_store': 'fashion', 'chemist': 'pharmacy', 'vacant': 'vacant', 'erotic': 'adult', 'furniture': 'furniture', 'pawnbroker': 'pawn', 'confectionery': 'candy', 'chocolate': 'candy', 'toys': 'toys', 'shoe_repair': 'shoes', 'tailor': 'tailor', 'pet': 'pets'}
AMEN = {'cafe': 'cafe', 'fast_food': 'food', 'bar': 'bar', 'pub': 'bar', 'bank': 'bank', 'pharmacy': 'pharmacy', 'nightclub': 'club', 'theatre': 'theatre', 'cinema': 'theatre', 'ice_cream': 'icecream', 'restaurant': 'food'}
shops = collections.defaultdict(list)
for f in load('sf_shops.json')['features']:
    if not inb(f['at']) or str(f.get('level', '0')).split(';')[0] not in ('0', '1', ''): continue
    s = f.get('cuisine', '') + ' ' + f.get('name', '')
    k = None
    if f.get('amenity') in ('restaurant', 'fast_food'): k = next((a for a, b in KIND if re.search(b, s, re.I)), 'food')
    k = k or AMEN.get(f.get('amenity')) or ('hotel' if f.get('tourism') in ('hotel', 'hostel', 'motel') else SHOP.get(f.get('shop'), 'shop'))
    if not any(dist(p, f['at']) < 0.45 for p in shops[k]): shops[k].append(R1(f['at']))

# (what is written over Chinatown's doors, sfFronts.js)
WORDS = {'wine': '酒家', 'dimsum': '點心', 'roast': '燒臘', 'noodle': '麵家', 'greens': '菜市', 'grocer': '雜貨', 'sea': '海鮮', 'cakes': '餅家', 'tea': '茶莊', 'jewels': '珠寶', 'gifts': '禮品', 'curios': '古玩', 'silk': '絲綢', 'herbs': '藥材', 'bank': '銀行', 'books': '書局', 'flowers': '花店', 'barber': '理髮'}
# the parklets: decks with tables in the parking lane
_g = json.load(open(os.path.join(sys.argv[1], 'sf_grounds.json'), encoding='utf8')); _g = _g['features'] if isinstance(_g, dict) else _g
fur['parklet'] = [[round(sum(p[i] for p in f['poly']) / len(f['poly']), 1) for i in (0, 1)] for f in _g if f.get('leisure') == 'parklet' and 'poly' in f]
# the ground inside the blocks that the map leaves bare: boxes [x0, z0, x1, z1] (the survey's list: sfQuarters.js yards)
YARD = [e['box'] for e in json.load(open(os.path.join(sys.argv[1], 'empty_ground.json'), encoding='utf8'))]


def forecourts():
    """What lies bare between the pavements and the walls, narrower than nine metres, and the tips of the blocks at Columbus Avenue and at
    Market Street: pavement as well. Flat rings x0, z0, x1, z1 .. (net.json: the streets as the game lays them, [ax, az, bx, bz, way, median, width];
    drawn.json: the houses as it stands them up, [x, z, w, d, h, [hw, hd, c, s] where one is turned, else 0])"""
    from shapely.geometry import LineString, Polygon, box
    from shapely.ops import unary_union
    P = lambda q: (lambda g: g if g.is_valid else g.buffer(0))(Polygon(q))
    net = json.load(open(os.path.join(sys.argv[1], 'net.json'), encoding='utf8'))['net']; F = dict(join_style=2)
    walk = unary_union([LineString([(a, b), (c, d)]).buffer(w / 2 + 1.15, quad_segs=3) for a, b, c, d, _, _, w in net if (a, b) != (c, d)])
    rect = lambda x, z, w, d, c, s: Polygon([(x + (c * u * w + s * v * d) / 2, z + (c * v * d - s * u * w) / 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    walls = unary_union([rect(x, z, o[0] * 2, o[1] * 2, o[2], o[3]) if o else rect(x, z, w, d, 1, 0) for x, z, w, d, h, o in json.load(open(os.path.join(sys.argv[1], 'drawn.json'))) if h > .3]); land = unary_union([walk, walls])
    wet = unary_union([P(w['polygon']) for w in L['water'] if len(w.get('polygon') or []) > 2]); used = unary_union([box(*y) for y in YARD] + [P(p['polygon']) for p in L['parks'] if len(p['polygon']) > 2] + [wet])
    all_ = box(L['bounds']['minX'], -420, L['bounds']['maxX'], L['bounds']['maxZ']); gaps = land.buffer(.9, **F).buffer(-.9, **F).difference(land).intersection(walk.buffer(2.6, quad_segs=1))
    tips = [g for g in all_.difference(unary_union([land, wet])).geoms if g.area < 70 and g.distance(walk) < .05]
    g = unary_union([gaps, *tips]).difference(used).buffer(-.12, **F).buffer(.2, **F).simplify(.08).intersection(all_)
    return [[round(v, 2) for p in list(q.exterior.coords)[:-1] for v in p] for q in g.geoms if q.area > .6 and not q.interiors]


COURT = forecourts(); print(len(COURT), 'forecourts,', sum(map(len, COURT)) // 2, 'corners')
out = {'source': 'OpenStreetMap contributors, ODbL 1.0', 'court': COURT, 'ways': WAYS, 'route': ROUTE, 'track': TRACK, 'fstop': FSTOP, 'cstop': CSTOP, 'reserve': RESERVE, 'metro': [[R2(p) for p in simple(l, 0.05)] for l in (LRT_A, LRT_B)], 'mstop': MSTOP, 'wires': wires, 'fur': dict(fur), 'shops': dict(sorted(shops.items())), 'words': WORDS, 'yard': YARD}
p = os.path.join(ROOT, 'assets/levels/sf_streets.json')
if os.path.exists(p): out['lots'] = json.load(open(p, encoding='utf8')).get('lots', []) # (tools/build_sf_lots.py)
json.dump(out, open(p, 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
print(os.path.getsize(p), 'bytes;', len(WAYS), 'ways', collections.Counter(w[0] for w in WAYS.values()), 'pairs', sum('d' in w for w in WAYS.values()))
print({k: len(v) for k, v in TRACK.items()}, 'wires', len(wires), {k: len(v) for k, v in fur.items()}, {k: len(v) for k, v in ROUTE.items()})
print({k: len(v) for k, v in shops.items()}, sum(map(len, shops.values())))
