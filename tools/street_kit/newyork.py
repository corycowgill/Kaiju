"""New York's street buildings, in metres: the Manhattan of three to nine storeys. One function each; ALL is what build.py
makes. The families first (row houses, tenements, apartment houses, lofts), then the fifty."""
from kit import *

BROWN, LIME, BLUE_STONE = 'stone:#7a5140', 'stone:#cfc3aa', 'stone:#9a9a98'
COMMON = 'brick:#a5674f'     # what the backs and party walls are built of
BLACK = 'metal:#1d1f21'


# ------------------------------------------------------------------ families
def houses(wh, d, H, walls, trim, levels, head='slab', door='slab', stoop_h=1.7, base=None, bays=3, corn=(0.75, 0.6, 0.75), corn_mat=None, frame='paint:#2b211c',
           par=0.35, door_mat='paint:#2c1c14', win_w=1.05, extra=None, mirror=False, back=COMMON, stoops=True, roof='roof:#4c4b49'):
    """A row of houses, one for each of walls. levels: (sill, height, hood or None) of the floors over the parlour, whose own is the
    first. base: the stone of the ground floor. extra(B, i, u, wall): more on each house."""
    n = len(walls)
    B = Building(n * wh, d, back, trim, frame=frame)
    f, r = d / 2, n * wh / 2
    shell(B, H, par=par, cope=corn_mat or trim, roof=roof)
    for i, wall in enumerate(walls):
        u0, u = -r + i * wh, -r + (i + 0.5) * wh
        us = spread(u0 + 0.25, u0 + wh - 0.25, bays)
        flip = mirror and i % 2
        du, others = (us[-1], us[:-1]) if flip else (us[0], us[1:])
        first = levels[0][0]
        wins = []
        if stoop_h > 0.9:
            wins += row(others, 0.55, win_w, stoop_h - 0.45, kind='dh', depth=0.2)
        wins.append(porch(B, 'F', f, du, stoop_h, 1.25, 2.75, trim, door, door_mat))
        if stoops and stoop_h > 0.3:
            stoop(B, du, stoop_h, base or (wall if wall.startswith('stone') else BROWN), run=1.2 + stoop_h * 0.75)
        for k, (v, h, hd) in enumerate(levels):
            at_ = others if k == 0 else us
            wins += hooded(B, 'F', f, at_, v, win_w, h, hd, trim, depth=0.24) if hd else row(at_, v, win_w, h, sill=trim, lintel=trim, depth=0.24)
        if base:
            z = first - 0.35 if stoop_h < 0.9 else stoop_h + 3.0
            B.facade('F', f, u0, u0 + wh, 0, z, base, [w for w in wins if w['v0'] < z])
            B.facade('F', f, u0, u0 + wh, z, H + par, wall, [w for w in wins if w['v0'] >= z])
            B.sbox('F', f, u0, u0 + wh, z - 0.1, z + 0.18, 0, 0.12, trim)
        else:
            B.facade('F', f, u0, u0 + wh, 0, H + par, wall, wins)
        if i:
            B.sbox('F', f, u0 - 0.04, u0 + 0.04, 0, H, -0.02, 0.03, 'plain:#3c2f28')
        if extra:
            extra(B, i, u, wall)
    if corn:
        cornice(B, 'F', H + par + 0.05, *corn[:2], corn_mat or trim, brackets=corn[2])
    plain_sides(B, H + par, [v for v, _, _ in levels[1:]], back, BLUE_STONE, n=3, back=2 * n)
    for i in range(n):
        chimney(B, -r + i * wh + 0.7, d * 0.12, 0.7, 1.3, H, 1.5, back)
    return B


def tenement(w, d, floors, bays, wall, trim, shops, head='slab', top='curve', fire=(0.5,), fire_mat=BLACK, corn=(0.95, 0.75, 0.8), corn_mat=None, ground=3.7, storey=3.05,
             win_w=1.0, back=COMMON, frame='paint:#e6e1d4', bands=(), same=True, tank=False, par=0.6, door_at=0.5, arch_top=False, sides=COMMON):
    """A walk-up over shops. shops: (name, colour, awning colour or None, sign ink) each, the way in to the flats at door_at (share of the front).
    fire: where along the front its fire escapes hang."""
    H = ground + (floors - 1) * storey + 0.45
    B = Building(w, d, wall, trim, frame=frame, same_sides=same)
    f, r = d / 2, w / 2
    shell(B, H, par=par, cope=trim, roof='roof:#4a4947')
    us, sills = spread(-r + 0.2, r - 0.2, bays), [ground + 0.75 + i * storey for i in range(floors - 1)]
    wins = []
    for i, v in enumerate(sills):
        last = i == len(sills) - 1
        kind = top if last else head
        more = dict(arch=win_w / 2) if last and arch_top else {}
        wins += coolers(B, 'F', f, hooded(B, 'F', f, us, v, win_w, 1.85 if not more else 1.95, 'keys' if more else kind, trim, frame=frame, **more), 7, (i * 3 + 1) % 7)
    du = -r + w * door_at
    n = len(shops)
    if n:
        edges, wide = [], (w - 1.7) / n
        x = -r + 0.15
        for i in range(n):
            if x <= du < x + wide:
                if du - x < wide / 2:
                    x = du + 0.85
            edges.append((x, min(r - 0.15, x + wide - 0.1)))
            x += wide
        for (a, c), (name, colour, cloth, ink) in zip(edges, shops):
            if a < du < c:
                c = du - 0.85
            wins.append(shop(a, c, 2.95, colour, door=0.82 if (c - a) > 3 else 0.7))
            fascia(B, 'F', f, a - 0.05, c + 0.05, 3.0, 0.62, colour, name, ink)
            if cloth:
                awning(B, 'F', f, a, c, 2.98, cloth, out=1.0, drop=0.62, stripe='paint:#ece5d2' if cloth.endswith('!') else None)
        wins.append(door(du, 1.15, 2.55, 'paint:#3b2a22'))
    else:
        wins += [door(du, 1.5, 2.7, 'paint:#33261f')] + [x for x in row(us, 1.0, win_w, 1.75, sill=trim, lintel=trim, frame=frame) if abs((x['u0'] + x['u1']) / 2 - du) > 1.3]
        hood(B, 'F', f, du, 2.7, 1.9, 'pediment', trim)
    B.facade('F', f, -r, r, 0, H + par, wall, wins)
    band(B, 'F', ground, 0.24, 0.14)
    for z in bands:
        band(B, 'F', z, 0.18, 0.1)
    for q in fire:
        u = -r + w * q
        k = min(range(len(us)), key=lambda i: abs(us[i] - u))
        u = us[k] if bays % 2 else (us[k] + us[min(k + 1, bays - 1)]) / 2
        fire_escape(B, 'F', f, u, [v - 0.1 for v in sills], w=min(w - 0.6, 3.4), mat=fire_mat)
    if corn:
        cornice(B, 'F', H + par + 0.1, *corn[:2], corn_mat or trim, brackets=corn[2])
    if same:
        plain_sides(B, H + par, sills, sides, BLUE_STONE, n=4 if d > 18 else 3, back=max(3, round(w / 2.6)))
    if tank:
        water_tank(B, r * 0.3, d * 0.15, H, r=1.5, h=2.8, legs=2.0)
    penthouse(B, -r * 0.35, d * 0.2, 2.4, 3.2, H, 2.3, back)
    return B


def flats(w, d, floors, bays, wall, trim, base, base_h=4.2, storey=3.1, win=(1.25, 1.75, 'dh2'), court=None, corn=None, back='brick:#b18e6c', name='', frame='paint:#26302c',
          head=None, door_w=2.0, canopy=None, par=0.9, roof='roof:#5b5a57', win_fn=None, tank=True):
    """An apartment house: a stone base, brick over it, maybe a court open to the street (court: its width and depth)."""
    H = base_h + (floors - 1) * storey + 0.3
    B = Building(w, d, wall, trim, frame=frame)
    f, r = d / 2, w / 2
    sills = [base_h + 0.75 + i * storey for i in range(floors - 1)]

    def front(b, u0, u1, n, way_in):
        us = spread(u0 + 0.3, u1 - 0.3, n)
        ground = [q for q in row(us, 1.25, win[0], 2.0, kind=win[2], sill=trim) if not way_in or abs((q['u0'] + q['u1']) / 2 - (u0 + u1) / 2) > door_w]
        if way_in:
            m = (u0 + u1) / 2
            ground.append(door(m, door_w, 2.9, 'metal:#3a4a3c'))
            hood(B, 'F', b, m, 2.9, door_w + 0.5, 'curve', trim)
            for e in (-1, 1):
                B.sbox('F', b, m + e * (door_w / 2 + 0.3) - 0.22, m + e * (door_w / 2 + 0.3) + 0.22, 0, 3.0, 0, 0.25, trim)
            if name:
                B.text('F', b, m, 3.85, 0.34, name, 'plain:#3b352c', 0.05, u1 - u0 - 1)
        B.facade('F', b, u0, u1, 0, base_h, base, ground)
        up = win_fn(B, b, us, sills) if win_fn else coolers(B, 'F', b, [x for v in sills for x in (hooded(B, 'F', b, us, v, win[0], win[1], head, trim, kind=win[2]) if head else row(us, v, win[0], win[1], kind=win[2], sill=trim))], 9, 4)
        B.facade('F', b, u0, u1, base_h, H + par, wall, up)
        B.sbox('F', b, u0, u1, base_h - 0.15, base_h + 0.2, 0, 0.18, trim)

    if court:
        cw, cd = court
        wing = (w - cw) / 2
        for e in (-1, 1):
            shell(B, H, par=par, cope=trim, roof=roof, w=wing, d=cd, x=e * (r - wing / 2), y=-f + cd / 2)
            front(f, *((-r, -r + wing) if e < 0 else (r - wing, r)), max(2, round(bays * wing / w)), False)
        shell(B, H, par=par, cope=trim, roof=roof, w=w, d=d - cd, y=cd / 2)
        front(f - cd, -cw / 2, cw / 2, max(2, round(bays * cw / w)), True)
        for s, b in (('R', -cw / 2), ('L', -cw / 2)):
            m = (f - cd / 2) * (-1 if s == 'R' else 1)
            B.facade(s, b, m - cd / 2, m + cd / 2, 0, H + par, wall, [x for v in [1.25] + sills for x in row(spread(m - cd / 2, m + cd / 2, 2), v, win[0], win[1], kind=win[2], sill=trim)])
        B.box(-cw / 2, cw / 2, -f, -f + 0.3, 0, 0.9, base, lo=True, skip='')
    else:
        shell(B, H, par=par, cope=trim, roof=roof)
        front(f, -r, r, bays, True)
    if corn:
        cornice(B, 'F', H + par + 0.05, *corn[:2], trim, brackets=corn[2], w=w, d=d)
    n = max(3, round(d / 4.6))
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + par, back, coolers(B, s, r, [x for v in [1.4] + sills for x in row(spread(-f, f, n), v, 1.2, 1.65, kind='dh', sill=trim)], 11, 5))
        B.sbox(s, r, *((-f, -f + 1.1) if s == 'R' else (f - 1.1, f)), 0, H + par, 0, 0.05, wall)
    B.facade('B', f, -r, r, 0, H + par, back, [x for v in sills for x in row(spread(-r, r, bays), v, 1.2, 1.65, kind='dh', sill=trim)] + [door(-r * 0.3, light=False)])
    fire_escape(B, 'B', f, r * 0.45, [v - 0.1 for v in sills], w=3.2, mat='metal:#4a4238')
    if canopy:
        B.sbox('F', f, -1.3, 1.3, 2.95, 3.3, 0, 3.0, canopy, lo=True, under=True, own=True)
        for e in (-1.15, 1.15):
            B.sbox('F', f, e - 0.05, e + 0.05, 0, 2.95, 2.85, 2.95, 'metal:#b79a55', lo=True)
    penthouse(B, -r * 0.4, f * 0.35, 4.0, 3.6, H, 2.8, back)
    if tank:
        water_tank(B, r * 0.45, f * 0.4, H, r=1.6, h=3.0, legs=2.2)
    return B


def loft(w, d, floors, bays, wall, trim, front, base_h=4.8, storey=3.9, corn=(1.0, 0.75, 1.1), back=COMMON, frame='metal:#3b403d', shops=(), par=0.7, same=True, tank=True, side_win=(1.5, 2.1), roof='roof:#4d4c4a', corn_mat=None):
    """A loft building. front(B, b, us, sill, height, floor, floors, bay): the windows of one floor, and whatever stands between them."""
    H = base_h + (floors - 1) * storey + 0.4
    B = Building(w, d, wall, trim, frame=frame, same_sides=same)
    f, r = d / 2, w / 2
    shell(B, H, par=par, cope=trim, roof=roof)
    us, bay = spread(-r, r, bays), w / bays
    wins = []
    for i in range(floors - 1):
        wins += front(B, f, us, base_h + 0.75 + i * storey, storey - 1.25, i, floors - 1, bay)
    k = 0
    for i, u in enumerate(us):
        if bays > 1 and i == bays - 1 and bay < 6:
            wins.append(door(u, 1.5, 3.0, 'paint:#2c3a33'))
            continue
        wins.append(shop(u - bay / 2 + 0.35, u + bay / 2 - 0.35, base_h - 1.15, 'metal:#2f3a36', door=0.5 if i % 2 == 0 else None, transom=0.9))
        if k < len(shops) and shops[k]:
            B.text('F', f, u, base_h - 0.62, 0.42, shops[k], 'plain:#f3ecd8' if not wall.startswith('paint') else 'plain:#2c3a33', 0.24, bay - 0.8)
        k += 1
    B.facade('F', f, -r, r, 0, H + par, wall, wins)
    B.sbox('F', f, -r, r, base_h - 1.05, base_h - 0.2, 0, 0.2, 'metal:#3f4b46' if not wall.startswith('paint') else wall)
    B.sbox('F', f, -r, r, base_h - 0.2, base_h + 0.1, 0, 0.32, trim)
    if corn:
        cornice(B, 'F', H + par + 0.1, *corn[:2], corn_mat or trim, brackets=corn[2])
    sills = [base_h + 0.75 + i * storey for i in range(floors - 1)]
    n = max(3, round(d / 4.4))
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + par, back, [x for v in sills for x in row(spread(-f, f, n), v, *side_win, kind='steel', sill=BLUE_STONE)])
    B.facade('B', f, -r, r, 0, H + par, back, [x for v in sills for x in row(spread(-r, r, max(2, bays)), v, *side_win, kind='steel', sill=BLUE_STONE)] + [rollup(-r * 0.4, 2.8, 3.0)])
    fire_escape(B, 'B', f, r * 0.45, [v - 0.1 for v in sills], w=3.0)
    penthouse(B, -r * 0.3, f * 0.35, 3.4, 3.6, H, 2.9, back)
    if tank:
        water_tank(B, r * 0.35, f * 0.35, H, r=1.6, h=3.0, legs=2.2)
    return B


def iron(wall, arch, square=False):
    """A cast-iron front: slim columns, a deep sill course, big windows between."""
    def front(B, b, us, v, h, i, n, bay):
        w = bay - 0.62
        for k in range(len(us) + 1):
            u = us[0] - bay / 2 + k * bay
            x0, x1 = max(-B.w / 2, u - 0.21), min(B.w / 2, u + 0.21)
            B.sbox('F', b, x0, x1, v - 0.55, v + h + 0.1, 0, 0.3, wall)
            B.sbox('F', b, x0 - 0.07, x1 + 0.07, v + h - 0.28, v + h + 0.02, 0, 0.42, wall)
            B.sbox('F', b, x0 - 0.05, x1 + 0.05, v - 0.55, v - 0.12, 0, 0.38, wall)
        B.sbox('F', b, -B.w / 2, B.w / 2, v + h + 0.1, v + h + 0.42, 0, 0.42, wall)
        B.sbox('F', b, -B.w / 2, B.w / 2, v + h + 0.42, v + h + 0.62, 0, 0.22, wall)
        return row(us, v, w, h, kind='pair' if square else 'dh2', depth=0.45, arch=0 if square else arch, frame=B.frame)
    return front


def tripart(trim, arch_last=True):
    """The garment district's: three lights a bay between brick piers, arches along the top."""
    def front(B, b, us, v, h, i, n, bay):
        last = i == n - 1 and arch_last
        for k in range(len(us) + 1):
            u = us[0] - bay / 2 + k * bay
            B.sbox('F', b, max(-B.w / 2, u - 0.38), min(B.w / 2, u + 0.38), v - 1.0, v + h + 0.3, 0, 0.2, B.wall)
        for u in us:
            B.sbox('F', b, u - bay / 2 + 0.38, u + bay / 2 - 0.38, v - 0.95, v - 0.25, 0, 0.08, trim)
        return row(us, v, bay - 1.05, h, kind='chi', depth=0.32, arch=(bay - 1.05) / 2 * 0.55 if last else 0, hood=trim if last else None, sill=trim)
    return front


# ------------------------------------------------------------------ row houses
def brownstone_stoops():
    return houses(6.6, 15.0, 13.6, [BROWN, BROWN], 'stone:#86594a', [(3.0, 2.5, 'slab'), (6.7, 2.1, 'slab'), (9.6, 1.9, 'slab'), (12.0, 1.2, None)][:3], door='pediment', stoop_h=1.9)


def brownstone_trio():
    walls = [BROWN, 'stone:#a07a5a', 'stone:#8c4c3c']
    return houses(6.2, 15.0, 13.4, walls, 'stone:#8a6450', [(2.9, 2.5, 'curve'), (6.5, 2.1, 'curve'), (9.5, 1.9, 'slab')], door='curve', stoop_h=1.8, mirror=True, corn_mat='paint:#4a3b30')


def neo_grec_row():
    def extra(B, i, u, wall):
        for v in (5.9, 8.9):
            for k in range(-3, 4):
                B.sbox('F', B.d / 2, u + k * 0.8 - 0.04, u + k * 0.8 + 0.04, v, v + 0.3, 0, 0.05, 'stone:#54382d')
    return houses(5.9, 16.0, 13.2, ['stone:#7c6250'] * 3, 'stone:#8d705c', [(2.9, 2.4, 'slab'), (6.4, 2.1, 'slab'), (9.4, 1.9, 'keys')], stoop_h=1.7, extra=extra, corn=(1.0, 0.8, 0.6), corn_mat='paint:#3d3a34')


def queen_anne_pair():
    def extra(B, i, u, wall):
        bay_front(B, 'F', B.d / 2, u + (0.9 if i == 0 else -0.9), 3.0, 5.7, 11.6, 0.95, wall, (6.6, 9.4), win_h=1.8)
        B.poly([at('F', u - 2.4, 12.0, 0, B.d / 2), at('F', u + 2.4, 12.0, 0, B.d / 2), at('F', u, 15.3, 0, B.d / 2)], wall, lo=True)
        B.poly([at('F', u + 2.4, 12.0, -0.4, B.d / 2), at('F', u - 2.4, 12.0, -0.4, B.d / 2), at('F', u, 15.3, -0.4, B.d / 2)], wall, lo=True, own=True)
        for e in (-1, 1):
            q = [at('F', u + e * 2.4, 12.0, -0.4, B.d / 2), at('F', u + e * 2.4, 12.0, 0, B.d / 2), at('F', u, 15.3, 0, B.d / 2), at('F', u, 15.3, -0.4, B.d / 2)]
            B.poly(q if e < 0 else q[::-1], 'stone:#c9a27c', lo=True)
        B.quad('F', B.d / 2, u - 0.55, u + 0.55, 12.4, 13.7, 0.03, 'glass')
        for x in (-0.6, 0, 0.6):
            B.sbox('F', B.d / 2, u + x - 0.05, u + x + 0.05, 12.35, 13.75, 0, 0.07, B.frame)
    return houses(6.4, 15.0, 11.6, ['brick:#9c4433', 'brick:#a8573c'], 'stone:#c9a27c', [(2.8, 2.3, 'curve'), (6.6, 1.8, None), (9.4, 1.7, None)], door='curve', stoop_h=1.6, base='stone:#8f5644', extra=extra, corn=None, mirror=True, frame='paint:#e8dcc0', par=0.4)


def romanesque_row():
    def extra(B, i, u, wall):
        for v in (5.3, 8.4):
            B.sbox('F', B.d / 2, u - 3.0, u + 3.0, v, v + 0.25, 0, 0.12, 'stone:#6b4535')
    B = houses(6.2, 16.0, 12.6, ['brick:#c08a5a', 'brick:#8f5a40', 'brick:#a9784f'], 'stone:#8a5a42', [(2.4, 2.5, 'curve'), (6.1, 1.9, 'curve'), (9.2, 1.9, 'curve')], door='curve', stoop_h=1.2, base='stone:#7a4d3a', extra=extra, corn=(0.8, 0.5, 0.5), corn_mat='metal:#5d7a6c')
    for i in range(3):
        u = -6.2 + i * 6.2
        B.prism(*at('F', u + 1.4, 0, 0.1, 8.0)[:2], 1.25, 5.2, 13.6, 8, B.hi and ('brick:#c08a5a', 'brick:#8f5a40', 'brick:#a9784f')[i], lo=True)
        B.prism(*at('F', u + 1.4, 0, 0.1, 8.0)[:2], 1.45, 13.6, 16.2, 8, 'metal:#5d7a6c', lo=True, r1=0.0)
        for v, h in ((6.1, 1.9), (9.2, 1.9), (11.9, 1.1)):
            B.sbox('F', 8.0, u + 0.95, u + 1.85, v, v + h, 0.9, 1.32, 'glass')
            B.sbox('F', 8.0, u + 0.85, u + 1.95, v - 0.15, v, 0.9, 1.4, 'stone:#8a5a42')
    return B


def limestone_bows():
    def extra(B, i, u, wall):
        bay_front(B, 'F', B.d / 2, u + 0.95, 3.7, 1.7, 11.3, 0.85, wall, (2.7, 5.9, 8.9), win_h=2.0, sides=5)
    return houses(6.3, 16.5, 13.2, [LIME] * 3, 'stone:#dcd2bc', [(2.7, 2.2, None), (5.9, 2.0, None), (8.9, 1.9, None), (11.7, 1.1, None)], door='curve', stoop_h=1.5, extra=extra, corn=(0.8, 0.6, 0.7), corn_mat='metal:#6f8f80', bays=3, frame='paint:#3a2c22')


def federal_pair():
    """1820s: three low floors of red brick, white trim, dormers in a slate roof."""
    w, d, H = 13.0, 12.0, 6.6
    B = Building(w, d, 'brick:#a4523f', 'paint:#ece7da', frame='paint:#f1ede2')
    f, r = d / 2, w / 2
    for (p, q) in (((-r, -f), (r, -f)), ((r, -f), (r, f)), ((r, f), (-r, f)), ((-r, f), (-r, -f))):
        B.poly([p + (0,), q + (0,), q + (H,), p + (H,)], B.wall, lo=True, hi=False)
    wins = []
    for i, dm in enumerate(('paint:#8c2a24', 'paint:#23402f')):
        u0 = -r + i * 6.5
        us = spread(u0 + 0.3, u0 + 6.2, 3)
        wins += [porch(B, 'F', f, us[0], 0.7, 1.15, 2.4, B.trim, 'slab', dm)] + hooded(B, 'F', f, us[1:], 1.2, 1.0, 1.9, 'keys', B.trim) + hooded(B, 'F', f, us, 4.3, 1.0, 1.7, 'keys', B.trim)
        stoop(B, us[0], 0.7, BROWN, run=0.9)
        for u in us[1:]:
            for e in (-1, 1):
                B.sbox('F', f, u + e * 0.77 - 0.22, u + e * 0.77 + 0.22, 1.2, 3.1, 0, 0.06, dm)
    B.facade('F', f, -r, r, 0, H, B.wall, wins)
    plain_sides(B, H, (1.4, 4.4), B.wall, B.trim, n=2, back=5)
    z, t = H, 3.1   # the roof, its ridge along the street
    for s in 'FB':
        B.poly([at(s, -r - 0.05, z, 0.3, f), at(s, r + 0.05, z, 0.3, f), at(s, r + 0.05, z + t, -f, f), at(s, -r - 0.05, z + t, -f, f)], 'roof:#4f5358', lo=True)
    B.poly([(r, -f, z), (r, f, z), (r, 0, z + t)], B.wall, lo=True)
    B.poly([(-r, f, z), (-r, -f, z), (-r, 0, z + t)], B.wall, lo=True)
    B.sbox('F', f, -r, r, z - 0.35, z + 0.05, 0, 0.32, B.trim, lo=True)
    for u in (-4.8, -1.7, 1.7, 4.8):
        B.sbox('F', f, u - 0.62, u + 0.62, z + 0.35, z + 1.9, -3.4, -0.7, B.trim, lo=True)
        B.quad('F', f, u - 0.42, u + 0.42, z + 0.5, z + 1.6, -0.68, 'glass')
        B.sbox('F', f, u - 0.42, u + 0.42, z + 1.0, z + 1.07, -0.68, -0.64, B.frame)
        hood(B, 'F', f - 0.7, u, z + 1.75, 0.9, 'pediment', B.trim)
    for x in (-r + 0.4, 0, r - 0.4):
        chimney(B, x, 0.3, 0.7, 1.5, z + 1.6, 3.0, B.wall)
    return B


def greek_revival_row():
    return houses(6.0, 14.0, 11.2, ['brick:#a4513e', 'brick:#97493a', 'brick:#a4513e'], 'paint:#e9e3d3', [(1.9, 2.3, 'slab'), (5.0, 2.0, 'slab'), (8.0, 1.7, 'slab')], stoop_h=1.0, base=None, corn=(0.6, 0.4, 0.0), corn_mat='paint:#ece7da', frame='paint:#f1ede2', door_mat='paint:#1f3a2c')


def english_basement():
    def extra(B, i, u, wall):
        for v in (4.5,):
            balcony(B, 'F', B.d / 2, u, 5.0, 4.35, out=0.6, rail='metal:#22262a', slab=LIME)
    return houses(6.8, 17.0, 16.6, ['brick:#a7553f', LIME], LIME, [(1.2, 2.2, None), (4.7, 2.6, 'pediment'), (8.3, 2.1, 'slab'), (11.4, 2.0, 'slab'), (14.2, 1.7, None)], door='slab', stoop_h=0.35, base=LIME, extra=extra, corn=(0.8, 0.6, 0.7), door_mat='paint:#23332c', frame='paint:#efeadd')


def painted_row():
    return houses(5.8, 14.0, 12.4, ['paint:#e8e3d6', 'paint:#8fa3ad', 'paint:#c98f82', 'paint:#d9c48f'], 'paint:#f0ebde', [(2.5, 2.4, 'slab'), (5.9, 2.0, 'curve'), (8.9, 1.8, 'slab')], door='slab', stoop_h=1.4, base=None, corn=(0.8, 0.6, 0.6), corn_mat='paint:#3f4a48', frame='paint:#2d2f30', door_mat='paint:#7c2a28', mirror=True)


# ------------------------------------------------------------------ tenements
def tenement_deli():
    return tenement(7.8, 21.0, 5, 3, 'brick:#a14a38', 'stone:#d2c2a4', [('DELI', 'paint:#b3261e', 'paint:#e0b22e', 'plain:#fff2c8')], corn_mat='paint:#5c6a4e', door_at=0.86, top='pediment')


def tenement_laundry():
    return tenement(7.8, 21.0, 5, 3, 'brick:#cdb48a', 'stone:#e2d6bc', [('LAUNDROMAT', 'paint:#2a5f9e', None, 'plain:#f4f6f2')], corn_mat='paint:#8c4030', door_at=0.13, head='curve', fire_mat='metal:#3c5a47')


def tenement_pair():
    B = tenement(15.4, 22.0, 5, 6, 'brick:#a9553f', 'stone:#cdbb9c', [('NAILS', 'paint:#a8467a', None, 'plain:#ffffff'), ('SHOE REPAIR', 'paint:#2c4636', 'paint:#2c4636', 'plain:#efe2b8')], fire=(0.2, 0.8), corn_mat='paint:#74655a')
    B.sbox('F', B.d / 2, -0.12, 0.12, 0, 16.5, 0, 0.08, 'brick:#7c3d2e')
    return B


def tenement_four():
    """Four of them side by side, no two the same colour, as a block front has them."""
    w1, d, tall = 7.6, 21.0, (15.9, 16.6, 15.9, 17.2)
    looks = (('brick:#9c4837', 'stone:#cfc0a2', 'paint:#4d5a48', 'slab'), ('brick:#c7ab82', 'stone:#ddd0b4', 'paint:#7a3a2c', 'curve'), ('paint:#b9b3a6', 'paint:#e4dfd2', 'paint:#5a564e', 'slab'), ('brick:#7d4032', 'stone:#c9a98a', 'paint:#3f4740', 'pediment'))
    signs = (('HARDWARE', 'paint:#a33327'), ('PIZZA', 'paint:#1f6a3d'), ('CLEANERS', 'paint:#2b4f86'), ('BAR', 'paint:#26231f'))
    B = Building(4 * w1, d, COMMON, 'stone:#cfc0a2', frame='paint:#e6e1d4')
    f, r = d / 2, 2 * w1
    for i, ((wall, trim, corn, head), (name, colour), H) in enumerate(zip(looks, signs, tall)):
        u0, u = -r + i * w1, -r + (i + 0.5) * w1
        shell(B, H, par=0.5, cope=trim, roof='roof:#4a4947', w=w1, d=d, x=u)
        us, sills = spread(u0 + 0.2, u0 + w1 - 0.2, 3), [4.35 + k * 3.0 for k in range(4)]
        wins = coolers(B, 'F', f, [x for v in sills for x in hooded(B, 'F', f, us, v, 1.0, 1.8, head, trim)], 5, i)
        wins += [shop(u0 + 0.15, u0 + w1 - 1.7, 2.9, colour, door=0.8), door(u0 + w1 - 0.85, 1.05, 2.5, 'paint:#3b2a22')]
        fascia(B, 'F', f, u0 + 0.1, u0 + w1 - 1.6, 2.95, 0.62, colour, name)
        if i in (0, 2):
            awning(B, 'F', f, u0 + 0.15, u0 + w1 - 1.7, 2.93, colour, out=1.0, drop=0.6)
        B.facade('F', f, u0, u0 + w1, 0, H + 0.5, wall, wins)
        fire_escape(B, 'F', f, us[1], [v - 0.1 for v in sills], w=3.3, mat=(BLACK, 'metal:#3c5a47', BLACK, 'metal:#6b2f26')[i])
        B.sbox('F', f, u0, u0 + w1, 3.65, 3.85, 0, 0.14, trim)
        B.sbox('F', f, u0 + 0.05, u0 + w1 - 0.05, H - 0.1, H + 0.6, 0, 0.7, corn, lo=True, under=True)
        for k in range(8):
            x = u0 + 0.35 + k * (w1 - 0.7) / 7
            B.sbox('F', f, x - 0.09, x + 0.09, H - 0.75, H - 0.1, 0, 0.45, corn)
        penthouse(B, u - 1.5, 2.5, 2.2, 3.0, H, 2.2, COMMON)
    plain_sides(B, 16.4, (4.35, 7.35, 10.35, 13.35), COMMON, BLUE_STONE, back=12)
    water_tank(B, 5.5, 5.0, tall[2], r=1.4, h=2.7, legs=2.0)
    return B


def new_law_buff():
    return tenement(15.4, 25.0, 6, 5, 'brick:#d0b78c', 'stone:#ece2cb', [('PIZZA', 'paint:#1f6a3d', 'paint:#b02a23', 'plain:#ffffff'), ('PHARMACY', 'paint:#2a4f8c', None, 'plain:#ffffff')], fire=(0.27, 0.73), head='keys', top='curve', corn=(1.1, 0.85, 1.0), corn_mat='metal:#6f8f80', bands=(7.0, 16.2), storey=3.0)


def new_law_corner():
    """On a corner: shops round both sides, a chamfered doorway look, a deep cornice both ways."""
    w, d, floors = 15.0, 24.0, 6
    wall, trim, dark = 'brick:#a24d3a', 'stone:#e0d4b8', 'paint:#23402f'
    H = 3.8 + 5 * 3.0 + 0.4
    B = Building(w, d, wall, trim, frame='paint:#e6e1d4', same_sides=False)
    f, r = d / 2, w / 2
    shell(B, H, par=0.6, cope=trim, roof='roof:#4a4947')
    sills = [4.55 + i * 3.0 for i in range(5)]
    for s, b, q, n, shops_ in (('F', f, r, 5, ((-7.3, -1.0), (0.9, 7.3))), ('L', r, f, 7, ((3.6, 11.8),))):
        us = spread(-q + 0.2, q - 0.2, n)
        wins = [x for i, v in enumerate(sills) for x in hooded(B, s, b, us, v, 1.05, 1.8, ('slab', 'keys', 'slab', 'keys', 'curve')[i], trim)]
        wins = coolers(B, s, b, wins, 8, 3)
        for a, c in shops_:
            wins.append(shop(a, c, 3.0, dark, door=0.12 if s == 'F' and a < 0 else 0.6))
            fascia(B, s, b, a - 0.05, c + 0.05, 3.05, 0.65, dark, 'LUNCHEONETTE' if s == 'L' else ('COFFEE SHOP' if a < 0 else 'FLOWERS'), 'plain:#f1dfa6')
        if s == 'F':
            wins.append(door(0, 1.2, 2.6, 'paint:#3b2a22'))
        else:
            wins += row(us[:3], 1.2, 1.05, 1.7, sill=trim, lintel=trim)
        B.facade(s, b, -q, q, 0, H + 0.6, wall, wins)
        fire_escape(B, s, b, us[len(us) // 2] if s == 'F' else us[2], [v - 0.1 for v in sills], w=3.4)
        quoins(B, s, b, -q if s == 'F' else q, 4.0, H, trim)
    awning(B, 'F', f, -7.3, -1.0, 3.03, 'paint:#ece5d2', out=1.1, drop=0.65, stripe=dark)
    band(B, 'FL', 3.85, 0.26, 0.15)
    cornice(B, 'FL', H + 0.7, 1.1, 0.85, 'paint:#5c6a4e', brackets=0.9)
    plain_sides(B, H + 0.6, sills, COMMON, BLUE_STONE, back=5, sides='R')
    penthouse(B, 2.0, 4.0, 2.6, 3.4, H, 2.3, COMMON)
    water_tank(B, -2.5, 5.5, H, r=1.6, h=2.9, legs=2.1)
    return B


def irish_pub():
    B = tenement(7.8, 19.0, 4, 3, 'brick:#96503c', 'stone:#d8ccb0', [('MCGINTY\'S', 'paint:#12472f', None, 'plain:#e2bb55')], corn_mat='paint:#12472f', door_at=0.87, fire=(), storey=3.1, head='slab', top='slab', same=False)
    blade(B, -3.2, 4.4, 7.4, 'PUB', 'paint:#12472f', 'plain:#e2bb55', out=1.0)
    plain_sides(B, 3.7 + 3 * 3.1 + 1.05, (4.45, 7.55, 10.65), COMMON, BLUE_STONE, back=3)
    return B


def corner_bodega():
    w, d = 11.0, 19.0
    B = Building(w, d, 'brick:#b07a58', 'stone:#d6c8aa', frame='paint:#e6e1d4', same_sides=False)
    H, f, r, y, sills = 13.0, d / 2, w / 2, 'paint:#e3b32b', (4.5, 7.4, 10.3)
    shell(B, H, par=0.6, cope=B.trim)
    us, vs = spread(-r + 0.2, r - 0.2, 4), spread(-f + 0.2, f - 0.2, 6)
    B.facade('F', f, -r, r, 0, H + 0.6, B.wall, coolers(B, 'F', f, [x for v in sills for x in hooded(B, 'F', f, us, v, 1.05, 1.75, 'slab', B.trim)], 5, 2) + [shop(-5.3, 3.4, 2.9, 'metal:#5d6468', door=0.12), door(4.5, 1.1, 2.5, 'paint:#3b2a22')])
    B.facade('L', r, -f, f, 0, H + 0.6, B.wall, coolers(B, 'L', r, [x for v in sills for x in hooded(B, 'L', r, vs, v, 1.05, 1.75, 'slab', B.trim)], 7, 3) + [shop(4.6, 9.3, 2.9, 'metal:#5d6468', door=None)] + row(vs[:3], 1.3, 1.0, 1.5, sill=B.trim))
    for s, b, a, c, words in (('F', f, -5.4, 3.5, 'DELI  GROCERY'), ('L', r, 4.5, 9.4, 'COLD BEER')):
        fascia(B, s, b, a, c, 2.95, 0.85, y, words, 'plain:#b0201a', 0.25)
        awning(B, s, b, a, c, 2.95, y, out=1.2, drop=0.6, stripe='paint:#b8291f')
    for k in range(7):   # the fruit stand
        B.sbox('F', f, -3.9 + k, -3.05 + k, 0.55, 0.85, 0.05, 0.95, ('paint:#c8391f', 'paint:#e08a1e', 'paint:#6f9a2c', 'paint:#e2c531')[k % 4])
    B.sbox('F', f, -4.0, 3.2, 0, 0.55, 0.02, 1.0, 'paint:#5a4632', lo=True, top='paint:#a8752c')
    band(B, 'FL', 3.95, 0.22, 0.12)
    cornice(B, 'FL', H + 0.65, 0.95, 0.7, 'paint:#6a4b3a', brackets=0.8)
    fire_escape(B, 'L', r, vs[2], [v - 0.1 for v in sills], w=3.3)
    plain_sides(B, H + 0.6, sills, COMMON, BLUE_STONE, back=4, sides='R')
    penthouse(B, 1.5, 3.5, 2.4, 3.0, H, 2.2, COMMON)
    return B


def tenement_terracotta():
    """Red brick thick with white terracotta, 1906."""
    B = tenement(11.8, 24.0, 6, 4, 'brick:#a33e2f', 'paint:#eee7d6', [('SPIRITS', 'paint:#571f1b', None, 'plain:#ecd394'), ('BAGELS', 'paint:#d8c9a4', 'paint:#a86a2c', 'plain:#5a2f16')], head='pediment', arch_top=True, corn=(1.2, 0.9, 0.8), bands=(6.9, 12.9), fire=(0.5,), storey=3.05)
    for v in (7.35, 10.4, 13.45):
        for u in spread(-5.7, 5.7, 4):
            B.sbox('F', 12.0, u - 0.45, u + 0.45, v - 0.95, v - 0.5, 0, 0.07, 'paint:#eee7d6')
    quoins(B, 'F', 12.0, -5.9, 4.1, 19.0, B.trim)
    quoins(B, 'F', 12.0, 5.9, 4.1, 19.0, B.trim)
    return B


def budget_hotel():
    B = tenement(7.8, 22.0, 6, 3, 'paint:#a9a79f', 'paint:#d9d6cb', [], head='slab', top='slab', corn_mat='paint:#5f5d57', fire=(), same=False, door_at=0.5, storey=2.95)
    blade(B, 2.6, 6.0, 14.5, 'HOTEL', 'paint:#a3231d', out=1.35)
    B.sbox('F', 11.0, -1.4, 1.4, 2.95, 3.3, 0, 1.6, 'paint:#7e1c18', lo=True, under=True, own=True)
    plain_sides(B, 3.7 + 5 * 2.95 + 1.05, [4.45 + i * 2.95 for i in range(5)], COMMON, BLUE_STONE, back=3)
    return B


def tenement_tank():
    return tenement(15.4, 24.0, 6, 6, 'brick:#8c4535', 'stone:#c8b592', [('BOOKS', 'paint:#24395a', None, 'plain:#f1e6c4'), ('RECORDS', 'paint:#1e1e1f', None, 'plain:#e6c04b'), ('NOODLES', 'paint:#b3261e', 'paint:#b3261e', 'plain:#ffe7b0')], fire=(0.25, 0.75), head='curve', top='curve', tank=True, corn_mat='paint:#3f4a44', storey=3.0, door_at=0.5)


# ------------------------------------------------------------------ apartment houses
def court_apartments():
    return flats(30.0, 25.0, 6, 9, 'brick:#c39a70', LIME, LIME, court=(8.0, 9.0), corn=None, name='THE BELMORE', head='keys')


def tudor_flats():
    w = 24.0
    B = flats(w, 21.0, 6, 7, 'brick:#9a5a44', 'stone:#cdbd9c', 'stone:#b8a68a', corn=None, name='TUDOR ARMS', frame='paint:#3a2f28', par=0.5)
    f, H, half = 10.5, 4.2 + 5 * 3.1 + 0.3, 'paint:#e5dcc4'
    for u in (-7.6, 7.6):   # two gables of timber and plaster
        P = [(u - 3.4, H - 3.1), (u + 3.4, H - 3.1), (u + 3.4, H + 0.9), (u, H + 4.4), (u - 3.4, H + 0.9)]
        B.poly([at('F', a, v, 0.3, f) for a, v in P], half, lo=True)
        B.poly([at('F', a, v, -0.6, f) for a, v in P[::-1] if v > H], 'brick:#9a5a44', lo=True, own=True)
        for (a, v), (c, z) in ((P[1], P[2]), (P[2], P[3]), (P[3], P[4]), (P[4], P[0])):
            B.poly([at('F', a, v, 0.3, f), at('F', a, v, -0.6, f), at('F', c, z, -0.6, f), at('F', c, z, 0.3, f)], 'roof:#5a4a40', lo=True)
        for x in (-3.3, -1.7, 0.0, 1.7, 3.3):
            B.sbox('F', f, u + x - 0.11, u + x + 0.11, H - 3.1, H + 0.9 + (3.4 - abs(x)) * 0.95, 0.3, 0.37, 'paint:#3a2a20')
        for v in (H - 3.1, H - 0.4, H + 0.9):
            B.sbox('F', f, u - 3.4, u + 3.4, v, v + 0.2, 0.3, 0.37, 'paint:#3a2a20')
        for x in (-0.85, 0.85):
            B.quad('F', f, u + x - 0.6, u + x + 0.6, H - 2.5, H - 0.9, 0.34, 'glass')
            B.sbox('F', f, u + x - 0.03, u + x + 0.03, H - 2.5, H - 0.9, 0.34, 0.38, 'paint:#3a2a20')
    return B


def deco_flats():
    stripe = 'brick:#8a4a36'

    def windows(B, b, us, sills):
        out = []
        for i, v in enumerate(sills):
            for k, u in enumerate(us):
                out += row([u], v, 1.9 if k in (0, len(us) - 1) else 1.4, 1.7, kind='chi' if k in (0, len(us) - 1) else 'dh2')
            for j in range(4):
                B.sbox('F', b, -B.w / 2, B.w / 2, v + 0.15 + j * 0.42, v + 0.33 + j * 0.42, -0.01, 0.03, stripe)
        for u in (us[2] + 1.6, -(us[2] + 1.6)):
            B.sbox('F', b, u - 0.3, u + 0.3, 4.0, 20.9, 0, 0.3, 'paint:#e9ddc0', lo=True)
            for j in range(5):
                B.sbox('F', b, u - 0.42 + j * 0.08, u + 0.42 - j * 0.08, 20.0 + j * 0.3, 20.3 + j * 0.3, 0, 0.36 - j * 0.03, 'paint:#e9ddc0')
        return out
    return flats(24.0, 22.0, 6, 7, 'brick:#d6be94', 'paint:#e9ddc0', 'stone:#6d6a66', corn=None, name='PARK VISTA', win_fn=windows, frame='metal:#5d6a5f', tank=True)


def georgian_flats():
    B = flats(21.0, 23.0, 6, 7, 'brick:#9d4a39', 'stone:#ddd2ba', 'stone:#ddd2ba', corn=(1.0, 0.7, 0.8), head='keys', win=(1.15, 1.8, 'dh'), frame='paint:#efeadd', canopy='paint:#1f4632')
    for u in (-10.5, 10.5):
        quoins(B, 'F', 11.5, u, 4.4, 20.0, B.trim)
    return B


def beaux_arts_flats():
    w, d, z = 20.0, 22.0, 19.6
    B = Building(w, d, 'stone:#d3c8b0', 'stone:#e6dcc6', frame='paint:#2f332f')
    f, r, us = d / 2, w / 2, spread(-9.6, 9.6, 6)
    for p, q in (((-r, -f), (r, -f)), ((r, -f), (r, f)), ((r, f), (-r, f)), ((-r, f), (-r, -f))):
        B.poly([p + (0,), q + (0,), q + (z,), p + (z,)], B.wall, lo=True, hi=False)
    sills = [5.1 + i * 3.1 for i in range(5)]
    B.facade('F', f, -r, r, 0, 4.4, 'stone:#c6baa0', row([u for u in us if abs(u) > 2.4], 1.2, 1.4, 2.4, kind='dh2', arch=0.7, hood=B.trim) + [door(0, 2.2, 3.1, 'metal:#2f3b33')])
    hood(B, 'F', f, 0, 3.1, 2.7, 'curve', B.trim)
    B.facade('F', f, -r, r, 4.4, z, B.wall, [x for i, v in enumerate(sills) for x in hooded(B, 'F', f, us, v, 1.25, 1.95, ('pediment', 'slab', 'slab', 'keys', 'curve')[i], B.trim)])
    for v, uu in ((8.0, us), (17.3, us[1:5])):
        for u in uu:
            balcony(B, 'F', f, u, 1.9, v, out=0.55, rail='metal:#22262a', slab=B.trim) if v < 9 else B.sbox('F', f, u - 0.9, u + 0.9, v - 0.2, v, 0, 0.35, B.trim)
    B.sbox('F', f, -r, r, 4.2, 4.6, 0, 0.25, B.trim)
    cornice(B, 'F', z + 0.1, 0.9, 0.8, brackets=0.8)
    plain_sides(B, z, sills, 'brick:#bfa684', B.trim, n=5, back=7)
    mansard(B, z, 4.2, 1.5, 'roof:#4c5560', us=us, w=w, d=d)
    B.sbox('F', f, -r, r, z + 4.1, z + 4.35, -1.65, -1.35, 'metal:#5d7a6c')
    penthouse(B, 0, 4.0, 5.0, 4.0, z + 4.2, 2.4, 'brick:#bfa684')
    return B


def artists_studios():
    """West 67th Street: rooms two floors high behind great north windows."""
    w, d, H = 18.0, 22.0, 24.0
    B = Building(w, d, 'brick:#7c4636', 'stone:#c9b48c', frame='metal:#2b332f')
    shell(B, H, par=1.0)
    f, r, us = d / 2, w / 2, (-5.7, 0.0, 5.7)
    wins = [door(0, 2.0, 3.0, 'paint:#3a2a1e')] + row([-5.7, 5.7], 1.1, 3.6, 2.4, kind='chi', sill=B.trim, lintel=B.trim)
    hood(B, 'F', f, 0, 3.0, 2.6, 'pediment', B.trim)
    for v in (5.2, 11.4, 17.6):
        wins += row(us, v, 4.1, 4.6, kind='steel6', depth=0.35, arch=1.4 if v > 17 else 0, hood=B.trim if v > 17 else None, sill=B.trim)
        for u in us:
            B.sbox('F', f, u - 2.05, u + 2.05, v + 2.2, v + 2.45, -0.3, 0.04, B.trim)
    B.facade('F', f, -r, r, 0, H + 1.0, B.wall, wins)
    for u in (-8.6, -2.85, 2.85, 8.6):
        B.sbox('F', f, u - 0.4, u + 0.4, 4.4, H - 0.6, 0, 0.18, B.wall)
        B.sbox('F', f, u - 0.5, u + 0.5, H - 0.6, H - 0.1, 0, 0.3, B.trim)
    band(B, 'F', 4.2, 0.35, 0.2)
    gable(B, 'F', f, -r, r, H + 1.0, ((0.34, 0.8), (0.18, 0.7)), B.wall)
    cornice(B, 'F', H + 1.0, 0.7, 0.45)
    plain_sides(B, H + 1.0, [1.6 + i * 3.1 for i in range(7)], 'brick:#a98a6a', BLUE_STONE, n=5, back=6)
    water_tank(B, 4.0, 5.0, H, r=1.7, h=3.1, legs=2.4)
    penthouse(B, -4.0, 4.5, 4.0, 4.0, H, 3.0, 'brick:#a98a6a')
    return B


def apartment_hotel():
    B = flats(18.0, 24.0, 9, 5, 'brick:#b9825e', 'stone:#e0d5bc', 'stone:#e0d5bc', base_h=4.6, storey=3.05, corn=(1.1, 0.85, 1.0), head='keys', name='THE WARRINGTON', canopy='paint:#6d1f22', win=(1.3, 1.75, 'dh2'))
    for z in (10.8, 23.0):
        band(B, 'F', z, 0.3, 0.16)
    return B


# ------------------------------------------------------------------ lofts
def iron_white():
    return loft(11.6, 26.0, 5, 5, 'paint:#e6e2d6', 'paint:#efebe0', iron('paint:#e6e2d6', 0.7), storey=4.0, corn=(1.3, 0.95, 0.8), shops=('GALLERY', None, 'ANTIQUES'), frame='paint:#33383a')


def iron_green():
    return loft(15.0, 26.0, 6, 6, 'paint:#7f9384', 'paint:#93a797', iron('paint:#7f9384', 0.55), storey=3.8, corn=(1.4, 1.0, 0.8), shops=('LAMPS', 'FABRICS', None, 'BUTTONS'), frame='paint:#e2ddd0')


def iron_mansard():
    B = loft(15.0, 25.0, 5, 5, 'paint:#d8c9a6', 'paint:#e5d8b8', iron('paint:#d8c9a6', 0, True), storey=4.0, corn=(1.1, 0.9, 0.8), shops=('DRY GOODS', None, 'HATS'), frame='paint:#4a3a2c', tank=False, par=0.3)
    mansard(B, 21.2, 4.0, 1.3, 'roof:#505a66', us=spread(-7.4, 7.4, 5), size=(1.3, 1.9), d=24.0)
    return B


def garment_loft():
    return loft(22.0, 28.0, 8, 5, 'brick:#c4a075', 'stone:#e4d8bc', tripart('stone:#e4d8bc'), base_h=5.0, storey=3.8, corn=(1.3, 1.0, 1.1), shops=('TEXTILES', None, 'TRIMMINGS', None, 'FURS'))


def brick_loft():
    return loft(18.0, 27.0, 7, 4, 'brick:#994735', 'stone:#cbb58f', tripart('stone:#cbb58f'), base_h=4.8, storey=3.85, corn=(1.2, 0.9, 1.0), shops=('PAPER', None, 'TYPE'), corn_mat='metal:#6f8f80')


def store_loft():
    return loft(11.8, 27.0, 7, 3, 'stone:#d2c6ab', 'stone:#e4dac2', tripart('stone:#e4dac2', False), base_h=5.0, storey=3.75, corn=(1.4, 1.1, 0.8), shops=('PIANOS', 'MUSIC'), corn_mat='metal:#5d7a6c')


def chelsea_warehouse():
    """Great round arches four floors high, iron shutters, a hoist."""
    w, d, H = 28.0, 26.0, 22.0
    B = Building(w, d, 'brick:#8d4634', 'stone:#b9a283', frame='metal:#33403a')
    shell(B, H, par=1.0)
    f, r, us = d / 2, w / 2, spread(-14, 14, 5)
    wins = [rollup(u, 3.6, 3.7, ('paint:#2f4a3c', 'corr:#7d8588')[i % 2]) for i, u in enumerate(us)]
    for u in us:
        wins.append(win(u, 5.2, 3.9, 12.4, kind='steel', depth=0.55, arch=1.95, hood=B.trim))
        for v in (8.2, 11.4, 14.6):
            B.sbox('F', f, u - 1.95, u + 1.95, v, v + 0.55, -0.5, -0.12, 'brick:#7a3c2c')
        for e in (-1, 1):
            for v in (5.3, 8.85, 12.05):
                B.sbox('F', f, u + e * 2.3 - 0.33, u + e * 2.3 + 0.33, v, v + 2.2, 0, 0.09, 'paint:#3a5a4a')
        wins += row([u - 1.3, u, u + 1.3], 18.9, 0.85, 1.6, kind='dh', arch=0.42, sill=B.trim)
    B.facade('F', f, -r, r, 0, H + 1.0, B.wall, wins)
    band(B, 'FRL', 4.4, 0.35, 0.18)
    band(B, 'F', 18.2, 0.3, 0.16)
    for k in range(29):
        u = -r + 0.5 + k * (w - 1) / 28
        B.sbox('F', f, u - 0.2, u + 0.2, H - 0.5, H + 0.15, 0, 0.26, B.wall)
    B.sbox('F', f, -r, r, H + 0.15, H + 1.0, 0, 0.3, B.wall, lo=True)
    B.sbox('F', f, -7.5, 7.5, H + 0.25, H + 0.9, 0.3, 0.33, 'plain:#e2d7bd')
    B.text('F', f, 0, H + 0.58, 0.5, 'HUDSON TERMINAL STORES', 'plain:#5a2c20', 0.35, 14.0)
    vs = spread(-13, 13, 5)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 1.0, B.wall, [x for v in (1.2, 5.6, 9.0, 12.4, 15.8) for x in row(vs, v, 2.0, 2.2, kind='steel', arch=0.4, sill=B.trim)])
    B.facade('B', f, -r, r, 0, H + 1.0, B.wall, [x for v in (5.6, 9.0, 12.4, 15.8) for x in row(us, v, 2.0, 2.2, kind='steel', arch=0.4, sill=B.trim)] + [rollup(u, 3.6, 3.7) for u in us[1:4]])
    penthouse(B, -6, 4, 5, 5, H, 3.4, COMMON)
    water_tank(B, 6.0, 4.5, H, r=1.9, h=3.4, legs=2.4)
    return B


# ------------------------------------------------------------------ mansions
def beaux_arts_mansion():
    w, d, z = 13.0, 21.0, 15.6
    B = Building(w, d, 'stone:#d9cfba', 'stone:#ece4d2', frame='paint:#2b2f2c')
    f, r, us = d / 2, w / 2, (-4.1, 0.0, 4.1)
    for p, q in (((-r, -f), (r, -f)), ((r, -f), (r, f)), ((r, f), (-r, f)), ((-r, f), (-r, -f))):
        B.poly([p + (0,), q + (0,), q + (z,), p + (z,)], B.wall, lo=True, hi=False)
    wins = [porch(B, 'F', f, 0, 0.5, 1.6, 3.0, B.trim, 'curve', 'metal:#24332b')] + row([-4.1, 4.1], 1.2, 1.7, 2.5, kind='dh2', arch=0.85, hood=B.trim)
    wins += hooded(B, 'F', f, us, 5.4, 1.6, 3.2, 'pediment', B.trim, kind='tall', arch=0.8) + hooded(B, 'F', f, us, 10.0, 1.5, 2.1, 'slab', B.trim, kind='dh2') + row(us, 13.3, 1.4, 1.5, kind='dh2', sill=B.trim)
    B.facade('F', f, -r, r, 0, 4.6, 'stone:#cbbfa6', [x for x in wins if x['v0'] < 4])
    B.facade('F', f, -r, r, 4.6, z, B.wall, [x for x in wins if x['v0'] >= 4])
    stoop(B, 0, 0.5, B.trim, w=2.6, run=0.7, land=0.8)
    B.sbox('F', f, -r, r, 4.4, 4.9, 0, 0.3, B.trim)
    balcony(B, 'F', f, 0, 9.4, 5.1, out=0.9, rail='stone:#ece4d2', slab=B.trim)
    for u in (-6.1, -2.05, 2.05, 6.1):
        B.sbox('F', f, u - 0.3, u + 0.3, 5.0, 12.6, 0, 0.22, B.trim)
        B.sbox('F', f, u - 0.42, u + 0.42, 12.1, 12.7, 0, 0.34, B.trim)
    cornice(B, 'F', z + 0.1, 0.9, 0.75, brackets=0.6)
    plain_sides(B, z, (1.6, 5.6, 9.6, 12.8), 'brick:#c4ab88', B.trim, n=4, back=4)
    mansard(B, z, 3.6, 1.5, 'roof:#4a535d', us=us, size=(1.4, 1.8))
    for x in (-r + 0.6, r - 0.6):
        chimney(B, x, 2.0, 0.9, 2.4, z + 2.0, 3.6, B.trim)
    return B


def marble_townhouse():
    w, d, H = 8.4, 21.0, 18.0
    B = Building(w, d, 'stone:#e6e2d8', 'stone:#f0ece2', frame='paint:#3a3f3d')
    shell(B, H, par=0.9)
    f, r = d / 2, w / 2
    wins = [porch(B, 'F', f, -2.6, 0.4, 1.3, 2.8, B.trim, 'slab', 'paint:#1c1f1e')] + row([0.9, 3.0], 1.1, 1.3, 2.3, kind='dh2', sill=B.trim, lintel=B.trim) + hooded(B, 'F', f, (-2.6, 0, 2.6), 15.0, 1.2, 1.7, 'slab', B.trim)
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, wins)
    bay_front(B, 'F', f, 0, 6.6, 4.4, 14.0, 1.2, B.wall, (5.4, 8.6, 11.7), win_h=1.9, sides=5)
    balcony(B, 'F', f, 0, 7.4, 14.4, out=1.2, rail='metal:#22262a', slab=B.trim)
    cornice(B, 'F', H + 0.95, 0.8, 0.6, brackets=0.5)
    plain_sides(B, H + 0.9, (1.6, 5.4, 8.6, 11.7, 14.9), 'brick:#c9b596', B.trim, n=4, back=3)
    chimney(B, 3.3, 1.0, 0.8, 1.6, H, 2.4, B.trim)
    B.box(-1.2, 1.2, 2.0, 5.0, H, H + 0.8, 'glass', lo=True, own=True)
    return B


def georgian_mansion():
    w, d, H = 16.0, 19.0, 13.4
    B = Building(w, d, 'brick:#a04b3a', 'paint:#efeadd', frame='paint:#f3efe4')
    shell(B, H, par=0.8, cope=B.trim)
    f, r, us = d / 2, w / 2, spread(-8, 8, 5)
    wins = [porch(B, 'F', f, 0, 0.6, 1.5, 2.8, B.trim, 'pediment', 'paint:#1b1d1c')] + hooded(B, 'F', f, [u for u in us if abs(u) > 1], 1.3, 1.25, 2.3, 'keys', B.trim) + hooded(B, 'F', f, us, 5.2, 1.25, 2.5, 'pediment', B.trim) + hooded(B, 'F', f, us, 9.4, 1.25, 2.0, 'keys', B.trim)
    B.facade('F', f, -r, r, 0, H + 0.8, B.wall, wins)
    B.sbox('F', f, -1.9, 1.9, 3.9, 4.3, 0, 1.9, B.trim, lo=True, under=True)
    for e in (-1.6, 1.6):
        B.prism(*at('F', e, 0, 1.6, f)[:2], 0.2, 0.0, 3.9, 8, B.trim, lo=True)
    stoop(B, 0, 0.6, B.trim, w=3.4, run=0.7, land=1.9)
    for u in us:
        for e in (-1, 1):
            B.sbox('F', f, u + e * 0.92 - 0.25, u + e * 0.92 + 0.25, 9.4, 11.4, 0, 0.06, 'paint:#1f3a2c')
    for u in (-8, 8):
        quoins(B, 'F', f, u, 0, H, B.trim)
    cornice(B, 'F', H + 0.85, 0.8, 0.6, brackets=0.6)
    plain_sides(B, H + 0.8, (1.5, 5.4, 9.4), B.wall, B.trim, n=4, back=5)
    for x in (-r + 0.7, r - 0.7):
        for y in (-3.0, 4.0):
            chimney(B, x, y, 0.9, 1.9, H, 2.6, B.wall)
    return B


# ------------------------------------------------------------------ everything else
def broadway_theatre():
    w, d, H = 27.0, 27.0, 15.6
    B = Building(w, d, 'brick:#c2976c', 'stone:#e6d8b8', frame='metal:#2f2b28', same_sides=False)
    shell(B, H, par=1.0, roof='roof:#565450')
    f, r = d / 2, w / 2
    wins = [shop(u - 1.5, u + 1.5, 3.0, 'metal:#a8893f', door=0.5, panes=2) for u in (-5.1, -1.7, 1.7, 5.1)] + [door(-11.5, 1.8, 2.6, 'paint:#7a1f1d'), door(11.5, 1.8, 2.6, 'paint:#7a1f1d')]
    for u in (-7.2, -2.4, 2.4, 7.2):
        wins.append(win(u, 7.4, 2.9, 5.6, kind='steel', depth=0.6, arch=1.45, hood=B.trim))
    B.facade('F', f, -r, r, 0, H + 1.0, B.wall, wins)
    for u in (-9.6, -4.8, 0.0, 4.8, 9.6):
        B.sbox('F', f, u - 0.45, u + 0.45, 6.6, 13.4, 0, 0.3, B.trim)
        B.sbox('F', f, u - 0.65, u + 0.65, 13.0, 13.7, 0, 0.45, B.trim)
    for u in (-11.7, 11.7):   # posters
        B.sbox('F', f, u - 1.0, u + 1.0, 7.6, 12.2, 0, 0.12, 'paint:#7a1f1d')
        B.sbox('F', f, u - 0.8, u + 0.8, 7.9, 11.9, 0.12, 0.15, 'plain:#e0a63a')
        B.sbox('F', f, u - 0.5, u + 0.5, 8.6, 10.2, 0.15, 0.17, 'plain:#2c3f66')
    marquee(B, 0, 17.0, 3.3, 2.3, 3.6, 'MIDNIGHT REVUE', 'paint:#9c1f1c', small='TONIGHT 8 PM')
    blade(B, 9.9, 6.4, 15.8, 'GLORIANA', 'paint:#9c1f1c', 'plain:#ffe4a0', out=1.7, gap=0.5)
    cornice(B, 'F', H + 1.05, 1.1, 0.8, brackets=0.9)
    plain_sides(B, H + 1.0, (), 'brick:#a87f5c', n=0, back=2)
    B.box(-9.0, 9.0, 3.0, 12.6, H, H + 7.0, 'brick:#a87f5c', lo=True, own=True, top='roof:#565450')   # the fly tower
    B.sbox('F', -3.0, -8.0, 8.0, H + 3.2, H + 6.2, 0.02, 0.05, 'plain:#e2d3b0')
    B.text('F', -3.0, 0, H + 4.7, 1.9, 'GLORIANA', 'plain:#8c231d', 0.08, 14.5)
    return B


def firehouse():
    w, d, H = 8.6, 22.0, 11.6
    red, lime = 'paint:#a8221c', 'stone:#d9ccb0'
    B = Building(w, d, 'brick:#a04a38', lime, frame='paint:#a8221c')
    shell(B, H, par=0.9)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, 5.2, lime, [rollup(0.4, 4.6, 4.2, red, lights=True), door(-3.35, 1.0, 2.5, red)])
    B.facade('F', f, -r, r, 5.2, H + 0.9, B.wall, hooded(B, 'F', f, (-2.6, 0, 2.6), 6.1, 1.35, 2.1, 'slab', lime, kind='dh2') + row((-2.6, 0, 2.6), 9.3, 1.35, 1.7, kind='dh2', arch=0.67, hood=lime, sill=lime))
    fascia(B, 'F', f, -3.9, 3.9, 4.35, 0.65, red, 'ENGINE COMPANY', 'plain:#f0d48a', 0.14)
    B.sbox('F', f, -r, r, 5.05, 5.35, 0, 0.22, lime)
    for u in (-r, r):
        quoins(B, 'F', f, u, 5.4, H, lime)
    gable(B, 'F', f, -2.6, 2.6, H + 0.9, ((1.0, 0.6), (0.5, 0.5)), B.wall)
    B.sbox('F', f, -0.5, 0.5, H + 0.5, H + 1.4, 0, 0.1, 'plain:#d8b04a')
    cornice(B, 'F', H + 0.95, 0.7, 0.45, brackets=0.7)
    B.sbox('F', f, 3.5, 3.58, 6.0, 6.08, 0, 2.2, 'metal:#c9cbca', lo=True)
    B.sbox('F', f, 3.52, 3.56, 4.9, 6.0, 0.9, 2.1, 'paint:#a8221c', lo=True)
    plain_sides(B, H + 0.9, (6.1, 9.2), COMMON, BLUE_STONE, n=4, back=3)
    B.box(1.0, 3.2, 3.0, 5.2, H, H + 4.2, B.wall, lo=True, own=True, top='metal:#5d7a6c')
    return B


def carriage_house():
    w, d, H = 8.0, 17.0, 7.4
    B = Building(w, d, 'brick:#9e5642', 'stone:#c9b591', frame='paint:#e9e3d3')
    shell(B, H, par=0.3)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.3, B.wall, [win(0, 0.0, 3.4, 3.6, kind='pair', depth=0.4, arch=1.2, hood=B.trim, glass='paint:#2c5444', frame='paint:#1f3e32'), door(-2.9, 1.0, 2.4, 'paint:#2c5444'), win(2.9, 1.1, 1.0, 1.5, sill=B.trim, arch=0.4, hood=B.trim)] + hooded(B, 'F', f, (-2.6, 2.6), 4.8, 1.05, 1.6, 'curve', B.trim) + [win(0, 4.4, 1.6, 2.1, kind='pair', depth=0.3, frame='paint:#1f3e32', arch=0.5, hood=B.trim)])
    band(B, 'F', 3.95, 0.22, 0.12)
    gable(B, 'F', f, -r, r, H + 0.3, ((0.7, 0.55), (0.42, 0.55), (0.18, 0.5)), B.wall)
    B.sbox('F', f, -0.07, 0.07, 7.3, 7.5, 0, 1.3, 'metal:#2a2c2e', lo=True)   # the hay hoist
    plain_sides(B, H + 0.3, (4.6,), COMMON, BLUE_STONE, n=3, back=3)
    B.box(-1.5, 1.5, 0.0, 3.0, H, H + 0.7, 'glass', lo=True, own=True)
    return B


def parking_garage():
    w, d, H = 23.0, 27.0, 14.4
    B = Building(w, d, 'brick:#b98d63', 'stone:#cfc0a0', frame='metal:#4a524e', same_sides=False)
    shell(B, H, par=1.0, roof='roof:#77756f')
    f, r, us, y = d / 2, w / 2, spread(-11.5, 11.5, 5), 'paint:#e0b02a'
    wins = [rollup(-6.9, 5.4, 3.5, 'plain:#23262a'), rollup(0, 5.4, 3.5, 'plain:#23262a'), shop(4.2, 10.6, 3.0, 'metal:#4a524e', door=0.8)]
    wins += [x for v in (5.0, 8.2, 11.4) for x in row(us, v, 3.4, 1.9, kind='steel6', sill=B.trim, lintel=B.trim)]
    B.facade('F', f, -r, r, 0, H + 1.0, B.wall, wins)
    B.sbox('F', f, -r, 3.4, 3.6, 4.5, 0, 0.3, y)
    B.text('F', f, -4.0, 4.05, 0.6, 'PARK  24 HOURS', 'plain:#1d1d1d', 0.32, 13.0)
    B.text('F', f, 7.4, 3.7, 0.5, 'CARS WASHED', 'plain:#3a2c1c', 0.04, 6.0)
    blade(B, 10.6, 6.2, 13.8, 'GARAGE', y, 'plain:#1d1d1d', out=1.5)
    gable(B, 'F', f, -5.0, 5.0, H + 1.0, ((1.0, 0.6), (0.5, 0.5)), B.wall)
    band(B, 'F', H + 0.1, 0.25, 0.12)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 1.0, B.wall, [x for v in (5.0, 8.2, 11.4) for x in row(spread(-f, f, 5), v, 3.2, 1.9, kind='steel6', sill=B.trim)])
    B.facade('B', f, -r, r, 0, H + 1.0, B.wall, [x for v in (5.0, 8.2, 11.4) for x in row(us, v, 3.2, 1.9, kind='steel6', sill=B.trim)])
    penthouse(B, 5.5, 5.0, 6.0, 6.0, H, 3.2, B.wall)
    return B


def taxpayer_shops():
    """One storey of shops, put up to pay the taxes on the lot."""
    w, d, H = 23.0, 17.0, 4.9
    B = Building(w, d, 'brick:#b48660', 'stone:#ddd0b2')
    shell(B, H, par=0.7)
    f, r = d / 2, w / 2
    looks = (('PIZZA', 'paint:#1f6a3d', 'paint:#b02a23'), ('LIQUORS', 'paint:#5b1f1c', None), ('HARDWARE', 'paint:#c58a1f', None), ('NAIL SALON', 'paint:#a8467a', 'paint:#a8467a'), ('CHECK CASHING', 'paint:#2a4f8c', None))
    wins = []
    for i, (name, colour, cloth) in enumerate(looks):
        a, c = -r + 0.2 + i * 4.52, -r + 4.52 + i * 4.52
        wins.append(shop(a + 0.1, c - 0.1, 3.0, 'metal:#5d6468', door=0.8))
        fascia(B, 'F', f, a, c, 3.05, 0.95, colour, name, 'plain:#fff6dc', 0.22)
        if cloth:
            awning(B, 'F', f, a + 0.1, c - 0.1, 3.03, cloth, out=1.1, drop=0.6)
    B.facade('F', f, -r, r, 0, H + 0.7, B.wall, wins)
    for i in range(6):
        u = -r + i * 4.6
        B.sbox('F', f, max(-r, u - 0.18), min(r, u + 0.18), 0, H + 0.7, 0, 0.12, B.trim)
    gable(B, 'F', f, -4.0, 4.0, H + 0.7, ((1.0, 0.5), (0.45, 0.45)), B.wall)
    plain_sides(B, H + 0.7, (2.4,), COMMON, BLUE_STONE, n=2, h=1.1, back=6)
    for x, y in ((-7, 2), (-1, 3.5), (6, 1)):
        B.box(x - 1, x + 1, y - 0.8, y + 0.8, H, H + 1.3, 'metal:#9da3a4', lo=True, own=True)
    return B


def diner():
    w, d, H = 15.0, 8.5, 3.9
    steel, red = 'metal:#c6cbcd', 'paint:#b3261e'
    B = Building(w, d, steel, steel, frame='metal:#8d9396')
    f, r = d / 2, w / 2
    B.box(-r, r, -f, f, 0, H, steel, lo=True, top='roof:#9b9d9c')
    for s, b, q in (('F', f, r), ('R', r, f), ('B', f, r), ('L', r, f)):
        n = max(3, round(2 * q / 1.6))
        for k in range(n):
            u = -q + 2 * q * (k + 0.5) / n
            if s == 'B' and k % 3:
                continue
            B.quad(s, b, u - 0.68, u + 0.68, 1.35, 2.65, 0.04, 'shop')
            for e in (-0.72, 0.72):
                B.sbox(s, b, u + e - 0.05, u + e + 0.05, 1.3, 2.7, 0, 0.07, 'metal:#8d9396')
        for v, m in ((0.35, red), (0.95, red), (2.9, red), (1.22, 'metal:#dfe3e4'), (2.72, 'metal:#dfe3e4'), (0.62, 'metal:#dfe3e4')):
            B.sbox(s, b, -q, q, v, v + 0.13, 0, 0.06, m)
    B.sbox('F', f, -1.2, 1.2, 0, 3.2, 0, 1.3, steel, lo=True)
    B.quad('F', f, -0.8, 0.8, 0.15, 2.5, 1.33, 'shop')
    B.sbox('F', f, -0.04, 0.04, 0.15, 2.5, 1.3, 1.38, 'metal:#8d9396')
    B.sbox('F', f, -5.2, 5.2, H + 0.2, H + 1.9, -1.0, -0.75, red, lo=True)
    B.text('F', f, 0, H + 1.05, 1.25, 'STARLITE DINER', 'plain:#fff1c4', -0.72, 9.8)
    for u in (-4.6, 0, 4.6):
        B.sbox('F', f, u - 0.06, u + 0.06, H, H + 0.2, -0.95, -0.8, 'metal:#5a5f62')
    B.box(2.5, 4.3, 0.8, 2.4, H, H + 1.1, 'metal:#a9adaf', lo=True, own=True)
    return B


def public_school():
    """A city school, 1905: brick and limestone, wide classroom windows, gables like a college's."""
    w, d, H = 32.0, 22.0, 18.6
    B = Building(w, d, 'brick:#a9654c', 'stone:#dccfb2', frame='paint:#e9e3d3')
    f, r, cw, cd = d / 2, w / 2, 14.0, 5.0
    wing = (w - cw) / 2
    sills = (1.5, 5.6, 9.7, 13.8)
    for e in (-1, 1):
        x = e * (r - wing / 2)
        shell(B, H, par=0.4, w=wing, d=d, x=x)
        us = (x - 2.35, x + 2.35)
        B.facade('F', f, x - wing / 2, x + wing / 2, 0, H + 0.4, B.wall, [q for v in sills for q in row(us, v, 3.6, 2.7, kind='steel', sill=B.trim, lintel=B.trim)])
        gable(B, 'F', f, x - wing / 2, x + wing / 2, H + 0.4, ((0.86, 0.9), (0.6, 0.9), (0.34, 0.9)), B.wall)
        B.quad('F', f, x - 0.7, x + 0.7, H - 0.5, H + 1.6, 0.03, 'glass')
        hood(B, 'F', f, x, H + 1.6, 1.5, 'curve', B.trim)
        for u in (x - wing / 2, x + wing / 2):
            quoins(B, 'F', f, u if abs(u) > r - 0.1 else u, 0, H, B.trim) if abs(u) > r - 0.1 else None
    shell(B, H, par=0.4, w=cw, d=d - cd, y=cd / 2)
    us, b = spread(-cw / 2, cw / 2, 3), f - cd
    B.facade('F', b, -cw / 2, cw / 2, 0, H + 0.4, B.wall, [door(0, 2.6, 3.0, 'paint:#2b4a3a')] + row((us[0], us[2]), 1.5, 3.4, 2.7, kind='steel', sill=B.trim, lintel=B.trim) + [q for v in sills[1:] for q in row(us, v, 3.4, 2.7, kind='steel', sill=B.trim, lintel=B.trim)])
    hood(B, 'F', b, 0, 3.0, 3.2, 'pediment', B.trim)
    B.sbox('F', b, -6.0, 6.0, 4.35, 5.05, 0, 0.12, B.trim)
    B.text('F', b, 0, 4.7, 0.5, 'PUBLIC SCHOOL', 'plain:#4a3a2a', 0.14, 10.5)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.4, B.wall, [q for v in sills for q in row(spread(-f, f, 4), v, 3.0, 2.6, kind='steel', sill=B.trim, lintel=B.trim)])
    B.facade('B', f, -r, r, 0, H + 0.4, B.wall, [q for v in sills[1:] for q in row(spread(-r, r, 7), v, 3.0, 2.6, kind='steel', sill=B.trim)] + [door(-3), door(5)])
    for x in (-9.0, 0.0, 9.0):
        B.prism(x, 3.0, 0.8, H, H + 1.4, 8, 'metal:#5d7a6c', lo=True)
        B.prism(x, 3.0, 1.05, H + 1.4, H + 2.6, 8, 'metal:#5d7a6c', lo=True, r1=0.0)
    return B


def branch_library():
    w, d, H = 15.5, 21.0, 12.2
    B = Building(w, d, 'stone:#d4cab2', 'stone:#e8dfca', frame='metal:#3c4a42')
    shell(B, H, par=0.9)
    f, r, us = d / 2, w / 2, (-4.8, 0.0, 4.8)
    B.facade('F', f, -r, r, 0, H + 0.9, B.wall, [win(u, 0.9 if i != 1 else 0.0, 3.0, 5.0 if i != 1 else 5.9, kind='steel', depth=0.6, arch=1.5, hood=B.trim, glass='glass') for i, u in enumerate(us)] + row([-5.7, -3.9, -0.9, 0.9, 3.9, 5.7], 8.6, 1.1, 2.2, kind='dh', sill=B.trim, lintel=B.trim))
    B.sbox('F', f, -1.1, 1.1, 0, 2.9, -0.5, -0.2, 'paint:#33463c')
    stoop(B, 0, 0.45, B.trim, w=4.2, run=0.8, land=0.7, rail='metal:#5a4a2c')
    B.sbox('F', f, -r, r, 6.7, 7.7, 0, 0.2, B.trim)
    B.text('F', f, 0, 7.2, 0.52, 'PUBLIC LIBRARY', 'plain:#5a5140', 0.22, 12.5)
    for u in (-7.3, -2.4, 2.4, 7.3):
        B.sbox('F', f, u - 0.35, u + 0.35, 0, 6.6, 0, 0.18, B.trim)
    for u in (-2.6, 2.6):
        B.sbox('F', f, u - 0.18, u + 0.18, 2.6, 3.3, 0.2, 0.55, 'plain:#f2e6b8', lo=True)
    cornice(B, 'F', H + 0.95, 0.95, 0.7, brackets=0.6)
    plain_sides(B, H + 0.9, (2.0, 8.6), 'brick:#c0a683', B.trim, n=4, w=1.5, h=2.4, back=4)
    B.box(-3.0, 3.0, -1.0, 5.0, H, H + 1.2, 'glass', lo=True, own=True)
    return B


def white_brick_flats():
    """1962: glazed white brick, a strip of windows to every room, balconies up the middle."""
    w, d, H = 25.0, 20.0, 21.6
    B = Building(w, d, 'brick:#dedbd0', 'stone:#cfccc2', frame='metal:#9aa0a2')
    shell(B, H, par=0.8, roof='roof:#6d6c68')
    f, r, us = d / 2, w / 2, (-10.2, -6.4, 6.4, 10.2)
    sills = [4.5 + i * 2.85 for i in range(6)]
    wins = [x for v in sills for x in row(us, v, 2.7, 1.55, kind='slider', sill=B.trim)] + [x for v in sills for x in row((-2.9, 2.9), v - 0.5, 2.2, 2.1, kind='pair')]
    for v in sills:
        for u in us:
            B.sbox('F', f, u - 0.4, u + 0.4, v - 0.62, v - 0.2, 0, 0.05, 'metal:#7d8386')
        for u in (-2.9, 2.9):
            balcony(B, 'F', f, u, 3.6, v - 0.6, out=1.4, rail='paint:#7fa3a8')
    B.facade('F', f, -r, r, 3.6, H + 0.8, B.wall, coolers(B, 'F', f, wins, 50, 49))
    B.facade('F', f, -r, r, 0, 3.6, 'stone:#4f5a5c', [shop(-11.8, -3.4, 2.9, 'metal:#aeb3b5', door=0.4), door(0, 3.0, 2.8, 'glass', light=False), shop(3.4, 11.8, 2.9, 'metal:#aeb3b5', door=0.7)])
    B.sbox('F', f, -2.4, 2.4, 3.0, 3.35, 0, 3.2, 'metal:#c2c6c8', lo=True, under=True)
    B.text('F', f, -7.6, 3.25, 0.36, 'DRY CLEANERS', 'plain:#f2f2ee', 0.04, 7)
    B.text('F', f, 7.6, 3.25, 0.36, 'CITY DRUGS', 'plain:#f2f2ee', 0.04, 7)
    plain_sides(B, H + 0.8, sills, B.wall, B.trim, n=4, w=1.9, h=1.5, back=7)
    penthouse(B, 0, 2.5, 7.0, 6.0, H, 3.4, B.wall)
    return B


def glass_condo():
    """Now: dark brick frames two floors high, glass between, a terrace on top."""
    w, d, H = 15.0, 22.0, 22.6
    dark, br = 'metal:#26292b', 'brick:#4d4a4a'
    B = Building(w, d, br, dark, frame=dark)
    shell(B, H, par=0.5, cope=dark, roof='roof:#8d8c86')
    f, r = d / 2, w / 2
    wins = [shop(-7.1, 2.6, 3.5, dark, door=0.8, transom=0.6), door(4.4, 1.6, 2.8, 'paint:#9a5a2c')]
    for v in (4.4, 10.5, 16.6):
        for u, ww in ((-3.6, 6.4), (3.75, 6.2)):
            wins.append(win(u, v, ww, 5.4, kind='strip', depth=0.55))
            B.sbox('F', f, u - ww / 2, u + ww / 2, v + 2.5, v + 2.95, -0.5, -0.25, dark)
    B.facade('F', f, -r, r, 0, H + 0.5, br, wins)
    B.text('F', f, -2.2, 3.75, 0.34, 'ESPRESSO', 'plain:#f2ede0', 0.04, 5)
    for v in (7.35, 13.45, 19.55):
        balcony(B, 'F', f, 3.75, 6.0, v, out=1.3, slab='metal:#3a3d40')
    plain_sides(B, H + 0.5, [4.8 + i * 3.05 for i in range(6)], 'panel:#8d8f90', dark, n=4, w=1.4, h=1.9, back=5)
    B.box(-r + 1.6, r - 1.6, -f + 4.5, f - 2.0, H, H + 3.2, 'glass', lo=True, own=True, top='roof:#8d8c86')
    B.box(-r + 1.2, r - 1.2, -f + 4.0, f - 1.6, H + 3.2, H + 3.5, dark, lo=True, own=True)
    return B


def chelsea_gallery():
    """An old garage made a gallery: board-marked concrete, one great window, a steel door."""
    w, d, H = 15.0, 23.0, 11.4
    B = Building(w, d, 'panel:#a8a59e', 'metal:#5a5d5e', frame='metal:#26292b')
    shell(B, H, par=0.8, roof='roof:#8d8c86')
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.8, B.wall, [win(-2.2, 0.3, 8.6, 4.3, kind='strip', depth=0.6, glass='shop'), rollup(5.2, 3.0, 4.3, 'metal:#3a3e40'), win(1.4, 6.6, 10.6, 3.4, kind='steel6', depth=0.5)])
    B.text('F', f, -4.9, 5.55, 0.75, 'W 24 PROJECTS', 'plain:#2a2c2d', 0.04, 4.6)
    B.sbox('F', f, -r, r, 5.0, 5.12, 0, 0.12, B.trim)
    plain_sides(B, H + 0.8, (7.0,), COMMON, BLUE_STONE, n=3, w=1.8, h=1.9, back=3)
    for x in (-4.0, 0.0, 4.0):
        B.box(x - 1.3, x + 1.3, -4.0, 6.0, H, H + 1.2, 'glass', lo=True, own=True)
    return B


def supermarket():
    w, d, H = 24.0, 25.0, 6.4
    red = 'paint:#b3261e'
    B = Building(w, d, 'brick:#c9ab80', 'metal:#b9bcbd')
    shell(B, H, par=0.8, roof='roof:#77756f')
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.8, B.wall, [shop(-11.2, 4.6, 3.4, 'metal:#aeb3b5', door=0.5, panes=9), rollup(8.6, 4.2, 3.4)])
    B.sbox('F', f, -r, r, 4.0, 5.9, 0, 0.35, red, lo=True)
    B.text('F', f, -2.6, 4.95, 1.25, 'FAIRMARKET FOODS', 'plain:#ffffff', 0.38, 16.0)
    B.text('F', f, 8.9, 4.95, 0.55, 'OPEN 24 HRS', 'plain:#ffe07a', 0.38, 5.0)
    plain_sides(B, H + 0.8, (4.2,), COMMON, BLUE_STONE, n=4, w=1.5, h=1.0, back=4)
    for x, y in ((-6, 2), (0, 5), (6, 0)):
        B.box(x - 1.6, x + 1.6, y - 1.2, y + 1.2, H, H + 1.7, 'metal:#9da3a4', lo=True, own=True)
    return B


def newsstand():
    """The green newsstand on the corner."""
    w, d, H = 5.2, 3.4, 2.7
    green = 'paint:#1f4a36'
    B = Building(w, d, green, 'paint:#17382a', frame='paint:#17382a')
    shell(B, H, par=0.15)
    f, r = d / 2, w / 2
    B.facade('F', f, -r, r, 0, H + 0.15, green, [win(-0.5, 0.95, 3.4, 1.15, kind='one', depth=0.7, glass='shop'), door(1.95, 0.8, 2.0, green, light=False)])
    B.sbox('F', f, -2.4, 1.4, 0.75, 0.95, 0, 0.45, 'paint:#c8b27a', lo=True)
    cols = ('plain:#c8362e', 'plain:#e8c531', 'plain:#2f6fb0', 'plain:#e9e6dc', 'plain:#d8702a', 'plain:#4d9a4e')
    for k in range(11):   # the papers, laid out and hung up
        u = -2.25 + k * 0.33
        B.quad('F', f, u, u + 0.27, 0.2, 0.68, 0.03, cols[k % 6])
        B.quad('F', f, u, u + 0.27, 1.5, 1.95, -0.3, cols[(k * 5 + 2) % 6])
        B.sbox('F', f, u, u + 0.27, 0.95, 1.05, 0.08, 0.4, cols[(k * 3 + 1) % 6])
    B.sbox('F', f, -r, r, 2.2, 2.75, 0, 0.7, green, lo=True, under=True)
    B.text('F', f, 0, 2.48, 0.36, 'NEWS  CANDY  LOTTO', 'plain:#f0e2a8', 0.73, 4.6)
    for s in 'RL':
        B.facade(s, r, -f, f, 0, H + 0.15, green)
        for e in (-0.75, 0.75):
            B.quad(s, r, e - 0.55, e + 0.55, 0.5, 2.1, 0.03, cols[2 if e > 0 else 4])
            B.quad(s, r, e - 0.42, e + 0.42, 1.15, 1.95, 0.05, 'plain:#e9e6dc')
    B.facade('B', f, -r, r, 0, H + 0.15, green)
    return B


ALL = {k: v for k, v in list(globals().items()) if callable(v) and getattr(v, '__module__', '') == __name__ and v.__code__.co_argcount == 0}
