"""Players and crowd, sculpted in Blender from smooth distance shapes: muscles, faces, hands, folded cloth and laced shoes that flow into
each other, turned into clean meshes and simplified. Every corner knows which bones move it, so elbows and knees bend instead of hinge.
python models/people.py player fan   (add "look" for a still). Game coordinates: metres, y up, the face towards -z."""
import bpy, bmesh, json, math, os, sys, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build
from build import B, clear
from worlds import b64, WEB, SCRATCH, say

A = lambda *v: np.array(v, np.float32)
ln = lambda v: np.sqrt((v * v).sum(-1))
def ell(p, c, r, rot=None):
    q = p - A(*c); q = q if rot is None else q @ rot; r = A(*r); a, b = ln(q / r), ln(q / (r * r)); return a * (a - 1) / np.maximum(b, 1e-6)
def cap(p, a, b, ra, rb=None):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; d = b - a; t = np.clip(((p - a) @ d) / max(float(d @ d), 1e-9), 0, 1); return ln(p - a - t[..., None] * d) - (ra + (rb - ra) * t)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def join(k, *d):
    o = d[0]
    for x in d[1:]: o = smin(o, x, k)
    return o
def path(p, pts, r, k=.006): return join(k, *[cap(p, pts[i], pts[i + 1], r[i], r[i + 1]) for i in range(len(pts) - 1)])
def step(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], np.float32)
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float32)

def net(f, lo, hi, h):
    """surface nets: one corner in every cell the surface passes through"""
    ax = [np.arange(lo[i], hi[i] + h, h, np.float32) for i in range(3)]; n = [len(a) for a in ax]; g = np.stack(np.meshgrid(*ax, indexing="ij"), -1); d = np.concatenate([f(s.reshape(-1, 3)).reshape(s.shape[:-1]) for s in np.array_split(g, max(1, n[0] // 24))], 0).astype(np.float32)
    s = d < 0; c = np.zeros([k - 1 for k in n], np.int8)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): c += s[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k]
    cell = np.argwhere((c > 0) & (c < 8)); idx = np.full(c.shape, -1, np.int32); idx[tuple(cell.T)] = np.arange(len(cell)); acc, cnt = np.zeros((len(cell), 3), np.float32), np.zeros(len(cell), np.float32)
    for e in range(3):
        o = [q for q in range(3) if q != e]
        for i in (0, 1):
            for j in (0, 1):
                a = cell.copy(); a[:, o[0]] += i; a[:, o[1]] += j; b = a.copy(); b[:, e] += 1; da, db = d[tuple(a.T)], d[tuple(b.T)]; m = (da < 0) != (db < 0); t = np.where(m, da / np.where(m, da - db, 1), 0); q = a.astype(np.float32); q[:, e] += t; acc[m] += q[m]; cnt[m] += 1
    V = acc / cnt[:, None] * h + A(*[a[0] for a in ax]); F = []
    for e in range(3):
        o = [(e + 1) % 3, (e + 2) % 3]; sl = [slice(None)] * 3; sl[e] = slice(0, n[e] - 1); s2 = [slice(None)] * 3; s2[e] = slice(1, None); a, b = s[tuple(sl)], s[tuple(s2)]; at = np.argwhere(a != b); at = at[(at[:, o[0]] > 0) & (at[:, o[1]] > 0) & (at[:, o[0]] < n[o[0]] - 1) & (at[:, o[1]] < n[o[1]] - 1)]; q = []
        for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)): z = at.copy(); z[:, o[0]] -= i; z[:, o[1]] -= j; q.append(idx[tuple(z.T)])
        q = np.stack(q, 1); inside = a[tuple(at.T)]; q[~inside] = q[~inside][:, ::-1]; F.append(q)
    return V, np.concatenate(F)
def grad(f, p, e=6e-4): return np.stack([f(p + A(*[e if i == k else 0 for k in range(3)])) - f(p - A(*[e if i == k else 0 for k in range(3)])) for i in range(3)], -1) / (2 * e)

PARTS = []
def sculpt(name, f, lo, hi, h, tris, kind, bones, blush=None, keep=None):
    """kind: number of the dye, or a function of the points. bones: function points -> (index a, index b, weight of b)"""
    V, F = net(f, lo, hi, h)
    for _ in range(2): g = grad(f, V); V = V - g * (f(V) / np.maximum((g * g).sum(-1), .2))[:, None]
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(B(v)) for v in V.tolist()], [], F.tolist()); me.validate(); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > tris: m = ob.modifiers.new("D", "DECIMATE"); m.ratio = tris / n; dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = m2; me = m2; me.name = name
    me.calc_loop_triangles(); P = np.array([v.co for v in me.vertices], np.float32)[:, [0, 2, 1]] * A(1, 1, -1); T = np.array([t.vertices for t in me.loop_triangles], np.int32); N = grad(f, P); N /= np.maximum(ln(N), 1e-5)[:, None]
    k = kind(P) if callable(kind) else np.full(len(P), kind, np.uint8); a, b, w = bones(P); PARTS.append(dict(name=name, ob=ob, P=P, N=N, T=T, kind=k.astype(np.uint8), a=np.broadcast_to(a, len(P)).astype(np.uint8), b=np.broadcast_to(b, len(P)).astype(np.uint8), w=np.broadcast_to(w, len(P)).astype(np.float32), blush=blush(P) if blush else np.zeros(len(P))))
    say(name, len(T)); return ob

# bones: 0 hips 1 torso 2 head 3 upper arm R 4 forearm R 5 hand R 6 upper arm L 7 forearm L 8 hand L 9 thigh R 10 shin R 11 foot R 12 thigh L 13 shin L 14 foot L
SKIN, SHIRT, TRIM, SHORTS, SOCK, SHOE, SOLE, HAIR, DARK, WHITE, LIP, ACCENT, IRIS = range(13)
TILT = math.radians(42); HIP, TOR = A(0, .915, .0), A(0, .95, .0); HEAD = TOR + A(0, .565, -.005)
SH = {s: TOR + A(.205 * s, .425, 0) for s in (1, -1)}; ARM = {s: rz(TILT * s) for s in (1, -1)}; LEG = {s: A(.085 * s, .865, 0) for s in (1, -1)}
def frames():  # where every bone rests in the sculpt: rotation (rows) and place
    out = [(np.eye(3), HIP), (np.eye(3), TOR), (np.eye(3), HEAD)]
    for s in (1, -1): R = ARM[s]; out += [(R, SH[s]), (R, SH[s] + R @ A(0, -.28, 0)), (np.eye(3) if s == 1 else R, SH[s] + (A(.6, -.9, 0) if s == 1 else R @ A(0, -.53, 0)))]
    for s in (1, -1): out += [(np.eye(3), LEG[s]), (np.eye(3), LEG[s] + A(0, -.42, 0)), (np.eye(3), LEG[s] + A(0, -.84, 0))]
    return out
rigid = lambda i: (lambda p: (i, i, 0.0))
def noise(p, f, seed=0):  # smooth folds
    q = p * f + seed; return (np.sin(q[..., 0] * 1.7 + np.sin(q[..., 1] * 1.3 + seed) * 1.6) * np.sin(q[..., 1] * 1.1 + q[..., 2] * 1.9 + np.sin(q[..., 0] * .9) * 1.4) + .5 * np.sin(q[..., 2] * 3.1 + q[..., 1] * 2.3 + seed) * np.sin(q[..., 0] * 2.9 - q[..., 1] * 1.7)) / 1.5

def cranium(p): return ell(p, (0, .165, .012), (.0865, .098, .106))
def face(p, mouth=False):
    s = p.copy(); s[..., 0] = np.abs(s[..., 0]); d = smin(cranium(p), ell(p, (0, .088, -.016), (.0685, .084, .084)), .045)
    d = smin(d, ell(p, (0, .031, -.060), (.033, .024, .030)), .04); d = smin(d, cap(s, (.054, .062, .004), (.022, .026, -.058), .017, .014), .035)  # chin and jaw line
    d = smin(d, ell(s, (.043, .086, -.062), (.026, .024, .027)), .03); d = smin(d, cap(s, (.012, .139, -.0945), (.052, .139, -.074), .010, .009), .022)  # cheeks, brow
    d = smax(d, -ell(s, (.0345, .1172, -.110), (.0245, .0150, .024)), .010)  # where the eyes sit
    d = smin(d, cap(p, (0, .128, -.097), (0, .094, -.1165), .0065, .0105), .014); d = smin(d, ell(s, (.0095, .0875, -.107), (.0085, .0075, .0095)), .008); d = smax(d, -ell(s, (.0062, .0815, -.1125), (.0032, .003, .005)), .003)  # nose
    if mouth: d = smin(d, path(s, [(0, .0585, -.1035), (.010, .0592, -.1025), (.0255, .0568, -.0925)], [.0030, .0032, .0014]), .004); d = smin(d, path(s, [(0, .0505, -.1025), (.010, .0508, -.101), (.0245, .0562, -.0925)], [.0040, .0038, .0012]), .004); d = smax(d, -cap(s, (0, .0546, -.1085), (.0255, .0572, -.0955), .0011, .0008), .002)  # lips
    else: d = smin(d, ell(p, (0, .054, -.090), (.024, .010, .0115)), .012)
    ear = smin(smax(ell(s, (.0935, .112, .006), (.0095, .030, .0195), rx(-.18)), -ell(s, (.1035, .115, .001), (.0105, .021, .0125), rx(-.18)), .004), ell(s, (.0945, .112, .009), (.005, .013, .006)), .004); d = smin(d, ear, .007)
    return smin(d, path(p, [(0, .06, .012), (0, -.03, .012), (0, -.085, .008)], [.050, .050, .058]), .032)
EYE, ER = A(.0345, .1170, -.0818), .0186
def lidline(s): return .1262 - (s[..., 0] - .0335) ** 2 * 26 + (s[..., 0] - .0345) * .05
def eyelid(p): s = p.copy(); s[..., 0] = np.abs(s[..., 0]); l = ln(s - EYE); return smax(np.abs(l - ER - .0008) - .0013, lidline(s) - s[..., 1], .001)
def lips(p):
    s = p.copy(); x = np.abs(s[..., 0]); up = .0616 - 5.5 * np.maximum(x - .007, 0) ** 2 * 3.2 - .0012 * np.exp(-(x / .003) ** 2) + .10 * np.maximum(x - .014, 0); lo = .0470 + 12 * x ** 2 + .03 * x
    return smax(face(p, True) - .0009, np.maximum(np.maximum(s[..., 1] - up, lo - s[..., 1]), np.maximum(x - .0262, s[..., 2] + .085)), .0006)
def hairline(p): z = p[..., 2]; return np.interp(z, [-.115, -.08, -.045, -.018, .02, .06, .12], [.205, .196, .168, .108, .118, .066, .036])
def strands(p, f, a): t = np.arctan2(p[..., 0], p[..., 2] - .01); return a * (np.sin(t * f + 3 * np.sin(p[..., 1] * 34) + p[..., 1] * 60) * .6 + np.sin(t * f * 2.3 + p[..., 1] * 95 + 2 * np.sin(t * 5)) * .4)
def hair(style, p):
    c = cranium(p)
    if style == 1:  # short, swept to one side
        d = c - .010; d = smin(d, cap(p, (-.045, .262, -.050), (.050, .272, -.040), .024, .030), .035); d = smin(d, cap(p, (-.030, .250, -.085), (.056, .258, -.078), .017, .023), .025); d = smin(d, ell(p, (-.030, .222, -.070), (.044, .030, .034)), .02); d = smin(d, ell(p, (.01, .235, .035), (.078, .046, .075)), .03); w = p[..., 0] * 160 + p[..., 2] * 70 + 4 * np.sin(p[..., 2] * 45); return smax(d + .0026 * np.sin(w) + .0012 * np.sin(w * 2.7 + 1), hairline(p) - p[..., 1], .006)
    if style == 2:  # tied back
        d = smax(c - .0085 + strands(p, 30, .0011), hairline(p) - p[..., 1], .006); q = p + A(1, 0, 0) * 0; tail = path(q, [(0, .222, .112), (0, .238, .150), (0, .205, .188), (.004, .130, .200), (.010, .050, .186), (.004, -.010, .165)], [.016, .030, .034, .032, .022, .004], .03); a = np.arctan2(p[..., 0], p[..., 2] - .17); return smin(d, tail + .0032 * np.sin(a * 7 + p[..., 1] * 40), .012)
    if style == 3:  # curls
        d = smax(c - .012, hairline(p) - p[..., 1], .01); n = 78
        for i in range(n):
            k = i + .5; ph, th = math.acos(1 - 1.42 * k / n), 2.39996 * k; v = A(math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th)); q = A(0, .160, .014) + v * A(.098, .108, .117)
            if q[1] < float(hairline(q[None])[0]) + .010: continue
            d = smin(d, ln(p - q) - (.0225 + .004 * math.sin(i * 5.1)), .006)
        return d + .0016 * np.sin(p[..., 0] * 330) * np.sin(p[..., 1] * 310) * np.sin(p[..., 2] * 320)
    if style == 4: return smax(c - .0032, hairline(p) - p[..., 1], .003)  # very short
def crown(p): return smax(smin(cranium(p) - .015, ell(p, (0, .222, .008), (.088, .070, .100)), .03) + .0008 * np.cos(np.arctan2(p[..., 0], p[..., 2] - .01) * 6) ** 16 * 1.6, .172 - p[..., 1] - .12 * np.maximum(p[..., 2], 0), .004)
def brim(p): q = p - A(0, .183, -.105); y = q[..., 1] + 9 * q[..., 0] ** 2 * .35 + (q[..., 2] + .02) * .12; r = np.sqrt((q[..., 0] / 1.06) ** 2 + (q[..., 2]) ** 2) - .083; return smax(smax(r, np.abs(y) - .0032, .003), p[..., 2] + .055 - .4 * np.abs(p[..., 0]) * 0, .004)

def arm(p):  # hangs from the shoulder: deltoid, upper arm, elbow, forearm, wrist
    d = join(.03, ell(p, (0, -.035, 0), (.050, .080, .054)), cap(p, (0, -.02, 0), (0, -.27, .004), .043, .034)); d = smin(d, ell(p, (0, -.155, -.017), (.032, .075, .030)), .025); d = smin(d, ell(p, (0, -.13, .020), (.031, .085, .028)), .025)
    d = smin(d, ell(p, (0, -.285, .012), (.030, .032, .030)), .02); d = smin(d, cap(p, (0, -.28, 0), (0, -.53, 0), .034, .0215), .03); d = smin(d, ell(p, (.010, -.345, -.006), (.030, .078, .031)), .025); d = smin(d, ell(p, (-.012, -.355, .002), (.027, .080, .030)), .025); return smax(smax(d, -.545 - p[..., 1], .008), p[..., 1] + .125, .01)
def leg(p, s):  # hangs from the hip
    d = cap(p, (0, .02, 0), (0, -.40, .0), .082, .050); d = smin(d, ell(p, (0, -.17, -.024), (.056, .16, .058)), .04); d = smin(d, ell(p, (0, -.20, .024), (.050, .15, .052)), .04); d = smin(d, ell(p, (0, -.417, -.018), (.034, .038, .034)), .025)
    d = smin(d, cap(p, (0, -.42, 0), (0, -.86, .004), .047, .0305), .03); d = smin(d, ell(p, (s * .016, -.535, .030), (.032, .090, .035)), .03); d = smin(d, ell(p, (-s * .014, -.525, .030), (.030, .082, .034)), .03); d = smin(d, ell(p, (0, -.83, .006), (.036, .022, .030)), .02); return smax(d, p[..., 1] + .06, .01)

def shirt(p):
    q = p - TOR; d = join(.07, ell(q, (0, .335, .002), (.166, .160, .116)), ell(q, (0, .13, .002), (.146, .220, .106)), ell(q, (0, -.07, .006), (.170, .160, .128))); d = smin(d, cap(q, (-.125, .432, .004), (.125, .432, .004), .058), .06); d = smin(d, cap(q, (0, .44, .006), (0, .50, .006), .078, .062), .04)
    for s in (1, -1):
        u = (p - SH[s]) @ ARM[s]; d = smin(d, smax(cap(u, (-s * .02, .0, 0), (0, -.19, 0), .066, .069), -.165 - u[..., 1], .006), .045)
    fold = noise(q * A(1, .55, 1), 26) * .0034 * (.35 + step(np.abs(q[..., 0]), .05, .16)) + noise(q * A(.6, 1.6, .8), 17, 2.) * .0030 * step(q[..., 1], .22, -.02); d = d + fold * (1 - .85 * step(np.abs(q[..., 0]), .22, .29)) * (.15 + .85 * step(q[..., 1], .46, .38))
    d = smax(d, -.088 - q[..., 1] + .006 * np.sin(q[..., 0] * 22), .005); d = smax(d, -(smax(ell(q, (0, -.18, .004), (.160, .150, .120)), -9 + 0 * d, .01)), .004)
    for s in (1, -1): u = (p - SH[s]) @ ARM[s]; d = smax(d, -cap(u, (0, -.150, 0), (0, -.24, 0), .0535, .0575), .004)
    return smax(d, -cap(q, (0, .50, -.012), (0, .66, -.02), .0625, .085), .004)
def collar(p): q = p - TOR; a = np.arctan2(q[..., 0], q[..., 2] - .004); y = .4985 - .020 * np.cos(a) * -1 - .008; r = np.sqrt(q[..., 0] ** 2 + (q[..., 2] - .002) ** 2); return np.sqrt((r - .0655) ** 2 + ((q[..., 1] - y) * .62) ** 2) - .0075
def shorts(p):
    q = p - HIP; d = join(.05, ell(q, (0, .0, .006), (.152, .125, .114)), ell(q, (0, -.05, .022), (.140, .095, .112))); s = p.copy(); s[..., 0] = np.abs(s[..., 0]); u = s - LEG[1]; d = smin(d, cap(u, (.006, -.02, .002), (.012, -.335, .0), .098, .103), .045); d = d + noise(p * A(1, .5, 1), 24, 4.) * .0032 * step(q[..., 1], -.02, -.2)
    d = smax(d, .011 - np.abs(q[..., 0]) - np.maximum(0, q[..., 1] + .125) * 1.2, .012); d = d + .014 * step(q[..., 1], -.075, -.02); d = smax(d, -.300 - u[..., 1] + .010 * np.cos(u[..., 0] * 18), .005); d = smax(d, q[..., 1] - .055, .01); return smax(d, -cap(u, (.010, -.24, 0), (.012, -.42, 0), .088, .097), .004)
def sock(p): u = p; return smax(smax(smin(cap(u, (0, -.60, .010), (0, -.86, .004), .049, .0345), ell(u, (0, -.83, .006), (.040, .026, .034)), .02) + .0007 * np.sin(np.arctan2(u[..., 0], u[..., 2]) * 26), u[..., 1] + .675, .004), -.88 - u[..., 1], .004)
def foot2(p, grow): # the outline of the sole: distance in x, z
    x, z = p[..., 0], p[..., 2]; t = np.clip((z + .165) / .235, 0, 1); w = np.interp(t, [0, .12, .3, .55, .78, 1], [.030, .042, .0475, .038, .0355, .030]) + grow; zc = np.clip(z, -.165 + .034, .070 - .032); return np.sqrt((np.maximum(np.abs(x) - w * .35, 0) / .65) ** 2 + (z - zc) ** 2) - w * 1.0
def sole(p): d = smax(foot2(p, .0035), np.abs(p[..., 1] + .063 - .010 * step(p[..., 2], -.10, -.17)) - .0135 - .003 * step(p[..., 2], 0, .06), .006); return smax(d, -(np.abs(p[..., 1] + .0585) - .0012 + np.maximum(0, -(foot2(p, .0035) + .004)) * 2), .001)
def shoe(p):
    d = join(.03, ell(p, (0, -.047, -.112), (.043, .036, .058)), ell(p, (0, -.034, -.055), (.0425, .045, .070)), ell(p, (0, -.020, .010), (.038, .060, .058)), ell(p, (0, .004, .018), (.037, .040, .043))); d = smin(d, cap(p, (0, .012, -.036), (0, .036, -.020), .013, .012), .012); d = smax(d, -.058 - p[..., 1], .005); return smax(d, -cap(p, (0, .022, .012), (0, .09, .012), .026, .034), .006)
def laces(p): return np.minimum.reduce([path(p, [(-.021, -.004 - i * .0085, z), (0, .0075 - i * .0088, z - .001), (.021, -.004 - i * .0085, z)], [.0026, .0029, .0026], .002) for i, z in enumerate((-.034, -.049, -.064, -.079))])
def swoop(p): d = shoe(p) - .0016; line = np.abs(p[..., 1] + .030 - .35 * (p[..., 2] + .02) - 3.2 * (p[..., 2] + .02) ** 2) - .0065 + .05 * np.maximum(-p[..., 2] - .05, 0); return smax(smax(d, line, .001), np.maximum(p[..., 2] - .045, -.085 - p[..., 2]), .002)

def grip(p):  # a fist round the handle (along y)
    d = join(.018, ell(p, (.020, -.001, .012), (.017, .042, .027)), ell(p, (.012, .004, .026), (.022, .036, .013)))
    for i in range(4):
        y = .031 - i * .0205; pts = [(.027 * math.cos(a) + .002, y + .004 * k / 6, -.0285 * math.sin(a) + .002) for k, a in enumerate((-.45, .25, .95, 1.65, 2.35, 3.0, 3.5))]; d = smin(d, path(p, pts, [.0085, .0108, .0098, .0106, .0092, .0092, .0072], .004), .0045)
    d = smin(d, path(p, [(.022, .020, .024), (.002, .040, .029), (-.018, .046, .016), (-.026, .044, -.004)], [.0135, .0122, .0112, .0085], .006), .010); return smin(d, path(p, [(.018, -.006, .018), (.034, -.030, .042), (.050, -.058, .067)], [.024, .023, .0215], .02), .02)
def openhand(p):
    d = join(.02, ell(p, (0, -.045, 0), (.037, .044, .0145)), ell(p, (0, -.010, .001), (.026, .030, .018)), cap(p, (0, -.01, 0), (0, .02, 0), .021, .022)); d = smin(d, ell(p, (-.022, -.035, -.007), (.014, .026, .012)), .014)
    for i in range(4): x, n = -.029 + i * .0192, (.058, .070, .066, .052)[i]; d = smin(d, path(p, [(x, -.074, 0), (x * 1.06, -.082 - n * .42, -.006), (x * 1.09, -.082 - n * .74, -.014), (x * 1.1, -.082 - n, -.025)], [.0105, .0092, .0088, .0068], .004), .006)
    return smin(d, path(p, [(-.026, -.028, -.005), (-.050, -.054, -.014), (-.060, -.084, -.022)], [.0145, .0112, .0082], .006), .010)

def player():
    clear(); PARTS.clear(); F = frames(); H = lambda f: (lambda p: f(p - HEAD))
    sculpt("Head", H(face), HEAD - A(.115, .105, .135), HEAD + A(.115, .28, .135), .0040, 5400, SKIN, lambda p: (1, 2, step(p[:, 1] - HEAD[1], -.06, .02)), blush=lambda p: np.maximum(0, 1 - ln((np.abs(p - HEAD) * A(1, 1, 1) - A(.046, .083, .075)) / A(.034, .024, .05))) + np.maximum(0, 1 - ln((p - HEAD - A(0, .088, -.118)) / A(.02, .016, .02))) * .6)
    sculpt("Head", H(lips), HEAD - A(.03, -.035, .125), HEAD + A(.03, .07, -.08), .0011, 900, LIP, rigid(2))
    half = lambda f: (lambda p: f(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))); lo, hi = HEAD - A(.06, -.09, .11), HEAD + A(.06, .145, -.055)
    sculpt("Lids", H(eyelid), lo, hi, .0014, 900, SKIN, rigid(2)); look = lambda s: np.sqrt((s[..., 0] - .0328) ** 2 + (s[..., 1] - .1172) ** 2); disc = lambda r, up: half(lambda s: smax(smax(ln(s - EYE) - ER - up, look(s) - r, .0002), s[..., 2] - EYE[2], .0002))
    sculpt("Eyes", H(half(lambda s: smax(ln(s - EYE) - ER, s[..., 2] - EYE[2] - .004, .001))), lo, hi, .0022, 700, WHITE, rigid(2)); sculpt("Eyes", H(disc(.0094, .0003)), lo, hi, .0010, 260, IRIS, rigid(2)); sculpt("Eyes", H(disc(.0048, .0006)), lo, hi, .0008, 160, DARK, rigid(2)); sculpt("Eyes", H(half(lambda s: ln((s - EYE - A(.0012, .0040, -.0184)) / 1.0) - .0014)), lo, hi, .0008, 60, WHITE, rigid(2))
    brow = half(lambda s: path(s, [(.0135, .1455, -.1075), (.024, .1500, -.1050), (.038, .1520, -.0995), (.056, .1465, -.0860)], [.0036, .0043, .0038, .0016], .004)); sculpt("Brows", H(brow), HEAD - A(.07, -.125, .125), HEAD + A(.07, .165, -.07), .0015, 420, HAIR, rigid(2))
    lash = half(lambda s: smax(np.abs(ln(s - EYE) - ER - .0014) - .0012, np.abs(s[..., 1] - lidline(s) + .0002) - .0011 - .0007 * step(s[..., 0], .036, .05), .0004)); sculpt("Lashes", H(lash), lo, hi, .0009, 520, DARK, rigid(2))
    for k, tr in ((1, 2600), (2, 2800), (3, 4200), (4, 900)): sculpt(f"Hair{k}", H(lambda p, k=k: hair(k, p)), HEAD - A(.14, .04, .14), HEAD + A(.14, .32, .25), .0046 if k != 4 else .004, tr, HAIR, rigid(2))
    band = lambda p: (lambda y: smax(np.abs(cranium(p) - .0055) - .0035, np.abs(y) - .013, .002))(p[..., 1] - .190 + .10 * (p[..., 2] - .01)); sculpt("Hair4", H(band), HEAD - A(.12, -.12, .13), HEAD + A(.12, .24, .14), .004, 700, TRIM, rigid(2))
    tie = lambda p: cap(p, (0, .224, .118), (0, .229, .132), .0225); sculpt("Hair2", H(tie), HEAD - A(.04, -.17, -.07), HEAD + A(.04, .27, .17), .004, 200, TRIM, rigid(2))
    sculpt("Cap", H(lambda p: smin(crown(p), ln(p - A(0, .291, .006)) - .006, .002)), HEAD - A(.13, -.14, .13), HEAD + A(.13, .32, .15), .0045, 1500, TRIM, rigid(2)); sculpt("Cap", H(brim), HEAD - A(.12, -.12, .21), HEAD + A(.12, .22, -.03), .003, 700, ACCENT, rigid(2))
    def sw(p):  # shirt: body, or the upper arm on that side, blended across the shoulder
        a, w = np.full(len(p), 3), np.zeros(len(p))
        for s, i in ((1, 3), (-1, 6)): u = (p - SH[s]) @ ARM[s]; k = step(u[:, 1] + .35 * -s * u[:, 0], .045, -.085) * step(p[:, 0] * s, .10, .19) * (1 - step(-s * u[:, 0], .072, .150)); a = np.where(p[:, 0] * s > 0, i, a); w = np.where(p[:, 0] * s > 0, k, w)
        return 1, a, w
    sculpt("Shirt", shirt, TOR - A(.43, .11, .16), TOR + A(.43, .54, .16), .0066, 6200, SHIRT, sw); sculpt("Shirt", collar, TOR - A(.09, -.44, .09), TOR + A(.09, .54, .09), .0036, 700, TRIM, rigid(1))
    def hw(p): r = p[:, 0] > 0; return 0, np.where(r, 9, 12), step(p[:, 1], .885, .70) * step(np.abs(p[:, 0]), -.03, .012)
    sculpt("Shorts", shorts, HIP - A(.23, .37, .15), HIP + A(.23, .07, .16), .0066, 3000, SHORTS, hw)
    for s, i, n in ((1, 3, "R"), (-1, 6, "L")):
        f = lambda p, s=s: arm((p - SH[s]) @ ARM[s] * A(s, 1, 1)); m = SH[s] + ARM[s] @ A(0, -.27, 0); sculpt("Arm" + n, f, m - A(.26, .26, .08), m + A(.26, .28, .08), .0055, 1300, SKIN, lambda p, s=s, i=i: (i, i + 1, step(((p - SH[s]) @ ARM[s])[:, 1], -.235, -.325)))
        g = lambda p, s=s: (lambda u: smax(np.sqrt(u[..., 0] ** 2 + (u[..., 2] * 1.12) ** 2) - .0315 + .0008 * np.cos(u[..., 1] * 900) - .003 * step(np.abs(u[..., 1] + .475), .03, .02), np.abs(u[..., 1] + .475) - .029, .004))((p - SH[s]) @ ARM[s]); m = SH[s] + ARM[s] @ A(0, -.475, 0); sculpt("Band" + n, g, m - .055, m + .055, .0042, 420, TRIM, rigid(i + 1))
        o = F[i + 2]; h = grip if s == 1 else openhand; sculpt("Hand" + n, lambda p, o=o, h=h: h((p - A(*o[1])) @ o[0].astype(np.float32)), o[1] - A(.13, .15, .13), o[1] + A(.13, .12, .13), .0036, 1700, SKIN, rigid(i + 2))
    for s, i, n in ((1, 9, "R"), (-1, 12, "L")):
        o = LEG[s]; kw = lambda p, o=o, i=i: (i, i + 1, step(p[:, 1] - o[1], -.365, -.47)); sculpt("Leg" + n, lambda p, o=o, s=s: leg(p - o, s), o - A(.1, .9, .1), o + A(.1, -.05, .1), .0062, 1500, SKIN, kw); sculpt("Sock" + n, lambda p, o=o: sock(p - o), o - A(.07, .9, .07), o + A(.07, -.66, .07), .0046, 520, SOCK, rigid(i + 1))
        a = o + A(0, -.84, 0); at = lambda f, a=a: (lambda p: f(p - a)); sculpt("Shoe" + n, at(shoe), a - A(.07, .07, .19), a + A(.07, .07, .09), .0046, 1100, SHOE, rigid(i + 2)); sculpt("Shoe" + n, at(sole), a - A(.07, .09, .19), a + A(.07, -.03, .09), .0036, 800, SOLE, rigid(i + 2)); sculpt("Shoe" + n, at(laces), a - A(.04, .05, .1), a + A(.04, .02, -.02), .002, 420, TRIM, rigid(i + 2)); sculpt("Shoe" + n, at(swoop), a - A(.07, .07, .11), a + A(.07, .02, .07), .003, 420, ACCENT, rigid(i + 2))
    # soft shadows where parts meet, baked by Cycles
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 24; w = bpy.data.worlds.new("W"); s.world = w; w.light_settings.distance = .16; alt = ("Hair1", "Hair2", "Hair3", "Hair4", "Cap")
    for q in PARTS:
        me = q["ob"].data; c = me.color_attributes.new("Light", "FLOAT_COLOR", "CORNER"); me.color_attributes.active_color = c
        for r in PARTS: r["ob"].hide_render = r["name"] in alt and r["name"] != q["name"]; r["ob"].select_set(r is q)
        bpy.context.view_layer.objects.active = q["ob"]; bpy.ops.object.bake(type="AO", target="VERTEX_COLORS"); v = np.empty(len(me.loops) * 4, np.float32); me.color_attributes["Light"].data.foreach_get("color", v); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); ao = np.bincount(li, v.reshape(-1, 4)[:, 0], len(me.vertices)) / np.maximum(np.bincount(li, minlength=len(me.vertices)), 1); q["ao"] = np.clip(ao, 0, 1)
    say("shadows baked"); out, total = [], 0
    for q in PARTS:
        P, sc = q["P"], float(np.abs(q["P"]).max()) / 32767; total += len(q["T"]); assert len(q["T"]) <= 20000
        out.append(dict(name=q["name"], n=len(P), scale=sc, pos=b64(np.round(P / sc).astype(np.int16)), nor=b64(np.round(q["N"] * 127).astype(np.int8)), info=b64(np.stack([q["kind"], np.round(q["ao"] * 255).astype(np.uint8), np.round(np.clip(q["blush"], 0, 1) * 255).astype(np.uint8), np.round(q["w"] * 255).astype(np.uint8)], 1).astype(np.uint8)), bones=b64(np.stack([q["a"], q["b"]], 1).astype(np.uint8)), index=b64(q["T"].astype(np.uint16))))
    rest = [dict(q=[[round(float(x), 6) for x in r] for r in R], p=[round(float(x), 6) for x in t]) for R, t in F]
    text = json.dumps(dict(parts=out, rest=rest), separators=(",", ":")).replace("},{", "},\n{"); open(os.path.join(WEB, "models", "people.json"), "w").write(text); say("people.json", len(text) // 1024, "KB", total, "triangles with every hairstyle")
    if "look" in sys.argv: still()

def still():
    dye = {SKIN: (.80, .52, .36), SHIRT: (.05, .30, .62), TRIM: (.9, .9, .9), SHORTS: (.03, .06, .13), SOCK: (.92, .92, .92), SHOE: (.9, .9, .9), SOLE: (.7, .95, .1), HAIR: (.09, .045, .025), DARK: (.01, .01, .01), WHITE: (.95, .95, .95), LIP: (.62, .28, .22), ACCENT: (.9, .2, .06), IRIS: (.16, .08, .03)}
    ms = {k: bpy.data.materials.new(str(k)) for k in dye}
    for k, m in ms.items(): m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*dye[k], 1); b.inputs["Roughness"].default_value = .15 if k in (WHITE, DARK, IRIS) else .5 if k == SKIN else .8; b.inputs["Subsurface Weight"].default_value = .15 if k in (SKIN, LIP) else 0; b.inputs["Subsurface Radius"].default_value = (.02, .008, .004)
    for q in PARTS:
        me = q["ob"].data; me.materials.clear(); ks = sorted(set(q["kind"].tolist())); [me.materials.append(ms[k]) for k in ks]; q["ob"].hide_render = q["name"] in ("Hair2", "Hair3", "Hair4", "Cap")
        for p in me.polygons: p.use_smooth = True; kk = [int(q["kind"][v]) for v in p.vertices]; p.material_index = ks.index(max(set(kk), key=kk.count))
        me.normals_split_custom_set_from_vertices([tuple(B(n)) for n in q["N"].tolist()])
    s = bpy.context.scene; bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, -.052)); w = s.world; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.7, .8, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .6; l = bpy.data.lights.new("s", "SUN"); l.energy = 3; l.angle = .1; lo = bpy.data.objects.new("s", l); lo.rotation_euler = (math.radians(-45), math.radians(-25), 0); bpy.context.collection.objects.link(lo)
    s.cycles.use_denoising = True; s.cycles.samples = 12; s.render.resolution_x, s.render.resolution_y = 520, 720; s.view_settings.view_transform = "AgX"; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(co); s.camera = co
    for n, at, to, lens in (("body", (1.3, 1.35, -2.9), (.05, .92, 0), 46), ("face", (.33, 1.72, -.72), (0, 1.63, 0), 62), ("back", (-1.2, 1.4, 2.9), (0, .95, 0), 46)): co.location = B(at); c.lens = lens; co.rotation_euler = (B(to) - co.location).to_track_quat("-Z", "Y").to_euler(); s.render.filepath = os.path.join(SCRATCH, f"person_{n}.png"); bpy.ops.render.render(write_still=True)

def fan():
    """crowd: one smooth person each, in three moods; dye: 0 skin, 1 clothes, 2 legs, 3 hair, 4 shoes. Arms carry a mark so the page can raise them"""
    clear(); PARTS.clear(); out = []
    def body(pose):
        sit = pose != 2; hipy = .46 if sit else .90; T0 = A(0, hipy, 0); lean = -.10 if pose == 1 else .02
        def tr(p): q = p - T0; return q @ rx(lean)
        def torso(p): q = tr(p); return join(.06, ell(q, (0, .38, 0), (.175, .15, .115)), ell(q, (0, .13, 0), (.15, .20, .115)), cap(q, (-.13, .45, 0), (.13, .45, 0), .055))
        def legs(p):
            s = p.copy(); s[..., 0] = np.abs(s[..., 0])
            return join(.04, ell(p, (0, hipy + .02, 0), (.16, .10, .13)), cap(s, (.09, hipy, 0), (.11, hipy + .01, -.42), .078, .058), cap(s, (.11, hipy, -.42), (.11, .06, -.38), .056, .042)) if sit else join(.04, ell(p, (0, hipy + .02, 0), (.16, .11, .12)), cap(s, (.09, hipy, 0), (.11, .06, 0), .078, .045))
        def feet(p): s = p.copy(); s[..., 0] = np.abs(s[..., 0]); z = -.40 if sit else -.02; return smax(cap(s, (.11, .045, z + .02), (.12, .035, z - .13), .048, .042), -s[..., 1], .01)
        def arms(p, hand):
            s = tr(p); s[..., 0] = np.abs(s[..., 0]); e, w = ((.27, .20, -.02), (.10, .10, -.27)) if pose == 0 else ((.30, .22, -.10), (.06, .30, -.30)) if pose == 1 else ((.36, .62, -.03), (.30, .88, -.05))
            return ell(s, (w[0], w[1], w[2] - .03), (.036, .040, .05)) if hand else join(.03, cap(s, (.19, .43, 0), e, .058, .046), cap(s, e, w, .044, .032))
        def head(p): q = tr(p); return join(.03, ell(q, (0, .69, -.01), (.082, .108, .098)), ell(q, (0, .63, -.045), (.045, .05, .05)), cap(q, (0, .45, 0), (0, .62, 0), .05), ell(q, (0, .675, -.112), (.014, .02, .016)))
        def hair(p): q = tr(p); return smax(ell(q, (0, .705, .004), (.094, .112, .108)) + .004 * np.sin(q[..., 0] * 70) * np.sin(q[..., 1] * 60), .72 - .55 * (q[..., 2] + .055) - q[..., 1], .01)
        lo, hi = A(-.5, 0, -.62), A(.5, 1.95, .25); armband = lambda p: (1, 1, 1.0)
        for f, t, k, b in ((torso, 110, 1, rigid(0)), (legs, 110, 2, rigid(0)), (feet, 28, 4, rigid(0)), (lambda p: arms(p, 0), 84, 1, armband), (lambda p: arms(p, 1), 32, 0, armband), (head, 86, 0, rigid(0)), (hair, 60, 3, rigid(0))): sculpt(f"Fan{pose}", f, lo, hi, .024 if f in (torso, legs) else .017, t, k, b)
    for pose in range(3): body(pose)
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 24; w = bpy.data.worlds.new("W"); s.world = w; w.light_settings.distance = .5; meshes = []
    for q in PARTS:
        me = q["ob"].data; c = me.color_attributes.new("Light", "FLOAT_COLOR", "CORNER"); me.color_attributes.active_color = c
        for r in PARTS: r["ob"].hide_render = r["name"] != q["name"]; r["ob"].select_set(r is q)
        bpy.context.view_layer.objects.active = q["ob"]; bpy.ops.object.bake(type="AO", target="VERTEX_COLORS"); v = np.empty(len(me.loops) * 4, np.float32); me.color_attributes["Light"].data.foreach_get("color", v); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); q["ao"] = np.clip(np.bincount(li, v.reshape(-1, 4)[:, 0], len(me.vertices)) / np.maximum(np.bincount(li, minlength=len(me.vertices)), 1), 0, 1)
    for pose in range(3):
        qs = [q for q in PARTS if q["name"] == f"Fan{pose}"]; base, I = 0, []
        for q in qs: I.append(q["T"] + base); base += len(q["P"])
        P = np.concatenate([q["P"] for q in qs]); sc = float(np.abs(P).max()) / 32767; I = np.concatenate(I); say(f"fan {pose}", len(I), "triangles")
        meshes.append(dict(name=f"Fan{pose}", n=len(P), scale=sc, pos=b64(np.round(P / sc).astype(np.int16)), nor=b64(np.round(np.concatenate([q["N"] for q in qs]) * 127).astype(np.int8)), info=b64(np.concatenate([np.stack([q["kind"], np.round(q["ao"] * 255).astype(np.uint8), np.round(q["w"] * 255).astype(np.uint8), 0 * q["kind"]], 1) for q in qs]).astype(np.uint8)), index=b64(I.astype(np.uint16))))
    open(os.path.join(WEB, "models", "crowd.json"), "w").write(json.dumps(dict(parts=meshes), separators=(",", ":")))

if __name__ == "__main__":
    if "fan" in sys.argv: fan()
    if "player" in sys.argv: player()
