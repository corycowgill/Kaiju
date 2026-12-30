"""What Seattle's parks, squares and shores are made of (build_seattle_parks.py): each zone's outline, then its coats in the order they are laid."""
import math
import zlib
from shapely.geometry import Polygon, LineString, Point, box
from shapely.affinity import rotate
from seattle_parks_squares import squares

P = lambda *q: Polygon([(q[i], q[i + 1]) for i in range(0, len(q), 2)])
C = lambda x, z, r, n=12: Point(x, z).buffer(r, quad_segs=n)
def strip(w, *q): return LineString([(q[i], q[i + 1]) for i in range(0, len(q), 2)]).buffer(w / 2, cap_style=2, join_style=2)
def park(B, i): return B.clean(Polygon(next(p for p in B.L['parks'] if p['id'] == i)['polygon']))

def center(B):
    A = B.area
    z = B.Zone('center', lots=('b1446', 'b1933', 'b2092', 'b660'), poly=B.U(A('w4755066').intersection(box(-196, -357, -70, -200)), box(-157.4, -358, -80, -300)), base='conc')
    # the walks laid in asphalt between the houses, from one end of the grounds to the other
    z.paint('asph', B.U(box(-156, -305.5, -79, -302), box(-156, -279.8, -79, -274.8), box(-157, -335, -132, -328.4), box(-156.9, -330, -154.4, -276), box(-136.6, -330, -133.6, -275)))
    z.ids('lawn', 'w394955954', 'w394955859', 'w394955873', 'w161587746', 'w394283529', 'w915288990')
    z.paint('conc', C(-143.2, -311.4, 9.2))
    z.paint('conc', C(-145.0, -293.4, 7.7)); z.paint('lawn', C(-145.0, -293.4, 6.7, 16))
    z.paint('lawn', park(B, 'park_13')); z.paint('lawn', park(B, 'park_17'))
    # planted ground: the woods and beds of the map
    z.ids('wood', 'w394259969', 'w394259997', 'w394260001', 'w394282408', 'w394282414', 'w394282415', 'w394283515', 'w394283518', 'w394283520', 'w394283521', 'w394283523', 'w394955856', 'w394955857', 'w394955858', 'w394955869', 'w394955870', 'w394955871', 'w394955872', 'w394955880', 'w394955884' if 'w394955884' in B.E and B.area('w394955884') else 'w394955885', 'w394955885', 'w394955886', 'w394955893', 'w394955896', 'w1082558041', 'w1220369219', 'w1220369220', 'w1220369225', 'w1220369226', 'w1220369227')
    z.ids('bed', 'w329416202', 'w374471012', 'w394259984', 'w394260003', 'w394282417', 'w394955904')
    # planted, and not on the map: beds round the houses by Mercer Street and along the walks
    for q in (P(-156.6, -347.5, -155.2, -347.5, -155.2, -336.5, -156.6, -336.5), P(-161.0, -347.4, -157.2, -347.4, -157.2, -336.6, -161.0, -336.6), P(-146.4, -350, -145.2, -350, -145.0, -346, -146.4, -345), P(-146.4, -343.5, -145.0, -342.5, -145.2, -337.6, -146.4, -337.6), P(-143.0, -345.5, -141.0, -345.8, -141.0, -341.2, -142.6, -342.2),
              P(-154.0, -335.6, -147.8, -335.6, -147.8, -330.2, -154.0, -330.2), P(-145.4, -335.8, -140.4, -335.8, -140.4, -330.4, -145.4, -330.4), P(-138.6, -336.2, -131.4, -336.2, -131.4, -331, -138.6, -331)): z.paint('wood', q)
    z.paint('lawn', P(-99.0, -353.4, -84.6, -352.4, -84.6, -331.0, -80.6, -331.0, -80.6, -352.0, -99, -354.6)); z.paint('lawn', P(-84.4, -352, -80.4, -351.4, -80.4, -330.6, -84.4, -330.6)); z.paint('wood', P(-98.8, -352.4, -95, -352.4, -95, -331.6, -98.8, -331.6))
    z.paint('lawn', P(-133.0, -273.6, -128.0, -273.6, -126.6, -271, -126.8, -259.2, -131.5, -258.4, -134.6, -263, -134.5, -271.5))
    # the stadium's site: down to the earth, but for the wall on its east side
    z.paint('dirt', P(-129.6, -328.6, -96.4, -326.4, -90.6, -327.0, -90.8, -305.6, -121.6, -305.6, -129.6, -310.5))
    z.paint('gravel', strip(1.6, -92, -311.0, -104, -311.0, -114.5, -311.8, -116, -319.6, -104, -319.0, -97, -317.6)); z.line('fence', -129.2, -327.9, -96.4, -326.0, -91.0, -326.6); z.line('fence', -91.2, -310.2, -91.2, -306.0, -121.4, -306.0, -129.2, -310.8, -129.2, -327.9)
    for i, q in enumerate(((-119.4, -321.2, 0.2), (-117.4, -321.0, 0.1), (-105.6, -317.4, 1.4), (-120.6, -313.0, 1.5), (-94.6, -322.4, 0.4), (-95.0, -320.6, 0.2), (-101.4, -308.4, 0), (-113.0, -311.0, 0.5))): z.put('stack', *q, i)
    z.put('skip', -99.6, -309.4, 0.2); z.put('skip', -97.6, -323.8, 1.2, 0xc8702a)
    z.walks(wide=0.5, skip=('w394955913',), within=B.U(A('w394955954'), A('w161587746'), park(B, 'park_13'), park(B, 'park_17'), A('w374471012'), A('w394955904'), A('w394282417'), A('w329416202')))
    # the playground by the museum: asphalt with rings of concrete and islands of green
    play = P(-114.8, -301.6, -95.6, -301.6, -94.6, -296, -96.6, -290.4, -114.8, -290.4); z.paint('asph', play)
    for x, y, r in ((-113.3, -294.8, 1.6), (-105.6, -295.2, 1.7), (-108.6, -298.2, 1.0), (-110.2, -299.9, .8), (-101.2, -299.3, 2.4), (-104.2, -299.9, 1.1)): z.paint('conc', C(x, y, r + .28)); z.paint('lawn' if r > 1.5 else 'bed', C(x, y, r))
    z.paint('c:e08a4a', C(-97.5, -295.4, 2.2, 16))
    z.paint('pool', A('w374478190')); z.paint('pool', A('w492644114'))
    z.paint('bed', P(-186.8, -320.9, -174, -320.9, -174, -318.6, -183.5, -317.2, -186.8, -317.2)); z.paint('bed', P(-166.4, -321.4, -159.4, -321.4, -159.4, -318.4, -166.4, -318.4))
    # the arena's south terrace, planted in wedges
    for q in (P(-186.6, -284.4, -178.4, -284.4, -181.6, -280.0, -188.0, -280.0), P(-176.4, -283.6, -170.6, -283.6, -172.4, -280.0, -177.4, -280.0), P(-169.4, -283.6, -162.8, -283.6, -164.6, -280.0, -170.8, -280.0)): z.paint('bed', q)
    z.add_trees('elm', pick=lambda e: None)
    z.grove(B.U(*[A(i) for i in ('w394282408', 'w394282414', 'w394259997', 'w1220369226', 'w1220369227', 'w394955872', 'w394955870')]), ['maple', 'fir', 'cedar', 'redmaple', 'maple'], 3.4)
    z.grove(P(-161.0, -347.4, -157.2, -347.4, -157.2, -336.6, -161.0, -336.6), ['maple', 'redmaple', 'cherry'], 2.6); z.grove(P(-154.0, -335.6, -147.8, -335.6, -147.8, -330.2, -154.0, -330.2), ['maple', 'redmaple', 'cedar'], 3); z.grove(P(-145.4, -335.8, -131.4, -335.8, -131.4, -330.4, -145.4, -330.4), ['maple', 'redmaple'], 3.2)
    z.barriers(skip=('w511180632', 'w1362384591', 'w394282411', 'w394282412', 'w1196116717', 'w1196116718')).furnish()
    z.lamps('post', 5.5, (-155.6, -327, -155.6, -281), (-135.1, -327, -135.1, -281), (-153, -303.7, -96, -303.7), (-150, -277.2, -84, -277.2), (-134.6, -272, -135.2, -258), off=0.55)
    z.lamps('post', 6, (-116.8, -252, -113.2, -247, -113.4, -240, -117, -232), (-98, -253, -93.5, -260), (-160, -329.6, -174, -329.6), off=0.5)
    return z

def waterfront(B):
    """The rebuilt waterfront between the sea wall and Alaskan Way: pale concrete, beds, the bike track, blue glass in the paving."""
    A = B.area; W = [B.clean(Polygon(w['polygon'])) for w in B.L['water']]; bay = W[0]
    deck = B.U(*[B.clean(Polygon(p['polygon'])) for p in B.L['parks'] if p.get('surface') == 'pier'], A('w57391649'), A('w1155067802'))
    sheds = B.U(box(-22.8, 21.8, 0.6, 27), box(-16, 10.2, -5.9, 21.9), Polygon([(-5, 49.4), (24.5, 49.4), (30.2, 58.8), (-5, 58.8)]), Polygon([(5, 64.2), (32.6, 64.2), (37.2, 72.2), (5, 72.2)]), box(30, 73.6, 45.6, 86.2), Polygon([(31, 92.3), (49.6, 92.3), (56.2, 102.6), (31, 102.6)]), box(43, 105.4, 59, 110.6))
    band = P(-52, -27, -40, -17.5, -27, -5, -21, 1.5, -14.6, 7.6, -6.4, 14.4, 1.0, 20.6, 7.6, 26.6, 14.0, 34.4, 22.6, 48.6, 29.4, 59, 36.6, 70.8, 38.8, 74.4, 47.4, 87.6, 51.4, 93.8, 56.4, 102, 60.6, 109.6, 66, 118.4, 67.2, 120.4, 72.2, 119.6, 84.4, 137, 81, 141.8, 84.9, 149.4, 88.3, 154.8, 93.6, 165, 95.2, 171, 96, 180, 103, 180, 101, 160, 86, 134, 66, 102, 42, 63, 26, 38, 13, 17, 2, 3.2, -6, 3.4, -12.5, 1.6, -20, -5.4, -32, -16, -46, -30)
    z = B.Zone('waterfront', poly=B.U(band.difference(bay.buffer(0.3)), A('w1417461574').buffer(.05)).difference(deck).difference(sheds).difference(B.U(box(-5, 1.6, 2, 5))), base='pale', water=('water_5', 'water_6', 'water_8'))
    z.auto(skip=('w57391649', 'w1155067802', 'w1268424632'), wood='bed', only=None)
    for i in ('w1358866774', 'w1268288454', 'w1268288455', 'w1268288832', 'w1268287926', 'w1268557926', 'w1268558713', 'w1505402289', 'w1505402299'): z.paint('pale', B.U(*[q for q in [A(i)]]).difference(B.U(*[g for k, g in z.coats if k == 'bed'])))
    z.paint('deck', A('w1268307890'))
    # the bike track along the road's pavement all the way, then beds with slanting ends, then the walk (the game's road is wider than the real one:
    # the beds of the survey lie under it, so they stand here as wide as there is room)
    broad = z.poly.buffer(-1.25, join_style=2).buffer(1.27, join_style=2); z.paint('asph', z.block.buffer(0.52, join_style=2).difference(z.block.buffer(0.04)).intersection(broad))
    beds = z.block.buffer(1.62, join_style=2).difference(z.block.buffer(0.56, join_style=2)).intersection(broad)
    for x, y in ((-20, -2), (-16, -2.4), (-11, 1.5), (-8.6, 5), (3.6, 17.6), (12.6, 26.0), (18.6, 34.6), (21.4, 39.4), (27.8, 50), (32.6, 58), (36.0, 64.6), (40.4, 70.6), (45.2, 78.8), (50.4, 86.4), (53.6, 92), (60.2, 101.6), (62.2, 105.4), (69.4, 117.4), (82.2, 138.4), (88, 151)): beds = beds.difference(strip(1.5, x - 3, y + 1.2, x + 3, y - 1.2))
    beds = B.U(*[g for g in B.polys(beds) if g.area > 0.7]); z.paint('bed', beds)
    n = 0
    for l in B.polys_lines(z.block.buffer(1.08, join_style=2).boundary.intersection(beds)):
        k = max(1, int(l.length / 1.9))
        for i in range(k): q = l.interpolate((i + .5) / k, normalized=True); n += 1; z.trees.append([round(q.x, 2), round(q.y, 2), 'shorepine' if n % 5 not in (0, 3) else 'square'])
    # bands of blue glass where the old piers met the shore
    for a in ((10.6, 28.6, 14.4, 27.6), (23.8, 50.2, 27.6, 49.2), (29.6, 58.4, 33.6, 57.2), (33.4, 64.8, 36.4, 64), (37.4, 71.6, 41, 70.4), (43.2, 80.4, 46.4, 79.4), (47.4, 86.8, 51.4, 85.4), (50.6, 92.2, 54.0, 91), (56.8, 102.4, 60.6, 101), (66.6, 118.8, 70, 117.4), (3.4, 22.6, 7.4, 21.4)): z.paint('glass', strip(0.34, *a))
    z.barriers(skip=('w1289027230',)).furnish()
    dry = B.U(sheds.buffer(0.5), deck.buffer(0.35), P(52, 101, 57.4, 104.8, 60, 111, 53, 111))
    z.edge_rail(bay, gap=dry); z.edge_rail(A('w1189020987'), gap=dry)
    # long benches of heavy timber by the beds, lamps on tall masts along the middle of the walk
    for x, y, r in ((9.4, 24.2, -.86), (12.6, 28.4, -.92), (16.0, 33.2, -.96), (20.4, 40.0, -1.03), (22.8, 44.2, -1.03), (28.0, 52.2, -1.03), (32.2, 58.8, -1.03), (36.2, 65.6, -1.03), (43.0, 76.4, -1.03), (44.8, 79.6, -1.03), (53.4, 95.2, -1.03), (55.2, 98.2, -1.03), (61.6, 107.6, -1.03), (64.2, 112.2, -1.03), (66.4, 115.8, -1.03), (82.2, 142.6, -1.03), (84.2, 146.0, -1.03), (-24.4, -4.4, -.75), (-9.4, 8.8, -.72), (-5.6, 12.0, -.72), (92.2, 160.8, -1.1)): z.put('timber', x, y, -r if r > 0 else r, 1.7)
    z.lamps('mast', 6.2, (-49, -26.4, -27.6, -7.0), (-22, 0.6, -12, 9.0, 2.0, 20.4, 8.6, 25.6, 16.4, 35.8, 24.4, 49.4, 38.4, 72.6, 48.6, 87.2, 57.6, 102.6, 67.6, 118.6), (80.6, 140.0, 86.6, 149.8, 92.4, 161.6, 95.8, 173))
    # the beach made for young salmon at the end of Washington Street
    b = B.Zone('habitat', poly=A('w1189020987').difference(z.poly), base='beach'); b.paint('meadow', A('w1334968884'))
    for i, (x, y, r) in enumerate(((84.6, 161.6, .6), (87.6, 166.2, 1.4), (83.2, 164.6, 2.2), (88.0, 159.4, .2), (86.0, 157.6, 1.0))): b.put('log', x, y, r, 1.6 + .3 * (i % 3))
    for i in range(16): t = i * 2.4; b.put('boulder', 86.0 + math.cos(t) * (1.2 + i * .27), 162.6 + math.sin(t) * (1.4 + i * .27), t, .16 + .07 * (i % 4))
    b.edge_rail(bay, kind='riprap', inset=-0.3)
    return [z, b]

def piers(B):
    """The two park piers, decks of pale concrete, and the coves of pebbles beside the walk."""
    A = B.area
    p = B.Zone('pier58', poly=A('w1155067802').difference(A('w1417461574').buffer(0.05)), base='pale', y=0.8)
    p.ramp(14.6, 37.6, 21.4, 48.4, 22.9, 48.6, 15.9, 37.2)
    play = A('w1417461575'); p.paint('c:3f86a8', play); p.paint('c:63a9c4', B.U(C(9.0, 34.6, 1.35), C(11.0, 36.0, .7)).intersection(play)); p.paint('c:2b5f86', B.U(C(8.6, 32.6, .55), C(10.4, 34.0, .42), C(12.2, 36.2, .3)).intersection(play))
    p.paint('conc', box(7.4, 44.9, 20.6, 48.5)); p.paint('lawn', box(8.0, 45.4, 13.9, 47.4)); p.paint('gravel', box(15.0, 45.4, 18.4, 47.4))
    p.line('low', 7.9, 45.3, 14.0, 45.3, 14.0, 47.5, 7.9, 47.5, 7.9, 45.3)
    p.edge_rail(B.clean(Polygon(B.L['water'][0]['polygon'])), gap=box(14, 26, 24, 50)); p.line('rail', 8.0, 31.7, 9.2, 31.8, 13.0, 36.7)
    for x, y in ((15.6, 46.0), (17.8, 46.0), (15.6, 47.1), (17.8, 47.1), (19.8, 45.4), (14.5, 44.2)): p.trees.append([x, y, 'square'])
    for x, y, r, l in ((10.9, 44.6, 0, 1.8), (13.6, 44.6, 0, 1.2), (8.4, 40.0, 1.57, 1.6), (8.4, 43.0, 1.57, 1.6), (16.6, 44.8, 0, 1.4), (13.0, 38.4, .2, 1.6)): p.put('timber', x, y, r, l)
    for x, y in ((9.6, 41.2), (11.2, 42.4), (12.8, 41.0), (11.4, 39.8), (14.4, 42.4)): p.put('table', x, y, x, [0xe0a63a, 0xd9572e, 0x3f8fa8][int(x) % 3])
    p.lamps('mast', 6, (7.8, 38.4, 7.8, 48), (14.4, 41, 18.4, 47.6)); p.put('bin', 14.0, 38.2); p.put('bin', 19.6, 47.8)
    q = B.Zone('pier62', poly=A('w57391649'), base='pale', y=0.8)
    q.ramp(-28.8, -3.4, -23.3, 1.8, -21.8, 1.9, -27.3, -3.5); q.paint('c:3f7f92', A('w1268424632')); q.paint('c:cfe0df', B.U(*[A('w1268424632').buffer(-k).difference(A('w1268424632').buffer(-k - .05)) for k in (.12,)], C(-33.8, -.9, .5).difference(C(-33.8, -.9, .44)), strip(.05, -33.8, -1.7, -33.8, -.1)))
    for x in (-52, -49, -46, -43, -40): q.paint('glass', strip(.22, x, -3.6, x + 1.4, 2.0))
    q.edge_rail(B.clean(Polygon(B.L['water'][0]['polygon'])).union(A('w934499086')), gap=box(-32.2, 1.4, -30.6, 3)); q.lamps('mast', 5.6, (-55.4, -3.1, -30.4, -3.1), (-53.0, 1.75, -26.4, 1.75))
    for x, y in ((-47, -1.4), (-45.2, .4), (-43.6, -1.6), (-41.6, .2), (-39.8, -1.2)): q.put('table', x, y, x, [0xe0a63a, 0xf0ece0, 0x3f8fa8][int(-x) % 3])
    for x in (-50.6, -47.4, -44.2, -38.4, -30.0): q.put('timber', x, 1.35, 0, 1.6)
    c = B.Zone('coves', poly=B.U(P(-22.9, 2.2, -21, 2.6, -14.8, 8.0, -14.6, 9.8, -16.6, 9.2, -20.4, 6.4), P(55.2, 113, 57.0, 110.7, 60.2, 110.7, 65.8, 119.6, 60.4, 120.2, 56.4, 118), P(-58, -33.8, -52.2, -28.2, -38.8, -17.4, -28.2, -6.6, -27.8, -4.2, -29.6, -4.2, -40.4, -16.6, -54.6, -28.0)).difference(B.U(A('w57391649'))), base='beach', y=0.22)
    for i in range(34):
        x, y = ((-21.6 + i * .55, 4.0 + i * .5 + (i % 3) * .5) if i < 12 else (56.6 + (i - 12) * .8, 112 + (i * 7 % 9) * .8) if i < 22 else (-53 + (i - 22) * 2.1, -29.8 + (i - 22) * 2.02)); c.put('boulder', x, y, i, .2 + .08 * (i % 4))
    for x, y, r, l in ((-18.6, 6.2, -.7, 1.8), (-16.8, 8.4, -.3, 1.4), (58.2, 115.6, .9, 2.0), (61.4, 117.6, .3, 1.6), (59.6, 112.6, 1.3, 1.4)): c.put('log', x, y, r, l)
    return [p, q, c]

def sculpture(B):
    """The Olympic Sculpture Park (the game's Elliott Avenue is wider than the real one: its west side starts a little nearer the bay) and Myrtle Edwards Park."""
    A = B.area; bay = B.clean(Polygon(B.L['water'][0]['polygon']))
    poly = P(-200.8, -203, -168, -172, -171, -165, -181, -161, -184, -155, -187.4, -149, -188.2, -143.8, -194, -143.6, -300, -230, -300, -276, -252.6, -223.4, -227, -194.6, -219.5, -187.2, -213, -190, -206, -197.5)
    z = B.Zone('sculpture_park', poly=poly.difference(bay.buffer(0.15)).difference(box(-300, -300, -293.2, -100)), base='lawn')
    z.paint('meadow', P(-222, -192, -214, -192, -180, -158, -184, -153, -198.8, -165.2, -218.3, -186.2)); z.paint('meadow', A('w361785347')); z.paint('meadow', P(-188.8, -181.6, -183.6, -177.2, -174.4, -171.2, -180.6, -165.0, -188.4, -173.4))
    # the railway's bed between its two walls
    rail = P(-187.6, -154.6, -198.6, -165.0, -218.3, -186.0, -227.0, -194.8, -252.6, -223.4, -300, -276, -300, -268, -254.6, -219.4, -229.4, -190.8, -217.0, -176.6, -197.3, -156.8, -190.4, -151.2); z.paint('gravel', rail); z.rail = rail
    z.paint('wood', P(-200.6, -201.4, -186.0, -188.0, -188.6, -186.6, -199.6, -196.6, -203.0, -193.0, -205.4, -195.8)); z.paint('wood', P(-181.2, -165.4, -190.2, -174.2, -196.6, -181.0, -195.6, -181.6, -187.2, -173.0, -180.2, -166.4))
    z.paint('wood', B.U(A('w958319270'), A('w958319274'), A('w958319275'))); z.paint('gravel', A('w361813517'))
    # the shore: a bank of rock, coves of pebbles, the trail and the walk side by side
    z.paint('rock', bay.buffer(1.1)); z.paint('beach', B.U(A('w254452875'), A('w254452873'), A('w465038633')))
    z.paint('bed', P(-226, -183.4, -213.2, -168.6, -209.6, -166.6, -204.8, -162.0, -205.4, -161.2, -215.6, -169.6, -227.4, -182.6))
    z.walks(wide=0.7, skip=('w808139323', 'w132922668', 'w808139322', 'w355823451', 'w356104365', 'w356104368', 'w223783262', 'w415358601', 'w144481466')); z.paint('gravel', strip(1.0, -193.4, -148.6, -197.8, -155.0, -207.6, -164.2, -217.7, -175.4, -226.7, -184.3, -229.6, -186.8))
    z.paint('gravel', strip(1.1, -183.6, -177.6, -178, -174.0, -171.6, -170.2)); z.paint('stone', A('w520369340')); z.paint('conc', P(-194, -149.6, -188, -149.6, -187, -143.8, -194.6, -143.8))
    for q in ((-186.8, -185.0, -183.0, -180.6), (-188.2, -183.8, -184.4, -179.6), (-189.4, -182.4, -186.2, -179.0)): z.line('low', *q)
    valley = P(-206, -202, -168, -172, -181, -161.5, -196, -181); strip2 = P(-222, -194, -182, -160, -184, -153, -199, -165.4, -219, -186.6); keep = B.U(C(-196.5, -192.1, 3.2), strip(3.4, -185.6, -178.9, -195.4, -184.1), strip(3.2, -211.2, -184.6, -199.6, -166.4), strip(3.6, -199.6, -166.4, -192.6, -148.8), C(-202.3, -174.9, 4.2), C(-199.2, -171, 2.4), rail.buffer(-.6), P(-190, -181, -184, -176.8, -174.6, -171, -180.8, -166, -188, -173))
    z.add_trees('square', 'grove', skip=B.U(keep, bay.buffer(.8)), pick=lambda e: 'grove' if Point(e['at']).within(valley) else 'aspen' if Point(e['at']).within(strip2) else 'square' if zlib.crc32(e['id'].encode()) % 3 else 'shorepine')
    z.grove(P(-196.6, -168.6, -183.0, -157.6, -185, -154.8, -197.6, -166.0).difference(B.U(C(-190.4, -161.7, 1.6), C(-186.2, -156.8, 1.8))), ['aspen'], 1.75, 3)
    z.lamps('mast', 8, (-226, -184.8, -208.6, -166.2, -197.0, -155.4)); z.furnish()
    z.edge_rail(bay, kind='riprap', inset=-0.3)
    for o in (-1.05, 0.0, 1.05):
        mid = LineString([(-189.0, -153.0), (-198.0, -161.0), (-217.7, -181.4), (-228.2, -192.8), (-253.6, -221.4), (-296, -268.8)]); l = mid.parallel_offset(abs(o), 'left' if o > 0 else 'right') if o else mid
        l = l.intersection(z.poly)
        for g in getattr(l, 'geoms', [l]):
            if g.length > 3: z.walls.append(['track', [[round(x, 2), round(y, 2)] for x, y in g.simplify(.03).coords]])
    for a in ((-218.5, -186.4, -199.2, -165.7), (-198.2, -165.0, -188.2, -155.4), (-216.8, -176.3, -198.0, -157.3), (-194.4, -154.2, -190.8, -151.4)): z.line('ret', *a)
    for a in ((-227.2, -195.0, -252.0, -222.6, -292, -266.8),): z.line('fence', *a)
    for x, y, r, l in ((-233.4, -190.0, .6, 1.8), (-238.4, -193.0, .2, 2.0), (-236.0, -191.2, 1.2, 1.4), (-269.6, -221.0, .5, 1.6), (-264.6, -243.4, .9, 1.5), (-222.4, -179.4, .8, 1.7), (-241.6, -198.0, .8, 1.6)): z.put('log', x, y, r, l)
    for x, y, r in ((-268.6, -240.6, .62), (-270.0, -241.6, .5), (-267.6, -242.2, .7), (-243.8, -206, .3), (-252, -212, .4), (-261, -222, .3)): z.put('boulder', x, y, r, r, 0x8a8278)
    for x, y in ((-232, -196.2), (-243, -203.4), (-256, -219), (-268, -232), (-280, -248), (-217, -173.0), (-206, -163.6)): z.put('timber', x, y, .85, 1.3)
    return [z]

def lake(B):
    """Lake Union Park: the old naval pier with its lawns between arcs of path, the shore walk under the trees by Westlake Avenue."""
    A = B.area; lk = B.U(*[B.clean(Polygon(w['polygon'])) for w in B.L['water'] if w['kind'] == 'lake'])
    z = B.Zone('lake_union', poly=P(38, -444.7, 96, -444.7, 95.8, -404, 100, -400.4, 104.4, -401.4, 104, -384, 62, -384, 47.6, -408, 46.2, -418, 40, -434).difference(lk.buffer(0.2)), base='conc')
    z.paint('lawn', P(36, -446, 60, -446, 58.4, -414, 57, -408, 60, -398, 64.4, -393, 68, -392.6, 68, -384, 60, -384, 44, -410, 40, -430)); z.auto(skip=('w340372211',), wood='wood'); z.paint('beach', A('w340372211'))
    z.walks(wide=0.7, within=P(36, -446, 58, -446, 58, -400, 68, -386, 56, -386, 40, -420)); z.paint('asph', strip(0.9, 42.6, -441, 46.6, -431, 49.0, -424, 50.2, -416, 51.6, -409.6, 57.6, -397.4, 63.6, -390.4))
    # terraces of timber and concrete down to the water on the west and north
    z.paint('deck', B.U(box(66.4, -431.4, 67.8, -402), box(66.4, -431.4, 81, -429.6))); z.paint('asph', box(81.4, -418.2, 91.4, -414.2)); z.paint('asph', box(82, -393, 93.4, -389.2))
    z.paint('stone', box(68, -413.9, 91.4, -413.1)); z.paint('stone', C(72.2, -408.4, 4.0).difference(C(72.2, -408.4, 3.0)))
    for a in ((68.0, -429.2, 68.0, -414.4), (68.0, -412.4, 68.0, -402.4)): z.line('low', *a)
    z.add_trees('elm', 'grove', pick=lambda e: None); z.furnish(); z.barriers()
    for a in ((49, -440, 5), (52.6, -404, 4), (71.8, -418.6, 3), (71.4, -425.4, 3), (77.4, -413.6, 3), (77.4, -404.8, 3), (71.8, -401.6, 3)): z.grove(C(a[0], a[1], 2.6), ['elm', 'square', 'shorepine'], 2.4, a[2])
    z.lamps('mast', 7, (67.2, -430, 67.2, -403, 80.4, -399.6), (80.6, -429, 80.6, -400), off=0.0); z.lamps('post', 6, (45.8, -432, 49.6, -418, 51.8, -409, 58, -397, 64, -390.6), off=0.7)
    for y in range(6): z.put('timber', 68.9, -427.6 + y * 4.4, 1.5708, 1.5)
    for x in (70.6, 73.4, 76.2, 79): z.put('timber', x, -428.6, 0, 1.3)
    for x, y in ((84, -404), (87, -407), (89.6, -403.6), (86, -411)): z.put('picnic', x, y, x)
    z.put('flag', 83, -431.0); z.edge_rail(lk, kind='riprap', inset=-0.15, gap=P(65.6, -446, 98, -446, 98, -404, 65.6, -400))
    return [z]

def zones(B):
    B.DONE = [center(B), *waterfront(B), *piers(B), *sculpture(B), *lake(B)]; return [*B.DONE, *squares(B)]
