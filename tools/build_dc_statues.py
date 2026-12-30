"""The figures of Washington's monuments -> assets/levels/dc_statues.bin (src/levels/dcStatues.js puts them on their plinths).

    python tools/build_dc_statues.py [names ..]        (names: only these, for a look; writes nothing)

Every human figure is one of the Meshy people already in the repo (assets/enemies/festival, by tools/statuary.py), posed after the statue and
clothed in modelled cloth; allegories are Hebe and the Spirit of Music (Meshy, assets/levels/chicago_statues.json) without what they hold.
They are stand-ins, not likenesses. Horses, the dog, chairs, hats, weapons and cloth are modelled. Dr King's figure is left out on purpose.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
from statuary import *  # noqa: E402,F403

ROOT = Path(__file__).resolve().parent.parent
COAT = {'Spine': .020, 'Hips': .018, 'Shoulder': .012, 'Arm': .015, 'ForeArm': .017, 'UpLeg': .008, 'Leg': .008}
SUIT = {'Spine': .012, 'Hips': .012, 'Shoulder': .009, 'Arm': .012, 'ForeArm': .014, 'UpLeg': .010, 'Leg': .012}
BOOTS = COAT | {'Leg': .016, 'UpLeg': .004, 'Foot': .012}
legs = lambda who, l, r, **k: reach(who, 'Left', l, (0.25, 0, 1), False, **k) | reach(who, 'Right', r, (-0.25, 0, 1), False, **k)
STAND = lambda who: legs(who, (.13, .137, .05), (-.12, .137, -.07)) | {'LeftFoot': ('LeftToeBase', (.35, -.45, 1)), 'RightFoot': ('RightToeBase', (-.45, -.45, 1))}


def arms(who, aims, l=None, r=None, lb=(.6, -.2, -.8), rb=(-.6, -.2, -.8), hl=None, hr=None, **k):
    """The wrists brought to l and r; hl, hr: where the hands point."""
    o = dict(aims)
    for side, to, bend, hand in (('Left', l, lb, hl), ('Right', r, rb, hr)):
        if to is not None: a = reach(who, side, to, bend, True, aims=aims, **k); o |= a; o[side + 'Hand'] = (side + 'HandMiddle1', hand if hand is not None else a[side + 'ForeArm'][1])
    return o


def grid(b, h=.0105, pad=(.1, .1, .1), low=None, high=None):
    lo, hi = b.P.min(0) - pad, b.P.max(0) + pad; lo[1] = max(lo[1], -.03) if low is None else low[1]
    if low is not None: lo = np.minimum(lo, low)
    if high is not None: hi = np.maximum(hi, high)
    return Clay(lo, hi, h)


def eyes(b): return [(b.at('Head') + (b.at('HeadTop_End') - b.at('Head')) * .5, .13, 1.7)]
def trunk(b, *more): return b.of('Spine', 'Hips', 'UpLeg', *more)


def collar(c, b, r=.074, t=.02, up=.02): n = b.at('Neck'); h = b.at('Head'); c.put(ring(n + (h - n) * .35 + V(0, up, .004), (h - n) + V(0, 0, .02), r, t, .6), .012)
def cravat(c, b, drop=.07): z = b.front(0, b.at('Neck')[1] - .03); y = b.at('Neck')[1]; c.put(egg((0, y + .012, z + .012), (.03, .024, .02)), .008); c.put(cone((0, y, z + .008), (.004, y - drop, z + .014), .02, .026), .01)
def lapels(c, b, low=1.02, open_=.055, wide=.085, t=.011):
    y1 = b.at('Neck')[1] + .01
    for s in (-1, 1):
        for x0, x1, r in ((.052, open_ * .5, t), (.075, wide, t * .9)): c.put(line([(s * (x0 + (x1 - x0) * k + (.02 * np.sin(np.pi * k) if r < t else 0)), y1 - (y1 - low) * k * (1 if r == t else .55), b.front(s * (x0 + (x1 - x0) * k), y1 - (y1 - low) * k * (1 if r == t else .55)) + .002) for k in np.linspace(0, 1, 6)], [r] * 6), .008)
def buttons(c, b, x, y0, y1, n=5, r=.011):
    for y in np.linspace(y0, y1, n): c.put(egg((x, y, b.front(x, y) + .003), (r, r, r)), .004)
def epaulettes(c, b):
    for s, k in ((1, 'Left'), (-1, 'Right')): p = b.at(k + 'Arm') + V(s * .012, .062, 0); c.put(egg(p, (.062, .02, .055)), .01); c.put(ring(p + V(s * .03, -.022, 0), (s * .5, 1, 0), .042, .013), .01)
def skirts(c, b, hem=.5, slack=.10, gap=(-18, 18), folds=(8, .08), top=None, thick=.03, seed=.4, sway=(0, 0)):
    y = b.at('Spine')[1] + .06 if top is None else top; q = trunk(b); c.put(drape(q, y, hem, lambda t: .012 + slack * t, folds, gap, thick, seed=seed, sway=sway), .02)
def belt(c, b, y=None, r=.016):
    y = b.at('Spine')[1] if y is None else y; q = trunk(b); q = q[np.abs(q[:, 1] - y) < .02]; m = q.mean(0); a = np.arange(0, 2 * np.pi, .35)
    P = [m + V(np.sin(t), 0, np.cos(t)) * (np.percentile((q - m) @ V(np.sin(t), 0, np.cos(t)), 98) + .022) for t in a]; c.put(line(P + P[:1], [r] * (len(P) + 1)), .008)
def head_of(b): h = b.at('Head'); t = b.at('HeadTop_End'); return h, t, unit(t - h)
def frame(up, fwd=(0, 0, 1)): u = unit(up); f = V(*fwd); f = unit(f - (f @ u) * u); return np.column_stack([np.cross(u, f), u, f])
def slouch(c, b, brim=.17, tall=.09, lift=.0, fwd=(0, 0, 1)): h, t, u = head_of(b); R = frame(u, fwd); p = t - u * (.045 - lift); c.put(egg(p, (brim * .92, .018, brim * 1.06), R), .008); c.put(egg(p + u * (tall * .42), (.092, tall, .108), R), .015)
def helmet(c, b, fwd=(0, 0, 1)): h, t, u = head_of(b); R = frame(u, fwd); p = t - u * .062; c.put(egg(p, (.122, .108, .140), R), .006); c.put(egg(p - u * .012 + R[:, 2] * .012, (.136, .02, .158), R), .012)
def brodie(c, b, fwd=(0, 0, 1)): h, t, u = head_of(b); R = frame(u, fwd); p = t - u * .05; c.put(egg(p, (.10, .085, .12), R), .006); c.put(egg(p - u * .006, (.155, .02, .165), R), .012)
def cap(c, b, fwd=(0, 0, 1)): h, t, u = head_of(b); R = frame(u, fwd); p = t - u * .035; c.put(rod(p, p + u * .05, .098, .125), .008); c.put(egg(p + u * .058, (.135, .02, .14), R), .01); c.put(egg(p + R[:, 2] * .10 - u * .01, (.075, .010, .06), R), .008)
def bicorne(c, p, R): c.put(egg(p, (.20, .085, .075), R), .01); c.put(egg(p + R @ V(0, -.05, 0), (.10, .05, .095), R), .02)
def sword(c, b, side=1): h = b.at('LeftUpLeg' if side > 0 else 'RightUpLeg'); p = h + V(side * .12, .10, .06); c.put(line([p + V(0, .02, .10), p, p + V(side * .05, -.38, -.22), p + V(side * .06, -.66, -.36)], [.014, .016, .015, .010]), .006)
def rifle(c, a, d, up=(0, 1, 0), L=1.05): a = V(*a); d = unit(d); u = unit(V(*up) - (V(*up) @ d) * d); c.put(line([a - d * .42 - u * .05, a - d * .28 - u * .035, a - d * .05], [.034, .026, .024]), .008); c.put(line([a - d * .05, a + d * .30, a + d * (L - .42)], [.026, .021, .012]), .006); c.put(cone(a + d * .02 - u * .02, a + d * .05 - u * .12, .016, .014), .006)
def cloth(c, P, t=.012, k=.012): c.put(sheet(P, t), k)
def boots(c, b, y=.42):
    for s in ('Left', 'Right'): k, f = b.at(s + 'Leg'), b.at(s + 'Foot'); p = k + (f - k) * .12; c.put(rod(p, p + (f - k) * .10, .072, .068), .012)
def wave(u0, u1, n, f): return np.array([[f(u, v) for v in np.linspace(0, 1, 9)] for u in np.linspace(u0, u1, n)])


# ---- men who stand ----
def jefferson():
    a = arms(5, STAND(5), l=(.25, .88, .17), r=(-.31, .84, .03), hl=(-.1, -.3, 1), hr=(0, -1, .15)); b = Body(5, a, lean=-1, wear=COAT, turn_head=6); c = grid(b); c.put(b.field(.004, 1.0), 0)
    skirts(c, b, .46, .10, (-15, 13), (9, .07)); collar(c, b, .083, .028, .0); cravat(c, b, .05); lapels(c, b, 1.02, .075, .115, .015); buttons(c, b, .0, 1.0, 1.24, 4, .009)
    c.put(rod((.25, .885, .16), (.25, .905, .40), .024), .008); c.put(egg(b.at('Head') + V(0, .07, -.095), (.06, .09, .035)), .02); return c, 2600, eyes(b)
def gent_a(who=1): # (a frock coat; one hand holds papers, the other lies on his coat's edge)
    a = arms(who, STAND(who), l=(.27, 1.02, .20), r=(-.29, .84, .05), hl=(-.45, .1, .9), hr=(.05, -1, .2)); b = Body(who, a, lean=-1, wear=COAT, turn_head=-12); c = grid(b); c.put(b.field(.004, 2.0), 0); skirts(c, b, .50, .07, (-9, 14), (7, .06)); collar(c, b); cravat(c, b); lapels(c, b, .98, .05, .1); buttons(c, b, .055, .95, 1.1, 3); c.put(rod((-.29, .80, .02), (-.28, .74, .24), .022), .008); return c, 1000, eyes(b)
def gent_b(who=7): # (a cloak over his arm, his hat in the hand)
    a = arms(who, STAND(who), l=(.27, 1.0, .17), r=(-.31, .86, .10), hl=(-.5, 0, .85), hr=(.05, -1, .25)); b = Body(who, a, lean=0, wear=COAT, turn_head=14); c = grid(b); c.put(b.field(.004, 3.0), 0); skirts(c, b, .52, .06, (-12, 12), (7, .06)); collar(c, b, .078, .024); cravat(c, b); lapels(c, b, 1.0, .05, .1); buttons(c, b, -.05, .98, 1.18, 4)
    cloth(c, wave(0, 1, 7, lambda u, v: (.285 + .05 * np.sin(v * 9) * u + .02 * u, 1.03 - u * .72, -.08 + v * .27 + .03 * np.sin(u * 5)))); bicorne(c, V(-.33, .72, .16), turn([0, 0, 1], 70)); return c, 1000, eyes(b)
def judge(who=5): # (seated, a gown to his feet, one hand held out)
    return seated(who, .46, gown=True, l=(.30, .78, .42), r=(-.26, .80, .36))
def officer(who=7, point=True): # (a general of 1781: long coat with its tails, epaulettes, boots, the sword)
    a = arms(who, STAND(who), l=(.30, .93, .06) if point else (.20, .98, .22), r=(-.50, 1.16, .33) if point else (-.31, .86, .08), hl=(-.1, -.9, .3), hr=(-.5, .1, .85) if point else (0, -1, .2), lb=(1, 0, -.4)); b = Body(who, a, lean=-2, wear=BOOTS, turn_head=-16 if point else 10); c = grid(b, high=(0, 1.85, 0)); c.put(b.field(.003, 4.0), 0); skirts(c, b, .47, .11, (-34, 34), (7, .07)); collar(c, b, .078, .022); cravat(c, b, .05); lapels(c, b, .99, .07, .12, .014); buttons(c, b, .11, 1.02, 1.25, 4); epaulettes(c, b); boots(c, b); sword(c, b); belt(c, b, 1.05, .012)
    c.put(egg(b.at('Head') + V(0, .02, -.10), (.028, .08, .03)), .015)
    if point: bicorne(c, V(.33, .80, .12), turn([0, 0, 1], -75))
    else:
        h, t, u = head_of(b); c.put(egg(t - u * .035, (.17, .02, .17)), .008); c.put(egg(t - u * .0, (.092, .06, .10)), .012)
        for s in range(3): q = turn([0, 1, 0], s * 120 + 60); c.put(cone(t - u * .02 + q @ V(-.085, .02, .115), t - u * .02 + q @ V(.085, .02, .115), .022), .012)
    return c, 1100, eyes(b)
def officer_b(): return officer(1, False)
def pershing():
    a = arms(5, STAND(5), l=(.12, 1.06, .27), r=(-.30, .85, .03), hl=(-.9, .1, .4), hr=(.05, -1, .15)); b = Body(5, a, wear=BOOTS); c = grid(b, high=(0, 1.86, 0)); c.put(b.field(.003, 5.0), 0); skirts(c, b, .66, .07, None, (6, .05), thick=None); collar(c, b, .075, .02, .012); belt(c, b); buttons(c, b, 0, 1.12, 1.32, 4); boots(c, b); cap(c, b); c.put(rod((.02, 1.10, .30), (.02, 1.10, .40), .03), .006); c.put(rod((.075, 1.10, .30), (.075, 1.10, .40), .03), .006); c.put(line([(.15, 1.33, .1), (.02, 1.15, .17), (-.14, 1.02, .12)], [.012] * 3), .006); return c, 1000, eyes(b)
def jones(): # (naval coat of the Revolution, his fist on the sword's hilt)
    a = arms(7, STAND(7), l=(.26, .92, .10), r=(-.24, .90, .10), hl=(-.4, -.7, .6), hr=(.4, -.7, .6), lb=(1, .2, -.3), rb=(-1, .2, -.3)); b = Body(7, a, lean=-2, wear=COAT, turn_head=20); c = grid(b); c.put(b.field(.003, 6.0), 0); skirts(c, b, .50, .10, (-30, 30), (7, .06)); collar(c, b, .078, .022); cravat(c, b); lapels(c, b, 1.0, .07, .115, .014); epaulettes(c, b); sword(c, b); c.put(egg(b.at('Head') + V(0, .02, -.10), (.028, .08, .03)), .015); return c, 1000, eyes(b)
def suit(who=5):
    a = arms(who, STAND(who), l=(.28, .84, .04), r=(-.28, .84, .05), hl=(0, -1, .15), hr=(0, -1, .15)); b = Body(who, a, wear=SUIT); c = grid(b); c.put(b.field(.004, 7.0), 0); skirts(c, b, .76, .03, (-7, 7), (6, .03), thick=.025); lapels(c, b, 1.02, .035, .085, .01); collar(c, b, .066, .012); cravat(c, b, .16); return c, 900, eyes(b)
def breadliner(who=3): # (hat pulled down, overcoat, shoulders drawn up)
    a = arms(who, STAND(who), l=(.17, .95, .12), r=(-.17, .95, .12), hl=(-.5, -.6, .5), hr=(.5, -.6, .5), lean=9); b = Body(who, a, lean=9, head=13, wear=COAT | {'Leg': .014, 'Shoulder': .02}); c = grid(b, high=(0, 1.8, 0)); c.put(b.field(.007, 8.0), 0); skirts(c, b, .46, .05, (-4, 6), (7, .05), thick=.03); collar(c, b, .085, .028, .02); lapels(c, b, 1.0, .03, .09); slouch(c, b, .15, .075, .0); return c, 900, eyes(b)
def breadliner_b(): return breadliner(1)
def sailor(): # (the pea coat with its collar up, hands in the pockets, the sea bag beside him)
    a = arms(1, legs(1, (.12, .137, .0), (-.12, .137, .02)), l=(.19, .93, .10), r=(-.19, .93, .10), hl=(-.35, -.8, .35), hr=(.35, -.8, .35)); b = Body(1, a, lean=1, wear=SUIT | {'Spine': .026, 'Hips': .026, 'Arm': .02, 'ForeArm': .02, 'Leg': .022, 'UpLeg': .014}, turn_head=12); c = grid(b, low=(-.55, -.03, -.35), high=(.2, 1.86, 0)); c.put(b.field(.005, 9.0), 0); skirts(c, b, .74, .05, (-3, 3), (6, .03), thick=None)
    n = b.at('Neck'); c.put(drape(b.of('Neck', 'Head') * V(1, 1, 1), n[1] + .13, n[1] - .02, .03, (2, .0), (-42, 42), .028, tight=.085), .015); lapels(c, b, 1.05, .10, .14, .016); [buttons(c, b, s * .06, .92, 1.16, 3, .014) for s in (-1, 1)]
    h, t, u = head_of(b); c.put(rod(t - u * .05, t - u * .0, .108, .118), .006); c.put(egg(t + u * .005, (.105, .035, .105)), .01); c.put(cone((-.40, .07, .02), (-.40, .60, .02), .15, .13), .02); c.put(egg((-.40, .74, .02), (.07, .06, .07)), .05); return c, 1300, eyes(b)
def lobsterman(): # (down on one knee, his hands at the catch)
    a = {'LeftUpLeg': ('LeftLeg', (.10, .05, 1)), 'LeftLeg': ('LeftFoot', (0, -1, -.05)), 'LeftFoot': ('LeftToeBase', (.1, -.2, 1)), 'RightUpLeg': ('RightLeg', (-.08, -1, .1)), 'RightLeg': ('RightFoot', (0, -.12, -1)), 'RightFoot': ('RightToeBase', (0, -1, -.25))}
    p = dict(lean=26); a = arms(3, a, l=(.14, .74, .62), r=(-.10, .70, .58), hl=(-.4, -.5, .7), hr=(.4, -.5, .7), **p); b = Body(3, a, head=14, wear=SUIT, **p); c = grid(b, high=(.3, 0, .9), low=(-.4, -.03, 0)); c.put(b.field(.006, 1.5), 0); boots(c, b); collar(c, b, .08, .02); g = b.at('LeftHand') * .5 + b.at('RightHand') * .5; g = V(g[0], .10, g[2] + .06); c.put(line([g + V(-.02, 0, -.16), g, g + V(.0, .0, .12)], [.035, .05, .04]), .01); [c.put(line([g + V(s * .03, 0, .1), g + V(s * .09, .01, .2), g + V(s * .06, .01, .3)], [.018, .035, .02]), .01) for s in (-1, 1)]; h, t, u = head_of(b); c.put(egg(t - u * .02, (.105, .055, .12), frame(u)), .01); return c, 1000, eyes(b)

# ---- soldiers ----
def poncho(who, l, r, bend=(.0, .15), gun=None, turn_head=0, lean=6, hem=.46, seed=0.0):
    a = arms(who, legs(who, *bend), l=l, r=r, lean=lean, hl=(-.5, -.2, .8), hr=(.4, -.3, .8)); b = Body(who, a, lean=lean, head=-4, turn_head=turn_head, wear={'Leg': .02, 'UpLeg': .016, 'Foot': .014, 'Spine': .02}); c = grid(b, .011, pad=(.14, .12, .16), high=(0, 1.86, .7)); c.put(b.field(.005, seed), 0); q = b.of('Spine', 'Shoulder', 'Arm', 'Hips', 'Hand', 'Neck'); q = q[q[:, 1] < b.at('Neck')[1] + .05]; pack_ = b.at('Spine1') + V(0, .02, -.17); q = np.vstack([q, pack_ + np.random.default_rng(3).uniform(-1, 1, (900, 3)) * V(.13, .2, .09)]); h0 = hem
    c.put(drape(q, b.at('Neck')[1] + .05, lambda a: h0 + .05 * np.sin(a * 3 + seed) + .06 * np.cos(a), lambda t: .02 + .045 * t, (7, .10), None, None, mid=(b.at('Spine')[0], b.at('Spine')[2]), seed=seed), .02); c.put(ring(b.at('Neck') + V(0, .05, .0), (0, 1, .3), .088, .024), .02); helmet(c, b)
    if gun: rifle(c, *gun)
    return c, 1000, eyes(b)
def korea_a(): return poncho(1, (.18, 1.0, .30), (-.20, .92, .22), ((.13, .137, .30), (-.13, .20, -.32)), ((-.02, .98, .36), (.62, -.26, .34)), 18, seed=0.6)
def korea_b(): return poncho(3, (.24, .84, .20), (-.24, 1.0, .24), ((.14, .20, -.34), (-.14, .137, .28)), ((-.22, .97, .32), (.10, -.55, .8)), -22, seed=2.1)
def korea_c(): return poncho(7, (.22, 1.12, .28), (-.28, .84, .10), ((.13, .137, .16), (-.13, .15, -.24)), None, 38, lean=3, seed=3.7)
FATIGUES = {'Spine': .012, 'Hips': .014, 'Arm': .012, 'UpLeg': .016, 'Leg': .020, 'Foot': .010}
def serviceman_a(): # (the middle one, a belt of cartridges over each shoulder, the pistol at his side)
    a = arms(1, STAND(1), l=(.29, .85, .03), r=(-.29, .85, .06), hl=(0, -1, .2), hr=(0, -1, .2)); b = Body(1, a, wear=FATIGUES, turn_head=22); c = grid(b); c.put(b.field(.006, 1.0), 0); belt(c, b); skirts(c, b, .80, .02, None, (6, .04), thick=.02)
    for s in (-1, 1): c.put(line([(s * .10, 1.41, -.02), (s * .07, 1.36, b.front(s * .07, 1.33)), (-s * .03, 1.17, b.front(0, 1.17) + .008), (-s * .13, 1.04, b.front(-s * .12, 1.05))], [.018] * 4), .006)
    c.put(box(b.at('RightUpLeg') + V(-.13, .0, .02), (.03, .08, .045), r=.01), .01); return c, 1000, eyes(b)
def serviceman_b(): # (the machine gun across his shoulders)
    a = arms(7, STAND(7), l=(.33, 1.42, .10), r=(-.30, .92, .12), hl=(.3, .2, .8), hr=(.1, -.8, .5), lb=(.8, -.6, -.2)); b = Body(7, a, wear=FATIGUES, turn_head=30); c = grid(b, high=(.7, 1.8, .4), low=(-.7, -.03, 0)); c.put(b.field(.006, 2.0), 0); belt(c, b); skirts(c, b, .80, .02, None, (6, .04), thick=.02); c.put(line([(-.50, 1.44, -.10), (-.16, 1.47, -.07), (.2, 1.47, -.02), (.62, 1.45, .06)], [.035, .034, .028, .014]), .008); c.put(line([(-.12, 1.45, -.04), (-.13, 1.25, .14), (-.12, 1.02, .16)], [.02] * 3), .006); return c, 1000, eyes(b)
def serviceman_c(): # (a soft hat, the rifle hanging from one hand)
    a = arms(3, STAND(3), l=(.29, .86, .05), r=(-.29, .90, .12), hl=(0, -1, .2), hr=(0, -.5, .8)); b = Body(3, a, wear=FATIGUES, turn_head=24); c = grid(b, high=(0, 1.85, .85)); c.put(b.field(.006, 3.0), 0); belt(c, b); skirts(c, b, .80, .02, None, (6, .04), thick=.02); rifle(c, (-.29, .82, .20), (.0, -.22, 1), L=.95); slouch(c, b, .14, .07); return c, 1000, eyes(b)
def doughboy(who=1, pose='march'):
    if pose == 'march': L = legs(who, (.12, .137, .32), (-.12, .22, -.34)); k = dict(lean=8); A = dict(l=(.16, 1.05, .32), r=(-.22, .90, .16)); g = ((-.02, 1.0, .33), (.45, .62, .35))
    elif pose == 'charge': L = legs(who, (.14, .137, .46), (-.14, .26, -.46)); k = dict(lean=20); A = dict(l=(.10, 1.04, .62), r=(-.20, .92, .22)); g = ((-.06, .98, .42), (.22, .12, 1))
    else: L = STAND(who); k = dict(lean=2); A = dict(l=(.24, 1.02, .22), r=(-.29, .86, .08)); g = None
    a = arms(who, L, hl=(-.5, 0, .8), hr=(.3, -.3, .8), **A, **k); b = Body(who, a, head=-6, wear=FATIGUES | {'Spine': .02, 'Hips': .02, 'Leg': .006}, **k); c = grid(b, .012, high=(.2, 1.86, 1.2)); c.put(b.field(.006, 4.0), 0); belt(c, b); skirts(c, b, .70, .05, None, (6, .05), thick=.022); brodie(c, b); c.put(box(b.at('Spine1') + V(0, .02, -.17), (.12, .16, .07), r=.03), .02)
    if g: rifle(c, *g, L=1.2)
    return c, 700, eyes(b)
def doughboy_b(): return doughboy(3, 'charge')
def doughboy_c(): return doughboy(7, 'stand')
def nurse(who=4): # (cap, long skirt, both hands out to the man she holds up)
    a = arms(who, legs(who, (.1, .137, .1), (-.1, .137, -.08)), l=(.22, 1.08, .36), r=(-.16, 1.02, .38), lean=8); b = Body(who, a, lean=8, head=8, wear={'Arm': .012, 'ForeArm': .012, 'Spine': .008}); c = grid(b, .0115); c.put(b.field(.003, 5.0), 0); c.put(drape(trunk(b), 1.10, .16, lambda t: .01 + .10 * t, (9, .10), seed=1.0), .02); h, t, u = head_of(b); c.put(egg(t - u * .03 + V(0, 0, -.01), (.10, .06, .11)), .01); return c, 800, eyes(b)
def fallen(who=3): # (sinking back, the head on his shoulder)
    a = {'LeftUpLeg': ('LeftLeg', (.2, .5, 1)), 'LeftLeg': ('LeftFoot', (.05, -1, .15)), 'RightUpLeg': ('RightLeg', (-.15, .05, 1)), 'RightLeg': ('RightFoot', (0, -.35, 1)), 'LeftArm': ('LeftForeArm', (.7, -1, -.3)), 'LeftForeArm': ('LeftHand', (.4, -1, .2)), 'RightArm': ('RightForeArm', (-.6, -1, .3)), 'RightForeArm': ('RightHand', (.5, -.6, .7))}
    b = Body(who, a, lean=-24, head=22, turn_head=25, wear=FATIGUES); c = grid(b, .0115); c.put(b.field(.006, 6.0), 0); belt(c, b, b.at('Spine')[1]); return c, 800, eyes(b)
def wounded(who=7): # (laid across her lap, face up)
    a = {'LeftUpLeg': ('LeftLeg', (.1, -1, .55)), 'LeftLeg': ('LeftFoot', (.0, -1, -.25)), 'RightUpLeg': ('RightLeg', (-.1, -1, .25)), 'RightLeg': ('RightFoot', (0, -1, -.35)), 'LeftArm': ('LeftForeArm', (.5, -1, -.35)), 'LeftForeArm': ('LeftHand', (.2, -1, -.1)), 'RightArm': ('RightForeArm', (-.2, -1, .35)), 'RightForeArm': ('RightHand', (.8, -.6, .5))}
    b = Body(who, a, lean=-12, head=-16, wear=FATIGUES, lay=turn([1, 0, 0], -68)); c = grid(b, .0115); c.put(b.field(.006, 7.0), 0); return c, 800, eyes(b)
def nurse_up(who=4): # (stands and looks for the helicopter)
    a = arms(who, STAND(who), l=(.26, .95, .20), r=(-.30, .88, .02), hl=(0, -.3, 1)); b = Body(who, a, lean=-3, head=-24, turn_head=-20, wear=FATIGUES); c = grid(b); c.put(b.field(.006, 8.0), 0); belt(c, b); skirts(c, b, .82, .02, None, (6, .04), thick=.02); slouch(c, b, .12, .05, -.01); return c, 900, eyes(b)
def nurse_sit(who=4): # (on the sandbags, her head bent over the man in her lap)
    b = sit(who, .40, (.25, .60, .26), (-.22, .66, .22), ((.13, .10, .36), (-.15, .10, .40)), lean=8, head=22, wear={'Spine': .014, 'UpLeg': .014, 'Leg': .012}); c = grid(b, .0115, low=(-.4, -.02, -.32), high=(.4, 0, .75)); c.put(b.field(.006, 1.0), 0); collar(c, b, .068, .014); return c, 900, eyes(b)
def nurse_kneel(who=2): # (down on her knees over an empty helmet)
    a = {s + k: v for s, m in (('Left', 1), ('Right', -1)) for k, v in {'UpLeg': (s + 'Leg', (.12 * m, -.55, 1)), 'Leg': (s + 'Foot', (0, -.12, -1)), 'Foot': (s + 'ToeBase', (0, -.9, -.6))}.items()}
    a = arms(who, a, l=(.10, .62, .44), r=(-.10, .62, .44), lean=22, hl=(-.4, -.4, .5), hr=(.4, -.4, .5)); b = Body(who, a, lean=22, head=22, wear=FATIGUES); c = grid(b); c.put(b.field(.006, 9.0), 0); belt(c, b); g = (b.at('LeftHand') + b.at('RightHand')) / 2 + V(0, -.07, .06); c.put(egg(g, (.12, .10, .13)), .006); c.cut(egg(g + V(0, .06, 0), (.10, .10, .11))); return c, 900, eyes(b)

# ---- who sit: the seat's height, then chairs' and gowns' cloth ----
def sit(who, seat, l, r, ankles=None, lean=-3, head=3, wear=COAT, turn_head=0, hl=(-.1, -.4, .8), hr=(.1, -.4, .8), lb=(.8, -.4, -.4), rb=(-.8, -.4, -.4), lay=None):
    w = person(who); hip = w.bind[w.name['LeftUpLeg']][1, 3]; dy = seat + .075 - hip; an = ankles or ((.14, .10, .47), (-.14, .10, .52)); a = reach(who, 'Left', V(*an[0]) - V(0, dy, 0), (.12, .8, .5), False, lean=lean) | reach(who, 'Right', V(*an[1]) - V(0, dy, 0), (-.12, .8, .5), False, lean=lean) | {'LeftFoot': ('LeftToeBase', (.2, -.38, 1)), 'RightFoot': ('RightToeBase', (-.2, -.38, 1))}
    a = arms(who, a, l=V(*l) - V(0, dy, 0), r=V(*r) - V(0, dy, 0), lb=lb, rb=rb, hl=hl, hr=hr, lean=lean, head=head); return Body(who, a, lean=lean, head=head, wear=wear, floor=False, shift=(0, dy, 0), turn_head=turn_head)
def seated(who=5, seat=.46, gown=False, l=(.24, .74, .34), r=(-.24, .74, .34), tris=1100, wear=COAT, dress=None, turn_head=0, lean=-3, chair=True, head=3):
    b = sit(who, seat, l, r, wear=wear, turn_head=turn_head, lean=lean, head=head); c = grid(b, .0115, low=(-.4, -.02, -.32), high=(.4, 0, .75)); c.put(b.field(.005, 1.0), 0)
    if chair: c.put(box((0, seat / 2 - .02, -.06), (.27, seat / 2 + .0, .25), r=.02), .015)
    if gown: # (over the knees and straight down to the feet)
        kn = (b.at('LeftLeg') + b.at('RightLeg')) / 2; y = kn[1] + .055; w = .21; c.put(sheet(wave(-1, 1, 11, lambda u, v: (u * (w + .06 * v) + .012 * np.sin(v * 5), y - .012 - .05 * (1 - abs(u)) * np.sin(min(1, v * 2) * 3.14) - (max(0, v - .33) / .67) * (y - .03), (.05 + (kn[2] - .02) * v / .33) if v < .33 else kn[2] + .055 + .10 * (v - .33) + .028 * np.sin(u * 11 + 1))), .016), .03); c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm', 'RightArm'), b.at('Neck')[1] + .01, seat - .02, lambda t: .015 + .03 * t, (8, .07), (-26, 26), .03, seed=2.0), .025)
    if dress: dress(c, b)
    return c, tris, eyes(b)
def lincoln():
    b = sit(3, .50, (.45, .90, .35), (-.45, .90, .35), ((.17, .10, .47), (-.16, .10, .60)), lean=-5, head=7, wear=COAT | {'UpLeg': .012, 'Leg': .016}, hl=(.02, -.35, 1), hr=(-.02, -.55, .8), lb=(.7, -.5, -.6), rb=(-.7, -.5, -.6)); c = Clay((-.72, -.02, -.42), (.72, 1.46, .86), .0088); c.put(b.field(.007, 1.0), 0)
    collar(c, b, .072, .016, .0); cravat(c, b, .04); lapels(c, b, .80, .07, .125, .015); buttons(c, b, 0, .78, .98, 4, .008); [c.put(egg(b.at('Neck') + V(s * .045, .02, .075), (.045, .022, .02), turn([0, 0, 1], s * 14)), .01) for s in (-1, 1)]
    for s in (-1, 1): # the coat's skirts fall beside his knees and between them; the flag lies over the chair's arms and hangs outside
        cloth(c, wave(0, 1, 9, lambda u, v: (s * (.27 + .035 * np.sin(v * 9 + s) * (u + .2)), .60 - .34 * u - .10 * v * u, -.12 + .50 * v)), .014, .02); cloth(c, wave(0, 1, 7, lambda u, v: (s * (.05 + .19 * u), .565 + .05 * np.sin(u * 3.1) - .02 * v, .02 + .28 * v)), .012, .02)
        cloth(c, wave(0, 1, 11, lambda u, v: (s * (.42 + (.20 * min(1, u * 5)) + .03 * np.sin(v * 11 + 2 * u) * u), .885 - (max(0, u - .2) / .8) * (.70 - .22 * v), -.36 + .62 * v)), .013, .012)
    c.put(line([(-.04, .44, .30), (.0, .36, .33), (.02, .30, .30)], [.03, .045, .02]), .03); h = b.at('Head'); c.put(egg(h + V(0, -.012, .062), (.052, .042, .034)), .02); return c, 5200, [(h + V(0, .11, .03), .13, 1.9), (b.at('LeftHand') + V(0, 0, .06), .09, 1.3), (b.at('RightHand') + V(0, 0, .06), .09, 1.3)]
def einstein(): # (at his ease on the bench: the paper in one hand, a thick jersey, his hair)
    def dress(c, b):
        h, t, u = head_of(b); m = h + (t - h) * .55
        for k in range(16): g = k * 2.4; q = V(np.sin(g) * .088, .05 + .05 * np.cos(k * 1.7), -.035 + .055 * np.cos(g)); c.put(egg(m + q, (.034, .03, .034)), .014)
        c.put(egg(h + V(0, .058, .098), (.036, .012, .014)), .006); collar(c, b, .078, .026); p = b.at('LeftHand'); c.put(box(p + V(.0, .015, .10), (.10, .005, .13), turn([1, 0, 0], -14)), .004); c.put(box(p + V(.0, .03, .10), (.10, .005, .13), turn([1, 0, 0], -22)), .004)
    b_wear = {'Spine': .034, 'Hips': .024, 'Shoulder': .02, 'Arm': .026, 'ForeArm': .024, 'UpLeg': .016, 'Leg': .02}; c, t, e = seated(5, .36, l=(.18, .60, .36), r=(-.42, .56, -.02), wear=b_wear, dress=dress, chair=False, turn_head=12, lean=-9, head=8); return c, 1800, e
def roosevelt(): # (the great cloak round him down to the floor)
    def dress(c, b): c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm', 'RightArm', 'Hips'), b.at('Neck')[1] + .01, .05, lambda t: .02 + .16 * t, (8, .10), (-34, 34), .034, seed=3.0), .03); collar(c, b, .09, .03); cloth(c, wave(-1, 1, 11, lambda u, v: (u * .24, .62 - .04 * abs(u) - .48 * max(0, v - .4) / .6, (.02 + .42 * v / .4) if v < .4 else .50 + .03 * np.sin(u * 9))), .015, .03)
    c, t, e = seated(5, .48, l=(.17, .70, .40), r=(-.22, .72, .30), dress=dress, turn_head=-6); return c, 1600, e
def gent_seat(who=1): return seated(who, .46, l=(.22, .72, .34), r=(-.30, .74, .30), dress=lambda c, b: (collar(c, b), cravat(c, b), lapels(c, b, .78, .05, .1), [cloth(c, wave(0, 1, 6, lambda u, v: (s * (.24 + .03 * np.sin(v * 8)), .52 - .32 * u, -.12 + .42 * v)), .013, .02) for s in (-1, 1)]), tris=1000)
def mason(): return seated(7, .42, l=(.20, .66, .30), r=(-.38, .60, -.05), dress=lambda c, b: (collar(c, b), cravat(c, b), lapels(c, b, .76, .06, .11), c.put(box(b.at('LeftHand') + V(-.02, .02, .09), (.055, .012, .08), turn([1, 0, 0], -20)), .006)), chair=False, lean=-6, tris=1000)
def robed_man(): return seated(3, .50, gown=True, l=(.30, .80, .30), r=(-.27, .78, .36), wear={'Spine': .014, 'Arm': .008}, tris=1000)
def robed_woman(): return seated(4, .50, gown=True, l=(.24, .84, .30), r=(-.29, .78, .34), wear={'Spine': .008, 'Arm': .006}, tris=1000)
def neptune(): # (bearded, bare to the waist, a cloth over his knees)
    def dress(c, b): h = b.at('Head'); c.put(line([h + V(0, .0, .07), h + V(0, -.10, .11), h + V(.01, -.17, .10)], [.05, .05, .02]), .02); c.put(line([(-.36, .2, .34), (-.38, 1.5, .28)], [.014, .014]), .006); [c.put(line([(-.38, 1.42, .28), (-.38 + s * .08, 1.48, .28), (-.38 + s * .08, 1.66, .28)], [.012, .012, .006]), .006) for s in (-1, 0, 1)]
    c, t, e = seated(3, .50, gown=False, l=(.34, .72, .28), r=(-.37, .98, .30), wear={}, dress=None, chair=True); b = sit(3, .50, (.34, .72, .28), (-.37, .98, .30), wear={}); c = grid(b, .011, high=(.5, 1.75, .9), low=(-.6, -.02, -.4)); c.put(b.field(0), 0); c.put(box((0, .23, -.06), (.30, .25, .28), r=.05), .03); dress(c, b); kn = b.at('LeftLeg')[1] + .05; cloth(c, wave(-1, 1, 9, lambda u, v: (u * .25, kn - .03 * abs(u) - (max(0, v - .4) / .6) * (.30 + .12 * u), (.02 + .40 * v / .4) if v < .4 else .47 + .03 * np.sin(u * 10))), .022, .03); return c, 1700, eyes(b)

# ---- robes that stand ----
def freedom(): # (a cloak fringed and clasped, the helmet with its crest, one hand on the sword, one on the shield)
    a = arms(4, STAND(4), l=(.30, .90, .16), r=(-.26, .92, .20), hl=(.1, -.7, .6), hr=(.1, -.8, .4)); b = Body(4, a, wear={'Spine': .01, 'Arm': .008}); c = grid(b, .0115, pad=(.22, .3, .16)); c.put(b.field(.002), 0); c.put(drape(trunk(b), 1.24, .05, lambda t: .01 + .13 * t ** .8, (9, .10), seed=1.0), .02); c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm'), 1.40, .30, lambda t: .03 + .06 * t, (7, .10), (-60, 100), .03, seed=2.0), .025)
    helmet(c, b); h, t, u = head_of(b); c.put(line([t + V(0, .0, .10), t + V(0, .09, .06), t + V(0, .10, -.04), t + V(0, -.02, -.15), t + V(0, -.16, -.19)], [.02, .045, .055, .05, .02]), .015); c.put(line([(-.27, .86, .26), (-.27, .98, .26)], [.014, .016]), .004); c.put(line([(-.28, .88, .26), (-.30, .10, .30)], [.02, .012]), .006); c.put(egg((.30, .58, .24), (.17, .30, .03)), .008); return c, 1200, eyes(b)
def robed_stand(who=5, seed=0.0): # (Thales, Archimedes and the rest on the station's front)
    a = arms(who, STAND(who), l=(.12, 1.12, .24), r=(-.29, .88, .10), hl=(-.8, .3, .4), hr=(0, -1, .2)); b = Body(who, a, wear={'Spine': .012, 'Arm': .006}); c = grid(b, .0115, pad=(.18, .1, .14)); c.put(b.field(.002), 0); c.put(drape(b.of('Spine', 'Hips', 'UpLeg', 'Shoulder'), 1.36, .06, lambda t: .015 + .10 * t, (9, .09), seed=seed), .02); cloth(c, wave(0, 1, 9, lambda u, v: (.20 - .42 * u + .02 * np.sin(v * 9), 1.38 - .52 * u - .16 * v, .10 + .06 * np.sin(u * 3.1) + .02 * v)), .014, .02); c.put(rod((-.29, .84, .18), (-.27, .70, .30), .028), .008); return c, 900, eyes(b)
def robed_stand_b(): return robed_stand(4, 2.0)
def columbus(): # (arms folded in a great cloak)
    a = arms(5, STAND(5), l=(-.06, 1.13, .22), r=(.06, 1.17, .20), hl=(-.9, .1, .1), hr=(.9, .1, .1), lb=(1, -.4, .2), rb=(-1, -.4, .2)); b = Body(5, a, wear=COAT, lean=-2); c = grid(b, .0115, pad=(.2, .1, .16)); c.put(b.field(.004), 0); skirts(c, b, .72, .06, None, (8, .08), thick=None); c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm', 'RightArm'), 1.43, .08, lambda t: .03 + .10 * t, (8, .10), (-52, 52), .035, seed=1.0), .025); collar(c, b, .09, .03); h, t, u = head_of(b); c.put(egg(t - u * .03, (.105, .05, .115)), .012); c.put(egg(b.at('Head') + V(0, .05, -.06), (.085, .07, .06)), .03); return c, 1000, eyes(b)
def titanic(): # (arms spread like a cross, the face lifted; a robe that falls from the arms)
    a = {'LeftArm': ('LeftForeArm', (1, .06, 0)), 'LeftForeArm': ('LeftHand', (1, .10, 0)), 'LeftHand': ('LeftHandMiddle1', (1, .05, 0)), 'RightArm': ('RightForeArm', (-1, .06, 0)), 'RightForeArm': ('RightHand', (-1, .10, 0)), 'RightHand': ('RightHandMiddle1', (-1, .05, 0))} | legs(1, (.10, .137, .05), (-.10, .137, -.05)); b = Body(1, a, lean=-3, head=-14, wear={'Spine': .01, 'Arm': .010, 'ForeArm': .006}); c = grid(b, .0115, pad=(.05, .1, .16)); c.put(b.field(.002), 0); c.put(drape(trunk(b), 1.25, .04, lambda t: .01 + .10 * t, (10, .10), seed=1.0), .02)
    for s in (-1, 1): cloth(c, wave(0, 1, 9, lambda u, v: (s * (.16 + .46 * v), 1.40 - u * (.95 - .80 * v), -.05 - .03 * np.sin(v * 9) * u)), .014, .02)
    return c, 1200, eyes(b)
def goddess(): # (both hands on the torch over her head)
    a = arms(6, legs(6, (.1, .137, .05), (-.1, .137, -.04)), l=(-.04, 1.74, .16), r=(-.10, 1.60, .20), hl=(-.2, .9, .2), hr=(.2, .9, .2), lb=(1, 0, .4), rb=(-1, 0, .4)); b = Body(6, a, wear={'Arm': .01, 'Spine': .01}); c = grid(b, .0115, high=(0, 2.3, 0)); c.put(b.field(.003), 0); c.put(drape(trunk(b), 1.28, .04, lambda t: .01 + .11 * t, (9, .10), seed=1.5), .02); c.put(cone((-.07, 1.58, .22), (-.07, 1.94, .20), .022, .04), .008); c.put(line([(-.07, 1.97, .20), (-.06, 2.1, .20), (-.08, 2.2, .20)], [.07, .06, .01]), .02); return c, 1000, eyes(b)

# ---- riders: the horse is modelled, the man is a Meshy one ----
def ride(who, gait, l=(.10, .30, .34), r=(-.10, .28, .32), wear=BOOTS, dress=None, tris=1800, lean=0, head=0, turn_head=0, horse_head=(0, 0), hl=(-.3, -.3, .9), hr=(.3, -.3, .9), cloth_=True, coat=True):
    """l, r: the wrists, from the seat."""
    parts, seat, R = horse(gait, horse_head); w = person(who); hip = w.bind[w.name['LeftUpLeg']][1, 3]; dy = seat[1] + .06 - hip; up = {'rear': 22, 'leap': 8}.get(gait, 0)
    a = {}
    for s, S in ((1, 'Left'), (-1, 'Right')): a |= {S + 'UpLeg': (S + 'Leg', (.62 * s, -.62, .62)), S + 'Leg': (S + 'Foot', (.02 * s, -1, -.16)), S + 'Foot': (S + 'ToeBase', (.25 * s, -.12, 1))}
    a = arms(who, a, l=V(*l) + V(0, hip - .06, 0), r=V(*r) + V(0, hip - .06, 0), hl=hl, hr=hr, lb=(.8, -.6, -.4), rb=(-.8, -.6, -.4), lean=lean, head=head); lay = turn([1, 0, 0], -up); piv = V(0, hip - .06, 0); b = Body(who, a, lean=lean, head=head, wear=wear, floor=False, turn_head=turn_head, lay=lay, shift=V(*seat) - lay @ piv)
    lo, hi = V(-.62, -.03, -1.45), V(.62, 2.85, 1.55)
    if gait in ('rear', 'leap'): hi = V(.62, 3.5, 1.5)
    hi = np.maximum(hi, b.P.max(0) + .15); lo = np.minimum(lo, b.P.min(0) - .12); c = Clay(lo, hi, .0175)
    for f, k in parts: c.put(f, k)
    q = V(*seat); c.put(box(q + R @ V(0, -.16, -.02), (.31, .17, .30), R, .06), .03)
    c.put(b.field(.003, 1.0), .0)
    if coat: g = b.of('Spine', 'Hips', 'UpLeg'); c.put(drape(g[np.abs(g[:, 0]) < .26], b.at('Spine')[1] + .05, q[1] - .24, lambda t: .015 + .05 * t, (7, .07), (-42, 42), .04, seed=1.0), .03); collar(c, b, .078, .022)
    for s in ('Left', 'Right'): f = b.at(s + 'Foot'); c.put(line([b.at(s + 'Leg') + V(0, -.02, -.02), f + V(0, -.02, -.02)], [.02, .02]), .02)
    h0 = V(*q) + R @ V(0, .24, .86); hand = (b.at('LeftHand') + V(0, 0, .06)); [c.put(line([hand, h0 + R @ V(s * .13, .10, .10), q + R @ V(s * .10, .24 + horse_head[1], 1.10 + horse_head[0])], [.012, .012, .012]), .006) for s in (-1, 1)]
    if dress: dress(c, b)
    return c, tris, [(b.at('Head') + V(0, .1, 0), .16, 1.8)]
def grant(): return ride(3, 'stand', l=(.08, .26, .32), r=(-.16, .24, .22), dress=lambda c, b: (slouch(c, b, .165, .08), c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm', 'RightArm'), b.at('Neck')[1], b.at('Spine')[1] - .02, .06, (7, .08), (-24, 24), .035, seed=2.0), .03)), tris=2200, head=6)
def jackson(): return ride(5, 'rear', l=(.10, .30, .30), r=(-.46, .62, .24), hr=(-.3, .8, .3), dress=lambda c, b: (epaulettes(c, b), sword(c, b), bicorne(c, b.at('RightHand') + V(-.03, .16, .06), turn([0, 0, 1], 18) @ turn([0, 1, 0], 60)), boots(c, b)), tris=2600, lean=2)
def general(): return ride(1, 'walk', r=(-.26, .22, .16), hr=(0, -.6, .6), dress=lambda c, b: (epaulettes(c, b), sword(c, b), boots(c, b), buttons(c, b, 0, b.at('Spine')[1] + .08, b.at('Neck')[1] - .05, 5)), tris=1800, turn_head=14)
def liberator(): # (cloak, the arm flung out)
    return ride(7, 'trot', r=(-.52, .66, .30), hr=(-.6, .3, .7), dress=lambda c, b: (epaulettes(c, b), boots(c, b), c.put(drape(b.of('Spine', 'Shoulder', 'LeftArm'), b.at('Neck')[1], b.at('Hips')[1] - .28, lambda t: .03 + .16 * t, (7, .12), (-120, 120), .035, seed=2.0, sway=(0, -.18)), .03)), tris=1800)
def liberator_b(): return ride(9, 'leap', r=(-.40, .80, .34), hr=(-.3, .6, .7), dress=lambda c, b: (epaulettes(c, b), boots(c, b), bicorne(c, b.at('HeadTop_End') + V(0, .0, 0), turn([0, 1, 0], 0))), tris=1800)
def gilded(): # (the Arts of War and of Peace: a bare rider)
    return ride(9, 'walk', r=(-.24, .30, .30), wear={'UpLeg': 0}, coat=False, dress=lambda c, b: c.put(drape(b.of('Spine', 'Shoulder'), b.at('Neck')[1] - .02, b.at('Hips')[1] - .10, lambda t: .02 + .10 * t, (6, .12), (-125, 125), .035, seed=1.0, sway=(0, -.12)), .03), tris=1800)
def quixote(): return ride(3, 'stand', r=(-.34, .40, .30), dress=lambda c, b: (c.put(line([b.at('RightHand') + V(-.02, -.9, -.18), b.at('RightHand') + V(0, 1.0, .22)], [.02, .012]), .006), slouch(c, b, .15, .05)), tris=1500, horse_head=(.05, -.25), head=10)
def bigred(): return ride(1, 'trot', dress=lambda c, b: None)


def horseman(): # (the Trade Commission's: a man who holds back a horse by the head)
    parts, seat, R = horse('leap', (.0, .05)); a = arms(1, legs(1, (.16, .137, .30), (-.16, .16, -.30), lean=-10), l=(.20, 1.52, .30), r=(-.22, 1.30, .34), hl=(0, .5, .8), hr=(0, .4, .8), lean=-10); b = Body(1, a, lean=-10, wear={'UpLeg': .01}, lay=turn([0, 1, 0], 180), shift=(.42, 0, 1.15)); c = Clay((-.62, -.03, -1.4), (1.0, 2.75, 1.75), .018)
    for f, k in parts: c.put(f, k)
    c.put(b.field(.003), 0); return c, 1700, eyes(b)
def cavalry(): # (Grant's left flank: a charge, seven riders in one tumble; three stand for them)
    out = []
    for k, (who, gait, x, z, y) in enumerate(((1, 'leap', 0, 1.1, .25), (9, 'trot', .85, -.2, .12), (7, 'leap', -.8, -.6, .1))):
        c, t, e = ride(who, gait, r=(-.30, .70, .30), hr=(-.2, .8, .5), dress=lambda c, b: (slouch(c, b, .14, .06), c.put(line([b.at('RightHand') + V(0, 0, .03), b.at('RightHand') + V(-.05, .62, .30)], [.015, .008]), .004))); P, N, F = c.skin(850, fine=e); out.append((P + V(x, y, z), N, F))
    return merge(out)
def gunners(): # (and his right: the horses that drag the gun, a man on the near one)
    out = []
    for k, (who, gait, x, z) in enumerate(((1, 'trot', .5, 1.2), (None, 'leap', -.45, 1.35), (9, 'trot', 0, -1.1))):
        if who: c, t, e = ride(who, gait, dress=lambda c, b: slouch(c, b, .14, .06))
        else:
            parts, _, _ = horse(gait); c = Clay((-.62, -.03, -1.45), (.62, 2.9, 1.5), .0175); e = [];  [c.put(f, q) for f, q in parts]
        P, N, F = c.skin(850, fine=e); out.append((P + V(x, .08, z), N, F))
    c = Clay((-.9, -.03, -.9), (.9, 1.0, .9), .02); [c.put(ring((s * .62, .48, 0), (1, 0, 0), .42, .05), .01) for s in (-1, 1)]; [c.put(cone((s * .62, .48, 0), (s * .62, .48 + .4 * np.cos(q), .4 * np.sin(q)), .03), .01) for s in (-1, 1) for q in np.arange(0, 6.2, .9)]; c.put(cone((-.7, .48, 0), (.7, .48, 0), .05), .02); c.put(cone((0, .62, -.7), (0, .7, .6), .13, .09), .02); P, N, F = c.skin(450); out.append((P + V(0, .05, -2.9), N, F)); return merge(out)
def fala(): # (a Scottish terrier, sitting up)
    c = Clay((-.2, -.02, -.32), (.2, .56, .34), .0085); c.put(cone((0, .13, -.12), (0, .26, .06), .115, .095)); c.put(cone((0, .28, .08), (0, .40, .13), .075, .07), .03); c.put(cone((0, .40, .13), (0, .37, .27), .07, .045), .02); c.put(cone((0, .33, .24), (0, .29, .23), .035, .02), .02); c.put(cone((0, .16, -.20), (0, .30, -.27), .03, .012), .02)
    for s in (-1, 1): c.put(cone((s * .035, .45, .11), (s * .045, .535, .10), .024, .006), .01); c.put(cone((s * .055, .22, .11), (s * .055, .03, .15), .04, .032), .02); c.put(cone((s * .085, .10, -.10), (s * .09, .03, .04), .065, .032), .02)
    return c, 600, []


def merge(parts):
    P, N, F, n = [], [], [], 0
    for p, q, f in parts: P.append(p); N.append(q); F.append(f + n); n += len(p)
    return np.vstack(P), np.vstack(N), np.vstack(F)


def allegory(name, cut, half=1200, drop=None): # (Hebe and the Spirit of Music, off their stands, without the cup and the lyre)
    j = json.loads((ROOT / 'assets/levels/chicago_statues.json').read_text())[name]; P = np.array(j['p'], float).reshape(-1, 3) / 1000; F = np.array(j['i']).reshape(-1, 3); m = P[F].mean(1); keep = m[:, 1] > cut
    if drop is not None: keep &= ~drop(m)
    F = F[keep]; u = np.unique(F); k = np.zeros(len(P), int); k[u] = np.arange(len(u)); P, F = P[u], k[F]; P[:, 1] = np.maximum(P[:, 1] - cut, 0); P *= 1.72 / P[:, 1].max(); P[:, [0, 2]] -= np.median(P[P[:, 1] < .3][:, [0, 2]], 0)
    A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; g = np.cross(B - A, C - A); N = np.zeros_like(P); [np.add.at(N, F[:, i], g) for i in range(3)]; N /= np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)); return far(P, N, F, half if name not in FULL else FULL[name])
def hebe(): return allegory('hebe', .118, drop=lambda m: (m[:, 1] > .955) & (np.abs(m[:, 0]) < .06) | (m[:, 1] > .66) & (m[:, 1] < .74) & (m[:, 0] < -.2) & (m[:, 0] > -.42) & (m[:, 2] > .17))
def spirit(): return allegory('spirit', .10)


LIGHT = {'lincoln': (1500,), 'jefferson': (800,), 'cavalry': (1100,), 'gunners': (1000,)}
FULL = {'jefferson': 2400, 'jackson': 2200, 'grant': 2000, 'einstein': 1600, 'roosevelt': 1400, 'sailor': 1100, 'neptune': 1200, 'hebe': 900, 'spirit': 900}
FIGURES = [k for k, v in list(globals().items()) if callable(v) and k in '''lincoln jefferson korea_a korea_b korea_c serviceman_a serviceman_b serviceman_c nurse_up nurse_sit nurse_kneel wounded robed_woman robed_man sailor einstein roosevelt fala breadliner breadliner_b
officer officer_b gent_a gent_b gent_seat judge mason pershing jones suit lobsterman doughboy doughboy_b doughboy_c nurse fallen freedom robed_stand robed_stand_b columbus titanic goddess neptune grant jackson general liberator liberator_b gilded quixote horseman cavalry gunners hebe spirit'''.split()]


def make(name):
    r = globals()[name]()
    if isinstance(r[0], Clay): c, tris, fine = r; r = c.skin(FULL.get(name, tris if tris > 3000 else tris * .8), fine=fine)
    return name, [r] + [far(*r, t) for t in LIGHT.get(name, (max(260, len(r[2]) * .36),))]


def main():
    names = sys.argv[1:] or FIGURES
    with ProcessPoolExecutor(5) as ex: out = dict(ex.map(make, names))
    for k, v in out.items(): print(k, [(len(p), len(f)) for p, _, f in v])
    if not sys.argv[1:]: p = ROOT / 'assets/levels/dc_statues.bin'; pack(p, out); print(p, os.path.getsize(p))
    return out


if __name__ == '__main__': main()
