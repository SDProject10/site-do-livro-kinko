"""Models Port Solace's traffic. Run: python vehicles.py sedan suv coupe van truck bus  (then: python vehicles.py pack)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = os.environ.get('KF_TMP', '/tmp')
IDS = dict(paint=0, trim=1, glass=2, rubber=3, alloy=4, headlight=5, taillight=6, taxi=7, cabin=8, police=9, amber=10, plate=11, paint2=12, disc=13, sign=14, dark=15, driver=16, chrome=17)
def palette():
    mat('paint', (.55, .06, .04), .25, .3); mat('trim', (.03, .03, .035), .6); mat('glass', (.05, .07, .08), .05, 0, 0, .35); mat('rubber', (.02, .02, .02), .9); mat('alloy', (.6, .61, .63), .3, 1); mat('headlight', (1, .95, .85), .1, 0, 2); mat('taillight', (.6, .02, .01), .15, 0, 1); mat('taxi', (1, .85, .4), .4, 0, 1); mat('cabin', (.09, .08, .075), .85); mat('police', (.1, .2, .9), .2, 0, 1); mat('amber', (1, .4, .03), .2, 0, .5); mat('plate', (.85, .84, .76), .5); mat('paint2', (.8, .8, .78), .3); mat('disc', (.35, .34, .33), .4, 1); mat('sign', (1, .6, .1), .4, 0, 1); mat('dark', (.006, .006, .007), .95); mat('driver', (.2, .15, .12), .8); mat('chrome', (.75, .76, .78), .1, 1)

def loft(L0, L1, sec, n=44, m='paint', off=0, ends=(.10, .10)):
    """closed skin through half-sections sec(y) -> [(x, z)...] from the bottom centre round to the top centre"""
    ys = [L0 + (L1 - L0) * (.5 - .5 * math.cos(math.pi * i / (n - 1))) * 1.0 for i in range(n)]; V, F = [], []; k = None
    for i, y in enumerate(ys):
        h = sec(y); full = h + [(-x, z) for x, z in h[-2:0:-1]]; k = len(full); c = (sum(p[1] for p in full) / k)
        V += [(x, y, z) for x, z in full]
    for i in range(n - 1):
        for j in range(k): q = (j + 1) % k; F.append((i * k + j, (i + 1) * k + j, (i + 1) * k + q, i * k + q))
    F += [tuple(range(k))[::-1], tuple(range((n - 1) * k, n * k))]; o = fixn(obj('loft', V, F, m))
    if off: b = bmesh.new(); b.from_mesh(o.data); b.normal_update(); sh = {v: v.co + v.normal * off * v.calc_shell_factor() for v in b.verts}; [setattr(v, 'co', c) for v, c in sh.items()]; b.to_mesh(o.data); b.free()
    return o

def wheel(r, w, spokes=5, style=0):
    P = []; T = [(r * .70, -w * .46), (r * .74, -w * .5), (r * .90, -w * .5), (r * .975, -w * .42), (r, -w * .28)]
    for g in (-.17, 0, .17): T += [(r, w * (g - .035)), (r * .972, w * (g - .03)), (r * .972, w * (g + .03)), (r, w * (g + .035))]
    T += [(r, w * .28), (r * .975, w * .42), (r * .90, w * .5), (r * .74, w * .5), (r * .70, w * .46)]; P.append(lathe(T, 44, 'rubber', 'X', close=True))
    P.append(lathe([(r * .69, -w * .46), (r * .71, -w * .47), (r * .705, -w * .2), (r * .66, w * .1), (r * .70, w * .44), (r * .725, w * .475), (r * .69, w * .48), (r * .655, w * .40), (r * .62, w * .08), (r * .66, -w * .2)], 44, 'alloy', 'X', close=True))
    P.append(cyl(r * .46, .022, 32, 'disc', 'X', x=-w * .08)); P.append(cyl(r * .2, .05, 20, 'disc', 'X', x=-w * .05)); P.append(box(.07, r * .34, r * .2, -w * .08, -r * .36, r * .18, 'trim', .012, rx=.45))
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        if style == 0: y0, y1, hw0, hw1 = r * .1, r * .675, r * .075, r * .11
        else: y0, y1, hw0, hw1 = r * .1, r * .675, r * .05, r * .045
        for e in ((0,) if style == 0 else (-.13, .13)):
            pts = [(-hw0, y0), (hw0, y0), (hw1 * .8, y1 * .6), (hw1, y1), (-hw1, y1), (-hw1 * .8, y1 * .6)]; s = prism(pts, 'X', w * .22, w * .36, 'alloy', .006)
            for v in s.data.vertices: v.co.x += -.10 * w * (1 - v.co.z / y1) + .03 * w
            P.append(move(s, rx=a + e))
    P.append(cyl(r * .16, w * .16, 20, 'alloy', 'X', .008, x=w * .27)); P.append(cyl(r * .085, .012, 16, 'chrome', 'X', x=w * .36))
    for i in range(5): a = 2 * math.pi * (i + .5) / 5; P.append(cyl(.011, .02, 6, 'chrome', 'X', x=w * .345, y=math.cos(a) * r * .118, z=math.sin(a) * r * .118))
    return join(P, 'wheel')
def seat(x, y, z, w=.5):
    a = box(w, .5, .16, x, y, z + .1, 'cabin', .05, 3); b = box(w, .16, .62, x, y - .27, z + .45, 'cabin', .05, 3, rx=.18); c = box(w * .5, .1, .18, x, y - .37, z + .87, 'cabin', .035, 3, rx=.12); return [a, b, c]
def driver(x, y, z):
    return [sub(box(.42, .24, .52, x, y - .1, z + .47, 'driver', .08, 2, rx=.12), 1), lathe([(0, -.13), (.06, -.115), (.085, -.03), (.09, .04), (.06, .105), (0, .125)], 14, 'driver') and move(bpy.context.collection.objects[-1], x, y - .1, z + .9), tube([(x - .2, y - .08, z + .62), (x - .26, y + .12, z + .42), (x - .13, y + .38, z + .5)], .045, 8, 'driver'), tube([(x + .2, y - .08, z + .62), (x + .26, y + .12, z + .42), (x + .13, y + .38, z + .5)], .045, 8, 'driver')]
def rect(u0, v0, u1, v1, r=.03): return rounded([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], r)

def car(name, c):
    """c: dimension sheet. Everything is measured from the ground up, y=0 mid-wheelbase"""
    L0, L1, W = c['L0'], c['L1'], c['W']; zb = c['zb']; deck = curve(c['deck']); shoulder = curve(c['shoulder']); plan = curve(c['plan']); belly = curve(c.get('belly', [(L0, zb + .1), (L0 + .45, zb), (L1 - .45, zb), (L1, zb + .08)])); cr = curve(c['crease'])
    def sec(y):
        w = plan(y) * W; b = belly(y); s = shoulder(y); d = max(deck(y), s + .004); k = cr(y); lo = b + (k - b) * .42
        return [(0, b), (w * .45, b), (w * .84, b + .004), (w * .925, b + .035), (w * .955, b + .09), (w * .985, lo), (w * .997, lo + (k - lo) * .6), (w, k - .012), (w * .985, k + .03), (w * .975, k + (s - k) * .55), (w * .955, s - .022), (w * .915, s), (w * .84, s + (d - s) * .3), (w * .62, s + (d - s) * .74), (w * .3, d - .003), (0, d)]
    body = loft(L0, L1, sec, 60)
    ro = curve(c['roof']); rw = curve(c['roofw']); base = c['belt']; g0, g1 = c['roof'][0][0], c['roof'][-1][0]
    def gsec(y):
        z1 = max(ro(y), base + .02); wb = plan(y) * W * c.get('gb', .93); wt = wb - (z1 - base) * c.get('tumble', .3); wt = min(wt, rw(y) * W); q = lambda t: (wb + (wt - wb) * t, base + (z1 - base) * t)
        return [(0, base - .25), (wb * .7, base - .25), (wb, base - .2), (wb, base - .05), q(.06), q(.35), q(.65), q(.86), (wt * .975, base + (z1 - base) * .945), (wt * .9, base + (z1 - base) * .985), (wt * .6, z1 + .006), (0, z1 + .012)]
    top = loft(g0, g1, gsec, 46); glass = loft(g0, g1, gsec, 46, 'glass', -.012); hollow = loft(g0 + .02, g1 - .02, gsec, 30, 'cabin', -.05); parts = []
    # openings
    sides = c['windows']; X = W * 1.2
    for w in sides: boole(top, prism(rounded(w, c.get('wr', .05)), 'X', -X, X, 'trim')); 
    def screen(y0, z0, y1, z1, w0, w1):  # cutter straight through a sloping windscreen
        d = Vector((0, y1 - y0, z1 - z0)); n = Vector((0, -d.z, d.y)).normalized() * .22; P = [(-w0, y0, z0), (w0, y0, z0), (w1, y1, z1), (-w1, y1, z1)]; V = [Vector(p) + n for p in P] + [Vector(p) - n for p in P]; o = fixn(obj('ws', V, [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)], 'trim')); return bevel(o, .04, 3)
    boole(top, screen(*c['front'])); 
    if c.get('back'): boole(top, screen(*c['back']))
    boole(top, copy(hollow)); 
    floorz = zb + .17; cav = prism(rounded([(-W * .8, g0 + .28), (W * .8, g0 + .28), (W * .8, g1 - .3), (-W * .8, g1 - .3)], .12), 'Z', floorz, base + .3, 'cabin'); boole(body, cav); boole(top, prism([(-W * .8, g0 + .28), (W * .8, g0 + .28), (W * .8, g1 - .3), (-W * .8, g1 - .3)], 'Z', base - .4, base + .01, 'cabin'))
    glass2 = copy(glass); cut = join([prism(inset(rounded(w, c.get('wr', .05)), -.02), 'X', -X, X, 'glass') for w in sides] + [screen(*c['front'])] + ([screen(*c['back'])] if c.get('back') else [])); kill(cut); kill(glass2)
    # glass is a single skin just behind the frames
    b = bmesh.new(); b.from_mesh(glass.data); bmesh.ops.delete(b, geom=[f for f in b.faces if f.calc_center_median().z < base - .0 or f.normal.z < -.5 or (f.normal.z > .5 and (c['back'][2] if c.get('back') else -9) - .04 < f.calc_center_median().y < c['front'][2] + .04 and f.calc_center_median().z > base + .3)], context='FACES'); b.to_mesh(glass.data); b.free(); kill(hollow)
    # wheel arches, door gaps, lamps, grille
    r = c['r']; AX = c['axles']; TW = c.get('tw', .22); inn = c.get('track', W - TW * .62)
    for y in AX: boole(body, join([cyl(r * 1.17, .62, 40, 'dark', 'X', x=s * (W - .2), y=y, z=r * 1.02) for s in (-1, 1)]))
    for d in c['doors']:
        for s in (-1, 1): t = ring(rounded(d, .06), .009, 'X', min(s * W * .86, s * W * 1.2), max(s * W * .86, s * W * 1.2)); boole(body, t)
    for poly in c.get('gaps', []): boole(body, ring(rounded(poly, .05), .009, 'Z', .5, 1.6))
    F = L1; R = L0; skin = lambda off, m: loft(L0, L1, sec, 60, m, off)
    def patch(poly, axis, a, b_, m, off=.006, bv=.0): o = skin(off, m); boole(o, prism(poly, axis, a, b_, m), 'INTERSECT'); return o
    for poly in c['heads']:
        for s in (-1, 1): q = [(s * u, v) for u, v in poly]; boole(body, prism(rounded(inset(q, -.006), .03), 'Y', F - .5, F + .1, 'dark')); parts += [patch(rounded(q, .028), 'Y', F - .5, F + .1, 'headlight', .001)]
    for u, v, rr in c.get('beams', []):
        for s in (-1, 1): parts.append(lathe([(rr, 0), (rr * 1.12, .012), (rr * 1.12, .03), (rr, .034)], 20, 'chrome', 'Y', close=True) and move(bpy.context.collection.objects[-1], s * u, c['beamy'], v))
    for poly in c['tails']:
        for s in (-1, 1): q = [(s * u, v) for u, v in poly]; parts += [patch(rounded(q, .025), 'Y', R - .1, R + .42, 'taillight', .006)]
    for poly, ny, slat in c['grilles']:
        boole(body, prism(rounded(poly, .035), 'Y', F - .16, F + .2, 'dark')); us = [p[0] for p in poly]; vs = [p[1] for p in poly]; v0, v1 = min(vs), max(vs); hw = lambda v: np.interp(v, *zip(*sorted((p[1], abs(p[0])) for p in poly if p[0] > 0)))
        for i in range(slat): v = v0 + (v1 - v0) * (i + .5) / slat; parts.append(box(2 * hw(v) - .015, .03, (v1 - v0) / slat * .42, 0, ny, v, 'trim' if slat > 4 else 'chrome', .004))
        parts.append(ring(rounded(poly, .035), .016, 'Y', ny - .02, ny + .035, 'chrome' if slat <= 4 else 'trim'))
    for (u, v) in [(0, c['plate'][1])]: parts += [box(.52, .012, .12, 0, F + c['plate'][0], v, 'plate', .003)]
    parts += [box(.52, .012, .12, 0, R - c['rplate'][0], c['rplate'][1], 'plate', .003), box(.58, .02, .035, 0, R - c['rplate'][0] + .005, c['rplate'][1] + .09, 'chrome', .006)]
    # sills, bumpers trim, handles, mirrors, wipers, exhaust
    parts += [patch([(L0 - .1, zb - .05), (L1 + .1, zb - .05), (L1 + .1, zb + .095), (L0 - .1, zb + .095)], 'X', -X, X, 'trim', .005)]
    for y, z in c['handles']:
        for s in (-1, 1): x = s * (plan(y) * W * .985 + .006); parts += [box(.028, .19, .026, x + s * .012, y, z, c.get('hm', 'chrome'), .009, 3), box(.012, .15, .05, x - s * .012, y, z, 'dark', .004)]
    my, mz = c['mirror']
    for s in (-1, 1):
        x = s * (plan(my) * W * .95); parts += [bevel(box(.2, .12, .14, x + s * .14, my, mz + .05, 'paint', .0), .045, 4), box(.17, .012, .105, x + s * .145, my - .062, mz + .05, 'chrome', .004), box(.12, .05, .035, x + s * .02, my + .01, mz - .02, 'trim', .012), box(.1, .012, .014, x + s * .19, my + .062, mz + .02, 'amber', .003)]
    y0, z0, y1, z1, w0, w1 = c['front']; d = Vector((y1 - y0, z1 - z0)); d.normalize()
    for s in (0, 1): a = Vector((-.42 + s * .62, y0 + .03, z0 + .0)); parts.append(tube([a, a + Vector((-.05, d.x * .2, d.y * .2 + .012)), a + Vector((-.3, d.x * .52, d.y * .52 + .012))], .008, 6, 'trim'))
    for s in c.get('pipes', (-1,)): parts.append(lathe([(.034, 0), (.04, 0), (.04, .16), (.034, .16)], 18, 'chrome', 'Y', close=True) and move(bpy.context.collection.objects[-1], s * W * .58, R - .015, zb + .07))
    parts.append(box(W * 1.5, L1 - L0 - .7, .06, 0, (L0 + L1) / 2, zb + .03, 'dark')); parts.append(tube([(.1, AX[0] - .3, ro(AX[0]) if False else c['ant'][1]), (.1, c['ant'][0] - .12, c['ant'][1] + .07), (.1, c['ant'][0] - .2, c['ant'][1] + .06)], [.03, .018, .006], 8, 'trim')) if False else None
    parts.append(prism(rounded([(c['ant'][0] - .14, c['ant'][1] - .01), (c['ant'][0] + .1, c['ant'][1] - .01), (c['ant'][0] - .1, c['ant'][1] + .055), (c['ant'][0] - .14, c['ant'][1] + .055)], .02), 'X', -.02, .02, 'trim', .008))
    # cabin
    for x, y in c['seats']: parts += [move(move(q, 0, 0, -floorz), 0, 0, floorz, s=(1, 1, c.get('sit', 1))) for q in seat(x, y, floorz + .05)]
    dy = c['dash']; parts += [box(W * 1.62, .34, .22, 0, dy, base - .07, 'cabin', .06, 3), lathe([(.17, -.014), (.19, 0), (.17, .014), (.16, 0)], 24, 'trim', 'Y', close=True) and move(bpy.context.collection.objects[-1], -.37, dy - .3, base - .02, rx=-.35), box(.05, .2, .05, -.37, dy - .2, base - .05, 'trim')]
    sx, sy = c['seats'][0]; parts += [move(move(q, 0, 0, -floorz), 0, 0, floorz, s=(1, 1, c.get('sit', 1))) for q in driver(sx, sy, floorz + .06)]
    for y in AX:
        for s in (-1, 1): q = wheel(r, TW, c.get('spokes', 5), c.get('rim', 0)); parts.append(move(q, s * inn, y, r, rz=0 if s > 0 else math.pi)); 
        parts.append(cyl(.05, inn * 1.8, 10, 'dark', 'X', y=y, z=r))
    parts += c['extra'](c) if c.get('extra') else []
    bevel(body, .004, 2, 40); bevel(top, .004, 2, 40); smooth(body, 28); smooth(top, 28)
    return join([body, top, glass] + parts, name)

def sedan_extra(c):
    out = [box(.62, .2, .17, 0, -.1, 1.56, 'taxi', .04, 3), box(.5, .26, .03, 0, -.1, 1.475, 'trim', .01)]  # taxi sign (shown only on taxis)
    out += [box(1.15, .3, .035, 0, -.1, 1.49, 'police', .01)]
    for i in range(6): out.append(box(.17, .24, .09, -.475 + i * .19, -.1, 1.55, 'police', .025, 3))
    return out
CARS = {
 'sedan': dict(L0=-2.36, L1=2.34, W=.915, zb=.2, r=.335, axles=(-1.38, 1.42), sit=.92, belt=.9, tumble=.36,
  deck=[(-2.36, .72), (-2.33, .9), (-2.22, .985), (-1.7, 1.0), (-1.2, .985), (.9, .955), (1.5, .905), (2.0, .815), (2.25, .72), (2.34, .6)], shoulder=[(-2.36, .68), (-2.32, .82), (-2.1, .9), (-1.2, .925), (.8, .89), (1.6, .83), (2.1, .735), (2.3, .64), (2.34, .57)], crease=[(-2.36, .5), (-2.0, .7), (-1, .725), (1.3, .67), (2.1, .56), (2.34, .42)],
  plan=[(-2.36, .72), (-2.3, .845), (-2.1, .925), (-1.4, .985), (0, 1), (1.4, .985), (2.0, .92), (2.24, .8), (2.34, .62)],
  roof=[(-1.88, .93), (-1.55, 1.08), (-1.05, 1.32), (-.7, 1.42), (-.1, 1.465), (.25, 1.44), (.42, 1.4), (.85, 1.17), (1.27, .92)], roofw=[(-1.88, .8), (-1, .68), (0, .69), (.4, .7), (1.27, .85)], front=(1.16, .985, .44, 1.375, .7, .58), back=(-1.72, 1.015, -.95, 1.345, .62, .52),
  windows=[[(-.17, .945), (.83, .93), (.33, 1.345), (-.13, 1.375)], [(-.27, .945), (-1.05, .95), (-1.0, 1.02), (-.72, 1.32), (-.25, 1.375)], [(-1.13, .95), (-1.42, .96), (-.86, 1.27), (-.83, 1.28), (-1.06, 1.05)]],
  doors=[[(-.22, .33), (.98, .33), (1.02, .7), (.93, .93), (-.22, .95)], [(-.225, .33), (-.98, .33), (-1.05, .62), (-1.12, .93), (-.225, .95)]], gaps=[[(-.72, 1.18), (.72, 1.18), (.66, 1.9), (.5, 2.2), (-.5, 2.2), (-.66, 1.9)], [(-.68, -1.82), (.68, -1.82), (.64, -2.4), (-.64, -2.4)]],
  heads=[[(.44, .6), (.86, .64), (.88, .71), (.5, .685)]], beams=[(.57, .64, .034), (.68, .655, .034)], beamy=2.235, tails=[[(.4, .76), (.86, .74), (.87, .84), (.42, .86)]], grilles=[([(-.38, .52), (.38, .52), (.43, .66), (-.43, .66)], 2.262, 4), ([(-.55, .27), (.55, .27), (.5, .4), (-.5, .4)], 2.25, 6)], plate=(.012, .46), rplate=(.006, .62), handles=[(-.06, .8), (-.97, .81)], mirror=(.78, .97), ant=(-.75, 1.42), seats=[(-.37, .12), (.37, .12), (-.4, -.78), (.4, -.78)], dash=.92, pipes=(-1, 1), extra=sedan_extra),
 'suv': dict(L0=-2.32, L1=2.34, W=.965, zb=.27, r=.385, axles=(-1.4, 1.43), belt=1.06, tumble=.24, spokes=6, tw=.25,
  deck=[(-2.32, .9), (-2.28, 1.08), (-1.9, 1.12), (.9, 1.14), (1.5, 1.1), (2.05, 1.02), (2.28, .9), (2.34, .76)], shoulder=[(-2.32, .86), (-2.28, 1.0), (-1.9, 1.07), (.8, 1.07), (1.6, 1.02), (2.15, .93), (2.3, .82), (2.34, .72)], crease=[(-2.32, .66), (-2.0, .85), (1.3, .84), (2.1, .74), (2.34, .56)],
  plan=[(-2.32, .82), (-2.27, .905), (-2.05, .955), (-1.4, .99), (0, 1), (1.4, .99), (2.05, .945), (2.26, .85), (2.34, .72)],
  roof=[(-2.25, 1.1), (-2.12, 1.45), (-1.98, 1.66), (-1.75, 1.73), (0, 1.76), (.3, 1.73), (.5, 1.67), (.9, 1.38), (1.28, 1.09)], roofw=[(-2.25, .8), (-1.9, .75), (0, .76), (.5, .76), (1.28, .87)], front=(1.17, 1.15, .53, 1.63, .74, .64), back=(-2.24, 1.16, -2.02, 1.6, .66, .58),
  windows=[[(-.14, 1.1), (.86, 1.1), (.44, 1.6), (-.1, 1.65)], [(-.25, 1.1), (-1.22, 1.1), (-1.18, 1.62), (-.22, 1.65)], [(-1.34, 1.12), (-1.98, 1.18), (-1.86, 1.56), (-1.3, 1.62)]],
  doors=[[(-.19, .43), (1.0, .43), (1.04, .85), (.95, 1.1), (-.19, 1.1)], [(-.2, .43), (-.92, .43), (-1.05, .8), (-1.28, 1.1), (-.2, 1.1)]], gaps=[[(-.78, 1.22), (.78, 1.22), (.74, 2.0), (.6, 2.24), (-.6, 2.24), (-.74, 2.0)]],
  heads=[[(.5, .8), (.9, .82), (.92, .9), (.52, .9)]], beams=[(.62, .85, .036), (.74, .855, .036)], beamy=2.245, tails=[[(.66, .92), (.94, .9), (.93, 1.22), (.7, 1.02)]], grilles=[([(-.42, .64), (.42, .64), (.47, .88), (-.47, .88)], 2.27, 3), ([(-.6, .35), (.6, .35), (.52, .5), (-.52, .5)], 2.25, 6)], plate=(.01, .56), rplate=(.006, .78), handles=[(-.04, .96), (-1.02, .97)], mirror=(.82, 1.15), ant=(-1.7, 1.73), seats=[(-.4, .12), (.4, .12), (-.4, -.85), (.4, -.85)], dash=.95, extra=lambda c: [o for s in (-1, 1) for o in (tube([(s * .66, -1.75, 1.76), (s * .67, -1.6, 1.81), (s * .67, .0, 1.83), (s * .66, .2, 1.77)], .018, 8, 'alloy'),)]),
 'coupe': dict(L0=-2.18, L1=2.26, W=.94, zb=.155, r=.34, axles=(-1.3, 1.34), sit=.78, belt=.82, tumble=.42, spokes=5, rim=1, tw=.27,
  deck=[(-2.18, .72), (-2.12, .9), (-1.9, .945), (-1.3, .93), (.6, .86), (1.4, .8), (1.95, .67), (2.2, .54), (2.26, .43)], shoulder=[(-2.18, .7), (-2.1, .83), (-1.4, .885), (-.4, .83), (.7, .815), (1.4, .79), (1.95, .65), (2.2, .51), (2.26, .41)], crease=[(-2.18, .52), (-1.8, .68), (-.4, .62), (1.3, .6), (2.0, .47), (2.26, .32)],
  plan=[(-2.18, .74), (-2.1, .88), (-1.8, .97), (-1.3, 1), (-.3, .96), (.6, .955), (1.34, .99), (1.9, .92), (2.15, .77), (2.26, .55)],
  roof=[(-1.95, .88), (-1.4, 1.03), (-.8, 1.2), (-.35, 1.265), (0, 1.27), (.2, 1.24), (.7, 1.03), (1.12, .84)], roofw=[(-1.95, .6), (-1, .58), (0, .62), (.2, .64), (1.12, .84)], front=(1.0, .89, .24, 1.21, .7, .54), back=(-1.75, .95, -.72, 1.19, .46, .46),
  windows=[[(-.55, .87), (.68, .86), (.12, 1.18), (-.42, 1.2)], [(-.65, .88), (-1.05, .9), (-.62, 1.13), (-.52, 1.16)]], doors=[[(-.6, .27), (.8, .27), (.86, .6), (.76, .85), (-.66, .87)]], gaps=[[(-.62, 1.02), (.62, 1.02), (.62, 1.8), (.42, 2.1), (-.42, 2.1), (-.62, 1.8)]],
  heads=[[(.5, .48), (.84, .56), (.86, .62), (.56, .56)]], beams=[(.64, .535, .026), (.73, .56, .026)], beamy=2.09, tails=[[(.12, .78), (.88, .77), (.88, .825), (.12, .835)]], grilles=[([(-.5, .22), (.5, .22), (.4, .42), (-.4, .42)], 2.17, 6)], plate=(.012, .45), rplate=(.004, .55), handles=[(-.45, .73)], hm='paint', mirror=(.66, .9), ant=(-.6, 1.25), seats=[(-.36, -.12), (.36, -.12)], dash=.72, pipes=(-1, 1), extra=lambda c: [box(1.5, .2, .025, 0, -2.0, 1.04, 'paint', .01), box(.03, .12, .12, -.55, -2.0, .98, 'trim', .008), box(.03, .12, .12, .55, -2.0, .98, 'trim', .008)]),
}
def ribs(x, y0, y1, z0, z1, n, m='paint'): return [box(.02, .03, z1 - z0, x, y0 + (y1 - y0) * (i + .5) / n, (z0 + z1) / 2, m, .006) for i in range(n)]
def van(name, truck=False):
    W = 1.0; r = .36; out = []
    side = [(-2.6, .36), (2.42, .36), (2.6, .5), (2.62, .8), (2.52, .98), (1.95, 1.18), (1.3, 2.12), (1.05, 2.24), (-2.5, 2.3), (-2.6, 2.2)] if not truck else [(.3, .4), (2.9, .4), (3.02, .55), (3.02, 1.0), (2.92, 1.2), (2.5, 1.38), (2.12, 2.2), (1.95, 2.3), (.42, 2.32), (.3, 2.2)]
    b = prism(rounded(side, [.1, .1, .1, .1, .15, .1, .14, .25, .12, .1]), 'X', -W, W, 'paint')
    bevel(b, .085, 5, 50); f0 = 2.62 if not truck else 3.02; ax = (-1.55, 1.7) if not truck else (-1.95, 2.05)
    wy = [(.55, 1.22), (1.72, 1.22), (1.22, 2.0), (.55, 2.02)] if not truck else [(.75, 1.42), (2.3, 1.42), (2.0, 2.1), (.75, 2.12)]
    hol = prism(rounded(inset(side, .07), .08), 'X', -W + .07, W - .07, 'cabin')
    if not truck: boole(hol, box(3, 2.4, 3, 0, -1.55, 1.3, 'cabin'))
    boole(b, hol); boole(b, prism(rounded(wy, .06), 'X', -2, 2, 'trim'))
    a, c_ = ((2.02, 1.19), (1.33, 2.08)) if not truck else ((2.57, 1.4), (2.15, 2.16)); d = Vector((0, c_[0] - a[0], c_[1] - a[1])); n = Vector((0, -d.z, d.y)).normalized() * .25; P = [(-.84, *a), (.84, *a), (.8, *c_), (-.8, *c_)]; ws = fixn(obj('ws', [Vector(p) + n for p in P] + [Vector(p) - n for p in P], [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4) for i in range(4)], 'trim')); boole(b, bevel(ws, .05, 3))
    m = n.normalized() * -.018; m = m if m.z < 0 else -m; out.append(obj('g', [Vector(p) + m for p in P], [(0, 1, 2, 3)], 'glass'))
    for s in (-1, 1): out.append(obj('g', [(s * (W * (1 - .055 * (z - 1.05)) - .03), y, z) for y, z in inset(wy, -.03)], [tuple(range(4))], 'glass'))
    for y in ax: boole(b, join([cyl(r * 1.2, .7, 40, 'dark', 'X', x=s * (W - .2), y=y, z=r * 1.02) for s in (-1, 1)]))
    dr = [(.45, .5), (1.3, .5), (1.38, 1.1), (1.78, 1.18), (1.26, 2.08), (.45, 2.1)] if not truck else [(.62, .55), (1.55, .55), (1.66, 1.0), (2.36, 1.36), (2.05, 2.18), (.62, 2.2)]
    for s in (-1, 1): boole(b, ring(rounded(dr, .06), .01, 'X', min(s * .9, s * 1.1), max(s * .9, s * 1.1)))
    if not truck:
        boole(b, ring(rect(-.95, .5, .38, 2.12, .06), .01, 'X', .85, 1.2)); boole(b, join([box(.01, .3, 1.7, 0, -2.6, 1.28, 'dark')])); boole(b, ring(rect(-.86, .5, .86, 2.12, .06), .01, 'Y', -2.7, -2.5)); out += [box(.02, 2.7, .03, 1.0, -1.0, 1.32, 'trim', .008), box(.05, .02, .2, .08, -2.61, 1.2, 'chrome', .008)]
        for s in (-1, 1): out += [box(.018, .9, .55, s * .985, -1.9, 1.62, 'paint', .009)]
        for s in (-1, 1): boole(b, prism(rect(min(s * .1, s * .74), 1.45, max(s * .1, s * .74), 1.95, .06), 'Y', -2.7, -2.4, 'trim')); out.append(box(.68, .012, .54, s * .42, -2.55, 1.7, 'glass'))
    else:  # box body, chassis, tail lift
        bx = box(2.24, 4.0, 2.3, 0, -1.85, 1.95, 'paint2', .03, 3); out.append(bx)
        for s in (-1, 1): out += ribs(s * 1.125, -3.8, .1, .9, 3.0, 9, 'paint2'); out += [box(.05, 4.02, .1, s * 1.11, -1.85, .84, 'alloy', .01), box(.05, 4.02, .07, s * 1.11, -1.85, 3.08, 'alloy', .01), box(.1, 1.7, .35, s * .98, -.55, .58, 'trim', .03), box(.12, 5.4, .16, s * .42, -1.2, .62, 'dark')]
        out += [box(2.1, .04, 2.1, 0, -3.86, 1.95, 'alloy', .01)] + [box(2.06, .02, .015, 0, -3.885, 1.1 + i * .23, 'trim') for i in range(9)] + [box(2.1, .1, .12, 0, -3.95, .62, 'trim', .02), box(.3, .04, .08, 0, -3.9, .98, 'chrome', .01), box(1.3, .9, .5, 0, .55, 2.62, 'paint', .16, 4, rx=-.3)]
    zf = .72 if not truck else .85; out += [box(1.86, .16, .2, 0, f0 - .03, .5 if not truck else .55, 'trim', .05, 3)]
    gz = .8 if not truck else 1.0; boole(b, prism(rect(-.5, gz - .11, .5, gz + .1, .04), 'Y', f0 - .14, f0 + .1, 'dark')); out += [box(.98, .03, .028, 0, f0 - .045, gz - .075 + i * .05, 'trim' if i % 2 else 'chrome', .006) for i in range(4)]
    for s in (-1, 1):
        q = rect(min(s * .58, s * .9), gz - .1, max(s * .58, s * .9), gz + .11, .04); boole(b, prism(q, 'Y', f0 - .4, f0 + .1, 'dark')); out += [box(.31, .04, .19, s * .74, f0 - .07, gz + .005, 'headlight', .02, 3), lathe([(.06, 0), (.072, .012), (.072, .03), (.06, .034)], 20, 'chrome', 'Y', close=True) and move(bpy.context.collection.objects[-1], s * .7, f0 - .06, gz), box(.07, .05, .18, s * .925, f0 - .1, gz, 'amber', .015)]
        ry = -2.6 if not truck else -3.98; rz = 1.05 if not truck else .62; out += [box(.12, .05, .5 if not truck else .13, s * (.9 if not truck else .85), ry - .01, rz, 'taillight', .02, 3)]
        my, mz = (1.72, 1.35) if not truck else (2.3, 1.62); out += [box(.17, .09, .36, s * 1.2, my, mz + .1, 'trim', .035, 3), box(.14, .01, .31, s * 1.2, my - .048, mz + .1, 'chrome', .004), box(.18, .03, .03, s * 1.05, my, mz, 'trim', .008), box(.03, .2, .03, s * (1.0), (.62 if not truck else .8), 1.08, 'trim', .01)]
        for y in ax:
            q = wheel(r, .24, 8, 0); out.append(move(q, s * .86, y, r, rz=0 if s > 0 else math.pi))
            if truck and y < 0: q = wheel(r, .22, 8, 0); out.append(move(q, s * .6, y, r, rz=0 if s > 0 else math.pi))
    fy = .75 if not truck else 1.2; out += [box(1.7, 1.3, .08, 0, fy + .3, .52, 'cabin'), box(1.72, .4, .26, 0, a[0] - .3, a[1] - .12, 'cabin', .07, 3), lathe([(.18, -.014), (.2, 0), (.18, .014), (.17, 0)], 24, 'trim', 'Y', close=True) and move(bpy.context.collection.objects[-1], -.45, a[0] - .52, a[1] + .0, rx=-.7)] + seat(-.45, fy, .62) + seat(.45, fy, .62) + driver(-.45, fy, .74)
    out += [box(.52, .012, .12, 0, f0 + .055, .5 if not truck else .55, 'plate', .003), box(.52, .012, .12, -.45, (-2.612 if not truck else -4.005), .62, 'plate', .003), box(1.7, 4.6, .1, 0, -.1, .4, 'dark')]
    for s in (0, 1): p = Vector((-.6 + s * .75, a[0] - .02, a[1] + .02)); dd = Vector((0, d.y, d.z)).normalized(); out.append(tube([p, p + dd * .25 + Vector((.02, .02, .015)), p + dd * .6 + Vector((.16, .02, .015))], .009, 6, 'trim'))
    for v in b.data.vertices: t = max(0, v.co.z - 1.05); v.co.x *= 1 - .055 * t - .10 * max(0, v.co.y - (1.7 if not truck else 2.2)) ** 1.5
    smooth(b, 30); return join([b] + out, name)
def bus(name):
    W, H, L = 1.27, 3.05, 11.6; y0, y1 = -L / 2, L / 2; r = .48; ax = (-2.9, 3.0); out = []
    b = box(2 * W, L, H - .34, 0, 0, (H + .34) / 2, 'paint'); bevel(b, .14, 6, 50); hol = box(2 * W - .14, L - .14, H - .74, 0, 0, (H + .46) / 2 + .1, 'cabin', .08, 3); boole(b, hol)
    wins = []; n = 8
    for i in range(n): a = y0 + .55 + i * 1.2; wins.append((a, 1.42, a + 1.12, 2.5))
    doorsR = [(4.35, .5, 5.4, 2.55), (-.45, .5, .85, 2.55)]
    cutL = [prism(rect(*w, .07), 'X', -2, 0, 'trim') for w in wins] + [prism(rect(y0 + .55 + 8 * 1.2, 1.32, y1 - .45, 2.5, .07), 'X', -2, 0, 'trim')]
    cutR = [prism(rect(*w, .07), 'X', 0, 2, 'trim') for w in wins if not (w[0] < .95 and w[2] > -.55)] + [prism(rect(*w, .05), 'X', 0, 2, 'trim') for w in doorsR]
    boole(b, join(cutL)); boole(b, join(cutR)); boole(b, prism(rect(-1.12, 1.18, 1.12, 2.55, .12), 'Y', y1 - .5, y1 + .3, 'trim')); boole(b, prism(rect(-1.0, 1.75, 1.0, 2.5, .1), 'Y', y0 - .3, y0 + .5, 'trim'))
    for s in (-1, 1): out.append(box(.012, L - .7, 1.2, s * (W - .035), 0, 1.95, 'glass'))
    out += [box(2.3, .012, 1.45, 0, y1 - .04, 1.86, 'glass'), box(2.05, .012, .8, 0, y0 + .04, 2.12, 'glass')]
    for d in doorsR:
        m = (d[0] + d[2]) / 2
        for a, e in ((d[0] + .02, m - .015), (m + .015, d[2] - .02)): q = prism(rect(a, .52, e, 2.53, .04), 'X', W - .07, W - .03, 'trim'); boole(q, prism(rect(a + .07, .66, e - .07, 2.44, .04), 'X', W - .2, W + .1, 'trim')); out.append(q); out.append(tube([(W - .1, e - .1, 1.0), (W - .1, e - .1, 1.7)], .016, 8, 'amber')); out.append(box(.01, e - a - .1, 1.8, W - .05, (a + e) / 2, 1.55, 'glass'))
    for y in ax: boole(b, join([cyl(r * 1.2, .8, 40, 'dark', 'X', x=s * (W - .2), y=y, z=r) for s in (-1, 1)]))
    for i in range(10):
        for s in (-1, 1):
            y = -5.1 + i * 1.02
            if any(abs(y - a) < .75 for a in ax) : continue
            if s > 0 and any(d[0] - .5 < y < d[2] + .5 for d in doorsR): continue
            boole(b, ring(rect(y - .46, .5, y + .46, 1.08, .03), .008, 'X', s * W - .05, s * W + .05))
    out += [box(1.9, .1, .3, 0, y1 - .02, 2.76, 'sign', .03, 3), box(.012, 1.2, .24, W + .002, 3.45, 2.74, 'sign', .003), box(1.0, .1, .24, 0, y0 + .02, 2.76, 'sign', .03, 3)]
    for s in (-1, 1):
        out += [box(.34, .08, .2, s * .92, y1 - .02, .82, 'headlight', .04, 3), box(.1, .08, .2, s * .67, y1 - .02, .82, 'amber', .03, 3), box(.2, .07, .5, s * 1.03, y0 + .02, 1.25, 'taillight', .03, 3), box(.012, L - 1.0, .16, s * (W + .002), 0, 1.24, 'paint2', .004), tube([(s * 1.15, y1 - .1, 2.7), (s * 1.42, y1 + .22, 2.72), (s * 1.44, y1 + .26, 2.45)], .022, 8, 'trim'), box(.22, .1, .42, s * 1.44, y1 + .27, 2.2, 'trim', .04, 3), box(.18, .012, .36, s * 1.44, y1 + .215, 2.2, 'chrome', .004)]
        for y in ax: q = wheel(r, .3, 10, 0); out.append(move(q, s * (W - .19), y, r, rz=0 if s > 0 else math.pi))
    out += [box(2.4, .14, .3, 0, y1 - .02, .5, 'trim', .05, 3), box(2.4, .14, .3, 0, y0 + .02, .5, 'trim', .05, 3), box(1.7, .05, .5, 0, y0 + .005, 1.35, 'trim', .02), box(1.7, 2.2, .24, 0, -2.6, H + .1, 'paint2', .07, 3), box(1.3, 1.4, .16, 0, 2.2, H + .07, 'paint2', .05, 3), box(.52, .012, .12, 0, y1 + .055, .52, 'plate', .003), box(.52, .012, .12, 0, y0 - .055, .52, 'plate', .003), box(2.2, L - .6, .1, 0, 0, .42, 'dark')]
    out += [box(1.7, .02, .012, 0, y0 - .022, 1.16 + i * .06, 'dark') for i in range(7)]
    for i in range(8):
        for s in (-1, 1):
            y = -4.6 + i * .98
            if s > 0 and -.9 < y < 1.3: continue
            out += [box(.95, .44, .1, s * .68, y, .98, 'cabin', .03), box(.95, .08, .62, s * .68, y - .22, 1.3, 'cabin', .03, rx=.1)]
            if i % 3 != 1: out += [box(.4, .24, .5, s * .8, y - .02, 1.3, 'driver', .08, 3), lathe([(0, -.13), (.08, -.05), (.09, .04), (0, .125)], 12, 'driver') and move(bpy.context.collection.objects[-1], s * .8, y - .02, 1.72)]
    for y in (-3.4, -1.0, 1.4, 3.6): out += [tube([(.32, y, .55), (.32, y, 2.72)], .017, 8, 'amber'), tube([(-.32, y, .55), (-.32, y, 2.72)], .017, 8, 'amber')]
    out += [box(2.2, L - .5, .06, 0, 0, .56, 'cabin'), box(1.9, .3, .3, -.1, y1 - .4, 1.05, 'cabin', .06, 3)] + seat(-.7, 4.65, .75) + driver(-.7, 4.65, .87) + [lathe([(.22, -.014), (.24, 0), (.22, .014), (.21, 0)], 24, 'trim') and move(bpy.context.collection.objects[-1], -.7, 5.05, 1.35, rx=.4)]
    for s in (0, 1): out.append(tube([(-.95 + s * .98, y1 + .0, 1.2), (-.9 + s * .98, y1 + .02, 1.5), (-.35 + s * .98, y1 + .02, 1.95)], .012, 6, 'trim'))
    smooth(b, 30); return join([b] + out, name)

if __name__ == '__main__':
    what = sys.argv[1:]
    if what == ['pack']:
        out = {}
        for k in ('sedan', 'suv', 'coupe', 'van', 'truck', 'bus'):
            f = f'{TMP}/veh_{k}.json'
            if os.path.exists(f): out[k] = json.load(open(f)); print(k, [q['t'] for q in out[k]])
        write(HERE + '/../../js/vehicles.js', 'VEHICLES', out, 'Generated by tools/blender/vehicles.py'); print(os.path.getsize(HERE + '/../../js/vehicles.js') // 1024, 'KB'); sys.exit()
    for k in what:
        reset(); palette(); o = van(k, k == 'truck') if k in ('van', 'truck') else bus(k) if k == 'bus' else car(k, CARS[k])
        smooth(o, 32); lods = [o, decimate(o, 7000), decimate(o, 900)]; json.dump([pack(q, IDS, occlusion(q)) for q in lods], open(f'{TMP}/veh_{k}.json', 'w'))
        for q in lods[1:]: kill(q)
        save(f'{HERE}/../../models/{k}'); print(k, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', [round(v, 2) for v in o.dimensions])
