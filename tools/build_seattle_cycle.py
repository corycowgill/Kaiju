# Seattle's cycle tracks, bicycle lanes and trails -> assets/levels/seattle_cycle.json (OpenStreetMap contributors, ODbL 1.0).
#   python tools/build_seattle_cycle.py <survey data folder>    its cycle.json, an Overpass answer ("out tags geom") to:
#   way[highway=cycleway]({b});way["cycleway:left"~"track|lane"]({b});way["cycleway:right"~"track|lane"]({b});way["cycleway"~"track|lane"]({b});
# Units: .2 u a metre, x east, z south (seattle_layout.json's projection).
import json, math, sys
D = sys.argv[1].rstrip('/')
P = lambda g: [round((g['lon'] + 122.3425) * 15037.64, 1), round(-(g['lat'] - 47.6085) * 22236.54, 1)]
inside = lambda p: abs(p[0]) < 291 and abs(p[1]) < 442
lines = []  # [kind, side, points]: kind 2 a track for both ways, 1 a track one way, 0 a painted lane; side of a street's line 1 right, -1 left, 0 a way of its own
for e in json.load(open(D + '/cycle.json', encoding='utf8'))['elements']:
    t, run, runs = e['tags'], [], []
    if t.get('tunnel') == 'yes': continue
    for p in map(P, e['geometry']):
        if inside(p): run.append(p)
        else: runs.append(run); run = []
    for pts in (r for r in runs + [run] if len(r) > 1):
        if t['highway'] == 'cycleway': lines.append([1 if t.get('oneway') == 'yes' else 2, 0, pts]); continue
        for k, s in (('cycleway:right', 1), ('cycleway:left', -1), ('cycleway', 2), ('cycleway:both', 2)):
            v = t.get(k)
            if v not in ('track', 'lane'): continue
            for q in ((1, -1) if s == 2 and t.get('oneway') != 'yes' else (1 if s == 2 else s,)):
                back = q < 0 and t.get('oneway') != 'yes'; lines.append([int(v == 'track'), 1 if back else q, pts[::-1] if back else pts])
join = True  # (ways that go on from each other, one line)
while join:
    join = False
    for a in lines:
        for b in lines:
            if a is b or a[:2] != b[:2]: continue
            if a[2][-1] == b[2][0]: a[2] = a[2] + b[2][1:]
            elif a[0] == 2 and a[2][-1] == b[2][-1]: a[2] = a[2] + b[2][-2::-1]
            elif a[0] == 2 and a[2][0] == b[2][0]: a[2] = b[2][::-1] + a[2][1:]
            else: continue
            lines.remove(b); join = True; break
        if join: break
size = lambda p: sum(math.hypot(q[0] - r[0], q[1] - r[1]) for q, r in zip(p, p[1:]))
def thin(p):  # (points that lie on the line between their neighbours)
    o = [p[0]]
    for i in range(1, len(p) - 1):
        a, b = o[-1], p[i + 1]; l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        if abs((b[0] - a[0]) * (p[i][1] - a[1]) - (b[1] - a[1]) * (p[i][0] - a[0])) / l > 0.08: o.append(p[i])
    return o + [p[-1]]
lines = [[k, s, thin(p)] for k, s, p in lines if size(p) > (7 if s else 9)]
s = json.dumps(dict(source='OpenStreetMap contributors, ODbL 1.0', lines=lines), separators=(',', ':')); open('assets/levels/seattle_cycle.json', 'w', encoding='utf8', newline='\n').write(s)
print(len(lines), 'lines', round(sum(size(p) for _, _, p in lines)), 'u', len(s), 'bytes')
