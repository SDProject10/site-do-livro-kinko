"""All 3D models of Four Walls Padel, made from nothing with Blender's Python (bpy). No downloaded assets.
Run from the project folder, after `lune run tools/dump`:
    blender --background --python models/build.py            (or: python models/build.py  with the `bpy` package)
Writes models/out/*.glb and *.fbx. Every mesh stays far below 20,000 triangles; the list is printed at the end.
Coordinates in this file are the game's: metres, x right, y up, z towards the back of the near half."""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
DATA = json.load(open(os.path.join(HERE, "data.json")))
report = []

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def B(p):  # game space to Blender space
    return Vector((p[0], -p[2], p[1]))

def material(name, color=(0.8, 0.8, 0.8), rough=0.6, metal=0.0, alpha=1.0, glow=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"]
    lin = [c ** 2.2 for c in color]
    n.inputs["Base Color"].default_value = (*lin, 1)
    n.inputs["Roughness"].default_value = rough
    n.inputs["Metallic"].default_value = metal
    n.inputs["Alpha"].default_value = alpha
    if glow:
        n.inputs["Emission Color"].default_value = (*lin, 1)
        n.inputs["Emission Strength"].default_value = glow
    return m

class Build:
    """Collects geometry in game space; one object, any number of materials."""
    def __init__(self, name):
        self.name, self.bm, self.mats = name, bmesh.new(), []
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.col = None
    def slot(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)
    def face(self, points, m, uvs=None, smooth=False, color=None):
        f = self.bm.faces.new([self.bm.verts.new(B(p)) for p in points])
        f.material_index, f.smooth = self.slot(m), smooth
        if uvs:
            for l, u in zip(f.loops, uvs): l[self.uv].uv = u
        if color is not None: self.paint([f], color)
        return f
    def paint(self, faces, color):
        if self.col is None: self.col = self.bm.loops.layers.color.new("Color")
        for f in faces:
            for l in f.loops: l[self.col] = (*color, 1)
    def rings(self, rings, m, smooth=True, close=True, caps=True):
        """rings: lists of points, all the same length. Joined one to the next."""
        slot, verts, faces = self.slot(m), [[self.bm.verts.new(B(p)) for p in r] for r in rings], []
        n = len(rings[0])
        for a, b in zip(verts, verts[1:]):
            for i in range(n if close else n - 1):
                j = (i + 1) % n
                faces.append(self.bm.faces.new((a[i], a[j], b[j], b[i])))
        if caps:
            faces.append(self.bm.faces.new(list(reversed(verts[0]))))
            faces.append(self.bm.faces.new(verts[-1]))
        for f in faces: f.material_index, f.smooth = slot, smooth
        return faces
    def body(self, profile, m, seg=18, power=2.0, twist=0):
        """profile: (y, half width x, half depth z, centre x, centre z). power 2 is an ellipse, larger is squarer."""
        rings = []
        for p in profile:
            y, rx, rz = p[0], p[1], p[2]
            cx, cz = (p[3], p[4]) if len(p) > 3 else (0, 0)
            r = []
            for i in range(seg):
                a = 2 * math.pi * i / seg + twist
                c, s = math.cos(a), math.sin(a)
                r.append((cx + rx * math.copysign(abs(c) ** (2 / power), c), y, cz + rz * math.copysign(abs(s) ** (2 / power), s)))
            rings.append(r)
        return self.rings(rings, m)
    def ball(self, at, size, m, seg=16, rows=10, rot=None, color=None):
        rings = []
        for k in range(1, rows):
            t = math.pi * k / rows
            r = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                v = Vector((math.sin(t) * math.cos(a) * size[0], -math.cos(t) * size[1], math.sin(t) * math.sin(a) * size[2]))
                if rot is not None: v = rot @ v
                r.append((at[0] + v.x, at[1] + v.y, at[2] + v.z))
            rings.append(r)
        f = self.rings(rings, m)
        if color is not None: self.paint(f, color)
        return f
    def tube(self, path, radius, m, seg=10, closed=False, squash=1.0, up=Vector((0, 0, 1))):
        pts, rings = [Vector(p) for p in path], []
        n = len(pts)
        for i, p in enumerate(pts):
            a = pts[(i - 1) % n] if closed or i > 0 else p
            b = pts[(i + 1) % n] if closed or i < n - 1 else p
            t = (b - a).normalized()
            s = t.cross(up)
            s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0))
            u = s.cross(t).normalized()
            r = radius[i] if isinstance(radius, (list, tuple)) else radius
            rings.append([tuple(p + s * math.cos(2 * math.pi * k / seg) * r + u * math.sin(2 * math.pi * k / seg) * r * squash) for k in range(seg)])
        if closed: rings.append(rings[0])
        return self.rings(rings, m, caps=not closed)
    def box(self, at, size, m, bevel=0.0, yaw=0.0, color=None, uv=None):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        for v in tmp.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1]))
        b = min(bevel, min(size) * 0.24)
        if b > 0: bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=b, segments=1, profile=0.7, affect="EDGES")
        rot = Matrix.Rotation(math.radians(yaw), 4, "Z")
        return self.absorb(tmp, m, Matrix.Translation(B(at)) @ rot, color, uv)
    def absorb(self, tmp, m, matrix, color=None, uv=None, smooth=False):
        slot, table, faces = self.slot(m), {}, []
        tmp.normal_update()
        for v in tmp.verts: table[v] = self.bm.verts.new(matrix @ v.co)
        for f in tmp.faces:
            g = self.bm.faces.new([table[v] for v in f.verts])
            g.material_index, g.smooth = slot, smooth
            if uv:
                n = f.normal
                for l, s in zip(g.loops, f.loops):
                    c = s.vert.co
                    l[self.uv].uv = (c.x if abs(n.y) > 0.5 else c.y, c.z) if abs(n.z) < 0.5 else (0, 0)
            faces.append(g)
        tmp.free()
        if color is not None: self.paint(faces, color)
        return faces
    def round(self, at, size, m, seg=16, top=1.0, axis="y", color=None, smooth=True):
        """a cylinder, or a cone when top is small"""
        rings = []
        for y, k in ((-0.5, 1), (0.5, top)):
            r = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                v = (math.cos(a) * size[0] / 2 * k, y * size[1], math.sin(a) * size[2] / 2 * k)
                if axis == "z": v = (v[0], v[2], v[1])
                r.append((at[0] + v[0], at[1] + v[1], at[2] + v[2]))
            rings.append(r)
        f = self.rings(rings, m, smooth=False)
        for g in f[:-2]: g.smooth = smooth
        if color is not None: self.paint(f, color)
        return f
    def done(self, at=(0, 0, 0)):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        if me.color_attributes:
            me.color_attributes.active_color_index = me.color_attributes.render_color_index = 0
            seen = {tuple(round(x, 2) for x in c.color[:3]) for c in me.color_attributes[0].data}
            print(f"  {self.name}: {len(seen)} colours")
        ob = bpy.data.objects.new(self.name, me)
        ob.location = B(at)
        bpy.context.collection.objects.link(ob)
        return ob

def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def export(name, colors=False):
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            n = triangles(ob)
            report.append((name, ob.name, n))
            assert n <= 20000, f"{name}/{ob.name} has {n} triangles"
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", export_yup=True, export_apply=True, export_vertex_color="ACTIVE" if colors else "NONE", export_animations=False)
    bpy.ops.export_scene.fbx(filepath=os.path.join(OUT, name + ".fbx"), axis_forward="-Z", axis_up="Y", global_scale=1.0, apply_unit_scale=True, mesh_smooth_type="FACE", colors_type="SRGB", bake_anim=False)

# ------------------------------------------------------------------ rackets
def outline(shape, n=72):
    """The edge of the head, centre at the middle of the hitting face. 26 cm wide, like a real one."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n + math.pi / 2
        x, y = math.cos(a), math.sin(a)
        if shape == "round": w, h, k = 0.13, 0.135, 0.0
        elif shape == "teardrop": w, h, k = 0.13, 0.142, 0.16
        else: w, h, k = 0.13, 0.148, 0.3
        # narrower towards the throat, wider above the middle
        s = 1 + k * y * (0.55 if y > 0 else 0.8)
        px, py = x * w * s, y * h
        if shape == "diamond" and y > 0: # flatter top, clear shoulders
            px, py = w * math.copysign(abs(x) ** 0.8, x) * (1 + 0.02), h * (y ** 0.9)
        if y < -0.3: px *= 1 - 0.35 * ((-y - 0.3) / 0.7) ** 2
        out.append((px, py))
    top = max(abs(p[0]) for p in out)
    return [(p[0] * 0.13 / top, p[1]) for p in out]

def racket(shape):
    clear()
    edge = outline(shape)
    face_m = material("face", (0.89, 0.34, 0.18), 0.45)
    core = material("core", (0.93, 0.93, 0.9), 0.8)
    frame = material("frame", (0.1, 0.12, 0.15), 0.35)
    guard = material("guard", (0.1, 0.12, 0.15), 0.3)
    grip, cord = material("grip", (0.95, 0.95, 0.95), 0.85), material("cord", (0.1, 0.12, 0.15), 0.9)
    # the hitting face: a flat curve with real holes, filled and extruded
    cu = bpy.data.curves.new("Face", "CURVE")
    cu.dimensions, cu.fill_mode, cu.extrude = "2D", "BOTH", 0.0185
    def loop(points):
        s = cu.splines.new("POLY"); s.points.add(len(points) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, points): q.co = (p[0], p[1], 0, 1)
    inner = [(x * 0.95, y * 0.95) for x, y in edge]
    loop(inner)
    holes = 0
    for row in range(-3, 5):
        for col in range(-4, 5):
            x, y = (col + 0.5 * (row % 2)) * 0.0235, row * 0.0225 + 0.008
            limit = 0.105 if shape != "diamond" else 0.098
            if (x / 0.088) ** 2 + ((y - 0.012) / limit) ** 2 < 1:
                loop([(x + 0.0058 * math.cos(a * math.pi / 5), y + 0.0058 * math.sin(a * math.pi / 5)) for a in range(10)]); holes += 1
    ob = bpy.data.objects.new("Face", cu); bpy.context.collection.objects.link(ob)
    dep = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dep))
    bpy.data.objects.remove(ob)
    fb = Build("Face")
    f_i, c_i = fb.slot(face_m), fb.slot(core)
    vs = [fb.bm.verts.new(B((v.co.x, v.co.y, v.co.z))) for v in me.vertices]
    for p in me.polygons:
        f = fb.bm.faces.new([vs[i] for i in p.vertices])
        f.material_index = f_i if abs(p.normal.z) > 0.5 else c_i
        for l, i in zip(f.loops, p.vertices):
            c = me.vertices[i].co
            l[fb.uv].uv = (0.5 + c.x / 0.3 * (1 if p.normal.z < 0 else 1), 0.5 + c.y / 0.3)
    fb.done()
    # the tube round it, and the bumper on the top half
    r = Build("Frame")
    r.tube([(x, y, 0) for x, y in edge], 0.0125, frame, 10, True, 1.52)
    top = [(x * 1.055, y * 1.055, 0) for x, y in edge if y > 0.02]
    top.sort(key=lambda p: math.atan2(p[1], p[0]))
    r.tube(top, 0.0075, guard, 8, False, 1.9)
    # the throat: two arms down to the handle with the open triangle between them, and a bridge
    low = min(edge, key=lambda p: p[1])[1]
    for s in (-1, 1):
        r.tube([(s * 0.066, low * 0.80, 0), (s * 0.058, low - 0.012, 0), (s * 0.036, low - 0.045, 0), (s * 0.018, low - 0.075, 0), (s * 0.010, low - 0.10, 0)], [0.012, 0.0135, 0.0135, 0.0135, 0.013], frame, 10, False, 1.35)
    r.done()
    g = Build("Grip")
    a, b = low - 0.085, low - 0.215
    prof = []
    for i in range(27):
        t = i / 26
        wrap = 0.0011 * (1 if i % 2 else -1)
        prof.append((a + (b - a) * t, 0.0165 + wrap + (0.0035 if i > 24 else 0), 0.0145 + wrap + (0.003 if i > 24 else 0)))
    g.body(list(reversed(prof)), grip, 12, 3.2)
    g.body([(a - 0.002, 0.0185, 0.0165), (a + 0.012, 0.0175, 0.0155)], cord, 12, 3.2)
    g.body([(b - 0.008, 0.019, 0.017), (b + 0.002, 0.021, 0.019)], cord, 12, 3)
    g.tube([(0.0, b - 0.005, 0.004), (0.012, b - 0.035, 0.008), (0.022, b - 0.075, 0.006), (0.004, b - 0.11, 0.004), (-0.016, b - 0.075, 0.0), (-0.01, b - 0.035, -0.003), (0.0, b - 0.005, -0.004)], 0.0024, cord, 6)
    g.done()
    export("racket_" + shape)

# ------------------------------------------------------------------ ball
def ball():
    clear()
    felt, seam = material("felt", (0.83, 0.95, 0.24), 0.95), material("seam", (0.97, 0.98, 0.94), 0.8)
    b = Build("Ball")
    b.ball((0, 0, 0), (0.033, 0.033, 0.033), felt, 24, 16)
    path = []
    for i in range(48):  # the curve on a tennis ball
        t = 2 * math.pi * i / 48
        p = Vector((math.cos(t) + 0.45 * math.cos(3 * t), math.sin(t) - 0.45 * math.sin(3 * t), 1.34 * math.sin(2 * t)))
        path.append(tuple(p.normalized() * 0.0331))
    b.tube(path, 0.0014, seam, 5, True)
    b.done(); export("ball")

# ------------------------------------------------------------------ player: rigid parts that meet in round joints
def player():
    clear()
    skin, shirt, trim = material("skin", (0.85, 0.62, 0.47), 0.6), material("shirt", (0.11, 0.55, 0.78), 0.75), material("trim", (0.95, 0.96, 0.97), 0.75)
    shorts, sock, shoe, sole = material("shorts", (0.09, 0.13, 0.24), 0.8), material("sock", (0.95, 0.96, 0.97), 0.9), material("shoe", (0.95, 0.96, 0.97), 0.5), material("sole", (0.89, 0.34, 0.18), 0.7)
    hair, eye, white, lip = material("hair", (0.2, 0.12, 0.08), 0.75), material("eye", (0.08, 0.07, 0.07), 0.25), material("white", (0.97, 0.97, 0.97), 0.3), material("lip", (0.66, 0.36, 0.3), 0.6)
    # torso: from the waist (0) to the base of the neck (0.50)
    t = Build("Torso")
    t.body([(-0.03, 0.128, 0.092), (0.0, 0.142, 0.100), (0.07, 0.143, 0.101), (0.16, 0.150, 0.106), (0.27, 0.170, 0.117, 0, -0.004), (0.36, 0.186, 0.119, 0, -0.004), (0.42, 0.186, 0.110, 0, 0), (0.46, 0.160, 0.094, 0, 0.004), (0.49, 0.105, 0.074, 0, 0.006), (0.505, 0.066, 0.062, 0, 0.004)], shirt, 28, 2.35)
    t.body([(0.492, 0.071, 0.067, 0, 0.004), (0.512, 0.066, 0.063, 0, 0.003), (0.520, 0.060, 0.057, 0, 0.002)], trim, 24)
    t.body([(0.49, 0.053, 0.053, 0, 0.004), (0.57, 0.050, 0.051, 0, -0.004), (0.60, 0.05, 0.05, 0, -0.006)], skin, 20)
    for s in (-1, 1):  # side panels in the second colour
        t.tube([(s * 0.146, 0.0, 0.0), (s * 0.150, 0.08, 0.0), (s * 0.157, 0.17, 0.0), (s * 0.175, 0.27, 0.0), (s * 0.188, 0.345, 0.0)], [0.008, 0.012, 0.014, 0.012, 0.004], trim, 8, False, 3.2)
    t.done()
    h = Build("Hips")
    h.body([(-0.15, 0.070, 0.070), (-0.12, 0.128, 0.104), (-0.06, 0.158, 0.118, 0, 0.006), (0.0, 0.153, 0.110, 0, 0.004), (0.035, 0.146, 0.103), (0.045, 0.137, 0.095)], shorts, 26, 2.3)
    h.done()
    # head: origin at the top of the neck, face towards -z
    d = Build("Head")
    d.body([(-0.012, 0.040, 0.046, 0, -0.004), (0.012, 0.062, 0.078, 0, -0.016), (0.040, 0.079, 0.094, 0, -0.014), (0.080, 0.092, 0.104, 0, -0.008), (0.125, 0.099, 0.113, 0, 0.0), (0.170, 0.098, 0.114, 0, 0.004), (0.210, 0.088, 0.104, 0, 0.006), (0.240, 0.066, 0.080, 0, 0.007), (0.258, 0.034, 0.042, 0, 0.007), (0.262, 0.010, 0.012, 0, 0.007)], skin, 28, 2.15)
    d.ball((0, 0.088, -0.114), (0.0125, 0.018, 0.016), skin, 12, 8)  # nose
    for s in (-1, 1):
        d.ball((s * 0.098, 0.105, 0.006), (0.012, 0.027, 0.018), skin, 12, 8)
        d.ball((s * 0.037, 0.116, -0.099), (0.0165, 0.0145, 0.010), white, 14, 10)
        d.ball((s * 0.036, 0.116, -0.1065), (0.0085, 0.0098, 0.0052), eye, 12, 8)
        d.tube([(s * 0.018, 0.142, -0.1105), (s * 0.038, 0.147, -0.1065), (s * 0.056, 0.140, -0.096)], [0.0035, 0.0048, 0.003], hair, 8)
    d.tube([(-0.022, 0.050, -0.1045), (0, 0.0465, -0.1085), (0.022, 0.050, -0.1045)], [0.002, 0.0042, 0.002], lip, 8)
    d.done()
    # four heads of hair and a cap
    a = Build("Hair1")  # short, with a swept front
    a.body([(0.098, 0.099, 0.070, 0, 0.052), (0.135, 0.107, 0.095, 0, 0.034), (0.172, 0.108, 0.117, 0, 0.012), (0.212, 0.101, 0.118, 0, 0.002), (0.250, 0.080, 0.096, 0, 0.0), (0.276, 0.048, 0.060, 0, -0.002), (0.284, 0.012, 0.015, 0, -0.002)], hair, 24, 2.2)
    for i in range(6):
        x = -0.06 + i * 0.024
        a.ball((x, 0.232 + 0.012 * math.sin(i * 1.7), -0.086 + abs(x) * 0.35), (0.026, 0.028, 0.038), hair, 10, 8)
    a.done()
    a = Build("Hair2")  # tied back
    a.body([(0.10, 0.097, 0.066, 0, 0.054), (0.14, 0.104, 0.092, 0, 0.034), (0.18, 0.104, 0.115, 0, 0.012), (0.222, 0.092, 0.110, 0, 0.006), (0.254, 0.066, 0.082, 0, 0.004), (0.272, 0.028, 0.034, 0, 0.004)], hair, 24, 2.1)
    a.ball((0, 0.212, 0.112), (0.030, 0.028, 0.026), trim, 12, 8)
    a.tube([(0, 0.212, 0.115), (0, 0.205, 0.155), (0, 0.155, 0.186), (0, 0.085, 0.186), (0, 0.025, 0.170)], [0.020, 0.032, 0.036, 0.028, 0.006], hair, 12)
    a.done()
    a = Build("Hair3")  # curls
    for i in range(46):
        k = i + 0.5
        phi, th = math.acos(1 - 1.22 * k / 46), math.pi * (1 + 5 ** 0.5) * k
        p = Vector((math.sin(phi) * math.cos(th), math.cos(phi), math.sin(phi) * math.sin(th)))
        if p.z < -0.55 and p.y < 0.52: continue
        a.ball((p.x * 0.097, 0.158 + p.y * 0.102, 0.010 + p.z * 0.108), (0.034, 0.034, 0.034), hair, 8, 6)
    a.done()
    a = Build("Hair4")  # shaved, with a head band
    a.body([(0.158, 0.1035, 0.1185, 0, 0.003), (0.163, 0.1055, 0.1205, 0, 0.003), (0.186, 0.1035, 0.1185, 0, 0.004), (0.191, 0.0995, 0.1145, 0, 0.004)], trim, 28, 2.15)
    a.done()
    a = Build("Cap")
    a.body([(0.150, 0.106, 0.121, 0, 0.004), (0.180, 0.107, 0.122, 0, 0.004), (0.222, 0.098, 0.112, 0, 0.005), (0.254, 0.070, 0.082, 0, 0.006), (0.274, 0.030, 0.036, 0, 0.006)], trim, 28, 2.15)
    a.body([(0.150, 0.078, 0.086, 0, -0.118), (0.158, 0.080, 0.088, 0, -0.118), (0.163, 0.070, 0.078, 0, -0.112)], shorts, 24, 2.2)
    a.ball((0, 0.278, 0.006), (0.010, 0.006, 0.010), shorts, 10, 6)
    a.done()
    # limbs hang down from their joint (origin): lengths 0.28, 0.25, 0.42, 0.42
    u = Build("UpperArm")
    u.body([(-0.30, 0.030, 0.031), (-0.285, 0.0365, 0.038), (-0.24, 0.040, 0.041), (-0.15, 0.0445, 0.046), (-0.10, 0.045, 0.047)], skin, 18)
    u.body([(-0.152, 0.059, 0.062), (-0.148, 0.063, 0.066), (-0.08, 0.066, 0.069), (-0.01, 0.069, 0.071), (0.035, 0.060, 0.062), (0.062, 0.030, 0.032)], shirt, 20)
    u.body([(-0.158, 0.0595, 0.0625), (-0.156, 0.0645, 0.0675), (-0.142, 0.0645, 0.0675)], trim, 20)
    u.done()
    f = Build("Forearm")
    f.body([(-0.262, 0.022, 0.019), (-0.245, 0.0265, 0.022), (-0.19, 0.030, 0.026), (-0.11, 0.0385, 0.036), (-0.05, 0.0415, 0.040), (0.0, 0.0385, 0.0395), (0.022, 0.028, 0.029)], skin, 18)
    f.body([(-0.236, 0.0285, 0.0245), (-0.232, 0.0325, 0.0285), (-0.186, 0.0345, 0.0305), (-0.182, 0.0305, 0.0265)], trim, 18)
    f.done()
    g = Build("Grip")  # a fist round a handle that runs along y; the wrist leaves at +x, +z
    g.ball((0.017, -0.002, 0.012), (0.021, 0.044, 0.030), skin, 16, 12)
    for i in range(4):  # fingers curl from the palm round the front
        y = 0.031 - i * 0.0205
        path = [(0.026 * math.cos(a) + 0.002, y + 0.004 * k / 6, -0.0275 * math.sin(a) + 0.002) for k, a in enumerate([-0.45, 0.25, 0.95, 1.65, 2.35, 3.0, 3.5])]
        g.tube(path, [0.0088, 0.0108, 0.0106, 0.0104, 0.0100, 0.0092, 0.0072], skin, 10, up=Vector((0, 1, 0)))
    g.tube([(0.022, 0.020, 0.024), (0.002, 0.040, 0.029), (-0.018, 0.046, 0.016), (-0.026, 0.044, -0.004)], [0.0125, 0.0125, 0.0108, 0.0080], skin, 10, up=Vector((0, 1, 0)))
    g.tube([(0.018, -0.006, 0.018), (0.034, -0.030, 0.042), (0.046, -0.052, 0.062)], [0.024, 0.024, 0.0215], skin, 14, up=Vector((0, 1, 0)))
    g.done()
    o = Build("Open")  # a relaxed open hand, hanging from the wrist
    o.body([(-0.092, 0.036, 0.0105), (-0.075, 0.041, 0.014), (-0.040, 0.039, 0.0165), (-0.012, 0.028, 0.0185), (0.012, 0.0225, 0.0195)], skin, 16, 2.6)
    for i in range(4):
        x, n = -0.029 + i * 0.0192, [0.058, 0.070, 0.066, 0.052][i]
        o.tube([(x, -0.082, 0), (x * 1.08, -0.082 - n * 0.5, -0.007), (x * 1.1, -0.082 - n, -0.022)], [0.0102, 0.0094, 0.0070], skin, 9)
    o.tube([(-0.030, -0.030, -0.006), (-0.054, -0.056, -0.016), (-0.062, -0.086, -0.022)], [0.0135, 0.0115, 0.0082], skin, 9)
    o.done()
    k = Build("Thigh")
    k.body([(-0.445, 0.045, 0.046), (-0.42, 0.054, 0.056, 0, -0.003), (-0.36, 0.058, 0.060), (-0.24, 0.072, 0.075), (-0.18, 0.076, 0.079)], skin, 20)
    k.body([(-0.262, 0.086, 0.090), (-0.258, 0.091, 0.095), (-0.16, 0.093, 0.099), (-0.05, 0.095, 0.106), (0.02, 0.088, 0.100), (0.07, 0.050, 0.060)], shorts, 22)
    k.body([(-0.268, 0.0865, 0.0905), (-0.266, 0.0925, 0.0965), (-0.252, 0.0925, 0.0965)], trim, 22)
    k.done()
    n = Build("Shin")
    n.body([(-0.42, 0.034, 0.038), (-0.33, 0.037, 0.041), (-0.22, 0.050, 0.055, 0, 0.007), (-0.12, 0.056, 0.061, 0, 0.007), (-0.03, 0.051, 0.054), (0.02, 0.046, 0.048), (0.045, 0.026, 0.028)], skin, 20)
    n.body([(-0.43, 0.037, 0.041), (-0.32, 0.0415, 0.0455), (-0.255, 0.0475, 0.0525, 0, 0.004), (-0.245, 0.0455, 0.0505, 0, 0.004)], sock, 20)
    n.done()
    s = Build("Shoe")  # origin at the ankle, sole 0.075 below, toe towards -z
    s.body([(-0.062, 0.046, 0.132, 0, -0.052), (-0.040, 0.047, 0.130, 0, -0.050), (-0.020, 0.043, 0.112, 0, -0.036), (0.002, 0.038, 0.076, 0, -0.008), (0.024, 0.040, 0.050, 0, 0.010), (0.034, 0.036, 0.046, 0, 0.011)], shoe, 26, 2.5)
    s.body([(-0.078, 0.046, 0.134, 0, -0.053), (-0.074, 0.051, 0.140, 0, -0.053), (-0.054, 0.050, 0.137, 0, -0.053)], sole, 26, 2.6)
    for i in range(3):
        z = -0.055 - i * 0.022
        s.tube([(-0.026, -0.010 - i * 0.006, z), (0, 0.004 - i * 0.008, z), (0.026, -0.010 - i * 0.006, z)], 0.0035, sole, 6)
    s.done()
    export("player")

def fan():  # somebody in the stands: seated, simple, hundreds are drawn
    clear()
    m, sk, hr, leg = material("shirt", (1, 1, 1), 0.9), material("skin", (0.78, 0.55, 0.42), 0.8), material("hair", (0.16, 0.1, 0.08), 0.9), material("shorts", (0.15, 0.18, 0.27), 0.9)
    p = Build("Fan")
    p.body([(0.0, 0.17, 0.12), (0.25, 0.19, 0.12), (0.42, 0.19, 0.10), (0.48, 0.07, 0.06)], m, 8)
    p.ball((0, 0.62, -0.01), (0.10, 0.125, 0.11), sk, 8, 6)
    p.ball((0, 0.665, 0.018), (0.112, 0.105, 0.115), hr, 8, 6)
    for s in (-1, 1):
        p.tube([(s * 0.10, 0.03, 0), (s * 0.11, 0.05, -0.30), (s * 0.11, -0.32, -0.34)], 0.065, leg, 6)
        p.tube([(s * 0.20, 0.38, 0), (s * 0.23, 0.18, -0.10), (s * 0.08, 0.12, -0.28)], 0.045, m, 6)
    p.done(); export("fan")

# ------------------------------------------------------------------ court
def court():
    clear()
    C = DATA["court"]
    W, L = C["halfWidth"], C["halfLength"]
    frame, clamp = material("frame", (0.1, 0.15, 0.2), 0.4, 0.5), material("clamp", (0.72, 0.76, 0.8), 0.3, 0.9)
    glass, fence, net = material("glass", (0.78, 0.92, 0.95), 0.05, 0, 0.18), material("fence", (0.2, 0.25, 0.3), 0.5, 0.4), material("net", (0.08, 0.1, 0.12), 0.9)
    tape, turf, line = material("tape", (0.96, 0.97, 0.97), 0.8), material("turf", (0.12, 0.44, 0.70), 0.95), material("line", (0.96, 0.97, 0.97), 0.9)
    f = Build("Frame")
    P = 0.08
    def post(x, z, h, base=True):
        f.box((x, h / 2, z), (P, h, P), frame, 0.008)
        f.box((x, h + 0.008, z), (P + 0.012, 0.016, P + 0.012), frame, 0.004)
        if base:
            f.box((x, 0.008, z), (0.2, 0.016, 0.2), frame, 0.004)
            for a in (-1, 1):
                for b in (-1, 1): f.round((x + a * 0.075, 0.024, z + b * 0.075), (0.022, 0.018, 0.022), clamp, 6)
    def rail(x0, z0, x1, z1, y, t=0.05):
        f.box(((x0 + x1) / 2, y, (z0 + z1) / 2), (abs(x1 - x0) + t, t, abs(z1 - z0) + t), frame, 0.006)
    out = 0.012 + P / 2 + 0.004
    X, Z = W + out, L + out
    g0, g1 = C["gateFrom"], C["gateFrom"] + C["gateWidth"]
    for e in (-1, 1):
        for i in range(6): post(-W + 2 * i, e * Z, 4)
        rail(-W, e * Z, W, e * Z, 4); rail(-W, e * Z, W, e * Z, 3.0, 0.035)
        for s in (-1, 1):
            for z, h in ((8, 4), (6, 3), (4, 3), (g1 + 0.04, 3)): post(s * X, e * z, h)
            rail(s * X, e * 8, s * X, e * L, 4); rail(s * X, 0, s * X, e * 8, 3); rail(s * X, e * 6, s * X, e * 8, 2, 0.035); rail(s * X, e * 8, s * X, e * L, 3, 0.035)
            rail(s * X, e * g1, s * X, e * 6, 0.05, 0.035); rail(s * X, e * g1, s * X, e * 6, 1.5, 0.03); rail(s * X, e * g0, s * X, e * g1, 2.0, 0.045)
    for s in (-1, 1): post(s * X, 0, 3)
    # clamps that hold the glass
    for e in (-1, 1):
        for i in range(6):
            for y in (0.35, 1.5, 2.7):
                x = -W + 2 * i
                f.round((max(-W + 0.06, min(W - 0.06, x)), y, e * (L - 0.004)), (0.055, 0.012, 0.055), clamp, 14, axis="z")
    f.done()
    g = Build("Glass"); m = Build("Fence")
    for p in DATA["panels"]:
        a, b = p["min"], p["max"]
        if p["name"] == "NetPost": continue
        z_side = "Side" in p["name"] or "Gate" in p["name"]
        if p["surface"] == "glass":
            # panes of 2 m with a thin gap, like the real thing
            if z_side:
                g.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.004, (a[2] + b[2]) / 2), (0.012, b[1] - a[1] - 0.012, b[2] - a[2] - 0.012), glass, 0.0)
            else:
                for i in range(5): g.box((-W + 1 + 2 * i, (a[1] + b[1]) / 2 + 0.004, (a[2] + b[2]) / 2), (2 - 0.012, b[1] - a[1] - 0.012, 0.012), glass, 0.0)
        else:
            if z_side:
                x = a[0] if a[0] > 0 else b[0]
                q = [(x, a[1], a[2]), (x, a[1], b[2]), (x, b[1], b[2]), (x, b[1], a[2])]
                m.face(q, fence, [(v[2], v[1]) for v in q])
            else:
                z = a[2] if a[2] > 0 else b[2]
                q = [(-W, a[1], z), (W, a[1], z), (W, b[1], z), (-W, b[1], z)]
                m.face(q, fence, [(v[0], v[1]) for v in q])
    g.done(); m.done()
    n = Build("Net")
    N = 20
    h = lambda x: C["netCentre"] + (C["netEnd"] - C["netCentre"]) * abs(x) / W
    for i in range(N):
        x0, x1 = -W + 2 * W * i / N, -W + 2 * W * (i + 1) / N
        q = [(x0, 0.03, 0), (x1, 0.03, 0), (x1, h(x1) - 0.05, 0), (x0, h(x0) - 0.05, 0)]
        n.face(q, net, [(v[0], v[1]) for v in q])
    n.done()
    t = Build("Tape")
    xs = [-W + 2 * W * i / N for i in range(N + 1)]
    t.rings([[(x, h(x) - 0.055, 0.009), (x, h(x) - 0.004, 0.011), (x, h(x), 0.004), (x, h(x), -0.004), (x, h(x) - 0.004, -0.011), (x, h(x) - 0.055, -0.009)] for x in xs], tape, False)
    t.box((0, 0.44, 0), (0.05, 0.86, 0.012), tape, 0.002)
    t.done()
    c = Build("Clamp")
    for s in (-1, 1):
        c.box((s * (W - 0.035), 0.5, 0), (0.05, 1.0, 0.05), frame, 0.006); c.round((s * (W - 0.035), 0.86, 0.04), (0.06, 0.05, 0.06), clamp, 12, axis="z")
    c.done()
    u = Build("Turf")
    q = [(-W - 0.05, 0, L + 0.05), (W + 0.05, 0, L + 0.05), (W + 0.05, 0, -L - 0.05), (-W - 0.05, 0, -L - 0.05)]
    u.face(q, turf, [(v[0], v[2]) for v in q]); u.done()
    l = Build("Lines")
    for x0, z0, x1, z1 in DATA["lines"]:
        q = [(x0, 0.004, z1), (x1, 0.004, z1), (x1, 0.004, z0), (x0, 0.004, z0)]
        l.face(q, line, [(v[0], v[2]) for v in q])
    l.done()
    export("court")

def wire():
    """The court's fence and net as real wire, for Roblox (the browser draws them with a picture instead): 10 cm squares, net 8 cm."""
    clear()
    C = DATA["court"]; W, L = C["halfWidth"], C["halfLength"]
    fence, net = material("fence", (0.2, 0.25, 0.3), 0.5, 0.4), material("cord", (0.08, 0.1, 0.12), 0.9)
    def rod(b, p, q, r, m):  # a thin three-sided rod
        a, d = (1, 2) if p[0] != q[0] else (0, 2) if p[1] != q[1] else (0, 1)
        def ring(c): return [tuple(c[k] + (r * math.cos(t) if k == a else r * math.sin(t) if k == d else 0) for k in range(3)) for t in (0, 2.094, 4.189)]
        A, D = ring(p), ring(q)
        for i in range(3): b.face([A[i], A[(i + 1) % 3], D[(i + 1) % 3], D[i]], m, smooth=True)
    b = Build("Fence"); seen = set()
    for p in DATA["panels"]:
        lo, hi = p["min"], p["max"]
        if p["surface"] == "glass" or p["name"] == "NetPost": continue
        across = "Side" not in p["name"] and "Gate" not in p["name"]
        if across: z = math.copysign(L + 0.006, lo[2]); u0, u1, at = -W, W, lambda u, y: (u, y, z)
        else: x = math.copysign(W + 0.006, lo[0]); u0, u1, at = lo[2], hi[2], lambda u, y: (x, y, u)
        n = round((u1 - u0) / 0.1); k = round((hi[1] - lo[1]) / 0.1)
        for i in range(n + 1): u = u0 + (u1 - u0) * i / n; rod(b, at(u, lo[1]), at(u, hi[1]), 0.0032, fence)
        for i in range(k + 1): y = lo[1] + (hi[1] - lo[1]) * i / k; rod(b, at(u0, y), at(u1, y), 0.0032, fence)
    b.done()
    c = Build("Cord"); h = lambda x: C["netCentre"] + (C["netEnd"] - C["netCentre"]) * abs(x) / W
    n = round(2 * W / 0.08)
    for i in range(1, n): x = -W + 2 * W * i / n; rod(c, (x, 0.02, 0), (x, h(x) - 0.05, 0), 0.0024, net)
    for i in range(11): 
        for s in (-1, 1): y = 0.03 + i * 0.08; rod(c, (0, y, 0), (s * W, y + (0.04 * i / 10), 0), 0.0024, net)
    c.done()
    export("wire")

def windows():
    """Lit windows on the towers round the rooftop court, for Roblox (the browser uses a picture of a facade). Reads the towers of worlds.py."""
    import base64, random
    from array import array
    clear(); random.seed(7)
    d = json.load(open(os.path.join(HERE, "..", "web", "models", "world_rooftop.json")))
    out = Build("Windows"); looks = [material("glow", (1, 1, 1), 0.5, 0, 1, 1)]; count = 0
    for m in d["meshes"]:
        if m["material"] != "city": continue
        p = array("h", base64.b64decode(m["pos"])); raw = base64.b64decode(m["index"]); ix = array("H" if len(p) / 3 < 65536 else "I", raw)
        P = lambda i: Vector((p[i * 3], p[i * 3 + 1], p[i * 3 + 2])) * m["scale"]
        walls = {}
        for t in range(0, len(ix), 3):
            a, b, c = P(ix[t]), P(ix[t + 1]), P(ix[t + 2]); n = (b - a).cross(c - a)
            if n.length < 2: continue
            n.normalize()
            if abs(n.y) > 0.1 or a.x * n.x + a.z * n.z > 0: continue  # only walls that look at the court
            walls.setdefault((round(n.x, 2), round(n.z, 2), round(a.dot(n), 1)), []).append((a, b, c, n))
        for tris in walls.values():
            n = tris[0][3]; u = Vector((n.z, 0, -n.x)); base = tris[0][0].dot(n)
            flat = [[(q.dot(u), q.y) for q in t[:3]] for t in tris]
            def inside(x, y):
                for (ax, ay), (bx, by), (cx, cy) in flat:
                    s1, s2, s3 = (bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx), (ax - cx) * (y - cy) - (ay - cy) * (x - cx)
                    if (s1 >= 0 and s2 >= 0 and s3 >= 0) or (s1 <= 0 and s2 <= 0 and s3 <= 0): return True
                return False
            xs, ys = [q[0] for t in flat for q in t], [q[1] for t in flat for q in t]; far = abs(base); stepx, stepy = (2.6, 3.4) if far < 70 else (4.2, 4.6)
            nx, ny = int((max(xs) - min(xs) - 1.2) / stepx), int((max(ys) - max(min(ys), -12) - 1.6) / stepy)
            for i in range(nx):
                stack = random.random()
                for j in range(ny):
                    r = random.random()
                    if r > 0.34 + 0.2 * (stack > 0.8): continue
                    x, y = min(xs) + (max(xs) - min(xs) - nx * stepx) / 2 + (i + 0.5) * stepx, max(ys) - 1.6 - (j + 0.5) * stepy; w, h = stepx * 0.31, stepy * 0.3
                    if not all(inside(x + sx * w * 1.2, y + sy * h * 1.2) for sx in (-1, 1) for sy in (-1, 1)): continue
                    q = [u * (x + sx * w) + n * (base + 0.06) + Vector((0, y + sy * h, 0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                    k = random.uniform(0.35, 1); col = random.choice([(1, .78, .45), (1, .86, .62), (.95, .7, .4), (.62, .8, 1), (.8, .62, 1)])
                    if (q[1] - q[0]).cross(q[2] - q[0]).dot(n) < 0: q.reverse()
                    out.face([tuple(v) for v in q], looks[0], color=tuple((c * k) ** 2.2 for c in col)); count += 1
    print("windows", count); out.done(); export("windows", True)

def signs():
    """The words on the LED boards of the tournament arena, for Roblox (the browser lets them run along the boards)."""
    clear(); glow = material("glow", (1, 1, 1), 0.5, 0, 1, 1); out = Build("Signs")
    WORDS = ["FOUR WALLS PADEL", "READ THE GLASS", "FOUR WALLS OPEN", "HOLD THE NET"]
    def words(text, size):  # flat letters as triangles, centred
        cu = bpy.data.curves.new("T", "FONT"); cu.body, cu.size, cu.align_x, cu.align_y, cu.resolution_u = text, size, "CENTER", "CENTER", 2; cu.offset = size * .014; cu.space_character = 1.05
        ob = bpy.data.objects.new("T", cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.calc_loop_triangles()
        tris = [[tuple(me.vertices[i].co[:2]) for i in t.vertices] for t in me.loop_triangles]; bpy.data.objects.remove(ob); return tris
    def strip(mid, u, length, size, step, colours):  # u: which way the words run. mid: middle of the board, already in front of it
        n = max(1, int(length / step))
        for i in range(n):
            c = Vector(mid) + Vector(u) * ((i - (n - 1) / 2) * step); up = Vector((0, 1, 0))
            for t in cache(WORDS[i % 4], size): out.face([tuple(c + Vector(u) * x + up * y) for x, y in t], glow, color=(.86, .92, 1))
            for k in range(2):  # two slanted bars between the words
                x0 = step / 2 + (k - .5) * size * .55; h = size * .48; q = [(x0 - size * .1 - h * .35, -h), (x0 + size * .1 - h * .35, -h), (x0 + size * .1 + h * .35, h), (x0 - size * .1 + h * .35, h)]
                out.face([tuple(c + Vector(u) * x + up * y) for x, y in q], glow, color=colours[k])
    store = {}
    def cache(t, z):
        if (t, z) not in store: store[t, z] = words(t, z)
        return store[t, z]
    warm = ((1, .19, .05), (.1, .45, .9))
    for s in (-1, 1):
        strip((0, .45, s * 13.37), (-s, 0, 0), 14, .34, 4.7, warm); strip((s * 8.57, .45, 0), (0, 0, s), 24, .34, 4.7, warm)
        strip((0, 6.2, s * 26.64), (-s, 0, 0), 46, .3, 5.6, warm); strip((s * 23.64, 6.2, 0), (0, 0, s), 52, .3, 5.6, warm)
    out.done(); export("signs", True)

# ------------------------------------------------------------------ venues
def venue(name):
    clear()
    parts = {}
    rough = {"metal": 0.4, "glow": 1, "wood": 0.6, "fabric": 0.95, "leaf": 0.9, "city": 0.7}
    for s in DATA["venues"][name]["shapes"]:
        kind, x, y, z, w, h, d, yaw, color, mat = s
        if kind == "person": continue
        b = parts.setdefault(mat, None)
        if b is None:
            b = parts[mat] = Build(mat.capitalize()); b.mat = material(mat, (1, 1, 1), rough.get(mat, 0.9), 0.6 if mat == "metal" else 0)
        lin = tuple(c for c in color)
        big = max(w, h, d) > 12
        if kind == "box": b.box((x, y, z), (w, h, d), b.mat, 0 if big or mat in ("glow", "board", "city") else 0.035, yaw, lin, uv=mat in ("city", "board"))
        elif kind == "ball":
            seg = 24 if max(w, h, d) > 20 else 12 if max(w, h, d) > 0.4 else 8
            b.ball((x, y, z), (w / 2, h / 2, d / 2), b.mat, seg, max(6, seg // 2), Matrix.Rotation(math.radians(yaw), 3, "Y") if yaw else None, lin)
        elif kind == "cone": b.round((x, y, z), (w, h, d), b.mat, 18 if w > 1 and d > 1 else 4, 0.02, color=lin, smooth=False)
        elif mat == "disc" : b.round((x, y, z), (w, h, w), b.mat, 40, axis="z", color=lin)
        else: b.round((x, y, z), (w, h, d), b.mat, 18 if w > 0.3 else 8, color=lin)
    for b in parts.values(): b.done()
    export("venue_" + name, True)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = [a for a in sys.argv[1:] if not a.startswith("-") and not a.endswith(".py")]
    jobs = {"rackets": lambda: [racket(s) for s in ("round", "teardrop", "diamond")], "ball": ball, "player": player, "fan": fan, "court": court, "wire": wire, "windows": windows, "signs": signs, "venues": lambda: [venue(v) for v in DATA["venues"]]}
    for k, job in jobs.items():
        if not only or k in only: job()
    print("\nTriangles per mesh")
    for r in report: print(f"  {r[0]:18} {r[1]:12} {r[2]}")
