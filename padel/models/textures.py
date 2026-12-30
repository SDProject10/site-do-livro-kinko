"""Seamless textures, made in Blender: turf from tens of thousands of modelled blades, the others from node materials baked with Cycles.
4D noise walked round two circles has no seams. Writes web/textures/<name>_c (colour, white on average) and _n (surface direction)."""
import bpy, math, os, sys, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import clear
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "textures")

def save(name, px, size, q=88):  # px: rows from the bottom, 0..1, as it should look on the screen
    im = bpy.data.images.new(name, size, size, alpha=False); a = np.ones((size, size, 4), np.float32); a[..., :3] = np.clip(px, 0, 1); im.pixels.foreach_set(a.ravel())
    im.filepath_raw = os.path.join(OUT, name + ".webp"); im.file_format = "WEBP"; bpy.context.scene.render.image_settings.quality = q; im.save(quality=q); bpy.data.images.remove(im)

def scene(samples):
    clear(); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = samples; s.view_settings.view_transform = "Standard"; s.cycles.seed = 3; return s

# ---- turf: 1 m of artificial grass with sand, seen from straight above
def turf(size=1024, blades=70000):
    s = scene(48); R = np.random.default_rng(5); n = blades
    x, y, a = R.random(n), R.random(n), R.random(n) * 2 * np.pi; h = .007 + R.random(n) * .006; lean = .006 + R.random(n) * .013; w = .0011 + R.random(n) * .0006
    ca, sa = np.cos(a), np.sin(a); curl = (R.random(n) - .5) * .008
    col = .62 + .38 * R.random(n); 
    def quad(ox, oy, V, F, C):
        base = len(V)
        px, py = x + ox, y + oy; keep = (px > -.03) & (px < 1.03) & (py > -.03) & (py < 1.03)
        i = np.nonzero(keep)[0]; m = len(i); sx, sy = -sa[i] * w[i], ca[i] * w[i]; pts = []
        for t, k in ((0, 1), (.55, .9), (1, .35)):
            cx = px[i] + ca[i] * lean[i] * t ** 1.5 - sa[i] * curl[i] * t * t; cy = py[i] + sa[i] * lean[i] * t ** 1.5 + ca[i] * curl[i] * t * t; z = h[i] * (t - .25 * t * t)
            pts += [np.stack([cx - sx * k, cy - sy * k, z], 1), np.stack([cx + sx * k, cy + sy * k, z], 1)]
        return np.concatenate(pts), m, col[i]
    VV, FF, CC, off = [], [], [], 0
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            v, m, k = quad(ox, oy, [], [], []); I = np.arange(m); VV.append(v); CC.append(np.tile(np.repeat(k[None], 6, 0), 1).ravel())
            for r in (0, 2): FF.append(np.stack([I + r * m, I + (r + 1) * m, I + (r + 3) * m, I + (r + 2) * m], 1) + off)
            off += len(v)
    V, F, C = np.concatenate(VV), np.concatenate(FF), np.concatenate(CC)
    me = bpy.data.meshes.new("Blades"); me.from_pydata(V.tolist(), [], F.tolist()); at = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.stack([C, C, C, np.ones_like(C)], 1).astype(np.float32).ravel())
    m = bpy.data.materials.new("Blade"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; v = nt.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Color"; nt.links.new(v.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .5; me.materials.append(m)
    o = bpy.data.objects.new("Blades", me); bpy.context.collection.objects.link(o)
    # sand between the blades
    n2 = 9000; ico = [(0, 0, 1), (1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0)]; tri = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1)]; sv, sf = [], []
    for i in range(n2):
        gx, gy, r = R.random() * 1.0, R.random() * 1.0, .0007 + R.random() * .0009
        for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            if -.01 < gx + ox < 1.01 and -.01 < gy + oy < 1.01: b0 = len(sv); sv += [(gx + ox + p[0] * r, gy + oy + p[1] * r, .0035 + p[2] * r + .005 * (i % 7 == 0)) for p in ico]; sf += [tuple(b0 + q for q in t) for t in tri]
    me = bpy.data.meshes.new("Sand"); me.from_pydata(sv, [], sf); m = bpy.data.materials.new("Sand"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.95, .86, .7, 1); me.materials.append(m); bpy.context.collection.objects.link(bpy.data.objects.new("Sand", me))
    bpy.ops.mesh.primitive_plane_add(size=4, location=(.5, .5, 0)); m = bpy.data.materials.new("Base"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.2, .19, .17, 1); bpy.context.object.data.materials.append(m)
    w_ = bpy.data.worlds.new("w"); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w_.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    c = bpy.data.cameras.new("c"); c.type, c.ortho_scale = "ORTHO", 1; co = bpy.data.objects.new("c", c); co.location = (.5, .5, 1); bpy.context.collection.objects.link(co); s.camera = co
    s.render.resolution_x = s.render.resolution_y = size; s.render.filter_size = 1.0; vl = bpy.context.view_layer; vl.use_pass_normal = True
    f = os.path.join("/tmp", "turf.exr"); s.render.image_settings.media_type = "MULTI_LAYER_IMAGE" if hasattr(s.render.image_settings, "media_type") else None; s.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"; s.render.filepath = f
    bpy.ops.render.render(write_still=True)
    # numpy reads the passes back through a normal material render: the surface direction as light
    s.render.image_settings.media_type = "IMAGE"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"
    def grab(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(path); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3]
    col = grab("/tmp/turf_c.exr")
    for m in bpy.data.materials:
        if m.name in ("Blade", "Sand", "Base"):
            nt = m.node_tree; g, e = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeEmission"); mad = nt.nodes.new("ShaderNodeVectorMath"); mad.operation = "MULTIPLY_ADD"; mad.inputs[1].default_value = mad.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs["Normal"], mad.inputs[0]); nt.links.new(mad.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs[0])
    w_.node_tree.nodes["Background"].inputs[1].default_value = 0; s.cycles.samples = 16; nor = grab("/tmp/turf_n.exr")
    col = col / col.mean() * .62; save("turf_c", np.clip(col, 0, 1) ** (1 / 2.2), size); nor[..., 2] = np.maximum(nor[..., 2], .55); save("turf_n", nor, size, 85)
    print("turf", col.mean((0, 1)), nor.mean((0, 1)))

# ---- node materials baked on a plane
def baked(name, make, size=512, bump=.4):
    s = scene(8); bpy.ops.mesh.primitive_plane_add(size=2); o = bpy.context.object; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; o.data.materials.append(m); N = nt.nodes
    def node(t, **k):
        x = N.new("ShaderNode" + t)
        for a, v in k.items(): setattr(x, a, v)
        return x
    link = lambda a, b: nt.links.new(a, b)
    def math_(op, a, b=0.0, c=0.0):
        x = node("Math", operation=op)
        for i, v in enumerate((a, b, c)):
            if hasattr(v, "links"): link(v, x.inputs[i])
            elif i < len(x.inputs): x.inputs[i].default_value = v
        return x.outputs[0]
    uv = node("TexCoord").outputs["UV"]; sep = node("SeparateXYZ"); link(uv, sep.inputs[0]); U, V = sep.outputs[0], sep.outputs[1]
    def noise(fu=1.0, fv=None, detail=6, rough=.55, seed=0.0):  # fu, fv: how fine along u and v
        fv = fv or fu; r = lambda f: f / (2 * math.pi); c = node("CombineXYZ"); x = node("TexNoise", noise_dimensions="4D"); x.inputs["Scale"].default_value = 1; x.inputs["Detail"].default_value = detail; x.inputs["Roughness"].default_value = rough
        a, b = math_("MULTIPLY", U, 2 * math.pi), math_("MULTIPLY", V, 2 * math.pi)
        link(math_("MULTIPLY_ADD", math_("COSINE", a), r(fu), seed), c.inputs[0]); link(math_("MULTIPLY_ADD", math_("SINE", a), r(fu), seed * 1.7), c.inputs[1]); link(math_("MULTIPLY_ADD", math_("COSINE", b), r(fv), seed * .6), c.inputs[2]); link(c.outputs[0], x.inputs["Vector"]); link(math_("MULTIPLY_ADD", math_("SINE", b), r(fv), seed * 2.3), x.inputs["W"])
        return x.outputs[0]
    k = dict(U=U, V=V, M=math_, noise=noise); col, height = make(**k)
    def mapv(x, lo, hi, a, b): r = node("MapRange"); link(x, r.inputs[0]); [setattr(r.inputs[i + 1], "default_value", v) for i, v in enumerate((lo, hi, a, b))]; return r.outputs[0]
    e = node("Emission"); link(col, e.inputs[0]); out = N["Material Output"]; img = bpy.data.images.new("bake", size, size, float_buffer=True); t = node("TexImage", image=img); N.active = t
    def grab(kind): bpy.ops.object.bake(type=kind, margin=0); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3].copy()
    link(e.outputs[0], out.inputs[0]); c = grab("EMIT")
    link(height, e.inputs[0]); h = grab("EMIT")[..., 0]
    # direction from height, wrapping round the edges
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * size * bump * .01, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * size * bump * .01; n = np.stack([-dx, -dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    c = c / c.mean() * .72; save(name + "_c", np.clip(c, 0, 1), size); save(name + "_n", n * .5 + .5, size, 85); print(name, round(float(c.std()), 3), round(float(np.abs(n[..., :2]).mean()), 3))

def concrete(U, V, M, noise):
    big, fine, pit = noise(3, detail=8, seed=1), noise(40, detail=4, rough=.7, seed=4), M("SMOOTH_MIN", M("MULTIPLY", M("SUBTRACT", noise(24, detail=2, seed=9), .3), 9), 1, .2)
    return M("MULTIPLY", M("ADD", M("ADD", .55, M("MULTIPLY", big, .4)), M("MULTIPLY", fine, .28)), M("MULTIPLY_ADD", pit, .2, .8)), M("ADD", M("MULTIPLY", fine, .5), M("MULTIPLY", pit, .5))
def plaster(U, V, M, noise):
    a, b = noise(5, detail=9, rough=.6, seed=2), noise(18, detail=6, seed=6); return M("ADD", .72, M("MULTIPLY", a, .2)), M("ADD", M("MULTIPLY", a, .7), M("MULTIPLY", b, .5))
def wood(U, V, M, noise):  # four planks across, grain along u
    row = M("FLOOR", M("MULTIPLY", V, 4)); f = M("FRACT", M("MULTIPLY", V, 4)); gap = M("MULTIPLY", M("MINIMUM", M("MINIMUM", f, M("SUBTRACT", 1, f)), .03), 33.3)
    tone = M("FRACT", M("MULTIPLY", M("SINE", M("MULTIPLY_ADD", row, 12.9, 3.1)), 43.7)); g = noise(2.2, 60, detail=6, rough=.62, seed=3); ring = M("FRACT", M("MULTIPLY", noise(1.6, 9, detail=3, seed=8), 9)); 
    return M("MULTIPLY", M("ADD", M("ADD", .5, M("MULTIPLY", tone, .16)), M("ADD", M("MULTIPLY", g, .38), M("MULTIPLY", ring, .09))), M("MULTIPLY_ADD", gap, .65, .35)), M("ADD", M("MULTIPLY", g, .3), M("MULTIPLY", gap, 1.2))
def fabric(U, V, M, noise):  # a woven cloth
    n = 48; a, b = M("ABSOLUTE", M("SINE", M("MULTIPLY", U, n * math.pi))), M("ABSOLUTE", M("SINE", M("MULTIPLY", V, n * math.pi))); odd = M("FLOORED_MODULO", M("ADD", M("FLOOR", M("MULTIPLY", U, n)), M("FLOOR", M("MULTIPLY", V, n))), 2)
    h = M("ADD", M("MULTIPLY", a, odd), M("MULTIPLY", b, M("SUBTRACT", 1, odd))); return M("MULTIPLY", M("MULTIPLY_ADD", h, .34, .62), M("MULTIPLY_ADD", noise(9, detail=5, seed=5), .3, .82)), h
def metal(U, V, M, noise):
    g = noise(1.5, 160, detail=3, rough=.7, seed=7); return M("ADD", .7, M("MULTIPLY", g, .3)), M("ADD", M("MULTIPLY", g, .12), M("MULTIPLY", noise(60, detail=3, seed=2), .2))
def sand(U, V, M, noise):
    r = M("SINE", M("MULTIPLY_ADD", V, 2 * math.pi * 9, M("MULTIPLY", noise(2.5, detail=3, seed=3), 16))); f = noise(120, detail=3, rough=.8, seed=1); return M("ADD", M("ADD", .62, M("MULTIPLY", r, .035)), M("MULTIPLY", f, .34)), M("ADD", M("MULTIPLY", r, .55), M("MULTIPLY", f, .8))
def tile(U, V, M, noise):  # terrace slabs, 4 x 4
    def edge(x): f = M("FRACT", M("MULTIPLY", x, 4)); return M("MULTIPLY", M("MINIMUM", M("MINIMUM", f, M("SUBTRACT", 1, f)), .022), 45.4)
    gap = M("MINIMUM", edge(U), edge(V)); cell = M("ADD", M("MULTIPLY", M("FLOOR", M("MULTIPLY", U, 4)), 7.13), M("MULTIPLY", M("FLOOR", M("MULTIPLY", V, 4)), 3.71)); tone = M("FRACT", M("MULTIPLY", M("SINE", M("ADD", cell, 1.3)), 91.7)); big, fine = noise(6, detail=7, seed=4), noise(50, detail=3, seed=2)
    return M("MULTIPLY", M("ADD", M("ADD", .58, M("MULTIPLY", tone, .14)), M("ADD", M("MULTIPLY", big, .2), M("MULTIPLY", fine, .14))), M("MULTIPLY_ADD", gap, .38, .62)), M("ADD", M("MULTIPLY", gap, 1.4), M("MULTIPLY", big, .25))

# ---- a piece of tower: 8 x 8 windows, set in, some rooms lit
def facade(size=1024):
    s = scene(48); R = random.Random(12); import build
    b = build.Build("F"); wall, slab, glass, frame = [build.material(n, c, r, m) for n, c, r, m in (("w", (.62, .62, .66), .8, 0), ("s", (.78, .78, .82), .7, 0), ("g", (.05, .07, .11), .12, 0), ("f", (.2, .21, .25), .4, .5))]
    lit = [build.material(f"l{i}", k, 1, 0, glow=g) for i, (k, g) in enumerate((((1, .72, .38), 1.0), ((1, .85, .6), .8), ((1, .6, .3), .6), ((.62, .78, 1), .6)))]
    def B(x, y, z, w, h, d, m, bev=0.0): return b.box((x, y, z), (w, h, d), m, bev)
    for i in range(-1, 9):
        for j in range(-1, 9):
            r = random.Random((i % 8) * 31 + (j % 8) * 977); on = r.random() < .3; m = lit[int(r.random() * 4)] if on else glass; B(i + .5, j + .5, -.24, .74, .72, .02, m)
            if on: 
                if r.random() < .5: B(i + .24 + r.random() * .1, j + .5, -.2, .16, .72, .02, frame)
                if r.random() < .4: B(i + .5, j + .2, -.2, .3, .16, .02, frame)
            B(i + .5, j + .5, -.17, .025, .74, .05, frame); B(i, j + .5, -.12, .26, 1, .24, wall, .02); B(i + .5, j, -.08, 1, .28, .34, slab, .02); B(i + .5, j + .155, .03, .78, .03, .12, slab)
    b.done(); w_ = bpy.data.worlds.new("w"); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w_.node_tree.nodes["Background"].inputs[1].default_value = .75
    c = bpy.data.cameras.new("c"); c.type, c.ortho_scale = "ORTHO", 8; co = bpy.data.objects.new("c", c); co.location = (4, -5, 4); co.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(co); s.camera = co; s.render.resolution_x = s.render.resolution_y = size
    s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"
    def grab(path): s.render.filepath = path; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(path); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(size, size, 4)[..., :3]
    for m in lit: m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0
    day = grab("/tmp/f_c.exr"); save("facade_c", np.clip(day, 0, 1) ** (1 / 2.2), size); w_.node_tree.nodes["Background"].inputs[1].default_value = 0
    for m, (k, g) in zip(lit, (((1, .72, .38), 1.0), ((1, .85, .6), .8), ((1, .6, .3), .6), ((.62, .78, 1), .6))): m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = g
    save("facade_e", np.clip(grab("/tmp/f_e.exr"), 0, 1) ** (1 / 2.2), size)

JOBS = {"turf": turf, "facade": facade, "concrete": lambda: baked("concrete", concrete), "plaster": lambda: baked("plaster", plaster, bump=.5), "wood": lambda: baked("wood", wood, 1024, .35), "fabric": lambda: baked("fabric", fabric, 512, .5), "metal": lambda: baked("metal", metal, bump=.25), "sand": lambda: baked("sand", sand, bump=.35), "tile": lambda: baked("tile", tile, 1024, .3)}
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for k in [a for a in sys.argv[1:] if a in JOBS] or JOBS: JOBS[k]()
