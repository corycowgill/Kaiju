"""Seattle's shop fronts (assets/levels/seattle_fronts.json): every shop, bar and kitchen of the map with its own name on the nearest wall
that faces a street, and nameless lit fronts beside them where the street is a shopping street. Units .2 u a metre. +X east, -Z north.
1. python -I tools/build_seattle_fronts.py <survey data> <folder with game.json> slots.json       (where a front may stand)
2. in the running game: how far behind each slot its wall is (tools/seattle_front_walls.js gives walls.json)
3. python -I tools/build_seattle_fronts.py <survey data> <folder> slots.json walls.json"""
import json, math, random, re, runpy, sys
from collections import Counter
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import STRtree

R, S, D, OUT = Path(__file__).resolve().parent.parent, Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
src = (R / 'tools/build_seattle_blocks.py').read_text(encoding='utf8'); exec(src[src.index('def left('):src.index('# what the ground of')])  # (the quarters)
rnd = random.Random(7)
L = json.loads((R / 'assets/levels/seattle_layout.json').read_text(encoding='utf8'))
ways = [(LineString(r['points']), max(r['width'], 6 if r['class'] != 'minor' else 4), r.get('name') or '', r['width']) for r in L['roads'] if not r.get('expressway') and r['id'] != 'road_822' and len(r['points']) > 1]
roads = STRtree([g for g, *_ in ways]); ring = box(24, 242, 118, 398)
if len(sys.argv) < 5:
    shops = {}
    for f in S.glob('*.json'):
        d = json.loads(f.read_text(encoding='utf8'))
        for s in d.get('shops', []) if isinstance(d, dict) else []:
            if s.get('name') and str(s.get('level', '0')) in ('0', '1', '0;1', 'G') and not s.get('indoor') and not re.search(r'ATM|Vacant|Permanently|closed|FIFA|Pop-?up', s['name'], re.I): shops[(s['name'], round(s['at'][0] / 4), round(s['at'][1] / 4))] = s
    shops = list(shops.values())
    game = [b for b in json.loads((D / 'game.json').read_text(encoding='utf8'))['b'] if not b.get('f')]
    box_of = lambda b, k=0: Polygon([(b['x'] + u * c + v * s, b['z'] - u * s + v * c) for hw, hd, c, s in [b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0)] for u, v in ((-hw - k, -hd - k), (hw + k, -hd - k), (hw + k, hd + k), (-hw - k, hd + k))])
    P = [box_of(b) for b in game]; T = STRtree(P); slots = []
    for b, p in zip(game, P):
        own = (R / 'assets/buildings/seattle/heroes' / (b['u'] or '-')).exists() and b['h'] < 13 and not re.search(r'garage|parking|hospital|clinic|school|church|cathedral|courthouse|armory|port_|coast_guard|captain|naval|storage|kiro|komo|apartments|condo', b['id'])  # (a house with a model of its own)
        if not (own or re.search(r'seattle_(low|belltown|pioneer|podium|terracotta|warehouse|officeslab)', b['u'] or '')) or b['h'] < 1.15 or p.intersects(ring): continue
        hw, hd, c, s = b['o'] or (b['w'] / 2, b['d'] / 2, 1, 0)
        for nu, nv, half, off in ((0, 1, hw, hd), (0, -1, hw, hd), (1, 0, hd, hw), (-1, 0, hd, hw)):
            nx, nz = nu * c + nv * s, -nu * s + nv * c; mx, mz = b['x'] + nx * off, b['z'] + nz * off
            if half < 0.8: continue
            best = min(((ways[i][0].distance(Point(mx, mz)) - ways[i][1] / 2, i) for i in roads.query(Point(mx, mz).buffer(8))), default=(9, 0))
            if best[0] > 3.2: continue
            g = ways[best[1]][0]; q = g.interpolate(g.project(Point(mx, mz)))
            if (q.x - mx) * nx + (q.y - mz) * nz < 0.6 * math.hypot(q.x - mx, q.y - mz): continue  # (the wall looks at the street)
            n = max(1, round(half * 2 / 1.75)); w = min(2.3, half * 2 / n)
            for i in range(n):
                t = (i + 0.5) / n * 2 - 1; x, z = mx - nz * half * t, mz + nx * half * t
                a = Polygon([(x - nz * w * .45 * e + nx * o, z + nx * w * .45 * e + nz * o) for e, o in ((-1, .06), (1, .06), (1, .5), (-1, .5))])
                if any(P[j].intersects(a) and game[j] is not b for j in T.query(a)): continue
                slots.append(dict(x=round(x, 2), z=round(z, 2), nx=round(nx, 4), nz=round(nz, 4), w=round(w, 2), b=b['id'], bx=b['x'], bz=b['z'], h=hood(x, z), wall=(b['x'], b['z'], nu, nv), own=own, street=ways[best[1]][2]))
    pts = STRtree([Point(s['x'], s['z']) for s in slots]); pairs = []
    for k, s in enumerate(shops):
        p = Point(*s['at'])
        for j in pts.query(p.buffer(10)):
            d = p.distance(Point(slots[j]['x'], slots[j]['z']))
            if d < 10: pairs.append((d, k, int(j)))
    done = set()
    for d, k, j in sorted(pairs):
        if k in done or 'name' in slots[j]: continue
        s = shops[k]; slots[j]['name'] = s['name']; done.add(k); q = f"{s.get('amenity', '')} {s.get('shop', '')} {s.get('cuisine', '')}"
        slots[j]['kind'] = 'bar' if re.search('bar|pub|nightclub|alcohol|wine|cannabis', q) else 'cafe' if re.search('cafe|coffee|bakery|ice_cream|pastry', q) else 'food' if re.search('restaurant|fast_food|food', q) else 'shop'
    named = {s['wall'] for s in slots if 'name' in s}
    MORE = dict(pioneer=.7, id=.6, market=.8, belltown=.45, retail=.6, core=.35, slu=.3, denny=.4, uptown=.35, hill=.25, waterfront=.5, stadium=.3, sodo=.15)
    slots = [s for s in slots if 'name' in s or rnd.random() < MORE.get(s['h'], 0) * (1 if s['wall'] in named else .4 if not s['own'] else .7 if s['h'] == 'pioneer' else .2)]
    OUT.write_text(json.dumps(slots), encoding='utf8'); print(len(shops), 'shops,', len(done), 'placed; slots', len(slots), Counter(s['h'] for s in slots), 'named', Counter(s['h'] for s in slots if 'name' in s))
else:
    slots = json.loads(OUT.read_text(encoding='utf8')); walls = json.loads(Path(sys.argv[4]).read_text(encoding='utf8')); out, why = [], Counter()
    board = lambda t: t if len(t) <= 30 else (lambda c: c if len(c) <= 30 else c[:31].rsplit(' ', 1)[0])(re.sub(r'\s+[-–|@(].*$', '', t)).rstrip(' &,-')  # (as long as a board takes)
    for s, w in zip(slots, walls):
        # (w: how far out of the lot's edge the wall is at the left, the middle, the right at the height of a window; the same over a door)
        low = [v for v in w[:3] if v is not None]
        if w[1] is None or len(low) < 2: why['no wall'] += 1; continue
        if len(low) < 3:  # (one end of it past the house's corner: a narrower one beside it)
            e = -1 if w[2] is None else 1; s['x'] -= -s['nz'] * s['w'] * .2 * e * -1; s['z'] -= s['nx'] * s['w'] * .2 * e * -1; s['w'] = round(s['w'] * .58, 2)
            if s['w'] < 0.8: why['narrow'] += 1; continue
        if max(low) - min(low) > 0.45 or min(low) < -0.9: why['uneven'] += 1; continue
        o = max(low); q = Point(s['x'] + s['nx'] * (o + .12), s['z'] + s['nz'] * (o + .12))
        if any(ways[i][3] / 2 - ways[i][0].distance(q) > .7 for i in roads.query(q.buffer(8))): why['in the lane'] += 1; continue
        out.append([round(s['x'] + s['nx'] * o, 2), round(s['z'] + s['nz'] * o, 2), round(math.atan2(s['nx'], s['nz']), 3), s['w'], s['h'], s.get('kind', ''), board(s.get('name', '')), round(o - min(low), 2), s['b'], round(s['bx'], 1), round(s['bz'], 1)])
    hoods = sorted({o[4] for o in out}); kinds = ['', 'shop', 'cafe', 'food', 'bar']
    for o in out: o[4] = hoods.index(o[4]); o[5] = kinds.index(o[5])
    f = R / 'assets/levels/seattle_fronts.json'
    f.write_text(json.dumps(dict(meta=dict(source='names: OpenStreetMap contributors, ODbL 1.0', by='tools/build_seattle_fronts.py', row='x, z, turn, width, quarter, kind, name, how far the wall steps back, building, its x, its z'), hoods=hoods, kinds=kinds, fronts=out), separators=(',', ':'), ensure_ascii=False), encoding='utf8')
    print(len(out), 'fronts', sum(1 for o in out if o[6]), 'named', dict(why), f.stat().st_size, 'bytes')
