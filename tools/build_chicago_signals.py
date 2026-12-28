"""Where Chicago's traffic signals are: assets/levels/chicago_signals.json from an OpenStreetMap extract.

  python tools/build_chicago_signals.py osm.json

osm.json: an Overpass "out geom" answer over the map with node[highway=traffic_signals] and node[crossing=traffic_signals].
The survey tags one node a carriageway, or one a crosswalk: they are gathered to one point a junction, in the layout's units.
The level (src/levels/signals.js) finds the junction of its own streets at each. Data: OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, LA, LO = 0.2, 41.876, -87.62075
KX, KZ = 111320 * math.cos(math.radians(LA)) * S, 110574 * S
o = [e for e in json.load(open(sys.argv[1], encoding='utf8'))['elements'] if e['type'] == 'node']
P = lambda e: ((e['lon'] - LO) * KX, -(e['lat'] - LA) * KZ)
real = [P(e) for e in o if e['tags'].get('highway') == 'traffic_signals']
walk = [P(e) for e in o if e['tags'].get('crossing') == 'traffic_signals' and e['tags'].get('highway') != 'traffic_signals']
out = []
for p in real + walk:
    if abs(p[0]) > 392 or abs(p[1]) > 438: continue
    c = next((c for c in out if math.dist((c[0] / c[2], c[1] / c[2]), p) < 4.5), None)
    if c: c[0] += p[0]; c[1] += p[1]; c[2] += 1
    else: out.append([*p, 1])
pts = [[round(a / n, 1), round(b / n, 1)] for a, b, n in out]
json.dump({'note': 'OpenStreetMap contributors, ODbL 1.0; tools/build_chicago_signals.py', 'signals': pts}, open(ROOT + '/assets/levels/chicago_signals.json', 'w'), separators=(',', ':'))
print(len(real), 'signal nodes,', len(walk), 'signalled crossings ->', len(pts), 'points')
