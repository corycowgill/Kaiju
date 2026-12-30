"""What stands on Washington's pavements: assets/levels/dc_streets.json.

  node tools/dump_dc_layout.mjs layout.json
  python tools/build_dc_streets.py layout.json survey_folder

Lamps by the District's own list (globes on fluted posts, twin twenty-foot globes, pendants on arms), bus stops, bike docks, post boxes,
the Metro's pylons where a way down is inside a house, hydrants, street names at the crossings. The game's streets are wider than life: each
thing is moved to the kerb of the street it belongs to, on its own side, and along it to where there is room between the trees.
layout.json: the city as the game lays it. survey_folder: furniture.json, dc_street_lights.json, dc_metro_entrances.json.
Data: OpenStreetMap contributors, ODbL 1.0; DC Open Data (OCTO, DDOT), CC BY 4.0. Needs shapely.
"""
import json, math, os, re, sys, collections
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import affinity, make_valid, prepare

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda f: json.load(open(f, encoding='utf8'))
L, U = load(sys.argv[1]), sys.argv[2].rstrip('/') + '/'
AS = os.path.join(ROOT, 'assets', 'levels')
PK, FW, SG = load(AS + '/dc_parks.json'), load(AS + '/dc_freeways.json'), load(AS + '/dc_signals.json')['signals']
B = L['bounds']; SW = 1.2
inside = lambda x, z, p=1.0: B['minX'] + p < x < B['maxX'] - p and B['minZ'] + p < z < B['maxZ'] - p

# ---- what is taken ----
roads = [r for r in L['roads'] if not r['expressway'] and len(r['points']) > 1]
# (where the kerb comes in before the houses, dc_lanes.json: the lanes are so much narrower, and the pavement begins there)
KERB = {i: v['k'] for i, v in load(AS + '/dc_lanes.json')['lanes'].items() if v.get('k')}
for r in roads: r['wide'] = r['width']; r['width'] = 2 * KERB.get(r['id'], r['width'] / 2)
line = [LineString(r['points']) for r in roads]; rt = STRtree(line)
lanes = unary_union([l.buffer(r['width'] / 2 + 0.04, cap_style=2, join_style=2, mitre_limit=2) for l, r in zip(line, roads)]); prepare(lanes)
def placed(l):
    if l.get('ring'):
        c, s = math.cos(l['rot']), math.sin(l['rot']); return make_valid(Polygon([(l['x'] + a * c + b * s, l['z'] - a * s + b * c) for a, b in l['ring']]))
    return affinity.translate(affinity.rotate(box(-l['w'] / 2, -l['d'] / 2, l['w'] / 2, l['d'] / 2), -l['rot'], origin=(0, 0), use_radians=True), l['x'], l['z'])
stands = [placed(l) for l in [*L['landmarks'], *L['buildings']]]
stands += [affinity.translate(affinity.rotate(box(-w / 2, -d / 2, w / 2, d / 2), -ry, origin=(0, 0), use_radians=True), x, z) for n, x, z, w, d, ry in (s[:6] for s in L['sites'])]
stands += [LineString([p[:2] for p in w['p']]).buffer(w['hw'] + 0.15, cap_style=2) for w in FW['ways']]
stands += [make_valid(Polygon(w['polygon'], [h for h in w['holes'] if len(h) > 3])) for w in L['water']]
st = STRtree(stands)
CELL, took = 2.0, collections.defaultdict(list)
def take(x, z, r): took[(int(x // CELL), int(z // CELL))].append((x, z, r))
def room(x, z, r):
    i, j = int(x // CELL), int(z // CELL)
    return not any(math.hypot(x - a, z - b) < r + q for u in range(i - 1, i + 2) for v in range(j - 1, j + 2) for a, b, q in took[(u, v)])
for l in PK['trees'].values():
    for i in range(0, len(l), 2): take(l[i] / 10, l[i + 1] / 10, 0.16)
for k, n, r in (('lamps', 2, 0.1), ('benches', 3, 0.3), ('bollards', 2, 0.06), ('bins', 2, 0.1)):
    for i in range(0, len(PK[k]), n): take(PK[k][i] / 100, PK[k][i + 1] / 100, r)
for x, z in SG: take(x, z, 0.5)

def clear(x, z, r):
    p = Point(x, z); return inside(x, z) and room(x, z, r) and not lanes.intersects(p.buffer(r * 0.8)) and all(stands[i].distance(p) > r for i in st.query(p.buffer(r)))
def kerb(x, z, off, r, long=None, reach=5, wide=0, most=9, want=None):
    """The place at the kerb of the nearest street, on (x, z)'s side, off from the kerb's edge: (x, z, the way the street is seen from there, road), r round it clear (long: a row of that length)."""
    p = Point(x, z); near = sorted(((line[i].distance(p) - roads[i]['width'] / 2, i) for i in rt.query(p.buffer(12))), key=lambda t: t[0])
    for d, i in near[:4]:
        if d > most or roads[i]['wide'] < wide or (want and not re.search(want, roads[i]['name'] or '')): continue
        l, w = line[i], roads[i]['width'] / 2 + off; k0 = l.project(p); a, b = l.interpolate(max(0, k0 - 0.3)), l.interpolate(min(l.length, k0 + 0.3)); s = 1 if (b.x - a.x) * (z - a.y) - (b.y - a.y) * (x - a.x) >= 0 else -1
        for n in range(int(reach / 0.35) * 2 + 1):
            k = k0 + (n + 1) // 2 * 0.35 * (1 if n % 2 else -1)
            if k < 0.6 or k > l.length - 0.6: continue
            a, b = l.interpolate(k - 0.3), l.interpolate(k + 0.3); q = math.hypot(b.x - a.x, b.y - a.y) or 1; ux, uz = (b.x - a.x) / q, (b.y - a.y) / q; m = l.interpolate(k); X, Z = m.x - uz * w * s, m.y + ux * w * s
            n1 = int(max(0, (long or 0) / 2 - r) / r + 0.99)
            spots = [(X + ux * t * ((long or 0) / 2 - r) / max(1, n1), Z + uz * t * ((long or 0) / 2 - r) / max(1, n1)) for t in range(-n1, n1 + 1)] if long else [(X, Z)]
            if long and any(roads[j]['name'] != roads[i]['name'] and line[j].distance(Point(X, Z)) < roads[j]['wide'] / 2 + 1.3 + (long / 2 if abs(ux * (line[j].coords[-1][0] - line[j].coords[0][0]) + uz * (line[j].coords[-1][1] - line[j].coords[0][1])) < 0.7 * line[j].length else 0) for j in rt.query(Point(X, Z).buffer(7))): continue  # (nor on the crosswalk)
            if all(clear(u, v, r) for u, v in spots):
                for u, v in spots: take(u, v, r)
                return X, Z, math.atan2(uz * s, -ux * s), roads[i], (ux, uz, s)
    return None
# (ry: a thing's own +z looks at the street: the street lies toward (uz s, -ux s) from the kerb, and +z turned by ry points to (sin ry, cos ry))

out = collections.defaultdict(list); left = collections.Counter()
# (on the pavement laid before the houses, which is higher than the others: kind^)
def raised(q): return len(q) > 3 and q[3]['id'] in KERB and line[roads.index(q[3])].distance(Point(q[0], q[1])) < q[3]['wide'] / 2
def put(kind, q, *more): out[kind + ('^' if raised(q) else '')] += [round(q[0] * 100), round(q[1] * 100), round(q[2] * 100), *more]
FU = load(U + 'furniture.json'); at = lambda e: (sum(p[0] for p in e['pts']) / len(e['pts']), sum(p[1] for p in e['pts']) / len(e['pts']))

# ---- the Metro's brown pylons, where the way down is in a house or there was no room for it ----
done = [(m[0], m[1]) for m in PK['metro']]
for x, z, t in load(U + 'dc_metro_entrances.json')['entrances']:
    if 'ELEVATOR' in t['NAME'] or not inside(x, z) or any(math.hypot(x - a, z - b) < 7 for a, b in done): continue
    q = kerb(x, z, 0.75, 0.16, reach=4) or kerb(x, z, 0.22, 0.1, reach=9)
    if q: put('metro', q)
    else: left['metro'] += 1
# ---- buses: a flag at each stop, a glass shelter where the pavement is a wide street's ----
seen = []
for e in FU['bus_stop']:
    x, z = at(e)
    if not inside(x, z) or any(math.hypot(x - a, z - b) < 5 for a, b in seen): continue
    q = kerb(x, z, 0.62, 0.3, long=1.75, wide=4.9, reach=7)
    if q: put('shelter', q); f = (q[0] + q[4][0] * 1.15, q[1] + q[4][1] * 1.15); put('stop', (*f, q[2], q[3])); take(*f, 0.08)
    else:
        q = kerb(x, z, 0.2, 0.08, reach=7)
        if not q: left['stop'] += 1; continue
        put('stop', q)
    seen.append((x, z))
# ---- the red bikes' docks ----
for e in FU['bicycle_rental']:
    x, z = at(e); n = min(3, max(1, round(int(e.get('capacity', '15')) / 8)))
    for k in range(n, 0, -1):
        q = kerb(x, z, 0.58, 0.32, long=1.55 * k, reach=9)
        if q: break
    if not q: left['bikes'] += 1; continue
    for i in range(k): put('bikes', (q[0] + q[4][0] * 1.55 * (i - (k - 1) / 2), q[1] + q[4][1] * 1.55 * (i - (k - 1) / 2), q[2], q[3]))
for e in FU['post_box']:
    if 'removed' in e.get('operator', '') or e.get('operator') in ('UPS', 'FedEx'): continue
    q = kerb(*at(e), 0.3, 0.12)
    if q: put('post', q)
# ---- the lamps ----
LAMPS = load(U + 'dc_street_lights.json')['lights']
KIND = {'TW20': 'twin', "L'Enfant Twin": 'twin', 'PP': 'arm', '5A': 'arm', 'WP': 'arm', '3A': 'arm', 'TRF': 'arm', 'ARL': 'arm', 'HM': 'arm', "L'Enfant 5": 'enfant', 'Upright': 'globe', '716': 'globe', '16': 'globe', '18': 'globe'}
GAP = {'globe': 3.4, 'twin': 4.6, 'arm': 8.5, 'enfant': 4}; near = collections.defaultdict(list); parks = PK['lamps']
for i in range(0, len(parks), 2): near['all'].append((parks[i] / 100, parks[i + 1] / 100))
for l in LAMPS:
    k = KIND.get(l[3]) or ('globe' if l[4] in ('14', '16', '18') else 'arm' if l[4] in ('30', '40') else None); x, z = l[0], l[1]
    if not k or not inside(x, z): continue
    if any(math.hypot(x - a, z - b) < GAP[k] for a, b in near[k]) or any(math.hypot(x - a, z - b) < 2 for a, b in near['all']): continue
    q = kerb(x, z, 0.16, 0.07, reach=1.8, wide=4.9 if k != 'globe' else 0, most=5)
    if not q or any(math.hypot(q[0] - a, q[1] - b) < GAP[k] * 0.8 for a, b in near[k]) or any(math.hypot(q[0] - a, q[1] - b) < 1.6 for a, b in near['all']): left[k] += 1; continue
    near[k].append(q[:2]); near['all'].append(q[:2]); put(k, q)
# ---- hydrants: as mapped, and one to a block where the map has none ----
hy = []
def hydrant(x, z):
    q = kerb(x, z, 0.2, 0.08)
    if q and not any(math.hypot(q[0] - a, q[1] - b) < 6 for a, b in hy): hy.append(q[:2]); put('hydrant', q)
for e in FU['fire_hydrant']: hydrant(*at(e))
rnd = lambda *a: (math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1
corners = collections.defaultdict(list)
for i, (l, r) in enumerate(zip(line, roads)):
    for k in range(int(l.length // 16) + 1):
        m = l.interpolate(8 + k * 16 + rnd(i, k) * 4)
        if 8 + k * 16 < l.length and inside(m.x, m.y) and not any(math.hypot(m.x - a, m.y - b) < 14 for a, b in hy): hydrant(m.x + rnd(i, k, 1) - 0.5, m.y + rnd(i, k, 2) - 0.5)
# ---- downtown's corners and stops: newspaper boxes, litter bins, the parking kiosks, planters ----
town = lambda x, z: (-420 < x < 260 and z < -128) or (200 < x < 470 and z < -170) or (100 < x < 260 and 60 < z < 262) or (x > 395 and 55 < z < 140) or (x > 390 and z > 200) or (-40 < x < 150 and 130 < z < 240)
stops = [(out[k][i] / 100, out[k][i + 1] / 100) for k in ('shelter', 'shelter^', 'metro', 'metro^') for i in range(0, len(out[k]), 3)] + [(m[0], m[1]) for m in PK['metro']]
for n, (x, z) in enumerate(stops):
    if town(x, z) and n % 3 != 1:
        q = kerb(x + 2.2, z + 2.2, 0.22, 0.13, long=0.72, reach=6)
        if q: put('papers', q)
    q = kerb(x - 1.4, z - 1.4, 0.24, 0.1, reach=5)
    if q: put('can', q)
for i, (l, r) in enumerate(zip(line, roads)):
    for k in range(int(l.length // 11) + 1):
        m = l.interpolate(min(l.length, 5 + k * 11 + rnd(i, k, 5) * 3)); x, z = m.x, m.y
        if not inside(x, z) or not town(x, z): continue
        kind = ('can', 'kiosk', 'planter', 'can', 'box', 'planter')[int(rnd(i, k, 7) * 6)]
        q = kerb(x + rnd(i, k, 3) - 0.5, z + rnd(i, k, 4) - 0.5, 0.2 if kind != 'planter' else 0.34, 0.11 if kind != 'planter' else 0.2, reach=4)
        if q: put(kind, q)
# ---- what guards the state's houses: bollards as mapped, at the kerb where they came to stand in the lanes; steel wedges, booms and booths at their drives ----
BA = load(U + 'barriers.json'); DR = [LineString(r['pts']) for r in load(U + 'roads.json')['service'] if len(r['pts']) > 1]; dt = STRtree(DR)
got = collections.defaultdict(list)
def new(x, z, r):
    c = (int(x // 2), int(z // 2))
    if any(math.hypot(x - a, z - b) < r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in got[(c[0] + i, c[1] + j)]): return False
    got[c].append((x, z)); return True
for i in range(0, len(PK['bollards']), 2): new(PK['bollards'][i] / 100, PK['bollards'][i + 1] / 100, 0)
for e in BA['bollard']:
    P = e['pts']
    if len(P) > 1: l = LineString(P); P = [l.interpolate(k * 0.36).coords[0] for k in range(int(l.length / 0.36) + 1)]
    for x, z in P:
        if not inside(x, z): continue
        if clear(x, z, 0.05):
            if new(x, z, 0.24): put('bollard', (x, z, 0)); take(x, z, 0.05)
            continue
        q = kerb(x, z, 0.15, 0.05, reach=0.7, most=1.6)
        if q and new(q[0], q[1], 0.24): put('bollard', q)
def drive(x, z):
    p = Point(x, z); i = dt.nearest(p); l = DR[i]; k = l.project(p); a, b = l.interpolate(max(0, k - 0.4)), l.interpolate(min(l.length, k + 0.4)); return math.atan2(b.x - a.x, b.y - a.y)
for kind, l in (('wedge', BA['wedge']), ('boom', BA['lift_gate'])):
    for e in l:
        x, z = at(e); ry = drive(x, z); c, s = math.cos(ry), math.sin(ry)
        if not clear(x, z, 0.34) or not new(x, z, 1.2): left[kind] += 1; continue
        take(x, z, 0.45); put(kind, (x, z, ry))
        for t in (0.85, -0.85, 1.05, -1.05):
            if clear(x + c * t, z - s * t, 0.27): take(x + c * t, z - s * t, 0.3); put('booth', (x + c * t, z - s * t, ry)); break
# ---- the brown maps for visitors ----
for e in FU['information']:
    if e.get('information') in ('office', 'visitor_centre'): continue
    x, z = at(e); q = (x, z, 0) if clear(x, z, 0.2) else kerb(x, z, 0.4, 0.16, reach=3, most=3)
    if q and new(q[0], q[1], 2.5): put('info', q); len(q) < 4 and take(x, z, 0.2)
# ---- on the lamps: the quarters' banners, and the flags of the country and the District down Pennsylvania Avenue ----
def quarter(x, z):
    if 100 < x < 200 and z < -222: return 0  # Chinatown
    if 55 < x < 200 and -222 < z < -150: return 1  # Penn Quarter
    if x < -270 and z < -120: return 2  # Foggy Bottom
    if x > 400 and 40 < z < 160: return 3  # Capitol Hill
    if -40 < x < 210 and z > 170: return 4  # the Wharf
    if x > 330 and z > 170: return 5  # the Capitol Riverfront
AV = [line[i] for i, r in enumerate(roads) if re.match('Pennsylvania Avenue Northwest', r['name'] or '')]; n = 0
# (the avenue's own twin lamps, from the Capitol to 15th Street, where the parks' plan has only a globe or nothing)
for l in AV:
    for k in range(int(l.length / 5) + 1):
        for s in (1, -1):
            t = min(l.length, 1 + k * 5); a, b, m = l.interpolate(max(0, t - 0.3)), l.interpolate(min(l.length, t + 0.3)), l.interpolate(t); d = math.hypot(b.x - a.x, b.y - a.y) or 1; x, z = m.x - (b.y - a.y) / d * 4 * s, m.y + (b.x - a.x) / d * 4 * s
            if not -60 < x < 300: continue
            q = kerb(x, z, 0.18, 0.07, reach=1.8, most=3, want='Pennsylvania')
            if q and all(math.hypot(q[0] - a, q[1] - b) > 3.6 for a, b in near['twin']): near['twin'].append(q[:2]); put('twin', q)
TWINS = [(out[k][i] / 100, out[k][i + 1] / 100) for k in ('twin', 'twin^') for i in range(0, len(out[k]), 3)]
for k in ('globe', 'globe^'):  # (a globe right beside a twin lamp is one too many)
    l = out[k]; out[k] = [v for i in range(0, len(l), 3) if all(math.hypot(l[i] / 100 - a, l[i + 1] / 100 - b) > 1.9 for a, b in TWINS) for v in l[i:i + 3]]
for k in ('twin', 'twin^', 'globe', 'globe^'):
    l = out[k]
    for i in range(0, len(l), 3):
        x, z, ry = l[i] / 100, l[i + 1] / 100, l[i + 2] / 100; up = '^' if k.endswith('^') else ''
        if k.startswith('twin') and -60 < x < 300 and min(a.distance(Point(x, z)) for a in AV) < 5: out['flags' + up] += l[i:i + 3]; continue
        h = quarter(x, z); n += 1
        if h is not None and n % (2 if k.startswith('twin') else 3) == 0: out[f'banner{h}{up}'] += l[i:i + 3]
# ---- white posts between the cycle tracks and the lanes; shared scooters left at the corners ----
LN = load(AS + '/dc_lanes.json')['lanes']; TW = dict(pair=0.92, track=0.56)
for l, r in zip(line, roads):
    m = LN.get(r['id'], {}); w = r['width'] / 2
    for side, s in (('l', -1), ('r', 1)):
        if m.get(side) not in TW or w <= (2 if r['wide'] > 6 else 1.6): continue
        o = s * (w - 0.06 - TW[m[side]] - 0.13); k = 3.2
        while k < l.length - 3.2:
            a, b = l.interpolate(k - 0.2), l.interpolate(k + 0.2); q = math.hypot(b.x - a.x, b.y - a.y) or 1; ux, uz = (b.x - a.x) / q, (b.y - a.y) / q; p = l.interpolate(k); x, z = p.x - uz * o, p.y + ux * o
            if inside(x, z) and not any(j_ != r['id'] and line[j].distance(Point(x, z)) < roads[j]['wide'] / 2 + 1.4 for j in rt.query(Point(x, z).buffer(5)) for j_ in (roads[j]['id'],) if roads[j]['name'] != r['name']): out['flex'] += [round(x * 100), round(z * 100), 0]
            k += 0.95
for i, (l, r) in enumerate(zip(line, roads)):
    for k in range(int(l.length // 22) + 1):
        m = l.interpolate(min(l.length, 3 + k * 22 + rnd(i, k, 11) * 12))
        if inside(m.x, m.y) and town(m.x, m.y) and rnd(i, k, 13) < 0.34:
            q = kerb(m.x + rnd(i, k, 14) - 0.5, m.y + rnd(i, k, 15) - 0.5, 0.5, 0.16, long=0.62, reach=5)
            if q: put('scooter', q)
# ---- the names of the streets, at the crossings ----
SHORT = [('Northwest', 'NW'), ('Northeast', 'NE'), ('Southwest', 'SW'), ('Southeast', 'SE'), ('Street', 'ST'), ('Avenue', 'AVE'), ('Drive', 'DR'), ('Place', 'PL'), ('Road', 'RD'), ('Circle', 'CIR'), ('Square', 'SQ'), ('Boulevard', 'BLVD'), ('Parkway', 'PKWY'), ('Promenade', 'PROM'), ('Court', 'CT'), ('Terrace', 'TER')]
def short(n):
    for a, b in SHORT: n = re.sub(r'\b' + a + r'\b', b, n)
    return n.upper()
names, plates = [], []
by = collections.defaultdict(list)
for i, r in enumerate(roads):
    if r['kind'] == 'alley' or not r['name'] or not re.search(r'(Street|Avenue|Drive|Place|Way|Road|Circle|Promenade|Square)\b', r['name']): continue
    by[r['name']].append(i)
cross, keys = [], list(by)
for u in range(len(keys)):
    for v in range(u + 1, len(keys)):
        for i in by[keys[u]]:
            for j in by[keys[v]]:
                if line[i].distance(line[j]) > 0.4: continue
                p = line[i].intersection(line[j]) if line[i].intersects(line[j]) else line[i].interpolate(line[i].project(Point(line[j].interpolate(line[j].project(line[i].centroid)).coords[0])))
                p = p.centroid
                if inside(p.x, p.y, 2) and not any(math.hypot(p.x - a, p.y - b) < 7 for a, b, *_ in cross): cross.append((p.x, p.y, i, j))
for x, z, i, j in cross:
    def way(n):
        k = line[n].project(Point(x, z)); a, b = line[n].interpolate(max(0, k - 1)), line[n].interpolate(min(line[n].length, k + 1)); q = math.hypot(b.x - a.x, b.y - a.y) or 1; return (b.x - a.x) / q, (b.y - a.y) / q
    (ax, az), (bx, bz) = way(i), way(j); wa, wb = roads[i]['width'] / 2 + 0.25, roads[j]['width'] / 2 + 0.25; det = ax * bz - az * bx
    if abs(det) < 0.35: continue
    best = None
    for sa in (1, -1):
        for sb in (1, -1): # (the corner: wa off the one, wb off the other)
            X, Z = x + (bx * wa * sa + ax * wb * sb) / abs(det), z + (bz * wa * sa + az * wb * sb) / abs(det)
            if clear(X, Z, 0.07): best = best or (X, Z)
    if not best: left['plates'] += 1; continue
    take(*best, 0.08); row = [round(best[0] * 100), round(best[1] * 100)]
    for n, (dx, dz) in ((i, (ax, az)), (j, (bx, bz))):
        s = short(roads[n]['name'])
        if s not in names: names.append(s)
        row += [names.index(s), round(math.atan2(-dz, dx) * 100)]
    plates.append(row)
out = {k: v for k, v in out.items()}
json.dump({'meta': {'units': 'hundredths of a game unit (0.2 u a metre, +X east, -Z north); each thing x, z, ry (its +z to the street); kind^: on the higher pavement before the houses', 'source': 'OpenStreetMap contributors, ODbL 1.0; DC Open Data (OCTO / DDOT), CC BY 4.0, https://opendata.dc.gov'}, 'at': out, 'names': names, 'plates': plates}, open(AS + '/dc_streets.json', 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
print({k: len(v) // 3 for k, v in out.items()}, 'plates', len(plates), 'names', len(names), 'left out', dict(left), os.path.getsize(AS + '/dc_streets.json') // 1024, 'KB')
