# Washington's lanes: which way each of the layout's streets runs, and where bicycles and buses have a lane of their own.
#   python tools/build_dc_lanes.py <layout.json (tools/dump_dc_layout.mjs)> <folder of the survey's roads.json, in game units> [out]
# From OpenStreetMap's ways (oneway, cycleway:left / :right, share_busway); what the map leaves out is said below by name, from the
# District's own lists (Pennsylvania Avenue's track down the middle, the two-way tracks of 15th and 9th Street, the red lanes of 7th, H and I Street).
import json, math, sys
sys.stdout.reconfigure(encoding='utf8')
L = json.load(open(sys.argv[1], encoding='utf8')); R = json.load(open(sys.argv[2] + '/roads.json', encoding='utf8'))
OUT = sys.argv[3] if len(sys.argv) > 3 else 'assets/levels/dc_lanes.json'
seg = lambda p: list(zip(p, p[1:]))
def near(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; l = dx * dx + dz * dz or 1e-9; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t), t
cells = {}
def side(e, s):
    v = e.get('cycleway:' + s) or e.get('cycleway:both') or (e.get('cycleway') if s == 'right' or e.get('oneway') != 'yes' else None)
    return {'separate': 'track', 'track': 'track', 'lane': 'lane', 'share_busway': 'bus'}.get(v)
for kind in R:
    if kind in ('meta', 'service', 'construction'): continue
    for e in R[kind]:
        one = {'yes': 1, '1': 1, '-1': -1}.get(e.get('oneway'), 0)
        for a, b in seg(e['pts']):
            for i in range(int((min(a[0], b[0]) - 4) // 8), int((max(a[0], b[0]) + 4) // 8) + 1):
                for j in range(int((min(a[1], b[1]) - 4) // 8), int((max(a[1], b[1]) + 4) // 8) + 1): cells.setdefault((i, j), []).append((a, b, one, e.get('name') or '', side(e, 'left'), side(e, 'right'), e['id']))
def look(r):
    up = down = both = 0; marks = {}
    for a, b in seg(r['points']):
        l = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(l / 1.5)); dx, dz = (b[0] - a[0]) / (l or 1), (b[1] - a[1]) / (l or 1)
        for k in range(n):
            t = (k + 0.5) / n; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); best = {}
            for q0, q1, one, name, le, ri, _ in cells.get((int(p[0] // 8), int(p[1] // 8)), []):
                if name != (r['name'] or ''): continue
                m = math.hypot(q1[0] - q0[0], q1[1] - q0[1]) or 1e-9; g = ((q1[0] - q0[0]) * dx + (q1[1] - q0[1]) * dz) / m
                if abs(g) < 0.9: continue
                d, u = near(p, q0, q1)
                w = one * (1 if g > 0 else -1)
                if d < 3 and 0 < u < 1 and d < best.get(w, (9,))[0]: best[w] = (d, (le, ri) if g > 0 else (ri, le))
            if not best: continue
            if 0 in best and best[0][0] <= min(v[0] for v in best.values()) + 0.1 or (1 in best and -1 in best): both += l / n; sides = best[0][1] if 0 in best else (best[-1][1][0], best[1][1][1])
            elif 1 in best: up += l / n; sides = best[1][1]
            else: down += l / n; sides = best[-1][1]
            for s, v in zip('lr', sides):
                if v: marks[(s, v)] = marks.get((s, v), 0) + l / n
    t = up + down + both
    way = 0 if t < 0.3 or both > 0.5 * t else 1 if up > 0.7 * t else -1 if down > 0.7 * t else 0
    return way, {s: v for (s, v), n in sorted(marks.items(), key=lambda q: q[1]) if n > 0.4 * t}
def flat(r): return sum(p[0] for p in r['points']) / len(r['points']), sum(p[1] for p in r['points']) / len(r['points'])
# (one carriageway of two, whose other the layout has not got: the street it has stands for both)
roads = [r for r in L['roads'] if not r['expressway'] and len(r['points']) > 1]
def alone(r, way):
    n = k = twin = 0
    for a, b in seg(r['points']):
        l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-9; dx, dz = (b[0] - a[0]) / l, (b[1] - a[1]) / l; p = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); n += l
        hit = False
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                for q0, q1, one, name, *_ in cells.get((int(p[0] // 8) + i, int(p[1] // 8) + j), []):
                    m = math.hypot(q1[0] - q0[0], q1[1] - q0[1]) or 1e-9; d, u = near(p, q0, q1)
                    if name == (r['name'] or '') and one and ((q1[0] - q0[0]) * dx + (q1[1] - q0[1]) * dz) / m * one * way < -0.9 and d < 9 and 0 < u < 1: hit = True
        k += l * hit
        twin += l * any(o is not r and o['name'] == r['name'] and any(1.5 < near(p, *g)[0] < 10 and 0 < near(p, *g)[1] < 1 and abs((g[1][0] - g[0][0]) * dx + (g[1][1] - g[0][1]) * dz) > 0.9 * math.dist(*g) for g in seg(o['points'])) for o in roads)
    return k > 0.5 * n and twin < 0.4 * n
ways, lanes = {}, {}; both = []
for r in L['roads']:
    if r['expressway'] or len(r['points']) < 2: continue
    n = r['name'] or ''; way, m = look(r); x, z = flat(r); a, b = r['points'][0], r['points'][-1]; o = {}
    if n == 'Pennsylvania Avenue Northwest' and -60 < x < 262 and r['width'] > 6 and z > -200: way, m = 0, {}; o['mid'] = 1
    if n in ('15th Street Northwest', '9th Street Northwest') and r['width'] > 6: # (both ways on one side: 15th's west, 9th's west)
        s = 'r' if b[1] > a[1] else 'l'; m = {s: 'pair'}
    bus = 'bus' in m.values(); m = {k: v for k, v in m.items() if v != 'bus'}
    if n == '7th Street Northwest' and z < -120 or n == 'I Street Northwest' and r['width'] > 6 or n == 'H Street Northwest' and x < -20: bus = True; m = {}
    if bus and r['width'] > 6: o['bus'] = 1
    o.update({k: v for k, v in m.items()})
    if way and n and alone(r, way): both.append(n); way = 0
    if way: ways[r['id']] = way
    if o: lanes[r['id']] = o
json.dump({'source': 'OpenStreetMap contributors, ODbL 1.0; bus lanes and cycle tracks by name from the District Department of Transportation\'s lists', 'note': 'Written by tools/build_dc_lanes.py. ways: 1 one way as the road\'s points run, -1 against them. lanes: bus; mid: a cycle track down the middle; l, r: lane, track or pair (a track both ways) on that side.', 'ways': ways, 'lanes': lanes}, open(OUT, 'w', encoding='utf8', newline='\n'), separators=(',', ':'))
import collections
by = collections.Counter(); N = {r['id']: r for r in L['roads']}
for k, v in ways.items(): by[N[k]['name'], 'one way'] += 1
for k, v in lanes.items(): by[N[k]['name'], str(v)] += 1
print('both ways after all:', collections.Counter(both).most_common(40)); print(len(ways), 'one way,', len(lanes), 'with lanes'); print('; '.join(f'{a} {b} {n}' for (a, b), n in by.most_common(120)))
