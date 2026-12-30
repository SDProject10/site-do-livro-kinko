"""The four arenas for the browser version: everything built in Blender, then lit by Cycles, Blender's film renderer. The light that bounces
round each place is stored on the models (LIGHT) and, for the floor, in a picture. The game only adds the moving part: the main light and
its shadows. python models/worlds.py club sunset rooftop arena props   (add "look" for a still from Cycles)"""
import bpy, bmesh, json, math, os, sys, base64, random
import numpy as np
import time
T0 = time.time()
def say(*a): print(f"[{time.time() - T0:5.0f}s]", *a, flush=True)
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build, props
from build import B, clear, material, DATA
from props import Prop, c, shade, TINT, INK, STEEL, DARK, WHITE, LAMP
WEB = os.path.join(HERE, "..", "web"); SCRATCH = os.environ.get("SCRATCH", "/tmp")
NAMES = {"matte": "plaster", "disc": "plaster", "concrete": "concrete"}
# floor: size, texture. light: strength of the sky, of glowing things, of lamps, of the sun's bounce. level: how bright the court's floor ends up (None: as it falls)
LOOK = {
    "club": dict(floor=(38, 34, "concrete"), sky=.0, glow=6, lamp=0, sun=0, level=.62),
    "sunset": dict(floor=(34, 40, "tile"), sky=1.0, glow=2.2, lamp=0, sun=4.2, level=None),
    "rooftop": dict(floor=(30, 32, "concrete"), sky=.16, glow=3, lamp=900, sun=0, level=.42),
    "arena": dict(floor=(48, 54, "concrete"), sky=.0, glow=1.6, lamp=1500, sun=0, level=.5),
}

# ---------------------------------------------------------------- details that only exist as models
class World(Prop):
    def quads(self, pts, mat, col, uvs=None): return self.face(pts, self.m(mat), uvs, False, col)
    def words(self, text, at, size, depth, mat, col, yaw=0, bevel=0.0):  # raised letters; the text reads towards +z before the turn
        cu = bpy.data.curves.new("T", "FONT"); cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.resolution_u = text, size, depth / 2, "CENTER", "CENTER", 3; cu.offset = size * .012; cu.space_character = 1.06
        ob = bpy.data.objects.new("T", cu); bpy.context.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob)
        tmp = bmesh.new(); tmp.from_mesh(me); bmesh.ops.remove_doubles(tmp, verts=tmp.verts[:], dist=1e-4); bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:]); self.absorb(tmp, self.m(mat), Matrix.Translation(B(at)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X"), col)
    def truss(self, a, b, w, col, step=1.0, r=.028):
        a, b = Vector(a), Vector(b); d = (b - a); n = max(1, round(d.length / step)); t = d.normalized(); s = t.cross(Vector((0, 1, 0))); s = s.normalized() if s.length > .1 else Vector((1, 0, 0)); u = s.cross(t)
        q = [s * x * w / 2 + u * y * w / 2 for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for k in q: self.pipe([a + k, b + k], r, "metal", col, 6)
        for i in range(n):
            p0, p1 = a + d * i / n, a + d * (i + 1) / n
            for j in range(4): f, g = (q[j], q[(j + 1) % 4]) if i % 2 == 0 else (q[(j + 1) % 4], q[j]); self.pipe([p0 + f, p1 + g], r * .55, "metal", shade(col, .9), 5)

def club(w):
    W, L, H = 19, 17, 9; R = random.Random(2)
    timber, white, coral, navy = c(0xb98452), c(0xf3e7d3), c(0xe4572e), c(0x12314d)
    for i in range(-4, 5):  # lattice girders under every beam, with a tie down to brackets on the walls
        z = i * 3.9
        for s in (-1, 1):
            w.b((s * (W - .45), H - 1.15, z), (.6, .3, .34), "wood", timber, .02); w.pipe([(s * (W - .2), H - 2.6, z), (s * (W - 2.2), H - .5, z)], .075, "wood", timber, 8)
            w.b((s * (W - .24), (H - 2.4) / 2, z), (.22, H - 2.4, .42), "plaster", shade(white, .95) if abs(z) > .1 else shade(white, .95), .02)
        w.pipe([(-W + 2, H - 1.02, z), (W - 2, H - 1.02, z)], .03, "metal", INK, 8)
        for k in range(-4, 5): w.pipe([(k * 3.6, H - 1.02, z), (k * 3.6, H - .45, z)], .022, "metal", INK, 6)
    for s in (-1, 1):  # skylights along the roof, a long air duct with rings and vents
        for i in range(-3, 4):
            z = i * 3.9 + 1.95 if i < 3 else None
            if z is None: continue
            w.b((s * 12.2, H - .06, z), (3.4, .05, 2.4), "glow", c(0xe6f1ff), 0); 
            for e in (-1, 1): w.b((s * 12.2 + e * 1.75, H - .12, z), (.1, .2, 2.6), "gloss", WHITE, .01); w.b((s * 12.2, H - .12, z + e * 1.25), (3.6, .2, .1), "gloss", WHITE, .01)
            w.b((s * 12.2, H - .09, z), (.05, .1, 2.4), "gloss", WHITE, 0)
        w.pipe([(s * 9.3, H - 1.5, -L + .3), (s * 9.3, H - 1.5, L - .3)], .34, "metal", c(0xc7d0d6), 20)
        for i in range(-8, 9): w.pipe([(s * 9.3, H - 1.5, i * 1.95 - .03), (s * 9.3, H - 1.5, i * 1.95 + .03)], .36, "metal", c(0x9aa6ae), 20)
        for i in range(-3, 4): w.b((s * 9.3, H - 1.87, i * 3.9 + .9), (.42, .08, .9), "metal", c(0x8a969e), .01)
        w.b((s * (W - .22), .09, 0), (.1, .18, 2 * L - .4), "gloss", navy, .01); w.b((0, .09, s * (L - .2)), (2 * W - .4, .18, .08), "gloss", navy, .01)
    for i in range(38): w.b((-W + .5 + i * 1.0, 1.35, L - .19), (.92, 2.4, .05), "wood", shade(timber, .86 + .22 * R.random()), .012)  # timber wall behind you
    w.words("FOUR WALLS", (0, 5.35, L - .22), 1.5, .16, "gloss", coral, 180); w.words("PADEL CLUB", (0, 4.0, L - .22), .72, .12, "gloss", navy, 180)
    w.words("READ THE GLASS", (-W + .24, 6.4, 0), .8, .1, "gloss", navy, 90); w.words("CAFÉ", (W - .24, 5.0, -8), .8, .1, "gloss", coral, -90)
    for i in range(7): w.cyl((-W + .26, 4.4, -7.5 + i * 2.5), (1.55, .1, 1.55), "plaster", c([0xf6efe2, 0xf2b544][i % 2]), 40, axis="z") if False else None
    # cafe: shelves with bottles, back wall tiles, a menu board; lockers and a door on the other side
    for k in range(3):
        w.b((W - .38, 1.75 + k * .62, -8), (.36, .05, 5.6), "wood", timber, .01)
        for i in range(20): h = .2 + .12 * R.random(); w.cyl((W - .38, 1.78 + k * .62 + h / 2, -10.6 + i * .27), (.085, h, .085), "gloss", c(R.choice([0xe4572e, 0xf2b544, 0x2f8f6a, 0x59c7f2, 0xf6efe2, 0x7a3f6d])), 10, .55)
    for i in range(30):
        for k in range(4): w.b((W - .2, .28 + k * .32, -10.9 + i * .2), (.03, .3, .185), "gloss", shade(c(0x2f8f8a), .8 + .35 * R.random()), .004)
    w.b((16.05, .55, -8), (.06, .96, 5.8), "wood", shade(timber, .8), .01)
    for i in range(29): w.b((16.0, .55, -10.8 + i * .2), (.05, .92, .12), "wood", shade(timber, .95 + .15 * R.random()), .01)
    for i in range(12):
        z = 4.2 + i * .62; col = [coral, c(0x1c8cc7), c(0xf2b544), navy][i % 4]; w.b((-W + .55, 1.05, z), (.6, 2.1, .58), "gloss", col, .015); w.b((-W + .87, 1.15, z + .2), (.03, .16, .03), "metal", STEEL, .004)
        for k in range(3): w.b((-W + .855, 1.75 + k * .06, z), (.01, .02, .3), "metal", INK, 0)
    w.b((-W + .55, 2.14, 7.6), (.66, .06, 7.6), "wood", timber, .01)
    for s in (-1, 1): w.b((-W + .22, 1.15, -12.4 + s * .52), (.08, 2.3, 1.0), "gloss", c(0x24435e), .01); w.b((-W + .27, 1.3, -12.4 + s * .52), (.02, 1.5, .62), "glow", c(0xcfe6f5), 0); w.pipe([(-W + .34, .9, -12.4 + s * .1), (-W + .34, 1.35, -12.4 + s * .1)], .016, "metal", STEEL, 8)
    w.b((-W + .2, 2.38, -12.4), (.12, .12, 2.3), "gloss", navy, .01); w.b((-W + .24, 2.62, -12.4), (.06, .2, .5), "glow", c(0x48d17f), 0)
    for x, z, a, b in ((-7.4, 0, 1.6, 7), (7.4, 0, 1.6, 9)): w.b((x + (1.0 if x > 0 else -1.0), .012, z), (a, .024, b), "fabric", c(0x33414c), .01)

def sunset(w):
    R = random.Random(5); white, terra, timber = c(0xf7efe4), c(0xc6603c), c(0xb98452)
    # beach: a mesh with dunes and a wet edge
    def h(x, z):
        far = max(abs(x) - 17, 0) + max(abs(z) - 20, 0) * .8; return -.12 - .035 * max(0, -z - 18) * (z < -18) + (.5 * noise.noise((x * .06, z * .06, 0)) + .16 * noise.noise((x * .22, z * .22, 3))) * min(1, far / 9) * (1 if z > -22 else .35) - .08
    xs, zs = [-70 + 2.5 * i for i in range(57)], [-34 + 2.5 * i for i in range(34)]
    for i in range(56):
        for j in range(33):
            x0, x1, z0, z1 = xs[i], xs[i + 1], zs[j], zs[j + 1]
            if x0 >= -16 and x1 <= 16 and z0 >= -19 and z1 <= 19: continue
            wet = max(0, min(1, (-(z0 + z1) / 2 - 24) / 7)); w.face([(x0, h(x0, z1), z1), (x1, h(x1, z1), z1), (x1, h(x1, z0), z0), (x0, h(x0, z0), z0)], w.m("sand"), smooth=True, color=shade(c(0xe7c49a), 1 - .36 * wet))
    # rocks
    for i in range(42):
        a = R.random(); x, z, s = (-22 - 26 * a, -20 - 13 * R.random(), .5 + 1.6 * R.random() ** 2) if i < 26 else (20 + 30 * a, -23 - 9 * R.random(), .4 + R.random()); rock(w, (x, -.35, z), s, c(R.choice([0x8d6a5e, 0x7b5d55, 0x9b7767])), i)
    # headlands as real hills
    for ox, oz, sx, sz, hi, col in ((-120, -165, 95, 40, 34, 0x8a5560), (-45, -200, 70, 30, 20, 0x9f6468), (135, -190, 90, 34, 26, 0x965d64)):
        n, m = 34, 9; g = {}
        for i in range(n + 1):
            for j in range(m + 1):
                u, v = i / n * 2 - 1, j / m * 2 - 1; k = max(0, 1 - u * u) ** .8 * max(0, 1 - v * v) ** .7; g[i, j] = (ox + u * sx, -1.5 + hi * k * (.72 + .5 * noise.noise((u * 3.1 + ox, v * 2, 1)) + .22 * noise.noise((u * 9, v * 5, ox))), oz + v * sz)
        for i in range(n):
            for j in range(m): w.face([g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]][::-1], w.m("rock"), smooth=True, color=shade(c(col), .9 + .25 * noise.noise((i * .5, j * .7, 2))))
    # the clubhouse: tiled roof, timber pergola, arches, lamps, sign
    for i in range(46): w.pipe([(-10.6 + i * .47, 4.42, 21.2), (-10.6 + i * .47, 4.95, 25)], .13, "plaster", shade(terra, .85 + .3 * R.random()), 8, squash=.7)
    w.b((0, 4.32, 21.15), (21.6, .16, .16), "wood", timber, .02)
    for i in range(-4, 5): w.b((i * 2.6, 1.6, 18.3), (.16, 3.2, .16), "wood", timber, .015); w.b((i * 2.6, 3.22, 20), (.14, .2, 4.0), "wood", timber, .015)
    for z in (18.2, 19.2, 20.2, 21.2): w.b((0, 3.38, z), (22, .1, .12), "wood", shade(timber, 1.06), .01)
    for i in range(43): w.b((-10.5 + i * .5, 3.47, 19.8), (.06, .07, 3.6), "wood", shade(timber, .9 + .2 * R.random()), .006)
    for i in range(-3, 4):
        for s in (-1, 1): w.b((i * 2.7 + s * .98, 1.4, 21.9), (.32, 2.2, .06), "wood", c(0x3f7f86), .01)
        w.b((i * 2.7, 1.5, 21.88), (.06, 2.4, .06), "gloss", white, 0); w.b((i * 2.7, 1.9, 21.88), (1.6, .05, .06), "gloss", white, 0)
        w.turn([(3.05, .02), (2.95, .06), (2.85, .13), (2.7, .15), (2.6, .05)], "glow", c(0xffc27a), 14, (i * 2.6 + 1.3, 0, 19.2)); w.pipe([(i * 2.6 + 1.3, 3.05, 19.2), (i * 2.6 + 1.3, 3.35, 19.2)], .008, "metal", INK, 5)
    w.words("BEACH PADEL", (0, 5.25, 21.1), .95, .12, "gloss", terra, 180)
    # a rope rail towards the sea, boards, a lifeguard tower, lounge chairs, beach steps
    for i in range(-6, 7):
        if abs(i) == 0: continue
        w.pipe([(i * 2.6, -.05, -19.4), (i * 2.6, 1.02, -19.4)], .055, "wood", timber, 9); w.ball((i * 2.6, 1.05, -19.4), (.06, .05, .06), w.m("wood"), 9, 6, color=shade(timber, 1.1))
        if i not in (-1, 6): 
            for y in (.45, .9): w.pipe([(i * 2.6 + 2.6 * t, y - .22 * 4 * t * (1 - t), -19.4) for t in (0, .17, .33, .5, .67, .83, 1)], .022, "fabric", c(0xe8d6b4), 6)
    for i in range(5): w.b((0, -.1 - i * .1, -20.3 - i * .45), (4.6, .1, .5), "wood", shade(timber, .92 + .06 * (i % 2)), .01)
    for i, (x, col) in enumerate(((-15.4, 0xe4572e), (-14.8, 0xf2b544), (-14.2, 0x1c8cc7))):  # surfboards against the wall
        w.rings([[(x + math.cos(a) * .27 * k, 1.15 + math.sin(a) * 1.12 * (1 if math.sin(a) < 0 else 1.05), 18.9 + d + .12 * math.sin(a)) for a in [q * math.pi / 14 for q in range(28)]] for d, k in ((-.035, .86), (0, 1), (.035, .86))], w.m("gloss")); w.paint(w.bm.faces[-86:], c(col))
    x, z = 26, -21; 
    for sx in (-1, 1):
        for sz in (-1, 1): w.pipe([(x + sx * 1.5, -.8, z + sz * 1.3), (x + sx * 1.15, 2.6, z + sz * 1.0)], .08, "wood", white, 8)
    for i in range(9): w.b((x, 2.65, z - 1.3 + i * .32), (3.0, .07, .28), "wood", shade(white, .96), .01)
    w.b((x, 3.75, z + .35), (2.3, 2.1, 1.7), "wood", c(0xe4572e), .03); w.b((x, 3.95, z - .53), (1.5, .9, .06), "glow", c(0xffd9a0), 0); w.b((x, 4.95, z + .1), (3.0, .12, 2.7), "wood", white, .02); w.b((x, 3.1, z - 1.4), (3, .06, .06), "wood", white, 0)
    for k, z in enumerate((-13, -10.4, 10.6, 13.2)):  # sun loungers
        x = 14.6 if k < 2 else -14.6; a = 90 if x > 0 else -90; f = Matrix.Rotation(math.radians(a), 3, "Y")
        def T(q): v = f @ Vector(q); return (x + v.x, v.y, z + v.z)
        w.pipe([T((-.32, .32, .9)), T((-.32, .32, -.35)), T((-.32, .78, -.95))], .025, "wood", timber, 7); w.pipe([T((.32, .32, .9)), T((.32, .32, -.35)), T((.32, .78, -.95))], .025, "wood", timber, 7)
        P = [((0, .37, .88), (0, .37, -.36)), ((0, .4, -.38), (0, .82, -.94))]
        for p0, p1 in P:
            q = [T((-.3, p0[1], p0[2])), T((.3, p0[1], p0[2])), T((.3, p1[1], p1[2])), T((-.3, p1[1], p1[2]))]; w.rings([[(a_[0], a_[1] - .05, a_[2]) for a_ in q], q], w.m("fabric"), False); w.paint(w.bm.faces[-6:], c(0xf6efe2) if k % 2 else c(0xf2b544))
        for zz in (.7, -.3): w.b(T((-.32, .16, zz)), (.05, .32, .05), "wood", timber, 0); w.b(T((.32, .16, zz)), (.05, .32, .05), "wood", timber, 0)

def rock(w, at, s, col, seed):
    rows, seg = 6, 9; rings = []
    for k in range(1, rows):
        t = math.pi * k / rows; ring = []
        for i in range(seg): a = 2 * math.pi * i / seg; d = Vector((math.sin(t) * math.cos(a), -math.cos(t), math.sin(t) * math.sin(a))); r = s * (.8 + .55 * noise.noise(d * 1.4 + Vector((seed * 3.7, 0, 0)))); ring.append((at[0] + d.x * r * 1.25, at[1] + d.y * r * .75, at[2] + d.z * r))
        rings.append(ring)
    f = w.rings(rings, w.m("rock")); [w.paint([g], shade(col, .85 + .3 * ((i * 37) % 10) / 10)) for i, g in enumerate(f)]

def rooftop(w):
    R = random.Random(8); steel, dark, warm = c(0x59617c), c(0x20263c), c(0xffb765)
    for s in (-1, 1):  # glass rail posts and top rails; the panes are drawn by the game's glass
        for i in range(-10, 11): w.b((s * 14.8, 1.05, i * 1.55), (.05, .8, .07), "metal", STEEL, .006); w.b((i * 1.42, 1.05, s * 15.8), (.07, .8, .05), "metal", STEEL, .006)
        w.pipe([(s * 14.8, 1.46, -15.8), (s * 14.8, 1.46, 15.8)], .03, "metal", STEEL, 9); w.pipe([(-14.8, 1.46, s * 15.8), (14.8, 1.46, s * 15.8)], .03, "metal", STEEL, 9)
    # neon over the bar, back bar with bottles, fire bowl, planter lights, gravel edge, antennas, pipes
    for x in (-2.6, 2.6): w.b((x, 1.9, 15.2), (.14, 3.8, .14), "metal", dark, .01)
    w.b((0, 3.75, 15.2), (5.6, .14, .3), "metal", dark, .01); w.b((0, 3.05, 15.26), (5.2, 1.2, .06), "metal", c(0x2a3150), .01)
    w.words("PADEL", (0, 3.06, 15.16), 1.0, .05, "glow", c(0xff5d8f), 180); w.pipe([(-2.3, 2.5, 15.16), (2.3, 2.5, 15.16)], .02, "glow", c(0x5ad7ff), 6)
    for k in range(2):
        w.b((0, 1.5 + k * .5, 15.3), (4.8, .05, .3), "wood", c(0xa87650), .01)
        for i in range(22): h = .2 + .12 * R.random(); w.cyl((-2.2 + i * .21, 1.53 + k * .5 + h / 2, 15.3), (.08, h, .08), "gloss", c(R.choice([0xff6f61, 0xffb765, 0x3fd0a0, 0x59c7f2, 0xf6efe2, 0xb06be0])), 9, .55)
    for x in (-6.3, 6.3): w.turn([(0, .3), (.06, .34), (.3, .42), (.34, .4), (.26, .3)], "concrete", c(0x3a415a), 24, (x, 0, 10.4)); w.ball((x, .4, 10.4), (.2, .26, .2), w.m("glow"), 10, 8, color=c(0xff8a3a))
    for p in ((13, -10), (-13, -6), (13, 5), (-13, 8)):
        for s in (-1, 1): w.b((p[0] + s * .72, .08, p[1]), (.03, .03, 3.3), "glow", warm, 0)
    for i in range(3): w.pipe([(-9.6 + i * .25, .12 + i * .02, -15.4), (-9.6 + i * .25, .12, -14.6), (9 - i * .25, .12, -14.6), (9 - i * .25, .12, -15.4)], .05, "metal", c(0x7a8199), 8)
    for x, hi in ((-13.6, 5.2), (13.4, 4.4)): w.truss((x, 0, -14.8), (x, hi, -14.8), .3, steel, .5, .016); w.ball((x, hi + .1, -14.8), (.08, .08, .08), w.m("glow"), 8, 6, color=c(0xff4a40)); w.turn([(0, .02), (.08, .3), (.2, .5), (.21, .5), (.1, .3), (.02, .02)], "gloss", WHITE, 20, (x + .35, hi * .6, -14.8))
    for x in (-14, -9.5, 9.5, 14): w.b((x * .5, .02, -13.2), (4.2, .03, 2.6), "fabric", c(0x3f7a56), .005) if False else None
    # stairwell with a lit door
    w.b((8.6, 1.4, -13.9), (3.0, 2.8, 2.6), "concrete", c(0x59607a), .03) if False else None
    # towers: setbacks, crowns, roof plant, masts; each window wall comes from the modelled facade
    R2 = random.Random(21)
    for s in DATA["venues"]["rooftop"]["shapes"]:
        if s[9] != "city": continue
        x, y, z, W, H, D, yaw = s[1:8]; col = tuple(s[8]); top = y + H / 2; far = math.hypot(x, z)
        def at(lx, lz): a = math.radians(yaw); return x + lx * math.cos(a) + lz * math.sin(a), z - lx * math.sin(a) + lz * math.cos(a)
        w.b((x, top + .35, z), (W + .5, .7, D + .5), "concrete", shade(col, 1.5), 0, yaw)
        if R2.random() < .55: k, hh = .55 + .25 * R2.random(), 6 + 14 * R2.random(); tower(w, x, top, z, W * k, hh, D * k, yaw, col); w.b((x, top + hh + .3, z), (W * k + .5, .6, D * k + .5), "concrete", shade(col, 1.5), 0, yaw); top += hh
        for _ in range(3): lx, lz = (R2.random() - .5) * W * .5, (R2.random() - .5) * D * .5; px, pz = at(lx, lz); w.b((px, top + 1.3, pz), (1.5 + 2 * R2.random(), 1.6, 1.5 + 2 * R2.random()), "metal", shade(col, 1.7), 0, yaw)
        if R2.random() < .35: w.pipe([(x, top, z), (x, top + 5, z), (x, top + 11, z)], [.22, .14, .05], "metal", c(0x8b90ad), 6); w.ball((x, top + 11, z), (.4, .4, .4), w.m("glow"), 7, 5, color=c(0xff5147))
        if R2.random() < .3:
            for sx in (-1, 1): px, pz = at(sx * (W / 2 + .06), 0); w.b((px, y, pz), (.12, H, .35), "glow", c(R2.choice([0x5ad7ff, 0xff5d8f, 0xffb765, 0xa98bff])), 0, yaw)

def tower(w, x, y0, z, W, H, D, yaw, col, floor=2.9):
    """four walls with facade coordinates: one texture repeat is 8 windows wide and high"""
    a = math.radians(yaw); C, S = math.cos(a), math.sin(a); P = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]; P = [(x + p * C + q * S, z - p * S + q * C) for p, q in P]; off = (int(abs(x * 7 + z * 3)) % 8) / 8
    m = w.m("city") if bpy.data.materials.get("city") else material("city", (1, 1, 1), .5)
    for i in range(4):
        (ax, az), (bx, bz) = P[(i + 1) % 4], P[i]; n = max(2, round(math.hypot(bx - ax, bz - az) / 1.75)) / 8; v = round(H / floor) / 8; o = off + i * .25
        w.face([(ax, y0, az), (bx, y0, bz), (bx, y0 + H, bz), (ax, y0 + H, az)], m, [(o, off), (o + n, off), (o + n, off + v), (o, off + v)], False, tuple(min(1, k * 2.4) for k in col))
    w.quads([(P[i][0], y0 + H, P[i][1]) for i in (3, 2, 1, 0)], "concrete", shade(col, 1.2))

def arena(w):
    R = random.Random(3); steel, night, blue, coral = c(0x4a5878), c(0x0c1530), c(0x1c8cc7), c(0xe4572e)
    for s in (-1, 1):  # light bridges as real lattice, catwalk, hanging cables
        w.truss((s * 6.2, 9.55, -13), (s * 6.2, 9.55, 13), .42, steel, .8); w.truss((-6.2, 9.55, s * 12.8), (6.2, 9.55, s * 12.8), .42, steel, .8)
        for i in (-2, -1, 0, 1, 2): w.pipe([(s * 6.2, 9.8, i * 6.2), (s * 6.2, 14.3, i * 6.2)], .012, "metal", steel, 5)
    for i in range(-4, 5): w.truss((-23.6, 13.5, i * 6.2), (23.6, 13.5, i * 6.2), .9, c(0x232f4e), 1.6, .05)
    for x in (-15, 15):
        w.b((x, 12.4, 0), (1.2, .05, 50), "metal", c(0x2a3654), 0)
        for s in (-1, 1): w.pipe([(x + s * .6, 13.3, -25), (x + s * .6, 13.3, 25)], .025, "metal", steel, 5)
    # score cube: frame, corner lights, hoist chains; a ring of light over the stands
    for sx in (-1, 1):
        for sz in (-1, 1): w.b((sx * 2.22, 10.9, sz * 2.22), (.16, 2.2, .16), "gloss", INK, .02); w.b((sx * 2.32, 10.9, sz * 2.32), (.04, 2.1, .04), "glow", c(0x5ad7ff), 0); w.pipe([(sx * 1.8, 11.9, sz * 1.8), (sx * .6, 13.4, sz * .6)], .02, "metal", STEEL, 6)
    for y in (9.86, 11.94): w.b((0, y, 0), (4.7, .1, 4.7), "gloss", INK, .02)
    for s in (-1, 1): w.b((s * 23.7, 6.2, 0), (.08, .5, 53), "board", blue, 0); w.b((0, 6.2, s * 26.7), (47, .5, .08), "board", blue, 0)
    # stairs with lit steps and rails, a wall in front of the first row, exits with light, boxes behind the top row
    for s in (-1, 1):
        for z in (-14, -7, 0, 7, 14):
            if abs(z) > 13: continue
            for r in range(6):
                x, y = 9.6 + r * .95, .5 + r * .5; w.b((s * (x - .24), y - .125, z), (.48, .25, 1.0), "concrete", c(0x51608a), 0); w.b((s * (x - .47), y + .01, z), (.02, .03, .9), "glow", c(0xbfe6ff), 0)
            w.pipe([(s * 9.3, 1.35, z + .62), (s * 14.5, 4.1, z + .62)], .022, "metal", STEEL, 7); [w.pipe([(s * (9.4 + k * 1.7), .5 + k * .9, z + .62), (s * (9.4 + k * 1.7), 1.4 + k * .9, z + .62)], .018, "metal", STEEL, 6) for k in range(4)]
        w.b((s * 9.06, .62, 0), (.12, 1.24, 26.4), "gloss", c(0x16244a), .01); w.b((s * 9.06, 1.27, 0), (.16, .05, 26.4), "metal", STEEL, .01)
        w.b((0, .62, s * 13.86), (16.4, 1.24, .12), "gloss", c(0x16244a), .01); w.b((0, 1.27, s * 13.86), (16.4, .05, .16), "metal", STEEL, .01)
        w.b((s * 15.4, 2.4, 0), (.3, 4.8, 27), "gloss", c(0x111c3a), 0)
        for i in range(-5, 6):  # boxes
            z = i * 4.4; w.b((s * 23.2, 4.4, z), (.12, 1.7, 3.8), "glow", shade(c(0xffc98a), .32 + .3 * R.random()), 0); w.b((s * 23.1, 4.4, z + 2.2), (.3, 2.2, .34), "gloss", c(0x0f1a38), .02)
            if R.random() < .8: [w.ball((s * 23.0, 4.0, z + (R.random() - .5) * 3), (.14, .5, .2), w.m("plaster"), 8, 6, color=INK) for _ in range(3)]
        for sz in (-1, 1): w.b((s * 11.4, 1.6, sz * 19.5), (3.2, 3.2, .4), "gloss", INK, .02); w.b((s * 11.4, 1.5, sz * 19.27), (2.6, 2.7, .05), "glow", shade(c(0xffc98a), .5), 0); w.b((s * 11.4, 3.5, sz * 19.27), (1.4, .34, .05), "glow", c(0x48d17f), 0)
    w.words("FOUR WALLS OPEN", (0, 7.6, -26.6), 2.6, .2, "glow", c(0xbfd6ff), 0); w.words("FOUR WALLS OPEN", (0, 7.6, 26.6), 2.6, .2, "glow", c(0xbfd6ff), 180)
    for s in (-1, 1):  # hanging cloth with folds
        for i in range(6):
            z0 = -15 + i * 6; col = [coral, c(0xf2b544), blue, c(0xf6efe2)][(i + (s > 0)) % 4]; x = s * 21.2
            for k in range(8):
                f = lambda q: .1 * math.sin(q * 1.9 + i); a, b = k / 8, (k + 1) / 8; w.face([(x + f(k), 8.0 + .25 * abs(a - .5) * 2, z0 - .85 + 1.7 * a), (x + f(k + 1), 8.0 + .25 * abs(b - .5) * 2, z0 - .85 + 1.7 * b), (x + f(k + 1), 12.6, z0 - .85 + 1.7 * b), (x + f(k), 12.6, z0 - .85 + 1.7 * a)], w.m("fabric"), smooth=True, color=col)
            w.b((x, 12.65, z0), (.08, .08, 1.9), "metal", STEEL, 0)
    for x, z in ((-7.6, 5.2), (7.6, 5.2), (-7.6, -5.2), (7.6, -5.2)): w.b((x, .3, z), (.5, .6, .9), "gloss", INK, .04); w.b((x - .26 * (1 if x > 0 else -1), .34, z), (.02, .4, .7), "metal", c(0x3a4663), 0)  # speakers at the court
EXTRA = {"club": club, "sunset": sunset, "rooftop": rooftop, "arena": arena}
SKIP = {"sunset": lambda s: s[5] in (.3, .8) and s[4] > 30, "rooftop": lambda s: s[9] == "city", "club": lambda s: False, "arena": lambda s: s[9] == "metal" and (s[4] == .35 or s[6] == .35)}

# ---------------------------------------------------------------- building, lighting and writing
def shell(name):
    w = World("World"); spec = DATA["venues"][name]
    for extra in ("sand", "rock", "concrete"): material(extra, (1, 1, 1), .95)
    old = w.m; w.m = lambda n: bpy.data.materials.get(n) or old(n)
    for s in spec["shapes"]:
        kind, x, y, z, W, H, D, yaw, col, mat = s[:10]
        if kind == "person" or (len(s) > 10 and s[10]) or SKIP[name](s): continue
        col, m = tuple(col), NAMES.get(mat, mat); big = max(W, H, D) > 12
        if m not in ("board", "city"): M = w.m(m) if m in ("metal", "wood", "fabric", "leaf", "plaster", "gloss", "glow", "screen") else material(m, (1, 1, 1), .9)
        else: M = material(m, (1, 1, 1), .5)
        if kind == "box": w.box((x, y, z), (W, H, D), M, 0 if big or m in ("glow", "board") else .03, yaw, col)
        elif kind == "ball": seg = 24 if max(W, H, D) > 20 else 18 if max(W, H, D) > .3 else 8; w.ball((x, y, z), (W / 2, H / 2, D / 2), M, seg, max(6, seg // 2), Matrix.Rotation(math.radians(yaw), 3, "Y") if yaw else None, col)
        elif kind == "cone": w.round((x, y, z), (W, H, D), M, 18, .02, color=col, smooth=False)
        elif mat == "disc": w.round((x, y, z), (W, H, W), M, 48, axis="z", color=col)
        else: w.round((x, y, z), (W, H, D), M, 24 if W > .3 else 10, color=col)
    if name == "rooftop":
        for s in spec["shapes"]:
            if s[9] == "city": tower(w, s[1], s[2] - s[5] / 2, s[3], s[4], s[5], s[6], s[7], tuple(s[8]))
    EXTRA[name](w)
    # large faces near the court are cut into pieces, so the baked light can change across them
    for axis in range(3):
        n = Vector([1 if i == axis else 0 for i in range(3)]); lo, hi = (-27, 27) if axis < 2 else (0, 15); step = 1.1; k = lo
        while k <= hi:
            geo = set(); 
            for f in w.bm.faces:
                q = [v.co[axis] for v in f.verts]
                if max(q) - min(q) > step * 1.35 and min(q) < k - .15 and max(q) > k + .15 and w.mats[f.material_index].name not in ("glow", "board", "city", "metal") and max(abs(f.verts[0].co.x), abs(f.verts[0].co.y)) < 60: geo.add(f); geo.update(f.edges); geo.update(f.verts)
            if geo: bmesh.ops.bisect_plane(w.bm, geom=list(geo), plane_co=n * k, plane_no=n, dist=1e-4)
            k += step
    ob = w.done(); me = ob.data; names = [m.name for m in me.materials]; me.calc_loop_triangles()  # open surfaces have no inside: ground and hills must face up
    turn = [p.index for p in me.polygons if p.normal.z < 0 and (names[p.material_index] == "sand" or (names[p.material_index] == "rock" and p.center.y > 120))]
    if turn: bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(bm, faces=[bm.faces[i] for i in turn]); bm.to_mesh(me); bm.free()
    return ob

def colour_nodes(glow, facade):
    """every material shows its painted colour to the light that bounces; glowing things give light"""
    for m in bpy.data.materials:
        nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
        if not b or m.name in ("frame", "clamp", "tape", "turf", "line"): continue
        a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Color"; nt.links.new(a.outputs[0], b.inputs["Base Color"]); b.inputs["Metallic"].default_value = 0
        if m.name in ("glow", "board"): nt.links.new(a.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow * (1 if m.name == "glow" else .35)

def lin(col): return tuple(x ** 2.2 for x in col)
def light(name, L, sun_only=False, sun=True):
    s, spec = bpy.context.scene, DATA["venues"][name]; w = bpy.data.worlds.get("W") or bpy.data.worlds.new("W"); s.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    out, bg = nt.nodes.new("ShaderNodeOutputWorld"), nt.nodes.new("ShaderNodeBackground"); nt.links.new(bg.outputs[0], out.inputs[0]); g, sep, ramp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(g.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); e = ramp.color_ramp.elements; e[0].position, e[1].position = 0, .7; e[0].color = (*lin(spec["horizon"]), 1); e[1].color = (*lin(spec["sky"]), 1); bg.inputs[1].default_value = L["sky"] * (0 if sun_only else 1)
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]: bpy.data.objects.remove(o)
    if L["sun"] and sun: l = bpy.data.lights.new("Sun", "SUN"); l.energy, l.angle, l.color = L["sun"], .02, lin(spec["sun"]); o = bpy.data.objects.new("Sun", l); o.rotation_euler = B(spec["sunAt"]).to_track_quat("Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
    if L["lamp"] and not sun_only:
        for p in spec["lamps"]: l = bpy.data.lights.new("Lamp", "AREA"); l.energy, l.size, l.color = L["lamp"], 1.1, lin(spec["sun"]); o = bpy.data.objects.new("Lamp", l); o.location = B((p[0], p[1] - .3, p[2])); o.rotation_euler = (B((p[0] * -.15, 0, p[2] * .75)) - o.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)

def court_objects(name):
    spec = DATA["venues"][name]; out = []
    if not os.path.exists(os.path.join(build.OUT, "court.glb")): build.court()
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(build.OUT, "court.glb"))
    for o in set(bpy.data.objects) - before:
        if o.type != "MESH": continue
        if o.name.split(".")[0] in ("Glass", "Fence", "Net", "Lines", "Turf"): bpy.data.objects.remove(o); continue
        out.append(o)
    return out

def props_and_people(name, with_people=True):
    spec, made = DATA["venues"][name], {}
    for n in {p[0] for p in spec["props"]}: o = props.make(n).done(); o.hide_render = True; made[n] = o; bake_tint(o)
    for n, x, y, z, yaw, size, col in spec["props"]:
        o = bpy.data.objects.new("I_" + n, made[n].data); o.location, o.scale, o.rotation_euler[2] = B((x, y, z)), (size,) * 3, math.radians(yaw); bpy.context.collection.objects.link(o)
    people = [s for s in spec["shapes"] if s[0] == "person"]
    if people and with_people:
        f = Prop("Fan"); f.body([(0, .2, .2), (.45, .22, .16), (.52, .07, .06)], f.m("plaster"), 8); f.ball((0, .7, 0), (.11, .14, .12), f.m("plaster"), 8, 6); f.paint(f.bm.faces[:], (.5, .4, .38)); fan = f.done(); fan.hide_render = True
        for s in people: o = bpy.data.objects.new("I_p", fan.data); o.location, o.rotation_euler[2] = B((s[1], s[2] + .45, s[3])), math.radians(s[7]); bpy.context.collection.objects.link(o)
    return people

def bake_tint(o):  # stand-in colour for the bounce; the game tints each copy itself
    a = o.data.color_attributes[0].data
    for d in a:
        if d.color[0] > .98 and d.color[1] < .02 and d.color[2] > .98: d.color = (.35, .3, .3, 1)

def vertex_light(ob, samples):
    me = ob.data; a = me.color_attributes.get("Light") or me.color_attributes.new("Light", "FLOAT_COLOR", "CORNER"); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
    for o in bpy.data.objects: o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob; s = bpy.context.scene; s.cycles.samples = samples; s.render.bake.target = "VERTEX_COLORS"
    def go(f): bpy.ops.object.bake(type="DIFFUSE", pass_filter=f, target="VERTEX_COLORS"); v = np.empty(len(me.loops) * 4, np.float32); me.color_attributes["Light"].data.foreach_get("color", v); return v.reshape(-1, 4)[:, :3].copy()
    return go

def b64(a): return base64.b64encode(a.tobytes()).decode()
def pack(ob, extra=None, tint=False, limit=20000):
    """one entry per material: welded corners with position, direction, texture place, colour and light"""
    me = ob.data; me.calc_loop_triangles(); n = len(me.loops); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); vi = np.empty(n, np.int32); me.loops.foreach_get("vertex_index", vi); no = np.empty(n * 3, np.float32); me.corner_normals.foreach_get("vector", no); no = no.reshape(-1, 3)
    P, N = co[vi][:, [0, 2, 1]] * (1, 1, -1), no[:, [0, 2, 1]] * (1, 1, -1); uv = np.empty(n * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    col = np.empty(n * 4, np.float32); me.color_attributes["Color"].data.foreach_get("color_srgb", col); col = np.clip(col.reshape(-1, 4), 0, 1); t = len(me.loop_triangles); tl, tm = np.empty(t * 3, np.int32), np.empty(t, np.int32); me.loop_triangles.foreach_get("loops", tl); me.loop_triangles.foreach_get("material_index", tm); tl = tl.reshape(-1, 3); out = []
    if tint: is_t = (col[:, 0] > .98) & (col[:, 1] < .02) & (col[:, 2] > .98); col[is_t, :3] = 1; col[:, 3] = is_t
    if extra is not None and tint: col[:, :3] *= extra
    elif extra is not None: extra = soften(P, N, tl, np.asarray(extra, np.float64))
    for k, m in enumerate(me.materials):
        T = tl[tm == k]
        if not len(T): continue
        for part in range(0, len(T), limit):
            q = T[part:part + limit].ravel(); scale = float(np.abs(P[q]).max()) / 32767; pi = np.round(P[q] / scale).astype(np.int16); ni = np.round(N[q] * 127).astype(np.int8); ci = np.round(col[q][:, :4 if tint else 3] * 255).astype(np.uint8); row = [pi.astype(np.int32), ni.astype(np.int32), ci.astype(np.int32)]
            if m.name == "city": row.append(np.round(uv[q] * 512).astype(np.int32))
            key = np.concatenate(row, 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); first, inv = first[order], rank[inv]
            e = dict(name=ob.name, material=m.name, scale=scale, pos=b64(pi[first]), nor=b64(ni[first]), color=b64(ci[first]), channels=ci.shape[1], index=b64(inv.astype(np.uint16 if len(first) < 65536 else np.uint32)))
            if m.name == "city": e["uv"] = b64(uv[q][first].astype(np.float32))
            if extra is not None and not tint: L = np.zeros((len(first), 3)); np.add.at(L, inv, extra[q]); L /= np.bincount(inv)[:, None]; e["light"] = b64(np.round(np.sqrt(np.clip(L / RANGE, 0, 1)) * 255).astype(np.uint8))
            out.append(e)
    return out, t
RANGE = 6.0
def soften(P, N, tl, L, rounds=4):
    """film grain in the baked light melts into its neighbours; real shadow edges stay"""
    key = np.concatenate([np.round(P * 500), np.round(N * 20)], 1).astype(np.int32); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; c = np.bincount(inv, minlength=n)[:, None]; v = np.zeros((n, 3)); np.add.at(v, inv, L); v /= c
    t = inv[tl]; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]
    for _ in range(rounds):
        g = np.log(v.mean(1) + .02); w = np.exp(-((g[e[:, 0]] - g[e[:, 1]]) / .55) ** 2)[:, None]; s, k = v * 1.0, np.ones((n, 1)); np.add.at(s, e[:, 0], v[e[:, 1]] * w); np.add.at(s, e[:, 1], v[e[:, 0]] * w); np.add.at(k, e[:, 0], w); np.add.at(k, e[:, 1], w); v = s / k
    return v[inv]
def write(name, d):
    text = json.dumps(d, separators=(",", ":")).replace("},{", "},\n{"); open(os.path.join(WEB, "models", name + ".json"), "w").write(text); print(name, len(text) // 1024, "KB", flush=True)

def world(name, look=False):
    clear(); L, spec, s = LOOK[name], DATA["venues"][name], bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 4; s.cycles.use_denoising = False
    ob = shell(name); say(name, "built", len(ob.data.loops), "corners"); court_objects(name); people = props_and_people(name); fw, fd, tex = L["floor"]
    # the floor that bounces light, and a white copy that only the camera sees
    def plane(n, w, d, y, col): me = bpy.data.meshes.new(n); me.from_pydata([B(p) for p in ((-w / 2, y, d / 2), (w / 2, y, d / 2), (w / 2, y, -d / 2), (-w / 2, y, -d / 2))], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); m = bpy.data.materials.new(n); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*lin(col), 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1; me.materials.append(m); return o
    colour_nodes(L["glow"], None); floor = plane("Floor", fw, fd, -.03, spec["floor"]); turf = plane("TurfB", 10.1, 20.1, 0, spec["turf"]); seen = plane("Seen", fw, fd, .003, (1, 1, 1))
    seen.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
    # places where the light is measured: over every prop and person, and round the court
    spots = [(p[1], p[2] + {"palm": 7.2, "umbrella": 1.0, "mast": 3, "seat": 1.0, "pendant": -.4, "spot": -.8, "speaker": -2.2, "cable": -.3, "wallracket": .4, "coffee": .6, "glassware": .25, "bottle": .3, "bag": .45, "umpire": 2.6, "tvcamera": 1.9, "vent": 1.8, "boat": 4, "table": .9, "stool": 1.0, "chair": 1.05}.get(p[0], 1.3) * p[5], p[3]) for p in spec["props"]] + [(p[1], p[2] + 1.25, p[3]) for p in people] + [(x, 1.3, z) for x in (-3, 0, 3) for z in (-7, -3, 3, 7)]
    pm = bpy.data.meshes.new("Probe"); V, F = [], []
    AX = [((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]
    for p in spots:
        for n, a, b in AX:
            o = Vector(p) + Vector(n) * .02; k = len(V); a, b = Vector(a) * .01, Vector(b) * .01; V += [B(o - a - b), B(o + a - b), B(o + a + b), B(o - a + b)]; F.append((k, k + 1, k + 2, k + 3))
    pm.from_pydata(V, [], F); m = bpy.data.materials.new("ProbeM"); m.use_nodes = True; pm.materials.append(m); probe = bpy.data.objects.new("Probe", pm); bpy.context.collection.objects.link(probe)
    for n in ("visible_camera", "visible_diffuse", "visible_glossy", "visible_shadow", "visible_transmission"): setattr(probe, n, False)
    seen.visible_diffuse = seen.visible_glossy = seen.visible_shadow = False; seen.hide_render = True
    light(name, L, sun=False); go = vertex_light(ob, 96); E = go({"DIRECT", "INDIRECT"}); say("walls lit"); gp = vertex_light(probe, 160); PE = gp({"DIRECT", "INDIRECT"})
    if L["sun"]: say("sun bounce"); light(name, L, sun_only=True); [m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].__setattr__("default_value", 0) for m in bpy.data.materials if m.name in ("glow", "board")]; go = vertex_light(ob, 48); E += go({"INDIRECT"}); gp = vertex_light(probe, 160); PE += gp({"INDIRECT"}); [m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].__setattr__("default_value", L["glow"] * (1 if m.name == "glow" else .35)) for m in bpy.data.materials if m.name in ("glow", "board")]
    say("spots lit")
    # the floor: seen from above through a camera, cleaned by Blender's denoiser
    seen.hide_render = False; hid = [o for o in bpy.data.objects if o.type == "MESH" and o != seen]
    for o in hid: o.visible_camera = False
    light(name, L)
    if L["sun"]:
        col = bpy.data.collections.new("NoSun"); bpy.context.scene.collection.children.link(col); col.objects.link(seen); sun = bpy.data.objects["Sun"]; sun.light_linking.receiver_collection = col
        col.collection_objects[0].light_linking.link_state = "EXCLUDE"
    size = 832; cam = bpy.data.cameras.new("c"); cam.type, cam.ortho_scale = "ORTHO", max(fw, fd); co = bpy.data.objects.new("c", cam); co.location = (0, 0, 40); bpy.context.collection.objects.link(co); s.camera = co; cam.clip_end = 100; s.render.resolution_x, s.render.resolution_y = size, size; s.render.pixel_aspect_x = 1; s.cycles.samples = 32; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .06; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 3
    cam.ortho_scale = max(fw, fd); s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"; s.view_settings.view_transform = "Standard"; f = os.path.join(SCRATCH, name + "_floor.exr"); s.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); im.colorspace_settings.name = "Non-Color"; a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., :3]; big = max(fw, fd); mx, my = int(round((big - fw) / big * size / 2)), int(round((big - fd) / big * size / 2)); a = a[my:size - my or None, mx:size - mx or None]
    say("floor lit"); k = 1.0; ch, cw = a.shape[0], a.shape[1]; mid = a[int(ch * .35):int(ch * .65), int(cw * .42):int(cw * .58)].mean()
    if L["level"]: k = L["level"] / mid
    print(name, "court light", round(float(mid), 4), "scaled by", round(float(k), 3), flush=True); a, E, PE = a * k, E * k, PE * k
    top = float(min(RANGE, np.percentile(a, 99.8))); px = np.sqrt(np.clip(a / top, 0, 1)); im = bpy.data.images.new("Lm", cw, ch, alpha=False); q = np.ones((ch, cw, 4), np.float32); q[..., :3] = px; im.pixels.foreach_set(q.ravel()); im.filepath_raw = os.path.join(WEB, "textures", "floor_" + name + ".webp"); im.file_format = "WEBP"; im.save(quality=92)
    PE = PE.reshape(-1, 6, 4, 3).mean(2); up, side, down = PE[:, 0], PE[:, 2:].mean(1), PE[:, 1]; near = lambda v: [round(float(x), 3) for x in v]
    meshes, tri = pack(ob, E); print(name, "triangles", tri, flush=True); inst, n = {}, len(spec["props"])
    for i, p in enumerate(spec["props"]): inst.setdefault(p[0], []).append([round(x, 3) for x in p[1:6]] + [round(x, 3) for x in p[6]] + near(up[i]) + near(side[i]))
    crowd = [[round(x, 3) for x in (s_[1], s_[2], s_[3], s_[7], s_[5])] + [round(x, 3) for x in s_[8]] + near(up[n + i]) + near(side[n + i]) for i, s_ in enumerate(people)]; c0 = n + len(people)
    write("world_" + name, dict(meshes=meshes, range=RANGE, floor=dict(w=fw, d=fd, texture=tex, light=top), props=inst, crowd=crowd, probe=dict(up=near(up[c0:].mean(0)), side=near(side[c0:].mean(0)), down=near(down[c0:].mean(0)))))
    if look: still(name, L)

def still(name, L):
    s = bpy.context.scene
    for o in bpy.data.objects:
        if o.type == "MESH": o.visible_camera = True
    bpy.data.objects["Seen"].hide_render = True; cam = bpy.data.cameras.new("v"); cam.lens = 20; co = bpy.data.objects.new("v", cam); co.location = B((4.2, 2.6, 12.8) if name != "arena" else (5, 3.2, 12)); co.rotation_euler = (B((-1.5, 1.6, -6)) - co.location).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(co); s.camera = co; s.render.resolution_x, s.render.resolution_y = 960, 540; s.cycles.samples = 12; s.view_settings.view_transform = "AgX"; s.view_settings.exposure = 1; s.render.image_settings.file_format = "PNG"; s.render.filepath = os.path.join(SCRATCH, "still_" + name + ".png"); bpy.ops.render.render(write_still=True)

def library():
    """the props once, with soft contact shadows baked into their colours"""
    clear(); s = bpy.context.scene; s.render.engine = "CYCLES"; w = bpy.data.worlds.new("W"); s.world = w; w.light_settings.distance = .6; out = []; total = 0
    for n in props.ALL:
        o = props.make(n).done(); me = o.data; hang = n in ("pendant", "cable", "spot", "speaker", "wallracket"); bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -.004 if not hang else -9)); g = bpy.context.object; a = me.color_attributes.new("Light", "FLOAT_COLOR", "CORNER"); me.color_attributes.active_color = a
        for q in bpy.data.objects: q.select_set(q == o)
        bpy.context.view_layer.objects.active = o; s.cycles.samples = 48; bpy.ops.object.bake(type="AO", target="VERTEX_COLORS"); v = np.empty(len(me.loops) * 4, np.float32); me.color_attributes["Light"].data.foreach_get("color", v); ao = np.clip(v.reshape(-1, 4)[:, :1], 0, 1); ao = .3 + .7 * ao ** .8
        for m in me.materials:
            if m.name == "glow": idx = list(me.materials).index(m); lp = np.concatenate([np.arange(p.loop_start, p.loop_start + p.loop_total) for p in me.polygons if p.material_index == idx]); ao[lp] = 1
        e, t = pack(o, ao, True); out += e; total += t; bpy.data.objects.remove(o); bpy.data.objects.remove(g)
    write("props", dict(meshes=out)); print("props triangles", total)

if __name__ == "__main__":
    jobs = [a for a in sys.argv[1:] if a in LOOK or a == "props"] or [*LOOK, "props"]
    for j in jobs: library() if j == "props" else world(j, "look" in sys.argv)
