"""Seattle's squares and small parks, for build_seattle_parks.py: Freeway Park, Pioneer Square, the Market's edge, Westlake, Chinatown,
Belltown, South Lake Union, Queen Anne, Capitol Hill. One zone a quarter: its patches share the meshes of their furniture."""
import math
from shapely.geometry import Polygon, LineString, Point, box

P = lambda *q: Polygon([(q[i], q[i + 1]) for i in range(0, len(q), 2)])
C = lambda x, z, r, n=12: Point(x, z).buffer(r, quad_segs=n)
def strip(w, *q): return LineString([(q[i], q[i + 1]) for i in range(0, len(q), 2)]).buffer(w / 2, cap_style=2, join_style=2)
def turned(x, z, w, d, r):
    c, s = math.cos(r), math.sin(r)
    return P(*[v for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)) for v in (x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c)])
CORE = 0.5585  # (how downtown's blocks are turned)

def terraces(z, g, step, r, heights, share, seed=1, keep=None):
    """Boxes of concrete with earth and plants in them, of unlike heights, set close on a turned grid: Freeway Park's ground."""
    g = g.intersection(z.poly).buffer(-0.12); c, s = math.cos(r), math.sin(r); x0, z0, x1, z1 = g.bounds
    h = lambda a, b: (math.sin(a * 91.7 + b * 47.3 + seed) * 43758.5453) % 1
    n = int(max(x1 - x0, z1 - z0) / step) + 2; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; out = []
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            if h(i, j) > share: continue
            w, d = step * (0.62 + 0.36 * h(j, i)), step * (0.62 + 0.36 * h(i + .5, j)); u, v = (i + .5 * (j % 2)) * step, j * step
            x, y = cx + u * c + v * s, cz - u * s + v * c; q = turned(x, y, w, d, r)
            if not g.contains(q) or (keep is not None and q.intersects(keep)): continue
            z.put('terrace', x, y, r, round(w, 2), round(d, 2), heights[int(h(i * 3, j) * len(heights))]); out.append(q)
    return out

def kit(B): return lambda i: B.clean(Polygon(next(p for p in B.L['parks'] if p['id'] == i)['polygon']))

def freeway(B):
    A, K = B.area, kit(B); decks = P(163.4, -47.4, 176.4, -45.0, 172.6, -28, 168.4, -22.4, 160, -25)
    fp = B.U(K('park_5'), K('park_222')).difference(P(156, -80, 182.2, -80, 182.2, -59.4, 172, -59.4, 163.2, -54.6, 156, -54))
    z = B.Zone('freeway', poly=B.U(fp, K('park_57'), K('park_100'), K('park_205'), K('park_218')).difference(decks), base='conc')
    z.paint('wood', fp); z.walks('pale', wide=0.72, within=fp); z.paint('pale', A('w486260019')); z.paint('lawn', C(185.4, -52.6, 1.9)); z.paint('lawn', A('w1069793282')); z.paint('lawn', A('w1069793283'))
    # the Canyon's floor and the way to it; the court of the Naramore Fountain; the court by the Convention Center
    z.paint('pale', turned(170.6, -17.2, 7.6, 7.4, CORE)); z.paint('pale', C(166.6, 5.6, 2.3, 8)); z.paint('pale', strip(1.0, 163.0, 1.6, 166.6, 5.6, 169.6, 11.2)); z.paint('pale', P(166.6, -56, 172, -58.8, 172, -55.6, 168, -53))
    canyon = turned(170.6, -17.2, 8.0, 7.8, CORE); paths = B.U(*[g for k, g in z.coats if k in ('pale', 'lawn')]).buffer(0.1)
    terraces(z, fp.difference(canyon), 1.7, CORE, [0.16, 0.24, 0.34, 0.5, 0.7], 0.62, 3, paths)
    z.grove(fp.difference(canyon.buffer(0.3)).difference(paths), ['fir', 'maple', 'cedar', 'elm', 'redmaple', 'fir', 'maple', 'shorepine'], 1.95, 4)
    for q in ((183.6, -47.6), (182.4, -56.6), (181.2, -41.4), (176.4, -38.2), (172.2, -26.4), (166.4, -13.2), (164.9, 6.9), (168.2, 4.3), (178.2, -57.6), (174.8, -56.8), (186.8, -38.2)): z.put('slab', *q, CORE + 1.57, 0.9)
    z.lamps('post', 5, (181.6, -57, 182.8, -47, 181.4, -38.4), (161.4, -7.8, 166.6, -13.6, 171.4, -12.4), (163.2, 1.8, 169.4, 11), off=0.45)
    # Plymouth Pillars Park: the old church's columns above the freeway, the dogs' run along Boren Avenue
    a, b = K('park_57'), K('park_100'); run = P(202.4, -122.6, 204.4, -122, 207.4, -134.0, 206.6, -137.4, 203.4, -135.6, 201.4, -128)
    z.paint('wood', B.U(a, b)); z.paint('gravel', run); z.paint('pale', P(192.4, -113.8, 197.4, -110.6, 198.9, -112.0, 196.4, -116, 194.2, -117.2)); z.paint('pale', strip(0.7, 198.4, -130.2, 200.4, -127, 201.4, -121.6))
    z.line('fence', 202.3, -122.4, 201.3, -128, 203.2, -135.4, 205.8, -136.9); z.line('fence', 202.3, -122.4, 203.9, -122.0)
    z.grove(a.difference(run), ['maple', 'fir', 'redmaple'], 2.3, 2); z.grove(P(190.7, -107.1, 193.0, -108.4, 194.0, -113, 194.4, -117.8, 192.2, -113.4), ['maple', 'cherry'], 2.4, 5)
    z.put('sign', 203.6, -124.4, 1.2); z.put('slab', 203.6, -128.0, 1.3, 1.0); z.put('slab', 204.6, -132.0, 1.3, 1.0); z.put('boulder', 202.9, -130.6); z.put('log', 205.4, -134.4, 0.7, 1.2); z.put('slab', 196.4, -113.8, -0.95, 1.1)
    # First Hill Park, and the terrace beside Town Hall
    f = K('park_205'); z.paint('stone', f); z.paint('lawn', turned(255.3, -76.0, 2.2, 1.6, 0.5)); z.paint('bed', strip(0.7, 252.9, -75.4, 257.6, -78.2)); z.paint('bed', C(257.6, -75.4, 0.8)); z.row((253.4, -74.8), (257.4, -77.4), 3, 'maple'); z.row((255.0, -73.6), (258.6, -75.6), 3, 'square')
    for q in ((255.8, -74.6, 0.55), (256.8, -76.4, 2.1), (254.2, -74.4, -1)): z.put('bench', *q)
    z.put('table', 257.0, -74.2, 0, 0xd8a03a); z.put('table', 258.2, -76.8, 1, 0x3f8f8a); z.put('bin', 254.6, -73.6); z.lamps('post', 3, (253.6, -73.6, 258.4, -76.8))
    z.paint('conc', K('park_218')); z.paint('bed', strip(0.8, 182.2, -10.6, 184.0, -5.6)); z.grove(strip(1.4, 182.6, -10.6, 184.6, -5.8), ['maple', 'redmaple'], 1.9, 3)
    return z

def pioneer(B):
    K = kit(B); place, occ, mall, falls, hall = K('park_113'), K('park_20'), box(141.95, 189.6, 146.15, 203), box(155.0, 182.5, 160.9, 184.9), K('park_50')
    z = B.Zone('pioneer', poly=B.U(place, occ, mall, falls, hall), base='brick'); z.paint('setts', place)
    # Occidental Square: bricks under planes in wells of gravel, a round of soft ground for the children, tables and games at the south end
    for i in range(4):
        for j in range(5):
            x, y = 135.7 + i * 3.35, 173.6 + j * 2.45
            if i in (1, 2) and j in (3, 4): continue
            z.paint('gravel', box(x - .45, y - .45, x + .45, y + .45)); z.trees.append([round(x, 2), round(y, 2), 'oldplane'])
    z.paint('c:4f7f8a', C(138.0, 175.0, 1.25)); z.put('climber', 138.0, 175.0, 0.4)
    for q in ((140.4, 179.4, 0, 0xc83a2a), (142.0, 180.6, 1, 0xd8a03a), (139.4, 180.8, 2, 0xc83a2a), (144.2, 178.6, 0.5, 0x2f7f6a), (136.9, 179.2, 1.4, 0x2f7f6a), (143.6, 175.0, 0.9)): z.put('table', *q)
    z.put('pingpong', 144.4, 181.4, 0.1); z.put('pingpong', 144.4, 183.0, 0.1); z.put('chess', 136.2, 181.0, 0); z.put('chess', 136.2, 182.2, 0)
    for q in ((137.2, 172.9, 0), (141.2, 172.9, 0), (145.9, 176, -1.57), (145.9, 180, -1.57), (135.0, 176, 1.57), (135.0, 183.6, 1.57), (142.6, 174.2, 3.1)): z.put('bench', *q)
    z.lamps('globes', 3.6, (135.0, 173, 135.0, 184.2), (146.3, 173, 146.3, 184.2)); z.put('bin', 137.6, 184.3); z.put('bin', 145.2, 173.0); z.put('racks', 141.6, 172.9, 0, 4)
    # Occidental Mall: two rows of planes, tables of the cafes
    for x in (142.7, 145.4): z.row((x, 191.6), (x, 200.6), 5, 'oldplane')
    for i in range(5): z.paint('gravel', B.U(*[box(x - .4, 191.6 + i * 2.25 - .4, x + .4, 191.6 + i * 2.25 + .4) for x in (142.7, 145.4)]))
    for i, c in enumerate((0xc83a2a, 0x2f5f8a, 0xe8e2d0, 0xd8a03a, 0x2f7f6a, 0xc83a2a)): z.put('table', 142.6 if i % 2 else 145.5, 192.7 + i * 1.5, i, c)
    z.lamps('globes', 3.4, (144.05, 191.0, 144.05, 201.6)); z.put('bench', 144.0, 194.4, 1.57); z.put('bench', 144.0, 198.6, -1.57)
    # Pioneer Place: a cobbled corner under planes
    z.trees += [[130.4, 145.75, 'square']]; z.put('bench', 131.75, 144.2, -2.5); z.lamps('globes', 2.6, (130.15, 140.4, 130.15, 144.9))
    # the Waterfall Garden
    z.paint('stone', falls); z.paint('bed', box(155.0, 182.4, 160.9, 183.0))
    for q in ((157.0, 184.2, 0), (158.4, 184.3, 1), (159.6, 184.1, 2), (156.0, 184.3, 1)): z.put('table', *q)
    z.put('planter', 160.3, 183.5, 0, .7, .7); z.trees += [[160.2, 183.4, 'redmaple'], [155.5, 183.6, 'redmaple']]
    # City Hall Park: old elms and planes over a lawn, walks from corner to corner
    z.paint('lawn', hall); z.walks('conc', wide=0.7, within=hall); z.paint('conc', C(186.2, 141.0, 1.7)); z.paint('conc', strip(0.7, 181.2, 141.4, 186.2, 141.0, 191.8, 139.4)); z.paint('conc', strip(0.7, 189.4, 135.6, 186.2, 141, 185.4, 146.4)); z.paint('lawn', C(186.2, 141.0, 0.9))
    z.add_trees('elm', within=hall); z.grove(hall.difference(C(186.2, 141, 1.9)), ['oldplane', 'elm', 'elm'], 2.15, 2)
    for q in ((184.7, 140.2, 0.9), (187.7, 141.9, -2.3), (185.4, 142.6, 2.6), (187.0, 139.4, -0.5), (183.0, 142.2, 0), (189.6, 140.9, 3.1)): z.put('bench', *q)
    z.lamps('globes', 3.6, (182.0, 141.2, 191.0, 139.6), (188.8, 136.6, 185.6, 145.6), off=0.4); z.put('bin', 184.2, 141.8); z.put('flag', 186.2, 141.0); z.put('table', 188.4, 143.2, 1); z.put('table', 189.6, 138.0, 1); z.put('chess', 183.8, 144.2, .5)
    return z

def market(B):
    K = kit(B); s, hill = K('park_41'), B.U(K('park_299'), P(7.2, 9.4, 14.4, 3.4, 18.0, 5.2, 12.6, 12.6)); steps = P(47.6, 42.4, 57, 35.6, 63, 43.6, 53.2, 51); rem = P(76.9, 12.6, 80.6, 18.6, 82.2, 21.4, 81.0, 21.8, 75.6, 13.0)
    z = B.Zone('market', poly=B.U(s, hill, steps, rem), base='pale')
    # Victor Steinbrueck Park: a mound of grass, the wide walk along the rail above the bay, the plaza at the Market's end
    z.paint('lawn', P(-27.0, -41.8, -24.4, -44.6, -20.6, -37.6, -18.6, -35.2, -20.6, -33.6, -24.6, -38.4)); z.paint('bed', strip(0.6, -24.7, -44.6, -21.4, -38.4, -19.4, -35.6))
    z.edge_rail(P(-29.6, -42, -28.1, -40.7, -24.3, -37.2, -19.1, -30.4, -15.9, -27.1, -17.5, -25.4, -21, -29, -26, -36, -31, -40), kind='rail', inset=0.14)
    z.trees += [[-26.0, -41.9, 'maple'], [-24.6, -43.0, 'maple'], [-22.0, -38.2, 'redmaple'], [-19.8, -35.3, 'maple'], [-17.2, -32.5, 'cherry'], [-15.6, -30.6, 'cherry']]
    for x, y in ((-24.6, -37.9), (-22.9, -36.0), (-21.3, -33.9), (-19.7, -31.9), (-18.0, -29.8)): z.put('bench', x + 0.55, y - 0.35, -2.25)
    for q in ((-18.2, -32.6, 0.6), (-17.0, -31.0, 0.6), (-25.4, -39.6, 0.7)): z.put('picnic', *q)
    z.lamps('post', 3.4, (-26.6, -39.6, -20.2, -33.0, -16.4, -28.4)); z.put('sign', -16.0, -29.4, -2.2); z.put('bin', -17.6, -31.6); z.put('racks', -15.6, -29.2, 0.7, 3)
    # the Hillclimb's landings: planted boxes beside the stairs
    z.paint('conc', hill); z.paint('bed', strip(0.5, 10.6, 9.6, 14.6, 7.6, 16.8, 5.4)); z.trees += [[11.4, 9.2, 'maple'], [16.4, 5.2, 'cherry']]; z.lamps('post', 3, (11.0, 8.6, 14.0, 6.6, 16.4, 4.4))
    for i in range(4):
        for s in (-1, 1): x, y = 52.6 + i * 1.75 + s * 1.32, 44.55 - i * 1.15 + s * 2.0; z.trees.append([round(x, 2), round(y, 2), 'square']); z.put('planter', x, y, 0.581, .9, .9) if i % 2 else z.put('bench', x + s * .5, y + s * .6, 0.581 + (math.pi if s > 0 else 0))
    z.paint('stone', rem); z.paint('bed', strip(0.7, 77.6, 14.4, 81.2, 20.4)); z.row((77.4, 14.2), (81.0, 20.2), 5, 'maple')
    return z

def retail(B):
    K = kit(B); w, m, u = K('park_59'), K('park_110'), K('park_195')
    z = B.Zone('retail', poly=B.U(w, m, u, P(77, -102.6, 78.2, -103, 78.8, -98.6, 77.6, -98), P(140.8, -35.4, 149.0, -40.9, 156.5, -28.8, 147.8, -24.4)), base='pale')
    # Westlake Park: granite in a basket weave, a grove, long planters with seats
    z.paint('weave', w)
    for x0, y0, x1, y1 in ((84.6, -60.4, 85.0, -56.6), (85.2, -55.4, 85.7, -51.6)): z.paint('bed', strip(0.55, x0, y0, x1, y1)); z.line('low', x0 - .36, y0, x1 - .36, y1)
    for i in range(5): z.trees.append([round(79.9 + i * 1.15, 2), round(-58.4 + i * 1.85, 2), 'square'])
    for i in range(3): z.trees.append([82.0 + i * 1.25, -58.6 + i * 2.1, 'square'])
    for x, y, r, c in ((80.3, -57.2, 1, 0xc83a2a), (81.4, -55.5, 2, 0xe8e2d0), (83.0, -57.0, 0.4, 0x2f5f8a), (82.3, -58.9, 0.9, 0xd8a03a)): z.put('table', x, y, r, c)
    z.put('pingpong', 83.6, -59.6, CORE); z.put('chess', 84.4, -54.4, CORE); z.put('chess', 84.8, -53.4, CORE); z.put('climber', 84.0, -56.0, 1.0); z.put('bin', 81.0, -58.7); z.put('bin', 85.6, -50.6)
    for q in ((81.0, -56.3), (83.0, -53.0), (84.6, -50.4)): z.put('slab', *q, CORE + 1.57, 1.0, 0xa08a84)
    z.lamps('mast', 4, (80.2, -58.9, 86.2, -48.4))
    # McGraw Square, and the court between the Union Square towers with its falls
    z.paint('stone', m); z.trees += [[78.9, -102.6, 'square'], [79.0, -100.4, 'square']]; z.put('bench', 77.9, -101.2, -1.6); z.put('planter', 76.6, -100.9, 0.7, .8, .5)
    z.paint('stone', B.U(u, P(140.8, -35.4, 149.0, -40.9, 156.5, -28.8, 147.8, -24.4))); z.paint('brick', turned(147.0, -36.4, 4.6, 2.6, CORE))
    for q in (strip(0.8, 142.4, -35.0, 147.6, -38.2), strip(0.7, 148.6, -40.0, 150.8, -36.4)): z.paint('bed', q)
    z.row((142.8, -35.2), (147.4, -38.0), 4, 'square'); z.row((148.8, -39.6), (150.6, -36.8), 3, 'cherry')
    for q in ((145.4, -35.4, 0, 0xe8e2d0), (146.8, -36.6, 1, 0x2f6f5a), (148.0, -37.4, 2, 0xe8e2d0), (146.4, -34.8, 0.6, 0x2f6f5a), (147.8, -36.0, 0.2)): z.put('table', *q)
    z.lamps('post', 3, (143.4, -34.2, 148.6, -37.6)); z.put('planter', 145.2, -33.4, CORE, 1, .6)
    return z

def chinatown(B):
    K = kit(B); hh, kobe, chin = K('park_55'), K('park_21'), K('park_207'); woo = P(253.6, 176.4, 262.6, 176.0, 264.4, 173.4, 272.6, 180.0, 271.8, 185.0, 253.6, 185.0); st = box(214.3, 228, 218.35, 246.2)
    z = B.Zone('chinatown', poly=B.U(hh, kobe, chin, woo, st), base='conc', lots=('fill_b97', 'fill_b98'))
    # Hing Hay Park: the old brick court with its pavilion, the red terraces of 2017
    z.paint('brick', box(252.4, 216, 260, 223)); z.paint('stone', box(245, 216, 252.4, 223)); z.row((257.9, 217.5), (257.9, 221.6), 3, 'cherry'); z.row((253.2, 217.4), (256.4, 217.4), 2, 'maple')
    for q in ((257.0, 218.2, 0), (257.0, 220.4, 1), (252.9, 221.7, 2)): z.put('chess', *q)
    z.put('pingpong', 253.4, 219.4, 0); z.put('climber', 258.8, 219.4, 0); z.put('bench', 255.4, 221.9, 3.14); z.put('bench', 258.9, 221.6, 3.14); z.put('table', 251.6, 217.6, 0, 0xb02a22); z.put('table', 250.2, 217.5, 1, 0xb02a22)
    z.lamps('lantern', 3.2, (245.9, 217.1, 259.2, 217.1), (246.0, 222.0, 259.2, 222.0)); z.trees += [[247.4, 217.6, 'cherry'], [249.4, 218.2, 'cherry']]
    # the Danny Woo garden: plots between sleepers down the hill, plum and cherry trees; Kobe Terrace above it
    z.paint('wood', kobe); z.paint('gravel', woo); z.walks('gravel', wide=0.6, within=B.U(kobe, woo)); n = 0
    for j in range(5):
        y = 177.4 + j * 1.55
        for i in range(12):
            x = 254.4 + i * 1.42 + (j % 2) * 0.3
            if x > 262.5 and y < 176.5 + (x - 262.5) * 0.6: continue
            z.put('plot', x, y, (n * 37 % 5 - 2) * 0.03, 1.12, 0.92, n); n += 1
        z.line('ret', 254.0, y + 0.72, 262.0, y + 0.72); z.line('ret', 263.0, y + 0.72, 270.8, y + 0.72)
    z.put('shed', 262.5, 176.9, 0.1); z.put('shed', 271.0, 183.6, 1.57); z.put('coop', 271.0, 181.0, 1.57); z.trees += [[254.2, 184.6, 'cherry'], [262.7, 180.3, 'cherry'], [262.8, 183.9, 'cherry'], [264.0, 175.2, 'cherry']]
    z.add_trees('cherry', within=kobe, pick=lambda e: 'cherry' if (e['at'][0] * 7) % 3 < 2 else 'shorepine'); z.grove(kobe, ['cherry', 'shorepine', 'redmaple'], 2.7, 3)
    for q in ((265.6, 171.4, 0.6), (270.4, 176.2, 0.8), (275.4, 183.2, 0.6), (262.4, 163.6, 2.4)): z.put('bench', *q)
    z.lamps('lantern', 5, (259.8, 161.0, 263.2, 166.0, 266.0, 171.8, 271.0, 177.4, 276.4, 183.4), off=0.5)
    # the children's park, the station's plaza with its vessels of stone
    z.paint('brick', chin); z.paint('c:b5583a', C(286.7, 257.0, 1.5)); z.paint('bed', box(288.7, 255.3, 289.6, 260)); z.row((289.1, 255.9), (289.1, 259.4), 3, 'cherry'); z.put('bench', 285.7, 258.9, 1.57); z.put('table', 287.6, 259.3, 0); z.lamps('lantern', 4, (285.5, 255.7, 285.5, 259.6)); z.put('boulder', 288.0, 255.8)
    z.paint('stone', st); z.paint('setts', C(217.0, 239.6, 1.3)); z.paint('bed', box(214.4, 229, 215.2, 235)); z.paint('bed', box(214.4, 242.4, 215.2, 246)); z.row((216.6, 229.4), (216.6, 236.2), 4, 'maple'); z.row((216.6, 242.6), (216.6, 245.6), 2, 'maple')
    for y in (230.6, 233.0, 235.2, 243.8): z.put('slab', 217.6, y, 1.57, 0.9)
    z.lamps('lantern', 4.2, (215.7, 229, 215.7, 245.6)); z.put('racks', 217.9, 241.8, 1.57, 4); z.put('bin', 217.8, 231.8)
    return z

def belltown(B):
    K = kit(B); cot, tri = K('park_101'), K('park_176'); dogs = P(-38.4, -129.4, -34.4, -134.2, -31.6, -131.8, -33.6, -129.6, -33.6, -125.2)
    z = B.Zone('belltown', poly=B.U(cot, tri, dogs), base='gravel')
    # the cottages of 1916 and the P-Patch
    z.paint('lawn', P(-129.1, -121.8, -127.4, -124.1, -123.0, -120.4, -124.6, -117.9)); z.paint('brick', strip(0.5, -127.0, -124.4, -122.4, -119.8)); n = 0
    for i in range(4):
        for j in range(3): z.put('plot', -125.6 + i * 1.18 + j * 0.62, -124.1 + i * 1.0 - j * 0.82, -0.71, 1.0, 0.72, n); n += 1
    z.line('fence', -126.0, -125.7, -121.0, -121.6); z.trees += [[-128.0, -122.6, 'cherry'], [-124.2, -118.1, 'redmaple'], [-121.4, -121.3, 'cherry']]; z.put('bench', -126.6, -122.2, 0.8); z.put('sign', -124.9, -118.6, -0.8)
    # the dogs' park on Third Avenue
    z.line('fence', -38.2, -129.3, -34.4, -133.9, -31.9, -131.8); z.line('fence', -33.7, -129.4, -33.7, -125.5, -38.2, -129.3); z.paint('conc', strip(1.0, -37.0, -129.3, -34.0, -131.6)); z.put('slab', -35.2, -128.2, 0.85, 1.1); z.put('log', -34.6, -130.0, 0.3, 1.0); z.put('boulder', -36.4, -130.4)
    z.trees += [[-37.0, -129.0, 'maple'], [-34.4, -127.0, 'maple'], [-34.6, -132.6, 'maple']]; z.put('bin', -34.3, -131.8)
    # the Urban Triangle under the elephant sign
    z.paint('pale', tri); z.paint('bed', P(69.2, -190.0, 69.9, -185.4, 71.4, -186.9)); z.trees += [[70.0, -188.6, 'square'], [70.6, -186.8, 'square'], [71.9, -188.4, 'square'], [70.6, -184.6, 'square']]
    z.put('slab', 71.2, -186.0, 0.85, 1.4); z.put('table', 72.3, -187.3, 0, 0x2f7f6a); z.put('table', 71.0, -189.6, 1, 0x2f7f6a); z.lamps('mast', 3, (69.8, -190.6, 72.8, -187.4))
    return z

def union(B):
    """South Lake Union's parks: Denny Park, the first of the city's; Cascade Playground; Onni's; the court on Denny Way; the shore's street ends."""
    K = kit(B); de, ca, on, pf, d1, w5, w6 = (K(i) for i in ('park_7', 'park_16', 'park_95', 'park_97', 'park_428', 'park_165', 'park_244'))
    lk = B.U(*[B.clean(Polygon(w['polygon'])) for w in B.L['water'] if w['kind'] == 'lake']); gard = box(145.8, -282.9, 154.4, -277.9)
    z = B.Zone('union', poly=B.U(de, ca, on, pf, d1, B.U(w5, w6).difference(lk.buffer(.15)), gard), base='lawn', lots=('fill_b133',))
    # Denny Park: straight walks from the sides that meet in a ring, tall old trees over all of it
    z.walks('asph', wide=0.75, within=de); z.paint('asph', B.U(strip(0.9, 5, -237, 37, -237), strip(0.9, 21, -227, 21, -247), strip(0.7, 6, -246, 36, -228), strip(0.7, 6, -228, 36, -246), C(21, -237, 4.2).difference(C(21, -237, 3.2)))); z.paint('conc', C(21, -237, 1.7)); z.paint('bed', C(21, -237, 0.95))
    for x, y in ((18.6, -239.4), (23.4, -239.4), (18.6, -234.6), (23.4, -234.6)): z.paint('bed', C(x, y, 0.7))
    for x, y in ((8.5, -241.5), (33.4, -241.0), (28.6, -231.0), (13.2, -230.6), (32.6, -233.0)): z.paint('wood', C(x, y, 1.7))
    play = P(23.6, -245.8, 28.4, -245.8, 28.4, -241.8, 25.2, -241.2, 23.6, -242.4); z.paint('c:8a5a3e', play); z.put('climber', 25.2, -243.9, 0.3); z.put('swing', 27.4, -243.6, 0.2); z.put('slide', 26.0, -242.5, 1.2)
    dogs = box(18.0, -246.2, 20.4, -241.2); z.paint('gravel', dogs); z.line('fence', 18, -241.2, 20.4, -241.2, 20.4, -246.2); z.line('fence', 18, -246.2, 18, -241.2)
    z.add_trees('elm', within=de.difference(play)); hard = B.U(*[g for k, g in z.coats if k in ('asph', 'conc')]).buffer(0.25)
    z.grove(de.difference(hard).difference(play).difference(dogs).difference(box(4, -242, 14.6, -232)), ['elm', 'fir', 'maple', 'elm', 'cedar', 'redmaple', 'fir', 'shorepine'], 2.1, 6); z.trees += [[9, -244.6, 'fir'], [12.4, -244.4, 'elm'], [8.6, -229.6, 'elm']]
    for i in range(8): q = i * math.pi / 4 + 0.39; z.put('bench', 21 + math.sin(q) * 4.5, -237 + math.cos(q) * 4.5, q + math.pi)
    for q in ((10, -236.3, 3.14), (29, -236.3, 3.14), (33, -237.7, 0), (21.8, -230.4, -1.57), (15.2, -240.4, 0.55)): z.put('bench', *q)
    z.lamps('post', 4.4, (6.5, -237, 16.4, -237), (25.6, -237, 35.6, -237), (21, -245.8, 21, -241.6), (21, -232.4, 21, -228.2), (7, -245.4, 17.6, -239.0), (24.4, -235.0, 35, -228.6), off=0.65)
    # Cascade Playground: the ball lawn, the playground on its west side, the P-Patch and its cisterns to the south
    z.walks('conc', wide=0.6, within=ca)
    for q in ((146.2, -296, 146.4, -283.4), (146, -283.6, 158.8, -283.6), (146, -295.8, 158.6, -295.8), (158.4, -296, 158.6, -283.4)): z.paint('conc', strip(0.7, *q))
    z.paint('turf', P(150.6, -294.4, 157.8, -294.2, 157.8, -285.2, 149.6, -285.2, 149.4, -289.4)); z.paint('c:b98a5c', P(147.0, -293.6, 149.9, -294.8, 150.4, -293.4, 149.0, -289.0, 148.2, -287.4, 147.0, -288.8))
    z.put('climber', 148.8, -292.4, 0.5); z.put('slide', 148.4, -290.4, 1.4); z.put('swing', 148.0, -288.8, 1.4); z.put('hoop', 156.8, -296.0, 0); z.put('pingpong', 154.4, -295.6, 0)
    z.trees += [[147.0, -284.9, 'maple'], [150.4, -284.4, 'maple'], [154.4, -284.4, 'elm'], [157.9, -284.6, 'maple'], [157.9, -288.6, 'elm'], [157.9, -292.6, 'maple'], [146.9, -295.0, 'elm'], [150.8, -295.2, 'maple'], [146.9, -286.8, 'redmaple']]
    for q in ((149.9, -289.9, 1.2), (152.4, -284.2, 3.14), (155.8, -284.2, 3.14), (158.2, -290.6, -1.57)): z.put('bench', *q)
    z.paint('gravel', gard); n = 0
    for i in range(7):
        for j in range(3): z.put('plot', 146.7 + i * 1.18, -282.0 + j * 1.35, 0, 0.95, 0.95, n); n += 1
    z.put('shed', 153.8, -278.9, 0); z.put('tank', 146.2, -278.3); z.lamps('post', 5, (146.6, -295.2, 146.7, -284.2), (158.1, -295.2, 158.2, -284.2))
    # Onni's lawn, the sports court on Denny Way, the green ball lawn by Day 1, the street ends on the lake
    z.paint('pale', on); z.paint('lawn', box(112.2, -244.8, 116.6, -241)); z.paint('bed', box(110.9, -245.8, 119, -245.0)); z.paint('bed', box(117.4, -244.4, 118.2, -240.8)); z.row((111.6, -245.2), (118.4, -245.2), 4, 'square'); z.row((117.8, -243.6), (117.8, -241.0), 2, 'square')
    z.put('slab', 114.4, -240.6, 0, 1.6); z.put('climber', 111.6, -242.2, 0); z.put('table', 116.9, -240.4, 0, 0x2f5f8a)
    z.paint('c:3f7f6a', box(44.9, -232.7, 51.2, -227.7)); z.paint('c:b5583a', box(45.6, -232.0, 50.5, -228.4)); z.put('hoop', 45.3, -230.2, 1.57); z.put('hoop', 50.9, -230.2, -1.57); z.line('fence', 44.7, -232.8, 51.4, -232.8, 51.4, -227.5, 44.7, -227.5, 44.7, -231.6)
    z.paint('turf', d1); z.put('boulder', 43.4, -166.6); z.put('log', 42.4, -165.2, 0.8, 1.0); z.trees += [[44.6, -166.2, 'square'], [41.4, -165.0, 'square']]
    z.paint('gravel', strip(0.8, 121.0, -404.6, 122.2, -407.6, 124.8, -411.6)); z.trees += [[120.2, -407.2, 'maple'], [124.4, -409.4, 'shorepine'], [124.8, -414.0, 'shorepine'], [146.2, -427.8, 'maple'], [149.0, -428.6, 'shorepine'], [145.4, -425.4, 'maple']]
    z.put('bench', 122.8, -410.0, 2.4); z.put('log', 124.4, -412.6, 1.2, 1.4); z.put('bench', 147.2, -429.2, 3.14); z.put('picnic', 146.4, -426.6, .4); z.edge_rail(lk, kind='riprap', inset=0.1)
    return z

def hills(B):
    """The small parks of Queen Anne's foot and of Capitol Hill."""
    K = kit(B); cb, ws, fr, ss, ta, th, bv, vw = (K(i) for i in ('park_187', 'park_116', 'park_180', 'park_166', 'park_86', 'park_185', 'park_22', 'park_40'))
    z = B.Zone('hills', poly=B.U(cb, ws, fr, ss, ta, th, bv, vw), base='lawn')
    # Counterbalance: a floor of concrete and gravel, a deck, walls that glow at night
    z.paint('conc', cb); z.paint('gravel', box(-209.7, -385.3, -207.6, -381)); z.paint('deck', box(-207.2, -384.6, -205.2, -382.2)); z.line('wall', -209.4, -385.0, -205.0, -385.0); z.line('wall', -209.4, -385.0, -209.4, -381.4); z.row((-208.7, -384.0), (-208.7, -382.0), 3, 'square')
    for y in (-383.8, -382.9): z.put('timber', -206.2, y, 0, 1.6)
    z.put('timber', -207.4, -381.6, 0, 2.0); z.lamps('post', 3, (-205.0, -384.8, -205.0, -381.3))
    # Ward Springs: the old pump house's stones, a playground and a lawn; Franklin Place
    z.paint('conc', strip(0.6, -105.0, -425.4, -99.0, -429.6)); z.paint('c:b98a5c', C(-103.8, -428.4, 1.1)); z.put('climber', -103.8, -428.4, 0.2); z.put('swing', -101.2, -425.8, 1.0); z.trees += [[-99.6, -426.0, 'maple'], [-104.4, -426.6, 'cherry'], [-100.4, -429.4, 'elm'], [-102.6, -425.2, 'maple']]
    z.put('bench', -102.0, -428.2, 0.6); z.put('planter', -99.6, -428.0, 0, .9, .9); z.grove(fr, ['maple', 'fir', 'cherry'], 2.2, 2); z.paint('conc', strip(0.55, -256.2, -444, -258.6, -440.8)); z.put('bench', -257.2, -443.4, 1.0)
    # Summit Slope: a lawn, garden plots, a bowl for skateboards; Tashkent Park; Thomas Street
    z.paint('conc', strip(0.5, 262.2, -252.0, 267.4, -255.2)); z.paint('conc', C(263.6, -254.4, 0.95)); z.paint('gravel', box(265.0, -253.9, 267.5, -251.7))
    for i in range(4): z.put('plot', 265.6 + (i % 2) * 1.2, -253.4 + (i // 2) * 1.1, 0, 0.9, 0.8, i)
    z.trees += [[262.5, -255.0, 'maple'], [267.0, -255.0, 'cherry'], [262.6, -252.4, 'redmaple']]; z.put('timber', 264.4, -253.0, 0.5, 1.4)
    z.paint('conc', strip(0.6, 281.0, -340.6, 285.8, -340.4, 288.8, -336)); z.paint('conc', strip(0.6, 285.8, -340.4, 288.9, -344.8)); z.grove(ta.difference(strip(1.2, 281.0, -340.6, 285.8, -340.4, 288.8, -336)), ['maple', 'elm', 'cherry'], 2.9, 3)
    z.paint('brick', C(285.0, -340.3, 1.35)); z.paint('conc', C(285.0, -340.3, 0.5))
    z.put('bench', 283.4, -341.0, 0); z.put('bench', 287.0, -339.4, 2.2); z.put('table', 287.6, -342.4, 0)
    z.paint('gravel', strip(0.7, 242.6, -279.6, 247.5, -279.9)); z.trees += [[243.4, -278.6, 'maple'], [246.6, -281.0, 'elm'], [244.6, -281.2, 'cherry'], [246.8, -278.3, 'maple']]; z.put('bench', 245.2, -279.1, 3.14); z.put('chess', 244.0, -280.4, 0)
    # the wooded slope by Bellevue Place; View Park over the freeway
    z.paint('wood', bv); z.paint('gravel', strip(0.5, 219.0, -397.5, 221.0, -406, 222.4, -414, 222.4, -426)); z.grove(bv, ['maple', 'fir', 'maple', 'cedar'], 2.7, 3)
    z.paint('wood', strip(2.2, 253.4, 95, 254.0, 98.4, 259.4, 107.0, 261.6, 111)); z.paint('conc', strip(0.6, 249.0, 99.0, 257.6, 112.6)); z.grove(strip(2.0, 253.2, 96, 254.0, 98.4, 259.4, 107.0, 261.2, 110.4), ['maple', 'redmaple', 'cherry'], 2.3, 4)
    for q in ((250.6, 100.8, -2.1), (253.4, 105.4, -2.1), (256.0, 109.4, -2.1)): z.put('bench', *q)
    z.lamps('post', 4.5, (249.2, 100.4, 257.0, 112.4))
    return z

def pier48(B):
    """Pier 48: the bare apron of the ferry pier whose shed is gone, patched and stained, and its yard of asphalt by Alaskan Way."""
    ramp = (84.9, 182.0, 84.9, 192.6, 88.2, 192.0, 88.2, 182.6); K = kit(B); whole = K('park_6'); slope = Polygon([ramp[0:2], ramp[2:4], ramp[4:6], ramp[6:8]])
    p = B.Zone('pier48', poly=B.U(whole.intersection(box(40, 170, 84.9, 210)), slope), base='conc', y=0.8); p.ramp(*ramp)
    h = lambda a, b: (math.sin(a * 91.7 + b * 47.3) * 43758.5453) % 1
    p.paint('asph', box(61.6, 182.9, 82.6, 192.6)); p.paint('dirt', B.U(*[box(x, y, x + 0.6 + 2.4 * h(i, 1), y + 0.4 + 0.9 * h(i, 2)) for i in range(26) for x, y in ((46 + 36 * h(i, 3), 183.2 + 8.6 * h(i, 4)),)]).intersection(box(45, 183, 83, 192.4)))
    p.paint('pale', B.U(*[box(x, y, x + 0.4 + 0.8 * h(i, 5), y + 0.4 + 0.5 * h(i, 6)) for i in range(40) for x, y in ((62 + 20 * h(i, 7), 183.2 + 8.6 * h(i, 8)),)])); p.paint('deck', B.U(box(43.0, 179.4, 84.8, 180.3), box(43, 193.5, 76, 195.1)))
    p.edge_rail(B.clean(Polygon(B.L['water'][0]['polygon'])), kind='low', inset=0.16, gap=box(84, 180, 90, 194)); p.line('fence', 84.7, 180.0, 84.7, 181.9); p.line('fence', 84.7, 192.8, 84.7, 197.6); p.line('fence', 45, 193.3, 76, 193.3)
    for i, (x, y) in enumerate(((47.2, 181.2), (49.6, 181.2), (46.0, 191.0), (62.0, 191.0), (75.6, 182.0))): p.put('stack', x, y, 0.05 * i, i)
    for x in (44.8, 55.8, 58.6, 69.4, 78.9): p.put('hut', x, 192.8, 0)
    p.put('skip', 77.6, 181.4, 0.1); p.put('skip', 79.0, 181.5, 0.1, 0x8a4a34); p.lamps('mast', 13, (45.4, 180.9, 83.8, 180.9), (45.4, 192.6, 83.8, 192.6))
    for i in range(16): p.put('gull', 46 + 37 * h(i, 9), 181 + 11 * h(i, 11), h(i, 12) * 6)
    y = B.Zone('pier48_yard', poly=whole.intersection(box(84.9, 160, 100, 210)).difference(slope), base='asph'); y.paint('wood', box(84.9, 171, 95, 174.9)); y.paint('bed', box(94.2, 175, 96, 203))
    y.add_trees('maple', within=box(84.9, 170, 96, 175.2)); y.row((86.0, 172.6), (93.6, 172.8), 6, 'maple'); y.line('fence', 85.1, 196.4, 85.1, 202.2, 94.2, 202.2); y.line('fence', 85.2, 175.0, 85.2, 180.4)
    y.paint('c:d8d6ce', B.U(*[box(85.5, 194.2 + i * 1.0, 87.1, 194.25 + i * 1.0) for i in range(8)], *[box(91.6, 178.6 + i * 1.0, 93.4, 178.65 + i * 1.0) for i in range(20)])); y.line('low', 90.3, 199.4, 90.3, 202.0)
    for x, w in ((88.0, 200.2), (88.7, 200.2)): y.put('hut', x, w, 1.57)
    y.lamps('mast', 8, (90.4, 178, 90.4, 198))
    return [p, y]

def greenway(B):
    """The planted walk of 2026 on the land side of Alaskan Way, from Virginia Street to Clay Street, where the trolley ran."""
    road = max((LineString(r['points']) for r in B.ROADS if r.get('name') == 'Alaskan Way' and any(-128 < p[0] < -40 and -110 < p[1] < -30 for p in r['points'])), key=lambda l: l.length)
    if road.coords[0][0] > road.coords[-1][0]: road = LineString(road.coords[::-1])
    road = LineString([(x, y) for x, y in road.coords if -140 < x < -30]); reach = road.buffer(9, cap_style=2, single_sided=True).intersection(box(-122, -112, -42, -30)); reach = reach if reach.centroid.y < road.centroid.y else road.buffer(-9, cap_style=2, single_sided=True).intersection(box(-122, -112, -42, -30))
    st = B.streets(reach); bay = B.clean(Polygon(B.L['water'][0]['polygon'])); z = B.Zone('greenway', poly=st.buffer(1.75).intersection(reach).difference(bay), base='bed'); z.paint('conc', st.buffer(1.12).difference(st.buffer(0.62)))
    d = min((B.width(r) for r in B.ROADS if r.get('name') == 'Alaskan Way'), default=6) / 2 + B.SIDE; edge = road.parallel_offset(d + 1.4, 'left'); edge = edge if edge.centroid.y < road.centroid.y else road.parallel_offset(d + 1.4, 'right')
    n = int(edge.length / 1.9)
    for i in range(n): q = edge.interpolate((i + .5) * 1.9); x, y = q.x, q.y; Point(x, y).within(z.poly) and z.trees.append([round(x, 2), round(y, 2), ('square', 'maple', 'redmaple', 'square')[i % 4]])
    for i in range(0, n, 5): q = edge.interpolate((i + 1) * 1.9); z.put('bench', q.x, q.y, 0.75)
    z.lamps('mast', 6.5, edge); return z

def verges(B):
    """The green nobody named: an empty lot gone to meadow on Western Avenue, Denny Playfield, the slopes under the ramps, the yards between houses."""
    K = kit(B); lot, field = K('park_28'), K('park_42'); m = B.Zone('meadow_lot', poly=lot, base='meadow'); h = lambda a, b: (math.sin(a * 91.7 + b * 47.3) * 43758.5453) % 1
    x0, y0, x1, y1 = lot.bounds; m.paint('gravel', strip(0.5, x0 + 1, y0 + 5, (x0 + x1) / 2, (y0 + y1) / 2, x1 - 1, y1 - 4)); m.paint('bed', lot.difference(lot.buffer(-0.7)).intersection(box((x0 + x1) / 2, y0, x1, y1)))
    e = max(B.polys(m.poly.buffer(-0.12)), key=lambda q: q.area).exterior; m.line('fence', *[v for q in e.simplify(0.1).coords for v in q]); m.grove(lot.difference(lot.buffer(-2.2)).intersection(box((x0 + x1) / 2, (y0 + y1) / 2, x1, y1)), ['maple', 'cedar', 'maple'], 2.6, 2); m.put('boulder', (x0 + x1) / 2, y0 + 9, 0.4, 0.3)
    f = B.Zone('denny_playfield', poly=field, base='lawn'); x0, y0, x1, y1 = field.bounds; f.paint('dirt', box(x1 - 3.0, (y0 + y1) / 2, x1 - 0.2, (y0 + y1) / 2 + 2.6)); f.trees += [[x0 + 1.2, y0 + 1.2, 'maple'], [x0 + 4.0, y0 + 1.4, 'elm'], [x1 - 3.6, y0 + 1.2, 'maple'], [x1 - 1.2, y0 + 1.4, 'elm'], [x0 + 1.4, y1 - 1.8, 'fir'], [x0 + 3.0, y1 - 1.4, 'cedar']]
    f.line('fence', x1 - 0.2, (y0 + y1) / 2 - 1.5, x1 - 0.2, (y0 + y1) / 2 + 3.6, x1 - 3.4, (y0 + y1) / 2 + 3.6)
    for y in (0.35, 0.6): f.put('bench', x0 + 0.5, y0 + (y1 - y0) * y, 1.57)
    out = [m, f]; decks = B.U(*[LineString(r['points']).buffer(max(r['width'], 4) / 2 + 2.0) for r in B.L['roads'] if r.get('expressway') and len(r['points']) > 1]); ex = B.U(*[LineString(r['points']).buffer(r['width'] / 2 + 5) for r in B.L['roads'] if r.get('expressway') and len(r['points']) > 1]); own = B.U(*[z.poly for z in B.DONE]); wild, yard = [], []
    for p in B.L['parks']:
        if p['kind'] == 'plaza' or p.get('surface') == 'pier' or p.get('fill') or p['id'].startswith('fill_') or p.get('name'): continue
        q = B.clean(Polygon(p['polygon'])).difference(own.buffer(0.02))
        if q.area < 7 or p['id'] in ('park_28', 'park_42'): continue
        (wild if q.intersection(ex).area > q.area * 0.25 or p.get('surface') == 'trees' else yard).append(q)
    w = B.Zone('slopes', poly=B.U(*wild), base='meadow'); g = w.poly
    for i, q in enumerate(B.polys(g)):
        a, b, c, d = q.bounds; n = max(1, int(q.area / 14)); w.paint('wood', B.U(*[C(a + (c - a) * h(i, k), b + (d - b) * h(k, i + 3), 1.1 + 1.5 * h(k, i)) for k in range(n * 2)]).intersection(q)); w.grove(q.buffer(-0.55).difference(decks), ['fir', 'maple', 'cedar', 'maple', 'maple'], 3.3, i)
    w.paint('gravel', B.U(*[LineString(r['points']).buffer(max(r['width'], 4) / 2 + 1.1) for r in B.L['roads'] if r.get('expressway') and len(r['points']) > 1]).intersection(g))
    y = B.Zone('yards', poly=B.U(*yard), base='lawn')
    for i, q in enumerate(B.polys(y.poly)):
        a, b, c, d = q.bounds; long = c - a > d - b; y.paint('bed', q.difference(q.buffer(-0.6)).intersection(box(a, b, c, (b + d) / 2) if long else box(a, b, (a + c) / 2, d))); y.grove(q.buffer(-0.8).difference(decks), ['maple', 'cherry', 'elm', 'redmaple'], 3.4, i)
        r = q.representative_point()
        if q.area > 14: y.put('bench', r.x, r.y, 0 if long else 1.57)
    return out + [w, y]

def squares(B):
    first = B.DONE; out = [*(f(B) for f in (freeway, pioneer, market, retail, chinatown, belltown, union, hills)), *pier48(B), greenway(B)]; B.DONE = first + out; return out + verges(B)
