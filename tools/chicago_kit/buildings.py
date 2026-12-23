"""The buildings themselves, in metres. One function each; ALL is what build.py makes."""
from kit import *


def italianate_row():
    """A block of three shops with two floors over them, 1870s: tall arched windows with hoods, a deep bracketed cornice."""
    w, d, H = 18.0, 13.0, 11.6
    B = Building(w, d, 'brick:#a65c44', 'paint:#d9cfb4', frame='paint:#e8e2cf')
    shell(B, H, par=0.9)
    f, r = d / 2, w / 2
    wins, colours = [], ('paint:#1f3b33', 'paint:#5a2226', 'paint:#24395a')
    for i, c in enumerate(colours):
        u = -w / 2 + 3.0 + i * 6.0
        wins += [shop(u - 2.55, u + 2.55, 3.2, c, door=0.5)]
        wins += row(spread(u - 3, u + 3, 3), 4.75, 1.15, 2.5, arch=0.5, hood=B.trim, sill=B.trim)
        wins += row(spread(u - 3, u + 3, 3), 8.2, 1.15, 2.2, arch=0.5, hood=B.trim, sill=B.trim)
        fascia(B, 'F', f, u - 2.8, u + 2.8, 3.3, 0.7, c, ('GROCER', 'BAKERY', 'TAILOR')[i])
        for e in (-2.85, 2.85):
            B.sbox('F', f, u + e - 0.14, u + e + 0.14, 0, 4.0, 0, 0.16, c)
    awning(B, 'F', f, -8.6, -3.4, 3.25, 'paint:#ece5d2', stripe='paint:#2d6a4c')
    awning(B, 'F', f, 3.4, 8.6, 3.25, 'paint:#ece5d2', stripe='paint:#2b4a86')
    B.facade('F', f, -w / 2, w / 2, 0, H + 0.9, B.wall, wins)
    band(B, 'F', 4.15, 0.22, 0.12)
    cornice(B, 'F', H + 0.95, 0.95, 0.75, brackets=1.0)
    side = row(spread(-d / 2, d / 2, 4), 4.75, 1.0, 1.9, sill='stone:#b8b0a0', lintel='stone:#b8b0a0') + row(spread(-d / 2, d / 2, 4), 8.2, 1.0, 1.8, sill='stone:#b8b0a0', lintel='stone:#b8b0a0')
    B.facade('R', r, -d / 2, d / 2, 0, H + 0.9, B.wall, side + row([-3.5, 3.5], 1.2, 1.0, 1.6, sill='stone:#b8b0a0'))
    B.facade('L', r, -d / 2, d / 2, 0, H + 0.9, B.wall, side)
    back = [w_ for v in (1.1, 4.75, 8.2) for w_ in row(spread(-w / 2, w / 2, 6), v, 1.0, 1.8, sill='stone:#b8b0a0')]
    B.facade('B', f, -w / 2, w / 2, 0, H + 0.9, B.wall, [q for q in back if q['v0'] > 2 or abs(q['u0'] + 0.5) > 3] + [door(0)])
    fire_escape(B, 'B', f, 4.6, (4.6, 8.05))
    for x in (-3.0, 3.0):   # the walls between the three houses come up through the roof
        B.box(x - 0.18, x + 0.18, -d / 2 + 0.35, d / 2 - 0.35, H, H + 0.45, 'brick:#8d4f3c', lo=True, top='stone:#a8a092', own=True)
        chimney(B, x, 3.7, 0.9, 1.0, H, 1.7, 'brick:#8d4f3c')
    return B


def corner_store():
    """One storey on a corner: buff brick, windows on both streets, a stepped parapet over the door."""
    w, d, H = 14.0, 11.0, 4.5
    B = Building(w, d, 'brick:#c4a477', 'stone:#d8cfba', same_sides=False)
    shell(B, H, par=0.7)
    f, r, green = d / 2, w / 2, 'paint:#1f4a37'
    B.facade('F', f, -w / 2, w / 2, 0, H + 0.7, B.wall, [shop(-6.3, -0.4, 3.0, green, door=None), shop(0.4, 6.3, 3.0, green, door=0.78)])
    fascia(B, 'F', f, -6.5, 6.5, 3.1, 0.85, green, 'CORNER FOODS')
    awning(B, 'F', f, -6.3, -0.4, 3.05, 'paint:#ece5d2', stripe=green, out=1.0, drop=0.7)
    B.facade('L', r, -d / 2, d / 2, 0, H + 0.7, B.wall, [shop(0.8, 5.0, 3.0, green, door=None)] + row([-1.2, -3.6], 1.6, 1.3, 1.1, kind='steel', depth=0.12))
    fascia(B, 'L', r, 0.6, 5.2, 3.1, 0.85, green, 'DELI')
    B.facade('R', r, -d / 2, d / 2, 0, H + 0.7, B.wall, row([-3, 0, 3], 1.9, 1.1, 0.9, kind='slider', sill=B.trim))
    B.facade('B', f, -w / 2, w / 2, 0, H + 0.7, B.wall, [door(-2, mat='paint:#54606a', light=False), rollup(3.0, 2.8, 2.7)] + row([-5], 1.8, 1.1, 0.9, kind='slider'))
    gable(B, 'F', f, -3.4, 3.4, H + 0.7, ((1.0, 0.55), (0.55, 0.5)), B.wall)
    B.quad('F', f, -0.8, 0.8, H + 0.35, H + 1.3, 0.05, B.trim)
    band(B, 'FL', H + 0.1, 0.18, 0.07)
    B.box(2.5, 4.3, 1.0, 2.6, H, H + 1.0, 'metal:#a9adaf', lo=True, own=True)
    return B


def auto_garage():
    """A repair shop: painted block with a red band, three doors that roll up and an office."""
    w, d, H = 18.0, 13.0, 5.0
    B = Building(w, d, 'paint:#e4e1d8', 'metal:#b9bcbd')
    shell(B, H, par=0.6, roof='roof:#6a6964')
    f, r, red = d / 2, w / 2, 'paint:#a92a24'
    B.facade('F', f, -w / 2, w / 2, 0, H + 0.6, B.wall, [rollup(u, 3.5, 3.5, 'corr:#c9ccca', lights=True) for u in (-6.7, -2.6, 1.5)] + [shop(4.3, 8.5, 2.9, 'metal:#5d6468', door=0.75)])
    for s, b, q in (('F', f, w), ('R', r, d), ('L', r, d), ('B', f, w)):
        B.sbox(s, b, -q / 2, q / 2, H - 0.55, H + 0.25, 0, 0.05, red)
        B.sbox(s, b, -q / 2, q / 2, 0, 0.5, 0, 0.04, 'paint:#7d7f80')
    B.text('F', f, -2.6, H - 0.15, 0.62, 'AUTO REPAIR', 'plain:#f6f2e6', 0.08, 9.5)
    B.text('F', f, 6.4, H - 0.15, 0.42, 'OFFICE', 'plain:#f6f2e6', 0.08, 3.4)
    for i, u in enumerate((-6.7, -2.6, 1.5)):
        B.text('F', f, u, 3.8, 0.4, str(i + 1), 'plain:#2a2a2a', 0.03)
    side = row([-4.4, -1.5, 1.5, 4.4], 2.2, 1.7, 1.3, kind='steel', depth=0.14, sill=B.trim)
    for s in 'RL':
        B.facade(s, r, -d / 2, d / 2, 0, H + 0.6, B.wall, side)
    B.facade('B', f, -w / 2, w / 2, 0, H + 0.6, B.wall, [rollup(-4, 3.5, 3.5), door(2.0, mat='paint:#5a6368', light=False)] + row([5, 7.4], 2.2, 1.7, 1.3, kind='steel', depth=0.14))
    for x in (-5.5, -0.5):
        B.prism(x, 1.5, 0.45, H, H + 1.1, 8, 'metal:#9b9f9f', lo=True)
        B.prism(x, 1.5, 0.75, H + 1.1, H + 1.5, 8, 'metal:#85898a', lo=True, r1=0.3)
    return B


def deco_shops():
    """Two storeys of cream and green terracotta, 1929: thin piers, a fin over the middle bay."""
    w, d, H = 17.0, 12.0, 7.9
    cream, green, gold = 'paint:#e6dcc0', 'paint:#2f7a68', 'metal:#c4a24e'
    B = Building(w, d, 'brick:#b99a72', cream)
    shell(B, H, par=0.8, cope=green)
    f, r = d / 2, w / 2
    us = (-5.6, 0.0, 5.6)
    wins = [shop(u - 2.4, u + 2.4, 3.1, 'metal:#3c4442', door=0.5 if u == 0 else 0.2, transom=0.7) for u in us]
    wins += [x for u in us for x in row([u - 1.6, u, u + 1.6], 4.9, 1.3, 1.9, kind='tall', frame=green, depth=0.3)]
    B.facade('F', f, -w / 2, w / 2, 0, H + 0.8, cream, wins)
    for u in us:
        fascia(B, 'F', f, u - 2.4, u + 2.4, 3.2, 0.75, green, {-5.6: 'SHOES', 0.0: 'CAMERAS', 5.6: 'RECORDS'}[u], 'plain:#f3e6b8')
        for k in range(-3, 4):
            B.sbox('F', f, u + k * 0.55 - 0.13, u + k * 0.55 + 0.13, 4.25, 4.65, 0, 0.08, green if k % 2 else gold)
            B.sbox('F', f, u + k * 0.55 - 0.13, u + k * 0.55 + 0.13, 7.05, 7.6 - abs(k) * 0.1, 0, 0.1, green if k % 2 == 0 else gold)
    for i, u in enumerate((-8.25, -2.8, 2.8, 8.25)):
        for e, o in ((0.3, 0.16), (0.16, 0.3)):
            B.sbox('F', f, max(-w / 2, u - e), min(w / 2, u + e), 0, H + 0.8 + (0.9 if i in (1, 2) else 0.35) * (e < 0.2), 0, o, cream)
        B.sbox('F', f, max(-w / 2, u - 0.3), min(w / 2, u + 0.3), 0, H + 0.8 + (0.9 if i in (1, 2) else 0.35), 0, 0.28, cream, lo=True, hi=False)
    gable(B, 'F', f, -2.6, 2.6, H + 0.8, ((1.0, 0.6), (0.62, 0.6), (0.28, 0.7)), cream, cope=green)
    B.sbox('F', f, -0.18, 0.18, 4.7, H + 2.9, 0.04, 0.34, green)
    side = row(spread(-d / 2, d / 2, 4), 4.8, 1.2, 1.7, sill=B.trim, lintel=B.trim)
    for s in 'RL':
        B.facade(s, r, -d / 2, d / 2, 0, H + 0.8, B.wall, side)
        B.sbox(s, r, *((-d / 2, -d / 2 + 1.0) if s == 'R' else (d / 2 - 1.0, d / 2)), 0, H + 0.8, 0, 0.06, cream)
    B.facade('B', f, -w / 2, w / 2, 0, H + 0.8, B.wall, row(spread(-w / 2, w / 2, 6), 4.8, 1.2, 1.7, sill=B.trim) + [door(-5), door(0.6), door(5.6)])
    penthouse(B, 4.5, 2.5, 3.4, 3.0, H, 2.0, 'brick:#a98a64')
    return B


def tavern():
    """A corner tap room with flats over it, 1890s: a round corner tower with a pointed roof."""
    w, d, H = 9.5, 11.0, 9.3
    B = Building(w, d, 'brick:#8e4a38', 'stone:#cdbd9a', frame='paint:#e4d9bd', same_sides=False)
    shell(B, H, par=0.8)
    f, r, dark, tr = d / 2, w / 2, 'paint:#4a1f1c', 2.15
    x, y = -r + 0.95, -f + 0.95
    ring(B, x, y, tr, 3.7, H + 1.5, 10, B.wall, ((4.7, 2.0), (7.6, 1.8)), trim=B.trim)
    B.prism(x, y, tr + 0.18, 3.5, 3.95, 10, B.trim)
    B.prism(x, y, tr + 0.2, H + 1.3, H + 1.6, 10, B.trim)
    B.prism(x, y, tr + 0.28, H + 1.6, H + 4.6, 10, 'metal:#4f6f63', lo=True, r1=0.0)
    B.prism(x, y, 0.18, 0.0, 3.6, 8, 'metal:#2c2d2e', lo=True)
    B.facade('F', f, -r, r, 0, H + 0.8, B.wall, [shop(-3.0, 1.6, 3.0, dark, door=0.12), door(3.4, mat='paint:#2f3a33')] + row([0.6, 3.2], 4.7, 1.2, 2.0, arch=0.35, hood=B.trim, sill=B.trim) + row([0.6, 3.2], 7.4, 1.2, 1.7, sill=B.trim, lintel=B.trim))
    fascia(B, 'F', f, -3.2, 1.8, 3.05, 0.65, dark, 'TAP ROOM', 'plain:#e8c873')
    us = spread(-d / 2, d / 2 - 2.9, 4)
    B.facade('L', r, -d / 2, d / 2, 0, H + 0.8, B.wall, [shop(0.6, 4.2, 3.0, dark, door=None)] + row(us, 4.7, 1.1, 2.0, arch=0.35, hood=B.trim, sill=B.trim) + row(us, 7.4, 1.1, 1.7, sill=B.trim, lintel=B.trim) + row([-4.6, -2.2], 1.3, 1.0, 1.6, sill=B.trim))
    fascia(B, 'L', r, 0.4, 4.4, 3.05, 0.65, dark, 'BEER WINE', 'plain:#e8c873')
    B.facade('R', r, -d / 2, d / 2, 0, H + 0.8, 'brick:#b08a68', row([-3.5, 0.5, 4], 4.7, 0.9, 1.7, sill=B.trim) + row([-3.5, 0.5, 4], 7.4, 0.9, 1.5, sill=B.trim))
    B.facade('B', f, -r, r, 0, H + 0.8, 'brick:#b08a68', row([-3, 0, 3], 4.7, 0.95, 1.8, sill=B.trim) + row([-3, 0, 3], 7.4, 0.95, 1.6, sill=B.trim) + [door(0)])
    cornice(B, 'FL', H + 0.85, 0.8, 0.5, brackets=0.8)
    chimney(B, 3.6, 3.0, 0.8, 1.2, H, 2.0, 'brick:#8e4a38')
    return B


def workshop():
    """A small works: orange brick, wide segmental arches full of steel sash, a stepped front."""
    w, d, H = 15.0, 15.0, 7.2
    B = Building(w, d, 'brick:#b8683f', 'stone:#c7bba4', frame='metal:#3d4a44')
    shell(B, H, par=0.6, roof='roof:#4d4c4a')
    f, r = d / 2, w / 2
    us = (-5.4, -1.8, 1.8, 5.4)
    top = row(us, 4.5, 2.5, 2.1, kind='steel6', arch=0.45, sill=B.trim)
    B.facade('F', f, -r, r, 0, H + 0.6, B.wall, [rollup(-5.0, 3.2, 3.2, 'paint:#365046', lights=True), door(-1.9, 1.2, 2.5, 'paint:#365046')] + row([1.8, 5.4], 1.0, 2.5, 2.3, kind='steel6', arch=0.45, sill=B.trim) + top)
    gable(B, 'F', f, -r, r, H + 0.6, ((0.62, 0.6), (0.34, 0.6)), B.wall)
    B.sbox('F', f, -3.4, 3.4, H + 0.05, H + 0.75, 0, 0.2, 'plain:#e3dcc8')
    B.text('F', f, 0, H + 0.4, 0.5, 'MACHINE WORKS', 'plain:#33302c', 0.22, 6.2)
    for u in (-r + 0.35, -3.6, 0, 3.6, r - 0.35):
        B.sbox('F', f, max(-r, u - 0.32), min(r, u + 0.32), 0, H + 0.3, 0, 0.14, B.wall)
    side = row(us, 4.5, 2.4, 2.1, kind='steel6', arch=0.45, sill=B.trim) + row(us, 1.0, 2.4, 2.3, kind='steel6', arch=0.45, sill=B.trim)
    for s in 'RL':
        B.facade(s, r, -r, r, 0, H + 0.6, B.wall, side)
    B.facade('B', f, -r, r, 0, H + 0.6, B.wall, top + [rollup(3.6, 3.4, 3.3, v=0.0), door(-2.5, mat='paint:#365046', light=False)])
    band(B, 'FRL', 3.95, 0.2, 0.08)
    B.box(-2.2, 2.2, -4.5, 5.0, H, H + 1.3, 'metal:#59615d', lo=True, top='glass', own=True)   # a roof light
    chimney(B, 5.6, 5.2, 1.0, 1.0, H, 3.2, 'brick:#9a5535')
    return B


def fulton_market():
    """A market house: pale brick, loading docks under a steel canopy hung on rods, a painted name."""
    w, d, H = 20.0, 14.0, 10.0
    B = Building(w, d, 'brick:#d0b98a', 'stone:#b9ad95', frame='metal:#4a5250')
    shell(B, H, par=0.9)
    f, r, steel = d / 2, w / 2, 'metal:#3b4a52'
    us = spread(-w / 2, w / 2, 5)
    docks = [rollup(u, 2.8, 2.6, 'corr:#7f8b90' if i % 2 else 'paint:#6e2b26', v=1.0) for i, u in enumerate(us[:4])] + [door(us[4], 1.3, 2.6, 'paint:#3a4a44')]
    upper = [x for u in us for x in row([u], 5.4, 2.4, 1.6, kind='steel', sill=B.trim, lintel=B.trim) + row([u], 8.1, 2.4, 1.4, kind='steel', sill=B.trim, lintel=B.trim)]
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, docks + upper)
    B.sbox('F', f, -r + 0.3, us[3] + 1.8, 0, 1.0, 0, 1.3, 'plain:#a19d94', lo=True)
    B.sbox('F', f, -r, r, 4.15, 4.45, 0, 2.7, steel, lo=True, top='corr:#7b8488', under=True)
    for k in range(9):
        u = -r + 0.4 + (w - 0.8) * k / 8
        for j in range(8):   # the rods it hangs on
            t = (j + 0.5) / 8
            B.sbox('F', f, u - 0.03, u + 0.03, 4.45 + 1.9 * (1 - t) - 0.13, 4.45 + 1.9 * (1 - t) + 0.13, 2.4 * t - 0.12, 2.4 * t + 0.12, steel)
    B.sbox('F', f, -7.8, 7.8, 7.2, 7.95, 0, 0.03, 'plain:#e9e0c8')
    B.text('F', f, 0, 7.57, 0.56, 'WHOLESALE MEATS & PROVISIONS', 'plain:#8a2a22', 0.05, 15.0)
    side = [x for v, h in ((1.6, 1.6), (5.4, 1.6), (8.1, 1.4)) for x in row(spread(-d / 2, d / 2, 4), v, 1.8, h, kind='steel', sill=B.trim, lintel=B.trim)]
    for s in 'RL':
        B.facade(s, r, -d / 2, d / 2, 0, H + 0.9, B.wall, side)
    B.facade('B', f, -r, r, 0, H + 0.9, B.wall, upper + [rollup(us[1], 2.8, 3.0), door(us[3], light=False)])
    cornice(B, 'F', H + 0.9, 0.55, 0.3)
    penthouse(B, -5.5, 2.0, 4.0, 4.0, H, 3.0, 'brick:#bda678')
    for x in (1.5, 4.5):
        B.box(x - 1.1, x + 1.1, 0.8, 2.8, H, H + 1.5, 'metal:#9da3a4', lo=True, own=True)
    return B


def motor_row():
    """A motor showroom, 1912: white glazed tile, plate glass two storeys high, wide Chicago windows over it."""
    w, d, H = 16.0, 15.0, 11.7
    white, blue = 'panel:#e9e7de', 'paint:#2c4f78'
    B = Building(w, d, 'brick:#a98f74', 'paint:#f0ede2', frame='paint:#3a4038')
    shell(B, H, par=1.0)
    f, r = d / 2, w / 2
    us = (-5.0, 0.0, 5.0)
    wins = [shop(u - 2.05, u + 2.05, 4.4, 'metal:#3a4038', door=0.5 if u == 0 else None, transom=1.2, panes=2) for u in us]
    wins += [x for v in (5.9, 8.9) for x in row(us, v, 4.1, 2.1, kind='chi', depth=0.3)]
    B.facade('F', f, -r, r, 0, H + 1.0, white, wins)
    for u in (-7.5, -2.5, 2.5, 7.5):
        B.sbox('F', f, u - 0.42, u + 0.42, 0, H + 1.0, 0, 0.18, white)
        B.sbox('F', f, u - 0.28, u + 0.28, 5.2, 11.0, 0.18, 0.26, 'paint:#f5f2e8')
        B.sbox('F', f, u - 0.32, u + 0.32, 11.2, 12.0, 0.18, 0.34, blue)
    for u in us:
        for k in range(-5, 6):
            B.sbox('F', f, u + k * 0.38 - 0.1, u + k * 0.38 + 0.1, 8.25, 8.65, 0, 0.09, blue if k % 2 else 'paint:#c9a94e')
    fascia(B, 'F', f, -7.0, 7.0, 4.55, 0.8, blue, 'MOTOR SALES', 'plain:#f3efe2', 0.2)
    cornice(B, 'F', H + 1.05, 0.7, 0.55, 'paint:#f0ede2')
    gable(B, 'F', f, -2.4, 2.4, H + 1.0, ((1.0, 0.7), (0.5, 0.45)), white, cope='paint:#f0ede2')
    side = [x for v, h in ((1.4, 2.4), (5.9, 2.0), (8.9, 2.0)) for x in row(spread(-d / 2, d / 2, 4), v, 1.8, h, kind='dh2', sill='stone:#c7bba4', lintel='stone:#c7bba4')]
    for s in 'RL':
        B.facade(s, r, -d / 2, d / 2, 0, H + 1.0, B.wall, side)
        B.sbox(s, r, *((-d / 2, -d / 2 + 0.9) if s == 'R' else (d / 2 - 0.9, d / 2)), 0, H + 1.0, 0, 0.06, white)
    B.facade('B', f, -r, r, 0, H + 1.0, B.wall, [x for v in (5.9, 8.9) for x in row(spread(-r, r, 4), v, 2.0, 2.0, kind='dh2', sill='stone:#c7bba4')] + [rollup(-3, 3.6, 3.4), door(3.5)])
    penthouse(B, 3.8, 3.0, 4.2, 4.6, H, 3.2, 'brick:#a98f74')
    return B


def sawtooth():
    """A low factory: brick walls, and over them four teeth of glass turned away from the sun."""
    w, d, H, T = 28.0, 20.0, 5.6, 2.8
    B = Building(w, d, 'brick:#9d5b47', 'stone:#c2b7a2', frame='metal:#54655c')
    f, r, n, roof = d / 2, w / 2, 4, 'corr:#8b8f8c'
    for s, b, q in (('F', f, r), ('R', r, f), ('B', f, r), ('L', r, f)):
        B.poly([at(s, -q, 0, 0, b), at(s, q, 0, 0, b), at(s, q, H, 0, b), at(s, -q, H, 0, b)], B.wall, lo=True, hi=False)
    for k in range(n):   # a tooth: glass on its right, its roof sloping down to the left
        x0, x1 = -r + w * k / n, -r + w * (k + 1) / n
        B.poly([(x0, -f, H), (x1, -f, H), (x1, -f, H + T)], B.wall, lo=True)
        B.poly([(x1, f, H), (x0, f, H), (x1, f, H + T)], B.wall, lo=True)
        B.poly([(x0, -f, H), (x1, -f, H + T), (x1, f, H + T), (x0, f, H)], roof, lo=True)
        B.poly([(x1, -f, H), (x1, f, H), (x1, f, H + T), (x1, -f, H + T)], 'glass', lo=True)
        for j in range(17):
            y = -f + d * j / 16
            B.box(x1 - 0.02, x1 + 0.06, y - 0.05, y + 0.05, H, H + T, B.frame, skip='TU')
        for z in (H + 0.05, H + T * 0.35, H + T * 0.68, H + T - 0.12):
            B.box(x1 - 0.02, x1 + 0.07, -f, f, z, z + 0.09, B.frame, skip='U')
    us = spread(-r, r, 7)
    B.facade('F', f, -r, r, 0, H, B.wall, [q for q in row(us, 1.3, 2.9, 3.0, kind='steel6', sill=B.trim, lintel=B.trim) if abs(q['u0'] + 1.45) > 1] + [rollup(0, 3.6, 3.9, 'paint:#3f5a50', lights=True)])
    B.facade('B', f, -r, r, 0, H, B.wall, row(us[:5], 1.3, 2.9, 3.0, kind='steel6', sill=B.trim, lintel=B.trim) + [rollup(us[5], 3.4, 3.6), door(us[6], light=False)])
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H, B.wall, row(spread(-f, f, 5), 1.3, 2.9, 3.0, kind='steel6', sill=B.trim, lintel=B.trim))
    for k in range(8):
        u = -r + w * k / 7
        B.sbox('F', f, max(-r, u - 0.3), min(r, u + 0.3), 0, H, 0, 0.15, B.wall)
    band(B, 'FBRL', H - 0.25, 0.25, 0.1)
    B.sbox('F', f, -5.0, 5.0, 4.45, 5.15, 0.0, 0.2, 'paint:#e6dfca')
    B.text('F', f, 0, 4.8, 0.52, 'LAKE STREET TOOL & DIE', 'plain:#2f3a36', 0.23, 9.4)
    return B


def glass_store():
    """A new shop three storeys high: a white frame, glass between, a thin roof out over the street."""
    w, d, H = 20.0, 16.0, 11.2
    white, dark = 'metal:#e8eaea', 'metal:#2f3437'
    B = Building(w, d, 'panel:#8f9698', white, frame=dark)
    shell(B, H, par=0.5, cope=white, roof='roof:#a9aaa6')
    f, r = d / 2, w / 2

    def wall_of_glass(s, b, q):
        cols, W = max(4, round(2 * q / 1.6)), 2 * q - 0.9
        wins = []
        for i, (v, h) in enumerate(((0.12, 3.75), (4.35, 2.95), (7.85, 2.95))):
            x = win(0, v, W, h, depth=0.35, glass='shop' if i == 0 else 'glass')

            def fill(B, s, b, o, i=i, x=x):
                B.panes(s, b, x, [k / cols for k in range(1, cols)], (0.78,) if i else (), mat=dark, glass='shop' if i == 0 else 'glass', bars=0.06)
            x['fill'] = fill
            wins.append(x)
        B.facade(s, b, -q, q, 0, H + 0.5, white, wins)
        for k in range(1, cols):
            u = -W / 2 + W * k / cols
            B.sbox(s, b, u - 0.035, u + 0.035, 4.3, 10.85, -0.3, 0.12, white)

    wall_of_glass('F', f, r)
    B.sbox('F', f, -1.0, 1.0, 0.0, 2.7, -0.3, -0.1, dark)
    B.quad('F', f, -0.85, 0.85, 0.1, 2.5, -0.09, 'shop')
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.5, B.wall, [win(-3.6 if s == 'R' else 3.6, 0.6, 7.0, 10.0, kind='strip', depth=0.3)] + row([4.2 if s == 'R' else -4.2], 8.2, 4.5, 1.4, kind='strip', depth=0.2))
    B.facade('B', f, -r, r, 0, H + 0.5, B.wall, [rollup(-5, 3.6, 3.6), door(0, light=False)] + row([-6, 0, 6], 8.2, 4.0, 1.4, kind='strip', depth=0.2))
    B.box(-r - 0.4, r + 0.4, -f - 2.2, -f + 1.0, H + 0.5, H + 0.85, white, lo=True, under=True)
    B.box(-r, r, -f - 0.02, -f + 0.02, H + 0.5, H + 0.52, white)
    B.sbox('F', f, -3.6, 3.6, 3.95, 4.3, 0.0, 0.25, dark)
    B.text('F', f, 5.8, 9.0, 1.3, 'STUDIO', 'plain:#f7f7f4', 0.16, 6.0)
    penthouse(B, 3.0, 3.0, 8.0, 5.0, H, 2.4, 'corr:#b5babb', roof='roof:#a9aaa6')
    return B


def greystone_shop():
    """A narrow greystone, 1895: a shop, and over it two floors with a bay that stands out over the pavement."""
    w, d, H = 9.5, 9.5, 11.0
    B = Building(w, d, 'stone:#b9b2a3', 'stone:#cfc8b8', frame='paint:#4a3b30')
    shell(B, H, par=0.9, cope='stone:#cfc8b8')
    f, r, red, side_brick = d / 2, w / 2, 'paint:#6a2b2b', 'brick:#bd9468'
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, [shop(-4.2, 1.7, 3.1, red, door=0.8), door(3.35, 1.2, 2.7, 'paint:#3b2a22')] + row([3.3], 4.7, 1.2, 2.3, arch=0.55, hood=B.trim, sill=B.trim) + row([3.3], 8.0, 1.2, 2.1, sill=B.trim, lintel=B.trim))
    fascia(B, 'F', f, -4.4, 1.9, 3.2, 0.7, red, 'BOOKS', 'plain:#efe3c4')
    u, bw, o = -1.25, 5.0, 1.0   # the bay: a flat front and two slanting sides
    z0, z1 = 4.2, H + 0.3
    P = [(u - bw / 2, 0), (u - bw / 2 + 0.9, o), (u + bw / 2 - 0.9, o), (u + bw / 2, 0)]
    for (a, p), (c, q) in zip(P, P[1:]):
        B.poly([at('F', a, z0, p, f), at('F', c, z0, q, f), at('F', c, z1, q, f), at('F', a, z1, p, f)], B.wall, lo=True)
        for v, h in ((4.75, 2.3), (8.0, 2.1)):
            for g, m, t in ((0.78, B.trim, 0.03), (0.64, B.frame, 0.05), (0.56, 'glass', 0.07)):
                k, e = (1 - g) / 2, {0.78: 0.18, 0.64: 0.0, 0.56: -0.08}[g]
                x0, x1, y0, y1 = a + (c - a) * k, c - (c - a) * k, p + (q - p) * k, q - (q - p) * k
                B.poly([at('F', x0, v - e, y0 + t, f), at('F', x1, v - e, y1 + t, f), at('F', x1, v + h + e, y1 + t, f), at('F', x0, v + h + e, y0 + t, f)], m)
            B.poly([at('F', a + (c - a) * 0.2, v + h / 2 - 0.05, p + (q - p) * 0.2 + 0.09, f), at('F', c - (c - a) * 0.2, v + h / 2 - 0.05, q - (q - p) * 0.2 + 0.09, f), at('F', c - (c - a) * 0.2, v + h / 2 + 0.05, q - (q - p) * 0.2 + 0.09, f), at('F', a + (c - a) * 0.2, v + h / 2 + 0.05, p + (q - p) * 0.2 + 0.09, f)], B.frame)
    for z, h, t in ((z0 - 0.1, 0.3, 0.12), (7.3, 0.35, 0.08), (z1 - 0.1, 0.4, 0.18)):
        q = [(P[0][0] - t, 0), (P[1][0] - t, o + t), (P[2][0] + t, o + t), (P[3][0] + t, 0)]
        for (a, p), (c, e) in zip(q, q[1:]):
            B.poly([at('F', a, z, p, f), at('F', c, z, e, f), at('F', c, z + h, e, f), at('F', a, z + h, p, f)], B.trim, lo=z > 9)
        B.poly([at('F', a, z + h, p, f) for a, p in q], B.trim, lo=z > 9)
    cornice(B, 'F', H + 0.95, 0.8, 0.5, 'stone:#cfc8b8', brackets=0.9)
    side = [x for v, h in ((1.3, 1.6), (4.75, 1.9), (8.0, 1.8)) for x in row(spread(-f, f, 3), v, 0.95, h, sill=B.trim)]
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.9, side_brick, side)
    B.facade('B', f, -r, r, 0, H + 0.9, side_brick, [x for v in (4.75, 8.0) for x in row([-3, 0, 3], v, 1.0, 1.8, sill=B.trim)] + [door(0)])
    fire_escape(B, 'B', f, -2.4, (4.6, 7.9), w=2.8, mat='metal:#5d4a38')
    chimney(B, -3.8, 2.5, 0.7, 1.4, H, 2.0, side_brick)
    return B


def infill_flats():
    """New flats over shops: pale brick frames, dark metal between, balconies, a top floor set back."""
    w, d, H = 22.0, 16.0, 14.4
    dark, warm = 'panel:#4a4f52', 'brick:#cbb594'
    B = Building(w, d, warm, 'metal:#5a5f62', frame='metal:#26292b')
    shell(B, H, par=0.7, cope='metal:#5a5f62', roof='roof:#8d8c86')
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, 3.9, 'panel:#3f4345', [shop(-10.4, -4.2, 3.3, 'metal:#26292b', door=0.3), shop(-3.6, 2.8, 3.3, 'metal:#26292b', door=0.7), door(4.6, 1.5, 2.7, 'paint:#a8612c'), shop(6.0, 10.4, 3.3, 'metal:#26292b', door=None)])
    B.text('F', f, -7.3, 3.6, 0.36, 'COFFEE', 'plain:#f4f1e8', 0.04)
    B.text('F', f, -0.4, 3.6, 0.36, 'CYCLES', 'plain:#f4f1e8', 0.04)
    blocks = ((-r, -5.2, warm), (-5.2, 0.6, dark), (0.6, 6.4, warm), (6.4, r, dark))
    for a, c, m in blocks:
        u = (a + c) / 2
        B.facade('F', f, a, c, 3.9, H + 0.7, m, [x for v in (4.6, 8.0, 11.4) for x in (row([u], v, c - a - 1.6, 2.4, kind='chi', depth=0.35) if m == warm else row([u - 1.3], v - 0.45, 2.0, 2.75, kind='pair', depth=0.3) + row([u + 1.35], v, 1.2, 2.3, kind='slider', depth=0.2))])
        if m == dark:
            for v in (4.1, 7.5, 10.9):
                balcony(B, 'F', f, u - 0.4, 4.4, v)
        else:
            for v in (3.95, 7.35, 10.75, H + 0.35):
                B.sbox('F', f, a, c, v, v + 0.25, 0, 0.1, 'stone:#d9cfba')
    side = [x for v in (1.2, 4.6, 8.0, 11.4) for x in row([-5.4, -1.8, 1.8, 5.4], v, 1.5, 2.0, kind='slider', depth=0.2)]
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.7, warm, side)
        B.sbox(s, r, -0.3, 0.3, 0, H + 0.7, 0, 0.05, dark)
    B.facade('B', f, -r, r, 0, H + 0.7, dark, [x for v in (4.6, 8.0, 11.4) for x in row(spread(-r, r, 6), v, 1.7, 2.1, kind='slider', depth=0.2)] + [rollup(-6, 4.6, 2.9), door(2, light=False)])
    for u in (-7.3, 0, 7.3):
        for v in (4.1, 7.5, 10.9):
            balcony(B, 'B', f, u, 3.2, v, out=1.2, rail='metal:#3a3d40')
    penthouse(B, 0.5, 1.6, 13.0, 8.0, H, 3.0, dark, roof='roof:#8d8c86')
    B.quad('F', 2.4, -5.0, 6.0, H + 0.4, H + 2.6, 0.03, 'glass')
    return B


def panel_office():
    """Four floors of the sixties: aluminium bars, blue-green panels, the ground floor drawn in behind its columns."""
    w, d, H = 26.0, 16.0, 14.9
    alu, teal, buff = 'metal:#c2c6c8', 'paint:#3f8f92', 'brick:#c9b28d'
    B = Building(w, d, buff, alu, frame='metal:#aeb3b5')
    f, r, g = d / 2, w / 2, 3.6
    shell(B, H, par=0.6, cope=alu, z0=g)
    B.box(-r + 0.6, r - 0.6, -f + 1.8, f - 0.2, 0, g, 'glass', lo=True, skip='TU')
    B.poly([(-r, -f, g), (-r, f, g), (r, f, g), (r, -f, g)], 'plain:#d8d6cf', lo=True)
    for k in range(10):
        u = -r + 1.3 + (w - 2.6) * k / 9
        B.box(u - 0.04, u + 0.04, -f + 1.72, -f + 1.82, 0, g, alu, skip='TU')
    for u in spread(-r, r, 6, 0.25):
        B.box(u - 0.28, u + 0.28, -f + 0.25, -f + 0.81, 0, g, 'plain:#cfccc2', lo=True, skip='TU')
    for s, b in (('F', f), ('B', f)):
        B.quad(s, b, -r, r, g, H + 0.6, -0.12, 'plain:#9aa0a2')
        for i in range(3):
            v = g + 0.35 + i * 3.7
            B.quad(s, b, -r + 0.3, r - 0.3, v, v + 1.25, 0.0, teal)
            B.quad(s, b, -r + 0.3, r - 0.3, v + 1.25, v + 3.5, -0.06, 'glass')
            B.sbox(s, b, -r, r, v + 1.2, v + 1.32, 0, 0.09, alu)
            B.sbox(s, b, -r, r, v + 3.46, v + 3.7, -0.05, 0.1, alu)
        for k in range(19):
            u = -r + 0.3 + (w - 0.6) * k / 18
            B.sbox(s, b, u - 0.05, u + 0.05, g, H + 0.4, -0.05, 0.2, alu)
        B.sbox(s, b, -r, r, H + 0.1, H + 0.6, 0, 0.22, alu)
        B.sbox(s, b, -r, r, g, g + 0.35, 0, 0.22, alu)
    for s in 'RL':
        B.facade(s, r, -f, f, g, H + 0.6, buff, [x for i in range(3) for x in row([0], g + 1.3 + i * 3.7, 1.6, 2.2, kind='pair', depth=0.2)])
    B.sbox('F', f, 6.0, 12.4, g + 0.02, g + 0.36, 0.2, 0.3, teal)
    B.text('F', f, -8.4, H + 0.34, 0.42, 'LAKE STATES INSURANCE', 'plain:#30383a', 0.25, 7.5)
    penthouse(B, 4.0, 2.0, 8.0, 5.0, H, 2.8, 'corr:#8f9698')
    return B


def printers_loft():
    """Six floors of printers and binders, 1905: dark brick piers, wide steel windows, arches along the top, a tank on the roof."""
    w, d, H = 26.0, 20.0, 23.4
    B = Building(w, d, 'brick:#7d4335', 'stone:#c3b393', frame='metal:#46423c')
    shell(B, H, par=1.0)
    f, r = d / 2, w / 2

    def floors(q, n, front):
        us, wins, width = spread(-q, q, n), [], 2 * q / n - 1.3
        for i in range(1, 6):
            top = i == 5
            wins += row(us, 4.9 + (i - 1) * 3.65, width, 2.75, kind='steel6', depth=0.35, arch=1.1 if top else 0, hood=B.trim if top else None, sill=B.trim)
        return us, wins, width

    us, wins, W = floors(r, 5, True)
    names = ('paint:#2e3f36', 'paint:#2e3f36', 'paint:#2e3f36')
    ground = [shop(us[i] - W / 2, us[i] + W / 2, 3.5, names[i // 2], door=0.5) for i in (0, 1, 3, 4)] + [door(us[2], 2.2, 3.2, 'paint:#3b2c22')]
    B.facade('F', f, -r, r, 0, H + 1.0, B.wall, ground + wins)
    for k in range(6):
        u = -r + w * k / 5
        B.sbox('F', f, max(-r, u - 0.45), min(r, u + 0.45), 0, 19.0, 0, 0.22, B.wall)
        B.sbox('F', f, max(-r, u - 0.55), min(r, u + 0.55), 18.7, 19.1, 0, 0.32, B.trim)
    B.sbox('F', f, -r, r, 3.75, 4.35, 0, 0.18, B.trim)
    B.text('F', f, 0, 4.05, 0.42, 'PRINTING HOUSE', 'plain:#3a2a20', 0.2, 5.0)
    band(B, 'FRL', 19.05, 0.25, 0.14)
    for s in 'RL':
        us, wins, W = floors(f, 4, False)
        B.facade(s, r, -f, f, 0, H + 1.0, B.wall, wins + row(us, 1.2, W, 2.2, kind='steel6', depth=0.3, sill=B.trim))
    us, wins, W = floors(r, 5, False)
    B.facade('B', f, -r, r, 0, H + 1.0, B.wall, wins + [rollup(us[1], 3.4, 3.4), rollup(us[3], 3.4, 3.4)])
    fire_escape(B, 'B', f, 0, (4.7, 8.35, 12.0, 15.65, 19.3), w=3.6)
    cornice(B, 'F', H + 1.05, 1.0, 0.7, brackets=1.3)
    penthouse(B, -7.0, 3.0, 5.0, 5.0, H, 3.4, 'brick:#7d4335')
    water_tank(B, 5.5, 3.5, H, r=1.8, h=3.4, legs=2.2)
    return B


def romanesque():
    """Red sandstone, 1888: a row of great arches on the street, arcades over them, a round tower on the corner."""
    w, d, H = 22.0, 18.0, 18.6
    red, pale = 'stone:#a4604a', 'stone:#c08a6c'
    B = Building(w, d, red, pale, frame='paint:#3d2a22', same_sides=False)
    shell(B, H, par=0.9, cope=pale)
    f, r = d / 2, w / 2
    us = spread(-r + 2.6, r, 4)
    big = [win(u, 0.5, 3.5, 4.6, kind='steel', depth=0.7, arch=1.75, hood=pale) for u in us]
    big[1] = dict(big[1], fill=lambda B, s, b, W: (B.panes(s, b, W, (0.5,), (0.6,), glass='shop'), B.sbox(s, b, W['u0'], W['u1'], 0.0, 0.5, -0.7, -0.1, pale)))

    def upper(vs, q):
        wins = []
        for u in vs:
            for v, h, a in ((6.6, 2.3, 0), (9.7, 2.3, 0), (12.8, 2.7, 0.7)):
                wins += row([u - 1.05, u + 1.05], v, 1.5, h, kind='dh', depth=0.35, arch=a, hood=pale if a else None, sill=pale if not a else None)
            wins += row([u - 1.5, u, u + 1.5], 16.4, 1.0, 1.5, kind='dh', depth=0.3, sill=pale)
        return wins

    B.facade('F', f, -r, r, 0, H + 0.9, red, big + upper(us, r))
    B.text('F', f, us[2] - 2.5, 5.85, 0.5, 'EXCHANGE BUILDING', 'plain:#4b261b', 0.1, 8.0)
    ls = spread(-f, f - 2.6, 3)
    B.facade('L', r, -f, f, 0, H + 0.9, red, [win(u, 0.5, 3.4, 4.6, kind='steel', depth=0.7, arch=1.7, hood=pale) for u in ls] + upper(ls, f))
    for s, b, q in (('F', f, r), ('L', r, f)):
        for z, h in ((5.5, 0.35), (15.9, 0.35)):
            B.sbox(s, b, -q, q, z, z + h, 0, 0.2, pale)
    rs = spread(-f, f, 4)
    B.facade('R', r, -f, f, 0, H + 0.9, 'brick:#a9775c', [x for v in (1.4, 6.6, 9.7, 12.8, 15.9) for x in row(rs, v, 1.2, 2.0, sill=pale)])
    B.facade('B', f, -r, r, 0, H + 0.9, 'brick:#a9775c', [x for v in (6.6, 9.7, 12.8, 15.9) for x in row(spread(-r, r, 6), v, 1.2, 2.0, sill=pale)] + [rollup(-5, 3.0, 3.2), door(1)])
    x, y, tr = -r + 1.3, -f + 1.3, 2.6
    ring(B, x, y, tr, 0, H + 1.8, 12, red, ((1.4, 2.6), (6.6, 2.3), (9.7, 2.3), (12.8, 2.5), (16.6, 1.8)), trim=pale)
    for z, h in ((0, 0.7), (5.5, 0.4), (15.9, 0.4), (H + 1.5, 0.4)):
        B.prism(x, y, tr + 0.2, z, z + h, 12, pale)
    B.prism(x, y, tr + 0.35, H + 1.9, H + 6.4, 12, 'roof:#5a4a44', lo=True, r1=0.0)
    cornice(B, 'FL', H + 0.95, 0.9, 0.5, pale, brackets=0.7)
    penthouse(B, 4.0, 3.0, 6.0, 5.0, H, 2.8, 'brick:#a9775c')
    return B


def brutalist():
    """Precast concrete, 1971: rows of deep hooded windows, a heavy top, the ground floor behind a line of columns."""
    w, d, H = 30.0, 22.0, 21.4
    pale, grey = 'panel:#b3ab9c', 'plain:#9a9385'
    B = Building(w, d, pale, 'plain:#aaa292', frame='metal:#2d2a27')
    f, r, g = d / 2, w / 2, 4.6
    shell(B, H, par=1.2, z0=g, cope='plain:#aaa292')
    B.box(-r + 2.2, r - 2.2, -f + 2.2, f - 2.2, 0, g, 'glass', lo=True, skip='TU')
    B.poly([(-r, -f, g), (-r, f, g), (r, f, g), (r, -f, g)], grey, lo=True)
    for s, b, q, n in (('F', f, r, 10), ('B', f, r, 10), ('R', r, f, 7), ('L', r, f, 7)):
        us, W = spread(-q, q, n), 2 * q / n
        wins = [x for i in range(4) for x in row(us, g + 1.0 + i * 3.55, W - 0.9, 2.0, kind='one', depth=0.75)]
        B.facade(s, b, -q, q, g, H + 1.2, pale, wins)
        for i in range(4):   # hoods and sills that slope back into the wall
            v = g + 1.0 + i * 3.55
            for u in us:
                h = W / 2 - 0.45
                B.poly([at(s, u - h, v - 0.45, 0.02, b), at(s, u + h, v - 0.45, 0.02, b), at(s, u + h, v, -0.5, b), at(s, u - h, v, -0.5, b)], grey)
                B.sbox(s, b, u - h - 0.12, u + h + 0.12, v + 2.0, v + 2.3, 0, 0.3, 'plain:#aaa292')
        for k in range(n + 1):
            u = -q + 2 * q * k / n
            B.sbox(s, b, max(-q, u - 0.16), min(q, u + 0.16), g + 0.3, g + 14.6, 0, 0.32, 'plain:#b6ae9f')
        B.sbox(s, b, -q, q, H - 1.4, H + 1.2, 0, 0.45, pale, lo=True, under=True)
        B.sbox(s, b, -q, q, g - 0.05, g + 0.45, 0, 0.35, 'plain:#aaa292')
        m = 6 if s in 'FB' else 4
        for k in range(m):
            u = -q + 1.3 + (2 * q - 2.6) * k / (m - 1)
            B.sbox(s, b, u - 0.5, u + 0.5, 0, g, -1.3, -0.3, 'plain:#a59d8d', lo=s in 'FB', skip='TU')
    for k in range(14):
        u = -r + 2.6 + (w - 5.2) * k / 13
        B.box(u - 0.05, u + 0.05, -f + 2.1, -f + 2.2, 0, g, B.frame, skip='TU')
    B.text('F', f, 0, H - 0.05, 0.8, 'CIVIC SERVICES CENTER', 'plain:#4a453d', 0.48, 15.0)
    penthouse(B, -4.0, 2.0, 11.0, 8.0, H, 3.4, 'corr:#8e887b', roof='roof:#77746c')
    return B


ALL = {k: v for k, v in list(globals().items()) if callable(v) and getattr(v, '__module__', '') == __name__}
