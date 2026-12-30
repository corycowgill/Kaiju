"""Seattle's houses along the side streets (assets/levels/seattle_houses.json): for each of the map's one-off houses (src/levels/seattle_heroes.js)
its plan, its storeys, what it is made of, which of its sides look at a street, and which kind it is: a brick walk-up, flats of the sixties, a
new block over shops, a tower, a loft, an office, a warehouse, a wooden house. src/levels/seattleHouses.js puts them up from this.
Plans, heights, years and materials: tools/chicago_buildings/cities/seattle (OpenStreetMap, ODbL 1.0; Seattle's building outlines 2015).
python -I tools/build_seattle_houses.py [-v]"""
import colorsys, json, math, re, sys
from collections import Counter
from pathlib import Path
from shapely.geometry import LineString, Point, Polygon
from shapely import STRtree

R = Path(__file__).resolve().parent.parent; D = R / 'tools/chicago_buildings/cities/seattle'
src = (R / 'tools/build_seattle_blocks.py').read_text(encoding='utf8'); exec(src[src.index('def left('):src.index('# what the ground of')])  # (the quarters)
txt = (R / 'src/levels/seattle_heroes.js').read_text(encoding='utf8')
HEROES = [json.loads(l.strip().rstrip(',')) for l in txt.splitlines() if l.strip().startswith('{"id"')]
L = json.loads((R / 'assets/levels/seattle_layout.json').read_text(encoding='utf8'))
ways = [(LineString(r['points']), max(r['width'], 6 if r['class'] == 'major' else 4) / 2, (r.get('name') or '').lower()) for r in L['roads'] if not r.get('expressway') and len(r['points']) > 1 and r.get('kind') not in ('path', 'alley')]
roads = STRtree([g for g, *_ in ways])
FR = json.loads((R / 'assets/levels/seattle_fronts.json').read_text(encoding='utf8'))['fronts']
# towers downtown that were made by hand from photographs stay as they are
STAY = {'fourth_and_blanchard_building'}
gone = set()
for f in (R / 'src/levels').glob('seattle*.js'):
    for m in re.finditer(r'heroes: \[([^\]]*)\]', f.read_text(encoding='utf8')): gone |= set(re.findall(r"'([^']+)'", m[1]))

seed = lambda s: (lambda h: h / 4294967296)(__import__('zlib').crc32(s.encode()))
STUFFS = ['red', 'buff', 'brown', 'cream', 'grey', 'white', 'rust', 'dark', 'wood', 'green', 'blue', 'tan', 'glass', 'glassG', 'glassD', 'conc']
ix = STUFFS.index
# what is known of them from photographs and the city's landmark papers: [kind, stuff, second stuff, storeys]
KNOWN = dict(union_stables=['O', 'red', 'cream', 4], terminal_sales_building=['O', 'buff', 'cream', 11], securities_building=['O', 'cream', 'cream', 11], dexter_horton_building=['O', 'cream', 'cream', 15], alaska_building=['O', 'tan', 'cream', 14],
             hoge_building=['O', 'tan', 'cream', 17], interurban_building=['O', 'red', 'rust', 6], the_mutual_life_building=['O', 'red', 'buff', 6], grand_central=['O', 'red', 'cream', 4], broderick_building=['O', 'grey', 'grey', 7], morrison_hotel=['O', 'red', 'cream', 8],
             frye_apartments=['O', 'cream', 'cream', 11], prefontaine_building=['O', 'cream', 'cream', 6], tashiro_kaplan_artist_lofts=['O', 'brown', 'cream', 4], bush_hotel=['O', 'red', 'cream', 7], the_publix=['O', 'buff', 'cream', 6], colman_building=['O', 'brown', 'grey', 6],
             maritime_building=['O', 'buff', 'cream', 6], national_building=['O', 'red', 'cream', 6], central_building=['O', 'cream', 'cream', 9], yesler_building=['O', 'tan', 'cream', 6], old_federal_reserve_bank_building=['O', 'cream', 'grey', 5], lloyd_building=['O', 'cream', 'cream', 10],
             times_square_building=['O', 'cream', 'cream', 6], joseph_vance_building=['O', 'cream', 'cream', 14], seaboard_building=['O', 'cream', 'cream', 11], melbourne_tower=['O', 'cream', 'cream', 11], hotel_theodore=['O', 'buff', 'cream', 20], broadacres_building=['O', 'tan', 'cream', 9],
             olympic_tower=['O', 'cream', 'cream', 12], hotel_vintage=['O', 'buff', 'cream', 11], haight_building=['O', 'cream', 'cream', 7], hahn_building=['O', 'red', 'cream', 3], diller_building=['O', 'red', 'cream', 4], palihotel=['O', 'red', 'cream', 4], heritage_building=['O', 'red', 'cream', 5],
             seattle_lighting=['O', 'red', 'cream', 4], the_washington_shoe_building=['O', 'red', 'cream', 6], westland_building=['O', 'red', 'cream', 6], seller_building=['O', 'red', 'cream', 7], united_states_rubber_building=['O', 'red', 'cream', 4], crown_hotel_building=['O', 'red', 'cream', 3],
             the_pacific_apartments=['O', 'cream', 'cream', 3], ace_hotel=['O', 'red', 'cream', 3], the_cornelius_apartments=['W', 'buff', 'cream', 9], the_stonecliff=['W', 'buff', 'cream', 4], the_seattle_times=['O', 'cream', 'cream', 3], rei=['N', 'wood', 'conc', 3], inscape=['O', 'red', 'cream', 4],
             u_s_immigration_building=['O', 'red', 'cream', 4], hotel_seattle=['A', 'conc', 'dark', 11], lloyd=['O', 'cream', 'cream', 10], grange_insurance=['A', 'conc', 'dark', 4], frye_art_museum=['X', 'conc', 'white', 1], marqueen_hotel=['W', 'red', 'cream', 3], baroness_hotel=['W', 'buff', 'cream', 7],
             siff_cinema_uptown=['O', 'cream', 'cream', 2], union_square=['O', 'cream', 'cream', 4], the_new_pacific=['W', 'red', 'cream', 3], odea_high_school=['C', 'red', 'cream', 4], the_northwest_school_administration_buil=['C', 'buff', 'cream', 4], harbour_heights=['T', 'white', 'glass', 19],
             bayview_retirement_community=['M', 'white', 'glass', 10], denny_building=['A', 'conc', 'dark', 12], puget_sound_plaza=['A', 'white', 'dark', 17], fourth_and_vine_building=['A', 'glassD', 'dark', 9], centurylink=['A', 'tan', 'dark', 12], continental_place=['T', 'conc', 'glass', 33],
             horizon_house=['M', 'tan', 'white', 18], metropolitan_park_north_tower=['A', 'glassG', 'conc', 18], seattle_heights=['T', 'cream', 'glassG', 26], the_olympus=['T', 'tan', 'glass', 19], warwick_seattle_hotel=['H', 'tan', 'glassD', 19], bellora_condos=['N', 'brown', 'white', 13], ywca_opportunity_place=['N', 'red', 'cream', 7],
             u_s_=['O', 'red', 'cream', 4], bank_of_america=['O', 'red', 'cream', 1], walgreens=['O', 'cream', 'cream', 1], recovery_caf=['O', 'cream', 'cream', 1], dunn_motors_building=['O', 'tan', 'cream', 1], minato_building=['O', 'buff', 'cream', 3], dans_belltown_grocery=['O', 'red', 'cream', 6])

def hue(c):
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)); h, l, s = colorsys.rgb_to_hls(r, g, b); return h * 360, l, s

def stuff(o, spec, k, year, r):
    """the wall's stuff and a second one, from the colour that is known, or else from the kind and the years"""
    c = spec['facade']['wall']; h, l, s = hue(c); known = spec['facade']['style'] != 'curtain'
    base = None
    if known: base = 'red' if s > .22 and h < 24 and l < .5 else 'brown' if l < .42 and s > .1 else 'buff' if s > .2 and l < .68 else 'cream' if l < .82 and s > .15 else 'white' if l > .78 else 'grey'
    if k in 'WO': return base if base and base not in ('white', 'grey') else ['red', 'red', 'buff', 'brown', 'cream'][int(r * 4.99)], 'cream'
    if k == 'C': return base or 'red', 'cream'
    if k == 'M': return base if base in ('buff', 'cream', 'white', 'brown', 'red') and r < .7 else ['white', 'tan', 'green', 'buff', 'cream'][int(r * 4.99)], ['blue', 'green', 'rust', 'wood', 'brown'][int(r * 37 % 1 * 4.99)]
    if k == 'N': return base if base in ('red', 'brown', 'buff') and r < .6 else ['grey', 'white', 'rust', 'dark', 'brown', 'red', 'green', 'blue'][int(r * 7.99)], ['white', 'dark', 'wood', 'grey', 'rust'][int(r * 53 % 1 * 4.99)]
    if k == 'T': return ['glass', 'glassG', 'glass', 'glassD'][int(r * 3.99)] if not known else base if base in ('cream', 'buff', 'white', 'red', 'brown') else 'conc', ['white', 'conc', 'dark'][int(r * 41 % 1 * 2.99)]
    if k == 'A': return (['glass', 'glassG', 'glassD', 'glass'][int(r * 3.99)] if (year or 2015) > 1988 else ['conc', 'glassD', 'tan', 'white'][int(r * 3.99)]) if not known else base if base != 'grey' else 'conc', ['dark', 'white', 'conc', 'rust'][int(r * 29 % 1 * 3.99)]
    if k == 'H': return base if base and base != 'grey' else ['tan', 'cream', 'grey'][int(r * 2.99)], ['dark', 'rust', 'white'][int(r * 31 % 1 * 2.99)]
    if k == 'B': return base if base in ('red', 'brown', 'buff') else ['conc', 'conc', 'white', 'red'][int(r * 3.99)], 'grey'
    if k == 'S': return ['white', 'green', 'grey', 'blue', 'tan', 'wood', 'red'][int(r * 6.99)], 'white'
    return base or 'conc', 'dark'

OLD = re.compile(r"court|manor|arms|\bhall\b|crag|saint|\bst\b|chateau|villa|lodge|inn\b|hotel|apartments|building|cassel|del |de la|lei|anne|queen|castle", re.I)
NEW = re.compile(r"loft|flats|\bava\b|modera|condo|slu|\d{3}|luma|joule|link|rise|collective|\+|studio|micro|pearl|sola|lyric|broadway|station|alto|verve|trio|works", re.I)
TODD = re.compile(r"tower|plaza|heights|vista|view|park|summit|terrace", re.I)

def kind(h, d, spec, q, H, area, r):
    o = d.get('osm') or {}; n = h['name']; b = o.get('building', ''); y = re.search(r'\d{4}', o.get('start_date', '')); y = int(y[0]) if y else None; st = spec['facade']['style']; use = o.get('amenity', '') + o.get('tourism', '')
    if re.match(r'pier_\d|seattle_station_boathouse', h['id']): return 'P', y
    if st == 'garage' or re.search(r'garage|parking', n, re.I): return 'G', y
    if b in ('house', 'detached', 'garage', 'garages') or (h['id'].startswith('block_') and area < 190 and H < 13 and q in ('hill', 'uptown')): return 'S', y
    if 'school' in use + b or re.search(r'school|blackford|church|unity|academy', n, re.I): return 'C', y
    if b in ('industrial', 'warehouse') and (q in ('sodo', 'port', 'stadium') or H < 13) or q in ('sodo', 'port') or re.search(r'storage|warehouse|maintenance|substation|vault', n, re.I): return ('B' if H < 24 or not y or y > 1945 else 'O'), y
    hotel = 'hotel' in use + b or re.search(r'hotel|\binn\b|suites|marriott|hyatt|hilton|sheraton', n, re.I)
    home = b in ('apartments', 'residential') or bool(re.search(r'apartment|condo|loft|flats|residen', n, re.I)) or (q in ('hill', 'uptown') and b not in ('office', 'commercial', 'retail', 'hospital') and not o.get('amenity'))
    if hotel and not (y and y < 1945) and H > 12: return 'H', y
    if hotel: return ('W' if (y or 1920) < 1945 else 'M'), y
    if y:
        if y <= 1945: return ('W' if home and q not in ('pioneer', 'id', 'retail', 'core') else 'O'), y
        if home: return ('M' if y < 1986 and H <= 48 else 'T' if H > 44 else 'N'), y
        return ('O' if H < 9 and y < 1970 else 'A'), y
    if H > 44: return ('T' if home or q in ('belltown', 'hill') else 'A'), y
    if home or q == 'belltown':
        if q in ('hill', 'uptown', 'center'):
            if H > 27: return 'M', y
            if OLD.search(n) and not NEW.search(n): return ('W' if r < .85 else 'M'), y
            if NEW.search(n): return 'N', y
            if TODD.search(n): return ('M' if r < .7 else 'N'), y
            return ('W' if r < (.6 if H < 16 else .4) else 'M' if r < (.85 if H < 16 else .6) else 'N'), y
        return ('N' if H > 13 or NEW.search(n) else 'W'), y
    if q in ('pioneer', 'id', 'market', 'retail', 'core'): return 'O', y
    if q == 'slu': return ('A' if H > 16 or r > .6 else 'O'), y
    return ('A' if H > 14 else 'O'), y

out, why, shown = [], Counter(), []
P = {}; 
for h in HEROES:
    if h['id'] in gone or h['id'] == 'space_needle': continue
    s = json.loads((D / f"specs/{h['id']}.json").read_text(encoding='utf8')); P[h['id']] = (h, s, Polygon([(h['x'] + x * .2, h['z'] + z * .2) for x, z in s['parts'][0]['poly']]).buffer(0))
taken = {i for h in HEROES for i in h['replaces']}
blocks = [(p[2], p[0]['height'], k) for k, p in P.items()] + [(Polygon(b['footprint']).buffer(0), b['height'], b['id']) for b in L['buildings'] if b['id'] not in taken and len(b['footprint']) > 2]
near = STRtree([b[0] for b in blocks])
shops = {}
for f in FR: shops.setdefault(f[8], []).append(f)
for k, (h, s, foot) in P.items():
    d = json.loads((D / f"dossiers/{s['building']}.json").read_text(encoding='utf8')); o = d.get('osm') or {}; q = hood(h['x'], h['z']); area = foot.area * 25; r = seed(k); H = h['heightMetres']
    if k in STAY or (H > 63 and q in ('core', 'retail', 'pioneer', 'stadium', 'market')): why['stays'] += 1; continue
    lv = int(float(o['building:levels'])) if re.fullmatch(r'\d+(\.\d+)?', o.get('building:levels', '')) else 0
    K, y = kind(h, d, s, q, H, area, r); a, b = stuff(o, s, K, y, r)
    if k in KNOWN: K, a, b, lv = KNOWN[k]
    f = 1
    # heights of 2015 for houses built since, and roofs read off the hill behind a house, are put right by the storeys
    if K == 'S' and H > 11: f = (7.5 + r * 3) / H; why['house too high'] += 1
    elif lv >= 3 and lv * 3.05 > H * 1.55: f = lv * 3.1 / H; why['built since the survey'] += 1; shown.append((k, H, lv))
    elif not lv and y and y >= 2014 and H < 11 and K == 'N': f = 21 / H; why['built since, storeys not known'] += 1; shown.append((k, H, y))
    elif re.search('roof', o.get('building', '')): pass
    H *= f; storey = {'W': 3.05, 'M': 2.85, 'N': 3.1, 'T': 3.05, 'O': 3.7, 'A': 3.9, 'B': 4.4, 'H': 3.1, 'G': 3.0, 'S': 2.9, 'C': 4, 'P': 5, 'X': 5}[K]
    if not lv or not 2.5 < H / lv < 5.2: lv = max(1, round(H / storey))
    parts = []
    for i, p in enumerate(s['parts']):
        g = Polygon(p['poly']).buffer(0)
        if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area)
        g = g.simplify(.55 if g.area < 900 else .8); c = [tuple(round(v, 1) for v in pt) for pt in g.exterior.coords[:-1]]
        if len(c) < 3 or g.area < 6: continue
        if g.exterior.is_ccw: c = c[::-1]  # (every ring the same way round: x to z negative)
        flags = ''; best = (9, -1)
        for j in range(len(c)):
            (ax, az), (bx, bz) = c[j], c[(j + 1) % len(c)]; l = math.hypot(bx - ax, bz - az) * .2
            if p['min'] > 1 or l < .3: flags += '1'; continue
            mx, mz = h['x'] + (ax + bx) * .1, h['z'] + (az + bz) * .1; nx, nz = -(bz - az) * .2 / l, (bx - ax) * .2 / l
            if Polygon(c).contains(Point((ax + bx) / 2 + nx * .3, (az + bz) / 2 + nz * .3)): nx, nz = -nx, -nz
            t = LineString([(mx - nz * l * .3 + nx * .1, mz + nx * l * .3 + nz * .1), (mx + nz * l * .3 + nx * .1, mz - nx * l * .3 + nz * .1)]).buffer(.35, cap_style=2)
            shut = max((blocks[n][1] / max(.1, H * .2) for n in near.query(t) if blocks[n][2] != k and blocks[n][0].intersection(t).area > t.area * .3), default=0)
            e = min(((ways[n][0].distance(Point(mx, mz)) - ways[n][1], int(n)) for n in roads.query(Point(mx, mz).buffer(9))), default=(9, -1)); street = False
            if e[1] >= 0 and e[0] < 3.4 and l > .7:
                w = ways[e[1]][0]; v = w.interpolate(w.project(Point(mx, mz))); street = (v.x - mx) * nx + (v.y - mz) * nz > .6 * math.hypot(v.x - mx, v.y - mz)
            hung = any(abs((f[0] - mx) * nx + (f[1] - mz) * nz) < .5 and abs((f[0] - mx) * -nz + (f[1] - mz) * nx) < l / 2 for f in shops.get(k, []) if abs(f[9] - h['x']) < 9 and abs(f[10] - h['z']) < 9)
            v = 0 if shut > .55 and not street else 2 if street else 1
            if street:
                score = e[0] - l * .12 - (3 if ways[e[1]][2] and ways[e[1]][2] == (o.get('addr:street') or '').lower() else 0)
                if score < best[0]: best = (score, j)
            flags += str(v + (3 if hung and v else 0))
        if best[1] >= 0 and i == 0: flags = flags[:best[1]] + str({2: 3, 5: 6}[int(flags[best[1]])]) + flags[best[1] + 1:]
        lo, hi = p['min'] * f, p['top'] * f
        if parts and lo > 1: lo = min(lo, max(q[2] for q in parts) / 10)
        parts.append([[round(v * 10) for pt in c for v in pt], round(lo * 10), round(hi * 10), flags])
    if not parts: why['no plan'] += 1; continue
    name = '' if k.startswith('block_') or len(h['name']) > 26 else h['name']
    out.append([k, 'WMNTOABHGSCPX'.index(K), ix(a), ix(b), lv, name, parts]); why[K] += 1
    if '-v' in sys.argv: print(K, q, round(H), lv, a, b, y or '-', k)
f = R / 'assets/levels/seattle_houses.json'
f.write_text(json.dumps(dict(meta=dict(source='plans, storeys, years, materials: OpenStreetMap contributors, ODbL 1.0; heights: City of Seattle building outlines 2015', by='tools/build_seattle_houses.py', row='id, kind, stuff, second stuff, storeys, name, parts: [plan x, z in decimetres from its place, from, to (dm), each side: 0 shut in, 1 open, 2 at a street, 3 the front; + 3 where shops hang on it]'), kinds='WMNTOABHGSCPX', stuffs=STUFFS, houses=out), separators=(',', ':'), ensure_ascii=False), encoding='utf8')
print(len(out), 'houses', dict(why), f.stat().st_size, 'bytes'); print(shown)
