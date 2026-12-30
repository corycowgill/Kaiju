# Seattle's bus stops, bus lanes and bus bases -> assets/levels/seattle_buses.json (OpenStreetMap contributors, ODbL 1.0).
#   python tools/build_seattle_buses.py <survey data folder>    its <area>.json (things: bus stops) and busways.json, an Overpass answer
#   ("out tags geom") to: way[highway][~"^(bus:lanes|lanes:bus|busway|busway:right|bus:lanes:forward|bus:lanes:backward)$"~"."]({b});
# Units: .2 u a metre, x east, z south (seattle_layout.json's projection).
import glob, json, sys
D = sys.argv[1].rstrip('/')
P = lambda g: [round((g['lon'] + 122.3425) * 15037.64, 1), round(-(g['lat'] - 47.6085) * 22236.54, 1)]
inside = lambda p: abs(p[0]) < 292 and abs(p[1]) < 443
stops = {}
for f in glob.glob(D + '/*.json'):
    d = json.load(open(f, encoding='utf8'))
    if isinstance(d, dict) and isinstance(d.get('things'), list):
        for t in d['things']:
            if t.get('highway') == 'bus_stop' and t.get('railway') != 'tram_stop' and inside(t['at']): stops[t['id']] = [round(v, 1) for v in t['at']]
stops = [stops[k] for k in sorted(stops)]; stops = [p for i, p in enumerate(stops) if all(abs(p[0] - q[0]) + abs(p[1] - q[1]) > 3 for q in stops[:i])]
lanes = []  # [side, points]: side 1 on the right of the way it is drawn, -1 on its left
for e in json.load(open(D + '/busways.json', encoding='utf8'))['elements']:
    t, pts = e['tags'], [P(g) for g in e['geometry']]
    if not all(inside(p) for p in pts) or t['highway'].startswith('motorway'): continue
    L = lambda k: (t.get(k) or '').split('|')
    if t.get('oneway') == 'yes':
        l = L('bus:lanes')
        if 'designated' in l[-2:] or t.get('busway:right') == 'lane' or l[-1] == 'yes' and 'no' in l: lanes.append([1, pts])
        elif l[0] == 'designated': lanes.append([-1, pts])
    if L('bus:lanes:forward')[-1] == 'designated': lanes.append([1, pts])
    if L('bus:lanes:backward')[-1] == 'designated': lanes.append([-1, pts])
join = True  # (ways that go on from each other, one line)
while join:
    join = False
    for a in lanes:
        for b in lanes:
            if a is not b and a[0] == b[0] and a[1][-1] == b[1][0]: a[1] += b[1][1:]; lanes.remove(b); join = True; break
        if join: break
lanes = [l for l in lanes if sum(abs(p[0] - q[0]) + abs(p[1] - q[1]) for p, q in zip(l[1], l[1][1:])) > 6]
# (Metro's Ryerson, Atlantic and Central bases: what stood there to fill the ground goes; the rows of buses: seattleBuses.js YARD)
drop = ['fill_b106', 'fill_b49', 'fill_b45', 'fill_b46', 'fill_b48', 'fill_b51', 'fill_b47', 'fill_p21', 'fill_p33']
o = dict(source='OpenStreetMap contributors, ODbL 1.0', drop=drop, stops=stops, lanes=lanes)
s = json.dumps(o, separators=(',', ':')); open('assets/levels/seattle_buses.json', 'w', encoding='utf8', newline='\n').write(s); print(len(stops), 'stops', len(lanes), 'lanes', len(s), 'bytes')
