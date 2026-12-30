# How many lanes each expressway and slip road has (the game drew them all five units wide): adds "lanes" { road id: n } to
# assets/levels/nyc_streets.json.
#   node tools/nyc_layout_dump.mjs layout.json; python -I tools/nyc_lanes.py <survey folder> layout.json assets/levels/nyc_streets.json
# Survey: OpenStreetMap contributors, ODbL 1.0, in the layout's units (.2 u a metre).
import json, math, os, sys
data, dump, out = sys.argv[1:4]
W = [s for s in json.load(open(os.path.join(data, 'streets_units.json'), encoding='utf8'))['streets'] if s['highway'].startswith('motorway')]
L = json.load(open(dump)); S = json.load(open(out, encoding='utf8')); lanes = {}
def near(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1e-9))); return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)
for r in L['roads']:
    if not r['expressway']: continue
    vote = {}
    for a, b in zip(r['points'], r['points'][1:]):
        l = math.dist(a, b); n = max(1, int(l))
        for k in range(n):
            t = (k + 0.5) / n; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); best = (1.2, None)
            for s in W:
                for c, d in zip(s['line'], s['line'][1:]):
                    m = math.dist(c, d) or 1e-9
                    if min(c[0], d[0]) - 2 > p[0] or max(c[0], d[0]) + 2 < p[0] or abs((d[0] - c[0]) * (b[0] - a[0]) + (d[1] - c[1]) * (b[1] - a[1])) < 0.9 * m * (l or 1): continue
                    q = near(p, c, d)
                    if q < best[0]: best = (q, s)
            if best[1]: n0 = int((best[1].get('lanes') or '1').split(';')[0]); vote[n0] = vote.get(n0, 0) + l / n
    lanes[r['id']] = max(vote, key=vote.get) if vote else 1
S['lanes'] = lanes; print(len(lanes), 'expressways', {k: list(lanes.values()).count(k) for k in set(lanes.values())})
json.dump(S, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
