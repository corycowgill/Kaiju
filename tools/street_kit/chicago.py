"""Chicago's street buildings, in metres. One function each; ALL is what build.py makes."""
from kit import *
from newyork import flats as _flats, loft as _loft   # (an apartment house and a loft building are put together the same way in both)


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


# ------------------------------------------------------------------ what the city's own footprints said was missing: the houses
# and flats of one to three floors (before 1900, and the town houses of the 1980s and 90s), and the blocks of eight to twelve
def gabled(B, z, h, roof='roof:#4c4a48', wall=None, w=None, d=None, x=0.0, over=0.35, t=0.18):
    """A pitched roof with its gable to the street, and the gables' walls."""
    w, d, wall = w or B.w, d or B.d, wall or B.wall
    f, e = d / 2, w / 2
    for s in (-1, 1):
        q = [(x + s * (e + over), -f - over, z - over * h / e), (x + s * (e + over), f + over, z - over * h / e), (x, f + over, z + h), (x, -f - over, z + h)]
        B.poly(q if s > 0 else q[::-1], roof, lo=True)
        q = [(a, b, c - t) for a, b, c in q]
        B.poly(q[::-1] if s > 0 else q, 'paint:#d8d2c4', lo=True, own=True)
        q = [(x + s * (e + over), -f - over - 0.02, z - over * h / e - t), (x + s * (e + over), -f - over - 0.02, z - over * h / e), (x, -f - over - 0.02, z + h), (x, -f - over - 0.02, z + h - t)]
        B.poly(q if s < 0 else q[::-1], B.trim)
    B.poly([(x - e, -f, z), (x + e, -f, z), (x, -f, z + h)], wall, lo=True)
    B.poly([(x + e, f, z), (x - e, f, z), (x, f, z + h)], wall, lo=True)


def walls(B, z, w=None, d=None, x=0.0):
    """The light model's four walls, for a house whose roof is not a shell()'s."""
    w, d = w or B.w, d or B.d
    P = ((x - w / 2, -d / 2), (x + w / 2, -d / 2), (x + w / 2, d / 2), (x - w / 2, d / 2))
    for k in range(4):
        p, q = P[k], P[(k + 1) % 4]
        B.poly([p + (0,), q + (0,), q + (z,), p + (z,)], B.wall, lo=True, hi=False)


def back_porches(B, u, w, floors, out=2.2, wood='paint:#8a7a66'):
    """Chicago's grey wooden porches and stairs up the back. floors: the heights of their decks."""
    b = B.d / 2
    for i, z in enumerate(floors):
        B.sbox('B', b, u - w / 2, u + w / 2, z - 0.15, z, 0, out, wood, lo=True, under=True, own=True)
        B.sbox('B', b, u - w / 2, u + w / 2, z + 0.9, z + 1.0, out - 0.08, out, wood)
        for k in range(int(w / 0.2)):
            x = u - w / 2 + 0.1 + k * 0.2
            B.sbox('B', b, x - 0.02, x + 0.02, z, z + 0.9, out - 0.06, out - 0.02, wood)
        z0 = floors[i - 1] if i else 0.0
        for k in range(12):
            t = (k + 0.5) / 12
            x = u - w * 0.36 + w * 0.72 * (t if i % 2 else 1 - t)
            B.sbox('B', b, x - 0.16, x + 0.16, z0 + (z - z0) * t - 0.03, z0 + (z - z0) * t + 0.03, 0.9, 1.9, wood)
    for e in (-1, 0, 1):
        x = u + e * (w / 2 - 0.08)
        B.sbox('B', b, x - 0.08, x + 0.08, 0, floors[-1] + 1.0, out - 0.16, out, wood, lo=e != 0)


def two_flat_front(B, u0, u1, floors, wall, trim, top, side=1, bay_w=3.4, stoop_h=1.0):
    """The front of a Chicago flat: a bay on one side, the door up a few steps on the other. floors: sills."""
    f, m = B.d / 2, (u0 + u1) / 2
    bu, du = m + side * (u1 - u0) * 0.2, m - side * (u1 - u0) * 0.27
    wins = [porch(B, 'F', f, du, stoop_h, 1.1, 2.5, trim, 'slab', 'paint:#3b2a20')]
    for v in floors[1:]:
        wins += hooded(B, 'F', f, [du], v, 1.0, 1.8, 'slab', trim)
    wins += row([bu - 0.8, bu + 0.8], 0.25, 0.8, 0.55, depth=0.12)
    B.facade('F', f, u0, u1, 0, top, wall, wins)
    stoop(B, du, stoop_h, 'stone:#a9a294', w=1.5, run=stoop_h * 1.3, land=0.7)
    bay_front(B, 'F', f, bu, bay_w, stoop_h - 0.1, floors[-1] + 2.3, 0.9, wall, floors, trim=trim, win_h=1.75)


def hot_dog_stand():
    w, d, H = 9.0, 8.0, 3.7
    yellow, red = 'paint:#e6b422', 'paint:#c02a20'
    B = Building(w, d, 'paint:#f0ece0', red)
    shell(B, H, par=0.5, cope=red)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.5, B.wall, [win(-2.1, 1.0, 3.8, 1.6, kind='pair', depth=0.15, glass='shop'), door(1.3, 1.0, 2.4, red), win(3.2, 1.0, 1.7, 1.6, kind='one', depth=0.15, glass='shop')])
    for s, b, q in (('F', f, r), ('R', r, f), ('L', r, f)):
        for k in range(int(2 * q / 0.5)):
            u = -q + 0.25 + k * 0.5
            B.sbox(s, b, u - 0.25, u + 0.25, 0.15 + 0.35 * (k % 2), 0.5 + 0.35 * (k % 2), 0, 0.03, red)
    B.sbox('F', f, -r, r, 3.0, 4.2, 0, 0.35, yellow, lo=True)
    B.text('F', f, 0, 3.6, 0.8, 'HOT DOGS', 'plain:#b3261e', 0.38, 6.6)
    awning(B, 'F', f, -4.1, -0.1, 2.95, red, out=1.2, drop=0.6, stripe='paint:#f4efe2')
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.5, B.wall, [win(1.5 if s == 'L' else -1.5, 1.0, 2.2, 1.5, kind='one', depth=0.15, glass='shop')])
    B.facade('B', f, -r, r, 0, H + 0.5, B.wall, [door(-2, light=False)])
    B.sbox('F', f, -1.9, 1.9, H + 0.6, H + 1.35, -0.9, -0.5, 'paint:#b5542c', lo=True)   # the sausage on the roof
    B.sbox('F', f, -1.6, 1.6, H + 0.5, H + 1.1, -0.5, -0.35, 'paint:#dba45a', lo=True)
    B.box(1.5, 3.2, 0.5, 2.0, H, H + 1.2, 'metal:#a9adaf', lo=True, own=True)
    return B


def gas_station():
    w, d, H = 16.0, 14.0, 3.6
    blue = 'paint:#1f4f8c'
    B = Building(w, d, 'paint:#eceae2', blue)
    f, r, shop_d = d / 2, w / 2, 5.5
    y = f - shop_d / 2
    shell(B, H, par=0.4, w=11.0, d=shop_d, x=-2.0, y=y, cope=blue)
    b = -(y - shop_d / 2)
    B.facade('F', b, -7.5, 3.5, 0, H + 0.4, B.wall, [shop(-7.2, -2.6, 2.7, 'metal:#aeb3b5', door=0.8), rollup(-0.6, 3.0, 2.9, 'paint:#dfe2e0', lights=True), door(2.4, 1.0, 2.3, blue, light=False)])
    B.sbox('F', b, -7.5, 3.5, 2.95, 3.6, 0, 0.12, blue)
    B.text('F', b, -4.8, 3.27, 0.42, 'SNACKS  COFFEE', 'plain:#ffffff', 0.14, 4.4)
    for s, bb in (('R', 3.5), ('L', 7.5)):
        m = y if s == 'R' else -y
        B.facade(s, bb, m - shop_d / 2, m + shop_d / 2, 0, H + 0.4, B.wall, row([m], 1.6, 1.4, 0.8, kind='slider', depth=0.1))
    B.facade('B', f, -3.5, 7.5, 0, H + 0.4, B.wall, [door(2, light=False)])
    B.box(-r, r, -f, -f + 6.6, 4.6, 5.5, 'paint:#f4f2ec', lo=True, under=True)   # the canopy over the pumps
    for s, bb, u0, u1 in (('F', f, -r, r), ('R', r, -f, -f + 6.6), ('L', r, f - 6.6, f)):
        B.sbox(s, bb, u0, u1, 4.75, 5.35, 0, 0.03, blue)
    B.text('F', f, -4.8, 5.05, 0.46, 'LAKE OIL', 'plain:#ffffff', 0.05, 5)
    for x in (-4.5, 4.5):
        B.box(x - 0.2, x + 0.2, -f + 3.1, -f + 3.5, 0, 4.6, 'metal:#c9cccb', lo=True, skip='TU')
        B.box(x - 1.7, x + 1.7, -f + 2.7, -f + 3.9, 0, 0.2, 'plain:#b9b5aa', lo=True)
        for e in (-1.0, 1.0):
            B.box(x + e - 0.45, x + e + 0.45, -f + 3.0, -f + 3.6, 0.2, 1.9, 'paint:#e9e9e6', lo=True, own=True)
            B.box(x + e - 0.3, x + e + 0.3, -f + 2.98, -f + 3.0, 1.15, 1.65, 'glass')
    return B


def bow_truss_garage():
    """The bow-truss garage: a low brick front, and behind it a roof like a barrel."""
    w, d, H, rise = 15.0, 22.0, 4.6, 2.4
    B = Building(w, d, 'brick:#a9573f', 'stone:#cfc3a8', frame='metal:#3d4a44')
    f, r, n = d / 2, w / 2, 8
    walls(B, H)
    P = [(-r + w * k / n, H + rise * math.sin(math.pi * k / n)) for k in range(n + 1)]
    for (a, z), (c, y) in zip(P, P[1:]):
        B.poly([(a, -f + 0.4, z), (c, -f + 0.4, y), (c, f, y), (a, f, z)], 'roof:#5a5956', lo=True)
    B.poly([(a, f, z) for a, z in P], B.wall, lo=True)
    B.facade('F', f, -r, r, 0, 6.2, B.wall, [rollup(-3.4, 4.6, 3.7, 'paint:#365046', lights=True), rollup(2.2, 3.6, 3.7, 'paint:#365046', lights=True), door(5.8, 1.1, 2.4, 'paint:#365046')])
    B.box(-r, r, -f, -f + 0.4, H, 6.2, B.wall, lo=True, top=B.trim)
    gable(B, 'F', f, -r, r, 6.2, ((0.66, 0.5), (0.36, 0.5)), B.wall)
    B.sbox('F', f, -4.2, 4.2, 4.6, 5.5, 0, 0.12, 'plain:#e7dfc9')
    B.text('F', f, 0, 5.05, 0.55, 'CARTAGE & STORAGE', 'plain:#33302c', 0.14, 7.6)
    for u in (-5.9, 5.9):
        B.sbox('F', f, u - 0.35, u + 0.35, 5.2, 5.9, 0, 0.06, B.trim)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H, B.wall, row(spread(-f, f, 6), 1.7, 2.2, 1.9, kind='steel6', depth=0.14, sill=B.trim))
    B.facade('B', f, -r, r, 0, H, B.wall, [rollup(0, 4.0, 3.6)] + row([-5, 5], 1.7, 2.0, 1.9, kind='steel', depth=0.14, sill=B.trim))
    return B


def coach_house():
    w, d, H = 7.6, 7.0, 5.2
    B = Building(w, d, 'brick:#b06b4c', 'paint:#e6dfce', frame='paint:#efeadd')
    f, r = d / 2, w / 2
    walls(B, H)
    B.facade('F', f, -r, r, 0, H, B.wall, [rollup(-1.2, 3.4, 2.4, 'paint:#4a5f52', lights=True), door(2.5, 1.0, 2.2, 'paint:#4a5f52')] + hooded(B, 'F', f, (-2.0, 1.8), 3.3, 1.0, 1.4, 'keys', B.trim))
    gabled(B, H, 1.9)
    B.quad('F', f, -0.4, 0.4, H + 0.3, H + 1.0, 0.04, 'glass')
    for s, b, q in (('R', r, f), ('L', r, f), ('B', f, r)):
        B.facade(s, b, -q, q, 0, H, B.wall, row((-1.6, 1.6), 3.2, 0.9, 1.3, sill=B.trim))
    chimney(B, 2.2, 1.0, 0.6, 0.6, H + 0.4, 2.2, B.wall)
    return B


def workers_cottages():
    """Two workers' cottages of the 1880s, a floor and a half on a high basement, gables to the street."""
    B = Building(15.2, 12.5, 'clap:#d8d3c2', 'paint:#f1ede1', frame='paint:#f1ede1', same_sides=False)
    f, wh, H = B.d / 2, 7.0, 4.6
    for i, (wall, dm, roof) in enumerate((('clap:#7f98a3', 'paint:#7a2a24', 'roof:#4c4a48'), ('brick:#a35540', 'paint:#23402f', 'roof:#5a4a40'))):
        x = -4.1 + i * 8.2
        walls(B, H, w=wh, x=x)
        us = (x - 2.3, x, x + 2.3)
        B.facade('F', f, x - wh / 2, x + wh / 2, 0, H, wall, [porch(B, 'F', f, us[0], 1.2, 1.05, 2.4, B.trim, 'pediment' if i else 'slab', dm)] + hooded(B, 'F', f, us[1:], 1.7, 1.0, 1.9, 'curve' if i else 'slab', B.trim) + row(us[1:], 0.3, 0.9, 0.55, depth=0.1))
        stoop(B, us[0], 1.2, 'paint:#8c8474', run=1.6, land=0.8)
        gabled(B, H, 3.2, roof=roof, wall=wall, w=wh, x=x)
        for u in (x - 0.7, x + 0.7):
            B.quad('F', f, u - 0.42, u + 0.42, H + 0.4, H + 1.7, 0.05, 'glass')
            for e in (-0.46, 0, 0.46):
                B.sbox('F', f, u + e - 0.04, u + e + 0.04, H + 0.35, H + 1.75, 0, 0.08, B.trim)
        if not i:   # fish scales in the gable
            for k in range(5):
                B.sbox('F', f, x - 1.4 + k * 0.28, x + 1.4 - k * 0.28, H + 1.95 + k * 0.2, H + 2.1 + k * 0.2, 0, 0.05, 'paint:#5f7884')
        for s, b in (('R', x + wh / 2), ('L', -(x - wh / 2))):
            B.facade(s, b, -f, f, 0, H, wall, row((-3.4, 0.4, 3.6), 1.8, 0.9, 1.6, sill=B.trim))
        B.facade('B', f, -(x + wh / 2), -(x - wh / 2), 0, H, wall, row((-x - 1.8, -x + 1.6), 1.8, 0.9, 1.6, sill=B.trim))
        chimney(B, x + 1.0, 2.0, 0.6, 0.6, H + 1.6, 2.4, 'brick:#8d4f3c')
    return B


def frame_two_flat():
    """Wooden flats with an open porch on each floor."""
    w, d, H = 7.8, 13.0, 7.6
    B = Building(w, d, 'clap:#c9b98a', 'paint:#f3efe3', frame='paint:#f3efe3')
    f, r = d / 2, w / 2
    walls(B, H)
    B.facade('F', f, -r, r, 0, H, B.wall, [door(-2.5, 1.0, 3.4, 'paint:#5a2a24'), door(-1.2, 0.9, 3.4, 'paint:#5a2a24')] + row([1.7], 1.6, 2.4, 1.8, kind='pair', sill=B.trim, lintel=B.trim) + row((-2.0, 1.7), 4.9, 1.5, 1.7, kind='dh', sill=B.trim, lintel=B.trim))
    gabled(B, H, 2.9)
    B.quad('F', f, -0.75, 0.75, H + 0.4, H + 1.6, 0.05, 'glass')
    B.sbox('F', f, -0.05, 0.05, H + 0.4, H + 1.6, 0, 0.09, B.trim)
    for z, h in ((0.9, 3.2), (4.3, 2.4)):   # the porches
        B.sbox('F', f, -r, r, z - 0.2, z, 0, 2.0, 'paint:#8b8676', lo=True, under=True, own=True)
        for u in (-r + 0.15, 0, r - 0.15):
            B.sbox('F', f, u - 0.11, u + 0.11, z, z + h, 1.75, 1.97, B.trim, lo=True)
        for k in range(34):
            u = -r + 0.2 + k * (w - 0.4) / 33
            B.sbox('F', f, u - 0.03, u + 0.03, z, z + 0.8, 1.84, 1.9, B.trim)
        B.sbox('F', f, -r, r, z + 0.8, z + 0.9, 1.8, 1.96, B.trim)
    B.poly([at('F', -r - 0.2, 6.9, 2.2, f), at('F', r + 0.2, 6.9, 2.2, f), at('F', r + 0.2, 7.5, 0, f), at('F', -r - 0.2, 7.5, 0, f)], 'roof:#4c4a48', lo=True, own=True)
    B.sbox('F', f, -r - 0.1, r + 0.1, 6.7, 6.95, 1.9, 2.15, B.trim, lo=True)
    side = [x for v, h in ((1.6, 1.7), (4.9, 1.6)) for x in row((-4.4, -1.2, 2.0, 5.0), v, 0.95, h, sill=B.trim, lintel=B.trim)]
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H, B.wall, side)
    B.facade('B', f, -r, r, 0, H, B.wall, row((-2, 2), 1.6, 0.95, 1.6, sill=B.trim) + row((-2, 2), 4.9, 0.95, 1.6, sill=B.trim))
    back_porches(B, 0, 4.2, (0.9, 4.3))
    return B


def brick_two_flats():
    """The two-flat, 1910: a bay, a flat roof, a stone shield under it. Two of them, not quite alike."""
    H = 8.4
    B = Building(16.0, 13.5, 'brick:#a65b43', 'stone:#cfc6b2', frame='paint:#3a2e26')
    shell(B, H, par=0.9)
    f = B.d / 2
    for i, wall in enumerate(('brick:#9c4d3b', 'brick:#c19a68')):
        u0 = -8.0 + i * 8.0
        two_flat_front(B, u0, u0 + 8.0, (1.9, 5.3), wall, B.trim, H + 0.9, side=1 if i else -1)
        gable(B, 'F', f, u0 + 2.2, u0 + 5.8, H + 0.9, ((1.0, 0.45),), wall)
        B.sbox('F', f, u0 + 3.6, u0 + 4.4, H + 0.1, H + 1.0, 0, 0.08, B.trim)
    B.sbox('F', f, -0.05, 0.05, 0, H, 0, 0.04, 'plain:#4a3028')
    cornice(B, 'F', H + 0.3, 0.45, 0.3)
    plain_sides(B, H + 0.9, (1.6, 5.2), 'brick:#b8875f', B.trim, n=4, back=6)
    for u in (-4.0, 4.0):
        back_porches(B, u, 4.4, (1.0, 4.4))
    chimney(B, -0.6, 2.0, 0.8, 1.2, H, 1.8, 'brick:#b8875f')
    return B


def storefront_flat():
    """A shop with a flat over it behind a bay of pressed tin, painted."""
    w, d, H = 7.6, 14.0, 8.0
    tin = 'paint:#4f7f78'
    B = Building(w, d, 'brick:#8f4938', tin, frame='paint:#ece5d2')
    shell(B, H, par=0.7)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.7, B.wall, [shop(-3.6, 1.9, 3.1, tin, door=0.8), door(2.9, 1.0, 2.6, 'paint:#6b2a24')] + hooded(B, 'F', f, [2.6], 4.9, 1.0, 1.9, 'curve', tin))
    fascia(B, 'F', f, -3.7, 2.0, 3.15, 0.6, tin, 'BARBER SHOP', 'plain:#f3e7c0')
    bay_front(B, 'F', f, -1.1, 4.2, 4.0, H + 0.4, 1.0, tin, (4.9,), trim='paint:#e6dcc0', win_h=1.95)
    cornice(B, 'F', H + 0.75, 0.9, 0.7, brackets=0.6)
    B.prism(*at('F', 3.45, 0, 0.35, f)[:2], 0.12, 1.4, 2.4, 8, 'paint:#c33a30', lo=True, own=True)   # the pole
    plain_sides(B, H + 0.7, (1.6, 5.0), 'brick:#b8875f', 'stone:#cfc6b2', n=4, back=3)
    back_porches(B, 0, 4.0, (0.9, 4.3))
    return B


def eighties_townhouses():
    """Dearborn Park, 1982: brown brick, a garage under each, sloping roofs all one way."""
    n, wh, d, H = 4, 5.6, 11.0, 7.0
    B = Building(n * wh, d, 'brick:#a87a5c', 'plain:#d5cdbd', frame='metal:#4a3f36')
    f, r, rise = d / 2, n * wh / 2, 2.2
    doors = ('paint:#7a2f28', 'paint:#2c4a5c', 'paint:#3f5a3a', 'paint:#5a3a2a')
    for i in range(n):
        x = -r + (i + 0.5) * wh
        z = H + (0.5 if i % 2 else 0)
        P = ((x - wh / 2, -f), (x + wh / 2, -f), (x + wh / 2, f), (x - wh / 2, f))
        B.poly([P[0] + (0,), P[1] + (0,), P[1] + (z,), P[0] + (z,)], B.wall, lo=True, hi=False)
        B.poly([P[2] + (0,), P[3] + (0,), P[3] + (z + rise,), P[2] + (z + rise,)], B.wall, lo=True, hi=False)
        B.poly([P[1] + (0,), P[2] + (0,), P[2] + (z + rise,), P[1] + (z,)], B.wall, lo=True)
        B.poly([P[3] + (0,), P[0] + (0,), P[0] + (z,), P[3] + (z + rise,)], B.wall, lo=True)
        B.poly([(x - wh / 2, -f - 0.3, z - 0.06), (x + wh / 2, -f - 0.3, z - 0.06), (x + wh / 2, f, z + rise), (x - wh / 2, f, z + rise)], 'roof:#5b4a40', lo=True)
        B.facade('F', f, x - wh / 2, x + wh / 2, 0, z, B.wall, [rollup(x - 1.0, 2.7, 2.3, 'paint:#8a735c'), door(x + 1.7, 1.0, 2.3, doors[i])] + row([x - 0.4], 3.5, 3.4, 1.6, kind='strip', depth=0.18) + row([x - 1.3, x + 1.3], 5.8, 1.3, 0.85, kind='slider', depth=0.15))
        B.sbox('F', f, x - wh / 2, x + wh / 2, 2.75, 3.0, 0, 0.1, B.trim)
        balcony(B, 'F', f, x - 0.4, 3.8, 3.25, out=0.8, rail='paint:#6a5644', slab='paint:#6a5644')
        back = -x
        B.facade('B', f, back - wh / 2, back + wh / 2, 0, z + rise, B.wall, row([back], 0.4, 2.4, 2.0, kind='pair', depth=0.15) + row([back], 3.6, 2.2, 1.4, kind='slider', depth=0.15) + row([back], 6.4, 2.2, 1.2, kind='slider', depth=0.15))
    return B


def engine_house():
    w, d, H = 9.0, 17.0, 9.2
    red = 'paint:#a3221c'
    B = Building(w, d, 'brick:#a75a42', 'stone:#cbbfa6', frame='paint:#e6decb')
    shell(B, H, par=0.8)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.8, B.wall, [win(-0.4, 0, 4.2, 4.4, kind='pair', depth=0.4, arch=1.6, hood=B.trim, glass=red, frame=red), door(3.4, 1.0, 2.4, red)] + row((-2.9, 0, 2.9), 5.7, 1.5, 2.1, kind='dh2', arch=0.6, hood=B.trim, sill=B.trim))
    B.sbox('F', f, -3.0, 3.0, 4.75, 5.3, 0, 0.12, B.trim)
    B.text('F', f, 0, 5.02, 0.4, 'ENGINE CO.', 'plain:#5a2c22', 0.14, 5.2)
    gable(B, 'F', f, -r, r, H + 0.8, ((0.7, 0.5), (0.4, 0.5)), B.wall)
    plain_sides(B, H + 0.8, (1.6, 5.7), 'brick:#b8875f', B.trim, n=4, back=3)
    B.box(1.6, 3.6, 5.2, 7.2, H, H + 4.4, B.wall, lo=True, own=True, top='roof:#4c4a48')   # the hose tower
    return B


def substation():
    """An electric substation: a brick hall with tall arches and nobody in it."""
    w, d, H = 12.0, 14.0, 9.6
    B = Building(w, d, 'brick:#8a4a38', 'stone:#d2c5a8', frame='metal:#3d4a44')
    shell(B, H, par=0.9)
    f, r, us = d / 2, w / 2, (-3.8, 0, 3.8)
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, [win(u, 1.4 if u else 0.0, 2.5, 6.0 if u else 7.4, kind='steel', depth=0.5, arch=1.25, hood=B.trim, sill=B.trim if u else None) for u in us])
    B.sbox('F', f, -1.1, 1.1, 0, 3.0, -0.45, -0.2, 'paint:#3a4f46')
    B.sbox('F', f, -4.0, 4.0, 8.0, 8.65, 0, 0.12, B.trim)
    B.text('F', f, 0, 8.32, 0.42, 'ELECTRIC POWER', 'plain:#4a3426', 0.14, 6.4)
    cornice(B, 'FRL', H + 0.95, 0.8, 0.5, brackets=0.8)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.9, B.wall, row(spread(-f, f, 3), 1.4, 2.4, 6.0, kind='steel', depth=0.4, arch=1.2, hood=B.trim, sill=B.trim))
    B.facade('B', f, -r, r, 0, H + 0.9, B.wall, [rollup(0, 3.4, 3.8)])
    for x in (-3, 0, 3):
        B.prism(x, 1.0, 0.55, H, H + 1.3, 8, 'metal:#7d8386', lo=True, own=True)
    return B


def greystone_flats():
    """Three-flats of grey limestone, 1898, side by side."""
    H = 12.0
    B = Building(16.4, 14.0, 'stone:#b4ad9f', 'stone:#c9c2b3', frame='paint:#3f3026')
    shell(B, H, par=0.9)
    for i, wall in enumerate(('stone:#b4ad9f', 'stone:#a79f90')):
        u0 = -8.2 + i * 8.2
        two_flat_front(B, u0, u0 + 8.2, (2.2, 5.7, 9.1), wall, B.trim, H + 0.9, side=-1 if i else 1, stoop_h=1.4, bay_w=3.8)
    cornice(B, 'F', H + 0.95, 0.9, 0.6, 'metal:#6f8f80', brackets=0.7)
    B.sbox('F', 7.0, -0.05, 0.05, 0, H, 0, 0.04, 'plain:#5a554b')
    plain_sides(B, H + 0.9, (2.0, 5.5, 8.9), 'brick:#b8875f', B.trim, n=4, back=6)
    for u in (-4.1, 4.1):
        back_porches(B, u, 4.6, (1.4, 4.9, 8.3))
    return B


def six_flat():
    """Six flats, 1922: a pair of glassed-in sun porches with the door between."""
    w, d, H = 15.0, 15.0, 11.6
    B = Building(w, d, 'brick:#b57a4e', 'stone:#dcd0b4', frame='paint:#efe8d6')
    shell(B, H, par=0.9)
    f, r, sills = d / 2, w / 2, (1.9, 5.2, 8.5)
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, [porch(B, 'F', f, 0, 0.7, 1.4, 2.6, B.trim, 'pediment', 'paint:#3b2a20')] + hooded(B, 'F', f, [0], 5.0, 1.2, 1.9, 'curve', B.trim) + hooded(B, 'F', f, [0], 8.4, 1.2, 1.8, 'slab', B.trim))
    stoop(B, 0, 0.7, B.trim, w=2.4, run=0.9, land=0.8)
    for e in (-1, 1):
        u = e * 4.7
        B.sbox('F', f, u - 2.5, u + 2.5, 0, H + 0.4, 0, 1.7, B.wall, lo=True, hi=False)
        B.facade('F', f + 1.7, u - 2.5, u + 2.5, 0, H + 0.4, B.wall, [q for v in sills for q in row((u - 1.55, u, u + 1.55), v, 1.35, 1.9, kind='dh', sill=B.trim)])
        for s, b in (('R', u + 2.5), ('L', -(u - 2.5))):
            m = (-f - 0.85) * (1 if s == 'R' else -1)
            B.facade(s, b, m - 0.85, m + 0.85, 0, H + 0.4, B.wall, [q for v in sills for q in row([m], v, 1.1, 1.9, kind='dh', sill=B.trim)])
        B.sbox('F', f + 1.7, u - 2.6, u + 2.6, H + 0.1, H + 0.45, -1.7, 0.1, B.trim, lo=True)
        for v in (4.4, 7.7):
            B.sbox('F', f + 1.7, u - 2.5, u + 2.5, v, v + 0.25, 0, 0.07, B.trim)
    plain_sides(B, H + 0.9, sills, 'brick:#b8875f', B.trim, n=5, back=6)
    for u in (-3.7, 3.7):
        back_porches(B, u, 4.6, (1.0, 4.4, 7.7))
    return B


def courtyard_building():
    """The courtyard building: three floors round a garden that opens to the street."""
    w, d, H, cw, cd = 28.0, 22.0, 11.2, 9.0, 13.0
    B = Building(w, d, 'brick:#9a5440', 'stone:#dccfb0', frame='paint:#ece5d3')
    f, r, wing, sills = d / 2, w / 2, (w - cw) / 2, (1.6, 4.9, 8.2)

    def rows(us, k='dh2', ww=1.6):
        return [q for v in sills for q in row(us, v, ww, 1.8, kind=k, sill=B.trim)]

    for e in (-1, 1):
        x = e * (r - wing / 2)
        shell(B, H, par=0.7, w=wing, d=cd, x=x, y=-f + cd / 2)
        B.facade('F', f, x - wing / 2, x + wing / 2, 0, H + 0.7, B.wall, rows((x - 3.0, x, x + 3.0)))
        gable(B, 'F', f, x - 2.6, x + 2.6, H + 0.7, ((1.0, 0.6), (0.5, 0.6)), B.wall)
        for z in (0.9, 4.2, H - 0.3):
            B.sbox('F', f, x - wing / 2, x + wing / 2, z, z + 0.22, 0, 0.09, B.trim)
    shell(B, H, par=0.7, w=w, d=d - cd, y=cd / 2)
    b = f - cd
    B.facade('F', b, -cw / 2, cw / 2, 0, H + 0.7, B.wall, [door(0, 1.8, 2.7, 'paint:#2b4a3a')] + rows((-3.0, 3.0)) + row([0], 4.9, 1.6, 1.8, kind='dh2', sill=B.trim) + row([0], 8.2, 1.6, 1.8, kind='dh2', sill=B.trim))
    hood(B, 'F', b, 0, 2.7, 2.4, 'pediment', B.trim)
    for s in 'RL':
        m = (-f + cd / 2) * (1 if s == 'R' else -1)
        B.facade(s, -cw / 2, m - cd / 2, m + cd / 2, 0, H + 0.7, B.wall, rows((m - 4, m, m + 4)))
        B.facade(s, r, -f, f, 0, H + 0.7, 'brick:#b8875f', rows(spread(-f, f, 5), 'dh', 1.2))
    B.box(-cw / 2 + 1.6, cw / 2 - 1.6, -f + 1.0, -f + cd - 2.0, 0, 0.25, 'plain:#4f7038', lo=True, own=True)   # the garden
    for x in (-cw / 2 + 0.4, cw / 2 - 0.4):
        B.box(x - 0.35, x + 0.35, -f, -f + 0.7, 0, 1.6, B.wall, lo=True, own=True, top=B.trim)
    B.facade('B', f, -r, r, 0, H + 0.7, 'brick:#b8875f', rows(spread(-r, r, 9), 'dh', 1.2))
    for u in (-8, 8):
        back_porches(B, u, 4.8, (1.0, 4.3, 7.6))
    return B


def second_empire_row():
    """Prairie Avenue's lesser neighbours, 1875: three houses with mansards and iron cresting."""
    n, wh, d, z = 3, 6.6, 13.0, 9.0
    B = Building(n * wh, d, 'brick:#8f4a3a', 'stone:#d6c9ab', frame='paint:#ece5d3')
    f, r = d / 2, n * wh / 2
    walls(B, z)
    wins, doors = [], ('paint:#2b3f35', 'paint:#5a2622', 'paint:#26364a')
    for i in range(n):
        u0 = -r + i * wh
        us = spread(u0 + 0.2, u0 + wh - 0.2, 3)
        wins += [porch(B, 'F', f, us[0], 1.3, 1.15, 2.7, B.trim, 'curve', doors[i])] + hooded(B, 'F', f, us[1:], 1.9, 1.05, 2.3, 'curve', B.trim) + hooded(B, 'F', f, us, 5.7, 1.05, 2.1, 'pediment', B.trim) + row(us[1:], 0.35, 0.9, 0.6, depth=0.12)
        stoop(B, us[0], 1.3, 'stone:#b9ae96', run=2.0)
        if i:
            B.sbox('F', f, u0 - 0.06, u0 + 0.06, 0, z, 0, 0.06, B.trim)
    B.facade('F', f, -r, r, 0, z, B.wall, wins)
    cornice(B, 'F', z + 0.1, 0.8, 0.65, brackets=0.7)
    mansard(B, z, 3.2, 1.1, 'roof:#55606b', us=[-r + (i + k) * wh for i in range(n) for k in (0.28, 0.72)], size=(1.0, 1.5))
    for k in range(60):
        u = -r + 0.3 + k * (2 * r - 0.6) / 59
        B.sbox('F', f, u - 0.03, u + 0.03, z + 3.2, z + 3.7, -1.2, -1.14, 'metal:#26282a')
    plain_sides(B, z, (1.8, 5.6), 'brick:#b8875f', B.trim, n=3, back=6)
    for i in range(n + 1):
        chimney(B, max(-r + 0.5, min(r - 0.5, -r + i * wh)), 1.5, 0.8, 1.3, z + 1.8, 3.4, B.wall)
    return B


def nineties_townhouses():
    """1996: red brick and limestone made to look old, gables, a garage behind."""
    n, wh, d, H = 4, 6.2, 12.0, 9.4
    B = Building(n * wh, d, 'brick:#a5523f', 'stone:#ddd3bd', frame='paint:#f1ede1')
    f, r = d / 2, n * wh / 2
    doors = ('paint:#23402f', 'paint:#7a2f28', 'paint:#1f2f4a', 'paint:#2a2a2a')
    walls(B, H)
    B.poly([(-r, -f, H), (r, -f, H), (r, f, H), (-r, f, H)], 'roof:#5b5a57', lo=True)
    for i in range(n):
        x = -r + (i + 0.5) * wh
        us = (x - 1.7, x + 1.6)
        B.facade('F', f, x - wh / 2, x + wh / 2, 0, 1.6, 'stone:#cfc4ac')
        B.facade('F', f, x - wh / 2, x + wh / 2, 1.6, H, B.wall, [porch(B, 'F', f, us[0], 1.6, 1.1, 2.4, B.trim, 'pediment' if i % 2 else 'curve', doors[i])] + hooded(B, 'F', f, [us[1]], 2.1, 1.9, 1.9, 'keys', B.trim, kind='dh2') + hooded(B, 'F', f, us, 5.0, 1.2, 1.6, 'keys', B.trim) + hooded(B, 'F', f, us, 7.4, 1.1, 1.3, 'keys', B.trim))
        stoop(B, us[0], 1.6, B.trim, run=2.0)
        if i % 2 == 0:
            B.poly([at('F', x - 2.7, H, 0.02, f), at('F', x + 2.7, H, 0.02, f), at('F', x, H + 2.6, 0.02, f)], B.wall, lo=True)
            for e in (-1, 1):
                q = [(x + e * 2.7, -f - 0.02, H), (x, -f - 0.02, H + 2.6), (x, -f + 6.0, H + 2.6), (x + e * 2.7, -f + 6.0, H)]
                B.poly(q if e < 0 else q[::-1], 'roof:#4f5358', lo=True)
            B.poly([(x + 2.7, -f + 6.0, H), (x - 2.7, -f + 6.0, H), (x, -f + 6.0, H + 2.6)], B.wall, lo=True, own=True)
            B.quad('F', f, x - 0.5, x + 0.5, H + 0.5, H + 1.5, 0.05, 'glass')
        else:
            B.sbox('F', f, x - wh / 2, x + wh / 2, H, H + 0.9, -0.35, 0, B.wall, lo=True, top=B.trim)
        B.sbox('F', f, x - wh / 2, x + wh / 2, H - 0.25, H + 0.05, 0, 0.2, B.trim)
        chimney(B, x + wh / 2 - 0.4, 2.0, 0.7, 1.0, H, 2.0, B.wall)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H, B.wall, [q for v in (2.2, 5.0, 7.5) for q in row((-3, 2), v, 1.1, 1.4, sill=B.trim)])
    xs = [-r + (i + 0.5) * wh for i in range(n)]
    B.facade('B', f, -r, r, 0, H, B.wall, [rollup(x, 3.6, 2.4, 'paint:#d5cdbd') for x in xs] + [q for v in (4.6, 7.4) for q in row(xs, v, 2.2, 1.4, kind='slider', sill=B.trim)])
    return B


def uptown_terracotta():
    """A corner of shops and dance studios, 1926, all cream terracotta: banded columns, posts along the top."""
    w, d, H = 20.0, 15.0, 11.6
    cream, tan = 'paint:#eadfc2', 'paint:#cdb98c'
    B = Building(w, d, 'brick:#b8875f', cream, frame='metal:#4a5a50', same_sides=False)
    shell(B, H, par=0.9, cope=cream)
    f, r = d / 2, w / 2
    for s, b, q, n in (('F', f, r, 4), ('L', r, f, 3)):
        us, bay = spread(-q, q, n), 2 * q / n
        wins = [shop(u - bay / 2 + 0.5, u + bay / 2 - 0.5, 3.4, 'metal:#3c4a42', door=0.5 if k % 2 else 0.2, transom=0.8) for k, u in enumerate(us)]
        wins += row(us, 4.9, bay - 1.3, 2.2, kind='chi', depth=0.35) + row(us, 8.1, bay - 1.3, 2.6, kind='chi', depth=0.35, arch=1.0, hood=tan)
        B.facade(s, b, -q, q, 0, H + 0.9, cream, wins)
        for k in range(n + 1):
            u = -q + bay * k
            a, c = max(-q, u - 0.26), min(q, u + 0.26)
            B.sbox(s, b, a, c, 0, H + 0.4, 0, 0.25, cream)
            for j in range(9):
                B.sbox(s, b, a, c, 4.8 + j * 0.62, 5.05 + j * 0.62, 0.25, 0.32, tan)
            B.sbox(s, b, a, c, H + 0.9, H + 1.9, -0.3, 0.2, cream, lo=True)
        B.sbox(s, b, -q, q, 3.5, 4.3, 0, 0.3, tan)
        for k in range(int(2 * q / 0.8)):
            u = -q + 0.4 + k * 0.8
            B.sbox(s, b, u - 0.2, u + 0.2, 7.35, 7.75, 0, 0.12, tan)
            B.sbox(s, b, u - 0.2, u + 0.2, H - 0.2, H + 0.3, 0, 0.14, tan)
    for u, words in zip(spread(-r, r, 4), ('FURNITURE', 'SHOES', 'RADIOS', 'DRUGS')):
        B.text('F', f, u, 3.9, 0.46, words, 'plain:#4a3a22', 0.32, 4.0)
    plain_sides(B, H + 0.9, (4.9, 8.1), 'brick:#b8875f', 'stone:#cfc6b2', n=4, back=6, sides='R')
    penthouse(B, 4.0, 3.0, 4.0, 4.0, H, 2.8, 'brick:#b8875f')
    return B


def neighborhood_theatre():
    w, d, H = 18.0, 24.0, 12.8
    cream, red, teal = 'paint:#e4d6b0', 'paint:#a8432f', 'paint:#1f5a5c'
    B = Building(w, d, 'brick:#b8875f', cream, frame='metal:#3c332c', same_sides=False)
    shell(B, H, par=0.9)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.9, cream, [shop(-3.2, 3.2, 3.1, 'metal:#b0903c', door=0.5, panes=4), shop(-8.7, -4.0, 3.0, 'metal:#3c4a42', door=0.7), shop(4.0, 8.7, 3.0, 'metal:#3c4a42', door=0.3), win(0, 6.2, 5.4, 5.6, kind='steel6', depth=0.6, arch=2.4, hood=red)] + row((-6.4, 6.4), 6.4, 1.5, 3.4, kind='tall', arch=0.75, hood=red, sill=cream))
    for u in (-8.7, -4.0, 4.0, 8.7):
        B.sbox('F', f, max(-r, u - 0.35), min(r, u + 0.35), 4.6, H + 1.6, 0, 0.3, cream)
        B.sbox('F', f, max(-r, u - 0.5), min(r, u + 0.5), H + 0.6, H + 1.0, 0, 0.45, red)
    marquee(B, 0, 9.4, 3.3, 1.8, 3.0, 'DOUBLE FEATURE', teal, small='AIR COOLED')
    blade(B, 5.3, 5.6, 14.6, 'AVALINE', teal, 'plain:#ffe7a8', out=1.5, gap=0.4)
    gable(B, 'F', f, -4.2, 4.2, H + 0.9, ((1.0, 0.8), (0.6, 0.7)), cream)
    plain_sides(B, H + 0.9, (), 'brick:#b8875f', n=0, back=2)
    B.box(-7, 7, 2.0, 11.0, H, H + 2.2, 'brick:#b8875f', lo=True, own=True, top='roof:#5b5a57')
    return B


def board_school():
    """A Board of Education school, 1908: brown brick, bands of classroom windows, a big round arch to go in by."""
    w, d, H = 30.0, 18.0, 15.4
    B = Building(w, d, 'brick:#94573f', 'stone:#d2c5a4', frame='paint:#e8e1cf')
    shell(B, H, par=0.9)
    f, r, sills = d / 2, w / 2, (1.6, 6.0, 10.6)
    us = (-12.2, -7.4, 7.4, 12.2)
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, [q for v in sills for q in row(us, v, 4.0, 2.9, kind='strip', sill=B.trim, lintel=B.trim)] + [win(0, 0, 3.6, 4.4, kind='pair', depth=0.8, arch=1.8, hood=B.trim, glass='paint:#2b4a3a')] + [q for v in (6.0, 10.6) for q in row((-2.4, 0, 2.4), v, 1.5, 2.9, kind='dh', sill=B.trim, lintel=B.trim)])
    for u in (-4.2, 4.2):
        quoins(B, 'F', f, u, 0, H, B.trim)
    gable(B, 'F', f, -4.2, 4.2, H + 0.9, ((1.0, 1.0), (0.6, 0.9)), B.wall)
    B.sbox('F', f, -3.6, 3.6, 4.95, 5.6, 0, 0.12, B.trim)
    B.text('F', f, 0, 5.27, 0.44, 'GRAMMAR SCHOOL', 'plain:#4a3426', 0.14, 6.4)
    cornice(B, 'F', H + 0.9, 0.7, 0.5, brackets=1.2)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.9, B.wall, [q for v in sills for q in row((-5.4, 0, 5.4), v, 3.8, 2.9, kind='strip', sill=B.trim, lintel=B.trim)])
    B.facade('B', f, -r, r, 0, H + 0.9, B.wall, [q for v in sills[1:] for q in row(spread(-r, r, 6), v, 3.8, 2.9, kind='strip', sill=B.trim)] + [door(-4), door(4)])
    chimney(B, 8.0, 5.0, 1.6, 1.6, H, 8.0, B.wall)
    for x in (-9, 0):
        B.prism(x, 2.5, 0.8, H, H + 1.6, 8, 'metal:#6f8f80', lo=True, own=True)
    return B


def chicago_school_block():
    """The Chicago School, 1894: a frame of steel in terracotta, and all the rest of it windows. Eight floors."""
    def front(B, b, us, v, h, i, n, bay):
        for k in range(len(us) + 1):
            u = us[0] - bay / 2 + k * bay
            B.sbox('F', b, max(-B.w / 2, u - 0.28), min(B.w / 2, u + 0.28), v - 1.2, v + h + 0.4, 0, 0.16, B.wall)
        for u in us:
            B.sbox('F', b, u - bay / 2 + 0.28, u + bay / 2 - 0.28, v - 0.85, v - 0.3, 0, 0.09, B.trim)
            for k in range(5):
                x = u - bay * 0.32 + k * bay * 0.16
                B.sbox('F', b, x - 0.12, x + 0.12, v - 0.72, v - 0.43, 0.09, 0.14, 'paint:#b8a878')
        return row(us, v, bay - 0.7, h, kind='chi', depth=0.35, sill=B.trim)
    return _loft(21.0, 24.0, 8, 4, 'paint:#d8ccae', 'paint:#e6dbc0', front, base_h=5.2, storey=3.7, corn=(1.2, 1.1, 0.9), shops=('GLOVES', None, 'HATS'), back='brick:#b8875f', frame='paint:#4a3a2e', side_win=(1.5, 2.0))


def cold_storage():
    """A cold store: ten floors of brick with hardly a window, and its name right across."""
    w, d, H = 26.0, 24.0, 33.0
    B = Building(w, d, 'brick:#b98a62', 'stone:#cdbf9e', frame='metal:#3d4a44')
    shell(B, H, par=1.2)
    f, r, us = d / 2, w / 2, spread(-13, 13, 6)
    B.facade('F', f, -r, r, 0, H + 1.2, B.wall, [rollup(u, 2.9, 2.8, ('corr:#7f8b90', 'paint:#39554a')[i % 2], v=1.0) for i, u in enumerate(us[:5])] + [door(us[5], 1.4, 2.6, 'paint:#39554a')] + row(us, 5.6, 1.6, 1.4, kind='steel', sill=B.trim) + row((us[0], us[5]), 29.8, 1.6, 1.4, kind='steel', sill=B.trim))
    for i in range(7):
        u = -r + i * w / 6
        B.sbox('F', f, max(-r, u - 0.45), min(r, u + 0.45), 4.6, H, 0, 0.25, B.wall)
    for u in us:   # blind arches along the top
        for k in range(8):
            a = math.pi * (k + 0.5) / 8
            x, z = u - 1.6 * math.cos(a), 27.0 + 1.6 * math.sin(a)
            B.sbox('F', f, x - 0.18, x + 0.18, z - 0.18, z + 0.18, 0, 0.12, B.trim)
    B.sbox('F', f, -r, r, 4.2, 4.55, 0, 2.6, 'metal:#3b4a52', lo=True, under=True)
    B.sbox('F', f, -r + 0.3, us[4] + 1.7, 0, 1.0, 0, 1.3, 'plain:#a19d94', lo=True)
    B.sbox('F', f, -11.5, 11.5, 19.0, 22.6, 0.25, 0.28, 'plain:#e9e0c8')
    B.text('F', f, 0, 20.8, 2.0, 'COLD STORAGE', 'plain:#2f4a6a', 0.3, 21.0)
    cornice(B, 'F', H + 1.2, 1.0, 0.6, brackets=1.1)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 1.2, B.wall, row(spread(-f, f, 4), 5.6, 1.6, 1.4, kind='steel', sill=B.trim) + row((-8, 8), 29.8, 1.6, 1.4, kind='steel', sill=B.trim))
        for i in range(6):
            u = -f + i * d / 5
            B.sbox(s, r, max(-f, u - 0.4), min(f, u + 0.4), 4.6, H, 0, 0.22, B.wall)
    B.facade('B', f, -r, r, 0, H + 1.2, B.wall, [rollup(-6, 3.4, 3.4), rollup(4, 3.4, 3.4)] + row(us, 5.6, 1.6, 1.4, kind='steel', sill=B.trim))
    penthouse(B, -6, 4, 7, 7, H, 5.0, B.wall)
    water_tank(B, 6.0, 4.5, H, r=2.1, h=3.8, legs=3.0)
    return B


def residential_hotel():
    """A residential hotel, 1927: eleven floors of red brick, terracotta at the foot and the head, a sign on the roof."""
    B = _flats(20.0, 20.0, 11, 6, 'brick:#a14d3b', 'paint:#e6dbc0', 'paint:#dccfb0', base_h=5.0, storey=3.15, corn=(1.0, 0.6, 1.0), back='brick:#b8875f', name='LAKE SHORE ARMS', canopy='paint:#23402f', head='keys', win=(1.3, 1.8, 'dh2'), tank=False)
    f, H = 10.0, 5.0 + 10 * 3.15 + 0.3
    for v in (8.6, 30.5):
        band(B, 'F', v, 0.35, 0.16)
    for u in (-8.3, -5.0, -1.7, 1.7, 5.0, 8.3):
        B.sbox('F', f, u - 0.9, u + 0.9, H - 0.1, H + 0.5, 0, 0.14, B.trim)
    B.sbox('F', -2.0, -7.0, 7.0, H + 2.2, H + 4.4, -0.1, 0, 'plain:#26282a', lo=True)
    B.text('F', -2.0, 0, H + 3.3, 1.5, 'HOTEL', 'plain:#ffd9a0', 0.04, 12.0)
    for u in (-6.5, -2.2, 2.2, 6.5):
        B.sbox('F', -2.0, u - 0.08, u + 0.08, H, H + 2.2, -0.1, 0, 'metal:#26282a', lo=True)
    return B


def loop_office():
    """A Loop office block, 1911: twelve floors of brown brick and cream, the windows in pairs."""
    def front(B, b, us, v, h, i, n, bay):
        wall = 'paint:#e2d6b8' if i >= n - 2 else B.wall
        for k in range(len(us) + 1):
            u = us[0] - bay / 2 + k * bay
            B.sbox('F', b, max(-B.w / 2, u - 0.5), min(B.w / 2, u + 0.5), v - 1.1, v + h + 0.5, 0, 0.2, wall)
        if i in (0, n - 3):
            B.sbox('F', b, -B.w / 2, B.w / 2, v + h + 0.35, v + h + 0.75, 0, 0.35, B.trim)
        return [q for u in us for q in row((u - bay * 0.21, u + bay * 0.21), v, bay * 0.3, h - 0.3, kind='dh', depth=0.3, sill=B.trim)]
    return _loft(24.0, 24.0, 12, 5, 'brick:#8a5a44', 'paint:#e2d6b8', front, base_h=5.6, storey=3.6, corn=(1.4, 1.2, 1.2), shops=('CIGARS', None, 'TICKETS', None), back='brick:#b8875f', frame='paint:#3a2e26', side_win=(1.3, 1.9))


def concrete_flats():
    """1964: ten floors of concrete frame, every one the same, glass and a brown panel in each square."""
    w, d, n, st, g = 24.0, 17.0, 10, 2.95, 4.0
    H = g + (n - 1) * st
    B = Building(w, d, 'plain:#b6b0a4', 'plain:#c4beb2', frame='metal:#3a3c3d')
    f, r, brown = d / 2, w / 2, 'paint:#7a5a44'
    shell(B, H, par=0.7, z0=g)
    B.box(-r + 1.5, r - 1.5, -f + 1.8, f - 1.0, 0, g, 'glass', lo=True, skip='TU')
    B.poly([(-r, -f, g), (-r, f, g), (r, f, g), (r, -f, g)], 'plain:#9a9385', lo=True)
    m = 6
    for s in 'FB':
        B.quad(s, f, -r, r, g, H + 0.7, -0.35, 'plain:#8d8779')
        for i in range(n - 1):
            v = g + i * st
            for k in range(m):
                a, c = -r + 2 * r * k / m + 0.25, -r + 2 * r * (k + 1) / m - 0.25
                B.quad(s, f, a, c, v + 0.25, v + 0.95, -0.28, brown)
                B.quad(s, f, a, c, v + 0.95, v + st - 0.15, -0.28, 'glass')
                for x in (a, (a + c) / 2, c):
                    B.sbox(s, f, x - 0.05, x + 0.05, v + 0.25, v + st - 0.15, -0.3, -0.2, B.frame)
            B.sbox(s, f, -r, r, v - 0.12, v + 0.25, -0.35, 0.06, B.trim)
        for k in range(m + 1):
            u = -r + 2 * r * k / m
            B.sbox(s, f, max(-r, u - 0.25), min(r, u + 0.25), g, H + 0.7, -0.35, 0.1, B.trim)
            B.sbox(s, f, max(-r, u - 0.32), min(r, u + 0.32), 0, g, -0.8, 0.0, B.trim, lo=True)
        B.sbox(s, f, -r, r, H - 0.1, H + 0.7, -0.1, 0.1, B.trim)
    for s in 'RL':
        B.facade(s, r, -f, f, g, H + 0.7, B.wall, [q for i in range(n - 1) for q in row([0], g + 0.9 + i * st, 1.8, 1.6, kind='slider', depth=0.2)])
    B.sbox('F', f, -2.4, 2.4, 3.3, 3.6, 0, 2.4, 'plain:#d5cfc2', lo=True, under=True)
    penthouse(B, 0, 1.5, 8.0, 6.0, H, 3.4, 'corr:#8d8779')
    return B


def warehouse_tower():
    """A mail-order warehouse: nine floors, and a clock tower three floors over that."""
    def front(B, b, us, v, h, i, n, bay):
        return row(us, v, bay - 1.2, h, kind='steel6', depth=0.35, sill=B.trim, arch=0.5 if i == n - 1 else 0)
    B = _loft(28.0, 26.0, 9, 6, 'brick:#a4553f', 'stone:#cdbf9e', front, base_h=4.8, storey=3.7, corn=(0.9, 0.5, 1.4), back='brick:#a4553f', side_win=(2.4, 2.2))
    f, z, H = 13.0, 4.8 + 8 * 3.7 + 0.4, 12.0
    B.box(-4.2, 4.2, -f, -f + 8.4, z + 0.7, z + H, B.wall, lo=True, top='roof:#5b5a57', skip='F', own=True)
    B.poly([(-4.2, -f, z + 0.7), (4.2, -f, z + 0.7), (4.2, -f, z + H), (-4.2, -f, z + H)], B.wall, lo=True, hi=False)
    B.facade('F', f, -4.2, 4.2, z + 0.7, z + H, B.wall, row((-2.2, 0, 2.2), z + 1.6, 1.4, 3.0, kind='steel', arch=0.6, sill=B.trim))
    n, c = 20, z + 8.0
    for R, o, m in ((2.5, 0.06, B.trim), (2.15, 0.1, 'plain:#f1ead6')):
        B.poly([at('F', R * math.cos(k / n * math.tau), c + R * math.sin(k / n * math.tau), o, f) for k in range(n)], m)
    ink = 'plain:#2a2624'
    for k in range(12):
        x, y = 1.85 * math.cos(k / 12 * math.tau), c + 1.85 * math.sin(k / 12 * math.tau)
        B.sbox('F', f, x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0.1, 0.13, ink)
    B.poly([at('F', *p, 0.14, f) for p in ((-0.1, c), (0.1, c), (0.05, c + 1.7), (-0.05, c + 1.7))], ink)
    B.poly([at('F', *p, 0.14, f) for p in ((0, c - 0.12), (1.15, c + 0.5), (1.1, c + 0.62), (-0.05, c + 0.1))], ink)
    B.sbox('F', f, -4.4, 4.4, z + H - 0.5, z + H + 0.1, -8.6, 0.25, B.trim, lo=True)
    return B


ALL = {k: v for k, v in list(globals().items()) if callable(v) and getattr(v, '__module__', '') == __name__ and v.__code__.co_argcount == 0}
