"""Fits real motion capture to Kitefall's skeleton and writes js/motion.js.

Source: Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu),
free to use, BVH conversion by B. Hahne, from github.com/una-dinosauria/cmu-mocap.
Run:  python3 tools/motion.py /path/to/cmu-mocap/data
"""
import numpy as np, sys, os, re, json, base64
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 30
# our bone : (source joint, parent)
MAP = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Spine1', 'neck': 'Neck1', 'head': 'Head', 'uaL': 'LeftArm', 'faL': 'LeftForeArm', 'haL': 'LeftHand', 'uaR': 'RightArm', 'faR': 'RightForeArm', 'haR': 'RightHand', 'thL': 'LeftUpLeg', 'shL': 'LeftLeg', 'ftL': 'LeftFoot', 'thR': 'RightUpLeg', 'shR': 'RightLeg', 'ftR': 'RightFoot'}
J = {m[0]: (m[1] if m[1] != 'null' else None, *[float(x) for x in m[2:]]) for m in re.findall(r"(\w+): \[(?:'(\w+)'|null), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]", open(HERE + '/../js/bones.js').read())}
J['hips'] = (None, 0, .98, 0)
B = list(MAP)

# name: clip, start, end (s), kind, hit time, options. Kinds: cycle, hold (loops), shot (on the ground), air
CLIPS = {
 'walk': ('104_02', 1.0, 5.5, 'cycle'), 'walkB': ('35_01', .2, 2.9, 'cycle'), 'walkC': ('07_01', .2, 2.4, 'cycle'), 'jog': ('16_35', 0, 1.35, 'cycle'), 'run': ('09_01', 0, 1.24, 'cycle'),
 'idle': ('40_10', 2, 50, 'hold', 6.0), 'idleB': ('137_15', 2, 40, 'hold', 4.0), 'guard': ('14_02', 0.1, 12, 'hold', 1.6),
 'jab': ('13_17', 9.55, 10.45, 'shot', 9.97, 'haL'), 'cross': ('13_17', 1.62, 2.62, 'shot', 2.08, 'haR'), 'lunge': ('13_17', 8.45, 9.45, 'shot', 8.93, 'haR'), 'upper': ('13_17', 10.55, 11.6, 'shot', 11.03, 'haR'), 'hook': ('14_01', 19.05, 20.0, 'shot', 19.45, 'haR'),
 'highkick': ('113_13', 7.7, 9.1, 'shot', 8.25, 'ftR'), 'spinkick': ('88_06', .3, 1.25, 'shot', .58, 'ftR'), 'jumpkick': ('90_05', 1.95, 2.95, 'shot', 2.29, 'ftR'), 'sidekick': ('75_16', 1.62, 2.45, 'shot', 2.0, 'ftR'),
 'roll': ('128_10', .45, 1.95, 'shot'), 'rollrun': ('127_23', .42, 1.9, 'shot'), 'land': ('86_01', 8.62, 9.75, 'shot'), 'leap': ('127_25', .38, 1.2, 'air'),
 'backflip': ('87_03', 1.13, 1.56, 'air'), 'sideflip': ('90_08', 1.62, 2.06, 'air'), 'twist': ('85_02', 3.98, 4.95, 'air'), 'butterfly': ('87_01', 1.74, 2.62, 'air'),
 'knock': ('90_18', .55, 1.45, 'shot'), 'getup': ('90_33', 3.85, 5.0, 'shot'), 'stagger': ('22_12', .05, .95, 'shot'),
}

def load(c):
    txt = open(f"{SRC}/{int(c.split('_')[0]):03d}/{c}.bvh").read().split('MOTION'); names, par, off, ch, st, cur = [], [], [], [], [], -1
    for l in txt[0].splitlines():
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); cur = len(names) - 1; off.append(None); ch.append([])
        elif w[0] == 'End': cur = -2
        elif w[0] == '{': st.append(cur)
        elif w[0] == '}': st.pop()
        elif w[0] == 'OFFSET' and cur >= 0: off[cur] = [float(x) for x in w[1:]]
        elif w[0] == 'CHANNELS': ch[cur] = w[2:]
    rows = [l for l in txt[1].split('\n')[3:] if l.strip()]; rows = [rows[0]] + rows[1::4]
    M = np.array([[float(x) for x in l.split()] for l in rows]); n = len(M); i = 0
    G = np.zeros((n, len(names), 3, 3)); T = np.zeros((n, len(names), 3))
    for j in range(len(names)):
        r = np.tile(np.eye(3), (n, 1, 1)); t = np.tile(np.array(off[j]), (n, 1))
        for c_ in ch[j]:
            v = M[:, i]; i += 1; a = 'XYZ'.index(c_[0])
            if 'pos' in c_: t[:, a] = v if j == 0 else v + t[:, a]; continue
            v = np.radians(v); q = np.tile(np.eye(3), (n, 1, 1)); b, d = (a + 1) % 3, (a + 2) % 3
            q[:, b, b] = q[:, d, d] = np.cos(v); q[:, b, d] = -np.sin(v); q[:, d, b] = np.sin(v); r = r @ q
        if par[j] < 0: G[:, j] = r; T[:, j] = t
        else: p = par[j]; G[:, j] = G[:, p] @ r; T[:, j] = T[:, p] + np.einsum('nij,nj->ni', G[:, p], t)
    D = np.stack([G[1:, names.index(MAP[b])] @ G[0, names.index(MAP[b])].T for b in B], 1)  # turn away from the T-pose, in world space
    P = np.stack([T[1:, names.index(MAP[b])] for b in B], 1); toe = np.stack([T[1:, names.index(k)] for k in ('LeftToeBase', 'RightToeBase')], 1)
    k = .98 / (T[0, 0, 1] - T[0, names.index('LeftFoot'), 1] + .09 / .0564)
    return D, P * k, toe * k

def quat(R):
    q = np.zeros((len(R), 4))
    for i, m in enumerate(R):
        t = np.trace(m)
        if t > 0: s = np.sqrt(t + 1) * 2; v = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
        else:
            a = int(np.argmax(np.diag(m))); b, c = (a + 1) % 3, (a + 2) % 3; s = np.sqrt(max(1e-9, 1 + m[a, a] - m[b, b] - m[c, c])) * 2
            v = [0] * 4; v[a] = s / 4; v[b] = (m[b, a] + m[a, b]) / s; v[c] = (m[c, a] + m[a, c]) / s; v[3] = (m[c, b] - m[b, c]) / s
        q[i] = np.array(v) / np.linalg.norm(v)
        if i and q[i] @ q[i - 1] < 0: q[i] = -q[i]
    return q
def yawm(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

def ours(D):  # joint and sole heights of OUR body in this pose, hips at the origin
    n = len(D); P = {'hips': np.zeros((n, 3))}
    for b in B[1:]: p = J[b][0]; o = np.array(J[b][1:]) - np.array(J[p][1:]); P[b] = P[p] + D[:, B.index(p)] @ o
    low = []
    for s in 'LR':
        f = D[:, B.index('ft' + s)]; low += [(P['ft' + s] + f @ np.array([0, -.09, -.06]))[:, 1], (P['ft' + s] + f @ np.array([0, -.09, .17]))[:, 1]]
    return P, np.min(low, 0)

blob, meta, o = [], {}, 0
cache = {}
for name, spec in CLIPS.items():
    c, t0, t1, kind, *ex = spec; D, P, toe = cache.get(c) or cache.setdefault(c, load(c)); a, b = int(t0 * FPS), min(len(D) - 1, int(t1 * FPS)); info = {}
    if kind == 'hold':  # find the calmest stretch whose ends match
        L = int(ex[0] * FPS); best = (1e9, a)
        F = D.reshape(len(D), -1); mv = np.linalg.norm(np.diff(P[:, B.index('ftL')], axis=0), axis=1) + np.linalg.norm(np.diff(P[:, B.index('ftR')], axis=0), axis=1); hv = np.linalg.norm(np.diff(P[:, B.index('haL')], axis=0), axis=1) + np.linalg.norm(np.diff(P[:, B.index('haR')], axis=0), axis=1)
        for s in range(a, b - L, 2):
            w = np.linalg.norm(F[s] - F[s + L]) + 6 * mv[s:s + L].sum() * (.35 if name == 'guard' else 1) + hv[s:s + L].sum() * (1.2 if name != 'guard' else .15)
            w += 14 * np.ptp(P[s:s + L, 0, 1])
            if w < best[0]: best = (w, s)
        a, b = best[1], best[1] + L; print(name, 'picked', round(a / FPS, 2), 'score', round(best[0], 2))
    if kind == 'cycle':
        v = P[b, 0] - P[a, 0]; v[1] = 0; v /= np.linalg.norm(v); best = None
        for ft in ('ftL', 'ftR'):
            f = ((P[:, B.index(ft)] - P[:, 0]) @ v)[a:b]; pk = [i for i in range(1, len(f) - 1) if f[i] >= f[i - 1] and f[i] > f[i + 1] and f[i] > .55 * f.max()]; pk = [q for i, q in enumerate(pk) if i == 0 or q - pk[i - 1] > 8]
            for u, w in zip(pk, pk[1:]):
                e = np.linalg.norm(D[a + u] - D[a + w])
                if best is None or e < best[0]: best = (e, a + u, a + w)
        assert best, name; a, b = best[1:]; info['dist'] = round(float(np.linalg.norm((P[b, 0] - P[a, 0]) * [1, 0, 1])), 3)
    d, p, tt = D[a:b + 1].copy(), P[a:b + 1].copy(), toe[a:b + 1]
    # face +z
    if kind == 'cycle': w = p[-1, 0] - p[0, 0]
    elif len(ex) > 1: h = int(ex[0] * FPS) - a; w = p[h, B.index(ex[1])] - p[h, 0]; info['hit'] = round(h / FPS, 3)
    elif name in ('roll', 'rollrun', 'leap'): w = p[-1, 0] - p[0, 0]
    else: w = d[:, 0][0 if kind == 'air' else len(d) // 2] @ np.array([0, 0, 1.])
    Y = yawm(-np.arctan2(w[0], w[2])); d = Y @ d; p = p @ Y.T
    if name in ('knock',): pass
    # hips height: same clearance under the lowest foot as the performer had
    _, low = ours(d); floor = np.percentile(np.minimum(P[:, B.index('ftL'), 1], P[:, B.index('ftR'), 1]), 3)
    n = len(d); src = np.minimum(np.minimum(p[:, B.index('ftL'), 1], p[:, B.index('ftR'), 1]) - floor, np.inf)
    off = np.zeros((n, 3))
    if kind != 'air':
        lift = np.where(src < .07, 0, src - .07) if name not in ('roll', 'rollrun', 'knock', 'getup') else None
        off[:, 1] = (-low + lift - .98) if lift is not None else p[:, 0, 1] / 1.0 - .98
        if lift is not None: k = np.array([.25, .5, .25]); e = np.pad(off[:, 1], 1, mode='edge'); off[:, 1] = np.convolve(e, k, 'valid')
        if name in ('knock',): off[:, 1] = np.maximum(off[:, 1], -.86)
    if kind in ('cycle', 'hold'):  # sway around the straight line, ends eased together
        x = p[:, 0] - (p[0, 0] + (p[-1, 0] - p[0, 0]) * np.linspace(0, 1, n)[:, None]); off[:, 0] = x[:, 0] - x[:, 0].mean(); off[:, 2] = (x[:, 2] - x[:, 2].mean()) * .5
    loc = []
    for i, bn in enumerate(B): pa = J[bn][0]; loc.append(quat(d[:, i] if pa is None else np.transpose(d[:, B.index(pa)], (0, 2, 1)) @ d[:, i]))
    Q = np.stack(loc, 1)
    if kind in ('cycle', 'hold'):
        m = min(n // 3, 5 if kind == 'cycle' else 12)
        for i in range(m):  # last frames drift into the first
            w = (i + 1) / m * .5; e = n - m + i
            for X in (Q,):
                tgt = X[0] * np.sign(np.sum(X[0] * X[e], 1))[:, None]; X[e] = X[e] * (1 - 2 * w) + tgt * 2 * w; X[e] /= np.linalg.norm(X[e], axis=1)[:, None]
            off[e] = off[e] * (1 - 2 * w) + off[0] * 2 * w
        Q = Q[:-1]; off = off[:-1]; n -= 1
        if kind == 'cycle': r = int(np.argmax((p[:-1, B.index('ftL')] - p[:-1, 0])[:, 2])); Q = np.roll(Q, -r, 0); off = np.roll(off, -r, 0)  # every cycle starts as the left foot lands
    A = np.concatenate([Q.reshape(n, -1) * 32767, off * 16000], 1).round().clip(-32767, 32767).astype('<i2'); blob.append(A.tobytes())
    meta[name] = dict(at=o, n=n, loop=int(kind in ('cycle', 'hold')), **info); o += A.size
    print(f"{name:10s} {c} {n:4d}f {info} y {off[:,1].min():.2f}..{off[:,1].max():.2f}")
raw = b''.join(blob)
open(HERE + '/../js/motion.js', 'w').write("// Generated by tools/motion.py from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu).\nexport const BONES = " + json.dumps(B) + ";\nexport const CLIPS = " + json.dumps(meta) + ";\nexport const DATA = '" + base64.b64encode(raw).decode() + "';\n")
print(len(raw) // 1024, 'KB')
