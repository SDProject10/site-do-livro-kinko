"""Models the pieces Port Solace is dressed with. Facade pieces sit on the wall plane y=0 and stick out along +Y, x centred, z from the floor line.
Run: python buildings.py [names]   then: python buildings.py pack"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = os.environ.get('KF_TMP', '/tmp')
IDS = dict(wall=0, stone=1, frame=2, glass=3, metal=4, cloth=5, cloth2=6, wood=7, lamp=8, sign=9, plant=10, iron=11, dark=12, concrete=13, red=14, green=15, yellow=16, bark=17, leaf=18, trim=12, bronze=19)
def palette():
    for n, c, r, m, e in [('wall', (.5, .27, .2), .85, 0, 0), ('stone', (.72, .66, .56), .8, 0, 0), ('frame', (.12, .16, .15), .5, 0, 0), ('glass', (.05, .07, .08), .05, 0, 0), ('metal', (.55, .57, .58), .4, .8, 0), ('cloth', (.6, .12, .08), .9, 0, 0), ('cloth2', (.85, .82, .74), .9, 0, 0), ('wood', (.4, .25, .13), .8, 0, 0), ('lamp', (1, .75, .4), .4, 0, 4), ('sign', (.1, .3, .3), .5, 0, 0), ('plant', (.2, .32, .1), .9, 0, 0), ('iron', (.06, .06, .065), .6, .4, 0), ('dark', (.02, .02, .02), .9, 0, 0), ('concrete', (.5, .5, .48), .9, 0, 0), ('red', (.9, .08, .04), .4, 0, 1), ('green', (.1, .8, .4), .4, 0, 1), ('yellow', (.85, .6, .1), .5, 0, 0), ('bronze', (.6, .42, .18), .35, .9, 0)]: mat(n, c, r, m, e)
last = lambda: bpy.context.collection.objects[-1]
def mould(prof, x0, x1, m='stone'): return prism(prof, 'X', x0, x1, m)   # profile in (y, z), swept along the wall

def sash(kind=0):  # brick walk-up window: opening 1.242 x 1.836 from z=.68
    w, z0, z1 = .621, .68, 2.516; o = []
    sill = [(0, z0 - .13), (.1, z0 - .13), (.115, z0 - .1), (.17, z0 - .075), (.17, z0 - .02), (0, z0 + .015)]; o.append(bevel(mould(sill, -w - .16, w + .16), .008, 2))
    for s in (-1, 1): o.append(prism([(0, z0 - .13), (.1, z0 - .13), (.07, z0 - .22), (.03, z0 - .3), (0, z0 - .31)], 'X', s * (w + .02) - .045, s * (w + .02) + .045, 'stone', .008))
    if kind == 0:  # flat lintel, keystone and little cornice
        o += [bevel(mould([(0, z1 - .01), (.06, z1 - .01), (.06, z1 + .2), (.09, z1 + .215), (.14, z1 + .26), (.14, z1 + .3), (0, z1 + .32)], -w - .14, w + .14), .007, 2), prism([(-.075, z1 - .03), (.075, z1 - .03), (.11, z1 + .22), (-.11, z1 + .22)], 'Y', 0, .1, 'stone', .012)]
    else:  # segmental arch of voussoirs
        n = 9; R = 1.0; cz = z1 - .8
        for i in range(n): a0 = math.pi / 2 + .72 * (1 - 2 * (i + .03) / n); a1 = math.pi / 2 + .72 * (1 - 2 * (i + .97) / n); r1 = R + .24 + (.05 if i == n // 2 else 0); o.append(prism([(math.cos(a0) * R * .98, cz + math.sin(a0) * R * .86), (math.cos(a1) * R * .98, cz + math.sin(a1) * R * .86), (math.cos(a1) * r1, cz + math.sin(a1) * r1 * .92), (math.cos(a0) * r1, cz + math.sin(a0) * r1 * .92)], 'Y', 0, .085 if i != n // 2 else .13, 'stone', .008))
    for s in (-1, 1): o += [box(.075, .075, z1 - z0, s * (w - .03), .038, (z0 + z1) / 2, 'frame', .01), box(.05, .045, z1 - z0 - .1, s * (w - .09), .022, (z0 + z1) / 2, 'frame', .008)]
    zm = (z0 + z1) / 2; o += [box(2 * w, .08, .075, 0, .04, z1 - .035, 'frame', .01), box(2 * w, .09, .08, 0, .045, z0 + .04, 'frame', .01), box(2 * w - .12, .06, .06, 0, .03, zm, 'frame', .008), box(.03, .03, zm - z0 - .05, 0, .016, (z0 + zm) / 2 + .02, 'frame', .004), box(.03, .025, z1 - zm - .05, 0, .013, (z1 + zm) / 2 - .02, 'frame', .004), box(.05, .03, .02, 0, .065, zm + .04, 'bronze', .005)]
    return o
def cooler(z=.76):  # window air conditioner
    o = [box(.66, .42, .42, .22, .2, z + .22, 'concrete', .025, 3), box(.58, .012, .32, .22, .414, z + .22, 'dark')]
    return o + [box(.58, .02, .012, .22, .418, z + .08 + i * .045, 'metal') for i in range(7)] + [tube([(0, .05, z - .02), (0, .36, z + .0)], .012, 6, 'iron'), tube([(.44, .05, z - .02), (.44, .36, z)], .012, 6, 'iron'), box(.5, .04, .5, -.35, .02, z + .24, 'cloth2', .004) and last()]
def planter():
    import random; R = random.Random(4); o = [box(1.2, .24, .2, 0, .2, .6, 'wood', .015), box(1.24, .03, .03, 0, .32, .69, 'wood', .006)]
    for i in range(26): x, y, z = R.uniform(-.56, .56), R.uniform(.12, .32), .72 + R.random() * .12; o.append(lathe([(0, -.09), (.075, -.02), (.06, .05), (0, .1)], 6, 'plant' if i % 3 else ('red' if i % 2 else 'yellow')) and move(last(), x, y, z, rx=R.uniform(-.7, .7), ry=R.uniform(-.7, .7), s=R.uniform(.5, 1.05)))
    return o
def deco():  # tower bay 2.5 x 3.9: ribs, fluted spandrel, bronze window
    H, h = 3.9, 1.25; o = []
    for s in (-1, 1): o += [prism(rounded([(s * h - .28 * (s > 0), -.0), (s * h + .28 * (s < 0), 0), (s * h + .2 * (s < 0), .16), (s * h - .2 * (s > 0), .16)], .015), 'Z', 0, H, 'wall'), prism([(s * h - .1 * (s > 0), .15), (s * h + .1 * (s < 0), .15), (s * h + .06 * (s < 0), .27), (s * h - .06 * (s > 0), .27)], 'Z', 0, H, 'stone')]
    z0, z1, w = .468, 3.354, .65; o += [box(1.9, .1, .1, 0, .05, z0 - .05, 'stone', .015), box(1.7, .06, .86, 0, .03, z1 + .5, 'bronze', .01), box(1.9, .1, .07, 0, .05, z1 + .035, 'stone', .012)]
    for i in range(7): x = (i - 3) * .2; o.append(prism(rounded([(x - .05, .06), (x + .05, .06), (x, .13)], .01), 'Z', z1 + .1, z1 + .9 - abs(i - 3) * .09, 'bronze'))
    for k in range(3): o.append(tube([(-.55 + k * .16, .075, z1 + .16 + k * .06), (0, .09, z1 + .5 + k * .09), (.55 - k * .16, .075, z1 + .16 + k * .06)], .014, 6, 'bronze'))
    for x in (-w, -w / 3, w / 3, w): o.append(box(.05, .07, z1 - z0, x, .035, (z0 + z1) / 2, 'bronze', .008))
    o += [box(2 * w, .06, .05, 0, .03, z, 'bronze', .008) for z in (z0 + .03, z0 + .8, z1 - .55, z1 - .02)]; return o
def curtain():  # glass tower bay 1.7 x 4: aluminium fins and transoms
    o = [prism(rounded([(-.03, 0), (.03, 0), (.022, .17), (-.022, .17)], .008), 'Z', 0, 4, 'metal')]
    for z in (.12, 3.2, 3.98): o.append(bevel(mould([(0, z - .03), (.07, z - .03), (.085, z), (.07, z + .03), (0, z + .03)], -.85, .85, 'metal'), .004, 1))
    return o + [box(1.6, .02, .66, 0, .012, 3.58, 'frame', .004)] + [box(1.56, .016, .012, 0, .028, 3.32 + i * .075, 'metal') for i in range(8)] + [box(.03, .05, 3.05, .82, .03, 1.66, 'metal', .005), box(.12, .1, .05, 0, .05, 3.98, 'metal', .01)]
def frame():  # concrete office bay 3.3 x 3.7: deep hood and sun fins
    w, z0, z1 = 1.32, .962, 3.034; o = [ring([(-w - .12, z0 - .12), (w + .12, z0 - .12), (w + .12, z1 + .12), (-w - .12, z1 + .12)], .16, 'Y', 0, .3, 'concrete')]
    for x in (-.44, .44): o.append(box(.05, .08, z1 - z0, x, .04, (z0 + z1) / 2, 'frame', .008))
    o += [box(2 * w, .07, .05, 0, .035, z, 'frame', .008) for z in (z0 + .03, z0 + .55, z1 - .03)] + [box(2 * w, .16, .02, 0, .2, z1 - .24 - i * .13, 'metal', .005, rx=.5) for i in range(3)]
    return o + [box(.03, .02, .9, 1.62, .01, z0 - .5, 'dark'), box(1.0, .03, .3, 0, .012, .4, 'metal', .006)] + [box(.9, .012, .015, 0, .03, .3 + i * .05, 'dark') for i in range(5)]
def shop(kind=0):  # 7 m bay: glass from .45 to 2.75, .42 m piers
    o = []; W = 3.5; H = 3.4
    for s in (-1, 1): o += [box(.42, .2, H, s * (W - .21), .1, H / 2, 'stone', .015), box(.5, .28, .3, s * (W - .21), .14, .15, 'stone', .02), box(.5, .26, .14, s * (W - .21), .13, 2.88, 'stone', .02), box(.26, .03, 2.0, s * (W - .21), .205, 1.55, 'frame', .012)]
    x0 = -W + .42; o += [box(2 * W - .84 - 1.15, .16, .45, -.575, .08, .225, 'frame', .012)] + [box(1.05, .03, .27, x0 + .72 + i * 1.22, .17, .235, 'wood', .012) for i in range(4)]
    xs = [x0, x0 + 1.25, x0 + 2.5, x0 + 3.75, W - .42 - 1.15, W - .42]; o += [box(.07, .13, 2.3, x, .065, 1.6, 'frame', .01) for x in xs[:4]] + [box(.08, .16, 2.75, x, .08, 1.37, 'frame', .01) for x in xs[4:]] + [box(2 * W - .84, .15, .09, 0, .075, z, 'frame', .012) for z in (.49, 2.72)] + [box(2 * W - .84, .08, .05, 0, .04, 2.18, 'frame', .008)]
    xd = W - .42 - .575; o += [ring([(xd - .5, .04), (xd + .5, .04), (xd + .5, 2.1), (xd - .5, 2.1)], .12, 'Y', .0, .07, 'wood'), box(.9, .05, .26, xd, .03, .2, 'wood', .01), tube([(xd - .36, .08, .9), (xd - .36, .13, .95), (xd - .36, .13, 1.35), (xd - .36, .08, 1.4)], .014, 8, 'bronze'), box(1.1, .5, .05, xd, .25, .02, 'stone', .01)]
    if kind == 0:  # scalloped awning on a frame
        n = 14; d = 1.25; 
        for i in range(n):
            a = -W + .3 + (2 * W - .6) * i / n; b = a + (2 * W - .6) / n; m = 'cloth' if i % 2 else 'cloth2'; o.append(obj('aw', [(a, .06, 3.32), (b, .06, 3.32), (b, d, 2.72), (a, d, 2.72), (b, d, 2.52), ((a + b) / 2 + .12, d, 2.45), ((a + b) / 2, d, 2.43), ((a + b) / 2 - .12, d, 2.45), (a, d, 2.52)], [(3, 2, 1, 0), (3, 8, 7, 6, 5, 4, 2)], m)); mod(last(), 'SOLIDIFY', thickness=.018, offset=0); apply(last())
        for s in (-1, 1): o += [tube([(s * (W - .32), .05, 3.3), (s * (W - .32), d - .02, 2.71)], .016, 6, 'iron'), tube([(s * (W - .32), .05, 2.6), (s * (W - .32), d - .02, 2.71)], .013, 6, 'iron')]
        o += [box(2 * W - .84, .1, .3, 0, .06, 3.2, 'sign', .015)]
    else:  # sign board under gooseneck lamps
        o += [box(2 * W - .9, .13, .62, 0, .08, 3.12, 'sign', .02), ring([(-W + .5, 2.86), (W - .5, 2.86), (W - .5, 3.38), (-W + .5, 3.38)], .035, 'Y', .14, .17, 'bronze')]
        for i in range(4): x = -2.4 + i * 1.6; o += [tube([(x, .1, 3.5), (x, .3, 3.72), (x, .55, 3.74), (x, .66, 3.62)], .014, 7, 'iron'), lathe([(.03, .1), (.05, .06), (.13, -.03), (.12, -.03), (.03, .05)], 14, 'iron', close=True) and move(last(), x, .67, 3.56, rx=-.35), lathe([(0, .04), (.045, 0), (0, -.045)], 8, 'lamp') and move(last(), x, .665, 3.56)]
        o += [box(.06, .8, .5, -W + .5, .55, 2.35, 'sign', .02), tube([(-W + .5, .02, 2.68), (-W + .5, 1.0, 2.68)], .014, 6, 'iron')]
    return o
def cornice():  # 1.2 m of bracketed cornice, z=0 is the roof line
    p = [(0, -.85), (.05, -.85), (.07, -.8), (.07, -.55), (.12, -.5), (.12, -.42), (.5, -.3), (.52, -.24), (.6, -.2), (.68, -.08), (.7, -.04), (.7, .06), (.62, .1), (0, .12)]; o = [mould(p, -.6, .6, 'stone')]
    for x in (-.3, .3): o += [prism(rounded([(.05, -.82), (.13, -.8), (.17, -.66), (.26, -.52), (.42, -.42), (.47, -.3), (.05, -.3)], .03), 'X', x - .07, x + .07, 'stone', .012), box(.17, .03, .1, x, .07, -.7, 'stone', .01)]
    return o + [box(.075, .07, .09, -.55 + i * .15, .145, -.46, 'stone', .006) for i in range(8)] + [prism(rounded([(-.14, -.76), (.14, -.76), (.14, -.6), (-.14, -.6)], .03), 'Y', .06, .09, 'stone', .008)]
def crown():  # 2.5 m of deco parapet
    o = [mould([(0, -1.6), (.12, -1.6), (.12, -.2), (.2, -.15), (.2, .15), (0, .2)], -1.25, 1.25, 'wall')]
    for i in range(5): h = 1.3 - abs(i - 2) * .38; o.append(prism(rounded([((i - 2) * .36 - .15, 0), ((i - 2) * .36 + .15, 0), ((i - 2) * .36 + .1, .3), ((i - 2) * .36 - .1, .3)], .02), 'Z', -1.5, h, 'stone'))
    for k in range(4): a = .35 + k * .8; r = .78; o.append(tube([(0, .33, -1.1), (math.cos(a) * r, .33, -1.1 + math.sin(a) * r)], .022, 6, 'bronze'))
    return o + [tube([(math.cos(t / 12 * math.pi) * .8, .33, -1.1 + math.sin(t / 12 * math.pi) * .8) for t in range(13)], .026, 6, 'bronze'), box(.3, .3, 1.7, 1.25, .16, -.6, 'stone', .03), box(.2, .22, .5, 1.25, .16, .4, 'stone', .04)]
def escape():  # one storey of fire escape, 4.4 m wide, 3.4 m tall, stair down to the storey below
    o = []; d = 1.1; w = 2.2; T = lambda a, b, r=.018: o.append(tube([a, b], r, 6, 'iron'))
    for i in range(12): o.append(box(4.4, .022, .035, 0, .08 + i * .09, 0, 'iron')) if True else 0
    for x in (-2.2, -1.1, 0, 1.1, 2.2): o.append(box(.04, d, .06, x, d / 2, -.04, 'iron')); T((x, .02, -.75), (x, d * .85, -.06), .016)
    for z in (.5, .95): T((-w, 0, z), (-w, d, z)); T((-w, d, z), (w, d, z)); T((w, d, z), (w, 0, z))
    for i in range(23): x = -w + 4.4 * i / 22; T((x, d, 0), (x, d, .95), .009)
    for s in (-1, 1): [T((s * w, d * i / 6, 0), (s * w, d * i / 6, .95), .009) for i in range(6)]
    n = 12
    for i in range(n): u = (i + .5) / n; o.append(box(.24, .5, .025, 1.35 - 2.4 * u, .72, -3.4 * (1 - u) + .0, 'iron'))
    for y in (.45, .99): o.append(tube([(1.35, y, -3.4), (-1.05, y, 0)], .026, 6, 'iron')); T((1.35, y, -2.5), (-1.05, y, .9), .014); [T((1.35 - 2.4 * u, y, -3.4 * (1 - u)), (1.35 - 2.4 * u, y, -3.4 * (1 - u) + .9), .009) for u in (.15, .4, .65, .9)]
    return o
def tank():
    o = [cyl(1.5, 3, 40, 'wood', r2=1.42, z=4.05)] + [box(.018, .03, 3.0, math.cos(i / 40 * 6.2832) * 1.475, math.sin(i / 40 * 6.2832) * 1.475, 4.05, 'dark', rz=i / 40 * 6.2832) for i in range(40)]
    o += [tube([(math.cos(a / 40 * 6.2832) * (1.52 - (z - 2.6) * .027), math.sin(a / 40 * 6.2832) * (1.52 - (z - 2.6) * .027), z) for a in range(40)], .022, 6, 'iron', True) for z in (2.7, 2.95, 3.25, 3.65, 4.15, 4.75, 5.35)]
    o += [lathe([(1.68, 5.5), (1.7, 5.54), (.12, 6.75), (.0, 6.8)], 32, 'metal')] + [tube([(math.cos(a) * 1.68, math.sin(a) * 1.68, 5.55), (math.cos(a) * .12, math.sin(a) * .12, 6.76)], .018, 5, 'metal') for a in [i / 12 * 6.2832 for i in range(12)]] + [cyl(.12, .2, 12, 'metal', z=6.86)]
    for x in (-1, 1):
        for y in (-1, 1): o += [box(.18, .18, 2.45, x, y, 1.22, 'iron', .012), box(.4, .4, .08, x, y, .04, 'concrete', .015)]
        o += [box(.12, 2.3, .16, x, 0, 2.48, 'iron', .01), box(2.3, .12, .16, 0, x, 2.34, 'iron', .01), tube([(x, -1, .2), (x, 1, 2.2)], .025, 6, 'iron'), tube([(x, 1, .2), (x, -1, 2.2)], .025, 6, 'iron'), tube([(-1, x, .2), (1, x, 2.2)], .025, 6, 'iron'), tube([(1, x, .2), (-1, x, 2.2)], .025, 6, 'iron')]
    o += [box(.1, 3.3, .1, -1.2 + i * .4, 0, 2.6, 'wood') for i in range(7)] + [tube([(1.62, s * .2, .1), (1.62, s * .2, 5.7)], .018, 6, 'iron') for s in (-1, 1)] + [tube([(1.62, -.2, .3 + i * .3), (1.62, .2, .3 + i * .3)], .012, 5, 'iron') for i in range(18)] + [tube([(0, 0, 2.6), (0, 0, 0)], .09, 10, 'metal')]; return o
def hvac(kind=0):
    if kind == 0:
        o = [box(2, 1.3, 1.0, 0, 0, .72, 'concrete', .03, 3), box(2.06, 1.36, .12, 0, 0, .16, 'metal', .02), box(1.7, .02, .7, 0, .655, .74, 'dark'), box(1.7, .02, .7, 0, -.655, .74, 'dark')]
        for s in (-1, 1): o += [box(1.7, .03, .018, 0, s * .67, .44 + i * .07, 'metal', .0, rx=s * .6) for i in range(9)] + [lathe([(.4, 0), (.47, 0), (.47, .16), (.44, .18), (.4, .16)], 28, 'metal', close=True) and move(last(), s * .5, 0, 1.22), cyl(.4, .02, 24, 'dark', x=s * .5, z=1.25), cyl(.09, .08, 12, 'metal', x=s * .5, z=1.33)] + [box(.62, .13, .012, s * .5, 0, 1.32, 'iron', rz=a, rx=.3) for a in (0, 1.05, 2.1)] + [tube([(s * .5 + math.cos(a / 20 * 6.2832) * r, math.sin(a / 20 * 6.2832) * r, 1.4) for a in range(20)], .007, 4, 'metal', True) for r in (.14, .24, .34, .42)]
        return o + [tube([(1.0, .3, .5), (1.35, .3, .5), (1.4, .3, .45), (1.4, .3, .1), (1.4, 1.4, .1)], .045, 8, 'metal'), tube([(1.0, .1, .4), (1.28, .1, .4), (1.3, .1, .2), (1.3, 1.4, .08)], .03, 8, 'bronze'), box(.3, .1, .42, -.6, .7, .7, 'metal', .015)]
    if kind == 1:  # duct run with mushroom vents
        o = [box(.7, 3.2, .55, 0, 0, .55, 'metal', .02), box(1.6, .7, .55, .6, 1.3, .55, 'metal', .02), box(.9, .9, .9, 1.5, 1.3, .5, 'concrete', .03)] + [box(.75, .05, .6, 0, -1.4 + i * .56, .55, 'metal', .008) for i in range(6)] + [box(.08, .5, .3, s * .25, y, .14, 'iron') for s in (-1, 1) for y in (-1.2, 1.1)]
        for x, y, s in ((-1.0, -.8, 1), (-1.1, .5, .8), (1.2, -.6, 1.2)): o += [cyl(.16 * s, .7 * s, 16, 'metal', x=x, y=y, z=.35 * s), lathe([(.05, .22), (.24, .12), (.33, 0), (.31, -.02), (.05, .1)], 20, 'metal', close=True) and move(last(), x, y, .78 * s, s=s)]
        return o
    o = [cyl(.05, 2.2, 10, 'metal', z=1.1), box(.6, .6, .08, 0, 0, .04, 'concrete', .01), lathe([(0, 0), (.3, .04), (.6, .16), (.62, .18), (.3, .08), (0, .04)], 28, 'cloth2', 'Y') and move(last(), 0, .1, 1.7, rx=.5), tube([(0, .1, 1.7), (0, .62, 2.2)], .014, 6, 'metal'), cyl(.05, .1, 10, 'dark', x=0, y=.64, z=2.2), box(.9, .5, 1.1, 1.0, 0, .55, 'concrete', .02), box(.8, .015, .9, 1.0, .255, .58, 'metal', .008)]
    return o + [tube([(-.8, 0, .02), (-.8, 0, 3.4)], .022, 6, 'metal')] + [tube([(-.8 - .5 + i * .05, 0, 2.2 + i * .17), (-.8 + .5 - i * .05, 0, 2.2 + i * .17)], .01, 5, 'metal') for i in range(7)]
def lamp():  # city lamp post; the arm reaches over the road along -Y
    o = [lathe([(.24, 0), (.24, .12), (.19, .18), (.17, .62), (.2, .68), (.13, .78), (.095, 1.2), (.075, 5.6), (.1, 5.66), (.1, 5.74), (.05, 5.82), (.0, 5.95)], 20, 'frame')] + [box(.02, .02, .42, math.cos(a) * .185, math.sin(a) * .185, .4, 'frame', rz=a) for a in [i / 10 * 6.2832 for i in range(10)]]
    o += [tube([(0, -.05, 5.3), (0, -.35, 5.75), (0, -.8, 6.12), (0, -1.35, 6.25), (0, -1.65, 6.2)], .035, 10, 'frame'), tube([(0, -.05, 5.0), (0, -.45, 5.25), (0, -.5, 5.55), (0, -.3, 5.62)], .018, 8, 'frame'), lathe([(.04, .24), (.08, .2), (.1, .1), (.3, .0), (.31, -.03), (.27, -.03), (.08, .07)], 24, 'frame', close=True) and move(last(), 0, -1.68, 6.05), lathe([(0, .06), (.17, .03), (.2, -.03), (.15, -.12), (0, -.16)], 20, 'lamp') and move(last(), 0, -1.68, 6.05)]
    return o + [tube([(-.4, 0, 4.2), (.4, 0, 4.2)], .012, 6, 'frame'), box(.02, .02, .3, 0, 0, 5.5, 'frame')]
def signal():  # traffic light on a mast arm, arm along +X, faces +Y
    o = [lathe([(.2, 0), (.2, .1), (.14, .3), (.1, .5), (.08, 5.6), (0, 5.7)], 18, 'yellow'), tube([(0, 0, 5.3), (1.5, 0, 5.62), (4.6, 0, 5.75)], [.06, .05, .035], 10, 'yellow'), box(.34, .22, .5, 0, .18, 1.3, 'yellow', .03)]
    def head(x, y, z):
        q = [box(.36, .22, 1.06, x, y, z, 'yellow', .03, 3), box(.52, .02, 1.24, x, y - .06, z, 'dark', .008)]
        for i, m in enumerate(('red', 'yellow', 'green')): zz = z + .33 - i * .33; q += [lathe([(0, .02), (.08, .014), (.105, 0)], 18, m, 'Y') and move(last(), x, y + .112, zz), prism([(-.13 * math.cos(t), .13 * math.sin(t)) for t in [k / 10 * math.pi for k in range(11)]] + [(.118 * math.cos(math.pi - math.pi + t) , .118 * math.sin(t)) for t in [k / 10 * math.pi for k in range(11)]], 'Y', 0, .2, 'yellow') and move(last(), x, y + .1, zz)]
        return q
    return o + head(4.3, .02, 5.55) + head(2.4, .02, 5.4) + head(0, .22, 3.1) + [box(1.1, .03, .28, 1.0, .06, 5.85, 'green', .01), box(1.02, .01, .2, 1.0, .078, 5.85, 'cloth2')]
def bench():
    o = []
    for s in (-1, 1): o += [prism(rounded([(-.28, 0), (-.2, 0), (-.16, .38), (.2, .38), (.24, 0), (.32, 0), (.3, .45), (.4, .92), (.33, .94), (.2, .47), (-.26, .45)], .03), 'X', s * .72 - .03, s * .72 + .03, 'iron', .008), tube([(s * .72, -.26, .45), (s * .72, -.24, .66), (s * .72, .24, .68)], .02, 8, 'iron')]
    o += [box(1.7, .085, .035, 0, -.2 + i * .1, .465, 'wood', .01) for i in range(5)] + [box(1.7, .03, .085, 0, .27 + i * .035, .56 + i * .115, 'wood', .01, rx=-.25) for i in range(4)]
    return o + [lathe([(.24, 0), (.26, .05), (.29, .8), (.31, .84), (.27, .86), (.25, .8), (.22, .08)], 24, 'frame', close=True) and move(last(), 1.75, 0, 0)] + [box(.03, .012, .7, 1.75 + math.cos(a) * .285, math.sin(a) * .285, .44, 'iron', rz=a) for a in [i / 14 * 6.2832 for i in range(14)]] + [lathe([(.3, .84), (.28, .95), (.14, 1.03), (.13, 1.0), (.26, .92)], 24, 'iron', close=True) and move(last(), 1.75, 0, 0)]
def hydrant():
    o = [lathe([(.2, 0), (.2, .05), (.13, .08), (.115, .5), (.15, .53), (.15, .57), (.12, .6), (.1, .7), (.03, .76), (.03, .82), (0, .83)], 20, 'red')]
    for s in (-1, 1): o.append(cyl(.055, .14, 12, 'red', 'X', .008, x=s * .15, z=.44)); o.append(cyl(.03, .04, 6, 'red', 'X', x=s * .235, z=.44))
    return o + [cyl(.075, .16, 14, 'red', 'Y', .01, y=.15, z=.36), cyl(.035, .04, 6, 'red', 'Y', y=.245, z=.36)] + [cyl(.012, .03, 6, 'metal', x=math.cos(a) * .165, y=math.sin(a) * .165, z=.065) for a in [i / 6 * 6.2832 for i in range(6)]] + [box(.5, .45, 1.0, 1.1, .05, .62, 'sign', .05, 4), cyl(.225, .5, 20, 'sign', 'X', x=1.1, y=.05, z=1.1), box(.36, .02, .05, 1.1, .285, 1.12, 'dark', .005)] + [box(.05, .05, .14, 1.1 + s * .19, .05 + t * .17, .07, 'iron') for s in (-1, 1) for t in (-1, 1)]
def spirefin():  # corner buttress of the Halyard Spire: 1 unit tall, scaled per tier
    o = [prism(rounded([(0, 0), (1.5, 0), (1.5, 1.5), (0, 1.5)], .1), 'Z', 0, 8, 'stone')]
    for k in range(3): w = 1.2 - k * .32; o.append(prism([(.75 - w / 2, .75 - w / 2), (.75 + w / 2, .75 - w / 2), (.75 + w / 2, .75 + w / 2), (.75 - w / 2, .75 + w / 2)], 'Z', 7.8 + k * 1.3, 9.2 + k * 1.35, 'stone', .05))
    o += [lathe([(.3, 11.5), (.22, 12.2), (.05, 14.2), (0, 14.5)], 10, 'bronze') and move(last(), .75, .75, 0), lathe([(0, 0), (.32, .2), (.4, .5), (.2, .85), (0, 1)], 12, 'lamp') and move(last(), .75, .75, 11.0)]
    for i in range(3): o += [prism([(.3 + i * .35, 1.5), (.45 + i * .35, 1.5), (.375 + i * .35, 1.68)], 'Z', .4, 7.4 - i % 2 * .6, 'bronze'), prism([(1.5, .3 + i * .35), (1.68, .375 + i * .35), (1.5, .45 + i * .35)], 'Z', .4, 7.4 - i % 2 * .6, 'bronze')]
    return o
KIT = dict(sash=lambda: sash(0), arch=lambda: sash(1), sashac=lambda: sash(0) + cooler(), sashpl=lambda: sash(1) + planter(), deco=deco, curtain=curtain, frame=frame, awning=lambda: shop(0), signed=lambda: shop(1), cornice=cornice, crown=crown, escape=escape, tank=tank, hvac=lambda: hvac(0), duct=lambda: hvac(1), dish=lambda: hvac(2), lamp=lamp, signal=signal, bench=bench, hydrant=hydrant, spirefin=spirefin)
FAR = dict(sash=90, arch=110, sashac=140, sashpl=180, deco=130, curtain=48, frame=90, awning=300, signed=260, cornice=70, crown=110, escape=420, tank=500, hvac=160, duct=200, dish=200, lamp=160, signal=260, bench=200, hydrant=160, spirefin=240)
if __name__ == '__main__':
    if sys.argv[1:] == ['pack']:
        out = {k: json.load(open(f'{TMP}/kit_{k}.json')) for k in KIT if os.path.exists(f'{TMP}/kit_{k}.json')}; print({k: [q['t'] for q in v] for k, v in out.items()})
        write(HERE + '/../../js/facades.js', 'KIT', out, 'Generated by tools/blender/buildings.py'); print(os.path.getsize(HERE + '/../../js/facades.js') // 1024, 'KB'); sys.exit()
    reset(); palette(); x = 0; made = []
    for k in sys.argv[1:] or KIT:
        o = smooth(join(KIT[k](), k), 35); far = decimate(o, FAR[k]); ao = lambda q: occlusion(q, 16, .5, k in ('tank', 'hvac', 'duct', 'dish', 'lamp', 'signal', 'bench', 'hydrant'))
        json.dump([pack(o, IDS, ao(o)), pack(far, IDS, ao(far))], open(f'{TMP}/kit_{k}.json', 'w')); kill(far); o.location.x = x + o.dimensions.x / 2; x += o.dimensions.x + 1; print(k, [round(v, 2) for v in o.dimensions])
    if len(sys.argv) > 2: save(f'{HERE}/../../models/buildings_{sys.argv[1]}')
