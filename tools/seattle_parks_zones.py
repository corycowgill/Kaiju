"""What Seattle's parks, squares and shores are made of (build_seattle_parks.py): each zone's outline, then its coats in the order they are laid."""
import math
from shapely.geometry import Polygon, LineString, Point, box
from shapely.affinity import rotate

P = lambda *q: Polygon([(q[i], q[i + 1]) for i in range(0, len(q), 2)])
C = lambda x, z, r, n=12: Point(x, z).buffer(r, quad_segs=n)
def strip(w, *q): return LineString([(q[i], q[i + 1]) for i in range(0, len(q), 2)]).buffer(w / 2, cap_style=2, join_style=2)
def park(B, i): return B.clean(Polygon(next(p for p in B.L['parks'] if p['id'] == i)['polygon']))

def center(B):
    A = B.area
    z = B.Zone('center', lots=('b1446', 'b1933', 'b2092'), poly=B.U(A('w4755066').intersection(box(-196, -357, -70, -200)), box(-157.4, -358, -80, -300)), base='conc')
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

def zones(B):
    return [center(B)]
