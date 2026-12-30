"""What build_dc_parks.py lays by hand: places where the map data is silent, or older than the District's aerial photographs of 2025.
Units and axes as the layout's (.2 u a metre, +X east, -Z north)."""
import math
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import affinity

rect = lambda x0, z0, x1, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def oval(cx, cz, rx, rz=None, n=48, a0=0, a1=360): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + (rz or rx) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + (a1 - a0 < 360))]
def ring(cx, cz, r1, r0, k=1): return Polygon(oval(cx, cz, r1, r1 * k)).difference(Polygon(oval(cx, cz, r0, r0 * k)))
def soft(x0, z0, x1, z1, r=0.5): return Polygon(rect(x0, z0, x1, z1)).buffer(-r).buffer(r, quad_segs=3)
U = unary_union

# streets that are squares now: Pennsylvania Avenue before the White House and the streets beside it (siteBuilt takes them off the traffic's map too)
NO_CARS = {'road_1474', 'road_1481', 'road_1494', 'road_2043', 'road_1577', 'road_1680'}
NO_PATH = set()
NO_WALL = {'w895641518', 'w903224410', 'w903224417', 'w624570203', 'w624570214', 'w173927227', 'w173927229'}
NO_GAP = [rect(-134.8, -234.4, -92, -212)]   # (what lies open between the mapped lawns here is lawn too)
NO_WALL_IN = [rect(-161, -242, -83, -234.7), rect(-138, -234.6, -85, -168), rect(-116.3, -258, -110, -252), rect(-95, -44, -87, -20), rect(-114, -134, -83, -130), rect(-146, -134, -82, -130), rect(-193, -43, -165, -18)]  # (this year's sheds and barriers; the White House's own fence is below)
OPEN = {'navy_memorial', 'korean_war_memorial', 'vietnam_wall', 'fdr_memorial', 'einstein_memorial', 'bartholdi_fountain', 'peace_monument', 'garfield_monument', 'japanese_pagoda', 'sylvan_theater', 'wwii_memorial', 'mlk_memorial', 'grant_memorial'}  # one walks into them: the ground goes on under them
IN_WATER = set()
SMALL = [(106, -88, 137, -58, 0.72), (-60, -181, -36, -168, 0.72), (174, -101, 190, -90, 0.7), (54, -16, 88, 6, 0.74), (-309, -4, -290, 15, 0.72), (-368, -90, -350, -70, 0.74), (110, -29, 134, -17, 0.72), (-248, 86, -200, 128, 0.8), (142, -134, 152, -120, 0.7), (195, -168, 236, -153, 0.8), (108, -144, 138, -124, 0.75), (386, -198, 424, -178, 0.8), (245, -18, 256, -6, 0.8), (36, 140, 152, 262, 0.62), (-262, 24, -228, 54, 0.72), (-300, -62, -288, -51, 0.8), (174, 192, 194, 212, 0.74), (-128, 124, -99, 162, 0.8), (456, 190, 471, 254, 0.62)]   # (x0, z0, x1, z1, how big): the young or clipped trees of the small gardens
NO_POOL = [rect(-233, 102, -205, 122)]
DRY = {'water_32', 'w156333783', 'w1571482748', 'w624570204', 'w624570205', 'w624570215', 'w624580059'}  # basins the game's own monuments bring with them (dcMonuments.js)
POOLS, GROUND, FIRST, GAPS, REST, LAWN = [], [], [], [], [], []
GREEN, PAVED, YARDS, NO_TREES, GROVES, TINT, OURS = [], [], [], [], [], [], []   # (OURS: where only the trees named here stand, none of the surveys')
HEDGES, BARRIERS, TREES = [], {'wall': [], 'retaining_wall': [], 'fence': []}, []
BENCHES, LAMPS, BOLLARDS, BINS = [], [], [], []
def wall(pts, h=0.9, look=0, k='wall'): BARRIERS[k].append({'id': 'plan', 'pts': pts, 'height': h, 'look': look})
def hedge(pts, h=0.8, w=0.22): HEDGES.append({'id': 'plan', 'pts': pts, 'height': h, 'w': w})
hsh = lambda x, z: (math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1
def grove(kinds, where, step, least=1.0, seed=0):
    """Trees strewn over an outline, step apart, on what is not paved."""
    p = where if hasattr(where, 'geom_type') else Polygon(where); kinds = [kinds] if isinstance(kinds, str) else kinds; x0, z0, x1, z1 = p.bounds; n = 0
    for i in range(int(x0 / step) - 1, int(x1 / step) + 2):
        for j in range(int(z0 / step) - 1, int(z1 / step) + 2):
            x, z = (i + 0.5 * (j % 2) + 0.55 * (hsh(i + seed, j) - 0.5)) * step, (j + 0.55 * (hsh(j, i + seed) - 0.5)) * step
            if hsh(i * 3.1 + seed, j * 1.7) < least and p.contains(Point(x, z)): TREES.append((kinds[int(hsh(x, z) * len(kinds))], x, z))
def row(kind, a, b, n):
    for i in range(n): t = (i + 0.5) / n; TREES.append((kind, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
def lamps(a, b, every):
    n = max(1, round(math.dist(a, b) / every))
    for i in range(n + 1): LAMPS.append((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
def trees(): return TREES

# ---- the Mall, 14th to 3rd: eight lawns and the elm grounds beside them, and tan gravel over all the rest ----
s = lambda x: -0.0155 * (x + 10)
def panel(x0, x1, z0, z1, r=0.7): return Polygon([(x0, z0 + s(x0)), (x1, z0 + s(x1)), (x1, z1 + s(x1)), (x0, z1 + s(x0))]).buffer(-r).buffer(r, quad_segs=3)
_lawns = [panel(a, b, -39.6, -28.6) for a, b in ((-29.6, -2), (1.8, 30.4), (37.2, 68), (72, 101.8), (108.5, 132.7), (144.4, 174.3), (177.1, 211), (220.2, 250.9))]
_elms = [*[panel(a, b, -53.4, -43) for a, b in ((-30, -1.6), (1.2, 30.4), (36.8, 68.4), (71.6, 101.4), (102.8, 107.8), (109.8, 117.8), (126.2, 134), (143.8, 174), (176.4, 213.4), (218, 250.4))],
         *[panel(a, b, -26.8, -16) for a, b in ((-30, -1.6), (1.2, 30.4), (36.8, 60), (84, 99), (109.8, 134), (143.8, 174), (176.4, 213.4), (218, 250.4))]]
_mall = Polygon([(-31, -56), (252.6, -58.5), (252.6, -15), (-31, -14)])
FIRST.append(('gravel', _mall.difference(U([*_lawns, *_elms]))))
LAWN += [('lawn', p) for p in _lawns]; GREEN += _elms
for x0, x1 in ((-28, 30), (38, 100), (110, 133), (146, 210), (222, 250)):
    lamps((x0, -42.75 + s(x0)), (x1, -42.75 + s(x1)), 7); lamps((x0, -27.0 + s(x0)), (x1, -27.0 + s(x1)), 7)
    for i, x in enumerate(range(int(x0) + 3, int(x1), 9)): BINS.append((x, -42.7 + s(x))); BINS.append((x + 4, -27.05 + s(x)))
    for x in range(int(x0) + 2, int(x1), 4):
        if x > 143 or x < 0: BENCHES.append((x, -42.9 + s(x), 0)); BENCHES.append((x + 1, -26.9 + s(x), math.pi))
grove('elm', panel(109.8, 134, -26.8, -16), 3.2, 0.5, 3)   # (behind the Hirshhorn's garden)

# ---- Korea, the signers' island, Desert Storm, the rooms of Roosevelt among their evergreens and cherries ----
NO_TREES += [oval(94.2, -24.4, 4.4), oval(180.8, -96, 3), rect(111.4, -27.4, 132, -18.4), oval(-299.35, 6, 4.9), [(-314, -4), (-302, 3.6), (-302, 7.6), (-314, 7.6)], oval(-223, -69, 3.1), oval(-359, -81.4, 5.2)]
TREES += [('linden', -299.35 + 5.9 * math.cos(a * math.pi / 8), 6 + 5.9 * math.sin(a * math.pi / 8)) for a in range(-6, 8)]
TREES += [('small', -226.4, -70.6), ('small', -219.8, -70.4), ('small', -224.9, -71.6), ('small', -221.2, -71.7)]
FIRST += [('granite', ring(-299.35, 6, 3.95, 1.9)), ('granite', Polygon([(-314, -3.6), (-303, 4.1), (-302, 5.3), (-303.3, 5.0), (-314, -2.4)])), ('granite', Polygon(rect(-313.4, 6.2, -302, 6.9)))]
grove(['oak', 'linden', 'oak'], Polygon(oval(-359.6, -80.6, 8.4)).difference(Polygon(oval(-359, -81.4, 5.6))), 3.2, 0.8, 6)
_fdrN = Polygon([(-244, 87.6), (-236.6, 91.4), (-229, 96.4), (-216, 101.4), (-206.4, 109.4), (-200.6, 116.4), (-203, 118.4), (-212, 109), (-222, 104.6), (-232, 98), (-241, 91.4)])
_fdrS = Polygon([(-247, 95), (-243, 97), (-232, 109), (-222, 115), (-207, 124.6), (-203, 127), (-209, 128), (-226, 117.6), (-236, 111), (-249, 98)])
grove(['holly', 'pine', 'small', 'cherry', 'oak', 'cherry'], _fdrN, 2.0, 0.95, 11); grove(['holly', 'pine', 'oak', 'holly', 'small', 'linden'], _fdrS, 2.2, 0.95, 12)

# ---- the Hirshhorn's garden as opened again in 2026: rooms of stone about a still pool, lawn to the east ----
FIRST += [('plaza', Polygon(rect(112.1, -27, 126.2, -19.2)).difference(U([Polygon(rect(118.4, -25, 125.2, -20.8)), Polygon(rect(112.6, -26.6, 114.2, -19.6))]))), ('plaza', Polygon(rect(126.2, -20.4, 131.3, -19.2))), ('lawn', Polygon(rect(126.2, -27, 131.3, -20.4)))]
POOLS += [rect(118.4, -25, 125.2, -20.8), oval(122.35, -73, 4.25)]
TREES += [('linden', 113.4, -26), ('linden', 113.4, -23.2), ('linden', 113.4, -20.4), ('small', 130.4, -26), ('small', 127.4, -26.2)]

# ---- Lafayette Square: brick walks under old trees ----
TINT.append((rect(-139, -270, -87.5, -241.2), {'path': 'brick', 'plaza': 'brick'}))
_laf = Polygon(rect(-133.6, -265.6, -92.8, -242)); _in = U([Polygon(oval(-113.2, -254.9, 4)), Polygon(oval(-129.6, -254.7, 3.2)), Polygon(oval(-97, -254.7, 3.2)), Polygon(rect(-115.8, -266, -110.6, -242)), *[Point(x, z).buffer(2.6) for x in (-131.4, -94.8) for z in (-264.2, -244.6)]])
grove(['oak', 'oak', 'elm', 'linden', 'oak', 'holly', 'small'], _laf.difference(_in), 3.1, 0.86, 1)
NO_TREES.append(oval(-113.2, -254.9, 3.6))
FIRST.append(('brick', ring(-113.2, -254.9, 3.35, 2.45, 0.86)))
FIRST.append(('lawn', Polygon(oval(-113.2, -254.9, 2.45, 2.1))))
LAWN += [('lawn', rect(-114.9, -265, -111.6, -258)), ('lawn', rect(-114.9, -251.6, -111.6, -244.6))]
for z in (-257.4, -252.4):
    for x in (-116.6, -109.8): hedge([(x - 0.7, z), (x + 0.7, z)], 1.2, 0.8)
# ---- Pennsylvania Avenue between 15th and 17th: no cars since 1995, a promenade of red-brown setts; the streets beside the square and the house go with it ----
_ave = Polygon(rect(-160.6, -241.2, -83.8, -234.6))
FIRST.append(('setts', Polygon(rect(-139.6, -240.6, -87, -235.4))))
FIRST.append(('granite', U([Polygon(rect(-160.6, -240.2, -139.6, -235.4)), Polygon(rect(-87, -240.2, -83.8, -235.4))])))
FIRST.append(('path', U([Polygon(rect(-139.6, -235.4, -87, -234.5)), Polygon(rect(-160.6, -241.3, -83.8, -240.2)).difference(Polygon(rect(-139.6, -240.6, -87, -240.2)))])))
FIRST.append(('setts', U([Polygon(rect(-139.4, -268.4, -135.4, -241.3)), Polygon(rect(-90.6, -268.4, -87.2, -241.3))])))   # Jackson Place, Madison Place
FIRST.append(('asphalt', Polygon(rect(-139.6, -234.5, -137, -190))))                                                  # West Executive Avenue
FIRST.append(('brick', Polygon(rect(-89, -234.5, -86.4, -186))))                                                      # East Executive Park
FIRST.append(('path', U([Polygon(rect(-137, -234.5, -135.4, -189)), Polygon(rect(-91.4, -234.5, -89, -186)), Polygon(rect(-86.4, -234.5, -85, -186))])))
row('linden', (-90.2, -232), (-90.2, -190), 9); row('linden', (-85.7, -232), (-85.7, -190), 8)
for x in range(-137, -88, 1): BOLLARDS.append((x, -240.9))
for z in (-240.2, -238.8, -237.4, -236): BOLLARDS += [(-139.9, z), (-86.8, z)]
for x in range(-134, -90, 5): LAMPS.append((x, -241.1)); LAMPS.append((x + 2, -235))
# ---- the White House: its drives, the fountain rounds, the Rose Garden's paving, the kitchen garden ----
_n = LineString([(-134.8, -233.6), (-131.6, -231.6), (-129.4, -227.6), (-125.6, -222.8), (-121, -220.2), (-113.6, -219.4), (-106.2, -220.2), (-101.6, -222.8), (-97.8, -227.6), (-95.6, -231.6), (-92.4, -233.6)]).simplify(0.1)
def smooth(l, k=3):
    for _ in range(k): c = list(l.coords); l = LineString([c[0], *[q for a, b in zip(c, c[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))], c[-1]])
    return l
FIRST.append(('asphalt', smooth(_n).buffer(0.62)))
_s = LineString([(-91.6, -186.4), (-97, -187.4), (-101, -190.6), (-100.4, -197), (-102.6, -203.4), (-107.6, -207.4), (-113.6, -208.6), (-119.6, -207.4), (-124.6, -203.4), (-126.6, -197), (-126.2, -190.6), (-130, -187.4), (-135.4, -186.4)])
_loop = LineString([(-126.2, -190.6), (-124.6, -187.4), (-119, -185.4), (-113.4, -185), (-107.6, -185.4), (-102.4, -187.4), (-101, -190.6)])
FIRST.append(('asphalt', U([smooth(_s).buffer(0.62), smooth(_loop).buffer(0.55)])))
FIRST.append(('plaza', Polygon(rect(-126.4, -211.4, -120.8, -207.8))))
hedge([(-126.6, -211.6), (-120.6, -211.6)], 0.9); hedge([(-126.6, -207.6), (-120.6, -207.6)], 0.9)
FIRST.append(('bed', Polygon(rect(-125.4, -174.8, -120.4, -171.8)))); FIRST.append(('court', Polygon(rect(-126.6, -182.4, -123.2, -177.6))))
FIRST += [('path', ring(-113.6, -228.2, 2.0, 1.35)), ('path', ring(-113.6, -179.3, 3.4, 2.45)), ('bed', ring(-113.6, -179.3, 4.1, 3.4)), ('bed', ring(-113.6, -228.2, 2.6, 2.0))]
POOLS += [oval(-113.6, -228.2, 1.35), oval(-113.6, -179.3, 2.45)]
def picket(pts): wall(pts, 4.0, 2, 'fence')
picket([(-132.9, -234.3), (-94.3, -234.3)]); picket([(-134.9, -233.9), (-135, -190)]); picket([(-91.6, -233.9), (-91.6, -190)])
picket([(-134.8, -184.6), (-133.6, -178), (-130.4, -172.6), (-125.6, -169), (-119, -167.4), (-113.4, -167.1), (-107.8, -167.4), (-101.2, -169), (-96.4, -172.6), (-93.2, -178), (-92, -184.6)])
GREEN.append(rect(-137, -234.4, -91.4, -168)); NO_TREES += [oval(-113.6, -196, 11, 10.5), rect(-117.5, -227, -109.5, -170), rect(-119, -234, -108, -221)]

# ---- the Capitol: the east plaza in granite where cars stood, and its two lawns ----
_east = Polygon(rect(372.2, -68.6, 402, -11.8))
TINT.append((rect(372.4, -68.6, 400.6, -11.8), {'asphalt': 'granite', 'path': 'granite', 'plaza': 'granite'}))
FIRST.append(('granite', Polygon(rect(376.6, -67, 398, -14)).difference(U([Polygon(oval(395.6, -58.6, 13.6, 10.4)), Polygon(oval(395.6, -21.4, 13.6, 10.4))]))))
FIRST.append(('setts', Polygon(rect(398, -41.8, 415.4, -37.6)))); FIRST.append(('path', U([Polygon(rect(398, -45.4, 415.4, -43.6)), Polygon(rect(398, -35.8, 415.4, -34))])))
row('linden', (398.6, -42.7), (414.6, -42.7), 6); row('linden', (398.6, -36.7), (414.6, -36.7), 6); row('linden', (398.6, -46.4), (414.6, -46.4), 6); row('linden', (398.6, -33.1), (414.6, -33.1), 6)
for z in range(-66, -13, 1): BOLLARDS.append((400.9, z)) if not -48 < z < -32 else None
TINT.append((rect(305, -58, 340, -22), {'asphalt': 'setts'}))
grove(['oak', 'linden', 'oak', 'elm', 'small'], U([Polygon(oval(395.6, -58.6, 12, 9)), Polygon(oval(395.6, -21.4, 12, 9))]), 4.4, 0.7, 5)
grove(['oak', 'oak', 'linden', 'elm', 'small', 'holly', 'pine'], U([Polygon([(312, -72), (330, -83), (352, -87), (370, -84), (369, -70), (350, -69), (349, -52), (341, -52), (333, -62), (318, -62)]), Polygon([(312, -8), (330, 3), (352, 7), (370, 4), (369, -11), (350, -12), (349, -28), (341, -28), (333, -18), (318, -18)])]), 3.6, 0.72, 2)
# ---- Union Station Plaza: Columbus Circle in brick ----
TINT.append((rect(384, -201, 428, -176), {'path': 'brick', 'plaza': 'brick', 'asphalt': 'brick'}))
# ---- the Judiciary Square memorial: an oval among trees ----
FIRST.append(('granite', Polygon(oval(215.9, -192.8, 3.7)))); FIRST.append(('granite', U([ring(215.9, -194.2, 7.3, 6.2, 1.24).difference(U([Polygon(rect(208, -194.9, 224, -193.5))])), Polygon(rect(214.0, -203.6, 217.8, -196)), Polygon(rect(214.2, -189.6, 217.6, -185))])))
POOLS.append(rect(214.8, -189.3, 217.0, -185.6))  # (the like of it to the north is the Metro's way down)
FIRST.append(('path', U([Polygon(rect(206.6, -193.9, 212.4, -192.9)), Polygon(rect(219.4, -193.9, 225, -192.9)), Polygon(rect(206.6, -204, 207.4, -185)), Polygon(rect(224.2, -204, 225, -185))])))
FIRST.append(('lawn', Polygon(rect(207.4, -204, 224.2, -185))))
for i in range(22):
    a = i / 22 * 2 * math.pi
    if abs(math.cos(a)) > 0.3: TREES.append(('linden', 215.9 + 8.4 * math.cos(a) * 0.98, -194.2 + 9.4 * math.sin(a)))
    if abs(math.cos(a)) > 0.45: TREES.append(('linden', 215.9 + 5.2 * math.cos(a), -194.2 + 7 * math.sin(a)))
TINT.append((rect(194, -178, 238, -153), {'path': 'brick'}))
grove(['oak', 'elm', 'linden', 'small'], U([Polygon(rect(195, -168, 207, -155)), Polygon(rect(225, -168, 236, -155))]), 3.4, 0.7, 9)
# ---- the gardens behind the Castle, Constitution Avenue's garden, Freedom Plaza ----
TINT.append((rect(54, -17, 86, 5), {'path': 'brick', 'plaza': 'brick'})); TINT.append((rect(105, -13, 113, 5), {'path': 'brick'}))
TINT.append((rect(106, -87, 137, -58), {'path': 'plaza'})); TINT.append((rect(-31, -179, 4, -170), {'path': 'plaza', 'plaza': 'plaza'}))
FIRST.append(('plaza', Polygon(rect(-25.4, -177.6, -0.4, -172.2))))
for x in range(66, 74, 7): pass
for z in (-12, -9.6, -7.2, -4.8, -2.4, 0): TREES += [('small', 65.9, z), ('small', 73.7, z)]
# ---- the Navy Memorial: all paved ----
REST.append(('plaza', Polygon([(105, -137.4), (117.4, -148), (124.6, -148), (128.8, -141), (138, -137), (129, -127.6), (113, -133)])))
FIRST.append(('granite', Polygon(oval(122.2, -136.2, 3.4)))); NO_TREES.append(oval(122.2, -136.2, 6.4))

# ---- East Potomac: the golf course's greens, bunkers and its range ----
GOLF = [(12, 232), (28, 252), (-4, 262), (44, 268), (-30, 262), (6, 246), (58, 274), (-8, 238), (22, 268)]
FIRST += [('sand', Polygon(oval(x + a, z + b, 0.8, 0.5, 14))) for x, z in GOLF for a, b in ((2.4, 0.5), (-1.7, 1.7))]
FIRST += [('green', Polygon(oval(x, z, 1.7, 1.25, 20))) for x, z in GOLF]
LAWN += [('fairway', LineString([(x + 1, z + 1), (x + 9, z + 8), (x + 17, z + 13)]).buffer(1.7)) for x, z in GOLF]

# ---- the National World War II Memorial (its own stone is in dcHonor.js): pale granite with panels of green slate about the pool, lawns on the steps from 17th Street ----
_n2, _s2 = (-182.37, -35.25), (-182.23, -26.85)
_w2 = U([Polygon(oval(*_n2, 7.4)), Polygon(oval(*_s2, 7.4)), Polygon(rect(-189.7, -35.3, -174.9, -26.8))])
_lawns2 = [Polygon([(x + 0.72 * (1 - ((z + 31.2) / 3.4) ** 2), z) for z in (-34.6, -33.4, -32.2, -31.2, -30.2, -29, -27.8)] + [(x + 1.5 + 0.72 * (1 - ((z + 31.2) / 3.4) ** 2), z) for z in (-27.8, -29, -30.2, -31.2, -32.2, -33.4, -34.6)]) for x in (-174.2, -171.8)]
_slate = [*[rect(x, z, x + 0.36, z + 0.36) for x, n, z0 in ((-189.0, 4, -33.6), (-177.5, 3, -34.5)) for x in [x + i * 0.52 for i in range(n)] for z in [z0 + j * 0.52 for j in range(10 if n == 4 else 13)]],
          *[[(c[0] + math.cos(t + a) * q, c[1] + g * math.sin(t + a) * q) for q, a in ((r, -0.19 / r), (r + 0.36, -0.19 / r), (r + 0.36, 0.19 / r), (r, 0.19 / r))] for c, g in ((_n2, -1), (_s2, 1)) for r in (4.0, 4.52, 5.04) for t in [0.32 + k * (math.pi - 0.64) / 18 for k in range(19)]]]
FIRST.append(('slate', U([Polygon(q) for q in _slate])))
FIRST.append(('plaza', U([_w2, Polygon(rect(-175, -36.1, -165.6, -26.3)), Polygon(rect(-169.8, -39.4, -165.8, -36)), Polygon(rect(-169.6, -26.4, -165.8, -23.6))]).difference(U([*_lawns2, Polygon(rect(-191.9, -35.5, -189.3, -26.4))]))))
LAWN += [('lawn', p) for p in _lawns2]
NO_TREES += [_w2.buffer(1.1), rect(-176, -40, -165, -23)]
# ---- the wall of names: a walk of granite along its foot, open lawn before it; Dr King's plaza; the Jefferson's front, open to the basin ----
FIRST.append(('granite', LineString([(-318.4, -61.6), (-306.55, -72.1), (-291, -69.45)]).buffer(0.55, cap_style=2, join_style=2)))
NO_TREES += [rect(293, -49, 299.4, -29.6), [(-321, -62), (-317.6, -66), (-307, -76.4), (-289, -73.6), (-289.4, -64), (-306, -58.6)], rect(-251.6, 33.4, -243.6, 41.6), [(-254.6, 28.4), (-248, 35.6), (-251, 38), (-257.4, 32.4)], rect(-125.4, 127, -102.4, 140)]
FIRST.append(('plaza', Polygon([(-255.6, 31.2), (-253.9, 30.8), (-249.6, 35.2), (-243.8, 37.6), (-242.9, 40.6), (-245.4, 43), (-248.4, 41.8), (-251.6, 38), (-255.6, 34.4)])))
FIRST += [('bed', Polygon(oval(296.1, -47.4, 1.4))), ('bed', Polygon(oval(296.1, -31, 1.4))), ('granite', Polygon(rect(293.2, -49, 299, -29.6)))]
# ---- the Virginia shore: Lyndon Johnson's grove of white pines, the woods along the parkway and the channel ----
_v = lambda *p: Polygon([(-460 + x / 9, 120 + y / 9) for x, y in p])
grove(['pine', 'pine', 'pine', 'oak'], _v((330, 310), (520, 390), (660, 500), (800, 640), (880, 740), (980, 820), (950, 930), (820, 860), (700, 730), (600, 620), (480, 520), (370, 420)).difference(Polygon(oval(-369, 207.6, 3))), 2.3, 0.9, 21)
grove(['oak', 'linden', 'oak', 'pine', 'small'], _v((600, 700), (720, 760), (900, 960), (1010, 1180), (1000, 1290), (880, 1080), (760, 930), (650, 790)), 2.6, 0.8, 22)
grove(['oak', 'linden', 'oak', 'small', 'linden'], _v((880, 1000), (990, 990), (1060, 1130), (1180, 1150), (1290, 1290), (1370, 1380), (1100, 1400), (1000, 1280)), 3.0, 0.62, 24)
grove(['oak', 'linden', 'oak', 'pine'], _v((0, 20), (130, 60), (330, 190), (330, 260), (180, 280), (0, 330)), 3.0, 0.72, 23)
for _k, _p in enumerate((((240, 20), (330, 110), (450, 250), (560, 330)), ((620, 380), (720, 470), (800, 520)), ((960, 700), (1050, 780), (1130, 880), (1250, 1010), (1350, 1080), (1430, 1160)), ((10, 455), (170, 490), (300, 610), (440, 760), (560, 890), (650, 1040), (730, 1180), (760, 1390)))):
    grove(['oak', 'pine', 'oak', 'small', 'linden'], LineString([(-460 + x / 9, 120 + y / 9) for x, y in _p]).buffer(1.7), 2.5, 0.8, 30 + _k)

# ---- the Haupt garden's parterre as the air shows it: three diamonds of low flowers, four quatrefoils, urns at the corners, saucer magnolias down both sides ----
_hp = lambda x, y: (52 + x / 40, -18 + y / 40)
_dia = [[_hp(704, 405), _hp(645, 457), _hp(704, 507), _hp(645, 557), _hp(704, 608), _hp(645, 660), _hp(704, 712)], [_hp(704, 405), _hp(763, 457), _hp(704, 507), _hp(763, 557), _hp(704, 608), _hp(763, 660), _hp(704, 712)]]
_quat = [U([Point(x + dx, z + dz).buffer(0.2) for dx, dz in ((0.2, 0), (-0.2, 0), (0, 0.2), (0, -0.2))]) for x, z in (_hp(651, 507), _hp(757, 507), _hp(651, 610), _hp(757, 610))]
for _l in _dia: hedge(_l, 0.45, 0.13)
FIRST += [('bed', U([*[LineString(l).buffer(0.2, cap_style=2, join_style=2) for l in _dia], *_quat])), ('lawn', Polygon([_hp(626, 386), _hp(783, 386), _hp(783, 733), _hp(626, 733)]))]
OURS.append([_hp(450, 330), _hp(960, 330), _hp(960, 740), _hp(450, 740)]); NO_TREES.append([_hp(620, 380), _hp(790, 380), _hp(790, 740), _hp(620, 740)])
TREES += [('cherry', *_hp(x, y)) for x, y in ((575, 365), (572, 440), (572, 520), (580, 590), (568, 660), (500, 520), (500, 590), (840, 360), (842, 440), (850, 515), (915, 525), (836, 600), (840, 680), (908, 595))]
TREES += [('holly', *_hp(x, y)) for x, y in ((510, 440), (480, 360), (900, 380), (955, 350), (930, 470))]
# ---- yards: behind the houses of Capitol Hill and among the modern blocks of the Southwest the ground is garden and lawn, not paving ----
YARDS += [rect(414, -196, 476, 126), rect(312, 58, 476, 138), rect(110, 130, 312, 276), rect(312, 150, 476, 276)]

# ---- Lady Bird Johnson's daffodils on the Virginia shore: drifts in the open grass [x, z, half length, half width, turn] ----
DRIFTS = [(-382.7, 200.8, 2.3, 0.7, -30), (-362.5, 206.1, 1.4, 0.6, -30), (-386, 189.7, 2.7, 1, -40), (-384, 185.5, 2.1, 0.8, -30), (-356.8, 221.2, 2.2, 1.1, -50), (-350.8, 225.6, 1.9, 0.9, 20), (-345.3, 239.2, 2.1, 1, -50), (-397.5, 180.9, 2.4, 1.1, -30), (-370.9, 203.6, 3, 1.1, -50),
          (-366.8, 217.4, 1.7, 0.6, 20), (-362.3, 222.4, 2, 0.7, -50), (-342.3, 229.7, 3, 1.2, -50), (-368.8, 199, 1.7, 0.7, 20), (-361.5, 211.6, 2.1, 0.8, -40), (-355.8, 213.2, 1.4, 0.5, -30), (-353.2, 230.8, 2.4, 0.9, -50), (-380.1, 194.2, 2.4, 0.9, -40), (-376.8, 207.4, 2.5, 1.2, -50),
          (-357.1, 227.4, 1.9, 0.9, -50), (-388.3, 183, 2.2, 0.9, -30), (-338.7, 235.1, 3.1, 1.1, 20), (-351.5, 236.9, 2.1, 0.8, -40), (-401.5, 172.7, 1.6, 0.8, -40), (-367.7, 223.8, 1.4, 0.7, -40), (-374.2, 211.8, 3.2, 1, 20), (-356.6, 234.3, 2.8, 1.3, -30), (-385.4, 194.7, 2.2, 0.7, -40), (-395.6, 176.2, 2.7, 1.2, -30),
          (-346.1, 232.8, 2.9, 1.2, 20), (-368.8, 211.9, 2.3, 0.8, -40), (-372.5, 194.9, 1.9, 0.6, -40), (-393, 181.8, 3, 0.9, -40), (-344.8, 223.9, 1.7, 0.8, 20), (-350.8, 216.3, 1.5, 0.7, 20), (-374.5, 199, 2.5, 0.8, 20), (-403.8, 168.1, 3.1, 1.5, -30), (-322.7, 256.8, 1.8, 0.8, 20), (-332.5, 263, 2.8, 0.9, -30)]

# ---- Garfield Park: the two playgrounds, bocce, the volleyball sand; the old trees keep off them ----
_gp = lambda *l: [(412 + x / 22, 126 + y / 22) for x, y in l]
_rub = Polygon([(456.3, 137.86), (456.53, 137.87), (456.78, 138.05), (456.82, 142.68), (456.23, 142.61), (455.6, 142.45), (454.58, 142.04), (453.85, 141.58), (453.27, 141.12), (452.73, 140.68), (452.72, 140.4)])
_chip = Polygon([(452.14, 140.92), (453.26, 142.0), (454.09, 142.46), (455.9, 143.16), (457.52, 143.51), (457.64, 147.02), (453.96, 147.58), (453.93, 148.89), (451.04, 148.96), (450.2, 149.16), (449.23, 148.38), (449.76, 147.09), (450.88, 143.84)])
FIRST += [('rubber', _rub), ('sand', _chip), ('sand', Polygon(_gp((1206, 482), (1262, 482), (1258, 578), (1204, 576)))), ('gravel', Polygon(_gp((1029, 411), (1043, 411), (1042, 490), (1028, 490)))), ('gravel', Polygon(_gp((1053, 411), (1067, 411), (1068, 490), (1055, 490))))]
NO_TREES += [_rub.buffer(0.9), Polygon(_gp((900, 340), (1005, 370), (1005, 470), (870, 470), (850, 440))).buffer(0.4), rect(466.6, 147.4, 477, 153.4)]

# ---- the Monument's plaza, paved to its foot: pale granite, two darker rings in it and a dark edge (the marble seats on it are dc.js's) ----
NO_BENCH = [oval(-90.9, -32.65, 8)]
FIRST += [('slate', U([ring(-90.9, -32.65, 3.08, 2.86), ring(-90.9, -32.65, 4.6, 4.36), ring(-90.9, -32.65, 7.55, 7.28)])), ('plaza', Polygon(oval(-90.9, -32.65, 7.28, n=64)))]

# ---- Folger Park and Providence Park: what of them lies on the map, off the air's picture (px: 44 a unit) ----
_fp = lambda *l: [(451.8 + x / 44, 63.1 + y / 44) for x, y in l]
_walk = lambda w, *l: LineString(_fp(*l)).buffer(w / 2, cap_style=2, join_style=1, quad_segs=3)
FIRST += [('path', U([_walk(0.55, (800, 120), (800, 800)), _walk(0.55, (905, 120), (905, 800)), _walk(0.5, (470, 400), (1130, 400)), _walk(0.5, (470, 520), (1130, 520)), Polygon(_fp((750, 365), (945, 365), (945, 560), (750, 560))),
                      smooth(LineString(_fp((800, 200), (640, 232), (540, 245), (482, 300), (465, 400), (465, 480), (490, 570), (560, 630), (700, 685), (850, 710), (1000, 690), (1130, 648)))).buffer(0.28), smooth(LineString(_fp((900, 190), (1000, 205), (1130, 250)))).buffer(0.26),
                      _walk(0.7, (370, 150), (500, 262)), _walk(0.7, (390, 760), (520, 605))])),
          ('path', U([_walk(0.62, (330, 900), (1130, 1580)), _walk(0.62, (340, 1790), (1130, 1093)), Polygon(_fp((818, 1308), (882, 1308), (882, 1372), (818, 1372))), _walk(0.6, (360, 880), (360, 1800)), _walk(0.6, (330, 906), (1130, 906)), _walk(0.6, (330, 1772), (1130, 1772))])),
          ('bed', U([Polygon(_fp(*q)) for q in (((820, 220), (890, 220), (890, 360), (820, 360)), ((820, 568), (890, 568), (890, 690), (820, 690)), ((500, 420), (745, 420), (745, 500), (500, 500)), ((950, 420), (1108, 420), (1108, 500), (950, 500)))])),
          ('lawn', Polygon(rect(460.4, 66.4, 477, 80.8))), ('lawn', Polygon(rect(460.4, 83.6, 477, 103.6)))]
_fo, _pr = Polygon(rect(460.9, 67.2, 476.6, 80.2)), Polygon(rect(460.9, 84.6, 476.6, 102.8))
NO_TREES.append(_fp((760, 375), (1110, 375), (1110, 545), (760, 545)))
grove(['oak', 'holly', 'oak', 'pine', 'linden', 'small'], _fo, 2.7, 0.85, 41)
grove(['oak', 'oak', 'linden'], U([Polygon(_fp((372, 985), (640, 1160), (560, 1450), (380, 1600))), Polygon(_fp((1000, 940), (1110, 940), (1110, 1300), (1010, 1300))), Polygon(_fp((880, 1500), (1010, 1500), (1010, 1650), (880, 1650)))]), 2.9, 0.95, 42)
grove(['pine', 'oak', 'holly', 'small'], U([Polygon(_fp((520, 920), (890, 920), (870, 1060), (560, 1060))), Polygon(_fp((400, 1690), (1110, 1650), (1110, 1750), (420, 1750)))]), 2.6, 0.85, 43)
for x, z, r in ((469.4, 72.4, math.pi / 2), (469.4, 74.8, math.pi / 2), (472.9, 72.4, -math.pi / 2), (472.9, 74.8, -math.pi / 2), (470.3, 93, 0.7), (471.9, 93, -0.7), (465, 89.4, 2.6), (466, 98.6, 0.6)): BENCHES.append((x, z, r))
LAMPS += [(468.5, 71.2), (473.6, 71.2), (468.5, 76.2), (473.6, 76.2), (470.2, 94.8), (464.4, 87), (464.4, 100.6)]

# ---- Ash Woods about the District's memorial; the Senate's park between Louisiana Avenue and Delaware; round the stables ----
NO_TREES += [oval(-233.9, 8.9, 3.6), rect(-236.9, -8, -230.9, 20), rect(-270.6, -2.2, -254.4, 16), rect(-279.8, 5.6, -271, 14.8), rect(420.8, -66.8, 429.6, -49.2), rect(-309.4, -106, -305.7, -93.4)]
grove(['oak', 'oak', 'elm', 'linden', 'oak', 'small'], U([Polygon([(-254, -4.6), (-237.6, -4.8), (-237.6, 17), (-254, 16.8)]), Polygon([(-230.4, -4.8), (-207, -5), (-203.6, 0), (-208, 6.6), (-218, 14), (-230.4, 16.6)])]), 3.3, 0.85, 44)
grove(['oak', 'oak', 'linden', 'elm', 'small', 'oak', 'holly'], Polygon([(369.6, -156), (388.9, -174.4), (396.8, -171.6), (392, -154.6), (370, -154.6)]), 3.3, 0.85, 45)
grove(['cherry', 'small', 'oak'], rect(-290, -1, -281, 15), 3.0, 0.85, 46)
FIRST += [('sand', soft(-268, 0.5, -263.2, 3.6)), ('sand', soft(-259.8, 0.7, -255.6, 3.6)), ('sand', soft(-279.3, 6.4, -274.2, 14.2, 1.6)), ('path', Polygon(rect(-262.6, -4, -260.4, -1.7))), ('asphalt', Polygon([(-270.3, 9.2), (-256.6, 9.2), (-256.4, 11), (-259.4, 16.2), (-270.3, 15.6)]))]

# ---- what the surveys leave out and the air's picture of 2025 shows: a list for trees that stand in beds, and bands along the water [kinds, where, how deep, step, share, seed] ----
BEDTREES = []
def planted(*a, **o):
    n = len(TREES); grove(*a, **o); BEDTREES.extend(TREES[n:]); del TREES[n:]
SHORES = [
    ('cherry', [(-262, 40), (-240, 24), (-190, 24), (-190, 38), (-236, 40), (-250, 58), (-246, 76), (-232, 90), (-196, 112), (-184, 134), (-200, 134), (-214, 112), (-244, 98), (-262, 74)], 5.6, 1.9, 0.92, 51),   # (the ring of cherries round the Tidal Basin, where nobody has counted them)
    ('cherry', rect(-82, 84, -56, 126), 5, 1.9, 0.9, 52), ('cherry', rect(-198, -8, -124, 24), 3, 2.0, 0.9, 53),
    (['cherry', 'oak', 'linden', 'cherry', 'oak'], [(-160, 176), (-60, 276), (-90, 276), (-160, 206)], 4, 3.0, 0.9, 54), (['oak', 'cherry', 'linden', 'cherry'], rect(-20, 176, 90, 276), 3.6, 2.8, 0.9, 55)]
# Constitution Gardens' trees along the avenue, the yews and hollies about Lincoln's hill, the pines and oaks west of Roosevelt's rooms, Grant's own, the Ellipse's corners
grove(['oak', 'elm', 'linden', 'oak', 'small', 'oak'], Polygon([(-308, -85.4), (-292, -85.4), (-262, -84.8), (-262, -80.4), (-272, -82), (-284, -82), (-296, -78.4), (-310, -78.6)]), 3.2, 0.85, 61)
grove(['oak', 'linden', 'oak', 'small', 'elm'], Polygon([(-258, -84.9), (-201, -84.8), (-201, -79.6), (-214, -80.4), (-226, -76.6), (-238, -77.6), (-250, -76), (-259, -79)]), 3.2, 0.9, 62)
grove(['holly', 'holly', 'pine', 'oak', 'holly'], U([Polygon(oval(-350, -28.2, 14.6)).difference(U([Polygon(rect(-358.6, -39.4, -330, -17.2)), Polygon(rect(-352, -30.8, -330, -25.6))]))]), 2.7, 0.92, 63)
grove(['oak', 'pine', 'oak', 'linden'], U([Polygon([(-284, 76.4), (-270, 63), (-264.6, 65), (-267, 73), (-278, 81)]), Polygon([(-271, 88), (-259, 87), (-249, 96), (-255, 104.4), (-265, 101)])]), 2.9, 0.9, 64)
grove(['oak', 'linden', 'oak'], U([Polygon(rect(295.6, -57, 301.4, -48.2)), Polygon(rect(296, -32.6, 301.6, -26.4))]), 2.5, 0.9, 65)
grove(['oak', 'elm', 'linden', 'oak', 'small', 'holly'], Polygon(rect(-160, -160.6, -68, -95.6)).difference(Polygon(oval(-112.2, -132, 38.4, 29.4))), 3.9, 0.6, 66)
grove(['small', 'oak', 'holly', 'cherry'], Polygon([(-444, -248), (-436, -250), (-431.6, -244), (-433, -235), (-438, -235), (-444, -243)]), 2.8, 0.8, 67)
# the Monument's cherries
grove(['cherry'], Polygon(oval(-133.8, -74.6, 6.2, 4.6)), 2.0, 0.95, 68); grove(['cherry'], U([Polygon(oval(-138.9, -63, 2.4, 2)), Polygon(oval(-137.4, -14.6, 3.2, 2)), Polygon(oval(-90.6, -5.2, 5.4, 3.4)), Polygon([(-95, 1), (-83, -1), (-70, -11), (-67, -3), (-74, 3.4), (-92, 5.4)])]), 2.1, 0.9, 69)

# ---- the National Garden beside the Conservatory: a winding walk among trees and shrubs, the patterned court; trees in the beds there, before the glass house and round Bartholdi's fountain (px: 15.38 a unit) ----
_ng = lambda *l: [(255 + x / 15.38, -75 + y / 15.38) for x, y in l]
_ngw = U([smooth(LineString(_ng((108, 1132), (190, 1112), (222, 1160), (290, 1192), (330, 1150), (392, 1172)))).buffer(0.36), smooth(LineString(_ng((222, 1160), (214, 1240)))).buffer(0.3), smooth(LineString(_ng((290, 1192), (300, 1246)))).buffer(0.3)])
FIRST += [('bed', U([Polygon(oval(*_ng((x, y))[0], 0.95, 0.62, 12)) for x in (408, 454) for y in (1134, 1162, 1192, 1220)])), ('setts', ring(*_ng((431, 1177))[0], 0.8, 0.5)), ('path', _ngw), ('bed', Polygon(_ng((178, 1096), (300, 1062), (312, 1112), (384, 1122), (384, 1240), (190, 1240), (206, 1180))).difference(_ngw)), ('plaza', Polygon(_ng((386, 1116), (476, 1116), (476, 1238), (386, 1238))))]
planted(['small', 'oak', 'holly', 'small', 'linden', 'pine'], Polygon(_ng((78, 1112), (300, 1052), (384, 1122), (384, 1240), (78, 1240))).difference(Polygon(oval(265.1, 1.1, 2.6))), 2.2, 0.75, 71)
planted(['small', 'holly', 'oak', 'small'], U([Polygon(_ng((500, 960), (620, 900), (780, 890), (790, 1010), (720, 960), (560, 990)))]), 2.4, 0.7, 72)
planted(['small', 'holly', 'small', 'linden'], Polygon(_ng((500, 1340), (806, 1340), (806, 1720))).difference(Polygon(oval(300.3, 18.8, 5.6))), 2.3, 0.6, 73)
planted(['small', 'holly', 'cherry', 'small'], Polygon(_ng((178, 1096), (300, 1062), (384, 1122), (384, 1240), (190, 1240))), 1.9, 0.6, 74)
grove(['oak', 'linden', 'oak', 'elm', 'small'], U([Polygon([(-344.6, -4.6), (-338, -6.4), (-324, 11.4), (-344.6, 11.4)]).difference(Polygon(rect(-339, -1, -331, 8)))]), 3.0, 0.8, 75)   # (between Lincoln's circle and French Drive, about the refreshment stand's lawn)
