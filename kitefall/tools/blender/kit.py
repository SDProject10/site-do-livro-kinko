"""Small modelling kit on top of Blender's Python module (pip install bpy).
Model space: X = right, Y = forward, Z = up, metres. The game reads (-X, Z, Y)."""
import bpy, bmesh, math, numpy as np, os, gzip, base64, json
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(name, col=(.5, .5, .5), rough=.5, metal=0, emit=0, alpha=1):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.diffuse_color = (*col, 1); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    return m
def obj(name, V, F, m=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m if not isinstance(m, str) else mat(m))
    return o
def fixn(o):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); return o
def mod(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, v in k.items(): setattr(m, a, v)
    return m
def bevel(o, w=.01, seg=2, ang=35): mod(o, 'BEVEL', width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(ang), use_clamp_overlap=True); return apply(o)
def sub(o, n=1): mod(o, 'SUBSURF', levels=n, render_levels=n); return apply(o)
def volume(o): b = bmesh.new(); b.from_mesh(o.data); v = abs(b.calc_volume()); b.free(); return v
def boole(a, b, op='DIFFERENCE', keep=False):
    """boolean with a sanity check: a cut can never remove more than the cutter holds, so a solver that slips is caught and another one tried"""
    va, vb = volume(a), volume(b); src = a.data.copy()
    for solver in ('EXACT', 'MANIFOLD', 'FLOAT'):
        mod(a, 'BOOLEAN', object=b, operation=op, solver=solver)
        if solver == 'EXACT': a.modifiers[-1].material_mode = 'TRANSFER'
        apply(a); v = volume(a)
        if (op == 'DIFFERENCE' and va - vb - .02 * va - 1e-4 <= v <= va * 1.02 + 1e-6) or (op == 'INTERSECT' and v <= min(va, vb) * 1.05 + 1e-6): break
        old = a.data; a.data = src.copy(); bpy.data.meshes.remove(old)
    else: print('BOOLEAN FAILED', a.name, round(va, 4), round(vb, 4))
    bpy.data.meshes.remove(src)
    if not keep: kill(b)
    return a
def kill(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def copy(o): c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); return c
def move(o, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    s = (s, s, s) if not hasattr(s, '__len__') else s
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((*s, 1)); o.data.transform(M)
    if M.determinant() < 0: o.data.flip_normals()
    return o
def mirror(o, axis=0): c = copy(o); s = [1, 1, 1]; s[axis] = -1; return [o, move(c, s=tuple(s))]
def box(w, d, h, x=0, y=0, z=0, m='trim', b=0, seg=2, **r):
    V = [(sx * w / 2, sy * d / 2, sz * h / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = obj('box', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
    if b: bevel(o, b, seg)
    return move(o, x, y, z, **r)
def lathe(prof, n=32, m='trim', axis='Z', close=False):  # prof: (radius, height)
    V, F = [], []; k = len(prof)
    for i in range(n): a = 2 * math.pi * i / n; V += [(r * math.cos(a), r * math.sin(a), h) for r, h in prof]
    for i in range(n):
        j = (i + 1) % n
        for q in range(k if close else k - 1): p = (q + 1) % k; F.append((i * k + q, j * k + q, j * k + p, i * k + p))
    if not close:
        for q, rev in ((0, True), (k - 1, False)):
            if prof[q][0] > 1e-5: f = [i * k + q for i in range(n)]; F.append(tuple(f[::-1] if rev else f))
    o = obj('lathe', V, F, m); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
    if axis == 'X': move(o, ry=math.pi / 2)
    if axis == 'Y': move(o, rx=-math.pi / 2)
    return o
def cyl(r, h, n=20, m='trim', axis='Z', b=0, r2=None, **k):
    r2 = r if r2 is None else r2; o = lathe([(r, -h / 2), (r2, h / 2)], n, m, axis)
    if b: bevel(o, b, 2)
    return move(o, **k)
def tube(pts, r, n=8, m='trim', closed=False):
    P = [Vector(p) for p in pts]; V, F = [], []; k = len(P); up = Vector((0, 0, 1)); last = None
    for i, p in enumerate(P):
        t = (P[(i + 1) % k] - P[i - 1]) if closed or 0 < i < k - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); t.normalize()
        if last is None: a = t.cross(up if abs(t.z) < .9 else Vector((1, 0, 0))).normalized()
        else: a = (last - t * last.dot(t)).normalized()
        last = a; b = t.cross(a); rr = r[i] if hasattr(r, '__len__') else r; V += [p + (a * math.cos(2 * math.pi * j / n) + b * math.sin(2 * math.pi * j / n)) * rr for j in range(n)]
    for i in range(k if closed else k - 1):
        e = (i + 1) % k
        for j in range(n): q = (j + 1) % n; F.append((i * n + j, i * n + q, e * n + q, e * n + j))
    if not closed: F += [tuple(range(n))[::-1], tuple(range((k - 1) * n, k * n))]
    return fixn(obj('tube', V, F, m))
def prism(poly, axis, a, b, m='dark', bv=0):  # polygon in the plane across `axis`
    ax = {'X': lambda u, v, t: (t, u, v), 'Y': lambda u, v, t: (u, t, v), 'Z': lambda u, v, t: (u, v, t)}[axis]; n = len(poly)
    V = [ax(u, v, a) for u, v in poly] + [ax(u, v, b) for u, v in poly]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    o = fixn(obj('prism', V, F, m)); return bevel(o, bv, 2) if bv else o
def rounded(poly, r, seg=4):
    out = []; n = len(poly)
    for i, p in enumerate(poly):
        p = Vector(p); a = Vector(poly[i - 1]) - p; b = Vector(poly[(i + 1) % n]) - p; rr = min(r[i] if hasattr(r, '__len__') else r, a.length * .48, b.length * .48); a.normalize(); b.normalize()
        for k in range(seg + 1): t = k / seg; q = (p + a * rr) * (1 - t) ** 2 + p * 2 * t * (1 - t) + (p + b * rr) * t * t; out.append((q.x, q.y))
    return out
def inset(poly, d):  # shrink (d>0) or grow a simple polygon
    n = len(poly); A = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n)); s = 1 if A > 0 else -1; out = []
    for i in range(n):
        p, a, b = Vector(poly[i]), Vector(poly[i - 1]), Vector(poly[(i + 1) % n]); u = (p - a).normalized(); v = (b - p).normalized(); n1 = Vector((-u.y, u.x)) * s; n2 = Vector((-v.y, v.x)) * s; c = n1 + n2; L = c.length
        out.append(tuple(p + c / max(L, 1e-6) * d / max(.35, L / 2)))
    return out
def ring(poly, w, axis, a, b, m='dark'): o = prism(inset(poly, -w / 2), axis, a, b, m); i = prism(inset(poly, w / 2), axis, a - .01, b + .01, m); return boole(o, i)
def join(objs, name='part'):
    objs = [o for o in objs if o]; b = bmesh.new(); mats = []
    for o in objs:
        me = o.data; idx = []
        for m in me.materials or [mat('trim')]:
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        n0 = len(b.faces); b.from_mesh(me); b.faces.ensure_lookup_table()
        for f in b.faces[n0:]: f.material_index = idx[min(f.material_index, len(idx) - 1)]
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    for m in mats: me.materials.append(m)
    for o in objs: kill(o)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def smooth(o, ang=32):
    me = o.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(ang)); return o
def decimate(o, tris):
    c = copy(o); n = sum(len(p.vertices) - 2 for p in c.data.polygons)
    if n > tris: mod(c, 'DECIMATE', ratio=tris / n, use_collapse_triangulate=True); apply(c)
    return smooth(c, 40)
def occlusion(o, rays=20, dist=.6, floor=True):  # per-vertex, so gaps and wheel wells read dark
    me = o.data; bvh = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); out = np.ones(len(me.vertices)); ga = 2.39996
    for v in me.vertices:
        n = v.normal; 
        if n.length < .1: continue
        t = n.orthogonal().normalized(); b = n.cross(t); h = 0
        for k in range(rays):
            u = (k + .5) / rays; r = math.sqrt(u); a = k * ga; d = (t * math.cos(a) + b * math.sin(a)) * r + n * math.sqrt(1 - u); p = v.co + n * .004; hit = bvh.ray_cast(p, d, dist)[3]
            if hit is not None: h += 1 - .6 * hit / dist
            elif floor and d.z < -.05 and p.z / -d.z < dist: h += .5
        out[v.index] = 1 - h / rays
    return out
def pack(o, ids, ao=None):
    """positions int16, normals int8, material + occlusion bytes, then indices: everything delta-free, gzip does the rest"""
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi)
    nr = np.empty(nl * 3); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3); nt = len(me.loop_triangles); lt = np.empty(nt * 3, int); me.loop_triangles.foreach_get('loops', lt); mi = np.empty(nt, int); me.loop_triangles.foreach_get('material_index', mi)
    idm = np.array([ids.get(m.name.split('.')[0], 0) for m in me.materials] or [0]); M = np.repeat(idm[np.minimum(mi, len(idm) - 1)], 3); ao = np.ones(len(me.vertices)) if ao is None else ao
    P = co[vi[lt]][:, [0, 2, 1]] * [-1, 1, 1]; N = nr[lt][:, [0, 2, 1]] * [-1, 1, 1]; s = np.abs(P).max() * 1.0001
    rec = np.concatenate([np.round(P / s * 32767), np.round(N * 127), M[:, None], np.round(ao[vi[lt]] * 255)[:, None]], 1).astype(int); u, inv = np.unique(rec, axis=0, return_inverse=True); inv = inv.reshape(-1)
    order = np.full(len(u), -1); seen = {}; nxt = 0
    _, first = np.unique(inv, return_index=True); rank = np.argsort(first); new = np.empty(len(u), int); new[rank] = np.arange(len(u)); u = u[rank]; I = new[inv].astype('<u4')
    raw = np.array([len(u), len(I)], '<u4').tobytes() + u[:, :3].astype('<i2').T.tobytes() + I.tobytes() if False else np.array([len(u), len(I)], '<u4').tobytes() + I.tobytes() + u[:, :3].astype('<i2').T.tobytes() + u[:, 3:6].astype('i1').T.tobytes() + u[:, 6:8].astype('u1').T.tobytes()
    return dict(s=round(float(s), 5), v=len(u), t=len(I) // 3, d=base64.b64encode(gzip.compress(raw, 9)).decode())
def write(path, var, data, note): open(path, 'w').write(f"// {note}\nexport const {var} = " + json.dumps(data, separators=(',', ':')) + ";\n")
def save(path): os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=path + '.blend', compress=True); bpy.ops.export_scene.gltf(filepath=path + '.glb', export_apply=True, export_yup=True)
def curve(keys):  # smooth monotone interpolation through (x, y) keys
    x = np.array([k[0] for k in keys], float); y = np.array([k[1] for k in keys], float); h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1): m[i] = 0 if d[i - 1] * d[i] <= 0 else (h[i - 1] + h[i]) * 3 / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])
    def f(q):
        q = min(max(q, x[0]), x[-1]); i = min(int(np.searchsorted(x, q, 'right') - 1), len(h) - 1); t = (q - x[i]) / h[i]
        return float((2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (-2 * t**3 + 3 * t**2) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1])
    return f
