"""Where a city's traffic signals are: assets/levels/<city>_signals.json from an OpenStreetMap extract.

  python tools/build_chicago_signals.py <chicago|dc|nyc|seattle|sf> osm.json [more.json ..]

osm.json: an Overpass "out" answer over the map with node[highway=traffic_signals] and node[crossing=traffic_signals].
The survey tags one node a carriageway, or one a crosswalk: they are gathered to one point a junction, in the layout's units.
The level (src/levels/signals.js) finds the junction of its own streets at each. Data: OpenStreetMap contributors, ODbL 1.0.
"""
import json, math, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 3: sys.exit(__doc__)
CITY = sys.argv[1]
L = json.load(open(f'{ROOT}/assets/levels/{CITY}_layout.json', encoding='utf8'))
(LA, LO), S, B = L['meta']['originLatLon'], L['meta']['scale'], L['bounds']
KX, KZ, PAD = 111320 * math.cos(math.radians(LA)) * S, 110574 * S, 6.7 # (the streets go on a little way past the bounds)
NOT_LIGHTS = {'ramp_meter', 'blinker', 'emergency', 'bus_priority'} # (a freeway ramp's meter, a flasher, a fire station's, a tram's own)
nodes = {e['id']: e for f in sys.argv[2:] for e in json.load(open(f, encoding='utf8'))['elements'] if e['type'] == 'node'}
o = [e for e in nodes.values() if e['tags'].get('traffic_signals') not in NOT_LIGHTS]
P = lambda e: ((e['lon'] - LO) * KX, -(e['lat'] - LA) * KZ)
real = [P(e) for e in o if e['tags'].get('highway') == 'traffic_signals']
walk = [P(e) for e in o if (e['tags'].get('crossing') == 'traffic_signals' or e['tags'].get('crossing:signals') == 'yes') and e['tags'].get('highway') != 'traffic_signals']
out = []
for p in real + walk:
    if not (B['minX'] - PAD <= p[0] <= B['maxX'] + PAD and B['minZ'] - PAD <= p[1] <= B['maxZ'] + PAD): continue
    c = next((c for c in out if math.dist((c[0] / c[2], c[1] / c[2]), p) < 4.5), None)
    if c: c[0] += p[0]; c[1] += p[1]; c[2] += 1
    else: out.append([*p, 1])
pts = [[round(a / n, 1), round(b / n, 1)] for a, b, n in out]
json.dump({'note': 'OpenStreetMap contributors, ODbL 1.0; tools/build_chicago_signals.py', 'signals': pts}, open(f'{ROOT}/assets/levels/{CITY}_signals.json', 'w'), separators=(',', ':'))
print(CITY, len(real), 'signal nodes,', len(walk), 'signalled crossings ->', len(pts), 'points')
