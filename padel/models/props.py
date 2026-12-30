"""Detailed props for the four arenas, modelled with Blender's Python. Each stands on its origin, looks towards -z, and is in metres.
Colours sit on the vertices; TINT is replaced by the colour the arena asks for."""
import math, random
from mathutils import Vector, Matrix, noise
from build import Build, material

TINT = (1.0, 0.0, 1.0)
def c(h): return ((h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)
def shade(col, k): return col if col == TINT else tuple(max(0, min(1, x * k)) for x in col)
INK, STEEL, DARK, WHITE, LAMP = c(0x1b2230), c(0xaab4bd), c(0x2b3440), c(0xf4f1ea), c(0xfff6dd)

class Prop(Build):
    """Build with one material per surface type and a colour on every face."""
    def m(self, name):
        rough = {"metal": .38, "wood": .55, "fabric": .95, "leaf": .6, "plaster": .85, "gloss": .22, "glow": 1, "screen": .3}[name]
        return material(name, (1, 1, 1), rough, .8 if name == "metal" else 0)
    def b(self, at, size, mat, col, bevel=.012, yaw=0): return self.box(at, size, self.m(mat), bevel, yaw, col)
    def cyl(self, at, size, mat, col, seg=20, top=1.0, axis="y"): return self.round(at, size, self.m(mat), seg, top, axis, col)
    def pipe(self, path, r, mat, col, seg=8, closed=False, squash=1.0):
        f = self.tube(path, r, self.m(mat), seg, closed, squash); self.paint(f, col); return f
    def turn(self, profile, mat, col, seg=28, at=(0, 0, 0)):  # a shape turned on a lathe: (y, radius)
        f = self.body([(at[1] + y, r, r, at[0], at[2]) for y, r in profile], self.m(mat), seg); self.paint(f, col); return f
    def pillow(self, at, size, mat, col, puff=.32, seg=28):  # a soft cushion
        rings = []
        for k in range(1, 12):
            t = math.pi * k / 12
            y, r = -math.cos(t), math.sin(t) ** puff
            ring = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                x, z = math.cos(a), math.sin(a)
                p = 5.5
                q = (abs(x) ** p + abs(z) ** p) ** (-1 / p)
                ring.append((at[0] + x * q * r * size[0] / 2, at[1] + math.copysign(abs(y) ** .7, y) * size[1] / 2, at[2] + z * q * r * size[2] / 2))
            rings.append(ring)
        f = self.rings(rings, self.m(mat)); self.paint(f, col); return f
    def leaf(self, points, width, col, fold=.25, up=(0, 1, 0)):  # a blade along a curve, folded down the middle
        pts, L, R = [Vector(p) for p in points], [], []
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            s = t.cross(Vector(up)); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0))
            u = s.cross(t).normalized()
            w = width(i / (len(pts) - 1))
            L.append(p - s * w + u * (-fold * w)); R.append(p + s * w + u * (-fold * w))
        m = self.m("leaf")
        for i in range(len(pts) - 1):
            k = .85 + .25 * i / len(pts)
            self.face([L[i], pts[i], pts[i + 1], L[i + 1]], m, smooth=True, color=shade(col, k))
            self.face([pts[i], R[i], R[i + 1], pts[i + 1]], m, smooth=True, color=shade(col, k * .9))

def palm(p):
    R = random.Random(4); H = 8
    axis = lambda t: Vector((.9 * t ** 2.2, H * t, .15 * math.sin(t * 3)))
    # trunk: a ring of old leaf bases every 14 cm
    path, rad = [], []
    n = 54
    for i in range(n * 2 + 1):
        t = i / (n * 2); path.append(axis(t)); base = .19 - .075 * t + .1 * max(0, .06 - t) / .06
        rad.append(base * (1.09 if i % 2 else .95))
    f = p.pipe(path, rad, "wood", c(0x80604a), 14)
    for i, g in enumerate(f): p.paint([g], shade(c(0x86664c), .72 + .5 * ((i * 7919) % 13) / 13))
    top = axis(1)
    p.ball(tuple(top + Vector((0, .02, 0))), (.2, .3, .2), p.m("wood"), 14, 8, color=c(0x6d5038))
    for i in range(9):
        a = i * 2.4; p.ball((top.x + math.cos(a) * .2, top.y - .12 - .05 * (i % 3), top.z + math.sin(a) * .2), (.085, .1, .085), p.m("gloss"), 10, 7, color=c(0x8a6a2c if i % 2 else 0x7a8c34))
    # fronds: a curved rib with leaflets on both sides
    for i in range(19):
        a = i * 2.39996; young = i / 18
        out, rise = 2.9 + R.random() * .5 - young * .7, .35 + young * 1.5
        d = Vector((math.cos(a), 0, math.sin(a))); droop = 2.3 - young * 1.4 + R.random() * .3
        rib = [top + d * (out * t) + Vector((0, rise * t * 1.6 - droop * t * t * 1.45, 0)) for t in [k / 13 for k in range(14)]]
        p.pipe(rib, [.028 * (1 - k / 15) for k in range(14)], "leaf", c(0x8c9a4a), 5)
        green = [0x3f7f3f, 0x35703a, 0x4c8c44, 0x5d8f3e][i % 4]
        side = d.cross(Vector((0, 1, 0)))
        for k in range(1, 27):
            t = k / 27 * .97 + .03; q = t * 13; j = min(12, int(q)); at = rib[j].lerp(rib[j + 1], q - j); ahead = (rib[j + 1] - rib[j]).normalized()
            long = (.62 * math.sin(math.pi * (t * .86 + .1)) ** .7 + .06) * (.9 + R.random() * .2)
            for s in (-1, 1):
                v = (side * s * .86 + ahead * .55).normalized(); sag = .3 + .25 * R.random()
                p.leaf([at, at + v * long * .5 + Vector((0, -.03 - sag * long * .18, 0)), at + v * long + Vector((0, -sag * long * .75, 0))], lambda u: .04 * (1.08 - u) + .004, shade(c(green), .85 + .3 * R.random()), .3)

def plant(p):
    R = random.Random(9)
    p.turn([(0, .17), (.02, .2), (.42, .265), (.5, .28), (.52, .295), (.56, .295), (.57, .27), (.53, .255), (.5, .25)], "plaster", TINT, 32)
    p.turn([(.49, .02), (.5, .25)], "wood", c(0x3a2a20), 20)
    for i in range(17):  # broad split leaves on thin stems
        a, hi = i * 2.39996, .55 + .75 * (i / 16) + R.random() * .15
        out = .2 + .33 * (1 - i / 22) + R.random() * .08
        d = Vector((math.cos(a), 0, math.sin(a))); foot = Vector((d.x * .05, .5, d.z * .05)); tip = Vector((d.x * out, .5 + hi * .75, d.z * out))
        p.pipe([foot, foot.lerp(tip, .5) + Vector((0, .12, 0)), tip], [.011, .009, .007], "leaf", c(0x5c8a4a), 5)
        L = .36 + .12 * R.random(); g = c([0x2f7d4f, 0x3a8f58, 0x276b45, 0x4a9a5c][i % 4])
        p.leaf([tip + d * L * t + Vector((0, .1 * t - .42 * L * t * t * 1.6, 0)) for t in (0, .18, .36, .55, .75, 1)], lambda u: L * .42 * math.sin(math.pi * min(1, u * .82 + .14)) ** .8 * (1 - .3 * u) + .004, g, .22)

def shrub(p):
    R = random.Random(3)
    for i in range(330):
        k = i + .5; phi, th = math.acos(1 - 1.35 * k / 330), 2.39996 * k
        d = Vector((math.sin(phi) * math.cos(th), max(-.1, math.cos(phi)), math.sin(phi) * math.sin(th))); r = .82 + .2 * noise.noise(d * 2.2)
        at = Vector((d.x * .56 * r, .1 + d.y * .55 * r, d.z * .56 * r)); s = d.cross(Vector((0, 1, 0))); s = s.normalized() if s.length > .1 else Vector((1, 0, 0)); v = (d + s * (R.random() - .5) * 1.4 + Vector((0, .5, 0))).normalized()
        L = .13 + .06 * R.random(); p.leaf([at, at + v * L * .5, at + v * L - Vector((0, .02, 0))], lambda u: .034 * math.sin(math.pi * (u * .8 + .15)), shade(TINT if False else c(0x3f8a56), .65 + .6 * R.random() * (.5 + .5 * d.y) + .15), .3)
    p.ball((0, .08, 0), (.45, .42, .45), p.m("leaf"), 14, 9, color=c(0x1f4a30))

def bench(p):
    for i in range(5): p.b((0, .455, -.2 + i * .1), (2.2, .032, .082), "wood", shade(TINT, 1), .008)
    for s in (-1, 1):
        x = s * .82
        p.pipe([(x, .02, -.24), (x, .42, -.21), (x, .435, 0), (x, .42, .21), (x, .02, .24)], .02, "metal", DARK, 10, squash=1.2)
        p.b((x, .012, -.24), (.09, .02, .07), "metal", DARK, .004); p.b((x, .012, .24), (.09, .02, .07), "metal", DARK, .004)
        for z in (-.2, 0, .2): p.cyl((x, .474, z), (.018, .006, .018), "metal", STEEL, 10)
    p.pipe([(-.82, .2, 0), (.82, .2, 0)], .014, "metal", DARK, 8)

def bag(p):  # a padel bag with a racket pocket
    p.pillow((0, .16, 0), (.34, .3, .62), "fabric", TINT, .42)
    p.pillow((-.17, .15, 0), (.1, .22, .44), "fabric", INK, .4)
    p.pipe([(.03, .3, -.2), (.03, .39, -.1), (.03, .4, .06), (.03, .3, .16)], .012, "fabric", INK, 7, squash=1.8)
    p.pipe([(0, .316, -.27), (0, .322, 0), (0, .316, .27)], .006, "metal", STEEL, 6)
    p.b((.172, .16, 0), (.008, .09, .2), "gloss", WHITE, .002)

def bottle(p):
    p.turn([(0, .03), (.004, .036), (.15, .036), (.17, .03), (.19, .018), (.2, .018)], "gloss", TINT, 18)
    p.turn([(.2, .021), (.228, .021), (.232, .017)], "gloss", WHITE, 16)

def sofa(p):
    W = 2.6
    p.b((0, .17, 0), (W, .16, .88), "fabric", shade(TINT, 1), .05)
    for i in (-1, 0, 1): p.pillow((i * .74, .36, -.06), (.76, .24, .74), "fabric", TINT, .3); 
    for i in (-1, 0, 1): p.pillow((i * .74, .66, .3), (.74, .5, .25), "fabric", TINT, .36)
    p.pillow((0, .5, .43), (W, .72, .2), "fabric", TINT, .25)
    for s in (-1, 1): p.pillow((s * (W / 2 - .09), .4, 0), (.24, .5, .9), "fabric", TINT, .28)
    for s, q in ((-1, 0xf2b544), (1, 0xf6efe2)): p.pillow((s * .78, .62, .1), (.42, .4, .16), "fabric", c(q), .5)
    for x in (-1, 1):
        for z in (-1, 1): p.cyl((x * (W / 2 - .14), .045, z * .34), (.05, .09, .05), "wood", c(0x5a3a24), 12, .8)

def stool(p):
    p.turn([(.0, .2), (.012, .2), (.02, .16), (.03, .028), (.62, .024), (.66, .05), (.67, .15)], "metal", STEEL, 28)
    p.pillow((0, .72, 0), (.4, .11, .4), "fabric", TINT, .4)
    p.pipe([(math.cos(a * math.pi / 12) * .15, .26, math.sin(a * math.pi / 12) * .15) for a in range(24)], .009, "metal", STEEL, 7, True)

def table(p):
    p.turn([(0, .22), (.012, .22), (.024, .1), (.04, .03), (.44, .028), (.46, .06), (.468, .4), (.472, .45), (.495, .45), (.5, .44)], "gloss", TINT, 36)
    p.turn([(.5, .035), (.505, .038), (.58, .042), (.582, .036)], "gloss", WHITE, 16, (.14, 0, .06))
    p.b((-.12, .506, -.08), (.21, .012, .29), "plaster", c(0xe4572e), .003, 22)

def coffee(p):  # an espresso machine
    p.b((0, .2, 0), (.72, .3, .46), "metal", TINT, .03); p.b((0, .4, 0), (.76, .04, .5), "metal", STEEL, .01); p.b((0, .02, -.04), (.7, .04, .56), "metal", DARK, .01)
    for x in (-.18, .18): p.cyl((x, .2, -.27), (.09, .07, .09), "metal", STEEL, 18); p.pipe([(x, .17, -.27), (x, .16, -.44)], .014, "wood", INK, 8)
    for i in range(7): p.turn([(0, .028), (.005, .032), (.055, .04), (.056, .035)], "gloss", WHITE, 14, (-.28 + i * .092, .42, .04 * (i % 2)))
def glassware(p):
    for i, x in enumerate((-.12, 0, .13)): p.turn([(0, .032), (.004, .035), (.13, .042), (.131, .037), (.1, .034)], "gloss", [TINT, c(0xf2b544), c(0xe4572e)][i], 16, (x, 0, .05 * (i % 2)))
def pendant(p):
    p.pipe([(0, 0, 0), (0, 3.4, 0)], .009, "metal", INK, 6)
    p.turn([(-.02, .31), (.0, .315), (.1, .28), (.2, .18), (.26, .06), (.3, .045)], "gloss", TINT, 32)
    p.turn([(-.03, .05), (0, .1), (.05, .11), (.1, .07)], "glow", LAMP, 18)
def wallracket(p):  # unit size, drawn large on the wall
    e = [(.13 * math.cos(a) * (1 - .22 * max(0, -math.sin(a)) ** 2), .14 * math.sin(a)) for a in [2 * math.pi * k / 48 for k in range(48)]]
    p.rings([[(x * k, y * k, z) for x, y in e] for k, z in ((.93, -.012), (.93, .012))], p.m("gloss"), False); p.paint(p.bm.faces[:], TINT)
    p.pipe([(x, y, 0) for x, y in e], .012, "gloss", INK, 8, True, 1.4)
    for s in (-1, 1): p.pipe([(s * .07, -.115, 0), (s * .045, -.17, 0), (s * .012, -.215, 0)], .011, "gloss", INK, 8)
    p.cyl((0, -.28, 0), (.03, .15, .028), "fabric", WHITE, 14)
    for r in range(-3, 4):
        for q in range(-3, 4):
            x, y = (q + .5 * (r % 2)) * .026, r * .024 + .01
            if x * x + y * y < .0068: p.cyl((x, y, 0), (.011, .026, .011), "plaster", INK, 8, axis="z")

def umbrella(p):
    p.turn([(0, .26), (.05, .26), (.08, .2), (.1, .04)], "plaster", c(0xcfc6b8), 28); p.pipe([(0, .05, 0), (0, 2.86, 0)], .024, "wood", c(0xd8b483), 12)
    N, top = 8, 2.86
    def at(a, t, sag=0): r = 1.5 * t; return (math.cos(a) * r, top - .62 * t ** 1.18 - sag, math.sin(a) * r)
    for i in range(N):
        a0, a1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N; col = TINT if i % 2 == 0 else WHITE
        for u in range(5):
            for q in range(4):
                P = []
                for du, dq in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    s, t = (u + du) / 5, (q + dq) / 4; a = a0 + (a1 - a0) * s; k = math.cos(math.pi / N) / math.cos((s - .5) * 2 * math.pi / N); x, y, z = at(a, max(t, .001) * k, .09 * math.sin(math.pi * s) * t); P.append((x, y, z))
                if q == 0: P = [P[1], P[2], P[3]] if False else P
                p.face(P if q else [P[0], P[1], P[2], P[3]], p.m("fabric"), smooth=True, color=col)
            s0, s1 = u / 5, (u + 1) / 5  # the hanging edge
            E = [at(a0 + (a1 - a0) * s, math.cos(math.pi / N) / math.cos((s - .5) * 2 * math.pi / N), .09 * math.sin(math.pi * s)) for s in (s0, s1)]
            d = [.13 + .05 * math.sin(math.pi * s) for s in (s0, s1)]
            p.face([E[0], E[1], (E[1][0], E[1][1] - d[1], E[1][2]), (E[0][0], E[0][1] - d[0], E[0][2])], p.m("fabric"), smooth=True, color=shade(WHITE, .97) if col == TINT else TINT)
        p.pipe([at(a0, .02, .02), at(a0, .5, .02), at(a0, 1, .02)], .008, "wood", c(0xc89c68), 6); p.pipe([(0, 2.1, 0), at(a0, .55, .03)], .007, "wood", c(0xc89c68), 6)
    p.ball((0, 2.9, 0), (.04, .055, .04), p.m("wood"), 12, 8, color=c(0xd8b483))
    p.turn([(.69, .05), (.7, .46), (.725, .46), (.73, .44)], "wood", c(0xb98452), 40); p.turn([(.05, .05), (.69, .04)], "metal", DARK, 14)
    p.turn([(.73, .03), (.735, .034), (.86, .04), (.861, .035)], "gloss", c(0xf2b544), 16, (.25, 0, .1)); p.turn([(.73, .03), (.735, .034), (.86, .04), (.861, .035)], "gloss", c(0xe4572e), 16, (-.22, 0, -.14))

def chair(p):
    p.pillow((0, .46, 0), (.48, .07, .46), "fabric", TINT, .3)
    for s in (-1, 1):
        p.pipe([(s * .25, .01, -.26), (s * .23, .43, -.2)], .014, "wood", c(0xa87650), 8); p.pipe([(s * .25, .01, .3), (s * .235, .45, .2), (s * .235, .92, .29)], .014, "wood", c(0xa87650), 8)
        p.pipe([(s * .235, .43, -.22), (s * .235, .43, .22)], .013, "wood", c(0xa87650), 8); p.pipe([(s * .24, .43, -.2), (s * .26, .66, -.18), (s * .26, .68, .05), (s * .24, .7, .25)], .012, "wood", c(0xa87650), 8)
    for i in range(5): p.pipe([(-.23, .56 + i * .08, .235 + i * .013), (0, .56 + i * .08, .27 + i * .013), (.23, .56 + i * .08, .235 + i * .013)], .017, "fabric", TINT, 7, squash=.5)
    p.pipe([(-.235, .92, .29), (0, .935, .325), (.235, .92, .29)], .014, "wood", c(0xa87650), 8)

def boat(p):
    rings = []
    for k in range(13):
        t = k / 12; x = -2.8 + 5.8 * t; w = .95 * math.sin(math.pi * min(1, .28 + t * .72)) ** .7 + .01; d = .75 - .2 * t; hi = .62 + .3 * t * t
        rings.append([(x, hi, -w), (x, hi * .3, -w * .93), (x, -d * .55, -w * .5), (x, -d, 0), (x, -d * .55, w * .5), (x, hi * .3, w * .93), (x, hi, w)])
    f = p.rings(rings, p.m("gloss"), True, False, False); p.paint(f, TINT); p.rings([[(r[0][0], r[0][1] - .05, r[0][2]), (r[6][0], r[6][1] - .05, r[6][2])] for r in rings], p.m("wood"), False, False, False); p.paint([g for g in p.bm.faces if g not in f], c(0xb98452))
    p.pipe([r[0] for r in rings], .05, "wood", c(0x8a5a34), 6); p.pipe([r[6] for r in rings], .05, "wood", c(0x8a5a34), 6)
    p.pillow((-.5, .85, 0), (1.9, .5, 1.1), "gloss", WHITE, .3); p.b((-.5, .9, 0), (1.5, .16, 1.14), "gloss", INK, .02)
    p.pipe([(.35, .5, 0), (.35, 8.6, 0)], [.055, .03], "metal", WHITE, 8); p.pipe([(.35, 1.5, 0), (-2.5, 1.55, .35)], .04, "metal", WHITE, 8)
    def sail(a, b, h, belly, col):
        N = 9
        for i in range(N):
            for j in range(6):
                def q(i, j): t, s = i / N, j / 6; lo = Vector(a).lerp(Vector(b), s); o = lo.lerp(Vector(h), t); o.z += belly * math.sin(math.pi * s) * math.sin(math.pi * min(1, t + .15)); return tuple(o)
                p.face([q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)], p.m("fabric"), smooth=True, color=shade(col, 1 if i % 3 else .94))
    sail((.3, 1.65, 0), (-2.45, 1.7, .35), (.32, 8.4, 0), .5, WHITE); sail((2.9, 1.05, 0), (.55, 1.4, .3), (.4, 7.4, 0), .45, c(0xf6e3c4))

def mast(p):  # floodlight column 6.4 m, arm towards +x
    p.turn([(0, .14), (.03, .14), (.04, .075)], "metal", TINT, 20); p.pipe([(0, .02, 0), (0, 3.2, 0), (0, 6.45, 0)], [.085, .07, .055], "metal", TINT, 16)
    for a in range(4): p.cyl((.105 * math.cos(a * 1.571 + .785), .045, .105 * math.sin(a * 1.571 + .785)), (.024, .03, .024), "metal", STEEL, 6)
    p.b((.06, 1.1, 0), (.03, .34, .1), "metal", shade(DARK, .8), .004)
    p.pipe([(0, 6.42, 0), (.3, 6.5, 0), (.85, 6.5, 0)], .038, "metal", TINT, 12)
    p.b((.9, 6.44, 0), (.66, .07, .94), "metal", DARK, .015)
    for i in range(9): p.b((.9, 6.51, -.42 + i * .105), (.56, .085, .012), "metal", DARK, .002)
    for i in range(4):
        for k in range(6): p.b((.66 + i * .16, 6.398, -.39 + k * .156), (.115, .02, .11), "glow", LAMP, .004)

def cable(p):  # the wire the bulbs of the rooftop hang from
    pts = [(0, -1.1 * 4 * t * (1 - t) + .02, -13 + 26 * t) for t in [i / 40 for i in range(41)]]; p.pipe(pts, .008, "metal", INK, 5)
    for i in range(19): t = i / 18; p.cyl((0, -1.1 * 4 * t * (1 - t) + .005, -13 + 26 * t), (.05, .05, .05), "metal", INK, 10)
def vent(p):
    p.b((0, .7, 0), (2.4, 1.3, 1.6), "metal", TINT, .03); p.b((0, .05, 0), (2.3, .1, 1.5), "metal", DARK, .01)
    for s in (-1, 1):
        for i in range(9): p.b((0, .24 + i * .115, s * .805), (1.7, .06, .03), "metal", shade(TINT, 1) if i % 2 else STEEL, .004)
        p.turn([(1.35, .46), (1.5, .46), (1.5, .42), (1.38, .4)], "metal", DARK, 28, (s * .56, 0, 0))
        for k in range(5): a = k * 1.2566; p.b((s * .56 + math.cos(a) * .2, 1.44, math.sin(a) * .2), (.36, .012, .13), "metal", STEEL, .003, -math.degrees(a) )
        for k in range(4): p.pipe([(s * .56 + math.cos(a) * (.1 + k * .11), 1.5, math.sin(a) * (.1 + k * .11)) for a in [i * math.pi / 14 for i in range(28)]], .006, "metal", STEEL, 5, True)

def seat(p):  # a folding stadium seat with its number plate; hundreds are drawn, so every corner counts
    p.b((0, .4, -.05), (.44, .07, .4), "gloss", TINT, .02); rings = []
    for y, z, w in ((.42, .16, .2), (.62, .21, .215), (.84, .25, .17)): rings.append([(-w, y, z - .02), (0, y, z + .012), (w, y, z - .02), (w, y, z + .02), (0, y, z + .05), (-w, y, z + .02)])
    p.paint(p.rings(rings, p.m("gloss")), TINT); p.b((0, .2, .12), (.05, .4, .05), "metal", DARK, 0); p.b((0, .76, .222), (.07, .04, .008), "plaster", WHITE, 0)
    for s in (-1, 1): p.b((s * .235, .52, .02), (.035, .03, .3), "gloss", INK, 0)
def spot(p):  # moving head hanging from the truss, looks down and to -z
    p.b((0, .1, 0), (.34, .1, .3), "metal", TINT, .02); 
    for s in (-1, 1): p.b((s * .17, -.1, 0), (.045, .34, .13), "metal", TINT, .012)
    m = Matrix.Rotation(math.radians(-32), 3, "X"); o = Vector((0, -.2, 0))
    f = p.rings([[tuple(o + m @ Vector((math.cos(a) * r, -y, math.sin(a) * r))) for a in [2 * math.pi * k / 24 for k in range(24)]] for y, r in ((-.2, .07), (-.18, .11), (.02, .13), (.2, .15), (.22, .14))], p.m("metal")); p.paint(f, TINT)
    f = p.rings([[tuple(o + m @ Vector((math.cos(a) * r, -y, math.sin(a) * r))) for a in [2 * math.pi * k / 24 for k in range(24)]] for y, r in ((.205, .13), (.228, .125))], p.m("glow")); p.paint(f, WHITE)
def speaker(p):  # a line array that hangs in a curve
    y, z, a = 0, 0, 0
    for i in range(7):
        r = Matrix.Rotation(a, 3, "X"); f = p.b((0, y - .13, z), (.86, .24, .4), "metal", TINT, .015); g = p.b((0, y - .13, z - .205), (.8, .19, .012), "fabric", DARK, .002)
        y -= .25 * math.cos(a); z += .25 * math.sin(a) * .9; a += .075
    for s in (-1, 1): p.pipe([(s * .3, 0, 0), (s * .3, .6, 0)], .01, "metal", STEEL, 6)
def tvcamera(p):
    for a in range(3): t = a * 2.094 + .5; p.pipe([(0, 1.12, 0), (math.sin(t) * .5, .03, math.cos(t) * .5)], [.028, .018], "metal", TINT, 10); p.cyl((math.sin(t) * .5, .015, math.cos(t) * .5), (.08, .03, .08), "metal", INK, 12)
    p.turn([(1.08, .06), (1.2, .08), (1.24, .05)], "metal", TINT, 18); p.b((0, 1.42, .02), (.2, .24, .5), "metal", TINT, .02); p.b((0, 1.57, .1), (.05, .07, .3), "metal", INK, .01)
    for z, r, l in ((-.36, .085, .26), (-.55, .1, .14)): p.cyl((0, 1.42, z), (r * 2, l, r * 2), "metal", INK, 24, axis="z")
    p.cyl((0, 1.42, -.622), (.17, .006, .17), "gloss", c(0x24435e), 24, axis="z"); p.b((.02, 1.63, -.16), (.2, .13, .04), "metal", INK, .008); p.pipe([(0, 1.3, .2), (.05, 1.12, .62)], .011, "metal", STEEL, 7); p.ball((0, 1.6, -.24), (.012, .012, .012), p.m("glow"), 8, 6, color=c(0xff3b30))
def umpire(p):
    for x in (-1, 1):
        p.pipe([(x * .34, 0, -.36), (x * .25, 1.48, -.22)], .022, "metal", WHITE, 10); p.pipe([(x * .34, 0, .42), (x * .25, 1.5, .2), (x * .24, 2.25, .3)], .022, "metal", WHITE, 10); p.pipe([(x * .25, 1.5, -.22), (x * .29, 1.76, -.22), (x * .29, 1.78, .22)], .018, "metal", WHITE, 8)
    for i in range(5): t = i / 5; p.b((0, .22 + t * 1.3, -.345 + t * .125), (.62 - t * .12, .03, .1), "wood", c(0xb98452), .006)
    p.pillow((0, 1.54, 0), (.52, .1, .46), "fabric", TINT, .35); p.pillow((0, 1.98, .26), (.5, .5, .08), "fabric", TINT, .35)
    p.pipe([(0, 2.25, .3), (0, 3.0, .2)], .014, "metal", WHITE, 8); p.pillow((0, 2.98, 0), (1.05, .05, .95), "fabric", TINT, .5)

ALL = {k: v for k, v in list(globals().items()) if callable(v) and getattr(v, "__module__", "") == __name__ and k not in ("c", "shade", "Prop")}
def make(name):
    p = Prop(name); ALL[name](p); return p
